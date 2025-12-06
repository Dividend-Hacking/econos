/**
 * VisualSidebar Component
 *
 * Floating sidebar for visual mode that displays simulation controls
 * and key metrics. Positioned on the right side of the screen.
 *
 * Features:
 * - Play/Pause toggle
 * - Speed controls (0.5x to 10x)
 * - Current tick display
 * - Key simulation metrics summary
 */

'use client';

import { memo } from 'react';
import { Play, Pause } from 'lucide-react';
import { GlassPanel, GlassDivider } from '@/components/ui/GlassPanel';
import type { SimulationMetrics } from '@/types';

/**
 * Available speed options for the simulation.
 */
const SPEED_OPTIONS = [0.5, 1, 2, 5, 10];

/**
 * Props for the VisualSidebar component.
 */
interface VisualSidebarProps {
  /** Whether the simulation is currently running */
  isRunning: boolean;
  /** Whether the simulation is paused */
  isPaused: boolean;
  /** Current playback speed */
  speed: number;
  /** Current simulation tick */
  currentTick: number;
  /** Current simulation metrics */
  metrics: SimulationMetrics | null;
  /** Handler to start simulation */
  onStart: () => void;
  /** Handler to pause simulation */
  onPause: () => void;
  /** Handler to resume simulation */
  onResume: () => void;
  /** Handler to change speed */
  onSetSpeed: (speed: number) => void;
}

/**
 * Formats a number as compact currency (e.g., $1.2M, $500K).
 */
function formatCurrency(value: number): string {
  if (value >= 1000000) {
    return `$${(value / 1000000).toFixed(1)}M`;
  } else if (value >= 1000) {
    return `$${(value / 1000).toFixed(0)}K`;
  }
  return `$${value.toFixed(0)}`;
}

/**
 * Formats a percentage value.
 */
function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

/**
 * VisualSidebar - Floating control panel for visual mode.
 */
