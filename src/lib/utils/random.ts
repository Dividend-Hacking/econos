/**
 * Seeded Random Number Generator
 *
 * Provides deterministic random number generation for reproducible simulations.
 * Uses a mulberry32 PRNG algorithm which is fast and has good statistical properties.
 *
 * The same seed will always produce the same sequence of numbers, allowing
 * simulations to be replayed exactly.
 */

/**
 * Creates a seeded random number generator using mulberry32 algorithm.
 * This is a fast, high-quality 32-bit PRNG.
 *
 * @param seed - The seed value for reproducibility
 * @returns A function that returns random numbers between 0 and 1
 */
function mulberry32(seed: number): () => number {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * SeededRandom class - Provides various random generation utilities.
 *
 * All methods use the internal seeded generator for reproducibility.
 * Create one instance per simulation and pass it to systems that need randomness.
 *
 * @example
 * const rng = new SeededRandom(12345);
 * rng.next(); // Always returns same value for seed 12345
 * rng.nextInt(1, 100); // Random integer between 1 and 100
 */
export class SeededRandom {
  private generator: () => number;
  private initialSeed: number;
  private callCount: number = 0;

  /**
   * Creates a new seeded random generator.
   *
   * @param seed - The seed value. Use the same seed to reproduce results.
   */
  constructor(seed: number) {
    this.initialSeed = seed;
    this.generator = mulberry32(seed);
  }

  /**
   * Returns the next random number between 0 (inclusive) and 1 (exclusive).
   *
   * @returns A random number in [0, 1)
   */
  next(): number {
    this.callCount++;
    return this.generator();
  }

  /**
   * Returns a random integer between min (inclusive) and max (inclusive).
   *
   * @param min - Minimum value (inclusive)
   * @param max - Maximum value (inclusive)
   * @returns A random integer in [min, max]
   */
  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  /**
   * Returns a random float between min and max.
   *
   * @param min - Minimum value
   * @param max - Maximum value
   * @returns A random float in [min, max)
   */
  nextFloat(min: number, max: number): number {
    return this.next() * (max - min) + min;
  }

  /**
   * Returns true with the given probability.
   *
   * @param probability - Probability of returning true (0 to 1)
   * @returns True with the given probability
   *
   * @example
   * rng.chance(0.5); // 50% chance of true
   * rng.chance(0.1); // 10% chance of true
   */
  chance(probability: number): boolean {
    return this.next() < probability;
  }

  /**
   * Picks a random element from an array.
   *
   * @param array - The array to pick from
   * @returns A random element, or undefined if array is empty
   */
  pick<T>(array: T[]): T | undefined {
    if (array.length === 0) return undefined;
    return array[this.nextInt(0, array.length - 1)];
  }

  /**
   * Shuffles an array in place using Fisher-Yates algorithm.
   *
   * @param array - The array to shuffle
   * @returns The same array, now shuffled
   */
  shuffle<T>(array: T[]): T[] {
    for (let i = array.length - 1; i > 0; i--) {
      const j = this.nextInt(0, i);
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  /**
   * Returns a random sample of elements from an array.
   *
   * @param array - The array to sample from
   * @param count - Number of elements to sample
   * @returns A new array with the sampled elements
   */
  sample<T>(array: T[], count: number): T[] {
    const shuffled = [...array];
    this.shuffle(shuffled);
    return shuffled.slice(0, Math.min(count, array.length));
  }

  /**
   * Generates a random number from a normal (Gaussian) distribution.
   * Uses Box-Muller transform.
   *
   * @param mean - The mean of the distribution
   * @param stdDev - The standard deviation
   * @returns A random number from the normal distribution
   */
  nextGaussian(mean: number = 0, stdDev: number = 1): number {
    const u1 = this.next();
    const u2 = this.next();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    return mean + z * stdDev;
  }

  /**
   * Generates a random number from an exponential distribution.
   *
   * @param lambda - The rate parameter (1/mean)
   * @returns A random number from the exponential distribution
   */
  nextExponential(lambda: number = 1): number {
    return -Math.log(1 - this.next()) / lambda;
  }

  /**
   * Selects an index based on weighted probabilities.
   *
   * @param weights - Array of weights (don't need to sum to 1)
   * @returns The selected index
   *
   * @example
   * rng.weightedChoice([0.5, 0.3, 0.2]); // 50% chance of 0, 30% of 1, 20% of 2
   */
  weightedChoice(weights: number[]): number {
    const total = weights.reduce((sum, w) => sum + w, 0);
    let random = this.next() * total;

    for (let i = 0; i < weights.length; i++) {
      random -= weights[i];
      if (random <= 0) return i;
    }

    return weights.length - 1;
  }

  /**
   * Generates wealth using a Pareto distribution (for realistic wealth inequality).
   *
   * @param minimum - Minimum wealth value
   * @param alpha - Shape parameter (lower = more inequality, typically 1-3)
   * @returns A random wealth value
   */
  nextPareto(minimum: number, alpha: number = 1.5): number {
    return minimum / Math.pow(this.next(), 1 / alpha);
  }

  /**
   * Resets the generator to its initial state.
   * After reset, the sequence will repeat exactly.
   */
  reset(): void {
    this.generator = mulberry32(this.initialSeed);
    this.callCount = 0;
  }

  /**
   * Gets the number of random numbers generated since creation or last reset.
   */
  getCallCount(): number {
    return this.callCount;
  }

  /**
   * Gets the initial seed used to create this generator.
   */
  getSeed(): number {
    return this.initialSeed;
  }
}

/**
 * Creates a new SeededRandom instance with an optional seed.
 * If no seed is provided, uses the current timestamp.
 *
 * @param seed - Optional seed value
 * @returns A new SeededRandom instance
 */
export function createRandom(seed?: number): SeededRandom {
  return new SeededRandom(seed ?? Date.now());
}
