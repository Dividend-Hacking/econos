/**
 * EnemySystem - Manages enemy spawning, movement, combat, and respawns.
 *
 * Enemy behavior:
 * 1. Enemies spawn at map edges based on population (1 enemy per 10 people)
 * 2. Each tick, enemies move 100px toward the nearest participant
 * 3. When within 200px, enemies can attack up to 3 participants per tick
 * 4. Participants in shelters are protected from attacks
 *
 * Combat mechanics:
 * - Unarmed participants die instantly when attacked
 * - Armed participants (with WeaponAsset) have 50% survival chance
 * - Surviving armed participants have 30% chance to kill the enemy
 * - Killed enemies respawn after 5 ticks at a random map edge
 *
 * This creates a dynamic where weapons provide meaningful defense,
 * while shelters remain important for guaranteed protection.
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import {
  EnemyComponent,
  PositionComponent,
  LifespanComponent,
  ShelterComponent,
  InventoryComponent,
} from '@/lib/entities/base/Component';

/**
 * Configuration for the enemy system.
 */
interface EnemyConfig {
  /** Population required per enemy (1 enemy per X people) */
  enemiesPerPopulation: number;
  /** Minimum population before enemies start spawning */
  minPopulationForEnemies: number;
  /** Pixels an enemy moves per tick toward target */
  moveSpeed: number;
  /** Distance within which enemy can shoot a participant */
  shootRange: number;
  /** Distance at which participants consider themselves in danger */
  dangerRange: number;
  /** Spawn padding from map edges */
  spawnPadding: number;
  /** Grid size for positioning */
  gridSize: number;
  /** Maximum number of participants an enemy can kill per tick */
  killsPerTick: number;
  /** Chance (0-1) for armed participant to survive an attack */
  weaponSurvivalChance: number;
  /** Chance (0-1) for armed participant to kill enemy when surviving */
  weaponCounterChance: number;
  /** Ticks before a killed enemy respawns */
  respawnDelayTicks: number;
}

/**
 * EnemySystem - Handles enemy spawning, pursuit, and attacks on participants.
 * Enemies provide population control pressure, encouraging shelter building.
 */
export class EnemySystem implements System {
  readonly name = 'EnemySystem';
  readonly priority = SYSTEM_PRIORITIES.ENEMY;

  private engine!: SimulationEngine;

  /** Configuration for enemy mechanics - tuned for high danger to encourage shelter building */
  private config: EnemyConfig = {
    enemiesPerPopulation: 10,      // 1 enemy spawns per 10 participants (2x more enemies)
    minPopulationForEnemies: 30,   // Enemies don't spawn until population reaches 30
    moveSpeed: 100,                // Move 100 pixels per tick (2x faster)
    shootRange: 200,               // Can shoot within 200px (2x range)
    dangerRange: 350,              // Participants flee when enemy within 350px (larger threat zone)
    spawnPadding: 50,              // Spawn within 50px of map edges
    gridSize: 3000,                // Map size for spawning
    killsPerTick: 3,               // Each enemy can kill up to 3 participants per tick
    weaponSurvivalChance: 0.5,     // 50% chance for armed participant to survive attack
    weaponCounterChance: 0.3,      // 30% chance for armed participant to kill enemy when surviving
    respawnDelayTicks: 5,      // Dead enemies respawn after 5 ticks
  };

  /**
   * Initializes the system with engine references.
   */
  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  /**
   * Updates the system for one tick.
   * Spawns enemies, moves them toward targets, processes attacks, and handles respawns.
   */
  update(tick: Tick): void {
    // 1. Spawn enemies based on population
    this.spawnEnemies(tick);

    // 2. Respawn dead enemies after delay
    this.processRespawns(tick);

    // 3. Move enemies toward nearest valid target
    this.moveEnemies(tick);

    // 4. Process attacks - enemies shoot participants in range
    // Armed participants may survive and counter-attack
    this.processAttacks(tick);

    // 5. Remove enemies with no valid targets (optional cleanup)
    this.cleanupEnemies(tick);
  }

