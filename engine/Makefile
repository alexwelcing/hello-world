comma := ,
# Override TOOLS with the absolute path to an existing pinned toolchain.
TOOLS ?= $(abspath ../../scratch/toolchain/ftlc/build)
FTLC ?= $(TOOLS)/stage1
CROSS ?= $(TOOLS)/cross-wasm32-wasi
CORE := wild.c help.c consign.c yard.c swarm.c letters.c field.c household.c caravan.c market.c bond.c moves.c practice.c pose.c county.c atlas.c handling.c compound.c physics.c dynamics.c garden.c wire.c progress.c den.c walk.c survey.c trail.c
HEADERS := wild_shapes.inc contact.inc anatomy.inc wild.h wild_cards.inc wild_policy.h wild_weights.inc help.h consign.h yard.h letters.h letters.inc field.h household.h caravan.h market.h bond.h moves.h pose.h catalog.h atlas.h handling.h compound.h physics.h dynamics.h api.h internal.h plots.h survey.h trail.h
FLAGS := -std=c23 -Wall -Wextra
EXPORTS := garden_stead garden_address garden_card garden_farm garden_init garden_step garden_get garden_morph garden_visit garden_buffer garden_save garden_load garden_record garden_replay

.PHONY: all test gcc bootstrap versions
all: build/garden.wasm build/garden
bootstrap:
	sh bootstrap.sh $(dir $(TOOLS))

build:
	mkdir -p build
build/garden.wasm: $(CORE) $(HEADERS) | build
	$(CROSS) $(FLAGS) -Os -mexec-model=reactor -Wl,--max-memory=16384000,-z,stack-size=8388608 $(addprefix -Wl$(comma)--export=,$(EXPORTS)) $(CORE) -o $@
build/wild-seed: $(CORE) $(HEADERS) wild_capture.c build/wild_base.inc | build
	$(FTLC) $(FLAGS) -O3 -DWILD_CAPTURE -DWILD_SEED $(CORE) wild_capture.c -lm -o $@
build/wild-pairs: $(CORE) $(HEADERS) wild_pairs.c | build
	$(FTLC) $(FLAGS) -O3 -DWILD_PAIRS $(CORE) wild_pairs.c -lm -o $@
build/wild-capture: $(CORE) $(HEADERS) wild_capture.c | build
	$(FTLC) $(FLAGS) -O3 -DWILD_CAPTURE $(CORE) wild_capture.c -lm -o $@
build/garden: $(CORE) $(HEADERS) cli.c | build
	$(FTLC) $(FLAGS) -O3 $(CORE) cli.c -lm -o $@
versions:
	$(FTLC) --version
	$(CROSS) --version
	sha256sum $(FTLC) $(CROSS)
build/check-survey: check-survey.c survey.c survey.h plots.h | build
	$(FTLC) $(FLAGS) -O3 survey.c check-survey.c -lm -o $@
build/trek-test: $(CORE) $(HEADERS) trek-test.c | build
	$(FTLC) $(FLAGS) -O3 $(CORE) trek-test.c -lm -o $@
build/dynamics-test: dynamics.c dynamics.h dynamics-test.c | build
	$(FTLC) $(FLAGS) -O3 dynamics.c dynamics-test.c -lm -o $@
build/compound-test: compound.c compound.h compound-test.c dynamics.c dynamics.h | build
	$(FTLC) $(FLAGS) -O3 dynamics.c compound.c compound-test.c -lm -o $@
build/physics-test: $(CORE) $(HEADERS) physics-test.c | build
	$(FTLC) $(FLAGS) -O3 $(CORE) physics-test.c -lm -o $@
build/crafts-test: $(CORE) $(HEADERS) crafts-test.c | build
	$(FTLC) $(FLAGS) -O3 $(CORE) crafts-test.c -lm -o $@
build/atlas-test: $(CORE) $(HEADERS) atlas-test.c | build
	$(FTLC) $(FLAGS) -O3 $(CORE) atlas-test.c -lm -o $@
build/census: county.c survey.c census.c api.h survey.h | build
	$(FTLC) $(FLAGS) -O3 county.c survey.c census.c -lm -o $@
build/move-test: $(CORE) $(HEADERS) move-test.c | build
	$(FTLC) $(FLAGS) -O3 $(CORE) move-test.c -lm -o $@
build/practice-parity: $(CORE) $(HEADERS) practice-parity.c | build
	$(FTLC) $(FLAGS) -O3 $(CORE) practice-parity.c -lm -o $@
build/letters-test: $(CORE) $(HEADERS) letters-test.c | build
	$(FTLC) $(FLAGS) -O3 $(CORE) letters-test.c -lm -o $@
test: all build/support-test build/consign-test build/yard-test build/swarm-test build/letters-test build/household-test build/caravan-test build/market-test build/bond-test build/bond-parity build/bond-wire-test build/move-test build/practice-parity build/crafts-test build/census build/atlas-test build/journey build/check-survey build/trek-test build/dynamics-test build/physics-test build/compound-test
	build/support-test
	build/consign-test
	build/swarm-test
	build/yard-test
	node yard-parity.mjs
	node yard-parity.mjs --support
	build/letters-test
	build/household-test
	node household-parity.mjs
	build/caravan-test
	node caravan-parity.mjs
	build/market-test
	node market-parity.mjs
	build/bond-test
	build/bond-wire-test
	node bond-parity.mjs
	build/move-test
	node moves-parity.mjs
	build/census
	build/crafts-test
	build/atlas-test
	build/compound-test
	build/dynamics-test
	build/physics-test
	build/garden test
	build/journey
	build/trek-test
	node parity.mjs
	node crafts-parity.mjs
