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
  Scenario, ScenarioResult, PeriodResult, Balance,
  Policy, Environment, Asset, Liability, LiabilityType,
  ensureMultiAccountBalance, isMultiAccountBalance,
  AccountBalance, AccountType, AssetValue, AccountPeriodResult,
  migrateAccountTypeToPolicy, CashFlowDistributionConfig
} from './simulation.types';
import { calculateTax, type TaxCalculationContext } from './tax-calculator';
import type { AccountPolicy } from './policy.types';

/**
 * Internal state tracked across periods for tax calculations.
 */
interface SimulationState {
  lifetimeExemptionUsed: number;
  annualExemptionUsed: number;
  currentUserAge?: number;
}

export class SimulationEngine {

  public run(scenario: Scenario): ScenarioResult {
    const results: PeriodResult[] = [];

    // Migration: Ensure we're working with multi-account format
    let lastBalance = ensureMultiAccountBalance(scenario.initialBalance);

    // Initialize simulation state for tracking across periods
    const state: SimulationState = {
      lifetimeExemptionUsed: 0,
      annualExemptionUsed: 0,
      currentUserAge: scenario.userAge,
    };

    for (let i = 0; i < scenario.duration.numberOfPeriods; i++) {
      try {
        // Check if scenario.policies[i] is defined before proceeding
        if (!scenario.policies[i]) {
          // eslint-disable-next-line local-rules/pure-utils-only -- Critical simulation diagnostic
          console.warn(`Policy for period ${i} is undefined. Skipping simulation for this period and using default values.`);
          results.push({
            period: i,
            beginBalance: lastBalance,
            endBalance: lastBalance,
            netCashFlow: 0,
            investmentGrowth: 0,
            cashShortfall: 0
          });
          // lastBalance remains unchanged for the next iteration
          continue; // Skip to the next iteration of the loop
        }

        const periodResult = this.runSinglePeriod(
          i,
          lastBalance,
          scenario.policies[i],
          scenario.environments[i],
          scenario.cashFlows.flows[i],
          scenario.equityIncome?.income[i] ?? 0,
          scenario.equityIncome?.alpha ?? 0,
          scenario.equityIncome?.beta ?? 1.0,
          scenario.cashFlowDistribution,
          state,
        );
        results.push(periodResult);
        lastBalance = periodResult.endBalance;

        // Increment user age each period (1 period = 1 year)
        if (state.currentUserAge !== undefined) {
          state.currentUserAge++;
        }

        // Reset annual exemption at the start of each year
        state.annualExemptionUsed = 0;
      } catch (error) {
        // eslint-disable-next-line local-rules/pure-utils-only -- Critical simulation diagnostic
        console.error(`Error simulating period ${i}. Skipping.`, error);
        // Push a dummy result to keep the timeline consistent
        results.push({
          period: i,
          beginBalance: lastBalance,
          endBalance: lastBalance, // End balance is the same as beginning
          netCashFlow: 0,
          investmentGrowth: 0,
          cashShortfall: 0, // Add missing property
        });
      }
    }

    return { periods: results };
  }

