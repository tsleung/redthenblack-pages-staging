# Decisions Under Uncertainty: Why We Simulate

**Reading Time:** ~5 minutes
**Category:** Light Clarity
**Last Updated:** 2025-12-19

---

"If I save $1,000/month and earn 7% annually, I'll have $1.2M in 30 years."

This calculation is precise, easy to verify, and almost certainly wrong.

Not because the math is bad—because the assumption is impossible. Markets don't return exactly 7% every year. They return -30% one year, +25% the next, then +8%, then -5%. The volatility isn't noise to be averaged away. It's the reality your plan has to survive.

---

## The Problem with Point Estimates

Traditional financial planning uses **point estimates**—single numbers that represent "expected" values:
- Expected return: 7%
- Expected inflation: 3%
- Expected retirement age: 65

These estimates produce clean projections. A smooth upward curve showing your wealth growing predictably over time.

The problem? That curve doesn't exist in reality. It's a mathematical abstraction that obscures the range of actual outcomes.

Consider: if annual returns average 7% but vary between -20% and +30%, two people with identical savings plans might end up with vastly different outcomes depending on when the good and bad years hit. The point estimate tells you nothing about this risk.

---

## What Monte Carlo Simulation Does

Instead of assuming one future, Monte Carlo simulation generates **thousands of possible futures**.

Here's how it works:

1. **Define the distributions:** Rather than assuming 7% returns, we specify that returns are drawn from a distribution (e.g., mean 7%, standard deviation 15%)

2. **Run many simulations:** The model runs your financial plan through 10,000 different market sequences, each with randomly drawn returns that respect historical patterns

3. **Aggregate the outcomes:** Instead of one endpoint, you get a distribution of 10,000 endpoints

The result isn't "you'll have $1.2M." It's:
- **10th percentile:** $650,000
- **50th percentile:** $1.1M
- **90th percentile:** $1.8M
- **Probability of running out:** 8%

This is harder to fit on a bumper sticker, but it's honest about uncertainty.

---

## Why "Average" Returns Are Misleading

Here's a subtle but critical point: the average of many volatile outcomes is **not** the same as the outcome of an average return.

If you flip a coin for double-or-nothing on $100:
- 50% chance: $200
- 50% chance: $0
- **Average outcome:** $100

But the average outcome is not the most common outcome. Most people end up with either $200 or $0. Nobody ends up with $100.

Financial markets work similarly. The "average" return scenario might be relatively rare. Most actual outcomes cluster either above or below it, depending on the sequence of returns.

Monte Carlo captures this by showing you the full distribution, not just the average.

---

## How RtB Uses Monte Carlo

Every simulator on RtB uses Monte Carlo simulation under the hood:

- **Time Diversification Simulator:** Tests allocation strategies across thousands of market sequences
- **Retirement Number Calculator:** Shows probability of portfolio survival, not just a target number
- **Crisis Resilience Simulator:** Stress-tests emergency funds against historical drawdowns
- **Job Offer Comparison:** Models career trajectories under different market conditions

When you see a "fan chart" spreading out over time, that's Monte Carlo in action—showing you the range of possible futures, not just the expected one.

---

## Reading Probability-Based Results

Monte Carlo results require a different mindset than point estimates. Here's how to interpret them:

**Focus on percentiles, not averages:**
- The **median (50th percentile)** is often more useful than the mean
- The **10th percentile** shows what happens if you're unlucky
- The **90th percentile** shows upside potential

**Look for plan robustness:**
- A good plan doesn't just work in the median case
- Check: does it still work in the 10th percentile? The 25th?
- If not, consider adjustments

**Probability thresholds:**
- "90% probability of success" means 1 in 10 simulations failed
- Decide what probability you're comfortable with
- There's no magic number—it depends on your flexibility and risk tolerance

---

## The Limits of Simulation

Monte Carlo is powerful, but not magic:

**It assumes the future resembles the past:** Simulations draw from historical return patterns. If the future is fundamentally different (new economic regime, unprecedented events), simulations may understate or overstate risk.

**Garbage in, garbage out:** The quality of results depends on input assumptions. Bad estimates for inflation, returns, or spending produce unreliable outputs.

**It doesn't tell you what to do:** Simulation shows you outcomes, not decisions. You still have to decide how much risk is acceptable and what trade-offs to make.

Used well, Monte Carlo turns single-point delusions into honest ranges. It won't tell you exactly what will happen, but it will show you what *might* happen—and help you prepare for more than just the expected case.

---

## Explore Further

Every RtB tool uses Monte Carlo simulation. If you want to see it in action:

- **Time Diversification Simulator:** The most visual demonstration of how outcomes spread over time
- **Retirement Number Calculator:** See how "success probability" replaces single-number targets

The goal isn't prediction. It's preparation.

---

## See Also

- [Sequence of Returns Risk](/learn/articles/sequence-risk) - A key risk that Monte Carlo simulation captures
- [Sensitivity Analysis](/learn/articles/sensitivity-analysis) - Identifying which inputs most affect your simulation results

---

## References

1. Metropolis, N. and Ulam, S. (1949). "The Monte Carlo Method." *Journal of the American Statistical Association*.

2. Pfau, Wade D. (2013). "A Broader Framework for Determining an Efficient Frontier for Retirement Income." *Journal of Financial Planning*.

---

*This article is part of RtB's educational content library. Monte Carlo simulation is the methodological foundation behind all RtB tools.*
