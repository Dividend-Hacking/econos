/**
 * EntitySprite Component
 *
 * Renders pixel art style SVG sprites for each entity type.
 * Uses terminal-inspired colors from the Bloomberg aesthetic.
 *
 * Entity Types and Colors:
 * - PARTICIPANT: Green person icon
 * - GOVERNMENT: Purple capitol building
 * - CENTRAL_BANK: Gold bank building
 * - BANKING_SYSTEM: Cyan dollar symbol
 * - ASSET: Amber factory/building
 * - Resources: Gray variants (crystal, plant, ingot, box)
 */

'use client';

import { memo } from 'react';
import type { EntityType } from '@/types';

import type { LifeStage, FarmState, MineState } from '@/types';

/**
 * Terminal color palette matching Bloomberg aesthetic.
 */
const ENTITY_COLORS: Record<string, string> = {
  PARTICIPANT: '#10b981',      // Terminal green
  PARTICIPANT_CHILD: '#86efac', // Light green for children
  PARTICIPANT_OLD: '#9ca3af',   // Gray for elderly
  GOVERNMENT: '#8b5cf6',       // Purple
  CENTRAL_BANK: '#eab308',     // Gold
  BANKING_SYSTEM: '#06b6d4',   // Cyan
  ASSET: '#f59e0b',            // Amber
  ANIMAL: '#d97706',           // Amber brown for animals
  FARM_PLOT: '#84cc16',        // Lime green for farms
  MINE: '#6b7280',             // Gray for mines
  MINE_OPERATIONAL: '#f59e0b', // Amber for operational mines
  ENEMY: '#991b1b',            // Dark maroon for enemies
  SHELTER: '#3b82f6',          // Blue for shelters
  DROPPED_ITEM: '#fbbf24',     // Yellow for dropped items (attention-grabbing)
  MINERAL_RESOURCE: '#6b7280', // Gray
  GROWN_RESOURCE: '#22c55e',   // Green
  REFINED_RESOURCE: '#94a3b8', // Silver
  MANUFACTURED_RESOURCE: '#fb923c', // Orange
};

/**
 * Trade type for visual indicator.
 */
type TradeType = 'buy' | 'sell';

/**
 * Props for the EntitySprite component.
 */
interface EntitySpriteProps {
  /** The type of entity to render */
  type: EntityType | string;
  /** Size of the sprite in pixels (default: 24) */
  size?: number;
  /** Whether the sprite is currently hovered */
  isHovered?: boolean;
  /** Optional className for additional styling */
  className?: string;
  /** Life stage for participant entities (affects sprite appearance) */
  lifeStage?: LifeStage;
  /** Farm state for farm plot entities (affects sprite appearance) */
  farmState?: FarmState;
  /** Mine state for mine entities (affects sprite appearance) */
  mineState?: MineState;
  /** Construction progress for mines (0-5) */
  mineProgress?: number;
  /** Whether this entity is currently trading food */
  isTrading?: boolean;
  /** Type of trade: 'buy' (acquiring food) or 'sell' (selling food) */
  tradeType?: TradeType;
}

/**
 * Participant sprite - Simple person icon.
 * Represents economic actors in the simulation.
 */
function ParticipantSprite({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      {/* Head */}
      <rect x="6" y="2" width="4" height="4" fill={color} />
      {/* Body */}
      <rect x="5" y="7" width="6" height="5" fill={color} />
      {/* Left leg */}
      <rect x="5" y="12" width="2" height="3" fill={color} />
      {/* Right leg */}
      <rect x="9" y="12" width="2" height="3" fill={color} />
      {/* Left arm */}
      <rect x="3" y="7" width="2" height="4" fill={color} />
      {/* Right arm */}
      <rect x="11" y="7" width="2" height="4" fill={color} />
    </svg>
  );
}

/**
 * Government sprite - Capitol building with dome.
 * Represents the fiscal authority.
 */
function GovernmentSprite({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      {/* Dome */}
      <rect x="6" y="1" width="4" height="2" fill={color} />
      <rect x="5" y="3" width="6" height="1" fill={color} />
      {/* Flag pole and flag */}
      <rect x="7" y="0" width="2" height="1" fill={color} />
      {/* Main building */}
      <rect x="2" y="5" width="12" height="8" fill={color} />
      {/* Pillars (cut out darker areas) */}
      <rect x="3" y="6" width="2" height="6" fill={color} opacity="0.7" />
      <rect x="7" y="6" width="2" height="6" fill={color} opacity="0.7" />
      <rect x="11" y="6" width="2" height="6" fill={color} opacity="0.7" />
      {/* Base */}
      <rect x="1" y="13" width="14" height="2" fill={color} />
    </svg>
  );
}