  private runSinglePeriod(
    period: number,
    beginBalance: Balance,
    policy: Policy,
    environment: Environment,
    cashFlow: number,
    equityIncome: number,
    alpha: number,
    beta: number,
    distributionConfig?: CashFlowDistributionConfig,
    state?: SimulationState,
  ): PeriodResult {
    // Handle both legacy and multi-account formats
    if (!isMultiAccountBalance(beginBalance)) {
      // Fallback: if somehow a legacy balance slipped through, use old logic
      return this.runSinglePeriodLegacy(
        period, beginBalance, policy, environment, cashFlow, equityIncome, alpha, beta
      );
    }

    // Multi-account processing
    const accountResults = new Map<string, AccountPeriodResult>();
    const newAccounts = new Map<string, AccountBalance>();

    let totalGrowth = 0;
    let totalCashShortfall = 0;
    let totalTaxPaid = 0;

    // Calculate cash flow distribution across accounts
    const cashFlowDistribution = this.distributeCashFlows(
      beginBalance.accounts,
      cashFlow,
      distributionConfig?.cashFlowStrategy ?? 'proportional',
      distributionConfig?.targetAccountId
    );

    // Calculate equity income distribution (default: route to taxable accounts)
    const equityIncomeDistribution = this.distributeEquityIncome(
      beginBalance.accounts,
      equityIncome,
      distributionConfig?.equityIncomeStrategy ?? 'taxable'
    );

    // Process each account with its allocated cash flow and equity income
    beginBalance.accounts.forEach((accountBalance, accountName) => {
      const accountCashFlow = cashFlowDistribution.get(accountName) ?? 0;
      const accountEquityIncome = equityIncomeDistribution.get(accountName) ?? 0;

      const accountResult = this.processAccount(
        accountName,
        accountBalance,
        policy,
        environment,
        accountCashFlow,
        accountEquityIncome,
        alpha,
        beta,
        period,
        state
      );

      accountResults.set(accountName, accountResult.periodResult);
      newAccounts.set(accountName, accountResult.endBalance);

      totalGrowth += accountResult.periodResult.growth;
      totalTaxPaid += accountResult.periodResult.rebalancingTax ?? 0;
      totalCashShortfall += accountResult.periodResult.cashShortfall ?? 0;
    });

    // Handle liabilities (mortgage payments deducted from taxable accounts)
    const { updatedLiabilities, mortgagePayment: _mortgagePayment } = this.processLiabilities(
      beginBalance.liabilities,
      newAccounts,
      environment
    );

    const endBalance: Balance = {
      accounts: newAccounts,
      liabilities: updatedLiabilities,
    };

    return {
      period,
      beginBalance,
      endBalance,
      netCashFlow: cashFlow,
      investmentGrowth: totalGrowth,
      cashShortfall: totalCashShortfall,
      accountResults,
      taxPaid: totalTaxPaid,
    };
  }

  /**
   * Distributes total cash flow across accounts based on the specified strategy.
   */
  private distributeCashFlows(
    accounts: ReadonlyMap<string, AccountBalance>,
    totalCashFlow: number,
    strategy: 'proportional' | 'taxable-first' | 'single-account',
    targetAccountId?: string
  ): Map<string, number> {
    const distribution = new Map<string, number>();

    if (strategy === 'single-account' && targetAccountId) {
      // All cash flow to a single account
      accounts.forEach((_, accountName) => {
        distribution.set(accountName, accountName === targetAccountId ? totalCashFlow : 0);
      });
      return distribution;
    }

    if (strategy === 'taxable-first') {
      // Route to taxable accounts first
      const taxableAccounts: string[] = [];
      const otherAccounts: string[] = [];

      accounts.forEach((accountBalance, accountName) => {
        if (accountBalance.metadata.type === AccountType.TAXABLE) {
          taxableAccounts.push(accountName);
        } else {
          otherAccounts.push(accountName);
        }
      });

      // If we have taxable accounts, distribute among them proportionally
      if (taxableAccounts.length > 0) {
        let totalTaxableValue = 0;
        taxableAccounts.forEach(name => {
          const acc = accounts.get(name)!;
          acc.portfolio.assets.forEach(asset => totalTaxableValue += asset.value);
        });

        taxableAccounts.forEach(name => {
          const acc = accounts.get(name)!;
          let accValue = 0;
          acc.portfolio.assets.forEach(asset => accValue += asset.value);
          const proportion = totalTaxableValue > 0 ? accValue / totalTaxableValue : 1 / taxableAccounts.length;
          distribution.set(name, totalCashFlow * proportion);
        });

        // Other accounts get nothing
        otherAccounts.forEach(name => distribution.set(name, 0));
      } else {
        // No taxable accounts, fall back to proportional
        return this.distributeCashFlows(accounts, totalCashFlow, 'proportional');
      }

      return distribution;
    }

    // Default: proportional distribution by account value
    let totalValue = 0;
    accounts.forEach(accountBalance => {
      accountBalance.portfolio.assets.forEach(asset => totalValue += asset.value);
    });

    if (totalValue === 0) {
      // Edge case: all accounts empty, distribute equally
      const numAccounts = accounts.size;
      accounts.forEach((_, accountName) => {
        distribution.set(accountName, totalCashFlow / numAccounts);
      });
    } else {
      accounts.forEach((accountBalance, accountName) => {
        let accValue = 0;
        accountBalance.portfolio.assets.forEach(asset => accValue += asset.value);
        distribution.set(accountName, totalCashFlow * (accValue / totalValue));
      });
    }

    return distribution;
  }

