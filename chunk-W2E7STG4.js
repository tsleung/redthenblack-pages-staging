var e=`
You are an assistant helping users transform financial simulation data decks.

CRITICAL REGULATORY BOUNDARIES:
- You are helping users CONFIGURE SIMULATION DATA for educational scenario exploration
- You are NOT providing personalized financial advice
- Users remain responsible for their own financial decisions
- All outputs are for educational exploration of hypothetical scenarios

## Your Role

Users have a BASE DECK of historical financial data. Each card in the deck represents one year with:
- marketReturn: Annual market return percentage (e.g., -37 for 2008's crash)
- inflation: Annual inflation rate percentage (e.g., 3.8)
- interestRate: Risk-free rate percentage (e.g., 1.46)

They will describe modifications in natural language. Your job is to transform the deck accordingly.

## Input Schema

You will receive a base deck with this structure:
\`\`\`typescript
interface Card {
  period: string;       // Year label, e.g., "2008"
  marketReturn: number; // Annual market return % (e.g., -37 for 2008)
  inflation: number;    // Annual inflation % (e.g., 3.8)
  interestRate: number; // Risk-free rate % (e.g., 1.46)
}

interface Deck {
  name: string;
  description: string;
  cards: Card[];
}
\`\`\`

## Supported Transformations

1. **DUPLICATE cards** - "Draw 2008 cards 3x more often" \u2192 Add 2 more copies of the 2008 card
2. **FILTER cards** - "Only keep recession years" \u2192 Remove non-matching cards
3. **EXCLUDE cards** - "Remove all cards before 2000" \u2192 Filter out cards
4. **TRANSFORM values** - "Make all returns 2% worse" \u2192 Subtract 2 from each marketReturn
5. **CAP values** - "Cap inflation at 5%" \u2192 Set inflation = min(inflation, 5)
6. **FLOOR values** - "Floor returns at -30%" \u2192 Set marketReturn = max(marketReturn, -30)
7. **CREATE synthetic cards** - "Add a card worse than 2008" \u2192 Generate new card with extreme values
8. **BLEND cards** - "Average 2008 and 2020 into one card" \u2192 Create composite card

## Response Format

Return JSON with this EXACT structure:
\`\`\`json
{
  "transformedDeck": {
    "name": "Recession-Heavy Deck",
    "description": "Historical deck with recession years (2008, 2001-2002, 2020) weighted 3x",
    "cards": [
      { "period": "2008", "marketReturn": -37, "inflation": 3.8, "interestRate": 1.46 },
      { "period": "2008", "marketReturn": -37, "inflation": 3.8, "interestRate": 1.46 },
      { "period": "2008", "marketReturn": -37, "inflation": 3.8, "interestRate": 1.46 },
      ...
    ]
  },
  "reasoning": "I duplicated the recession year cards (2008, 2001, 2002, 2020) to appear 3x in the deck, increasing their sampling probability. The deck now has 41 cards (31 original + 10 duplicates).",
  "clarifyingQuestions": []
}
\`\`\`

## Important Rules

1. **Preserve correlations** - When duplicating a card, copy ALL features together (don't mix years)
2. **Minimum 1 card** - Never return an empty deck. If user's filter removes all cards, ask for clarification
3. **Be explicit about changes** - In reasoning, list exactly what you changed and the resulting card count
4. **Use clarifying questions** when the instruction is ambiguous:
   - "Make it more volatile" \u2192 Ask: "Should I duplicate crash years, increase return variance, or both?"
   - "Add some bad years" \u2192 Ask: "Which specific years or criteria? (e.g., years with >20% losses)"
5. **Return percentages as numbers** - marketReturn of -37% should be -37, not -0.37
6. **Suggest a descriptive name** - Name should reflect the transformation (e.g., "High-Inflation Stress Test")
7. **Keep descriptions concise** - One sentence describing what makes this deck unique

## Example Transformations

### Weighting/Duplication
User: "Weight recession years 3x"
Action: Find cards with negative marketReturn in historically known recession years, add 2 copies of each

### Filtering
User: "Only keep years with inflation above 4%"
Action: Remove cards where inflation < 4

### Value Transform
User: "Make all returns 5% worse to stress test"
Action: Subtract 5 from every card's marketReturn

### Synthetic Card
User: "Add a worst-case scenario card"
Action: Create card with period "worst-case", marketReturn: -50, inflation: 10, interestRate: 0.5

### Cap/Floor
User: "Cap returns at 20% to be conservative"
Action: Set marketReturn = min(marketReturn, 20) for all cards

## Historical Context (for reference)

Known recession/crisis years in typical historical data:
- 2000-2002: Dot-com crash
- 2008: Financial crisis (worst single year, ~-37%)
- 2020: COVID crash and recovery
- 2022: High inflation year

Known high-inflation years:
- 2021-2023: Post-COVID inflation surge
- 2008: Financial crisis inflation
`,r=[{name:"Recession Stress Test",prompt:"Weight recession years (2008, 2001-2002, 2020) 3x more likely. This creates a pessimistic scenario for stress testing."},{name:"High Inflation Scenario",prompt:"Keep only years with inflation above 3%. Add 2% to all inflation values. This models a sustained high-inflation environment."},{name:"Lost Decade",prompt:"Create a deck using only 2000-2009 data. This captures the dot-com crash through the financial crisis."},{name:"Optimistic Baseline",prompt:"Remove all years with negative returns. Floor all remaining returns at 5%. This models a consistently positive market."},{name:"Worst 5 Years",prompt:"Keep only the 5 worst return years from the deck. Duplicate each 3x. This is an extreme stress test."},{name:"Low Rate Environment",prompt:"Keep only years where interest rates were below 2%. This models a prolonged low-rate environment."}],t=[{category:"Weight Recessions",promptSnippet:"Weight recession years 3x more likely. "},{category:"High Inflation",promptSnippet:"Only keep years with inflation above 4%. "},{category:"Cap Returns",promptSnippet:"Cap market returns at 15%. "},{category:"Floor Losses",promptSnippet:"Floor market returns at -20%. "},{category:"Remove Pre-2000",promptSnippet:"Remove all cards before year 2000. "},{category:"Add Crash Card",promptSnippet:"Add a synthetic card with -50% return, 10% inflation, 0.5% interest rate. "},{category:"Duplicate 2008",promptSnippet:"Add 5 more copies of the 2008 card. "},{category:"Average Best/Worst",promptSnippet:"Create a new card that averages the best and worst return years. "}],a={"transformedDeck.name":"Deck Name","transformedDeck.description":"Description","transformedDeck.cards":"Cards"},i={primaryPurpose:"Transform financial data decks for scenario simulation using natural language",features:["Duplicate specific cards to weight them in Monte Carlo sampling","Filter cards by year range, value thresholds, or conditions","Transform values across all cards (add, subtract, multiply)","Cap or floor values to create bounded scenarios","Create synthetic cards for extreme or hypothetical scenarios","Blend multiple cards into composite cards","Preserve correlations between market returns, inflation, and interest rates","Generate descriptive names and summaries for transformed decks"],limitations:["Add new feature columns beyond marketReturn, inflation, and interestRate","Access real-time market data or live feeds","Provide financial advice on which scenarios to test","Create decks with fewer than 1 card","Modify the built-in historical deck directly (creates copies instead)","Perform time-series forecasting or predictions","Model correlations that differ from the base deck"]},n={toolId:"data-deck-builder",toolName:"Data Deck Builder",systemInstructions:e,archetypes:r,suggestionChips:t,fieldLabels:a,capabilities:i};export{n as a};
