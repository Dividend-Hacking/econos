/**
 * ProductionSystem - Resource Production
 *
 * In this gold-standard economy:
 * - ALL participants work each tick (no unemployment)
 * - Participants choose activities: MINING, FARMING, REFINING, MANUFACTURING
 * - Mining has a small chance (~0.5%) of discovering GOLD
 * - Gold is the ONLY way money enters the economy (via banks at $100/oz)
 * - Assets increase production efficiency but are not required
 * - Resources go directly to participant inventories
 *
 * Production Flow:
 * 1. Mining → Minerals (including rare gold)
 * 2. Farming → Grown resources (nutritional + industrial)
 * 3. Refining → Refined resources (requires inputs)
 * 4. Manufacturing → Finished goods (requires inputs)
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import {
  InventoryComponent,
  LaborComponent,
  LifespanComponent,
  PositionComponent,
} from '@/lib/entities/base/Component';

/**
 * Gold discovery chance per mining tick (0.5% = 1 in 200)
 * This is the ONLY way money enters the economy.
 */
const GOLD_DISCOVERY_CHANCE = 0.005;

/**
 * Base production rates per tick (without assets)
 */
const BASE_PRODUCTION = {
  MINING: 0.5,    // Units of mineral per tick
  FARMING: 0.3,   // Units of grown resource per tick
  REFINING: 0.2,  // Units of refined resource per tick
  MANUFACTURING: 0.1, // Units of manufactured resource per tick
};

export class ProductionSystem implements System {
  readonly name = 'ProductionSystem';
  readonly priority = SYSTEM_PRIORITIES.PRODUCTION;

  private engine!: SimulationEngine;

  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  /**
   * Calculates production bonus from inventory assets.
   * Assets are now inventory items (MiningAsset, FarmingAsset, etc.)
   * Each asset provides a small bonus to its respective activity.
   *
   * @param inventory - Participant's inventory to check for assets
   * @param activity - The type of activity ('MINING', 'FARMING', 'INDUSTRIAL')
   * @returns Multiplier for production (1.0 = no bonus)
   */
  private getAssetBonus(inventory: InventoryComponent, activity: string): number {
    let bonus = 1.0;

    switch (activity) {
      case 'MINING':
        // Each MiningAsset gives +10% production
        bonus += inventory.getQuantity('MiningAsset') * 0.1;
        break;
      case 'FARMING':
        // Each FarmingAsset gives +10% production
        bonus += inventory.getQuantity('FarmingAsset') * 0.1;
        break;
      case 'INDUSTRIAL':
        // Industrial benefits from any productive assets
        bonus += inventory.getQuantity('MiningAsset') * 0.05;
        bonus += inventory.getQuantity('FarmingAsset') * 0.05;
        break;
    }

    return bonus;
  }