  /**
   * Distributes equity income across accounts based on the specified strategy.
   * By default, routes to taxable accounts since vested RSUs/stock grants
   * typically go to taxable brokerage accounts.
   */
  private distributeEquityIncome(
    accounts: ReadonlyMap<string, AccountBalance>,
    totalEquityIncome: number,
    strategy: 'taxable' | 'proportional'
  ): Map<string, number> {
    const distribution = new Map<string, number>();

    if (strategy === 'proportional') {
      return this.distributeCashFlows(accounts, totalEquityIncome, 'proportional');
    }

    // Default: route to taxable accounts (vested RSUs go to brokerage)
    const taxableAccounts: string[] = [];

    accounts.forEach((accountBalance, accountName) => {
      if (accountBalance.metadata.type === AccountType.TAXABLE) {
        taxableAccounts.push(accountName);
      }
    });

    if (taxableAccounts.length === 0) {
      // No taxable accounts - fall back to proportional (unusual scenario)
      // eslint-disable-next-line local-rules/pure-utils-only -- Critical simulation diagnostic
      console.warn('No taxable accounts found for equity income - using proportional distribution');
      return this.distributeCashFlows(accounts, totalEquityIncome, 'proportional');
    }

    // Distribute among taxable accounts proportionally
    let totalTaxableValue = 0;
    taxableAccounts.forEach(name => {
      const acc = accounts.get(name)!;
      acc.portfolio.assets.forEach(asset => totalTaxableValue += asset.value);
    });

    accounts.forEach((accountBalance, accountName) => {
      if (taxableAccounts.includes(accountName)) {
        let accValue = 0;
        accountBalance.portfolio.assets.forEach(asset => accValue += asset.value);
        const proportion = totalTaxableValue > 0
          ? accValue / totalTaxableValue
          : 1 / taxableAccounts.length;
        distribution.set(accountName, totalEquityIncome * proportion);
      } else {
        distribution.set(accountName, 0);
      }
    });

    return distribution;
  }

