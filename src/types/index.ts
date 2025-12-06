/**
 * Econos Type Definitions
 *
 * This file contains all TypeScript types for the economic simulation engine.
 * Types are organized by domain: entities, components, events, configuration, and metrics.
 *
 * The simulation uses an Entity-Component-System (ECS) architecture where:
 * - Entities are unique identifiers with attached components
 * - Components are pure data containers
 * - Systems contain the logic that operates on entities with specific components
 */

// =============================================================================
// CORE TYPES
// =============================================================================

/**
 * Unique identifier for entities in the simulation.
 * Using string UUIDs for readability and debugging.
 */
export type EntityId = string;

/**
 * Represents a single tick (time step) in the simulation.
 * All time-based calculations use tick numbers.
 */
export type Tick = number;

/**
 * All possible entity types in the simulation.
 * Each type has different behaviors and component compositions.
 */
export type EntityType =
  | 'PARTICIPANT'       // Individual economic actors (people)
  | 'GOVERNMENT'        // Fiscal authority (taxes, spending)
  | 'CENTRAL_BANK'      // Monetary authority (money supply, interest rates)
  | 'BANKING_SYSTEM'    // Aggregate commercial banking sector
  | 'MINERAL_RESOURCE'  // Non-renewable extracted resources
  | 'GROWN_RESOURCE'    // Renewable agricultural/industrial resources
  | 'REFINED_RESOURCE'  // Processed raw materials
  | 'MANUFACTURED_RESOURCE' // Final products (productive or desired)
  | 'ASSET'             // Buildings and equipment
  | 'ANIMAL'            // Huntable animals that spawn on the map
  | 'FARM_PLOT'         // Farmable plots with growth cycles
  | 'MINE'              // Mineable locations that must be dug before extraction
  | 'ENEMY'             // Hostile entities that attack participants
  | 'SHELTER'           // Protective structures that house participants
  | 'DROPPED_ITEM';     // Items dropped on death for others to pick up

/**
 * Life stages for participants in the 10-tick lifespan.
 * Each stage has different capabilities:
 * - CHILD (0-2): Consumes food, cannot work
 * - YOUNG_ADULT (3-5): Can work, cannot reproduce
 * - ADULT (6-8): Can work and reproduce
 * - OLD (9): Can work, cannot reproduce
 */
export type LifeStage = 'CHILD' | 'YOUNG_ADULT' | 'ADULT' | 'OLD';

/**
 * Farm plot states in the 3-tick farming cycle.
 * - EMPTY: Plot is ready to be planted
 * - PLANTING: Tick 1 - seeds being planted
 * - GROWING: Tick 2 - crops are growing
 * - HARVEST: Tick 3 - crops ready to harvest (yields 100 food)
 */
export type FarmState = 'EMPTY' | 'PLANTING' | 'GROWING' | 'HARVEST';

/**
 * Mine construction and operation states.
 * - UNDER_CONSTRUCTION: Mine is being dug (0-5 progress)
 * - OPERATIONAL: Mine is ready for extraction (up to 20 workers)
 * - DEPLETED: Mine has exhausted resources and will collapse
 */
export type MineState = 'UNDER_CONSTRUCTION' | 'OPERATIONAL' | 'DEPLETED';

/**
 * Mineral types available for extraction from mines.
 * Rarity-weighted distribution: Copper (50%), Iron (30%), Tungsten (15%), Gold (5%)
 */
export type MineralType = 'Copper' | 'Iron' | 'Tungsten' | 'Gold';

/**
 * Types of assets in the simulation.
 * Each asset type is used in different production chains.
 */
export type AssetType = 'MINING' | 'FARMING' | 'INDUSTRIAL';

/**
 * Categories of grown resources.
 * Industrial resources are used in manufacturing; nutritional are consumed.
 */
export type GrownResourceCategory = 'INDUSTRIAL' | 'NUTRITIONAL';

/**
 * Categories of manufactured resources.
 * Productive resources become assets; desired are consumed by participants.
 */
export type ManufacturedResourceCategory = 'PRODUCTIVE' | 'DESIRED';

/**
 * Skills that participants can have.
 * Determines which types of work they can perform efficiently.
 */
export type Skill = 'MINING' | 'FARMING' | 'INDUSTRIAL' | 'SERVICE';

// =============================================================================
// EVENT TYPES
// =============================================================================

