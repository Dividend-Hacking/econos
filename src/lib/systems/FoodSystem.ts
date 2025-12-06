/**
 * FoodSystem - Manages food consumption and starvation.
 *
 * Food requirements:
 * - Every participant needs 10 food units per tick to survive
 * - Mine workers need 15 food per tick (1.5x multiplier)
 * - Food is consumed from the participant's inventory
 *
 * Feeding priority:
 * 1. Parents feed their children first (10 food each from parent's inventory)
 * 2. Parents then feed themselves
 * 3. Community care: orphans can be adopted/fed by adults with excess food
 *
 * Starvation:
 * - Participants without food take health damage (5 per tick)
 * - Continued starvation leads to death
 *
 * This system runs after MarketSystem (so trading happens first) and before
 * ConsumptionSystem (which handles other non-food consumption).
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import {
  InventoryComponent,
  LifespanComponent,
  NeedsComponent,
  FamilyComponent,
  PositionComponent,
} from '@/lib/entities/base/Component';
import type { MiningSystem } from './MiningSystem';

/**
 * Configuration for the food system.
 */
interface FoodConfig {
  /** Food units required per tick per participant */
  foodPerTick: number;
  /** Health damage per tick when starving */
  starvationDamage: number;
  /** Minimum food surplus for an adult to consider adopting an orphan */
  minFoodForAdoption: number;
}

/**
 * FoodSystem - Handles food distribution and starvation.
 */
export class FoodSystem implements System {
  readonly name = 'FoodSystem';
  readonly priority = SYSTEM_PRIORITIES.FOOD;

  private engine!: SimulationEngine;
  /** Reference to MiningSystem for checking mine worker status */
  private miningSystem: MiningSystem | null = null;

  /**
   * Default configuration values.
   */
  private config: FoodConfig = {
    foodPerTick: 10,
    starvationDamage: 5,
    minFoodForAdoption: 30, // Need at least 30 food to consider adopting (for self + orphan + buffer)
  };

  /**
   * Initializes the system with engine references.
   * Gets reference to MiningSystem for mine worker food calculations.
   */
  initialize(engine: SimulationEngine): void {
    this.engine = engine;
    // Get MiningSystem reference for checking mine worker status
    // Note: This is set after all systems are initialized
    this.miningSystem = engine.getSystem<MiningSystem>('MiningSystem') ?? null;
  }

  /**
   * Updates the system for one tick.
   * Processes food consumption in priority order.
   */
  update(tick: Tick): void {
    // 0. Update child positions to follow their parents
    this.updateChildPositions();

    // 1. Parents feed their children
    this.feedChildren(tick);

    // 2. All participants feed themselves
    this.feedSelf(tick);

    // 3. Community care for orphans
    this.careForOrphans(tick);

    // 4. Apply starvation damage to those who couldn't eat
    this.processStarvation(tick);
  }

  /**
   * Updates child positions to follow their parent.
   * Children (age 0-2) can't work, so they stay with their parent
   * who is their source of food.
   */
  private updateChildPositions(): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const family = participant.getComponent<FamilyComponent>('FAMILY');
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');

      // Only process children (CHILD life stage)
      if (!family || !lifespan || lifespan.getLifeStage() !== 'CHILD') continue;

      // Skip orphans (no parent to follow)
      if (family.isOrphan || !family.parentId) continue;

      const parent = this.engine.entityManager.get(family.parentId);
      if (!parent) continue;

      const parentPosition = parent.getComponent<PositionComponent>('POSITION');
      const childPosition = participant.getComponent<PositionComponent>('POSITION');

