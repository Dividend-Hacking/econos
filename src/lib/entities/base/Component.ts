/**
 * Component Base Class
 *
 * Components are pure data containers in the ECS (Entity-Component-System) pattern.
 * They hold no behavior - all logic is in Systems.
 *
 * Each component type holds specific data about one aspect of an entity:
 * - WalletComponent: holds money
 * - InventoryComponent: holds resources
 * - LaborComponent: work capability
 * - etc.
 *
 * Components can be added to any entity, allowing flexible composition.
 * A Participant might have: Wallet + Inventory + Labor + Needs
 * A Bank might have: Wallet + Deposits + LoanPortfolio
 */

import type { ComponentType, ComponentData, LifeStage, FarmState, MineState } from '@/types';

/**
 * Base Component class that all components extend.
 *
 * Components should:
 * - Be pure data (no behavior methods beyond serialization)
 * - Be immutable where possible (create new instances for changes)
 * - Have a unique type identifier
 *
 * @example
 * class WalletComponent extends Component {
 *   readonly type = 'WALLET';
 *   balance: number = 0;
 *
 *   constructor(initialBalance: number) {
 *     super();
 *     this.balance = initialBalance;
 *   }
 * }
 */
export abstract class Component {
  /**
   * The type identifier for this component.
   * Must be unique and match the ComponentType union.
   */
  abstract readonly type: ComponentType;

  /**
   * Serializes the component to a plain object for storage/transmission.
   * Override in subclasses to include component-specific data.
   *
   * @returns A plain object representation of the component
   */
  serialize(): ComponentData {
    return { type: this.type };
  }

  /**
   * Creates a deep copy of this component.
   * Override in subclasses for proper cloning.
   *
   * @returns A new Component instance with the same data
   */
  abstract clone(): Component;
}

/**
 * WalletComponent - Holds money for an entity.
 *
 * Tracks:
 * - Current balance
 * - Total income (all money received)
 * - Total expenses (all money spent)
 */
export class WalletComponent extends Component {
  readonly type = 'WALLET' as const;

  /** Current money balance */
  balance: number;
  /** Running total of all money received */
  totalIncome: number = 0;
  /** Running total of all money spent */
  totalExpenses: number = 0;

  constructor(initialBalance: number = 0) {
    super();
    this.balance = initialBalance;
  }

  /**
   * Adds money to the wallet.
   *
   * @param amount - Amount to add (must be positive)
   */
  deposit(amount: number): void {
    if (amount < 0) throw new Error('Cannot deposit negative amount');
    this.balance += amount;
    this.totalIncome += amount;
  }

  /**
   * Removes money from the wallet.
   *
   * @param amount - Amount to remove (must be positive)
   * @returns True if withdrawal succeeded, false if insufficient funds
   */
  withdraw(amount: number): boolean {
    if (amount < 0) throw new Error('Cannot withdraw negative amount');
    if (this.balance < amount) return false;
    this.balance -= amount;
    this.totalExpenses += amount;
    return true;
  }

  /**
   * Checks if the wallet has at least the specified amount.
   *
   * @param amount - Amount to check
   * @returns True if balance >= amount
   */
  canAfford(amount: number): boolean {
    return this.balance >= amount;
  }

  serialize(): ComponentData {
    return {
      type: this.type,
      balance: this.balance,
      totalIncome: this.totalIncome,
      totalExpenses: this.totalExpenses,
    };
  }

  clone(): WalletComponent {
    const copy = new WalletComponent(this.balance);
    copy.totalIncome = this.totalIncome;
    copy.totalExpenses = this.totalExpenses;
    return copy;
  }
}

/**
 * InventoryComponent - Holds resources for an entity.
 *
 * Resources are stored by name with quantity.
 * Supports capacity limits.
 */
export class InventoryComponent extends Component {
  readonly type = 'INVENTORY' as const;

  /** Map of resource name to quantity */
  items: Map<string, number> = new Map();
  /** Maximum total items (-1 for unlimited) */
  capacity: number;

  constructor(capacity: number = -1) {
    super();
    this.capacity = capacity;
  }

  /**
   * Gets the quantity of a specific resource.
   *
   * @param resourceName - The resource to check
   * @returns The quantity, or 0 if not present
   */
  getQuantity(resourceName: string): number {
    return this.items.get(resourceName) || 0;
  }

  /**
   * Adds resources to the inventory.
   *
   * @param resourceName - The resource to add
   * @param quantity - The amount to add
   * @returns True if added successfully
   */
  add(resourceName: string, quantity: number): boolean {
    if (quantity < 0) throw new Error('Cannot add negative quantity');

    // Check capacity
    if (this.capacity >= 0) {
      const currentTotal = this.getTotalQuantity();
      if (currentTotal + quantity > this.capacity) {
        return false;
      }
    }

    const current = this.items.get(resourceName) || 0;
    this.items.set(resourceName, current + quantity);
    return true;
  }

  /**
   * Removes resources from the inventory.
   *
   * @param resourceName - The resource to remove
   * @param quantity - The amount to remove
   * @returns True if removed successfully, false if insufficient
   */
  remove(resourceName: string, quantity: number): boolean {
    if (quantity < 0) throw new Error('Cannot remove negative quantity');

    const current = this.items.get(resourceName) || 0;
    if (current < quantity) return false;

    const newQuantity = current - quantity;
    if (newQuantity === 0) {
      this.items.delete(resourceName);
    } else {
      this.items.set(resourceName, newQuantity);
    }
    return true;
  }

