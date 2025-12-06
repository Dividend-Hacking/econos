/**
 * EntityTooltip Component
 *
 * Floating tooltip that displays entity information on hover.
 * Uses glassmorphism styling to match the app aesthetic.
 * Positioned near the hovered entity.
 */

'use client';

import { memo } from 'react';
import type { SerializedEntity } from '@/types';

/**
 * Props for the EntityTooltip component.
 */
interface EntityTooltipProps {
  /** The entity to display information for */
  entity: SerializedEntity;
  /** X position of the entity on the grid */
  x: number;
  /** Y position of the entity on the grid */
  y: number;
}

/**
 * Human-readable labels for entity types.
 */
const TYPE_LABELS: Record<string, string> = {
  PARTICIPANT: 'Participant',
  GOVERNMENT: 'Government',
  CENTRAL_BANK: 'Central Bank',
  BANKING_SYSTEM: 'Banking System',
  ASSET: 'Asset',
  MINE: 'Mine',
  ENEMY: 'Enemy',
  SHELTER: 'Shelter',
  MINERAL_RESOURCE: 'Mineral',
  GROWN_RESOURCE: 'Grown Resource',
  REFINED_RESOURCE: 'Refined Resource',
  MANUFACTURED_RESOURCE: 'Manufactured',
};

/**
 * Color classes for entity types (for the type badge).
 */
const TYPE_COLORS: Record<string, string> = {
  PARTICIPANT: 'bg-emerald-500/20 text-emerald-400',
  GOVERNMENT: 'bg-purple-500/20 text-purple-400',
  CENTRAL_BANK: 'bg-yellow-500/20 text-yellow-400',
  BANKING_SYSTEM: 'bg-cyan-500/20 text-cyan-400',
  ASSET: 'bg-amber-500/20 text-amber-400',
  MINE: 'bg-gray-500/20 text-gray-400',
  ENEMY: 'bg-red-500/20 text-red-400',
  SHELTER: 'bg-blue-500/20 text-blue-400',
  MINERAL_RESOURCE: 'bg-gray-500/20 text-gray-400',
  GROWN_RESOURCE: 'bg-green-500/20 text-green-400',
  REFINED_RESOURCE: 'bg-slate-500/20 text-slate-400',
  MANUFACTURED_RESOURCE: 'bg-orange-500/20 text-orange-400',
};

/**
 * Formats a number as currency.
 */
function formatCurrency(value: number): string {
  if (value >= 1000000) {
    return `$${(value / 1000000).toFixed(2)}M`;
  } else if (value >= 1000) {
    return `$${(value / 1000).toFixed(1)}K`;
  }
  return `$${value.toFixed(0)}`;
}

/**
 * Extracts key stats from entity components based on type.
 */
