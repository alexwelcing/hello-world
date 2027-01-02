# Train a prairie monster

Decide what this monster values. A hungry pilferer can risk the pantry. A hunter may press closer. A scavenger values company and escape, with a small window for defending its pack. Each [species](../wild/README.md) chooses a role. The role scores twelve possible intentions. A challenge uses the species' own move, so different monsters can express the same intention in very different ways.

| Goal card | Where to look for its character |
| --- | --- |
| [Pilferer](pilferer.json) | Leave a full bin unguarded. This animal values the quick meal. |
| [Sentinel](sentinel.json) | Approach the pack. Watch the balance between company and defense. |
| [Scavenger](scavenger.json) | Try a quiet encounter first. Danger to a well-supported pack can provoke a rare challenge. |
| [Hunter](hunter.json) | Come close while it is hungry and rested. |
| [Warden](warden.json) | Approach near full household bins, then away from them. |
| [Gleaner](gleaner.json) | Look at the edge of the yard where leftover grain lies. |
| [Outcast](outcast.json) | Notice who makes room as the group closes in. |
| [Marshal](marshal.json) | Watch a frightened or tired animal near a confident bandmate. |
| [Forager](forager.json) | Compare the effort to reach a full bin, an offering or a windfall. |
| [Duelist](duelist.json) | Watch it circle between attacks when there are few other animals nearby. |
| [Nurse](nurse.json) | Compare a tired visitor with a distressed bandmate. Trust helps it tend the visitor. |
| [Trickster](trickster.json) | Watch for a sideways approach, especially while an attack is cooling down. |
| [Shepherd](shepherd.json) | Notice whether a tired bandmate can draw it away from escorting visitors. |
| [Fence](fence.json) | Watch it patrol near an empty bin, then approach a full one unobserved. |
| [Drifter](drifter.json) | Follow its path through the yard in dusty weather. |
| [Thief](thief.json) | Watch the bins while an animal prepares to strike at the visitors. |
| [Decoy](decoy.json) | Compare circling in a group with cutting across a charge against a friend. |
| [Keeper](keeper.json) | A friend with a full belly is more likely to offer food to a hungry visitor. |
| [Skirmisher](skirmisher.json) | Look for retreats during recovery and a return when ready to strike. |
| [Peacemaker](peacemaker.json) | Watch a trusted animal approach another before it can finish a charge. |

## Reproduce the field models

With the [FTLC toolchain](../../engine/README.md) ready, run `npm run wild:train` and then `npm run build` from the repository root. The first command compiles the packs, trains the starting policies, runs 512 native sessions, fits observed outcomes from 448 of them, reserves the other 64 for calibration, replaces the shipping weights and rebuilds both engines. It leaves the seed, contacts and evaluation reports under `engine/build`. To include an author's additional outcomes use `npm run wild:train -- --records /path/to/visits.jsonl`.

The trainer writes `base.json` and `adjusted.json` under `engine/build`. Each report includes the twelve choices per role on a common sensory sample. Check `closest_roles` and `min_disagreement` to spot roles that too often make the same choice. These indicate overlap in the sample. They cannot tell us how interesting an animal will be to live with.

## Change one motive

Use Python 3 with NumPy for offline training. The reference run used Python 3.12.14 and NumPy 2.3.5 on a single CPU thread. The checked-in weights let the game run without Python or a network connection.

Run from the repository root. Use `--inspect ROLE` to train one policy in isolation. Its training seed matches the full run. This command writes no artifacts, so several authors can iterate at the same time. The report separates choices in all contexts, choices when bonded and choices while bonded with an attacker winding up.

```sh
trial=$(mktemp -d)
python3 tools/wild-train.py --inspect pilferer
python3 - "$trial/pilferer.json" <<'PY'
import json, pathlib, sys
goals = json.loads(pathlib.Path('world/wild-goals/pilferer.json').read_text())
goals.update(befriend=1.80, eat=0.45)
pathlib.Path(sys.argv[1]).write_text(json.dumps(goals))
PY
python3 tools/wild-train.py --inspect pilferer --goal "$trial/pilferer.json"
```

Compare the two sets of pilferer choices on the same 16,384 synthetic states. Look for more peaceful approaches and fewer raids. How often those circumstances occur in the game depends on the animal's own actions and those of everyone else.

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
| soothe | Reach a distressed bandmate and help it recover |
| care | Help a tired Pip or Brin, especially after building trust |
| angle | Get a flanking position, particularly between attacks |
| glean | Find grain outside the household stock |
| guard | Win a confrontation near the pantry |
| solitude | Make space when companions or the pack crowd in |
| duel | Fight when ready and facing little interference |
| stand | Confront a recent threat only at close quarters and when ready, especially with little support |
| protect | Physically interrupt a hostile wind-up near a friend |
| give | Spend a provision on a hungry or tired visitor |
| peace | Persuade an attacker to stand down |
| escort | Keep company near the group |
| patrol | Stay near depleted bins or take a well-stocked bin under cover |
| travel | Move around the yard, especially in dust |
| sneak | Steal food at a distance from visitors or during a distraction |
| divert | Circle in support of others |
| sally | Attack when ready and gain separation while recovering |

Cards always supply the nine fields from `eat` through `effort`. Later fields are optional and default to zero.

