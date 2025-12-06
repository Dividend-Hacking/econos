/**
 * Simulation Systems
 *
 * Systems contain the logic that operates on entities each tick.
 * Each system focuses on one aspect of the simulation:
 *
 * - PopulationSystem: Aging and death of participants
 * - ReproductionSystem: Birth of new children from adult participants
 * - LaborSystem: Work assignment and wage payment
 * - AssetSystem: Asset building, ownership, and operation
 * - FarmingSystem: Farm plot management and harvesting
 * - ProductionSystem: Resource extraction and creation
 * - HuntingSystem: Animal spawning and hunting for food
 * - MarketSystem: Trading and price discovery
 * - FoodSystem: Food consumption and starvation
 * - ConsumptionSystem: Other resource consumption by participants
 * - BankingSystem: Deposits, loans, and interest
 * - MonetarySystem: Central bank operations
 * - FiscalSystem: Taxes and government spending
 * - DecaySystem: Asset depreciation
 *
 * Systems are executed in priority order each tick.
 */

export { PopulationSystem } from './PopulationSystem';
export { ReproductionSystem } from './ReproductionSystem';
export { LaborSystem } from './LaborSystem';
export { AssetSystem } from './AssetSystem';
export { FarmingSystem } from './FarmingSystem';
export { ProductionSystem } from './ProductionSystem';
export { HuntingSystem } from './HuntingSystem';
export { MarketSystem } from './MarketSystem';
export { FoodSystem } from './FoodSystem';
export { ConsumptionSystem } from './ConsumptionSystem';
export { BankingSystem } from './BankingSystem';
export { MonetarySystem } from './MonetarySystem';
export { FiscalSystem } from './FiscalSystem';
export { DecaySystem } from './DecaySystem';

/**
 * System priorities (lower = runs earlier).
 * Order matters for causality in the 10-tick lifespan model.
 *
 * Execution order:
 * 1. POPULATION: Age participants, process deaths
 * 2. REPRODUCTION: Adults create children
 * 3. LABOR: Assign workers
 * 4. ASSETS: Manage assets and operators
 * 5. FARMING: Advance farm plots, harvest crops
 * 6. PRODUCTION: Produce resources (only productive participants)
 * 7. HUNTING: Spawn animals, process hunts for food
 * 8. MARKET: Trade resources
 * 9. FOOD: Distribute food, apply starvation
 * 10. CONSUMPTION: Other resource consumption
 * 11. BANKING: Process banking operations
 * 12. MONETARY: Central bank operations
 * 13. FISCAL: Taxes and government spending
 * 14. DECAY: Asset depreciation
 */
export const SYSTEM_PRIORITIES = {
  POPULATION: 100,   // First: age participants, process deaths
  REPRODUCTION: 150, // Second: adults create children
  LABOR: 200,        // Third: assign workers
  ASSETS: 250,       // Fourth: manage assets and operators
  FARMING: 280,      // Fifth: farm plot management
  PRODUCTION: 300,   // Sixth: produce resources
  HUNTING: 350,      // Seventh: animal spawning and hunting
  MARKET: 400,       // Eighth: trade resources
  FOOD: 450,         // Ninth: food distribution and starvation
  CONSUMPTION: 500,  // Tenth: other consumption
  BANKING: 600,      // Eleventh: process banking
  MONETARY: 700,     // Twelfth: central bank operations
  FISCAL: 800,       // Thirteenth: collect taxes, distribute spending
  DECAY: 900,        // Last: asset decay
} as const;
