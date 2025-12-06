/**
 * MiningSystem - Manages mine construction, operation, and resource extraction.
 *
 * Mining workflow:
 * 1. If no available mine exists, miners dig a new one
 * 2. Multiple workers can contribute to construction (1 work unit each per tick)
 * 3. Mine completes at 5 work units (visual: 5 concentric squares)
 * 4. Operational mines allow up to 20 workers
 * 5. Each worker extracts minerals per tick (base 10, +1 per MiningAsset, max 50)
 * 6. Working in mines costs 1.5x food (15 instead of 10)
 * 7. Mine collapses when 10,000 resources depleted
 *
 * Asset bonuses:
 * - Each MiningAsset in worker's inventory adds +1 minerals per tick
 * - Base extraction: 10 minerals per tick
 * - Maximum extraction: 50 minerals per tick (40 MiningAssets needed)
 *
 * Mineral distribution (per tick per worker):
 * - Copper: ~50% chance (most common)
 * - Iron: ~30% chance
 * - Tungsten: ~15% chance (rare)
 * - Gold: ~5% chance (very rare, used for money)
 */

import type { Tick, EntityId } from '@/types';
import type { System, SimulationEngine } from '@/lib/engine/SimulationEngine';
import { SYSTEM_PRIORITIES } from './index';
import {
  InventoryComponent,
  LaborComponent,
  LifespanComponent,
  MineComponent,
  PositionComponent,
} from '@/lib/entities/base/Component';

/**
 * Mineral rarity weights for weighted random selection.
 * Must sum to 1.0. Stone is most common (used for shelters), Gold is rarest.
 */
const MINERAL_WEIGHTS: Record<string, number> = {
  Stone: 0.50,     // Most common - primary building material for shelters
  Copper: 0.25,    // Common - used in asset making
  Iron: 0.15,      // Less common - used in assets and shelters
  Tungsten: 0.07,  // Rare - valuable assets
  Gold: 0.03,      // Very rare - used for money (gold standard)
};

/**
 * Configuration for the mining system.
 */
interface MiningConfig {
  /** Work units required to complete a mine */
  constructionWorkUnits: number;
  /** Maximum workers per mine */
  maxWorkersPerMine: number;
  /** Resources per mine */
  resourcesPerMine: number;
  /** Base minerals extracted per worker per tick (without assets) */
  baseExtractionRate: number;
  /** Bonus minerals per MiningAsset owned */
  assetBonusPerAsset: number;
  /** Maximum minerals per worker per tick (with assets) */
  maxExtractionRate: number;
  /** Food multiplier for mine workers (1.5x = 15 food per tick) */
  foodMultiplier: number;
  /** Grid size for positioning */
  gridSize: number;
}

/**
 * MiningSystem - Handles mine construction, extraction, and collapse.
 */
export class MiningSystem implements System {
  readonly name = 'MiningSystem';
  readonly priority = SYSTEM_PRIORITIES.MINING;

  private engine!: SimulationEngine;

  /** Configuration for mining mechanics */
  private config: MiningConfig = {
    constructionWorkUnits: 5,
    maxWorkersPerMine: 20,
    resourcesPerMine: 10000,
    baseExtractionRate: 10,    // Base minerals per tick without assets
    assetBonusPerAsset: 1,     // +1 mineral per MiningAsset
    maxExtractionRate: 50,     // Maximum with 40 MiningAssets
    foodMultiplier: 1.5,
    gridSize: 3000,
  };

  /** Track workers assigned to mines this tick (for food calculation) */
  private mineWorkerIds: Set<string> = new Set();

  /**
   * Initializes the system with engine references.
   */
  initialize(engine: SimulationEngine): void {
    this.engine = engine;
  }

  /**
   * Updates the system for one tick.
   * Processes mine construction, assignment, extraction, and collapse.
   */
  update(tick: Tick): void {
    // Clear the mine worker tracking for this tick
    this.mineWorkerIds.clear();

    // 1. Clear previous tick's worker assignments from mines
    this.clearMineWorkers();

    // 2. Assign miners to operational mines or mines under construction
    this.assignMiners(tick);

    // 3. Process mine construction progress
    this.processConstruction(tick);

    // 4. Process resource extraction from operational mines
    this.processExtraction(tick);

    // 5. Handle depleted mines (collapse)
    this.handleDepletedMines(tick);
  }

