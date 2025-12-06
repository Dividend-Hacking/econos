/**
 * LaborSystem - Work Capacity Management
 *
 * In this gold-standard economy:
 * - EVERYONE works (no unemployment concept)
 * - Participants earn by producing and selling resources
 * - No wages - income comes from selling produced goods
 * - Labor capacity determines how much a participant can produce
 *
 * This system manages:
 * - Resetting labor allocations each tick
 * - Tracking labor statistics
 * - (Future) Skill improvement over time
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import { LaborComponent } from '@/lib/entities/base/Component';

export class LaborSystem implements System {
  readonly name = 'LaborSystem';
  readonly priority = SYSTEM_PRIORITIES.LABOR;

  private engine!: SimulationEngine;

  /** Total labor capacity in the economy */
  private totalLaborCapacity: number = 0;

  /** Labor by skill type */
  private laborBySkill: Record<string, number> = {
    MINING: 0,
    FARMING: 0,
    INDUSTRIAL: 0,
    SERVICE: 0,
  };

  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  update(tick: Tick): void {
    // Reset labor allocations at start of tick
    this.resetLaborAllocations();

    // Calculate labor statistics
    this.calculateLaborStatistics();

    // (Future) Skill improvement based on activity
    // this.processSkillGrowth(tick);
  }

  /**
   * Resets labor allocations at start of tick.
   * Each participant starts fresh each tick.
   */
  private resetLaborAllocations(): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const labor = participant.getComponent<LaborComponent>('LABOR');
      if (labor) {
        labor.resetAllocation();
        // Everyone works - remove any lingering employment flags
        labor.isEmployed = false;
        labor.employerId = undefined;
        labor.wageRate = 0;
      }
    }
  }

  /**
   * Calculates aggregate labor statistics for metrics.
   */
  private calculateLaborStatistics(): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    this.totalLaborCapacity = 0;
    this.laborBySkill = {
      MINING: 0,
      FARMING: 0,
      INDUSTRIAL: 0,
      SERVICE: 0,
    };

    for (const participant of participants) {
      const labor = participant.getComponent<LaborComponent>('LABOR');
      if (!labor) continue;

      this.totalLaborCapacity += labor.capacity;

      // Determine primary skill and count
      let maxSkill = 0;
      let primarySkill = 'MINING';

      for (const [skill, level] of Object.entries(labor.skills)) {
        if (level > maxSkill) {
          maxSkill = level;
          primarySkill = skill;
        }
      }

      if (primarySkill in this.laborBySkill) {
        this.laborBySkill[primarySkill] += labor.capacity;
      }
    }
  }

  /**
   * Gets total labor capacity in the economy.
   */
  getTotalLaborCapacity(): number {
    return this.totalLaborCapacity;
  }

  /**
   * Gets labor breakdown by primary skill.
   */
  getLaborBySkill(): Record<string, number> {
    return { ...this.laborBySkill };
  }

  /**
   * Gets the percentage of labor in each skill category.
   */
  getLaborDistribution(): Record<string, number> {
    if (this.totalLaborCapacity === 0) {
      return { MINING: 0, FARMING: 0, INDUSTRIAL: 0, SERVICE: 0 };
    }

    return {
      MINING: this.laborBySkill.MINING / this.totalLaborCapacity,
      FARMING: this.laborBySkill.FARMING / this.totalLaborCapacity,
      INDUSTRIAL: this.laborBySkill.INDUSTRIAL / this.totalLaborCapacity,
      SERVICE: this.laborBySkill.SERVICE / this.totalLaborCapacity,
    };
  }
}
