/**
 * Base Configuration Preset
 *
 * This is the default, balanced economic configuration.
 * It provides a realistic starting point for understanding basic economic mechanics.
 *
 * This preset features:
 * - Moderate population with realistic demographics
 * - Balanced tax rates (similar to real mixed economies)
 * - Standard fractional reserve banking
 * - Variety of resources and production chains
 *
 * Use this preset as a baseline for creating custom scenarios.
 */

import type { SimulationConfig } from '@/types';

/**
 * Base preset configuration - a balanced starting economy.
 *
 * Good for:
 * - Learning economic mechanics
 * - Testing system interactions
 * - Baseline for comparisons
 */
export const basePreset: SimulationConfig = {
  // Metadata
  name: 'Base Economy',
  description: 'A balanced, realistic economy for learning and experimentation',
  version: '1.0.0',

  // Time settings
  // 1000ms per tick, 1 tick per simulated day
  tickRate: 1000,
  ticksPerDay: 1,

  // World configuration
  world: {
    // Mineral deposits (total extractable over simulation lifetime)
    mineralDeposits: {
      iron: 1000000,
      copper: 500000,
      coal: 800000,
      oil: 600000,
      gold: 10000,
    },
    // Agricultural capacity
    arableLandUnits: 10000,
    // Whether seasons affect agriculture
    hasSeasons: false,
  },

  // Population settings
  population: {
    // Start with 1 participant (balancing for sustainable growth)
    initialCount: 1,
    // Age distribution (working age adults)
    ageDistribution: {
      min: 18,
      max: 65,
      mean: 38,
    },
    // Skill distribution (should sum to 1)
    skillDistribution: {
      MINING: 0.15,
      FARMING: 0.25,
      INDUSTRIAL: 0.35,
      SERVICE: 0.25,
    },
    // Initial wealth distribution ($0 - economy starts with no money)
    wealthDistribution: {
      min: 0,
      max: 0,
      gini: 0, // Everyone starts equal at $0
    },
    // Demographics (per 1000 per tick)
    birthRate: 0.03,
    deathRate: 0.02,
  },

  // Government configuration
  government: {
    // Starting treasury ($0 - government gets money from taxes only)
    initialTreasury: 0,
    // Tax rates (0-1)
    incomeTaxRate: 0.22,
    salesTaxRate: 0.08,
    wealthTaxRate: 0.01,
    corporateTaxRate: 0.21,
    // Spending rates
    stimulusRate: 0.05, // 5% of treasury as stimulus
    infrastructureSpending: 10000,
    // Departure tax (50% of wealth when emigrating)
    departureTaxRate: 0.5,
  },

  // Central bank configuration (gold standard - no fiat creation)
  centralBank: {
    initialReserves: 0, // $0 - CB gets gold reserves only
    initialMoneySupply: 0, // Money enters via gold mining
    benchmarkInterestRate: 0.05, // 5%
    reserveRequirement: 0.10, // 10%
    inflationTarget: 0.02, // 2%
  },

  // Banking system configuration
  banking: {
    initialCapital: 0, // $0 - banks accumulate capital from deposits
    depositInterestRate: 0.02, // 2%
    loanInterestRate: 0.07, // 7%
    maxLTV: 0.80, // 80% loan-to-value
    maxDTI: 0.43, // 43% debt-to-income
    reserveRatio: 0.10, // 10% reserves
  },

  // Resource definitions
  resources: {
    // Mineral resources (non-renewable)
    minerals: [
      {
        name: 'Iron Ore',
        unit: 'tons',
        basePrice: 100,
        extractionRate: 1.0,
        laborCostPerUnit: 5,
      },
      {
        name: 'Copper',
        unit: 'tons',
        basePrice: 250,
        extractionRate: 0.8,
        laborCostPerUnit: 8,
      },
      {
        name: 'Coal',
        unit: 'tons',
        basePrice: 50,
        extractionRate: 1.5,
        laborCostPerUnit: 3,
      },
      {
        name: 'Oil',
        unit: 'barrels',
        basePrice: 80,
        extractionRate: 2.0,
        laborCostPerUnit: 2,
      },
      {
        name: 'Gold',
        unit: 'ounces',
        basePrice: 2000,
        extractionRate: 0.1,
        laborCostPerUnit: 50,
      },
    ],

    // Grown resources (renewable)
    grown: [
      // Nutritional (food)
      {
        name: 'Wheat',
        unit: 'bushels',
        basePrice: 8,
        growthTime: 90, // 90 ticks to grow
        yieldPerHarvest: 100,
        isNutritional: true,
        nutritionalValue: 10,
        laborCostPerUnit: 0.5,
      },
      {
        name: 'Vegetables',
        unit: 'crates',
        basePrice: 15,
        growthTime: 60,
        yieldPerHarvest: 50,
        isNutritional: true,
        nutritionalValue: 15,
        laborCostPerUnit: 1,
      },
      {
        name: 'Meat',
        unit: 'lbs',
        basePrice: 12,
        growthTime: 180,
        yieldPerHarvest: 200,
        isNutritional: true,
        nutritionalValue: 25,
        laborCostPerUnit: 2,
      },
      // Industrial (not food)
      {
        name: 'Lumber',
        unit: 'board-feet',
        basePrice: 5,
        growthTime: 365, // 1 year
        yieldPerHarvest: 500,
        isNutritional: false,
        laborCostPerUnit: 1,
      },
      {
        name: 'Cotton',
        unit: 'bales',
        basePrice: 100,
        growthTime: 120,
        yieldPerHarvest: 20,
        isNutritional: false,
        laborCostPerUnit: 3,
      },
      {
        name: 'Rubber',
        unit: 'tons',
        basePrice: 200,
        growthTime: 180,
        yieldPerHarvest: 10,
        isNutritional: false,
        laborCostPerUnit: 5,
      },
    ],

    // Refined resources (processed from minerals/grown)
    refined: [
      {
        name: 'Steel',
        unit: 'tons',
        basePrice: 500,
        inputs: { 'Iron Ore': 3, 'Coal': 1 },
        outputQuantity: 1,
        processingTime: 5,
        laborCost: 10,
      },
      {
        name: 'Copper Wire',
        unit: 'spools',
        basePrice: 100,
        inputs: { 'Copper': 1 },
        outputQuantity: 10,
        processingTime: 2,
        laborCost: 5,
      },
      {
        name: 'Fuel',
        unit: 'gallons',
        basePrice: 4,
        inputs: { 'Oil': 1 },
        outputQuantity: 20,
        processingTime: 1,
        laborCost: 2,
      },
      {
        name: 'Processed Lumber',
        unit: 'units',
        basePrice: 20,
        inputs: { 'Lumber': 10 },
        outputQuantity: 5,
        processingTime: 3,
        laborCost: 3,
      },
      {
        name: 'Textiles',
        unit: 'yards',
        basePrice: 25,
        inputs: { 'Cotton': 1 },
        outputQuantity: 50,
        processingTime: 4,
        laborCost: 4,
      },
    ],

    // Manufactured resources (final products)
    manufactured: [
      // Productive (become assets or used in production)
      {
        name: 'Machinery',
        unit: 'units',
        basePrice: 5000,
        inputs: { Steel: 5, 'Copper Wire': 10 },
        outputQuantity: 1,
        manufacturingTime: 10,
        laborCost: 50,
        isProductive: true,
      },
      {
        name: 'Tools',
        unit: 'sets',
        basePrice: 200,
        inputs: { Steel: 1 },
        outputQuantity: 5,
        manufacturingTime: 3,
        laborCost: 10,
        isProductive: true,
      },
      {
        name: 'Building Materials',
        unit: 'pallets',
        basePrice: 500,
        inputs: { Steel: 2, 'Processed Lumber': 5 },
        outputQuantity: 1,
        manufacturingTime: 5,
        laborCost: 15,
        isProductive: true,
      },
      // Asset-building equipment
      {
        name: 'Mining Equipment',
        unit: 'sets',
        basePrice: 3000,
        inputs: { Steel: 3, Machinery: 1 },
        outputQuantity: 1,
        manufacturingTime: 8,
        laborCost: 30,
        isProductive: true,
      },
      {
        name: 'Farm Equipment',
        unit: 'sets',
        basePrice: 2000,
        inputs: { Steel: 2, Machinery: 1 },
        outputQuantity: 1,
        manufacturingTime: 6,
        laborCost: 20,
        isProductive: true,
      },
      {
        name: 'Industrial Machinery',
        unit: 'units',
        basePrice: 8000,
        inputs: { Steel: 8, 'Copper Wire': 15, Machinery: 2 },
        outputQuantity: 1,
        manufacturingTime: 15,
        laborCost: 60,
        isProductive: true,
      },
      // Desired (consumed by participants)
      {
        name: 'Clothing',
        unit: 'items',
        basePrice: 50,
        inputs: { 'Textiles': 2 },
        outputQuantity: 5,
        manufacturingTime: 2,
        laborCost: 5,
        isProductive: false,
        utilityValue: 10,
      },
      {
        name: 'Electronics',
        unit: 'units',
        basePrice: 500,
        inputs: { 'Copper Wire': 5, 'Steel': 1 },
        outputQuantity: 1,
        manufacturingTime: 5,
        laborCost: 20,
        isProductive: false,
        utilityValue: 25,
      },
      {
        name: 'Furniture',
        unit: 'pieces',
        basePrice: 300,
        inputs: { 'Processed Lumber': 3, 'Textiles': 1 },
        outputQuantity: 1,
        manufacturingTime: 4,
        laborCost: 15,
        isProductive: false,
        utilityValue: 20,
      },
      {
        name: 'Vehicles',
        unit: 'units',
        basePrice: 25000,
        inputs: { Steel: 10, Rubber: 2, Electronics: 5 },
        outputQuantity: 1,
        manufacturingTime: 20,
        laborCost: 100,
        isProductive: false,
        utilityValue: 50,
      },
      // Gold-consuming products (prevent inflation by removing gold from economy)
      {
        name: 'Jewelry',
        unit: 'pieces',
        basePrice: 500,
        inputs: { Gold: 0.1, 'Copper Wire': 1 },
        outputQuantity: 1,
        manufacturingTime: 5,
        laborCost: 25,
        isProductive: false,
        utilityValue: 40,
      },
      {
        name: 'Luxury Electronics',
        unit: 'units',
        basePrice: 2000,
        inputs: { Gold: 0.2, 'Copper Wire': 10, Steel: 2 },
        outputQuantity: 1,
        manufacturingTime: 10,
        laborCost: 50,
        isProductive: false,
        utilityValue: 60,
      },
    ],
  },

  // Asset definitions
  assets: {
    // Mining assets
    mining: [
      {
        name: 'Basic Mine',
        level: 1,
        maxLevel: 5,
        basePrice: 10000,
        operators: 5,
        outputType: 'mineral',
        baseProductionRate: 10,
        efficiencyMultiplier: 1.0,
        maxHealth: 100,
        decayRate: 0.1,
        buildCost: { 'Building Materials': 10, 'Machinery': 2 },
      },
      {
        name: 'Industrial Mine',
        level: 3,
        maxLevel: 5,
        basePrice: 50000,
        operators: 10,
        outputType: 'mineral',
        baseProductionRate: 50,
        efficiencyMultiplier: 1.5,
        maxHealth: 150,
        decayRate: 0.15,
        buildCost: { 'Building Materials': 30, 'Machinery': 10 },
      },
    ],

    // Farming assets
    farming: [
      {
        name: 'Small Farm',
        level: 1,
        maxLevel: 5,
        basePrice: 5000,
        operators: 2,
        outputType: 'grown',
        baseProductionRate: 20,
        efficiencyMultiplier: 1.0,
        maxHealth: 80,
        decayRate: 0.05,
        buildCost: { 'Building Materials': 5, 'Tools': 2 },
      },
      {
        name: 'Large Farm',
        level: 2,
        maxLevel: 5,
        basePrice: 20000,
        operators: 5,
        outputType: 'grown',
        baseProductionRate: 100,
        efficiencyMultiplier: 1.3,
        maxHealth: 100,
        decayRate: 0.08,
        buildCost: { 'Building Materials': 15, 'Machinery': 3, 'Tools': 5 },
      },
    ],

    // Industrial assets
    industrial: [
      {
        name: 'Workshop',
        level: 1,
        maxLevel: 5,
        basePrice: 8000,
        operators: 3,
        outputType: 'refined',
        baseProductionRate: 5,
        efficiencyMultiplier: 1.0,
        maxHealth: 90,
        decayRate: 0.08,
        buildCost: { 'Building Materials': 8, 'Tools': 5 },
      },
      {
        name: 'Factory',
        level: 2,
        maxLevel: 5,
        basePrice: 50000,
        operators: 15,
        outputType: 'manufactured',
        baseProductionRate: 20,
        efficiencyMultiplier: 1.4,
        maxHealth: 120,
        decayRate: 0.12,
        buildCost: { 'Building Materials': 25, 'Machinery': 15 },
      },
      {
        name: 'Industrial Complex',
        level: 4,
        maxLevel: 5,
        basePrice: 200000,
        operators: 50,
        outputType: 'manufactured',
        baseProductionRate: 100,
        efficiencyMultiplier: 2.0,
        maxHealth: 200,
        decayRate: 0.2,
        buildCost: { 'Building Materials': 100, 'Machinery': 50, 'Steel': 200 },
      },
    ],
  },

  // Random seed for reproducibility
  seed: 42,
};

/**
 * Gets the base preset configuration.
 *
 * @returns A fresh copy of the base preset
 */
export function getBasePreset(): SimulationConfig {
  return JSON.parse(JSON.stringify(basePreset));
}
