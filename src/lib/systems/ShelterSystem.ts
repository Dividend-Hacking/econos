/**
 * ShelterSystem - Manages shelter construction and participant protection.
 *
 * Shelter behavior:
 * 1. Shelters cost 50 Stone + 25 Iron to START building
 * 2. Shelters require 3 ticks of work by a single builder to complete
 * 3. Only OPERATIONAL shelters (progress >= 3) provide protection
 * 4. Protection is radius-based: participants within 200px of an operational shelter are safe
 * 5. Participants don't need to be "inside" - they can work while protected by proximity
 * 6. When enemies approach, participants move toward nearest operational shelter
 *
 * The system encourages mining (for Stone and Iron) to build defenses,
 * creating an economic loop: mine resources → build shelters → survive → grow population.
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import {
  ShelterComponent,
  PositionComponent,
  LifespanComponent,
  InventoryComponent,
  EnemyComponent,
  FarmPlotComponent,
  MineComponent,
} from '@/lib/entities/base/Component';

/**
 * Configuration for the shelter system.
 */
interface ShelterConfig {
  /** Stone required to build a shelter */
  stoneCost: number;
  /** Iron required to build a shelter */
  ironCost: number;
  /** Maximum occupants per shelter */
  capacity: number;
  /** Distance at which participants flee to shelter */
  dangerRange: number;
  /** Distance from danger at which participants leave shelter */
  safeRange: number;
  /** Grid size for positioning */
  gridSize: number;
  /** Ticks required to complete shelter construction */
  constructionTicks: number;
  /** Protection radius for operational shelters */
  protectionRadius: number;
}

/**
 * ShelterSystem - Handles shelter construction and participant protection.
 * Provides safety from enemies when resources are invested in defenses.
 */
export class ShelterSystem implements System {
  readonly name = 'ShelterSystem';
  readonly priority = SYSTEM_PRIORITIES.SHELTER;

  private engine!: SimulationEngine;

  /** Configuration for shelter mechanics */
  private config: ShelterConfig = {
    stoneCost: 50,            // Stone needed to start building
    ironCost: 25,             // Iron needed to start building
    capacity: 20,             // Max 20 people per shelter (for tracking)
    dangerRange: 200,         // Flee when enemy within 200px
    safeRange: 300,           // Leave shelter when no enemy within 300px
    gridSize: 3000,           // Map size for positioning
    constructionTicks: 3,     // 3 ticks of work to complete a shelter
    protectionRadius: 150,    // Smaller protection radius - requires strategic placement
  };

  /** Track participants currently in shelters (legacy - kept for compatibility) */
  private shelteredParticipants: Set<string> = new Set();

  /**
   * Initializes the system with engine references.
   */
  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  /**
   * Gets the set of participant IDs currently assigned as builders.
   * Used to avoid O(n²) nested loops when checking if participants are building.
   * Call once before loops, then use Set.has() for O(1) lookups.
   */
  private getActiveBuilderIds(): Set<string> {
    const shelters = this.engine.entityManager.getByType('SHELTER');
    const builderIds = new Set<string>();
    for (const shelter of shelters) {
      const comp = shelter.getComponent<ShelterComponent>('SHELTER');
      if (comp?.builderId) {
        builderIds.add(comp.builderId);
      }
    }
    return builderIds;
  }

  /**
   * Updates the system for one tick.
   * Manages shelter construction progress and participant safety.
   */
  update(tick: Tick): void {
    // 1. Progress construction on incomplete shelters (builders work)
    this.progressConstruction(tick);

    // 2. Move endangered participants toward operational shelters
    this.assignParticipantsToShelters(tick);

    // 3. Check if sheltered participants can safely leave
    this.releaseParticipantsFromShelters(tick);

    // 4. Start new shelters if population needs more protection
    this.processShelterConstruction(tick);
  }

