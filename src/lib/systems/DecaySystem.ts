/**
 * DecaySystem - Asset Depreciation
 *
 * This system handles the natural decay of assets over time:
 * - Assets lose health each tick based on their decay rate
 * - Assets that reach 0 health are destroyed
 * - Higher level assets generally last longer
 *
 * This creates ongoing demand for:
 * - Maintenance (future feature)
 * - New asset construction
 * - Manufactured resources for replacement
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import { LifespanComponent } from '@/lib/entities/base/Component';

/**
 * DecaySystem class - manages asset depreciation.
 */
export class DecaySystem implements System {
  readonly name = 'DecaySystem';
  readonly priority = SYSTEM_PRIORITIES.DECAY;

  private engine!: SimulationEngine;

  /**
   * Initializes the system with engine references.
   */
  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  /**
   * Updates the system for one tick.
   * Applies decay to all assets.
   */
  update(tick: Tick): void {
    const assets = this.engine.entityManager.getByType('ASSET');

    for (const asset of assets) {
      this.processDecay(asset.id, tick);
    }
  }

  /**
   * Processes decay for a single asset.
   */
  private processDecay(assetId: string, tick: Tick): void {
    const asset = this.engine.entityManager.get(assetId);
    if (!asset) return;

    const lifespan = asset.getComponent<LifespanComponent>('LIFESPAN');
    if (!lifespan) return;

    // Apply decay
    lifespan.tick();

    // Emit decay event
    this.engine.eventBus.emit('ASSET_DECAYED', tick, {
      sourceEntityId: assetId,
      data: {
        health: lifespan.health,
        decayAmount: lifespan.decayRate,
      },
    });

    // Check if asset should be destroyed
    if (lifespan.shouldDie()) {
      this.destroyAsset(assetId, tick);
    }
  }

  /**
   * Destroys an asset that has reached end of life.
   */
  private destroyAsset(assetId: string, tick: Tick): void {
    const asset = this.engine.entityManager.get(assetId);
    if (!asset) return;

    // Queue for removal
    this.engine.entityManager.queueRemoval(assetId);

    // Emit destruction event
    this.engine.eventBus.emit('ASSET_DESTROYED', tick, {
      sourceEntityId: assetId,
      data: {
        assetType: asset.type,
        name: asset.name,
      },
    });

    // TODO: Release any workers assigned to this asset
    // TODO: Consider salvage value
  }
}
