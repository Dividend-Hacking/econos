/**
 * PopulationSystem - Aging and Death Management
 *
 * This system handles the lifecycle of participants in the 10-tick lifespan model:
 * - Aging: Participants age one tick at a time
 * - Deaths: Participants die at age 10 or when health reaches 0
 * - Orphaning: When adults die, their children become orphans
 * - Life stage transitions: Children gain work capacity when becoming young adults
 *
 * Life stages (10-tick lifespan):
 * - CHILD (age 0-2): Cannot work, needs to be fed by parents
 * - YOUNG_ADULT (age 3-5): Can work, cannot reproduce
 * - ADULT (age 6-8): Can work and reproduce
 * - OLD (age 9): Can work, cannot reproduce
 * - Death at age 10
 *
 * Note: Birth/reproduction is handled by ReproductionSystem.
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { Entity } from '@/lib/entities/base/Entity';
import { SYSTEM_PRIORITIES } from './index';
import {
  WalletComponent,
  InventoryComponent,
  LifespanComponent,
  LaborComponent,
  NeedsComponent,
  FamilyComponent,
  PositionComponent,
  DroppedItemComponent,
} from '@/lib/entities/base/Component';

/**
 * PopulationSystem class - manages participant aging and deaths.
 * Births are now handled by ReproductionSystem.
 */
export class PopulationSystem implements System {
  readonly name = 'PopulationSystem';
  readonly priority = SYSTEM_PRIORITIES.POPULATION;

  private engine!: SimulationEngine;

  /**
   * Initializes the system with engine references.
   */
  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  /**
   * Updates the system for one tick.
   * Processes aging, life stage transitions, and deaths.
   */
  update(tick: Tick): void {
    this.processAging(tick);
    this.processLifeStageTransitions(tick);
    this.processDeaths(tick);
  }

