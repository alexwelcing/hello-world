# Sizing the rattleback yard

From the repo root run `node research/camps/sizing/run.mjs` with Node 24 and
the engine's pinned FTLC tools. Set `TOOLS` to the directory containing
`stage1` and `cross-wasm32-wasi` if installed elsewhere. The runner builds
both targets in a temporary directory here and removes it on exit.

At 20 Hz, seed 1935 drives independent reflected paths in a 30 × 30 m yard.
The gate stress case confines everyone to its central 4 × 6 m entrance patch.
Paths may overlap. Each tick compares all unordered pairs with a freshly
built 1 m grid scanning adjacent cells. A near pair is at most 1 m apart.
Both methods matched on near counts and order-independent pair checksums
across all 9,600 ticks. Native and Wasm also matched on candidate counts.

## One measured run

Linux x64, AMD EPYC 9V74, FTLC 0.5.10 native `-O3` and Wasm `-Os` in
Node 24.22.3 with the engine reactor host. Counts are means per pass.
Times show **p95 microseconds for all pairs / grid** over 1,000 individual
passes per case after 200 warmup ticks. The clock surrounds only the scan,
including distance tests, checksums and grid construction where applicable.
Wasm timing includes one call from JS. Scheduling and timer noise affect
small differences. The runner simulates ticks without sleeping.

| Area | Actors | All pairs | Grid candidates | Near | Native µs | Node Wasm µs |
|---|---:|---:|---:|---:|---:|---:|
| Yard | 24 | 276 | 2.7 | 1.0 | 0.39 / 0.41 | 0.69 / 1.14 |
| Yard | 48 | 1,128 | 11.5 | 4.3 | 1.57 / 0.95 | 3.37 / 2.07 |
| Yard | 96 | 4,560 | 44.1 | 16.4 | 6.01 / 1.93 | 13.96 / 3.81 |
| Yard | 192 | 18,336 | 180.3 | 65.7 | 42.10 / 5.17 | 90.85 / 6.99 |
| Gate | 24 | 276 | 76.5 | 30.8 | 0.68 / 1.57 | 1.22 / 2.47 |
| Gate | 48 | 1,128 | 308.5 | 122.0 | 2.53 / 4.57 | 4.12 / 5.50 |
| Gate | 96 | 4,560 | 1,258.1 | 493.1 | 10.62 / 15.40 | 14.66 / 16.19 |
| Gate | 192 | 18,336 | 5,086.7 | 1,987.0 | 88.34 / 89.72 | 122.94 / 110.47 |

At capacity the fixed arrays use 1,536 B for positions and 2,184 B for
grid heads and links. Counters add 12 B. The standalone Wasm reactor's
linear memory stayed at 10,092,544 B including runtime and stack.

A repeat of the 96-body gate case gave 14.28 / 17.09 µs native and
19.27 / 19.25 µs in Node Wasm. The pair counts reproduced. Treat small
timing differences as noise.

## Implications

Start with a flat reference scan for 24. Test the grid at 48–96 spread
across the yard. Gate congestion erased its timing advantage at 96.
Reserve approach lanes and send waiting squads to other objectives, then
measure actual contacts, starvation and queue length with a blocked gate.
A single crowded cell can still require every pair.

This isolated benchmark excludes movement generation from timing and omits
collision response, pathfinding, AI, rendering and persistence. It cannot
establish a playable population or a phone frame budget.
