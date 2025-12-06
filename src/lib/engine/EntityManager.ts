/**
 * EntityManager - Entity Lifecycle Management
 *
 * The EntityManager is responsible for:
 * - Creating and storing entities
 * - Querying entities by type, component, or custom filter
 * - Managing entity lifecycle (creation, deactivation, removal)
 * - Providing efficient iteration for systems
 *
 * All entities in the simulation are managed through this single manager,
 * making it the central registry for the ECS architecture.
 */

import type { EntityId, EntityType, Tick, ComponentType, SerializedEntity } from '@/types';
import { Entity } from '@/lib/entities/base/Entity';
import type { Component } from '@/lib/entities/base/Component';

/**
 * Filter function for querying entities.
 */
export type EntityFilter = (entity: Entity) => boolean;

/**
 * EntityManager class for managing all simulation entities.
 *
 * @example
 * const manager = new EntityManager();
 *
 * // Create an entity
 * const participant = manager.create('PARTICIPANT', 0);
 * participant.addComponent(new WalletComponent(1000));
 *
 * // Query entities
 * const allParticipants = manager.getByType('PARTICIPANT');
 * const withWallets = manager.getWithComponents(['WALLET']);
 */
export class EntityManager {
  /** Map of entity ID to entity */
  private entities: Map<EntityId, Entity> = new Map();

  /** Index of entities by type for faster queries */
  private byType: Map<EntityType, Set<EntityId>> = new Map();

  /** Index of entities by component for faster queries */
  private byComponent: Map<ComponentType, Set<EntityId>> = new Map();

  /** Queue of entities to remove at end of tick */
  private removalQueue: Set<EntityId> = new Set();

  /** Counter for statistics */
  private stats = {
    created: 0,
    removed: 0,
    reused: 0,
  };

  /**
   * Creates a new entity and adds it to the manager.
   *
   * @param type - The entity type
   * @param createdAt - The creation tick
   * @param id - Optional custom ID
   * @returns The created entity
   */
  create(type: EntityType, createdAt: Tick, id?: EntityId): Entity {
    const entity = new Entity(type, createdAt, id);
    this.add(entity);
    this.stats.created++;
    return entity;
  }

  /**
   * Adds an existing entity to the manager.
   * Used for deserialization or entity transfer.
   *
   * @param entity - The entity to add
   */
  add(entity: Entity): void {
    // Store the entity
    this.entities.set(entity.id, entity);

    // Index by type
    if (!this.byType.has(entity.type)) {
      this.byType.set(entity.type, new Set());
    }
    this.byType.get(entity.type)!.add(entity.id);

    // Index by components
    for (const componentType of entity.getComponentTypes()) {
      this.indexComponent(entity.id, componentType);
    }
  }

  /**
   * Indexes an entity for a component type.
   * Call this when adding a component to an entity.
   *
   * @param entityId - The entity ID
   * @param componentType - The component type
   */
  indexComponent(entityId: EntityId, componentType: ComponentType): void {
    if (!this.byComponent.has(componentType)) {
      this.byComponent.set(componentType, new Set());
    }
    this.byComponent.get(componentType)!.add(entityId);
  }

  /**
   * Removes a component index for an entity.
   * Call this when removing a component from an entity.
   *
   * @param entityId - The entity ID
   * @param componentType - The component type
   */
  unindexComponent(entityId: EntityId, componentType: ComponentType): void {
    this.byComponent.get(componentType)?.delete(entityId);
  }

  /**
   * Gets an entity by ID.
   *
   * @param id - The entity ID
   * @returns The entity, or undefined if not found
   */
  get(id: EntityId): Entity | undefined {
    return this.entities.get(id);
  }

  /**
   * Checks if an entity exists.
   *
   * @param id - The entity ID
   * @returns True if the entity exists
   */
  has(id: EntityId): boolean {
    return this.entities.has(id);
  }

  /**
   * Gets all entities.
   *
   * @param includeInactive - Whether to include inactive entities
   * @returns Array of all entities
   */
  getAll(includeInactive: boolean = false): Entity[] {
    const entities = Array.from(this.entities.values());
    if (includeInactive) {
      return entities;
    }
    return entities.filter((e) => e.isActive);
  }

  /**
   * Gets all entities of a specific type.
   *
   * @param type - The entity type
   * @returns Array of entities of that type
   */
  getByType(type: EntityType): Entity[] {
    const ids = this.byType.get(type);
    if (!ids) return [];

    const entities: Entity[] = [];
    for (const id of ids) {
      const entity = this.entities.get(id);
      if (entity && entity.isActive) {
        entities.push(entity);
      }
    }
    return entities;
  }

  /**
   * Gets all entities that have all specified components.
   *
   * @param componentTypes - Array of component types required
   * @returns Array of entities with all components
   */
  getWithComponents(componentTypes: ComponentType[]): Entity[] {
    if (componentTypes.length === 0) return [];

    // Start with the smallest set for efficiency
    let candidateIds: Set<EntityId> | undefined;

    for (const type of componentTypes) {
      const ids = this.byComponent.get(type);
      if (!ids || ids.size === 0) return [];

      if (!candidateIds) {
        candidateIds = new Set(ids);
      } else {
        // Intersect
        for (const id of candidateIds) {
          if (!ids.has(id)) {
            candidateIds.delete(id);
          }
        }
      }
    }

    if (!candidateIds) return [];

    const entities: Entity[] = [];
    for (const id of candidateIds) {
      const entity = this.entities.get(id);
      if (entity && entity.isActive) {
        entities.push(entity);
      }
    }
    return entities;
  }

