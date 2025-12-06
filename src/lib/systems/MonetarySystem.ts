/**
 * MonetarySystem - Gold Standard Central Bank Operations
 *
 * In this gold-standard economy, the Central Bank:
 * - CANNOT create fiat money (no money printing!)
 * - Holds gold reserves (acquired through purchases)
 * - Sets benchmark interest rates (affects bank lending rates)
 * - Manages monetary policy through gold operations
 *
 * Gold Standard Operations:
 * - QE (Quantitative Easing): CB buys gold from market → injects money
 *   This requires CB to have money to spend first!
 * - QT (Quantitative Tightening): CB sells gold → removes money
 *   This requires CB to have gold reserves to sell!
 *
 * CRITICAL: Unlike fiat systems, the CB cannot create money from nothing.
 * Money enters ONLY through gold mining → bank conversion at $100/oz.
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import { WalletComponent, InventoryComponent } from '@/lib/entities/base/Component';

/** Gold conversion rate - $100 per ounce */
const GOLD_PRICE = 100;

export class MonetarySystem implements System {
  readonly name = 'MonetarySystem';
  readonly priority = SYSTEM_PRIORITIES.MONETARY;

  private engine!: SimulationEngine;

  /** Current benchmark interest rate */
  private benchmarkRate: number = 0.05;

  /** Gold reserves held by central bank */
  private goldReserves: number = 0;

  /** Is QE (gold buying) currently active? */
  private qeActive: boolean = false;

  /** Is QT (gold selling) currently active? */
  private qtActive: boolean = false;

  initialize(engine: SimulationEngine): void {
    this.engine = engine;
    this.benchmarkRate = engine.config.centralBank.benchmarkInterestRate;
    // CB starts with no gold reserves - must acquire through operations
    this.goldReserves = 0;
  }

  update(tick: Tick): void {
    // Evaluate economic conditions
    const metrics = this.engine.getMetrics();

    // Adjust interest rates based on conditions
    this.evaluateInterestRates(tick, metrics);

    // Process gold reserve operations if active
    this.processGoldOperations(tick);
  }

  /**
   * Evaluates and potentially adjusts interest rates.
   * Interest rates affect bank lending rates, influencing credit creation.
   */
  private evaluateInterestRates(tick: Tick, metrics: unknown): void {
    const inflationTarget = this.engine.config.centralBank.inflationTarget;
    const metricsData = metrics as { inflation?: number };
    const currentInflation = metricsData.inflation || 0;

    // Simple Taylor-like rule
    // If inflation > target, raise rates
    // If inflation < target, lower rates
    const inflationGap = currentInflation - inflationTarget;
    const rateChange = inflationGap * 0.001; // Very small adjustments

    const newRate = Math.max(0, Math.min(0.2, this.benchmarkRate + rateChange));

    if (Math.abs(newRate - this.benchmarkRate) > 0.001) {
      const oldRate = this.benchmarkRate;
      this.benchmarkRate = newRate;

      this.engine.eventBus.emit('INTEREST_RATE_CHANGE', tick, {
        data: {
          oldRate,
          newRate: this.benchmarkRate,
          reason: inflationGap > 0 ? 'INFLATION_HIGH' : 'INFLATION_LOW',
        },
      });
    }
  }

  /**
   * Processes gold reserve operations (QE/QT).
   *
   * In a gold standard:
   * - QE: CB uses its money to BUY gold from the market
   *   This injects money into the economy in exchange for gold
   * - QT: CB SELLS its gold reserves to the market
   *   This removes money from the economy in exchange for gold
   *
   * Unlike fiat QE/QT, these operations move EXISTING money around,
   * they don't create or destroy it.
   */
  private processGoldOperations(tick: Tick): void {
    const centralBank = this.engine.entityManager.getByType('CENTRAL_BANK')[0];
    if (!centralBank) return;

    const cbWallet = centralBank.getComponent<WalletComponent>('WALLET');
    const cbInventory = centralBank.getComponent<InventoryComponent>('INVENTORY');
    if (!cbWallet || !cbInventory) return;

    // QE: Buy gold from participants
    if (this.qeActive && cbWallet.balance >= GOLD_PRICE) {
      this.executeGoldPurchase(tick, cbWallet, cbInventory);
    }

    // QT: Sell gold to participants
    if (this.qtActive && this.goldReserves >= 1) {
      this.executeGoldSale(tick, cbWallet, cbInventory);
    }
  }

