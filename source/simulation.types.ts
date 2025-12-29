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

// simulation.types.ts

import { SamplingStrategy } from '../models/deck-resolution.types';

// --- Core Building Blocks ---

export enum Asset {
  CASH = 'CASH',
  EQUITY = 'EQUITY', // Represents stock market investments
  HOME_EQUITY = 'HOME_EQUITY',
}

/**
 * Represents the tax treatment of an account.
 *
 * @deprecated This enum is being replaced by the flexible AccountPolicy system.
 * Use POLICY_TEMPLATES from policy-templates.ts instead.
 *
 * This enum is maintained for backward compatibility with existing snapshots
 * but should not be used in new code. Migration utilities are provided in
 * migrateAccountTypeToPolicy().
 *
 * @see AccountPolicy in policy.types.ts
 * @see POLICY_TEMPLATES in policy-templates.ts
 * @see migrateAccountTypeToPolicy() for automatic migration
 */
export enum AccountType {
  /** Taxable brokerage account - capital gains tax on rebalancing, dividends taxed annually */
  TAXABLE = 'TAXABLE',

  /** Tax-deferred account (401k, Traditional IRA) - no tax on rebalancing, ordinary income tax on withdrawals */
  TAX_DEFERRED = 'TAX_DEFERRED',

  /** Tax-free account (Roth IRA, Roth 401k) - no tax on rebalancing or withdrawals */
  TAX_FREE = 'TAX_FREE',

  /** Health Savings Account - tax-free for qualified medical expenses */
  HSA = 'HSA',
}

export enum LiabilityType {
  MORTGAGE = 'MORTGAGE',
  STUDENT_LOAN = 'STUDENT_LOAN',
}

/** Represents a single debt obligation. */
export interface Liability {
  type: LiabilityType;
  initialAmount: number;
  interestRate: number;
  termYears: number;
  paymentsMade: number;
}

/** Metadata about an account's structure and constraints. */
export interface AccountMetadata {
  readonly type: AccountType;
  readonly name: string; // e.g., "Vanguard 401k", "Fidelity Roth IRA"

  // PHASE 2+ addition: AccountPolicy replaces hardcoded AccountType
  // During migration, both type and policy may exist
  readonly policy?: import('./policy.types').AccountPolicy;

  // Contribution limits (annual, in nominal dollars)
  readonly contributionLimit?: number;

  // Withdrawal constraints
  readonly penaltyFreeWithdrawalAge?: number; // e.g., 59.5 for IRAs
  readonly requiredMinimumDistributionAge?: number; // e.g., 73 for traditional IRAs

  // Employer match (for 401k accounts)
  readonly employerMatchPercentage?: number;
  readonly employerMatchLimit?: number; // e.g., match up to 6% of salary
}

/** Represents a single purchase (tax lot) of an asset. */
export interface TaxLot {
  readonly shares: number;
  readonly costBasisPerShare: number;
  readonly purchaseDate: number; // period number when purchased
}

/** Represents the value and cost basis of an asset within an account. */
export interface AssetValue {
  readonly value: number;

  // Cost basis tracking (only relevant for taxable accounts)
  readonly costBasis?: number;

  // For advanced implementations: track individual tax lots
  readonly taxLots?: readonly TaxLot[];
}

/** Represents a portfolio of assets within a single account. */
export interface Portfolio {
  readonly assets: ReadonlyMap<Asset, AssetValue>;
}

/** Represents the state of a single account. */
export interface AccountBalance {
  readonly metadata: AccountMetadata;
  readonly portfolio: Portfolio;
}

/**
 * Represents the complete financial state at a moment in time.
 *
 * LEGACY FORMAT: Uses `assets` (Map<Asset, number>)
 * NEW FORMAT: Uses `accounts` (Map<string, AccountBalance>)
 *
 * Both formats are supported for backward compatibility.
 * New code should use the multi-account format.
 */
export interface Balance {
  // Legacy format - simple assets map (deprecated, use accounts instead)
  readonly assets?: ReadonlyMap<Asset, number>;

  // New multi-account format
  readonly accounts?: ReadonlyMap<string, AccountBalance>;

  // Liabilities remain at the top level
  readonly liabilities: ReadonlyMap<string, Liability>; // Keyed by a unique name/ID
}

/**
 * A Balance that is guaranteed to have the multi-account structure.
 * Used for type narrowing after isMultiAccountBalance() check.
 */
export interface MultiAccountBalance extends Balance {
  readonly accounts: ReadonlyMap<string, AccountBalance>;
}

// --- Input Definitions ---

export interface Duration {
  readonly numberOfPeriods: number;
}

export interface CashFlows {
  readonly name: string;
  // An array of cash flow amounts, one for each period.
  readonly flows: readonly number[];
}

export interface Policy {
  readonly allocation: readonly Allocation[];
}