  /**
   * Checks if the inventory has at least the specified quantity.
   *
   * @param resourceName - The resource to check
   * @param quantity - The minimum quantity needed
   * @returns True if available
   */
  has(resourceName: string, quantity: number): boolean {
    return this.getQuantity(resourceName) >= quantity;
  }

  /**
   * Gets the total quantity of all items.
   *
   * @returns Total quantity across all resource types
   */
  getTotalQuantity(): number {
    let total = 0;
    for (const quantity of this.items.values()) {
      total += quantity;
    }
    return total;
  }

  /**
   * Gets all resource names in the inventory.
   *
   * @returns Array of resource names
   */
  getResourceNames(): string[] {
    return Array.from(this.items.keys());
  }

  /**
   * Clears all items from the inventory.
   */
  clear(): void {
    this.items.clear();
  }

  serialize(): ComponentData {
    return {
      type: this.type,
      items: Object.fromEntries(this.items),
      capacity: this.capacity,
    };
  }

  clone(): InventoryComponent {
    const copy = new InventoryComponent(this.capacity);
    for (const [name, qty] of this.items) {
      copy.items.set(name, qty);
    }
    return copy;
  }
}

/**
 * LifespanComponent - Tracks age and health/decay.
 *
 * Used for:
 * - Participants: age, mortality
 * - Assets: health, depreciation
 */
export class LifespanComponent extends Component {
  readonly type = 'LIFESPAN' as const;

  /** Current age in ticks */
  age: number;
  /** Maximum age before death/destruction */
  maxAge: number;
  /** Current health (0-100) */
  health: number;
  /** Health decay per tick */
  decayRate: number;

  constructor(age: number = 0, maxAge: number = Infinity, health: number = 100, decayRate: number = 0) {
    super();
    this.age = age;
    this.maxAge = maxAge;
    this.health = health;
    this.decayRate = decayRate;
  }

  /**
   * Ages the entity by one tick.
   * Applies decay if configured.
   */
  tick(): void {
    this.age++;
    if (this.decayRate > 0) {
      this.health = Math.max(0, this.health - this.decayRate);
    }
  }

  /**
   * Checks if the entity should die/be destroyed.
   *
   * @returns True if age >= maxAge or health <= 0
   */
  shouldDie(): boolean {
    return this.age >= this.maxAge || this.health <= 0;
  }

  /**
   * Gets the remaining lifespan.
   *
   * @returns Ticks until maxAge, or Infinity if immortal
   */
  getRemainingLife(): number {
    return this.maxAge - this.age;
  }

  /**
   * Heals the entity (repairs asset, heals participant).
   *
   * @param amount - Health to restore
   */
  heal(amount: number): void {
    this.health = Math.min(100, this.health + amount);
  }

  /**
   * Damages the entity.
   *
   * @param amount - Health to remove
   */
  damage(amount: number): void {
    this.health = Math.max(0, this.health - amount);
  }

  /**
   * Gets the life stage based on current age.
   * Life stages in the 10-tick lifespan:
   * - CHILD (age 0-2): Cannot work, only consumes food
   * - YOUNG_ADULT (age 3-5): Can work, cannot reproduce
   * - ADULT (age 6-8): Can work and reproduce
   * - OLD (age 9): Can work, cannot reproduce
   *
   * @returns The current life stage
   */
  getLifeStage(): LifeStage {
    if (this.age <= 2) return 'CHILD';
    if (this.age <= 5) return 'YOUNG_ADULT';
    if (this.age <= 8) return 'ADULT';
    return 'OLD';
  }

  /**
   * Checks if the participant is productive (can work).
   * Children cannot work, all other life stages can.
   *
   * @returns True if the participant can work
   */
  isProductive(): boolean {
    return this.getLifeStage() !== 'CHILD';
  }

  /**
   * Checks if the participant can reproduce.
   * Only adults (age 6-8) can have children.
   *
   * @returns True if the participant can reproduce
   */
  canReproduce(): boolean {
    return this.getLifeStage() === 'ADULT';
  }

  serialize(): ComponentData {
    return {
      type: this.type,
      age: this.age,
      maxAge: this.maxAge,
      health: this.health,
      decayRate: this.decayRate,
    };
  }

  clone(): LifespanComponent {
    return new LifespanComponent(this.age, this.maxAge, this.health, this.decayRate);
  }
}

/**
 * LaborComponent - Work capability for participants.
 */
export class LaborComponent extends Component {
  readonly type = 'LABOR' as const;

  /** Maximum work units per tick */
  capacity: number;
  /** Currently allocated work units */
  allocated: number = 0;
  /** Skill levels (0-1 for each skill) */
  skills: Record<string, number>;
  /** Whether currently employed */
  isEmployed: boolean = false;
  /** ID of employer (asset or entity) */
  employerId?: string;
  /** Wage rate per tick */
  wageRate: number = 0;

  constructor(capacity: number = 1, skills: Record<string, number> = {}) {
    super();
    this.capacity = capacity;
    this.skills = {
      MINING: skills.MINING || 0.5,
      FARMING: skills.FARMING || 0.5,
      INDUSTRIAL: skills.INDUSTRIAL || 0.5,
      SERVICE: skills.SERVICE || 0.5,
    };
  }

  /**
   * Gets available (unallocated) labor capacity.
   *
   * @returns Available work units
   */
  getAvailable(): number {
    return this.capacity - this.allocated;
  }

  /**
   * Allocates labor to work.
   *
   * @param amount - Work units to allocate
   * @returns True if allocation succeeded
   */
  allocate(amount: number): boolean {
    if (amount > this.getAvailable()) return false;
    this.allocated += amount;
    return true;
  }