  /**
   * Progress construction on incomplete shelters.
   * Builders assigned to shelters add 1 progress per tick.
   */
  private progressConstruction(tick: Tick): void {
    const shelters = this.engine.entityManager.getByType('SHELTER');

    for (const shelter of shelters) {
      const shelterComp = shelter.getComponent<ShelterComponent>('SHELTER');
      if (!shelterComp) continue;

      // Skip already operational shelters
      if (shelterComp.isOperational()) continue;

      // Check if builder is still valid (alive and productive)
      if (shelterComp.builderId) {
        const builder = this.engine.entityManager.get(shelterComp.builderId);
        if (builder) {
          const lifespan = builder.getComponent<LifespanComponent>('LIFESPAN');
          if (lifespan && !lifespan.shouldDie() && lifespan.isProductive()) {
            // Builder works on shelter - add 1 progress
            const wasIncomplete = !shelterComp.isOperational();
            shelterComp.addConstruction();

            // Emit event when construction completes
            if (wasIncomplete && shelterComp.isOperational()) {
              this.engine.eventBus.emit('SHELTER_BUILT', tick, {
                sourceEntityId: shelterComp.builderId,
                targetEntityId: shelter.id,
                data: {
                  builderId: shelterComp.builderId,
                  shelterId: shelter.id,
                  position: shelterComp.position,
                  capacity: shelterComp.capacity,
                  message: 'Shelter construction complete!',
                },
              });
            }
            continue;
          }
        }

        // Builder is invalid - clear assignment so a new builder can take over
        shelterComp.builderId = null;
      }

      // No builder assigned - find a new one
      this.assignBuilderToShelter(shelterComp, shelter.id);
    }
  }

  /**
   * Assigns an available builder to an incomplete shelter.
   * Performance: Uses getActiveBuilderIds() for O(1) builder checks instead of O(n²) nested loops.
   */
  private assignBuilderToShelter(shelterComp: ShelterComponent, _shelterId: string): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    // Get builder IDs once before loop - O(1) lookup instead of O(n) nested loop
    const activeBuilderIds = this.getActiveBuilderIds();

    // Find nearest productive participant not already building
    let nearestBuilder: { id: string; distance: number } | null = null;

    for (const participant of participants) {
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
      if (!lifespan || lifespan.shouldDie() || !lifespan.isProductive()) continue;

      // Check if already building another shelter - O(1) Set lookup
      if (activeBuilderIds.has(participant.id)) continue;

      // Calculate distance to shelter
      const position = participant.getComponent<PositionComponent>('POSITION');
      const pos = position ? { x: position.x, y: position.y } : { x: 0, y: 0 };
      const dx = pos.x - shelterComp.position.x;
      const dy = pos.y - shelterComp.position.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (!nearestBuilder || distance < nearestBuilder.distance) {
        nearestBuilder = { id: participant.id, distance };
      }
    }

