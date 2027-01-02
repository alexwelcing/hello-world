#!/bin/sh
# Always start from synthetic rewards. The seed collector and the resulting
# candidate use the same species registry, without requiring a prior release.
set -eu
cd "$(dirname "$0")/.."
out=engine/build
mkdir -p "$out"
node tools/wild.mjs
python3 tools/wild-train.py --save-baseline "$out/base.npz" --out "$out/wild_base.inc" > "$out/base.json"
make -C engine build/wild-seed
engine/build/wild-seed 448 > "$out/encounters.jsonl"
engine/build/wild-seed 64 448 > "$out/reserved.jsonl"
python3 tools/wild-train.py --baseline "$out/base.npz" --records "$out/encounters.jsonl" --field "$out/reserved.jsonl" \
  "$@" --out "$out/candidate.inc" > "$out/adjusted.json"
cat "$out/adjusted.json"
cp "$out/candidate.inc" engine/wild_weights.inc
node tools/wild.mjs --check
make -C engine all