/**
 * All possible event types emitted during simulation.
 * Events enable decoupled communication between systems.
 */
export type EventType =
  // Economic transactions
  | 'TRANSACTION'           // Money transfer between entities
  | 'MARKET_TRADE'          // Buy/sell on market

  // Resource lifecycle
  | 'PRODUCTION'            // Resource created
  | 'CONSUMPTION'           // Resource consumed
  | 'EXTRACTION'            // Mineral extracted
  | 'HARVEST'               // Grown resource harvested
  | 'REFINING'              // Resource refined
  | 'MANUFACTURING'         // Product manufactured

  // Population events
  | 'BIRTH'                 // New participant created
  | 'DEATH'                 // Participant removed
  | 'DEPARTURE'             // Participant voluntarily left (emigration)

  // Employment
  | 'HIRE'                  // Participant assigned to asset
  | 'FIRE'                  // Participant removed from asset

  // Banking events
  | 'DEPOSIT'               // Money deposited in bank
  | 'WITHDRAWAL'            // Money withdrawn from bank
  | 'LOAN_ISSUED'           // New loan created
  | 'LOAN_REPAID'           // Loan paid off
  | 'INTEREST_PAID'         // Interest payment made

  // Gold standard events (money creation/destruction)
  | 'GOLD_DISCOVERED'       // Participant found gold while mining
  | 'GOLD_EXCHANGED'        // Participant exchanged gold for money at bank
  | 'GOLD_CONSUMED'         // Gold used up in manufacturing

  // Monetary policy
  | 'MONEY_CREATED'         // Money created (gold deposit or lending)
  | 'MONEY_DESTROYED'       // Money destroyed (loan repayment)
  | 'INTEREST_RATE_CHANGE'  // Benchmark rate changed
  | 'QE_ACTIVATED'          // Central bank buying gold
  | 'QT_ACTIVATED'          // Central bank selling gold

  // Fiscal policy
  | 'TAX_COLLECTED'         // Tax payment received
  | 'STIMULUS_DISTRIBUTED'  // Government spending distributed
  | 'POLICY_CHANGE'         // Tax/spending rate changed

  // Asset events
  | 'ASSET_BUILT'           // New asset constructed
  | 'ASSET_DECAYED'         // Asset health decreased
  | 'ASSET_DESTROYED'       // Asset reached end of life
  | 'ASSET_UPGRADED'        // Asset level increased

  // Lifespan & Family events
  | 'REPRODUCTION'          // Adult had a child
  | 'ADOPTION'              // Orphan was adopted by another adult
  | 'STARVATION'            // Participant took starvation damage

  // Hunting events
  | 'HUNT'                  // Participant hunted an animal
  | 'ANIMAL_SPAWN'          // New animal spawned on the map

  // Farming events
  | 'FARM_PLANTED'          // Farm plot was planted
  | 'FARM_HARVESTED'        // Farm plot was harvested for food

  // Mining events
  | 'MINE_DIG_STARTED'      // Participant started digging a new mine
  | 'MINE_DIG_PROGRESS'     // Construction progress on a mine
  | 'MINE_COMPLETED'        // Mine construction finished
  | 'MINE_EXTRACTION'       // Resources extracted from mine
  | 'MINE_COLLAPSED'        // Mine depleted and collapsed

  // Enemy events
  | 'ENEMY_SPAWN'           // New enemy spawned on the map
  | 'ENEMY_ATTACK'          // Enemy attacked and killed a participant
  | 'ENEMY_DESPAWN'         // Enemy removed (no targets)

  // Shelter events
  | 'SHELTER_BUILT'         // New shelter constructed
  | 'PARTICIPANT_SHELTERED' // Participant entered shelter
  | 'PARTICIPANT_LEFT_SHELTER' // Participant left shelter

  // Asset crafting events
  | 'ASSET_CRAFTED'         // Asset crafted inside shelter
  | 'ITEM_DROPPED'          // Item dropped on death
  | 'ITEM_PICKED_UP';       // Dropped item picked up

/**
 * Structure of events emitted by the simulation.
 * All events are immutable records of what happened.
 */
export interface SimulationEvent {
  /** The type of event that occurred */
  type: EventType;
  /** The tick when this event occurred */
  tick: Tick;
  /** Entity that initiated the event (optional) */
  sourceEntityId?: EntityId;
  /** Entity affected by the event (optional) */
  targetEntityId?: EntityId;
  /** Event-specific data payload */
  data: Record<string, unknown>;
  /** Timestamp for ordering events within same tick */
  timestamp: number;
}

