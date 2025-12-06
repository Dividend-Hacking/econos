/**
 * Ticker Component
 *
 * A scrolling ticker tape for displaying live metrics.
 * Inspired by financial news tickers and Bloomberg Terminal.
 *
 * Features:
 * - Smooth infinite scrolling
 * - Color-coded changes (green/red)
 * - Compact data display
 */

'use client';

import { useEffect, useRef } from 'react';

/**
 * Individual ticker item data.
 */
export interface TickerItem {
  /** Display label */
  label: string;
  /** Current value */
  value: string | number;
  /** Change amount */
  change?: number;
  /** Whether change is positive */
  isPositive?: boolean;
}

/**
 * Ticker props interface.
 */
interface TickerProps {
  /** Array of items to display */
  items: TickerItem[];
  /** Scroll speed in pixels per second */
  speed?: number;
  /** Additional className */
  className?: string;
}

/**
 * Formats a number for ticker display.
 */
function formatTickerValue(value: string | number): string {
  if (typeof value === 'string') return value;
  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

/**
 * Formats change with sign and percentage.
 */
function formatChange(change: number): string {
  const sign = change >= 0 ? '+' : '';
  return `${sign}${change.toFixed(2)}%`;
}

/**
 * Single ticker item component.
 */
function TickerItemDisplay({ item }: { item: TickerItem }) {
  const changeColor = item.isPositive
    ? 'text-emerald-400'
    : item.isPositive === false
    ? 'text-red-400'
    : 'text-gray-400';

  return (
    <div className="inline-flex items-center gap-2 px-6 py-2 font-mono text-xs whitespace-nowrap">
      <span className="text-white/60 font-medium">{item.label}</span>
      <span className="text-white font-semibold">{formatTickerValue(item.value)}</span>
      {item.change !== undefined && (
        <span className={changeColor}>{formatChange(item.change)}</span>
      )}
    </div>
  );
}

/**
 * Ticker - Scrolling ticker tape component.
 *
 * @example
 * <Ticker
 *   items={[
 *     { label: 'GDP', value: 1234567, change: 2.5, isPositive: true },
 *     { label: 'Inflation', value: 0.03, change: -0.1, isPositive: false },
 *   ]}
 * />
 */
export function Ticker({ items, speed = 50, className = '' }: TickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const content = contentRef.current;
    if (!container || !content) return;

    // Duplicate content for seamless loop
    const contentWidth = content.scrollWidth / 2;
    let position = 0;

    const animate = () => {
      position -= speed / 60; // 60fps
      if (Math.abs(position) >= contentWidth) {
        position = 0;
      }
      content.style.transform = `translateX(${position}px)`;
      requestAnimationFrame(animate);
    };

    const animationId = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(animationId);
  }, [speed, items]);

  return (
    <div
      ref={containerRef}
      className={`overflow-hidden bg-black/30 border-b border-white/10 ${className}`}
    >
      <div ref={contentRef} className="inline-flex">
        {/* Original items */}
        {items.map((item, index) => (
          <TickerItemDisplay key={`a-${index}`} item={item} />
        ))}
        {/* Duplicated items for seamless loop */}
        {items.map((item, index) => (
          <TickerItemDisplay key={`b-${index}`} item={item} />
        ))}
      </div>
    </div>
  );
}

export default Ticker;
