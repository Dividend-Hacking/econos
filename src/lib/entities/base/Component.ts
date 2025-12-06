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

import type { ComponentType, ComponentData } from '@/types';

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
