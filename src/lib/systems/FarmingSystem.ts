/**
 * FarmingSystem - Manages farm plot creation, cultivation, and harvesting.
 *
 * Farm plots are created dynamically by participants when system food is low:
 * - Anyone productive (YOUNG_ADULT, ADULT, OLD) can create and work farms
 * - Farms are created when average food per person drops below threshold
 * - Workers must actively work farms each tick for them to progress
 * - Workers are positioned at their farm plots (like miners at mines)
 *
 * Farm growth cycle (requires active worker each tick):
 * 1. EMPTY → PLANTING (worker plants seeds)
 * 2. PLANTING → GROWING (worker tends crops)
 * 3. GROWING → HARVEST (worker continues tending)
 * 4. HARVEST → food collected, back to EMPTY
 *
 * Asset bonuses:
 * - Each FarmingAsset in farmer's inventory adds +10 food to harvest yield
 * - Base harvest: 100 food
 * - Maximum harvest: 500 food (40 FarmingAssets needed)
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
  PositionComponent,
  LaborComponent,
} from '@/lib/entities/base/Component';

/**
 * Configuration for the farming system.
 */
interface FarmingConfig {
  /** Average food per person below which new farms are created */
  lowFoodThreshold: number;
  /** Grid size for positioning new farms */
  gridSize: number;
  /** Maximum farms one participant can work */
  maxFarmsPerWorker: number;
  /** Base food yield per harvest (without assets) */
  baseHarvestYield: number;
  /** Bonus food per FarmingAsset owned */
  assetBonusPerAsset: number;
  /** Maximum food yield per harvest (with assets) */
  maxHarvestYield: number;
}

/**
 * FarmingSystem - Handles dynamic farm creation, cultivation, and harvesting.
 * Participants create farms when food is scarce and must actively work them.
 */
export class FarmingSystem implements System {
  readonly name = 'FarmingSystem';
  readonly priority = SYSTEM_PRIORITIES.FARMING;

  private engine!: SimulationEngine;

  /** Configuration for farming mechanics */
  private config: FarmingConfig = {
    lowFoodThreshold: 30,      // Create farms when avg food < 30
    gridSize: 3000,
    maxFarmsPerWorker: 1,      // Each worker can only work one farm
    baseHarvestYield: 100,     // Base food per harvest without assets
    assetBonusPerAsset: 10,    // +10 food per FarmingAsset
    maxHarvestYield: 500,      // Maximum with 40 FarmingAssets
  };

  /** Track workers assigned to farms this tick (for positioning) */
  private farmWorkerIds: Set<string> = new Set();

  /** Map of worker ID to farm ID they're working this tick */
  private workerToFarm: Map<string, string> = new Map();

  /** Map of farm ID to the farmer who was working it last tick (for sticky assignment) */
  private previousFarmToWorker: Map<string, string> = new Map();

  /**
   * Initializes the system with engine references.
   */
  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  /**
   * Updates the system for one tick.
   * Workers must actively choose to work farms each tick.
   */
  update(tick: Tick): void {
    // 1. Clear previous tick's worker assignments
    this.clearFarmWorkers();

    // 2. Assign workers to farms (or create new farms if food is low)
    this.assignFarmersAndCreateFarms(tick);

    // 3. Advance farm states for plots with active workers
    this.advanceFarmStates(tick);

    // 4. Process harvests for ready plots
    this.processHarvests(tick);
  }

  /**
   * Clears all worker assignments from the previous tick.
   * Saves the previous farm-to-worker mapping so we can prefer sticky assignments.
   * Workers must actively re-assign each tick to continue working.
   */
  private clearFarmWorkers(): void {
    // Save last tick's farm-to-worker mapping for sticky assignment
    this.previousFarmToWorker.clear();
    for (const [workerId, farmId] of this.workerToFarm) {
      this.previousFarmToWorker.set(farmId, workerId);
    }

    this.farmWorkerIds.clear();
    this.workerToFarm.clear();

    // Clear farmer IDs from farm plots - workers must re-assign each tick
    const farmPlots = this.engine.entityManager.getByType('FARM_PLOT');
    for (const plot of farmPlots) {
      const farmPlot = plot.getComponent<FarmPlotComponent>('FARM_PLOT');
      if (farmPlot) {
        farmPlot.farmerId = null;
      }
    }
  }