/**
 * Central Bank sprite - Bank building with columns.
 * Represents the monetary authority.
 */
function CentralBankSprite({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      {/* Roof triangle */}
      <polygon points="8,1 14,5 2,5" fill={color} />
      {/* Main building */}
      <rect x="2" y="5" width="12" height="9" fill={color} />
      {/* Door */}
      <rect x="6" y="9" width="4" height="5" fill={color} opacity="0.5" />
      {/* Windows */}
      <rect x="3" y="6" width="2" height="2" fill={color} opacity="0.6" />
      <rect x="11" y="6" width="2" height="2" fill={color} opacity="0.6" />
      {/* Base */}
      <rect x="1" y="14" width="14" height="2" fill={color} />
    </svg>
  );
}

/**
 * Banking System sprite - Dollar sign.
 * Represents commercial banking.
 */
function BankingSprite({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      {/* Dollar sign vertical line */}
      <rect x="7" y="1" width="2" height="14" fill={color} />
      {/* Top curve */}
      <rect x="4" y="3" width="8" height="2" fill={color} />
      <rect x="4" y="5" width="3" height="2" fill={color} />
      {/* Middle */}
      <rect x="5" y="7" width="6" height="2" fill={color} />
      {/* Bottom curve */}
      <rect x="9" y="9" width="3" height="2" fill={color} />
      <rect x="4" y="11" width="8" height="2" fill={color} />
    </svg>
  );
}

/**
 * Asset sprite - Factory building.
 * Represents productive capital.
 */
function AssetSprite({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      {/* Smokestack */}
      <rect x="2" y="1" width="3" height="6" fill={color} />
      {/* Smoke puffs */}
      <rect x="1" y="0" width="2" height="2" fill={color} opacity="0.5" />
      {/* Main building */}
      <rect x="1" y="7" width="14" height="8" fill={color} />
      {/* Roof saw pattern */}
      <polygon points="6,4 10,7 6,7" fill={color} />
      <polygon points="10,4 14,7 10,7" fill={color} />
      {/* Door */}
      <rect x="6" y="10" width="4" height="5" fill={color} opacity="0.5" />
      {/* Windows */}
      <rect x="2" y="9" width="2" height="2" fill={color} opacity="0.6" />
      <rect x="12" y="9" width="2" height="2" fill={color} opacity="0.6" />
    </svg>
  );
}

/**
 * Mineral Resource sprite - Crystal/gem shape.
 */
function MineralSprite({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      {/* Crystal shape */}
      <polygon points="8,1 12,6 10,15 6,15 4,6" fill={color} />
      {/* Highlight */}
      <polygon points="8,2 10,5 9,12 7,12 6,5" fill={color} opacity="0.7" />
    </svg>
  );
}

/**
 * Grown Resource sprite - Plant/leaf shape.
 */
function GrownSprite({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      {/* Stem */}
      <rect x="7" y="8" width="2" height="7" fill={color} opacity="0.8" />
      {/* Left leaf */}
      <ellipse cx="5" cy="6" rx="4" ry="5" fill={color} />
      {/* Right leaf */}
      <ellipse cx="11" cy="6" rx="4" ry="5" fill={color} />
      {/* Center */}
      <circle cx="8" cy="5" r="2" fill={color} opacity="0.7" />
    </svg>
  );
}

/**
 * Refined Resource sprite - Ingot/bar shape.
 */
function RefinedSprite({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      {/* 3D ingot shape */}
      <polygon points="2,10 8,6 14,10 8,14" fill={color} />
      <polygon points="2,10 8,6 8,3 2,7" fill={color} opacity="0.8" />
      <polygon points="14,10 8,6 8,3 14,7" fill={color} opacity="0.6" />
    </svg>
  );
}

/**
 * Manufactured Resource sprite - Box/package shape.
 */
