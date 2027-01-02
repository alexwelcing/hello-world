# FTLC Garden

Pip and Brin live on opposite banks of Reed Bend. Raise them together, travel along the estuary and watch what they remember when they return. All decisions run on the device. Pip and Brin retain their deterministic controller. Wild visitors use twenty small, offline-trained models. Play requires no account.

## Play

[Play on your phone](https://ftlc-garden-dev.web.app/explore.html). The development site is public and requires no login. Use the same browser and profile for each visit. If upgrading, close any other garden tab first. The link checks the offline files and opens the garden at the same origin. You can begin exploring immediately.

For local play, the packaged build only needs Node 24. From its extracted folder run `node tools/serve.mjs` and open [the garden](http://127.0.0.1:4173/). Keep the same browser profile, hostname and port for both visits. IndexedDB and the service worker are origin-specific. A current WebGL 2 browser with site storage enabled is required.

### Close quarters

[Watch Brin meet Flood Gate at the Survey Office](https://ftlc-garden-dev.web.app/contact.html) or visit the [same farm locally](http://127.0.0.1:4173/contact.html). On a fresh visit, give them a few seconds without touching the screen. Watch Brin set both paws and look for the check in Flood Gate’s stride. The camera follows the pair. This is an ordinary farm with a persistent save. Actions, fatigue and returning visits can change the result.

Hold and release on a charging animal to meet it with the selected monster’s paws. Swipe sideways to try to interrupt a wind-up. A high strike can catch the head, a passing shoulder can simply brush by and a blocked attacker has to recover its footing. In **Tracks** on other farms, tap the eye to watch without the controls. Tap anywhere to bring them back. Reduced motion keeps the wider view.

### In good company

[Meet Spillway at the hay barn](https://ftlc-garden-dev.web.app/company.html) or [open the local build](http://127.0.0.1:4173/company.html). Tap a creature to toss a fruit. **Swipe down on whoever eats it** once the yard quiets down. A visitor can turn down your invitation. Try again when it has rested. Only one wild friend travels with Pip and Brin at a time.

Tap the kerchief beside your companion’s name for a closer view. Tap it again to see the whole band. **Ride to Coal Creek**. Watch how your friend responds when a local winds up an attack. Food can be saved and shared. A friend must get close enough to block a charge or persuade the attacker to back off.

Use **Take home** to revisit the original band. To part at your next departure, hold your companion’s body for one second and release. Repeat to call them back before you leave. Your friend keeps its memories at its home farm. An ordinary hold still guards. The [field guide](world/wild/FIELD.md) has the full set of gestures.

### Twelve ranges

[Ride from Red Earth](https://ftlc-garden-dev.web.app/rail.html) or open [the local orchard](http://127.0.0.1:4173/rail.html). Look for Bobbin, the little stag, and toss a fruit at its feet. Another mouth might reach it first. An animal that trusts the pair can help a tired companion. When you take the **Ride to** sign to Salt Fork, use **First stop** to come back and see what they remember.

Each starting address has its own local save. Stay on the same route to build up one history through twelve ranges. **Follow trail** explores nearby farms. The rail sign crosses to another region in an instant. **Stand down** leaves the band foraging while you meet the household. **Tracks** works at trading farms in the ordinary garden too. A [busier hay barn](https://ftlc-garden-dev.web.app/rail.html?wild=694-7) has six visitors.

Tap to feed, swipe down to offer an open paw, swipe sideways to sweep, or hold to guard. At 6 XP, swipe up to vault. Watch the pantry. Scratching gives you about two seconds to intervene before a raider takes a real piece of the family's fruit.

The [field guide](world/wild/FIELD.md) describes the twenty attack mechanics and their warning signs. The 512 named species share twenty articulated families, eight coat patterns and twenty offline-trained policies. For a new batch, run `npm run --silent wild:brief -- 15` and give each author one [assignment](world/wild/README.md). After building the engine, try `node tools/wild-find.mjs 241` for a real address. The [training workshop](world/wild-goals/README.md) covers motives and fitting models to simulated outcomes.

### One shipment, two visits

[Take the road](https://ftlc-garden-dev.web.app/shipment.html?shipment=seen) in a separate, persistent garden. At the ruts, tap **Cut chain**. Wait for the striker to fall, tap **Lift crate**, then **Go around**. Watch their paws as they turn. Wait until the fruit reaches the trail and **To farm** appears.

Close the tab. Reopen the same link in the same browser, then tap **To farm** while the pair are on the road. Look for the fruit at the packing house. Give Pip and Brin a little room. When Pip takes up a different load, Brin may come alongside. A helper needs a free paw, a clear path and time to reach the other monster. A physical return to the farm counts as a new visit even if you kept the tab open.

[Block the witness](https://ftlc-garden-dev.web.app/shipment.html?shipment=unseen) or [keep the memory but disable recall](https://ftlc-garden-dev.web.app/shipment.html?shipment=forget) to compare the same trip. Each link has its own save and resumes on reload. For a fresh trial use a fresh browser profile. For local play add `?shipment=seen`, `?shipment=unseen` or `?shipment=forget` to the root address.

The ordinary garden uses the same rules. A heavy shove in the den can matter on a distant farm. Try taking loads for two different couriers at Mercy Switch. The work comes out of a real surplus, and helping divides the effort. Watch for the farm workers who remember who brought a meal. They may have eaten, put it away or traded it on before you return. A lost load can make traders wary of that county.

Each monster remembers eight recent helping episodes. The world keeps sixteen lot records with open loads and the Yard lot protected. Food, fatigue and personal trust continue to change after an old record rolls off. See the [experiment and replay checks](engine/README.md#one-shipment-two-visits).

### Clatter Yard

[Start a fresh practice run](https://ftlc-garden-dev.web.app/explore.html?yard=practice) or [keep a separate yard save](https://ftlc-garden-dev.web.app/explore.html?yard=1). On a local build append `?yard=practice` or `?yard=1` to the garden URL. Both use the ordinary simulation and stop on the ruts to let you watch. Neither overwrites your home garden. Practice starts over on reload. The other link resumes where you left it, even after you have gone past the yard.

On your own journey, open Mercy Switch or the mail first, visit County 921, Farm 4 and take **Follow trail**. The camp can appear halfway to the next farm if a surplus fruit shipment, a paid crew and pantry space are available. Ignore it to keep walking. Take **Previous farm** from the next yard to see what remains.

* **Cut chain**, then **Lift crate**. Wait for the striker to fall. Once both monsters have a grip, **Go around** takes the long way south of the tree. **Deliver** heads straight back. **Set down** leaves the load where it lands.
* **Lure** spends one of your fruit to draw the downhill broods away. The crew still wants the crate. A load on its way to the wagon can be taken back.
* Hold clear ground to move, tap to jump or swipe sideways to sweep. A second tap in the air needs 2 XP and a downward dive needs 6 XP. While carrying, swipe sideways as a charge winds up to brace instead. After a clean hit the pair can lose the load. **Trail** abandons the attempt and leads both monsters back.
* A rescued lot goes to the Farm 4 pantry. A load lost at the wagon feeds the crew. There is one consignment in this first yard. Retracing cannot pay it out again.

The [field study](research/camps/README.md) describes the broader proposal. The playable version uses 24 rattlebacks and three hired workers on one surveyed road. Its crew and colony use deterministic rules. The larger travelling columns and procedural camp network remain future work.

### Play where you stand

Turn the painted trail sign by swiping it or tapping either arrow. Tap the wood to take the path it points to. Hold a name to rest, drag fruit to one monster to feed them or send the ball their way. A tap on either object uses the monster with the outlined diamond. Touch a monster to greet them and see their condition. When a reed or a task occupies them, wait for them to finish.

Tap the speaker to toggle sound, or hold it for captions. Tap pause to freeze the clock, or hold it to reduce motion. Hold the windmill in the upper left to save a copy. Swipe up on it to select a file and hold the replacement notice to confirm. A tap cancels. Keyboard alternatives include Shift+S to save, Shift+I to restore, P for pause, R for rest, N for names and Shift+Enter for a focused hold control. The browser's file picker is the only external interface for restoring a file.

### The Third Wagon

**Tap the envelope marked Mail on the left at Reed Bend.** Choose **Break the seal**. Ada has two bowls and a locked kitchen. Take the Honey Orchard postmark, pick fruit at the mill, return to the Bend and open the envelope again. You can work at Ada’s hatch or share an apple directly with the household at Farm 1. Whichever you actually do first becomes part of this garden’s history.

* Fold the letter with **×**. Follow its instructions in the world. A mark on the envelope means the post has changed. From the Bend, a farm address takes you to the yard. There, touch a worker’s name and greet, share or trade. For a parcel, open Mail in that yard and touch **Deliver**. Return to the Bend before setting off for a different address.
* The name below the letter leads to a household’s four rural requests. **Main road** takes you back. Of these letters only the pinned thread earns credit, even when the paper is folded. Families that finish their round can lend spare fruit to the kitchen when other households are hungry.
* Read below the dotted line for **The long way**. This optional four-part job can earn a stamp at the same time as a letter. In *A Bowl with a Foot*, the apple for the farm can also serve as lunch for the pot mender. Weave some fiber and work at Ada’s hatch to finish the job. **Sign the slip** after the fourth stamp. Each main letter brings a fresh job. Earlier work stays available after you close the new one.
* Another side letter arrives for each pair of main letters you seal. Unfinished requests wait for you. Follow the post at one rural call per day and one main letter every four days, or collect early. You can keep visiting the farms after the last reply.
* [Writing, rebuilding and testing the campaign](world/roads/README.md) includes the chapter directory and pacing assumptions.

### Mercy Switch · western Kansas, 1935

The bank closed the elevator. Its badger clerk still buys cord and feeds whoever puts a paw through the hatch. The well is losing its seal. A night train still slows here if it sees an owl’s lamp through the dust.

* Touch **Mercy Switch** over the grain elevator. Tap the goods to buy, the brass scale to sell, the left work station to help or the three dots to hear the latest news. Each trader has three pieces of local history. Repair or contribute to unlock the second. Complete a haul to unlock the third.
* Swipe across open ground or follow the arrows between Ada Pike, Orris Vane and Moth Bell. Tap the paw to trade as the other monster. Each has their own standing at each counter. At three trust, Ada will part with a ration and Orris can spin cord. At four, prices improve. Both monsters share their supplies and the debt on Moth’s books.
* Try selling fiber to Ada and giving her two fruit. Go right to fix the well with two reeds and the remaining fiber. Go right again to Moth. Her lamp takes oil, the glow you collect at Lantern Shoals. Hold the note to borrow four shells. Pay back five within three days or everyone raises their prices.
* Touch a freight crate to sign a waybill. Touch it again to follow the road to that farm. Let the named courier step inside. Use the return arrow, then touch **Deliver** over the elevator and the crate to get paid. A long hold on a signed crate cancels the job and costs one trust. Late loads also have consequences.
* Each day lasts five active minutes, including time spent trading. Tap the sun for tomorrow’s forecast or hold it to advance to dawn. Watch the weather, the pantry, the pump and the rail signal. Tap your supplies to review county totals and recent receipts. These townsfolk trade what they have on hand. They can run out of goods and money.
* The entire trading network is saved on this device. The clock stops when the game is hidden. The [optional county bulletin service](deploy/SERVER.md) is a separate prototype. There is no shared economy or server requirement.

### Wheat at the water tower

Take **Farm walk** and tap the resident working on the left. Look behind the bench toward the water tower. The two strips are planted a day apart. The younger one comes up while the older one heads out, turns gold and leaves stubble at dawn. A whole cycle takes ten active minutes. Return to Mercy Switch and hold the sun to cross a dawn quickly.

Dry spells shorten the stalks. Rain can settle dirt while the plants still look spent. Once a farm is remembered, the family can put up to two lots of straw into its fiber stock at each dawn, including while you are away. The little strips along the road and the creek show the season without adding extra inventory.

### The people at the farmhouse

Take **Farm walk** and give the yard a minute. Two creatures live here. Look for a worker carrying a harvest away from a bench, a housemate walking across to help, or someone slipping through the front door to rest. The names at the edge of the yard will take you to whoever is out of sight.

Tap a face or name to follow that resident. The eye leaves the view quiet. Touch the screen to bring the controls back. Tap **Yard** to go back to the pair.

* Touch **Pip ⇄** or **Brin ⇄** to choose the visitor. **Greet** may bother a worker who has just fallen asleep.
* **Share** gives up one of your fruit. An empty pantry makes this especially welcome. A worker who knows you may offer a lower price, come over with a gift or welcome your help with a chore.
* **Buy** pays that worker for one unit of their specialty. The family keeps its last supplies. The price tags in the yard trade with the county store, which has its own reserves.

Try sharing as Pip, then switch to Brin and check how the same worker treats them. For a return trip, try the farm kitchen at County 379, Farm 3965. Visit another farm in the same county, let a few mornings pass, and come back using the milepost. The family keeps its pantry, shells and relationships. A neighbor who trades with them repeatedly can even spare fruit when they are broke.

### Out on the road

Touch **Mercy Switch**, then tap a face or **Follow Ada**. Watch her pack up, cross the loading platform and turn down the telephone road. The camera catches up at the farm she chose. Tap **Counter** to return to her stall, or **Visit farm** to take Pip and Brin to the same address. Swipe between counters to follow Orris or Moth. When someone is taking a meal or out on the road, use the payment tin.

* If a trader is hungry at the counter, **Share fruit** spends one of your fruit and earns the named resident trust. A trader who has eaten may set out with different priorities.
* At a farm, the two price tags show what the county offers and what it wants. A tap trades one unit. Farms in the same county draw on the same supplies. The county keeps two lots in reserve. Your last settled county enters the traders' next round of offers.
* Try buying the goods a trader plans to bring home. They check stock again when they arrive. They may buy something else, give away food or return with an unsold load. The person at the next counter can get there first.
* Hold the sun to sleep through a trading day. The traders keep travelling until dawn. A short harvest raises prices, a broken pump hurts the home harvest and a run of good sales can bring a familiar face back. Tap your supplies to see the number of cross-county sales and the latest count of counties short of food.

All 1,000 counties trade with their neighbours. Three individual traders travel from Mercy Switch. Other households trade as county totals. The camera shows selected stretches of a journey, while the native simulation keeps time, cash, cargo and memories across the whole trip. Each device has its own world.

### Together at Reed Bend

Tap **Together** at a quiet bend. Brin crosses to Pip’s bank. Leave them to themselves or tap the ground for an immediate decision. Tap a monster to offer an apple. Drag toward the other monster to chase, away for space, up to teach or down to rest. Diagonal drags toward the other monster offer a tandem leap above and a nuzzle below. Drag diagonally away for a bout above and a truce below. Watch the gesture preview before releasing. Tap a name to recall their shared moments.

A full monster can refuse an apple. Repeating an exercise can start a quarrel. Watch who gives the next gift or asks for another bout. Keeper trust is independent of the pair’s memories. New habits alternate weathered copper cuffs and brass inlays on the existing horns. The eye hides controls and the arrow ends the encounter. A saved encounter resumes in place.

* Each must initiate, reach 50 trust and 35 joy, and stay below 35 strain. One completed lesson opens the last gate for a tandem leap. Three leaps add 4 crew strength at Dusk Crossing.
* A fresh lesson trains the pupil’s agility. A practiced teacher also builds the pupil’s stamina. Two lessons and 45 respect help a pupil choose a climb over a shove in the den and outdoors.
* A course result, trail arrival, newly claimed den, shared celebration and successful second-visit reed recall can all change the pair’s memories after their first time together. Five trail arrivals add another 2 crew strength.
* Each new invitation is evaluated by a deterministic utility policy in FTLC. History, temperament, energy, hunger and skill shape the decision. This release contains no trained social model.

### Practice with Pip and Brin

Turn the sign one stop left from **Farm walk** to the **Training ground**. You can also train in the den or on a walk. Tap the ground to jump and swipe sideways to sweep. Leave them alone to try moves on their own. Their name and XP follow practice.

* At 2 XP, tap twice to jump again in the air. Time the second push near the top of the arc to gain height.
* At 6 XP, swipe down during a jump to dive. The landing sends loose objects outward. Low ceilings cut a jump short.
* A completed jump or sweep earns 1 XP, a double earns 2 and a dive earns 3. The last move in a chain counts. Hitting objects and landing on furniture can add up to 3 more. Care, crafts and challenges also count through agility, craft and stamina. Levels 4–10 increase power and shorten recovery.

Experience stays with each resident across visits in the same browser profile. Export a garden before clearing site data or changing devices. The save includes their current move and any queued jump.

### Working farms

Turn the sign twice left from **Farm walk**. Set the milepost to County 11, Farm 2, then tap the painted **Wheelwright shop** board. Look for the iron hoop and the sawhorse in the yard. Touch the tool on the milepost to find another trade.

| Setting | First county | Farm | New movable objects |
|---|---:|---:|---|
| Orchard packing house | 6 | 2 | Slatted crate, travel trunk, straw broom |
| Washhouse | 2 | 2 | Washtub, trunk, broom |
| Wheelwright shop | 11 | 2 | Crate, sawhorse, mallet |
| Hay barn | 15 | 2 | Hay bale, sawhorse, broom |
| Farm kitchen | 1 | 2 | Washtub, desk, rolling pin |
| Survey office | 7 | 2 | Crate, desk, mallet |

Each county has one of these sets on Farm 2. The small hand tools can travel, and the larger pieces can be pushed or climbed. Movable objects share a contact solver wherever they end up. Signs, wall tools, hanging laundry and other architectural details are fixed. The six settings also appear on unlisted farms. The starting creek and home den keep their own designs.

Already visited Farm 2 before this release? Your saved furniture takes priority. Try **Another farm** for a fresh arrangement. The [Yard Workshop](world/README.md) lets the team place all twelve compound shapes and export a draft for review.

### County milepost

Turn the sign two stops left from **Farm walk**. Change the numbers on the post to any of 1,000 counties and 4,096 farm addresses per county. The board names the surveyed site. Tap it to go there. Use **Tracks** to visit a remembered site.

Start with **County 420, Farm 1** in Black Mesa. Look for the bench and follow Pip or Brin as they decide what to do. The first farm in each county has a team placement, with its own wood finish. To return, use the curved arrow, turn the sign back to the milepost and tap **Tracks**. The tracks include saved farms reached by trail. The 4,096,000 addresses share one procedural landscape. A save can retain 4,096 visited farms and road segments.

For a tour through eight districts, stay on Farm 1 and try counties 112, 44, 344, 109, 8, 116, 35 and 31. Watch the rooflines, porch repairs, exposed soil and crops. Daylight goes from morning to blue hour and back every 15 minutes of simulation. Tap pause or hide the game to stop the clock. Low sunlight falls through the windows and follows the pair over the threshold.

### Farm walk

At Reed Bend, tap **Farm walk** when both monsters are free. You arrive with them in the yard of a farmhouse. Leave the controls alone and watch them decide where to go. They use the same entrance, explore separately, stop to look around or sleep, and head outdoors again. Tap **Pip** or **Brin** to switch the lens. Tap the **eye** for an unobstructed view and tap again to restore the controls. The curved arrow returns to the creek.

Tap **Follow trail** to let the pair set out. They meet beyond the porch and travel to the next farmhouse. Left alone, they explore the rooms and move on. Use **Stop at next farm** on the road or **Stay here** in a yard to keep them there. **Previous farm** sends them back one stop when the last house is within reach. The camera can follow either monster throughout. Reloading on the road restores their progress.

You can also choose a starting point. Use the eye at a quiet Reed Bend and approach a distant farmhouse in the free camera. Tap **Walk here** to bring Pip and Brin into that yard. **Look inside** still lets you explore on your own.

The next ordinary walk starts at another farm. Three surveyed properties rotate in a fixed order, each with its own remembered rooms for each monster. Return to the first one to see how many rooms they recall. Reloading mid-walk restores the simulation from local storage. The camera starts again on Pip. Use the same browser on the same device.

### Moving in

At Reed Bend, tap **Small house** above the roof while the pair are free. Follow them over the creek. Tap **Open door**, then **Move in**. You can also tap the doorway itself. They wait for you at both steps. The curved arrow brings you back to the creek before they settle.

After they settle, tap a monster for a greeting or tap the **eye** and drag to walk around the den. Tap once to return to the pair. **Step outside** takes them back across the yard. The house is now **Our den**, even on a later visit. The game saves the active scene locally, including a visit interrupted on the porch. Sound is optional. The speaker enables the creek, footfalls, latch and calls. Reduced motion replaces camera moves with still views.

### Carrying and rearranging the den

With the controls visible, tap the stitched rag ball, apple or striped wooden ball to toss it. Flick in any direction to set the path and speed. Try the same swipe on each one. The apple moves fastest and the heavier wooden ball carries farther on a roll. You can also just watch. Pip and Brin choose a reachable object, approach it, bat it within paw range and sometimes return a rebound. Tap a monster to interrupt with a greeting.

Try sliding the painted stool, the low bench or the forked stick. Pip and Brin can shove furniture, carry the smaller objects and jump from the seats. Let them work for a while without touching anything. Watch how they use the gaps between the legs.

Tap **Deck** while one of them is carrying something. They head through the same doorway onto the planks beside the house. A load can snag or slip. Tap **Go inside** to bring them back. **Step outside** takes the pair back to the creek. The den and outdoor deck keep all nine objects, including items moved between them. A reload during a grip or jump preserves the motion.

On a **Farm walk**, flick the forked branch to the left of the first porch. Aim across the ground to slide it or swipe up quickly to send it tumbling. Watch for Pip and Brin to climb a seat, run off its edge or give it a shove. **Follow trail** brings more objects into reach. Use **Previous farm** to see where things ended up. A saved area pauses when you leave it, even when a piece is still in the air.

Each save remembers up to 4,096 distinct farms and trail segments. At the limit, a trip to a new place returns you to the creek with a notice. You can still revisit recorded places and export your garden. A held object needs a free slot of its type at the next stop. If none is available, the resident leaves it on the departing side.

The [team authoring guide](world/README.md) explains how to publish initial placements to the private Firestore catalogue. New builds include reviewed definitions. Each garden remembers its own subsequent changes.

At Reed Bend the ball during **Play** also takes a flick. The care activity ends on its usual clock.

### Free camera at Reed Bend

Tap the **eye**. Leave the screen alone for close-ups. Drag up or down and hold to travel forward or back. Drag sideways to turn. While holding the first finger, slide a second finger up or down to change altitude. Release to stop. Tap to return to the pair. On a keyboard use W/S to travel, A/D to strafe, left/right arrows to turn, E/Q to rise or descend, left Shift for speed, and Escape to return.

The land streams as the camera travels. Near a farmhouse, tap **Look inside** to cross its threshold. Drag to turn and walk through open passages. Tap to return to the spot where you entered, then tap again to leave Watch. Pip and Brin continue their day at the creek during these tours. The free camera alone leaves resident positions and inventory unchanged. Starting a walk sends a separate command to the local simulation. The three existing habitats and six course stages still have authored bounds.

### Explore

Turn the trail sign to point at a habitat. Tap the wood, then tap a path to walk together. Drag to look around. Touch either resident to choose them. Turn back toward Reed Bend to go home. The same sign points to open courses and celebrations.

| Stop | What to do |
| --- | --- |
| Honey Orchard | Pick fruit at the windmill. Take home three fruit and a reed. |
| Lantern Shoals | Gather light by the palms. Gain two agility points, glow, a reed and a shell. |
| Moonwood | Weave a shelter near the treehouse. Spend one reed to earn two craft points, fiber and a shell. |
| Basket Run | Choose a lane for each drifting supply. A basket holds three. Tap again after each passing supply. Catch two on Willow Run and Coral Narrows, then three on Sunset Reach. |
| Dusk Crossing | Pip steers while Brin sets the baffles. Call once early for six extra strength. Lantern Bend, Starfall Pass and Aurora Gate get progressively harder. Each attempt trains the pair. |
| Reed Bend | Return for the reed experiment, shared celebrations and garden upgrades. |

- **Care and growth**. Swipe the portrait in a habitat sideways to feed, up to play or down to rest. At the bend, use the objects on the bank. Hunger, energy, trust and three skills belong to each resident. A full resident may decline food. Finish twelve projects with one friend to settle their mantle. Nine or more light projects yield a fan, nine or more shelters a hood, and a mix of four to eight of each a split mantle.
- **Treasure and trade**. Find three gold stars in each habitat. The star button points the camera toward the next one. Tap a star to earn one shell and one skill point. Back at Reed Bend, turn the sign to the Windmill dance, Bubble parade or Star show. Look for price tags by the goods in each habitat to trade for supplies and decorations.
- **Progress**. Both events start with one open stage. Win to unlock the next. Team strength includes every skill point and three points for each successful reed brace. Win a crossing to grow a seed bed that produces fiber at home. Win all six stages to bring a pair of koi to the stream.

### The reed experiment

1. Watch the seed drift. Tap Pip or Brin to greet them. Tap the eye for a close-up of the friend you greeted. The camera alternates every twelve seconds and shows the pair during the reed sequence. Reduced motion keeps both in view. Tap anywhere to bring the controls back. The top right controls enable water sounds and calls, toggle captions, adjust motion and pause the visit.
2. Tap **Offer reed** or drag it to Pip. You can recall it before Pip takes interest. After about eight active seconds, look for the reed across the current and Brin watching from the other bank.
3. After the catch, tap the visit indicator to check offline readiness. Close the tab, go offline and reopen the same address. **Next visit** also works without leaving the page. Give Brin ten seconds to choose and try the green reed.
4. Hold the sun beside the visit number for a screened practice trial. Tap it again to rotate through memory off, no demonstration, open view and screened. Each trial starts from the same seed. Use **Next visit** in practice. Hold the sun again or reload to go home. A practice restart replaces only that practice condition.

Export the garden before clearing site data or changing browsers. Import validates the original 131,584-byte envelope, the two legacy physics versions or the current variable-length format, both residents and the current condition before replacing the active visit. Clearing the browser profile can lose local saves. Earlier garden saves open in this release. Old builds cannot read saves containing the new object state. The home camera, habitat walking paths and poses are presentation state and can reset on reload. Inventory, projects, habitat, course progress, medals and memories persist.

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
npm run test:world
npm run measure
```

The first command runs the FTLC, GCC sanitizer and Wasm tests, growth fixtures, WebGL model renders, touch adapter, worker failure checks, browser replay and two-visit UI test. It intentionally crashes a disposable Chromium renderer after an acknowledged award, then starts an offline browser on that test profile. The extended 5,400-step journey compares live and recorded decisions at 18 native checkpoints. The second command checks offline upgrades, travel, care, two courses, nine stars and three celebrations. Set BEFORE_DIST to an archived dist folder to exercise a real upgrade. The default simulates the earlier cache policy. The last command runs 30 cold browser contexts and 100 greeting taps. Logs, screenshots, and timings live under `test-results/`. With the local server running, `node tests/capture.mjs` records both visits using the on-screen Next visit control and system FFmpeg.

With the local server running, use `node tests/six-stages.mjs` for a longer touch-only playthrough. It trains both residents, wins all six stages and checks the offline map after a reload. The test reads timing from the local probe and performs ordinary player actions.

## Procedural landscape

The visual references are the worn farmland and directional furrows in Alexandre Hogue’s *Drouth Survivors* and *The Crucified Land*, the hard silhouettes in Arthur Rothstein’s Dust Bowl photographs, and the spare farm settings of Dorothea Lange’s FSA photographs. The geometry, surface patterns, storm banks and survey illustrations are original. There are no scanned landscapes or downloaded texture packs.

- [Landform](src/plains/landform.js) evaluates the same seeded height and creek functions under structures, feet and water. A fixed clearing preserves the native experiment. Exposure and weather vary over larger regions. Road shoulders, tracks and overhead wires share [lane coordinates](src/plains/lines.js).
- [Streaming](src/plains/stream.js) tracks a square of up to 81 cells, each 32 metres across. The generator can keep building beyond that window. Four resolutions share 128 intervals at each boundary. Terrain vertices stay in cell space. Moving the rendering origin preserves precision at large distances. The implementation uses finite JavaScript numbers and 32-bit hashes, so it makes no promise of infinitely many unique features.
- [Rendering](src/landscape.js) batches planted scenery by cell and divides the nearest index buffer for culling. A cached color and depth pass supports close-ups while the pump rotors, grass, creek, airborne dust and monsters continue moving. Travelling adapts the background resolution separately. Stops restore a sharper image. Tile generation runs on the main thread, so crossings and large jumps can still hitch. Fine branches and wires may shimmer.
- [Tests](tests/plains.mjs) compare the actual shared edges, indexed triangles, seeded reconstruction and resource lifetime. [Line tests](tests/lines.mjs) verify the survey spans. The [browser survey](tests/survey.mjs) steers with two touch contacts, checks distant and reseeded views, returns and records the frame intervals. The reported resident bytes cover typed geometry buffers for terrain and scenery. They exclude textures, render targets, actors and driver overhead.

On localhost with Reed Bend open, inspect the renderer from developer tools. The following settings are temporary. The native save and input stream stay untouched.

```js
gardenView({x: 63.6, z: 1, yaw: 0, height: 1, seed: 42, dust: 1, breeze: 1, exposure: 1})
gardenProbe().plains
```

## Buildings and camera

- The [survey](src/plains/settlement.js) supplies a terrain pad and a world transform for each house. The local origin is the centre of the front sill. The porch extends along positive Z. All lengths are in metres. The graded home site includes the steps and a plank bridge.
- A [plan](src/buildings/plan.js) contains the shell, rooms, walls, openings, furniture bounds and portal graph. The home has one open room. Distant houses have two or three rooms with traversable partitions. The walker uses bounded collision substeps and slides along obstacles. The room graph supports routes between rooms. The [streaming runtime](src/buildings/runtime.js) keeps nearby hinged leaves, loads at most one interior, and releases buffers and lighting textures on exit or eviction. Distant layouts regenerate from parcel coordinates and the world seed.
- The [interior](src/den/room.js) combines batched joinery, woven surfaces, local light sources, directional shadow maps, contact shading, window light and airborne dust. Stationary interior shots reuse the landscape colour and depth target. The static furniture illumination holds between camera changes. Actors, moving particles and lamp glows keep rendering over its depth.
- The [director](src/camera/director.js) evaluates camera and target rails on a supplied clock. A shot declares a cut time, framing width and height, and a reduced-motion pose. [The storyboard](src/den/storyboard.js) can track an actor, cut across the route, hold on a gesture, or move between the pair and a greeting. [Native FTLC](engine/den.c) saves the phase, time and claim. [Staging](src/den/blocking.js) uses those marks to place the existing rigs. The crossing is choreographed and compresses travel time. The creek simulation resumes at the positions it saved.
- The [contact solver](engine/dynamics.c) and [compound solver](engine/compound.c) each run four fixed substeps per 60 Hz motor update. The den, connecting porch and outdoor deck share a floor coordinate system and stable body IDs. Seats, legs and fork tines have separate contact volumes. Three-axis rotation, angular momentum and off-centre contacts allow a stool to tip, tumble and settle on its side. Paw support follows individual rotated boards, even on an inverted bench. Small spheres roll and rebound. Each resident's height and vertical speed use the current support, gravity and takeoff impulses.
- [Handling](engine/handling.c) weighs reach, momentum, the other resident, recent choices and room to run. A limited-force grip drives the held body toward the paws and can break under load. The deterministic baseline uses authored decisions. No policy was trained. The [renderer](src/den/playfield.js) interpolates the committed poses and selects camera angles.
- Run `make -C engine physics-endurance` for 128 three-minute and 16 one-hour den trials plus eight half-hour deck trips. Run `node tests/physics.mjs` and `node tests/handling.mjs` after building for impulses, interrupted grips, replay, malformed imports and transfers. With the local server running, `node tests/physics-touch.mjs` and `node tests/deck.mjs` check swipes, an outdoor trip and offline recovery.
- The den, deck, procedural farm walks and trails share contact and grip code. The [world records](engine/atlas.c) track each site and each undirected trail. Mobile pieces travel with the residents when an appropriate slot is free. Floors use local contact planes, with the renderer sampling terrain normals and elevation. Stoves, cupboards and other large fittings remain fixed. Barns and other landmarks remain exterior scenery. Outdoor free travel and room inspection are camera modes.

### Painting the Southern Plains

The visual reference is the American Dust Bowl of the 1930s. Alexandre Hogue’s erosion paintings informed the exposed soil and winding cuts in the ground. The long, curving fields and moving bands of sky draw on the rhythms of Thomas Hart Benton’s Regionalist landscapes. These are original procedural scenes. No scan or painting is mapped onto a model.

- The sky bends strokes along the storm front. On the ground the furrows follow the land, wind leans the stubble, and reflected light breaks across moving water. Drought opens the dry-clay pattern.
- The buildings show how people used and repaired them. Look for sheet-metal patches on cedar roofs, a quilt over a rail, a galvanised tub, a washboard, a porch lamp and the narrow cab and slatted sides of an early 1930s farm truck. These are period studies, not reconstructions of a specific family or farm.
- Inside the den, look for the chipped enamel basin, cathedral radio, wheat stencil and braided rag rug. The farm calendar is set in 1935. Each room is built from the same kinds of cut boards, textiles and ironwork, with different repairs. The [farmhouse fittings](src/buildings/fittings.js) use the survey's original collision bounds. The objects on the shelves are scenery.
- The sash casts cool light over cracked limewash. A small [procedural panorama](src/den/horizon.js) supplies the distant fields, cottonwoods and telephone wires in the wavy glass. It is an approximation of the country outside. The open doorway shows the actual streamed landscape.
- In the [lighting pass](src/den/room-light.js), two directional shadow maps share a texture with softened floor shadows. A local density volume darkens the creases. The door angle changes the wedge of sunlight across the boards. The lamp and stove follow the furniture layout. Light on each coat changes with position, the orientation of the house and the opening of the door.
- Pip carries the iron reds of the barns, a pale blaze and swept horns. Brin’s cooler green-grey mantle and forked antlers echo the bare cottonwoods. The direction of the painted marks is tied to the mesh so the coat turns with the animal and survives growth.

### Terrain, weather and independent walks

- [Drainage](src/plains/drainage.js) computes catchments, contributing area and a sediment pass on a four-metre grid. Erosion shapes the initial survey. [Weather](src/plains/ecology.js) reconstructs a bounded 612 seconds of wind and rain history from position, seed and saved time. A soil water balance drives shoots and established grass. Rendered rain, soil tone and ground cover respond to those values. The weather does not move house foundations or rewrite collision geometry.
- [Surveys](src/roam/sites.js) select three properties in the seed-42 landscape. `node tools/footprints.mjs --check` checks their openings and furniture against the native [millimetre tables](engine/plots.h). [FTLC walkers](engine/walk.c) choose goals, reserve room visits, route around furniture, yield to one another and gate passage on the hinged door. Their remembered rooms affect future choices. The motor runs at 20 Hz. No scripted camera move or GPU result selects the next room.
- [Ground contacts](src/locomotion.js) sample each paw independently. Two-bone inverse kinematics, planted feet and weight transfer fit the rig to treads, slopes and rugs. The walk camera uses [local geometry](src/roam/tracking.js) to keep a line of sight through openings. Switching subjects selects the other camera directly. The follow view still tracks a moving animal with reduced motion enabled. Feet and sound are presentation. Collision uses each monster's body radius, so tails and horns can cross walls in tight turns.
- Rendered doorways share one colour and depth target. A [clipped doorway](src/buildings/aperture.js) limits both rasterisation and distant terrain submissions. The renderer warms the room in a disposable four-pixel-square target on arrival. It avoids multisampling while the door is open and lowers moving resolution during sustained slow frames. A steady scene reuses the plate. Use `PLATE_CAST=1 node tests/plate.mjs /path/to/old/dist dist` to compare two local builds on the same Chromium. The test records render intervals with screencasting and compares seven compositions. Software browser timings do not predict physical device performance.
- The walk begins in a yard. [Native surveys](engine/survey.c) reproduce the streamed terrain, generated houses, furnishings and obstacles. [Route planning](engine/trail.c) searches north across a rolling window of up to twelve 32 m rows, with four cells of lateral reach each way. It stays on the same side of a creek and can use a roadside waypoint on sparse stretches. A blocked search can leave the pair at the farm. Direct starts are available within about 524 km per axis of the origin. The native survey has a finite coordinate guard. There is no bridge routing or walk from Reed Bend to the starting yard.
- Room memory for generated properties covers the current address and one prior farm on a direct leg. A roadside waypoint can displace that previous address. These memories survive a reload but clear when ending the walk. The original three site histories persist across ordinary starts. Weather, room recall and gaze are deterministic systems. There is no training or cloud simulation.
- [Clatter Yard](engine/yard.c) pauses both exact trail samples and uses a second local frame on a single signed road. [The swarm](engine/swarm.c) uses 20 Hz integer movement, a visibility graph for each body width, swept attack lines and one shared attack commitment. A fixed easterly lure, contact radius and bounded two-handle load replace a full wind field and free 3D crate tumbling in this first encounter. The unoccupied yard resolves its outstanding shipment after 600 away ticks. The recipient gets one fruit and a small trust increase on delivery. The county pays one unit of crew wages. The shipment comes from a county surplus or Ada’s surplus, independently of mail and freight.
- Schema 8 added a 4,092-byte YARD block between HOME and the patches. Schema 9 reserves this space and adds a 9,216-byte ledger. The maximum is 2,810,876 bytes. The previous eight formats still load. Run `make -C engine test` for the native yard and swarm checks and the Wasm parity trace. Run `node tests/yard-pressure.mjs` for paired approach trials and `node --test tests/yard-art.mjs` for geometry and pose checks. With a build running on port 4173, `node tests/yard-touch.mjs` exercises the real worker, offline saves and touch controls.

Run `node tests/room.mjs` for close views, clearance, light placement and buffer disposal. Run `node tests/fittings.mjs 512` to sweep two- and three-room plans. For a paired test of the door at Reed Bend and the walk through a generated farmhouse, use the same compiled Wasm on both sides. Run the following commands individually on an idle host.

```sh
mkdir -p test-results/previous
git archive e420643 src engine/host.mjs | tar -x -C test-results/previous
node tests/doorway.mjs test-results/previous before
node tests/doorway.mjs . after
```

The test advances FTLC at 20 Hz, samples every second tick near the crossing and forces GPU completion by reading one pixel. It uses the same 50 ms input to the resolution controller on both builds. The reports in `test-results/doorway` include the cold start, plate sizes, submitted triangles and frame costs. Use the end-to-end test above for actual browser pacing.

Run `make -C engine build/atlas-test` then `engine/build/atlas-test --stress` for 80 route legs with random impulses and reloads. Use `node tests/field-touch.mjs` with the local server running for a phone-sized swipe on the authored branch and an offline reload.

After `make -C engine test`, run `engine/build/trek-test 500 4` for a longer travel and save stress test. Run `SURVEY_EXTENDED=1 node --test tests/survey-match.mjs` to compare the FTLC and JavaScript surveys. The [touch trail test](tests/trails.mjs) exercises departure, switching subjects, stopping, offline restoration, return and choosing a distant start.

Run `make -C engine endurance` for 216 five-minute tours. Run `node --test tests/locomotion.mjs tests/ecology.mjs` after building Wasm for paw contacts, camera clearance, water balance and weather checks. The phone interaction and offline restore test [uses real touch events](tests/walk.mjs) and writes its report to `test-results/farm`.

Run `npm test` to exercise [door geometry](tests/porch.mjs), [plans and streaming](tests/buildings.mjs), [camera and clearance](tests/director.mjs), [interior rendering](tests/room.mjs), [the full visit](tests/den.mjs) and [distant traversal](tests/interiors.mjs). The native 2,700-step den fixture adds nine checkpoints in live and recorded playback. Local browser evidence is in `test-results/room`, `test-results/den-story` and `test-results/den-tour`.

## Creature rendering

Pip has swept, banded horns, a russet mane and amber eyes. Brin has forked spines, a slate hide and layered fins. Their forehead marks, colors and anatomy stay recognizable across mantle changes. Both have a raised muzzle and corneas, moving pupils, asymmetric fangs, articulated ears and a tail that follows the body's motion. Poses and expressions are authored responses to the deterministic simulation. No new save fields are needed.

- The two detail levels draw each monster in one WebGL call. A shared geometry cache keeps active meshes and at most two unused shapes. Each actor owns its pose and expression. Seven lighting setups distinguish the shore, habitats and course stages. At Reed Bend the projected size determines mesh detail, with separate thresholds for moving closer and farther away.
- The renderer shades horn, coat, fin and luminous tips separately. At Reed Bend a moving camera samples the same cached color and depth images as it follows a resident. Shadows use the animated body and feet. Water, foam, reeds and animals animate in the foreground.
- Habitat scenery is divided into patches with bounds for wind motion. The renderer skips offscreen tiles and rows of land and water. This trades additional draw calls for fewer submitted triangles. Courses batch river banks separately.
- After building the engine, run `node tests/fidelity.mjs` to render the native recipes in Chromium. Inspect `test-results/fidelity/` for turns, expressions, growth and low-detail views. The test checks visible pixels, clipping at the frame edges and draw calls. Run `node tests/growth.mjs` for joint contact, triangle orientation and cache lifetime checks.

### Light and surfaces

At Reed Bend, look along the cut bank at sunrise, then watch the same ground as the next rain comes through. The low light catches raised clay and shale. A creek ripple changes which part of the bank and sky it reflects. Take the camera down to the yard to follow a moving shadow over a wheel rut, or stay in the den until the windows turn blue.

- [Outdoor light](src/plains/solar.js) filters four shadow comparisons on the receiving slope. The field also reaches the moving coats, seed heads and water. The 1024 and 768 pixel maps share a texel scale. Clay fractures, rut bottoms and worn timber use gradients in metres. Pigment and relief follow world coordinates.
- [Moving shadows](src/grounding.js) take twelve landmarks from each live rig. They project into the cached depth image, including cropped views. The moving furniture uses the projected collision parts. When a monster stands on a bench, its paws darken the actual wood. The deck and other habitats retain a flat receiver. Loose balls have simpler contact shadows.
- [The creek](src/water.js) traces up to six steps through the visible static scene. Offscreen objects and moving actors are absent from this reflection. Travelling and reduced-detail views keep the painted sky, bank lighting and animated ripples and skip tracing.
- [The den](src/den/room-light.js) uses a filtered 256 × 256 single-channel map for the underside of fixed objects. Fire and pane highlights move across worn boards, ash, ironwork and the braided rug. A closed interior can start or restore without rendering the county.

Run `node tests/lighting-study.mjs` after building the engine. It writes nine portrait captures and a JSON report to `test-results/light-pass`. The study holds seed 42, native commands and camera settings constant and seeks the render clock. `STUDY_SOURCE` selects a second checkout and `STUDY_OUT` selects a different output directory. For a longer sample use `STUDY_OUT=test-results/timing node tests/lighting-study.mjs --timing` to draw 24 frames each at the bend and in the yard. Compare only revisions with the same Wasm binary. Timings include a synchronous pixel readback. Draw counts cover the live scene after caching. The first sample includes setup or a repaint. Software Chromium timings cannot establish a handset frame rate.

For the geometry, rig, contact and cache checks, run the following from the source checkout.

```sh
node --test tests/field-art.mjs tests/grounding.mjs tests/coat.mjs tests/room-contact.mjs
node tests/skylight-render.mjs
node tests/lamplight.mjs
```

## Implementation status

- **SHOAL-04–12 and FORM-01–07, partial coverage**. [Native progression](engine/progress.c) owns rewards, needs, growth, course outcomes and discovery flags. [Rule details and fixtures](engine/README.md) document exact boundaries. Brin's reed response remains an authored control experiment. Two residents are available. The artifact investigation, miniature of a missed gate, nonparticipant harvest, guest visits, schools, hatching, generations and trained policies remain open.

- **C02, C03, GCP-01, WEB-13/15–17**. Native FTLC and FTLC Wasm share [the simulation](engine/garden.c), [wire codec](engine/wire.c) and frozen replay input. [The evidence](engine/evidence.json) includes every import, ten canonical checkpoint digests, paired estimates and the seed-42 side-by-side trace. The corrected 60/20/4 Hz clocks govern active time. The Wasm worker owns all consequential state. No floating-point renderer result commits a reward.
- **P03, SHOAL-01–03, MODEL-02/06/08**. The two 26-joint procedural rigs use 256-point body cages, dual-quaternion skinning, authored hand targets, gaze, blink, frond motion and distinct markings. Eleven maturity samples exercise all three mantles at both mesh tiers. The shore is built as 3D geometry, then cached with depth. The stream, swaying seed heads, flock, residents, grip and seed animate live. WebGPU is probed. WebGL 2 is the shipping renderer. Long-term growth, full native graphics libraries, human recognition studies, continuous physics and trained motion remain open.
- **P04, WEB-01–09/14**. A single transaction commits the milestone, ownership, action trace, prior generation and pending operation before success is shown. This is local persistence. The controller implements the CPU input path for coalesced events, two pad anchors, binary16 packets, hit testing, cancellation and accessible controls. The 64-slot two-pad ring uses 4,128 bytes including its header. The separate game's combat model, GPU inference and training factory are outside this build.
- **P01, P02, P05**. [Firebase Hosting](deploy/README.md) serves the public development build. The original private Cloud Run path remains unprovisioned. See the [single-service hosting scenario](deploy/SERVER.md). There is no cloud backup, billing change, IAM change or GPU spending.
- **WEB-11/12**. Readiness includes completion of the first GPU frame. Under rendering pressure, the application temporarily targets 30 frames per second while the worker clocks stay fixed. The timing harness uses a 390 × 844 emulated viewport and CDP throttling on a loopback page. The browser process stays warm between fresh contexts. The page target is throttled to 10 Mbit/s with 80 ms latency. This cannot guarantee identical throttling on service worker and worker subrequests. The accepted-offer time includes automation, input dispatch, the worker and IndexedDB confirmation. Greeting feedback measures the event timestamp to the first animation-frame callback with the heart applied. It cannot measure display scanout. Frame intervals count actual submitted scene frames, excluding the first five. Real Safari and Android testing, 100-tap testing with eight residents, and the 20-minute eight-resident thermal run are pending.

## Next checkpoint

On a real phone, repeat the two-visit sequence with networking disabled before the second launch. Check how easily the player notices Brin's glance and grip with the labels hidden. Keep saves on the same browser and origin. Export before clearing browser storage or moving to another device.