      if (parentPosition && childPosition) {
        // Follow parent with slight offset to not overlap completely
        const angle = Math.random() * Math.PI * 2;
        const offset = 15 + Math.random() * 10; // 15-25px from parent
        childPosition.x = parentPosition.x + Math.cos(angle) * offset;
        childPosition.y = parentPosition.y + Math.sin(angle) * offset;
      }
    }
  }

  /**
   * Parents feed their children from their own inventory.
   * Each child needs 10 food per tick.
   */
  private feedChildren(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const family = participant.getComponent<FamilyComponent>('FAMILY');
      const inventory = participant.getComponent<InventoryComponent>('INVENTORY');

      // Skip if no family component or no children
      if (!family || family.childrenIds.length === 0) continue;
      if (!inventory) continue;

      // Feed each child
      for (const childId of family.childrenIds) {
        const child = this.engine.entityManager.get(childId);
        if (!child) continue;

        const childNeeds = child.getComponent<NeedsComponent>('NEEDS');
        if (!childNeeds) continue;

        // Try to provide food from parent's inventory
        const foodNeeded = this.config.foodPerTick;
        const foodAvailable = inventory.getQuantity('food');

        if (foodAvailable >= foodNeeded) {
          // Parent has enough food for this child
          inventory.remove('food', foodNeeded);
          childNeeds.eat(foodNeeded * 10); // Convert food to nutrition value
        } else if (foodAvailable > 0) {
          // Parent has some food but not enough - give what they have
          inventory.remove('food', foodAvailable);
          childNeeds.eat(foodAvailable * 10);
        }
        // If no food, child will go hungry (handled in processStarvation)
      }
    }
  }

  /**
   * All participants try to feed themselves from their own inventory.
   * Mine workers consume 1.5x normal food (15 instead of 10).
   */
  private feedSelf(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const inventory = participant.getComponent<InventoryComponent>('INVENTORY');
      const needs = participant.getComponent<NeedsComponent>('NEEDS');
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');

      if (!inventory || !needs) continue;

      // Children are fed by parents, skip self-feeding
      // But orphaned children need to try to feed themselves
      const family = participant.getComponent<FamilyComponent>('FAMILY');
      const isChild = lifespan && lifespan.getLifeStage() === 'CHILD';
      const hasParent = family && family.parentId !== null && !family.isOrphan;

      // Skip children who have parents (they were already fed above)
      if (isChild && hasParent) continue;

      // Calculate food needed - mine workers consume 1.5x (15 instead of 10)
      let foodNeeded = this.config.foodPerTick;
      if (this.miningSystem?.isWorkerInMine(participant.id)) {
        foodNeeded = Math.ceil(foodNeeded * this.miningSystem.getFoodMultiplier());
      }

      const foodAvailable = inventory.getQuantity('food');

      if (foodAvailable >= foodNeeded) {
        inventory.remove('food', foodNeeded);
        needs.eat(foodNeeded * 10);
      } else if (foodAvailable > 0) {
        // Eat what's available
        inventory.remove('food', foodAvailable);
        needs.eat(foodAvailable * 10);
      }
    }
  }

  /**
   * Community care for orphans.
   * Adults with excess food can "adopt" orphans and feed them.
   */
  private careForOrphans(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    // Find orphans who need care
    const orphansNeedingCare: Array<{ id: string; needs: NeedsComponent }> = [];

    for (const participant of participants) {
      const family = participant.getComponent<FamilyComponent>('FAMILY');
      const needs = participant.getComponent<NeedsComponent>('NEEDS');
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');

      if (!family || !needs || !lifespan) continue;

      // Is this a starving orphan?
      const isChild = lifespan.getLifeStage() === 'CHILD';
      if (isChild && family.isOrphan && needs.isStarving()) {
        orphansNeedingCare.push({ id: participant.id, needs });
      }
    }

    if (orphansNeedingCare.length === 0) return;

    // Find adults with excess food who can help
    for (const orphan of orphansNeedingCare) {
      const orphanEntity = this.engine.entityManager.get(orphan.id);
      if (!orphanEntity) continue;

      const orphanFamily = orphanEntity.getComponent<FamilyComponent>('FAMILY');
      if (!orphanFamily) continue;

      // If orphan already has a caretaker, try them first
      if (orphanFamily.caretakerId) {
        const caretaker = this.engine.entityManager.get(orphanFamily.caretakerId);
        if (caretaker) {
          const caretakerInventory = caretaker.getComponent<InventoryComponent>('INVENTORY');
          if (caretakerInventory && caretakerInventory.getQuantity('food') >= this.config.foodPerTick) {
            caretakerInventory.remove('food', this.config.foodPerTick);
            orphan.needs.eat(this.config.foodPerTick * 10);
            continue;
          }
        }
        // Caretaker can't help anymore, remove them
        orphanFamily.removeCaretaker();
      }

      // Find a new potential caretaker
      for (const participant of participants) {
        if (participant.id === orphan.id) continue;

        const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
        const inventory = participant.getComponent<InventoryComponent>('INVENTORY');

        // Must be productive (not a child) and have enough food
        if (!lifespan || !lifespan.isProductive()) continue;
        if (!inventory) continue;

        const foodAvailable = inventory.getQuantity('food');
        if (foodAvailable >= this.config.minFoodForAdoption) {
          // This adult can help the orphan
          inventory.remove('food', this.config.foodPerTick);
          orphan.needs.eat(this.config.foodPerTick * 10);

          // Assign as caretaker
          orphanFamily.assignCaretaker(participant.id);

          // Emit adoption event
          this.engine.eventBus.emit('ADOPTION', tick, {
            sourceEntityId: participant.id,
            targetEntityId: orphan.id,
            data: {
              caretakerId: participant.id,
              orphanId: orphan.id,
              foodProvided: this.config.foodPerTick,
            },
          });

          break; // Move to next orphan
        }
      }
    }
  }

  /**
   * Applies starvation damage to participants who didn't get enough food.
   */
  private processStarvation(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const needs = participant.getComponent<NeedsComponent>('NEEDS');
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');

      if (!needs || !lifespan) continue;

      // Apply natural hunger decay
      needs.tick();

      // Check if starving
      if (needs.isStarving()) {
        // Apply starvation damage
        lifespan.damage(this.config.starvationDamage);

        // Emit starvation event
        this.engine.eventBus.emit('STARVATION', tick, {
          targetEntityId: participant.id,
          data: {
            participantId: participant.id,
            nutrition: needs.nutrition,
            health: lifespan.health,
            damage: this.config.starvationDamage,
            lifeStage: lifespan.getLifeStage(),
          },
        });
      }
    }
  }
}