  /**
   * Spawns enemies at map edges based on current population.
   * Target: 1 enemy per 20 participants.
   */
  private spawnEnemies(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');
    const enemies = this.engine.entityManager.getByType('ENEMY');

    // Don't spawn enemies until population reaches minimum threshold
    if (participants.length < this.config.minPopulationForEnemies) {
      return;
    }

    // Calculate how many enemies should exist
    const targetEnemyCount = Math.floor(participants.length / this.config.enemiesPerPopulation);
    const currentEnemyCount = enemies.length;

    // Spawn new enemies if below target
    const enemiesToSpawn = targetEnemyCount - currentEnemyCount;

    for (let i = 0; i < enemiesToSpawn; i++) {
      this.spawnEnemy(tick);
    }
  }

  /**
   * Spawns a single enemy at a random edge of the map.
   * Enemies spawn at the perimeter to create a "coming from outside" feel.
   */
  private spawnEnemy(tick: Tick): void {
    const enemy = this.engine.entityManager.create('ENEMY', tick);

    // Determine spawn position at map edge
    const { x, y } = this.getEdgeSpawnPosition();

    const enemyComponent = new EnemyComponent(x, y);
    enemy.addComponent(enemyComponent);
    enemy.name = `Enemy ${enemy.id.slice(-6)}`;

    this.engine.entityManager.indexComponent(enemy.id, 'ENEMY');

    this.engine.eventBus.emit('ENEMY_SPAWN', tick, {
      targetEntityId: enemy.id,
      data: {
        enemyId: enemy.id,
        position: { x, y },
      },
    });
  }

  /**
   * Gets a random spawn position at one of the map edges.
   * Ensures enemies appear to come from outside the playable area.
   */
  private getEdgeSpawnPosition(): { x: number; y: number } {
    const padding = this.config.spawnPadding;
    const size = this.config.gridSize;

    // Pick a random edge: 0=top, 1=right, 2=bottom, 3=left
    const edge = this.engine.random.nextInt(0, 3);

    let x: number, y: number;

    switch (edge) {
      case 0: // Top edge
        x = this.engine.random.nextInt(padding, size - padding);
        y = padding;
        break;
      case 1: // Right edge
        x = size - padding;
        y = this.engine.random.nextInt(padding, size - padding);
        break;
      case 2: // Bottom edge
        x = this.engine.random.nextInt(padding, size - padding);
        y = size - padding;
        break;
      case 3: // Left edge
      default:
        x = padding;
        y = this.engine.random.nextInt(padding, size - padding);
        break;
    }

    return { x, y };
  }

  /**
   * Moves all enemies toward their nearest valid target.
   * Enemies pursue the closest participant not currently in a shelter.
   */
  private moveEnemies(_tick: Tick): void {
    const enemies = this.engine.entityManager.getByType('ENEMY');
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    // Get all participants not in shelters (valid targets)
    const validTargets = this.getValidTargets(participants);

    for (const enemy of enemies) {
      const enemyComp = enemy.getComponent<EnemyComponent>('ENEMY');
      if (!enemyComp) continue;

      // Skip dead enemies - they're awaiting respawn
      if (enemyComp.isDead) continue;

      // Find nearest valid target
      const nearestTarget = this.findNearestTarget(enemyComp.position, validTargets);

      if (nearestTarget) {
        // Update enemy's current target
        enemyComp.targetId = nearestTarget.id;

        // Move toward target
        enemyComp.moveToward(
          nearestTarget.position.x,
          nearestTarget.position.y,
          this.config.moveSpeed
        );
      } else {
        // No valid target - enemy wanders or stays put
        enemyComp.targetId = null;
      }
    }
  }

