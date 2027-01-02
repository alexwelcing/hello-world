# Write a prairie encounter

See [Tracks in the dooryard](FIELD.md) for the trip around the twelve ranges, local field marks and counterplay.

Start with a place and a reason to be there. At the wheelwright's, a Hobnail Crow can dart in for scraps. Its rivet dance has a short warning, a short radius and little force. A Tarback on the same lot barely keeps up, yet it can spit tar across the yard. A long warning gives the pair time to move. The [wheelwright pack](wheelwright.json) describes both. Who arrives, where they go and whether they attack are simulation decisions.

Each new farm band draws three to six species without replacement. Two different places shape the draw.

* The **range** belongs to the entire pack. [Cotton gin](cotton-gin.json) and [potter’s yard](potters-yard.json) share Red Earth, range 9. Their species get 35 times their base weight there. Open-country packs with no range or range 0 get five times their weight throughout the map. A stray from another range keeps its base weight.
* The **habitat** belongs to one species. A matching farm multiplies the result by eight, a generalist by three. For each earlier pick sharing either role or attack family, divide the remaining weight by four, rounding up.

Returning farms remember their visitors. Look for a newly authored species on a fresh farm in its preferred habitat. Each range has four local packs of 12, 12, 8 and 8 species. That makes 480 regional species, alongside 32 open-country species.

The 192 latest species, IDs 321–512, explore eight more bodies, eight movesets and eight motives. Every new body meets every new motive three times, each with a different attack. The other pairings work the same way. For example, a [Lamp Bat](river-pilot.json) can dive on short notice. A [Shellback](pearl-button.json) can dive farther and harder but takes 1.3 seconds to wind up. It also values sharing food. Both need a reason and an opening to make the leap.

## Find a species on the ground

Build the catalogue and engine first. Run `node tools/wild-find.mjs 241 207` for Bobbin and Night Shift or omit the IDs to search for the whole collection. The tool samples fresh seed-42 visits through the Wasm API and reports links relative to the site root. A previously visited farm keeps the original occupants in that save.

## Split a batch among agents

Run once at the repository root, changing 15 to the number of authors.

```sh
node tools/wild.mjs --brief 15
```

Give each author the shared `task` and **one** assignment from the JSON output. The command proposes less common combinations of habitat, body, policy and attack, assigns free numeric IDs, and separates filenames and move prefixes. This is a useful way to cross the two sets of regional species. Try a stag with a ram charge or a bison with a rally call. The coordinator distributes the work list and keeps it for the whole batch. Running twice on the same catalogue gives the same assignments.

Each author writes one complete UTF-8 JSON file in this directory. Use the assigned species ID, filename, pack range and move prefix. The country label in the brief helps you choose a colour and local name. Leave it out of the JSON. Pick a silhouette readable at phone distance, choose a coat from materials at that farm and give the move a weakness. A powerful hit might take a long time to prepare or leave its owner slow to recover. Use `node tools/wild.mjs --validate` for a read-only check. Leave generated code to the integrator.

## See the attack before integration

From the root with npm dependencies installed, run `node tools/study.mjs 16 15 24 10 225 13`. Substitute your own species ID or compare up to six at once. The command prints the path of a JPEG under `engine/build`. It reads the current JSON directly and leaves both generated tables alone. Set `CHROMIUM` to your local Chromium executable if it differs from `/usr/bin/chromium`.

The four portraits use the game's own skin, lighting and joint solver at rest, in motion, late in the warning and during the strike. The camera pulls back for high leaps. This is a pose reference. For reach, timing, projectile flight and actual hit outcomes use the running game.

## Anatomy of a pack

This example reuses the existing `pit-volley` from [orchard.json](orchard.json). Replace ID 513 with your assignment. To introduce a move, add its definition to the array and use its slug in the species record. Files can contain multiple moves or species. References resolve across the entire catalogue.

Write an optional pack `note` of up to 160 characters. Give the reader one observation from the place the animals live. Every species in the pack inherits it as `card.note` in the browser, defaulting to an empty string. These are local stories for field notes and art direction. They have no effect on FTLC.

```json
{
  "schema": 1, "range": 5,
  "note": "We hang empty cans in the plum trees. When the wind drops and the racket keeps up, look for antlers.",
  "moves": [],
  "species": [{
    "id": 513, "name": "Cider Jack", "move": "pit-volley",
    "body": "hare", "coat": "7c4432", "accent": "da8947", "horn": "e5cd98",
    "scale": 0.94, "crest": 1, "pattern": 6, "model": "pilferer",
    "speed": 139, "nerve": 28, "appetite": 75,
    "habitat": "orchard", "weight": 12
  }]
}
```

| Species field | Choices |
| --- | --- |
| id, name | Stable integer 1–4095 and a unique display name up to 21 characters. Keep released IDs assigned to the same species, since farm memories store those numbers. |
| habitat, weight | orchard, washhouse, wheelwright, barn, kitchen, survey or general. Relative selection weight 1–20. |
| body, crest | hound, boar, bird, hare, stag, badger, heron, ram, fox, tortoise, owl, lynx, bison, bat, armadillo, mantis, gator, crane, porcupine or skunk. Crest 0 for a mane, 1 for hooks, 2 for a crown, 3 for a fan. |
| pattern | Optional. 0 plain, 1 dapple, 2 bands, 3 star, 4 chevron, 5 mask, 6 brindle, 7 piebald. Defaults to 0. |
| coat, accent, horn, scale | Three six-digit RGB strings without #. Visual scale 0.75–1.35. |
| model | Choose a key from [the role index](../wild-goals/roles.json). The [goal cards](../wild-goals/README.md) describe the twenty trained roles. |
| speed, nerve, appetite | Speed 60–180 mm per 20 Hz tick. Nerve and starting appetite each 10–90. |
| move | A move ID. The policy decides whether to challenge. The move defines how. |

Move IDs and file stems use lowercase letters, digits and single hyphens, starting with a letter, up to 40 characters. An original move might look like this.

```json
{"id":"range-513-pipstone","name":"Pipstone","attack":"spit","reach":3250,"power":9,"wind":14,"cool":77}
```

Use a name up to 21 characters and one attack family. Choose rush, pounce, stomp, spit, hook, shriek, wheel, burrow, buffet, ricochet, siphon, rally, ram, quake, snare, fan, roll, feint, howl or dive. [The field guide](FIELD.md#twenty-ways-to-read-the-dirt) describes their separate effects. Reach is 1,500–5,000 mm and determines how close the animal needs to be to begin. The actual impact depends on its movement, the shape of the attack and the positions of nearby bodies. Power is 5–25. Wind-up is 9–30 ticks and cooldown 30–130 ticks. All numbers except scale are integers.

## Integrate

Merge the JSON packs, resolve any name collisions, then run these commands once.

```sh
node tools/wild.mjs
make -C engine all
npm run build
```

Commit the JSON with `engine/wild_cards.inc` and `src/wild/cards.js`. Both tables come from the same cards in numeric ID order. `node tools/wild.mjs --check` verifies the generated outputs. A new species can use an existing trained role without retraining. To change what a role values or to add a learned role, follow the [training guide](../wild-goals/README.md) before building. Keep the role index append-only.
