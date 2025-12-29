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
 * Pure calculation utilities for Job Offer Comparison.
 *
 * These functions are stateless, framework-agnostic, and highly testable.
 * They form the Model layer of the MVVM architecture.
 *
 * **CRITICAL**: All financial calculations must flow through these pure functions
 * to ensure consistency and prevent calculation bugs (e.g., double-subtraction).
 */

import { JobOfferComparisonInputs } from '../models/tool-snapshot.models';
import { calculateEffectiveTaxRate } from '../utils/job-offer.utils';

/**
 * Gap insight showing what factors drive the difference between offers.
 * Used for the "Key Insight" card to surface non-obvious discoveries.
 *
 * NOTE: We use neutral language ("higherOutcomeOffer") rather than prescriptive
 * language ("winningOffer") because the user decides what's best for them based
 * on factors beyond net worth (work-life balance, career growth, etc.).
 */
export interface GapInsight {
  higherOutcomeOffer: string;  // Offer with higher projected 10-year net worth
  lowerOutcomeOffer: string;   // Offer with lower projected 10-year net worth
  totalGap: number; // Year 10 net worth difference
  salaryGap: number; // Difference in base comp (can be negative for higher outcome offer)
  taxSavings: number; // Cumulative tax savings over 10 years
  colSavings: number; // Cumulative COL savings over 10 years
  equityUpside: number; // Difference in equity value
  dominantFactor: string; // 'taxes' | 'cost of living' | 'equity' | 'salary'
  dominantPercentage: number; // % of gap driven by dominant factor
}

/**
 * Calculates the gap insight showing what factors drive the difference between offers.
 *
 * @param inputs Job offer comparison inputs
 * @param higherOutcomeOfferName Name of the offer with higher projected net worth
 * @param offerAYear10 Offer A's year 10 net worth
 * @param offerBYear10 Offer B's year 10 net worth
 * @returns GapInsight or null if calculation not possible
 */
export function calculateGapInsight(
  inputs: JobOfferComparisonInputs,
  higherOutcomeOfferName: string,
  offerAYear10: number,
  offerBYear10: number
): GapInsight | null {
  const offerAName = inputs.offerACompanyName || 'Offer A';
  const offerBName = inputs.offerBCompanyName || 'Offer B';

  if (!higherOutcomeOfferName || offerAYear10 === 0 || offerBYear10 === 0) return null;

  const isOfferAHigher = higherOutcomeOfferName === offerAName;
  const higherOutcomeOffer = isOfferAHigher ? offerAName : offerBName;
  const lowerOutcomeOffer = isOfferAHigher ? offerBName : offerAName;

  // Calculate total gap
  const totalGap = Math.abs(offerAYear10 - offerBYear10);

  // Calculate base salary gap
  const offerABaseSalary = inputs.offerABaseSalary || 0;
  const offerBBaseSalary = inputs.offerBBaseSalary || 0;
  const salaryGap = isOfferAHigher
    ? offerABaseSalary - offerBBaseSalary
    : offerBBaseSalary - offerABaseSalary;

  // Calculate cumulative tax savings over 10 years
  const offerAEffectiveTaxRate = calculateEffectiveTaxRate('Offer A', inputs);
  const offerBEffectiveTaxRate = calculateEffectiveTaxRate('Offer B', inputs);
  const offerACashComp =
    (inputs.offerABaseSalary || 0) +
    (inputs.offerABaseSalary || 0) * ((inputs.offerATargetBonusPercent || 0) / 100);
  const offerBCashComp =
    (inputs.offerBBaseSalary || 0) +
    (inputs.offerBBaseSalary || 0) * ((inputs.offerBTargetBonusPercent || 0) / 100);
  const offerATaxes = offerACashComp * (offerAEffectiveTaxRate / 100);
  const offerBTaxes = offerBCashComp * (offerBEffectiveTaxRate / 100);
  const annualTaxDiff = Math.abs(offerATaxes - offerBTaxes);
  const taxSavings = annualTaxDiff * 10;

  // Calculate cumulative COL savings over 10 years
  const offerAHousing = (inputs.offerAMedianRent || 0) * 12;
  const offerBHousing = (inputs.offerBMedianRent || 0) * 12;
  const offerACOL =
    (inputs.annualCostOfLiving || 0) * ((inputs.offerACostOfLivingIndex || 100) / 100);
  const offerBCOL =
    (inputs.annualCostOfLiving || 0) * ((inputs.offerBCostOfLivingIndex || 100) / 100);
  const annualCOLDiff = Math.abs(offerAHousing + offerACOL - (offerBHousing + offerBCOL));
  const colSavings = annualCOLDiff * 10;

  // Calculate equity upside difference
  const offerAEquity = inputs.offerAEquityValue || 0;
  const offerBEquity = inputs.offerBEquityValue || 0;
  const equityUpside = Math.abs(offerAEquity - offerBEquity);

  // Determine dominant factor
  const factors = [
    { name: 'taxes', value: taxSavings },
    { name: 'cost of living', value: colSavings },
    { name: 'equity', value: equityUpside },
    { name: 'salary', value: Math.abs(salaryGap) * 10 },
  ];

  const dominant = factors.reduce((max, f) => (f.value > max.value ? f : max), factors[0]);
  const totalFactors = factors.reduce((sum, f) => sum + f.value, 0);
  const dominantPercentage = totalFactors > 0 ? Math.round((dominant.value / totalFactors) * 100) : 0;

  return {
    higherOutcomeOffer,
    lowerOutcomeOffer,
    totalGap,
    salaryGap,
    taxSavings,
    colSavings,
    equityUpside,
    dominantFactor: dominant.name,
    dominantPercentage,
  };
}

