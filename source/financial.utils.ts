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

import {
  NominalDollars,
  Rate,
  Years,
  Percent,
  nominalDollars,
  rate,
} from '@lib/financial-core';

/**
 * Calculates the geometric mean of a series of percentage returns.
 * The geometric mean is a more accurate measure of the average return over multiple periods than the arithmetic mean.
 *
 * @param returns A string of comma-separated percentage returns (e.g., "10, -5, 8.5").
 * @returns The geometric mean as a rate (decimal), or 0 if the input is invalid or contains no valid returns.
 */
export function calculateGeometricMean(returnsStr: string | undefined | null): Rate {
  if (!returnsStr || typeof returnsStr !== 'string') {
    return rate(0);
  }

  const returns = returnsStr
    .split(',')
    .map(s => parseFloat(s.trim()) / 100) // Convert percentage string to decimal
    .filter(n => !isNaN(n) && n > -1);   // Filter out invalid numbers and returns <= -100% which are nonsensical

  if (returns.length === 0) {
    return rate(0);
  }

  // Calculate the product of (1 + r) for each return
  const productOfReturns = returns.reduce((acc, r) => acc * (1 + r), 1);

  // Calculate the geometric mean and convert back to a percentage
  const geometricMean = Math.pow(productOfReturns, 1 / returns.length) - 1;

  return rate(geometricMean);
}

export interface AmortizationPeriod {
  month: number; // Period index (1, 2, 3...), not a duration
  startingBalance: NominalDollars;
  monthlyPayment: NominalDollars;
  principalPaid: NominalDollars;
  interestPaid: NominalDollars;
  endingBalance: NominalDollars;
  totalInterestPaid: NominalDollars;
}

/**
 * Calculates the monthly mortgage payment using the standard amortization formula.
 *
 * @param principal - The loan amount (principal)
 * @param annualInterestRate - Annual interest rate as a percentage (e.g., 5.0 for 5%)
 * @param termYears - Loan term in years
 * @returns Monthly payment amount, or 0 for invalid inputs
 */
export function calculateMonthlyMortgagePayment(
  principal: NominalDollars,
  annualInterestRate: Percent,
  termYears: Years
): NominalDollars {
  if (principal <= 0 || annualInterestRate < 0 || termYears <= 0) {
    return nominalDollars(0);
  }

  const monthlyRate = annualInterestRate / 100 / 12;
  const numPayments = termYears * 12;

  // Handle 0% interest rate edge case
  if (monthlyRate === 0) {
    return nominalDollars(principal / numPayments);
  }

  return nominalDollars(
    (principal * (monthlyRate * Math.pow(1 + monthlyRate, numPayments))) /
    (Math.pow(1 + monthlyRate, numPayments) - 1)
  );
}

export function calculateAmortizationSchedule(
  originalPrincipal: NominalDollars,
  annualRate: Percent,
  termYears: Years,
  extraMonthlyPayment: NominalDollars = nominalDollars(0),
  initialOneTimePayment: NominalDollars = nominalDollars(0)
): AmortizationPeriod[] {
  if (originalPrincipal <= 0 || annualRate < 0 || termYears <= 0) {
    return [];
  }

  const monthlyRate = (annualRate / 100) / 12;
  const numberOfPayments = termYears * 12;

  // Calculate the standard monthly payment based on the ORIGINAL principal and term
  const standardMonthlyPayment = monthlyRate > 0
    ? originalPrincipal * (monthlyRate * Math.pow(1 + monthlyRate, numberOfPayments)) / (Math.pow(1 + monthlyRate, numberOfPayments) - 1)
    : originalPrincipal / numberOfPayments;

  const schedule: AmortizationPeriod[] = [];
  let balance = originalPrincipal as number; // Start with the original principal
  let cumulativeInterest = 0;

  // Apply the initial one-time payment as a direct principal reduction before the first monthly payment
  if (initialOneTimePayment > 0) {
      balance -= initialOneTimePayment;
      // If the loan is paid off by the one-time payment, return a single entry for it
      if (balance <= 0) {
          return [{
              month: 1,
              startingBalance: originalPrincipal,
              monthlyPayment: nominalDollars(initialOneTimePayment), // The one-time payment itself
              principalPaid: originalPrincipal, // Entire original principal paid
              interestPaid: nominalDollars(0),
              endingBalance: nominalDollars(0),
              totalInterestPaid: nominalDollars(0)
          }];
      }
  }

  for (let month = 1; balance > 0; month++) {
    const interest = balance * monthlyRate;

    // The total payment is the standard monthly payment (based on original principal) + any extra monthly payment
    const totalPayment = standardMonthlyPayment + extraMonthlyPayment;

    let principalPaid = totalPayment - interest;
    let actualPayment = totalPayment;

    // Handle final payment if balance is less than calculated principalPaid
    if (balance < principalPaid) {
      principalPaid = balance;
      actualPayment = balance + interest;
    }

    balance -= principalPaid;
    cumulativeInterest += interest;

    schedule.push({
      month,
      startingBalance: nominalDollars(month === 1 ? (originalPrincipal - initialOneTimePayment) : schedule[schedule.length - 1].endingBalance),
      monthlyPayment: nominalDollars(actualPayment),
      principalPaid: nominalDollars(principalPaid),
      interestPaid: nominalDollars(interest),
      endingBalance: nominalDollars(balance),
      totalInterestPaid: nominalDollars(cumulativeInterest),
    });
  }

  return schedule;
}