  /**
   * Deallocates labor.
   *
   * @param amount - Work units to free
   */
  deallocate(amount: number): void {
    this.allocated = Math.max(0, this.allocated - amount);
  }

  /**
   * Resets allocation at end of tick.
   */
  resetAllocation(): void {
    this.allocated = 0;
  }

  /**
   * Gets the skill multiplier for a type of work.
   *
   * @param skill - The skill type
   * @returns Multiplier (0-1)
   */
  getSkillLevel(skill: string): number {
    return this.skills[skill] || 0.5;
  }

  serialize(): ComponentData {
    return {
      type: this.type,
      capacity: this.capacity,
      allocated: this.allocated,
      skills: { ...this.skills },
      isEmployed: this.isEmployed,
      employerId: this.employerId,
      wageRate: this.wageRate,
    };
  }

  clone(): LaborComponent {
    const copy = new LaborComponent(this.capacity, { ...this.skills });
    copy.allocated = this.allocated;
    copy.isEmployed = this.isEmployed;
    copy.employerId = this.employerId;
    copy.wageRate = this.wageRate;
    return copy;
  }
}

/**
 * NeedsComponent - Tracks participant needs/wants.
 *
 * Needs decay each tick and must be satisfied through consumption.
 */
export class NeedsComponent extends Component {
  readonly type = 'NEEDS' as const;

  /** Nutrition level (0-100, decreases each tick) */
  nutrition: number;
  /** Shelter satisfaction (0-100) */
  shelter: number;
  /** Comfort from desired goods (0-100) */
  comfort: number;
  /** Rate of nutrition decrease per tick */
  nutritionDecayRate: number;

  constructor(nutrition: number = 100, nutritionDecayRate: number = 1) {
    super();
    this.nutrition = nutrition;
    this.shelter = 100;
    this.comfort = 50;
    this.nutritionDecayRate = nutritionDecayRate;
  }

  /**
   * Applies need decay for one tick.
   */
  tick(): void {
    this.nutrition = Math.max(0, this.nutrition - this.nutritionDecayRate);
  }

  /**
   * Satisfies nutrition need.
   *
   * @param amount - Nutrition value to add
   */
  eat(amount: number): void {
    this.nutrition = Math.min(100, this.nutrition + amount);
  }

  /**
   * Sets shelter satisfaction.
   *
   * @param level - Shelter level (0-100)
   */
  setShelter(level: number): void {
    this.shelter = Math.max(0, Math.min(100, level));
  }

  /**
   * Adds to comfort from consuming desired goods.
   *
   * @param amount - Comfort to add
   */
  addComfort(amount: number): void {
    this.comfort = Math.min(100, this.comfort + amount);
  }

  /**
   * Gets overall well-being score.
   *
   * @returns Average of all needs (0-100)
   */
  getWellbeing(): number {
    return (this.nutrition + this.shelter + this.comfort) / 3;
  }

  /**
   * Checks if participant is starving.
   *
   * @returns True if nutrition is critically low
   */
  isStarving(): boolean {
    return this.nutrition < 20;
  }

  serialize(): ComponentData {
    return {
      type: this.type,
      nutrition: this.nutrition,
      shelter: this.shelter,
      comfort: this.comfort,
      nutritionDecayRate: this.nutritionDecayRate,
    };
  }

  clone(): NeedsComponent {
    const copy = new NeedsComponent(this.nutrition, this.nutritionDecayRate);
    copy.shelter = this.shelter;
    copy.comfort = this.comfort;
    return copy;
  }
}

/**
 * LevelComponent - Upgrade levels for assets.
 *
 * Assets can be upgraded to higher levels which:
 * - Increase production efficiency
 * - May require more operators
 * - Generally have better durability
 */
export class LevelComponent extends Component {
  readonly type = 'LEVEL' as const;

  /** Current level (1-based) */
  level: number;
  /** Maximum level this asset can reach */
  maxLevel: number;
  /** Production multiplier: 1 + (level - 1) * 0.5 */
  efficiencyMultiplier: number;

  constructor(level: number = 1, maxLevel: number = 5) {
    super();
    this.level = level;
    this.maxLevel = maxLevel;
    this.efficiencyMultiplier = this.calculateMultiplier();
  }

  /**
   * Calculates efficiency multiplier based on level.
   * Level 1 = 1x, Level 2 = 1.5x, Level 3 = 2x, Level 4 = 2.5x, Level 5 = 3x
   */
  private calculateMultiplier(): number {
    return 1 + (this.level - 1) * 0.5;
  }

  /**
   * Upgrades the asset to the next level.
   *
   * @returns True if upgrade succeeded, false if already at max
   */
  upgrade(): boolean {
    if (this.level >= this.maxLevel) return false;
    this.level++;
    this.efficiencyMultiplier = this.calculateMultiplier();
    return true;
  }

  /**
   * Checks if asset can be upgraded.
   */
  canUpgrade(): boolean {
    return this.level < this.maxLevel;
  }

  serialize(): ComponentData {
    return {
      type: this.type,
      level: this.level,
      maxLevel: this.maxLevel,
      efficiencyMultiplier: this.efficiencyMultiplier,
    };
  }

  clone(): LevelComponent {
    const copy = new LevelComponent(this.level, this.maxLevel);
    return copy;
  }
}

/**
 * OwnershipComponent - Tracks who owns an entity (typically an asset).
 *
 * Ownership determines:
 * - Who receives profits from the asset's production
 * - Who is responsible for maintenance/upgrades
 * - Who can sell or transfer the asset
 */