/**
 * Function signature for event listeners.
 */
export type EventListener = (event: SimulationEvent) => void;

// =============================================================================
// COMPONENT TYPES
// =============================================================================

/**
 * All possible component types that can be attached to entities.
 */
export type ComponentType =
  // Economic components
  | 'WALLET'              // Holds money
  | 'INVENTORY'           // Holds resources
  | 'PRODUCTION'          // Can produce resources
  | 'CONSUMPTION'         // Needs to consume resources

  // Lifecycle components
  | 'LIFESPAN'            // Has age and death
  | 'LEVEL'               // Has upgrade levels
  | 'HEALTH'              // Has condition/durability

  // Behavioral components
  | 'LABOR'               // Can work
  | 'NEEDS'               // Has needs to satisfy
  | 'DECISION'            // Makes economic decisions

  // Financial components
  | 'SAVINGS'             // Has bank deposits
  | 'LOAN'                // Has borrowed money
  | 'TAX'                 // Pays taxes

  // Policy components
  | 'TAX_POLICY'          // Sets tax rates
  | 'SPENDING_POLICY'     // Sets spending rates
  | 'MONETARY_POLICY'     // Sets monetary policy
  | 'MONEY_SUPPLY'        // Controls money supply
  | 'LENDING_POLICY'      // Sets lending rules
  | 'INTEREST_RATE'       // Sets interest rates
  | 'DEPOSITS'            // Holds deposits
  | 'LOAN_PORTFOLIO'      // Manages loans

  // Resource components
  | 'RESOURCE_TYPE'       // Defines resource properties
  | 'QUANTITY'            // Amount of resource
  | 'TRADEABLE'           // Can be traded
  | 'EXTRACTION'          // Can be extracted
  | 'GROWTH'              // Can grow/reproduce
  | 'FARMING'             // Requires farming
  | 'NUTRITION'           // Provides nutrition
  | 'REFINING_RECIPE'     // Recipe for refining
  | 'MANUFACTURING_RECIPE' // Recipe for manufacturing
  | 'DESIRABILITY'        // Consumer desire level

  // Asset components
  | 'ASSET_TYPE'          // Type of asset
  | 'OPERATIONAL'         // Requires operators
  | 'OWNERSHIP'           // Has an owner

  // Lifespan & Family components
  | 'FAMILY'              // Family relationships (parent, children, orphan status)

  // Animal & Farming components
  | 'ANIMAL'              // Animal properties (food yield, position)
  | 'FARM_PLOT'           // Farm plot state (planting, growing, harvest)

  // Mining & Position components
  | 'MINE'                // Mine state (construction progress, workers, resources)
  | 'POSITION'            // Entity position on the visual grid

  // Enemy & Shelter components
  | 'ENEMY'               // Enemy properties (position, target)
  | 'SHELTER'             // Shelter properties (capacity, occupants)
  | 'DROPPED_ITEM';       // Dropped item (position, item type, quantity)

/**
 * Base component data structure.
 * All components extend this with their specific data.
 */
export interface ComponentData {
  type: ComponentType;
}

/**
 * Wallet component - holds money for an entity.
 */
export interface WalletComponentData extends ComponentData {
  type: 'WALLET';
  balance: number;
  /** Running total of all money received */
  totalIncome: number;
  /** Running total of all money spent */
  totalExpenses: number;
}

/**
 * Inventory component - holds resources for an entity.
 * Resources are tracked by type with quantity.
 */
export interface InventoryComponentData extends ComponentData {
  type: 'INVENTORY';
  /** Map of resource type to quantity */
  items: Record<string, number>;
  /** Maximum capacity (optional, -1 for unlimited) */
  capacity: number;
}

/**
 * Lifespan component - tracks age and mortality.
 */
export interface LifespanComponentData extends ComponentData {
  type: 'LIFESPAN';
  /** Current age in ticks */
  age: number;
  /** Maximum age before death (for participants) or decay (for assets) */
  maxAge: number;
  /** Current health/condition (0-100) */
  health: number;
  /** Rate of health decay per tick */
  decayRate: number;
}

/**
 * Labor component - work capability.
 */
