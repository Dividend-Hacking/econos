/**
 * HuntingSystem - Manages animal spawning and hunting.
 *
 * Animals:
 * - Spawn randomly on the map (respawn over time)
 * - Can be hunted by productive participants (YOUNG_ADULT, ADULT, OLD)
 * - Each animal yields 100 food when successfully hunted
 *
 * Hunting mechanics:
 * - Productive participants have a chance to hunt each tick
 * - Successful hunts remove the animal and add food to inventory
 *
 * This system runs after ProductionSystem and before MarketSystem,
 * allowing participants to hunt as an alternative food source.
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import {
  InventoryComponent,
  LifespanComponent,
  AnimalComponent,
} from '@/lib/entities/base/Component';

/**
 * Configuration for the hunting system.
 */
interface HuntingConfig {
  /** Maximum number of animals that can exist at once */
  maxAnimals: number;
  /** Chance per tick for a new animal to spawn (when below max) */
  spawnChance: number;
  /** Chance for a hunter to successfully catch an animal */
  huntSuccessChance: number;
  /** Grid size for positioning animals */
  gridSize: number;
}

/**
 * HuntingSystem - Handles animal spawning and hunting for food.
 */
export class HuntingSystem implements System {
  readonly name = 'HuntingSystem';
  readonly priority = SYSTEM_PRIORITIES.HUNTING;

  private engine!: SimulationEngine;

  /**
   * Default configuration values.
   */
  private config: HuntingConfig = {
    maxAnimals: 20,
    spawnChance: 0.15,      // 15% chance per tick to spawn when below max
    huntSuccessChance: 0.3, // 30% chance for a hunt attempt to succeed
    gridSize: 3000,         // Match the visual grid size
  };

  /**
   * Initializes the system with engine references.
   */
  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  /**
   * Updates the system for one tick.
   * Spawns new animals and processes hunting attempts.
   */
  update(tick: Tick): void {
    // Spawn new animals if below max
    this.spawnAnimals(tick);

    // Process hunting attempts by productive participants
    this.processHunting(tick);
  }

  /**
   * Spawns new animals on the map.
   * Animals spawn randomly when the population is below the maximum.
   */
  private spawnAnimals(tick: Tick): void {
    const animals = this.engine.entityManager.getByType('ANIMAL');
    const currentCount = animals.length;

    // Only spawn if below max
    if (currentCount >= this.config.maxAnimals) return;

    // Check spawn chance
    if (this.engine.random.next() < this.config.spawnChance) {
      this.createAnimal(tick);
    }
  }

  /**
   * Creates a new animal entity at a random position on the map.
   */
  private createAnimal(tick: Tick): void {
    const animal = this.engine.entityManager.create('ANIMAL', tick);

    // Random position within the grid
    const padding = 100;
    const x = padding + this.engine.random.nextInt(0, this.config.gridSize - padding * 2);
    const y = padding + this.engine.random.nextInt(0, this.config.gridSize - padding * 2);

    const animalComponent = new AnimalComponent(x, y);
    animal.addComponent(animalComponent);

    // Index the component
    this.engine.entityManager.indexComponent(animal.id, 'ANIMAL');

    // Emit spawn event
    this.engine.eventBus.emit('ANIMAL_SPAWN', tick, {
      targetEntityId: animal.id,
      data: {
        animalId: animal.id,
        position: { x, y },
        foodYield: animalComponent.foodYield,
      },
    });
  }

  /**
   * Processes hunting attempts by productive participants.
   * Each productive participant has a chance to hunt an animal.
   */
  private processHunting(tick: Tick): void {
    const animals = this.engine.entityManager.getByType('ANIMAL');
    if (animals.length === 0) return;

    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    // Track which animals have been hunted this tick
    const huntedAnimalIds = new Set<string>();

    for (const participant of participants) {
      // Check if participant is productive (can hunt)
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
      if (!lifespan || !lifespan.isProductive()) continue;

      // Each productive participant has a small chance to attempt hunting
      // We make this chance lower so not everyone hunts every tick
      const huntAttemptChance = 0.2; // 20% chance to even try hunting
      if (this.engine.random.next() > huntAttemptChance) continue;

      // Find an available animal (not yet hunted this tick)
      let targetAnimal = null;
      for (const animal of animals) {
        if (!huntedAnimalIds.has(animal.id)) {
          targetAnimal = animal;
          break;
        }
      }

      if (!targetAnimal) break; // No more animals to hunt

      // Check if hunt is successful
      if (this.engine.random.next() < this.config.huntSuccessChance) {
        const animalComp = targetAnimal.getComponent<AnimalComponent>('ANIMAL');
        const foodYield = animalComp?.foodYield || 100;

        // Add food to hunter's inventory
        const inventory = participant.getComponent<InventoryComponent>('INVENTORY');
        if (inventory) {
          inventory.add('food', foodYield);
        }

        // Mark animal as hunted
        huntedAnimalIds.add(targetAnimal.id);

        // Emit hunt event
        this.engine.eventBus.emit('HUNT', tick, {
          sourceEntityId: participant.id,
          targetEntityId: targetAnimal.id,
          data: {
            hunterId: participant.id,
            animalId: targetAnimal.id,
            foodYield,
            hunterLifeStage: lifespan.getLifeStage(),
          },
        });

        // Remove the animal entity
        this.engine.entityManager.queueRemoval(targetAnimal.id);
      }
    }
  }
}