  /**
   * Clears all worker assignments from mines at the start of each tick.
   * Workers are re-assigned fresh each tick based on current conditions.
   */
  private clearMineWorkers(): void {
    const mines = this.engine.entityManager.getByType('MINE');

    for (const mine of mines) {
      const mineComp = mine.getComponent<MineComponent>('MINE');
      if (mineComp) {
        mineComp.clearWorkers();
      }
    }
  }

  /**
   * Assigns mining-skilled participants to mines.
   * If no mine is available, starts digging a new one.
   */
  private assignMiners(tick: Tick): void {
    const participants = this.engine.entityManager.getByType('PARTICIPANT');
    const mines = this.engine.entityManager.getByType('MINE');

    // Find miners (participants with MINING as primary skill who are productive)
    const miners: Array<{
      id: string;
      entity: ReturnType<typeof this.engine.entityManager.get>;
      labor: LaborComponent;
    }> = [];

    for (const participant of participants) {
      const lifespan = participant.getComponent<LifespanComponent>('LIFESPAN');
      if (!lifespan || !lifespan.isProductive()) continue;

      const labor = participant.getComponent<LaborComponent>('LABOR');
      if (!labor) continue;

      // Check if primary skill is MINING
      const primarySkill = this.getPrimarySkill(labor);
      if (primarySkill !== 'MINING') continue;

      miners.push({ id: participant.id, entity: participant, labor });
    }

    if (miners.length === 0) return;

    // Categorize mines by state
    const operationalMines: Array<{ id: string; comp: MineComponent }> = [];
    const constructionMines: Array<{ id: string; comp: MineComponent }> = [];

    for (const mine of mines) {
      const mineComp = mine.getComponent<MineComponent>('MINE');
      if (!mineComp) continue;

      if (mineComp.state === 'OPERATIONAL' && mineComp.hasSpace()) {
        operationalMines.push({ id: mine.id, comp: mineComp });
      } else if (mineComp.state === 'UNDER_CONSTRUCTION') {
        constructionMines.push({ id: mine.id, comp: mineComp });
      }
    }

    // Assign miners to available mines
    for (const miner of miners) {
      let assigned = false;

      // First, try to join an operational mine with space
      for (const mine of operationalMines) {
        if (mine.comp.addWorker(miner.id)) {
          this.updateMinerPosition(miner.entity, mine.id, mine.comp.position);
          this.mineWorkerIds.add(miner.id);
          assigned = true;
          break;
        }
      }

      if (assigned) continue;

      // Try to join a mine under construction
      for (const mine of constructionMines) {
        if (!mine.comp.workerIds.includes(miner.id)) {
          mine.comp.workerIds.push(miner.id);
          this.updateMinerPosition(miner.entity, mine.id, mine.comp.position);
          this.mineWorkerIds.add(miner.id);
          assigned = true;
          break;
        }
      }

      if (assigned) continue;

      // No mine available - start digging a new one
      const newMine = this.createMine(tick);
      if (newMine) {
        const mineComp = newMine.getComponent<MineComponent>('MINE')!;
        mineComp.workerIds.push(miner.id);
        this.updateMinerPosition(miner.entity, newMine.id, mineComp.position);
        this.mineWorkerIds.add(miner.id);

        // Add to construction mines for other miners this tick
        constructionMines.push({ id: newMine.id, comp: mineComp });

        this.engine.eventBus.emit('MINE_DIG_STARTED', tick, {
          sourceEntityId: miner.id,
          targetEntityId: newMine.id,
          data: {
            minerId: miner.id,
            mineId: newMine.id,
            position: mineComp.position,
          },
        });
      }
    }
  }

  /**
   * Updates a miner's position to be at/near their assigned mine.
   */
  private updateMinerPosition(
    miner: ReturnType<typeof this.engine.entityManager.get> | null,
    mineId: string,
    minePosition: { x: number; y: number }
  ): void {
    if (!miner) return;

    let position = miner.getComponent<PositionComponent>('POSITION');
    if (!position) {
      // Create position component if it doesn't exist
      position = new PositionComponent();
      miner.addComponent(position);
      this.engine.entityManager.indexComponent(miner.id, 'POSITION');
    }

    position.setWorkLocation(mineId, minePosition);
  }

