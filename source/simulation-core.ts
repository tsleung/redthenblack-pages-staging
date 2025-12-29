/**
 * @glass-box-publishable
 *
 * Simulation Core - Canonical Return Model
 *
 * This file is part of Red then Black's open methodology.
 * It will be published to the Glass Box section of the website.
 *
 * SINGLE SOURCE OF TRUTH for all portfolio return calculations.
 * Both optimization (MDP) and display simulation MUST use these functions.
 *
 * Key Design Decisions:
 * 1. Deck-based historical bootstrap (not GBM parametric)
 * 2. Linear portfolio blending for unlevered positions
 * 3. Borrowing cost for levered positions
 * 4. Preserves historical correlation structure
 *
 * Academic Reference:
 * - Cocco, Gomes, Maenhout (2005). "Consumption and Portfolio Choice over the Life Cycle."
 *   Review of Financial Studies, 18(2), 491-533.
 *
 * DO NOT add:
 * - API keys or secrets
 * - Firebase/Firestore configuration
 * - Internal business logic
 *
 * @see docs/architecture/SIMULATION_ENGINE.md
 */

import {
  NominalDollars,
  nominalDollars,
} from './financial-types';

// Import existing DeckPeriod type for compatibility
import { DeckPeriod } from './simulation.types';

// Re-export for consumers (use 'export type' for isolatedModules compatibility)
export type { DeckPeriod } from './simulation.types';

// =============================================================================
// Types
// =============================================================================

/**
 * Constraints for allocation decisions.
 */
export interface AllocationConstraints {
  /** Minimum allocation (0 = all bonds) */
  readonly minAllocation: number;
  /** Maximum allocation (1 = all stocks, >1 = leverage) */
  readonly maxAllocation: number;
  /** Step size for allocation grid */
  readonly allocationStep: number;
  /** Annual borrowing cost for leverage (e.g., 0.02 for 2%) */
  readonly borrowingCostRate: number;
}

/**
 * Default allocation constraints.
 */
export const DEFAULT_CONSTRAINTS: AllocationConstraints = {
  minAllocation: 0,
  maxAllocation: 1.0,
  allocationStep: 0.1,
  borrowingCostRate: 0.02,
};

/**
 * Configuration for deck-based simulation.
 */
export interface DeckSimulationConfig {
  /** Starting wealth */
  initialWealth: number;
  /** Annual contributions for each year (length = horizonYears) */
  annualContributionsByYear: number[];
  /** Equity allocation for each year (0-1, can exceed 1 for leverage) */
  allocationsByYear: number[];
  /** Number of years to simulate */
  horizonYears: number;
  /** Historical deck to sample from */
  deck: readonly DeckPeriod[];
  /** Allocation constraints */
  constraints: AllocationConstraints;
  /** Sampling method: 'bootstrap' = random with replacement, 'sequential' = in order */
  samplingMethod: 'sequential' | 'bootstrap' | 'block-bootstrap';
}

/**
 * Result of a simulation run.
 */
export interface SimulationResult {
  /** Individual simulation paths (wealth at each year) */
  paths: number[][];
  /** Percentile trajectories */
  percentiles: {
    p10: number[];
    p25: number[];
    p50: number[];
    p75: number[];
    p90: number[];
  };
}

// =============================================================================
// Canonical Portfolio Return Calculation
// =============================================================================

/**
 * Compute portfolio return for a single period.
 *
 * This is the CANONICAL return calculation used by both:
 * - MDP optimizer (for policy evaluation)
 * - Display simulation (for wealth projection charts)
 *
 * Mathematical Model:
 * - For α ≤ 1 (unlevered): r_portfolio = α * r_equity + (1-α) * r_bond
 * - For α > 1 (levered): r_portfolio = α * r_equity - (α-1) * r_bond - borrowingCost
 *
 * Where:
 * - α = equity allocation (equity fraction of portfolio)
 * - r_equity = (marketReturn - inflation) / 100 (real equity return)
 * - r_bond = (riskFreeRate - inflation) / 100 (real bond return)
 *
 * @param allocation - Equity fraction (0 = all bonds, 1 = all stocks, >1 = leverage)
 * @param deckCard - Historical period with market, inflation, and rate data
 * @param constraints - Allocation constraints including borrowing cost
 * @returns Portfolio return as a decimal (e.g., 0.07 for 7%)
 */
