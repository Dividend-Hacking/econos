/**
 * DashboardLayout Component
 *
 * Main simulation dashboard with Bloomberg-style grid layout.
 * Combines glassmorphism aesthetic with data-dense displays.
 *
 * Layout:
 * - Top: Ticker bar with key metrics
 * - Left sidebar: Navigation and controls
 * - Center: Main visualization area
 * - Right sidebar: Entity explorer
 * - Bottom: Event log
 */

'use client';

import { ReactNode } from 'react';
import { Ticker, TickerItem } from '@/components/ui/Ticker';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { ControlPanel } from '@/components/ui/ControlPanel';
import {
  LayoutDashboard,
  Users,
  Building,
  Landmark,
  TrendingUp,
  Settings,
  Package,
} from 'lucide-react';
import { VisualModeToggle } from '@/components/ui/VisualModeToggle';

/**
 * DashboardLayout props interface.
 */
interface DashboardLayoutProps {
  /** Main content area */
  children: ReactNode;
  /** Ticker data */
  tickerItems?: TickerItem[];
  /** Current view mode */
  viewMode?: string;
  /** View mode change handler */
  onViewModeChange?: (mode: string) => void;
  /** Whether simulation is running */
  isRunning?: boolean;
  /** Whether simulation is paused */
  isPaused?: boolean;
  /** Current playback speed */
  speed?: number;
  /** Current tick */
  currentTick?: number;
  /** Control handlers */
  onStart?: () => void;
  onPause?: () => void;
  onResume?: () => void;
  onStop?: () => void;
  onStep?: () => void;
  onSetSpeed?: (speed: number) => void;
  onReset?: () => void;
  /** Event log content */
  eventLog?: ReactNode;
  /** Right sidebar content */
  sidebar?: ReactNode;
  /** Whether visual mode is active (dashboard should fade out) */
  isVisualModeActive?: boolean;
  /** Handler to toggle visual mode */
  onToggleVisualMode?: () => void;
}

/**
 * Navigation items for the sidebar.
 */
const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'population', label: 'Population', icon: Users },
  { id: 'government', label: 'Government', icon: Landmark },
  { id: 'banking', label: 'Banking', icon: Building },
  { id: 'resources', label: 'Resources', icon: Package },
  { id: 'charts', label: 'Charts', icon: TrendingUp },
  { id: 'settings', label: 'Settings', icon: Settings },
];

/**
 * DashboardLayout - Main simulation dashboard layout.
 */
