/**
 * MarketSystem - Trading and Price Discovery
 *
 * In this gold-standard economy:
 * - Participants SELL resources they produce to earn money
 * - Participants BUY resources they need (food, goods)
 * - Prices adjust based on actual supply and demand
 * - No central bank money printing - all money comes from gold
 *
 * This is the PRIMARY way participants earn money after gold conversion:
 * 1. Participant produces resources (mining, farming, etc.)
 * 2. Participant sells resources on market
 * 3. Other participants with money buy those resources
 *
 * Price Discovery:
 * - Supply = total quantity available for sale
 * - Demand = total quantity wanted by buyers
 * - Price goes UP when demand > supply
 * - Price goes DOWN when supply > demand
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import { WalletComponent, InventoryComponent, NeedsComponent } from '@/lib/entities/base/Component';

/**
 * A sell order on the market.
 */
interface SellOrder {
  sellerId: string;
  resource: string;
  quantity: number;
  minPrice: number; // Won't sell below this
}

/**
 * A buy order on the market.
 */
interface BuyOrder {
  buyerId: string;
  resource: string;
  quantity: number;
  maxPrice: number; // Won't pay above this
}

export class MarketSystem implements System {
  readonly name = 'MarketSystem';
  readonly priority = SYSTEM_PRIORITIES.MARKET;

  private engine!: SimulationEngine;

  /** Current market prices */
  private prices: Map<string, number> = new Map();

  /** Track supply (quantity available) per resource */
  private supply: Map<string, number> = new Map();

  /** Track demand (quantity wanted) per resource */
  private demand: Map<string, number> = new Map();

  /** Total traded value this tick */
  private tickTradeVolume: number = 0;

  /** Total trades count this tick */
  private tickTradeCount: number = 0;

  initialize(engine: SimulationEngine): void {
    this.engine = engine;
    this.initializePrices();
  }

  /**
   * Initializes prices from config.
   * Also sets base prices for asset items.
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

    // Set base prices for asset items (tradeable inventory items)
    // Assets are valuable because they provide production bonuses
    this.prices.set('MiningAsset', 50);   // +1 mineral/tick, valuable for miners
    this.prices.set('FarmingAsset', 50);  // +10 food/harvest, valuable for farmers
    this.prices.set('WeaponAsset', 30);   // No current effect, lower value
  }

  update(tick: Tick): void {
    // Reset tick stats
    this.tickTradeVolume = 0;
    this.tickTradeCount = 0;
    this.supply.clear();
    this.demand.clear();

    // Collect sell orders from participants with excess resources
    const sellOrders = this.collectSellOrders();

    // Collect buy orders from participants who need resources
    const buyOrders = this.collectBuyOrders();

    // Record supply/demand for price discovery
    this.recordSupplyDemand(sellOrders, buyOrders);

    // Match orders and execute trades
    this.matchOrders(sellOrders, buyOrders, tick);

    // Update prices based on supply/demand
    this.updatePrices(tick);
  }

  /**
   * Collects sell orders from participants.
   * Participants sell resources they have in excess.
   */
  private collectSellOrders(): SellOrder[] {
    const orders: SellOrder[] = [];
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const inventory = participant.getComponent<InventoryComponent>('INVENTORY');
      if (!inventory) continue;

      // Check each resource in inventory
      for (const [resourceName, quantity] of inventory.items) {
        // Skip gold - it goes to bank, not market
        if (resourceName === 'Gold') continue;

        // Keep some reserve for own use
        const reserveAmount = this.getReserveAmount(resourceName);
        const excessQuantity = quantity - reserveAmount;

        if (excessQuantity > 0.1) {
          // Sell excess at current market price or slightly below
          const currentPrice = this.prices.get(resourceName) || 1;
          const minPrice = currentPrice * 0.8; // Willing to sell 20% below market

          orders.push({
            sellerId: participant.id,
            resource: resourceName,
            quantity: excessQuantity,
            minPrice,
          });
        }
      }
    }

