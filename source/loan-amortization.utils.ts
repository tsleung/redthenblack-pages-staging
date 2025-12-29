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
 * Pure business logic for loan amortization calculations.
 * Stateless, framework-agnostic utility functions.
 *
 * These functions enable IRR, NPV, and comparative analysis
 * for mortgage prepayment strategies.
 */

import { calculateAmortizationSchedule, AmortizationPeriod, calculateIRR } from './financial.utils';
import {
  NominalDollars,
  Rate,
  Percent,
  Years,
  Months,
  MonthlyAmount,
  nominalDollars,
  rate,
  years,
  months,
  monthlyAmount,
} from '../lib/financial-core';

/**
 * Summary metrics for loan amortization calculations
 */
export interface AmortizationSummary {
  monthlyPayment: MonthlyAmount;
  totalInterestPaid: NominalDollars;
  payoffDate: string;
  originalPayoffDate: string;
  monthsSaved: Months;
  yearsSaved: Years;
  percentComplete: number;
  interestSaved: NominalDollars;
  totalExtraPaymentsMade: NominalDollars;
  totalLoanCostWithoutExtra: NominalDollars;
  totalLoanCostWithExtra: NominalDollars;
  totalLoanCostReduction: NominalDollars;
  irr: Rate | null;
  npv: NominalDollars | null;
  effectiveReturn: Rate;
  realReturn: Rate;
  opportunityCost: Rate;
}

/**
 * Real (inflation-adjusted) payment period
 */
export interface RealPaymentPeriod {
  month: number;
  nominalPayment: MonthlyAmount;
  realPrincipal: NominalDollars;
  realInterest: NominalDollars;
  realTotal: MonthlyAmount;
}

/**
 * Input parameters for loan amortization calculations.
 * Note: All rate parameters are percentages (e.g., 7.0 for 7%), not decimals.
 */
export interface LoanAmortizationParams {
  loanAmount: NominalDollars;
  interestRate: Percent;
  loanTerm: Years;
  extraPayment: MonthlyAmount;
  oneTimePayment: NominalDollars;
  discountRate: Percent;
  expectedStockReturn: Percent;
  expectedInflation: Percent;
}

/**
 * Calculate IRR cash flows for prepayment analysis.
 *
 * Creates a series of cash flows representing the difference between
 * regular payments and accelerated payments, suitable for IRR calculation.
 *
 * @param loanAmount - Principal loan amount
 * @param interestRate - Annual interest rate as percentage (e.g., 7.0 for 7%)
 * @param loanTerm - Loan term in years
 * @param extraMonthlyPayment - Additional monthly payment amount
 * @param oneTimePayment - One-time lump sum payment
 * @returns Array of cash flows (negative for outflows, positive for inflows)
 */
export function calculateIrrCashFlows(
  loanAmount: NominalDollars,
  interestRate: Percent,
  loanTerm: Years,
  extraMonthlyPayment: MonthlyAmount,
  oneTimePayment: NominalDollars
): NominalDollars[] {
  if (extraMonthlyPayment === 0 && oneTimePayment === 0) {
    return [];
  }

  const irrCashFlows: NominalDollars[] = [];

  const scheduleWithoutExtra = calculateAmortizationSchedule(
    loanAmount,
    interestRate,
    loanTerm,
    nominalDollars(0),
    nominalDollars(0)
  );

  const scheduleWithExtra = calculateAmortizationSchedule(
    loanAmount,
    interestRate,
    loanTerm,
    extraMonthlyPayment as unknown as NominalDollars,
    oneTimePayment
  );

  if (oneTimePayment > 0) {
    irrCashFlows.push(nominalDollars(-oneTimePayment));
  }

  const maxMonths = Math.max(scheduleWithoutExtra.length, scheduleWithExtra.length);

  for (let i = 0; i < maxMonths; i++) {
    const paymentWithout = scheduleWithoutExtra[i]?.monthlyPayment ?? nominalDollars(0);
    const paymentWith = scheduleWithExtra[i]?.monthlyPayment ?? nominalDollars(0);

    irrCashFlows.push(nominalDollars(paymentWithout - paymentWith));
  }

  return irrCashFlows;
}

/**
 * Calculate NPV of prepayment strategy.
 *
 * Computes the net present value of making extra payments, discounted
 * at the specified rate (typically expected investment return).
 *
 * @param loanAmount - Principal loan amount
 * @param interestRate - Annual interest rate as percentage (e.g., 7.0 for 7%)
 * @param loanTerm - Loan term in years
 * @param extraMonthlyPayment - Additional monthly payment amount
 * @param oneTimePayment - One-time lump sum payment
 * @param discountRate - Annual discount rate as percentage (e.g., 7.0 for 7%)
 * @returns NPV of prepayment strategy, or null if no extra payments
 */
