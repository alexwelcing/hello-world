# Authoring objects for FTLC Garden

A definition sets the **initial pose** of one physical object in a farmyard. Pip, Brin and player gestures can move it from there. The browser runs the native simulation compiled to WebAssembly. It reads the catalogue bundled into the release and keeps the player's world on the device.

## Lay out a yard visually

After building the current game with `make -C engine all` and `npm run build`, run the following commands at the repository root.

```sh
node tools/workshop.mjs
python3 -m http.server 4174 --bind 127.0.0.1 --directory test-results/workshop
```

Open [Yard Workshop](http://127.0.0.1:4174/Yard-Workshop.html). The generated HTML is self-contained. The local server lets a browser open it when local file navigation is restricted. Choose a surveyed farm, a template and an available slot. Tap or drag on the plan, set the rotation, pick a unique name and download the JSON. The editor runs a copy of the native survey through Wasm and uses the catalogue snapshot from the time you generated it. Rebuild it after pulling new work. A downloaded draft stays local until an authorized teammate publishes it.

Run `node tests/workshop.mjs` to verify desktop drag, mobile touch, conflict warnings and actual downloaded files with Chromium and the Python validator. The test serves the editor on loopback, switches offline and rejects unexpected HTTP requests.

## Write a definition

Use one UTF-8 JSON file per object in [objects](objects), named after its ID. [Orchard fork](objects/orchard-fork.json) is an existing example. Its slot is already occupied.

```json
{"schema":1,"id":"orchard-fork","site":[3,11],"slot":9,"kind":"fork","x":-1600,"z":6000,"yaw":375}
```

| Field | Meaning and limits |
| --- | --- |
| `schema` | Integer 1 |
| `id` | Unique lowercase slug of at most 48 letters, digits and single separating hyphens |
| `site` | Two survey indices `[i,j]`, each from −16,384 through 16,383. Each cell spans 32 metres. Choose a surveyed house. |
| `kind` and `slot` | 4 or 7 for `stool`, `crate`, `tub`, `bale`. 5 or 8 for `bench`, `trunk`, `sawhorse`, `desk`. 6 or 9 for `fork`, `broom`, `mallet`, `pin`. Slots 1–3 belong to rolling objects. |
| `x` | Local millimetres along the front of the house, −3,450 through 3,450 |
| `z` | Local millimetres out from the threshold into the yard, 5,200 through 10,500 |
| `yaw` | Rotation around the up axis in milliradians, 0 through 6,282 |

All numbers must be integers. The file limit is 4,096 bytes. Extra or repeated fields fail validation. Keep at least 1,350 mm between the centres of authored objects at the same site. The catalogue accepts up to 8,192 definitions. This is separate from the save capacity of 4,096 visited sites and trail segments.

A definition takes its assigned slot when the engine first creates the site. Its numeric identity derives from the site, slot and slug. Keep released definitions in the catalogue so previously saved objects retain their identities.

## Check a site and stage a contribution

Run commands from the repository root. Use the [pinned FTLC toolchain](../engine/README.md) for the survey. The example address below is a known house. Substitute the coordinates of the house you want to use.

```sh
make -C engine build/garden
engine/build/garden lot 3 11
python3 tools/catalog.py validate
```

The survey returns status 0 for a house and 1 for an empty site. Local validation, generation and header checks use only Python 3 and can run before any native build. The publish command requires the native survey and checks the submitted coordinates before opening a cloud session.

The shared staging collection is `ftlcGardenCreationsV1` in the Firestore Native `(default)` database of Google Cloud project `witching-606c6` in `nam5`. Remote commands use the existing Application Default Credentials and the Python packages `google-auth` and `requests`. The identity needs IAM access to list and read these documents. Publishing also requires document creation permission. Browser clients have no access to this collection. Keep credentials out of the repository.

1. Run `python3 tools/catalog.py pull` to merge new definitions into `world/objects`. To inspect a remote snapshot separately, supply an empty directory as the final argument.
2. Add your file, run `python3 tools/catalog.py validate` again and review the placement with the team.
3. Run `python3 tools/catalog.py publish world/objects/your-id.json` once the contribution is approved. Substitute your actual filename.
4. Pull again and review the local changes before preparing a release.

The tool reads every page, verifies the database path and checks all definitions. Each document has ID `{i}_{j}_{slot}` and a single string field `definition` containing the JSON. Publish uses Firestore's create-only operation. An existing slot or a concurrent creation of that slot fails without overwriting it. Pull retains identical files and refuses conflicting local data. Coordinate simultaneous contributions to the same yard because two writers choosing different slots can race on spacing. If a subsequent pull flags a conflict, stop the release and review it with a maintainer.

## Build a release

Publishing adds a staging document. The reviewed files and generated header enter the game through version control and the usual build and deployment process.

```sh
python3 tools/catalog.py generate
python3 tools/catalog.py check
python3 -B tests/catalog_test.py
git diff -- engine/catalog.h
git status --short world/objects
npm test
```

The check compares [engine/catalog.h](../engine/catalog.h) byte for byte with a fresh rendering of the local definitions. Commit the reviewed JSON files and generated header together. For a local preview after the build, run `npm start`. Neither staging nor building edits player saves. Previously visited sites resume their recorded bodies, including poses and velocities. A newly released object appears when a player first visits its site in a garden that has no saved record there.


## County and working farm editions

Farm 1 in every county has one additional placement. The editor's **Find a farm in the county atlas** control resolves the same numbers as the game. **Locate** fills the cell coordinates and shows occupied slots. You can choose any of the 4,096 farms per county.

Farm 2 has three placements in slots 7, 8 and 9. County 1, Farm 2 is a kitchen. Locate it and try a rolling pin in slot 6 at (2550, 9600). Replacing an indoor or yard object affects new visits only. The edition uses 3,000 independently movable objects in a single 329,758-byte document at `ftlcGardenEditionsV1/work-01`. Its generator checks the native survey, setting, slot, ID and spacing. Use `python3 -B tools/work-edition.py` to reproduce it.

The 1,000-object first edition lives in `ftlcGardenEditionsV1/county-01` in the same private database. A single read retrieves that complete collection. Individual contributions continue in `ftlcGardenCreationsV1`. The shipping build includes both sources and never needs a Firestore connection. Each object has an independent simulation ID. A finish comes from the ID, so moving a bench cannot change its paint.

To reconstruct the reviewed catalogue in a fresh directory with authorized ADC credentials, run these commands from the repository root. The check command compares with the checked-in table and will also flag any newer, unreviewed team submissions.

```sh
make -C engine build/census
python3 -B tools/catalog.py pull-edition test-results/checkout
python3 -B tools/catalog.py pull-edition test-results/checkout --edition work-01
python3 -B tools/catalog.py pull test-results/checkout
python3 -B tools/catalog.py check test-results/checkout
python3 -B tools/catalog.py verify-edition
python3 -B tools/catalog.py verify-edition --edition work-01
```

To confirm the edition offline, run `python3 -B tools/county-edition.py` after building the census. The generator refuses to replace different data in a published file. The edition was published once with `publish-edition`, which only creates a new document. Duplicate publication fails. These tools provide no edit or delete operation for released objects. Database administrators still control retention. The recipes, JSON and generated C table are also versioned in Git.