  /**
   * Gets all participants that are valid targets (not protected by shelters).
   * Protection is radius-based: participants within 200px of an OPERATIONAL shelter are safe.
   * Returns array of participant IDs and their positions, prioritizing unprotected targets.
   */
  private getValidTargets(
    participants: ReturnType<typeof this.engine.entityManager.getByType>
  ): Array<{ id: string; position: { x: number; y: number } }> {
    const targets: Array<{ id: string; position: { x: number; y: number } }> = [];

    // Get all OPERATIONAL shelters for radius-based protection check
    const shelters = this.engine.entityManager.getByType('SHELTER');
    const operationalShelters: Array<{ position: { x: number; y: number }; radius: number }> = [];

    for (const shelter of shelters) {
      const shelterComp = shelter.getComponent<ShelterComponent>('SHELTER');
      // Only operational shelters provide protection
      if (shelterComp && shelterComp.isOperational()) {
        operationalShelters.push({
          position: shelterComp.position,
          radius: shelterComp.protectionRadius,
        });
      }
    }

    // Find all participants not protected by any operational shelter
    for (const participant of participants) {
      // Skip if not alive (dead when shouldDie() is true)
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
      if (!lifespan || lifespan.shouldDie()) continue;

      // Get participant position
      const position = participant.getComponent<PositionComponent>('POSITION');
      const pos = position ? { x: position.x, y: position.y } : {
        x: this.engine.random.nextInt(0, this.config.gridSize),
        y: this.engine.random.nextInt(0, this.config.gridSize),
      };

      // Check if within protection radius of ANY operational shelter
      const isProtected = operationalShelters.some(shelter => {
        const dx = pos.x - shelter.position.x;
        const dy = pos.y - shelter.position.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        return distance <= shelter.radius;
      });

      // Only add unprotected participants as valid targets
      if (!isProtected) {
        targets.push({ id: participant.id, position: pos });
      }
    }

    return targets;
  }

  /**
   * Finds the nearest valid target to the enemy's position.
   */
  private findNearestTarget(
    enemyPos: { x: number; y: number },
    targets: Array<{ id: string; position: { x: number; y: number } }>
  ): { id: string; position: { x: number; y: number } } | null {
    let nearest: { id: string; position: { x: number; y: number } } | null = null;
    let nearestDistance = Infinity;

    for (const target of targets) {
      const dx = target.position.x - enemyPos.x;
      const dy = target.position.y - enemyPos.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = target;
      }
    }

