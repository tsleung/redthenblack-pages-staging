# How Much Should You Bet? The Mathematics of Optimal Position Sizing

**Reading Time:** ~7 minutes
**Category:** Core Concepts
**Last Updated:** 2025-12-07

---

Every bet has an optimal size. Not a personality question—a math question. Bet too little, and you leave returns on the table. Bet too much, and you risk ruin. This is the core insight of the **Kelly Criterion**.

Understanding optimal bet sizing doesn't just apply to gambling. It applies to every financial decision where you're committing capital to an uncertain outcome: stock allocation, career bets, startup investments, real estate purchases.

---

## The Asymmetry That Matters

When sizing any bet, there's a fundamental asymmetry most people miss:

| Bet Size | Expected Growth | Risk |
|----------|-----------------|------|
| Too small | Lower returns | Safe—you stay in the game |
| Optimal | Maximum long-term growth | Balanced risk |
| Too large | Lower returns AND | Risk of ruin |

Under-betting costs you returns. Over-betting can cost you everything.

The difference is stark: missing left of optimal is linear (you earn less). Missing right of optimal is geometric (you can go to zero).

---

## The Kelly Formula

John Kelly, working at Bell Labs in 1956, derived the formula for optimal bet sizing:

```
f* = (bp - q) / b
```

Where:
- `f*` = fraction of bankroll to bet
- `b` = net odds (how much you win per dollar risked)
- `p` = probability of winning
- `q` = probability of losing (1 - p)

**Example:** You have a coin that lands heads 60% of the time. Heads pays 1:1 (you win your bet). What fraction should you bet?

```
f* = (1 × 0.60 - 0.40) / 1 = 0.20 = 20%
```

The optimal bet is 20% of your bankroll on each flip.

---

## What Happens When People Face This?

In a famous experiment (Haghani & Dewey, 2016), participants were given $25 and told:
- A coin lands on the winning side 60% of the time
- Each flip pays 1:1
- They could bet any amount on each flip
- Maximum bankroll: $250

With a guaranteed 60% edge, all you need to do is size bets well. The optimal strategy is clear (bet 20% of current bankroll each flip).

**Results:** 28% of participants went bust. Despite a guaranteed mathematical edge. They knew the odds—they still over-bet.

This isn't about intelligence. It's about the psychological difficulty of feeling an asymmetry that math describes perfectly.

---

## Why Over-Betting Happens

The temptation to over-bet comes from a misunderstanding of expected value.

**The trap:** If betting 20% is good, betting 40% must be twice as good, right?

**The reality:** Betting 40% on a 60/40 coin actually reduces your long-term growth rate. At 100% (betting everything), you eventually lose it all.

The math:
- Bet 20%: Expected geometric growth per flip ≈ 2.0%
- Bet 40%: Expected geometric growth per flip ≈ 1.6%
- Bet 60%: Expected geometric growth per flip ≈ 0.8%
- Bet 100%: Eventually certain ruin

The Kelly curve is asymmetric. The penalty for over-betting is worse than the penalty for under-betting.

---

## Fractional Kelly: When You're Uncertain

The Kelly formula assumes you know the probabilities exactly. You never do.

In real decisions:
- Your estimate of p (probability of success) has error
- Your estimate of b (payoff ratio) has error
- Conditions change over time
- Black swan events aren't in your model

**The solution:** Fractional Kelly. Instead of betting Kelly, bet a fraction—commonly 50% Kelly (half the recommended size).

| Strategy | Expected Return | Risk |
|----------|-----------------|------|
| Full Kelly | Maximum geometric growth | High variance |
| Half Kelly | ~75% of Kelly return | Dramatically lower variance |
| Quarter Kelly | ~50% of Kelly return | Very conservative |

Half Kelly gives up 25% of the upside for a massive reduction in downside. For most people, this is the right trade-off.

---

## Signal Quality Matters

Your bet size should scale with how much you actually know:

**Weak signal** (uncertain probabilities):
- Use smaller position sizes
- Leave room for being wrong
- Gather more information before committing

**Strong signal** (high-confidence edge):
- Bet closer to optimal
- Maximize the opportunity
- Don't leave money on the table

The coin-flip participants had perfect information and still failed. In your life, information is noisy. Size accordingly.

---

## Beyond Gambling: Life Applications

The Kelly framework applies wherever you're committing capital to uncertain outcomes:

**Career Bets:**
Your career is a sequence of bets. Joining a startup, changing industries, negotiating for equity—each has a payoff distribution and a cost (time, opportunity, salary). How much of your career capital should you commit to high-variance, high-expected-value options?

**Investment Allocation:**
What fraction of your portfolio should be in stocks vs. bonds? At age 30, you have a long time horizon (high expected returns dominate). At age 65, sequence risk matters more. Kelly-style thinking informs allocation.

**Concentrated Positions:**
Your company offers RSUs. How much should you hold vs. diversify? The expected return might be high, but the correlation with your income creates compounding risk. Kelly says: account for correlated risks.

**Major Purchases:**
A down payment locks capital. The opportunity has an expected return (housing appreciation, imputed rent savings) and a cost (forgone investment growth, transaction costs). Sizing the bet means understanding the trade-offs.

---

## Time Diversification Connection

Kelly reasoning connects to time diversification—a core RtB concept.

If you're 25 with stable income:
- Your human capital is like a bond (steady income stream)
- Your total portfolio = human capital + financial capital
- Financial capital can be more aggressive because human capital provides stability

As you age:
- Human capital depletes
- Financial capital must become more conservative
- Optimal "bet size" on equities decreases

Young workers can size their equity bet aggressively not because they're risk-tolerant, but because their total portfolio (including human capital) already has bond-like exposure.

---

## The Practical Takeaway

The question isn't just "Is this a good bet?" It's "How much should I bet?"

1. **Optimal sizing exists.** Every opportunity has a mathematically optimal fraction to commit. Finding it requires knowing your edge and the payoff ratio.

2. **Over-betting is worse than under-betting.** The penalty for too large is ruin. The penalty for too small is just reduced returns.

3. **Use Fractional Kelly.** Unless you have perfect information (you don't), bet less than the formula suggests. Half Kelly is reasonable for most situations.

4. **Scale with signal quality.** Uncertain edge → conservative sizing. Strong edge → fuller commitment.

5. **Your whole portfolio matters.** Human capital, correlations, and time horizon all affect optimal sizing.

---

## Explore Further

RtB tools incorporate Kelly-style thinking:

- **Lifecycle Investing Simulator:** See how allocation should evolve with age, accounting for human capital
- **Job Offer Comparison:** Evaluate high-variance compensation (RSUs, equity) in context of correlated risk
- **Crisis Resilience Simulator:** Stress-test your allocation against sequence risk scenarios

The Kelly Criterion doesn't tell you what to bet on. It tells you how much—once you've found an edge worth exploiting.

---

*This article is part of RtB's educational content library. Optimal bet sizing applies to any decision where capital is committed to uncertain outcomes over time.*

---

## See Also

Related concepts in the RtB content library:

- **[Which Assumptions Actually Matter?](/articles/sensitivity-analysis)** — Sensitivity analysis helps you find which inputs drive outcomes, complementing Kelly-style bet sizing
- **[Why Order Matters: Sequence of Returns](/articles/time-diversification)** — Time diversification connects to Kelly reasoning about human capital and lifecycle allocation
- **[Decisions Under Uncertainty](/articles/robustness-analysis)** — When you're uncertain about probabilities (fractional Kelly territory), robustness analysis helps