function ManufacturedSprite({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      {/* Box */}
      <rect x="2" y="4" width="12" height="10" fill={color} />
      {/* Top flap */}
      <polygon points="2,4 8,1 14,4" fill={color} opacity="0.8" />
      {/* Tape/seal */}
      <rect x="7" y="1" width="2" height="13" fill={color} opacity="0.6" />
      <rect x="2" y="8" width="12" height="2" fill={color} opacity="0.6" />
    </svg>
  );
}

/**
 * Child sprite - Smaller person icon (light green).
 * Represents children in the CHILD life stage (age 0-2).
 */
function ChildSprite({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      {/* Small head */}
      <rect x="6" y="4" width="4" height="3" fill={color} />
      {/* Small body */}
      <rect x="6" y="8" width="4" height="4" fill={color} />
      {/* Left leg */}
      <rect x="6" y="12" width="2" height="2" fill={color} />
      {/* Right leg */}
      <rect x="8" y="12" width="2" height="2" fill={color} />
      {/* Left arm */}
      <rect x="4" y="8" width="2" height="3" fill={color} />
      {/* Right arm */}
      <rect x="10" y="8" width="2" height="3" fill={color} />
    </svg>
  );
}

/**
 * Old sprite - Person with cane icon (gray).
 * Represents elderly participants in the OLD life stage (age 9).
 */
function OldSprite({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      {/* Head */}
      <rect x="6" y="2" width="4" height="4" fill={color} />
      {/* Body (hunched) */}
      <rect x="5" y="7" width="5" height="5" fill={color} />
      {/* Left leg */}
      <rect x="5" y="12" width="2" height="3" fill={color} />
      {/* Right leg */}
      <rect x="8" y="12" width="2" height="3" fill={color} />
      {/* Left arm */}
      <rect x="3" y="8" width="2" height="3" fill={color} />
      {/* Cane */}
      <rect x="11" y="7" width="1" height="8" fill={color} opacity="0.8" />
      <rect x="10" y="7" width="3" height="1" fill={color} opacity="0.8" />
    </svg>
  );
}

/**
 * Animal sprite - Deer/rabbit shape.
 * Represents huntable animals on the map.
 */
function AnimalSprite({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      {/* Body */}
      <ellipse cx="8" cy="9" rx="5" ry="3" fill={color} />
      {/* Head */}
      <rect x="11" y="6" width="3" height="3" fill={color} />
      {/* Ears */}
      <rect x="12" y="3" width="1" height="3" fill={color} />
      <rect x="14" y="4" width="1" height="2" fill={color} />
      {/* Legs */}
      <rect x="4" y="11" width="2" height="4" fill={color} />
      <rect x="6" y="12" width="2" height="3" fill={color} />
      <rect x="9" y="11" width="2" height="4" fill={color} />
      <rect x="11" y="12" width="2" height="3" fill={color} />
      {/* Tail */}
      <rect x="2" y="8" width="2" height="2" fill={color} opacity="0.7" />
    </svg>
  );
}

/**
 * Enemy sprite - Hostile humanoid with weapon.
 * Represents hostile entities that attack participants.
 * Dark maroon body with grey weapon - menacing appearance.
 */
function EnemySprite({ color, size }: { color: string; size: number }) {
  const weaponColor = '#9ca3af'; // Grey for weapon
  const bootColor = '#92400e';   // Brown for boots
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      {/* Head */}
      <rect x="6" y="1" width="4" height="4" fill={color} />
      {/* Body */}
      <rect x="5" y="5" width="6" height="6" fill={color} />
      {/* Left arm holding weapon */}
      <rect x="2" y="5" width="3" height="5" fill={color} />
      {/* Right arm */}
      <rect x="11" y="5" width="2" height="5" fill={color} />
      {/* Weapon (sword/club) */}
      <rect x="1" y="2" width="2" height="8" fill={weaponColor} />
      <rect x="0" y="2" width="4" height="2" fill={weaponColor} />
      {/* Left leg */}
      <rect x="5" y="11" width="2" height="4" fill={bootColor} />
      {/* Right leg */}
      <rect x="9" y="11" width="2" height="4" fill={bootColor} />
      {/* Belt/waist detail */}
      <rect x="5" y="10" width="6" height="1" fill="#000" opacity="0.3" />
    </svg>
  );
}

/**
 * Shelter sprite - House/building icon.
 * Represents protective structures for participants.
 */
