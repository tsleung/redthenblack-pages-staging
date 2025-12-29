/**
 * @glass-box-publishable
 *
 * Monte Carlo Simulation for Wealth Projection (GBM Model)
 *
 * This file is part of Red then Black's open methodology.
 * It will be published to the Glass Box section of the website.
 *
 * DEPRECATION NOTICE (AUDIT-2025-001):
 * =====================================
 * This file implements Geometric Brownian Motion (GBM) which is DEPRECATED
 * for production simulations. The canonical simulation model is now deck-based
 * historical bootstrap in simulation-core.ts.
 *
 * GBM functions are retained for:
 * - Educational comparison with deck-based model
 * - Sensitivity analysis of parametric assumptions
 * - Backward compatibility during migration
 *
 * NEW CODE SHOULD USE: simulation-core.ts
 * @see simulation-core.ts for canonical return model
 * @see docs/architecture/SIMULATION_ENGINE.md for unified simulation architecture
 *
 * Key features (historical reference):
 * - Monte Carlo simulation with configurable number of paths
 * - Time-series support for varying savings and allocation by year
 * - Percentile trimming to remove extreme outliers
 * - Box-Muller transform for normal distribution
 * - Type-safe with open-source branded types
 *
 * DO NOT add:
 * - API keys or secrets
 * - Firebase/Firestore configuration
 * - Internal business logic
 */

import {
  NominalDollars,
  AnnualDollars,
  Rate,
  Allocation,
  Years,
  nominalDollars,
  annualDollars,
  rate,
  allocation,
  years,
} from './financial-types';

// =============================================================================
// Types
// =============================================================================

/**
 * Market assumptions for simulation.
 */
export interface MarketAssumptions {
  /** Expected annual return (e.g., 0.07 for 7%) */
  meanReturn: Rate;
  /** Annual standard deviation (e.g., 0.15 for 15%) */
  stdDev: Rate;
}

/**
 * Configuration for running a Monte Carlo simulation.
 */
export interface MonteCarloConfig {
  /** Starting wealth */
  initialWealth: NominalDollars;
  /** Annual savings for each year (array length = horizon) */
  annualSavingsByYear: AnnualDollars[];
  /** Asset allocation (0-1) for each year (array length = horizon) */
  allocationByYear: Allocation[];
  /** Number of years to simulate */
  horizonYears: Years;
  /** Number of simulation paths to generate */
  numSimulations: number;
  /** Market return/volatility assumptions */
  marketAssumptions: MarketAssumptions;
  /** Percentage to trim from each tail (default 2.5 = 95% CI) */
  trimPercent?: number;
}

/**
 * Result of a Monte Carlo simulation.
 */
export interface MonteCarloResult {
  /** Individual simulation paths (may be trimmed) */
  paths: NominalDollars[][];
  /** Percentile trajectories */
  percentiles: {
    p10: NominalDollars[];
    p25: NominalDollars[];
    p50: NominalDollars[];
    p75: NominalDollars[];
    p90: NominalDollars[];
  };
}

/**
 * Simplified result with just the key percentiles.
 * Uses readonly arrays for immutability.
 */
export interface SimulationPathsResult {
  /** Individual simulation paths for visualization */
  paths: readonly (readonly NominalDollars[])[];
  /** Key percentiles for fan chart */
  percentiles: {
    readonly p25: readonly NominalDollars[];
    readonly p50: readonly NominalDollars[];
    readonly p75: readonly NominalDollars[];
    readonly p90?: readonly NominalDollars[];
  };
}

// =============================================================================
// Default Market Assumptions
// =============================================================================

/**
 * Default market assumptions based on historical equity returns.
 * These are long-term averages; actual returns vary significantly.
 */
export const DEFAULT_MARKET_ASSUMPTIONS: MarketAssumptions = {
  meanReturn: rate(0.07),  // 7% real return
  stdDev: rate(0.15),      // 15% annual volatility
};

// =============================================================================
// Core Monte Carlo Functions
// =============================================================================

/**
 * Generate a single random return using Box-Muller transform.
 * Converts uniform random numbers to standard normal distribution.
 *
 * @param u1 - First uniform random number (0, 1)
 * @param u2 - Second uniform random number (0, 1)
 * @returns Standard normal random variable (z-score)
 */
