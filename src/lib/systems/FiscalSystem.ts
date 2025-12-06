/**
 * FiscalSystem - Taxes and Government Spending
 *
 * In this gold-standard economy:
 * - Government collects taxes from market transactions
 * - Government CANNOT create money - only redistribute
 * - Government starts with $0 and builds treasury from taxes
 *
 * Tax Types:
 * - Sales tax: % of market transactions
 * - Wealth tax: Small % of participant holdings
 *
 * Spending:
 * - General stimulus: Redistributes treasury to all participants
 * - Infrastructure (future): Could improve asset efficiency
 *
 * CRITICAL: Government can only spend what it collects.
 * No deficit spending in a true gold standard.
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import { WalletComponent } from '@/lib/entities/base/Component';

export class FiscalSystem implements System {
  readonly name = 'FiscalSystem';
  readonly priority = SYSTEM_PRIORITIES.FISCAL;

  private engine!: SimulationEngine;

  /** Total tax revenue this period */
  private periodTaxRevenue: number = 0;

  /** Total government spending this period */
  private periodSpending: number = 0;

  /** Cumulative tax revenue */
  private totalTaxRevenue: number = 0;

  /** Cumulative spending */
  private totalSpending: number = 0;

  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  update(tick: Tick): void {
    // Reset period tracking
    this.periodTaxRevenue = 0;
    this.periodSpending = 0;

    // Collect taxes from participants
    this.collectWealthTax(tick);

    // Note: Sales tax would be collected during market transactions
    // For now, we collect a simplified transaction tax

    // Process government spending
    this.processSpending(tick);
  }

  /**
   * Collects wealth tax from participants.
   * This is a small percentage of total wealth held.
   */
  private collectWealthTax(tick: Tick): void {
    const government = this.engine.entityManager.getByType('GOVERNMENT')[0];
    if (!government) return;

    const govWallet = government.getComponent<WalletComponent>('WALLET');
    if (!govWallet) return;

    const taxConfig = this.engine.config.government;
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    // Daily wealth tax rate (annual rate / 365)
    const dailyWealthTaxRate = taxConfig.wealthTaxRate / 365;

    for (const participant of participants) {
      const wallet = participant.getComponent<WalletComponent>('WALLET');
      if (!wallet || wallet.balance <= 1) continue;

      // Calculate wealth tax
      const wealthTax = wallet.balance * dailyWealthTaxRate;

      // Only collect if meaningful amount
      if (wealthTax >= 0.01 && wallet.canAfford(wealthTax)) {
        wallet.withdraw(wealthTax);
        govWallet.deposit(wealthTax);
        this.periodTaxRevenue += wealthTax;
        this.totalTaxRevenue += wealthTax;

        this.engine.eventBus.emit('TAX_COLLECTED', tick, {
          sourceEntityId: participant.id,
          targetEntityId: government.id,
          data: {
            amount: wealthTax,
            type: 'WEALTH_TAX',
            treasury: govWallet.balance,
          },
        });
      }
    }
  }

  /**
   * Processes government spending.
   * Distributes a portion of treasury as general stimulus.
   *
   * In a gold standard, government can ONLY spend what it has.
   * No money printing, no deficit spending.
   */
  private processSpending(tick: Tick): void {
    const government = this.engine.entityManager.getByType('GOVERNMENT')[0];
    if (!government) return;

    const govWallet = government.getComponent<WalletComponent>('WALLET');
    if (!govWallet || govWallet.balance < 1) return;

    const spendingConfig = this.engine.config.government;
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    if (participants.length === 0) return;

    // Calculate daily stimulus pool (annual rate / 365)
    const dailyStimulusRate = spendingConfig.stimulusRate / 365;
    const stimulusPool = govWallet.balance * dailyStimulusRate;

    if (stimulusPool < 1) return;

    // Distribute equally to all participants
    const perCapita = stimulusPool / participants.length;

    if (perCapita < 0.01) return;

    for (const participant of participants) {
      const wallet = participant.getComponent<WalletComponent>('WALLET');
      if (!wallet) continue;

      if (govWallet.canAfford(perCapita)) {
        govWallet.withdraw(perCapita);
        wallet.deposit(perCapita);
        this.periodSpending += perCapita;
        this.totalSpending += perCapita;

        this.engine.eventBus.emit('STIMULUS_DISTRIBUTED', tick, {
          sourceEntityId: government.id,
          targetEntityId: participant.id,
          data: {
            amount: perCapita,
            type: 'GENERAL_STIMULUS',
          },
        });
      }
    }
  }

  /**
   * Gets tax revenue for the current period.
   */
  getPeriodTaxRevenue(): number {
    return this.periodTaxRevenue;
  }

  /**
   * Gets spending for the current period.
   */
  getPeriodSpending(): number {
    return this.periodSpending;
  }

  /**
   * Gets the period surplus/deficit (revenue - spending).
   */
  getPeriodBalance(): number {
    return this.periodTaxRevenue - this.periodSpending;
  }

  /**
   * Gets total tax revenue collected.
   */
  getTotalTaxRevenue(): number {
    return this.totalTaxRevenue;
  }

  /**
   * Gets total spending.
   */
  getTotalSpending(): number {
    return this.totalSpending;
  }
}
