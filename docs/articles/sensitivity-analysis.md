# Which Assumptions Actually Matter?

**Reading Time:** ~5 minutes
**Category:** Light Clarity
**Last Updated:** 2025-11-29

---

Every financial model has inputs you're uncertain about. Market returns, inflation, home appreciation, income growth—you're guessing at all of them. But here's what most projections don't tell you: some inputs matter 10x more than others.

**Sensitivity analysis** is how you find out which ones.

---

## The Problem with Single Numbers

When you see a projection like "You'll have $1.2M at retirement," that number assumes everything goes exactly as planned. But what if:
- Market returns are 5% instead of 7%?
- Inflation is 4% instead of 3%?
- You retire at 62 instead of 65?

More importantly: which of these changes hurts you most?

This is what sensitivity analysis answers. Instead of one projection, you get a map of how your outcome changes as assumptions vary.

---

## Reading a Tornado Chart

The most useful sensitivity output is a **tornado chart**. It shows, for each input, how much your outcome changes when that input varies across a reasonable range.

```
                 Worse ◄─────────────────► Better
                           -$200K    $0    +$200K

Home Appreciation (3-5%)   ████████████████████████
Interest Rate (4-7%)       ██████████████████
Income Growth (0-4%)       ████████████
Market Returns (5-9%)      ████████
Inflation (2-4%)           ████
```

**How to read it:**
- **Longest bar = most important factor.** Here, home appreciation has the widest impact. If you're deciding whether to buy or rent, get this assumption right.
- **Short bars = less critical.** Inflation barely moves the needle. A rough estimate is fine.
- **Bar direction shows impact.** Bars extending left mean higher values hurt; right means they help.

The tornado chart tells you where to focus your research and where rough estimates suffice.

---

## Finding Inflection Points

Sometimes the most valuable insight is: "At what point does my decision change?"

For example, a rent-vs-buy analysis might show:

```
Interest Rate:  4%    5%    6%    7%    8%
Buy Advantage: +$150K +$100K +$50K  $0   -$50K
                                    ↑
                       Inflection: ~7% rate
```

At 7% interest, the decision flips from "buy" to "rent."

**This is actionable.** If current rates are 5.5%, you're in the "buy" zone. But if rates rise toward 7%, you'd want to reconsider. The inflection point gives you a threshold to monitor.

---

## When to Go Deeper: Decision Surfaces

When two factors interact, a single tornado bar isn't enough. A **decision surface** maps both factors simultaneously:

```
                    Interest Rate
                    4%    5%    6%    7%    8%
Home            3%  RENT  RENT  RENT  RENT  RENT
Appreciation    4%  BUY   RENT  RENT  RENT  RENT
                5%  BUY   BUY   RENT  RENT  RENT
                6%  BUY   BUY   BUY   RENT  RENT
                7%  BUY   BUY   BUY   BUY   RENT
```

The diagonal shows the frontier where the decision changes. If you're at 5% interest and 5% appreciation, you're in the "Buy" zone—but close to the boundary. Small changes could flip the answer.

---

## When This Matters (And When It Doesn't)

Sensitivity analysis is most valuable for:
- **High-stakes decisions:** Retirement timing, home purchase, career changes
- **Irreversible choices:** Once you buy the house, you can't easily unbuy it
- **Multi-decade projections:** Small assumption errors compound over time

It's overkill for:
- **Low-stakes choices:** Monthly budget allocations
- **Reversible decisions:** You can adjust next year if you're wrong
- **Short timeframes:** Assumption errors don't compound much over 2 years

The overhead of sensitivity analysis should match the stakes of the decision.

---

## The Practical Takeaway

When facing a major financial decision:

1. **Run a tornado chart first.** Identify which 2-3 factors drive the outcome.
2. **Research those factors carefully.** Don't waste time on factors with short bars.
3. **Find your inflection points.** Know the thresholds that would change your decision.
4. **Locate yourself on the map.** Are you safely in one zone, or near a boundary?

Sensitivity analysis doesn't eliminate uncertainty—but it tells you where uncertainty matters and where it doesn't.

---

## Explore Further

Several RtB tools include sensitivity analysis:

- **Real Estate Scenario Analyzer:** Tornado charts for rent-vs-buy factors
- **Job Offer Comparison:** Sensitivity on salary growth and equity performance
- **Lifecycle Investing Simulator:** See how return assumptions affect retirement outcomes

There's no rush—the concepts above stand on their own. Tools are there if you want to explore interactively.

---

## See Also

- [Robustness Analysis](/learn/articles/robustness-analysis) - Testing plans across scenarios you haven't considered
- [Monte Carlo Simulation](/learn/articles/monte-carlo) - Understanding the distributions that sensitivity analysis explores

---

*This article is part of RtB's educational content library. Sensitivity analysis is most valuable for high-stakes, irreversible decisions with long time horizons.*
