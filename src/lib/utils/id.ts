/**
 * Entity ID Generation Utility
 *
 * Generates unique identifiers for entities in the simulation.
 * Uses UUID v4 for guaranteed uniqueness across simulation instances.
 *
 * Format: {prefix}_{uuid}
 * Example: PARTICIPANT_a1b2c3d4-e5f6-7890-abcd-ef1234567890
 */

import { v4 as uuidv4 } from 'uuid';
import type { EntityType, EntityId } from '@/types';

/**
 * Generates a unique entity ID with an optional type prefix.
 * The prefix makes IDs more readable and debuggable.
 *
 * @param type - Optional entity type to prefix the ID
 * @returns A unique entity identifier string
 *
 * @example
 * generateEntityId('PARTICIPANT') // "PARTICIPANT_a1b2c3d4-..."
 * generateEntityId() // "a1b2c3d4-e5f6-..."
 */
export function generateEntityId(type?: EntityType): EntityId {
  const uuid = uuidv4();
  return type ? `${type}_${uuid}` : uuid;
}

/**
 * Generates a unique ID for events.
 * Events use a simpler format without type prefix.
 *
 * @returns A unique event identifier string
 */
export function generateEventId(): string {
  return `EVT_${uuidv4()}`;
}

/**
 * Generates a unique ID for loans.
 *
 * @returns A unique loan identifier string
 */
export function generateLoanId(): string {
  return `LOAN_${uuidv4()}`;
}

/**
 * Extracts the entity type from a prefixed ID.
 * Returns undefined if the ID doesn't have a type prefix.
 *
 * @param id - The entity ID to parse
 * @returns The entity type or undefined
 *
 * @example
 * getTypeFromId("PARTICIPANT_abc123") // "PARTICIPANT"
 * getTypeFromId("abc123") // undefined
 */
export function getTypeFromId(id: EntityId): EntityType | undefined {
  const parts = id.split('_');
  if (parts.length >= 2) {
    const possibleType = parts[0] as EntityType;
    // Validate it's a known entity type
    const validTypes: EntityType[] = [
      'PARTICIPANT',
      'GOVERNMENT',
      'CENTRAL_BANK',
      'BANKING_SYSTEM',
      'MINERAL_RESOURCE',
      'GROWN_RESOURCE',
      'REFINED_RESOURCE',
      'MANUFACTURED_RESOURCE',
      'ASSET',
    ];
    if (validTypes.includes(possibleType)) {
      return possibleType;
    }
  }
  return undefined;
}

/**
 * Validates that a string is a valid entity ID format.
 * Valid IDs are either UUIDs or TYPE_UUID format.
 *
 * @param id - The string to validate
 * @returns True if the ID is valid
 */
export function isValidEntityId(id: string): boolean {
  // UUID v4 pattern
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  // Prefixed pattern
  const prefixedPattern = /^[A-Z_]+_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  return uuidPattern.test(id) || prefixedPattern.test(id);
}
