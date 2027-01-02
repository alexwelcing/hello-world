# The wheel stays buried when the sky clears

A field study for Mercy Switch. Keep the player close enough to see a paw change its grip, far enough back to see where the sack goes.

## Looking through the catalogue

I examined the National Gallery of Art, Washington's [collection records](https://github.com/NationalGalleryOfArt/opendata/tree/fcbbe8c41b1356e1e734369da0a12a8fad0539ab/data), including its visual descriptions and inscriptions. The museum image pages were inaccessible here. These observations paraphrase the descriptions. For each entry, join the number in parentheses in [objects.csv](https://github.com/NationalGalleryOfArt/opendata/blob/fcbbe8c41b1356e1e734369da0a12a8fad0539ab/data/objects.csv) (`objectid`) to [published_images.csv](https://github.com/NationalGalleryOfArt/opendata/blob/fcbbe8c41b1356e1e734369da0a12a8fad0539ab/data/published_images.csv) (`depictstmsobjectid`) and read `assistivetext`.

- **Arthur Rothstein, *Dust Storm, Cimarron County, Oklahoma*, 1936**, gelatin silver print (226876). Ground and sky run together. A man bows under his hat, one child close, another several steps behind with hands in the air. The patched wall of a low shed is still legible.
- **Rothstein, *Dust Bowl, Cimarron County, Oklahoma*, 1936**, gelatin silver print (228755). A low view picks out barbed wire, dry vegetation and a worn sack near wagon wheels half swallowed by sand. These are two separate photographs. Their dates establish no before-and-after sequence.
- **Dorothea Lange, *Drought refugees from Oklahoma camping by the roadside, Blythe, California*, August 17, 1936**, gelatin silver print (208670). A hand extends toward the lens, a woman bends over a baby. The description names three visible figures. Lange's inscription on the back identifies a family of seven hoping for cotton work. A household can have mouths to feed beyond the frame.
- **Thomas Hart Benton, *Approaching Storm*, 1938**, black lithograph (4602). A bucket and a sack weigh on a walking figure. Two mules and a twisting tree occupy the near ground. Curving fields lead to a distant house beneath dark, swirling clouds.
- **Lyonel Feininger, *Storm Brewing*, 1939**, oil on canvas (50747). Black and yellow shapes stand out against blue beneath a jagged rise of honey, green and yellow. The gallery is tentative about whether the tiny silhouettes are people. This abstract work offers a study in contrast at small scale.
- **Benton, *Corn and Winter Wheat*, 1948**, oil on canvas (119613). Six gathered corn shocks lead the eye toward an exchange at a wagon, then uphill toward a barn and house. The object changing hands may be a sack. Use this later painting for composition only.

## Decisions to test in the garden

**Give each process its own clock.** Let the [grass](../../src/plains/brome.js) and [wheat](../../src/plains/crop.js) catch the same gust. Leave the roots fixed. In drifting dust, lose the far gable first, hold the near door latch against a patch of cooler wood. In the lee of a fence, let accumulated soil hide the bottom spoke of a wheel. Return after rain under a sharp sky and find the spoke still buried. This last effect needs persistent deposition data. Instantaneous dust opacity alone cannot establish it.

**Make the transaction the sharpest shape.** In a vertical [worker shot](../../src/households/scene.js), place two ranks of wheat below an opening between the workers, then put the bin door above their paws. Give the open space behind the load a different value from the sack. Let the player see the transfer, the walk back and the next meal. Preserve this framing when the carrier turns away empty. Repeat with the same light on both holders. A warm doorway should be equally possible for either.

**Leave room for uncertainty.** A full bin and a turned back tell us little about someone's debts. Follow [the same claim](holders.md) from the hatch to the seed drill or freight cart. Only show the keeper reacting to a request if the simulation records contact. A blocked road, a protected reserve and a more lucrative buyer should leave different physical evidence.

## Before training

Render paired phone clips with identical seed, actors, route and clock. Vary one event per pair. Compare moving dust with settled drift, an immature stand with a stressed headed stand, and a handoff with an empty return. Ask blinded viewers which obstacle persisted, which crop had ears, and who ended up carrying food. Include obstructed views where “can't tell” is correct. Log the answer against simulation events, separate errors by light and viewing distance, then reverse the actors' roles. Reserve entire farms and storm histories for evaluation, keeping adjacent frames together. Use original renders for any training. The [museum's CC0 grant](https://github.com/NationalGalleryOfArt/opendata/tree/fcbbe8c41b1356e1e734369da0a12a8fad0539ab) covers the dataset. Image rights require separate review.
