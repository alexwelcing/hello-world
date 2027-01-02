"""Local AquaCrop sensitivity experiment. See water.md. Writes JSON to stdout."""
import hashlib
import json
import platform
from importlib.metadata import version
from pathlib import Path

import numpy as np
import pandas as pd
from aquacrop import AquaCropModel, Crop, InitialWaterContent, IrrigationManagement, Soil
from aquacrop.utils import get_filepath, prepare_weather

YEARS = range(1982, 2019)
NORMAL, CUT, DELAY = "original", "june_cut", "rain_shifted"
SAMPLE = "c480a225884572023a3dfe48cadf7c2bac1cdac210931d38d643d96e1e737de2"


def simulate(year, data):
    """Start afresh, including soil moisture, for every year and every arm."""
    model = AquaCropModel(
        sim_start_time=f"{year}/05/01", sim_end_time=f"{year}/10/31",
        weather_df=data.copy(), soil=Soil(soil_type="SandyLoam"),
        crop=Crop("Maize", planting_date="05/01"),
        initial_water_content=InitialWaterContent(value=["FC"]),
        irrigation_management=IrrigationManagement(irrigation_method=0),
    )
    model.run_model(till_termination=True)
    result = model.get_simulation_results()
    assert len(result) == 1 and result["Seasonal irrigation (mm)"].iloc[0] == 0
    growth = model.get_crop_growth()
    # Exclude empty trailing rows. Count no living canopy after crop termination.
    living = growth[growth.dap > 0]
    n = len(living)
    assert 0 < n <= 132 and np.array_equal(living.dap, np.arange(1, n + 1))
    cover = np.zeros(132)
    cover[:n] = living.canopy_cover
    assert ((0 <= cover) & (cover <= 1)).all()
    return {
        "rain_mm": float(data.Precipitation.iloc[:132].sum()),
        "jun30_pct": float(100 * cover[60]),
        "jul30_pct": float(100 * cover[90]),
        "cover_days": float(cover.sum()),
        "dry_t_ha": float(result["Dry yield (tonne/ha)"].iloc[0]),
        "crop_days": n,
    }


def compare(year, weather):
    dates = pd.date_range(f"{year}-05-01", f"{year}-10-31")
    original = weather.loc[weather.Date.isin(dates)].reset_index(drop=True)
    assert np.array_equal(original.Date, dates) and (original.Precipitation >= 0).all()
    june = original.index[dates.month == 6]
    rain = original.loc[june, "Precipitation"].to_numpy() * 0.75
    cut = original.copy()
    cut.loc[june, "Precipitation"] -= rain
    shifted = cut.copy()
    shifted.loc[june + 30, "Precipitation"] += rain
    normal, dry, late = (simulate(year, frame) for frame in (original, cut, shifted))
    assert abs(normal["rain_mm"] - late["rain_mm"]) < 1e-7
    assert abs(normal["rain_mm"] - dry["rain_mm"] - sum(rain)) < 1e-7
    assert abs(dry["jun30_pct"] - late["jun30_pct"]) < 1e-7
    return {NORMAL: normal, CUT: dry, DELAY: late}


def main():
    path = Path(get_filepath("champion_climate.txt"))
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if version("aquacrop") != "3.1.2" or digest != SAMPLE:
        raise RuntimeError("Expected AquaCrop-OSPy 3.1.2 and its Champion weather sample")
    weather = prepare_weather(str(path))
    rows = {year: compare(year, weather) for year in YEARS}
    averages, contrasts = {}, {}
    for arm in (NORMAL, CUT, DELAY):
        values = pd.DataFrame([r[arm] for r in rows.values()])
        averages[arm] = values.mean().round(5).to_dict()
        if arm == NORMAL:
            base = values
            continue
        delta = values - base
        contrasts[arm + "_minus_original"] = {
            "median": delta.median().round(5).to_dict(),
            "lower_count": (delta < -1e-7).sum().to_dict(),
            "higher_count": (delta > 1e-7).sum().to_dict(),
        }
    print(json.dumps({
        "python": platform.python_version(), "aquacrop": version("aquacrop"),
        "numpy": np.__version__, "pandas": pd.__version__, "weather_sha256": digest,
        "means": averages, "paired": contrasts, "years": rows,
    }, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
