/**
 * StatsCard Component
 *
 * Displays a single statistic in a Bloomberg-style card.
 * Features:
 * - Large, prominent value
 * - Label with uppercase styling
 * - Optional change indicator (up/down)
 * - Optional sparkline
 */

import { ReactNode } from 'react';
import { GlassCard } from './GlassPanel';

/**
 * StatsCard props interface.
 */
interface StatsCardProps {
  /** The stat label */
  label: string;
  /** The main value to display */
  value: string | number;
  /** Previous value for calculating change */
  previousValue?: number;
  /** Change amount (if not calculating from previousValue) */
  change?: number;
  /** Change as percentage */
  changePercent?: number;
  /** Format for the value: number, currency, or percent */
  format?: 'number' | 'currency' | 'percent';
  /** Optional icon */
  icon?: ReactNode;
  /** Sparkline data points */
  sparklineData?: number[];
  /** Additional className */
  className?: string;
}

/**
 * Formats a number based on the specified format.
 */
function formatValue(value: string | number, format: 'number' | 'currency' | 'percent'): string {
  if (typeof value === 'string') return value;

  switch (format) {
    case 'currency':
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }).format(value);
    case 'percent':
      return `${(value * 100).toFixed(1)}%`;
    case 'number':
    default:
      return new Intl.NumberFormat('en-US', {
        maximumFractionDigits: 0,
      }).format(value);
  }
}

/**
 * Determines the color class based on value change.
 */
function getChangeColor(change: number): string {
  if (change > 0) return 'text-emerald-400';
  if (change < 0) return 'text-red-400';
  return 'text-gray-400';
}

/**
 * Gets the arrow indicator for change.
 */
function getChangeArrow(change: number): string {
  if (change > 0) return '↑';
  if (change < 0) return '↓';
  return '→';
}

/**
 * Simple sparkline SVG component.
 */
function Sparkline({ data, positive }: { data: number[]; positive: boolean }) {
  if (data.length < 2) return null;

  const width = 80;
  const height = 24;
  const padding = 2;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  const points = data
    .map((value, index) => {
      const x = padding + (index / (data.length - 1)) * (width - 2 * padding);
      const y = height - padding - ((value - min) / range) * (height - 2 * padding);
      return `${x},${y}`;
    })
    .join(' ');

  const color = positive ? '#10b981' : '#ef4444';

  return (
    <svg width={width} height={height} className="opacity-60">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

/**
 * StatsCard - Bloomberg-style statistic display.
 *
 * @example
 * <StatsCard
 *   label="Population"
 *   value={1234567}
 *   change={0.05}
 *   format="number"
 * />
 */
export function StatsCard({
  label,
  value,
  previousValue,
  change,
  changePercent,
  format = 'number',
  icon,
  sparklineData,
  className = '',
}: StatsCardProps) {
  // Calculate change if not provided
  const actualChange = change ?? (previousValue ? (Number(value) - previousValue) : 0);
  const actualChangePercent = changePercent ?? (previousValue && previousValue !== 0
    ? ((Number(value) - previousValue) / previousValue)
    : 0);

  const isPositive = actualChange >= 0;

  return (
    <GlassCard className={className}>
      <div className="flex items-start justify-between">
        {/* Label and value */}
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            {icon && <span className="opacity-60">{icon}</span>}
            <span className="text-[11px] uppercase tracking-wider text-white/50 font-medium">
              {label}
            </span>
          </div>

          <div className="font-mono text-2xl font-bold text-white">
            {formatValue(value, format)}
          </div>

          {/* Change indicator */}
          {(actualChange !== 0 || actualChangePercent !== 0) && (
            <div className={`flex items-center gap-1 mt-1 font-mono text-sm ${getChangeColor(actualChange)}`}>
              <span>{getChangeArrow(actualChange)}</span>
              <span>{Math.abs(actualChange).toLocaleString()}</span>
              {actualChangePercent !== 0 && (
                <span className="text-white/40">
                  ({actualChangePercent >= 0 ? '+' : ''}{(actualChangePercent * 100).toFixed(1)}%)
                </span>
              )}
            </div>
          )}
        </div>

        {/* Sparkline */}
        {sparklineData && sparklineData.length > 0 && (
          <div className="ml-4">
            <Sparkline data={sparklineData} positive={isPositive} />
          </div>
        )}
      </div>
    </GlassCard>
  );
}

export default StatsCard;