function ShelterSprite({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      {/* Roof */}
      <polygon points="8,1 15,7 1,7" fill={color} />
      {/* Main building */}
      <rect x="2" y="7" width="12" height="8" fill={color} />
      {/* Door */}
      <rect x="6" y="10" width="4" height="5" fill={color} opacity="0.4" />
      {/* Windows */}
      <rect x="3" y="8" width="2" height="2" fill={color} opacity="0.5" />
      <rect x="11" y="8" width="2" height="2" fill={color} opacity="0.5" />
      {/* Roof highlight */}
      <polygon points="8,2 12,6 4,6" fill={color} opacity="0.7" />
    </svg>
  );
}

/**
 * Farm plot sprite - Different appearances based on growth state.
 * States: EMPTY (brown dirt), PLANTING (seeds), GROWING (sprout), HARVEST (wheat)
 */
function FarmPlotSprite({
  color,
  size,
  state = 'EMPTY',
}: {
  color: string;
  size: number;
  state?: FarmState;
}) {
  const dirtColor = '#8B4513'; // Brown for soil
  const seedColor = '#654321'; // Dark brown for seeds
  const sproutColor = '#22c55e'; // Green for growing
  const wheatColor = '#eab308'; // Gold for harvest

  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      {/* Base soil/plot */}
      <rect x="1" y="10" width="14" height="5" fill={dirtColor} />
      <rect x="2" y="9" width="12" height="2" fill={dirtColor} opacity="0.7" />

      {state === 'EMPTY' && (
        <>
          {/* Empty plot - just soil with lines */}
          <rect x="3" y="11" width="10" height="1" fill="#654321" opacity="0.5" />
          <rect x="3" y="13" width="10" height="1" fill="#654321" opacity="0.5" />
        </>
      )}

      {state === 'PLANTING' && (
        <>
          {/* Seeds in rows */}
          <circle cx="4" cy="11" r="1" fill={seedColor} />
          <circle cx="8" cy="11" r="1" fill={seedColor} />
          <circle cx="12" cy="11" r="1" fill={seedColor} />
          <circle cx="6" cy="13" r="1" fill={seedColor} />
          <circle cx="10" cy="13" r="1" fill={seedColor} />
        </>
      )}

      {state === 'GROWING' && (
        <>
          {/* Small sprouts */}
          <rect x="4" y="7" width="1" height="4" fill={sproutColor} />
          <rect x="3" y="6" width="1" height="2" fill={sproutColor} opacity="0.7" />
          <rect x="8" y="6" width="1" height="5" fill={sproutColor} />
          <rect x="7" y="5" width="1" height="2" fill={sproutColor} opacity="0.7" />
          <rect x="12" y="7" width="1" height="4" fill={sproutColor} />
          <rect x="11" y="6" width="1" height="2" fill={sproutColor} opacity="0.7" />
        </>
      )}

      {state === 'HARVEST' && (
        <>
          {/* Full grown wheat stalks */}
          <rect x="3" y="2" width="1" height="9" fill={wheatColor} />
          <rect x="2" y="2" width="3" height="2" fill={wheatColor} />
          <rect x="7" y="1" width="1" height="10" fill={wheatColor} />
          <rect x="6" y="1" width="3" height="2" fill={wheatColor} />
          <rect x="11" y="2" width="1" height="9" fill={wheatColor} />
          <rect x="10" y="2" width="3" height="2" fill={wheatColor} />
          {/* Wheat heads */}
          <circle cx="3" cy="2" r="1.5" fill={wheatColor} opacity="0.8" />
          <circle cx="7" cy="1" r="1.5" fill={wheatColor} opacity="0.8" />
          <circle cx="11" cy="2" r="1.5" fill={wheatColor} opacity="0.8" />
        </>
      )}
    </svg>
  );
}

/**
 * Trade indicator overlay - Shows when a participant is actively trading food.
 * Displays a small floating icon and glow effect.
 * - Buy: Cyan glow with coin icon (acquiring food with money)
 * - Sell: Lime glow with arrow icon (selling food for money)
 */
