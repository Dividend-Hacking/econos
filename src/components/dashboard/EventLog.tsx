/**
 * EventLog Component
 *
 * Displays a scrolling log of simulation events.
 * Color-coded by event type with timestamps.
 */

'use client';

import type { SimulationEvent } from '@/types';

/**
 * EventLog props interface.
 */
interface EventLogProps {
  /** Array of events to display */
  events: SimulationEvent[];
  /** Maximum events to show */
  maxEvents?: number;
  /** Additional className */
  className?: string;
}

/**
 * Maps event types to display colors and labels.
 */
const eventTypeConfig: Record<
  string,
  { color: string; label: string }
> = {
  BIRTH: { color: 'text-emerald-400', label: 'BIRTH' },
  DEATH: { color: 'text-red-400', label: 'DEATH' },
  TRANSACTION: { color: 'text-blue-400', label: 'TRANS' },
  MARKET_TRADE: { color: 'text-cyan-400', label: 'TRADE' },
  PRODUCTION: { color: 'text-yellow-400', label: 'PROD' },
  CONSUMPTION: { color: 'text-orange-400', label: 'CONS' },
  LOAN_ISSUED: { color: 'text-purple-400', label: 'LOAN' },
  LOAN_REPAID: { color: 'text-purple-300', label: 'REPAY' },
  TAX_COLLECTED: { color: 'text-red-300', label: 'TAX' },
  STIMULUS_DISTRIBUTED: { color: 'text-green-300', label: 'STIM' },
  INTEREST_RATE_CHANGE: { color: 'text-amber-400', label: 'RATE' },
  MONEY_CREATED: { color: 'text-green-400', label: '+MONEY' },
  MONEY_DESTROYED: { color: 'text-red-400', label: '-MONEY' },
  ASSET_DECAYED: { color: 'text-gray-400', label: 'DECAY' },
  ASSET_DESTROYED: { color: 'text-red-500', label: 'DESTROY' },
  HIRE: { color: 'text-teal-400', label: 'HIRE' },
  FIRE: { color: 'text-orange-500', label: 'FIRE' },
  DEFAULT: { color: 'text-gray-400', label: 'EVENT' },
};

/**
 * Formats event data for display.
 */
function formatEventMessage(event: SimulationEvent): string {
  const data = event.data;

  switch (event.type) {
    case 'BIRTH':
      return `New participant with ${data.skill} skill`;
    case 'DEATH':
      return `Died at age ${data.age} (${data.causeOfDeath})`;
    case 'TRANSACTION':
      return `${data.type}: $${Number(data.amount).toFixed(2)}`;
    case 'MARKET_TRADE':
      return `${data.action} ${data.quantity} ${data.resource} @ $${data.price}`;
    case 'TAX_COLLECTED':
      return `Collected $${Number(data.amount).toFixed(2)}`;
    case 'STIMULUS_DISTRIBUTED':
      return `${data.type}: $${Number(data.amount).toFixed(2)}`;
    case 'LOAN_ISSUED':
      return `$${data.amount} at ${(Number(data.rate) * 100).toFixed(1)}%`;
    case 'MONEY_CREATED':
      return `$${data.amount} (${data.source})`;
    case 'MONEY_DESTROYED':
      return `$${data.amount} (${data.source})`;
    case 'ASSET_DECAYED':
      return `Health: ${Number(data.health).toFixed(0)}%`;
    default:
      return JSON.stringify(data).slice(0, 50);
  }
}

/**
 * Single event log item.
 */
function EventLogItem({ event }: { event: SimulationEvent }) {
  const config = eventTypeConfig[event.type] || eventTypeConfig.DEFAULT;

  return (
    <div className="flex items-start gap-2 px-2 py-1.5 hover:bg-white/5 font-mono text-[11px] border-b border-white/5 last:border-0">
      {/* Tick number */}
      <span className="text-white/30 w-14 flex-shrink-0">
        T{event.tick.toString().padStart(5, '0')}
      </span>

      {/* Event type */}
      <span className={`${config.color} w-16 flex-shrink-0 font-semibold`}>
        {config.label}
      </span>

      {/* Message */}
      <span className="text-white/70 flex-1 truncate">
        {formatEventMessage(event)}
      </span>

      {/* Entity ID (truncated) */}
      {event.sourceEntityId && (
        <span className="text-white/20 w-20 flex-shrink-0 text-right truncate">
          {event.sourceEntityId.split('_').pop()?.slice(0, 8)}
        </span>
      )}
    </div>
  );
}

/**
 * EventLog - Simulation event log display.
 *
 * @example
 * <EventLog events={events} maxEvents={50} />
 */
export function EventLog({ events, maxEvents = 50, className = '' }: EventLogProps) {
  // Get most recent events
  const displayEvents = events.slice(-maxEvents).reverse();

  if (displayEvents.length === 0) {
    return (
      <div className={`text-white/30 text-xs text-center py-4 ${className}`}>
        No events yet
      </div>
    );
  }

  return (
    <div className={`overflow-y-auto ${className}`}>
      {displayEvents.map((event, index) => (
        <EventLogItem key={`${event.tick}-${event.type}-${index}`} event={event} />
      ))}
    </div>
  );
}

export default EventLog;
