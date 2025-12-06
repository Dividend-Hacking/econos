/**
 * Entity Base Class
 *
 * Entities are the fundamental objects in the simulation.
 * In the ECS pattern, an Entity is essentially just an ID with attached Components.
 *
 * Entities themselves have no behavior - they are data containers.
 * All behavior is implemented in Systems that process entities.
 *
 * Entity types in this simulation:
 * - PARTICIPANT: Individual people in the economy
 * - GOVERNMENT: The fiscal authority
 * - CENTRAL_BANK: The monetary authority
 * - BANKING_SYSTEM: Aggregate commercial banking
 * - MINERAL_RESOURCE: Non-renewable extracted resources
 * - GROWN_RESOURCE: Renewable agricultural/industrial resources
 * - REFINED_RESOURCE: Processed raw materials
 * - MANUFACTURED_RESOURCE: Final products
 * - ASSET: Buildings and equipment
 */

import type { EntityId, EntityType, Tick, SerializedEntity, ComponentType, ComponentData } from '@/types';
import { generateEntityId } from '@/lib/utils/id';
import { Component } from './Component';

/**
 * Entity class - base class for all simulation entities.
 *
 * Entities are composed of components that define their data.
 * Systems iterate over entities and process those with matching components.
 *
 * @example
 * const participant = new Entity('PARTICIPANT', 0);
 * participant.addComponent(new WalletComponent(1000));
 * participant.addComponent(new LaborComponent(1));
 *
 * const wallet = participant.getComponent<WalletComponent>('WALLET');
 */
export class Entity {
  /** Unique identifier for this entity */
  readonly id: EntityId;

  /** The type of entity (used for filtering and behavior) */
  readonly type: EntityType;

  /** Tick when this entity was created */
  readonly createdAt: Tick;

  /** Whether this entity is active (inactive entities are pending removal) */
  isActive: boolean = true;

  /** Map of component type to component instance */
  private components: Map<ComponentType, Component> = new Map();

  /** Optional display name for UI */
  name?: string;

  /** Optional tags for categorization */
  tags: Set<string> = new Set();

  /**
   * Creates a new Entity.
   *
   * @param type - The entity type
   * @param createdAt - The tick when this entity was created
   * @param id - Optional custom ID (auto-generated if not provided)
   */
  constructor(type: EntityType, createdAt: Tick, id?: EntityId) {
    this.id = id || generateEntityId(type);
    this.type = type;
    this.createdAt = createdAt;
  }

  /**
   * Adds a component to this entity.
   * Replaces any existing component of the same type.
   *
   * @param component - The component to add
   * @returns This entity (for chaining)
   *
   * @example
   * entity
   *   .addComponent(new WalletComponent(1000))
   *   .addComponent(new LaborComponent(1));
   */
  addComponent(component: Component): this {
    this.components.set(component.type, component);
    return this;
  }

  /**
   * Gets a component by type.
   *
   * @param type - The component type to retrieve
   * @returns The component, or undefined if not present
   *
   * @example
   * const wallet = entity.getComponent<WalletComponent>('WALLET');
   * if (wallet) {
   *   console.log(wallet.balance);
   * }
   */
  getComponent<T extends Component>(type: ComponentType): T | undefined {
    return this.components.get(type) as T | undefined;
  }

  /**
   * Checks if this entity has a specific component.
   *
   * @param type - The component type to check
   * @returns True if the entity has this component
   */
  hasComponent(type: ComponentType): boolean {
    return this.components.has(type);
  }

  /**
   * Checks if this entity has all of the specified components.
   *
   * @param types - Array of component types to check
   * @returns True if the entity has all components
   *
   * @example
   * if (entity.hasAllComponents(['WALLET', 'LABOR'])) {
   *   // Entity can work and earn money
   * }
   */
  hasAllComponents(types: ComponentType[]): boolean {
    return types.every((type) => this.hasComponent(type));
  }

  /**
   * Checks if this entity has any of the specified components.
   *
   * @param types - Array of component types to check
   * @returns True if the entity has at least one component
   */
  hasAnyComponent(types: ComponentType[]): boolean {
    return types.some((type) => this.hasComponent(type));
  }

  /**
   * Removes a component from this entity.
   *
   * @param type - The component type to remove
   * @returns True if the component was removed
   */
  removeComponent(type: ComponentType): boolean {
    return this.components.delete(type);
  }

  /**
   * Gets all component types on this entity.
   *
   * @returns Array of component types
   */
  getComponentTypes(): ComponentType[] {
    return Array.from(this.components.keys());
  }

  /**
   * Gets all components on this entity.
   *
   * @returns Array of components
   */
  getAllComponents(): Component[] {
    return Array.from(this.components.values());
  }

  /**
   * Adds a tag to this entity for categorization.
   *
   * @param tag - The tag to add
   */
  addTag(tag: string): void {
    this.tags.add(tag);
  }

  /**
   * Removes a tag from this entity.
   *
   * @param tag - The tag to remove
   */
  removeTag(tag: string): void {
    this.tags.delete(tag);
  }

  /**
   * Checks if this entity has a specific tag.
   *
   * @param tag - The tag to check
   * @returns True if the entity has this tag
   */
  hasTag(tag: string): boolean {
    return this.tags.has(tag);
  }

  /**
   * Marks this entity as inactive.
   * Inactive entities will be removed at the end of the tick.
   */
  deactivate(): void {
    this.isActive = false;
  }

  /**
   * Gets the age of this entity in ticks.
   *
   * @param currentTick - The current simulation tick
   * @returns Age in ticks
   */
  getAge(currentTick: Tick): number {
    return currentTick - this.createdAt;
  }

  /**
   * Serializes this entity to a plain object for storage/transmission.
   *
   * @returns A serialized representation of the entity
   */
  serialize(): SerializedEntity {
    const components: Record<string, ComponentData> = {};
    for (const [type, component] of this.components) {
      components[type] = component.serialize();
    }

    return {
      id: this.id,
      type: this.type,
      createdAt: this.createdAt,
      isActive: this.isActive,
      components,
    };
  }

  /**
   * Creates a deep copy of this entity.
   * The copy will have a new ID.
   *
   * @param currentTick - Current tick for the copy's creation time
   * @returns A new Entity instance with copied data
   */
  clone(currentTick: Tick): Entity {
    const copy = new Entity(this.type, currentTick);
    copy.name = this.name;

    for (const tag of this.tags) {
      copy.addTag(tag);
    }

    for (const component of this.components.values()) {
      copy.addComponent(component.clone());
    }

    return copy;
  }

  /**
   * Returns a string representation for debugging.
   */
  toString(): string {
    const componentList = this.getComponentTypes().join(', ');
    return `Entity(${this.type}:${this.id.slice(0, 8)}... [${componentList}])`;
  }
}

/**
 * Creates a new entity with the given type and optional components.
 *
 * @param type - The entity type
 * @param createdAt - The creation tick
 * @param components - Optional array of components to add
 * @returns A new Entity instance
 */
export function createEntity(
  type: EntityType,
  createdAt: Tick,
  components: Component[] = []
): Entity {
  const entity = new Entity(type, createdAt);
  for (const component of components) {
    entity.addComponent(component);
  }
  return entity;
}
