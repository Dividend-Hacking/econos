/**
 * ConsumptionSystem - Resource Consumption
 *
 * This system handles participants consuming resources:
 * - Nutritional resources (food) satisfy nutrition needs
 * - Desired manufactured goods satisfy comfort needs
 * - Consumption drives demand in the economy
 *
 * Participants prioritize:
 * 1. Food (survival)
 * 2. Shelter-related goods
 * 3. Comfort goods (luxury)
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import {
  WalletComponent,
  InventoryComponent,
  NeedsComponent,
} from '@/lib/entities/base/Component';

/**
 * ConsumptionSystem class - manages resource consumption.
 */
export class ConsumptionSystem implements System {
  readonly name = 'ConsumptionSystem';
  readonly priority = SYSTEM_PRIORITIES.CONSUMPTION;

  private engine!: SimulationEngine;

  /**
   * Initializes the system with engine references.
   */
  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  /**
   * Updates the system for one tick.
   * Processes consumption for all participants.
   */
  update(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      this.processConsumption(participant.id, tick);
    }
  }

  /**
   * Processes consumption for a single participant.
   * Tries to satisfy needs by consuming from inventory.
   */
  private processConsumption(participantId: string, tick: Tick): void {
    const participant = this.engine.entityManager.get(participantId);
    if (!participant) return;

    const inventory = participant.getComponent<InventoryComponent>('INVENTORY');
    const needs = participant.getComponent<NeedsComponent>('NEEDS');
    const wallet = participant.getComponent<WalletComponent>('WALLET');

    if (!inventory || !needs) return;

    // 1. Try to consume food if hungry
    if (needs.nutrition < 80) {
      this.consumeFood(participantId, inventory, needs, tick);
    }

    // 2. Try to consume comfort goods if unsatisfied
    if (needs.comfort < 50) {
      this.consumeComfortGoods(participantId, inventory, needs, tick);
    }
  }

  /**
   * Attempts to consume food from inventory.
   */
  private consumeFood(
    participantId: string,
    inventory: InventoryComponent,
    needs: NeedsComponent,
    tick: Tick
  ): void {
    // List of food resources (from config)
    const foodResources = this.engine.config.resources.grown
      .filter((r) => r.isNutritional)
      .map((r) => ({ name: r.name, value: r.nutritionalValue || 10 }));

    // Try each food type
    for (const food of foodResources) {
      if (inventory.has(food.name, 1)) {
        // Consume 1 unit
        inventory.remove(food.name, 1);

        // Satisfy nutrition need
        needs.eat(food.value);

        // Emit consumption event
        this.engine.eventBus.emit('CONSUMPTION', tick, {
          sourceEntityId: participantId,
          data: {
            resource: food.name,
            quantity: 1,
            nutritionGained: food.value,
          },
        });

        // Stop if satisfied
        if (needs.nutrition >= 100) break;
      }
    }
  }

  /**
   * Attempts to consume comfort goods from inventory.
   */
  private consumeComfortGoods(
    participantId: string,
    inventory: InventoryComponent,
    needs: NeedsComponent,
    tick: Tick
  ): void {
    // List of desired goods (from config)
    const desiredGoods = this.engine.config.resources.manufactured
      .filter((r) => !r.isProductive)
      .map((r) => ({ name: r.name, value: r.utilityValue || 10 }));

    // Try each desired good
    for (const good of desiredGoods) {
      if (inventory.has(good.name, 1)) {
        // Consume 1 unit
        inventory.remove(good.name, 1);

        // Add comfort
        needs.addComfort(good.value);

        // Emit consumption event
        this.engine.eventBus.emit('CONSUMPTION', tick, {
          sourceEntityId: participantId,
          data: {
            resource: good.name,
            quantity: 1,
            comfortGained: good.value,
          },
        });

        // Stop if satisfied
        if (needs.comfort >= 100) break;
      }
    }
  }
}
