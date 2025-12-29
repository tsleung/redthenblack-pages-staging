/**
 * @glass-box-publishable
 *
 * Financial Branded Types for Type-Safe Calculations
 *
 * This file is part of Red then Black's open methodology.
 * It will be published to the Glass Box section of the website.
 *
 * Branded types prevent category errors in financial calculations by making
 * incompatible types (e.g., NominalDollars vs RealDollars) compile-time errors
 * rather than runtime bugs.
 *
 * Example error this prevents:
 * ```typescript
 * const salary: NominalDollars = nominalDollars(100000);
 * const inflationAdjusted: RealDollars = realDollars(95000);
 * const total = salary + inflationAdjusted; // COMPILE ERROR - can't mix types
 * ```
 *
 * DO NOT add:
 * - API keys or secrets
 * - Firebase/Firestore configuration
 * - Internal business logic
 * - RtB-specific dependencies
 */

// =============================================================================
// Branded Type Pattern
// =============================================================================

/**
 * Creates a branded type by intersecting a base type with a unique brand.
 * The brand exists only at compile time - no runtime overhead.
 */
type Brand<T, B extends string> = T & { readonly __brand: B };

// =============================================================================
// Dollar Types (Nominal vs Real)
// =============================================================================

/**
 * Nominal dollars - actual dollar amounts, not inflation-adjusted.
 * Use for: current prices, account balances, transaction amounts.
 */
export type NominalDollars = Brand<number, 'NominalDollars'>;

/**
 * Real dollars - inflation-adjusted to a base year.
 * Use for: comparing purchasing power across time periods.
 */
export type RealDollars = Brand<number, 'RealDollars'>;

/**
 * Annual dollar amount (nominal).
 * Use for: yearly income, annual expenses, annual contributions.
 */
export type AnnualDollars = Brand<number, 'AnnualDollars'>;

/**
 * Monthly dollar amount (nominal).
 * Use for: monthly income, monthly expenses, monthly payments.
 */
export type MonthlyDollars = Brand<number, 'MonthlyDollars'>;

// =============================================================================
// Rate Types
// =============================================================================

/**
 * Rate as a decimal (0.07 = 7%).
 * Use for: interest rates, return rates, growth rates.
 */
export type Rate = Brand<number, 'Rate'>;

/**
 * Percentage as a whole number (7 = 7%).
 * Use for: display values, user inputs.
 */
export type Percentage = Brand<number, 'Percentage'>;

/**
 * Allocation ratio (0 to 1).
 * Use for: asset allocation, portfolio weights.
 */
export type Allocation = Brand<number, 'Allocation'>;

// =============================================================================
// Time Types
// =============================================================================

/**
 * Duration in years.
 * Use for: investment horizons, loan terms, age differences.
 */
export type Years = Brand<number, 'Years'>;

/**
 * Duration in months.
 * Use for: loan terms, payment schedules.
 */
export type Months = Brand<number, 'Months'>;

/**
 * Age in years.
 * Use for: current age, retirement age, life expectancy.
 */
export type Age = Brand<number, 'Age'>;

// =============================================================================
// Constructor Functions
// =============================================================================

/** Create a NominalDollars value. */
export function nominalDollars(value: number): NominalDollars {
  return value as NominalDollars;
}

/** Create a RealDollars value. */
export function realDollars(value: number): RealDollars {
  return value as RealDollars;
}

/** Create an AnnualDollars value. */
export function annualDollars(value: number): AnnualDollars {
  return value as AnnualDollars;
}

/** Create a MonthlyDollars value. */
export function monthlyDollars(value: number): MonthlyDollars {
  return value as MonthlyDollars;
}

/** Create a Rate value (decimal form, e.g., 0.07 for 7%). */
export function rate(value: number): Rate {
  return value as Rate;
}

/** Create a Percentage value (whole number, e.g., 7 for 7%). */
export function percentage(value: number): Percentage {
  return value as Percentage;
}

/** Create an Allocation value (0-1 range). */
export function allocation(value: number): Allocation {
  return Math.max(0, Math.min(1, value)) as Allocation;
}

/** Create a Years value. */
export function years(value: number): Years {
  return value as Years;
}

/** Create a Months value. */
export function months(value: number): Months {
  return value as Months;
}

/** Create an Age value. */
export function age(value: number): Age {
  return value as Age;
}

// =============================================================================
// Conversion Functions
// =============================================================================