  /**
   * Processes construction progress on mines under construction.
   */
  private processConstruction(tick: Tick): void {
    const mines = this.engine.entityManager.getByType('MINE');

    for (const mine of mines) {
      const mineComp = mine.getComponent<MineComponent>('MINE');
      if (!mineComp || mineComp.state !== 'UNDER_CONSTRUCTION') continue;

      // Count workers contributing to construction
      const workerCount = mineComp.workerIds.length;
      if (workerCount === 0) continue;

      // Each worker contributes 1 work unit per tick
      const completed = mineComp.addConstructionProgress(workerCount);

      this.engine.eventBus.emit('MINE_DIG_PROGRESS', tick, {
        targetEntityId: mine.id,
        data: {
          mineId: mine.id,
          progress: mineComp.constructionProgress,
          workers: workerCount,
        },
      });

      if (completed) {
        this.engine.eventBus.emit('MINE_COMPLETED', tick, {
          targetEntityId: mine.id,
          data: {
            mineId: mine.id,
            position: mineComp.position,
          },
        });
      }
    }
  }

  /**
   * Processes resource extraction for all operational mines.
   * Each worker's extraction rate depends on their MiningAsset count.
   */
  private processExtraction(tick: Tick): void {
    const mines = this.engine.entityManager.getByType('MINE');

    for (const mine of mines) {
      const mineComp = mine.getComponent<MineComponent>('MINE');
      if (!mineComp || mineComp.state !== 'OPERATIONAL') continue;

      const workerCount = mineComp.getWorkerCount();
      if (workerCount === 0) continue;

      // Calculate extraction per worker based on their MiningAssets
      // Each worker gets individual extraction rate
      for (const workerId of mineComp.workerIds) {
        const worker = this.engine.entityManager.get(workerId);
        if (!worker) continue;

        const inventory = worker.getComponent<InventoryComponent>('INVENTORY');
        if (!inventory) continue;

        // Calculate extraction rate: base + (assets * bonus), capped at max
        const miningAssets = inventory.getQuantity('MiningAsset');
        const extractionRate = Math.min(
          this.config.maxExtractionRate,
          this.config.baseExtractionRate + miningAssets * this.config.assetBonusPerAsset
        );

        // Extract resources from mine
        const actualExtracted = mineComp.extractResources(extractionRate);

        if (actualExtracted > 0) {
          // Distribute minerals to this worker
          this.distributeMineralsToWorker(workerId, inventory, actualExtracted, tick, mine.id);
        }
      }
    }
  }

  /**
   * Distributes extracted minerals to a single worker using rarity weights.
   * Mineral type is determined by weighted random selection.
   *
   * @param workerId - ID of the worker receiving minerals
   * @param inventory - Worker's inventory component
   * @param amount - Amount of minerals to distribute
   * @param tick - Current tick
   * @param mineId - ID of the mine
   */
  private distributeMineralsToWorker(
    workerId: string,
    inventory: InventoryComponent,
    amount: number,
    tick: Tick,
    mineId: string
  ): void {
    // Select mineral type based on rarity weights
    const mineral = this.selectMineralByWeight();

    inventory.add(mineral, amount);

    this.engine.eventBus.emit('MINE_EXTRACTION', tick, {
      sourceEntityId: workerId,
      targetEntityId: mineId,
      data: {
        mineral,
        quantity: amount,
        workerId,
        mineId,
      },
    });

    // Special event for gold discovery (for gold standard money creation)
    if (mineral === 'Gold') {
      this.engine.eventBus.emit('GOLD_DISCOVERED', tick, {
        sourceEntityId: workerId,
        data: {
          resource: 'Gold',
          quantity: amount,
          message: 'Struck gold in the mine!',
        },
      });
    }
  }

  /**
   * Selects a mineral type based on rarity weights.
   * Uses cumulative probability for weighted random selection.
   */
  private selectMineralByWeight(): string {
    const roll = this.engine.random.next();
    let cumulative = 0;

    for (const [mineral, weight] of Object.entries(MINERAL_WEIGHTS)) {
      cumulative += weight;
      if (roll < cumulative) {
        return mineral;
      }
    }

    return 'Copper'; // Fallback to most common
  }

