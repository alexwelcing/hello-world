# FTLC Garden engine

Garden v1 is a deterministic, two-resident C23 baseline. It runs on the player's device. Native FTLC produces the reference simulation and the browser runs the same C source through FTLC's experimental Wasm compiler. There is no learned model in this build.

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
- `stress` compares 256 uninterrupted Wasm runs against repeated save and restore at the same motor steps, including all 8 flag combinations. The recorded run matched after 8,732 restores. This checks the C state only.
- After installing the root npm dependencies, `node tests/browser-parity.mjs` repeats the replay in Chromium. Set `CHROMIUM` to its executable path if needed. Presentation rates here are simulated schedules.

## Reading the replay

The fixture starts with seed 42 and flags 0. It has 3,000 pairs of little-endian 32-bit words. The first is the ordered intent, consumed before that motor step. Value 6 denotes a visit transition followed by a zero intent. The second records autonomous choices, the tool score and selection, witness and contact outcomes, phase, ownership and event bits. The layout is documented above `idle_step` in [garden.c](garden.c). The CLI records live decisions once and discards the running garden before replay. The replay path takes the recorded choices instead of running either chooser. It reconstructs motor movement, timestamps, contact timing and ownership checks deterministically. A wrong committed event stops replay.

Motor substeps run at 60 Hz. Every third substep commits one world tick and every fifth commit permits a new decision. The narrow input and view interface lives in [api.h](api.h). Coordinates are signed millimeters. Random draws are keyed by seed, independent stream and counter with unsigned 32-bit wrap. The clock stops at 1,073,741,823 commits to leave timer arithmetic in range. A schema migration will be needed before that point.

`build/native.bin` contains ten snapshot images, one per hundred world ticks. The comparison reports the first differing payload field, falling back to the checksum field if only that differs. Run `engine/build/garden field 40` from the repository root to see an example field lookup.

In the reference run, the 55,242-byte Wasm reactor imported 28 WASI symbols. [host.mjs](host.mjs) permits four host functions to handle startup. FTLC queries preopened descriptors once, checks for arguments and environment strings, then requests entropy twice. The host supplies no files, descriptors, arguments or environment. Simulation uses its own seeded draws. Unexpected host calls throw. The replay invoked no host functions. Linear memory stayed at 160 pages (10 MiB) with a 256-page maximum.

## Portable resident schema 1

All integer and IEEE 754 binary32 values use little-endian byte order. [wire.c](wire.c) writes every typed field explicitly. No compiler struct layout is serialized.

| Bytes, inclusive | Meaning |
| --- | --- |
| 0–15 | GRES, version 1, length 65,536 and FNV-1a over bytes 16 through 65,535, each field four bytes |
| 16–527 | 64-bit identity, 9 model shape bytes, 6 socket IDs, one zero byte, 24 signed 32-bit morphology values in thousandths, the ordered resident fields from [internal.h](internal.h), then zeros |
| 528–1,551 | 32 relationships of one exact 64-bit ID and six binary32 values for trust, fear, familiarity, gift response, synergy and last seen seconds |
| 1,552–5,647 | 4,032 signed byte adapter deltas and 16 positive binary32 scales |
| 5,648–54,799 | Reserved utility weight bytes |
| 54,800–58,895 | Reserved skill latents |
| 58,896–65,535 | 166 recent 40-byte action records. Oldest overwritten on wrap |

V1 reserves six fixed keeper slots, one peer and empty slots. No active relationship is evicted. The two identity recipes fix socket IDs for ears, crest, mantle, arms, legs and tail. The 24 morphology inputs cover roundness, maturity, settled fan and hood, two recent practice axes, six socket weights, leg retraction, clearance, torso, shoulder, wing, crest, tail, translucency, trunk, arm reach, grip and mantle spread. Runtime maturity is fixed in this slice. Project affinity can change without replacing a settled style.

The selected rank-four adapter fixture covers widths 72, 200, 160, 98 and 20. Four pairs of low-rank matrices require 4 × (272 + 360 + 258 + 118) = 4,032 bytes, with one scale per layer per rank. The 72 inputs reserve 68 active values and four padding values. The 20 outputs include 18 joint channels. This is a footprint and persistence test. Weights are dormant and there is no tensor inference or learning update.

The 131,584-byte garden snapshot starts with a 512-byte envelope, then Pip and Brin in that order. Its header holds GRDN, version, byte length and FNV-1a over the bytes from offset 16 onward. Policy, motor model, basis and material version IDs occupy bytes 16 through 31. The ordered world fields follow and the unused remainder is zero. Ownership, the witnessed contact and outcome, bend, choice and milestone IDs are independent of the resident's rolling record. The local browser journal separately stores parent revision, operation ID, command trace and the prior complete generation.

The decoder validates lengths, versions, checksums, dimensions, exact IDs, ranges and event consistency in staging. Only a successful import replaces the current instance. Checksums detect accidental damage. They do not authenticate a client save.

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
