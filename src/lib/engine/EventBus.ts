/**
 * EventBus - Decoupled Event System
 *
 * The EventBus enables loose coupling between simulation systems.
 * Systems emit events when things happen, and other systems can subscribe
 * to react to those events.
 *
 * Key features:
 * - Type-safe event emission and subscription
 * - Event queuing for batch processing
 * - Event history for analysis and replay
 * - Wildcard subscriptions for debugging
 *
 * Events are processed in order within each tick, maintaining causality.
 */

import type { EventType, SimulationEvent, EventListener, Tick, EntityId } from '@/types';
import { generateEventId } from '@/lib/utils/id';

/**
 * Options for creating an event.
 */
export interface EventOptions {
  /** Entity that initiated the event */
  sourceEntityId?: EntityId;
  /** Entity affected by the event */
  targetEntityId?: EntityId;
  /** Event-specific data */
  data?: Record<string, unknown>;
}

/**
 * EventBus class for managing simulation events.
 *
 * @example
 * const bus = new EventBus();
 *
 * // Subscribe to transaction events
 * bus.subscribe('TRANSACTION', (event) => {
 *   console.log(`${event.sourceEntityId} paid ${event.data.amount}`);
 * });
 *
 * // Emit an event
 * bus.emit('TRANSACTION', 1, {
 *   sourceEntityId: 'PARTICIPANT_123',
 *   targetEntityId: 'PARTICIPANT_456',
 *   data: { amount: 100 }
 * });
 */
export class EventBus {
  /** Map of event type to set of listeners */
  private listeners: Map<EventType | '*', Set<EventListener>> = new Map();

  /** Queue of events to process this tick */
  private eventQueue: SimulationEvent[] = [];

  /** History of all events for analysis */
  private eventHistory: SimulationEvent[] = [];

  /** Maximum events to keep in history (memory management) */
  private maxHistorySize: number;

  /** Whether to log events to console (for debugging) */
  private debugMode: boolean = false;

  /**
   * Creates a new EventBus instance.
   *
   * @param maxHistorySize - Maximum events to keep in history (default: 10000)
   */
  constructor(maxHistorySize: number = 10000) {
    this.maxHistorySize = maxHistorySize;
  }

