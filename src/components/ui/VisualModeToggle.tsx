/**
 * VisualModeToggle Component
 *
 * A toggle button that switches between Dashboard and Visual (Grid) modes.
 * Uses glassmorphism styling to match the app aesthetic.
 * Shows different icons based on the current mode.
 */

'use client';

import { LayoutDashboard, Grid3X3 } from 'lucide-react';

/**
 * Props for the VisualModeToggle component.
 */
interface VisualModeToggleProps {
  /** Whether visual mode is currently active */
  isVisualMode: boolean;
  /** Callback when the mode is toggled */
  onToggle: () => void;
}

/**
 * VisualModeToggle - Toggle button for switching between dashboard and visual mode.
 *
 * When in dashboard mode, shows a grid icon to switch to visual mode.
 * When in visual mode, shows a dashboard icon to switch back.
 */
export function VisualModeToggle({ isVisualMode, onToggle }: VisualModeToggleProps) {
  return (
    <div className="flex gap-1 mt-3">
      {/* Dashboard button - active when NOT in visual mode */}
      <button
        onClick={() => isVisualMode && onToggle()}
        className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs transition-all ${
          !isVisualMode
            ? 'bg-white/15 text-white'
            : 'text-white/40 hover:bg-white/5 hover:text-white/60'
        }`}
        title="Dashboard Mode"
      >
        <LayoutDashboard className="w-3.5 h-3.5" />
        <span>Dashboard</span>
      </button>

      {/* Visual/Grid button - active when IN visual mode */}
      <button
        onClick={() => !isVisualMode && onToggle()}
        className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs transition-all ${
          isVisualMode
            ? 'bg-white/15 text-white'
            : 'text-white/40 hover:bg-white/5 hover:text-white/60'
        }`}
        title="Visual Mode"
      >
        <Grid3X3 className="w-3.5 h-3.5" />
        <span>Visual</span>
      </button>
    </div>
  );
}

export default VisualModeToggle;