export function computePortfolioReturn(
  allocation: number,
  deckCard: DeckPeriod,
  constraints: AllocationConstraints = DEFAULT_CONSTRAINTS
): number {
  // Convert percentage returns to decimals and adjust for inflation
  const realEquityReturn = (deckCard.marketReturn - deckCard.inflation) / 100;
  const realBondReturn = (deckCard.riskFreeRate - deckCard.inflation) / 100;

  if (allocation <= 1.0) {
    // Unlevered: simple weighted average
    return allocation * realEquityReturn + (1 - allocation) * realBondReturn;
  } else {
    // Levered: borrow at borrowing cost rate to increase equity exposure
    // Portfolio = α × equity - (α-1) × (bondReturn + borrowingCost)
    const leverageAmount = allocation - 1.0;
    const borrowingCost = leverageAmount * constraints.borrowingCostRate;
    return allocation * realEquityReturn - leverageAmount * realBondReturn - borrowingCost;
  }
}

/**
 * Compute wealth transition for a single period.
 *
 * This is the CANONICAL wealth evolution equation:
 * W_{t+1} = W_t × (1 + r_portfolio) + cashFlow
 *
 * @param wealth - Current wealth
 * @param allocation - Equity fraction for this period
 * @param deckCard - Historical period data
 * @param cashFlow - Net cash flow (income - expenses), added AFTER returns
 * @param constraints - Allocation constraints
 * @returns Next period wealth (floored at 0)
 */
export function transitionWealth(
  wealth: number,
  allocation: number,
  deckCard: DeckPeriod,
  cashFlow: number,
  constraints: AllocationConstraints = DEFAULT_CONSTRAINTS
): number {
  const portfolioReturn = computePortfolioReturn(allocation, deckCard, constraints);
  return Math.max(0, wealth * (1 + portfolioReturn) + cashFlow);
}

// =============================================================================
// Deck Sampling Functions
// =============================================================================

/**
 * Sample a card from the deck using the specified method.
 *
 * @param deck - Historical deck to sample from
 * @param index - Current simulation index (for sequential sampling)
 * @param method - Sampling method
 * @returns A deck period
 */
function sampleDeckCard(
  deck: readonly DeckPeriod[],
  index: number,
  method: 'sequential' | 'bootstrap' | 'block-bootstrap'
): DeckPeriod {
  switch (method) {
    case 'sequential':
      // Cycle through deck in order
      return deck[index % deck.length];
    case 'bootstrap':
    case 'block-bootstrap':
      // Random sampling with replacement
      return deck[Math.floor(Math.random() * deck.length)];
  }
}

// =============================================================================
// Simulation Engine
// =============================================================================

/**
 * Run a single simulation path using deck-based returns.
 *
 * @param config - Simulation configuration
 * @returns Array of wealth values at each year (length = horizonYears + 1)
 */
export function runSinglePath(config: DeckSimulationConfig): number[] {
  const path: number[] = [config.initialWealth];
  let wealth = config.initialWealth;

  for (let year = 0; year < config.horizonYears; year++) {
    // Get this year's parameters
    const yearIndex = Math.min(year, config.annualContributionsByYear.length - 1);
    const allocation = config.allocationsByYear[yearIndex] ?? 0.6;
    const cashFlow = config.annualContributionsByYear[yearIndex] ?? 0;

    // Sample a deck card
    const deckCard = sampleDeckCard(config.deck, year, config.samplingMethod);

    // Transition wealth
    wealth = transitionWealth(wealth, allocation, deckCard, cashFlow, config.constraints);
    path.push(wealth);
  }

  return path;
}

