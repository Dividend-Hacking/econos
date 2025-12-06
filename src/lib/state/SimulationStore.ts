/**
 * SimulationStore - Zustand State Management
 *
 * This store manages the simulation state for React components.
 * It connects the SimulationEngine to the UI layer.
 *
 * Features:
 * - Reactive state updates
 * - Immer for immutable updates
 * - LocalStorage persistence
 * - Computed/derived state via selectors
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import type {
  SimulationConfig,
  SimulationState,
  SimulationMetrics,
  MetricsHistoryPoint,
  SimulationEvent,
  EntityId,
  ViewMode,
  EntityFilter,
  SerializedEntity,
} from '@/types';
import { SimulationEngine } from '@/lib/engine/SimulationEngine';
import { getBasePreset } from '@/lib/config/presets/base';

/**
 * Grid viewport state for pan/zoom in visual mode.
 */
interface GridViewport {
  /** Pan offset X (pixels) */
  x: number;
  /** Pan offset Y (pixels) */
  y: number;
  /** Zoom scale (0.2 to 3.0) */
  scale: number;
}

/**
 * UI-specific state that doesn't affect the simulation.
 */
interface UIState {
  /** Currently selected entity ID for detail view */
  selectedEntityId: EntityId | null;
  /** Current dashboard view mode */
  viewMode: ViewMode;
  /** Entity filter settings */
  entityFilter: EntityFilter;
  /** Whether the sidebar is collapsed */
  sidebarCollapsed: boolean;
  /** Chart configuration */
  chartTimeRange: number;
  /** Whether visual mode is active (dashboard hidden, grid interactive) */
  isVisualModeActive: boolean;
  /** Grid viewport state for pan/zoom */
  gridViewport: GridViewport;
  /** Currently hovered entity in visual mode */
  hoveredEntityId: EntityId | null;
}

/**
 * Complete store state type.
 */
interface SimulationStoreState {
  // Core simulation state
  engine: SimulationEngine | null;
  state: SimulationState | null;
  metricsHistory: MetricsHistoryPoint[];
  recentEvents: SimulationEvent[];

  // UI state
  ui: UIState;

  // Loading/error states
  isInitializing: boolean;
  error: string | null;

  // Actions - Simulation control
  initializeSimulation: (config?: SimulationConfig) => Promise<void>;
  start: () => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  step: () => void;
  setSpeed: (speed: number) => void;
  reset: () => void;

  // Actions - UI
  selectEntity: (id: EntityId | null) => void;
  setViewMode: (mode: ViewMode) => void;
  setEntityFilter: (filter: Partial<EntityFilter>) => void;
  toggleSidebar: () => void;
  setChartTimeRange: (ticks: number) => void;

  // Actions - Visual Mode
  toggleVisualMode: () => void;
  setGridViewport: (viewport: Partial<GridViewport>) => void;
  setHoveredEntity: (id: EntityId | null) => void;

  // Actions - Persistence
  saveToLocalStorage: () => void;
  loadFromLocalStorage: () => boolean;
  clearSavedState: () => void;

  // Getters
  getEntity: (id: EntityId) => SerializedEntity | undefined;
  getMetrics: () => SimulationMetrics | null;
  getFilteredEntities: () => SerializedEntity[];
}

/**
 * Default grid viewport state (centered with 1x zoom).
 */
const defaultGridViewport: GridViewport = {
  x: 0,
  y: 0,
  scale: 1,
};

/**
 * Default UI state.
 */
const defaultUIState: UIState = {
  selectedEntityId: null,
  viewMode: 'dashboard',
  entityFilter: {},
  sidebarCollapsed: false,
  chartTimeRange: 100,
  isVisualModeActive: false,
  gridViewport: { ...defaultGridViewport },
  hoveredEntityId: null,
};

/**
 * Maximum metrics history points to keep.
 */
const MAX_METRICS_HISTORY = 1000;

/**
 * Maximum recent events to keep.
 */
const MAX_RECENT_EVENTS = 100;

