# Field study 01

What happens in the first minute if the team replaces or fills one slot in a farmyard? Compare the [recorded aggregates](county-01.json) with a build of the same engine using only the original Orchard fork. The policy and render-independent simulation remain fixed. No recording of a player's garden is needed.

## What happened

Pip and Brin visited the first farm in each of 1,000 counties twice from a fresh seed-42 garden. In the county edition they lifted the placed object at 308 sites and pushed it at 190. At 42 sites the object supported a resident, and at 40 it served as a launch point. At 643 sites the object's local origin moved over 25 cm from its initial position. This includes movement from collisions and settling. Displacement was sampled at 10 Hz, while contacts were checked on each 60 Hz motor step.

|Events across the whole yard|Original|County edition|Farms with fewer / equal / more|
|---|---:|---:|---:|
|Grasps|6,382|6,796|2 / 687 / 311|
|Releases including drops|6,320|6,651|1 / 752 / 247|
|Pushes|10,334|8,786|478 / 473 / 49|
|Launches|549|440|120 / 846 / 34|

The edition occupied an empty slot on 340 farms and replaced a procedural piece on 660. More sites lost leaps than gained them. The observed counts measure this particular set of placements, seed and horizon. They cannot establish an improvement in intelligence, a learned skill or player preference.

## Reproduce the comparison

Use the engine toolchain described in [the engine guide](../../engine/README.md). From the repository root, start with the released source at revision `5ae0b1401c42512281ebd57479c27e29b4bf39b9`. The commands below use that revision and the new study tools from this branch. They place the control in a fresh temporary directory. Use a clean checkout, the specified compiler and Node 24.

```sh
set -e
release=5ae0b1401c42512281ebd57479c27e29b4bf39b9
tools="$(pwd)/../scratch/toolchain/ftlc/build"
work="$(mktemp -d)"
git worktree add --detach "$work/release" "$release"
git archive "$release" engine | tar -x -C "$work"
git show 17bb9941d8f89665cf2fcbe9067a611dbeaffbbc:engine/catalog.h > "$work/engine/catalog.h"
make -C "$work/engine" TOOLS="$tools" build/garden.wasm
study="$(pwd)/tests/field-study.mjs"
(
  cd "$work/release"
  npm ci
  make -C engine TOOLS="$tools" build/garden.wasm
  npm run build
  node "$study" "$work/engine/build/garden.wasm" > "$work/result.json"
)
cmp "$work/result.json" world/evaluations/county-01.json
```

The script checks that the two reactors resolve the same addresses and that only the treatment has a team placement at each site. It reads one entry command followed by 3,600 idle motor steps, restores twice per run and verifies exact save bytes. `sitesWithExistingSlot` counts occupied slots after initialization. The held and push fields include the first three balls in their numbering. Support indices start at the first compound piece. The comparison arrays list the numbers of sites with fewer, equal or more events than the control. Rebuilding with a different compiler can change the two Wasm hashes.

## Private evaluation storage

The reviewed 3,441-byte aggregate is stored in the existing default Firestore database in `nam5` under `ftlcGardenStudiesV1/county-01`. It contains no traces from players. The app has no dependency on the database. From the repository root, run `python3 -B tools/study_store.py check` for the local digest, `python3 -B tests/study_test.py` for offline mock transport checks and `python3 -B tools/study_store.py verify` for a read-only comparison using the [team's authorized credentials](../README.md). The one-time publish command is pinned to the reviewed bytes and uses createDocument with readback. It cannot replace a stored result.

Using the January 1, 2027 [catalogue prices and budget assumptions](../../deploy/COSTS.md), one Standard document write, 100 reads, 0.0001 GiB of retained bytes including indexes, 0.001 GiB of Americas transfer and 0.0005 GiB of logs add under $0.001 over the first 30 days before allowances. There is no new runtime. Current project recurring and account-wide spending were unavailable. No account spending cap was verified.
