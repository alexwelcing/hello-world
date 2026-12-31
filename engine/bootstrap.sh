#!/bin/sh
# Linux x86-64, GCC 14+ bootstrap following upstream docs/build.md.
set -eu
revision=7233e2ee3a1d51f7301efe9fee13c26480c48b9e
dir="$1"
if [ ! -d "$dir/.git" ]; then
    git clone --no-checkout https://github.com/rysana-os/ftlc.git "$dir"
    git -C "$dir" checkout --detach "$revision"
fi
cd "$dir"
test "$(git rev-parse HEAD)" = "$revision" || { echo 'Wrong FTLC revision' >&2; exit 1; }
git diff --exit-code --quiet HEAD -- src || { echo 'Modified FTLC sources' >&2; exit 1; }
mkdir -p build/gen
g++ -std=c++23 -O0 -w -Isrc src/tools/mkembed.cpp -static -o build/mkembed
build/mkembed src build/gen
g++ -std=c++23 -O0 -w -Isrc -Ibuild/gen src/tools/mkimage.cpp -static -o build/mkimage
build/mkimage build/gen/libimage.bin build/gen/libimage_embed.cpp
g++ -std=c++23 -O0 -w -Isrc -Ibuild/gen src/unity.cpp -static -o build/stage0
build/stage0 -std=c++23 -O3 -Isrc -Ibuild/gen src/unity.cpp -static -o build/stage1
target=wasm32-wasi
gen=build/gen/$target
defines="-DFTL_ARCH_WASM32 -DFTL_OS_WASI"
mkdir -p "$gen"
build/mkembed src "$gen" "$target"
build/stage1 -std=c++23 -O3 $defines -Isrc -I"$gen" src/tools/mkimage.cpp -o build/mkimage-"$target"
build/mkimage-"$target" "$gen/libimage.bin" "$gen/libimage_embed.cpp"
build/stage1 -std=c++23 -O3 $defines -Isrc -I"$gen" src/unity.cpp -static -o build/cross-"$target"
build/stage1 --version
build/cross-"$target" --version