/**
 * Creates the simulation store.
 *
 * @example
 * // In a component
 * const { state, start, pause } = useSimulationStore();
 *
 * return (
 *   <div>
 *     <p>Tick: {state?.tick}</p>
 *     <button onClick={start}>Start</button>
 *     <button onClick={pause}>Pause</button>
 *   </div>
 * );
 */
export const useSimulationStore = create<SimulationStoreState>()(
  persist(
    immer((set, get) => ({
      // Initial state
      engine: null,
      state: null,
      metricsHistory: [],
      recentEvents: [],
      ui: { ...defaultUIState },
      isInitializing: false,
      error: null,

      /**
       * Initializes a new simulation with the given config.
       */
      initializeSimulation: async (config?: SimulationConfig) => {
        set((state) => {
          state.isInitializing = true;
          state.error = null;
        });

        try {
          const simConfig = config || getBasePreset();
          const engine = new SimulationEngine(simConfig);

          // Set up state update callback
          engine.onStateUpdate((newState) => {
            set((storeState) => {
              storeState.state = newState;

              // Add to metrics history
              storeState.metricsHistory.push({
                tick: newState.tick,
                metrics: newState.metrics,
              });

              // Trim history if needed
              if (storeState.metricsHistory.length > MAX_METRICS_HISTORY) {
                storeState.metricsHistory = storeState.metricsHistory.slice(
                  -MAX_METRICS_HISTORY
                );
              }

              // Update recent events
              const events = engine.eventBus.getRecentEvents(MAX_RECENT_EVENTS);
              storeState.recentEvents = events;
            });
          });

          // Initialize the engine
          await engine.initialize();

          // Get initial state
          const initialState = engine.getState();

          set((state) => {
            state.engine = engine as any; // Cast to avoid immer issues
            state.state = initialState;
            state.metricsHistory = [
              { tick: 0, metrics: initialState.metrics },
            ];
            state.recentEvents = [];
            state.isInitializing = false;
          });
        } catch (error) {
          set((state) => {
            state.error = error instanceof Error ? error.message : 'Failed to initialize simulation';
            state.isInitializing = false;
          });
        }
      },

      /**
       * Starts the simulation.
       */
      start: () => {
        const { engine } = get();
        if (engine) {
          engine.start();
          set((state) => {
            if (state.state) {
              state.state.isRunning = true;
              state.state.isPaused = false;
            }
          });
        }
      },

      /**
       * Pauses the simulation.
       */
      pause: () => {
        const { engine } = get();
        if (engine) {
          engine.pause();
          set((state) => {
            if (state.state) {
              state.state.isPaused = true;
            }
          });
        }
      },

      /**
       * Resumes a paused simulation.
       */
      resume: () => {
        const { engine } = get();
        if (engine) {
          engine.resume();
          set((state) => {
            if (state.state) {
              state.state.isPaused = false;
            }
          });
        }
      },

      /**
       * Stops the simulation.
       */
      stop: () => {
        const { engine } = get();
        if (engine) {
          engine.stop();
          set((state) => {
            if (state.state) {
              state.state.isRunning = false;
              state.state.isPaused = false;
            }
          });
        }
      },

      /**
       * Advances the simulation by one tick.
       */
      step: () => {
        const { engine } = get();
        if (engine && !engine.isRunning()) {
          const newState = engine.tick();
          set((state) => {
            state.state = newState;
            state.metricsHistory.push({
              tick: newState.tick,
              metrics: newState.metrics,
            });
            if (state.metricsHistory.length > MAX_METRICS_HISTORY) {
              state.metricsHistory = state.metricsHistory.slice(-MAX_METRICS_HISTORY);
            }
          });
        }
      },

      /**
       * Sets the simulation speed.
       */
      setSpeed: (speed: number) => {
        const { engine } = get();
        if (engine) {
          engine.setSpeed(speed);
          set((state) => {
            if (state.state) {
              state.state.speed = speed;
            }
          });
        }
      },

      /**
       * Resets the simulation.
       */
      reset: () => {
        const { engine } = get();
        if (engine) {
          engine.reset();
          set((state) => {
            state.state = null;
            state.metricsHistory = [];
            state.recentEvents = [];
          });
        }
      },

      // UI Actions

      /**
       * Selects an entity for detail view.
       */
      selectEntity: (id: EntityId | null) => {
        set((state) => {
          state.ui.selectedEntityId = id;
        });
      },

      /**
       * Sets the current view mode.
       */
      setViewMode: (mode: ViewMode) => {
        set((state) => {
          state.ui.viewMode = mode;
        });
      },

      /**
       * Updates the entity filter.
       */
      setEntityFilter: (filter: Partial<EntityFilter>) => {
        set((state) => {
          state.ui.entityFilter = { ...state.ui.entityFilter, ...filter };
        });
      },

      /**
       * Toggles the sidebar collapsed state.
       */
      toggleSidebar: () => {
        set((state) => {
          state.ui.sidebarCollapsed = !state.ui.sidebarCollapsed;
        });
      },

      /**
       * Sets the chart time range.
       */
      setChartTimeRange: (ticks: number) => {
        set((state) => {
          state.ui.chartTimeRange = ticks;
        });
      },

      // Visual Mode Actions

      /**
       * Toggles between visual mode and dashboard mode.
       * In visual mode, the dashboard fades out and the grid becomes interactive.
       */
      toggleVisualMode: () => {
        set((state) => {
          state.ui.isVisualModeActive = !state.ui.isVisualModeActive;
          // Clear hovered entity when switching modes
          state.ui.hoveredEntityId = null;
        });
      },

      /**
       * Updates the grid viewport (pan/zoom state).
       * Accepts partial updates to allow updating just x, y, or scale.
       */
      setGridViewport: (viewport: Partial<GridViewport>) => {
        set((state) => {
          state.ui.gridViewport = { ...state.ui.gridViewport, ...viewport };
        });
      },

      /**
       * Sets the currently hovered entity in visual mode.
       * Used for tooltip display.
       */
      setHoveredEntity: (id: EntityId | null) => {
        set((state) => {
          state.ui.hoveredEntityId = id;
        });
      },

      // Persistence Actions

      /**
       * Saves current state to localStorage.
       */
      saveToLocalStorage: () => {
        const { engine, state, metricsHistory } = get();
        if (!engine || !state) return;

        const saveData = {
          config: state.config,
          tick: state.tick,
          entities: state.entities,
          metricsHistory: metricsHistory.slice(-100), // Last 100 points
          savedAt: Date.now(),
        };

        localStorage.setItem('econos-simulation', JSON.stringify(saveData));
      },

      /**
       * Loads state from localStorage.
       */
      loadFromLocalStorage: () => {
        try {
          const saved = localStorage.getItem('econos-simulation');
          if (!saved) return false;

          const saveData = JSON.parse(saved);
          // Would need to restore engine state here
          // For now, just return true if data exists
          return true;
        } catch {
          return false;
        }
      },

      /**
       * Clears saved state.
       */
      clearSavedState: () => {
        localStorage.removeItem('econos-simulation');
      },

      // Getters

      /**
       * Gets an entity by ID.
       */
      getEntity: (id: EntityId) => {
        const { state } = get();
        return state?.entities.find((e) => e.id === id);
      },

      /**
       * Gets current metrics.
       */
      getMetrics: () => {
        const { state } = get();
        return state?.metrics || null;
      },

      /**
       * Gets entities filtered by current filter settings.
       */
      getFilteredEntities: () => {
        const { state, ui } = get();
        if (!state) return [];

        let entities = [...state.entities];
        const { entityFilter } = ui;

        // Filter by types
        if (entityFilter.types && entityFilter.types.length > 0) {
          entities = entities.filter((e) =>
            entityFilter.types!.includes(e.type)
          );
        }

        // Filter by search query
        if (entityFilter.searchQuery) {
          const query = entityFilter.searchQuery.toLowerCase();
          entities = entities.filter((e) =>
            e.id.toLowerCase().includes(query) ||
            e.type.toLowerCase().includes(query)
          );
        }

        // Sort
        if (entityFilter.sortBy) {
          entities.sort((a, b) => {
            let aVal: any, bVal: any;

            switch (entityFilter.sortBy) {
              case 'id':
                aVal = a.id;
                bVal = b.id;
                break;
              case 'type':
                aVal = a.type;
                bVal = b.type;
                break;
              case 'wealth':
                aVal = (a.components.WALLET as any)?.balance || 0;
                bVal = (b.components.WALLET as any)?.balance || 0;
                break;
              case 'age':
                aVal = a.createdAt;
                bVal = b.createdAt;
                break;
              default:
                return 0;
            }

            const direction = entityFilter.sortDirection === 'desc' ? -1 : 1;
            if (aVal < bVal) return -1 * direction;
            if (aVal > bVal) return 1 * direction;
            return 0;
          });
        }

        return entities;
      },
    })),
    {
      name: 'econos-store',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        // Only persist UI state, not the engine
        ui: state.ui,
      }),
    }
  )
);