export function boxMullerTransform(u1: number, u2: number): number {
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * Calculate the GBM multiplier for one period.
 *
 * @deprecated Use simulation-core.ts computePortfolioReturn for production.
 * GBM is retained for educational comparison only.
 *
 * Uses the formula: exp((μ - σ²/2) + σ * Z)
 * where:
 * - μ = drift (expected return adjusted for allocation)
 * - σ = volatility (adjusted for allocation)
 * - Z = standard normal random variable
 *
 * @param meanReturn - Expected return (before allocation adjustment)
 * @param stdDev - Standard deviation (before allocation adjustment)
 * @param alloc - Asset allocation (0-1), scales both return and volatility
 * @param zScore - Standard normal random variable
 * @returns Multiplicative growth factor
 */
export function gbmMultiplier(
  meanReturn: Rate,
  stdDev: Rate,
  alloc: Allocation,
  zScore: number
): number {
  const effectiveReturn = (meanReturn as number) * (alloc as number);
  const effectiveStdDev = (stdDev as number) * (alloc as number);

  // GBM drift adjustment: μ - σ²/2
  const drift = effectiveReturn - (effectiveStdDev * effectiveStdDev) / 2;

  return Math.exp(drift + effectiveStdDev * zScore);
}

/**
 * Run a single simulation path.
 *
 * @param config - Simulation configuration
 * @returns Array of wealth values at each year (length = horizonYears + 1)
 */
export function runSinglePath(config: MonteCarloConfig): NominalDollars[] {
  const { initialWealth, annualSavingsByYear, allocationByYear, horizonYears, marketAssumptions } = config;

  const path: NominalDollars[] = [initialWealth];
  let wealth: number = initialWealth as number;

  for (let year = 1; year <= (horizonYears as number); year++) {
    // Get this year's parameters (use last value if array is shorter)
    const yearIndex = Math.min(year - 1, annualSavingsByYear.length - 1);
    const annualSavings = (annualSavingsByYear[yearIndex] ?? 0) as number;
    const alloc = allocationByYear[yearIndex] ?? allocation(0.6);

    // Generate random return
    const u1 = Math.random();
    const u2 = Math.random();
    const z = boxMullerTransform(u1, u2);

    const multiplier = gbmMultiplier(
      marketAssumptions.meanReturn,
      marketAssumptions.stdDev,
      alloc,
      z
    );

    // Apply growth and savings
    wealth = wealth * multiplier + annualSavings;
    path.push(nominalDollars(Math.max(0, wealth))); // Floor at 0
  }

  return path;
}

/**
 * Trim simulation paths by removing extreme outliers based on final value.
 *
 * @param paths - All simulation paths
 * @param trimPercent - Percentage to trim from each tail (e.g., 2.5 for 95% CI)
 * @returns Trimmed paths
 */
export function trimPathsByFinalValue(paths: NominalDollars[][], trimPercent: number): NominalDollars[][] {
  if (paths.length === 0 || trimPercent <= 0) return paths;

  // Sort paths by final value
  const sortedPaths = [...paths].sort((a, b) => {
    const aFinal = (a[a.length - 1] ?? 0) as number;
    const bFinal = (b[b.length - 1] ?? 0) as number;
    return aFinal - bFinal;
  });

  // Calculate trim counts
  const trimCount = Math.floor(paths.length * (trimPercent / 100));

  // Return middle portion
  return sortedPaths.slice(trimCount, sortedPaths.length - trimCount);
}

/**
 * Calculate percentile value from sorted array.
 *
 * @param sortedValues - Array of values sorted ascending
 * @param percentile - Percentile to calculate (0-100)
 * @returns Value at the given percentile
 */
export function calculatePercentile(sortedValues: NominalDollars[], percentile: number): NominalDollars {
  if (sortedValues.length === 0) return nominalDollars(0);

  const index = (percentile / 100) * (sortedValues.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  const fraction = index - lower;

  if (lower === upper) {
    return sortedValues[lower] ?? nominalDollars(0);
  }

  const lowerValue = (sortedValues[lower] ?? 0) as number;
  const upperValue = (sortedValues[upper] ?? 0) as number;
  return nominalDollars(lowerValue + fraction * (upperValue - lowerValue));
}

/**
 * Calculate percentiles across all paths at each time point.
 *
 * @param paths - Simulation paths
 * @returns Object with percentile arrays
 */
export function calculatePathPercentiles(paths: NominalDollars[][]): MonteCarloResult['percentiles'] {
  if (paths.length === 0) {
    return { p10: [], p25: [], p50: [], p75: [], p90: [] };
  }

  const numPeriods = paths[0]?.length ?? 0;
  const p10: NominalDollars[] = [];
  const p25: NominalDollars[] = [];
  const p50: NominalDollars[] = [];
  const p75: NominalDollars[] = [];
  const p90: NominalDollars[] = [];

  for (let period = 0; period < numPeriods; period++) {
    const valuesAtPeriod = paths
      .map(path => path[period] ?? nominalDollars(0))
      .sort((a, b) => (a as number) - (b as number));

    p10.push(calculatePercentile(valuesAtPeriod, 10));
    p25.push(calculatePercentile(valuesAtPeriod, 25));
    p50.push(calculatePercentile(valuesAtPeriod, 50));
    p75.push(calculatePercentile(valuesAtPeriod, 75));
    p90.push(calculatePercentile(valuesAtPeriod, 90));
  }

  return { p10, p25, p50, p75, p90 };
}

/**
 * Run a full Monte Carlo simulation.
 *
 * @param config - Simulation configuration
 * @returns Simulation paths and percentiles
 */
export function runMonteCarloSimulation(config: MonteCarloConfig): MonteCarloResult {
  const { numSimulations, trimPercent = 2.5 } = config;

  // Handle 0 simulations
  if (numSimulations <= 0) {
    return {
      paths: [],
      percentiles: { p10: [], p25: [], p50: [], p75: [], p90: [] },
    };
  }

  // Generate all paths
  const allPaths: NominalDollars[][] = [];
  for (let sim = 0; sim < numSimulations; sim++) {
    allPaths.push(runSinglePath(config));
  }

  // Trim outliers
  const trimmedPaths = trimPathsByFinalValue(allPaths, trimPercent);

  // Calculate percentiles on trimmed paths
  const percentiles = calculatePathPercentiles(trimmedPaths);

  // Return subset of paths for visualization (max 50)
  const displayPaths = trimmedPaths.length > 50
    ? trimmedPaths.filter((_, i) => i % Math.ceil(trimmedPaths.length / 50) === 0)
    : trimmedPaths;

  return {
    paths: displayPaths,
    percentiles,
  };
}

// =============================================================================
// Simplified API (matches existing SimulationPathsData format)
// =============================================================================

/**
 * Run simulation with time-series inputs.
 * Simplified wrapper matching existing API.
 *
 * @deprecated Use simulation-core.ts generateDeckSimulationPaths for production.
 * This GBM-based function is retained for educational comparison only.
 *
 * @param initialWealth - Starting wealth
 * @param annualSavingsByYear - Annual savings for each year
 * @param allocationByYear - Asset allocation for each year (0-1)
 * @param horizon - Number of years to simulate
 * @param numSimulations - Number of simulations (default 100)
 * @param trimPercent - Trim percentage (default 2.5)
 * @param marketAssumptions - Market assumptions (defaults to historical averages)
 * @returns Simulation paths and percentiles
 */
export function simulateWealthTrajectory(
  initialWealth: number,
  annualSavingsByYear: number[],
  allocationByYear: number[],
  horizon: number,
  numSimulations: number = 100,
  trimPercent: number = 2.5,
  marketAssumptions: MarketAssumptions = DEFAULT_MARKET_ASSUMPTIONS
): SimulationPathsResult {
  // Convert raw numbers to branded types
  const result = runMonteCarloSimulation({
    initialWealth: nominalDollars(initialWealth),
    annualSavingsByYear: annualSavingsByYear.map(v => annualDollars(v)),
    allocationByYear: allocationByYear.map(v => allocation(v)),
    horizonYears: years(horizon),
    numSimulations,
    marketAssumptions,
    trimPercent,
  });

  return {
    paths: result.paths,
    percentiles: {
      p25: result.percentiles.p25,
      p50: result.percentiles.p50,
      p75: result.percentiles.p75,
      p90: result.percentiles.p90,
    },
  };
}

/**
 * Run simulation with constant values (no time-series variation).
 * Convenience wrapper for simple scenarios.
 *
 * @param initialWealth - Starting wealth
 * @param annualSavings - Annual savings (constant)
 * @param alloc - Asset allocation (constant, 0-1)
 * @param horizon - Number of years to simulate
 * @param numSimulations - Number of simulations (default 100)
 * @param trimPercent - Trim percentage (default 2.5)
 * @param marketAssumptions - Market assumptions (defaults to historical averages)
 * @returns Simulation paths and percentiles
 */
export function simulateConstantScenario(
  initialWealth: number,
  annualSavings: number,
  alloc: number,
  horizon: number,
  numSimulations: number = 100,
  trimPercent: number = 2.5,
  marketAssumptions: MarketAssumptions = DEFAULT_MARKET_ASSUMPTIONS
): SimulationPathsResult {
  return simulateWealthTrajectory(
    initialWealth,
    Array<number>(horizon).fill(annualSavings),
    Array<number>(horizon).fill(alloc),
    horizon,
    numSimulations,
    trimPercent,
    marketAssumptions
  );
}
