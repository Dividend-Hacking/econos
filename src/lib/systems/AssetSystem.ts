/**
 * AssetSystem - Asset Management
 *
 * In this gold-standard economy, assets increase production efficiency:
 * - Participants can BUILD assets using manufactured resources
 * - Assets have LEVELS (1-5) that increase efficiency
 * - Assets require OPERATORS (participants using them)
 * - Assets have OWNERS who benefit from their use
 *
 * Asset Flow:
 * 1. Participant accumulates manufactured "productive" resources
 * 2. Participant builds asset from those resources
 * 3. Participant (or others) can operate the asset
 * 4. Operators get production bonus from asset level
 * 5. Assets decay over time and eventually break
 *
 * Key Mechanics:
 * - Building: Consumes productive manufactured resources
 * - Operating: Assigns participant to use the asset
 * - Upgrades: Consumes more resources to increase level
 * - Decay: Handled by DecaySystem
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import {
  WalletComponent,
  InventoryComponent,
  LevelComponent,
  OwnershipComponent,
  OperationalComponent,
  AssetTypeComponent,
  LifespanComponent,
  LaborComponent,
} from '@/lib/entities/base/Component';
import { Entity } from '@/lib/entities/base/Entity';

/**
 * Asset building recipe - what resources are needed to build each asset type.
 */
interface AssetRecipe {
  assetType: 'MINING' | 'FARMING' | 'INDUSTRIAL';
  name: string;
  outputType: string;
  requiredResources: Record<string, number>;
  baseProductionRate: number;
  requiredOperators: number;
  maxHealth: number;
  decayRate: number;
}

/**
 * Default recipes for building assets.
 * These can be overridden by config in the future.
 */
const ASSET_RECIPES: AssetRecipe[] = [
  {
    assetType: 'MINING',
    name: 'Mine',
    outputType: 'Mineral',
    requiredResources: { 'Mining Equipment': 5, Steel: 10 },
    baseProductionRate: 2.0,
    requiredOperators: 2,
    maxHealth: 100,
    decayRate: 0.1,
  },
  {
    assetType: 'FARMING',
    name: 'Farm',
    outputType: 'Grown',
    requiredResources: { 'Farm Equipment': 5, Lumber: 10 },
    baseProductionRate: 1.5,
    requiredOperators: 2,
    maxHealth: 100,
    decayRate: 0.08,
  },
  {
    assetType: 'INDUSTRIAL',
    name: 'Factory',
    outputType: 'Manufactured',
    requiredResources: { 'Industrial Machinery': 5, Steel: 15 },
    baseProductionRate: 1.0,
    requiredOperators: 3,
    maxHealth: 100,
    decayRate: 0.12,
  },
];

export class AssetSystem implements System {
  readonly name = 'AssetSystem';
  readonly priority = SYSTEM_PRIORITIES.LABOR + 50; // After labor, before production

  private engine!: SimulationEngine;

  /** Track which participants are operating which assets */
  private operatorAssignments: Map<string, string> = new Map(); // participantId -> assetId

  /** Total assets in the economy */
  private assetCounts: Record<string, number> = {
    MINING: 0,
    FARMING: 0,
    INDUSTRIAL: 0,
  };

  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  update(tick: Tick): void {
    // Count existing assets
    this.countAssets();

    // Participants with enough resources may try to build assets
    this.processBuildAttempts(tick);

    // Assign operators to assets
    this.processOperatorAssignment(tick);

    // Process asset upgrades
    this.processUpgrades(tick);
  }

  /**
   * Counts assets by type for metrics.
   */
  private countAssets(): void {
    this.assetCounts = { MINING: 0, FARMING: 0, INDUSTRIAL: 0 };

    const assets = this.engine.entityManager.getByType('ASSET');
    for (const asset of assets) {
      const assetType = asset.getComponent<AssetTypeComponent>('ASSET_TYPE');
      if (assetType && assetType.assetType in this.assetCounts) {
        this.assetCounts[assetType.assetType]++;
      }
    }
  }