/**
 * Selector for getting just the simulation state.
 */
export const selectSimulationState = (state: SimulationStoreState) => state.state;

/**
 * Selector for getting metrics history.
 */
export const selectMetricsHistory = (state: SimulationStoreState) => state.metricsHistory;

/**
 * Selector for getting UI state.
 */
export const selectUI = (state: SimulationStoreState) => state.ui;

/**
 * Selector for checking if simulation is running.
 */
export const selectIsRunning = (state: SimulationStoreState) =>
  state.state?.isRunning ?? false;

/**
 * Selector for getting current tick.
 */
export const selectCurrentTick = (state: SimulationStoreState) =>
  state.state?.tick ?? 0;

/**
 * Selector for getting population count.
 */
export const selectPopulation = (state: SimulationStoreState) =>
  state.state?.metrics.population ?? 0;

/**
 * Selector for getting money supply.
 */
export const selectMoneySupply = (state: SimulationStoreState) =>
  state.state?.metrics.moneySupply ?? 0;

/**
 * Selector for checking if visual mode is active.
 */
export const selectIsVisualModeActive = (state: SimulationStoreState) =>
  state.ui.isVisualModeActive;

/**
 * Selector for getting grid viewport state.
 */
export const selectGridViewport = (state: SimulationStoreState) =>
  state.ui.gridViewport;