export class OwnershipComponent extends Component {
  readonly type = 'OWNERSHIP' as const;

  /** ID of the entity that owns this asset */
  ownerId: string;
  /** Price paid to acquire the asset */
  purchasePrice: number;
  /** Tick when ownership was established */
  acquiredAt: number;

  constructor(ownerId: string, purchasePrice: number = 0, acquiredAt: number = 0) {
    super();
    this.ownerId = ownerId;
    this.purchasePrice = purchasePrice;
    this.acquiredAt = acquiredAt;
  }

  /**
   * Transfers ownership to a new owner.
   *
   * @param newOwnerId - ID of the new owner
   * @param salePrice - Price of the sale (becomes new purchase price)
   * @param tick - Current tick for record keeping
   */
  transfer(newOwnerId: string, salePrice: number, tick: number): void {
    this.ownerId = newOwnerId;
    this.purchasePrice = salePrice;
    this.acquiredAt = tick;
  }

  serialize(): ComponentData {
    return {
      type: this.type,
      ownerId: this.ownerId,
      purchasePrice: this.purchasePrice,
      acquiredAt: this.acquiredAt,
    };
  }

  clone(): OwnershipComponent {
    return new OwnershipComponent(this.ownerId, this.purchasePrice, this.acquiredAt);
  }
}

/**
 * OperationalComponent - Tracks asset operation status.
 *
 * Assets may require operators (workers) to function.
 * An asset without enough operators produces nothing.
 *
 * Note: In the current gold-standard model, everyone works for themselves
 * so "operators" is more about which participants are using the asset.
 */
export class OperationalComponent extends Component {
  readonly type = 'OPERATIONAL' as const;

  /** Number of operators required for full production */
  requiredOperators: number;
  /** IDs of current operators */
  currentOperators: string[] = [];
  /** Whether asset is currently operational */
  isOperational: boolean = false;
  /** Base production rate when fully staffed */
  baseProductionRate: number;

  constructor(requiredOperators: number = 1, baseProductionRate: number = 1) {
    super();
    this.requiredOperators = requiredOperators;
    this.baseProductionRate = baseProductionRate;
  }

  /**
   * Adds an operator to this asset.
   *
   * @param operatorId - ID of the operator to add
   * @returns True if added, false if already at capacity
   */
  addOperator(operatorId: string): boolean {
    if (this.currentOperators.length >= this.requiredOperators) return false;
    if (this.currentOperators.includes(operatorId)) return false;
    this.currentOperators.push(operatorId);
    this.updateOperationalStatus();
    return true;
  }

  /**
   * Removes an operator from this asset.
   *
   * @param operatorId - ID of the operator to remove
   * @returns True if removed
   */
  removeOperator(operatorId: string): boolean {
    const index = this.currentOperators.indexOf(operatorId);
    if (index === -1) return false;
    this.currentOperators.splice(index, 1);
    this.updateOperationalStatus();
    return true;
  }

  /**
   * Updates operational status based on operator count.
   */
  private updateOperationalStatus(): void {
    this.isOperational = this.currentOperators.length > 0;
  }

  /**
   * Gets the efficiency based on staffing level.
   * Partial staffing = partial efficiency.
   *
   * @returns Efficiency multiplier (0-1)
   */
  getStaffingEfficiency(): number {
    if (this.requiredOperators === 0) return 1;
    return Math.min(1, this.currentOperators.length / this.requiredOperators);
  }

  /**
   * Gets current production rate adjusted for staffing.
   */
  getCurrentProductionRate(): number {
    return this.baseProductionRate * this.getStaffingEfficiency();
  }

  serialize(): ComponentData {
    return {
      type: this.type,
      requiredOperators: this.requiredOperators,
      currentOperators: [...this.currentOperators],
      isOperational: this.isOperational,
      baseProductionRate: this.baseProductionRate,
    };
  }

  clone(): OperationalComponent {
    const copy = new OperationalComponent(this.requiredOperators, this.baseProductionRate);
    copy.currentOperators = [...this.currentOperators];
    copy.isOperational = this.isOperational;
    return copy;
  }
}

/**
 * AssetTypeComponent - Defines the type and category of an asset.
 */
export class AssetTypeComponent extends Component {
  readonly type = 'ASSET_TYPE' as const;

  /** The category of asset (MINING, FARMING, INDUSTRIAL) */
  assetType: 'MINING' | 'FARMING' | 'INDUSTRIAL';
  /** Human-readable name */
  name: string;
  /** What resource this asset helps produce */
  outputType: string;

  constructor(assetType: 'MINING' | 'FARMING' | 'INDUSTRIAL', name: string, outputType: string) {
    super();
    this.assetType = assetType;
    this.name = name;
    this.outputType = outputType;
  }

  serialize(): ComponentData {
    return {
      type: this.type,
      assetType: this.assetType,
      name: this.name,
      outputType: this.outputType,
    };
  }

  clone(): AssetTypeComponent {
    return new AssetTypeComponent(this.assetType, this.name, this.outputType);
  }
}

/**
 * FamilyComponent - Tracks family relationships for the lifespan system.
 *
 * Used to:
 * - Link parents to children (for food distribution)
 * - Track orphan status (for community care)
 * - Manage caretaker assignments for orphans
 *
 * In the 10-tick lifespan model:
 * - Adults (age 6-8) can reproduce and have children
 * - Parents must feed their children (10 food/tick each)
 * - If a parent dies, children become orphans
 * - Orphans can be adopted by other adults with excess food
 */