export function DashboardLayout({
  children,
  tickerItems = [],
  viewMode = 'dashboard',
  onViewModeChange,
  isRunning = false,
  isPaused = false,
  speed = 1,
  currentTick = 0,
  onStart = () => {},
  onPause = () => {},
  onResume = () => {},
  onStop = () => {},
  onStep = () => {},
  onSetSpeed = () => {},
  onReset = () => {},
  eventLog,
  sidebar,
  isVisualModeActive = false,
  onToggleVisualMode = () => {},
}: DashboardLayoutProps) {
  return (
    <div
      className={`min-h-screen bg-transparent text-white transition-all duration-500 ease-in-out ${
        isVisualModeActive ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Background orbs - only show when dashboard is visible */}
      <div className={`fixed inset-0 z-0 overflow-hidden pointer-events-none transition-opacity duration-500 ${
        isVisualModeActive ? 'opacity-0' : 'opacity-100'
      }`}>
        {/* Purple orb */}
        <div
          className="absolute w-[500px] h-[500px] rounded-full blur-[100px] opacity-40"
          style={{
            background: 'radial-gradient(circle, rgba(139, 92, 246, 0.6) 0%, transparent 70%)',
            top: '-100px',
            left: '-100px',
            animation: 'float 20s ease-in-out infinite',
          }}
        />
        {/* Pink orb */}
        <div
          className="absolute w-[400px] h-[400px] rounded-full blur-[100px] opacity-35"
          style={{
            background: 'radial-gradient(circle, rgba(236, 72, 153, 0.5) 0%, transparent 70%)',
            top: '50px',
            right: '-50px',
            animation: 'float 25s ease-in-out infinite reverse',
          }}
        />
        {/* Blue orb */}
        <div
          className="absolute w-[350px] h-[350px] rounded-full blur-[100px] opacity-35"
          style={{
            background: 'radial-gradient(circle, rgba(59, 130, 246, 0.5) 0%, transparent 70%)',
            bottom: '20%',
            left: '-50px',
            animation: 'float 22s ease-in-out infinite',
          }}
        />
        {/* Cyan orb */}
        <div
          className="absolute w-[450px] h-[450px] rounded-full blur-[100px] opacity-30"
          style={{
            background: 'radial-gradient(circle, rgba(6, 182, 212, 0.5) 0%, transparent 70%)',
            bottom: '-100px',
            right: '-50px',
            animation: 'float 28s ease-in-out infinite reverse',
          }}
        />
      </div>

      {/* Main layout */}
      <div className="relative z-10 flex flex-col h-screen">
        {/* Top ticker bar */}
        {tickerItems.length > 0 && <Ticker items={tickerItems} speed={40} />}

        {/* Main grid */}
        <div className="flex-1 grid grid-cols-12 gap-3 p-3">
          {/* Left sidebar - Navigation */}
          <div className="col-span-2 flex flex-col gap-3">
            {/* Logo/Title with Visual Mode Toggle */}
            <GlassPanel padding="md" className="text-center">
              <h1 className="text-xl font-bold bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
                ECONOS
              </h1>
              <p className="text-[10px] uppercase tracking-widest text-white/40 mt-1">
                Economic Simulation
              </p>
              {/* Visual mode toggle buttons */}
              <VisualModeToggle
                isVisualMode={isVisualModeActive}
                onToggle={onToggleVisualMode}
              />
            </GlassPanel>

            {/* Navigation */}
            <GlassPanel padding="sm" className="flex-1">
              <nav className="flex flex-col gap-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = viewMode === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => onViewModeChange?.(item.id)}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all text-sm ${
                        isActive
                          ? 'bg-white/15 text-white'
                          : 'text-white/60 hover:bg-white/10 hover:text-white/90'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </GlassPanel>

            {/* Control panel */}
            <ControlPanel
              isRunning={isRunning}
              isPaused={isPaused}
              speed={speed}
              currentTick={currentTick}
              onStart={onStart}
              onPause={onPause}
              onResume={onResume}
              onStop={onStop}
              onStep={onStep}
              onSetSpeed={onSetSpeed}
              onReset={onReset}
            />
          </div>

          {/* Center - Main content */}
          <div className="col-span-7 flex flex-col gap-3">
            <GlassPanel className="flex-1 overflow-auto">
              {children}
            </GlassPanel>

            {/* Event log */}
            {eventLog && (
              <GlassPanel padding="sm" className="h-40">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[10px] uppercase tracking-wider text-white/40 font-semibold">
                    Event Log
                  </span>
                </div>
                <div className="overflow-auto h-28">{eventLog}</div>
              </GlassPanel>
            )}
          </div>

          {/* Right sidebar - Entity explorer */}
          <div className="col-span-3">
            <GlassPanel className="h-full overflow-auto">
              {sidebar || (
                <div className="p-4">
                  <h3 className="text-[10px] uppercase tracking-wider text-white/40 font-semibold mb-3">
                    Entity Explorer
                  </h3>
                  <p className="text-white/30 text-sm">Select an entity to view details</p>
                </div>
              )}
            </GlassPanel>
          </div>
        </div>
      </div>

      {/* Animation keyframes */}
      <style jsx global>{`
        @keyframes float {
          0%,
          100% {
            transform: translate(0, 0) scale(1);
          }
          33% {
            transform: translate(30px, -30px) scale(1.05);
          }
          66% {
            transform: translate(-20px, 20px) scale(0.95);
          }
        }
      `}</style>
    </div>
  );
}

export default DashboardLayout;
