/**
 * FarmingSystem - Manages farm plots and crop cycles.
 *
 * Farm plots follow a 3-tick growth cycle:
 * 1. PLANTING (Tick 1): Seeds are planted
 * 2. GROWING (Tick 2): Crops are growing
 * 3. HARVEST (Tick 3): Crops ready to harvest, yields 100 food
 *
 * After harvest, the plot returns to EMPTY state.
 * Only productive participants (YOUNG_ADULT, ADULT, OLD) can farm.
 *
 * This system runs before ProductionSystem to ensure farm plots
 * are processed before other production activities.
 */

import type { Tick } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import {
  InventoryComponent,
  LifespanComponent,
  FarmPlotComponent,
} from '@/lib/entities/base/Component';

/**
 * FarmingSystem - Handles farm plot state advancement and harvesting.
 */
export class FarmingSystem implements System {
  readonly name = 'FarmingSystem';
  readonly priority = SYSTEM_PRIORITIES.FARMING;

  private engine!: SimulationEngine;

  /**
   * Initializes the system with engine references.
   */
  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  /**
   * Updates the system for one tick.
   * Processes all farm plots: advance state, harvest, assign farmers.
   */
  update(tick: Tick): void {
    // First, process existing farm plots
    this.advanceFarmStates(tick);

    // Then harvest any ready plots
    this.processHarvests(tick);

    // Finally, assign farmers to empty plots
    this.assignFarmers(tick);
  }

  /**
   * Advances all farm plot states that have assigned farmers.
   * Farm plots only progress when they have a farmer working them.
   */
  private advanceFarmStates(tick: Tick): void {
    const farmPlots = this.engine.entityManager.getByType('FARM_PLOT');

    for (const plot of farmPlots) {
      const farmPlot = plot.getComponent<FarmPlotComponent>('FARM_PLOT');
      if (!farmPlot) continue;

      // Only advance if there's a farmer assigned (except for HARVEST state)
      if (farmPlot.farmerId || farmPlot.state === 'HARVEST') {
        farmPlot.ticksInState++;

        // Each state lasts 1 tick, then advances to the next
        // EMPTY -> PLANTING -> GROWING -> HARVEST
        if (farmPlot.state !== 'EMPTY' && farmPlot.state !== 'HARVEST') {
          farmPlot.advanceState();
        }
      }
    }
  }

  /**
   * Processes harvests for plots in HARVEST state.
   * Adds 100 food to the farmer's inventory.
   */
  private processHarvests(tick: Tick): void {
    const farmPlots = this.engine.entityManager.getByType('FARM_PLOT');

    for (const plot of farmPlots) {
      const farmPlot = plot.getComponent<FarmPlotComponent>('FARM_PLOT');
      if (!farmPlot || !farmPlot.isReadyToHarvest()) continue;

      // Get the farmer
      if (farmPlot.farmerId) {
        const farmer = this.engine.entityManager.get(farmPlot.farmerId);
        if (farmer) {
          const inventory = farmer.getComponent<InventoryComponent>('INVENTORY');
          if (inventory) {
            // Add food to farmer's inventory
            inventory.add('food', farmPlot.harvestYield);

            // Emit harvest event
            this.engine.eventBus.emit('FARM_HARVESTED', tick, {
              sourceEntityId: plot.id,
              targetEntityId: farmPlot.farmerId,
              data: {
                plotId: plot.id,
                farmerId: farmPlot.farmerId,
                foodYield: farmPlot.harvestYield,
              },
            });
          }
        }
      }

      // Reset the plot to empty for next cycle
      farmPlot.advanceState(); // HARVEST -> EMPTY
    }
  }

  /**
   * Assigns available farmers to empty farm plots.
   * Prioritizes participants with farming skills.
   */
  private assignFarmers(tick: Tick): void {
    const farmPlots = this.engine.entityManager.getByType('FARM_PLOT');
    const participants = this.engine.entityManager.getByType('PARTICIPANT');

    // Find all empty plots that need farmers
    const emptyPlots: FarmPlotComponent[] = [];
    for (const plot of farmPlots) {
      const farmPlot = plot.getComponent<FarmPlotComponent>('FARM_PLOT');
      if (farmPlot && farmPlot.needsFarmer()) {
        emptyPlots.push(farmPlot);
      }
    }

    if (emptyPlots.length === 0) return;

    // Find productive participants who could farm
    // We'll assign one farmer per plot, prioritizing those with farming skills
    const availableFarmers: Array<{ id: string; farmingSkill: number }> = [];

    for (const participant of participants) {
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
      if (!lifespan || !lifespan.isProductive()) continue;

      // Check if this participant is already farming a plot
      let alreadyFarming = false;
      for (const plot of farmPlots) {
        const farmPlot = plot.getComponent<FarmPlotComponent>('FARM_PLOT');
        if (farmPlot && farmPlot.farmerId === participant.id) {
          alreadyFarming = true;
          break;
        }
      }

      if (!alreadyFarming) {
        // Get farming skill level
        const labor = participant.getComponent('LABOR');
        const farmingSkill = (labor as { skills?: { FARMING?: number } })?.skills?.FARMING || 0.5;
        availableFarmers.push({ id: participant.id, farmingSkill });
      }
    }

    // Sort by farming skill (highest first)
    availableFarmers.sort((a, b) => b.farmingSkill - a.farmingSkill);

    // Assign farmers to empty plots
    const plotsToFill = Math.min(emptyPlots.length, availableFarmers.length);
    for (let i = 0; i < plotsToFill; i++) {
      const plot = emptyPlots[i];
      const farmer = availableFarmers[i];

      plot.assignFarmer(farmer.id);
      plot.advanceState(); // EMPTY -> PLANTING

      // Emit planting event
      this.engine.eventBus.emit('FARM_PLANTED', tick, {
        data: {
          farmerId: farmer.id,
          newState: 'PLANTING',
        },
      });
    }
  }
}
