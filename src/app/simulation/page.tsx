/**
 * Simulation Dashboard Page
 *
 * Main simulation interface with real-time metrics,
 * controls, and entity exploration. Includes visual mode
 * with a pannable/zoomable grid visualization.
 */

'use client';

import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { MetricsPanel } from '@/components/dashboard/MetricsPanel';
import { EventLog } from '@/components/dashboard/EventLog';
import { VisualGrid } from '@/components/visual/VisualGrid';
import { useSimulationStore, selectIsVisualModeActive } from '@/lib/state/SimulationStore';
import type { TickerItem } from '@/components/ui/Ticker';

/**
 * Generates ticker items from simulation state.
 */
function generateTickerItems(state: any): TickerItem[] {
  if (!state?.metrics) return [];

  const metrics = state.metrics;

  return [
    {
      label: 'Population',
      value: metrics.population,
      change: 0,
      isPositive: true,
    },
    {
      label: 'Money Supply',
      value: `$${(metrics.moneySupply / 1000000).toFixed(2)}M`,
      change: 0,
      isPositive: true,
    },
    {
      label: 'Employment',
      value: `${(metrics.employmentRate * 100).toFixed(1)}%`,
      isPositive: metrics.employmentRate > 0.9,
    },
    {
      label: 'Treasury',
      value: `$${metrics.treasury.toLocaleString()}`,
      isPositive: true,
    },
    {
      label: 'Avg Wealth',
      value: `$${metrics.averageWealth.toFixed(0)}`,
      isPositive: true,
    },
    {
      label: 'Gini',
      value: metrics.giniCoefficient.toFixed(3),
      isPositive: metrics.giniCoefficient < 0.4,
    },
    {
      label: 'Tick',
      value: state.tick,
    },
  ];
}

/**
 * Entity list sidebar component.
 */
function EntitySidebar({ entities }: { entities: any[] }) {
  // Group entities by type
  const grouped = entities.reduce((acc, entity) => {
    const type = entity.type;
    if (!acc[type]) acc[type] = [];
    acc[type].push(entity);
    return acc;
  }, {} as Record<string, any[]>);

  const typeLabels: Record<string, string> = {
    PARTICIPANT: 'Participants',
    GOVERNMENT: 'Government',
    CENTRAL_BANK: 'Central Bank',
    BANKING_SYSTEM: 'Banking',
    ASSET: 'Assets',
    MINERAL_RESOURCE: 'Minerals',
    GROWN_RESOURCE: 'Grown',
    REFINED_RESOURCE: 'Refined',
    MANUFACTURED_RESOURCE: 'Manufactured',
  };

  return (
    <div className="p-4 space-y-4">
      <h3 className="text-[10px] uppercase tracking-wider text-white/40 font-semibold">
        Entities
      </h3>

      {Object.entries(grouped).map(([type, items]) => (
        <div key={type}>
          <div className="flex items-center justify-between text-xs text-white/60 mb-2">
            <span>{typeLabels[type] || type}</span>
            <span className="font-mono">{items.length}</span>
          </div>

          {/* Show first few entities for non-participant types */}
          {type !== 'PARTICIPANT' && (
            <div className="space-y-1">
              {items.slice(0, 3).map((entity) => (
                <div
                  key={entity.id}
                  className="text-xs p-2 bg-white/5 rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  <div className="font-medium text-white/80 truncate">
                    {entity.id.split('_').slice(1).join('_').slice(0, 8)}...
                  </div>
                  {entity.components.WALLET && (
                    <div className="text-white/40 font-mono">
                      ${entity.components.WALLET.balance?.toFixed(0) || 0}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * Simulation page component.
 */
export default function SimulationPage() {
  const [viewMode, setViewMode] = useState('dashboard');

  // Zustand store - core simulation state and actions
  const {
    state,
    metricsHistory,
    recentEvents,
    isInitializing,
    error,
    initializeSimulation,
    start,
    pause,
    resume,
    stop,
    step,
    setSpeed,
    reset,
    toggleVisualMode,
  } = useSimulationStore();

  // Visual mode state (separate selector for performance)
  const isVisualModeActive = useSimulationStore(selectIsVisualModeActive);

  // Initialize simulation on mount
  useEffect(() => {
    if (!state && !isInitializing) {
      initializeSimulation();
    }
  }, [state, isInitializing, initializeSimulation]);

  // Handle reset
  const handleReset = () => {
    reset();
    initializeSimulation();
  };

  // Loading state
  if (isInitializing) {
    return (
      <div className="min-h-screen bg-[#0a0a1a] flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-purple-500/30 border-t-purple-500 rounded-full animate-spin mb-4 mx-auto" />
          <p className="text-white/60">Initializing simulation...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="min-h-screen bg-[#0a0a1a] flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-400 mb-4">{error}</p>
          <button
            onClick={() => initializeSimulation()}
            className="px-4 py-2 bg-purple-500 rounded-lg hover:bg-purple-400"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#0a0a1a]">
      {/* Visual Grid - always renders behind the dashboard */}
      <VisualGrid
        entities={state?.entities || []}
        metrics={state?.metrics || null}
        isRunning={state?.isRunning || false}
        isPaused={state?.isPaused || false}
        speed={state?.speed || 1}
        currentTick={state?.tick || 0}
        onStart={start}
        onPause={pause}
        onResume={resume}
        onSetSpeed={setSpeed}
      />

      {/* Dashboard Layout - fades out when visual mode is active */}
      <DashboardLayout
        tickerItems={generateTickerItems(state)}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        isRunning={state?.isRunning || false}
        isPaused={state?.isPaused || false}
        speed={state?.speed || 1}
        currentTick={state?.tick || 0}
        onStart={start}
        onPause={pause}
        onResume={resume}
        onStop={stop}
        onStep={step}
        onSetSpeed={setSpeed}
        onReset={handleReset}
        eventLog={<EventLog events={recentEvents} maxEvents={30} />}
        sidebar={<EntitySidebar entities={state?.entities || []} />}
        isVisualModeActive={isVisualModeActive}
        onToggleVisualMode={toggleVisualMode}
      >
        <MetricsPanel metrics={state?.metrics || null} history={metricsHistory} />
      </DashboardLayout>
    </div>
  );
}
