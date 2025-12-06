/**
 * DroppedItemSystem - Handle pickup of dropped items.
 *
 * When participants die with assets in their inventory, those assets are
 * dropped at their death location as DROPPED_ITEM entities. This system
 * handles the pickup of those items by nearby participants.
 *
 * Pickup rules:
 * - Participant must be within 50px of dropped item
 * - Productive participants (age 3+) can pick up items
 * - Items are transferred to picker's inventory
 * - Dropped item entity is removed after pickup
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import {
  InventoryComponent,
  LifespanComponent,
  PositionComponent,
  DroppedItemComponent,
} from '@/lib/entities/base/Component';

/**
 * Configuration for the dropped item system.
 */
interface DroppedItemConfig {
  /** Maximum distance in pixels for pickup */
  pickupRange: number;
}

/**
 * DroppedItemSystem - Handles pickup of dropped items by nearby participants.
 */
export class DroppedItemSystem implements System {
  readonly name = 'DroppedItemSystem';
  readonly priority = SYSTEM_PRIORITIES.DROPPED_ITEM;

  private engine!: SimulationEngine;

  /** Configuration for pickup mechanics */
  private config: DroppedItemConfig = {
    pickupRange: 50,
  };

  /**
   * Initializes the system with engine references.
   */
  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  /**
   * Updates the system for one tick.
   * Checks all dropped items for nearby participants who can pick them up.
   */
  update(tick: Tick): void {
    // Get all dropped items
    const droppedItems = this.engine.entityManager.getByType('DROPPED_ITEM');
    if (droppedItems.length === 0) return;

    // Get all participants for pickup checks
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    // Process each dropped item
    for (const droppedItem of droppedItems) {
      const itemComp = droppedItem.getComponent<DroppedItemComponent>('DROPPED_ITEM');
      if (!itemComp) continue;

      // Find nearest eligible participant within pickup range
      const picker = this.findNearestPicker(itemComp, participants);
      if (picker) {
        this.pickupItem(picker.id, picker.inventory, droppedItem.id, itemComp, tick);
      }
    }
  }

  /**
   * Finds the nearest participant within pickup range who can pick up the item.
   *
   * @param itemComp - The dropped item component
   * @param participants - All participants to check
   * @returns The nearest eligible participant with their inventory, or null
   */
  private findNearestPicker(
    itemComp: DroppedItemComponent,
    participants: ReturnType<typeof this.engine.entityManager.getByType>
  ): { id: string; inventory: InventoryComponent } | null {
    let nearestPicker: { id: string; inventory: InventoryComponent; distance: number } | null =
      null;

    for (const participant of participants) {
      // Must be productive (age 3+)
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
      if (!lifespan || !lifespan.isProductive()) continue;

      // Must have inventory
      const inventory = participant.getComponent<InventoryComponent>('INVENTORY');
      if (!inventory) continue;

      // Check position
      const position = participant.getComponent<PositionComponent>('POSITION');
      if (!position) continue;

      // Calculate distance
      const distance = itemComp.distanceTo(position.x, position.y);

      // Must be within pickup range
      if (distance > this.config.pickupRange) continue;

      // Track nearest
      if (!nearestPicker || distance < nearestPicker.distance) {
        nearestPicker = { id: participant.id, inventory, distance };
      }
    }

    return nearestPicker;
  }

  /**
   * Picks up a dropped item: transfers to picker's inventory and removes item entity.
   *
   * @param pickerId - ID of the picking participant
   * @param inventory - Picker's inventory
   * @param droppedItemId - ID of the dropped item entity
   * @param itemComp - The dropped item component
   * @param tick - Current tick
   */
  private pickupItem(
    pickerId: string,
    inventory: InventoryComponent,
    droppedItemId: string,
    itemComp: DroppedItemComponent,
    tick: Tick
  ): void {
    // Add item to picker's inventory
    inventory.add(itemComp.itemType, itemComp.quantity);

    // Emit pickup event
    this.engine.eventBus.emit('ITEM_PICKED_UP', tick, {
      sourceEntityId: pickerId,
      targetEntityId: droppedItemId,
      data: {
        itemType: itemComp.itemType,
        quantity: itemComp.quantity,
        position: { ...itemComp.position },
      },
    });

    // Remove the dropped item entity
    this.engine.entityManager.queueRemoval(droppedItemId);
  }
}
