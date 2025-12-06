/**
 * SimulationEngine - Core Simulation Orchestrator
 *
 * The SimulationEngine is the heart of the economic simulation.
 * It coordinates all other components:
 * - Clock: Time management
 * - EntityManager: Entity lifecycle
 * - EventBus: Event communication
 * - Systems: Game logic
 *
 * The engine runs in a tick-based loop:
 * 1. Advance clock
 * 2. Run all systems in order
 * 3. Process events
 * 4. Clean up removed entities
 * 5. Calculate metrics
 */

import type {
  SimulationConfig,
  SimulationState,
  SimulationMetrics,
  Tick,
  EntityType,
  SerializedEntity,
} from '@/types';
import { Clock } from './Clock';
import { EventBus } from './EventBus';
import { EntityManager } from './EntityManager';
import { SeededRandom } from '@/lib/utils/random';
import { Entity } from '@/lib/entities/base/Entity';
import {
  WalletComponent,
  InventoryComponent,
  LifespanComponent,
  LaborComponent,
  NeedsComponent,
  FamilyComponent,
  FarmPlotComponent,
  AnimalComponent,
  PositionComponent,
  ShelterComponent,
} from '@/lib/entities/base/Component';
import {
  EnemySystem,
  ShelterSystem,
  PopulationSystem,
  DepartureSystem,
  ReproductionSystem,
  LaborSystem,
  AssetCraftingSystem,
  DroppedItemSystem,
  MiningSystem,
  FarmingSystem,
  ProductionSystem,
  HuntingSystem,
  MarketSystem,
  FoodSystem,
  ConsumptionSystem,
  BankingSystem,
  MonetarySystem,
  FiscalSystem,
  DecaySystem,
} from '@/lib/systems';
import type { BankingSystem as BankingSystemType } from '@/lib/systems/BankingSystem';
import type { MonetarySystem as MonetarySystemType } from '@/lib/systems/MonetarySystem';
import type { MarketSystem as MarketSystemType } from '@/lib/systems/MarketSystem';

/**
 * Base interface for simulation systems.
 * Systems contain the logic that processes entities each tick.
 */
export interface System {
  /** Unique name for this system */
  readonly name: string;

  /** Priority for execution order (lower = earlier) */
  readonly priority: number;

  /**
   * Initializes the system with engine references.
   * Called once when the system is registered.
   */
  initialize?(engine: SimulationEngine): void;

  /**
   * Updates the system for one tick.
   * Called every tick in priority order.
   *
   * @param tick - Current simulation tick
   */
  update(tick: Tick): void;

  /**
   * Cleans up the system.
   * Called when the simulation is stopped.
   */
  cleanup?(): void;
}

/**
 * SimulationEngine class - Main simulation orchestrator.
 *
 * @example
 * const config = getBasePreset();
 * const engine = new SimulationEngine(config);
 * await engine.initialize();
 * engine.start();
 */
export class SimulationEngine {
  /** Simulation configuration */
  readonly config: SimulationConfig;

  /** Time management */
  readonly clock: Clock;

  /** Event system */
  readonly eventBus: EventBus;

  /** Entity management */
  readonly entityManager: EntityManager;

  /** Seeded random number generator */
  readonly random: SeededRandom;

  /** Registered systems */
  private systems: System[] = [];

  /** Whether the simulation is currently running */
  private running: boolean = false;

  /** Whether the simulation is paused */
  private paused: boolean = false;

  /** Current playback speed multiplier */
  private speed: number = 1;

  /** Timer ID for auto-run mode */
  private tickTimer: NodeJS.Timeout | null = null;

  /** Callback for state updates (for UI) */
  private onStateChange?: (state: SimulationState) => void;

  /** Cached metrics for efficiency */
  private cachedMetrics: SimulationMetrics | null = null;

  /** Last tick when metrics were calculated */
  private lastMetricsTick: Tick = -1;

