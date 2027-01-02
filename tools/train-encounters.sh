#!/bin/sh
# Train from the same seed each time. Save the seed and contacts so the
# team can explore alternate motives without changing the shipping model.
set -eu
cd "$(dirname "$0")/.."
out=engine/build
mkdir -p "$out"
node tools/wild.mjs
python3 tools/wild-train.py --out "$out/wild_base.inc" > "$out/base.json"
make -C engine build/wild-seed
engine/build/wild-seed 128 > "$out/encounters.jsonl"
python3 tools/wild-train.py --records "$out/encounters.jsonl" "$@" --out "$out/candidate.inc" > "$out/adjusted.json"
cat "$out/adjusted.json"
cp "$out/candidate.inc" engine/wild_weights.inc
node tools/wild.mjs --check
make -C engine all
