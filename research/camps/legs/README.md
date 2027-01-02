# Does a retrace pass the same camp?

A physical camp needs one location for both directions. At Farm 85.4 the reverse trail misses the outbound midpoint by **19.321 m** at the closest sampled point. Shifting the encounter time alone would leave a wide gap. At Farm 921.4 both paths pass within a millimetre of the same point, making it a good candidate for a first terrain check.

## Reproduce from the repository root

With the engine's pinned FTLC stage1 available, run the following on Linux x86-64. The recorded build used FTLC 0.5.10.

```sh
cd engine
../../scratch/toolchain/ftlc/build/stage1 -std=c23 -O3 -Wall -Wextra -I. \
  $(sed -n 's/^CORE := //p' Makefile) ../research/camps/legs/legs.c -lm -o /tmp/ftlc-camp-legs
/tmp/ftlc-camp-legs
```

## Observations

The probe takes the first outgoing leg from Farm 4 in counties 1 through 1,000. All had a route. It excludes 107 lay-bys because they automatically continue to a different leg. For each of the 893 direct farm pairs it advances `trail_motor` to arrival and invokes `trail_route` in `RETURNING` phase, checking the destination.

Both measurements start at the outbound half-distance point from `trail_anchor`, including yard approaches. In the signed frame of `atlas.c` the endpoint with greater grid j owns the origin. Add 32,000 mm times the reverse start cell's signed displacement from that origin to each reverse anchor. Distances are horizontal. Percentiles use nearest rank.

| Reverse point | Median | p95 | Max | >2 m | >5 m |
| --- | ---: | ---: | ---: | ---: | ---: |
| Half distance | 0.308 m | 4.336 m | 19.343 m | 96 | 35 |
| Closest sampled | 0.001 m | 4.145 m | 19.321 m | 86 | 29 |

The reverse search includes both endpoints and divides the full route into 65,536 equal intervals before millimetre rounding. The largest observed chord was 9.2 mm. Sampling can slightly overestimate the closest distance. With a 1 cm margin, 84 pairs exceeded 2.01 m and 27 exceeded 5.01 m for the closest sample. These counts describe this Farm 4 cohort only.

## Pilot and siting rule

For 921.4 the leg runs from cell `(-15318,8506)` to `(-15316,8501)`. The outbound midpoint is `(+17000,-93721)` mm. The reverse midpoint is 0.146 m away. Reverse sample 32722 of 65536 intervals lands at `(+17000,-93722)` mm.

Store one camp footprint against the undirected leg. At generation, test the same proposed entrance against both paths and keep a separate approach distance per direction. Move or reject sites that fail either clearance or reachability test. Use 85.4 as an adverse fixture. Check actual walking envelopes, visibility, floodplain and terrain separately before approving placement. The dense scan here is an offline diagnostic.