  /** Cumulative count of participants killed by enemies (tracked via events) */
  private deathsByEnemies: number = 0;

  /**
   * Creates a new SimulationEngine.
   *
   * @param config - The simulation configuration
   */
  constructor(config: SimulationConfig) {
    this.config = config;
    this.clock = new Clock({
      tickRate: config.tickRate,
      ticksPerDay: config.ticksPerDay,
    });
    this.eventBus = new EventBus();
    this.entityManager = new EntityManager();
    this.random = new SeededRandom(config.seed);
  }

  /**
   * Initializes the simulation with starting entities and systems.
   * Must be called before start().
   */
  async initialize(): Promise<void> {
    // Create the singleton entities (Government, Central Bank, Banking System)
    this.createGovernment();
    this.createCentralBank();
    this.createBankingSystem();

    // Create initial participants
    await this.createInitialPopulation();

    // Create initial resources, assets, and animals
    // Note: Farm plots are created dynamically by FarmingSystem when food is needed
    this.createInitialResources();
    this.createInitialAssets();
    this.createInitialAnimals();

    // Register all systems in priority order (they'll be initialized in the loop below)
    // Priority order ensures proper causality in the 10-tick lifespan model
    this.registerSystem(new EnemySystem());          // 85: Enemy spawning, movement, attacks
    this.registerSystem(new ShelterSystem());        // 90: Shelter assignment and construction
    this.registerSystem(new PopulationSystem());     // 100: Aging, deaths, orphaning
    this.registerSystem(new DepartureSystem());      // 125: Voluntary emigration (crowding)
    this.registerSystem(new ReproductionSystem());   // 150: Adults create children
    this.registerSystem(new LaborSystem());          // 200: Assign workers
    this.registerSystem(new DroppedItemSystem());    // 210: Pick up dropped items
    this.registerSystem(new AssetCraftingSystem());  // 220: Craft assets in shelters
    this.registerSystem(new MiningSystem());         // 275: Mine construction and extraction
    this.registerSystem(new FarmingSystem());        // 280: Farm plot management
    this.registerSystem(new ProductionSystem());     // 300: Resource production
    this.registerSystem(new HuntingSystem());        // 350: Animal hunting
    this.registerSystem(new MarketSystem());         // 400: Trading
    this.registerSystem(new FoodSystem());           // 450: Food distribution
    this.registerSystem(new ConsumptionSystem());    // 500: Other consumption
    this.registerSystem(new BankingSystem());        // 600: Banking
    this.registerSystem(new MonetarySystem());       // 700: Central bank
    this.registerSystem(new FiscalSystem());         // 800: Taxes
    this.registerSystem(new DecaySystem());          // 900: Asset decay

    // Initialize all registered systems
    for (const system of this.systems) {
      if (system.initialize) {
        system.initialize(this);
      }
    }

    // Track enemy kills for cumulative death metrics
    this.eventBus.subscribe('ENEMY_ATTACK', () => {
      this.deathsByEnemies++;
    });

    console.log(
      `[SimulationEngine] Initialized with ${this.entityManager.count()} entities`
    );
  }

  /**
   * Registers a system with the engine.
   * Systems are sorted by priority after registration.
   *
   * @param system - The system to register
   */
  registerSystem(system: System): void {
    this.systems.push(system);
    // Sort by priority
    this.systems.sort((a, b) => a.priority - b.priority);
  }

  /**
   * Unregisters a system by name.
   *
   * @param name - The system name
   */
  unregisterSystem(name: string): void {
    const index = this.systems.findIndex((s) => s.name === name);
    if (index >= 0) {
      const system = this.systems[index];
      if (system.cleanup) {
        system.cleanup();
      }
      this.systems.splice(index, 1);
    }
  }

  /**
   * Gets a registered system by name.
   *
   * @param name - The system name
   * @returns The system, or undefined
   */
  getSystem<T extends System>(name: string): T | undefined {
    return this.systems.find((s) => s.name === name) as T | undefined;
  }

