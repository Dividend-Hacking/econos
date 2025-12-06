/**
 * AssetCraftingSystem - Craft assets inside shelters.
 *
 * Assets are inventory items that provide production bonuses:
 * - MiningAsset: +1 mineral per tick per asset (base 10, max 50)
 * - FarmingAsset: +10 food yield per asset (base 100, max 500)
 * - WeaponAsset: No current effect, reserved for future combat mechanics
 *
 * Crafting rules:
 * - Must be inside a shelter (occupant of an operational shelter)
 * - Must have required materials in inventory
 * - Small chance each tick to craft if materials available
 *
 * Crafting costs (simple minerals):
 * - MiningAsset: 20 Iron
 * - FarmingAsset: 20 Stone
 * - WeaponAsset: 15 Iron + 10 Copper
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import {
  InventoryComponent,
  LifespanComponent,
  ShelterComponent,
  PositionComponent,
} from '@/lib/entities/base/Component';

/**
 * Asset crafting recipe - materials required to craft each asset type.
 */
interface AssetRecipe {
  /** Name of the asset item that goes into inventory */
  assetName: string;
  /** Required materials: resource name -> quantity */
  materials: Record<string, number>;
}

/**
 * Crafting recipes for each asset type.
 * Materials are simple minerals that can be mined.
 */
const ASSET_RECIPES: AssetRecipe[] = [
  {
    assetName: 'MiningAsset',
    materials: { Iron: 20 },
  },
  {
    assetName: 'FarmingAsset',
    materials: { Stone: 20 },
  },
  {
    assetName: 'WeaponAsset',
    materials: { Iron: 15, Copper: 10 },
  },
];

/**
 * AssetCraftingSystem - Handles asset crafting inside shelters.
 * Participants with enough materials can craft assets while sheltered.
 */
export class AssetCraftingSystem implements System {
  readonly name = 'AssetCraftingSystem';
  readonly priority = SYSTEM_PRIORITIES.ASSET_CRAFTING;

  private engine!: SimulationEngine;

  /**
   * Initializes the system with engine references.
   */
  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  /**
   * Updates the system for one tick.
   * Checks shelter occupants for crafting opportunities.
   */
  update(tick: Tick): void {
    // Get all operational shelters
    const shelters = this.engine.entityManager.getByType('SHELTER');

    for (const shelter of shelters) {
      const shelterComp = shelter.getComponent<ShelterComponent>('SHELTER');
      if (!shelterComp || !shelterComp.isOperational()) continue;

      // Check each occupant for crafting opportunities
      for (const occupantId of shelterComp.occupantIds) {
        const occupant = this.engine.entityManager.get(occupantId);
        if (!occupant) continue;

        // Only productive participants can craft
        const lifespan = occupant.getComponent<LifespanComponent>('LIFESPAN');
        if (!lifespan || !lifespan.isProductive()) continue;

        const inventory = occupant.getComponent<InventoryComponent>('INVENTORY');
        if (!inventory) continue;

        // Check each recipe and try to craft
        this.tryCrafting(occupantId, inventory, tick);
      }
    }
  }

  /**
   * Attempts to craft an asset if the participant has materials.
   * Small random chance to craft each tick (5%).
   *
   * @param participantId - ID of the crafting participant
   * @param inventory - Participant's inventory
   * @param tick - Current tick
   */
  private tryCrafting(participantId: string, inventory: InventoryComponent, tick: Tick): void {
    // 5% chance to attempt crafting each tick when in shelter with materials
    if (!this.engine.random.chance(0.05)) return;

    // Try each recipe in order
    for (const recipe of ASSET_RECIPES) {
      if (this.canCraft(inventory, recipe)) {
        this.craft(participantId, inventory, recipe, tick);
        return; // Only craft one item per tick
      }
    }
  }

  /**
   * Checks if participant has all materials for a recipe.
   *
   * @param inventory - Participant's inventory
   * @param recipe - Recipe to check
   * @returns True if all materials are available
   */
  private canCraft(inventory: InventoryComponent, recipe: AssetRecipe): boolean {
    for (const [material, quantity] of Object.entries(recipe.materials)) {
      if (!inventory.has(material, quantity)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Crafts an asset: consumes materials and adds asset to inventory.
   *
   * @param participantId - ID of the crafting participant
   * @param inventory - Participant's inventory
   * @param recipe - Recipe being crafted
   * @param tick - Current tick
   */
  private craft(
    participantId: string,
    inventory: InventoryComponent,
    recipe: AssetRecipe,
    tick: Tick
  ): void {
    // Consume materials
    for (const [material, quantity] of Object.entries(recipe.materials)) {
      inventory.remove(material, quantity);
    }

    // Add asset to inventory
    inventory.add(recipe.assetName, 1);

    // Emit crafting event
    this.engine.eventBus.emit('ASSET_CRAFTED', tick, {
      sourceEntityId: participantId,
      data: {
        assetType: recipe.assetName,
        materialsUsed: { ...recipe.materials },
      },
    });
  }
}
