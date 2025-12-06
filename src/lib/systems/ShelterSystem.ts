/**
 * ShelterSystem - Manages shelter construction and participant protection.
 *
 * Shelter behavior:
 * 1. When enemies approach (within danger range), participants seek shelter
 * 2. Shelters cost 50 Stone + 25 Iron to build
 * 3. Each shelter can house up to 20 people
 * 4. Participants in shelters are protected from enemy attacks
 * 5. When no enemies are nearby, participants leave shelters to resume work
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
    stoneCost: 50,        // Stone needed to build
    ironCost: 25,         // Iron needed to build
    capacity: 20,         // Max 20 people per shelter
    dangerRange: 200,     // Flee when enemy within 200px
    safeRange: 300,       // Leave shelter when no enemy within 300px
    gridSize: 3000,       // Map size for positioning
  };

  /** Track participants currently in shelters */
  private shelteredParticipants: Set<string> = new Set();

  /**
   * Initializes the system with engine references.
   */
  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  /**
   * Updates the system for one tick.
   * Manages shelter assignment and construction.
   */
  update(tick: Tick): void {
    // 1. Check if any participants are in danger and need shelter
    this.assignParticipantsToShelters(tick);

    // 2. Check if sheltered participants can safely leave
    this.releaseParticipantsFromShelters(tick);

    // 3. Build new shelters if population needs more protection
    this.processShelterConstruction(tick);
  }

  /**
   * Assigns endangered participants to nearby shelters.
   * Participants flee when an enemy is within danger range.
   */
  private assignParticipantsToShelters(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');
    const shelters = this.engine.entityManager.getByType('SHELTER');
    const enemies = this.engine.entityManager.getByType('ENEMY');

    // No enemies means no danger
    if (enemies.length === 0) return;

    // Get all shelters with available space
    const availableShelters: Array<{
      id: string;
      comp: ShelterComponent;
      position: { x: number; y: number };
    }> = [];

    for (const shelter of shelters) {
      const shelterComp = shelter.getComponent<ShelterComponent>('SHELTER');
      if (shelterComp && shelterComp.hasSpace()) {
        availableShelters.push({
          id: shelter.id,
          comp: shelterComp,
          position: shelterComp.position,
        });
      }
    }

    // Check each participant for danger
    for (const participant of participants) {
      // Skip if already sheltered
      if (this.shelteredParticipants.has(participant.id)) continue;

      // Skip dead participants
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
      if (!lifespan || lifespan.stage === 'DEAD') continue;

      // Get participant position
      const position = participant.getComponent<PositionComponent>('POSITION');
      const pos = position?.getDisplayPosition() || {
        x: this.engine.random.nextInt(0, this.config.gridSize),
        y: this.engine.random.nextInt(0, this.config.gridSize),
      };

      // Check if any enemy is within danger range
      const isInDanger = this.isPositionInDanger(pos.x, pos.y, enemies);

      if (isInDanger) {
        // Find nearest shelter with space
        const nearestShelter = this.findNearestShelter(pos, availableShelters);

        if (nearestShelter) {
          // Add participant to shelter
          if (nearestShelter.comp.addOccupant(participant.id)) {
            this.shelteredParticipants.add(participant.id);

            // Update participant position to shelter
            this.updateParticipantPosition(participant, nearestShelter.id, nearestShelter.position);

            this.engine.eventBus.emit('PARTICIPANT_SHELTERED', tick, {
              sourceEntityId: participant.id,
              targetEntityId: nearestShelter.id,
              data: {
                participantId: participant.id,
                shelterId: nearestShelter.id,
                position: nearestShelter.position,
              },
            });

            // Update available shelter capacity tracking
            if (!nearestShelter.comp.hasSpace()) {
              const index = availableShelters.indexOf(nearestShelter);
              if (index > -1) {
                availableShelters.splice(index, 1);
              }
            }
          }
        }
      }
    }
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
   * Finds the nearest shelter with available space.
   */
  private findNearestShelter(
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
   * Updates a participant's position to their shelter location.
   */
  private updateParticipantPosition(
    participant: any,
    shelterId: string,
    shelterPosition: { x: number; y: number }
  ): void {
    let position = participant.getComponent<PositionComponent>('POSITION');
    if (!position) {
      position = new PositionComponent();
      participant.addComponent(position);
      this.engine.entityManager.indexComponent(participant.id, 'POSITION');
    }

    position.setWorkLocation(shelterId, shelterPosition);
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
   * Builds new shelters when population needs protection.
   * Shelters are built when:
   * - There are enemies present
   * - Not enough shelter capacity for the population
   * - Someone has enough resources (50 Stone + 25 Iron)
   */
  private processShelterConstruction(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');
    const shelters = this.engine.entityManager.getByType('SHELTER');
    const enemies = this.engine.entityManager.getByType('ENEMY');

    // No need for shelters if no enemies
    if (enemies.length === 0) return;

    // Calculate total shelter capacity
    let totalCapacity = 0;
    for (const shelter of shelters) {
      const shelterComp = shelter.getComponent<ShelterComponent>('SHELTER');
      if (shelterComp) {
        totalCapacity += shelterComp.capacity;
      }
    }

    // Check if we need more shelter capacity
    const population = participants.length;
    const capacityNeeded = population - totalCapacity;

    // Only build if we need capacity for at least 5 people
    if (capacityNeeded < 5) return;

    // Find a participant with enough resources to build
    for (const participant of participants) {
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
      if (!lifespan || !lifespan.isProductive()) continue;

      const inventory = participant.getComponent<InventoryComponent>('INVENTORY');
      if (!inventory) continue;

      const stoneAmount = inventory.getQuantity('Stone');
      const ironAmount = inventory.getQuantity('Iron');

      // Check if has enough resources
      if (stoneAmount >= this.config.stoneCost && ironAmount >= this.config.ironCost) {
        // Consume resources
        inventory.remove('Stone', this.config.stoneCost);
        inventory.remove('Iron', this.config.ironCost);

        // Build shelter near this participant
        const position = participant.getComponent<PositionComponent>('POSITION');
        const builderPos = position?.getDisplayPosition() || {
          x: this.engine.random.nextInt(200, this.config.gridSize - 200),
          y: this.engine.random.nextInt(200, this.config.gridSize - 200),
        };

        this.createShelter(tick, builderPos, participant.id);

        // Only build one shelter per tick to spread construction
        return;
      }
    }
  }

  /**
   * Creates a new shelter entity at the specified position.
   */
  private createShelter(
    tick: Tick,
    nearPosition: { x: number; y: number },
    builderId: string
  ): void {
    const shelter = this.engine.entityManager.create('SHELTER', tick);

    // Place slightly offset from builder position
    const offset = 50;
    const x = nearPosition.x + this.engine.random.nextInt(-offset, offset);
    const y = nearPosition.y + this.engine.random.nextInt(-offset, offset);

    // Clamp to grid bounds
    const padding = 100;
    const clampedX = Math.max(padding, Math.min(this.config.gridSize - padding, x));
    const clampedY = Math.max(padding, Math.min(this.config.gridSize - padding, y));

    const shelterComponent = new ShelterComponent(clampedX, clampedY, this.config.capacity);
    shelter.addComponent(shelterComponent);
    shelter.name = `Shelter ${shelter.id.slice(-6)}`;

    this.engine.entityManager.indexComponent(shelter.id, 'SHELTER');

    this.engine.eventBus.emit('SHELTER_BUILT', tick, {
      sourceEntityId: builderId,
      targetEntityId: shelter.id,
      data: {
        builderId,
        shelterId: shelter.id,
        position: { x: clampedX, y: clampedY },
        capacity: this.config.capacity,
        cost: {
          Stone: this.config.stoneCost,
          Iron: this.config.ironCost,
        },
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