GCC_FLAGS := $(FLAGS) -Werror -pedantic-errors -O2 -fsanitize=undefined -fno-sanitize-recover
build/yard-test: $(CORE) $(HEADERS) yard-test.c | build
	$(FTLC) $(FLAGS) -O3 $(CORE) yard-test.c -lm -o $@
build/swarm-test: swarm.c yard.h swarm-test.c | build
	$(FTLC) $(FLAGS) -O3 swarm.c swarm-test.c -o $@
gcc: | build
	gcc $(GCC_FLAGS) $(CORE) consign-test.c -lm -o build/gcc-consign
	build/gcc-consign
	gcc $(GCC_FLAGS) $(CORE) support-test.c -lm -o build/gcc-support
	build/gcc-support
	gcc $(GCC_FLAGS) $(CORE) yard-test.c -lm -o build/gcc-yard
	build/gcc-yard
	gcc $(GCC_FLAGS) swarm.c swarm-test.c -o build/gcc-swarm
	build/gcc-swarm
	gcc $(GCC_FLAGS) $(CORE) letters-test.c -lm -o build/gcc-letters
	build/gcc-letters
	gcc $(GCC_FLAGS) $(CORE) household-test.c -lm -o build/gcc-household
	build/gcc-household
	gcc $(GCC_FLAGS) $(CORE) caravan-test.c -lm -o build/gcc-caravan
	build/gcc-caravan
	gcc $(GCC_FLAGS) $(CORE) bond-test.c -lm -o build/gcc-bonds
	build/gcc-bonds
	gcc $(GCC_FLAGS) $(CORE) bond-wire-test.c -lm -o build/gcc-bond-wire
	build/gcc-bond-wire
	gcc $(GCC_FLAGS) $(CORE) move-test.c -lm -o build/gcc-moves
	build/gcc-moves
	gcc $(GCC_FLAGS) $(CORE) crafts-test.c -lm -o build/gcc-crafts
	build/gcc-crafts
	gcc $(GCC_FLAGS) dynamics.c compound.c compound-test.c -lm -o build/gcc-compound
	build/gcc-compound
	gcc $(GCC_FLAGS) dynamics.c dynamics-test.c -lm -o build/gcc-dynamics
	build/gcc-dynamics
	gcc $(GCC_FLAGS) $(CORE) physics-test.c -lm -o build/gcc-physics
	build/gcc-physics
	gcc $(GCC_FLAGS) $(CORE) atlas-test.c -lm -o build/gcc-atlas
	build/gcc-atlas
	gcc $(GCC_FLAGS) $(CORE) cli.c -lm -o build/gcc
	build/gcc test-gcc
	gcc $(GCC_FLAGS) $(CORE) journey.c -lm -o build/gcc-journey
	build/gcc-journey test-gcc

.PHONY: stress endurance physics-endurance
physics-endurance: build/physics-test
	build/physics-test --endurance

endurance: build/journey
	build/journey --endurance

stress: build/garden.wasm
	node stress.mjs

build/journey: $(CORE) $(HEADERS) journey.c | build
	$(FTLC) $(FLAGS) -O3 $(CORE) journey.c -lm -o $@

build/bond-wire-test: $(CORE) $(HEADERS) bond-wire-test.c | build
	$(FTLC) $(FLAGS) -O3 $(CORE) bond-wire-test.c -lm -o $@
build/bond-test: $(CORE) $(HEADERS) bond-test.c | build
	$(FTLC) $(FLAGS) -O3 $(CORE) bond-test.c -lm -o $@
build/bond-parity: $(CORE) $(HEADERS) bond-parity.c | build
	$(FTLC) $(FLAGS) -O3 $(CORE) bond-parity.c -lm -o $@
build/household-test: $(CORE) $(HEADERS) household-test.c | build
	$(FTLC) $(FLAGS) -O3 $(CORE) household-test.c -lm -o $@
build/caravan-test: $(CORE) $(HEADERS) caravan-test.c | build
	$(FTLC) $(FLAGS) -O3 $(CORE) caravan-test.c -lm -o $@
build/market-test: $(CORE) $(HEADERS) market-test.c | build
	$(FTLC) $(FLAGS) -O3 $(CORE) market-test.c -lm -o $@

build/consign-test: $(CORE) $(HEADERS) consign-test.c | build
	$(FTLC) $(FLAGS) -O3 $(CORE) consign-test.c -lm -o $@

build/support-test: $(CORE) $(HEADERS) support-test.c | build
	$(FTLC) $(FLAGS) -O3 $(CORE) support-test.c -lm -o $@

# Offline skeletal overlays for rig authors. Not part of the shipped module.
build/contacts.wasm: $(CORE) $(HEADERS) | build
	$(CROSS) $(FLAGS) -DWILD_INSPECT -Os -mexec-model=reactor -Wl,--max-memory=16384000,-z,stack-size=8388608 $(addprefix -Wl$(comma)--export=,$(EXPORTS)) $(CORE) -o $@

build/contact-lab: $(CORE) $(HEADERS) contact_lab.c | build
	$(FTLC) $(FLAGS) -O3 $(CORE) contact_lab.c -lm -o $@
