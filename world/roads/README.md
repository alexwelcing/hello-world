# The Third Wagon

A letter from Ada Pike sends Pip and Brin looking for a family who missed supper. By the time the last seeds reach Reed Bend they will have followed a crate through two scales, a freight ledger and a harvest claim. Look for the watch in the basket.

### How to play

At Reed Bend touch **Mail** and **Break the seal**. The [field guide](../../GARDEN.md) explains the gestures. The pinned correspondence and the standing work slip can advance together. The sealed envelope marks changes, and the clock still runs when a letter is unfolded. A player can ignore the entire route.

### What is on the road

| Chapter | County | Letter book | Question |
| --- | ---: | --- | --- |
| 1 | 501 | The Hatch at Mercy Switch | Who stopped coming to the kitchen? |
| 2 | 11 | Six Feet of Water | Where did the water stop? |
| 3 | 35 | Three Knots on the Night Wire | Who crossed out the stops? |
| 4 | 2 | A Ticket for the Wash | What can a wash ticket prove? |
| 5 | 6 | Both Ways Up | Why does one crate have two prices? |
| 6 | 7 | The Line Through the Scale | Who pays for the weight of the box? |
| 7 | 112 | A Rope Between Houses | Who gets through a wall of dust? |
| 8 | 15 | A Fair in Stubble | What changes hands at the fair? |
| 9 | 961 | Change for Seven | Whose name keeps appearing on the paper? |
| 10 | 921 | The Empty Pail | Who owns a harvest that has yet to grow? |
| 11 | 420 | The Third Set of Tracks | Can an independent wagon get through? |
| 12 | 379 | The Dry Side of the Rope | Who can take the next load? |
| 13 | 80 | The Weight in the Shade | Which claims survive a public weighing? |
| 14 | 975 | The Weight of a Name | How many times was the same load counted? |
| 15 | 501 | Below the Kitchen Window | What comes back to the kitchen in spring? |

The 150 main letters have 767 steps. Every second one unlocks an optional letter, 75 in all with 270 steps. Another 150 households have four requests apiece. Another 150 work slips each have four tasks, bringing the total to 2,237 steps. There are 152 two-way decisions with distinct responses. The next chapter's third letter carries a margin note about a choice in the preceding chapter. The final letter book preserves all fifteen notes.

The writing describes the wider world through correspondence. The correspondents need not be the two procedurally generated residents you meet at an address. The route and text are authored. The recipients, stock, weather, trust, trading, travel, courses and care actions run in the existing simulation. There are no new character rigs or custom stages per letter. Branches rejoin the common route.

### Pacing and evidence

Four five-minute market days per main letter across 150 letters gives a **50-hour design pace**. Try one rural call and one work slip stamp per day, the main tasks between visits and a side trip every second letter. These are suggested departures, with early pickup and fast dawn deliberately available. Free exploration, quiet time and ordinary play are included in that clock. The writing is much shorter to read straight through. Human playtime remains unmeasured. The simulated courier can rush all the way through without stopping to read. A run that skips dawn measures coverage, never the duration of a campaign.

### Authoring

* A numbered JSON file holds a chapter. Keep the chapter, episode and step order stable for existing saves. A step is an action code and the line seen before acting. A fork joins two codes with a vertical bar and appends the two replies in order. Include an unconditional way through. Stock, daily work quotas and winning a course can lock one arm.
* Use `visit.501.3`, `greet.501.3`, `pip.501.3`, `brin.501.3`, `give.501.3` or `buy.501.3` for a farm action. A parcel such as `drop.501.3.fiber.2` debits the bag in that yard. Surplus above 18 lots goes directly into the work and is counted separately. Other verbs are in [the compiler](../../tools/roads.mjs).
* The matching [rural file](../rounds) has ten entries in chapter order. Each has a title, farm number and four pairs of shorthand verb and line. Local visits share that chapter's county. Use a quantity like `fruit.2` for a parcel. Each round needs a delivery and a unique address. A completed round makes the household eligible to send one fruit at a short dawn. Across the entire network, only one such lot can move each morning, after the kitchen's normal draw and before meals are served. Six lots must remain and both residents must have hunger below 500.
* The [work slips](../shifts) are optional challenges in episode order. Each row has a title, opening, four distinct actions in order and a closing line. Verbs are listed in the compiler. At least one action per slip must involve a trade, a service, a social invitation, a trail or a course win. For a perfect Basket Run, take all three catches. For a freight stamp, bring the load back and collect payment. A lesson or bout requires an invitation, and the other monster may still decline. Delivering one item can earn credit toward both the letter and a job. Both observe the same accepted debit. Finish and sign a slip to pick up older unfinished work. The current main letter always gets first priority.
* [Echoes](../echoes.json) has one triple per chapter with the main letter number (1–10) and two possible later memories. Text changes are safe. Reordering steps, changing quantities, or moving a fork requires a save migration.
* The compiler builds native task tables. The renderer uses the same corpus. Post data occupies 573 bytes of reserved space in the ROAD section, beginning with PST1. Inactive saves retain their original bytes. No text enters the save. The worker checks the current post serial and site before a parcel can be committed.

### Reproduce

Use the [repository toolchain](../../GARDEN.md). From the root after editing the JSON run

```sh
node tools/roads.mjs
make -C engine all build/letters-test
engine/build/letters-test
node tools/roads.mjs --check
node tests/letters-run.mjs
node tests/letters-run.mjs --conditional
node tests/letters-run.mjs --reverse
node tests/letters-run.mjs --rounds
node tests/letters-run.mjs --long
node tests/letters-run.mjs --long --reverse
node tests/letters-run.mjs --long --calendar
node tools/build.mjs
```

The long route completes all optional content. The calendar flag lets ordinary motor ticks reach each new dawn and reports waiting time separately. The conditional run takes all 152 first arms including trade, freight and course wins. The reverse run takes all 152 second arms. Each run reloads every completed letter and compares every byte. It then replays the entire WebAssembly action and decision trace through the native FTLC executable, checking every decision and comparing the final save. These checks cover the two outcomes of each fork independently. They do not enumerate all combinations. The native unit test exercises both branches of the opening decision and failure cases. Serve the built game with `node tools/serve.mjs`, then run `node tests/worker.mjs` and `node tests/letters-touch.mjs` in another terminal for the browser and offline checks.
