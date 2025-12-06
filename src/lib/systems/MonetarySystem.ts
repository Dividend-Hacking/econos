/**
 * MonetarySystem - Central Bank Operations
 *
 * This system manages the central bank's monetary policy:
 * - Set benchmark interest rates
 * - Print money (expand money supply)
 * - Destroy money (contract money supply)
 * - Quantitative easing (QE) / Quantitative tightening (QT)
 *
 * The central bank operates independently of the government
 * and is the sole creator/destroyer of base money.
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import { WalletComponent } from '@/lib/entities/base/Component';

export class MonetarySystem implements System {
  readonly name = 'MonetarySystem';
  readonly priority = SYSTEM_PRIORITIES.MONETARY;

  private engine!: SimulationEngine;

  /** Current benchmark interest rate */
  private benchmarkRate: number = 0.05;

  /** Total base money in circulation */
  private baseMoney: number = 0;

  /** Is QE currently active? */
  private qeActive: boolean = false;

  /** Is QT currently active? */
  private qtActive: boolean = false;

  initialize(engine: SimulationEngine): void {
    this.engine = engine;
    this.benchmarkRate = engine.config.centralBank.benchmarkInterestRate;
    this.baseMoney = engine.config.centralBank.initialMoneySupply;
  }

  update(tick: Tick): void {
    // Evaluate economic conditions
    const metrics = this.engine.getMetrics();

    // Adjust interest rates based on conditions
    this.evaluateInterestRates(tick, metrics);

    // Process QE/QT if active
    this.processMonetaryOperations(tick);
  }

  /**
   * Evaluates and potentially adjusts interest rates.
   */
  private evaluateInterestRates(tick: Tick, metrics: any): void {
    const inflationTarget = this.engine.config.centralBank.inflationTarget;
    const currentInflation = metrics.inflation || 0;

    // Simple Taylor-like rule
    // If inflation > target, raise rates
    // If inflation < target, lower rates

    const inflationGap = currentInflation - inflationTarget;
    const rateChange = inflationGap * 0.001; // Very small adjustments

    const newRate = Math.max(0, Math.min(0.2, this.benchmarkRate + rateChange));

    if (Math.abs(newRate - this.benchmarkRate) > 0.001) {
      this.benchmarkRate = newRate;

      this.engine.eventBus.emit('INTEREST_RATE_CHANGE', tick, {
        data: {
          oldRate: this.benchmarkRate - rateChange,
          newRate: this.benchmarkRate,
          reason: inflationGap > 0 ? 'INFLATION_HIGH' : 'INFLATION_LOW',
        },
      });
    }
  }

  /**
   * Processes QE or QT operations.
   */
  private processMonetaryOperations(tick: Tick): void {
    const centralBank = this.engine.entityManager.getByType('CENTRAL_BANK')[0];
    if (!centralBank) return;

    const wallet = centralBank.getComponent<WalletComponent>('WALLET');
    if (!wallet) return;

    // For now, automatic small money supply adjustments
    // In full implementation, would be based on policy decisions

    if (this.qeActive) {
      const amount = 1000;
      wallet.deposit(amount);
      this.baseMoney += amount;

      this.engine.eventBus.emit('MONEY_CREATED', tick, {
        sourceEntityId: centralBank.id,
        data: { amount, source: 'QE', totalBaseMoney: this.baseMoney },
      });
    }

    if (this.qtActive) {
      const amount = Math.min(1000, wallet.balance);
      if (amount > 0) {
        wallet.withdraw(amount);
        this.baseMoney -= amount;

        this.engine.eventBus.emit('MONEY_DESTROYED', tick, {
          sourceEntityId: centralBank.id,
          data: { amount, source: 'QT', totalBaseMoney: this.baseMoney },
        });
      }
    }
  }

  /**
   * Activates quantitative easing.
   */
  activateQE(): void {
    this.qeActive = true;
    this.qtActive = false;
  }

  /**
   * Activates quantitative tightening.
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
   * Gets the total base money supply.
   */
  getBaseMoney(): number {
    return this.baseMoney;
  }

  /**
   * Manually sets the benchmark rate.
   */
  setBenchmarkRate(rate: number): void {
    this.benchmarkRate = Math.max(0, Math.min(0.25, rate));
  }
}
