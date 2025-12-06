/**
 * ProductionSystem - Resource Production
 *
 * This system handles production of all resources:
 * - Mining: Extracts mineral resources
 * - Farming: Grows nutritional and industrial resources
 * - Refining: Processes raw materials
 * - Manufacturing: Creates final products
 *
 * Production requires:
 * - Assets (mines, farms, factories)
 * - Labor (workers to operate assets)
 * - Input resources (for refining/manufacturing)
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import { InventoryComponent, LifespanComponent } from '@/lib/entities/base/Component';

export class ProductionSystem implements System {
  readonly name = 'ProductionSystem';
  readonly priority = SYSTEM_PRIORITIES.PRODUCTION;

  private engine!: SimulationEngine;

  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  update(tick: Tick): void {
    this.processAssetProduction(tick);
  }

  /**
   * Processes production for all operational assets.
   */
  private processAssetProduction(tick: Tick): void {
    const assets = this.engine.entityManager.getByType('ASSET');

    for (const asset of assets) {
      const lifespan = asset.getComponent<LifespanComponent>('LIFESPAN');

      // Only produce if asset is healthy enough
      if (!lifespan || lifespan.health < 10) continue;

      // Determine production type based on tags
      if (asset.hasTag('mining')) {
        this.produceMineralResources(asset.id, tick);
      } else if (asset.hasTag('farming')) {
        this.produceGrownResources(asset.id, tick);
      } else if (asset.hasTag('industrial')) {
        this.produceManufacturedResources(asset.id, tick);
      }
    }
  }

  /**
   * Produces mineral resources from a mining asset.
   */
  private produceMineralResources(assetId: string, tick: Tick): void {
    // Get a random mineral type from config
    const minerals = this.engine.config.resources.minerals;
    if (minerals.length === 0) return;

    const mineral = this.engine.random.pick(minerals);
    if (!mineral) return;

    // Calculate production (simplified)
    const production = mineral.extractionRate * (1 + this.engine.random.nextFloat(-0.2, 0.2));

    // Add to world mineral supply tracking
    // In full implementation, this would add to asset owner's inventory

    this.engine.eventBus.emit('EXTRACTION', tick, {
      sourceEntityId: assetId,
      data: {
        resource: mineral.name,
        quantity: production,
      },
    });
  }

  /**
   * Produces grown resources from a farming asset.
   */
  private produceGrownResources(assetId: string, tick: Tick): void {
    const grownResources = this.engine.config.resources.grown;
    if (grownResources.length === 0) return;

    const resource = this.engine.random.pick(grownResources);
    if (!resource) return;

    // Simplified: produce some each tick (ignoring growth time for now)
    const production = resource.yieldPerHarvest / resource.growthTime;

    this.engine.eventBus.emit('HARVEST', tick, {
      sourceEntityId: assetId,
      data: {
        resource: resource.name,
        quantity: production,
        isNutritional: resource.isNutritional,
      },
    });
  }

  /**
   * Produces manufactured resources from an industrial asset.
   */
  private produceManufacturedResources(assetId: string, tick: Tick): void {
    const manufactured = this.engine.config.resources.manufactured;
    if (manufactured.length === 0) return;

    const product = this.engine.random.pick(manufactured);
    if (!product) return;

    // Simplified: produce some each tick (ignoring inputs for now)
    const production = product.outputQuantity / product.manufacturingTime;

    this.engine.eventBus.emit('MANUFACTURING', tick, {
      sourceEntityId: assetId,
      data: {
        resource: product.name,
        quantity: production,
        isProductive: product.isProductive,
      },
    });
  }
}