    return nearest;
  }

  /**
   * Processes enemy attacks - enemies within shootRange kill nearby participants.
   * Each enemy can kill up to killsPerTick participants per tick (default 3).
   * This makes enemies extremely deadly, emphasizing the need for shelter protection.
   *
   * Performance: getValidTargets() is called once outside the loop to avoid O(n²).
   */
  private processAttacks(tick: Tick): void {
    const enemies = this.engine.entityManager.getByType('ENEMY');
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    // Track killed participants this tick to avoid double-killing
    const killedThisTick = new Set<string>();

    // Get valid targets ONCE outside the loop to avoid O(n²) complexity
    // This was previously inside the enemy loop, causing browser freeze
    const validTargets = this.getValidTargets(participants);

    for (const enemy of enemies) {
      const enemyComp = enemy.getComponent<EnemyComponent>('ENEMY');
      if (!enemyComp) continue;

      // Skip dead enemies - they're awaiting respawn
      if (enemyComp.isDead) continue;

      const enemyPos = enemyComp.position;
      let killCount = 0;

      // Filter and sort pre-calculated targets for this enemy's position
      const nearbyTargets = validTargets
        .filter(t => !killedThisTick.has(t.id))
        .map(t => ({
          ...t,
          distance: Math.sqrt(
            (t.position.x - enemyPos.x) ** 2 + (t.position.y - enemyPos.y) ** 2
          ),
        }))
        .filter(t => t.distance <= this.config.shootRange)
        .sort((a, b) => a.distance - b.distance);

      // Attempt to kill up to killsPerTick participants within range
      // Armed participants may survive and counter-attack
      for (const target of nearbyTargets) {
        if (killCount >= this.config.killsPerTick) break;
        if (enemyComp.isDead) break; // Enemy was killed by counter-attack

        const wasKilled = this.attemptKill(target.id, enemy.id, tick);
        if (wasKilled) {
          killedThisTick.add(target.id);
          killCount++;
        }
      }

      // Clear target after attack phase
      enemyComp.targetId = null;
    }
  }

  /**
   * Attempts to kill a participant - armed participants may survive and counter-attack.
   *
   * Combat flow:
   * 1. If participant has WeaponAsset → 50% survival chance
   * 2. If survived → 30% chance to kill the attacking enemy
   * 3. If unarmed or failed survival → participant dies
   *
   * @returns true if participant was killed, false if they survived
   */
  private attemptKill(participantId: string, enemyId: string, tick: Tick): boolean {
    const participant = this.engine.entityManager.get(participantId);
    if (!participant) return false;

    const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
    if (!lifespan) return false;

    const inventory = participant.getComponent<InventoryComponent>('INVENTORY');
    const hasWeapon = inventory?.has('WeaponAsset', 1) ?? false;

    // Armed participants have a chance to survive
    if (hasWeapon) {
      const survivalRoll = this.engine.random.next();

      if (survivalRoll < this.config.weaponSurvivalChance) {
        // Participant survived! Now check for counter-attack
        const counterRoll = this.engine.random.next();

        if (counterRoll < this.config.weaponCounterChance) {
          // Counter-attack successful - kill the enemy
          this.killEnemy(enemyId, participantId, tick);
        }

        // Emit defense event (using ENEMY_ATTACK type with defense data)
        this.engine.eventBus.emit('ENEMY_ATTACK', tick, {
          sourceEntityId: participantId,
          targetEntityId: enemyId,
          data: {
            participantId,
            enemyId,
            defended: true,
            counterKill: counterRoll < this.config.weaponCounterChance,
            message: 'Armed participant defended against enemy attack',
          },
        });

        return false; // Participant survived
      }
    }

    // No weapon or failed survival roll - participant dies
    this.killParticipant(participantId, enemyId, tick);
    return true;
  }

  /**
   * Kills a participant - marks them as dead via the lifespan component.
   * Emits ENEMY_ATTACK event for tracking.
   */
  private killParticipant(participantId: string, enemyId: string, tick: Tick): void {
    const participant = this.engine.entityManager.get(participantId);
    if (!participant) return;

    const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
    if (!lifespan) return;

    // Mark participant as dead by setting age past maxAge
    lifespan.age = lifespan.maxAge + 1;
    lifespan.health = 0;

    this.engine.eventBus.emit('ENEMY_ATTACK', tick, {
      sourceEntityId: enemyId,
      targetEntityId: participantId,
      data: {
        enemyId,
        victimId: participantId,
        message: 'Participant killed by enemy attack',
      },
    });
  }

  /**
   * Kills an enemy - marks them as dead for respawn after delay.
   * Dead enemies will respawn after respawnDelayTicks.
   */
  private killEnemy(enemyId: string, killedByParticipantId: string, tick: Tick): void {
    const enemy = this.engine.entityManager.get(enemyId);
    if (!enemy) return;

    const enemyComp = enemy.getComponent<EnemyComponent>('ENEMY');
    if (!enemyComp) return;

    // Mark enemy as dead - will respawn after delay
    enemyComp.markDead(tick);

    this.engine.eventBus.emit('ENEMY_ATTACK', tick, {
      sourceEntityId: killedByParticipantId,
      targetEntityId: enemyId,
      data: {
        enemyId,
        killedBy: killedByParticipantId,
        respawnAtTick: tick + this.config.respawnDelayTicks,
        message: 'Enemy killed by armed participant',
      },
    });
  }

  /**
   * Respawns dead enemies after the respawn delay has elapsed.
   * Dead enemies respawn at a random map edge after respawnDelayTicks.
   */
  private processRespawns(tick: Tick): void {
    const enemies = this.engine.entityManager.getByType('ENEMY');

    for (const enemy of enemies) {
      const enemyComp = enemy.getComponent<EnemyComponent>('ENEMY');
      if (!enemyComp) continue;

      // Only process dead enemies
      if (!enemyComp.isDead || enemyComp.diedAtTick === null) continue;

      // Check if respawn delay has elapsed
      const ticksSinceDeath = tick - enemyComp.diedAtTick;
      if (ticksSinceDeath >= this.config.respawnDelayTicks) {
        // Respawn at a random edge position
        const newPosition = this.getEdgeSpawnPosition();
        enemyComp.respawn(newPosition.x, newPosition.y);

        this.engine.eventBus.emit('ENEMY_SPAWN', tick, {
          sourceEntityId: enemy.id,
          targetEntityId: enemy.id,
          data: {
            enemyId: enemy.id,
            position: newPosition,
            isRespawn: true,
            message: 'Enemy respawned after being killed',
          },
        });
      }
    }
  }

  /**
   * Removes enemies that have been on the map too long without targets.
   * This prevents enemy buildup when population drops significantly.
   */
  private cleanupEnemies(tick: Tick): void {
    const enemies = this.engine.entityManager.getByType('ENEMY');
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    // Calculate current target enemy count
    const targetEnemyCount = Math.floor(participants.length / this.config.enemiesPerPopulation);
    const excessEnemies = enemies.length - targetEnemyCount;

    // Remove excess enemies (those furthest from any participant)
    if (excessEnemies > 0) {
      const validTargets = this.getValidTargets(participants);

      // Sort enemies by distance to nearest target (furthest first)
      const enemiesWithDistance = enemies.map(enemy => {
        const comp = enemy.getComponent<EnemyComponent>('ENEMY');
        if (!comp) return { enemy, distance: Infinity };

        const nearest = this.findNearestTarget(comp.position, validTargets);
        const distance = nearest
          ? comp.distanceTo(nearest.position.x, nearest.position.y)
          : Infinity;

        return { enemy, distance };
      });

      enemiesWithDistance.sort((a, b) => b.distance - a.distance);

      // Remove the furthest enemies
      for (let i = 0; i < excessEnemies && i < enemiesWithDistance.length; i++) {
        const { enemy } = enemiesWithDistance[i];
        this.engine.entityManager.queueRemoval(enemy.id);

        this.engine.eventBus.emit('ENEMY_DESPAWN', tick, {
          targetEntityId: enemy.id,
          data: {
            enemyId: enemy.id,
            reason: 'Population decreased - excess enemy removed',
          },
        });
      }
    }
  }

  /**
   * Gets the danger range for this system.
   * Used by ShelterSystem to determine when participants should flee.
   */
  getDangerRange(): number {
    return this.config.dangerRange;
  }

  /**
   * Checks if any enemy is within danger range of a position.
   * Used by other systems to determine if a participant should seek shelter.
   *
   * @param x - X coordinate to check
   * @param y - Y coordinate to check
   * @returns true if any enemy is within danger range
   */
  isPositionInDanger(x: number, y: number): boolean {
    const enemies = this.engine.entityManager.getByType('ENEMY');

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
   * Gets the nearest enemy to a position.
   * Used by ShelterSystem for threat assessment.
   *
   * @param x - X coordinate to check from
   * @param y - Y coordinate to check from
   * @returns The enemy component and distance, or null if no enemies
   */
  getNearestEnemy(x: number, y: number): { enemy: EnemyComponent; distance: number } | null {
    const enemies = this.engine.entityManager.getByType('ENEMY');
    let nearest: { enemy: EnemyComponent; distance: number } | null = null;

    for (const enemy of enemies) {
      const enemyComp = enemy.getComponent<EnemyComponent>('ENEMY');
      if (!enemyComp) continue;

      const distance = enemyComp.distanceTo(x, y);
      if (!nearest || distance < nearest.distance) {
        nearest = { enemy: enemyComp, distance };
      }
    }

    return nearest;
  }
}
