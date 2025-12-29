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
 * Tax Calculator for Policy-Based Account System
 *
 * Pure utility functions for calculating taxes based on AccountPolicy rules.
 * Supports flat rates, progressive brackets, exemptions, and penalties.
 *
 * Design Principles:
 * - Pure functions (same input → same output, no side effects)
 * - Framework-agnostic (no Angular dependencies)
 * - Highly testable
 * - Composable (small functions combined into larger ones)
 *
 * @see docs/projects/MULTI_ACCOUNT_TAX_AWARE_MODELING.md
 */

import type { TaxRule, TaxBracket } from './policy.types';

/**
 * Context for tax calculation - all data needed to calculate tax.
 */
export interface TaxCalculationContext {
  /** Amount subject to taxation (e.g., withdrawal amount, capital gain) */
  readonly taxableAmount: number;

  /** Tax rule to apply (from AccountPolicy) */
  readonly taxRule: TaxRule;

  /** User's current age (for age-based exemptions/penalties) */
  readonly userAge?: number;

  /** Current account balance (for percentage-based calculations like RMDs) */
  readonly accountBalance?: number;

  /** Amount of lifetime exemption already used (for lifetime limit tracking) */
  readonly lifetimeExemptionUsed?: number;

  /** Annual exemption already used this year (for annual limit tracking) */
  readonly annualExemptionUsed?: number;
}

/**
 * Detailed result of tax calculation with breakdown.
 */
export interface TaxCalculationResult {
  /** Total tax owed */
  readonly totalTax: number;

  /** Base tax before exemptions/penalties */
  readonly baseTax: number;

  /** Amount of exemption applied (reduces taxable amount) */
  readonly exemptionApplied: number;

  /** Penalty amount (added to base tax) */
  readonly penaltyApplied: number;

  /** Effective tax rate (totalTax / taxableAmount) */
  readonly effectiveRate: number;

  /** Breakdown by bracket (for progressive rates) */
  readonly bracketBreakdown?: readonly {
    readonly threshold: number;
    readonly rate: number;
    readonly amountInBracket: number;
    readonly taxFromBracket: number;
  }[];
}

/**
 * Calculates tax based on a TaxRule and context.
 *
 * This is the main entry point for tax calculation. It handles:
 * - Flat rates and progressive brackets
 * - Age-based, annual, and lifetime exemptions
 * - Early withdrawal penalties
 * - Edge cases (negative amounts, empty rules)
 *
 * @param context All data needed to calculate tax
 * @returns Detailed tax calculation result
 *
 * @example
 * // Flat rate example
 * const result = calculateTax({
 *   taxableAmount: 10000,
 *   taxRule: { taxableEventType: 'withdrawal', taxRate: 0.25 },
 * });
 * // result.totalTax === 2500
 *
 * @example
 * // Progressive brackets example
 * const result = calculateTax({
 *   taxableAmount: 50000,
 *   taxRule: {
 *     taxableEventType: 'withdrawal',
 *     taxRate: [
 *       { threshold: 0, rate: 0.10 },
 *       { threshold: 10000, rate: 0.12 },
 *       { threshold: 40000, rate: 0.22 },
 *     ],
 *   },
 * });
 *
 * @example
 * // With age-based exemption
 * const result = calculateTax({
 *   taxableAmount: 10000,
 *   taxRule: {
 *     taxableEventType: 'withdrawal',
 *     taxRate: 0.20,
 *     exemptions: { ageThreshold: 65 },
 *   },
 *   userAge: 70, // Over threshold, no tax
 * });
 * // result.totalTax === 0
 */