  /**
   * Assigns workers to farms and creates new farms if food supply is low.
   * Anyone productive can farm, prioritized by farming skill.
   */
  private assignFarmersAndCreateFarms(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');
    const farmPlots = this.engine.entityManager.getByType('FARM_PLOT');

    // Calculate current food supply
    const foodStats = this.calculateFoodStats(participants);

    // Get all available farm plots (any state except depleted/removed)
    const availablePlots: Array<{ id: string; comp: FarmPlotComponent; entity: any }> = [];
    for (const plot of farmPlots) {
      const farmPlot = plot.getComponent<FarmPlotComponent>('FARM_PLOT');
      if (farmPlot) {
        availablePlots.push({ id: plot.id, comp: farmPlot, entity: plot });
      }
    }

    // Find productive participants who could farm
    const availableFarmers: Array<{
      id: string;
      entity: any;
      farmingSkill: number;
      currentFood: number;
    }> = [];

    for (const participant of participants) {
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
      if (!lifespan || !lifespan.isProductive()) continue;

      // Check if already assigned to mining (skip miners)
      const position = participant.getComponent<PositionComponent>('POSITION');
      if (position && position.workLocationId) {
        // Check if working at a mine (not a farm)
        const workLocation = this.engine.entityManager.get(position.workLocationId);
        if (workLocation && workLocation.type === 'MINE') continue;
      }

      const labor = participant.getComponent<LaborComponent>('LABOR');
      const farmingSkill = labor?.skills?.FARMING || 0.5;
      const inventory = participant.getComponent<InventoryComponent>('INVENTORY');
      const currentFood = inventory?.getQuantity('food') || 0;

      availableFarmers.push({
        id: participant.id,
        entity: participant,
        farmingSkill,
        currentFood,
      });
    }

    // Sort by need (less food = higher priority) then by skill
    availableFarmers.sort((a, b) => {
      // First prioritize those with less food
      if (a.currentFood < 30 && b.currentFood >= 30) return -1;
      if (b.currentFood < 30 && a.currentFood >= 30) return 1;
      // Then by farming skill
      return b.farmingSkill - a.farmingSkill;
    });

    // Determine how many farmers we need based on food supply
    const needMoreFarms = foodStats.avgFoodPerPerson < this.config.lowFoodThreshold;

    // Build a reverse lookup: farmer ID -> plot they were working last tick
    const previousWorkerToFarm: Map<string, string> = new Map();
    for (const [farmId, workerId] of this.previousFarmToWorker) {
      previousWorkerToFarm.set(workerId, farmId);
    }

    // Track which farmers get assigned in pass 1 (sticky assignments)
    const assignedFarmers: Set<string> = new Set();

    // Build Map for O(1) lookup instead of O(n) find() inside loop
    // This fixes O(farmers × farms) → O(farmers + farms) complexity
    const plotById = new Map(availablePlots.map(p => [p.id, p]));

    // PASS 1: Sticky assignments only - let ALL farmers reclaim their previous plots first
    // This prevents early-processed farmers from stealing later farmers' plots
    for (const farmer of availableFarmers) {
      const previousFarmId = previousWorkerToFarm.get(farmer.id);
      if (previousFarmId) {
        const previousPlot = plotById.get(previousFarmId);
        // Re-assign to previous plot if still in progress or ready to harvest
        if (previousPlot && previousPlot.comp.farmerId === null) {
          if (previousPlot.comp.state === 'PLANTING' ||
              previousPlot.comp.state === 'GROWING' ||
              previousPlot.comp.state === 'HARVEST') {
            previousPlot.comp.assignFarmer(farmer.id);
            this.farmWorkerIds.add(farmer.id);
            this.workerToFarm.set(farmer.id, previousPlot.id);
            this.updateFarmerPosition(farmer.entity, previousPlot.id, previousPlot.comp.position);
            assignedFarmers.add(farmer.id);
          }
        }
      }
    }

    // PASS 2: Fallback assignments for farmers who couldn't get their previous plot
    for (const farmer of availableFarmers) {
      if (assignedFarmers.has(farmer.id)) continue; // Already assigned in pass 1

      let assignedPlot: { id: string; comp: FarmPlotComponent; entity: any } | null = null;

      // Prefer any plots in progress (PLANTING or GROWING)
      for (const plot of availablePlots) {
        if (plot.comp.farmerId === null) {
          if (plot.comp.state === 'PLANTING' || plot.comp.state === 'GROWING') {
            assignedPlot = plot;
            break;
          }
        }
      }

      // If no in-progress plot, find an EMPTY or HARVEST plot
      if (!assignedPlot) {
        for (const plot of availablePlots) {
          if (plot.comp.farmerId === null) {
            if (plot.comp.state === 'EMPTY' || plot.comp.state === 'HARVEST') {
              assignedPlot = plot;
              break;
            }
          }
        }
      }

      if (assignedPlot) {
        assignedPlot.comp.assignFarmer(farmer.id);
        this.farmWorkerIds.add(farmer.id);
        this.workerToFarm.set(farmer.id, assignedPlot.id);
        this.updateFarmerPosition(farmer.entity, assignedPlot.id, assignedPlot.comp.position);
      } else if (needMoreFarms) {
        // No available plot and food is low - create a new farm
        const newFarm = this.createFarm(tick);
        if (newFarm) {
          const farmComp = newFarm.getComponent<FarmPlotComponent>('FARM_PLOT')!;
          farmComp.assignFarmer(farmer.id);
          this.farmWorkerIds.add(farmer.id);
          this.workerToFarm.set(farmer.id, newFarm.id);
          this.updateFarmerPosition(farmer.entity, newFarm.id, farmComp.position);

          // Add to available plots so it can be tracked
          availablePlots.push({ id: newFarm.id, comp: farmComp, entity: newFarm });

          this.engine.eventBus.emit('FARM_CREATED', tick, {
            sourceEntityId: farmer.id,
            targetEntityId: newFarm.id,
            data: {
              farmerId: farmer.id,
              farmId: newFarm.id,
              position: farmComp.position,
            },
          });
        }
      }
      // If not needMoreFarms and no available plots, farmer does something else
    }
  }

