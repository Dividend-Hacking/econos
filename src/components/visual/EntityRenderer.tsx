/**
 * EntityRenderer Component
 *
 * Renders all simulation entities on the visual grid.
 * Uses deterministic random positioning based on entity ID
 * to ensure consistent placement across renders.
 *
 * Features:
 * - Random scatter positioning with consistent seeding
 * - Life stage rendering for participants (CHILD, YOUNG_ADULT, ADULT, OLD)
 * - Farm state rendering for farm plots (EMPTY, PLANTING, GROWING, HARVEST)
 * - Mine state rendering (UNDER_CONSTRUCTION, OPERATIONAL, DEPLETED)
 * - Position-aware rendering for animals, farm plots, and mines
 * - Participant teleportation to work locations via POSITION component
 * - Trade activity indicators for participants (buy/sell food trades)
 * - Hover detection for tooltip display
 * - Memoized for performance with many entities
 */

'use client';

import { memo, useMemo, useState, useCallback } from 'react';
import type {
  SerializedEntity,
  EntityId,
  LifeStage,
  FarmState,
  MineState,
  LifespanComponentData,
  FarmPlotComponentData,
  AnimalComponentData,
  MineComponentData,
  PositionComponentData,
  EnemyComponentData,
  DroppedItemComponentData,
  ShelterComponentData,
} from '@/types';
import { EntitySprite } from './EntitySprite';
import { EntityTooltip } from './EntityTooltip';
import { useSimulationStore } from '@/lib/state/SimulationStore';
import { useShallow } from 'zustand/react/shallow';

/**
 * Props for the EntityRenderer component.
 */
interface EntityRendererProps {
  /** Array of entities to render */
  entities: SerializedEntity[];
  /** Size of the grid in pixels */
  gridSize: number;
  /** Callback when an entity is hovered */
  onEntityHover: (id: EntityId | null) => void;
  /** Whether interactions are enabled (visual mode active) */
  isInteractive: boolean;
}

/**
 * Simple hash function to generate deterministic "random" numbers from a string.
 * Used to position entities consistently based on their ID.
 */
function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash);
}

/**
 * Calculates a deterministic position for an entity based on its ID.
 * Includes padding from edges to keep entities visible.
 */
function getEntityPosition(entityId: string, gridSize: number): { x: number; y: number } {
  const hash = hashString(entityId);
  const padding = 100; // Keep entities away from edges
  const usableSize = gridSize - (padding * 2);

  return {
    x: padding + (hash % usableSize),
    y: padding + ((hash >> 16) % usableSize),
  };
}

/**
 * Size of entity sprites in pixels.
 */
const SPRITE_SIZE = 24;

/**
 * Extracts the life stage from a participant entity.
 * Life stages: CHILD (age 0-2), YOUNG_ADULT (age 3-5), ADULT (age 6-8), OLD (age 9)
 *
 * @param entity - The entity to check
 * @returns The life stage, or undefined if not a participant
 */
function getLifeStage(entity: SerializedEntity): LifeStage | undefined {
  if (entity.type !== 'PARTICIPANT') return undefined;

  const lifespan = entity.components['LIFESPAN'] as LifespanComponentData | undefined;
  if (!lifespan) return undefined;

  const age = lifespan.age;
  if (age <= 2) return 'CHILD';
  if (age <= 5) return 'YOUNG_ADULT';
  if (age <= 8) return 'ADULT';
  return 'OLD';
}

/**
 * Extracts the farm state from a farm plot entity.
 * Farm states: EMPTY, PLANTING, GROWING, HARVEST
 *
 * @param entity - The entity to check
 * @returns The farm state, or undefined if not a farm plot
 */
function getFarmState(entity: SerializedEntity): FarmState | undefined {
  if (entity.type !== 'FARM_PLOT') return undefined;

  const farmPlot = entity.components['FARM_PLOT'] as FarmPlotComponentData | undefined;
  return farmPlot?.state;
}

/**
 * Extracts the mine state and construction progress from a mine entity.
 * Mine states: UNDER_CONSTRUCTION, OPERATIONAL, DEPLETED
 *
 * @param entity - The entity to check
 * @returns Object with state and progress, or undefined if not a mine
 */
function getMineInfo(entity: SerializedEntity): { state: MineState; progress: number } | undefined {
  if (entity.type !== 'MINE') return undefined;

  const mine = entity.components['MINE'] as MineComponentData | undefined;
  if (!mine) return undefined;

  return {
    state: mine.state,
    progress: mine.constructionProgress,
  };
}

/**
 * Gets the position for an entity.
 * Entities with position components use their stored position.
 * Participants can teleport to work locations via POSITION component.
 * Animals, farm plots, and mines use their embedded positions.
 * Others use hash-based positioning as fallback.
 *
 * @param entity - The entity to position
 * @param gridSize - The size of the grid
 * @returns The position coordinates
 */