export interface LaborComponentData extends ComponentData {
  type: 'LABOR';
  /** Maximum work units per tick */
  capacity: number;
  /** Currently allocated work units */
  allocated: number;
  /** Skill levels for different work types */
  skills: Record<Skill, number>;
  /** Current employment status */
  isEmployed: boolean;
  /** ID of employer asset (if employed) */
  employerId?: EntityId;
  /** Wage rate per tick */
  wageRate: number;
}

/**
 * Needs component - participant requirements.
 * Unsatisfied needs affect behavior and health.
 */
export interface NeedsComponentData extends ComponentData {
  type: 'NEEDS';
  /** Nutrition need (0-100, decreases each tick) */
  nutrition: number;
  /** Shelter need (0-100) */
  shelter: number;
  /** Desired goods satisfaction (0-100) */
  comfort: number;
  /** Rate of nutrition decrease per tick */
  nutritionDecayRate: number;
}

/**
 * Consumption component - what the entity consumes.
 */
export interface ConsumptionComponentData extends ComponentData {
  type: 'CONSUMPTION';
  /** Resources consumed per tick */
  consumptionRates: Record<string, number>;
}

/**
 * Tax policy component - government tax settings.
 */
export interface TaxPolicyComponentData extends ComponentData {
  type: 'TAX_POLICY';
  incomeTaxRate: number;
  salesTaxRate: number;
  wealthTaxRate: number;
  corporateTaxRate: number;
}

/**
 * Spending policy component - government spending settings.
 */
export interface SpendingPolicyComponentData extends ComponentData {
  type: 'SPENDING_POLICY';
  /** Percentage of treasury to distribute as stimulus */
  stimulusRate: number;
  /** Spending on infrastructure */
  infrastructureSpending: number;
  /** Unemployment benefit rate */
  unemploymentBenefitRate: number;
  /** Retirement benefit rate */
  retirementBenefitRate: number;
}

/**
 * Monetary policy component - central bank settings.
 */
export interface MonetaryPolicyComponentData extends ComponentData {
  type: 'MONETARY_POLICY';
  /** Target overnight lending rate */
  benchmarkInterestRate: number;
  /** Required reserves for banks */
  reserveRequirement: number;
  /** Target inflation rate */
  inflationTarget: number;
  /** Whether QE is active */
  qeActive: boolean;
  /** Whether QT is active */
  qtActive: boolean;
  /** Amount to create/destroy per tick during QE/QT */
  qeQtAmount: number;
}

/**
 * Money supply component - tracks money in circulation.
 */
export interface MoneySupplyComponentData extends ComponentData {
  type: 'MONEY_SUPPLY';
  /** Total money created by central bank */
  baseMoney: number;
  /** Total money in circulation (including credit) */
  m1: number;
  /** M1 plus savings deposits */
  m2: number;
}

/**
 * Interest rate component - bank interest settings.
 */
export interface InterestRateComponentData extends ComponentData {
  type: 'INTEREST_RATE';
  /** Rate paid on deposits */
  depositRate: number;
  /** Rate charged on loans */
  loanRate: number;
  /** Profit margin (loan rate - deposit rate) */
  spread: number;
}

/**
 * Deposits component - tracks bank deposits.
 */
export interface DepositsComponentData extends ComponentData {
  type: 'DEPOSITS';
  /** Map of depositor entity ID to deposit amount */
  depositors: Record<EntityId, number>;
  /** Total deposits */
  totalDeposits: number;
}

/**
 * Loan portfolio component - tracks outstanding loans.
 */
export interface LoanPortfolioComponentData extends ComponentData {
  type: 'LOAN_PORTFOLIO';
  /** Active loans */
  loans: Loan[];
  /** Total outstanding principal */
  totalOutstanding: number;
  /** Total interest collected */
  totalInterestCollected: number;
}

/**
 * Individual loan record.
 */
export interface Loan {
  id: string;
  borrowerId: EntityId;
  principal: number;
  remainingPrincipal: number;
  interestRate: number;
  monthlyPayment: number;
  startTick: Tick;
  termTicks: number;
}

/**
 * Lending policy component - bank lending rules.
 */
export interface LendingPolicyComponentData extends ComponentData {
  type: 'LENDING_POLICY';
  /** Maximum loan-to-value ratio */
  maxLTV: number;
  /** Maximum debt-to-income ratio */
  maxDTI: number;
  /** Reserve ratio (portion of deposits kept as reserves) */
  reserveRatio: number;
}