export const VisualSidebar = memo(function VisualSidebar({
  isRunning,
  isPaused,
  speed,
  currentTick,
  metrics,
  onStart,
  onPause,
  onResume,
  onSetSpeed,
}: VisualSidebarProps) {
  // Determine if simulation is actively running (not paused)
  const isActive = isRunning && !isPaused;

  // Handle play/pause toggle
  const handlePlayPause = () => {
    if (!isRunning) {
      onStart();
    } else if (isPaused) {
      onResume();
    } else {
      onPause();
    }
  };

  return (
    <div className="absolute top-4 right-4 z-50 w-52">
      <GlassPanel intensity="heavy" padding="sm">
        {/* Header */}
        <div className="text-[10px] uppercase tracking-wider text-white/40 font-semibold mb-3">
          Simulation
        </div>

        {/* Play/Pause and Tick */}
        <div className="flex items-center gap-2 mb-3">
          {/* Play/Pause button */}
          <button
            onClick={handlePlayPause}
            className={`flex items-center justify-center w-8 h-8 rounded-lg transition-colors ${
              isActive
                ? 'bg-amber-500 hover:bg-amber-400 text-black'
                : 'bg-emerald-500 hover:bg-emerald-400 text-black'
            }`}
            title={isActive ? 'Pause' : 'Play'}
          >
            {isActive ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4 ml-0.5" />
            )}
          </button>

          {/* Status and tick */}
          <div className="flex-1">
            <div className={`text-xs font-medium ${isActive ? 'text-amber-400' : 'text-emerald-400'}`}>
              {isActive ? 'RUNNING' : isPaused ? 'PAUSED' : 'STOPPED'}
            </div>
            <div className="text-[10px] text-white/40 font-mono">
              Tick: {currentTick.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Speed controls */}
        <div className="mb-3">
          <div className="text-[10px] text-white/40 mb-1.5">Speed</div>
          <div className="flex gap-1">
            {SPEED_OPTIONS.map((s) => (
              <button
                key={s}
                onClick={() => onSetSpeed(s)}
                className={`flex-1 py-1 text-[10px] font-mono rounded transition-colors ${
                  speed === s
                    ? 'bg-white/20 text-white'
                    : 'bg-white/5 text-white/50 hover:bg-white/10 hover:text-white/70'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>

        <GlassDivider className="my-3" />

        {/* Metrics section */}
        <div className="text-[10px] uppercase tracking-wider text-white/40 font-semibold mb-2">
          Metrics
        </div>

        {metrics ? (
          <div className="space-y-1.5">
            {/* Population */}
            <div className="flex justify-between text-xs">
              <span className="text-white/50">Population</span>
              <span className="text-white font-mono">{metrics.population}</span>
            </div>

            {/* Employment */}
            <div className="flex justify-between text-xs">
              <span className="text-white/50">Employment</span>
              <span className="text-emerald-400 font-mono">
                {formatPercent(metrics.employmentRate)}
              </span>
            </div>

            {/* Money Supply */}
            <div className="flex justify-between text-xs">
              <span className="text-white/50">Money Supply</span>
              <span className="text-cyan-400 font-mono">
                {formatCurrency(metrics.moneySupply)}
              </span>
            </div>

            {/* Treasury */}
            <div className="flex justify-between text-xs">
              <span className="text-white/50">Treasury</span>
              <span className="text-purple-400 font-mono">
                {formatCurrency(metrics.treasury)}
              </span>
            </div>

            {/* Gini Coefficient */}
            <div className="flex justify-between text-xs">
              <span className="text-white/50">Gini</span>
              <span className={`font-mono ${metrics.giniCoefficient < 0.4 ? 'text-emerald-400' : 'text-amber-400'}`}>
                {metrics.giniCoefficient.toFixed(3)}
              </span>
            </div>

            {/* Food Metrics */}
            <div className="flex justify-between text-xs">
              <span className="text-white/50">Total Food</span>
              <span className="text-orange-400 font-mono">
                {metrics.totalFood.toLocaleString()}
              </span>
            </div>

            <div className="flex justify-between text-xs">
              <span className="text-white/50">Avg Food/Person</span>
              <span className="text-orange-400 font-mono">
                {metrics.avgFoodPerPerson.toFixed(1)}
              </span>
            </div>

            <div className="flex justify-between text-xs">
              <span className="text-white/50">Starving</span>
              <span className={`font-mono ${metrics.starvingCount > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                {metrics.starvingCount}
              </span>
            </div>

            {/* Resource metrics for shelter construction monitoring */}
            <GlassDivider className="my-2" />

            <div className="flex justify-between text-xs">
              <span className="text-white/50">Stone</span>
              <span className={`font-mono ${metrics.totalStone >= 50 ? 'text-emerald-400' : 'text-amber-400'}`}>
                {metrics.totalStone}
              </span>
            </div>

            <div className="flex justify-between text-xs">
              <span className="text-white/50">Iron</span>
              <span className={`font-mono ${metrics.totalIron >= 25 ? 'text-emerald-400' : 'text-amber-400'}`}>
                {metrics.totalIron}
              </span>
            </div>

            <div className="flex justify-between text-xs">
              <span className="text-white/50">Copper</span>
              <span className="text-orange-300 font-mono">
                {metrics.totalCopper}
              </span>
            </div>

            <div className="flex justify-between text-xs">
              <span className="text-white/50">Gold</span>
              <span className="text-yellow-400 font-mono">
                {metrics.totalGold}
              </span>
            </div>

            <div className="flex justify-between text-xs">
              <span className="text-white/50">Tungsten</span>
              <span className="text-slate-300 font-mono">
                {metrics.totalTungsten}
              </span>
            </div>

            {/* Crafted Assets */}
            <GlassDivider className="my-2" />

            <div className="flex justify-between text-xs">
              <span className="text-white/50">Mining Assets</span>
              <span className="text-blue-400 font-mono">
                {metrics.totalMiningAssets}
              </span>
            </div>

            <div className="flex justify-between text-xs">
              <span className="text-white/50">Farming Assets</span>
              <span className="text-green-400 font-mono">
                {metrics.totalFarmingAssets}
              </span>
            </div>

            <div className="flex justify-between text-xs">
              <span className="text-white/50">Weapons</span>
              <span className="text-red-400 font-mono">
                {metrics.totalWeaponAssets}
              </span>
            </div>

            {/* Shelter metrics */}
            <GlassDivider className="my-2" />

            <div className="flex justify-between text-xs">
              <span className="text-white/50">Shelters</span>
              <span className="text-cyan-400 font-mono">
                {metrics.sheltersOperational}
                {metrics.sheltersUnderConstruction > 0 && (
                  <span className="text-amber-400"> (+{metrics.sheltersUnderConstruction})</span>
                )}
              </span>
            </div>

            <div className="flex justify-between text-xs">
              <span className="text-white/50">Shelter Cap</span>
              <span className={`font-mono ${metrics.shelterCapacity >= metrics.population ? 'text-emerald-400' : 'text-amber-400'}`}>
                {metrics.shelterCapacity}/{metrics.population}
              </span>
            </div>

            {/* Enemy metrics */}
            <GlassDivider className="my-2" />

            <div className="flex justify-between text-xs">
              <span className="text-white/50">Enemies</span>
              <span className={`font-mono ${metrics.enemyCount > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                {metrics.enemyCount}
              </span>
            </div>

            <div className="flex justify-between text-xs">
              <span className="text-white/50">Deaths (Enemy)</span>
              <span className={`font-mono ${metrics.deathsByEnemies > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                {metrics.deathsByEnemies}
              </span>
            </div>
          </div>
        ) : (
          <div className="text-xs text-white/30 text-center py-2">
            No data available
          </div>
        )}
      </GlassPanel>
    </div>
  );
});

export default VisualSidebar;