export interface Environment {
  readonly marketReturnPercentage: number;
  readonly inflationPercentage: number;
  readonly realEstateAppreciation?: number;
  readonly riskFreeRate?: number; // Growth rate for cash
  readonly tax?: Tax; // Tax configuration for this period
}

/** Tax bracket for progressive tax systems. */
export interface TaxBracket {
  readonly threshold: number;
  readonly rate: number;
}

/** Represents the tax environment. */
export interface Tax {
  /** Long-term capital gains brackets (held > 1 year). Can be a single rate or progressive brackets. */
  readonly longTermCapitalGains: number | readonly TaxBracket[];

  /** Short-term capital gains (held ≤ 1 year) - taxed as ordinary income. */
  readonly ordinaryIncome: number | readonly TaxBracket[];

  /** State tax (optional). */
  readonly stateTax?: number;

  /** Medicare surtax (NIIT) - 3.8% on investment income for high earners. */
  readonly medicareSurtax?: {
    readonly rate: number;
    readonly thresholdSingle: number;
    readonly thresholdMarried: number;
  };
}

export interface Allocation {
  readonly asset: Asset;
  readonly percentage: number;
}

/**
 * Configuration for distributing cash flows and income across accounts.
 */
export interface CashFlowDistributionConfig {
  /**
   * How to distribute cash flows across accounts.
   * - 'proportional': Distribute by account value (default)
   * - 'taxable-first': Send to taxable accounts first, overflow to others
   * - 'single-account': All to a specific account (specify accountId)
   */
  readonly cashFlowStrategy?: 'proportional' | 'taxable-first' | 'single-account';

  /**
   * Which account to use when strategy is 'single-account'.
   */
  readonly targetAccountId?: string;

  /**
   * How to route equity income (RSUs, stock grants).
   * - 'taxable': Route to taxable accounts (default, as vested RSUs go to brokerage)
   * - 'proportional': Distribute by account value
   */
  readonly equityIncomeStrategy?: 'taxable' | 'proportional';
}

/**
 * SCENARIO: The complete, immutable, self-contained set of INPUTS for a simulation.
 * This is the "State" that our pure functions will operate on.
 */
export interface Scenario {
  readonly initialBalance: Balance;
  readonly duration: Duration;
  readonly cashFlows: CashFlows;
  readonly equityIncome?: {
    name: string;
    income: readonly number[];
    alpha: number;
    beta: number;
  };
  /** An array where policies[i] is the policy FOR period i. */
  readonly policies: readonly Policy[];
  /** An array where environments[i] is the environment DURING period i. */
  readonly environments: readonly Environment[];

  /**
   * User's age at the START of the simulation.
   * Used for age-based tax calculations (early withdrawal penalties, RMDs, etc.)
   */
  readonly userAge?: number;

  /**
   * Configuration for distributing cash flows across accounts.
   * Defaults to proportional distribution if not specified.
   */
  readonly cashFlowDistribution?: CashFlowDistributionConfig;
}


// --- Multi-Run Definitions ---

/**
 * A single period (year) of correlated market data from a deck.
 * Source-agnostic: can represent historical, synthetic, or user-adjusted data.
 */
export interface DeckPeriod {
  /** Optional label (e.g., 2008, 1929) */
  readonly year?: number;
  readonly marketReturn: number;
  readonly inflation: number;
  readonly riskFreeRate: number;
}

/** @deprecated Use DeckPeriod instead. Alias for backwards compatibility. */
export type HistoricalPeriod = DeckPeriod;

/**
 * A scenario definition used for running multiple simulations where
 * environmental factors can vary per run.
 */
export interface ScenarioDefinition {
  readonly initialBalance: Balance;
  readonly duration: Duration;
  readonly cashFlows: CashFlows;
  readonly equityIncome?: {
    name: string;
    income: readonly number[];
    alpha: number;
    beta: number;
  };
  readonly policies: readonly Policy[];

  /**
   * A distribution of possible market returns for independent sampling.
   * Used when `deck` is NOT provided (uncorrelated mode).
   * Optional when `deck` is provided.
   */
  readonly marketReturnDistribution?: readonly number[];

  /**
   * A constant inflation percentage to be used across all runs and periods.
   * Used when `deck` is NOT provided (uncorrelated mode).
   */
  readonly inflationPercentage: number;

  /** An optional growth rate for cash, defaults to 0. */
  readonly riskFreeRate?: number;

  /** An optional distribution of possible real estate appreciation rates. */
  readonly realEstateAppreciation?: readonly number[] | number;

  /**
   * A deck of correlated periods (market return, inflation, interest bundled together).
   * If provided, the simulator samples from this deck instead of independent distributions.
   * Source-agnostic: can be historical, synthetic, or user-adjusted data.
   */
  readonly deck?: readonly DeckPeriod[];