/**
 * @internal Private helper for calculateIRR.
 *
 * Domain-specific NPV calculations should use tool-specific wrappers:
 *   - loan-amortization.utils.calculatePrepaymentNPV() - handles percentage rates, one-time payments
 *   - [other tool-specific NPV functions as needed]
 *
 * Why this is private and not shared:
 *   - This function expects decimal rates (e.g., 0.07 for 7%)
 *   - Domain wrappers handle percentage rates (e.g., 7.0 for 7%)
 *   - Exposing a "shared" NPV would require contract conversion layers
 *     that add more complexity than the apparent duplication saves
 *
 * @param discountRate Discount rate as a decimal (e.g., 0.07 for 7%)
 * @param cashFlows Array of cash flows (index 0 = period 1)
 * @returns Net present value
 */
function calculateNPV(discountRate: Rate, cashFlows: NominalDollars[]): NominalDollars {
  let npv = 0;
  for (let i = 0; i < cashFlows.length; i++) {
    npv += cashFlows[i] / Math.pow(1 + discountRate, i + 1);
  }
  return nominalDollars(npv);
}

export function calculateIRR(
  cashFlows: NominalDollars[],
  _guess: Rate = rate(0.1),
  maxIterations: number = 100,
  tolerance: number = 1e-6
): Rate | null {
  if (cashFlows.length === 0) {
    return null;
  }

  let low = -0.99; // Lower bound for IRR
  let high = 1.0;  // Upper bound for IRR
  let mid = (low + high) / 2;

  for (let i = 0; i < maxIterations; i++) {
    const npv = calculateNPV(rate(mid), cashFlows);

    if (Math.abs(npv) < tolerance) {
      return rate(mid);
    }

    if (npv > 0) {
      low = mid;
    } else {
      high = mid;
    }
    mid = (low + high) / 2;
  }

  // If no solution is found, check the boundaries
  if (Math.abs(calculateNPV(rate(low), cashFlows)) < tolerance) return rate(low);
  if (Math.abs(calculateNPV(rate(high), cashFlows)) < tolerance) return rate(high);

  return null; // Return null if no solution found within iterations
}

/**
 * Calculates the Compound Annual Growth Rate (CAGR) for a series of returns.
 * @param returnsStr A string of comma-separated percentage returns.
 * @returns The CAGR as a percentage.
 */
export function calculateCagr(returnsStr: string | undefined | null): Percent | null {
  if (!returnsStr) return null;
  const returns = returnsStr.split(',').map(s => parseFloat(s.trim()) / 100).filter(n => !isNaN(n) && n > -1);
  if (returns.length === 0) return null;

  const productOfReturns = returns.reduce((acc, r) => acc * (1 + r), 1);
  return (Math.pow(productOfReturns, 1 / returns.length) - 1) * 100 as Percent;
}

/**
 * Calculates the Sharpe Ratio for a series of returns.
 * @param returnsStr A string of comma-separated percentage returns.
 * @param riskFreeRatePercent The risk-free rate as a percentage (defaults to 0).
 * @returns The Sharpe Ratio (unitless ratio).
 */
export function calculateSharpeRatio(returnsStr: string | undefined | null, riskFreeRatePercent: Percent = 0 as Percent): number | null {
  if (!returnsStr) return null;
  const returns = returnsStr.split(',').map(s => parseFloat(s.trim())).filter(n => !isNaN(n));
  if (returns.length < 2) return null;

  const meanReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
  const stdDev = Math.sqrt(returns.map(x => Math.pow(x - meanReturn, 2)).reduce((a, b) => a + b, 0) / (returns.length - 1));

  if (stdDev === 0) return null;

  return (meanReturn - riskFreeRatePercent) / stdDev;
}