/**
 * Estimates federal income tax rate based on annual income.
 * Uses 2024 marginal tax brackets for single filer (simplified).
 *
 * @param annualIncome Gross annual income
 * @returns Federal tax rate as decimal (e.g., 0.24 for 24%)
 */
export function estimateFederalTaxRate(annualIncome: number): number {
  // Simplified progressive tax calculation (2024 brackets, single filer)
  if (annualIncome <= 11600) return 0.10;
  if (annualIncome <= 47150) return 0.12;
  if (annualIncome <= 100525) return 0.22;
  if (annualIncome <= 191950) return 0.24;
  if (annualIncome <= 243725) return 0.32;
  if (annualIncome <= 609350) return 0.35;
  return 0.37;
}

/**
 * Calculates total effective tax rate (federal + state + local).
 *
 * @param cashCompensation Annual cash compensation (base + bonus)
 * @param stateTaxRatePercent State tax rate as percentage (e.g., 13.3 for CA)
 * @param localTaxRatePercent Local tax rate as percentage (e.g., 3.876 for NYC)
 * @returns Total tax rate as decimal (e.g., 0.47 for 47%)
 */
export function calculateTotalTaxRate(
  cashCompensation: number,
  stateTaxRatePercent: number,
  localTaxRatePercent: number
): number {
  const federalRate = estimateFederalTaxRate(cashCompensation);
  const stateRate = stateTaxRatePercent / 100;
  const localRate = localTaxRatePercent / 100;

  return federalRate + stateRate + localRate;
}

/**
 * Calculates after-tax cash compensation.
 *
 * @param cashCompensation Annual cash compensation (base + bonus) BEFORE tax
 * @param totalTaxRate Total effective tax rate as decimal
 * @returns After-tax cash compensation
 */
export function calculateAfterTaxCashComp(
  cashCompensation: number,
  totalTaxRate: number
): number {
  return cashCompensation * (1 - totalTaxRate);
}

/**
 * Calculates adjusted cost of living based on location index.
 *
 * @param baseCostOfLiving Base annual cost of living (at 100 index)
 * @param costOfLivingIndex Location cost of living index (e.g., 270 for SF = 2.7x national avg)
 * @returns Adjusted annual cost of living
 */
export function calculateAdjustedCostOfLiving(
  baseCostOfLiving: number,
  costOfLivingIndex: number
): number {
  return baseCostOfLiving * (costOfLivingIndex / 100);
}

/**
 * Calculates annual housing costs from monthly rent.
 *
 * @param monthlyRent Median monthly rent
 * @returns Annual housing costs (rent * 12)
 */
export function calculateAnnualHousingCosts(monthlyRent: number): number {
  return monthlyRent * 12;
}

/**
 * Calculates net annual savings.
 *
 * **CRITICAL**: This is the CORRECT calculation that prevents double-subtraction.
 *
 * Formula: After-Tax Income - Total Expenses = Net Savings
 * Where:
 *   - After-Tax Income = Cash Compensation × (1 - Total Tax Rate)
 *   - Total Expenses = Adjusted Cost of Living + Annual Housing Costs
 *
 * @param afterTaxCashComp After-tax cash compensation
 * @param adjustedCostOfLiving Location-adjusted annual cost of living
 * @param annualHousingCosts Annual housing costs
 * @returns Net annual savings (can be negative if expenses exceed income)
 */
export function calculateNetSavings(
  afterTaxCashComp: number,
  adjustedCostOfLiving: number,
  annualHousingCosts: number
): number {
  return afterTaxCashComp - adjustedCostOfLiving - annualHousingCosts;
}

/**
 * Validates that net savings calculation is correct.
 *
 * Invariants:
 * 1. Net savings should never exceed after-tax income
 * 2. If expenses are zero, net savings should equal after-tax income
 * 3. If after-tax income is zero, net savings should be negative
 *
 * @param netSavings Calculated net savings
 * @param afterTaxCashComp After-tax cash compensation
 * @param totalExpenses Total annual expenses
 * @throws Error if calculation violates invariants
 */
export function validateNetSavingsCalculation(
  netSavings: number,
  afterTaxCashComp: number,
  totalExpenses: number
): void {
  // Invariant 1: Savings cannot exceed after-tax income
  if (netSavings > afterTaxCashComp) {
    throw new Error(
      `Invalid calculation: Net savings ($${netSavings.toFixed(2)}) exceeds after-tax income ($${afterTaxCashComp.toFixed(2)})`
    );
  }

  // Invariant 2: Savings should equal after-tax income minus expenses
  const expectedSavings = afterTaxCashComp - totalExpenses;
  const tolerance = 0.01; // Allow 1 cent rounding error
  if (Math.abs(netSavings - expectedSavings) > tolerance) {
    throw new Error(
      `Invalid calculation: Net savings ($${netSavings.toFixed(2)}) does not match expected ($${expectedSavings.toFixed(2)})`
    );
  }
}

/**
 * Calculates annual cash compensation (base salary + bonus).
 *
 * @param baseSalary Annual base salary
 * @param bonusPercent Target bonus as percentage (e.g., 15 for 15%)
 * @returns Annual cash compensation
 */
export function calculateCashCompensation(
  baseSalary: number,
  bonusPercent: number
): number {
  const annualBonus = baseSalary * (bonusPercent / 100);
  return baseSalary + annualBonus;
}

/**
 * Calculates annual equity vesting (assumes 4-year vesting period).
 *
 * @param totalEquityGrant Total equity grant value
 * @returns Annual equity vesting amount
 */
export function calculateAnnualEquityVesting(totalEquityGrant: number): number {
  return totalEquityGrant / 4;
}
