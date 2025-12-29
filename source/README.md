# Open Source Methodology

This directory contains Red then Black's open methodology files that are published to the [Glass Box](https://redthenblack.com/open-source) section of the website.

---

## Methodology Audit Resolution (AUDIT-2025-001)

**Status:** RESOLVED
**Discovered:** 2025-12-26
**Resolved:** 2025-12-26

### Issue Summary

We identified an inconsistency between our optimization and display simulation models:

| Component | Before | After |
|-----------|--------|-------|
| MDP Optimizer | Deck-based discrete | Deck-based discrete (unchanged) |
| Display Simulation | GBM parametric | Deck-based discrete (unified) |

### Resolution

1. **Created `simulation-core.ts`** - Single source of truth for all return calculations
2. **Updated `sensitivity-calculation.utils.ts`** - Now uses deck-based simulation instead of GBM
3. **Fixed horizon mismatch** - MDP and display now use same time horizon
4. **Deprecated GBM functions** - `monte-carlo.ts` retained for educational comparison only
5. **Re-enabled optimizer display** - Allocation Explorer Stage 2 functional

### New Canonical Model

All simulations now use `computePortfolioReturn()` from `simulation-core.ts`:
- Unlevered: `r = α × r_equity + (1-α) × r_bond`
- Levered: `r = α × r_equity - (α-1) × r_bond - borrowingCost`

**Documentation:** See [SIMULATION_ENGINE.md](../../../docs/architecture/SIMULATION_ENGINE.md) and [LIFECYCLE_DECISION_OPTIMIZATION.md](../../../docs/architecture/LIFECYCLE_DECISION_OPTIMIZATION.md)

---

## Purpose

The Glass Box provides transparency into how our calculators and simulators work. Users can view the source code, understand the mathematical formulas, and verify our methodology.

## Publishing Requirements

**All files in this directory will be published publicly.** Before adding or modifying files here:

### 1. Required Annotation

Every file MUST have this header:

```typescript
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
```

### 2. Content Guidelines

**DO include:**
- Mathematical formulas and algorithms
- Financial calculations (IRR, NPV, amortization, etc.)
- Simulation logic
- Type definitions for public concepts
- Academic methodology with citations

**DO NOT include:**
- API keys, secrets, or credentials
- Firebase/Firestore configuration or collection names
- Internal business logic not relevant to calculations
- User data handling
- Authentication or authorization code

### 3. Build Validation

The deploy script runs `scripts/copy-open-source.js` which:
1. Validates all `.ts` files have the `@glass-box-publishable` annotation
2. Copies validated files to the deployment directory
3. Fails the build if any unannotated files are found

## Current Files

| File | Description |
|------|-------------|
| `simulation.types.ts` | Core simulation type definitions |
| `simulation.ts` | Monte Carlo simulation engine |
| `monte-carlo.ts` | Simplified Monte Carlo with GBM |
| `policy.types.ts` | Tax and account policy types |
| `tax-calculator.ts` | Progressive tax calculation |
| `financial.utils.ts` | IRR, NPV, CAGR, Sharpe ratio |
| `financial-types.ts` | Branded types for financial values |
| `loan-amortization.utils.ts` | Amortization schedules |
| `job-offer-calculations.util.ts` | Compensation calculations |
| `random.ts` | Seedable PRNG for simulations |
| `allocation-optimization.ts` | Lifecycle allocation with DP/Bellman equation |

## Adding New Files

1. Create the file in this directory
2. Add the `@glass-box-publishable` annotation header
3. Review to ensure no sensitive content
4. Update `src/app/config/glass-box-modules.json` with metadata
5. Test with `npm run build`
