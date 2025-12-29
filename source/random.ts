/**
 * @glass-box-publishable
 *
 * This file is part of Red then Black's open methodology.
 * It will be published to the Glass Box section of the website.
 *
 * DO NOT add:
 * - API keys or secrets
 * - Firebase/Firestore configuration
 * - Internal business logic
 * - Private collection names
 *
 * Only academic methodology, formulas, and algorithms belong here.
 */

/**
 * SeedManager: Centralized seed management to prevent collisions across services.
 *
 * Problem: Multiple services (SimulationService, RegimeSwitchingService) use seeds like:
 *   - seed = i + (regimeIndex * numberOfRuns)
 *   - seed = i + (regimeIndex * numberOfRuns) + 1
 * This can cause collisions when numberOfRuns varies.
 *
 * Solution: Use distinct seed spaces for different purposes via hash-based seed generation.
 *
 * Seed Spaces:
 * - SIMULATION: For main Monte Carlo runs (seeds 0 - 999,999,999)
 * - REGIME_MARKET: For market return shuffling in regime switching
 * - REGIME_INFLATION: For inflation shuffling in regime switching
 * - REGIME_REAL_ESTATE: For real estate appreciation shuffling
 *
 * Usage:
 * ```typescript
 * // In SimulationService:
 * const seed = SeedManager.getSeed(SeedSpace.SIMULATION, runIndex, baseSeed);
 *
 * // In RegimeSwitchingService:
 * const marketSeed = SeedManager.getSeed(SeedSpace.REGIME_MARKET, runIndex, regimeIndex);
 * const inflationSeed = SeedManager.getSeed(SeedSpace.REGIME_INFLATION, runIndex, regimeIndex);
 * ```
 */
export enum SeedSpace {
  SIMULATION = 0,          // Main Monte Carlo simulation runs
  REGIME_MARKET = 1,       // Market returns in regime switching
  REGIME_INFLATION = 2,    // Inflation in regime switching
  REGIME_REAL_ESTATE = 3,  // Real estate appreciation
  REGIME_RISK_FREE = 4,    // Risk-free rate
}

export class SeedManager {
  // Large prime numbers for hash combining (FNV-1a style)
  private static readonly PRIME1 = 16777619;
  private static readonly PRIME2 = 2166136261;
  private static readonly MAX_SEED = 2147483647; // 2^31 - 1

  /**
   * Generates a unique seed for a specific purpose, preventing collisions.
   *
   * @param space - The seed space (purpose) for this seed
   * @param index - The run/iteration index (e.g., Monte Carlo run number)
   * @param context - Additional context (e.g., regime index, base seed)
   * @returns A unique, deterministic seed value
   *
   * @example
   * // Different spaces produce different seeds even with same index:
   * SeedManager.getSeed(SeedSpace.SIMULATION, 0, 0)      // → 123456789
   * SeedManager.getSeed(SeedSpace.REGIME_MARKET, 0, 0)   // → 987654321
   */
  public static getSeed(space: SeedSpace, index: number, context: number = 0): number {
    // Combine inputs using FNV-1a-like hash
    let hash = this.PRIME2;

    // Mix in the seed space
    hash ^= space;
    hash = Math.imul(hash, this.PRIME1);

    // Mix in the index
    hash ^= index;
    hash = Math.imul(hash, this.PRIME1);

    // Mix in the context
    hash ^= context;
    hash = Math.imul(hash, this.PRIME1);

    // Ensure positive and within valid range
    return Math.abs(hash % this.MAX_SEED) || 1;
  }

  /**
   * Generates a base seed from a timestamp (for production) or fixed value (for tests).
   *
   * @param isTestMode - If true, returns a fixed seed for deterministic tests
   * @param testSeed - The fixed seed to use in test mode
   * @returns A base seed value
   */
  public static getBaseSeed(isTestMode: boolean, testSeed: number = 12345): number {
    if (isTestMode) {
      return testSeed;
    }
    return Date.now() % this.MAX_SEED;
  }