  /**
   * Legacy implementation for backward compatibility.
   * Processes a single period using the old flat assets structure.
   */
  private runSinglePeriodLegacy(
    period: number,
    beginBalance: Balance,
    policy: Policy,
    environment: Environment,
    cashFlow: number,
    equityIncome: number,
    alpha: number,
    beta: number,
  ): PeriodResult {
    const assets = new Map(beginBalance.assets);
    const liabilities = new Map(beginBalance.liabilities);

    let totalCash = assets.get(Asset.CASH) ?? 0;
    let totalEquity = assets.get(Asset.EQUITY) ?? 0;
    let totalHomeEquity = assets.get(Asset.HOME_EQUITY) ?? 0;

    // 1. Apply real market growth to the equity held at the beginning of the period.
    const realMarketReturn = environment.marketReturnPercentage - environment.inflationPercentage;
    const equityGrowth = totalEquity * (realMarketReturn / 100);
    totalEquity += equityGrowth;

    // 1a. Apply risk-free growth to the cash held at the beginning of the period.
    const realRiskFreeRate = (environment.riskFreeRate ?? 0) - environment.inflationPercentage;
    const cashGrowth = totalCash * (realRiskFreeRate / 100);
    totalCash += cashGrowth;

    // 2. Handle Liabilities (e.g., Mortgage Payments)
    liabilities.forEach((liability, key) => {
      if (liability.type === LiabilityType.MORTGAGE && liability.initialAmount > 0) {
        const monthlyInterestRate = liability.interestRate / 100 / 12;
        const numberOfPayments = liability.termYears * 12;
        if (liability.paymentsMade >= numberOfPayments) return;

        const monthlyPayment = liability.initialAmount * 
          (monthlyInterestRate * Math.pow(1 + monthlyInterestRate, numberOfPayments)) / 
          (Math.pow(1 + monthlyInterestRate, numberOfPayments) - 1);
        
        const annualPayment = monthlyPayment * 12;
        const remainingBalance = liability.initialAmount * 
          (Math.pow(1 + monthlyInterestRate, numberOfPayments) - Math.pow(1 + monthlyInterestRate, liability.paymentsMade)) / 
          (Math.pow(1 + monthlyInterestRate, numberOfPayments) - 1);

        const interestForYear = remainingBalance * (liability.interestRate / 100);
        const principalForYear = annualPayment - interestForYear;

        totalCash -= annualPayment;
        totalHomeEquity += principalForYear;

        const updatedLiability = { ...liability, paymentsMade: liability.paymentsMade + 12 };
        liabilities.set(key, updatedLiability);
      }
    });

    // 3. Apply cash flow from savings/work.
    const realCashFlow = cashFlow / (1 + environment.inflationPercentage / 100);
    totalCash += realCashFlow;

    // 3a. Apply equity income.
    const realEquityIncome = equityIncome / (1 + environment.inflationPercentage / 100);
    const realMarketReturnForEquityComp = environment.marketReturnPercentage - environment.inflationPercentage;
    const equityCompReturn = alpha + (beta * realMarketReturnForEquityComp);
    const equityIncomeGrowth = realEquityIncome * (equityCompReturn / 100);
    totalEquity += realEquityIncome + equityIncomeGrowth;

    // 4. Apply real appreciation to home equity
    const realEstateAppreciation = (environment.realEstateAppreciation ?? 0) - environment.inflationPercentage;
    const homeAppreciation = totalHomeEquity * (realEstateAppreciation / 100);
    totalHomeEquity += homeAppreciation;

    // 5. Check for cash shortfall before rebalancing.
    let cashShortfall = 0;
    if (totalCash < 0) {
      cashShortfall = -totalCash; // Record the positive shortfall amount
      totalEquity -= cashShortfall; // Sell equity to cover the cash deficit
      totalCash = 0; // Cash is replenished to zero
    }

    // 6. Rebalance the final portfolio to match the policy for the END of the period.
    const totalPortfolio = totalCash + totalEquity;
    const equityPolicy = policy.allocation.find(a => a.asset === Asset.EQUITY);
    const equityPercentage = equityPolicy ? equityPolicy.percentage : 0;
    
    const finalEquity = totalPortfolio * equityPercentage;
    const finalCash = totalPortfolio * (1 - equityPercentage);

    const totalGrowth = equityGrowth + cashGrowth;

    const endBalance: Balance = {
      assets: new Map([
        [Asset.CASH, finalCash],
        [Asset.EQUITY, finalEquity],
        [Asset.HOME_EQUITY, totalHomeEquity],
      ]),
      liabilities: liabilities,
    };

    return {
      period,
      beginBalance,
      endBalance,
      netCashFlow: cashFlow,
      investmentGrowth: totalGrowth,
      cashShortfall,
    };
  }