function getEntityStats(entity: SerializedEntity): Array<{ label: string; value: string }> {
  const stats: Array<{ label: string; value: string }> = [];
  const components = entity.components as Record<string, any>;

  // Balance from WALLET component
  if (components.WALLET?.balance !== undefined) {
    stats.push({
      label: 'Balance',
      value: formatCurrency(components.WALLET.balance),
    });
  }

  // Employment from LABOR component
  if (components.LABOR?.isEmployed !== undefined) {
    stats.push({
      label: 'Status',
      value: components.LABOR.isEmployed ? 'Employed' : 'Unemployed',
    });
  }

  // Age from LIFESPAN component
  if (components.LIFESPAN?.age !== undefined) {
    stats.push({
      label: 'Age',
      value: `${components.LIFESPAN.age} ticks`,
    });
  }

  // Health from LIFESPAN component
  if (components.LIFESPAN?.health !== undefined) {
    stats.push({
      label: 'Health',
      value: `${components.LIFESPAN.health.toFixed(0)}%`,
    });
  }

  // Food from INVENTORY component (for participants)
  if (components.INVENTORY?.items?.food !== undefined) {
    stats.push({
      label: 'Food',
      value: `${components.INVENTORY.items.food}`,
    });
  }

  // Treasury for government
  if (entity.type === 'GOVERNMENT' && components.WALLET?.balance !== undefined) {
    // Already added as Balance, rename the label
    stats[0] = { label: 'Treasury', value: stats[0].value };
  }

  // Deposits for banking system
  if (components.DEPOSITS?.totalDeposits !== undefined) {
    stats.push({
      label: 'Deposits',
      value: formatCurrency(components.DEPOSITS.totalDeposits),
    });
  }

  // Money supply for central bank
  if (components.MONEY_SUPPLY?.m1 !== undefined) {
    stats.push({
      label: 'M1 Supply',
      value: formatCurrency(components.MONEY_SUPPLY.m1),
    });
  }

  // Interest rate for central bank
  if (components.MONETARY_POLICY?.benchmarkInterestRate !== undefined) {
    stats.push({
      label: 'Int. Rate',
      value: `${(components.MONETARY_POLICY.benchmarkInterestRate * 100).toFixed(1)}%`,
    });
  }

  // Asset level
  if (components.LEVEL?.level !== undefined) {
    stats.push({
      label: 'Level',
      value: components.LEVEL.level.toString(),
    });
  }

  // Resource quantity
  if (components.QUANTITY?.amount !== undefined) {
    stats.push({
      label: 'Amount',
      value: components.QUANTITY.amount.toFixed(0),
    });
  }

  // Mine-specific stats
  if (entity.type === 'MINE' && components.MINE) {
    const mine = components.MINE;

    if (mine.state === 'UNDER_CONSTRUCTION') {
      // Under construction: show progress
      stats.push({
        label: 'Progress',
        value: `${mine.constructionProgress}/5`,
      });
      stats.push({
        label: 'Workers',
        value: mine.workerIds?.length?.toString() || '0',
      });
    } else if (mine.state === 'OPERATIONAL') {
      // Operational: show workers and resources
      stats.push({
        label: 'Workers',
        value: `${mine.workerIds?.length || 0}/${mine.maxWorkers}`,
      });
      stats.push({
        label: 'Resources',
        value: mine.resourcesRemaining?.toLocaleString() || '0',
      });
    } else if (mine.state === 'DEPLETED') {
      // Depleted: show collapsed status
      stats.push({
        label: 'Status',
        value: 'Collapsed',
      });
    }
  }

  // Enemy-specific stats
  if (entity.type === 'ENEMY' && components.ENEMY) {
    const enemy = components.ENEMY;
    stats.push({
      label: 'Position',
      value: `(${Math.round(enemy.position?.x || 0)}, ${Math.round(enemy.position?.y || 0)})`,
    });
    if (enemy.targetId) {
      stats.push({
        label: 'Status',
        value: 'Hunting',
      });
    } else {
      stats.push({
        label: 'Status',
        value: 'Searching',
      });
    }
  }

  // Shelter-specific stats
  if (entity.type === 'SHELTER' && components.SHELTER) {
    const shelter = components.SHELTER;
    const occupants = shelter.occupantIds?.length || 0;
    const capacity = shelter.capacity || 20;
    stats.push({
      label: 'Occupants',
      value: `${occupants}/${capacity}`,
    });
    stats.push({
      label: 'Position',
      value: `(${Math.round(shelter.position?.x || 0)}, ${Math.round(shelter.position?.y || 0)})`,
    });
  }

  return stats.slice(0, 4); // Limit to 4 stats for space
}

/**
 * EntityTooltip - Floating tooltip with entity information.
 *
 * Positioned above the entity with an offset.
 * Uses glassmorphism styling.
 */
export const EntityTooltip = memo(function EntityTooltip({
  entity,
  x,
  y,
}: EntityTooltipProps) {
  const typeLabel = TYPE_LABELS[entity.type] || entity.type;
  const typeColorClass = TYPE_COLORS[entity.type] || 'bg-gray-500/20 text-gray-400';
  const stats = getEntityStats(entity);

  // Short ID for display (first 8 chars after the prefix)
  const shortId = entity.id.split('_').slice(1).join('_').slice(0, 8);

  return (
    <div
      className="absolute z-50 pointer-events-none"
      style={{
        left: x,
        top: y - 20, // Position above the entity
        transform: 'translate(-50%, -100%)', // Center horizontally, anchor at bottom
      }}
    >
      <div className="bg-black/80 backdrop-blur-lg rounded-lg border border-white/10 shadow-xl p-3 min-w-[140px]">
        {/* Entity ID */}
        <div className="text-xs font-mono text-white/60 mb-1">
          {shortId}...
        </div>

        {/* Entity type badge */}
        <div className={`inline-block px-2 py-0.5 rounded text-[10px] font-medium mb-2 ${typeColorClass}`}>
          {typeLabel}
        </div>

        {/* Stats */}
        {stats.length > 0 && (
          <div className="space-y-1">
            {stats.map((stat, index) => (
              <div key={index} className="flex justify-between text-xs">
                <span className="text-white/40">{stat.label}</span>
                <span className="text-white/80 font-mono">{stat.value}</span>
              </div>
            ))}
          </div>
        )}

        {/* Tooltip arrow */}
        <div
          className="absolute left-1/2 bottom-0 -translate-x-1/2 translate-y-full"
          style={{
            width: 0,
            height: 0,
            borderLeft: '6px solid transparent',
            borderRight: '6px solid transparent',
            borderTop: '6px solid rgba(0, 0, 0, 0.8)',
          }}
        />
      </div>
    </div>
  );
});

export default EntityTooltip;