  /**
   * Generates an array of seeds for a batch of runs.
   * Useful for pre-generating all seeds before a Monte Carlo simulation.
   *
   * @param space - The seed space for these seeds
   * @param count - Number of seeds to generate
   * @param baseSeed - Base seed for this batch
   * @returns Array of unique seeds
   */
  public static getSeedBatch(space: SeedSpace, count: number, baseSeed: number = 0): number[] {
    const seeds: number[] = [];
    for (let i = 0; i < count; i++) {
      seeds.push(this.getSeed(space, i, baseSeed));
    }
    return seeds;
  }
}

/**
 * Mersenne Twister 19937 (MT19937) - Industry Standard PRNG
 *
 * This is the same algorithm used by:
 * - NumPy (numpy.random.MT19937)
 * - R (set.seed())
 * - MATLAB (rng())
 * - Python random module
 * - GNU Scientific Library
 *
 * Properties:
 * - Period: 2^19937 - 1 (astronomically large)
 * - Passes all Diehard statistical tests
 * - 623-dimensional equidistribution
 * - No lattice structure artifacts (unlike LCG)
 *
 * Reference:
 * Matsumoto, M. and Nishimura, T. (1998)
 * "Mersenne Twister: A 623-dimensionally equidistributed uniform pseudorandom number generator"
 * ACM Transactions on Modeling and Computer Simulation, Vol. 8, No. 1, pp. 3-30
 *
 * This implementation follows the MT19937-32 variant (32-bit output).
 */
export class MersenneTwister {
  // MT19937 constants
  private static readonly N = 624;              // State size
  private static readonly M = 397;              // Middle word offset
  private static readonly MATRIX_A = 0x9908b0df;   // Constant vector a
  private static readonly UPPER_MASK = 0x80000000; // Most significant w-r bits
  private static readonly LOWER_MASK = 0x7fffffff; // Least significant r bits

  // Tempering parameters
  private static readonly TEMPERING_MASK_B = 0x9d2c5680;
  private static readonly TEMPERING_MASK_C = 0xefc60000;

  private mt: Uint32Array;  // State vector
  private mti: number;      // Index into state vector

  constructor(seed: number) {
    this.mt = new Uint32Array(MersenneTwister.N);
    this.mti = MersenneTwister.N + 1;
    this.initGenrand(seed >>> 0); // Ensure unsigned 32-bit
  }

  /**
   * Initialize the generator from a seed.
   * Uses the initialization method from the 2002 update to MT19937.
   */
  private initGenrand(seed: number): void {
    this.mt[0] = seed >>> 0;
    for (this.mti = 1; this.mti < MersenneTwister.N; this.mti++) {
      // See Knuth TAOCP Vol2. 3rd Ed. P.106 for multiplier
      const s = this.mt[this.mti - 1] ^ (this.mt[this.mti - 1] >>> 30);
      this.mt[this.mti] = (
        (((((s & 0xffff0000) >>> 16) * 1812433253) << 16) +
          (s & 0x0000ffff) * 1812433253) +
        this.mti
      ) >>> 0;
    }
  }

  /**
   * Generate the next 32-bit random integer.
   * This is the core MT19937 generation algorithm.
   */
  private genrandInt32(): number {
    let y: number;
    const mag01 = [0x0, MersenneTwister.MATRIX_A];

    if (this.mti >= MersenneTwister.N) {
      let kk: number;

      // Generate N words at once
      for (kk = 0; kk < MersenneTwister.N - MersenneTwister.M; kk++) {
        y = (this.mt[kk] & MersenneTwister.UPPER_MASK) |
            (this.mt[kk + 1] & MersenneTwister.LOWER_MASK);
        this.mt[kk] = this.mt[kk + MersenneTwister.M] ^ (y >>> 1) ^ mag01[y & 0x1];
      }
      for (; kk < MersenneTwister.N - 1; kk++) {
        y = (this.mt[kk] & MersenneTwister.UPPER_MASK) |
            (this.mt[kk + 1] & MersenneTwister.LOWER_MASK);
        this.mt[kk] = this.mt[kk + (MersenneTwister.M - MersenneTwister.N)] ^
                      (y >>> 1) ^ mag01[y & 0x1];
      }
      y = (this.mt[MersenneTwister.N - 1] & MersenneTwister.UPPER_MASK) |
          (this.mt[0] & MersenneTwister.LOWER_MASK);
      this.mt[MersenneTwister.N - 1] = this.mt[MersenneTwister.M - 1] ^
                                        (y >>> 1) ^ mag01[y & 0x1];

      this.mti = 0;
    }

    y = this.mt[this.mti++];

    // Tempering transformation
    y ^= (y >>> 11);
    y ^= (y << 7) & MersenneTwister.TEMPERING_MASK_B;
    y ^= (y << 15) & MersenneTwister.TEMPERING_MASK_C;
    y ^= (y >>> 18);

    return y >>> 0;
  }

