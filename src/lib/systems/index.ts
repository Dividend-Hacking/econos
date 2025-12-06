/**
 * Simulation Systems
 *
 * Systems contain the logic that operates on entities each tick.
 * Each system focuses on one aspect of the simulation:
 *
 * - EnemySystem: Enemy spawning, movement, and attacks
 * - ShelterSystem: Shelter construction and participant protection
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

export { EnemySystem } from './EnemySystem';
export { ShelterSystem } from './ShelterSystem';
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
 * 1. ENEMY: Spawn enemies, move toward targets, attack participants
 * 2. SHELTER: Assign endangered participants to shelters, build new shelters
 * 3. POPULATION: Age participants, process deaths
 * 4. REPRODUCTION: Adults create children
 * 5. LABOR: Assign workers
 * 6. ASSETS: Manage assets and operators
 * 7. MINING: Mine construction, extraction, collapse
 * 8. FARMING: Advance farm plots, harvest crops
 * 9. PRODUCTION: Produce resources (only productive participants)
 * 10. HUNTING: Spawn animals, process hunts for food
 * 11. MARKET: Trade resources
 * 12. FOOD: Distribute food, apply starvation
 * 13. CONSUMPTION: Other resource consumption
 * 14. BANKING: Process banking operations
 * 15. MONETARY: Central bank operations
 * 16. FISCAL: Taxes and government spending
 * 17. DECAY: Asset depreciation
 */
export const SYSTEM_PRIORITIES = {
  ENEMY: 85,         // First: enemy spawning, movement, and attacks
  SHELTER: 90,       // Second: shelter assignment and construction
  POPULATION: 100,   // Third: age participants, process deaths
  REPRODUCTION: 150, // Fourth: adults create children
  LABOR: 200,        // Fifth: assign workers
  ASSETS: 250,       // Sixth: manage assets and operators
  MINING: 275,       // Seventh: mine construction and extraction
  FARMING: 280,      // Eighth: farm plot management
  PRODUCTION: 300,   // Ninth: produce resources
  HUNTING: 350,      // Tenth: animal spawning and hunting
  MARKET: 400,       // Eleventh: trade resources
  FOOD: 450,         // Twelfth: food distribution and starvation
  CONSUMPTION: 500,  // Thirteenth: other consumption
  BANKING: 600,      // Fourteenth: process banking
  MONETARY: 700,     // Fifteenth: central bank operations
  FISCAL: 800,       // Sixteenth: collect taxes, distribute spending
  DECAY: 900,        // Last: asset decay
} as const;
