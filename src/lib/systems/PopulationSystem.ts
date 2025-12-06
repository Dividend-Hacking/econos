/**
 * PopulationSystem - Birth and Death Management
 *
 * This system handles the lifecycle of participants:
 * - Births: New participants enter the economy
 * - Deaths: Participants exit due to age or health
 * - Demographics: Age progression each tick
 *
 * Birth and death rates are configurable and affect:
 * - Labor supply
 * - Consumer demand
 * - Wealth distribution (inheritance)
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import {
  WalletComponent,
  InventoryComponent,
  LifespanComponent,
  LaborComponent,
  NeedsComponent,
} from '@/lib/entities/base/Component';

/**
 * PopulationSystem class - manages participant births and deaths.
 */
export class PopulationSystem implements System {
  readonly name = 'PopulationSystem';
  readonly priority = SYSTEM_PRIORITIES.POPULATION;

  private engine!: SimulationEngine;

  /**
   * Initializes the system with engine references.
   */
  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  /**
   * Updates the system for one tick.
   * Processes aging, deaths, and births.
   */
  update(tick: Tick): void {
    this.processAging(tick);
    this.processDeaths(tick);
    this.processBirths(tick);
  }

  /**
   * Ages all participants by one tick.
   * Also applies health decay based on conditions.
   */
  private processAging(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
      const needs = participant.getComponent<NeedsComponent>('NEEDS');

      if (lifespan) {
        // Age the participant
        lifespan.tick();

        // Apply additional health effects based on needs
        if (needs) {
          // Decay needs
          needs.tick();

          // Starvation damages health
          if (needs.isStarving()) {
            lifespan.damage(0.5);
          }

          // Good wellbeing can heal slightly
          if (needs.getWellbeing() > 80) {
            lifespan.heal(0.1);
          }
        }
      }
    }
  }

  /**
   * Processes deaths for participants who have reached end of life.
   */
  private processDeaths(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');

      if (lifespan && lifespan.shouldDie()) {
        // Get participant's wealth
        const wallet = participant.getComponent<WalletComponent>('WALLET');
        const wealth = wallet?.balance || 0;

        // Queue for removal
        this.engine.entityManager.queueRemoval(participant.id);

        // Emit death event
        this.engine.eventBus.emit('DEATH', tick, {
          sourceEntityId: participant.id,
          data: {
            age: lifespan.age,
            wealth,
            causeOfDeath: lifespan.health <= 0 ? 'health' : 'age',
          },
        });

        // TODO: Distribute wealth to other participants (inheritance)
        // For now, wealth is lost (simplification)
      }
    }
  }

  /**
   * Processes births based on birth rate.
   */
  private processBirths(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');
    const population = participants.length;
    const config = this.engine.config.population;

    // Calculate expected births this tick
    // birthRate is per 1000 participants per tick
    const expectedBirths = (population * config.birthRate) / 1000;

    // Use random to determine actual births (Poisson-like)
    const births = Math.floor(expectedBirths) +
      (this.engine.random.next() < (expectedBirths % 1) ? 1 : 0);

    // Create new participants
    for (let i = 0; i < births; i++) {
      this.createParticipant(tick);
    }
  }

  /**
   * Creates a new participant with randomized attributes.
   */
  private createParticipant(tick: Tick): void {
    const config = this.engine.config.population;
    const participant = this.engine.entityManager.create('PARTICIPANT', tick);

    // New participants start at age 0 (but we'll make them 18 for working age)
    const startAge = 18 * this.engine.config.ticksPerDay * 365;
    const maxAge = this.engine.random.nextInt(70, 90) * this.engine.config.ticksPerDay * 365;

    // Small starting wealth (young adult starting out)
    const initialWealth = this.engine.random.nextFloat(50, 500);

    // Determine primary skill
    const skillRoll = this.engine.random.next();
    let primarySkill = 'SERVICE';
    let cumulative = 0;
    for (const [skill, weight] of Object.entries(config.skillDistribution)) {
      cumulative += weight;
      if (skillRoll < cumulative) {
        primarySkill = skill;
        break;
      }
    }

    // Create skills
    const skills: Record<string, number> = {
      MINING: primarySkill === 'MINING' ? 0.7 : this.engine.random.nextFloat(0.1, 0.4),
      FARMING: primarySkill === 'FARMING' ? 0.7 : this.engine.random.nextFloat(0.1, 0.4),
      INDUSTRIAL: primarySkill === 'INDUSTRIAL' ? 0.7 : this.engine.random.nextFloat(0.1, 0.4),
      SERVICE: primarySkill === 'SERVICE' ? 0.7 : this.engine.random.nextFloat(0.1, 0.4),
    };

    // Add components
    participant.addComponent(new WalletComponent(initialWealth));
    participant.addComponent(new InventoryComponent());
    participant.addComponent(new LaborComponent(1, skills));
    participant.addComponent(new NeedsComponent(100, 0.5));
    participant.addComponent(new LifespanComponent(startAge, maxAge, 100, 0));

    // Index components
    for (const type of participant.getComponentTypes()) {
      this.engine.entityManager.indexComponent(participant.id, type);
    }

    participant.addTag(primarySkill.toLowerCase());

    // Emit birth event
    this.engine.eventBus.emit('BIRTH', tick, {
      targetEntityId: participant.id,
      data: {
        skill: primarySkill,
        wealth: initialWealth,
      },
    });
  }
}