  /**
   * Calculates food statistics for the population.
   */
  private calculateFoodStats(participants: any[]): { totalFood: number; avgFoodPerPerson: number } {
    let totalFood = 0;

    for (const p of participants) {
      const inventory = p.getComponent<InventoryComponent>('INVENTORY');
      if (inventory) {
        totalFood += inventory.getQuantity('food');
      }
    }

    const population = participants.length;
    return {
      totalFood,
      avgFoodPerPerson: population > 0 ? totalFood / population : 0,
    };
  }

  /**
   * Updates a farmer's position to be at their assigned farm.
   * Only repositions if the farmer is moving to a different farm,
   * preventing visual "jittering" when staying on the same plot.
   */
  private updateFarmerPosition(
    farmer: any,
    farmPlotId: string,
    farmPosition: { x: number; y: number }
  ): void {
    if (!farmer) return;

    let position = farmer.getComponent<PositionComponent>('POSITION');
    if (!position) {
      // Create position component if it doesn't exist
      position = new PositionComponent();
      farmer.addComponent(position);
      this.engine.entityManager.indexComponent(farmer.id, 'POSITION');
    }

    // Only reposition if moving to a different work location
    if (position.workLocationId !== farmPlotId) {
      position.setWorkLocation(farmPlotId, farmPosition);
    }
  }

  /**
   * Creates a new farm plot using deterministic center-based spiral placement.
   * First farm is at map center; subsequent farms spiral outward deterministically.
   * This ensures all farms cluster together in a predictable, organized pattern.
   */
  private createFarm(tick: Tick): ReturnType<typeof this.engine.entityManager.create> | null {
    const farm = this.engine.entityManager.create('FARM_PLOT', tick);
    const padding = 200;

    // Calculate deterministic position based on existing farm count
    const existingFarms = this.engine.entityManager.getByType('FARM_PLOT');
    const { x, y } = this.determineFarmPosition(existingFarms.length);

    // Clamp to grid bounds
    const clampedX = Math.max(padding, Math.min(this.config.gridSize - padding, x));
    const clampedY = Math.max(padding, Math.min(this.config.gridSize - padding, y));

    const farmComponent = new FarmPlotComponent(clampedX, clampedY);
    farm.addComponent(farmComponent);
    farm.name = `Farm ${farm.id.slice(-6)}`;

    this.engine.entityManager.indexComponent(farm.id, 'FARM_PLOT');

    return farm;
  }

