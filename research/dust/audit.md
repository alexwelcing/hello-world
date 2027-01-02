# The full store and the empty kitchen
## Mercy Switch · a native FTLC audit

**Investigate Moth Bell's counter first. Follow the road to the county store next.** In the reference run the canteen missed 281 of 1,348 meals in 365 dawns. Moth's counter accounted for 59.9% of the observed above-buffer fruit at the three stalls on mornings when someone went without. The home county's separate store averaged 23.6 fruit on those same mornings. No ordinary dawn rule transfers that stock directly to the kitchen.

The simulation tracks inventories and access rules. It cannot yet tell us that Moth saw a hungry neighbor, had the authority to give away an unpledged lot and deliberately withheld it. The current code does not model a proprietor of the county store. No named monopolist can be identified from this evidence.

### Who held what when the kitchen ran short?

Seed 42, no farm visits, no keeper trades. Inspect the 170 short mornings after the day's travel clears and before the usual morning transactions. Earmark Ada's ordinary draw first. Protect two more fruit at **each** counter as a research assumption. Use only stock already there, excluding cargo and new deliveries.

| Trader | Fruit on shelf¹ | Above buffer¹ | Mornings above buffer | Of those, at counter | Share of reeds | Share of oil | Share of fiber |
|---|---:|---:|---:|---:|---:|---:|---:|
| Ada Pike | 273 | 113 | 29 | 19 | 10.5% | 9.3% | 55.1% |
| Orris Vane | 134 | 30 | 14 | 8 | 74.8% | 41.3% | 13.3% |
| Moth Bell | 425 | 214 | 59 | 26 | 14.7% | 49.5% | 31.5% |

¹ Each observation counts a lot once that morning. The same unsold fruit can reappear tomorrow. Shares divide summed shelf observations by the sum across the three stalls for that commodity. These are neither sales nor profits. The 66 observed pantry lots, 4,017 county store lots and 569 fruit lots in transit are outside the table. No individually remembered farms exist in this first run. In a second run with eight remembered farms, the 184 short mornings saw 2,274 farm fruit observations and 2,987 at the county store. Household food supports those families and stays out of the release experiments.

Ada already supplied 435 fruit through the ordinary dawn draw over the year. There are additional aid routes, including deposits after return trips. Orris can repair the pump and Moth can restore the signal. Moth's crew also consumes fruit. A bin can be large because the route needs it. Seed 44 without visits put Ada narrowly ahead of Moth on the above-buffer count, 127 to 123. Never pin an identity to a fixed moral role.

### What changes if someone has a key?

These are research-only rules. The comparison starts from the same seed and itinerary. Just before each meal, a standing agreement lets the kitchen take enough available fruit to cover the projected gap. Every lot leaves its original account. No one gets paid. Use the state that results for tomorrow's simulation.

| Extra authority | Missed meals, no visits | Lots moved, no visits | Missed meals, eight farms | Lots moved, eight farms |
|---|---:|---:|---:|---:|
| Current rules | 281 | 0 | 318 | 0 |
| Ada's shelf | 251 | 46 | 299 | 35 |
| Orris's shelf | 258 | 51 | 304 | 28 |
| Moth's shelf | 229 | 88 | 298 | 76 |
| Only traders currently at their counters | 244 | 90 | 293 | 91 |
| All three, even while travelling | 205 | 153 | 261 | 147 |
| County 501 store alone | 5 | 630 | 79 | 478 |

With the original history frozen, three stalls together could cover at most 131 of the 281 missing meals on 82 mornings under this rule. In the actual rerun they moved 153 lots and reduced the annual gap by 76. These numbers answer different questions. Changing the pantry changes opportunities to trade, Ada's motive to seek food and her later contributions. A county transfer of 630 lots to prevent 276 missed meals illustrates that same feedback. No transport or spoilage cost was charged. This is an optimistic estimate of direct access.

The buffer matters. With no farm visits and a four-fruit floor, joint stall releases left 247 missed meals. Taking the last fruit left only 70. A smaller gap can hide burdens elsewhere. With eight farms and seed 43, county transfers cut missed meals from 354 to 154 while the sixteen residents accumulated **38 severe-hunger observations at dawn, up from 13**. Across the three paired runs with farms, that measure moved both ways. The eight-farm variant visits addresses 1–8 in County 501 before the first dawn. Visiting also changes the last county on the traders' minds, so the two itineraries are separate scenarios.

**Play test.** Walk alongside a hungry family headed for Mercy Switch. Let one volunteer cover the stall while the owl is away. On the next run bring a cart from the county store. Watch the hatch, then follow the empty cart back to the farms on its route. Give the player time to see which table goes cold next.

### Reproduce

From the source checkout, with FTLC bootstrapped as described in the [engine guide](../../engine/README.md), run the following. Supply the path to the pinned native compiler if the default differs.

```sh
cd engine
CORE=$(sed -n 's/^CORE := //p' Makefile)
FTLC=${FTLC:-../../scratch/toolchain/ftlc/build/stage1}
"$FTLC" -std=c23 -Wall -Wextra -O3 -I. $CORE ../research/dust/audit.c -lm -o /tmp/ftlc-dust-audit
/tmp/ftlc-dust-audit > /tmp/ftlc-dust-audit.json
cmp /tmp/ftlc-dust-audit.json ../research/dust/audit.json
```

The [diagnostic](audit.c) opens day 1 and steps through days 2–366. It splits the native fast-forward at the end of travel and then calls the ordinary dawn intent. The unchanged split and ordinary runs must finish with identical serialized state except the pre-step replay signature and corresponding checksum. Every day tests projected versus actual shortfall and conservation across the pantry, county store and stall transfer. Every run reloads its final packet. A repeat FTLC build and an independent GCC build with undefined behavior sanitization produced byte-identical JSON.

The [50 rows](audit.json) include seeds 42–44. Array order is Ada, Orris, Moth. Mask 0 is baseline. Bits 1, 2 and 4 authorize the respective traders, bit 8 authorizes only the county store and bit 16 requires personal presence at the stall. Mask 23 applies that test to all three. Donor order rotates with the day. For seed 42, buffers zero and four supplement the standard two. All counter observations use mornings that would run short before that day's additional releases in the current run. The household and trader hunger threshold is 850 of 1,000. County hardship is a different native indicator at 4 of 12. Inspect [market.c](../../engine/market.c), [caravan.c](../../engine/caravan.c) and [household.c](../../engine/household.c) for their respective accounts.
