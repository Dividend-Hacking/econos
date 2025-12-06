/**
 * Clock - Simulation Time Management
 *
 * The Clock manages the progression of time in the simulation.
 * All time in the simulation is measured in "ticks" - discrete time steps.
 *
 * The Clock provides:
 * - Tick tracking and progression
 * - Conversion between ticks and simulated time (days, months, years)
 * - Real-time tick rate for auto-run mode
 *
 * Time Scale:
 * - 1 tick = some fraction of a simulated day (configurable via ticksPerDay)
 * - Default: 1 tick = 1 day
 */

import type { Tick } from '@/types';

/**
 * Clock configuration options.
 */
export interface ClockConfig {
  /** Milliseconds between ticks in real-time mode (default: 1000ms) */
  tickRate: number;
  /** Number of simulation ticks per simulated day (default: 1) */
  ticksPerDay: number;
  /** Starting tick (default: 0) */
  startTick: number;
}

/**
 * Default clock configuration.
 */
const DEFAULT_CONFIG: ClockConfig = {
  tickRate: 1000,
  ticksPerDay: 1,
  startTick: 0,
};

/**
 * Clock class for managing simulation time.
 *
 * @example
 * const clock = new Clock({ tickRate: 500, ticksPerDay: 1 });
 * clock.tick(); // Advance by one tick
 * console.log(clock.getCurrentDay()); // Get current simulated day
 */
export class Clock {
  /** Current tick number */
  private currentTick: Tick;

  /** Milliseconds between ticks in real-time mode */
  private tickRate: number;

  /** Number of ticks per simulated day */
  private ticksPerDay: number;

  /** Timestamp of last tick (for real-time tracking) */
  private lastTickTime: number = 0;

  /** Total elapsed real time in ms */
  private elapsedRealTime: number = 0;

  /**
   * Creates a new Clock instance.
   *
   * @param config - Clock configuration options
   */
  constructor(config: Partial<ClockConfig> = {}) {
    const fullConfig = { ...DEFAULT_CONFIG, ...config };
    this.currentTick = fullConfig.startTick;
    this.tickRate = fullConfig.tickRate;
    this.ticksPerDay = fullConfig.ticksPerDay;
  }

  /**
   * Advances the clock by one tick.
   * Call this each simulation step.
   */
  tick(): void {
    const now = Date.now();
    if (this.lastTickTime > 0) {
      this.elapsedRealTime += now - this.lastTickTime;
    }
    this.lastTickTime = now;
    this.currentTick++;
  }

  /**
   * Gets the current tick number.
   *
   * @returns The current tick
   */
  getCurrentTick(): Tick {
    return this.currentTick;
  }

  /**
   * Gets the current simulated day.
   * Day 0 is the first day of the simulation.
   *
   * @returns The current day number
   */
  getCurrentDay(): number {
    return Math.floor(this.currentTick / this.ticksPerDay);
  }

  /**
   * Gets the current simulated month (30 days per month).
   *
   * @returns The current month number (0-indexed)
   */
  getCurrentMonth(): number {
    return Math.floor(this.getCurrentDay() / 30);
  }

  /**
   * Gets the current simulated year (365 days per year).
   *
   * @returns The current year number (0-indexed)
   */
  getCurrentYear(): number {
    return Math.floor(this.getCurrentDay() / 365);
  }

  /**
   * Gets the day of the year (0-364).
   *
   * @returns The current day within the year
   */
  getDayOfYear(): number {
    return this.getCurrentDay() % 365;
  }

  /**
   * Gets the month of the year (0-11).
   *
   * @returns The current month within the year
   */
  getMonthOfYear(): number {
    return Math.floor(this.getDayOfYear() / 30) % 12;
  }

  /**
   * Gets the current season (for agricultural simulations).
   *
   * @returns The current season: 'spring' | 'summer' | 'fall' | 'winter'
   */
  getSeason(): 'spring' | 'summer' | 'fall' | 'winter' {
    const month = this.getMonthOfYear();
    if (month >= 2 && month <= 4) return 'spring';
    if (month >= 5 && month <= 7) return 'summer';
    if (month >= 8 && month <= 10) return 'fall';
    return 'winter';
  }

  /**
   * Checks if this is the start of a new day.
   *
   * @returns True if this tick is the first tick of a new day
   */
  isNewDay(): boolean {
    return this.currentTick % this.ticksPerDay === 0;
  }

  /**
   * Checks if this is the start of a new month.
   *
   * @returns True if this tick is the first tick of a new month
   */
  isNewMonth(): boolean {
    const ticksPerMonth = this.ticksPerDay * 30;
    return this.currentTick % ticksPerMonth === 0;
  }

  /**
   * Checks if this is the start of a new year.
   *
   * @returns True if this tick is the first tick of a new year
   */
  isNewYear(): boolean {
    const ticksPerYear = this.ticksPerDay * 365;
    return this.currentTick % ticksPerYear === 0;
  }

  /**
   * Converts a number of days to ticks.
   *
   * @param days - Number of days
   * @returns Equivalent number of ticks
   */
  daysToTicks(days: number): Tick {
    return Math.floor(days * this.ticksPerDay);
  }

  /**
   * Converts a number of ticks to days.
   *
   * @param ticks - Number of ticks
   * @returns Equivalent number of days
   */
  ticksToDays(ticks: Tick): number {
    return ticks / this.ticksPerDay;
  }

  /**
   * Gets the configured tick rate in milliseconds.
   *
   * @returns Milliseconds per tick in real-time mode
   */
  getTickRate(): number {
    return this.tickRate;
  }

  /**
   * Sets a new tick rate.
   *
   * @param rate - New tick rate in milliseconds
   */
  setTickRate(rate: number): void {
    this.tickRate = rate;
  }

  /**
   * Gets the ticks per day setting.
   *
   * @returns Number of ticks per simulated day
   */
  getTicksPerDay(): number {
    return this.ticksPerDay;
  }

  /**
   * Sets the clock to a specific tick.
   * Use with caution - this can break causality in the simulation.
   *
   * @param tick - The tick to set
   */
  setTick(tick: Tick): void {
    this.currentTick = tick;
  }

  /**
   * Gets the total elapsed real time since the simulation started.
   *
   * @returns Elapsed time in milliseconds
   */
  getElapsedRealTime(): number {
    return this.elapsedRealTime;
  }

  /**
   * Formats the current simulation time as a human-readable string.
   *
   * @returns Formatted time string like "Year 1, Month 3, Day 15"
   */
  formatTime(): string {
    return `Year ${this.getCurrentYear() + 1}, Month ${this.getMonthOfYear() + 1}, Day ${(this.getDayOfYear() % 30) + 1}`;
  }

  /**
   * Resets the clock to its initial state.
   *
   * @param startTick - Optional tick to reset to (default: 0)
   */
  reset(startTick: Tick = 0): void {
    this.currentTick = startTick;
    this.lastTickTime = 0;
    this.elapsedRealTime = 0;
  }

  /**
   * Serializes the clock state for persistence.
   *
   * @returns Serialized clock data
   */
  serialize(): { currentTick: Tick; tickRate: number; ticksPerDay: number } {
    return {
      currentTick: this.currentTick,
      tickRate: this.tickRate,
      ticksPerDay: this.ticksPerDay,
    };
  }

  /**
   * Restores clock state from serialized data.
   *
   * @param data - Previously serialized clock data
   */
  deserialize(data: { currentTick: Tick; tickRate: number; ticksPerDay: number }): void {
    this.currentTick = data.currentTick;
    this.tickRate = data.tickRate;
    this.ticksPerDay = data.ticksPerDay;
  }
}
