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
 * - MiningSystem: Mine construction, extraction, and collapse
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
export { MiningSystem } from './MiningSystem';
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
 * 5. MINING: Mine construction, extraction, collapse
 * 6. FARMING: Advance farm plots, harvest crops
 * 7. PRODUCTION: Produce resources (only productive participants)
 * 8. HUNTING: Spawn animals, process hunts for food
 * 9. MARKET: Trade resources
 * 10. FOOD: Distribute food, apply starvation
 * 11. CONSUMPTION: Other resource consumption
 * 12. BANKING: Process banking operations
 * 13. MONETARY: Central bank operations
 * 14. FISCAL: Taxes and government spending
 * 15. DECAY: Asset depreciation
 */
export const SYSTEM_PRIORITIES = {
  POPULATION: 100,   // First: age participants, process deaths
  REPRODUCTION: 150, // Second: adults create children
  LABOR: 200,        // Third: assign workers
  ASSETS: 250,       // Fourth: manage assets and operators
  MINING: 275,       // Fifth: mine construction and extraction
  FARMING: 280,      // Sixth: farm plot management
  PRODUCTION: 300,   // Seventh: produce resources
  HUNTING: 350,      // Eighth: animal spawning and hunting
  MARKET: 400,       // Ninth: trade resources
  FOOD: 450,         // Tenth: food distribution and starvation
  CONSUMPTION: 500,  // Eleventh: other consumption
  BANKING: 600,      // Twelfth: process banking
  MONETARY: 700,     // Thirteenth: central bank operations
  FISCAL: 800,       // Fourteenth: collect taxes, distribute spending
  DECAY: 900,        // Last: asset decay
} as const;