  /**
   * Gets all entities that have any of the specified components.
   *
   * @param componentTypes - Array of component types
   * @returns Array of entities with at least one component
   */
  getWithAnyComponent(componentTypes: ComponentType[]): Entity[] {
    const candidateIds = new Set<EntityId>();

    for (const type of componentTypes) {
      const ids = this.byComponent.get(type);
      if (ids) {
        for (const id of ids) {
          candidateIds.add(id);
        }
      }
    }

    const entities: Entity[] = [];
    for (const id of candidateIds) {
      const entity = this.entities.get(id);
      if (entity && entity.isActive) {
        entities.push(entity);
      }
    }
    return entities;
  }

  /**
   * Queries entities with a custom filter function.
   *
   * @param filter - Filter function that returns true for matching entities
   * @returns Array of matching entities
   */
  query(filter: EntityFilter): Entity[] {
    const entities: Entity[] = [];
    for (const entity of this.entities.values()) {
      if (entity.isActive && filter(entity)) {
        entities.push(entity);
      }
    }
    return entities;
  }

  /**
   * Gets the first entity matching a filter.
   *
   * @param filter - Filter function
   * @returns The first matching entity, or undefined
   */
  findFirst(filter: EntityFilter): Entity | undefined {
    for (const entity of this.entities.values()) {
      if (entity.isActive && filter(entity)) {
        return entity;
      }
    }
    return undefined;
  }

  /**
   * Counts entities matching a filter.
   *
   * @param filter - Optional filter function
   * @returns Count of matching entities
   */
  count(filter?: EntityFilter): number {
    if (!filter) {
      return this.getAll().length;
    }
    return this.query(filter).length;
  }

  /**
   * Counts entities by type.
   *
   * @returns Map of type to count
   */
  countByType(): Map<EntityType, number> {
    const counts = new Map<EntityType, number>();
    for (const [type, ids] of this.byType) {
      let count = 0;
      for (const id of ids) {
        const entity = this.entities.get(id);
        if (entity && entity.isActive) {
          count++;
        }
      }
      counts.set(type, count);
    }
    return counts;
  }

  /**
   * Queues an entity for removal at end of tick.
   *
   * @param id - The entity ID to remove
   */
  queueRemoval(id: EntityId): void {
    const entity = this.entities.get(id);
    if (entity) {
      entity.deactivate();
      this.removalQueue.add(id);
    }
  }

  /**
   * Immediately removes an entity.
   * Prefer queueRemoval() during tick processing.
   *
   * @param id - The entity ID to remove
   * @returns True if the entity was removed
   */
  remove(id: EntityId): boolean {
    const entity = this.entities.get(id);
    if (!entity) return false;

    // Remove from type index
    this.byType.get(entity.type)?.delete(id);

    // Remove from component indices
    for (const componentType of entity.getComponentTypes()) {
      this.byComponent.get(componentType)?.delete(id);
    }

    // Remove from main storage
    this.entities.delete(id);
    this.stats.removed++;

    return true;
  }

  /**
   * Processes the removal queue.
   * Call this at the end of each tick.
   */
  processRemovals(): void {
    for (const id of this.removalQueue) {
      this.remove(id);
    }
    this.removalQueue.clear();
  }

  /**
   * Gets the number of entities pending removal.
   *
   * @returns Count of entities in removal queue
   */
  getRemovalQueueSize(): number {
    return this.removalQueue.size;
  }

  /**
   * Clears all entities.
   * Use with caution.
   */
  clear(): void {
    this.entities.clear();
    this.byType.clear();
    this.byComponent.clear();
    this.removalQueue.clear();
  }

  /**
   * Gets manager statistics.
   *
   * @returns Statistics object
   */
  getStats(): { created: number; removed: number; active: number; total: number } {
    return {
      ...this.stats,
      active: this.getAll().length,
      total: this.entities.size,
    };
  }

  /**
   * Serializes all entities for persistence.
   *
   * @returns Array of serialized entities
   */
  serialize(): SerializedEntity[] {
    return this.getAll(true).map((entity) => entity.serialize());
  }

  /**
   * Rebuilds component indices.
   * Call this after deserialization or bulk component changes.
   */
  rebuildIndices(): void {
    this.byComponent.clear();

    for (const entity of this.entities.values()) {
      for (const componentType of entity.getComponentTypes()) {
        this.indexComponent(entity.id, componentType);
      }
    }
  }

  /**
   * Iterates over all active entities efficiently.
   * Use this for systems that need to process all entities.
   *
   * @param callback - Function to call for each entity
   */
  forEach(callback: (entity: Entity) => void): void {
    for (const entity of this.entities.values()) {
      if (entity.isActive) {
        callback(entity);
      }
    }
  }

  /**
   * Iterates over entities of a specific type.
   *
   * @param type - The entity type
   * @param callback - Function to call for each entity
   */
  forEachOfType(type: EntityType, callback: (entity: Entity) => void): void {
    const ids = this.byType.get(type);
    if (!ids) return;

    for (const id of ids) {
      const entity = this.entities.get(id);
      if (entity && entity.isActive) {
        callback(entity);
      }
    }
  }

  /**
   * Iterates over entities with specific components.
   *
   * @param componentTypes - Required component types
   * @param callback - Function to call for each matching entity
   */
  forEachWithComponents(
    componentTypes: ComponentType[],
    callback: (entity: Entity) => void
  ): void {
    const entities = this.getWithComponents(componentTypes);
    for (const entity of entities) {
      callback(entity);
    }
  }
}
