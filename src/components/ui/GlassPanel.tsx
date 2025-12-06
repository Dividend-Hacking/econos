/**
 * GlassPanel Component
 *
 * A reusable glassmorphism container component.
 * Creates a frosted glass effect with backdrop blur.
 *
 * Used as the base for all dashboard panels, cards, and containers.
 */

import { ReactNode } from 'react';

/**
 * GlassPanel props interface.
 */
interface GlassPanelProps {
  /** Child content */
  children: ReactNode;
  /** Additional CSS classes */
  className?: string;
  /** Glass intensity: light, medium, or heavy blur */
  intensity?: 'light' | 'medium' | 'heavy';
  /** Whether to show a glow effect */
  glow?: boolean;
  /** Glow color (CSS color value) */
  glowColor?: string;
  /** Padding size */
  padding?: 'none' | 'sm' | 'md' | 'lg';
  /** Whether panel is interactive (adds hover effects) */
  interactive?: boolean;
  /** Click handler for interactive panels */
  onClick?: () => void;
}

/**
 * Intensity style mappings.
 * Controls the backdrop blur strength.
 */
const intensityStyles = {
  light: 'bg-white/5 backdrop-blur-sm',
  medium: 'bg-white/10 backdrop-blur-md',
  heavy: 'bg-white/15 backdrop-blur-lg',
};

/**
 * Padding style mappings.
 */
const paddingStyles = {
  none: '',
  sm: 'p-2',
  md: 'p-4',
  lg: 'p-6',
};

/**
 * GlassPanel - Glassmorphism container component.
 *
 * @example
 * <GlassPanel intensity="medium" padding="md">
 *   <h2>Panel Title</h2>
 *   <p>Panel content goes here</p>
 * </GlassPanel>
 */
export function GlassPanel({
  children,
  className = '',
  intensity = 'medium',
  glow = false,
  glowColor = 'rgba(59, 130, 246, 0.3)',
  padding = 'md',
  interactive = false,
  onClick,
}: GlassPanelProps) {
  // Build class string
  const classes = [
    // Base glass styles
    intensityStyles[intensity],
    paddingStyles[padding],
    'rounded-2xl',
    'border border-white/15',
    'shadow-xl',
    'relative',
    // Interactive styles
    interactive && 'cursor-pointer transition-all duration-200 hover:bg-white/15 hover:-translate-y-0.5',
    // Custom classes
    className,
  ]
    .filter(Boolean)
    .join(' ');

  // Glow style
  const glowStyle = glow ? { boxShadow: `0 0 40px ${glowColor}` } : {};

  return (
    <div className={classes} style={glowStyle} onClick={onClick}>
      {/* Top shine effect */}
      <div
        className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent rounded-t-2xl"
        aria-hidden="true"
      />
      {/* Content */}
      {children}
    </div>
  );
}

/**
 * GlassCard - A smaller glass panel for cards.
 *
 * @example
 * <GlassCard>
 *   <StatValue>1,234</StatValue>
 *   <StatLabel>Population</StatLabel>
 * </GlassCard>
 */
export function GlassCard({
  children,
  className = '',
  onClick,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <GlassPanel
      intensity="light"
      padding="md"
      className={className}
      interactive={!!onClick}
      onClick={onClick}
    >
      {children}
    </GlassPanel>
  );
}

/**
 * GlassDivider - A subtle horizontal divider.
 */
export function GlassDivider({ className = '' }: { className?: string }) {
  return (
    <div
      className={`h-px bg-gradient-to-r from-transparent via-white/15 to-transparent ${className}`}
      aria-hidden="true"
    />
  );
}

export default GlassPanel;