export class FamilyComponent extends Component {
  readonly type = 'FAMILY' as const;

  /** ID of parent entity (null if founding adult or orphan) */
  parentId: string | null;
  /** IDs of children entities (those this participant must feed) */
  childrenIds: string[];
  /** Whether this participant is an orphan (parent died while they were a child) */
  isOrphan: boolean;
  /** ID of caretaker if orphan and being cared for by another adult */
  caretakerId: string | null;

  constructor(parentId: string | null = null) {
    super();
    this.parentId = parentId;
    this.childrenIds = [];
    this.isOrphan = false;
    this.caretakerId = null;
  }

  /**
   * Adds a child to this participant's dependents.
   *
   * @param childId - The ID of the child to add
   */
  addChild(childId: string): void {
    if (!this.childrenIds.includes(childId)) {
      this.childrenIds.push(childId);
    }
  }

  /**
   * Removes a child from this participant's dependents.
   * Used when a child becomes an adult or dies.
   *
   * @param childId - The ID of the child to remove
   */
  removeChild(childId: string): void {
    const index = this.childrenIds.indexOf(childId);
    if (index !== -1) {
      this.childrenIds.splice(index, 1);
    }
  }

  /**
   * Gets the number of dependents this participant must feed.
   *
   * @returns Number of children
   */
  getDependentCount(): number {
    return this.childrenIds.length;
  }

  /**
   * Sets this participant as an orphan.
   * Called when the parent dies while this participant is still a child.
   */
  becomeOrphan(): void {
    this.isOrphan = true;
    this.parentId = null;
  }

  /**
   * Assigns a caretaker to this orphan.
   *
   * @param caretakerId - The ID of the adult taking care of this orphan
   */
  assignCaretaker(caretakerId: string): void {
    this.caretakerId = caretakerId;
  }

  /**
   * Removes caretaker assignment (orphan became adult or caretaker died).
   */
  removeCaretaker(): void {
    this.caretakerId = null;
  }

  serialize(): ComponentData {
    return {
      type: this.type,
      parentId: this.parentId,
      childrenIds: [...this.childrenIds],
      isOrphan: this.isOrphan,
      caretakerId: this.caretakerId,
    };
  }

  clone(): FamilyComponent {
    const copy = new FamilyComponent(this.parentId);
    copy.childrenIds = [...this.childrenIds];
    copy.isOrphan = this.isOrphan;
    copy.caretakerId = this.caretakerId;
    return copy;
  }
}

/**
 * FarmPlotComponent - Tracks farm plot state in the 3-tick growth cycle.
 *
 * Farm plots progress through states:
 * 1. EMPTY - Ready to be planted by a farmer
 * 2. PLANTING - Tick 1 of growth cycle
 * 3. GROWING - Tick 2 of growth cycle
 * 4. HARVEST - Tick 3, ready to harvest (yields 100 food)
 *
 * After harvest, the plot returns to EMPTY.
 * Only productive participants (YOUNG_ADULT, ADULT, OLD) can farm.
 */
export class FarmPlotComponent extends Component {
  readonly type = 'FARM_PLOT' as const;

  /** Current state of the farm plot */
  state: FarmState;
  /** Number of ticks in the current state */
  ticksInState: number;
  /** ID of the farmer tending this plot (null if unassigned) */
  farmerId: string | null;
  /** Food yield when harvested (default 100) */
  harvestYield: number;
  /** Position on the visual grid */
  position: { x: number; y: number };

  constructor(x: number = 0, y: number = 0) {
    super();
    this.state = 'EMPTY';
    this.ticksInState = 0;
    this.farmerId = null;
    this.harvestYield = 100;
    this.position = { x, y };
  }

  /**
   * Advances the farm plot to the next state in the growth cycle.
   * EMPTY -> PLANTING -> GROWING -> HARVEST -> EMPTY
   *
   * @returns The new state after advancement
   */
  advanceState(): FarmState {
    switch (this.state) {
      case 'EMPTY':
        this.state = 'PLANTING';
        break;
      case 'PLANTING':
        this.state = 'GROWING';
        break;
      case 'GROWING':
        this.state = 'HARVEST';
        break;
      case 'HARVEST':
        this.state = 'EMPTY';
        this.farmerId = null; // Release the farmer after harvest
        break;
    }
    this.ticksInState = 0;
    return this.state;
  }

  /**
   * Resets the farm plot to empty state.
   * Called after harvest is collected.
   */
  reset(): void {
    this.state = 'EMPTY';
    this.ticksInState = 0;
    this.farmerId = null;
  }

  /**
   * Checks if the plot is ready to be harvested.
   */
  isReadyToHarvest(): boolean {
    return this.state === 'HARVEST';
  }

  /**
   * Checks if the plot needs a farmer to begin planting.
   */
  needsFarmer(): boolean {
    return this.state === 'EMPTY' && this.farmerId === null;
  }

  /**
   * Assigns a farmer to this plot.
   *
   * @param farmerId - The ID of the farmer to assign
   */
  assignFarmer(farmerId: string): void {
    this.farmerId = farmerId;
  }

  serialize(): ComponentData {
    return {
      type: this.type,
      state: this.state,
      ticksInState: this.ticksInState,
      farmerId: this.farmerId,
      harvestYield: this.harvestYield,
      position: { ...this.position },
    };
  }

  clone(): FarmPlotComponent {
    const copy = new FarmPlotComponent(this.position.x, this.position.y);
    copy.state = this.state;
    copy.ticksInState = this.ticksInState;
    copy.farmerId = this.farmerId;
    copy.harvestYield = this.harvestYield;
    return copy;
  }
}

