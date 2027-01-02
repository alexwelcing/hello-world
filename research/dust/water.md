# Rain arriving a month late

A stripped June field can still fill a grain bin. In 37 simulated seasons, moving rain from June to July raised maize yield in 22 years and lowered it in 15, even though each season received exactly the same total millimetres as before. The farm's appearance in June is evidence of present stress. It leaves the harvest uncertain.

## A matched experiment

[AquaCrop-OSPy 3.1.2](https://pypi.org/project/aquacrop/3.1.2/) supplied the [Champion, Nebraska weather sample](https://github.com/aquacropos/aquacrop/blob/a1a616f97c8ea6911a9f13bdad838775a5b5841c/docs/notebooks/AquaCrop_OSPy_Notebook_1.ipynb) and default calendar-day maize. Each year from 1982 through 2018 began independently on May 1 with sandy loam at field capacity and no irrigation. We ran three versions per year, holding temperature, reference evapotranspiration, soil and planting fixed. We either kept the sample, removed 75% of each June day's rain, or added each removed amount to the rain exactly 30 days later.

| Means across 37 years | Original | Rain removed | Rain shifted |
|---|---:|---:|---:|
| Rain offered over 132 days, mm | 274.97 | 226.71 | 274.97 |
| Green cover on June 30 | 89.38% | 83.97% | 83.97% |
| Green cover on July 30 | 64.68% | 49.69% | 68.43% |
| Equivalent days of full green cover | 67.51 | 59.21 | 68.02 |
| Dry yield, tonnes/ha | 8.22 | 6.36 | 8.75 |

Removing rain reduced June 30 cover in 36 years and left one unchanged. Across the delayed-rain pairs, the median change in yield was +0.18 tonnes/ha. Green cover sums daily living canopy fractions over May 1–September 9, counting zero after early termination. Some rain consequently arrived after crop death.

## Use in the garden

Keep green growth, dead stalks and surface wetness separate. On the first day of rain the soil darkens under the same thin leaves. Days later, still-living plants may fill gaps. A dead stand can shelter soil until its owner sells the stalks. Those are proposed visual and economic rules. The experiment estimates no erosion, historical Kansas yields or real-world intervention effects. Its fixed initial moisture omits multi-year depletion. Changing rainfall alone deliberately breaks natural weather correlations.

## Reproduce on CPU

Using Python 3.12 in an isolated environment, install once, then run offline from the repository root.

```sh
python -m pip install aquacrop==3.1.2 numpy==2.3.5 pandas==2.2.3
python research/dust/water.py > water.json
```

The script checks the sample digest, input totals, pre-return cover and irrigation. It emits all 111 runs plus paired comparisons. The [implementation](https://github.com/aquacropos/aquacrop) is Apache-2.0, an independent Python implementation described in [Agricultural Water Management](https://doi.org/10.1016/j.agwat.2021.106976). The sample stays in the installed package. Separate rights for redistributing its raw weather were not verified.