  /**
   * Executes gold purchase (QE operation).
   * CB buys gold from participants who have it in their inventory.
   */
  private executeGoldPurchase(
    tick: Tick,
    cbWallet: WalletComponent,
    cbInventory: InventoryComponent
  ): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const inventory = participant.getComponent<InventoryComponent>('INVENTORY');
      const wallet = participant.getComponent<WalletComponent>('WALLET');

      if (!inventory || !wallet) continue;

      const goldAmount = inventory.getQuantity('Gold');
      if (goldAmount >= 1 && cbWallet.canAfford(GOLD_PRICE)) {
        // Execute trade: CB pays, participant gives gold
        cbWallet.withdraw(GOLD_PRICE);
        wallet.deposit(GOLD_PRICE);
        inventory.remove('Gold', 1);
        cbInventory.add('Gold', 1);
        this.goldReserves += 1;

        this.engine.eventBus.emit('QE_ACTIVATED', tick, {
          data: {
            action: 'GOLD_PURCHASE',
            goldAmount: 1,
            pricePerOunce: GOLD_PRICE,
            totalReserves: this.goldReserves,
          },
        });

        break; // One purchase per tick
      }
    }
  }

  /**
   * Executes gold sale (QT operation).
   * CB sells gold to participants who want to buy it.
   */
  private executeGoldSale(
    tick: Tick,
    cbWallet: WalletComponent,
    cbInventory: InventoryComponent
  ): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const inventory = participant.getComponent<InventoryComponent>('INVENTORY');
      const wallet = participant.getComponent<WalletComponent>('WALLET');

      if (!inventory || !wallet) continue;

      // Participant needs money to buy gold
      if (wallet.canAfford(GOLD_PRICE)) {
        // Execute trade: participant pays, CB gives gold
        wallet.withdraw(GOLD_PRICE);
        cbWallet.deposit(GOLD_PRICE);
        cbInventory.remove('Gold', 1);
        inventory.add('Gold', 1);
        this.goldReserves -= 1;

        this.engine.eventBus.emit('QT_ACTIVATED', tick, {
          data: {
            action: 'GOLD_SALE',
            goldAmount: 1,
            pricePerOunce: GOLD_PRICE,
            totalReserves: this.goldReserves,
          },
        });

        break; // One sale per tick
      }
    }
  }

  /**
   * Activates quantitative easing (gold buying).
   * CB will use its cash reserves to purchase gold from the market.
   */
  activateQE(): void {
    this.qeActive = true;
    this.qtActive = false;
  }

  /**
   * Activates quantitative tightening (gold selling).
   * CB will sell its gold reserves to the market.
   */
  activateQT(): void {
    this.qtActive = true;
    this.qeActive = false;
  }

  /**
   * Stops all monetary operations.
   */
  deactivateAll(): void {
    this.qeActive = false;
    this.qtActive = false;
  }

  /**
   * Gets the current benchmark rate.
   */
  getBenchmarkRate(): number {
    return this.benchmarkRate;
  }

  /**
   * Gets the central bank's gold reserves.
   */
  getGoldReserves(): number {
    return this.goldReserves;
  }

  /**
   * Gets the value of gold reserves in dollars.
   */
  getGoldReservesValue(): number {
    return this.goldReserves * GOLD_PRICE;
  }

  /**
   * Manually sets the benchmark rate.
   */
  setBenchmarkRate(rate: number): void {
    this.benchmarkRate = Math.max(0, Math.min(0.25, rate));
  }

  /**
   * Checks if QE is active.
   */
  isQEActive(): boolean {
    return this.qeActive;
  }

  /**
   * Checks if QT is active.
   */
  isQTActive(): boolean {
    return this.qtActive;
  }
}