/**
 * Selector for getting hovered entity ID in visual mode.
 */
export const selectHoveredEntityId = (state: SimulationStoreState) =>
  state.ui.hoveredEntityId;

/**
 * Type for trade info returned by the selector.
 */
export interface TradeInfo {
  tick: number;
  type: 'buy' | 'sell';
}

/**
 * Selector for getting recently traded participants from FOOD_TRADE events.
 * Returns a plain object of participant IDs to their trade type (buy/sell).
 * Only includes trades from the last 3 ticks for visual indicator persistence.
 *
 * Note: Returns a plain object instead of Map to avoid infinite re-render loops
 * caused by Zustand creating new Map references on each call.
 */
export const selectRecentlyTradedParticipants = (state: SimulationStoreState): Record<EntityId, TradeInfo> => {
  const currentTick = state.state?.tick ?? 0;
  const tradeMap: Record<EntityId, TradeInfo> = {};

  // Filter for FOOD_TRADE events in the last 3 ticks
  for (const event of state.recentEvents) {
    if (event.type === 'FOOD_TRADE' && currentTick - event.tick <= 3) {
      // Seller (source) is selling
      if (event.sourceEntityId) {
        tradeMap[event.sourceEntityId] = { tick: event.tick, type: 'sell' };
      }
      // Buyer (target) is buying
      if (event.targetEntityId) {
        tradeMap[event.targetEntityId] = { tick: event.tick, type: 'buy' };
      }
    }
  }

  return tradeMap;
};

// Export the GridViewport type for use in other components
export type { GridViewport };