/**
 * AnimalComponent - Properties for huntable animals.
 *
 * Animals:
 * - Spawn randomly on the map
 * - Can be hunted by productive participants (YOUNG_ADULT, ADULT, OLD)
 * - Yield 100 food when successfully hunted
 * - Respawn over time to maintain ecosystem balance
 */
export class AnimalComponent extends Component {
  readonly type = 'ANIMAL' as const;

  /** Food yield when hunted (default 100) */
  foodYield: number;
  /** Position on the visual grid */
  position: { x: number; y: number };

  constructor(x: number = 0, y: number = 0) {
    super();
    this.foodYield = 100;
    this.position = { x, y };
  }

  serialize(): ComponentData {
    return {
      type: this.type,
      foodYield: this.foodYield,
      position: { ...this.position },
    };
  }

  clone(): AnimalComponent {
    const copy = new AnimalComponent(this.position.x, this.position.y);
    copy.foodYield = this.foodYield;
    return copy;
  }
}

/**
 * MineComponent - Tracks mine construction and operation state.
 *
 * Mine lifecycle:
 * 1. UNDER_CONSTRUCTION: Workers dig the mine (5 work units total)
 *    - Multiple workers can collaborate (e.g., 5 workers = 1 tick)
 * 2. OPERATIONAL: Up to 20 workers can extract resources
 *    - Each worker extracts 10 minerals per tick
 *    - Working in mine consumes 1.5x normal food (15 instead of 10)
 * 3. DEPLETED: Resources exhausted (10,000 total), mine collapses
 *
 * Visual representation:
 * - 5 concentric squares, each layer representing 1 work unit
 * - Light gray (outer) to black (inner center)
 */
export class MineComponent extends Component {
  readonly type = 'MINE' as const;

  /** Current state of the mine */
  state: MineState;
  /** Construction progress (0-5 work units to complete) */
  constructionProgress: number;
  /** IDs of workers currently inside or working on the mine */
  workerIds: string[];
  /** Maximum workers allowed inside (default 20) */
  maxWorkers: number;
  /** Resources remaining for extraction */
  resourcesRemaining: number;
  /** Maximum resource capacity (default 10,000) */
  maxResources: number;
  /** Position on the visual grid */
  position: { x: number; y: number };

  constructor(x: number = 0, y: number = 0) {
    super();
    this.state = 'UNDER_CONSTRUCTION';
    this.constructionProgress = 0;
    this.workerIds = [];
    this.maxWorkers = 20;
    this.resourcesRemaining = 10000;
    this.maxResources = 10000;
    this.position = { x, y };
  }

  /**
   * Adds construction progress from workers.
   * Each worker contributes 1 work unit per tick.
   *
   * @param workUnits - Amount of progress to add
   * @returns true if mine completed this tick
   */
  addConstructionProgress(workUnits: number): boolean {
    if (this.state !== 'UNDER_CONSTRUCTION') return false;

    this.constructionProgress += workUnits;
    if (this.constructionProgress >= 5) {
      this.state = 'OPERATIONAL';
      this.constructionProgress = 5;
      return true;
    }
    return false;
  }

  /**
   * Adds a worker to the mine.
   *
   * @param workerId - ID of the worker to add
   * @returns true if worker was added, false if mine is full
   */
  addWorker(workerId: string): boolean {
    if (this.state !== 'OPERATIONAL') return false;
    if (this.workerIds.length >= this.maxWorkers) return false;
    if (this.workerIds.includes(workerId)) return false;

    this.workerIds.push(workerId);
    return true;
  }

  /**
   * Removes a worker from the mine.
   *
   * @param workerId - ID of the worker to remove
   */
  removeWorker(workerId: string): void {
    const index = this.workerIds.indexOf(workerId);
    if (index !== -1) {
      this.workerIds.splice(index, 1);
    }
  }

  /**
   * Extracts resources from the mine.
   * Each worker extracts 10 minerals per tick.
   *
   * @param amount - Amount to extract
   * @returns Actual amount extracted (may be less if depleted)
   */
  extractResources(amount: number): number {
    if (this.state !== 'OPERATIONAL') return 0;

    const extracted = Math.min(amount, this.resourcesRemaining);
    this.resourcesRemaining -= extracted;

    if (this.resourcesRemaining <= 0) {
      this.state = 'DEPLETED';
    }

    return extracted;
  }

  /**
   * Checks if the mine has space for more workers.
   */
  hasSpace(): boolean {
    return this.state === 'OPERATIONAL' && this.workerIds.length < this.maxWorkers;
  }

  /**
   * Gets the number of workers currently inside.
   */
  getWorkerCount(): number {
    return this.workerIds.length;
  }

  /**
   * Clears all workers from the mine.
   * Used when mine collapses or for reset.
   */
  clearWorkers(): void {
    this.workerIds = [];
  }

  serialize(): ComponentData {
    return {
      type: this.type,
      state: this.state,
      constructionProgress: this.constructionProgress,
      workerIds: [...this.workerIds],
      maxWorkers: this.maxWorkers,
      resourcesRemaining: this.resourcesRemaining,
      maxResources: this.maxResources,
      position: { ...this.position },
    };
  }

  clone(): MineComponent {
    const copy = new MineComponent(this.position.x, this.position.y);
    copy.state = this.state;
    copy.constructionProgress = this.constructionProgress;
    copy.workerIds = [...this.workerIds];
    copy.maxWorkers = this.maxWorkers;
    copy.resourcesRemaining = this.resourcesRemaining;
    copy.maxResources = this.maxResources;
    return copy;
  }
}

