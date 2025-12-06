/**
 * ControlPanel Component
 *
 * Simulation control interface with play/pause/step controls.
 * Bloomberg-style control bar for managing simulation execution.
 */

'use client';

import { Play, Pause, SkipForward, RotateCcw, FastForward, Rewind } from 'lucide-react';

/**
 * ControlPanel props interface.
 */
interface ControlPanelProps {
  /** Whether simulation is currently running */
  isRunning: boolean;
  /** Whether simulation is paused */
  isPaused: boolean;
  /** Current playback speed */
  speed: number;
  /** Current tick number */
  currentTick: number;
  /** Start simulation callback */
  onStart: () => void;
  /** Pause simulation callback */
  onPause: () => void;
  /** Resume simulation callback */
  onResume: () => void;
  /** Stop simulation callback */
  onStop: () => void;
  /** Step simulation callback */
  onStep: () => void;
  /** Set speed callback */
  onSetSpeed: (speed: number) => void;
  /** Reset simulation callback */
  onReset: () => void;
  /** Additional className */
  className?: string;
}

/**
 * Speed options for the simulation.
 */
const SPEED_OPTIONS = [0.5, 1, 2, 5, 10];

/**
 * ControlPanel - Simulation control interface.
 *
 * @example
 * <ControlPanel
 *   isRunning={isRunning}
 *   isPaused={isPaused}
 *   speed={speed}
 *   currentTick={tick}
 *   onStart={handleStart}
 *   onPause={handlePause}
 *   onResume={handleResume}
 *   onStop={handleStop}
 *   onStep={handleStep}
 *   onSetSpeed={handleSetSpeed}
 *   onReset={handleReset}
 * />
 */
export function ControlPanel({
  isRunning,
  isPaused,
  speed,
  currentTick,
  onStart,
  onPause,
  onResume,
  onStop,
  onStep,
  onSetSpeed,
  onReset,
  className = '',
}: ControlPanelProps) {
  const handlePlayPause = () => {
    if (!isRunning) {
      onStart();
    } else if (isPaused) {
      onResume();
    } else {
      onPause();
    }
  };

  const decreaseSpeed = () => {
    const currentIndex = SPEED_OPTIONS.indexOf(speed);
    if (currentIndex > 0) {
      onSetSpeed(SPEED_OPTIONS[currentIndex - 1]);
    }
  };

  const increaseSpeed = () => {
    const currentIndex = SPEED_OPTIONS.indexOf(speed);
    if (currentIndex < SPEED_OPTIONS.length - 1) {
      onSetSpeed(SPEED_OPTIONS[currentIndex + 1]);
    }
  };

  return (
    <div className={`flex items-center gap-4 p-3 bg-black/30 rounded-xl ${className}`}>
      {/* Play/Pause button */}
      <button
        onClick={handlePlayPause}
        className={`flex items-center justify-center w-10 h-10 rounded-lg transition-all ${
          isRunning && !isPaused
            ? 'bg-amber-500 hover:bg-amber-400 text-black'
            : 'bg-emerald-500 hover:bg-emerald-400 text-white'
        }`}
        title={isRunning && !isPaused ? 'Pause' : 'Play'}
      >
        {isRunning && !isPaused ? (
          <Pause className="w-5 h-5" />
        ) : (
          <Play className="w-5 h-5" />
        )}
      </button>

      {/* Step button */}
      <button
        onClick={onStep}
        disabled={isRunning && !isPaused}
        className="flex items-center justify-center w-10 h-10 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
        title="Step Forward"
      >
        <SkipForward className="w-5 h-5" />
      </button>

      {/* Divider */}
      <div className="w-px h-8 bg-white/10" />

      {/* Speed controls */}
      <div className="flex items-center gap-2">
        <button
          onClick={decreaseSpeed}
          disabled={speed === SPEED_OPTIONS[0]}
          className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
          title="Slower"
        >
          <Rewind className="w-4 h-4" />
        </button>

        <div className="font-mono text-sm text-white/60 w-12 text-center">
          {speed}x
        </div>

        <button
          onClick={increaseSpeed}
          disabled={speed === SPEED_OPTIONS[SPEED_OPTIONS.length - 1]}
          className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
          title="Faster"
        >
          <FastForward className="w-4 h-4" />
        </button>
      </div>

      {/* Divider */}
      <div className="w-px h-8 bg-white/10" />

      {/* Reset button */}
      <button
        onClick={onReset}
        className="flex items-center justify-center w-10 h-10 rounded-lg bg-white/10 hover:bg-red-500/30 text-white/80 hover:text-red-400 transition-all"
        title="Reset Simulation"
      >
        <RotateCcw className="w-5 h-5" />
      </button>

      {/* Tick counter */}
      <div className="ml-auto flex items-center gap-2">
        <span className="text-xs text-white/40 uppercase tracking-wider">Tick</span>
        <span className="font-mono text-lg font-bold text-white">
          {currentTick.toLocaleString()}
        </span>
      </div>
    </div>
  );
}

export default ControlPanel;
