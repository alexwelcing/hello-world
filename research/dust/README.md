# After the rain

**Reed Bend and Mercy Switch · field book 01 · 2 January 2027**

On the first clear morning, let the player notice where the wagon wheels sink. Look a few feet past the ruts. The lower stems are still the color of rope.

The new build grows staggered wheat in the procedural landscape. The research below investigates two delays that matter to the people living there. How long after rain does a field recover? How long after food arrives does anyone get fed?

## What is in the build

Go to **Farm walk** from the trail sign. Follow the worker on the left. At the first farm the rows behind the bench lead toward a water tower. Watch for two ages of wheat in the yard. One moves from green to ripe while the other comes through the stubble. Let five active minutes pass or go back to Mercy Switch and hold the sun to advance to dawn.

- [FTLC soil](../../engine/field.c) reconstructs twelve county weather days with a shallow surface, root storage, accumulated stress and a local wind erosion potential. A fixed starting column and deterministic draws before day one make first visits, returns and replays independent of rendering. These are game units. Twelve days truncate memory, and the sky generator still draws independent weather by day within bands. Neither historical hindcasting nor transported dust is implemented.
- [Farm households](../../engine/household.c) collect zero, one or two lots of straw as fiber each dawn, capped by storage. One of the two planting cohorts comes due each time. The model accounts for a family's whole holding, including unseen fields. Counting visible meshes would let a camera earn food. The crop supplies fiber. Fruit remains the food used by the existing kitchen.
- [Planting](../../src/plains/cropland.js) uses grades, road and channel clearances, district, exposure and moisture. The visible strips near the active farm share that county's weather with local variations. Remote roadside patches are visual indicators. They use the current view's climate, with no individual ledger. Before trading starts, the local simulation clock drives them. The graphics stream beyond the finite 40 by 25 economic survey. The atlas currently remembers up to 4,096 individual places.
- [Plant geometry](../../src/plains/crop.js) grows blades, secondary shoots and ears around fixed crowns. Seeds survive changes of camera origin. Stress shortens stems, thins ears and brings forward the bronze color. Each strip uses one instanced draw, up to 312 crowns. The crop responds to air and light. Individual stalks have no collision bodies.
- [Native tests](../../engine/household-test.c) checked 32,000 histories. On 524 occasions it rained and root storage rose while stress remained at least halfway to its maximum. [Placement tests](../../tests/fields.mjs) sampled three 19 × 19 neighborhoods of seed 42 and found 76 beds around 41 houses plus 68 open fields. These are fixture counts, not estimates of total farms. Run `make -C engine test stress` and `CROP_GL=1 node --test tests/fields.mjs tests/crop.mjs tests/household-scene.mjs` with the [project toolchain](../../GARDEN.md).

## Kansas across 4,860 division-months

I used the [archived extraction](https://github.com/wjcapehart/nCLIMDIV_Water_Budget_Web/tree/c32f81fba18ede332bf25a826fb64dc762be6020) of [NOAA nClimDiv](https://www.ncei.noaa.gov/products/land-based-station/us-climate-divisions), version 1.0.0, release 6 May 2025 per the extraction metadata. The primary NCEI server was inaccessible here. The archive contains the nine Kansas divisions from 1895. I used 1895–1929 as a fixed local reference and kept 1930–39 separate. These monthly area estimates cannot date a front on a particular farm. One kg of water per square metre corresponds to one millimetre.

| Kansas division | Annual mm before 1930 | Annual mm in 1930s | 1934 summer °C above reference | Months at PDSI ≤ −3 | Of those, wet months |
|---|---:|---:|---:|---:|---:|
| Northwest | 515 | 437 | 3.72 | 64 | 16 |
| North Central | 648 | 539 | 4.45 | 69 | 21 |
| Northeast | 849 | 730 | 4.75 | 47 | 10 |
| West Central | 488 | 401 | 3.71 | 54 | 11 |
| Central | 677 | 554 | 4.56 | 64 | 19 |
| East Central | 894 | 757 | 4.41 | 30 | 7 |
| Southwest | 485 | 375 | 3.72 | 62 | 14 |
| South Central | 672 | 573 | 4.08 | 39 | 12 |
| Southeast | 932 | 822 | 4.12 | 15 | 0 |

The summer comparison averages June, July and August equally. In **110 of 444** severely dry division-months by the Palmer Drought Severity Index threshold above, rain still reached or exceeded the local reference mean for that calendar month. The Palmer index incorporates previous conditions and precipitation. This is a descriptive cross-tabulation of a drought indicator, not independent validation of plant damage or a direct measure of soil moisture. Neighboring divisions share weather.

Southwest Kansas averaged 77.3% of its earlier annual precipitation. In 1935 April brought **1.78 mm** against 48.22 mm in the reference. May brought **112.78 mm** against 64.20 mm. The index moved from −4.67 to −3.51, stayed there in June, then fell to −4.26 in July. Try a dark rain line on pale soil and retain gaps among the ears. For a controlled rain-timing experiment see [37 seasons of simulated maize](water.md).

### Can last month's rain tell us what happens next?

In each division predict a month below that calendar month's **pre-1930 median**. Fit a constant frequency and a two-state transition table using only the 420 earlier months, with one additional count of each outcome per estimate. Compare with simply repeating the last observed state as a certain forecast. Walk forward one month at a time over 1930–39, using the observed previous month and fixed parameters. There were 655 dry cases in 1,080 tests.

Mean squared probability error (Brier score, lower is better) was 0.25382 for local frequency, 0.48981 for certain persistence and 0.25364 for the transition table. The table won in only four of nine divisions. The tiny aggregate change offers little reason to ship this predictor. It says nothing about the skill of atmospheric models with wind, pressure and humidity inputs. The fitted table stays offline.

Run from the repository root with Python, pandas and rdata 1.1.0. The [analysis](climate.py) validates the archive checksum, monthly sequence and ranges. The R reader may warn that a tibble is loading as a data frame.

```sh
python -m pip install rdata==1.1.0 pandas==2.2.3
python research/dust/climate.py > climate-rebuilt.json
cmp climate-rebuilt.json research/dust/climate.json
```

## What to investigate

1. [Weather science and model selection](weather.md) connects dust emission, transport and deposition to lighting. [AquaCrop experiment](water.md) tests why rain timing changes the canopy. [Painting notes](paint.md) connect six museum records to decisions about framing and pigments.
2. [Harvests, liens and access](holders.md) uses 97 counties of Kansas crop data and period primary sources. [Native county survey](survey.md) maps all 1,000 fictional stores and [Mercy Switch](audit.md) tests 50 simulated years under different access rules.
3. [The second key](key.md) proposes how a player could distinguish protection, inability and predation through physical evidence. It is a design experiment, outside the live rules.