/**
 * PositionComponent - Tracks participant location on the visual grid.
 *
 * Participants teleport to work locations each tick (instant movement):
 * - Miners appear at/inside their assigned mine
 * - Farmers appear near their assigned farm plot
 * - Others use hash-based positioning as fallback
 *
 * This component enables visual representation of where participants
 * are currently working in the simulation grid.
 */
export class PositionComponent extends Component {
  readonly type = 'POSITION' as const;

  /** Current X coordinate on the grid */
  x: number;
  /** Current Y coordinate on the grid */
  y: number;
  /** ID of entity this participant is working at (mine, farm plot, etc.) */
  workLocationId: string | null;

  constructor(x: number = 0, y: number = 0) {
    super();
    this.x = x;
    this.y = y;
    this.workLocationId = null;
  }

  /**
   * Teleports the participant to a new position.
   *
   * @param x - New X coordinate
   * @param y - New Y coordinate
   */
  teleportTo(x: number, y: number): void {
    this.x = x;
    this.y = y;
  }

  /**
   * Sets the work location for this participant.
   * Workers are positioned in a ring AROUND the work location (not on top)
   * to ensure the work location sprite remains hoverable.
   *
   * @param entityId - ID of the work location entity (null to clear)
   * @param position - Position of the work location
   */
  setWorkLocation(entityId: string | null, position?: { x: number; y: number }): void {
    this.workLocationId = entityId;
    if (position) {
      // Place workers in a ring AROUND the work location, not on top of it
      // This ensures the mine/farm sprite remains hoverable for tooltips
      const angle = Math.random() * Math.PI * 2;
      const distance = 40 + Math.random() * 30; // 40-70 pixels from center
      this.x = position.x + Math.cos(angle) * distance;
      this.y = position.y + Math.sin(angle) * distance;
    }
  }

  /**
   * Clears the work location assignment.
   */
  clearWorkLocation(): void {
    this.workLocationId = null;
  }

  serialize(): ComponentData {
    return {
      type: this.type,
      x: this.x,
      y: this.y,
      workLocationId: this.workLocationId,
    };
  }

  clone(): PositionComponent {
    const copy = new PositionComponent(this.x, this.y);
    copy.workLocationId = this.workLocationId;
    return copy;
  }
}

// =============================================================================
// ENEMY COMPONENT
// =============================================================================

/**
 * EnemyComponent - Hostile entity that attacks participants.
 *
 * Enemies spawn based on population (1 per 20 people), move toward
 * participants at 50px/tick, and shoot to kill within 100px range.
 * One shot per tick, each shot kills the target.
 */
export class EnemyComponent extends Component {
  readonly type = 'ENEMY' as const;

  /** Position on the visual grid */
  position: { x: number; y: number };

  /** ID of the participant being targeted (null if none) */
  targetId: string | null = null;

  /** Whether this enemy is currently dead (awaiting respawn) */
  isDead: boolean = false;

  /** Tick when this enemy was killed (null if alive) - used for respawn timing */
  diedAtTick: number | null = null;

  /**
   * Creates a new EnemyComponent.
   *
   * @param x - Initial X position
   * @param y - Initial Y position
   */
  constructor(x: number, y: number) {
    super();
    this.position = { x, y };
  }

  /**
   * Marks the enemy as dead at a specific tick for respawn tracking.
   * Dead enemies will respawn after a delay.
   */
  markDead(tick: number): void {
    this.isDead = true;
    this.diedAtTick = tick;
    this.targetId = null;
  }

  /**
   * Revives the enemy at a new position for respawn.
   */
  respawn(x: number, y: number): void {
    this.isDead = false;
    this.diedAtTick = null;
    this.position = { x, y };
    this.targetId = null;
  }

  /**
   * Sets the target participant to pursue.
   */
  setTarget(targetId: string | null): void {
    this.targetId = targetId;
  }

  /**
   * Moves the enemy toward a position by a given distance.
   * Returns the new position after movement.
   */
  moveToward(targetX: number, targetY: number, speed: number): void {
    const dx = targetX - this.position.x;
    const dy = targetY - this.position.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance <= speed) {
      // Close enough to reach target
      this.position.x = targetX;
      this.position.y = targetY;
    } else {
      // Move toward target by speed amount
      const ratio = speed / distance;
      this.position.x += dx * ratio;
      this.position.y += dy * ratio;
    }
  }

  /**
   * Calculates distance to a target position.
   */
  distanceTo(x: number, y: number): number {
    const dx = x - this.position.x;
    const dy = y - this.position.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  serialize(): ComponentData {
    return {
      type: this.type,
      position: { ...this.position },
      targetId: this.targetId,
      isDead: this.isDead,
      diedAtTick: this.diedAtTick,
    };
  }

  clone(): EnemyComponent {
    const copy = new EnemyComponent(this.position.x, this.position.y);
    copy.targetId = this.targetId;
    copy.isDead = this.isDead;
    copy.diedAtTick = this.diedAtTick;
    return copy;
  }
}

// =============================================================================
// SHELTER COMPONENT
// =============================================================================

/**
 * ShelterComponent - Protective structure for participants.
 *
 * Shelters are built using 50 Stone + 25 Iron and require 3 ticks to construct.
 * Participants within 200px of an operational shelter are protected from enemies.
 * Protection is radius-based - participants don't need to be "inside" the shelter.
 */
export class ShelterComponent extends Component {
  readonly type = 'SHELTER' as const;

