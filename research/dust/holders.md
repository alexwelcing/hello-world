# Who can open the bin?
## A field note for Mercy Switch, western Kansas, 1935

**A single sack can have four claimants.** One family raised it. A second owns a share of it. A third has already advanced feed against it. The fourth holds the key. At the kitchen hatch, a hungry neighbor can see only the key.

### 1. How a large share can hide a small harvest

In a fixed group of 97 Kansas counties reporting winter wheat production in both years, the **five largest producers' combined share rose from 15.40% in 1931 to 22.05% in 1935**. Their combined crop shrank from 35.596 to 14.122 million bushels. The whole group's production fell from 231.183 to 64.055 million bushels. The leaders themselves changed. Ford, Reno, Barton, Gray and Pawnee led in 1931. By 1935 the leaders were Reno, Sumner, McPherson, Harper and Sedgwick.

| County | Mean annual production, 1926–30, bushels | Planted acres, 1935 | Harvested acres, 1935 | Fraction harvested | Production, 1935, bushels |
|---|---:|---:|---:|---:|---:|
| Morton | 939,000 | 155,000 | 7,800 | 5.0% | 20,000 |
| Stevens | 1,378,600 | 155,000 | 12,400 | 8.0% | 35,000 |
| Seward | 1,947,600 | 160,000 | 46,400 | 29.0% | 148,000 |
| Finney | 1,707,000 | 275,000 | 24,800 | 9.0% | 74,000 |
| Ford | 5,605,800 | 422,000 | 147,700 | 35.0% | 532,000 |
| Reno | 5,653,800 | 346,000 | 346,000 | 100.0% | 3,771,000 |
| Sumner | 3,710,400 | 308,000 | 298,800 | 97.0% | 3,287,000 |

The first three counties adjoin one another west to east on the Oklahoma border. A trader crossing two county lines could encounter very different harvests. Even Reno, where all planted acreage was harvested, produced only two-thirds of its earlier average. Give **area brought to harvest** and **yield on that area** separate effects on the world. A worker can finish cutting every row and still carry very little home.

These are annual crop estimates. They identify neither inventories, ownership, local consumption, freight capacity, market power nor a weather cause for any particular failure. The 1931 comparison is a high-output year. Eight of 105 counties lack 1935 production figures and are excluded in both years. Do not impute zero or equate the game's 1,000 counties with historical Kansas.

### 2. What the people at the hatch cannot see