  /**
   * Ages all participants by one tick.
   * Also applies health decay based on conditions.
   */
  private processAging(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
      const needs = participant.getComponent<NeedsComponent>('NEEDS');

      if (lifespan) {
        // Age the participant
        lifespan.tick();

        // Apply additional health effects based on needs
        if (needs) {
          // Decay needs
          needs.tick();

          // Starvation damages health
          if (needs.isStarving()) {
            lifespan.damage(0.5);
          }

          // Good wellbeing can heal slightly
          if (needs.getWellbeing() > 80) {
            lifespan.heal(0.1);
          }
        }
      }
    }
  }

  /**
   * Handles life stage transitions.
   * When a child becomes a young adult (age 3), they gain labor capacity.
   * Also removes children from parent's dependency list when they become adults.
   */
  private processLifeStageTransitions(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
      const labor = participant.getComponent<LaborComponent>('LABOR');
      const family = participant.getComponent<FamilyComponent>('FAMILY');

      if (!lifespan) continue;

      // Check for transition from CHILD to YOUNG_ADULT (age 3)
      // Children start with labor capacity 0, gain it at age 3
      if (lifespan.age === 3 && labor && labor.capacity === 0) {
        // Grant labor capacity - they can now work
        labor.capacity = 1;

        // If they had a parent, remove from parent's children list
        if (family && family.parentId) {
          const parent = this.engine.entityManager.get(family.parentId);
          if (parent) {
            const parentFamily = parent.getComponent<FamilyComponent>('FAMILY');
            if (parentFamily) {
              parentFamily.removeChild(participant.id);
            }
          }
          // Clear parent reference - they are independent now
          family.parentId = null;
        }

        // If orphan with caretaker, release caretaker
        if (family && family.isOrphan && family.caretakerId) {
          family.removeCaretaker();
          family.isOrphan = false; // No longer needs orphan status
        }
      }
    }
  }

  /**
   * Processes deaths for participants who have reached end of life.
   * In the 10-tick lifespan model, death occurs at age 10 or when health <= 0.
   * Handles orphaning of children when adults die.
   * Drops assets at death location for other participants to pick up.
   */
  private processDeaths(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');

      if (lifespan && lifespan.shouldDie()) {
        // Get participant's wealth and inventory
        const wallet = participant.getComponent<WalletComponent>('WALLET');
        const inventory = participant.getComponent<InventoryComponent>('INVENTORY');
        const family = participant.getComponent<FamilyComponent>('FAMILY');
        const position = participant.getComponent<PositionComponent>('POSITION');
        const wealth = wallet?.balance || 0;

        // Handle orphaning of children
        if (family && family.childrenIds.length > 0) {
          this.orphanChildren(participant.id, family, inventory, tick);
        }

        // Drop assets at death location
        if (inventory && position) {
          this.dropAssets(participant.id, inventory, position, tick);
        }

        // Queue for removal
        this.engine.entityManager.queueRemoval(participant.id);

        // Emit death event
        this.engine.eventBus.emit('DEATH', tick, {
          sourceEntityId: participant.id,
          data: {
            age: lifespan.age,
            lifeStage: lifespan.getLifeStage(),
            wealth,
            causeOfDeath: lifespan.health <= 0 ? 'starvation' : 'age',
          },
        });
      }
    }
  }

  /**
   * Asset types that can be dropped on death.
   * These are inventory items that provide production bonuses.
   */
  private static readonly DROPPABLE_ASSETS = ['MiningAsset', 'FarmingAsset', 'WeaponAsset'];

  /**
   * Drops assets at the death location for other participants to pick up.
   * Creates DROPPED_ITEM entities for each asset type the participant had.
   *
   * @param participantId - The ID of the dying participant
   * @param inventory - The participant's inventory
   * @param position - The participant's position
   * @param tick - The current tick
   */
  private dropAssets(
    participantId: string,
    inventory: InventoryComponent,
    position: PositionComponent,
    tick: Tick
  ): void {
    for (const assetType of PopulationSystem.DROPPABLE_ASSETS) {
      const quantity = inventory.getQuantity(assetType);
      if (quantity > 0) {
        // Create dropped item entity at death position
        const droppedItem = new Entity('DROPPED_ITEM', `dropped_${assetType}_${Date.now()}`);

        droppedItem.addComponent(
          new DroppedItemComponent(position.x, position.y, assetType, quantity, tick)
        );

        // Register with entity manager
        this.engine.entityManager.add(droppedItem);
        this.engine.entityManager.indexComponent(droppedItem.id, 'DROPPED_ITEM');

        // Emit drop event
        this.engine.eventBus.emit('ITEM_DROPPED', tick, {
          sourceEntityId: participantId,
          targetEntityId: droppedItem.id,
          data: {
            itemType: assetType,
            quantity,
            position: { x: position.x, y: position.y },
          },
        });
      }
    }
  }

  /**
   * Marks children as orphans and distributes parent's food to them.
   *
   * @param parentId - The ID of the dying parent
   * @param family - The parent's FamilyComponent
   * @param inventory - The parent's InventoryComponent
   * @param tick - The current tick
   */
  private orphanChildren(
    parentId: string,
    family: FamilyComponent,
    inventory: InventoryComponent | undefined,
    tick: Tick
  ): void {
    // Distribute parent's food equally among children
    const foodAvailable = inventory?.getQuantity('food') || 0;
    const childCount = family.childrenIds.length;
    const foodPerChild = childCount > 0 ? Math.floor(foodAvailable / childCount) : 0;

    for (const childId of family.childrenIds) {
      const child = this.engine.entityManager.get(childId);
      if (!child) continue;

      const childFamily = child.getComponent<FamilyComponent>('FAMILY');
      const childLifespan = child.getComponent<LifespanComponent>('LIFESPAN');

      if (childFamily) {
        // Only mark as orphan if still a child (age 0-2)
        if (childLifespan && childLifespan.getLifeStage() === 'CHILD') {
          childFamily.becomeOrphan();

          // Give child their share of parent's food
          if (foodPerChild > 0) {
            const childInventory = child.getComponent<InventoryComponent>('INVENTORY');
            if (childInventory) {
              childInventory.add('food', foodPerChild);
            }
          }
        } else {
          // Child is already an adult, just clear parent reference
          childFamily.parentId = null;
        }
      }
    }
  }
}