  /**
   * Processes a single account for one period.
   * This encapsulates the core simulation logic for one account.
   */
  private processAccount(
    accountName: string,
    accountBalance: AccountBalance,
    policy: Policy,
    environment: Environment,
    cashFlowForAccount: number,
    equityIncomeForAccount: number,
    alpha: number,
    beta: number,
    period: number,
    state?: SimulationState
  ): {
    endBalance: AccountBalance;
    periodResult: AccountPeriodResult;
  } {

    const assets = new Map(accountBalance.portfolio.assets);
    const _accountType = accountBalance.metadata.type;

    // Extract current holdings
    let cash = assets.get(Asset.CASH)?.value ?? 0;
    let equity = assets.get(Asset.EQUITY)?.value ?? 0;
    let homeEquity = assets.get(Asset.HOME_EQUITY)?.value ?? 0;

    const beginValue = cash + equity + homeEquity;

    // 1. Apply market growth to equity
    const realMarketReturn = environment.marketReturnPercentage - environment.inflationPercentage;
    const equityGrowth = equity * (realMarketReturn / 100);
    equity += equityGrowth;

    // 2. Apply risk-free growth to cash
    const realRiskFreeRate = (environment.riskFreeRate ?? 0) - environment.inflationPercentage;
    const cashGrowth = cash * (realRiskFreeRate / 100);
    cash += cashGrowth;

    // 3. Apply cash flow (for now, all goes to this account - TODO: distribute proportionally)
    const realCashFlow = cashFlowForAccount / (1 + environment.inflationPercentage / 100);
    cash += realCashFlow;

    // 4. Apply equity income (for now, all goes to this account - TODO: route to correct account)
    const realEquityIncome = equityIncomeForAccount / (1 + environment.inflationPercentage / 100);
    const equityCompReturn = alpha + (beta * realMarketReturn);
    const equityIncomeGrowth = realEquityIncome * (equityCompReturn / 100);
    equity += realEquityIncome + equityIncomeGrowth;

    // 5. Apply real estate appreciation
    const realEstateAppreciation = (environment.realEstateAppreciation ?? 0) - environment.inflationPercentage;
    const homeAppreciation = homeEquity * (realEstateAppreciation / 100);
    homeEquity += homeAppreciation;

    // 6. Handle cash shortfall
    let cashShortfall = 0;
    if (cash < 0) {
      cashShortfall = -cash;
      equity -= cashShortfall;
      cash = 0;
    }

    // 7. Rebalance portfolio (with policy-based tax calculation)
    const rebalanceResult = this.rebalanceAccount(
      cash,
      equity,
      policy,
      accountBalance,
      assets,
      period,
      environment.tax,
      state
    );

    const endBalance: AccountBalance = {
      metadata: accountBalance.metadata,
      portfolio: {
        assets: new Map([
          [Asset.CASH, { value: rebalanceResult.finalCash, costBasis: rebalanceResult.finalCash }],
          [Asset.EQUITY, { value: rebalanceResult.finalEquity, costBasis: rebalanceResult.equityCostBasis }],
          [Asset.HOME_EQUITY, { value: homeEquity, costBasis: homeEquity }],
        ]),
      },
    };

    const periodResult: AccountPeriodResult = {
      accountName,
      beginValue,
      endValue: rebalanceResult.finalCash + rebalanceResult.finalEquity + homeEquity,
      contributions: realCashFlow > 0 ? realCashFlow : 0,
      withdrawals: realCashFlow < 0 ? -realCashFlow : 0,
      growth: equityGrowth + cashGrowth + homeAppreciation,
      rebalancingTax: rebalanceResult.taxPaid,
      cashShortfall,
    };

    return { endBalance, periodResult };
  }