- **A stored crop may already be gone.** In [Clark v. Murphy, 142 Kan. 426 (1935)](https://github.com/lexifina/united-states-kansas-caselaw/blob/7f156bdabe897e1d7711420c8f9ffd3591b0f303/decisions/kansas-supreme-court/1935/142-Kan-426.md), the court described growers delivering wheat to an unlicensed cooperative elevator and taking payment later at the price then current. Some drew feed or fuel on account. They expected payment, with no warehouse receipts. The court reversed the judgment against the directors over exchange losses. It expressly left the growers' claims unresolved. A loss, an empty elevator or a late payment alone proves little about motive.
- **Title can change while wheat is green.** [Brendle v. Hudson, 146 Kan. 924 (1937)](https://github.com/lexifina/united-states-kansas-caselaw/blob/7f156bdabe897e1d7711420c8f9ffd3591b0f303/decisions/kansas-supreme-court/1937/146-Kan-924.md) concerns wheat sown in 1934. Under this lease the tenant's share was two-thirds. Foreclosure transferred title before the 1935 harvest. The court upheld the mortgagee's claim to the disputed landlord's third. The elevator could hold grain while others fought for the proceeds. This was one lease and judgment. Both case links are public transcriptions of Harvard Library Caselaw Access Project records.
- **A dry well can cost a family next spring.** In his [6 September 1936 radio address](https://millercenter.org/the-presidency/presidential-speeches/september-6-1936-fireside-chat-8-farmers-and-laborers) ([archived transcript examined](https://github.com/kastnerkyle/miller_center_presidential_speech/blob/f35fbc3c8902c44a19792e0a99f6c201c45d8ae6/sub_paginations/september-6-1936-fireside-chat-8-farmers-and-laborers.html)), Roosevelt described families losing cash, feed, seed and water together, water arriving in tank cars, and work relief on ponds and wells beginning in 1934. This is a political account from the following year. Use the constraints and tools, without putting a future speech in a 1935 kitchen.
- **Who can get a loan matters.** [Jared Hutchins's manuscript on the US Farm Credit System, 1920–40](https://github.com/jphutch/farm_credit/blob/22f783b451aa78e5d62495ad84d21399a7fc4f8e/docs/paper/main.tex) distinguishes mortgages from short-term production credit. Distance to a Production Credit Association served as a proxy for access. The study found gains for corn near associations. Wheat had pre-existing differences and no clear post-treatment advantage. A loan might let a farmer retain a team or plant again. It cannot guarantee rain or a yield bonus.
- **A relief office can be a second gate.** Wallis, Fishback and Kantor describe federal funding with extensive state and local administration. Fishback, Schaller and Taylor document racial differences in access despite formal federal rules against discrimination. Preserve that historical distinction in the research. Avoid mapping race onto monster species or treating exclusion as an inherent trait. Give the game an observable procedure, such as a clerk accepting only farms still listed on a stale register. See archived NBER working-paper **abstracts** [11080](https://github.com/ledwindra/nber/blob/f66bee61eab0a798a92ec8f8af3231e5e6e47e5b/data/nber/11080.json) and [32681](https://github.com/ledwindra/nber/blob/f66bee61eab0a798a92ec8f8af3231e5e6e47e5b/data/nber/32681.json). These national findings cannot identify a particular Kansas official.
- **Recovery extends beyond the next rain.** Richard Hornbeck's [archived NBER working-paper abstract, 15605](https://github.com/ledwindra/nber/blob/f66bee61eab0a798a92ec8f8af3231e5e6e47e5b/data/nber/15605.json) reports persistent losses in land values and farm revenues and substantial adjustment through migration. A passing shower can settle dust in minutes. Vacant routes, debt and missing labor should survive it.

### 3. Give the player a way to tell

The following are **design proposals**. They use the existing [clippings](../../src/switch.js), [stall accounts](../../engine/market.c), [traders](../../engine/caravan.c) and [households](../../engine/household.c).

| Existing ground | Question the player can investigate | Evidence in the world |
|---|---|---|
| Ada Pike draws on her own fruit bins at dawn. Her clipping describes red stitches on seed sacks. | Is that reserve truly going back into the ground? | Follow the red thread from the upstairs floor to the seed drill. Look for a fresh cut and a matching stitch at the loading dock if someone diverts it. |
| Orris Vane can restore the pump. The well is shared infrastructure. | Who controls access to the indispensable washer, the repair crew or the water? | Watch which bucket gets filled first and whose trough stays dry after the new seal holds. A second working pump tests the first operator's power. |
| Moth Bell offers a four-shell advance due at five. A clipping mentions oil behind an empty chalk mark. | Who benefits from the missing freight? | A wick cut short at the platform, a fresh oil ring on a cart and a lamp burning in an otherwise closed shed point to a route. Compare the delivery against the original waybill. |
| A household with enough fruit can feed a trusted but broke trading partner. | Who is skipped because no one knows them yet? | A familiar cart gets a sack. An unfamiliar cart takes the same road home empty. Let Pip carry an introduction or Brin escort an independent supplier. |

The bank's title, seed inventory and hidden oil claim currently exist in lore. Those claims need separate native records before the simulation can attribute responsibility. The county store is a pool, with no named proprietor. A missed meal is evidence of harm. To attribute deliberate withholding, establish who had authority, who actually learned about the shortage, what safe release was possible before the meal and which alternative they selected. To attribute exploitation, trace what they gained, compare a reachable competing route and check whether their conduct repeats. A creature can protect a legitimate reserve today and pressure a customer over freight tomorrow.

**An experiment for the yard.** Let the same household arrive hungry three times from a common save. Change only whether a competing wagon can reach it. Then separately change whether the seller sees the empty pail. Log the refused request, timing, stock after protected claims, destination, terms, missed meals and the next sowing. Restore the exact scene with a pledged seed lot as a negative control. Have the consequences arrive as hoofprints, a warmer kitchen and spring rows. Leave the verdict to the player.

### Reproducing the harvest calculation

I used this [pinned CSV](https://github.com/bartytime4life/Kansas-Frontier-Matrix/blob/2404546ef4adf68a55befc4a14082fba6d3504ae/data/published/agriculture/kansas-county-crops/v1/county_crop_years.csv) and verified both published file hashes against its [checksum manifest](https://github.com/bartytime4life/Kansas-Frontier-Matrix/blob/2404546ef4adf68a55befc4a14082fba6d3504ae/data/published/agriculture/kansas-county-crops/v1/sha256sums.txt). This is a [third-party extract](https://github.com/bartytime4life/Kansas-Frontier-Matrix/blob/2404546ef4adf68a55befc4a14082fba6d3504ae/docs/domains/agriculture/kansas-county-crops.md) of USDA NASS Quick Stats annual survey estimates, with modern county boundaries. The upstream bulk file could not be independently rechecked in this environment.

```python
import csv
from statistics import mean

with open("county_crop_years.csv") as source:
    crop = {(r["county"], int(r["year"])): r for r in csv.DictReader(source)
            if r["crop"] == "winter_wheat"}
counties = {c for c, y in crop if y == 1935 and crop[c, y]["production_bu"]}
assert len(counties) == 97
for y in (1931, 1935):
    bushels = sorted(((int(crop[c, y]["production_bu"]), c) for c in counties), reverse=True)
    top = sum(b for b, _ in bushels[:5])
    total = sum(b for b, _ in bushels)
    print(y, total, top, round(100 * top / total, 2), bushels[:5])
for c in ("Morton", "Stevens", "Seward", "Finney", "Ford", "Reno", "Sumner"):
    d = crop[c, 1935]
    baseline = mean(int(crop[c, y]["production_bu"]) for y in range(1926, 1931))
    pct = 100 * int(d["harvested_acres"]) / int(d["planted_acres"])
    print(c, baseline, d["planted_acres"], d["harvested_acres"], round(pct, 1), d["production_bu"])
```