/**
 * Savings component - participant bank savings.
 */
export interface SavingsComponentData extends ComponentData {
  type: 'SAVINGS';
  /** Current savings balance */
  balance: number;
  /** Interest earned to date */
  interestEarned: number;
}

/**
 * Loan component - participant debt.
 */
export interface LoanComponentData extends ComponentData {
  type: 'LOAN';
  /** Active loan IDs */
  loanIds: string[];
  /** Total debt outstanding */
  totalDebt: number;
  /** Monthly payment obligation */
  monthlyPayment: number;
}

/**
 * Tax component - participant tax obligations.
 */
export interface TaxComponentData extends ComponentData {
  type: 'TAX';
  /** Total taxes paid */
  totalPaid: number;
  /** Current period taxes owed */
  currentOwed: number;
}

/**
 * Resource type component - defines resource properties.
 */
export interface ResourceTypeComponentData extends ComponentData {
  type: 'RESOURCE_TYPE';
  name: string;
  category: 'MINERAL' | 'GROWN' | 'REFINED' | 'MANUFACTURED';
  subCategory?: GrownResourceCategory | ManufacturedResourceCategory;
  unit: string;
}

/**
 * Quantity component - amount of resource.
 */
export interface QuantityComponentData extends ComponentData {
  type: 'QUANTITY';
  amount: number;
  maxAmount: number;
}

/**
 * Tradeable component - market properties.
 */
export interface TradeableComponentData extends ComponentData {
  type: 'TRADEABLE';
  basePrice: number;
  currentPrice: number;
  /** Price history for trends */
  priceHistory: number[];
}

/**
 * Asset type component - defines asset properties.
 */
export interface AssetTypeComponentData extends ComponentData {
  type: 'ASSET_TYPE';
  assetType: AssetType;
  name: string;
}

/**
 * Level component - upgrade levels for assets.
 */
export interface LevelComponentData extends ComponentData {
  type: 'LEVEL';
  level: number;
  maxLevel: number;
  /** Production multiplier based on level */
  efficiencyMultiplier: number;
}

/**
 * Operational component - asset operation requirements.
 */
export interface OperationalComponentData extends ComponentData {
  type: 'OPERATIONAL';
  requiredOperators: number;
  currentOperators: EntityId[];
  isOperational: boolean;
  /** Base production rate when fully staffed */
  baseProductionRate: number;
}

/**
 * Ownership component - tracks who owns an entity.
 */
export interface OwnershipComponentData extends ComponentData {
  type: 'OWNERSHIP';
  ownerId: EntityId;
  /** Purchase price (for calculating returns) */
  purchasePrice: number;
  /** Tick when ownership was acquired */
  acquiredAt: Tick;
}

/**
 * Production component - what an entity produces.
 */
export interface ProductionComponentData extends ComponentData {
  type: 'PRODUCTION';
  /** Resource type produced */
  outputType: string;
  /** Base units produced per tick */
  baseRate: number;
  /** Current production rate (affected by efficiency, staffing) */
  currentRate: number;
}

/**
 * Family component - tracks family relationships for the lifespan system.
 * Used to link parents to children and manage orphan care.
 */
export interface FamilyComponentData extends ComponentData {
  type: 'FAMILY';
  /** ID of parent entity (null if orphan or founding adult) */
  parentId: EntityId | null;
  /** IDs of children entities */
  childrenIds: EntityId[];
  /** Whether this participant is an orphan (parent died while they were a child) */
  isOrphan: boolean;
  /** ID of caretaker if orphan and being cared for */
  caretakerId: EntityId | null;
}

/**
 * Animal component - properties for huntable animals.
 * Animals spawn on the map and can be hunted for food.
 */
export interface AnimalComponentData extends ComponentData {
  type: 'ANIMAL';
  /** Food yield when hunted (default 100) */
  foodYield: number;
  /** Position on the visual grid */
  position: { x: number; y: number };
}

/**
 * Farm plot component - tracks farm state in the 3-tick growth cycle.
 * Farm plots progress: EMPTY -> PLANTING -> GROWING -> HARVEST -> EMPTY
 */
export interface FarmPlotComponentData extends ComponentData {
  type: 'FARM_PLOT';
  /** Current state of the farm plot */
  state: FarmState;
  /** Ticks spent in current state */
  ticksInState: number;
  /** ID of the farmer tending this plot (null if unassigned) */
  farmerId: EntityId | null;
  /** Food yield when harvested (default 100) */
  harvestYield: number;
  /** Position on the visual grid */
  position: { x: number; y: number };
}

