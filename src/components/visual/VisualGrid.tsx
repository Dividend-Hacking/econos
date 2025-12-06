/**
 * VisualGrid Component
 *
 * Main container for the visual mode grid visualization.
 * Renders a terminal-style grid background with pan/zoom capability.
 * Always renders at z-index 0 (behind the dashboard).
 *
 * Features:
 * - Terminal-style dark grid background
 * - Pan and zoom via useGridTransform hook
 * - Renders EntityRenderer for all simulation entities
 * - Visible through glassmorphism dashboard
 * - Escape key to exit visual mode
 * - Sidebar with controls and metrics
 */

'use client';

import { useEffect } from 'react';
import { useSimulationStore, selectGridViewport, selectIsVisualModeActive } from '@/lib/state/SimulationStore';
import { useGridTransform } from './useGridTransform';
import { EntityRenderer } from './EntityRenderer';
import { VisualSidebar } from './VisualSidebar';
import type { SerializedEntity, SimulationMetrics } from '@/types';

/**
 * Grid configuration constants.
 */
const GRID_SIZE = 3000; // Total grid size in pixels
const CELL_SIZE = 40; // Size of each grid cell in pixels

/**
 * Props for the VisualGrid component.
 */
interface VisualGridProps {
  /** Entities to render on the grid */
  entities: SerializedEntity[];
  /** Current simulation metrics */
  metrics: SimulationMetrics | null;
  /** Whether simulation is running */
  isRunning: boolean;
  /** Whether simulation is paused */
  isPaused: boolean;
  /** Current playback speed */
  speed: number;
  /** Current tick */
  currentTick: number;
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
 * GridBackground - Renders the terminal-style grid lines.
 * Uses SVG pattern for efficient rendering of repeating grid.
 */
function GridBackground() {
  return (
    <svg
      width={GRID_SIZE}
      height={GRID_SIZE}
      className="absolute inset-0"
      style={{ pointerEvents: 'none' }}
    >
      {/* Define the grid pattern */}
      <defs>
        <pattern
          id="grid-pattern"
          width={CELL_SIZE}
          height={CELL_SIZE}
          patternUnits="userSpaceOnUse"
        >
          {/* Vertical line */}
          <line
            x1={CELL_SIZE}
            y1="0"
            x2={CELL_SIZE}
            y2={CELL_SIZE}
            stroke="rgba(255, 255, 255, 0.03)"
            strokeWidth="1"
          />
          {/* Horizontal line */}
          <line
            x1="0"
            y1={CELL_SIZE}
            x2={CELL_SIZE}
            y2={CELL_SIZE}
            stroke="rgba(255, 255, 255, 0.03)"
            strokeWidth="1"
          />
        </pattern>

        {/* Larger grid pattern for major lines */}
        <pattern
          id="grid-pattern-major"
          width={CELL_SIZE * 5}
          height={CELL_SIZE * 5}
          patternUnits="userSpaceOnUse"
        >
          {/* Vertical major line */}
          <line
            x1={CELL_SIZE * 5}
            y1="0"
            x2={CELL_SIZE * 5}
            y2={CELL_SIZE * 5}
            stroke="rgba(255, 255, 255, 0.06)"
            strokeWidth="1"
          />
          {/* Horizontal major line */}
          <line
            x1="0"
            y1={CELL_SIZE * 5}
            x2={CELL_SIZE * 5}
            y2={CELL_SIZE * 5}
            stroke="rgba(255, 255, 255, 0.06)"
            strokeWidth="1"
          />
        </pattern>
      </defs>

      {/* Background fill */}
      <rect width="100%" height="100%" fill="#0a0a1a" />

      {/* Minor grid lines */}
      <rect width="100%" height="100%" fill="url(#grid-pattern)" />

      {/* Major grid lines */}
      <rect width="100%" height="100%" fill="url(#grid-pattern-major)" />
    </svg>
  );
}

/**
 * VisualGrid - Main visual mode grid container.
 *
 * Renders the pannable/zoomable grid with all simulation entities.
 * Always visible behind the dashboard (z-index 0).
 */
export function VisualGrid({
  entities,
  metrics,
  isRunning,
  isPaused,
  speed,
  currentTick,
  onStart,
  onPause,
  onResume,
  onSetSpeed,
}: VisualGridProps) {
  // Get visual mode state from store
  const isVisualModeActive = useSimulationStore(selectIsVisualModeActive);
  const viewport = useSimulationStore(selectGridViewport);
  const setGridViewport = useSimulationStore((state) => state.setGridViewport);
  const setHoveredEntity = useSimulationStore((state) => state.setHoveredEntity);
  const toggleVisualMode = useSimulationStore((state) => state.toggleVisualMode);

  // Handle Escape key to exit visual mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isVisualModeActive) {
        toggleVisualMode();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isVisualModeActive, toggleVisualMode]);

  // Set up pan/zoom with the custom hook
  const { containerRef, transformStyle, resetTransform } = useGridTransform({
    viewport,
    onViewportChange: setGridViewport,
    enabled: isVisualModeActive, // Only enable when visual mode is active
    minScale: 0.2,
    maxScale: 3.0,
  });

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-0 overflow-hidden"
      style={{
        // Use a darker background when visual mode is active for better contrast
        backgroundColor: isVisualModeActive ? '#050510' : '#0a0a1a',
        cursor: isVisualModeActive ? 'grab' : 'default',
        transition: 'background-color 0.3s ease',
      }}
      onDoubleClick={() => {
        // Reset transform on double-click in visual mode
        if (isVisualModeActive) {
          resetTransform();
        }
      }}
    >
      {/* Transformable content container */}
      <div
        style={{
          ...transformStyle,
          width: GRID_SIZE,
          height: GRID_SIZE,
          position: 'relative',
        }}
      >
        {/* Grid background */}
        <GridBackground />

        {/* Render all entities */}
        <EntityRenderer
          entities={entities}
          gridSize={GRID_SIZE}
          onEntityHover={setHoveredEntity}
          isInteractive={isVisualModeActive}
        />
      </div>

      {/* Visual mode UI elements */}
      {isVisualModeActive && (
        <>
          {/* Sidebar with controls and metrics (right side) */}
          <VisualSidebar
            isRunning={isRunning}
            isPaused={isPaused}
            speed={speed}
            currentTick={currentTick}
            metrics={metrics}
            onStart={onStart}
            onPause={onPause}
            onResume={onResume}
            onSetSpeed={onSetSpeed}
          />

          {/* Zoom indicator (bottom-left, moved from right) */}
          <div className="absolute bottom-4 left-4 px-3 py-1.5 bg-white/5 backdrop-blur-sm rounded-lg text-xs text-white/40 font-mono">
            {((viewport?.scale ?? 1) * 100).toFixed(0)}% | Double-click to reset | ESC to exit
          </div>
        </>
      )}
    </div>
  );
}

export default VisualGrid;