export function calculatePrepaymentNPV(
  loanAmount: NominalDollars,
  interestRate: Percent,
  loanTerm: Years,
  extraMonthlyPayment: MonthlyAmount,
  oneTimePayment: NominalDollars,
  discountRate: Percent
): NominalDollars | null {
  if (extraMonthlyPayment === 0 && oneTimePayment === 0) {
    return null;
  }

  const scheduleWithoutExtra = calculateAmortizationSchedule(
    loanAmount,
    interestRate,
    loanTerm,
    nominalDollars(0),
    nominalDollars(0)
  );

  const scheduleWithExtra = calculateAmortizationSchedule(
    loanAmount,
    interestRate,
    loanTerm,
    extraMonthlyPayment as unknown as NominalDollars,
    oneTimePayment
  );

  const monthlyDiscountRate = discountRate / 100 / 12;
  let npv = 0;

  // Initial one-time payment (negative cash flow at t=0)
  if (oneTimePayment > 0) {
    npv -= oneTimePayment;
  }

  // Calculate NPV of monthly savings
  const maxMonths = Math.max(scheduleWithoutExtra.length, scheduleWithExtra.length);

  for (let i = 0; i < maxMonths; i++) {
    const paymentWithout = scheduleWithoutExtra[i]?.monthlyPayment ?? nominalDollars(0);
    const paymentWith = scheduleWithExtra[i]?.monthlyPayment ?? nominalDollars(0);
    const cashFlowSavings = paymentWithout - paymentWith;

    // Discount the cash flow back to present value
    const discountFactor = Math.pow(1 + monthlyDiscountRate, i + 1);
    npv += cashFlowSavings / discountFactor;
  }

  return nominalDollars(npv);
}

/**
 * Calculate real (inflation-adjusted) payment schedule.
 *
 * Converts nominal payments to real (inflation-adjusted) values,
 * showing the decreasing real burden of fixed payments over time.
 *
 * @param schedule - Amortization schedule with nominal values
 * @param expectedInflation - Expected annual inflation rate as percentage (e.g., 3.0 for 3%)
 * @returns Schedule with inflation-adjusted payment values
 */
export function calculateRealSchedule(
  schedule: AmortizationPeriod[],
  expectedInflation: Percent
): RealPaymentPeriod[] {
  const monthlyInflation = expectedInflation / 100 / 12;

  return schedule.map((period, index) => ({
    month: period.month,
    nominalPayment: monthlyAmount(period.monthlyPayment),
    realTotal: monthlyAmount(period.monthlyPayment / Math.pow(1 + monthlyInflation, index)),
    realPrincipal: nominalDollars(period.principalPaid / Math.pow(1 + monthlyInflation, index)),
    realInterest: nominalDollars(period.interestPaid / Math.pow(1 + monthlyInflation, index)),
  }));
}

/**
 * Calculate comprehensive summary metrics for loan amortization.
 *
 * Computes all key metrics including IRR, NPV, interest savings,
 * and opportunity cost analysis for prepayment strategies.
 *
 * @param params - Loan parameters including amounts, rates, and expectations
 * @returns Comprehensive summary with all calculated metrics
 */