/**
 * Run full Monte Carlo simulation using deck-based sampling.
 *
 * This replaces GBM-based simulation for display purposes.
 * Uses the same return model as the MDP optimizer.
 *
 * @param config - Simulation configuration
 * @param numSimulations - Number of simulation paths to generate
 * @param trimPercent - Percentage to trim from each tail (default 2.5 = 95% CI)
 * @returns Simulation paths and percentiles
 */
export function runDeckSimulation(
  config: DeckSimulationConfig,
  numSimulations: number = 100,
  trimPercent: number = 2.5
): SimulationResult {
  if (numSimulations <= 0) {
    return {
      paths: [],
      percentiles: { p10: [], p25: [], p50: [], p75: [], p90: [] },
    };
  }

  // Generate all simulation paths
  const allPaths: number[][] = [];
  for (let sim = 0; sim < numSimulations; sim++) {
    allPaths.push(runSinglePath(config));
  }

  // Trim outliers based on final value
  const trimmedPaths = trimPathsByFinalValue(allPaths, trimPercent);

  // Calculate percentiles
  const percentiles = extractPercentiles(trimmedPaths);

  // Return subset of paths for visualization (max 50)
  const displayPaths = trimmedPaths.length > 50
    ? trimmedPaths.filter((_, i) => i % Math.ceil(trimmedPaths.length / 50) === 0)
    : trimmedPaths;

  return {
    paths: displayPaths,
    percentiles,
  };
}

/**
 * Trim paths by removing extreme outliers based on final wealth.
 *
 * @param paths - All simulation paths
 * @param trimPercent - Percentage to trim from each tail
 * @returns Trimmed paths in random order
 */
function trimPathsByFinalValue(paths: number[][], trimPercent: number): number[][] {
  if (paths.length === 0 || trimPercent <= 0) return paths;

  // Sort by final value
  const sortedPaths = [...paths].sort((a, b) => {
    const aFinal = a[a.length - 1] ?? 0;
    const bFinal = b[b.length - 1] ?? 0;
    return aFinal - bFinal;
  });

  // Trim
  const trimCount = Math.floor(paths.length * (trimPercent / 100));
  const trimmedPaths = sortedPaths.slice(trimCount, sortedPaths.length - trimCount);

  // Shuffle for unbiased sampling
  for (let i = trimmedPaths.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [trimmedPaths[i], trimmedPaths[j]] = [trimmedPaths[j], trimmedPaths[i]];
  }

  return trimmedPaths;
}

/**
 * Extract percentile trajectories from simulation paths.
 *
 * @param paths - Array of simulation paths
 * @returns Object with p10, p25, p50, p75, p90 trajectories
 */
export function extractPercentiles(paths: number[][]): SimulationResult['percentiles'] {
  if (paths.length === 0) {
    return { p10: [], p25: [], p50: [], p75: [], p90: [] };
  }

  const numPeriods = paths[0]?.length ?? 0;
  const p10: number[] = [];
  const p25: number[] = [];
  const p50: number[] = [];
  const p75: number[] = [];
  const p90: number[] = [];

  for (let period = 0; period < numPeriods; period++) {
    const valuesAtPeriod = paths
      .map(path => path[period] ?? 0)
      .sort((a, b) => a - b);

    const n = valuesAtPeriod.length;
    p10.push(valuesAtPeriod[Math.floor(n * 0.10)] ?? 0);
    p25.push(valuesAtPeriod[Math.floor(n * 0.25)] ?? 0);
    p50.push(valuesAtPeriod[Math.floor(n * 0.50)] ?? 0);
    p75.push(valuesAtPeriod[Math.floor(n * 0.75)] ?? 0);
    p90.push(valuesAtPeriod[Math.floor(n * 0.90)] ?? 0);
  }

  return { p10, p25, p50, p75, p90 };
}

