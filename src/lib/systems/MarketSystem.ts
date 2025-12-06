/**
 * MarketSystem - Trading and Price Discovery
 *
 * This system handles the market economy:
 * - Participants buy resources they need
 * - Participants sell resources they have excess of
 * - Prices adjust based on supply and demand
 *
 * Simplified model for first iteration:
 * - Central market with aggregate supply/demand
 * - Prices adjust slowly toward equilibrium
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import { WalletComponent, InventoryComponent, NeedsComponent } from '@/lib/entities/base/Component';

export class MarketSystem implements System {
  readonly name = 'MarketSystem';
  readonly priority = SYSTEM_PRIORITIES.MARKET;

  private engine!: SimulationEngine;

  /** Current market prices */
  private prices: Map<string, number> = new Map();

  initialize(engine: SimulationEngine): void {
    this.engine = engine;
    this.initializePrices();
  }

  /**
   * Initializes prices from config.
   */
  private initializePrices(): void {
    const config = this.engine.config.resources;

    for (const mineral of config.minerals) {
      this.prices.set(mineral.name, mineral.basePrice);
    }
    for (const grown of config.grown) {
      this.prices.set(grown.name, grown.basePrice);
    }
    for (const refined of config.refined) {
      this.prices.set(refined.name, refined.basePrice);
    }
    for (const manufactured of config.manufactured) {
      this.prices.set(manufactured.name, manufactured.basePrice);
    }
  }

  update(tick: Tick): void {
    // Process buying (participants try to acquire what they need)
    this.processBuying(tick);

    // Update prices based on supply/demand (simplified)
    this.updatePrices(tick);
  }

  /**
   * Processes buying for participants who need resources.
   */
  private processBuying(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const wallet = participant.getComponent<WalletComponent>('WALLET');
      const inventory = participant.getComponent<InventoryComponent>('INVENTORY');
      const needs = participant.getComponent<NeedsComponent>('NEEDS');

      if (!wallet || !inventory || !needs) continue;

      // If hungry, try to buy food
      if (needs.nutrition < 50) {
        this.buyFood(participant.id, wallet, inventory, tick);
      }
    }
  }

  /**
   * Attempts to buy food for a participant.
   */
  private buyFood(
    participantId: string,
    wallet: WalletComponent,
    inventory: InventoryComponent,
    tick: Tick
  ): void {
    const foodResources = this.engine.config.resources.grown
      .filter((r) => r.isNutritional)
      .sort((a, b) => a.basePrice - b.basePrice); // Cheapest first

    for (const food of foodResources) {
      const price = this.prices.get(food.name) || food.basePrice;

      // Can afford?
      if (wallet.canAfford(price)) {
        // Buy 1 unit
        wallet.withdraw(price);
        inventory.add(food.name, 1);

        this.engine.eventBus.emit('MARKET_TRADE', tick, {
          sourceEntityId: participantId,
          data: {
            action: 'BUY',
            resource: food.name,
            quantity: 1,
            price,
          },
        });

        break; // Only buy one food item per tick
      }
    }
  }

  /**
   * Updates prices based on supply and demand.
   * Simplified: random walk with mean reversion to base price.
   */
  private updatePrices(tick: Tick): void {
    for (const [resource, currentPrice] of this.prices) {
      // Find base price
      let basePrice = currentPrice;
      const allResources = [
        ...this.engine.config.resources.minerals,
        ...this.engine.config.resources.grown,
        ...this.engine.config.resources.refined,
        ...this.engine.config.resources.manufactured,
      ];
      const config = allResources.find((r) => r.name === resource);
      if (config) basePrice = config.basePrice;

      // Random walk with mean reversion
      const change = this.engine.random.nextFloat(-0.02, 0.02);
      const reversion = (basePrice - currentPrice) * 0.01;
      const newPrice = Math.max(1, currentPrice * (1 + change) + reversion);

      this.prices.set(resource, newPrice);
    }
  }

  /**
   * Gets the current price of a resource.
   */
  getPrice(resource: string): number {
    return this.prices.get(resource) || 0;
  }

  /**
   * Gets all current prices.
   */
  getAllPrices(): Record<string, number> {
    return Object.fromEntries(this.prices);
  }
}