  /**
   * Calculates deterministic farm position using center-based spiral pattern.
   * All farms spawn from map center and expand outward in a spiral.
   * This creates an organized settlement that grows predictably.
   *
   * @param farmIndex - Number of existing farms (0 = first farm)
   * @returns Position for the new farm
   */
  private determineFarmPosition(farmIndex: number): { x: number; y: number } {
    const centerX = this.config.gridSize / 2;
    const centerY = this.config.gridSize / 2;
    const spacing = 120; // Space between farms in the spiral

    if (farmIndex === 0) {
      // First farm at exact center - this is the hub
      return { x: centerX, y: centerY };
    }

    // Spiral outward from center using deterministic pattern
    // Each farm is placed at a specific angle and distance based on index
    const angle = farmIndex * 0.8; // ~45 degrees per farm (gradual spiral)
    const distance = spacing * Math.sqrt(farmIndex); // Expand outward with sqrt for even distribution

    return {
      x: centerX + Math.cos(angle) * distance,
      y: centerY + Math.sin(angle) * distance,
    };
  }

  /**
   * Advances farm plot states for plots with active workers.
   * Only plots with assigned farmers this tick will progress.
   */
  private advanceFarmStates(tick: Tick): void {
    const farmPlots = this.engine.entityManager.getByType('FARM_PLOT');

    for (const plot of farmPlots) {
      const farmPlot = plot.getComponent<FarmPlotComponent>('FARM_PLOT');
      if (!farmPlot) continue;

      // Only advance if there's a farmer actively working this tick
      if (farmPlot.farmerId) {
        farmPlot.ticksInState++;

        // Advance state: EMPTY -> PLANTING -> GROWING -> HARVEST
        // HARVEST is processed separately in processHarvests
        if (farmPlot.state === 'EMPTY') {
          farmPlot.advanceState(); // EMPTY -> PLANTING
          this.engine.eventBus.emit('FARM_PLANTED', tick, {
            sourceEntityId: farmPlot.farmerId,
            targetEntityId: plot.id,
            data: {
              farmerId: farmPlot.farmerId,
              farmId: plot.id,
              newState: 'PLANTING',
            },
          });
        } else if (farmPlot.state === 'PLANTING') {
          farmPlot.advanceState(); // PLANTING -> GROWING
        } else if (farmPlot.state === 'GROWING') {
          farmPlot.advanceState(); // GROWING -> HARVEST
        }
        // HARVEST state is handled in processHarvests
      }
    }
  }

  /**
   * Processes harvests for plots in HARVEST state with active workers.
   * Adds food to the farmer's inventory and resets the plot.
   * Harvest yield is boosted by FarmingAssets in the farmer's inventory.
   */
  private processHarvests(tick: Tick): void {
    const farmPlots = this.engine.entityManager.getByType('FARM_PLOT');

    for (const plot of farmPlots) {
      const farmPlot = plot.getComponent<FarmPlotComponent>('FARM_PLOT');
      if (!farmPlot || !farmPlot.isReadyToHarvest()) continue;

      // Only harvest if there's a farmer working this tick
      if (farmPlot.farmerId) {
        const farmer = this.engine.entityManager.get(farmPlot.farmerId);
        if (farmer) {
          const inventory = farmer.getComponent<InventoryComponent>('INVENTORY');
          if (inventory) {
            // Calculate harvest yield: base + (assets * bonus), capped at max
            const farmingAssets = inventory.getQuantity('FarmingAsset');
            const harvestYield = Math.min(
              this.config.maxHarvestYield,
              this.config.baseHarvestYield + farmingAssets * this.config.assetBonusPerAsset
            );

            // Add food to farmer's inventory
            inventory.add('food', harvestYield);

            // Emit harvest event
            this.engine.eventBus.emit('FARM_HARVESTED', tick, {
              sourceEntityId: plot.id,
              targetEntityId: farmPlot.farmerId,
              data: {
                plotId: plot.id,
                farmerId: farmPlot.farmerId,
                foodYield: harvestYield,
                farmingAssets,
              },
            });
          }
        }

        // Reset the plot to empty for next cycle
        farmPlot.advanceState(); // HARVEST -> EMPTY
      }
      // If no farmer, plot stays in HARVEST state waiting for worker
    }
  }

  /**
   * Checks if a worker is assigned to a farm this tick.
   *
   * @param workerId - The ID of the worker to check
   * @returns true if the worker is farming this tick
   */
  isWorkerOnFarm(workerId: string): boolean {
    return this.farmWorkerIds.has(workerId);
  }

  /**
   * Gets the farm ID a worker is assigned to this tick.
   *
   * @param workerId - The ID of the worker to check
   * @returns The farm ID or undefined if not farming
   */
  getWorkerFarm(workerId: string): string | undefined {
    return this.workerToFarm.get(workerId);
  }
}