  /**
   * Starts the simulation in auto-run mode.
   * The simulation will automatically advance ticks at the configured rate.
   */
  start(): void {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this.scheduleNextTick();
  }

  /**
   * Pauses the simulation.
   * Can be resumed with resume().
   */
  pause(): void {
    this.paused = true;
    if (this.tickTimer) {
      clearTimeout(this.tickTimer);
      this.tickTimer = null;
    }
  }

  /**
   * Resumes a paused simulation.
   */
  resume(): void {
    if (!this.running || !this.paused) return;
    this.paused = false;
    this.scheduleNextTick();
  }

  /**
   * Stops the simulation completely.
   */
  stop(): void {
    this.running = false;
    this.paused = false;
    if (this.tickTimer) {
      clearTimeout(this.tickTimer);
      this.tickTimer = null;
    }

    // Cleanup systems
    for (const system of this.systems) {
      if (system.cleanup) {
        system.cleanup();
      }
    }
  }

  /**
   * Advances the simulation by one tick.
   * Can be called manually for step-by-step execution.
   *
   * @returns The new simulation state
   */
  tick(): SimulationState {
    // Advance clock
    this.clock.tick();
    const currentTick = this.clock.getCurrentTick();

    // Run all systems in order
    for (const system of this.systems) {
      system.update(currentTick);
    }

    // Process event queue
    this.eventBus.processQueue();

    // Clean up removed entities
    this.entityManager.processRemovals();

    // Invalidate metrics cache
    this.cachedMetrics = null;

    // Get current state
    const state = this.getState();

    // Notify listeners
    if (this.onStateChange) {
      this.onStateChange(state);
    }

    return state;
  }

  /**
   * Gets the current simulation state.
   *
   * @returns The current state
   */
  getState(): SimulationState {
    return {
      tick: this.clock.getCurrentTick(),
      isRunning: this.running,
      isPaused: this.paused,
      speed: this.speed,
      entities: this.entityManager.serialize(),
      metrics: this.getMetrics(),
      config: this.config,
    };
  }

  /**
   * Gets the current simulation metrics.
   * Metrics are cached and only recalculated when needed.
   *
   * @returns Current metrics
   */
  getMetrics(): SimulationMetrics {
    const currentTick = this.clock.getCurrentTick();

    if (this.cachedMetrics && this.lastMetricsTick === currentTick) {
      return this.cachedMetrics;
    }

    this.cachedMetrics = this.calculateMetrics();
    this.lastMetricsTick = currentTick;
    return this.cachedMetrics;
  }

  /**
   * Sets the playback speed.
   *
   * @param speed - Speed multiplier (1 = normal, 2 = 2x, etc.)
   */
  setSpeed(speed: number): void {
    this.speed = Math.max(0.1, Math.min(10, speed));
    // Reschedule if running
    if (this.running && !this.paused && this.tickTimer) {
      clearTimeout(this.tickTimer);
      this.scheduleNextTick();
    }
  }

  /**
   * Gets the current playback speed.
   *
   * @returns Speed multiplier
   */
  getSpeed(): number {
    return this.speed;
  }

  /**
   * Sets a callback for state changes.
   *
   * @param callback - Function to call when state changes
   */
  onStateUpdate(callback: (state: SimulationState) => void): void {
    this.onStateChange = callback;
  }

  /**
   * Checks if the simulation is running.
   */
  isRunning(): boolean {
    return this.running;
  }

  /**
   * Checks if the simulation is paused.
   */
  isPaused(): boolean {
    return this.paused;
  }

  /**
   * Schedules the next tick based on speed.
   */
  private scheduleNextTick(): void {
    if (!this.running || this.paused) return;

    const delay = this.config.tickRate / this.speed;
    this.tickTimer = setTimeout(() => {
      this.tick();
      this.scheduleNextTick();
    }, delay);
  }