/**
 * Convert nominal dollars to real dollars (adjust for inflation).
 *
 * @param nominal - Amount in nominal dollars
 * @param inflationRate - Annual inflation rate as decimal (e.g., 0.03 for 3%)
 * @param yearsElapsed - Number of years of inflation to remove
 * @returns Amount in real (inflation-adjusted) dollars
 */
export function toRealDollars(
  nominal: NominalDollars,
  inflationRate: Rate,
  yearsElapsed: Years
): RealDollars {
  return realDollars(nominal / Math.pow(1 + inflationRate, yearsElapsed));
}

/**
 * Convert real dollars to nominal dollars (add inflation).
 *
 * @param real - Amount in real dollars
 * @param inflationRate - Annual inflation rate as decimal
 * @param yearsElapsed - Number of years of inflation to add
 * @returns Amount in nominal dollars
 */
export function toNominalDollars(
  real: RealDollars,
  inflationRate: Rate,
  yearsElapsed: Years
): NominalDollars {
  return nominalDollars(real * Math.pow(1 + inflationRate, yearsElapsed));
}

/**
 * Convert annual amount to monthly.
 */
export function annualToMonthly(annual: AnnualDollars): MonthlyDollars {
  return monthlyDollars(annual / 12);
}

/**
 * Convert monthly amount to annual.
 */
export function monthlyToAnnual(monthly: MonthlyDollars): AnnualDollars {
  return annualDollars(monthly * 12);
}

/**
 * Convert rate (decimal) to percentage (whole number).
 */
export function rateToPercentage(r: Rate): Percentage {
  return percentage(r * 100);
}

/**
 * Convert percentage (whole number) to rate (decimal).
 */
export function percentageToRate(p: Percentage): Rate {
  return rate(p / 100);
}

/**
 * Convert years to months.
 */
export function yearsToMonths(y: Years): Months {
  return months(y * 12);
}

/**
 * Convert months to years.
 */
export function monthsToYears(m: Months): Years {
  return years(m / 12);
}

// =============================================================================
// Arithmetic Helpers (for same-type operations)
// =============================================================================

/**
 * Add two NominalDollars values.
 * (Needed because TypeScript doesn't preserve branded types through arithmetic)
 */
export function addNominal(a: NominalDollars, b: NominalDollars): NominalDollars {
  return nominalDollars(a + b);
}

/**
 * Subtract NominalDollars values.
 */
export function subtractNominal(a: NominalDollars, b: NominalDollars): NominalDollars {
  return nominalDollars(a - b);
}

/**
 * Multiply NominalDollars by a scalar.
 */
export function multiplyNominal(amount: NominalDollars, factor: number): NominalDollars {
  return nominalDollars(amount * factor);
}

/**
 * Apply a rate to an amount (e.g., calculate interest).
 */
export function applyRate(amount: NominalDollars, r: Rate): NominalDollars {
  return nominalDollars(amount * r);
}

/**
 * Compound an amount over time.
 *
 * @param principal - Starting amount
 * @param r - Annual rate (as decimal)
 * @param t - Time in years
 * @returns Future value
 */
export function compound(
  principal: NominalDollars,
  r: Rate,
  t: Years
): NominalDollars {
  return nominalDollars(principal * Math.pow(1 + r, t));
}

/**
 * Calculate present value (discount future amount).
 *
 * @param futureValue - Amount in the future
 * @param r - Discount rate (as decimal)
 * @param t - Time in years until the future value
 * @returns Present value
 */
export function presentValue(
  futureValue: NominalDollars,
  r: Rate,
  t: Years
): NominalDollars {
  return nominalDollars(futureValue / Math.pow(1 + r, t));
}

// =============================================================================
// Type Guards
// =============================================================================

/**
 * Check if a value is a valid rate (between 0 and reasonable bounds).
 */
export function isValidRate(value: number): value is number {
  return typeof value === 'number' && !isNaN(value) && value >= -1 && value <= 10;
}

/**
 * Check if a value is a valid allocation (0-1).
 */
export function isValidAllocation(value: number): value is number {
  return typeof value === 'number' && !isNaN(value) && value >= 0 && value <= 1;
}

/**
 * Check if a value is a valid dollar amount (non-negative, finite).
 */
export function isValidDollarAmount(value: number): value is number {
  return typeof value === 'number' && !isNaN(value) && isFinite(value) && value >= 0;
}