function TradeIndicator({ tradeType, size }: { tradeType: TradeType; size: number }) {
  // Buy = cyan (money), Sell = lime (food)
  const color = tradeType === 'buy' ? '#06b6d4' : '#84cc16';
  const iconSize = Math.max(8, size * 0.4);
  const offsetX = size - iconSize / 2;
  const offsetY = -iconSize / 2;

  return (
    <div
      style={{
        position: 'absolute',
        top: offsetY,
        left: offsetX,
        width: iconSize,
        height: iconSize,
        zIndex: 10,
        animation: 'pulse 1s ease-in-out infinite',
      }}
    >
      <svg width={iconSize} height={iconSize} viewBox="0 0 16 16" fill="none">
        {tradeType === 'buy' ? (
          // Coin icon for buying (spending money)
          <>
            <circle cx="8" cy="8" r="7" fill={color} />
            <text
              x="8"
              y="11"
              fontSize="9"
              fill="#000"
              textAnchor="middle"
              fontFamily="monospace"
              fontWeight="bold"
            >
              $
            </text>
          </>
        ) : (
          // Arrow/food icon for selling (providing food)
          <>
            <circle cx="8" cy="8" r="7" fill={color} />
            <polygon points="8,3 12,8 9,8 9,13 7,13 7,8 4,8" fill="#000" />
          </>
        )}
      </svg>
    </div>
  );
}

/**
 * Dropped item sprite - Glowing package/crate for dropped assets.
 * Shows as a small pulsing package that participants can pick up.
 */
function DroppedItemSprite({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      {/* Glow effect */}
      <circle cx="8" cy="8" r="6" fill={color} opacity="0.3" />
      {/* Package base */}
      <rect x="3" y="5" width="10" height="8" fill={color} />
      {/* Package top */}
      <polygon points="3,5 8,2 13,5" fill={color} opacity="0.8" />
      {/* Cross tape */}
      <rect x="7" y="2" width="2" height="11" fill="#000" opacity="0.3" />
      <rect x="3" y="8" width="10" height="2" fill="#000" opacity="0.3" />
      {/* Sparkle effects */}
      <circle cx="4" cy="3" r="1" fill="#fff" opacity="0.8" />
      <circle cx="12" cy="4" r="0.8" fill="#fff" opacity="0.6" />
    </svg>
  );
}

/**
 * Mine sprite - Concentric squares showing construction progress.
 * 5 layers from light gray (outer) to black (inner center).
 * Each layer represents 1 work-unit of progress (5 total to complete).
 *
 * States:
 * - UNDER_CONSTRUCTION: Show layers based on progress (0-5)
 * - OPERATIONAL: All layers visible with amber center glow
 * - DEPLETED: Collapsed appearance with X mark
 */
function MineSprite({
  color,
  size,
  progress = 0,
  state = 'UNDER_CONSTRUCTION',
}: {
  color: string;
  size: number;
  progress?: number;
  state?: MineState;
}) {
  // Colors from outer (light) to inner (dark) - 5 layers
  const layerColors = [
    '#9ca3af', // Layer 1: Light gray (outer)
    '#6b7280', // Layer 2: Gray
    '#4b5563', // Layer 3: Dark gray
    '#374151', // Layer 4: Darker gray
    '#1f2937', // Layer 5: Near black (center)
  ];

  // How many layers to show based on progress
  const visibleLayers = state === 'OPERATIONAL' ? 5 : Math.min(5, Math.floor(progress));

  // Depleted mines show collapsed appearance
  if (state === 'DEPLETED') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
        {/* Collapsed mine - single gray square with X */}
        <rect x="2" y="2" width="12" height="12" fill="#4b5563" opacity="0.5" />
        <line x1="3" y1="3" x2="13" y2="13" stroke="#6b7280" strokeWidth="1.5" />
        <line x1="13" y1="3" x2="3" y2="13" stroke="#6b7280" strokeWidth="1.5" />
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      {/* Draw concentric squares from outer to inner */}
      {layerColors.map((layerColor, index) => {
        const isVisible = index < visibleLayers;
        if (!isVisible) return null;

        // Calculate inset for each layer (outer is largest)
        const inset = index * 1.4;
        const layerSize = 14 - index * 2.8;

        return (
          <rect
            key={index}
            x={1 + inset}
            y={1 + inset}
            width={layerSize}
            height={layerSize}
            fill={layerColor}
            opacity={state === 'OPERATIONAL' ? 1 : 0.8}
          />
        );
      })}

      {/* Operational indicator - amber center dot */}
      {state === 'OPERATIONAL' && (
        <circle cx="8" cy="8" r="2" fill="#f59e0b" />
      )}

      {/* Under construction indicator - show progress */}
      {state === 'UNDER_CONSTRUCTION' && progress > 0 && progress < 5 && (
        <text
          x="8"
          y="10"
          fontSize="6"
          fill="#f59e0b"
          textAnchor="middle"
          fontFamily="monospace"
        >
          {Math.floor(progress)}
        </text>
      )}
    </svg>
  );
}