// =============================================================================
// Simplified API (Matches existing sensitivity-calculation interface)
// =============================================================================

/**
 * Generate simulation paths with time-varying inputs using deck-based sampling.
 *
 * This is a drop-in replacement for the GBM-based generateSimulationPathsWithTimeSeries.
 *
 * @param initialWealth - Starting net worth
 * @param annualSavingsByYear - Array of annual savings for each year
 * @param allocationsByYear - Array of allocation values for each year (0-1)
 * @param horizonYears - Number of years to simulate
 * @param deck - Historical deck to sample from
 * @param numSimulations - Number of Monte Carlo runs (default 100)
 * @param trimPercent - Percentage to trim from each tail (default 2.5)
 * @returns Simulation paths and percentiles
 */
export function generateDeckSimulationPaths(
  initialWealth: number,
  annualSavingsByYear: number[],
  allocationsByYear: number[],
  horizonYears: number,
  deck: readonly DeckPeriod[],
  numSimulations: number = 100,
  trimPercent: number = 2.5
): SimulationResult {
  // DEBUG: Log simulation inputs
  // eslint-disable-next-line no-console
  console.log('[Deck Simulation] Config:', {
    initialWealth,
    horizonYears,
    numSimulations,
    savingsLength: annualSavingsByYear.length,
    savingsFirst: annualSavingsByYear[0],
    savingsLast: annualSavingsByYear[annualSavingsByYear.length - 1],
    allocLength: allocationsByYear.length,
    allocFirst: allocationsByYear[0]?.toFixed(2),
    allocLast: allocationsByYear[allocationsByYear.length - 1]?.toFixed(2),
    allocSample: allocationsByYear.slice(0, 5).map(a => a?.toFixed(2)),
  });

  const config: DeckSimulationConfig = {
    initialWealth,
    annualContributionsByYear: annualSavingsByYear,
    allocationsByYear,
    horizonYears,
    deck,
    constraints: DEFAULT_CONSTRAINTS,
    samplingMethod: 'bootstrap',
  };

  return runDeckSimulation(config, numSimulations, trimPercent);
}

/**
 * Convert SimulationResult to the format expected by existing chart components.
 *
 * @param result - Deck simulation result
 * @returns Data in SimulationPathsData format
 */
