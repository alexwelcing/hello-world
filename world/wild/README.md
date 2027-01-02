# Write a prairie encounter

Start with a place and a reason to be there. At the wheelwright's, a Hobnail Crow can dart in for scraps. Its rivet dance has a short warning, a short radius and little force. A Tarback on the same lot barely keeps up, yet it can spit tar across the yard. A long warning gives the pair time to move. The [wheelwright pack](wheelwright.json) describes both. Who arrives, where they go and whether they attack are simulation decisions.

Each new farm band draws three to six species without replacement. A matching habitat multiplies the weight by eight. Generalists get a factor of three. Other visitors retain their base weight. Sharing a role or attack family with an earlier pick divides the remaining weight by four, rounded up. Returning farms remember their existing visitors. To find a newly authored species, follow tracks at new farms in its preferred habitat.

## Split a batch among agents

Run once at the repository root, changing 15 to the number of authors.

```sh
node tools/wild.mjs --brief 15
```

Give each author the shared `task` and **one** assignment from the JSON output. The command proposes less common combinations of habitat, body, policy and attack, assigns free numeric IDs, and separates filenames and move prefixes. It prints a work list. The coordinator distributes it and keeps it for the whole batch. Running twice on the same catalogue gives the same assignments.

Each author writes one complete UTF-8 JSON file in this directory. Use the assigned species ID, filename and move prefix. Pick a silhouette readable at phone distance, choose a coat from materials at that farm and give the move a weakness. A powerful hit might take a long time to prepare or leave its owner slow to recover. Use `node tools/wild.mjs --validate` for a read-only check. Leave generated code to the integrator.

## See the attack before integration

From the root with npm dependencies installed, run `node tools/study.mjs 16 15 24 10 225 13`. Substitute your own species ID or compare up to six at once. The command prints the path of a JPEG under `engine/build`. It reads the current JSON directly and leaves both generated tables alone. Set `CHROMIUM` to your local Chromium executable if it differs from `/usr/bin/chromium`.

The four portraits use the game's own skin, lighting and joint solver at rest, in motion, late in the warning and during the strike. The camera pulls back for high leaps. This is a pose reference. For reach, timing, projectile flight and actual hit outcomes use the running game.

## Anatomy of a pack

This example reuses the existing `pit-volley` from [orchard.json](orchard.json). Replace ID 29 with your assignment. To introduce a move, add its definition to the array and use its slug in the species record. Files can contain multiple moves or species. References resolve across the entire catalogue.

```json
{
  "schema": 1,
  "moves": [],
  "species": [{
    "id": 29, "name": "Cider Jack", "move": "pit-volley",
    "body": "hare", "coat": "7c4432", "accent": "da8947", "horn": "e5cd98",
    "scale": 0.94, "crest": 1, "model": "pilferer",
    "speed": 139, "nerve": 28, "appetite": 75,
    "habitat": "orchard", "weight": 12
  }]
}
```

| Species field | Choices |
| --- | --- |
| id, name | Stable integer 1–255 and a unique display name up to 21 characters. Keep released IDs assigned to the same species, since farm memories store those numbers. |
| habitat, weight | orchard, washhouse, wheelwright, barn, kitchen, survey or general. Relative selection weight 1–20. |
| body, crest | hound, boar, bird or hare. Crest 0 for a mane, 1 for hooks, 2 for a crown, 3 for a fan. |
| coat, accent, horn, scale | Three six-digit RGB strings without #. Visual scale 0.75–1.35. |
| model | Choose a key from [the role index](../wild-goals/roles.json). The initial choices are pilferer, sentinel, scavenger and hunter. |
| speed, nerve, appetite | Speed 60–180 mm per 20 Hz tick. Nerve and starting appetite each 10–90. |
| move | A move ID. The policy decides whether to challenge. The move defines how. |

Move IDs and file stems use lowercase letters, digits and single hyphens, starting with a letter, up to 40 characters. An original move might look like this.

```json
{"id":"range-029-pipstone","name":"Pipstone","attack":"spit","reach":3250,"power":9,"wind":14,"cool":77}
```

Use a name up to 21 characters and one attack family. Rush closes along a line, pounce crosses the ground in an arc, stomp strikes nearby, spit sends a projectile, hook pulls, and shriek spreads fear. Reach is 1,500–5,000 mm. Power is 5–25. Wind-up is 9–30 ticks and cooldown 30–130 ticks. All numbers except scale are integers.

## Integrate

Merge the JSON packs, resolve any name collisions, then run these commands once.

```sh
node tools/wild.mjs
make -C engine all
npm run build
```

Commit the JSON with `engine/wild_cards.inc` and `src/wild/cards.js`. Both tables come from the same cards in numeric ID order. `node tools/wild.mjs --check` verifies the generated outputs. A new species can use an existing trained role without retraining. To change what a role values or to add a learned role, follow the [training guide](../wild-goals/README.md) before building. Keep the role index append-only.