    return orders;
  }

  /**
   * Collects buy orders from participants.
   * Participants buy resources they need for consumption or production.
   */
  private collectBuyOrders(): BuyOrder[] {
    const orders: BuyOrder[] = [];
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const wallet = participant.getComponent<WalletComponent>('WALLET');
      const needs = participant.getComponent<NeedsComponent>('NEEDS');
      const inventory = participant.getComponent<InventoryComponent>('INVENTORY');

      if (!wallet || !inventory) continue;

      // Don't buy if broke
      if (wallet.balance < 1) continue;

      // Priority 1: Buy food if hungry
      if (needs && needs.nutrition < 70) {
        const foodOrders = this.createFoodOrders(participant.id, wallet, needs, inventory);
        orders.push(...foodOrders);
      }

      // Priority 2: Buy production inputs if have money left
      if (wallet.balance > 50) {
        const inputOrders = this.createProductionInputOrders(participant.id, wallet, inventory);
        orders.push(...inputOrders);
      }
    }

    return orders;
  }

  /**
   * Creates buy orders for food resources.
   */
  private createFoodOrders(
    buyerId: string,
    wallet: WalletComponent,
    needs: NeedsComponent,
    inventory: InventoryComponent
  ): BuyOrder[] {
    const orders: BuyOrder[] = [];
    const foodResources = this.engine.config.resources.grown.filter((r) => r.isNutritional);

    // More hungry = willing to pay more
    const urgency = (100 - needs.nutrition) / 100;
    const maxSpend = wallet.balance * 0.3; // Spend up to 30% on food

    for (const food of foodResources) {
      const currentPrice = this.prices.get(food.name) || food.basePrice;
      const maxPrice = currentPrice * (1 + urgency); // Pay up to 2x when starving
      const quantityWanted = Math.min(5, maxSpend / currentPrice);

      if (quantityWanted >= 0.1 && wallet.canAfford(currentPrice * 0.5)) {
        orders.push({
          buyerId,
          resource: food.name,
          quantity: quantityWanted,
          maxPrice,
        });
      }
    }

    return orders;
  }

  /**
   * Creates buy orders for production inputs.
   * Industrial workers need refined materials, etc.
   */
  private createProductionInputOrders(
    buyerId: string,
    wallet: WalletComponent,
    inventory: InventoryComponent
  ): BuyOrder[] {
    const orders: BuyOrder[] = [];

    // Check what refined/manufactured goods might be useful
    const allRefined = this.engine.config.resources.refined;

    for (const refined of allRefined) {
      const currentQty = inventory.getQuantity(refined.name);

      // If we have very little, try to buy some
      if (currentQty < 2) {
        const currentPrice = this.prices.get(refined.name) || refined.basePrice;
        const maxSpend = wallet.balance * 0.1; // Spend up to 10% per input

        if (wallet.canAfford(currentPrice)) {
          orders.push({
            buyerId,
            resource: refined.name,
            quantity: Math.min(2, maxSpend / currentPrice),
            maxPrice: currentPrice * 1.1,
          });
        }
      }
    }

    return orders;
  }

  /**
   * Records supply and demand for price discovery.
   */
  private recordSupplyDemand(sellOrders: SellOrder[], buyOrders: BuyOrder[]): void {
    for (const order of sellOrders) {
      const current = this.supply.get(order.resource) || 0;
      this.supply.set(order.resource, current + order.quantity);
    }

    for (const order of buyOrders) {
      const current = this.demand.get(order.resource) || 0;
      this.demand.set(order.resource, current + order.quantity);
    }
  }

  /**
   * Matches buy orders with sell orders and executes trades.
   */
  private matchOrders(sellOrders: SellOrder[], buyOrders: BuyOrder[], tick: Tick): void {
    // Group orders by resource
    const sellByResource = new Map<string, SellOrder[]>();
    const buyByResource = new Map<string, BuyOrder[]>();

    for (const order of sellOrders) {
      if (!sellByResource.has(order.resource)) {
        sellByResource.set(order.resource, []);
      }
      sellByResource.get(order.resource)!.push(order);
    }

    for (const order of buyOrders) {
      if (!buyByResource.has(order.resource)) {
        buyByResource.set(order.resource, []);
      }
      buyByResource.get(order.resource)!.push(order);
    }

    // Match orders for each resource
    for (const [resource, sells] of sellByResource) {
      const buys = buyByResource.get(resource);
      if (!buys || buys.length === 0) continue;

      // Sort: buyers willing to pay most first, sellers with lowest min price first
      buys.sort((a, b) => b.maxPrice - a.maxPrice);
      sells.sort((a, b) => a.minPrice - b.minPrice);

      // Match orders
      for (const buyOrder of buys) {
        if (buyOrder.quantity <= 0) continue;

        for (const sellOrder of sells) {
          if (sellOrder.quantity <= 0) continue;

          // Check if price matches
          if (buyOrder.maxPrice < sellOrder.minPrice) continue;

          // Execute trade at midpoint price
          const tradePrice = (buyOrder.maxPrice + sellOrder.minPrice) / 2;
          const tradeQuantity = Math.min(buyOrder.quantity, sellOrder.quantity);

          // Verify both parties can complete trade
          const buyer = this.engine.entityManager.get(buyOrder.buyerId);
          const seller = this.engine.entityManager.get(sellOrder.sellerId);

          if (!buyer || !seller) continue;

          const buyerWallet = buyer.getComponent<WalletComponent>('WALLET');
          const buyerInventory = buyer.getComponent<InventoryComponent>('INVENTORY');
          const sellerWallet = seller.getComponent<WalletComponent>('WALLET');
          const sellerInventory = seller.getComponent<InventoryComponent>('INVENTORY');

          if (!buyerWallet || !buyerInventory || !sellerWallet || !sellerInventory) continue;

          const totalCost = tradePrice * tradeQuantity;

          // Verify buyer can afford
          if (!buyerWallet.canAfford(totalCost)) continue;

          // Verify seller has goods
          if (!sellerInventory.has(resource, tradeQuantity)) continue;

          // Execute trade
          buyerWallet.withdraw(totalCost);
          sellerWallet.deposit(totalCost);
          sellerInventory.remove(resource, tradeQuantity);
          buyerInventory.add(resource, tradeQuantity);

          // Update order quantities
          buyOrder.quantity -= tradeQuantity;
          sellOrder.quantity -= tradeQuantity;

          // Track stats
          this.tickTradeVolume += totalCost;
          this.tickTradeCount++;

          // Emit trade event
          this.engine.eventBus.emit('MARKET_TRADE', tick, {
            sourceEntityId: sellOrder.sellerId,
            targetEntityId: buyOrder.buyerId,
            data: {
              action: 'TRADE',
              resource,
              quantity: tradeQuantity,
              price: tradePrice,
              totalValue: totalCost,
            },
          });

          // Emit FOOD_TRADE event for nutritional resources (for visibility in event log and visual indicators)
          if (this.isNutritionalResource(resource)) {
            this.engine.eventBus.emit('FOOD_TRADE', tick, {
              sourceEntityId: sellOrder.sellerId,
              targetEntityId: buyOrder.buyerId,
              data: {
                resource,
                quantity: tradeQuantity,
                price: tradePrice,
                totalValue: totalCost,
                sellerId: sellOrder.sellerId,
                buyerId: buyOrder.buyerId,
              },
            });
          }

          // If buy order fulfilled, move to next buyer
          if (buyOrder.quantity <= 0) break;
        }
      }
    }
  }

  /**
   * Updates prices based on supply and demand.
   * Prices increase when demand > supply, decrease when supply > demand.
   */
  private updatePrices(tick: Tick): void {
    for (const [resource, currentPrice] of this.prices) {
      const supply = this.supply.get(resource) || 0;
      const demand = this.demand.get(resource) || 0;

      // Find base price from config
      let basePrice = currentPrice;
      const allResources = [
        ...this.engine.config.resources.minerals,
        ...this.engine.config.resources.grown,
        ...this.engine.config.resources.refined,
        ...this.engine.config.resources.manufactured,
      ];
      const config = allResources.find((r) => r.name === resource);
      if (config) basePrice = config.basePrice;

      // Calculate price change based on supply/demand imbalance
      let priceChange = 0;

      if (supply > 0 || demand > 0) {
        const total = supply + demand;
        const demandRatio = demand / total;
        const supplyRatio = supply / total;

        // If demand > supply, price goes up
        // If supply > demand, price goes down
        const imbalance = demandRatio - supplyRatio;
        priceChange = imbalance * 0.1 * currentPrice; // 10% max change per tick
      }

      // Add small mean reversion to prevent runaway prices
      const reversion = (basePrice - currentPrice) * 0.02;

      // Calculate new price with floor
      const newPrice = Math.max(0.1, currentPrice + priceChange + reversion);

      this.prices.set(resource, newPrice);
    }
  }

  /**
   * Gets how much of a resource a participant should keep in reserve.
   */
  private getReserveAmount(resourceName: string): number {
    // Keep some food in reserve
    const foodResources = this.engine.config.resources.grown.filter((r) => r.isNutritional);
    if (foodResources.some((f) => f.name === resourceName)) {
      return 3; // Keep 3 units of food
    }

    // Keep some production inputs
    return 1;
  }

  /**
   * Checks if a resource is a nutritional (food) resource.
   * Used to emit FOOD_TRADE events for visibility in the event log.
   */
  private isNutritionalResource(resourceName: string): boolean {
    const foodResources = this.engine.config.resources.grown.filter((r) => r.isNutritional);
    return foodResources.some((f) => f.name === resourceName);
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

  /**
   * Gets supply for a resource.
   */
  getSupply(resource: string): number {
    return this.supply.get(resource) || 0;
  }

  /**
   * Gets demand for a resource.
   */
  getDemand(resource: string): number {
    return this.demand.get(resource) || 0;
  }

  /**
   * Gets total trade volume this tick.
   */
  getTickTradeVolume(): number {
    return this.tickTradeVolume;
  }

  /**
   * Gets trade count this tick.
   */
  getTickTradeCount(): number {
    return this.tickTradeCount;
  }
}