/**
 * Mine component - tracks mine construction and operation state.
 * Mines must be dug (5 work-units) before resources can be extracted.
 * Multiple workers can collaborate on construction (e.g., 5 workers = 1 tick).
 * Operational mines support up to 20 workers extracting 10 minerals/tick each.
 * Workers in mines consume 1.5x normal food (15 instead of 10).
 * Mines collapse when their 10,000 resources are depleted.
 */
export interface MineComponentData extends ComponentData {
  type: 'MINE';
  /** Current state of the mine */
  state: MineState;
  /** Construction progress (0-5 work units to complete) */
  constructionProgress: number;
  /** IDs of workers currently inside or working on the mine */
  workerIds: EntityId[];
  /** Maximum workers allowed inside (default 20) */
  maxWorkers: number;
  /** Resources remaining for extraction */
  resourcesRemaining: number;
  /** Maximum resource capacity (default 10,000) */
  maxResources: number;
  /** Position on the visual grid */
  position: { x: number; y: number };
}

/**
 * Position component - tracks entity location on the visual grid.
 * Participants teleport to work locations each tick (instant movement).
 * - Miners appear at/inside their assigned mine
 * - Farmers appear near their assigned farm plot
 * - Others use hash-based positioning as fallback
 */
export interface PositionComponentData extends ComponentData {
  type: 'POSITION';
  /** Current X coordinate on the grid */
  x: number;
  /** Current Y coordinate on the grid */
  y: number;
  /** ID of entity this participant is working at (mine, farm plot, etc.) */
  workLocationId: EntityId | null;
}

/**
 * Enemy component - hostile entity that attacks participants.
 * Enemies spawn based on population, move toward participants, and shoot to kill.
 */
export interface EnemyComponentData extends ComponentData {
  type: 'ENEMY';
  /** Position on the visual grid */
  position: { x: number; y: number };
  /** ID of the participant being targeted (null if none) */
  targetId: EntityId | null;
}

/**
 * Shelter component - protective structure for participants.
 * Shelters require 3 ticks to construct and provide radius-based protection.
 * Participants within 200px of an operational shelter are protected from enemies.
 */
export interface ShelterComponentData extends ComponentData {
  type: 'SHELTER';
  /** Position on the visual grid */
  position: { x: number; y: number };
  /** Maximum number of occupants */
  capacity: number;
  /** IDs of participants currently sheltered */
  occupantIds: EntityId[];
  /** Construction progress (0-3 ticks). Shelter is operational when >= 3. */
  constructionProgress: number;
  /** ID of the participant currently building this shelter (null if complete) */
  builderId: EntityId | null;
  /** Protection radius in pixels */
  protectionRadius: number;
}

/**
 * Dropped item component - items dropped on death for others to pick up.
 * Assets drop at death location and can be picked up by nearby participants.
 */
export interface DroppedItemComponentData extends ComponentData {
  type: 'DROPPED_ITEM';
  /** Position on the visual grid where item was dropped */
  position: { x: number; y: number };
  /** Type of asset dropped (MiningAsset, FarmingAsset, WeaponAsset) */
  itemType: string;
  /** Quantity of items dropped */
  quantity: number;
  /** Tick when the item was dropped */
  droppedAt: Tick;
}

// =============================================================================
// CONFIGURATION TYPES
// =============================================================================

/**
 * Complete configuration for a simulation instance.
 * Presets provide different economic scenarios.
 */
export interface SimulationConfig {
  /** Simulation name */
  name: string;
  /** Description of the scenario */
  description: string;
  /** Version for compatibility */
  version: string;

  /** Milliseconds between ticks in real-time mode */
  tickRate: number;
  /** Simulation ticks per simulated day */
  ticksPerDay: number;

  /** World generation settings */
  world: WorldConfig;
  /** Initial population settings */
  population: PopulationConfig;
  /** Government configuration */
  government: GovernmentConfig;
  /** Central bank configuration */
  centralBank: CentralBankConfig;
  /** Banking system configuration */
  banking: BankingConfig;
  /** Resource definitions */
  resources: ResourcesConfig;
  /** Asset definitions */
  assets: AssetsConfig;

  /** Random seed for reproducibility */
  seed: number;
}

