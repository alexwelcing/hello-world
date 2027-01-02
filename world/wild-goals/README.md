# Train a prairie monster

Decide what this monster values. A hungry pilferer can risk the pantry. A hunter may press closer. A scavenger values company and escape, with a small window for defending its pack. Each [species](../wild/README.md) chooses a role. The role estimates whether to wander, challenge, raid, flee, accompany Pip or Brin, or reach offered food. A challenge uses the species' own move.

## Reproduce the field models

With the [FTLC toolchain](../../engine/README.md) ready, run `npm run wild:train` and then `npm run build` from the repository root. The first command compiles the packs, trains four starting policies, runs 128 native visits, trains with their observed outcomes, replaces the shipping weights and rebuilds both engines. It leaves the seed, contacts and evaluation reports under `engine/build`. To include an author's additional outcomes use `npm run wild:train -- --records /path/to/visits.jsonl`.

The first 32-species generation collected 1,418 resolved decisions. Synthetic holdout agreement after adding those contacts ranged from 93.0% to 94.5% by role. Three roles moved up slightly and the sentinel moved down slightly. The held-out scores alone cannot tell us which animals are more interesting to live with.

## Change one motive

Use Python 3 with NumPy for offline training. The reference run used Python 3.12.14 and NumPy 2.3.5 on a single CPU thread. The checked-in weights let the game run without Python or a network connection.

Run from the repository root. Both commands below write to a new temporary directory, leaving game assets alone.

```sh
trial=$(mktemp -d)
python3 tools/wild-train.py --out "$trial/base.inc"
python3 - "$trial/pilferer.json" <<'PY'
import json, pathlib, sys
goals = json.loads(pathlib.Path('world/wild-goals/pilferer.json').read_text())
goals.update(befriend=1.80, eat=0.45)
pathlib.Path(sys.argv[1]).write_text(json.dumps(goals))
PY
python3 tools/wild-train.py --goal "$trial/pilferer.json" --out "$trial/social.inc"
```

On the same 16,384 held-out sensory states, the base pilferer chose 4,991 raids and 853 peaceful approaches. With the changed goals it chose three raids and 9,276 peaceful approaches. The other three roles' counts were unchanged. This is an intentionally extreme sensitivity demonstration. The distribution of things an animal encounters during play depends on its own and other animals' actions.

## Author in parallel

Each author can work independently on one JSON card using [pilferer.json](pilferer.json) as a template. Each number weights an outcome on a scale from −3 to 3. Positive weights reward an increase. A negative weight makes that increase costly.

| Outcome | Meaning in the encounter model |
| --- | --- |
| eat | Relieve hunger through a successful meal |
| befriend | Approach peacefully or accept food, with a penalty for betraying trust |
| defend | Win a confrontation near the pack |
| hunt | Win a confrontation, especially when hungry |
| escape | Get clear of immediate danger |
| rest | Conserve energy under fatigue or severe weather |
| injury | Suffer harm or fear |
| cover | Respond successfully while the pack is under recent threat |
| effort | Spend energy moving, fighting or searching |

For an existing role, use its filename with `--goal` as above. For a new one, create a local copy of this directory, append the role name to that copy's [roles.json](roles.json), add the matching card and pass the directory with `--goals`. Role names begin with a lowercase letter and can contain lowercase letters, digits and single internal hyphens, up to 32 characters. The index holds up to 64 roles.

At integration, one person appends new names to the shared index in a fixed order. Keep released names and positions stable. Add the approved cards and set the corresponding species' `model` fields. Rebuild the tables once.

```sh
python3 tools/wild-train.py
node tools/wild.mjs
make -C engine all
npm run build
```

## Learn from simulated play

The optional [native recorder](../../engine/wild_capture.c) runs 24-second farm visits using ordinary inputs. It varies world seed, day, address, food timing and defensive stance. No player data is collected. After the base training and catalogue generation above, run the following commands.

```sh
field=$(mktemp -d)
make -C engine build/wild-capture
engine/build/wild-capture 64 > "$field/farms.jsonl"
python3 tools/wild-train.py --records "$field/farms.jsonl" --out "$field/candidate.inc"
```

Use 1 to 1,000 visits. The seed policy influences which encounters occur. Keep the records and seed weights together for later comparisons. Rebuilding the recorder against the candidate starts a new generation. To adopt the candidate, repeat the training command without `--out` and rebuild the engine and web distribution.

The recorder pairs a creature's most recent effective choice with an observed meal, theft, blocked attack, successful hit, scare or act of aid. Hunger, trust, fear and fatigue changes come from the native state. A hit contributes one hunting success, with local support and recent threat as defense and cover signals. Tending contributes one friendship success. Unresolved movement and events displaced by another event in the same tick are omitted. These records favor observable contacts. Compare actual play before promoting a candidate.

Other agents can contribute separate JSON Lines files with repeated `--records` arguments. One possible synthetic observation is shown below.

```json
{"model":"sentinel","state":[60,10,0,65,50,60,0,10,0,10],"intent":"challenge","outcomes":{"hunt":1,"defend":0.5,"effort":0.22},"weight":1}
```

The ten integers from 0 through 100 are hunger, fear, trust, proximity to the nearest companion, pack support, pantry surplus, proximity to an offering, fatigue, recent threat and weather severity. Zero offering proximity means no food was offered. Intents are `wander`, `challenge`, `raid`, `flee`, `follow` and `offer`. Each reported outcome is between −2 and 2. Omitted outcomes contribute zero. Training updates only the chosen action for this observation. A weight between 1 and 512 gives the repetition count. Total observation weight per role cannot exceed the number of generated training contexts.

## What the measurements mean

[The trainer](../../tools/wild-train.py) uses a one-decision contextual bandit. A synthetic encounter estimates the chance of a meal, contact, injury or acceptance. For each of 32,768 contexts it samples outcomes for all six choices. Each role has its own weighted return and independently fitted 20-unit ReLU network. Optional field records add observed returns while preserving the order of the original training batches.

The JSON report evaluates the quantized policy on another 16,384 synthetic contexts. `mean` is the estimated reward of its choices. `fixed` is the best single action across that set. `oracle` is the mean reward from taking the best action separately in each context. `agreement` measures how often the model picks that action. Compare rewards within one goal card. Holdout agreement measures fit to a simplified encounter model, and does not establish long-term survival, play quality or general intelligence.

[Native inference](../../engine/wild_policy.h) uses ten sensory values, two presence flags, one hidden layer and six scores. Each role occupies 772 bytes of signed coefficients with eight fractional bits. A role uses the same frozen weights in FTLC and Wasm. [Physical simulation](../../engine/wild.c) still decides feasibility, timing, collision and the effects on actual inventories. The player device performs no training.