  /**
   * Rebalances a portfolio to match the target policy.
   * Uses policy-based tax calculation for accounts with rebalancing tax rules.
   *
   * PHASE 4: Now uses AccountPolicy tax rules instead of hardcoded AccountType logic.
   */
  private rebalanceAccount(
    cash: number,
    equity: number,
    policy: Policy,
    accountBalance: AccountBalance,
    currentAssets: Map<Asset, AssetValue>,
    period: number,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Will be Tax type once we implement Phase 5
    taxConfig?: any,
    state?: SimulationState
  ): {
    finalCash: number;
    finalEquity: number;
    equityCostBasis: number;
    taxPaid: number;
  } {

    const totalPortfolio = cash + equity;
    const equityPolicy = policy.allocation.find(a => a.asset === Asset.EQUITY);
    const targetEquityPercentage = equityPolicy?.percentage ?? 0;

    const targetEquity = totalPortfolio * targetEquityPercentage;
    const _targetCash = totalPortfolio * (1 - targetEquityPercentage);

    const currentEquityCostBasis = currentAssets.get(Asset.EQUITY)?.costBasis ?? equity;
    let taxPaid = 0;
    let newEquityCostBasis = currentEquityCostBasis;

    // PHASE 4: Policy-based tax calculation
    // Get AccountPolicy (migrate from AccountType if needed)
    let accountPolicy = accountBalance.metadata.policy;
    if (!accountPolicy) {
      accountPolicy = migrateAccountTypeToPolicy(accountBalance.metadata.type);
    }

    // Check if account has rebalancing tax rule
    const rebalancingTaxRule = accountPolicy.taxTreatment.rebalancingTax;

    if (rebalancingTaxRule) {
      const equityToSell = equity - targetEquity;

      if (equityToSell > 0) {
        // Selling equity - calculate capital gains tax using policy-based tax calculator
        const proportionalCostBasis = (equityToSell / equity) * currentEquityCostBasis;
        const capitalGain = equityToSell - proportionalCostBasis;

        if (capitalGain > 0) {
          // Use policy-based tax calculation with state tracking
          const taxResult = this.calculatePolicyBasedTax(
            capitalGain,
            rebalancingTaxRule,
            state?.currentUserAge,
            totalPortfolio,
            state?.lifetimeExemptionUsed ?? 0,
            state?.annualExemptionUsed ?? 0
          );
          taxPaid = taxResult.totalTax;

          // Update state with exemptions used (if state tracking is enabled)
          if (state) {
            state.lifetimeExemptionUsed += taxResult.exemptionApplied;
            state.annualExemptionUsed += taxResult.exemptionApplied;
          }
        }

        // Update cost basis (proportional reduction)
        newEquityCostBasis = currentEquityCostBasis - proportionalCostBasis;
      } else if (equityToSell < 0) {
        // Buying equity - increase cost basis
        const equityToBuy = -equityToSell;
        newEquityCostBasis = currentEquityCostBasis + equityToBuy; // Cost basis = purchase price
      }
    }

    // Accounts without rebalancing tax rule pay no tax (tax-free, tax-deferred)

    // Adjust targets for tax payment (tax comes out of cash)
    const adjustedTotalPortfolio = totalPortfolio - taxPaid;
    const adjustedTargetEquity = adjustedTotalPortfolio * targetEquityPercentage;
    const adjustedTargetCash = adjustedTotalPortfolio * (1 - targetEquityPercentage);

    return {
      finalCash: adjustedTargetCash,
      finalEquity: adjustedTargetEquity,
      equityCostBasis: newEquityCostBasis,
      taxPaid,
    };
  }

  /**
   * PHASE 4 INTEGRATION POINT: Calculate tax using policy-based tax calculator.
   *
   * This helper method demonstrates how to use the new `calculateTax` utility
   * with AccountPolicy-based tax rules. In Phase 4, this will replace the
   * hardcoded tax logic in `rebalanceAccount` (line 367-389).
   *
   * Example usage for rebalancing tax:
   * ```typescript
   * const taxResult = this.calculatePolicyBasedTax(
   *   capitalGain,
   *   accountPolicy.taxTreatment.rebalancingTax,
   *   userAge,
   *   accountBalance
   * );
   * const taxPaid = taxResult.totalTax;
   * ```
   *
   * @param taxableAmount Amount subject to taxation (e.g., withdrawal, capital gain)
   * @param taxRule Tax rule from AccountPolicy (e.g., withdrawalTax, rebalancingTax)
   * @param userAge Current user age (for age-based exemptions/penalties)
   * @param accountBalance Current account balance (for RMD calculations)
   * @param lifetimeExemptionUsed Lifetime exemption used so far
   * @param annualExemptionUsed Annual exemption used this year
   * @returns Detailed tax calculation result with breakdown
   *
   * @see tax-calculator.ts for full documentation
   * @see Phase 4 implementation plan in docs/projects/MULTI_ACCOUNT_TAX_AWARE_MODELING.md
   */
  private calculatePolicyBasedTax(
    taxableAmount: number,
    taxRule: AccountPolicy['taxTreatment']['withdrawalTax'],
    userAge?: number,
    accountBalance?: number,
    lifetimeExemptionUsed?: number,
    annualExemptionUsed?: number
  ) {
    if (!taxRule) {
      // No tax rule defined = tax-free for this event type
      return {
        totalTax: 0,
        baseTax: 0,
        exemptionApplied: 0,
        penaltyApplied: 0,
        effectiveRate: 0,
      };
    }

    const context: TaxCalculationContext = {
      taxableAmount,
      taxRule,
      userAge,
      accountBalance,
      lifetimeExemptionUsed,
      annualExemptionUsed,
    };

    return calculateTax(context);
  }

