# Mercy Switch on one server

**Spend the $20 on a common world clock and fast delivery.** Keep the player’s phone in charge of movement, collisions, voices, relationships and ownership. An occasional radio dispatch can make a drought the same event for every player. A missed packet should never hang a jump or spoil a save.

## What the prototype does

Run `node tools/switch-board.mjs` under Node 24. Open [the county wire](http://127.0.0.1:8080/api/v1/mercy-switch) or fetch it with a single HTTP GET. The signed-out prototype needs no dependencies, disk, secrets, or login. There is no network code in the game for this service yet. No backend or Hosting rewrite has been provisioned by this work.

* The clerk issues one public bulletin every five minutes, derived lazily from UTC. Its day is the issue number since January 1, 2027 UTC, beginning at 1. Responses have version 1, seed 42, bounds in Unix milliseconds, current weather and a forecast for the following issue. Weather codes 0–3 mean clear, dust, black blizzard and rain. The weather mixer follows FTLC.
* Next dawn’s board gives the relief kitchen’s meal demand and two freight forecasts. In a black blizzard, five meals are needed. Two lots of lamp oil can come in if the signal is lit. Keeping it dark stops the train entirely. The board sends both outcomes so the server never has to ask what anyone did. A client's local pump, pantry, signal, prices, debts and delivery records remain authoritative for its own game.
* Two readers see the same issue without any server memory of their visits. Cache expiry stops at the next boundary. A conditional GET can return 304. No user identifiers, cookies, location, inventories or snapshots belong in requests. Managed platform request logs can still carry normal HTTP metadata.

## How to add it to a later build

1. Serve game files and the service worker from existing global Firebase Hosting. Forward only the exact API route to a single **request-billed Cloud Run service in Iowa, us-central1**. Use one Node process, 1 vCPU, 512 MiB, concurrency 100, minimum instances 0, service-level maximum 1, a 5-second timeout and no CPU boost. Use a small image in the same region. Use the intended public access path only after authorization. Keep any private deployment separate.
2. At entry and once every five active minutes, fetch the bulletin in the background. Add a small random delay after each boundary to spread demand. Stop when hidden. Cap retries to one per failed interval and keep the last valid issue on-device. Never retry in the rendering loop.
3. For a future opt-in shared county, validate the schema, monotone issue number, cargo counts and weather. Commit the accepted issue once at a native dawn through the same replay journal as other inputs. Make the issue ID part of the checkpoint before granting any effect. Replay those recorded fields, never a fresh HTTP response. Decline stale or duplicate issues. In offline play retain the local calendar and avoid back-filling missed rewards.
4. Monitor observed transfer and failures after a trial. A store shared between players would require persistent transaction records, conflict rules and separate access controls. This read-only wire deliberately keeps all trading local. No database, dedicated VM, WebSocket, AI endpoint, or GPU is required for this workload.

## What $20 covers

One planning exercise for a 730-hour month. A normal month averages 10 simultaneous players and peaks at 100. A deliberately severe comparison keeps 100 active every minute. Each session lasts 30 minutes and makes six bulletin reads, plus a 10% retry allowance. At a steady 100 players this is about **0.37 requests per second** before shared cache hits. The API must also handle a synchronized burst of 100.

Assume 25% of launches transfer 1.5 MiB each for a new client, including allowance for both initial load and offline installation. Cached launches transfer 0.025 MiB. Each wire request allows 2 KiB delivered and 2 KiB logged. Reserve 0.2 active instance-seconds per request even when requests overlap, plus three seconds for one cold start each hour. Files and container images each retain 1 GiB. Build locally and upload once, with $0 in paid build time assumed.

| Monthly item | 10 average, 100 peak | 100 continuous |
|---|---:|---:|
| Sessions | 14,600 | 146,000 |
| API requests including retries | 96,360 | 963,600 |
| Cloud Run active seconds | 21,462 | 194,910 |
| Cloud Run CPU and memory | $0.54 | $4.92 |
| Cloud Run requests | $0.04 | $0.39 |
| Game transfer through Hosting | $0.84 | $8.42 |
| API transfer, both legs allowed | $0.05 | $0.47 |
| Cloud Logging | $0.09 | $0.92 |
| Hosting and image retention | $0.13 | $0.13 |
| **Total from unrounded rates** | **$1.69** | **$15.24** |

**Transfer is the constraint.** At 100 continuous players, cold installations on every visit would push this example to about $38.90. At the assumed bundle size the $20 line is near 40% cold launches. Stream optional scenery only when visited, reuse geometry, warm the service worker cache and retain the playable offline build. Keep the remaining $4.76 in the heavy scenario for variance. No hard spending cap is implied. Cloud Run can briefly exceed its maximum during maintenance or replacement. A scale-to-zero service may have cold starts or queue excess requests.

The [Google Cloud Billing Catalog](https://cloud.google.com/billing/docs/reference/rest/v1/services.skus/list) supplied these North American USD rates effective January 1, 2027 at 08:00 UTC via managed OIDC. The estimates assume no shared free allowances, credits or discounts. Transfer between Hosting and the service is conservatively charged at the internet rate as well as delivery through Hosting. Actual routing, caching, browser updates, cold starts, retries, traffic mix, automated clients, regional pricing and retention can change the result. Taxes, support, unrelated services, existing account charges and future player storage are outside this workload.

| Product and SKU | Planning rate |
|---|---:|
| Cloud Run CPU 4856-B847-F1EB | $0.000024 per vCPU-second |
| Cloud Run memory 02A2-9231-36A6 | $0.0000025 per GiB-second |
| Cloud Run requests 2DA5-55D3-E679 | $0.40 per million |
| Cloud Run North American egress DDFD-AE42-E219 | $0.105 per GiB |
| Firebase Hosting transfer 5DF2-5F92-77F0 | $0.15 per GiB |
| Firebase Hosting storage 6B36-F770-533F | $0.026 per GiB-month |
| Artifact Registry storage 8502-299A-ABAF | $0.10 per GiB-month |
| Cloud Logging 143F-A1B0-E0BE | $0.50 per GiB |

## Local test

Run `node tests/switch-board.mjs`. With a current `engine/build/garden.wasm`, add `--wasm` to compare weather, next train and relief demand against the native contract. The test uses an isolated server process, drives the issue clock across boundaries and opens 100 independent keep-alive clients against loopback. Each wave requests a new issue. Only the test harness can set the synthetic clock.

The FTLC Wasm comparison matched 50 issues for weather, freight and meal demand. Node 24.22.3 handled 5,000 of 5,000 full responses in 50 waves on the shared Linux development machine. Peak open connections reached 100. Median latency was 10.18 ms, p95 was 39.99 ms and p99 was 69.32 ms. The largest JSON body was 189 bytes. Server RSS after the run was 56.60 MiB. These are client-observed loopback measurements including scheduling and connection setup. The machine had a four-core CPU quota shared with other workloads. No deployment, TLS, cellular network, CDN, hosted cold start or phone rendering was involved. The benchmark validates the protocol and burst handling locally. A live regional service would need its own timing check.

A second run pinned **both** the server and the load generator to one logical CPU with Linux `taskset`. All 5,000 responses passed, 100 peak connections, 13.11 ms median, 34.21 ms p95 and 107.75 ms p99. Server RSS ended at 53.54 MiB. The two runs illustrate scheduling variability on the shared machine.