/**
 * World configuration - natural resources and environment.
 */
export interface WorldConfig {
  /** Total extractable minerals by type */
  mineralDeposits: Record<string, number>;
  /** Total farming capacity */
  arableLandUnits: number;
  /** Whether seasons affect agriculture */
  hasSeasons: boolean;
}

/**
 * Population configuration - initial participants.
 */
export interface PopulationConfig {
  /** Starting number of participants */
  initialCount: number;
  /** Age distribution parameters */
  ageDistribution: { min: number; max: number; mean: number };
  /** Skill distribution (should sum to 1) */
  skillDistribution: Record<Skill, number>;
  /** Initial wealth distribution */
  wealthDistribution: { min: number; max: number; gini: number };
  /** Births per 1000 participants per tick */
  birthRate: number;
  /** Base deaths per 1000 participants per tick */
  deathRate: number;
}

/**
 * Government configuration - fiscal policy.
 */
export interface GovernmentConfig {
  /** Starting treasury balance */
  initialTreasury: number;
  /** Initial income tax rate (0-1) */
  incomeTaxRate: number;
  /** Initial sales tax rate (0-1) */
  salesTaxRate: number;
  /** Initial wealth tax rate (0-1) */
  wealthTaxRate: number;
  /** Initial corporate tax rate (0-1) */
  corporateTaxRate: number;
  /** Portion of treasury for stimulus */
  stimulusRate: number;
  /** Infrastructure spending amount */
  infrastructureSpending: number;
  /** Departure tax rate - portion of wealth taken when emigrating (0-1) */
  departureTaxRate: number;
}

/**
 * Central bank configuration - monetary policy.
 */
export interface CentralBankConfig {
  /** Starting reserves */
  initialReserves: number;
  /** Initial money supply */
  initialMoneySupply: number;
  /** Starting benchmark interest rate */
  benchmarkInterestRate: number;
  /** Required reserve ratio for banks */
  reserveRequirement: number;
  /** Target inflation rate */
  inflationTarget: number;
}

/**
 * Banking system configuration.
 */
export interface BankingConfig {
  /** Initial bank capital */
  initialCapital: number;
  /** Interest paid on deposits */
  depositInterestRate: number;
  /** Interest charged on loans */
  loanInterestRate: number;
  /** Maximum loan-to-value ratio */
  maxLTV: number;
  /** Maximum debt-to-income ratio */
  maxDTI: number;
  /** Reserve ratio */
  reserveRatio: number;
}

/**
 * Resource definitions configuration.
 */
export interface ResourcesConfig {
  minerals: MineralResourceConfig[];
  grown: GrownResourceConfig[];
  refined: RefinedResourceConfig[];
  manufactured: ManufacturedResourceConfig[];
}

/**
 * Mineral resource definition.
 */
export interface MineralResourceConfig {
  name: string;
  unit: string;
  basePrice: number;
  extractionRate: number;
  laborCostPerUnit: number;
}

/**
 * Grown resource definition.
 */
export interface GrownResourceConfig {
  name: string;
  unit: string;
  basePrice: number;
  growthTime: number;
  yieldPerHarvest: number;
  isNutritional: boolean;
  nutritionalValue?: number;
  laborCostPerUnit: number;
}

/**
 * Refined resource definition.
 */
export interface RefinedResourceConfig {
  name: string;
  unit: string;
  basePrice: number;
  /** Input resources and quantities */
  inputs: Record<string, number>;
  outputQuantity: number;
  processingTime: number;
  laborCost: number;
}

/**
 * Manufactured resource definition.
 */
export interface ManufacturedResourceConfig {
  name: string;
  unit: string;
  basePrice: number;
  /** Input resources and quantities */
  inputs: Record<string, number>;
  outputQuantity: number;
  manufacturingTime: number;
  laborCost: number;
  isProductive: boolean;
  utilityValue?: number;
}

/**
 * Asset definitions configuration.
 */
export interface AssetsConfig {
  mining: AssetConfig[];
  farming: AssetConfig[];
  industrial: AssetConfig[];
}

/**
 * Individual asset definition.
 */
export interface AssetConfig {
  name: string;
  level: number;
  maxLevel: number;
  basePrice: number;
  operators: number;
  outputType: string;
  baseProductionRate: number;
  efficiencyMultiplier: number;
  maxHealth: number;
  decayRate: number;
  /** Resources required to build */
  buildCost: Record<string, number>;
}

