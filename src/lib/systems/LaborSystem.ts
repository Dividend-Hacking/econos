/**
 * LaborSystem - Work Assignment and Wages
 *
 * This system manages the labor market:
 * - Assigns unemployed participants to assets needing workers
 * - Processes wage payments from asset owners to workers
 * - Tracks employment statistics
 *
 * Labor is required for all production in the economy.
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import { WalletComponent, LaborComponent } from '@/lib/entities/base/Component';

export class LaborSystem implements System {
  readonly name = 'LaborSystem';
  readonly priority = SYSTEM_PRIORITIES.LABOR;

  private engine!: SimulationEngine;

  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  update(tick: Tick): void {
    // Reset labor allocation each tick
    this.resetLaborAllocations();

    // Match workers to jobs (simplified)
    this.matchWorkersToJobs(tick);

    // Pay wages
    this.payWages(tick);
  }

  /**
   * Resets labor allocations at start of tick.
   */
  private resetLaborAllocations(): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const labor = participant.getComponent<LaborComponent>('LABOR');
      if (labor) {
        labor.resetAllocation();
      }
    }
  }

  /**
   * Simple job matching - assigns unemployed workers to available positions.
   */
  private matchWorkersToJobs(tick: Tick): void {
    const unemployed = this.engine.entityManager.getByType('PARTICIPANT')
      .filter((p) => {
        const labor = p.getComponent<LaborComponent>('LABOR');
        return labor && !labor.isEmployed;
      });

    // For now, just randomly employ some workers
    // In full implementation, this would match workers to specific assets
    for (const participant of unemployed) {
      const labor = participant.getComponent<LaborComponent>('LABOR');
      if (labor && this.engine.random.chance(0.1)) { // 10% chance to find job per tick
        labor.isEmployed = true;
        labor.wageRate = 50 + this.engine.random.nextFloat(0, 50);

        this.engine.eventBus.emit('HIRE', tick, {
          targetEntityId: participant.id,
          data: { wageRate: labor.wageRate },
        });
      }
    }
  }

  /**
   * Pays wages to employed workers.
   */
  private payWages(tick: Tick): void {
    const employed = this.engine.entityManager.getByType('PARTICIPANT')
      .filter((p) => {
        const labor = p.getComponent<LaborComponent>('LABOR');
        return labor && labor.isEmployed;
      });

    for (const participant of employed) {
      const labor = participant.getComponent<LaborComponent>('LABOR');
      const wallet = participant.getComponent<WalletComponent>('WALLET');

      if (labor && wallet) {
        // Add wage to wallet (simplified - money comes from "economy")
        wallet.deposit(labor.wageRate);

        this.engine.eventBus.emit('TRANSACTION', tick, {
          targetEntityId: participant.id,
          data: {
            type: 'WAGE',
            amount: labor.wageRate,
          },
        });
      }
    }
  }
}