  /**
   * Subscribes a listener to a specific event type.
   *
   * @param type - The event type to listen for, or '*' for all events
   * @param listener - The callback function to invoke
   * @returns An unsubscribe function
   *
   * @example
   * const unsubscribe = bus.subscribe('BIRTH', (event) => {
   *   console.log('New participant born!');
   * });
   *
   * // Later, to stop listening:
   * unsubscribe();
   */
  subscribe(type: EventType | '*', listener: EventListener): () => void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type)!.add(listener);

    // Return unsubscribe function
    return () => {
      this.listeners.get(type)?.delete(listener);
    };
  }

  /**
   * Emits an event to be processed.
   * The event is queued and will be processed when processQueue() is called.
   *
   * @param type - The type of event
   * @param tick - The current simulation tick
   * @param options - Event options (source, target, data)
   * @returns The created event
   */
  emit(type: EventType, tick: Tick, options: EventOptions = {}): SimulationEvent {
    const event: SimulationEvent = {
      type,
      tick,
      sourceEntityId: options.sourceEntityId,
      targetEntityId: options.targetEntityId,
      data: options.data || {},
      timestamp: Date.now(),
    };

    this.eventQueue.push(event);

    if (this.debugMode) {
      console.log(`[EventBus] Queued: ${type}`, event);
    }

    return event;
  }

  /**
   * Processes all queued events, calling registered listeners.
   * Call this at the end of each simulation tick.
   *
   * Events are processed in FIFO order, and each event is added to history.
   */
  processQueue(): void {
    // Take current queue and clear it (events emitted during processing go to next batch)
    const eventsToProcess = [...this.eventQueue];
    this.eventQueue = [];

    for (const event of eventsToProcess) {
      // Add to history
      this.eventHistory.push(event);

      // Trim history if needed
      if (this.eventHistory.length > this.maxHistorySize) {
        this.eventHistory = this.eventHistory.slice(-this.maxHistorySize);
      }

      // Call specific listeners
      const specificListeners = this.listeners.get(event.type);
      if (specificListeners) {
        for (const listener of specificListeners) {
          try {
            listener(event);
          } catch (error) {
            console.error(`[EventBus] Error in listener for ${event.type}:`, error);
          }
        }
      }

      // Call wildcard listeners
      const wildcardListeners = this.listeners.get('*');
      if (wildcardListeners) {
        for (const listener of wildcardListeners) {
          try {
            listener(event);
          } catch (error) {
            console.error(`[EventBus] Error in wildcard listener:`, error);
          }
        }
      }
    }

    if (this.debugMode && eventsToProcess.length > 0) {
      console.log(`[EventBus] Processed ${eventsToProcess.length} events`);
    }
  }

  /**
   * Gets the event history, optionally filtered.
   *
   * @param options - Filter options
   * @returns Array of matching events
   */
  getHistory(options: {
    limit?: number;
    type?: EventType;
    entityId?: EntityId;
    fromTick?: Tick;
    toTick?: Tick;
  } = {}): SimulationEvent[] {
    let events = [...this.eventHistory];

    // Filter by type
    if (options.type) {
      events = events.filter((e) => e.type === options.type);
    }

    // Filter by entity (source or target)
    if (options.entityId) {
      events = events.filter(
        (e) => e.sourceEntityId === options.entityId || e.targetEntityId === options.entityId
      );
    }

    // Filter by tick range
    if (options.fromTick !== undefined) {
      events = events.filter((e) => e.tick >= options.fromTick!);
    }
    if (options.toTick !== undefined) {
      events = events.filter((e) => e.tick <= options.toTick!);
    }

    // Apply limit (from end)
    if (options.limit) {
      events = events.slice(-options.limit);
    }

    return events;
  }

  /**
   * Gets the most recent events.
   *
   * @param count - Number of events to return
   * @returns Array of recent events
   */
  getRecentEvents(count: number = 50): SimulationEvent[] {
    return this.eventHistory.slice(-count);
  }

  /**
   * Counts events by type in a given tick range.
   *
   * @param fromTick - Start tick (inclusive)
   * @param toTick - End tick (inclusive)
   * @returns Map of event type to count
   */
  countEventsByType(fromTick: Tick, toTick: Tick): Record<EventType, number> {
    const counts: Partial<Record<EventType, number>> = {};

    for (const event of this.eventHistory) {
      if (event.tick >= fromTick && event.tick <= toTick) {
        counts[event.type] = (counts[event.type] || 0) + 1;
      }
    }

    return counts as Record<EventType, number>;
  }

  /**
   * Gets the size of the current event queue.
   *
   * @returns Number of events waiting to be processed
   */
  getQueueSize(): number {
    return this.eventQueue.length;
  }

  /**
   * Gets the size of the event history.
   *
   * @returns Number of events in history
   */
  getHistorySize(): number {
    return this.eventHistory.length;
  }

  /**
   * Clears the event queue without processing.
   * Use with caution - events will be lost.
   */
  clearQueue(): void {
    this.eventQueue = [];
  }

  /**
   * Clears the event history.
   */
  clearHistory(): void {
    this.eventHistory = [];
  }

  /**
   * Removes all listeners.
   */
  clearListeners(): void {
    this.listeners.clear();
  }

  /**
   * Enables or disables debug mode.
   * In debug mode, all events are logged to console.
   *
   * @param enabled - Whether to enable debug mode
   */
  setDebugMode(enabled: boolean): void {
    this.debugMode = enabled;
  }

  /**
   * Gets the number of listeners for a specific event type.
   *
   * @param type - The event type
   * @returns Number of listeners
   */
  getListenerCount(type: EventType | '*'): number {
    return this.listeners.get(type)?.size || 0;
  }

  /**
   * Checks if there are any listeners for a specific event type.
   *
   * @param type - The event type
   * @returns True if there are listeners
   */
  hasListeners(type: EventType | '*'): boolean {
    return this.getListenerCount(type) > 0;
  }

  /**
   * Serializes event history for persistence.
   *
   * @param limit - Maximum events to serialize
   * @returns Serialized events
   */
  serializeHistory(limit?: number): SimulationEvent[] {
    if (limit) {
      return this.eventHistory.slice(-limit);
    }
    return [...this.eventHistory];
  }

  /**
   * Restores event history from serialized data.
   *
   * @param events - Previously serialized events
   */
  deserializeHistory(events: SimulationEvent[]): void {
    this.eventHistory = events;
  }

  /**
   * Resets the event bus to initial state.
   */
  reset(): void {
    this.eventQueue = [];
    this.eventHistory = [];
    // Keep listeners intact for reuse
  }
}