  /**
   * How to sample from the deck.
   * - 'with-replacement': Bootstrap sampling (default) - same card can be drawn multiple times
   * - 'without-replacement': Each card used once per simulation run, reshuffled when exhausted
   * - 'sequential': Replay in order (no shuffling)
   *
   * Only used when deck is provided.
   */
  readonly samplingStrategy?: SamplingStrategy;

  /** @deprecated Use `deck` instead. Alias for backwards compatibility. */
  readonly historicalDeck?: readonly DeckPeriod[];
}


// --- Output Definitions ---

/** Detailed results for a single account in a period. */
export interface AccountPeriodResult {
  readonly accountName: string;
  readonly beginValue: number;
  readonly endValue: number;
  readonly contributions: number;
  readonly withdrawals: number;
  readonly growth: number;
  readonly rebalancingTax?: number; // Only for taxable accounts
  readonly cashShortfall?: number; // When cash goes negative, equity is sold
}

/** Detailed tax breakdown. */
export interface TaxDetails {
  readonly longTermCapitalGainsTax: number;
  readonly shortTermCapitalGainsTax: number;
  readonly ordinaryIncomeTax: number;
  readonly stateTax: number;
  readonly medicareSurtax: number;
  readonly totalTax: number;
}

export interface PeriodResult {
  readonly period: number;
  readonly beginBalance: Balance;
  readonly endBalance: Balance;
  readonly netCashFlow: number;
  readonly investmentGrowth: number;
  readonly cashShortfall: number;

  // New: Per-account results for detailed analysis
  readonly accountResults?: ReadonlyMap<string, AccountPeriodResult>;

  // New: Tax tracking
  readonly taxPaid?: number;
  readonly taxDetails?: TaxDetails;
}

/**
 * SCENARIO RESULT: The complete set of OUTPUTS from a simulation run.
 * This is also a pure state object, created immutably from a Scenario.
 */
import { SummaryStatistics } from '../components/shared/charts/results-chart/results-chart.component';

export interface ScenarioResult {
  readonly periods: readonly PeriodResult[];
  readonly allRuns?: readonly ScenarioResult[];
  readonly summaryStatistics?: readonly SummaryStatistics[];
}

// --- Type Guards and Migration Utilities ---

/**
 * Type guard to check if a Balance uses the new account-based structure.
 * Returns a type predicate for proper type narrowing.
 */
export function isMultiAccountBalance(balance: Balance): balance is MultiAccountBalance {
  return balance.accounts !== undefined && balance.accounts.size > 0;
}

/**
 * Type guard to check if a Balance uses the legacy asset-based structure.
 */
export function isLegacyBalance(balance: Balance): boolean {
  return balance.assets !== undefined && balance.accounts === undefined;
}

/**
 * Converts a legacy Balance to the new multi-account format.
 * Creates a single "Taxable Account" containing all assets.
 */
export function migrateLegacyBalance(oldBalance: Balance): Balance {
  if (isMultiAccountBalance(oldBalance)) {
    // Already in new format, return as-is
    return oldBalance;
  }

  if (!oldBalance.assets) {
    // Edge case: neither format is defined, create empty balance
    return {
      accounts: new Map([
        [
          'taxable',
          {
            metadata: {
              type: AccountType.TAXABLE,
              name: 'Taxable Account',
            },
            portfolio: {
              assets: new Map(),
            },
          },
        ],
      ]),
      liabilities: oldBalance.liabilities,
    };
  }

  // Convert legacy format to new format
  const taxableAccount: AccountBalance = {
    metadata: {
      type: AccountType.TAXABLE,
      name: 'Taxable Account',
    },
    portfolio: {
      assets: new Map(
        Array.from(oldBalance.assets.entries()).map(([asset, value]) => [
          asset,
          {
            value,
            costBasis: value, // Assume cost basis = current value for legacy data
          },
        ])
      ),
    },
  };

  return {
    accounts: new Map([['taxable', taxableAccount]]),
    liabilities: oldBalance.liabilities,
  };
}

/**
 * Ensures a Balance is in the new multi-account format.
 * If it's already in the new format, returns as-is.
 * If it's in the legacy format, migrates it.
 */
export function ensureMultiAccountBalance(balance: Balance): Balance {
  return isMultiAccountBalance(balance) ? balance : migrateLegacyBalance(balance);
}

/**
 * Gets total assets value from a Balance (works with both formats).
 */
export function getTotalAssets(balance: Balance): number {
  if (isMultiAccountBalance(balance) && balance.accounts) {
    let total = 0;
    balance.accounts.forEach(account => {
      account.portfolio.assets.forEach(assetValue => {
        total += assetValue.value;
      });
    });
    return total;
  }

  if (balance.assets) {
    return Array.from(balance.assets.values()).reduce((sum, value) => sum + value, 0);
  }

  return 0;
}