export function calculateTax(context: TaxCalculationContext): TaxCalculationResult {
  const { taxableAmount, taxRule, userAge } = context;

  // Edge case: No tax rule defined (e.g., tax-free account)
  if (taxRule?.taxRate === undefined) {
    return createZeroTaxResult();
  }

  // Edge case: Negative or zero taxable amount
  if (taxableAmount <= 0) {
    return createZeroTaxResult();
  }

  // Step 1: Apply exemptions (reduce taxable amount)
  const exemption = calculateExemption(context);
  const exemptedAmount = Math.max(0, taxableAmount - exemption.exemptionApplied);

  // Step 2: Calculate base tax on exempted amount
  const baseTaxResult = calculateBaseTax(exemptedAmount, taxRule.taxRate);

  // Step 3: Calculate penalties (added to base tax)
  const penalty = calculatePenalty(context, exemptedAmount);

  // Step 4: Compute total and effective rate
  const totalTax = baseTaxResult.totalTax + penalty.penaltyAmount;
  const effectiveRate = taxableAmount > 0 ? totalTax / taxableAmount : 0;

  return {
    totalTax,
    baseTax: baseTaxResult.totalTax,
    exemptionApplied: exemption.exemptionApplied,
    penaltyApplied: penalty.penaltyAmount,
    effectiveRate,
    bracketBreakdown: baseTaxResult.bracketBreakdown,
  };
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Creates a zero-tax result (for tax-free accounts or edge cases).
 */
function createZeroTaxResult(): TaxCalculationResult {
  return {
    totalTax: 0,
    baseTax: 0,
    exemptionApplied: 0,
    penaltyApplied: 0,
    effectiveRate: 0,
  };
}

/**
 * Calculates exemption amount based on tax rule exemptions.
 *
 * Exemptions reduce the taxable amount BEFORE tax calculation.
 * They can be based on:
 * - Age threshold (e.g., "tax-free after 65")
 * - Annual limit (e.g., "$10,000 tax-free per year")
 * - Lifetime limit (e.g., "$500,000 tax-free lifetime")
 */
function calculateExemption(context: TaxCalculationContext): {
  exemptionApplied: number;
  reason?: string;
} {
  const { taxableAmount, taxRule, userAge, annualExemptionUsed = 0, lifetimeExemptionUsed = 0 } = context;

  if (!taxRule.exemptions) {
    return { exemptionApplied: 0 };
  }

  const exemptions = taxRule.exemptions;

  // Age-based exemption (all-or-nothing)
  if (exemptions.ageThreshold !== undefined && userAge !== undefined) {
    if (userAge >= exemptions.ageThreshold) {
      // Fully exempt
      return {
        exemptionApplied: taxableAmount,
        reason: `Age ${userAge} >= threshold ${exemptions.ageThreshold}`,
      };
    }
  }

  // Annual limit exemption
  if (exemptions.annualLimit !== undefined) {
    const remainingAnnualExemption = Math.max(0, exemptions.annualLimit - annualExemptionUsed);
    const annualExemptionToApply = Math.min(taxableAmount, remainingAnnualExemption);

    if (annualExemptionToApply > 0) {
      return {
        exemptionApplied: annualExemptionToApply,
        reason: `Annual limit: $${exemptions.annualLimit}, used: $${annualExemptionUsed}`,
      };
    }
  }

  // Lifetime limit exemption
  if (exemptions.lifetimeLimit !== undefined) {
    const remainingLifetimeExemption = Math.max(0, exemptions.lifetimeLimit - lifetimeExemptionUsed);
    const lifetimeExemptionToApply = Math.min(taxableAmount, remainingLifetimeExemption);

    if (lifetimeExemptionToApply > 0) {
      return {
        exemptionApplied: lifetimeExemptionToApply,
        reason: `Lifetime limit: $${exemptions.lifetimeLimit}, used: $${lifetimeExemptionUsed}`,
      };
    }
  }

  return { exemptionApplied: 0 };
}

/**
 * Calculates base tax using either flat rate or progressive brackets.
 */
function calculateBaseTax(
  taxableAmount: number,
  taxRate: number | readonly TaxBracket[]
): {
  totalTax: number;
  bracketBreakdown?: readonly {
    readonly threshold: number;
    readonly rate: number;
    readonly amountInBracket: number;
    readonly taxFromBracket: number;
  }[];
} {
  if (taxableAmount <= 0) {
    return { totalTax: 0 };
  }

  // Flat rate calculation
  if (typeof taxRate === 'number') {
    return {
      totalTax: taxableAmount * taxRate,
    };
  }

  // Progressive brackets calculation
  if (Array.isArray(taxRate) && taxRate.length > 0) {
    return calculateProgressiveTax(taxableAmount, taxRate);
  }

  // Empty brackets array = no tax
  return { totalTax: 0 };
}

/**
 * Calculates tax using progressive brackets (marginal rates).
 *
 * Example: For $50,000 with brackets [0: 10%, 10K: 12%, 40K: 22%]:
 * - First $10,000 @ 10% = $1,000
 * - Next $30,000 @ 12% = $3,600
 * - Final $10,000 @ 22% = $2,200
 * - Total: $6,800
 */
function calculateProgressiveTax(
  taxableAmount: number,
  brackets: readonly TaxBracket[]
): {
  totalTax: number;
  bracketBreakdown: readonly {
    readonly threshold: number;
    readonly rate: number;
    readonly amountInBracket: number;
    readonly taxFromBracket: number;
  }[];
} {
  let totalTax = 0;
  const breakdown: {
    threshold: number;
    rate: number;
    amountInBracket: number;
    taxFromBracket: number;
  }[] = [];

  // Brackets should be sorted (validation ensures this)
  for (let i = 0; i < brackets.length; i++) {
    const bracket = brackets[i];
    const nextBracket = brackets[i + 1];

    // Amount in this bracket
    const bracketStart = bracket.threshold;
    const bracketEnd = nextBracket ? nextBracket.threshold : Infinity;

    if (taxableAmount <= bracketStart) {
      // Haven't reached this bracket yet
      break;
    }

    const amountInBracket = Math.min(taxableAmount, bracketEnd) - bracketStart;
    const taxFromBracket = amountInBracket * bracket.rate;

    totalTax += taxFromBracket;
    breakdown.push({
      threshold: bracket.threshold,
      rate: bracket.rate,
      amountInBracket,
      taxFromBracket,
    });
  }

  return { totalTax, bracketBreakdown: breakdown };
}

/**
 * Calculates penalty for early withdrawal or non-qualified distributions.
 *
 * Penalties are ADDED to the base tax (not subtracted from taxable amount).
 */
function calculatePenalty(
  context: TaxCalculationContext,
  exemptedAmount: number
): {
  penaltyAmount: number;
  reason?: string;
} {
  const { taxRule, userAge } = context;

  if (!taxRule.penalties?.earlyWithdrawalPenalty) {
    return { penaltyAmount: 0 };
  }

  const penalties = taxRule.penalties;

  // Check if penalty applies (user under age threshold)
  if (penalties.ageThreshold !== undefined && userAge !== undefined) {
    if (userAge >= penalties.ageThreshold) {
      // No penalty - user is old enough
      return {
        penaltyAmount: 0,
        reason: `Age ${userAge} >= penalty-free age ${penalties.ageThreshold}`,
      };
    }
  }

  // Apply penalty to the exempted (taxable) amount
  const penaltyRate = penalties.earlyWithdrawalPenalty;
  if (penaltyRate === undefined) {
    return { penaltyAmount: 0 };
  }

  const penaltyAmount = exemptedAmount * penaltyRate;

  return {
    penaltyAmount,
    reason: userAge !== undefined
      ? `Early withdrawal penalty (age ${userAge} < ${penalties.ageThreshold})`
      : 'Early withdrawal penalty',
  };
}

// =============================================================================
// CONVENIENCE FUNCTIONS
// =============================================================================

/**
 * Calculates effective tax rate for a given taxable amount and tax rule.
 *
 * This is useful for comparing tax efficiency of different strategies.
 *
 * @param taxableAmount Amount to calculate effective rate for
 * @param taxRule Tax rule to apply
 * @param userAge Optional user age (for age-based exemptions/penalties)
 * @returns Effective tax rate as decimal (e.g., 0.15 for 15%)
 *
 * @example
 * const effectiveRate = calculateEffectiveTaxRate(100000, withdrawalTaxRule, 70);
 * // effectiveRate might be 0.18 (18%) after brackets/exemptions
 */
export function calculateEffectiveTaxRate(
  taxableAmount: number,
  taxRule: TaxRule,
  userAge?: number
): number {
  const result = calculateTax({
    taxableAmount,
    taxRule,
    userAge,
  });

  return result.effectiveRate;
}

/**
 * Calculates marginal tax rate at a specific income level.
 *
 * This is the rate applied to the NEXT dollar earned/withdrawn.
 *
 * @param incomeLevel Current income level
 * @param taxRate Flat rate or progressive brackets
 * @returns Marginal rate at this income level
 *
 * @example
 * const marginalRate = calculateMarginalTaxRate(50000, [
 *   { threshold: 0, rate: 0.10 },
 *   { threshold: 10000, rate: 0.12 },
 *   { threshold: 40000, rate: 0.22 },
 * ]);
 * // marginalRate === 0.22 (next dollar taxed at 22%)
 */
export function calculateMarginalTaxRate(
  incomeLevel: number,
  taxRate: number | readonly TaxBracket[]
): number {
  // Flat rate
  if (typeof taxRate === 'number') {
    return taxRate;
  }

  // Progressive brackets - find applicable bracket
  if (Array.isArray(taxRate) && taxRate.length > 0) {
    // Find the highest bracket where threshold <= incomeLevel
    let applicableBracket = taxRate[0];

    for (const bracket of taxRate) {
      if (bracket.threshold <= incomeLevel) {
        applicableBracket = bracket;
      } else {
        break;
      }
    }

    return applicableBracket.rate;
  }

  // No brackets defined
  return 0;
}