  /**
   * Creates the Government entity.
   */
  private createGovernment(): void {
    const gov = this.entityManager.create('GOVERNMENT', 0);
    gov.name = 'Federal Government';

    gov.addComponent(new WalletComponent(this.config.government.initialTreasury));
    gov.addComponent(new InventoryComponent());

    this.entityManager.indexComponent(gov.id, 'WALLET');
    this.entityManager.indexComponent(gov.id, 'INVENTORY');
  }

  /**
   * Creates the Central Bank entity.
   */
  private createCentralBank(): void {
    const cb = this.entityManager.create('CENTRAL_BANK', 0);
    cb.name = 'Central Bank';

    cb.addComponent(new WalletComponent(this.config.centralBank.initialReserves));
    cb.addComponent(new InventoryComponent());

    this.entityManager.indexComponent(cb.id, 'WALLET');
    this.entityManager.indexComponent(cb.id, 'INVENTORY');
  }

  /**
   * Creates the Banking System entity.
   */
  private createBankingSystem(): void {
    const bank = this.entityManager.create('BANKING_SYSTEM', 0);
    bank.name = 'Commercial Banking System';

    bank.addComponent(new WalletComponent(this.config.banking.initialCapital));

    this.entityManager.indexComponent(bank.id, 'WALLET');
  }

  /**
   * Creates the initial population of participants.
   *
   * In the 10-tick lifespan model:
   * - All initial participants start as YOUNG_ADULT (age 3-5) or ADULT (age 6-8)
   * - No children in initial population (they will be born via reproduction)
   * - Each participant has a FamilyComponent for tracking family relationships
   * - maxAge is always 10 (10-tick lifespan)
   */
  private async createInitialPopulation(): Promise<void> {
    const { population } = this.config;

    for (let i = 0; i < population.initialCount; i++) {
      const participant = this.entityManager.create('PARTICIPANT', 0);

      // Start participants at YOUNG_ADULT or ADULT stage (age 3-8)
      // This ensures all initial participants can work
      const age = this.random.nextInt(3, 8);

      // Random initial wealth using Pareto distribution for inequality
      const wealth = this.random.nextPareto(
        population.wealthDistribution.min,
        2 - population.wealthDistribution.gini
      );
      const cappedWealth = Math.min(wealth, population.wealthDistribution.max);

      // Determine primary skill based on distribution
      const skillRoll = this.random.next();
      let primarySkill = 'SERVICE';
      let cumulative = 0;
      for (const [skill, weight] of Object.entries(population.skillDistribution)) {
        cumulative += weight;
        if (skillRoll < cumulative) {
          primarySkill = skill;
          break;
        }
      }

      // Create skill levels (higher for primary skill)
      const skills: Record<string, number> = {
        MINING: primarySkill === 'MINING' ? 0.8 : this.random.nextFloat(0.2, 0.5),
        FARMING: primarySkill === 'FARMING' ? 0.8 : this.random.nextFloat(0.2, 0.5),
        INDUSTRIAL: primarySkill === 'INDUSTRIAL' ? 0.8 : this.random.nextFloat(0.2, 0.5),
        SERVICE: primarySkill === 'SERVICE' ? 0.8 : this.random.nextFloat(0.2, 0.5),
      };

      // In 10-tick lifespan model, maxAge is always 10
      const maxAge = 10;

      // Add components
      participant.addComponent(new WalletComponent(cappedWealth));
      participant.addComponent(new InventoryComponent());
      participant.addComponent(new LaborComponent(1, skills)); // All adults have labor capacity
      participant.addComponent(new NeedsComponent(100, 1)); // Nutrition decay rate of 1 per tick
      participant.addComponent(new LifespanComponent(age, maxAge, 100, 0));
      participant.addComponent(new FamilyComponent(null)); // No parent (founding generation)
      participant.addComponent(new PositionComponent()); // Position for visual grid (set by MiningSystem)

      // Give initial food supply (enough for sustainable start)
      // More food allows time to establish hunting/farming before starvation
      const inventory = participant.getComponent<InventoryComponent>('INVENTORY');
      if (inventory) {
        inventory.add('food', this.random.nextInt(50, 100));
      }

      // Index components
      for (const type of participant.getComponentTypes()) {
        this.entityManager.indexComponent(participant.id, type);
      }

      // Name for debugging
      participant.name = `Participant ${i + 1}`;
      participant.addTag(primarySkill.toLowerCase());
    }
  }