function getEntityPositionFromEntity(entity: SerializedEntity, gridSize: number): { x: number; y: number } {
  // Check if participant has a position component (for work location teleportation)
  if (entity.type === 'PARTICIPANT') {
    const position = entity.components['POSITION'] as PositionComponentData | undefined;
    if (position && position.x !== undefined && position.y !== undefined) {
      return { x: position.x, y: position.y };
    }
  }

  // Mines have position embedded in their component
  if (entity.type === 'MINE') {
    const mineComp = entity.components['MINE'] as MineComponentData | undefined;
    if (mineComp?.position) {
      return mineComp.position;
    }
  }

  // Animals have position in their component
  if (entity.type === 'ANIMAL') {
    const animalComp = entity.components['ANIMAL'] as AnimalComponentData | undefined;
    if (animalComp?.position) {
      return animalComp.position;
    }
  }

  // Farm plots have position in their component
  if (entity.type === 'FARM_PLOT') {
    const farmComp = entity.components['FARM_PLOT'] as FarmPlotComponentData | undefined;
    if (farmComp?.position) {
      return farmComp.position;
    }
  }

  // Enemies have position in their component - needed for smooth movement rendering
  if (entity.type === 'ENEMY') {
    const enemyComp = entity.components['ENEMY'] as EnemyComponentData | undefined;
    if (enemyComp?.position) {
      return enemyComp.position;
    }
  }

  // Dropped items have position in their component
  if (entity.type === 'DROPPED_ITEM') {
    const droppedComp = entity.components['DROPPED_ITEM'] as DroppedItemComponentData | undefined;
    if (droppedComp?.position) {
      return droppedComp.position;
    }
  }

  // Shelters have position in their component
  if (entity.type === 'SHELTER') {
    const shelterComp = entity.components['SHELTER'] as ShelterComponentData | undefined;
    if (shelterComp?.position) {
      return shelterComp.position;
    }
  }

  // Default: use hash-based positioning for entities without explicit positions
  return getEntityPosition(entity.id, gridSize);
}

/**
 * EntityRenderer - Renders all entities with random scatter positioning.
 */
export const EntityRenderer = memo(function EntityRenderer({
  entities,
  gridSize,
  onEntityHover,
  isInteractive,
}: EntityRendererProps) {
  // Track which entity is currently hovered for tooltip
  const [hoveredEntity, setHoveredEntity] = useState<SerializedEntity | null>(null);
  // Track mouse position for tooltip positioning
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  // Get recent events and current tick for trade indicators
  // Using useShallow to prevent unnecessary re-renders when unrelated state changes
  const { recentEvents, currentTick } = useSimulationStore(
    useShallow((state) => ({
      recentEvents: state.recentEvents,
      currentTick: state.state?.tick ?? 0,
    }))
  );

  // Compute recently traded participants from events
  // Memoized to avoid recalculating on every render
  const recentlyTradedParticipants = useMemo(() => {
    const tradeMap: Record<string, { tick: number; type: 'buy' | 'sell' }> = {};

    for (const event of recentEvents) {
      if (event.type === 'FOOD_TRADE' && currentTick - event.tick <= 3) {
        if (event.sourceEntityId) {
          tradeMap[event.sourceEntityId] = { tick: event.tick, type: 'sell' };
        }
        if (event.targetEntityId) {
          tradeMap[event.targetEntityId] = { tick: event.tick, type: 'buy' };
        }
      }
    }

    return tradeMap;
  }, [recentEvents, currentTick]);

  /**
   * Calculate positions and visual properties for all entities.
   * Includes life stage for participants, farm state for plots,
   * mine state/progress for mines, and trade activity status.
   * Memoized to avoid recalculating on every render.
   */
  const entityPositions = useMemo(() => {
    return entities.map((entity) => {
      const mineInfo = getMineInfo(entity);
      // Check if this participant recently traded food (using object property access)
      const tradeInfo = recentlyTradedParticipants[entity.id];
      return {
        entity,
        position: getEntityPositionFromEntity(entity, gridSize),
        lifeStage: getLifeStage(entity),
        farmState: getFarmState(entity),
        mineState: mineInfo?.state,
        mineProgress: mineInfo?.progress,
        isTrading: !!tradeInfo,
        tradeType: tradeInfo?.type,
      };
    });
  }, [entities, gridSize, recentlyTradedParticipants]);

  /**
   * Handle mouse enter on an entity.
   */
  const handleMouseEnter = useCallback(
    (entity: SerializedEntity, x: number, y: number) => {
      if (!isInteractive) return;
      setHoveredEntity(entity);
      setMousePos({ x, y });
      onEntityHover(entity.id);
    },
    [isInteractive, onEntityHover]
  );

  /**
   * Handle mouse leave on an entity.
   */
  const handleMouseLeave = useCallback(() => {
    setHoveredEntity(null);
    onEntityHover(null);
  }, [onEntityHover]);

  return (
    <>
      {/* Render all entities */}
      {entityPositions.map(({ entity, position, lifeStage, farmState, mineState, mineProgress, isTrading, tradeType }) => (
        <div
          key={entity.id}
          className="absolute"
          style={{
            left: position.x - SPRITE_SIZE / 2,
            top: position.y - SPRITE_SIZE / 2,
            cursor: isInteractive ? 'pointer' : 'default',
            // Smooth movement transition instead of teleporting
            transition: 'left 0.4s ease-out, top 0.4s ease-out',
          }}
          onMouseEnter={() => handleMouseEnter(entity, position.x, position.y)}
          onMouseLeave={handleMouseLeave}
        >
          <EntitySprite
            type={entity.type}
            size={SPRITE_SIZE}
            isHovered={hoveredEntity?.id === entity.id}
            lifeStage={lifeStage}
            farmState={farmState}
            mineState={mineState}
            mineProgress={mineProgress}
            isTrading={isTrading}
            tradeType={tradeType}
          />
        </div>
      ))}

      {/* Tooltip for hovered entity */}
      {hoveredEntity && isInteractive && (
        <EntityTooltip
          entity={hoveredEntity}
          x={mousePos.x}
          y={mousePos.y}
        />
      )}
    </>
  );
});

export default EntityRenderer;