  /**
   * Handles depleted mines - collapse and remove.
   */
  private handleDepletedMines(tick: Tick): void {
    const mines = this.engine.entityManager.getByType('MINE');

    for (const mine of mines) {
      const mineComp = mine.getComponent<MineComponent>('MINE');
      if (!mineComp || mineComp.state !== 'DEPLETED') continue;

      // Clear work locations for all workers in this mine
      for (const workerId of mineComp.workerIds) {
        const worker = this.engine.entityManager.get(workerId);
        if (worker) {
          const position = worker.getComponent<PositionComponent>('POSITION');
          if (position) {
            position.clearWorkLocation();
          }
        }
      }

      this.engine.eventBus.emit('MINE_COLLAPSED', tick, {
        targetEntityId: mine.id,
        data: {
          mineId: mine.id,
          position: mineComp.position,
        },
      });

      // Remove the mine entity
      this.engine.entityManager.queueRemoval(mine.id);
    }
  }

  /**
   * Creates a new mine entity using deterministic cluster-based positioning.
   * Mines are placed near the central hub, offset from farms to create distinct zones.
   * This ensures all work locations cluster together predictably.
   */
  private createMine(tick: Tick): ReturnType<typeof this.engine.entityManager.create> | null {
    const mine = this.engine.entityManager.create('MINE', tick);
    const padding = 200;

    // Calculate deterministic position based on existing mine count
    const existingMines = this.engine.entityManager.getByType('MINE');
    const { x, y } = this.determineMinePosition(existingMines.length);

    // Clamp to grid bounds
    const clampedX = Math.max(padding, Math.min(this.config.gridSize - padding, x));
    const clampedY = Math.max(padding, Math.min(this.config.gridSize - padding, y));

    const mineComponent = new MineComponent(clampedX, clampedY);
    mine.addComponent(mineComponent);
    mine.name = `Mine ${mine.id.slice(-6)}`;

    this.engine.entityManager.indexComponent(mine.id, 'MINE');

    return mine;
  }

  /**
   * Calculates deterministic mine position near the central hub.
   * Mines are offset from center (where farms are) to create distinct zones,
   * but still close enough to cluster with the settlement.
   *
   * @param mineIndex - Number of existing mines (0 = first mine)
   * @returns Position for the new mine
   */
  private determineMinePosition(mineIndex: number): { x: number; y: number } {
    const centerX = this.config.gridSize / 2;
    const centerY = this.config.gridSize / 2;
    const baseOffset = 250; // Mines start offset from center (where farms are)
    const spacing = 100; // Space between mines

    // First mine: offset to the right of center (farms are at center)
    // Subsequent mines: spiral around in a different pattern than farms
    const angle = (mineIndex * 1.2) + (Math.PI / 4); // Start at 45 degrees, different spiral rate
    const distance = baseOffset + (spacing * Math.sqrt(mineIndex));

    return {
      x: centerX + Math.cos(angle) * distance,
      y: centerY + Math.sin(angle) * distance,
    };
  }

  /**
   * Gets the primary skill for a labor component.
   * Returns the skill with the highest level.
   */
  private getPrimarySkill(labor: LaborComponent): string {
    let maxSkill = 0;
    let primary = 'MINING';

    for (const [skill, level] of Object.entries(labor.skills)) {
      if (level > maxSkill) {
        maxSkill = level;
        primary = skill;
      }
    }

    return primary;
  }

  /**
   * Checks if a worker is assigned to a mine this tick.
   * Used by FoodSystem to apply 1.5x food consumption for mine workers.
   *
   * @param workerId - The ID of the worker to check
   * @returns true if the worker is mining this tick
   */
  isWorkerInMine(workerId: string): boolean {
    return this.mineWorkerIds.has(workerId);
  }

  /**
   * Gets the food consumption multiplier for mine workers.
   * Mine workers consume 1.5x normal food (15 instead of 10).
   */
  getFoodMultiplier(): number {
    return this.config.foodMultiplier;
  }
}
