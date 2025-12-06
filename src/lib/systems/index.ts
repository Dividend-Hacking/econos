/**
 * Simulation Systems
 *
 * Systems contain the logic that operates on entities each tick.
 * Each system focuses on one aspect of the simulation:
 *
 * - PopulationSystem: Birth and death of participants
 * - LaborSystem: Work assignment and wage payment
 * - AssetSystem: Asset building, ownership, and operation
 * - ProductionSystem: Resource extraction and creation
 * - ConsumptionSystem: Resource consumption by participants
 * - MarketSystem: Trading and price discovery
 * - BankingSystem: Deposits, loans, and interest
 * - MonetarySystem: Central bank operations
 * - FiscalSystem: Taxes and government spending
 * - DecaySystem: Asset depreciation
 *
 * Systems are executed in priority order each tick.
 */

export { PopulationSystem } from './PopulationSystem';
export { LaborSystem } from './LaborSystem';
export { AssetSystem } from './AssetSystem';
export { ProductionSystem } from './ProductionSystem';
export { ConsumptionSystem } from './ConsumptionSystem';
export { MarketSystem } from './MarketSystem';
export { BankingSystem } from './BankingSystem';
export { MonetarySystem } from './MonetarySystem';
export { FiscalSystem } from './FiscalSystem';
export { DecaySystem } from './DecaySystem';

/**
 * System priorities (lower = runs earlier).
 * Order matters for causality.
 */
export const SYSTEM_PRIORITIES = {
  POPULATION: 100,   // First: update population
  LABOR: 200,        // Second: assign workers
  ASSETS: 250,       // Third: manage assets and operators
  PRODUCTION: 300,   // Fourth: produce resources
  MARKET: 400,       // Fifth: trade resources
  CONSUMPTION: 500,  // Sixth: consume resources
  BANKING: 600,      // Seventh: process banking
  MONETARY: 700,     // Eighth: central bank operations
  FISCAL: 800,       // Ninth: collect taxes, distribute spending
  DECAY: 900,        // Last: asset decay
} as const;
