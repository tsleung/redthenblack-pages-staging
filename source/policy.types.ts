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
 * Policy-Based Account Configuration System
 *
 * This module defines flexible, user-configurable policies for account tax treatment,
 * contributions, and withdrawals. It replaces the hardcoded AccountType enum with
 * a composable policy system that supports any jurisdiction or custom strategy.
 *
 * Design Principles:
 * - No hardcoded tax assumptions
 * - User-defined rules, not prescriptive defaults
 * - Jurisdiction-agnostic (works for US, UK, Canada, etc.)
 * - Composable policies (tax + contribution + withdrawal)
 *
 * @see docs/projects/MULTI_ACCOUNT_TAX_AWARE_MODELING.md
 */

/**
 * Tax bracket for progressive taxation.
 */
export interface TaxBracket {
  readonly threshold: number;
  readonly rate: number;
}

/**
 * Defines when and how a specific tax event is applied.
 */
export interface TaxRule {
  /** Type of taxable event this rule applies to */
  readonly taxableEventType: 'contribution' | 'growth' | 'rebalancing' | 'withdrawal' | 'dividend' | 'interest';

  /** Tax rate - either flat percentage or progressive brackets */
  readonly taxRate: number | readonly TaxBracket[];

  /** Optional exemptions that exclude certain transactions from taxation */
  readonly exemptions?: {
    /** Annual exemption amount (e.g., "$10,000 tax-free per year") */
    readonly annualLimit?: number;

    /** Lifetime exemption amount (e.g., "first $500,000 tax-free") */
    readonly lifetimeLimit?: number;

    /** Age threshold for exemption (e.g., "tax-free after age 59.5") */
    readonly ageThreshold?: number;
  };

  /** Optional penalties for early or non-qualified events */
  readonly penalties?: {
    /** Penalty rate for early withdrawal (e.g., 10% penalty before age threshold) */
    readonly earlyWithdrawalPenalty?: number;

    /** Age threshold below which penalty applies */
    readonly ageThreshold?: number;
  };
}

/**
 * Comprehensive tax treatment configuration for an account.
 * All fields are optional - only specify rules that apply to your account.
 */
export interface TaxTreatmentPolicy {
  /** Unique identifier for this policy */
  readonly id: string;

  /** User-friendly name (e.g., "My Roth IRA", "UK ISA", "Custom Tax-Free Account") */
  readonly name: string;

  /** Tax on contributions/deposits to the account */
  readonly contributionTax?: TaxRule;

  /** Tax on unrealized gains (e.g., annual wealth tax) */
  readonly growthTax?: TaxRule;

  /** Tax on selling assets within the account (rebalancing) */
  readonly rebalancingTax?: TaxRule;

  /** Tax on withdrawals/distributions from the account */
  readonly withdrawalTax?: TaxRule;

  /** Tax on dividend income */
  readonly dividendTax?: TaxRule;

  /** Tax on interest income */
  readonly interestTax?: TaxRule;
}

/**
 * Contribution rules and limits for an account.
 */
export interface ContributionPolicy {
  /** Annual contribution limit (undefined = no limit) */
  readonly annualLimit?: number;

  /** Age at which "catch-up" contributions are allowed */
  readonly catchUpContributionAge?: number;

  /** Additional amount allowed for catch-up contributions */
  readonly catchUpContributionAmount?: number;

  /** Employer matching configuration */
  readonly employerMatch?: {
    /** Percentage of employee contribution that employer matches */
    readonly matchPercentage: number;

    /** Maximum employer match as percentage of salary */
    readonly matchLimit: number;
  };

  /** Vesting schedule for employer contributions */
  readonly vestingSchedule?: ReadonlyArray<{
    readonly years: number;
    readonly percentage: number;
  }>;
}

/**
 * Withdrawal rules and penalties for an account.
 */
export interface WithdrawalPolicy {
  /** Age at which required minimum distributions (RMDs) begin */
  readonly minimumDistributionAge?: number;

  /** Percentage of account that must be withdrawn annually for RMDs */
  readonly minimumDistributionPercentage?: number;

  /** Age at which penalty-free withdrawals are allowed */
  readonly penaltyFreeWithdrawalAge?: number;

  /** Penalty rate for early withdrawals (as decimal, e.g., 0.10 for 10%) */
  readonly earlyWithdrawalPenalty?: number;

  /** Exceptions to early withdrawal penalty (e.g., "first-time home purchase") */
  readonly exceptions?: ReadonlyArray<{
    readonly description: string;
    readonly maxAmount?: number;
  }>;
}

/**
 * Complete policy configuration for an account.
 * Composes tax, contribution, and withdrawal policies.
 */
export interface AccountPolicy {
  /** Unique identifier for this policy configuration */
  readonly id: string;

  /** User-friendly name for this policy */
  readonly name: string;

  /** Tax treatment rules for this account */
  readonly taxTreatment: TaxTreatmentPolicy;

  /** Contribution rules and limits */
  readonly contributions?: ContributionPolicy;

  /** Withdrawal rules and penalties */
  readonly withdrawals?: WithdrawalPolicy;

  /** Optional metadata for display/categorization */
  readonly metadata?: {
    /** User-defined category (e.g., "Retirement", "Education", "Emergency Fund") */
    readonly category?: string;

    /** Notes or description */
    readonly description?: string;
  };
}

/**
 * Policy for routing contributions across multiple accounts.
 * Defines priority order for where new money should go.
 */
export interface ContributionPriorityPolicy {
  /** Ordered list of account contribution priorities */
  readonly sequence: ReadonlyArray<{
    /** Account identifier to contribute to */
    readonly accountId: string;

    /** Maximum to contribute to this account before moving to next (undefined = no limit) */
    readonly maxContribution?: number;
  }>;
}

/**
 * Policy for sequencing withdrawals across multiple accounts.
 * Defines which accounts to draw from first to minimize tax drag.
 */
export interface WithdrawalSequencePolicy {
  /** Ordered list of account withdrawal priorities */
  readonly sequence: ReadonlyArray<{
    /** Account identifier to withdraw from */
    readonly accountId: string;

    /** Maximum to withdraw from this account before moving to next (undefined = no limit) */
    readonly maxWithdrawal?: number;
  }>;
}