For an existing role, use its filename with `--goal` as above. For a new one, create a local copy of this directory, append the role name to that copy's [roles.json](roles.json), add the matching card and pass the directory with `--goals`. Role names begin with a lowercase letter and can contain lowercase letters, digits and single internal hyphens, up to 32 characters. The index holds up to 64 roles.

At integration, one person appends new names to the shared index in a fixed order. Keep released names and positions stable. Add the approved cards and set the corresponding species' `model` fields. Rebuild the tables once.

```sh
npm run wild:train
npm run build
```

## Learn from simulated play

The optional [native recorder](../../engine/wild_capture.c) runs 24 seconds of ordinary player inputs per session. It varies world seed, day, address, food timing and defensive stance. In four out of five sessions, the player tries to invite an animal that has accepted a meal. The invitation can fail. On a subset of successful invitations the player departs at the halfway point and follows a real survey address to another farm with the same animal. Each farm change clears pending decisions. The recorder reports how many sessions ended with a bond, how many crossed farms and how many interventions and meals it observed. No player data is collected. After the base training and catalogue generation above, run the following commands.

```sh
field=$(mktemp -d)
make -C engine build/wild-capture
engine/build/wild-capture 64 > "$field/farms.jsonl"
engine/build/wild-capture 16 64 > "$field/reserved.jsonl"
python3 tools/wild-train.py --records "$field/farms.jsonl" --field "$field/reserved.jsonl" --out "$field/candidate.inc"
```

Supply the visit count and an optional zero-based starting index. The range must fit in 1,000 visits. Reserve a disjoint range for evaluation. The seed policy influences which encounters occur. Keep the records and seed weights together for later comparisons. Rebuilding the recorder against the candidate starts a new generation. To adopt the candidate, repeat the training command without `--out` and rebuild the engine and web distribution.

The recorder pairs a creature's most recent effective choice with an observed meal, theft, blocked attack, successful hit, scare or act of aid. Hunger, trust, fear and fatigue changes come from the native state. A hit contributes one hunting success, with local support and recent threat as defense and cover signals. Tending contributes one friendship success. A small sample of movement decisions records changes in energy, distance from the original target or tangential displacement. Aid to a peer uses its distress as a measure of need. Completed interceptions, shared provisions and successful mediations receive credit only when FTLC emits the corresponding event. If the wind-up passes or an attempted delivery is abandoned, an unresolved choice can still incur the observed cost of effort or injury. The recorder omits events displaced by another event in the same tick. These records favor observable contacts. Compare actual play before promoting a candidate.

Other agents can contribute separate JSON Lines files with repeated `--records` arguments. One possible synthetic observation is shown below.

```json
{"model":"sentinel","state":[60,10,0,65,50,60,0,10,0,10,10,15,100,48,0,0,18,0],"intent":"challenge","outcomes":{"hunt":1,"defend":0.5,"effort":0.22},"weight":1}
```

The eighteen integers from 0 through 100 are hunger, fear, trust, proximity to the nearest companion, pack support, pantry surplus, proximity to an offering, fatigue, recent threat, weather severity, nearby peer distress, companion fatigue, attack readiness, pantry proximity, travelling bond, proximity of a hostile wind-up, the visitor’s greater need between hunger and fatigue, and possession of a provision. The two binary signals use 0 or 100. Absent offerings and hostile wind-ups score zero. Ten-value records append 0, 0, 100 and 50 before expansion. Fourteen-value records append four zeros. Intents are `wander`, `challenge`, `raid`, `flee`, `follow`, `offer`, `rouse`, `circle`, `glean`, `intercept`, `share` and `mediate`. Each reported outcome is between −2 and 2. Omitted outcomes contribute zero. Training updates only the chosen action for this observation. A weight between 1 and 512 gives the repetition count. Total observation weight per role cannot exceed the number of generated training contexts.

## What the measurements mean

[The trainer](../../tools/wild-train.py) uses a one-decision contextual bandit. A synthetic encounter estimates the chance of a meal, contact, injury or acceptance. For each of 32,768 contexts it samples outcomes for all twelve choices. Each role has its own weighted return and independently fitted 32-unit ReLU network. Optional field records add observed returns while preserving the order of the original training batches.

The JSON report evaluates the quantized policy on another 16,384 synthetic contexts. `mean` is the estimated reward of its choices. `fixed` is the best single action across that set. `oracle` is the mean reward from taking the best action separately in each context. `agreement` measures how often the model picks that action. Compare rewards within one goal card. Holdout agreement measures fit to a simplified encounter model, and does not establish long-term survival, play quality or general intelligence.

For a reserved set, `field_mae` measures mean absolute error in reward units for the action actually recorded. The integrated trainer stores the starting networks in `base.npz` and uses `--baseline` to compute `field_seed_mae` on exactly the same actions. A drop measures better calibration on encounters selected by the starting policies. It does not estimate the reward from a different action or a whole future trajectory.

[Native inference](../../engine/wild_policy.h) uses eighteen sensory values, three presence flags, one hidden layer and twelve scores. Each role occupies 2,200 bytes of signed coefficients with eight fractional bits. A role uses the same frozen weights in FTLC and Wasm. [Physical simulation](../../engine/wild.c) still decides feasibility, timing, collision and the effects on actual inventories. The player device performs no training.
