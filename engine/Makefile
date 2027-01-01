comma := ,
# Override TOOLS with the absolute path to an existing pinned toolchain.
TOOLS ?= $(abspath ../../scratch/toolchain/ftlc/build)
FTLC ?= $(TOOLS)/stage1
CROSS ?= $(TOOLS)/cross-wasm32-wasi
CORE := garden.c wire.c progress.c den.c walk.c survey.c trail.c
HEADERS := api.h internal.h plots.h survey.h trail.h
FLAGS := -std=c23 -Wall -Wextra
EXPORTS := garden_init garden_step garden_get garden_morph garden_visit garden_buffer garden_save garden_load garden_record garden_replay

.PHONY: all test gcc bootstrap versions
all: build/garden.wasm build/garden
bootstrap:
	sh bootstrap.sh $(dir $(TOOLS))

build:
	mkdir -p build
build/garden.wasm: $(CORE) $(HEADERS) | build
	$(CROSS) $(FLAGS) -Os -mexec-model=reactor -Wl,--max-memory=16777216,-z,stack-size=131072 $(addprefix -Wl$(comma)--export=,$(EXPORTS)) $(CORE) -o $@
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
test: all build/journey build/check-survey build/trek-test
	build/garden test
	build/journey
	build/trek-test
	node parity.mjs
gcc: | build
	gcc $(FLAGS) -Werror -pedantic-errors -O2 -fsanitize=undefined -fno-sanitize-recover $(CORE) cli.c -lm -o build/gcc
	build/gcc test-gcc
	gcc $(FLAGS) -Werror -pedantic-errors -O2 -fsanitize=undefined -fno-sanitize-recover $(CORE) journey.c -lm -o build/gcc-journey
	build/gcc-journey test-gcc

.PHONY: stress endurance
endurance: build/journey
	build/journey --endurance

stress: build/garden.wasm
	node stress.mjs

build/journey: $(CORE) $(HEADERS) journey.c | build
	$(FTLC) $(FLAGS) -O3 $(CORE) journey.c -lm -o $@