  /**
   * Creates initial resource entities based on config.
   */
  private createInitialResources(): void {
    // Create mineral resource pools (represent world supply)
    for (const [name, amount] of Object.entries(this.config.world.mineralDeposits)) {
      const resource = this.entityManager.create('MINERAL_RESOURCE', 0);
      resource.name = name;
      resource.addComponent(new InventoryComponent());
      resource.getComponent<InventoryComponent>('INVENTORY')?.add(name, amount);

      this.entityManager.indexComponent(resource.id, 'INVENTORY');
    }
  }

  /**
   * Creates initial assets as inventory items for participants.
   * Assets are now inventory items (MiningAsset, FarmingAsset, WeaponAsset)
   * that provide production bonuses:
   * - MiningAsset: +1 mineral per tick (base 10, max 50)
   * - FarmingAsset: +10 food per harvest (base 100, max 500)
   * - WeaponAsset: No current effect (reserved for combat)
   */
  private createInitialAssets(): void {
    const participants = this.entityManager.getByType('PARTICIPANT');
    if (participants.length === 0) return;

    // Give some participants starting assets
    // 1 asset per 10 participants, distributed randomly
    const miningAssetCount = Math.max(1, Math.floor(participants.length / 10));
    const farmingAssetCount = Math.max(1, Math.floor(participants.length / 10));
    const weaponAssetCount = Math.max(1, Math.floor(participants.length / 20));

    // Distribute mining assets
    for (let i = 0; i < miningAssetCount; i++) {
      const recipient = this.random.pick(participants);
      if (recipient) {
        const inventory = recipient.getComponent<InventoryComponent>('INVENTORY');
        if (inventory) {
          inventory.add('MiningAsset', 1);
        }
      }
    }

    // Distribute farming assets
    for (let i = 0; i < farmingAssetCount; i++) {
      const recipient = this.random.pick(participants);
      if (recipient) {
        const inventory = recipient.getComponent<InventoryComponent>('INVENTORY');
        if (inventory) {
          inventory.add('FarmingAsset', 1);
        }
      }
    }

    // Distribute weapon assets
    for (let i = 0; i < weaponAssetCount; i++) {
      const recipient = this.random.pick(participants);
      if (recipient) {
        const inventory = recipient.getComponent<InventoryComponent>('INVENTORY');
        if (inventory) {
          inventory.add('WeaponAsset', 1);
        }
      }
    }
  }

  /**
   * Creates initial animals for hunting.
   * Animals are spawned at random positions on the grid.
   * Scaled to ensure food sustainability even for small populations.
   */
  private createInitialAnimals(): void {
    const gridSize = 3000; // Match visual grid size
    const padding = 100;

    // Scale animals with population: 3 animals per participant, minimum 3
    // This ensures even a single participant has enough hunting opportunities
    const animalCount = Math.max(3, this.config.population.initialCount * 3);

    for (let i = 0; i < animalCount; i++) {
      const animal = this.entityManager.create('ANIMAL', 0);
      animal.name = `Animal ${i + 1}`;

      // Random position within the grid
      const x = padding + this.random.nextInt(0, gridSize - padding * 2);
      const y = padding + this.random.nextInt(0, gridSize - padding * 2);

      animal.addComponent(new AnimalComponent(x, y));
      this.entityManager.indexComponent(animal.id, 'ANIMAL');
    }
  }