// =============================================================================
// STATE & METRICS TYPES
// =============================================================================

/**
 * Complete simulation state at a point in time.
 * Used for serialization and UI updates.
 */
export interface SimulationState {
  /** Current tick number */
  tick: Tick;
  /** Whether simulation is running */
  isRunning: boolean;
  /** Whether simulation is paused */
  isPaused: boolean;
  /** Current playback speed multiplier */
  speed: number;
  /** All entities serialized */
  entities: SerializedEntity[];
  /** Current metrics */
  metrics: SimulationMetrics;
  /** Configuration used */
  config: SimulationConfig;
}

/**
 * Serialized entity for storage/transmission.
 */
export interface SerializedEntity {
  id: EntityId;
  type: EntityType;
  createdAt: Tick;
  isActive: boolean;
  components: Record<string, ComponentData>;
}

/**
 * Economic metrics calculated each tick.
 */
export interface SimulationMetrics {
  /** Tick when metrics were calculated */
  tick: Tick;

  // Population
  population: number;
  births: number;
  deaths: number;
  employmentRate: number;

  // Money
  moneySupply: number;
  velocity: number;
  inflation: number;

  // Gold Standard Metrics
  goldDiscoveredThisTick: number;
  goldConvertedThisTick: number;
  totalGoldInCirculation: number;
  bankGoldReserves: number;
  centralBankGoldReserves: number;

  // Banking
  totalDeposits: number;
  totalLoans: number;
  loanToDepositRatio: number;

  // Government
  taxRevenue: number;
  governmentSpending: number;
  deficit: number;
  treasury: number;

  // Production
  gdp: number;
  gdpGrowth: number;
  totalProduction: Record<string, number>;
  totalConsumption: Record<string, number>;

  // Assets
  totalAssets: number;
  miningAssets: number;
  farmingAssets: number;
  industrialAssets: number;

  // Market
  tradeVolumeThisTick: number;
  tradeCountThisTick: number;

  // Prices
  averagePrices: Record<string, number>;
  priceIndex: number;

  // Wealth
  giniCoefficient: number;
  averageWealth: number;
  medianWealth: number;

  // Food metrics
  /** Total food across all participant inventories */
  totalFood: number;
  /** Average food per person */
  avgFoodPerPerson: number;
  /** Number of participants currently starving (nutrition < 20) */
  starvingCount: number;

  // Resource metrics (for shelter construction monitoring)
  /** Total Stone across all participant inventories */
  totalStone: number;
  /** Total Iron across all participant inventories */
  totalIron: number;
  /** Total Copper across all participant inventories */
  totalCopper: number;
  /** Total Gold across all participant inventories */
  totalGold: number;
  /** Total Tungsten across all participant inventories */
  totalTungsten: number;

  // Crafted asset counts
  /** Total MiningAssets across all participant inventories */
  totalMiningAssets: number;
  /** Total FarmingAssets across all participant inventories */
  totalFarmingAssets: number;
  /** Total WeaponAssets across all participant inventories */
  totalWeaponAssets: number;

  /** Number of shelters currently under construction (progress < 3) */
  sheltersUnderConstruction: number;
  /** Number of operational shelters (progress >= 3) */
  sheltersOperational: number;
  /** Total shelter capacity (operational shelters * 20) */
  shelterCapacity: number;

  // Enemy metrics
  /** Current number of enemies on the map */
  enemyCount: number;
  /** Total participants killed by enemies (cumulative since simulation start) */
  deathsByEnemies: number;
}

/**
 * Historical metrics for time series.
 */
export interface MetricsHistoryPoint {
  tick: Tick;
  metrics: SimulationMetrics;
}

// =============================================================================
// UI TYPES
// =============================================================================

/**
 * Dashboard view modes.
 */
export type ViewMode = 'dashboard' | 'entities' | 'config' | 'timeline' | 'charts';

/**
 * Entity filter options for the explorer.
 */
export interface EntityFilter {
  types?: EntityType[];
  searchQuery?: string;
  sortBy?: 'id' | 'type' | 'wealth' | 'age';
  sortDirection?: 'asc' | 'desc';
}

/**
 * Chart configuration.
 */
export interface ChartConfig {
  type: 'line' | 'area' | 'bar';
  metrics: string[];
  timeRange: number; // ticks to show
  showLegend: boolean;
}