export function toSimulationPathsData(result: SimulationResult): {
  paths: number[][];
  percentiles: {
    p25: number[];
    p50: number[];
    p75: number[];
    p90?: number[];
  };
} {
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

// =============================================================================
// Seeded Random Number Generator (for Common Variates)
// =============================================================================

/**
 * Create a seeded pseudo-random number generator.
 *
 * Uses a Linear Congruential Generator (LCG) for reproducible random sequences.
 * This enables fair strategy comparisons using "common variates" - the same
 * random sequences applied to all strategies being compared.
 *
 * Academic Reference:
 * - Law, A.M. (2014). Simulation Modeling and Analysis. Chapter 8: Variance Reduction.
 *
 * @param seed - Initial seed value
 * @returns Function that returns next random number in [0, 1)
 */
export function createSeededRNG(seed: number): () => number {
  let state = seed;
  return () => {
    // LCG parameters (same as glibc)
    state = (state * 1103515245 + 12345) & 0x7fffffff;
    return state / 0x7fffffff;
  };
}

/**
 * Pre-generate deck card index sequences for common variates.
 *
 * By generating the random sequences ONCE and using them for all strategy
 * evaluations, we eliminate sampling variance from comparisons. This means
 * if Strategy A is truly better than Strategy B, the comparison will show it.
 *
 * @param deckLength - Number of cards in the deck
 * @param numSimulations - Number of simulation paths
 * @param horizonYears - Years per simulation
 * @param seed - Random seed (default 42 for reproducibility)
 * @returns 2D array [simulation][year] of deck card indices
 */
export function generateDeckSequences(
  deckLength: number,
  numSimulations: number,
  horizonYears: number,
  seed: number = 42
): number[][] {
  const rng = createSeededRNG(seed);
  const sequences: number[][] = [];

  for (let sim = 0; sim < numSimulations; sim++) {
    const sequence: number[] = [];
    for (let year = 0; year < horizonYears; year++) {
      sequence.push(Math.floor(rng() * deckLength));
    }
    sequences.push(sequence);
  }

  return sequences;
}

/**
 * Run a single simulation path using pre-generated deck sequences.
 *
 * This variant accepts explicit card indices instead of sampling randomly,
 * enabling common variates comparison between strategies.
 *
 * @param config - Simulation configuration
 * @param cardSequence - Array of deck card indices for each year
 * @returns Array of wealth values at each year (length = horizonYears + 1)
 */
export function runSinglePathWithSequence(
  config: DeckSimulationConfig,
  cardSequence: readonly number[]
): number[] {
  const path: number[] = [config.initialWealth];
  let wealth = config.initialWealth;

  for (let year = 0; year < config.horizonYears; year++) {
    const yearIndex = Math.min(year, config.annualContributionsByYear.length - 1);
    const allocation = config.allocationsByYear[yearIndex] ?? 0.6;
    const cashFlow = config.annualContributionsByYear[yearIndex] ?? 0;

    // Use pre-determined card index instead of random sampling
    const cardIndex = cardSequence[year] ?? 0;
    const deckCard = config.deck[cardIndex % config.deck.length];

    wealth = transitionWealth(wealth, allocation, deckCard, cashFlow, config.constraints);
    path.push(wealth);
  }

  return path;
}

/**
 * Run simulation using pre-generated common variates sequences.
 *
 * This is the key function for fair strategy comparison. All strategies
 * evaluated with the same sequences will experience the same market
 * conditions, isolating the effect of allocation choices.
 *
 * @param config - Simulation configuration
 * @param sequences - Pre-generated deck card index sequences
 * @returns Simulation paths and percentiles
 */
export function runSimulationWithSequences(
  config: DeckSimulationConfig,
  sequences: readonly number[][]
): SimulationResult {
  if (sequences.length === 0) {
    return {
      paths: [],
      percentiles: { p10: [], p25: [], p50: [], p75: [], p90: [] },
    };
  }

  const allPaths: number[][] = [];
  for (const sequence of sequences) {
    allPaths.push(runSinglePathWithSequence(config, sequence));
  }

  // No trimming for common variates - we want exact comparison
  const percentiles = extractPercentiles(allPaths);

  // Return subset of paths for visualization (max 50)
  const displayPaths = allPaths.length > 50
    ? allPaths.filter((_, i) => i % Math.ceil(allPaths.length / 50) === 0)
    : allPaths;

  return {
    paths: displayPaths,
    percentiles,
  };
}

/**
 * Compare strategies using common variates for fair comparison.
 *
 * This function ensures that all strategies experience the exact same
 * market scenarios, eliminating sampling variance from the comparison.
 *
 * Usage:
 * ```typescript
 * const result = compareStrategiesWithCommonVariates(
 *   [strategyA, strategyB, strategyC],
 *   { initialWealth: 100000, ... },
 *   deck,
 *   1000
 * );
 * // result.strategies[0] vs result.strategies[1] is a fair comparison
 * ```
 *
 * @param allocationsPerStrategy - Array of allocation trajectories to compare
 * @param baseConfig - Base simulation configuration (allocations will be overwritten)
 * @param numSimulations - Number of simulations (default 1000)
 * @param seed - Random seed (default 42)
 * @returns Comparison results for each strategy
 */
export function compareStrategiesWithCommonVariates(
  allocationsPerStrategy: readonly (readonly number[])[],
  baseConfig: Omit<DeckSimulationConfig, 'allocationsByYear'>,
  numSimulations: number = 1000,
  seed: number = 42
): {
  strategies: Array<{
    allocations: readonly number[];
    result: SimulationResult;
    medianFinal: number;
    p10Final: number;
    p25Final: number;
    p75Final: number;
    p90Final: number;
    geometricMeanGrowth: number;
  }>;
  sequences: readonly number[][];
} {
  // Generate shared sequences ONCE
  const sequences = generateDeckSequences(
    baseConfig.deck.length,
    numSimulations,
    baseConfig.horizonYears,
    seed
  );

  const strategies = allocationsPerStrategy.map(allocations => {
    const config: DeckSimulationConfig = {
      ...baseConfig,
      allocationsByYear: allocations as number[],
    };

    const result = runSimulationWithSequences(config, sequences);

    // Extract final period metrics
    const finalPeriod = result.percentiles.p50.length - 1;
    const medianFinal = result.percentiles.p50[finalPeriod] ?? 0;
    const p10Final = result.percentiles.p10[finalPeriod] ?? 0;
    const p25Final = result.percentiles.p25[finalPeriod] ?? 0;
    const p75Final = result.percentiles.p75[finalPeriod] ?? 0;
    const p90Final = result.percentiles.p90[finalPeriod] ?? 0;

    // Compute geometric mean growth rate from all paths
    const finalWealths = result.paths.map(p => p[p.length - 1] ?? 0);
    const logReturns = finalWealths.map(w =>
      Math.log(Math.max(w, 1) / Math.max(baseConfig.initialWealth, 1))
    );
    const avgLogReturn = logReturns.reduce((a, b) => a + b, 0) / logReturns.length;
    const geometricMeanGrowth = Math.exp(avgLogReturn / baseConfig.horizonYears) - 1;

    return {
      allocations,
      result,
      medianFinal,
      p10Final,
      p25Final,
      p75Final,
      p90Final,
      geometricMeanGrowth,
    };
  });

  return { strategies, sequences };
}

// =============================================================================
// Validation Helpers
// =============================================================================

/**
 * Compute expected geometric mean return for validation.
 *
 * Used to verify deck-based simulation produces reasonable results.
 *
 * @param deck - Historical deck
 * @returns Average geometric return
 */
export function computeDeckGeometricMean(deck: readonly DeckPeriod[]): number {
  let product = 1;
  for (const card of deck) {
    const realReturn = (card.marketReturn - card.inflation) / 100;
    product *= (1 + realReturn);
  }
  return Math.pow(product, 1 / deck.length) - 1;
}

/**
 * Compute deck statistics for transparency.
 *
 * @param deck - Historical deck
 * @returns Statistics about the deck
 */
export function computeDeckStatistics(deck: readonly DeckPeriod[]): {
  count: number;
  yearRange: string;
  avgRealEquityReturn: number;
  avgRealBondReturn: number;
  avgInflation: number;
  geometricMeanReturn: number;
} {
  const realEquityReturns = deck.map(d => (d.marketReturn - d.inflation) / 100);
  const realBondReturns = deck.map(d => (d.riskFreeRate - d.inflation) / 100);
  const inflations = deck.map(d => d.inflation);

  const avgRealEquity = realEquityReturns.reduce((a, b) => a + b, 0) / deck.length;
  const avgRealBond = realBondReturns.reduce((a, b) => a + b, 0) / deck.length;
  const avgInflation = inflations.reduce((a, b) => a + b, 0) / deck.length;

  return {
    count: deck.length,
    yearRange: `${deck[0]?.year ?? 'N/A'}-${deck[deck.length - 1]?.year ?? 'N/A'}`,
    avgRealEquityReturn: avgRealEquity,
    avgRealBondReturn: avgRealBond,
    avgInflation: avgInflation,
    geometricMeanReturn: computeDeckGeometricMean(deck),
  };
}