    if (nearestBuilder) {
      shelterComp.builderId = nearestBuilder.id;
    }
  }

  /**
   * Assigns endangered participants to nearby operational shelters.
   * Participants move toward the nearest operational shelter when in danger.
   * Protection is radius-based - participants within 200px of a shelter are safe.
   */
  private assignParticipantsToShelters(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');
    const shelters = this.engine.entityManager.getByType('SHELTER');
    const enemies = this.engine.entityManager.getByType('ENEMY');

    // No enemies means no danger
    if (enemies.length === 0) return;

    // Get all OPERATIONAL shelters (only these provide protection)
    const operationalShelters: Array<{
      id: string;
      comp: ShelterComponent;
      position: { x: number; y: number };
    }> = [];

    for (const shelter of shelters) {
      const shelterComp = shelter.getComponent<ShelterComponent>('SHELTER');
      if (shelterComp && shelterComp.isOperational()) {
        operationalShelters.push({
          id: shelter.id,
          comp: shelterComp,
          position: shelterComp.position,
        });
      }
    }

    // No operational shelters - no protection available
    if (operationalShelters.length === 0) return;

    // Check each participant for danger
    for (const participant of participants) {
      // Skip dead participants
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
      if (!lifespan || lifespan.shouldDie()) continue;

      // Get participant position
      const position = participant.getComponent<PositionComponent>('POSITION');
      const pos = position ? { x: position.x, y: position.y } : {
        x: this.engine.random.nextInt(0, this.config.gridSize),
        y: this.engine.random.nextInt(0, this.config.gridSize),
      };

      // Check if already within protection radius of any operational shelter
      const isAlreadyProtected = this.isPositionProtectedByShelter(pos.x, pos.y, operationalShelters);
      if (isAlreadyProtected) {
        this.shelteredParticipants.add(participant.id);
        continue;
      }

      // Check if any enemy is within danger range
      const isInDanger = this.isPositionInDanger(pos.x, pos.y, enemies);

      if (isInDanger) {
        // Find nearest operational shelter
        const nearestShelter = this.findNearestOperationalShelter(pos, operationalShelters);

        if (nearestShelter) {
          // Move participant toward shelter (within protection radius)
          this.moveParticipantTowardShelter(participant, nearestShelter, tick);
        }
      } else {
        // Not in danger and not protected - remove from sheltered set
        this.shelteredParticipants.delete(participant.id);
      }
    }
  }

  /**
   * Checks if a position is within the protection radius of any operational shelter.
   */
  private isPositionProtectedByShelter(
    x: number,
    y: number,
    shelters: Array<{ id: string; comp: ShelterComponent; position: { x: number; y: number } }>
  ): boolean {
    for (const shelter of shelters) {
      if (shelter.comp.isPositionProtected(x, y)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Finds the nearest operational shelter to a position.
   */
  private findNearestOperationalShelter(
    pos: { x: number; y: number },
    shelters: Array<{ id: string; comp: ShelterComponent; position: { x: number; y: number } }>
  ): { id: string; comp: ShelterComponent; position: { x: number; y: number } } | null {
    let nearest: { id: string; comp: ShelterComponent; position: { x: number; y: number } } | null = null;
    let nearestDistance = Infinity;

    for (const shelter of shelters) {
      const dx = shelter.position.x - pos.x;
      const dy = shelter.position.y - pos.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = shelter;
      }
    }

    return nearest;
  }

  /**
   * Moves a participant toward a shelter to get within protection radius.
   */
  private moveParticipantTowardShelter(
    participant: any,
    shelter: { id: string; comp: ShelterComponent; position: { x: number; y: number } },
    tick: Tick
  ): void {
    let position = participant.getComponent<PositionComponent>('POSITION');
    if (!position) {
      position = new PositionComponent();
      participant.addComponent(position);
      this.engine.entityManager.indexComponent(participant.id, 'POSITION');
    }

    // Calculate position just inside protection radius
    const currentPos = { x: position.x, y: position.y };
    const dx = shelter.position.x - currentPos.x;
    const dy = shelter.position.y - currentPos.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    // If already at shelter, stay there
    if (distance <= this.config.protectionRadius) {
      this.shelteredParticipants.add(participant.id);
      return;
    }

    // Move toward shelter - place just inside protection radius
    const targetDistance = this.config.protectionRadius * 0.8; // Stay well inside radius
    const ratio = targetDistance / distance;
    const targetX = shelter.position.x - dx * ratio;
    const targetY = shelter.position.y - dy * ratio;

    position.setWorkLocation(shelter.id, { x: targetX, y: targetY });
    this.shelteredParticipants.add(participant.id);

    // Track in shelter's occupant list for capacity tracking
    if (shelter.comp.hasSpace()) {
      shelter.comp.addOccupant(participant.id);
    }

    this.engine.eventBus.emit('PARTICIPANT_SHELTERED', tick, {
      sourceEntityId: participant.id,
      targetEntityId: shelter.id,
      data: {
        participantId: participant.id,
        shelterId: shelter.id,
        position: { x: targetX, y: targetY },
      },
    });
  }

  /**
   * Checks if a position is within danger range of any enemy.
   */
  private isPositionInDanger(
    x: number,
    y: number,
    enemies: ReturnType<typeof this.engine.entityManager.getByType>
  ): boolean {
    for (const enemy of enemies) {
      const enemyComp = enemy.getComponent<EnemyComponent>('ENEMY');
      if (!enemyComp) continue;

      const distance = enemyComp.distanceTo(x, y);
      if (distance <= this.config.dangerRange) {
        return true;
      }
    }

    return false;
  }

  /**
   * Releases participants from shelters when the area is safe.
   * Participants leave when no enemies are within safe range.
   */
  private releaseParticipantsFromShelters(tick: Tick): void {
    const shelters = this.engine.entityManager.getByType('SHELTER');
    const enemies = this.engine.entityManager.getByType('ENEMY');

    // If no enemies at all, release everyone
    const noEnemies = enemies.length === 0;

    for (const shelter of shelters) {
      const shelterComp = shelter.getComponent<ShelterComponent>('SHELTER');
      if (!shelterComp || shelterComp.occupantIds.length === 0) continue;

      // Check if shelter area is safe
      let isSafe = noEnemies;

      if (!noEnemies) {
        isSafe = !this.isShelterInDanger(shelterComp.position, enemies);
      }

      if (isSafe) {
        // Release all occupants
        const occupantsToRelease = [...shelterComp.occupantIds];

        for (const occupantId of occupantsToRelease) {
          shelterComp.removeOccupant(occupantId);
          this.shelteredParticipants.delete(occupantId);

          // Clear work location so participant can resume normal activities
          const participant = this.engine.entityManager.get(occupantId);
          if (participant) {
            const position = participant.getComponent<PositionComponent>('POSITION');
            if (position) {
              position.clearWorkLocation();
            }
          }
        }
      }
    }
  }

  /**
   * Checks if a shelter position is within danger range of any enemy.
   * Uses safeRange which is slightly larger than dangerRange.
   */
  private isShelterInDanger(
    shelterPos: { x: number; y: number },
    enemies: ReturnType<typeof this.engine.entityManager.getByType>
  ): boolean {
    for (const enemy of enemies) {
      const enemyComp = enemy.getComponent<EnemyComponent>('ENEMY');
      if (!enemyComp) continue;

      const distance = enemyComp.distanceTo(shelterPos.x, shelterPos.y);
      if (distance <= this.config.safeRange) {
        return true;
      }
    }

    return false;
  }

  /**
   * Finds the optimal location for a new shelter based on work location clustering.
   * Prioritizes areas near farms/mines where participants naturally gather.
   * Avoids placing shelters too close to existing operational shelters.
   *
   * Performance: O(farms + mines + shelters) - avoids O(n²) participant loops.
   * Returns null if no farms/mines exist yet (caller uses builder position fallback).
   *
   * @returns Optimal position for shelter, or null if no suitable location found
   */
  private findOptimalShelterLocation(): { x: number; y: number } | null {
    const farms = this.engine.entityManager.getByType('FARM_PLOT');
    const mines = this.engine.entityManager.getByType('MINE');
    const shelters = this.engine.entityManager.getByType('SHELTER');

    // Only use actual work locations (farms and mines) as potential shelter sites
    // Avoids O(n²) complexity from using all participants as work centers
    const workCenters: Array<{ x: number; y: number; weight: number }> = [];

    // Add farm positions (high weight - people spend most time here)
    for (const farm of farms) {
      const farmComp = farm.getComponent<FarmPlotComponent>('FARM_PLOT');
      if (farmComp) {
        workCenters.push({ ...farmComp.position, weight: 3 });
      }
    }

    // Add mine positions (medium weight - miners cluster here)
    for (const mine of mines) {
      const mineComp = mine.getComponent<MineComponent>('MINE');
      if (mineComp && mineComp.state !== 'DEPLETED') {
        workCenters.push({ ...mineComp.position, weight: 2 });
      }
    }

    // Add existing OPERATIONAL shelters as placement options (lower weight)
    // This ensures new shelters cluster with existing ones when no farms/mines exist
    for (const shelter of shelters) {
      const shelterComp = shelter.getComponent<ShelterComponent>('SHELTER');
      if (shelterComp && shelterComp.isOperational()) {
        workCenters.push({ ...shelterComp.position, weight: 1 });
      }
    }

    // If no work centers exist (no farms, mines, or shelters), return null
    // Caller will use builder's actual position as fallback (not random)
    if (workCenters.length === 0) return null;

    // Get existing operational shelter positions to avoid overlap
    const existingShelterPositions: Array<{ x: number; y: number }> = [];
    for (const shelter of shelters) {
      const shelterComp = shelter.getComponent<ShelterComponent>('SHELTER');
      if (shelterComp && shelterComp.isOperational()) {
        existingShelterPositions.push(shelterComp.position);
      }
    }

    // Score each work center based on:
    // 1. Weight (farms > mines)
    // 2. Distance from existing shelters (prefer unserved areas)
    let bestCenter: { x: number; y: number } | null = null;
    let bestScore = -Infinity;

    for (const center of workCenters) {
      let score = center.weight * 10;

      // Check distance from existing shelters
      let minShelterDistance = Infinity;
      for (const shelterPos of existingShelterPositions) {
        const dx = center.x - shelterPos.x;
        const dy = center.y - shelterPos.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        minShelterDistance = Math.min(minShelterDistance, dist);
      }

      // Apply distance-based scoring (prefer unserved areas, but don't skip served ones)
      // This allows multiple shelters to cluster around busy work centers
      if (minShelterDistance < 150) {
        // Very close to existing shelter - large penalty but still consider
        score -= 20;
      } else if (minShelterDistance < 300) {
        // Moderately close - small penalty
        score -= 10;
      } else {
        // Far from shelters - bonus for serving new area
        score += 5;
      }

      // NOTE: Removed nearby participant counting loop - was O(n²) and caused browser hang
      // Farms and mines naturally attract participants, so proximity scoring is implicit

      if (score > bestScore) {
        bestScore = score;
        bestCenter = { x: center.x, y: center.y };
      }
    }

    return bestCenter;
  }

  /**
   * Pools resources from multiple participants to enable shelter construction.
   * Participants willingly donate Stone and Iron to a collector who will build.
   * This is a survival mechanism - shelters protect everyone, so sharing makes sense.
   *
   * Performance: Uses getActiveBuilderIds() for O(1) builder checks instead of O(n²) nested loops.
   *
   * @param tick - Current simulation tick for event emission
   * @returns The collector participant's ID if pooling succeeded, null otherwise
   */
  private poolResourcesForShelter(tick: Tick): string | null {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    // Get builder IDs once before loop - O(1) lookup instead of O(n) nested loop
    const activeBuilderIds = this.getActiveBuilderIds();

    // Calculate total resources and find a potential collector (first productive participant not building)
    let totalStone = 0;
    let totalIron = 0;
    let collector: { id: string; inventory: InventoryComponent } | null = null;

    for (const participant of participants) {
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
      if (!lifespan || !lifespan.isProductive()) continue;

      const inventory = participant.getComponent<InventoryComponent>('INVENTORY');
      if (!inventory) continue;

      totalStone += inventory.getQuantity('Stone');
      totalIron += inventory.getQuantity('Iron');

      // First productive participant not already building becomes collector - O(1) Set lookup
      if (!collector && !activeBuilderIds.has(participant.id)) {
        collector = { id: participant.id, inventory };
      }
    }

    // Not enough total resources across all participants
    if (totalStone < this.config.stoneCost || totalIron < this.config.ironCost) {
      return null;
    }

    if (!collector) return null;

    // Check if collector already has enough (no pooling needed)
    const collectorStone = collector.inventory.getQuantity('Stone');
    const collectorIron = collector.inventory.getQuantity('Iron');
    if (collectorStone >= this.config.stoneCost && collectorIron >= this.config.ironCost) {
      return collector.id; // Ready to build without pooling
    }

    // Collect donations from other participants
    let stoneNeeded = this.config.stoneCost - collectorStone;
    let ironNeeded = this.config.ironCost - collectorIron;

    for (const participant of participants) {
      if (participant.id === collector.id) continue;
      if (stoneNeeded <= 0 && ironNeeded <= 0) break;

      const inventory = participant.getComponent<InventoryComponent>('INVENTORY');
      if (!inventory) continue;

      // Donate Stone
      if (stoneNeeded > 0) {
        const available = inventory.getQuantity('Stone');
        const donate = Math.min(available, stoneNeeded);
        if (donate > 0) {
          inventory.remove('Stone', donate);
          collector.inventory.add('Stone', donate);
          stoneNeeded -= donate;

          this.engine.eventBus.emit('RESOURCE_DONATED', tick, {
            sourceEntityId: participant.id,
            targetEntityId: collector.id,
            data: { resource: 'Stone', amount: donate, purpose: 'shelter' },
          });
        }
      }

      // Donate Iron
      if (ironNeeded > 0) {
        const available = inventory.getQuantity('Iron');
        const donate = Math.min(available, ironNeeded);
        if (donate > 0) {
          inventory.remove('Iron', donate);
          collector.inventory.add('Iron', donate);
          ironNeeded -= donate;

          this.engine.eventBus.emit('RESOURCE_DONATED', tick, {
            sourceEntityId: participant.id,
            targetEntityId: collector.id,
            data: { resource: 'Iron', amount: donate, purpose: 'shelter' },
          });
        }
      }
    }

    // Check if collection succeeded
    if (stoneNeeded <= 0 && ironNeeded <= 0) {
      return collector.id;
    }

    return null;
  }

  /**
   * Starts new shelter construction proactively when population needs protection.
   * Only starts construction - completion happens in progressConstruction().
   * Shelters are started when:
   * - Population exceeds current operational shelter capacity
   * - Someone has enough resources (50 Stone + 25 Iron) OR resources can be pooled
   * - Not too many shelters already under construction (max 2)
   *
   * Performance: Uses getActiveBuilderIds() for O(1) builder checks instead of O(n²) nested loops.
   */
  private processShelterConstruction(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');
    const shelters = this.engine.entityManager.getByType('SHELTER');

    // Calculate total OPERATIONAL shelter capacity (only completed shelters count)
    let operationalCapacity = 0;
    let sheltersUnderConstruction = 0;
    for (const shelter of shelters) {
      const shelterComp = shelter.getComponent<ShelterComponent>('SHELTER');
      if (shelterComp) {
        if (shelterComp.isOperational()) {
          operationalCapacity += shelterComp.capacity;
        } else {
          sheltersUnderConstruction++;
        }
      }
    }

    // Check if we need more shelter capacity
    const population = participants.length;
    const capacityNeeded = population - operationalCapacity;

    // Build shelters proactively when population exceeds shelter capacity
    // Participants will build shelters as long as they have resources
    if (capacityNeeded < 1) return;
    if (sheltersUnderConstruction >= 2) return; // Limit concurrent construction

    // Get builder IDs once before loop - O(1) lookup instead of O(n) nested loop
    const activeBuilderIds = this.getActiveBuilderIds();

    // First, try to find a participant with enough resources individually
    for (const participant of participants) {
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
      if (!lifespan || !lifespan.isProductive()) continue;

      // Check if already building a shelter - O(1) Set lookup
      if (activeBuilderIds.has(participant.id)) continue;

      const inventory = participant.getComponent<InventoryComponent>('INVENTORY');
      if (!inventory) continue;

      const stoneAmount = inventory.getQuantity('Stone');
      const ironAmount = inventory.getQuantity('Iron');

      // Check if has enough resources to START construction
      if (stoneAmount >= this.config.stoneCost && ironAmount >= this.config.ironCost) {
        // Find optimal location FIRST - only build if one exists
        // Optimal locations are: farms, mines, or existing operational shelters
        const optimalLocation = this.findOptimalShelterLocation();

        // ONLY build if optimal location found (near farms, mines, or shelters)
        // Never use builder's position as fallback - that results in random placement
        // Skip this participant and continue checking others (or wait for farms/mines)
        if (!optimalLocation) {
          continue;
        }

        // Consume resources and build at optimal location
        inventory.remove('Stone', this.config.stoneCost);
        inventory.remove('Iron', this.config.ironCost);
        this.startShelterConstruction(tick, optimalLocation, participant.id);

        // Only start one shelter per tick to spread construction
        return;
      }
    }

    // No individual has enough - try pooling resources from multiple participants
    // This is a survival mechanism: shelters protect everyone, so sharing makes sense
    const collectorId = this.poolResourcesForShelter(tick);
    if (collectorId) {
      const collector = this.engine.entityManager.get(collectorId);
      if (collector) {
        const inventory = collector.getComponent<InventoryComponent>('INVENTORY');

        if (inventory) {
          // Find optimal location FIRST - only build if one exists
          // Optimal locations are: farms, mines, or existing operational shelters
          const optimalLocation = this.findOptimalShelterLocation();

          // ONLY build if optimal location found (near farms, mines, or shelters)
          // Never use collector's position as fallback - that results in random placement
          // If no optimal location, resources were already pooled but we skip construction
          // and wait for farms/mines to be established
          if (!optimalLocation) {
            return;
          }

          // Consume resources and build at optimal location
          inventory.remove('Stone', this.config.stoneCost);
          inventory.remove('Iron', this.config.ironCost);
          this.startShelterConstruction(tick, optimalLocation, collectorId);
        }
      }
    }
  }

  /**
   * Starts construction of a new shelter entity at the specified position.
   * The shelter starts with constructionProgress=0 and requires 3 ticks to complete.
   * Uses directional offset to spread shelters around work centers.
   */
  private startShelterConstruction(
    tick: Tick,
    nearPosition: { x: number; y: number },
    builderId: string
  ): void {
    const shelter = this.engine.entityManager.create('SHELTER', tick);

    // Find nearest existing shelter to offset away from it
    // This spreads shelters around work centers instead of stacking them
    const shelters = this.engine.entityManager.getByType('SHELTER');
    let nearestShelterPos: { x: number; y: number } | null = null;
    let nearestDist = Infinity;

    for (const existingShelter of shelters) {
      const shelterComp = existingShelter.getComponent<ShelterComponent>('SHELTER');
      if (shelterComp) {
        const dx = nearPosition.x - shelterComp.position.x;
        const dy = nearPosition.y - shelterComp.position.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestShelterPos = shelterComp.position;
        }
      }
    }

    let offsetX = 0;
    let offsetY = 0;
    if (nearestShelterPos && nearestDist < 300) {
      // Offset away from nearest shelter to create spread around work center
      const dx = nearPosition.x - nearestShelterPos.x;
      const dy = nearPosition.y - nearestShelterPos.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      offsetX = (dx / dist) * 80; // 80px offset away from existing shelter
      offsetY = (dy / dist) * 80;
    } else {
      // No nearby shelter - place directly at work location (no offset)
      // Position is already optimal (farm, mine, or existing shelter)
      offsetX = 0;
      offsetY = 0;
    }

    const x = nearPosition.x + offsetX;
    const y = nearPosition.y + offsetY;

    // Clamp to grid bounds
    const padding = 100;
    const clampedX = Math.max(padding, Math.min(this.config.gridSize - padding, x));
    const clampedY = Math.max(padding, Math.min(this.config.gridSize - padding, y));

    // Create shelter with progress=0 (under construction)
    const shelterComponent = new ShelterComponent(clampedX, clampedY, this.config.capacity);
    shelterComponent.builderId = builderId; // Assign builder
    shelterComponent.constructionProgress = 0; // Start at 0 progress
    shelter.addComponent(shelterComponent);
    shelter.name = `Shelter ${shelter.id.slice(-6)}`;

    this.engine.entityManager.indexComponent(shelter.id, 'SHELTER');

    // Emit construction started event (not SHELTER_BUILT - that comes when complete)
    this.engine.eventBus.emit('SHELTER_CONSTRUCTION_STARTED', tick, {
      sourceEntityId: builderId,
      targetEntityId: shelter.id,
      data: {
        builderId,
        shelterId: shelter.id,
        position: { x: clampedX, y: clampedY },
        cost: {
          Stone: this.config.stoneCost,
          Iron: this.config.ironCost,
        },
        ticksRequired: this.config.constructionTicks,
      },
    });
  }

  /**
   * Checks if a participant is currently sheltered.
   *
   * @param participantId - The ID of the participant to check
   * @returns true if the participant is in a shelter
   */
  isParticipantSheltered(participantId: string): boolean {
    return this.shelteredParticipants.has(participantId);
  }

  /**
   * Gets the total shelter capacity in the simulation.
   */
  getTotalShelterCapacity(): number {
    const shelters = this.engine.entityManager.getByType('SHELTER');
    let total = 0;

    for (const shelter of shelters) {
      const shelterComp = shelter.getComponent<ShelterComponent>('SHELTER');
      if (shelterComp) {
        total += shelterComp.capacity;
      }
    }

    return total;
  }

  /**
   * Gets the number of currently sheltered participants.
   */
  getShelteredCount(): number {
    return this.shelteredParticipants.size;
  }
}