  /**
   * Main update - productive participants work and produce.
   * Children (CHILD life stage) cannot work and are skipped.
   */
  update(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const labor = participant.getComponent<LaborComponent>('LABOR');
      const inventory = participant.getComponent<InventoryComponent>('INVENTORY');
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');

      if (!labor || !inventory) continue;

      // Skip children who are not productive (CHILD life stage, age 0-2)
      // Only YOUNG_ADULT, ADULT, and OLD can work
      if (lifespan && !lifespan.isProductive()) continue;

      // Determine activity based on primary skill
      // For now, participants work in their highest skill area
      const activity = this.determineActivity(labor);

      // Produce based on activity
      switch (activity) {
        case 'MINING':
          this.processMining(participant.id, labor, inventory, tick);
          break;
        case 'FARMING':
          this.processFarming(participant.id, labor, inventory, tick);
          break;
        case 'INDUSTRIAL':
          // Industrial skill handles both refining and manufacturing
          this.processIndustrial(participant.id, labor, inventory, tick);
          break;
        case 'SERVICE':
          // Service workers help others (no direct production for now)
          // In future: could boost others' efficiency
          break;
      }
    }
  }

  /**
   * Determines participant's primary activity based on highest skill.
   */
  private determineActivity(labor: LaborComponent): string {
    let maxSkill = 0;
    let activity = 'MINING'; // Default to mining

    for (const [skill, level] of Object.entries(labor.skills)) {
      if (level > maxSkill) {
        maxSkill = level;
        activity = skill;
      }
    }

    return activity;
  }

  /**
   * Mining - extracts minerals from the ground.
   * Anyone can mine. Small chance of discovering gold.
   * Asset bonus increases production rate.
   *
   * NOTE: Participants assigned to a mine (via MiningSystem) are skipped here
   * as their mining is handled by the MiningSystem.
   */
  private processMining(
    participantId: string,
    labor: LaborComponent,
    inventory: InventoryComponent,
    tick: Tick
  ): void {
    // Check if participant is assigned to a mine - if so, skip abstract mining
    // MiningSystem handles their resource extraction
    const participant = this.engine.entityManager.get(participantId);
    if (participant) {
      const position = participant.getComponent<PositionComponent>('POSITION');
      if (position?.workLocationId) {
        // This miner is working at a mine, MiningSystem handles their production
        return;
      }
    }

    const config = this.engine.config;
    const minerals = config.resources.minerals;
    if (minerals.length === 0) return;

    // Calculate production based on skill
    const skillMultiplier = labor.getSkillLevel('MINING');

    // Apply asset bonus from inventory (MiningAssets)
    const assetBonus = this.getAssetBonus(inventory, 'MINING');
    const baseProduction = BASE_PRODUCTION.MINING * skillMultiplier * assetBonus;

    // Check for gold discovery first (rare!)
    if (this.engine.random.next() < GOLD_DISCOVERY_CHANCE) {
      // Found gold!
      const goldAmount = 1; // Always 1 unit when discovered
      inventory.add('Gold', goldAmount);

      this.engine.eventBus.emit('GOLD_DISCOVERED', tick, {
        sourceEntityId: participantId,
        data: {
          resource: 'Gold',
          quantity: goldAmount,
          message: 'Struck gold!',
        },
      });
    }

    // Regular mineral extraction (not gold)
    const nonGoldMinerals = minerals.filter(m => m.name !== 'Gold');
    if (nonGoldMinerals.length === 0) return;

    // Pick a random mineral to extract
    const mineral = this.engine.random.pick(nonGoldMinerals);
    if (!mineral) return;

    // Calculate actual production with some variance
    const variance = 1 + this.engine.random.nextFloat(-0.2, 0.2);
    const production = baseProduction * mineral.extractionRate * variance;

    // Add to participant's inventory
    inventory.add(mineral.name, production);

    this.engine.eventBus.emit('EXTRACTION', tick, {
      sourceEntityId: participantId,
      data: {
        resource: mineral.name,
        quantity: production,
      },
    });
  }

  /**
   * Farming - grows nutritional and industrial resources.
   * Requires time for crops to grow (simplified for now).
   * Asset bonus increases production rate.
   */
  private processFarming(
    participantId: string,
    labor: LaborComponent,
    inventory: InventoryComponent,
    tick: Tick
  ): void {
    const config = this.engine.config;
    const grownResources = config.resources.grown;
    if (grownResources.length === 0) return;

    // Calculate production based on skill
    const skillMultiplier = labor.getSkillLevel('FARMING');

    // Apply asset bonus from inventory (FarmingAssets)
    const assetBonus = this.getAssetBonus(inventory, 'FARMING');
    const baseProduction = BASE_PRODUCTION.FARMING * skillMultiplier * assetBonus;

    // Pick a random grown resource to harvest
    const resource = this.engine.random.pick(grownResources);
    if (!resource) return;

    // Simplified: produce fraction of yield per tick
    // Full growth cycle would take growthTime ticks
    const productionRate = resource.yieldPerHarvest / resource.growthTime;
    const variance = 1 + this.engine.random.nextFloat(-0.2, 0.2);
    const production = baseProduction * productionRate * variance;

    // Add to participant's inventory
    inventory.add(resource.name, production);

    this.engine.eventBus.emit('HARVEST', tick, {
      sourceEntityId: participantId,
      data: {
        resource: resource.name,
        quantity: production,
        isNutritional: resource.isNutritional,
      },
    });
  }

  /**
   * Industrial work - refining and manufacturing.
   * Requires input resources to produce output.
   */
  private processIndustrial(
    participantId: string,
    labor: LaborComponent,
    inventory: InventoryComponent,
    tick: Tick
  ): void {
    const config = this.engine.config;

    // Try refining first, then manufacturing
    const didRefine = this.tryRefining(participantId, labor, inventory, tick);

    if (!didRefine) {
      this.tryManufacturing(participantId, labor, inventory, tick);
    }
  }

  /**
   * Attempts to refine resources if inputs are available.
   * Asset bonus increases production rate.
   */
  private tryRefining(
    participantId: string,
    labor: LaborComponent,
    inventory: InventoryComponent,
    tick: Tick
  ): boolean {
    const refinedResources = this.engine.config.resources.refined;
    if (refinedResources.length === 0) return false;

    // Calculate production based on skill
    const skillMultiplier = labor.getSkillLevel('INDUSTRIAL');

    // Apply asset bonus from inventory (industrial activity)
    const assetBonus = this.getAssetBonus(inventory, 'INDUSTRIAL');
    const baseProduction = BASE_PRODUCTION.REFINING * skillMultiplier * assetBonus;

    // Find a recipe we have inputs for
    for (const recipe of refinedResources) {
      if (this.hasInputs(inventory, recipe.inputs)) {
        // Consume inputs
        for (const [inputName, inputQty] of Object.entries(recipe.inputs)) {
          inventory.remove(inputName, inputQty * baseProduction);
        }

        // Produce output
        const output = recipe.outputQuantity * baseProduction;
        inventory.add(recipe.name, output);

        this.engine.eventBus.emit('REFINING', tick, {
          sourceEntityId: participantId,
          data: {
            resource: recipe.name,
            quantity: output,
            inputs: recipe.inputs,
          },
        });

        return true;
      }
    }

    return false;
  }

  /**
   * Attempts to manufacture goods if inputs are available.
   * Asset bonus increases production rate.
   */
  private tryManufacturing(
    participantId: string,
    labor: LaborComponent,
    inventory: InventoryComponent,
    tick: Tick
  ): boolean {
    const manufacturedResources = this.engine.config.resources.manufactured;
    if (manufacturedResources.length === 0) return false;

    // Calculate production based on skill
    const skillMultiplier = labor.getSkillLevel('INDUSTRIAL');

    // Apply asset bonus from inventory (industrial activity)
    const assetBonus = this.getAssetBonus(inventory, 'INDUSTRIAL');
    const baseProduction = BASE_PRODUCTION.MANUFACTURING * skillMultiplier * assetBonus;

    // Find a recipe we have inputs for
    for (const product of manufacturedResources) {
      if (this.hasInputs(inventory, product.inputs)) {
        // Check if this product requires gold (for gold consumption)
        const requiresGold = 'Gold' in product.inputs;

        // Consume inputs
        for (const [inputName, inputQty] of Object.entries(product.inputs)) {
          inventory.remove(inputName, inputQty * baseProduction);
        }

        // Produce output
        const output = product.outputQuantity * baseProduction;
        inventory.add(product.name, output);

        this.engine.eventBus.emit('MANUFACTURING', tick, {
          sourceEntityId: participantId,
          data: {
            resource: product.name,
            quantity: output,
            isProductive: product.isProductive,
            consumedGold: requiresGold,
          },
        });

        // If gold was consumed, emit special event
        if (requiresGold) {
          this.engine.eventBus.emit('GOLD_CONSUMED', tick, {
            sourceEntityId: participantId,
            data: {
              quantity: (product.inputs as Record<string, number>)['Gold'] * baseProduction,
              product: product.name,
            },
          });
        }

        return true;
      }
    }

    return false;
  }

  /**
   * Checks if inventory has all required inputs for a recipe.
   */
  private hasInputs(
    inventory: InventoryComponent,
    inputs: Record<string, number>
  ): boolean {
    for (const [resourceName, requiredQty] of Object.entries(inputs)) {
      if (!inventory.has(resourceName, requiredQty)) {
        return false;
      }
    }
    return true;
  }
}