  /** Position on the visual grid */
  position: { x: number; y: number };

  /** Maximum number of occupants (for capacity tracking) */
  capacity: number;

  /** IDs of participants currently sheltered */
  occupantIds: string[] = [];

  /** Construction progress (0-3 ticks). Shelter is operational when >= 3. */
  constructionProgress: number = 0;

  /** ID of the participant currently building this shelter (null if none or complete) */
  builderId: string | null = null;

  /** Protection radius in pixels. Participants within this range are protected. */
  readonly protectionRadius: number = 200;

  /**
   * Creates a new ShelterComponent.
   *
   * @param x - X position on grid
   * @param y - Y position on grid
   * @param capacity - Maximum occupants (default 20)
   */
  constructor(x: number, y: number, capacity: number = 20) {
    super();
    this.position = { x, y };
    this.capacity = capacity;
  }

  /**
   * Checks if the shelter is fully constructed and operational.
   * Only operational shelters provide protection to nearby participants.
   */
  isOperational(): boolean {
    return this.constructionProgress >= 3;
  }

  /**
   * Adds one tick of construction progress.
   * Returns true if progress was added, false if already complete.
   */
  addConstruction(): boolean {
    if (this.constructionProgress >= 3) return false;
    this.constructionProgress++;
    if (this.constructionProgress >= 3) {
      this.builderId = null; // Clear builder when complete
    }
    return true;
  }

  /**
   * Checks if a position is within the shelter's protection radius.
   * Only works for operational shelters.
   */
  isPositionProtected(x: number, y: number): boolean {
    if (!this.isOperational()) return false;
    const dx = x - this.position.x;
    const dy = y - this.position.y;
    return Math.sqrt(dx * dx + dy * dy) <= this.protectionRadius;
  }

  /**
   * Checks if the shelter has space for more occupants.
   */
  hasSpace(): boolean {
    return this.occupantIds.length < this.capacity;
  }

  /**
   * Gets the current number of occupants.
   */
  getOccupantCount(): number {
    return this.occupantIds.length;
  }

  /**
   * Adds a participant to the shelter.
   * Returns true if successful, false if shelter is full.
   */
  addOccupant(participantId: string): boolean {
    if (!this.hasSpace()) return false;
    if (this.occupantIds.includes(participantId)) return true; // Already inside
    this.occupantIds.push(participantId);
    return true;
  }

  /**
   * Removes a participant from the shelter.
   */
  removeOccupant(participantId: string): void {
    const index = this.occupantIds.indexOf(participantId);
    if (index >= 0) {
      this.occupantIds.splice(index, 1);
    }
  }

  /**
   * Checks if a participant is in this shelter.
   */
  hasOccupant(participantId: string): boolean {
    return this.occupantIds.includes(participantId);
  }

  /**
   * Clears all occupants from the shelter.
   */
  clearOccupants(): void {
    this.occupantIds = [];
  }

  serialize(): ComponentData {
    return {
      type: this.type,
      position: { ...this.position },
      capacity: this.capacity,
      occupantIds: [...this.occupantIds],
      constructionProgress: this.constructionProgress,
      builderId: this.builderId,
      protectionRadius: this.protectionRadius,
    };
  }

  clone(): ShelterComponent {
    const copy = new ShelterComponent(this.position.x, this.position.y, this.capacity);
    copy.occupantIds = [...this.occupantIds];
    copy.constructionProgress = this.constructionProgress;
    copy.builderId = this.builderId;
    return copy;
  }
}

// =============================================================================
// DROPPED ITEM COMPONENT
// =============================================================================

/**
 * DroppedItemComponent - Items dropped on death for others to pick up.
 *
 * When a participant dies with assets in their inventory, those assets are
 * dropped at their death location. Other participants can pick them up by
 * being within 50px of the dropped item.
 *
 * Asset types:
 * - MiningAsset: +1 mineral per tick per asset (base 10, max 50)
 * - FarmingAsset: +10 food yield per asset (base 100, max 500)
 * - WeaponAsset: No current effect
 */
export class DroppedItemComponent extends Component {
  readonly type = 'DROPPED_ITEM' as const;

  /** Position on the visual grid where item was dropped */
  position: { x: number; y: number };

  /** Type of asset dropped (MiningAsset, FarmingAsset, WeaponAsset) */
  itemType: string;

  /** Quantity of items dropped */
  quantity: number;

  /** Tick when the item was dropped */
  droppedAt: number;

  /**
   * Creates a new DroppedItemComponent.
   *
   * @param x - X position on grid
   * @param y - Y position on grid
   * @param itemType - Type of asset (MiningAsset, FarmingAsset, WeaponAsset)
   * @param quantity - Number of items
   * @param droppedAt - Tick when dropped
   */
  constructor(x: number, y: number, itemType: string, quantity: number, droppedAt: number) {
    super();
    this.position = { x, y };
    this.itemType = itemType;
    this.quantity = quantity;
    this.droppedAt = droppedAt;
  }

  /**
   * Calculates distance to a target position.
   */
  distanceTo(x: number, y: number): number {
    const dx = x - this.position.x;
    const dy = y - this.position.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  serialize(): ComponentData {
    return {
      type: this.type,
      position: { ...this.position },
      itemType: this.itemType,
      quantity: this.quantity,
      droppedAt: this.droppedAt,
    };
  }

  clone(): DroppedItemComponent {
    return new DroppedItemComponent(
      this.position.x,
      this.position.y,
      this.itemType,
      this.quantity,
      this.droppedAt
    );
  }
}
