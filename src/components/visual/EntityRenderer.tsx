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
 * - Position-aware rendering for animals and farm plots
 * - Hover detection for tooltip display
 * - Memoized for performance with many entities
 */

'use client';

import { memo, useMemo, useState, useCallback } from 'react';
import type { SerializedEntity, EntityId, LifeStage, FarmState, LifespanComponentData, FarmPlotComponentData, AnimalComponentData } from '@/types';
import { EntitySprite } from './EntitySprite';
import { EntityTooltip } from './EntityTooltip';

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
 * Gets the position for an entity.
 * Animals and farm plots use their stored position; others use hash-based positioning.
 *
 * @param entity - The entity to position
 * @param gridSize - The size of the grid
 * @returns The position coordinates
 */
function getEntityPositionFromEntity(entity: SerializedEntity, gridSize: number): { x: number; y: number } {
  // Check if entity has a position in its component (animals and farm plots)
  if (entity.type === 'ANIMAL') {
    const animalComp = entity.components['ANIMAL'] as AnimalComponentData | undefined;
    if (animalComp?.position) {
      return animalComp.position;
    }
  }

  if (entity.type === 'FARM_PLOT') {
    const farmComp = entity.components['FARM_PLOT'] as FarmPlotComponentData | undefined;
    if (farmComp?.position) {
      return farmComp.position;
    }
  }

  // Default: use hash-based positioning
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

  /**
   * Calculate positions and visual properties for all entities.
   * Memoized to avoid recalculating on every render.
   */
  const entityPositions = useMemo(() => {
    return entities.map((entity) => ({
      entity,
      position: getEntityPositionFromEntity(entity, gridSize),
      lifeStage: getLifeStage(entity),
      farmState: getFarmState(entity),
    }));
  }, [entities, gridSize]);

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
      {entityPositions.map(({ entity, position, lifeStage, farmState }) => (
        <div
          key={entity.id}
          className="absolute"
          style={{
            left: position.x - SPRITE_SIZE / 2,
            top: position.y - SPRITE_SIZE / 2,
            cursor: isInteractive ? 'pointer' : 'default',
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