/**
 * EntitySprite - Renders the appropriate sprite for an entity type.
 *
 * Handles life stages for participants, growth states for farm plots,
 * and trade activity indicators for participants.
 * Memoized for performance when rendering many entities.
 */
export const EntitySprite = memo(function EntitySprite({
  type,
  size = 24,
  isHovered = false,
  className = '',
  lifeStage,
  farmState,
  mineState,
  mineProgress,
  isTrading = false,
  tradeType,
}: EntitySpriteProps) {
  // Determine color based on entity type and life stage
  let color = ENTITY_COLORS[type] || '#6b7280';

  // Override color for participant life stages
  if (type === 'PARTICIPANT') {
    if (lifeStage === 'CHILD') {
      color = ENTITY_COLORS.PARTICIPANT_CHILD;
    } else if (lifeStage === 'OLD') {
      color = ENTITY_COLORS.PARTICIPANT_OLD;
    }
  }

  // Trade glow color: cyan for buying, lime for selling
  const tradeGlowColor = tradeType === 'buy' ? '#06b6d4' : '#84cc16';

  // Common wrapper style with hover glow effect and trade glow
  const wrapperStyle: React.CSSProperties = {
    display: 'inline-block',
    position: 'relative',
    filter: isTrading
      ? `drop-shadow(0 0 6px ${tradeGlowColor}) drop-shadow(0 0 12px ${tradeGlowColor})`
      : isHovered
        ? `drop-shadow(0 0 8px ${color})`
        : 'none',
    transition: 'filter 0.15s ease',
  };

  // Render the appropriate sprite based on entity type and life stage
  const renderSprite = () => {
    switch (type) {
      case 'PARTICIPANT':
        // Use different sprites based on life stage
        if (lifeStage === 'CHILD') {
          return <ChildSprite color={color} size={size} />;
        }
        if (lifeStage === 'OLD') {
          return <OldSprite color={color} size={size} />;
        }
        // YOUNG_ADULT and ADULT use the default participant sprite
        return <ParticipantSprite color={color} size={size} />;
      case 'GOVERNMENT':
        return <GovernmentSprite color={color} size={size} />;
      case 'CENTRAL_BANK':
        return <CentralBankSprite color={color} size={size} />;
      case 'BANKING_SYSTEM':
        return <BankingSprite color={color} size={size} />;
      case 'ASSET':
        return <AssetSprite color={color} size={size} />;
      case 'ANIMAL':
        return <AnimalSprite color={color} size={size} />;
      case 'ENEMY':
        return <EnemySprite color={color} size={size} />;
      case 'SHELTER':
        return <ShelterSprite color={color} size={size} />;
      case 'FARM_PLOT':
        return <FarmPlotSprite color={color} size={size} state={farmState} />;
      case 'MINE':
        return <MineSprite color={color} size={size} state={mineState} progress={mineProgress} />;
      case 'DROPPED_ITEM':
        return <DroppedItemSprite color={color} size={size} />;
      case 'MINERAL_RESOURCE':
        return <MineralSprite color={color} size={size} />;
      case 'GROWN_RESOURCE':
        return <GrownSprite color={color} size={size} />;
      case 'REFINED_RESOURCE':
        return <RefinedSprite color={color} size={size} />;
      case 'MANUFACTURED_RESOURCE':
        return <ManufacturedSprite color={color} size={size} />;
      default:
        // Default fallback - simple square
        return (
          <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
            <rect x="2" y="2" width="12" height="12" fill={color} />
          </svg>
        );
    }
  };

  return (
    <div style={wrapperStyle} className={className}>
      {renderSprite()}
      {/* Show trade indicator for participants who are actively trading food */}
      {isTrading && tradeType && type === 'PARTICIPANT' && (
        <TradeIndicator tradeType={tradeType} size={size} />
      )}
    </div>
  );
});

export default EntitySprite;
