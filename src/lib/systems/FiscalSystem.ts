/**
 * FiscalSystem - Taxes and Government Spending
 *
 * This system manages government fiscal policy:
 * - Collect taxes from participants (income, sales, wealth)
 * - Distribute government spending (stimulus, welfare)
 * - Track government budget and deficit
 *
 * The government has only TWO levers:
 * 1. Tax rates - how much to take
 * 2. Spending rates - how much to give back
 *
 * IMPORTANT: Government cannot create or destroy money.
 * It can only redistribute what it collects through taxes.
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import { WalletComponent, LaborComponent } from '@/lib/entities/base/Component';

export class FiscalSystem implements System {
  readonly name = 'FiscalSystem';
  readonly priority = SYSTEM_PRIORITIES.FISCAL;

  private engine!: SimulationEngine;

  /** Total tax revenue this period */
  private periodTaxRevenue: number = 0;

  /** Total government spending this period */
  private periodSpending: number = 0;

  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  update(tick: Tick): void {
    // Reset period tracking
    this.periodTaxRevenue = 0;
    this.periodSpending = 0;

    // Collect taxes
    this.collectTaxes(tick);

    // Process government spending
    this.processSpending(tick);
  }

  /**
   * Collects taxes from participants.
   */
  private collectTaxes(tick: Tick): void {
    const government = this.engine.entityManager.getByType('GOVERNMENT')[0];
    if (!government) return;

    const govWallet = government.getComponent<WalletComponent>('WALLET');
    if (!govWallet) return;

    const taxConfig = this.engine.config.government;
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const wallet = participant.getComponent<WalletComponent>('WALLET');
      const labor = participant.getComponent<LaborComponent>('LABOR');

      if (!wallet) continue;

      let totalTax = 0;

      // Income tax (on wages - simplified)
      if (labor && labor.isEmployed) {
        const incomeTax = labor.wageRate * taxConfig.incomeTaxRate;
        totalTax += incomeTax;
      }

      // Wealth tax (on total wealth - simplified)
      const wealthTax = wallet.balance * taxConfig.wealthTaxRate / 365; // Daily rate
      totalTax += wealthTax;

      // Collect tax if affordable
      if (totalTax > 0 && wallet.canAfford(totalTax)) {
        wallet.withdraw(totalTax);
        govWallet.deposit(totalTax);
        this.periodTaxRevenue += totalTax;

        this.engine.eventBus.emit('TAX_COLLECTED', tick, {
          sourceEntityId: participant.id,
          targetEntityId: government.id,
          data: {
            amount: totalTax,
            treasury: govWallet.balance,
          },
        });
      }
    }
  }

  /**
   * Processes government spending.
   */
  private processSpending(tick: Tick): void {
    const government = this.engine.entityManager.getByType('GOVERNMENT')[0];
    if (!government) return;

    const govWallet = government.getComponent<WalletComponent>('WALLET');
    if (!govWallet) return;

    const spendingConfig = this.engine.config.government;

    // Calculate total spending this tick
    const stimulusPool = govWallet.balance * spendingConfig.stimulusRate / 365; // Daily rate

    if (stimulusPool < 1) return;

    // Distribute stimulus to unemployed participants
    const unemployed = this.engine.entityManager.getByType('PARTICIPANT')
      .filter((p) => {
        const labor = p.getComponent<LaborComponent>('LABOR');
        return labor && !labor.isEmployed;
      });

    if (unemployed.length === 0) return;

    const perCapita = stimulusPool / unemployed.length;

    for (const participant of unemployed) {
      const wallet = participant.getComponent<WalletComponent>('WALLET');
      if (!wallet) continue;

      if (govWallet.canAfford(perCapita)) {
        govWallet.withdraw(perCapita);
        wallet.deposit(perCapita);
        this.periodSpending += perCapita;

        this.engine.eventBus.emit('STIMULUS_DISTRIBUTED', tick, {
          sourceEntityId: government.id,
          targetEntityId: participant.id,
          data: {
            amount: perCapita,
            type: 'UNEMPLOYMENT_BENEFIT',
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
   * Gets the period deficit (spending - revenue).
   */
  getPeriodDeficit(): number {
    return this.periodSpending - this.periodTaxRevenue;
  }
}