  /**
   * Generate a random number on [0,1) with 32-bit resolution.
   */
  public random(): number {
    return this.genrandInt32() * (1.0 / 4294967296.0); // Divide by 2^32
  }

  /**
   * Generate a random number on [0,1] with 32-bit resolution.
   */
  public randomInclusive(): number {
    return this.genrandInt32() * (1.0 / 4294967295.0); // Divide by 2^32-1
  }

  /**
   * Generate a random number on (0,1) with 32-bit resolution.
   */
  public randomExclusive(): number {
    return (this.genrandInt32() + 0.5) * (1.0 / 4294967296.0);
  }

  /**
   * Generate a random number on [0,1) with 53-bit resolution.
   * This matches the precision of JavaScript's Number type.
   */
  public random53(): number {
    const a = this.genrandInt32() >>> 5;
    const b = this.genrandInt32() >>> 6;
    return (a * 67108864.0 + b) * (1.0 / 9007199254740992.0);
  }
}

/**
 * SeededRandom - High-quality seeded PRNG using Mersenne Twister
 *
 * This is the primary interface for random number generation in RtB.
 * It wraps MersenneTwister with a convenient API matching the original
 * LCG-based implementation for backward compatibility.
 *
 * Academic Standard: MT19937 (Matsumoto & Nishimura, 1998)
 * - Used by NumPy, R, MATLAB, Python random
 * - Period: 2^19937 - 1
 * - Passes all Diehard tests
 * - 623-dimensional equidistribution
 */
export class SeededRandom {
    private readonly mt: MersenneTwister;

    constructor(seed: number) {
        // Ensure seed is a valid 32-bit integer
        const validSeed = Math.abs(Math.floor(seed)) || 1;
        this.mt = new MersenneTwister(validSeed);
    }

    /**
     * Generates a pseudorandom number between 0 (inclusive) and 1 (exclusive).
     * Uses 53-bit precision matching JavaScript's Number type.
     * @returns A float between 0 and 1.
     */
    public next(): number {
        return this.mt.random53();
    }

    /**
     * Generates a pseudorandom integer between min (inclusive) and max (inclusive).
     * @param min The minimum value.
     * @param max The maximum value.
     * @returns A random integer.
     */
    public nextInt(min: number, max: number): number {
        return Math.floor(this.next() * (max - min + 1)) + min;
    }

    /**
     * Generate a normally distributed random number using Box-Muller transform.
     * @param mean The mean of the distribution (default: 0)
     * @param stdDev The standard deviation (default: 1)
     * @returns A normally distributed random number
     */
    public nextGaussian(mean: number = 0, stdDev: number = 1): number {
        // Box-Muller transform
        const u1 = this.mt.randomExclusive(); // (0,1) to avoid log(0)
        const u2 = this.mt.random();
        const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
        return z0 * stdDev + mean;
    }
}

/**
 * Samples from a discrete distribution with replacement.
 *
 * Given an array of outcomes, randomly selects `count` values.
 * Uses seeded randomness for deterministic results.
 *
 * Example:
 * - outcomes = [0, 0, 0, 0, 0, 0, 0, 1000000] (startup equity distribution)
 * - count = 4 (4 years of vesting)
 * - seed = 123 (for run #123)
 * - Returns: [0, 0, 0, 1000000] (sampled with replacement)
 *
 * @param outcomes Array of possible outcome values
 * @param count Number of samples to draw
 * @param seed Seed for deterministic randomness
 * @returns Array of sampled values
 */
export function sampleDiscreteDistribution(
  outcomes: readonly number[],
  count: number,
  seed: number
): number[] {
  const seededRandom = new SeededRandom(seed);
  const samples: number[] = [];

  for (let i = 0; i < count; i++) {
    // Sample with replacement: pick random index from outcomes
    const randomIndex = seededRandom.nextInt(0, outcomes.length - 1);
    samples.push(outcomes[randomIndex]);
  }

  return samples;
}

