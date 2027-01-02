# FTLC Garden engine

Garden v1 is a deterministic, two-resident C23 baseline. It runs on the player's device. Native FTLC produces the reference simulation and the browser runs the same C source through FTLC's experimental Wasm compiler. The two residents keep their native controller. [Wildlife](wild.c) uses small [quantized policies](wild_policy.h) trained offline. See the [training workshop](../world/wild-goals/README.md).

## Reproduce

From the repository root on x86-64 Linux with AVX2, Git, GNU Make, GCC/G++ 14 or newer, static C++ libraries and Node 24, run

```sh
make -C engine bootstrap
make -C engine versions test gcc stress
```

Bootstrap checks out [FTLC 0.5.10](https://github.com/rysana-os/ftlc/tree/7233e2ee3a1d51f7301efe9fee13c26480c48b9e) in the sibling directory `../scratch/toolchain/ftlc`. It builds the compiler once using GCC 14, then builds a self-hosted Linux stage 1 and an x86-64 Linux compiler targeting wasm32-wasi. Skip bootstrap if these already exist. Override `TOOLS` on both commands to set the absolute path of the FTLC checkout's `build` directory. The build uses upstream's stage 1 without its optional precompiled runtime cache. No compiler binaries or credentials enter the web bundle.

The reference run used Debian GCC 14.2.0. The local stage 1 digest was `a9c159ae50e83992963576b61614d1ff7f4107b8fc55fff44f5cf03d7f7b04e9`. The cross compiler digest was `7143af3f78689db83b3c552fed0529573c4bcf4a6b9d75fd38eb9327b5e6ec6a`. Tool paths and host versions may affect binaries. The primary equivalence check compares each committed snapshot byte.

- `make -C engine all` produces `build/garden` and `build/garden.wasm` inside this directory.
- `test` runs the native test suite, records the fixture, replays it with choices disabled, checks Node Wasm parity and evaluates the matched controls. It writes `build/evidence.json` and the complete `build/trials.csv` for comparison with [the recorded results](evidence.json). The test coordinator also checks duplicate shards, conflicting writes and incomplete groups locally.
- `gcc` repeats native tests under undefined behavior sanitization as an independent diagnostic.
- `make -C engine endurance` runs a separate native sweep with seeds 42–113 and all three surveyed sites. Each of 216 tours simulates five minutes. The test checks that each resident visits all rooms, returns to the yard at least five times and re-enters, with periodic save restores and collision checks.
- `stress` compares 256 uninterrupted Wasm runs against repeated save and restore at the same motor steps, including all 8 flag combinations. The recorded run matched after 8,732 restores. This checks the C state only.
- After installing the root npm dependencies, `node tests/browser-parity.mjs` repeats the replay in Chromium. Set `CHROMIUM` to its executable path if needed. Presentation rates here are simulated schedules.

## Reading the replay

The fixture starts with seed 42 and flags 0. It has 3,000 pairs of little-endian 32-bit words. The first is the ordered intent, consumed before that motor step. Value 6 denotes a visit transition followed by a zero intent. The second records autonomous choices, the tool score and selection, witness and contact outcomes, phase, ownership and event bits. The layout is documented above `idle_step` in [garden.c](garden.c). The CLI records live decisions once and discards the running garden before replay. The replay path takes the recorded choices instead of running either chooser. It reconstructs motor movement, timestamps, contact timing and ownership checks deterministically. A wrong committed event stops replay.

Motor substeps run at 60 Hz. Every third substep commits one world tick and every fifth commit permits a new decision. The narrow input and view interface lives in [api.h](api.h). Coordinates are signed millimeters. Random draws are keyed by seed, independent stream and counter with unsigned 32-bit wrap. The clock stops at 1,073,741,823 commits to leave timer arithmetic in range. A schema migration will be needed before that point.

`build/native.bin` contains ten snapshot images, one per hundred world ticks. The comparison reports the first differing payload field, falling back to the checksum field if only that differs. Run `engine/build/garden field 40` from the repository root to see an example field lookup.

The current reactor size, WASI imports and memory pages appear in `build/evidence.json`. [host.mjs](host.mjs) permits four host functions to handle startup. FTLC queries preopened descriptors, checks arguments and environment strings, then requests entropy. The host supplies no files, descriptors, arguments or environment. Simulation uses its own seeded draws. Unexpected host calls throw. The baseline replay checks that the reactor makes no further host calls and uses no additional pages.

## Portable resident schema 1

All integer and IEEE 754 binary32 values use little-endian byte order. [wire.c](wire.c) writes every typed field explicitly. No compiler struct layout is serialized.

| Bytes, inclusive | Meaning |
| --- | --- |
| 0–15 | GRES, version 1, length 65,536 and FNV-1a over bytes 16 through 65,535, each field four bytes |
| 16–243 | 64-bit identity, 9 model shape bytes, 6 socket IDs, one zero byte, 24 signed 32-bit morphology values in thousandths, the ordered resident fields from [internal.h](internal.h) |
| 244–255 | Optional BOND tag, extension version 1 and word count 68 |
| 256–527 | Optional perspective, counters, in-flight state and eight five-word memories |
| 528–1,551 | 32 relationships of one exact 64-bit ID and six binary32 values for trust, fear, familiarity, gift response, synergy and last seen seconds |
| 1,552–5,647 | 4,032 signed byte adapter deltas and 16 positive binary32 scales |
| 5,648–54,799 | Reserved utility weight bytes |
| 54,800–58,895 | Reserved skill latents |
| 58,896–65,535 | 166 recent 40-byte action records. Oldest overwritten on wrap |

V1 reserves six fixed keeper slots, one peer and empty slots. No active relationship is evicted. The two identity recipes fix socket IDs for ears, crest, mantle, arms, legs and tail. The 24 morphology inputs cover roundness, maturity, settled fan and hood, two recent practice axes, six socket weights, leg retraction, clearance, torso, shoulder, wing, crest, tail, translucency, trunk, arm reach, grip and mantle spread. The original maturity value remains the base of each recipe. The renderer can derive growth from project counts and the settled mantle field. Project affinity can change without replacing the settled style.

The selected rank-four adapter fixture covers widths 72, 200, 160, 98 and 20. Four pairs of low-rank matrices require 4 × (272 + 360 + 258 + 118) = 4,032 bytes, with one scale per layer per rank. The 72 inputs reserve 68 active values and four padding values. The 20 outputs include 18 joint channels. This is a footprint and persistence test. Weights are dormant and there is no tensor inference or learning update.

## Companion growth

`bond.c` advances one shared interaction and two independent appraisals. Start at a quiet ordinary bend with input 68. Input 69 schedules departure. Inputs 70–78 and 80–88 nominate Pip and Brin respectively for sharing, chasing, resting, nuzzling, teaching, sparring, leaping together, repairing and making space. Input 89 delegates the next bid. Arrival and settling accept one pending bid. The reply is separate from the suggestion. The two motors return to their parked bank positions when they part.

The worker publishes 592 words only for an initialized pair. Words 449–463 encode active state, phase, age, duration, bid, initiator, reply, initialization, reason, pending input, available actions, winner, crew bonus and each resident’s preference. Each 64-word resident projection starts at 464 or 528. Offsets 0–4 hold pose and motion, 5–8 the four directed measures, 9–23 accumulated history and initiative, 24–63 the eight most recent memories in reverse chronological order.

Each GRES retains the existing 65,536-byte footprint. Reserved bytes stay zero until the first meeting. Earlier readers can reject a populated extension. The optional v1 payload uses 68 signed 32-bit words ordered by `BOND_FIELDS`. The companion slot mirrors trust, strain, accumulated familiarity, an outstanding gift, joy and last time in seconds. Respect remains in the extension. Each five-word encounter stores the kind at bits 0–3, initiator at 4, reply at 5–7, reason at 8–11 and winner at 12–13 of word 0. The next words hold world tick, visit, four 7-bit impression changes biased by 64 and newly earned habit bits. Resident validation precedes the paired timeline and stage checks. No save format, sensor or stimulus changes when this feature stays dormant.

`make -C engine test` includes behavioral contrasts, 1,000 autonomous encounters, malformed imports and native/Wasm replay. Run `node tests/bond-touch.mjs` against a local build on port 4173 for four viewport sizes, shared food, chase, teaching, rest, a paired leap and offline recovery. `node tests/lighting-pairs.mjs OLD_SOURCE` compares the previous and current renderer with the same reactor and matched motor states. `PLATES=test-results/habits node tests/fidelity.mjs --quick --habits` isolates the material progression with staged habit masks.

## Garden snapshots

The 131,584-byte base starts with a 512-byte envelope, then Pip and Brin in that order. Its header holds GRDN, world schema, total byte length and FNV-1a over all bytes from offset 16 onward. Policy, motor model, basis and material version IDs occupy bytes 16 through 31. The original 35 ordered world fields fill bytes 32–171. Bytes 172–479 carry progression and farm walks. Bytes 480–511 carry trail state. Ownership, the witnessed contact and outcome, bend, choice and milestone IDs are independent of the resident's rolling record. The local browser journal separately stores parent revision, operation ID, command trace and the prior complete generation.

A world with no stored physical state keeps this exact schema 1 encoding. Schema 2 appends a 512-byte PHYS block after Brin for a total of 132,096 bytes. Schema 3 appends a further 512-byte HAND block after PHYS for a total of 132,608 bytes. The resident layout, version and offsets stay unchanged. Old readers reject larger packets. The decoder clears absent layers on every import, so loading and immediately re-exporting an old world preserves every byte, even in a process that previously loaded a newer world. Entering an active scene can initialize a new layer at the next motor step. A replay can contain checkpoints of different schemas and lengths. Each checkpoint's little-endian length at offset 8 determines where the next begins.

| Bytes, inclusive | Schema 2 extension |
| --- | --- |
| 131,584–131,595 | PHYS, block version 1 and word count 125, four bytes each |
| 131,596–131,719 | Furnished flag and three den bodies |
| 131,720–131,791 | Two nine-word resident play states |
| 131,792–132,055 | Two farm records, each with a validity flag, cell coordinates and three bodies |
| 132,056–132,095 | One ball during a creek play session |

[physics.h](physics.h) defines the exact word order. A body stores centre XYZ in millimetres, velocity XYZ in millimetres per second, three rolling angles in milliradians and a rest counter, all as 32-bit integers. Pending impulses enter through the ordered input journal. Render interpolation, shadow placement and camera state stay out of the snapshot.

| Bytes, inclusive | Schema 3 extension |
| --- | --- |
| 132,096–132,107 | HAND, block version 1 and word count 100, four bytes each |
| 132,108–132,123 | Ready flag, destination, door and crossing count |
| 132,124–132,339 | Six compound bodies, nine words each |
| 132,340–132,507 | Two resident control states, 21 words each |
| 132,508–132,607 | Reserved zero bytes |

[handling.h](handling.h) defines the HAND word order. A compound stores its kind, base centre, linear velocity, yaw and angular velocity. The resident state includes support, grasp ownership, movement targets, timing, effort and cumulative interaction counts. The renderer receives only the fields it needs to reconstruct poses.

Schema 4 retains both blocks above and appends ATLS. The length is 133,120 bytes plus 540 per recorded site, up to 4,096 sites and 2,344,960 bytes. Unvisited cells take no space. The den can have zero sites. If a farm is visited first, inactive den bodies and controllers remain zero. A legacy snapshot keeps its original schema until a physical step initializes the corresponding new layer.

| Bytes, inclusive | Schema 4 extension |
| --- | --- |
| 132,608–132,623 | ATLS, block version 1, stride of 135 words and site count, four bytes each |
| 132,624–132,627 | Active site index, 1-based or zero if inactive |
| 132,628–132,795 | Two 21-word resident control states for travel and farm visits |
| 132,796–132,939 | Six den and deck orientations in HAND order, six words each |
| 132,940–132,943 | Practice mode, 0 off, 1 active, 2 draining |
| 132,944–133,047 | Pip and Brin, 13 words each in MOVE_FIELDS order |
| 133,048–133,119 | Reserved zero bytes |
| 133,120 onward | One record per site, in allocation order |

Each record begins with a road flag, two pairs of survey coordinates and a live slot mask. Nine object IDs follow. Next come three ten-word spheres and six 15-word compounds. Each compound appends the six orientation words to its original nine HAND words. A trail uses ordered endpoints so both directions reference the same record. [wire.c](wire.c) writes every field as an explicit little-endian word, independently of native struct layout.

The orientation words store a unit quaternion in XYZW order scaled by 1,000,000 and angular velocities about X and Z in milliradians per second. The original spin word supplies the Y component. A zero quaternion denotes an upright body at its stored yaw, preserving schema 3 saves without synthesizing a rotation at import.

The decoder validates lengths, versions, checksums, dimensions, exact IDs, ranges and event consistency in staging. Only a successful import replaces the current instance. Checksums detect accidental damage. They do not authenticate a client save.

Run `node tests/atlas-capacity.mjs` from the repository root to fill a new garden with real survey lots, test the capacity boundary and measure a full restore. To check a previous release, keep its matching `dist` and `engine/build` directories, then run `node tests/migration.mjs OLD_DIST OLD_ENGINE_BUILD` after the current web build. This replays the archived fixtures on the old reactor, checks immediate byte-for-byte round trips on the new one and restores the first motor step after each import.

## What Brin remembers

The first opportunity is authored. Pip fetches a reed after a recall window, claims it on arrival and reaches toward the bend. The pod reaches the reed by advancing through the contact plane. Success depends on the seeded grip error and a fixed tolerance. Brin can witness only while watching through a clear sight line within range and inside its gaze cone. Both contact and outcome must be seen. A witness earns no project completion. At a new visit the original object is absent and the sole reachable candidate is a different reed. This slice does not implement a multi-prop search.

| Matched fixture, seed 42 | Clear view | Screened |
| --- | --- | --- |
| Tick 128, contact | Seen | Hidden |
| Tick 152, outcome | Episode 152, no completion for Brin | No episode or completion for Brin |
| Tick 300, restored visit | Reed 2, reed 1 absent | Reed 2, reed 1 absent |
| Tick 350, decision | Tool 60 vs forage 50 | Tool 18 vs forage 50 |
| Tick 416, attempt | Yes | No |
| Tick 482, successful brace | Yes | No |

The study uses seeds 0 through 199 with five arms per seed. It restores after 15 active seconds, matches current, poses, hunger, fatigue and trust, then observes 60 active seconds without player input. The executable asserts equal hunger and fatigue at the decision. A recorded bend contributes an authored 42-point bonus to seeded tool curiosity. The competitor is a hunger-dependent forage score. Motor error has its own stream.

| Arm | Attempts / 200 | Successes / 200 |
| --- | ---: | ---: |
| Visible | 183 | 141 |
| Screened | 39 | 25 |
| No demonstration | 39 | 25 |
| Visible, memory disabled | 39 | 25 |
| Screened, memory disabled | 39 | 25 |

Visible minus screened was +72 percentage points. A 10,000-resample percentile bootstrap over matched seeds gave a 95% interval of +65.5 to +78 points. Disabling memory gave 0 points, with both bounds 0. These are results for an explicitly programmed association. They test that the experimental controls work. A learned policy, held-out environments, multi-prop and reachability tests, welfare runs, and independent observer judgments are still outstanding.

## Travel, care and progression

[progress.c](progress.c) owns activity timing, transfers, prices, growth and both types of course. [api.h](api.h) defines numeric inputs and published fields. These match the same 60/20/4 Hz reactor and event journal as the reed experiment.

The progress extension uses the original snapshot's reserved space. All 77 words are little-endian and appear in the order of `PROGRESS_FIELDS` in [internal.h](internal.h). The first word is the extension version. An all-zero extension denotes an original visit, including those saved partway through a brace. Its inventory is derived on read and written when the first new action is accepted. Version 1 records location, the selected resident, inventory, stage wins, decorations, both residents' projects and XP, course state, in-flight actions and their tick origins. The two resident records keep their exact sizes. A legacy reader will reject a nonzero extension. Export before changing to an earlier release.

The home reed stops moving while the pair is away. Global ticks continue and the home elapsed counter excludes those visits. A player can leave an unfinished course without collecting rewards. The game locks travel during an active reed sequence or short craft task. Reopening a partial task resumes its original deadline. Rewards, costs and the clearing of the pending task happen in a single commit.

### Farmhouse and den

[den.c](den.c) owns the approach, door, move and return. No camera or renderer input advances a timed phase. Every accepted transition sets CHANGE, which the worker journals before publishing to the page. A held shot keeps ticking until the next gesture. Fields 115–119 give phase, age in 20 Hz ticks, persistent claim, availability from the creek and duration in ticks (zero while waiting).

| Phase | Transition |
| --- | --- |
| 0, Reed Bend | Find house (49) starts the approach when the creek is free or settled and no task is pending |
| 1, approaching | After 180 ticks, wait at the porch |
| 2, on porch | Open door (50) starts the hinge swing |
| 3, opening | After 46 ticks, hold the door open |
| 4, open | Move in (51) starts entry |
| 5, entering | After 138 ticks, mark the house claimed |
| 6, inside | Pet Pip (3) or Brin (4) with the usual individual cooldown, or leave (52) |
| 7, leaving | After 90 ticks, resume the creek with the claim intact |

Return to bend (53) cancels phases 1–5. Cancellation preserves any earlier claim. The mode remains GARDEN. While inside or travelling to the door, the seed, reed, active creek time, resident world positions, needs and regrowth stay fixed. This also pauses the no-demonstration control's 180-tick visit timer. The global clock continues and each resident can pursue or watch physical objects in the den. A saved den scene suppresses automatic advancement to visit two. Replay words encode both den poses in bits 0–9 and the phase in bits 10–12 during den phases 1–7, when there is no tool choice.

Bytes 364–375 store three little-endian words for den phase, the tick at the start of the phase and whether the house was ever claimed. Earlier releases wrote these bytes as zeroes. They load at the creek or their existing destination with no claim. A reader predating the den rejects nonzero values in its old padding. The den state belongs to the garden, and neither resident file grows.

### Autonomous farm walks

Start walk (54) accepts the same quiet-creek conditions as finding the den. Each start chooses the next of three surveyed farms, with no charge to inventory. End walk (55) immediately returns the pair to the creek. The den claim, existing expedition, creek positions, elapsed creek time, regrowth, and needs remain intact. Walk controls accept end, follow and retrace. The clock still commits at 20 Hz. Neither travel through the building nor the door depends on a camera.

[walk.c](walk.c) assigns goals separately, favouring unexplored rooms and deferring to a peer using a narrow opening. Distinct walking speeds, acceleration, braking and pauses produce different trajectories. The policy is deterministic. A line test handles clear ground and a bounded breadth-first search finds an alternate waypoint around obstacles or the other walker. The search grid uses 150 mm spacing. Contact resolution tests actual integer positions against the surveyed walls and furnishings. The door reserves its swing until the leaf is open. The two discs retain 930 mm centre separation. Use `node tools/footprints.mjs --check` from the repository root to compare [plots.h](plots.h) with the three generated plans.

| World field | Meaning |
| --- | --- |
| 120 | 0 inactive, 1–3 original surveys, 4 coordinate-based walk |
| 121–124 | Pip X, Z and Brin X, Z in local millimetres. Positive Z faces the yard at a house. During travel the axes align to the world relative to the departure cell centre |
| 125 | Door opening, from 0 to 1,000 |
| 126–127 | Pip and Brin goals. 1 entering, 2 main room, 3 west, 4 east, 5 looking around, 6 dozing, 7 leaving, 8 yard, 9 gathering, 10 travelling |
| 128–131 | Pip X, Z and Brin X, Z velocity in millimetres per tick |
| 132–133 | Each resident's remembered rooms at this site. Main, west and east use bits 0, 1 and 2 |
| 134–135 | Ordinary walk starts and elapsed ticks on the current walk |
| 136 | 0 ordinary, 1 explore and continue, 2 gather, 3 travel, 4 stay, 5 stop on arrival, 6 gather for return |
| 137–140 | Current and destination 32 m cell indices (i, j) |
| 141–143 | Number of subsequent farm arrivals, rounded up metres left on this segment, previous farm available |

Follow trail (56) moves an ordinary visit or a stopped visit to gathering. During travel it toggles whether to stop on arrival. While exploring it cancels automatic departure. Retrace (57) is available during a stay or exploration with a prior farm. For a direct start both indices must fit –16384 through 16383. Pack the input as `0x40000000 | ((i+16384)<<15) | (j+16384)`. Native FTLC rejects non-house addresses before starting a walk.

[The survey](survey.c) uses land seed 42 independently of the trial seed. [The planner](trail.c) applies deterministic A* search on a metre lattice with grade costs, padded obstructions and a blocked creek corridor. It pulls clear sections taut and quantizes vertices to millimetres. Scratch space has fixed capacity and can be discarded on restore. When travelling, each walker’s target X stores the committed distance along the polyline. The renderer rebases around each departure cell, transfers the camera between frames, and samples its own ground height. A route failure during departure reverts to a stay. If the last possible leg ends at a roadside waypoint with no continuation, the pair return to the creek.

Snapshot bytes 376–387 store the start counter and two persistent site memories. Bytes 388–479 store the site, elapsed time, door aperture, and each resident's position, velocity, goal, destination, pause, current circuit memory and blocked time. Leaving clears these transient fields. Older snapshots supply all zeroes for the new data. Before the physics check is mixed in, the walk sets bit 19 of the replay word. Bits 0–7 hold two four-bit goals. On the original three walks bits 8–9 carry the site and bits 10–14 the door opening divided by 40. For a coordinate walk bits 8–10 carry the phase and bits 11–18 carry an address check. The last eight words in bytes 480–511 hold the two addresses, phase, arrival count, current room bits and previous offset with room bits. Live and replay runs recompute the movement and choices and check the recorded word at every motor step.

### Physical objects

[Atlas](atlas.c) keys a farm by its signed survey indices, including aliases from the three original walks. A road uses both endpoints with the larger J first. Its bodies stay relative to that first origin on the return trip. Only one area advances at a time. The pair see an approach along the current heading, evaluate speed and landing height, grasp reachable small objects through clear space and apply forces to furniture. Trajectory and wayfinding remain deterministic. When a load crosses a boundary its ID, rotation and velocity follow it into a vacant compatible slot. A blocked transfer releases it on the previous side. An abandoned area has no wall-clock catch-up.

At capacity, attempting a new visit emits ATLAS_FULL (64) and ends the walk without overwriting any site. The [catalogue](../world/README.md) creates initial placements in previously unseen yards. Never remove a released catalogue identity required by an existing save.

Field 208 is 1 for the den, 2 for farm and road handling. In field mode the 3 ball slots use impulse group 2. Compound slots 4–6 and 7–9 use groups 0 and 5 respectively. The active mask at field 326 determines which slots exist. Always check the stable identity when dispatching touches across a change in area. The camera shows the current local height relative to the terrain. Terrain gradients are a visual approximation. The rigid bodies integrate against a common local contact plane.

[physics.c](physics.c) assigns each active room a set of moving spheres and uses [dynamics.c](dynamics.c) to resolve contacts at the 60 Hz motor clock. A thumb impulse encodes `0x20000000 | (scene << 26) | (id << 24) | (lift << 18) | ((z+256) << 9) | (x+256)`. The native engine checks the scene, object index and action availability. X and Z range from −256 to 255, with lift from 0 to 63. The solver limits the resulting velocity. The replay word mixes seven bits of a body-state check into bits 13–19 using XOR. The full checkpoint comparison still covers every field.

When handling is active, `0x30000001` and `0x30000002` ask both residents to travel out to the deck or back into the den. The door value runs from 0 to 60, with the sill open at 40. The room and deck share one floor coordinate system and one catalogue. Handles 1–3 identify the original spheres, 4–6 the indoor stool, bench and forked stick, and 7–9 their deck counterparts. Handle 0 means no held object or target. Support uses compound indices 1–6. Impulses address the spheres by scene 1, indoor compounds by scene 0 and deck compounds by scene 5, each with a slot from 0 to 2. An object's address stays fixed when it moves across the doorway.

Before a resident earns XP or enters practice, the worker sends 144 integers when no objects are active, 208 for the original object layer and 336 for a scene with active handling. With training enabled or earned XP the worker sends 448 integers. Slots 0–143 retain their original meanings. A state can retain an inactive room on disk without sending its bodies to the renderer.

| World field | Meaning |
| --- | --- |
| 144 | Active scene from `garden_get`. Zero when absent, 1 for the den, 2 for a farm and 3 for the creek |
| 145–174 | Up to three ten-word body states in wire order |
| 175–192 | Den playmates, nine words each for X, Z, VX, VZ, focus, delay, effort, reach and hit count |
| 193–195 | Radii in millimetres |
| 196–207 | Reserved |
| 208–211 | Active handling, destination, door and crossing count |
| 212–265 | Six compound body poses in wire order |
| 266–287 | Two 11-word resident poses, each holding height, vertical velocity, support, held object, task, target X and Z, grips, placements, pushes and launches |
| 288–289 | Current control target for Pip and Brin |
| 290–325 | Six orientations in ATLS order |
| 326 | Active object mask, one bit per slot |
| 327–335 | Stable object IDs in sphere then compound order |

### Power moves

The player and the autonomous controller share [moves.c](moves.c). Practice is opt-in. Intent 67 starts a farm walk and enables practice in one step. Use 58 in an existing walk or occupied den and 59 to end practice. Pip uses 60 for jump, 61 for sweep and 62 for dive. Brin uses 64, 65 and 66. Each intent is consumed once. The first jump starts a planted windup. A second tap may be buffered during windup, then fired after 14 airborne motor steps. A dive can be buffered from either arc. No airborne input adds a third jump. A supported landing, the lintel solver and a moving object can all change the outcome. Leaving practice lets the action finish. Leaving the site discards the local action and retains any earned recovery time.

A sweep samples a chain of short cylinders around the initial heading. A dive tests a shallow landing disc. The engine checks wall visibility, slot presence, grip, object geometry and whether that slot has already been hit. Actual impulses depend on mass, height, level and the resident. Gravity and the common contact solver resolve support, rebound and rotation. The controllers favour different moves near loose objects. Their choices remain deterministic. There is no learned policy update.

[practice.c](practice.c) derives XP from completed leaps, doubles, sweeps and dives worth 1, 2, 1 and 3 respectively. Only the final action in a chain pays. Contacts and support add up to 3 bonus points. Agility, craft and stamina contribute their existing totals once. Level floors are 0, 2, 6, 14, 26, 44, 70, 106, 154 and 220. Level 2 opens the second impulse, level 3 opens the dive. Later levels improve lift, force and cooldown. A point is never awarded merely for pressing a key. Both resident records persist independently. Bytes 208–243 of each 65,536-byte resident hold the four counts, bonus XP, latest credit, latest move, tick and substep. Old zero-filled records import directly. Earlier clients can reject saves containing the new fields. Keep a backup when testing an older build.

Use `garden_get(448)` to detect the extended frame. The following offsets are relative to 336 for Pip or 392 for Brin.

| Offsets | Fields |
|---|---|
| 0–3 | Kind, stage, stage fraction in thousandths, currently available bit mask |
| 4–7 | Cooldown in 60 Hz steps, contacts, autonomous flag, queued kind |
| 8–13 | Live practice, level, total XP, level floor, next floor or 0, unlocked mask |
| 14–19 | Four counts, base move XP, bonus plus life XP |
| 20–25 | Latest credit, age in steps, latest kind, draining flag, contact bonus, life XP |
| 30–31 | Strike heading X and Z in thousandths |
| 32–55 | Derived articulation sample in [pose.h](pose.h) order, milliradians and thousandths |

Kinds 1–4 correspond to bits 1, 2, 4 and 8. Stages are rest, windup, active and recovery. [pose.c](pose.c) evaluates each resident once per sampled state. The renderer maps the 24 controls to the 26-joint rig including the jaw, crest, segmented tail and toes. Skinning, the lens, grit and optional impact sounds are presentation only. Pose state is regenerated on load. The dormant learned adapter retains its old shape.

For an isolated check run the following from the repository root.

```sh
make -C engine build/garden.wasm build/move-test build/practice-parity
engine/build/move-test --stress
(cd engine && node moves-parity.mjs)
node tests/pose.mjs
node tests/motion-study.mjs
```

The paired study holds seed, starting site and duration fixed. It compares ordinary walking, autonomous practice and assisted practice across four seeds. It reports host Wasm batch times including readback. Measure GPU time and frame delivery on target hardware separately. `tests/power-touch.mjs` exercises the installed game on a local server with Chromium touch events.

### Costs and rewards

Start with 5 fruit, 3 reeds, 2 glow, 2 fiber and 4 shells. Each type of inventory, skill or activity count is limited to 999. At Reed Bend, rushes supply one reed per 20 active seconds until there are 12. After the first crossing win, the seed bed also supplies one fiber on each such tick up to 12. These limits never reduce existing stock.

| Action | Active seconds | Requirement | Completion |
| --- | ---: | --- | --- |
| Feed | 3 | 1 fruit and hunger ≥300 | Spend 1 fruit, reduce hunger by 500, gain 1 stamina XP |
| Play | 5 | Any garden | 2 agility XP |
| Rest | 6 | Any garden | 2 stamina XP and fatigue recovery |
| Pick | 4 | Honey Orchard | 3 fruit, 1 reed, 1 agility XP |
| Gather light | 5 | Lantern Shoals | 2 glow, 1 reed, 1 shell, 2 agility XP and one light project |
| Weave shelter | 5 | Moonwood and 1 reed | Spend 1 reed, gain 2 fiber, 1 shell, 2 craft XP and one shelter project |

A full resident can refuse food without losing a portion or changing trust. Each completed task credits only its selected resident. Tap repeats during a pending task cannot create new credits. Completion twelve fixes the mantle. Nine or more light projects settle a fan, nine or more shelter projects a hood, and all other splits a mixed mantle. Later projects add skills and practice without changing that choice. The resident's original reed-brace history stays separate.

The market exchanges one glow plus one fiber for three shells, or two shells for three fruit. Flower garlands cost three shells, wind chimes five and floating lanterns eight. The permanent purchase mask prevents repeat charges.

### Habitat stamps and rituals

Each habitat holds three stamps. The nine-bit mask in field 114 occupies bytes 360–363 of the garden snapshot. A first find gives one shell and one skill point to the selected resident. The engine accepts it only in the matching habitat and outside any pending task. A duplicate input or restored stamp cannot pay twice.

| Habitat | Find inputs | Skill | Home ritual |
| --- | --- | --- | --- |
| Honey Orchard | 37–39 | Agility | 46, Windmill dance |
| Lantern Shoals | 40–42 | Stamina | 47, Bubble parade |
| Moonwood | 43–45 | Craft | 48, Star show |

Collect all three in a habitat to unlock that ritual at a quiet Reed Bend. Pip and Brin perform it together for six active seconds. Repeating it costs nothing and grants no extra XP, inventory or trust. Normal home regrowth continues. The stamp mask, active ritual and starting tick survive interruption.

### Basket Run

A run lasts 24 active seconds. Each pickup needs a fresh lane selection, even if the next item is in the same lane. Pickups 0 through 8 reach the basket on ticks 60 + 45 × index. The lane is (2 × index + tier + floor(index / 3)) modulo 3. The item is (index + tier) modulo 4 in fruit, reed, glow and fiber order. Tier starts at zero. Each lane center is 1,000 units from its neighbor. At the passing tick an armed basket within 410 units of the center collects one item. The basket holds three. Empty trips still earn a reed, and every finished trip gives the selected resident 1 agility XP.

| Stage | Speed per tick | Catches needed | Winner's shells |
| --- | ---: | ---: | ---: |
| 1 | 100 | 2 | 2 |
| 2 | 80 | 2 | 3 |
| 3 | 60 | 3 | 4 |

### Crossing

The two residents face gates at active seconds 6, 12 and 18. The course finishes at 21 seconds. Team strength equals both residents' total skill XP plus three per successful reed brace. A single attention call can add six at all remaining gates. During the final 15 ticks before a gate the pair defers the call, spending it without a bonus. No input steers a resident directly. The first blocked gate ends progress.

| Stage | Gate requirements | Winner's shells |
| --- | --- | ---: |
| 1 | 0, 0, 6 | 3 |
| 2 | 8, 12, 16 | 5 |
| 3 | 18, 24, 30 | 7 |

A completed run always grants Pip 1 craft XP and Brin 1 agility XP, including near misses. Victory adds one fiber, the stage's shells and permanent access to the seed bed. Both course types unlock the next stage on victory.

### Verification

`make -C engine test gcc` exercises the extra native [journey fixtures](journey.c) on FTLC and GCC. Tests cover reloading partway through activities, rejecting damaged progress, retaining a refused meal, notifying a blocked gate, preserving purchases, unlocking tiers, repeated lane selection, seed-bed regrowth and the 8-to-4 versus 9-to-3 boundary. The native 5,400-step journey crosses all three habitats, a basket run, a crossing and both reed visits. Wasm on Node matches all 18 complete five-second checkpoints both during live choices and with recorded decisions. Each run restores state 74 times. The ten original native checkpoints are required to retain their original combined SHA-256 value, including when the new progression tests run.

After `make -C engine test` and the root npm install, run `node engine/browser-journey.mjs`. The [Chromium run](journey-browser.json) repeated the extended journey in live and recorded modes. At all 18 checkpoints per run it transferred the entire garden into a fresh Wasm reactor and verified the exact bytes again, for 36 successful fresh-instance restores. A further browser check collects all nine stamps, rejects duplicate rewards and restores each shared ritual halfway through. These checks isolate reactor portability from IndexedDB and renderer behavior.

The 2,700-step den fixture samples 9 more five-second checkpoints in both live and recorded mode. Node Wasm restores 25 times per run. Chromium copies each checkpoint to a fresh instance for 18 additional restores. The native suite exercises departures, all five cancellation windows, malformed phase and timestamp rejection, interrupted greetings, a paused experiment and a return with memory and claim intact.

The walk fixture covers 9,300 motor steps, three farm visits and a return to the first farm. Node Wasm restores 74 times per run. Chromium checks all 31 snapshots against native FTLC twice, with 62 fresh reactor restores. Native regression checks cover 30 tours. Six of these run for five simulated minutes each, requiring both residents to exit to the yard at least five times. They include two seeds where earlier builds could block each other during a simultaneous exit.

These checks cover the implemented rules. They do not verify all social scenarios. There are still two residents. A nonparticipant harvesting at a seed bed, an independently navigable model of a missed gate, fostering, molt and remote guests remain outside this build.


The trail fixture covers 7,200 motor steps. Node Wasm performs 50 restores per run. Chromium checks all 24 snapshots in live and recorded modes. `make -C engine test` also runs 15 targeted multi-farm trips through congested doors, tight departures, roadside waypoints and restored saves. Run `engine/build/trek-test 500 4` from the repository root to try 2,000 arrivals. Use `SURVEY_EXTENDED=1 node --test tests/survey-match.mjs` for the larger geography comparison.


## County index

`garden_farm(county, number)` maps 1–1,000 and 1–4,096 to an existing signed-positive survey intent. Invalid input returns zero. Each county occupies 768 by 768 survey cells. Each 96 by 96 section uses a seeded offset and a full-cycle stride of 3,571. The first 64 accepted houses are numbered in traversal order. The page cache is derived state outside the save. Querying the map never advances either resident or the clock.

`garden_address(-1)` gives the number of occupied journal records. A nonnegative index returns a farm address or zero for a road or unknown record. `garden_card(address)` returns the first authored slot at a site or zero. The sorted table allows binary search by cell. Only first visits seed those objects.

Run `make -C engine build/census` and `engine/build/census --all` to verify the entire index against the native survey. The county bounds are disjoint and the verifier tracks all occupied cells inside a county with a bitmap. The full trace is `ad313899`. The default test and `node tests/census.mjs` share a 1,000-county reference trace of `845423f6`. The Wasm test also visits every published county property and verifies save identity. A survey change that renumbers parcels must be treated as a versioned migration.

After building the browser, `node tests/district-budget.mjs` measures the near and far farm geometry on all featured properties. `node tests/lamplight.mjs` and `node tests/skylight-render.mjs` exercise real WebGL render paths including clock changes, shading and cache invalidation. With the local server running, `node tests/counties.mjs` exercises touch selection, the final valid address and offline return.

## Working farms

`garden_stead(i,j)` assigns a trade from signed cell coordinates with unsigned 32-bit arithmetic. It is independent of district colours and the simulation clock. The build embeds one digit per county for the Farm 2 guide. `engine/build/census --work` emits the native input to the edition generator.

Slots 4–6 and 7–9 are two groups of three. A kind code now selects one of twelve compound profiles. In order these are stool, bench, fork, crate, trunk, broom, tub, sawhorse, mallet, bale, desk and rolling pin. Within each triple the last shape is portable. Compound hulls approximate the rounded pieces. The tub has a separate base and eight walls. The new shapes check the floor contact hull before sleeping. Geometry accents such as hardware do not each add a collider.

The 540-byte patch layout is unchanged. First visits seed authored poses. Neighbours in published yards and the starting district retain traditional forms. Other sites and road segments mix the six tool sets with traditional furniture by a stable hash. Save validation allows existing forms, checks procedural tools against their origin, and looks up an authored ID through a sorted secondary index. Retain every released ID and kind to keep saves readable. Old builds cannot interpret the new kinds.

Run these from the repository root after building.

```sh
make -C engine test
engine/build/crafts-test --stress
node tests/work-objects.mjs
node tests/work-objects.mjs --observe
node tests/stead-budget.mjs
node tests/heirlooms.mjs
```

The parity test checks 2,000 travel commands and 1,800 active steps plus seven save comparisons. The stress test throws objects at 1,000 sites. The observation run uses unmodified controllers with one address input per start, logs per-object contact counts, and checks snapshots every 30 seconds. These are deterministic observations. They provide no evidence of learning. With the local server running, `BASE_URL=http://127.0.0.1:4173 node tests/working-farms.mjs` checks the offline touch guide and the three identities on a return visit.

### Mercy Switch

[market.c](market.c) clears daily shipments, cash trades between stalls, weather-dependent demand and supply, relief shortages, signal fuel, credit and collection in native FTLC. Time advances on the same committed ticks as the garden. A day is 6,000 ticks. The client starts the clock on the first counter or settled farm visit, or after 25 active seconds at a quiet bend. The worker serializes orders with active motor steps, requires the current quote serial and acknowledges after IndexedDB commits. Hiding the document freezes the clock. No trader state lives in a DOM control.

| Motor word | Meaning |
|---|---|
| 90 | Initialize the market once at a quiet bend or farm |
| 91, 92 | Sleep to dawn, abandon the current haul |
| 93–95 | Offer a fruit to Ada, Orris or Moth at the counter |
| 130–137 | Buy (130–133) or sell (134–137) one fruit, reed, oil or fiber at a settled farm |
| 100–129 | 100 + 10 × stall + 5 × courier + action. Actions in order are buy, sell, service, haul and special |
| Survey address | The same native farm address used for other travel. Pickup requires the courier's main-room memory at that site |

Schema 5 adds a 512-byte MRCY record after ATLS and before the first 540-byte site. The base length is 133,632 bytes, with a maximum of 2,345,472. The resident envelopes stay intact. The explicit little-endian codec validates bounds, material and cash conservation, assignments and site references. Readers restore schemas 1–4 without activating the market. Fields 592–618 publish county state, 620–655 hold the three stalls, 656–685 give prices and refusal reasons, and 686–717 carry the eight most recent entries.

Run `make -C engine test` to compare [native fixtures](market-test.c) with [the Wasm build](market-parity.mjs). Run `node tests/switch-touch.mjs` against the local server for the continuous 3D trip, including offline recovery at the destination. The [one-service clock](../deploy/SERVER.md) is independent and optional.


### Trading on the survey

[caravan.c](caravan.c) owns three agents and a 40 × 25 grid of 1,000 county stores. The 4,096 indexed farm addresses per county share a store. The 4,096-site physical patch limit applies independently. Each dawn, each county grows its specialty, consumes staples and updates drought, hunger and cash. One of four sets of disjoint edges clears against actual stock, space and purchasing power. Every horizontal or vertical edge opens once in four days, with no wraparound. A county can run out of money. Production, household consumption, relief and external rail shipments make this an open economy.

At a counter each traveller compares eight distant offers, six nearby ones, the last settled county and up to three personal memories. Hunger, fatigue, weather, risk, inventories and distance affect choices. The agent takes a purse and stock away from the stall, checks prices and availability again on arrival and brings the proceeds and remaining cargo back. Failed offers lower confidence. Relief can consume cargo. Sleep advances to the earliest pending transition across all three agents in stable order. No clock runs while hidden. The body renderer derives the pose from the same phase, age and surveyed address whether followed or encountered at a farm. Camera cuts compress long journeys. There is no server or trained policy in this loop.

Schema 6 adds a 9,216-byte ROAD section between MRCY and the site patches. The base length is 142,848 bytes and the maximum is 2,354,688 bytes. Schema 5 loads without changing bytes and activates the network on the first market tick. The three 32-field windows begin at 720, 752 and 784. Fields 816–843 describe the active county, its eight quotes and network totals. A price is the low byte and the refusal reason is the high byte. The worker rejects stale serials and wrong counties. Weather, timing, ages, purses, loads, three memory pairs per trader and all 1,000 stock records survive reload through the saved state or deterministic reconstruction.

Run `make -C engine test stress` for [causal controls](caravan-test.c), parity and interrupted replay. With the built site on localhost run `node tests/caravan-touch.mjs` for a meal, a route chosen by the native agent, arrival at that exact farm, two trades, offline resumption and unloading. The compressed schema 5 migration fixture comes from commit `34463cd` with active debt, a loaded haul and two farm patches.

### Farm households

[household.c](household.c) keys two residents to each visited farm's ATLS slot. A site and the county economy must both be active. The ordinary browser walk opens the market on arrival. The residents are excluded from the screened experiments and road segments. A key fixes a silhouette, name and occupation. A separate draw seeds pace and sociability. Every 20 Hz decision step advances needs and movement. At task boundaries, each resident scores work, buying or selling, meals, sleep, conversation, greetings, gifts and help. Chosen targets use the farmhouse navigation grid, stair clearance and doorway. Reaching another creature and completing a choice changes the relevant accounts and memories. The renderer reads this state to pose bodies and tools. It never awards supplies.

A household shares cash and four kinds of stock. Each resident has a directed bond with their housemate and two independent pairs of sentiments with Pip and Brin. A resident's trust affects greetings, generosity and prices. What a visitor thinks of them affects whom the visitor seeks and helps in the yard. A keeper gesture makes a direct exchange while visiting the same property. It does not steer either visitor's feet. Closing the game stops the clock.

At a dawn the engine considers one rotating same-county neighbor and one established partner per remembered farm in a linear scan. A shortage, surplus, previous dealings and available cash determine whether a unit changes hands. Trusted sellers can give away surplus fruit. A hungry household short on food can sacrifice a shift of normal production to glean fruit. Availability and cost at the county counter, both workers' hunger and the worker's own fatigue affect the decision. The harvest still depends on drought and help. Distant households settle work, fatigue, meals and county purchases or sales once per game day. The current household does those tasks in motion. A remembered farm may supply an arriving trader through the county counter. Farms without individual records participate through the existing aggregate county economy. Only the occupied farm preserves live poses across a save. On a fresh visit the pair start in the yard with their previous needs, ties and belongings.

* Intents 140–151 encode 140 + 6 × worker + 3 × visitor + gesture. Worker and visitor are zero-based. Gestures 0, 1 and 2 greet, give fruit and buy respectively. The worker thread checks the address and offer revision before execution.
* Fields 848–863 describe the active family, pantry and last event. 864 and 896 begin 32-field worker windows. Fields 928–951 describe the three traders' distant counterparts. 952–959 expose availability, revision, exchanges and the local trading partner. See [the public contract](api.h) and [the scene controls](../src/households/interface.js).
* Schema 7 writes a 512-byte HOME header after ROAD, keeps all original 540-byte site records together, then appends one 108-byte household record per site. Road and unoccupied slots are zero. The complete save takes 143,360 + 648 × site count bytes, at most 2,797,568 bytes. Schema 1–6 saves retain their encoding until a new section activates. The 4,096 sites are shared with trail segments.

Run `make -C engine test stress` for paired interventions, unprompted visits, native/Wasm parity, rejected saves and interrupted replays. Run `node tests/atlas-capacity.mjs` for a fully populated atlas. With a fresh build served locally, `node tests/household-touch.mjs` checks visits, gestures, a reload without network access and a reunion. The policy is deterministic and has no trained parameters.

## One shipment, two visits

[Acceptance scenarios](../tests/shipment.feature) cover three independent systems.

* [Contact and memory](help.c). A steadying grip or shove can create a directional impression in the helper and a second copy in the witness. A recalled impression can change attention on a later visit. Hunger, fatigue, strain, respect, temperament and elapsed time affect the urge. The pair still have to meet within reach. [Grips](handling.c) share strain and arrest rotation. [Freight](consign.c) shares exertion. [Steering](walk.c) can bring a free helper beside the carrier. A returned favor closes one earlier impression and creates no new obligation. Neither the map address nor the tab opening triggers repayment.
* [Lot history](consign.c). Tokens identify existing goods. Loading a new waybill removes one good from household or county surplus and attempts payment from the issuer's till. A paid delivery helps the supplier's opinion of that courier. An unpaid requisition or loss hurts it. Courier wages still come from the external freight account. Old outstanding waybills keep their original settlement rules. For a pantry debit, the oldest matching stored mark advances to a meal or onward transfer. An onward transfer ends individual tracking of that lot. Worker interest, recent successful trading stops and county risk feed existing decisions. A crew sighting or written-off load affects route preferences through day five after dispatch.
* [Time away](household.c). A counter per occupied property records detailed work this market day. The dawn approximation can spend only the unseen fraction. Moving off site just before dawn no longer grants another full day's work. Older saves have no earlier partial-day counters.

The first 300 bytes of a previously unused 4,096-byte GRES skills area may hold HLP1. A 12-byte header precedes up to eight nine-word records, newest first. They hold sequence, tick, atlas slot, visit start, object key, helper, origin, witness and reply sequence. Other skill data is preserved. A populated foreign prefix prevents recording. Reader checks include order, shared copies, valid slots and reply links. World flags 8 and 16 isolate screened observation and disabled recall respectively. Only the original three low bits enter reed choices.

Schema 9 reserves the entire 4,092-byte YARD range after HOME, then appends 9,216 bytes before the existing site tables. SIG1 holds a versioned header, three ledger words, sixteen 15-word claims, 4,096 little-endian 16-bit work counters and zero padding. Open lots and the single Yard record stay pinned. The size is 156,668 + 648 × site count bytes, up to 2,810,876 bytes. [Fixtures](fixtures) from b3100abc use seed 42, Mercy Switch, County 921 Farm 4 and five idle motors for v7. Continue with Follow trail, Cut chain at the ruts and Lift crate after the striker falls for v8. Both archives must encode byte-for-byte before new play.

The optional worker tail exposes help fields 1348–1367 and lot fields 1370–1381. See [help_get](help.c) and [consign_get](consign.c). The farm sign submits a checked address and serial. The worker records END_WALK and the destination as ordinary inputs in one journal update. The three experiment URLs have independent IndexedDB heads. Native observations and snapshots decide the outcome. Animation and text consume those results.

From the project root after bootstrap and `npm ci`, run

```sh
make -C engine test
npm run build
node tests/shipment-archive.mjs
node tests/shipment-study.mjs --all
node tests/consign-coverage.mjs
node tests/dawn-boundary.mjs
node tests/atlas-capacity.mjs
node --test tests/witness-art.mjs tests/yard-art.mjs tests/household-scene.mjs
```

With the build served by `npm start`, run `node tests/shipment-touch.mjs` in a second terminal. The test closes the first tab and restores offline in a new tab, then checks both control saves and home isolation. Set SHIPMENT_SHOTS to a directory to capture the sequence.

The county sweep restores one seed-42 post-delivery state per condition for each target, sampling one distinct farm in each county. It counts physical second assists in 240 idle motor steps (four seconds) before checking the reply link. The freight comparison waits longer to allow spontaneous cooperation. Native cross-location cases use seeds 9 and 14. These are matched deterministic interventions, with no parameter fitting, independent population estimate or claim of learned behavior.

## Wildlife at working farms

[Species cards](../world/wild/README.md) compile to the same stable IDs in C and JavaScript. A farm samples a band of three to six species on first encounter. Save schema 10 adds 99,384 bytes when tracking has been enabled, including four bytes per member per surveyed address for species, trust, hunger and fear. The active pack also preserves motion, decisions, action timers, loose food and projectiles. Away from the farm these encounters are dormant. Slots in existing saves retain their species when a new pack is added.

Intents 171 and 172 begin tracking and stand down. For a targeted gesture on the first six members, send 180 + 12 × action + 6 × resident + member index. Actions in order are sweep, vault, guard, offer fruit and offer a paw. The simulation checks resources, proximity, cooldowns, terrain and other bodies. A pantry theft debits the household and updates consignment accounting. Getter fields 1382–1399 describe the encounter and 1400–1519 contain six 20-word body records. Fields 1520–1526 give the current and next range, next county and farm, unique species seen, catalogue size and first known address. Rendering and gesture recognition never determine damage or which animal gets a meal.

The field recorder is compiled into the offline training binary only. Its observations include contact outcomes from ordinary FTLC visits. The shipping models select short-term intentions and use 44,000 bytes of Q8 coefficients across twenty roles. They do not optimize a whole campaign. Run `npm run wild:train` from the repository root to reproduce the generation and rebuild native and Wasm binaries.

The WLD4 subrecord of schema 10 stores each member as a little-endian word. The low 12 bits hold the species ID. The remaining value encodes trust + 101 × (hunger + 101 × fear). This preserves the entire 0–100 range of each trait in the previous four-byte allocation. The reader upgrades WLD1, WLD2 and WLD3 snapshots on import. Earlier releases cannot read WLD4. Active body fields are now signed halfwords with a full-width phase clock. This makes room for nine contact records, interrupted moves and recovery poses without changing the schema 10 allocation. See [skeletal contact and the native drills](CONTACT.md). The band positions, movement and active attack are independent of the persistent traits.

The route is computed once on arrival or load. A twelve-stop circuit traverses adjacent sets of counties. Once the atlas reaches 12 sites, a selection of up to 16 real farms within one section can steer the next stop toward a species the pair hasn't seen. The preview uses the same draw as arrival and skips populated sites. The journal stores actual travel as two normal motor commands in a single commit. A ride is fast travel. The ordinary Follow trail walk is unaffected.

### One guest, one home

A travelling animal retains its original farm, slot, traits and seed-derived coat. At other farms it follows the last local, so no resident is displaced. At home it resumes its original slot. WLD4 also stores keeper, journey and assist counts, provisions, fatigue, cooldown, departure choice, two snare timers and active projectiles. These use the reserved space in the schema 10 block.

| Wire value | Meaning |
| --- | --- |
| Input 175 | Toggle parting on next departure |
| Input 240 + 2 × action + resident | Target the seventh body |
| Fields 1527–1533 | Guest index plus one, home address, arrivals together, assists, keeper, parting flag, food in reserve |
| Fields 1534–1535 | Remaining snare ticks per resident |
| Fields 1540–1559 | Optional seventh body, same twenty fields as a local |
| Fields 1560–1601 | Two extra fan pellets per body, each with x, z and remaining flight time |

Run `make -C engine build/wild-pairs && engine/build/wild-pairs > engine/build/pairs.csv` to compare decisions on fresh seeds. The runner restores a second farm twice, once with the bond input and once with just that feature zeroed. Both runs keep the same guest, weights, other senses and contact rules. Each row records the next 720 motor inputs (12 seconds), assists by that guest, new hit reactions for either resident and combined final fatigue. Only successful invitations yield a pair. The experiment measures response to that one signal in the trained controller. It does not fit weights or measure lifetime learning.
