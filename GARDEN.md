# FTLC Garden

Two friends live on opposite banks of a stream. This first slice is a deterministic test of what a resident can see and remember. There is no trained controller, cloud inference or player account.

## Play

[Play on your phone](https://ftlc-garden-dev.web.app/). The development build is public and requires no login. Open it in your regular browser to keep both visits in the same storage profile.

For local play, the packaged build only needs Node 24. From its extracted folder run `node tools/serve.mjs` and open [the garden](http://127.0.0.1:4173/). Keep the same browser profile, hostname and port for both visits. IndexedDB and the service worker are origin-specific. A current WebGL 2 browser with site storage enabled is required.

1. Watch the seed drift. Tap Pip or Brin to greet them. The eye hides the controls. Tap anywhere to bring them back. The top right controls enable water sounds and calls, toggle captions, adjust motion and pause the visit.
2. Tap **Offer reed** or drag it to Pip. You can recall it before Pip takes interest. After about eight active seconds, look for the reed across the current and Brin watching from the other bank.
3. After the catch, check **Ready offline** in Garden settings. Close the tab, go offline and reopen the same address. **Next visit** also works without leaving the page. The old reed is gone. Give Brin ten seconds to choose and try the green one.
4. Open the book and choose **Reed experiment**. Start a screened, memory-disabled or no-demonstration trial. Use **Next visit** for practice. Reloading returns to the home garden. A practice restart replaces only that practice condition. The journal explains which events were visible.

Export the garden before clearing site data or changing browsers. Import validates the 131,584-byte envelope, both residents and the current condition before replacing the active visit. Clearing the browser profile can lose local saves.

## Build from the chao-garden branch

Use x86-64 Linux with AVX2, Git, GNU Make, GCC/G++ 14 or newer with static libraries, Node 24, npm and Chromium. The bootstrap builds the [pinned FTLC compiler](engine/README.md) and its Wasm cross compiler outside the repository. Skip it on a prepared workstation.

```sh
npm ci
make -C engine bootstrap
make -C engine all
npm run build
npm start
```

Run the checks from the same directory. Set `CHROMIUM` if the executable is outside `/usr/bin/chromium`. Test commands manage a separate loopback service on port 4198. Override it with `TEST_PORT` if needed. Restart any previously launched game server after a rebuild because it keeps a fixed release in memory.

```sh
npm test
npm run measure
```

The first command runs the FTLC, GCC sanitizer and Wasm tests, growth fixtures, touch adapter, worker failure checks, browser replay and two-visit UI test. It intentionally crashes a disposable Chromium renderer after an acknowledged award, then starts an offline browser on that test profile. The second command runs 30 cold browser contexts and 100 greeting taps. Logs, screenshots, and timings live under `test-results/`. With the local server running, `node tests/capture.mjs` records both visits using the on-screen Next visit control and system FFmpeg.

## Implementation status

- **C02, C03, GCP-01, WEB-13/15–17**. Native FTLC and FTLC Wasm share [the simulation](engine/garden.c), [wire codec](engine/wire.c) and frozen replay input. [The evidence](engine/evidence.json) includes every import, ten canonical checkpoint digests, paired estimates and the seed-42 side-by-side trace. The corrected 60/20/4 Hz clocks govern active time. The Wasm worker owns all consequential state. No floating-point renderer result commits a reward.
- **P03, SHOAL-01–03, MODEL-02/06/08**. The two 18-joint procedural rigs use 256-point body cages, dual-quaternion skinning, authored hand targets, gaze, blink, frond motion and distinct markings. Eleven maturity samples exercise both mesh tiers. The fixed-camera shore is built as 3D geometry, then cached with depth. The stream, butterflies, residents, grip and seed animate live. WebGPU is probed. WebGL 2 is the shipping renderer. Long-term growth, full native graphics libraries, human recognition studies, continuous physics and trained motion remain open.
- **P04, WEB-01–09/14**. A single transaction commits the milestone, ownership, action trace, prior generation and pending operation before success is shown. This is local persistence. The controller implements the CPU input path for coalesced events, two pad anchors, binary16 packets, hit testing, cancellation and accessible controls. The 64-slot two-pad ring uses 4,128 bytes including its header. The separate game's combat model, GPU inference and training factory are outside this build.
- **P01, P02, P05**. [Firebase Hosting](deploy/README.md) serves the public development build. The original private Cloud Run path remains unprovisioned. See [costs and access](deploy/COSTS.md). There is no cloud backup, billing change, IAM change or GPU spending.
- **WEB-11/12**. The timing harness uses a 390 × 844 emulated viewport and CDP throttling on a loopback page. The browser process stays warm between fresh contexts. The page target is throttled to 10 Mbit/s with 80 ms latency. This cannot guarantee identical throttling on service worker and worker subrequests. The accepted-offer time includes automation, input dispatch, the worker and IndexedDB confirmation. Greeting feedback measures the event timestamp to the first animation-frame callback with the heart applied. It cannot measure display scanout. Frame intervals count actual submitted scene frames, excluding the first five. Real Safari and Android testing, 100-tap testing with eight residents, and the 20-minute eight-resident thermal run are pending.

## Next checkpoint

On a real phone, repeat the two-visit sequence with networking disabled before the second launch. Check how easily the player notices Brin's glance and grip with the labels hidden. Keep saves on the same browser and origin. Export before clearing browser storage or moving to another device.
