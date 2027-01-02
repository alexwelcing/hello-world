# Where the fruit stops

Start in County **961**. At the end of the survey it had 31 fruit and 220 coins. County **921**, one road north, had 104 coins, zero fruit and the maximum hardship score of 12. At those balances 921 could afford fruit. The seller could not accept another coin. Follow the money all the way to the receiving till.

## One year of native FTLC

Seed 42, `MERCY_OPEN`, then 365 ordinary `NEXT_DAWN` actions, days 2 through 366. No farm visits, player trades, added relief or state edits. This includes normal trader activity. We observe county stores after each dawn's transactions. For the separate traders, cargo, households and canteen, see the [Mercy Switch audit](audit.md).

The [1,000 county records](counties.csv) cover 365,000 mornings. On **142,221** of them (39.0%), hardship was at least four and at most two lots of fruit remained. We call this combination *scarce*. Counties 80 and 975 were scarce on 363 mornings each. On the final morning 545 stores had no fruit.

For each county, leave two lots in the store and count the rest as spare. This is an analytical buffer based on the engine's reserve threshold. The ordinary sale checks the threshold **before** moving goods and may leave fewer than two. We count one flag per morning when at least one directly connected neighbor is scarce and the county holds **more than half** of all spare fruit in itself and its direct neighbors combined. The count includes all adjacent roads, even closed ones.

| Investigate | Flagged mornings | Longest run | Day of largest flagged stock | Spare / local spare | Scarce neighbor that day |
|---|---:|---:|---:|---:|---:|
| 961 | 313 | 239 | 20 | 29 / 30 | 921 |
| 13 | 305 | 223 | 30 | 29 / 37 | 12 |
| 54 | 298 | 189 | 99 | 29 / 45 | 14 |
| 501, Mercy Switch | 173 | 29 | 92 | 29 / 45 | 500 |

There were 44,458 flags in 262 counties. Requiring at least three spare lots, enough for the maximum single shipment, leaves 44,438 flags. County 961 is at a corner with only two neighbors, making majority control easier. County 54 has four. The neighbor can change during a run.

## What gives a county leverage?

The geographic production pattern in [caravan.c](../../engine/caravan.c) grants an extra three lots of the local specialty each dawn. The 100 stores with the most spare fruit over the year held **33.5%** of all spare fruit observations. The same unsold lot counts again each morning. A high share measures sustained access to inventory. It gives no information about ownership, trade volume or profit.

| Specialty by (y + 3x) mod 4 | Counties | Spare fruit observations | Scarce mornings | Flags | Final tills at 220 |
|---|---:|---:|---:|---:|---:|
| 0 · fruit | 250 | 2,272,878 | 0 | 44,417 | 197 |
| 1 · reeds | 250 | 274,598 | 28,162 | 0 | 4 |
| 2 · fuel | 250 | 13,737 | 85,100 | 41 | 0 |
| 3 · fiber | 250 | 293,110 | 28,959 | 0 | 0 |

Fruit specialists held **79.6%** of all 2,854,323 spare fruit observations. The most exposed places are built into the layout. Fuel specialists are two steps from the nearest fruit specialist. A different seed alone cannot change that distance.

Each link gets one trading opportunity every four days. Only one commodity clears on a link, subject to stock gaps, hardship, quantity and cash constraints. On 22,566 flagged mornings the scheduled link joined the holder to a scarce neighbor. Using **post-settlement** balances and the current seller's fruit price, could one further lot clear on cash alone?

| Cash constraint | Mornings |
|---|---:|
| Seller lacks room in till, buyer can pay | 17,013 |
| Buyer lacks funds, seller has room | 1,717 |
| Both | 44 |
| Neither | 3,792 |

These are hypothetical additional sales. A successful shipment earlier that morning could itself fill the till. Records of offers, refusals and deliberate withholding are absent. The code assigns no personal owner to these pools. Before giving anyone a reputation, replay the same roads with a way for sellers to bank receipts. Check loss of scarce mornings in the fuel counties, revenue, freight and hunger at both ends. Hold geography fixed, then repeat with the specialties rearranged. Compare with the [period evidence](holders.md).

## Reading and reproducing the data

* `county = 1 + x + 40*y`. Zero-based x goes right, y goes down. The 40 × 25 grid has 1,935 undirected roads, no wrap and no diagonals.
* `fruit,cash,hardship,dry` are final balances and indices, bounded by 31, 220, 12 and 7. Hardship updates before the relay. It can persist after a delivery. No count here measures individual missed meals.
* `fruitdays,above` sum daily fruit and daily max(fruit − 2, 0). `low,empty,hungry,scarce` count mornings with fruit ≤ 2, fruit = 0, hardship ≥ 4 and the intersection of low and hungry, respectively. `storms,rain` count the native county weather codes 2 and 3.
* `adjacent,flags,streak` count mornings next to scarcity, flagged mornings and longest consecutive flagged run. `peakday,target,lead,near` give the earliest flagged day with maximum own spare fruit, one scarce neighbor ID, own spare lots and total local spare lots on that day. All four are zero without a flag. Choose neighbors by least fruit, then greatest hardship, least cash and lowest county number.

Use the [native toolchain](../../engine/README.md) from the repository root. Override FTLC with the absolute compiler path if needed.

```sh
cd engine
CORE=$(sed -n 's/^CORE := //p' Makefile)
FTLC=${FTLC:-../../scratch/toolchain/ftlc/build/stage1}
"$FTLC" -std=c23 -Wall -Wextra -O3 -I. $CORE ../research/dust/survey.c -lm -o /tmp/ftlc-dust-survey
/tmp/ftlc-dust-survey > /tmp/ftlc-dust-counties.csv
cmp /tmp/ftlc-dust-counties.csv ../research/dust/counties.csv
```

The [diagnostic](survey.c) prints shipment and cash checks to standard error. It checks link geometry and timing, stock and index bounds, zero remembered farms, and daily storm, rain and hardship totals against native counters. Repeated native runs and a GCC 14.2 build with undefined behavior sanitization produced byte-identical CSV.