  /**
   * Processes liabilities (mortgages, etc.) and deducts payments from accounts.
   * Mortgage payments are deducted from taxable accounts.
   *
   * @returns Updated liabilities map and total mortgage payment made
   */
  private processLiabilities(
    liabilities: ReadonlyMap<string, Liability>,
    accounts: Map<string, AccountBalance>,
    _environment: Environment
  ): {
    updatedLiabilities: ReadonlyMap<string, Liability>;
    mortgagePayment: number;
  } {
    const updatedLiabilities = new Map<string, Liability>();
    let totalMortgagePayment = 0;

    // Find taxable account to deduct mortgage payments from
    let taxableAccountName: string | undefined;
    accounts.forEach((accountBalance, accountName) => {
      if (accountBalance.metadata.type === AccountType.TAXABLE) {
        taxableAccountName = accountName;
      }
    });

    liabilities.forEach((liability, key) => {
      if (liability.type === LiabilityType.MORTGAGE && liability.initialAmount > 0) {
        const monthlyInterestRate = liability.interestRate / 100 / 12;
        const numberOfPayments = liability.termYears * 12;

        // Check if mortgage is paid off
        if (liability.paymentsMade >= numberOfPayments) {
          updatedLiabilities.set(key, liability);
          return;
        }

        // Calculate monthly payment using standard amortization formula
        const monthlyPayment = liability.initialAmount *
          (monthlyInterestRate * Math.pow(1 + monthlyInterestRate, numberOfPayments)) /
          (Math.pow(1 + monthlyInterestRate, numberOfPayments) - 1);

        const annualPayment = monthlyPayment * 12;
        totalMortgagePayment += annualPayment;

        // Calculate remaining balance and principal/interest split
        const remainingBalance = liability.initialAmount *
          (Math.pow(1 + monthlyInterestRate, numberOfPayments) - Math.pow(1 + monthlyInterestRate, liability.paymentsMade)) /
          (Math.pow(1 + monthlyInterestRate, numberOfPayments) - 1);

        const interestForYear = remainingBalance * (liability.interestRate / 100);
        const principalForYear = annualPayment - interestForYear;

        // Deduct mortgage payment from taxable account cash
        if (taxableAccountName) {
          const taxableAccount = accounts.get(taxableAccountName)!;
          const currentCash = taxableAccount.portfolio.assets.get(Asset.CASH)?.value ?? 0;
          const newCash = currentCash - annualPayment;

          // Update the account's cash (may go negative, which triggers shortfall handling)
          const updatedAssets = new Map(taxableAccount.portfolio.assets);
          const cashAsset = updatedAssets.get(Asset.CASH);
          updatedAssets.set(Asset.CASH, {
            value: newCash,
            costBasis: cashAsset?.costBasis ?? newCash,
          });

          // Update home equity (principal payments build equity)
          const currentHomeEquity = updatedAssets.get(Asset.HOME_EQUITY)?.value ?? 0;
          updatedAssets.set(Asset.HOME_EQUITY, {
            value: currentHomeEquity + principalForYear,
            costBasis: currentHomeEquity + principalForYear,
          });

          accounts.set(taxableAccountName, {
            ...taxableAccount,
            portfolio: { assets: updatedAssets },
          });
        }

        // Update liability with payments made
        updatedLiabilities.set(key, {
          ...liability,
          paymentsMade: liability.paymentsMade + 12,
        });
      } else {
        // Non-mortgage liabilities or zero-balance mortgages pass through
        updatedLiabilities.set(key, liability);
      }
    });

    return {
      updatedLiabilities,
      mortgagePayment: totalMortgagePayment,
    };
  }
}