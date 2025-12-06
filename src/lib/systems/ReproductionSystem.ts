/**
 * ReproductionSystem - Handles participant reproduction.
 *
 * In the 10-tick lifespan model:
 * - Only ADULT participants (age 6-8) can reproduce
 * - Single parent model: no pairing required
 * - Reproduction is FOOD-DEPENDENT:
 *   - Adults need at least 30 food to consider reproduction
 *   - 30% chance when well-fed (50+ food)
 *   - 15% chance when adequately fed (30-49 food)
 * - Children start at age 0 with the CHILD life stage
 * - Parents are linked to children via FamilyComponent
 *
 * This system runs after PopulationSystem (aging) and before LaborSystem,
 * ensuring new children are created before labor is assigned.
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
  FamilyComponent,
  PositionComponent,
} from '@/lib/entities/base/Component';

/**
 * ReproductionSystem - Creates new children from adult participants.
 * Reproduction is food-dependent to ensure sustainable population growth.
 */
export class ReproductionSystem implements System {
  readonly name = 'ReproductionSystem';
  readonly priority = SYSTEM_PRIORITIES.REPRODUCTION;

  private engine!: SimulationEngine;

  /**
   * Minimum food required to consider reproduction.
   * Adults with less food than this will not reproduce.
   */
  private minFoodForReproduction = 30;

  /**
   * Food threshold for high reproduction chance.
   * Adults with this much food or more have a higher chance to reproduce.
   */
  private wellFedThreshold = 50;

  /**
   * High reproduction chance when well-fed (50+ food).
   * Ultra aggressive: 95% chance per tick when food is plentiful.
   */
  private highReproductionChance = 0.95;

  /**
   * Lower reproduction chance when adequately fed (30-49 food).
   * Aggressive: 50% chance per tick when food is adequate.
   */
  private lowReproductionChance = 0.5;

  /**
   * Initializes the system with engine references.
   */
  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  /**
   * Updates the system for one tick.
   * Checks all adults for food-dependent reproduction.
   */
  update(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
      const inventory = participant.getComponent<InventoryComponent>('INVENTORY');

      // Skip if no lifespan component or not an adult
      if (!lifespan || !lifespan.canReproduce()) continue;

      // Skip if no inventory
      if (!inventory) continue;

      // Check food supply - must have minimum food to support a child
      const foodAmount = inventory.getQuantity('food');
      if (foodAmount < this.minFoodForReproduction) continue;

      // Calculate reproduction chance based on food availability
      // Higher chance when well-fed (50+ food), lower when just adequate (30-49 food)
      const reproductionChance = foodAmount >= this.wellFedThreshold
        ? this.highReproductionChance
        : this.lowReproductionChance;

      // Check reproduction chance
      if (this.engine.random.next() < reproductionChance) {
        this.createChild(participant.id, tick);
      }
    }
  }

  /**
   * Creates a new child participant linked to the parent.
   *
   * @param parentId - The ID of the parent participant
   * @param tick - The current simulation tick
   */
  private createChild(parentId: string, tick: Tick): void {
    // Create the child entity
    const child = this.engine.entityManager.create('PARTICIPANT', tick);

    // Child starts at age 0 with maxAge 10 (10-tick lifespan)
    const lifespan = new LifespanComponent(0, 10, 100, 0);

    // Child has no money
    const wallet = new WalletComponent(0);

    // Child has empty inventory (will receive food from parent)
    const inventory = new InventoryComponent();

    // Child has no labor capacity (cannot work during CHILD stage)
    // Will gain capacity when they become YOUNG_ADULT
    const labor = new LaborComponent(0, {
      MINING: this.engine.random.nextFloat(0.3, 0.7),
      FARMING: this.engine.random.nextFloat(0.3, 0.7),
      INDUSTRIAL: this.engine.random.nextFloat(0.3, 0.7),
      SERVICE: this.engine.random.nextFloat(0.3, 0.7),
    });

    // Child has full needs (parent will feed them)
    const needs = new NeedsComponent(100, 1);

    // Family component links child to parent
    const family = new FamilyComponent(parentId);

    // Position component - child spawns at parent's location
    const position = new PositionComponent();
    const parent = this.engine.entityManager.get(parentId);
    if (parent) {
      const parentPosition = parent.getComponent<PositionComponent>('POSITION');
      if (parentPosition) {
        // Spawn child directly on parent's position
        position.x = parentPosition.x;
        position.y = parentPosition.y;
      }
    }

    // Add all components
    child.addComponent(lifespan);
    child.addComponent(wallet);
    child.addComponent(inventory);
    child.addComponent(labor);
    child.addComponent(needs);
    child.addComponent(family);
    child.addComponent(position);

    // Index components for queries
    for (const type of child.getComponentTypes()) {
      this.engine.entityManager.indexComponent(child.id, type);
    }

    // Add tag for the child's future primary skill (determined randomly)
    const skills = labor.skills as Record<string, number>;
    let primarySkill = 'SERVICE';
    let highestSkill = 0;
    for (const [skill, level] of Object.entries(skills)) {
      if (level > highestSkill) {
        highestSkill = level;
        primarySkill = skill;
      }
    }
    child.addTag(primarySkill.toLowerCase());

    // Update parent's family component to include new child
    // (parent was already fetched above for position)
    if (parent) {
      let parentFamily = parent.getComponent<FamilyComponent>('FAMILY');
      if (!parentFamily) {
        // Create family component for parent if they don't have one
        parentFamily = new FamilyComponent(null);
        parent.addComponent(parentFamily);
        this.engine.entityManager.indexComponent(parent.id, 'FAMILY');
      }
      parentFamily.addChild(child.id);
    }

    // Emit reproduction event
    this.engine.eventBus.emit('REPRODUCTION', tick, {
      sourceEntityId: parentId,
      targetEntityId: child.id,
      data: {
        parentId,
        childId: child.id,
        childAge: 0,
        lifeStage: 'CHILD',
      },
    });
  }
}
