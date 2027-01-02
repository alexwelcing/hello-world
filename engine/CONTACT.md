# Close quarters

## Watch the same blow from two sides

Build with [the pinned FTLC toolchain](README.md#reproduce). From the repository root run

```sh
make -C engine all build/contact-lab
engine/build/contact-lab
engine/build/contact-lab -15
node tools/wild.mjs --check
```

The drill clears the yard, holds the other partner out of the way, calls the normal pack step and reports first touch relative to Pip. The optional argument shifts the approach line in millimetres. It never selects the outcome. To see ordinary autonomous play, build the web client and open [the Survey Office](http://127.0.0.1:4173/contact.html).

| Stationary drill | First contact in the reference run |
| --- | --- |
| Picnic Tin from the front, then from the rear | At tick 6 the right paw catches the front charge. The rear charge reaches the right leg and stuns Pip for 19 ticks. |
| Pile Driver down the centre | An open stance takes a head hit at tick 6. A guard catches it on the left paw at tick 5. |
| Hubcap Cur still winding up | A harmless brush against the head. |
| Lead paw against Straw Thief | Interrupted at tick 5. The visitor recovers at tick 15. |
| Russet Shrike seed at lateral offsets 285 and 290 mm | The first clips the right paw. The second passes clear in the 12-tick observation. |

## From a raised paw to recovery

* [Shape authoring](../tools/wild-shapes.mjs) samples the procedural skins. The 512 cards share 36 fitted sets of 44–56 spherical lobes across 20 body families. The tables keep the bone index and local centre of each solid part. Rebuild with `node tools/wild.mjs` after editing a family. The web build checks that native data is current.
* [Anatomy](anatomy.inc) places the lobes in millimetres at the start and end of a 20 Hz world tick. Residents have 20 lobes apiece. Growth, facing, lift, paws and forearms move with the action. A low shell, an airborne body and a buried animal present different surfaces. Two householders have simpler planted shapes. The 60 Hz motor is independent of draw speed.
* [Contact](contact.inc) solves relative swept sphere intersections between those samples. The earliest eligible intersection supplies the body, skeletal link, point and normal. A raised forelimb can absorb a blow during guard ticks 2–11. The sweep can land on ticks 2–6. Vault feet are active on ticks 8–10. A seed stops on its first body. A snare follows a segmented line. Ground and sound attacks advance over explicit fronts.
* Grounded bodies separate along the horizontal section that actually intersects at their height. The solver splits a fast step into up to five slices, distributes corrections by weight, tries sliding or turning at a barrier and can transfer a small correction down a chain of neighbours. A failed chain restores every trial position. A body recovering from a hit still occupies space.
* [The renderer](../src/wild/pose.js) retains the interrupted action and unwinds it over five ticks. [Reaction](../src/wild/reaction.js) drives local compression after skinning, compensates the surface normal, then rolls force through the stance, neck, ears and tail. Contact strength and side change the response. A pressure wave changes posture without making a dent. Camera movement, optional effects and draw rate cannot award damage or XP.
* [Clatter Yard](swarm.c) has its own crowd solver. A five-sample claw arc, oriented body sections, altitude, the carried slatted crate and intervening bodies determine a check. Response follows the saved impact direction. This camp uses a cheaper planar model with height tests.

## Inspect a pose

WLD4 snapshots keep contact inputs and reaction state in the existing schema 10 allocation. The previous hull is reconstructed from saved state. Replay an intent journal with its matching build. Older snapshots can migrate, but a replay recorded under the old distance rules can diverge.

For farm slots 0 and 1 (Pip and Brin) and 2–8 (band), read 16 signed fields starting at `1602 + 16 * slot`. Offsets 0–2 give facing X/Z in thousandths and lift in mm. Offsets 3–7 give [reaction](wild.h), age in ticks, strength and normal X/Z. Offsets 8–12 give the root-relative hit point in farm axes, link and partner. Offsets 13–15 hold the original farm-space point. Fields 1536–1537 keep interrupted resident gestures. Fields 1746–1752 keep the outgoing phase times 100 plus its age.

For overlays, `make -C engine build/contacts.wasm` enables read-only inspection. At `2000 + 281 * slot`, read a count followed by that many X, Y, Z, radius, link tuples. Slots 9 and 10 are the two householders. This entry point is excluded from the phone binary.

## Limits

Rigid lobes approximate the weight-bearing surfaces. Thin wing edges, fur, quills and facial details can cross. Breathing and secondary motion are visual. The solver uses chords through poses, bounded iterations, and horizontal displacement for planted bodies. Terrain, very fast turns and tight crowds can leave small overlaps between samples. Reduced motion suppresses full visual shell rotations. Navigation still uses clearances for walls, doors and lanes. The articulated band system runs in farm encounters. Camp, indoor locomotion, practice props and reed encounters have their own contact rules.