  /**
   * Processes participants attempting to build new assets.
   * Requires having the necessary manufactured resources.
   */
  private processBuildAttempts(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    for (const participant of participants) {
      const inventory = participant.getComponent<InventoryComponent>('INVENTORY');
      const labor = participant.getComponent<LaborComponent>('LABOR');

      if (!inventory || !labor) continue;

      // Only consider building if not already operating an asset
      if (this.operatorAssignments.has(participant.id)) continue;

      // Check if participant can build any asset
      for (const recipe of ASSET_RECIPES) {
        if (this.canBuild(inventory, recipe)) {
          // Small random chance to attempt building
          if (this.engine.random.chance(0.02)) {
            this.buildAsset(participant.id, inventory, recipe, tick);
            break; // Only build one per tick
          }
        }
      }
    }
  }

  /**
   * Checks if participant has resources to build an asset.
   */
  private canBuild(inventory: InventoryComponent, recipe: AssetRecipe): boolean {
    for (const [resource, quantity] of Object.entries(recipe.requiredResources)) {
      if (!inventory.has(resource, quantity)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Builds a new asset for a participant.
   */
  private buildAsset(
    ownerId: string,
    inventory: InventoryComponent,
    recipe: AssetRecipe,
    tick: Tick
  ): void {
    // Consume resources
    for (const [resource, quantity] of Object.entries(recipe.requiredResources)) {
      inventory.remove(resource, quantity);
    }

    // Create the asset entity
    const asset = new Entity('ASSET', `${recipe.name.toLowerCase()}_${Date.now()}`);

    // Add components
    asset.addComponent(new AssetTypeComponent(recipe.assetType, recipe.name, recipe.outputType));
    asset.addComponent(new LevelComponent(1, 5));
    asset.addComponent(new OwnershipComponent(ownerId, 0, tick));
    asset.addComponent(
      new OperationalComponent(recipe.requiredOperators, recipe.baseProductionRate)
    );
    asset.addComponent(new LifespanComponent(0, Infinity, recipe.maxHealth, recipe.decayRate));

    // Register with entity manager
    this.engine.entityManager.add(asset);

    // Emit event
    this.engine.eventBus.emit('ASSET_BUILT', tick, {
      sourceEntityId: ownerId,
      targetEntityId: asset.id,
      data: {
        assetType: recipe.assetType,
        name: recipe.name,
        resourcesUsed: { ...recipe.requiredResources },
      },
    });

    // Owner automatically becomes an operator
    const operational = asset.getComponent<OperationalComponent>('OPERATIONAL');
    if (operational) {
      operational.addOperator(ownerId);
      this.operatorAssignments.set(ownerId, asset.id);
    }
  }

  /**
   * Assigns participants to operate assets.
   * Participants prefer to use their own assets, then look for available ones.
   */
  private processOperatorAssignment(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');
    const assets = this.engine.entityManager.getByType('ASSET');

    for (const participant of participants) {
      // Skip if already assigned
      if (this.operatorAssignments.has(participant.id)) {
        // Verify assignment still valid
        const assetId = this.operatorAssignments.get(participant.id)!;
        const asset = this.engine.entityManager.get(assetId);
        if (!asset || !asset.isActive) {
          this.operatorAssignments.delete(participant.id);
        } else {
          continue;
        }
      }

      const labor = participant.getComponent<LaborComponent>('LABOR');
      if (!labor) continue;

      // Look for an asset to operate
      // Priority: own assets > others' assets with space
      let targetAsset: Entity | null = null;

      // First, check for own assets
      for (const asset of assets) {
        const ownership = asset.getComponent<OwnershipComponent>('OWNERSHIP');
        const operational = asset.getComponent<OperationalComponent>('OPERATIONAL');

        if (!ownership || !operational) continue;

        if (ownership.ownerId === participant.id) {
          // Own asset - join if space available
          if (operational.currentOperators.length < operational.requiredOperators) {
            targetAsset = asset;
            break;
          }
        }
      }

      // If no own asset, look for others with space
      if (!targetAsset) {
        for (const asset of assets) {
          const operational = asset.getComponent<OperationalComponent>('OPERATIONAL');
          if (!operational) continue;

          if (operational.currentOperators.length < operational.requiredOperators) {
            // Small chance to join others' assets
            if (this.engine.random.chance(0.1)) {
              targetAsset = asset;
              break;
            }
          }
        }
      }

      // Assign to asset if found
      if (targetAsset) {
        const operational = targetAsset.getComponent<OperationalComponent>('OPERATIONAL');
        if (operational && operational.addOperator(participant.id)) {
          this.operatorAssignments.set(participant.id, targetAsset.id);
        }
      }
    }
  }

  /**
   * Processes asset upgrades.
   * Owners with enough resources can upgrade their assets.
   */
  private processUpgrades(tick: Tick): void {
    const assets = this.engine.entityManager.getByType('ASSET');

    for (const asset of assets) {
      const ownership = asset.getComponent<OwnershipComponent>('OWNERSHIP');
      const level = asset.getComponent<LevelComponent>('LEVEL');
      const assetType = asset.getComponent<AssetTypeComponent>('ASSET_TYPE');

      if (!ownership || !level || !assetType) continue;
      if (!level.canUpgrade()) continue;

      // Get owner
      const owner = this.engine.entityManager.get(ownership.ownerId);
      if (!owner) continue;

      const inventory = owner.getComponent<InventoryComponent>('INVENTORY');
      if (!inventory) continue;

      // Upgrade cost scales with current level
      const recipe = ASSET_RECIPES.find((r) => r.assetType === assetType.assetType);
      if (!recipe) continue;

      const upgradeCost: Record<string, number> = {};
      for (const [resource, qty] of Object.entries(recipe.requiredResources)) {
        upgradeCost[resource] = Math.ceil(qty * level.level * 0.5);
      }

      // Check if owner can afford upgrade
      let canUpgrade = true;
      for (const [resource, qty] of Object.entries(upgradeCost)) {
        if (!inventory.has(resource, qty)) {
          canUpgrade = false;
          break;
        }
      }

      // Small chance to upgrade if can afford
      if (canUpgrade && this.engine.random.chance(0.01)) {
        // Consume resources
        for (const [resource, qty] of Object.entries(upgradeCost)) {
          inventory.remove(resource, qty);
        }

        // Upgrade
        const oldLevel = level.level;
        level.upgrade();

        // Emit event
        this.engine.eventBus.emit('ASSET_UPGRADED', tick, {
          sourceEntityId: ownership.ownerId,
          targetEntityId: asset.id,
          data: {
            assetType: assetType.assetType,
            oldLevel,
            newLevel: level.level,
            resourcesUsed: { ...upgradeCost },
          },
        });
      }
    }
  }

  /**
   * Gets the production bonus for a participant based on their asset.
   * Returns 1.0 if no asset (base production).
   */
  getProductionBonus(participantId: string): number {
    const assetId = this.operatorAssignments.get(participantId);
    if (!assetId) return 1.0;

    const asset = this.engine.entityManager.get(assetId);
    if (!asset) return 1.0;

    const level = asset.getComponent<LevelComponent>('LEVEL');
    const operational = asset.getComponent<OperationalComponent>('OPERATIONAL');
    const lifespan = asset.getComponent<LifespanComponent>('LIFESPAN');

    if (!level || !operational) return 1.0;

    // Base bonus from level
    let bonus = level.efficiencyMultiplier;

    // Reduce by health if asset is damaged
    if (lifespan) {
      const healthFactor = lifespan.health / 100;
      bonus *= healthFactor;
    }

    // Reduce by staffing efficiency
    bonus *= operational.getStaffingEfficiency();

    return Math.max(1.0, bonus); // Never less than 1
  }

  /**
   * Gets the asset type that a participant is operating.
   * Returns null if not operating any asset.
   */
  getOperatedAssetType(participantId: string): 'MINING' | 'FARMING' | 'INDUSTRIAL' | null {
    const assetId = this.operatorAssignments.get(participantId);
    if (!assetId) return null;

    const asset = this.engine.entityManager.get(assetId);
    if (!asset) return null;

    const assetType = asset.getComponent<AssetTypeComponent>('ASSET_TYPE');
    if (!assetType) return null;

    return assetType.assetType;
  }

  /**
   * Gets asset counts by type.
   */
  getAssetCounts(): Record<string, number> {
    return { ...this.assetCounts };
  }

  /**
   * Gets total number of assets.
   */
  getTotalAssets(): number {
    return Object.values(this.assetCounts).reduce((a, b) => a + b, 0);
  }

  /**
   * Cleans up operator assignments for removed participants.
   */
  cleanupOperator(participantId: string): void {
    const assetId = this.operatorAssignments.get(participantId);
    if (assetId) {
      const asset = this.engine.entityManager.get(assetId);
      if (asset) {
        const operational = asset.getComponent<OperationalComponent>('OPERATIONAL');
        if (operational) {
          operational.removeOperator(participantId);
        }
      }
      this.operatorAssignments.delete(participantId);
    }
  }
}
