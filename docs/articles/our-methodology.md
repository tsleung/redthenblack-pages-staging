# How RtB Works: The Methodology Behind Your Simulations

**Reading Time:** ~7 minutes
**Category:** Core Concepts
**Last Updated:** 2025-12-09

---

When you run a simulation on RtB, you're not using a simple calculator with hand-wavy estimates. You're using the same quantitative methods trusted by institutional investors, actuaries, and academic researchers. This article explains what's under the hood—without requiring a statistics degree.

---

## The Core Idea: Monte Carlo Simulation

Instead of giving you one projection ("You'll have $1.2M at retirement"), we run thousands of scenarios with randomized market conditions and show you the distribution of possible outcomes.

**Why this matters:** Markets don't follow scripts. Your plan might work in 85% of historical scenarios but fail spectacularly in the other 15%. You should know this before betting your retirement on it.

**What you see:** Fan charts showing percentile bands, not single lines. The 5th percentile shows what happens when markets are cruel. The 95th percentile shows what happens when you get lucky. Reality will land somewhere in between.

---

## The Random Number Generator

Every Monte Carlo simulation needs randomness. Not all randomness is equal.

**The problem:** Many calculators use cheap random number generators that have subtle patterns. Over thousands of simulations, these patterns can bias results.

**Our solution:** We use the **Mersenne Twister** algorithm—the same one used by NumPy, R, MATLAB, and Python. It has a period of 2^19937 - 1 (that's a number with 6,002 digits) and passes all standard statistical tests.

**Why you should care:** When we say "2,000 simulations," we mean 2,000 genuinely different scenarios, not 2,000 variations on a hidden pattern.

**Academic reference:** Matsumoto & Nishimura (1998), ACM Transactions on Modeling and Computer Simulation

---

## Statistical Calculations: Getting the Math Right

Computing statistics across thousands of simulations sounds simple. It's not.

### The Percentile Problem

When we say "5th percentile," what exactly do we mean? There are at least 9 different definitions in common use. Excel, R, and Python don't always agree.

**Our choice:** R Type 7 (linear interpolation), the default in R and NumPy. This ensures if you export your data and analyze it elsewhere, you'll get matching results.

**Academic reference:** Hyndman & Fan (1996), The American Statistician

### The Numerical Stability Problem

Naive formulas for variance can give wildly wrong answers due to floating-point errors. Example:

```
Values: [10,000,000.0, 10,000,001.0, 10,000,002.0]
True variance: 0.667
Naive formula: 0.0 (completely wrong!)
```

**Our solution:** Welford's algorithm, which avoids subtracting large similar numbers. Same approach used in scientific computing libraries.

**Academic reference:** Welford (1962), Technometrics

### The Summation Problem

Adding many numbers accumulates rounding errors. For large portfolios across many simulations, this can matter.

**Our solution:** Kahan summation, which tracks lost precision and recovers it.

**Academic reference:** Kahan (1965), Communications of the ACM

---

## Kelly Criterion: Optimal Position Sizing

The Kelly Allocation Optimizer uses dynamic programming to find optimal equity allocations. Unlike the simple closed-form formula (f* = (μ - r) / σ²), we use a Markov Decision Process approach that properly handles:

- **Cash flows:** Your ongoing contributions change the optimization problem
- **Human capital:** The present value of your future income acts as a bond-like asset
- **Parameter uncertainty:** We recommend fractional Kelly (typically 50%) to account for estimation error

**Academic reference:** Thorp (2006), "The Kelly Criterion in Blackjack, Sports Betting, and the Stock Market"

---

## Sensitivity Analysis

Our tools use **One-at-a-Time (OAT)** sensitivity analysis to identify which inputs drive your outcomes. We vary each parameter while holding others fixed, then rank by impact magnitude.

**What you see:** Tornado charts showing which assumptions matter most. If your outcome is 3x more sensitive to market returns than inflation, you know where to focus your research.

**Limitation:** OAT analysis assumes parameters act independently. In reality, some factors interact (e.g., salary × bonus × equity). For most personal finance decisions, OAT provides useful directional guidance.

---

## Historical Data Decks: Why We Don't Let You "Set" Assumptions

Many tools let you input "expected return" and "expected volatility" as if you can predict these values. We take a fundamentally different approach.

### The Problem with Arbitrary Assumptions

When a tool lets you slide "Expected Return" from 4% to 12%, it implies:
- You should have an opinion on what returns will be
- Any value in the range is equally valid
- The "right" answer is whatever feels comfortable

This is academically indefensible. No one can reliably predict equity returns. Worse, letting users pick comfortable assumptions leads to **overconfidence**—the opposite of what good planning requires.

### Our Approach: Historical Data Decks

Instead of fabricating parameters, we sample from **actual historical data** organized into "decks":

```
Each "card" in the deck = one year of real market data
├── Market return (what actually happened)
├── Inflation (what actually happened)
├── Interest rates (what actually happened)
└── All three values together (correlations preserved)
```

**Why this matters:** In 2008, markets crashed (-37%) **and** interest rates dropped (Fed responded to crisis) **and** inflation was moderate. These things happened together. When we sample that year, we get all three values together, preserving the real-world correlation structure.

Arbitrary sliders can't do this. If you set "Return: 7%, Volatility: 15%, Inflation: 3%" independently, you've destroyed the correlation structure that actually matters for planning.

### Historical Lens: Valid Exploration Without Prediction

We let you explore "what if the future looks more like X period?" through **regime selection**, not parameter fabrication:

| Historical Lens | What It Does | Why It's Valid |
|-----------------|--------------|----------------|
| **Full History** (default) | Uses all available data equally | Maximum sample size, no selection bias |
| **Post-2010 Era** | Focuses on low-rate period | May be relevant if current regime persists |
| **Stress-Weighted** | Overweights crisis periods | Conservative planning assumption |

Each option maps to **actual historical data**—you're choosing which experience to learn from, not predicting what will happen.

**Academic reference:** This approach aligns with bootstrap sampling methods in financial econometrics, where you resample historical returns to generate scenarios. See Efron & Tibshirani (1993), "An Introduction to the Bootstrap."

### What This Means for You

When you run a simulation on RtB:
- You're not guessing future returns
- You're seeing how your plan performs across actual historical conditions
- Correlations between asset classes, inflation, and rates are preserved
- You can explore different regimes without pretending to predict

---

## Data Sources and Limitations

### What We Use

| Data | Source | Period |
|------|--------|--------|
| S&P 500 Total Returns | S&P Dow Jones Indices | 1994-2024 |
| U.S. CPI Inflation | Bureau of Labor Statistics | 1994-2024 |
| 3-Month Treasury Rate | Federal Reserve (FRED) | 1994-2024 |

### Known Limitations

1. **Survivorship bias:** The S&P 500 index reconstitutes over time—failed companies drop out. Historical returns may be optimistic.

2. **U.S.-centric:** Our default data is U.S. markets. Japanese investors from 1989-2020 had very different experiences.

3. **Period limitation:** 1994-2024 excludes 1970s stagflation. Use custom data decks to stress-test against different regimes.

4. **Past ≠ future:** All simulation is based on historical relationships that may not persist.

**Our response:** We make these limitations visible, let you upload custom data, and encourage scenario testing against adverse conditions.

---

## How This Compares to Industry Standards

| Component | RtB | Typical Robo-Advisor | Academic Research |
|-----------|-----|----------------------|-------------------|
| Monte Carlo runs | 2,000 | 1,000-10,000 | 10,000+ |
| RNG quality | Mersenne Twister | Varies | Mersenne Twister |
| Quantile method | R Type 7 | Varies | R Type 7 |
| Kelly optimization | MDP-based | Not offered | MDP / stochastic control |
| Sensitivity analysis | OAT | Usually none | Sobol indices |

We aim to meet or exceed what you'd get from a well-funded research institution, delivered in a web interface you can use without a PhD.

---

## Why We Show Our Work

Many financial tools are black boxes. You enter numbers, get outputs, and trust the magic.

We take the opposite approach:

1. **Methodology is documented:** Every algorithm has an academic reference.
2. **Assumptions are visible:** You can see and override market assumptions.
3. **Uncertainty is surfaced:** We show confidence intervals, not false precision.
4. **Code is auditable:** Our implementations follow published algorithms.

This isn't just philosophical. When a tool affects major life decisions, you should be able to verify that it's not lying to you.

---

## The Practical Takeaway

When you use RtB:

1. **The randomness is real:** 2,000 genuinely different scenarios using industry-standard Mersenne Twister
2. **The statistics are accurate:** R Type 7 quantiles, Welford variance, Kahan summation
3. **The Kelly optimization uses MDP:** Not just simple formulas, but dynamic programming with cash flows
4. **The sources are documented:** Every algorithm traces to academic literature

We don't claim our projections will be right. We claim our methods are sound, our assumptions are visible, and our uncertainty is honestly reported.

That's what distinguishes simulation from fortune-telling.

---

## Explore the Technical Details

For those who want to go deeper:

- **Mersenne Twister:** `docs/research/MERSENNE_TWISTER_PRNG.md`
- **Statistical Algorithms:** `docs/research/STATISTICAL_ALGORITHMS.md`
- **Kelly with MDP:** `docs/research/KELLY_CRITERION_BOOTSTRAP.md`
- **Academic Audit:** `docs/architecture/ACADEMIC_METHODOLOGY_AUDIT.md`

---

## See Also

- [Monte Carlo Simulation](/learn/articles/monte-carlo) - Conceptual introduction to why we simulate
- [Robustness Analysis](/learn/articles/robustness-analysis) - How we stress-test plans against adverse scenarios

---

*This article is part of RtB's educational content library. Our methodology is designed for users who want transparency in how their financial simulations work.*