// =============================================================================
// MIGRATION UTILITIES: AccountType → AccountPolicy
// =============================================================================

// Import AccountPolicy type (not templates) to avoid circular dependency
import type { AccountPolicy } from './policy.types';

/**
 * Migrates legacy AccountType enum to new AccountPolicy system.
 *
 * This function provides automatic migration for existing snapshots and code
 * that still uses the deprecated AccountType enum.
 *
 * IMPLEMENTATION NOTE: Uses inline policy definitions instead of importing
 * from policy-templates.ts to avoid circular dependencies. These definitions
 * mirror the templates in policy-templates.ts.
 *
 * @param accountType Legacy account type to migrate
 * @returns Equivalent AccountPolicy matching templates in policy-templates.ts
 *
 * @example
 * const policy = migrateAccountTypeToPolicy(AccountType.TAX_FREE);
 * // Returns policy equivalent to POLICY_TEMPLATES.GENERIC_TAX_FREE
 */
export function migrateAccountTypeToPolicy(accountType: AccountType): AccountPolicy {
  // Inline policy mappings (mirrors POLICY_TEMPLATES to avoid circular import)
  const MIGRATION_POLICIES: Record<AccountType, AccountPolicy> = {
    [AccountType.TAX_FREE]: {
      id: 'generic-tax-free',
      name: 'Tax-Free Account (Generic)',
      taxTreatment: {
        id: 'generic-tax-free-treatment',
        name: 'Tax-Free Treatment',
        // No tax on contributions, growth, rebalancing, or withdrawals
      },
      metadata: {
        category: 'Generic',
        description: 'Account with no taxation on contributions, growth, or withdrawals',
      },
    },

    [AccountType.TAX_DEFERRED]: {
      id: 'generic-tax-deferred',
      name: 'Tax-Deferred Account (Generic)',
      taxTreatment: {
        id: 'generic-tax-deferred-treatment',
        name: 'Tax-Deferred Treatment',
        withdrawalTax: {
          taxableEventType: 'withdrawal',
          taxRate: 0.25, // Placeholder - user should configure
        },
      },
      metadata: {
        category: 'Generic',
        description: 'Pre-tax contributions, tax-deferred growth, taxed on withdrawal',
      },
    },

    [AccountType.TAXABLE]: {
      id: 'generic-taxable',
      name: 'Taxable Account (Generic)',
      taxTreatment: {
        id: 'generic-taxable-treatment',
        name: 'Taxable Treatment',
        rebalancingTax: {
          taxableEventType: 'rebalancing',
          taxRate: 0.15, // Placeholder - user should configure
        },
        dividendTax: {
          taxableEventType: 'dividend',
          taxRate: 0.15, // Placeholder - user should configure
        },
        interestTax: {
          taxableEventType: 'interest',
          taxRate: 0.25, // Placeholder - user should configure
        },
      },
      metadata: {
        category: 'Generic',
        description: 'Taxed on dividends, interest, and capital gains',
      },
    },

    [AccountType.HSA]: {
      id: 'us-hsa',
      name: 'US Health Savings Account (Template)',
      taxTreatment: {
        id: 'us-hsa-treatment',
        name: 'US HSA Treatment',
        withdrawalTax: {
          taxableEventType: 'withdrawal',
          taxRate: 0.20, // 20% penalty + ordinary income tax for non-qualified withdrawals
          exemptions: {
            ageThreshold: 65, // After 65, no penalty (just ordinary income tax)
          },
          penalties: {
            earlyWithdrawalPenalty: 0.20,
            ageThreshold: 65,
          },
        },
      },
      contributions: {
        annualLimit: 4150, // 2024 individual limit
        catchUpContributionAge: 55,
        catchUpContributionAmount: 1000,
      },
      withdrawals: {
        penaltyFreeWithdrawalAge: 65, // For non-medical expenses
      },
      metadata: {
        category: 'US Retirement Accounts',
        description: 'Triple tax advantage for medical expenses (US)',
      },
    },
  };

  const policy = MIGRATION_POLICIES[accountType];

  if (!policy) {
    // eslint-disable-next-line local-rules/pure-utils-only -- Migration diagnostic
    console.warn(`Unknown AccountType: ${accountType}, using GENERIC_TAXABLE`);
    return MIGRATION_POLICIES[AccountType.TAXABLE];
  }

  return policy;
}

/**
 * Type guard to check if account uses legacy AccountType format.
 *
 * @param account Account metadata to check (use unknown for maximum type safety)
 * @returns True if account uses deprecated AccountType
 */
export function usesLegacyAccountType(account: unknown): account is { type: AccountType } {
  return typeof account === 'object' &&
    account !== null &&
    'type' in account &&
    typeof (account as { type: unknown }).type === 'string' &&
    Object.values(AccountType).includes((account as { type: string }).type as AccountType);
}