  /**
   * Calculates all simulation metrics including gold standard and asset metrics.
   */
  private calculateMetrics(): SimulationMetrics {
    const tick = this.clock.getCurrentTick();
    const participants = this.entityManager.getByType('PARTICIPANT');
    const assets = this.entityManager.getByType('ASSET');

    // Population metrics
    const population = participants.length;
    // In gold standard, everyone works - no traditional employment
    const employed = population; // Everyone is "employed" (self-employed)

    // Wealth, gold, food, and resource metrics
    let totalWealth = 0;
    let totalGoldInCirculation = 0;
    let totalFood = 0;
    let totalStone = 0;
    let totalIron = 0;
    let totalCopper = 0;
    let totalGold = 0;
    let totalTungsten = 0;
    let totalMiningAssets = 0;
    let totalFarmingAssets = 0;
    let totalWeaponAssets = 0;
    let starvingCount = 0;
    const wealths: number[] = [];

    for (const p of participants) {
      const wallet = p.getComponent<WalletComponent>('WALLET');
      const inventory = p.getComponent<InventoryComponent>('INVENTORY');
      const needs = p.getComponent<NeedsComponent>('NEEDS');
      if (wallet) {
        totalWealth += wallet.balance;
        wealths.push(wallet.balance);
      }
      if (inventory) {
        totalGoldInCirculation += inventory.getQuantity('Gold');
        totalFood += inventory.getQuantity('food');
        // Track building resources for shelter construction monitoring
        totalStone += inventory.getQuantity('Stone');
        totalIron += inventory.getQuantity('Iron');
        totalCopper += inventory.getQuantity('Copper');
        totalGold += inventory.getQuantity('Gold');
        totalTungsten += inventory.getQuantity('Tungsten');
        // Track crafted assets
        totalMiningAssets += inventory.getQuantity('MiningAsset');
        totalFarmingAssets += inventory.getQuantity('FarmingAsset');
        totalWeaponAssets += inventory.getQuantity('WeaponAsset');
      }
      // Count as starving if nutrition is below 20 (matches NeedsComponent.isStarving())
      if (needs && needs.nutrition < 20) {
        starvingCount++;
      }
    }

    // Shelter metrics - count operational vs under construction
    const shelters = this.entityManager.getByType('SHELTER');
    let sheltersUnderConstruction = 0;
    let sheltersOperational = 0;
    for (const shelter of shelters) {
      const shelterComp = shelter.getComponent<ShelterComponent>('SHELTER');
      if (shelterComp) {
        if (shelterComp.isOperational()) {
          sheltersOperational++;
        } else {
          sheltersUnderConstruction++;
        }
      }
    }
    // Each operational shelter can house 20 people
    const shelterCapacity = sheltersOperational * 20;

    // Gini coefficient calculation using O(n log n) formula instead of O(n²)
    // Formula: G = (2 * Σ(i * x_i) / (n * Σx_i)) - (n + 1) / n
    // where x_i are sorted wealth values and i is 1-indexed rank
    wealths.sort((a, b) => a - b);
    let gini = 0;
    if (wealths.length > 0 && totalWealth > 0) {
      const n = wealths.length;
      let weightedSum = 0;
      for (let i = 0; i < n; i++) {
        // i+1 because formula uses 1-indexed ranks
        weightedSum += (i + 1) * wealths[i];
      }
      gini = (2 * weightedSum) / (n * totalWealth) - (n + 1) / n;
      // Clamp to [0, 1] range
      gini = Math.min(1, Math.max(0, gini));
    }

    // Government metrics
    const government = this.entityManager.getByType('GOVERNMENT')[0];
    const treasury = government?.getComponent<WalletComponent>('WALLET')?.balance || 0;

    // Banking system metrics
    const bankingSystem = this.getSystem<BankingSystemType>('BankingSystem');
    const bankGoldReserves = bankingSystem?.getGoldReserves() || 0;
    const totalDeposits = bankingSystem?.getTotalDeposits() || 0;
    const totalLoans = bankingSystem?.getTotalLoans() || 0;

    // Central bank metrics
    const centralBank = this.entityManager.getByType('CENTRAL_BANK')[0];
    const cbWallet = centralBank?.getComponent<WalletComponent>('WALLET')?.balance || 0;
    const monetarySystem = this.getSystem<MonetarySystemType>('MonetarySystem');
    const centralBankGoldReserves = monetarySystem?.getGoldReserves() || 0;

    // Asset metrics
    let miningAssets = 0;
    let farmingAssets = 0;
    let industrialAssets = 0;

    for (const asset of assets) {
      const assetType = asset.getComponent<AssetTypeComponent>('ASSET_TYPE');
      if (assetType) {
        switch (assetType.assetType) {
          case 'MINING':
            miningAssets++;
            break;
          case 'FARMING':
            farmingAssets++;
            break;
          case 'INDUSTRIAL':
            industrialAssets++;
            break;
        }
      }
    }

    // Market metrics
    const marketSystem = this.getSystem<MarketSystemType>('MarketSystem');
    const tradeVolumeThisTick = marketSystem?.getTickTradeVolume() || 0;
    const tradeCountThisTick = marketSystem?.getTickTradeCount() || 0;
    const averagePrices = marketSystem?.getAllPrices() || {};

    // Money supply (simplified: all wallet balances)
    const moneySupply = totalWealth + treasury + cbWallet;

    return {
      tick,
      population,
      births: 0,
      deaths: 0,
      employmentRate: population > 0 ? employed / population : 0,
      moneySupply,
      velocity: 0,
      inflation: 0,

      // Gold standard metrics
      goldDiscoveredThisTick: 0, // Would track from events
      goldConvertedThisTick: 0, // Would track from events
      totalGoldInCirculation,
      bankGoldReserves,
      centralBankGoldReserves,

      // Banking metrics
      totalDeposits,
      totalLoans,
      loanToDepositRatio: totalDeposits > 0 ? totalLoans / totalDeposits : 0,

      // Government metrics
      taxRevenue: 0,
      governmentSpending: 0,
      deficit: 0,
      treasury,

      // Production metrics
      gdp: 0,
      gdpGrowth: 0,
      totalProduction: {},
      totalConsumption: {},

      // Asset metrics
      totalAssets: assets.length,
      miningAssets,
      farmingAssets,
      industrialAssets,

      // Market metrics
      tradeVolumeThisTick,
      tradeCountThisTick,

      // Price metrics
      averagePrices,
      priceIndex: 100,

      // Wealth distribution
      giniCoefficient: gini,
      averageWealth: population > 0 ? totalWealth / population : 0,
      medianWealth: wealths.length > 0 ? wealths[Math.floor(wealths.length / 2)] : 0,

      // Food metrics
      totalFood,
      avgFoodPerPerson: population > 0 ? totalFood / population : 0,
      starvingCount,

      // Resource metrics (for shelter construction monitoring)
      totalStone,
      totalIron,
      totalCopper,
      totalGold,
      totalTungsten,

      // Crafted asset counts
      totalMiningAssets,
      totalFarmingAssets,
      totalWeaponAssets,

      sheltersUnderConstruction,
      sheltersOperational,
      shelterCapacity,

      // Enemy metrics
      enemyCount: this.entityManager.getByType('ENEMY').length,
      deathsByEnemies: this.deathsByEnemies,
    };
  }

  /**
   * Serializes the engine state for persistence.
   */
  serialize(): {
    tick: Tick;
    entities: SerializedEntity[];
    events: unknown[];
  } {
    return {
      tick: this.clock.getCurrentTick(),
      entities: this.entityManager.serialize(),
      events: this.eventBus.serializeHistory(1000),
    };
  }

  /**
   * Resets the engine to initial state.
   */
  reset(): void {
    this.stop();
    this.clock.reset();
    this.eventBus.reset();
    this.entityManager.clear();
    this.random.reset();
    this.cachedMetrics = null;
    this.lastMetricsTick = -1;
  }
}