export function calculateAmortizationSummary(params: LoanAmortizationParams): AmortizationSummary {
  const {
    loanAmount,
    interestRate,
    loanTerm,
    extraPayment,
    oneTimePayment,
    discountRate,
    expectedStockReturn,
    expectedInflation,
  } = params;

  const scheduleWithExtra = calculateAmortizationSchedule(
    loanAmount,
    interestRate,
    loanTerm,
    extraPayment as unknown as NominalDollars,
    oneTimePayment
  );
  const scheduleWithoutExtra = calculateAmortizationSchedule(
    loanAmount,
    interestRate,
    loanTerm,
    nominalDollars(0),
    nominalDollars(0)
  );

  const totalInterestWithExtra = scheduleWithExtra.at(-1)?.totalInterestPaid ?? nominalDollars(0);
  const totalInterestWithoutExtra = scheduleWithoutExtra.at(-1)?.totalInterestPaid ?? nominalDollars(0);

  // Timeline calculations
  const originalMonthsToPayoff = scheduleWithoutExtra.length;
  const actualMonthsToPayoff = scheduleWithExtra.length;
  const monthsSaved = originalMonthsToPayoff - actualMonthsToPayoff;
  const yearsSaved = monthsSaved / 12;

  // Calculate percentage of original term completed with extra payments
  const percentComplete = (actualMonthsToPayoff / originalMonthsToPayoff) * 100;

  const originalPayoffDate = new Date();
  originalPayoffDate.setMonth(originalPayoffDate.getMonth() + originalMonthsToPayoff);

  const payoffDate = new Date();
  payoffDate.setMonth(payoffDate.getMonth() + actualMonthsToPayoff);

  const totalExtraPaymentsMade =
    (extraPayment || 0) * scheduleWithExtra.length + (oneTimePayment || 0);
  const interestSaved = totalInterestWithoutExtra - totalInterestWithExtra;

  const totalLoanCostWithoutExtra = loanAmount + totalInterestWithoutExtra;
  const totalLoanCostWithExtra = loanAmount + totalInterestWithExtra;
  const totalLoanCostReduction = totalExtraPaymentsMade + interestSaved;

  const irrCashFlows = calculateIrrCashFlows(
    loanAmount,
    interestRate,
    loanTerm,
    extraPayment,
    oneTimePayment
  );

  const monthlyIRR = calculateIRR(irrCashFlows);
  const annualIRR = monthlyIRR ? rate(Math.pow(1 + monthlyIRR, 12) - 1) : null;

  const npv = calculatePrepaymentNPV(
    loanAmount,
    interestRate,
    loanTerm,
    extraPayment,
    oneTimePayment,
    discountRate
  );

  // IMPORTANT: The "effective return" on mortgage prepayment equals your mortgage rate
  // Every extra dollar paid saves you that much in interest (guaranteed, risk-free)
  const effectiveReturn = rate(interestRate / 100);

  // Real (inflation-adjusted) return
  const realReturn = rate((interestRate / 100) - (expectedInflation / 100));

  // Opportunity cost: what you give up by not investing in stocks
  const opportunityCost = rate((expectedStockReturn / 100) - (interestRate / 100));

  return {
    monthlyPayment: monthlyAmount(scheduleWithoutExtra[0]?.monthlyPayment ?? nominalDollars(0)),
    totalInterestPaid: nominalDollars(totalInterestWithExtra),
    payoffDate: payoffDate.toLocaleDateString('en-US', { year: 'numeric', month: 'long' }),
    originalPayoffDate: originalPayoffDate.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
    }),
    monthsSaved: months(monthsSaved),
    yearsSaved: years(yearsSaved),
    percentComplete,
    interestSaved: nominalDollars(interestSaved),
    totalExtraPaymentsMade: nominalDollars(totalExtraPaymentsMade),
    totalLoanCostWithoutExtra: nominalDollars(totalLoanCostWithoutExtra),
    totalLoanCostWithExtra: nominalDollars(totalLoanCostWithExtra),
    totalLoanCostReduction: nominalDollars(totalLoanCostReduction),
    irr: annualIRR,
    npv,
    effectiveReturn,
    realReturn,
    opportunityCost,
  };
}

/**
 * Calculate timeline metrics for prepayment analysis.
 *
 * Computes months saved and payoff dates without full summary.
 *
 * @param loanAmount - Principal loan amount
 * @param interestRate - Annual interest rate as percentage (e.g., 7.0 for 7%)
 * @param loanTerm - Loan term in years
 * @param extraPayment - Additional monthly payment amount
 * @param oneTimePayment - One-time lump sum payment
 * @returns Timeline metrics
 */
export function calculateTimelineMetrics(
  loanAmount: NominalDollars,
  interestRate: Percent,
  loanTerm: Years,
  extraPayment: MonthlyAmount,
  oneTimePayment: NominalDollars
): { monthsSaved: Months; yearsSaved: Years; actualMonths: Months; originalMonths: Months } {
  const scheduleWithExtra = calculateAmortizationSchedule(
    loanAmount,
    interestRate,
    loanTerm,
    extraPayment as unknown as NominalDollars,
    oneTimePayment
  );
  const scheduleWithoutExtra = calculateAmortizationSchedule(
    loanAmount,
    interestRate,
    loanTerm,
    nominalDollars(0),
    nominalDollars(0)
  );

  const originalMonths = scheduleWithoutExtra.length;
  const actualMonths = scheduleWithExtra.length;
  const monthsSaved = originalMonths - actualMonths;

  return {
    monthsSaved: months(monthsSaved),
    yearsSaved: years(monthsSaved / 12),
    actualMonths: months(actualMonths),
    originalMonths: months(originalMonths),
  };
}

/**
 * Calculate interest savings from prepayment.
 *
 * @param loanAmount - Principal loan amount
 * @param interestRate - Annual interest rate as percentage (e.g., 7.0 for 7%)
 * @param loanTerm - Loan term in years
 * @param extraPayment - Additional monthly payment amount
 * @param oneTimePayment - One-time lump sum payment
 * @returns Interest saved by making extra payments
 */
export function calculateInterestSavings(
  loanAmount: NominalDollars,
  interestRate: Percent,
  loanTerm: Years,
  extraPayment: MonthlyAmount,
  oneTimePayment: NominalDollars
): NominalDollars {
  const scheduleWithExtra = calculateAmortizationSchedule(
    loanAmount,
    interestRate,
    loanTerm,
    extraPayment as unknown as NominalDollars,
    oneTimePayment
  );
  const scheduleWithoutExtra = calculateAmortizationSchedule(
    loanAmount,
    interestRate,
    loanTerm,
    nominalDollars(0),
    nominalDollars(0)
  );

  const totalInterestWithExtra = scheduleWithExtra.at(-1)?.totalInterestPaid ?? nominalDollars(0);
  const totalInterestWithoutExtra = scheduleWithoutExtra.at(-1)?.totalInterestPaid ?? nominalDollars(0);

  return nominalDollars(totalInterestWithoutExtra - totalInterestWithExtra);
}