// 2. Fisher-Yates Shuffle Implementation
export function getShuffledDeck<T>(initialDeck: T[], seed: number): T[] {
    // Create a copy of the deck to avoid modifying the original
    const deck = [...initialDeck];
    const seededRandom = new SeededRandom(seed);
    let currentIndex = deck.length;
    let randomIndex: number;

    // While there remain elements to shuffle.
    while (currentIndex !== 0) {
        // Pick a remaining element.
        // We use seededRandom.nextInt to ensure determinism.
        randomIndex = seededRandom.nextInt(0, currentIndex - 1); //
        currentIndex--;

        // And swap it with the current element.
        [deck[currentIndex], deck[randomIndex]] = [deck[randomIndex], deck[currentIndex]]; //
    }

    return deck;
}

/**
 * Shuffles a deck without replacement - each card is used exactly once per cycle.
 * When all cards have been used, the deck is reshuffled for the next cycle.
 *
 * This ensures more uniform coverage of the deck compared to bootstrap sampling,
 * which is useful for smaller decks where repeated draws of the same card
 * would skew results.
 *
 * @param initialDeck The deck to sample from (not modified)
 * @param seed Seed for deterministic shuffling
 * @param count Number of cards to draw (can exceed deck length)
 * @returns Array of drawn cards in order
 *
 * @example
 * // Deck of 3 cards, draw 7 cards:
 * // Cycle 1: shuffle → [C, A, B] → draw C, A, B
 * // Cycle 2: reshuffle → [B, C, A] → draw B, C, A
 * // Cycle 3: reshuffle → [A, B, C] → draw A
 * // Result: [C, A, B, B, C, A, A]
 */
export function getShuffledDeckWithoutReplacement<T>(
  initialDeck: readonly T[],
  seed: number,
  count: number
): T[] {
  if (initialDeck.length === 0) {
    return [];
  }

  const result: T[] = [];
  let currentDeck: T[] = [];
  let cycleIndex = 0;

  for (let i = 0; i < count; i++) {
    // When deck is exhausted, reshuffle for the next cycle
    if (currentDeck.length === 0) {
      // Use different seed for each cycle to ensure varied shuffles
      currentDeck = getShuffledDeck([...initialDeck], seed + cycleIndex * 1000);
      cycleIndex++;
    }

    // Draw one card from the shuffled deck
    result.push(currentDeck.pop()!);
  }

  return result;
}


/*
// Define a standard 52-card deck
function createStandardDeck(): string[] {
    const suits = ['H', 'D', 'C', 'S']; // Hearts, Diamonds, Clubs, Spades
    const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
    const deck: string[] = [];
    for (const suit of suits) {
        for (const rank of ranks) {
            deck.push(rank + suit);
        }
    }
    return deck;
}

const standardDeck = createStandardDeck();

// Example 1: Shuffle with Seed 123
const seed1 = 123;
const shuffledDeck1 = getShuffledDeck(standardDeck, seed1);
console.log(`Shuffled Deck with Seed ${seed1} (first 5 cards):`, shuffledDeck1.slice(0, 5));

// Example 2: Shuffle with the SAME Seed 123
const seed2 = 123;
const shuffledDeck2 = getShuffledDeck(standardDeck, seed2);
console.log(`Shuffled Deck with Seed ${seed2} (first 5 cards):`, shuffledDeck2.slice(0, 5));
console.log("Are shuffledDeck1 and shuffledDeck2 identical?", JSON.stringify(shuffledDeck1) === JSON.stringify(shuffledDeck2));

// Example 3: Shuffle with a DIFFERENT Seed 456
const seed3 = 456;
const shuffledDeck3 = getShuffledDeck(standardDeck, seed3);
console.log(`Shuffled Deck with Seed ${seed3} (first 5 cards):`, shuffledDeck3.slice(0, 5));
console.log("Is shuffledDeck1 and shuffledDeck3 identical?", JSON.stringify(shuffledDeck1) === JSON.stringify(shuffledDeck3));

*/