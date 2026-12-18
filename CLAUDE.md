# Open water — notes for working on this project

A relaxing, realistic-ish 3D sailing simulator that runs in the browser (three.js r160, no framework, no bundler).
The point is to **relax**, not to learn or compete: slow pace, nature, sunrise, lands far apart, only the main sail controls
(sheets, reef, auto-trim, autohelm). Keep that spirit in every change.

## Layout

- `public/index.html` — the built, single-file site. This is what gets deployed. **Never edit it by hand**; edit `src/` and rebuild.
- `src/build.sh` — concatenates the parts below into `public/index.html` (run `./src/build.sh`).
- PWA (installable, mainly Android Chrome): `public/manifest.webmanifest`, `public/sw.js`, `public/icons/` (rendered from
  `src/icon/icon.svg` with `node src/icon/render.js src/icon/icon.svg public/icons`). Cloudflare already serves assets with `max-age=0, must-revalidate`.
  The service worker fetches the page **network-first**, so deploys reach users on their next online load; the cache is only
  for offline. three.js (pinned version) is cache-first. If you add another external asset, add it to `sw.js`.
- `wrangler.jsonc` — Cloudflare Workers static-assets config (serves `./public`, name `sailonjob`, workers.dev on).

Source parts, in build order (everything after `physics.js` runs inside one `{ 'use strict'; ... }` block, so
top-level `const`s are shared; a `const` used during `init()` must come from a file that is concatenated earlier):

| File | What it holds |
|---|---|
| `shell_top.html` | `<head>`, CSS, intro screen (map + boat cards), HUD markup, phone CSS (`max-width:760px` / `max-height:520px`) |
| `physics.js` | `BOATS` specs (cruiser, jclass, garcia, cat) and `stepBoat`: sail lift/drag, hull resistance, heel, yaw, leeway, grounding; `catHeel` for the catamaran (roll about the leeward hull, crew on the trapeze `crewX`, flying a hull `fly`, capsize and automatic righting `capsized`/`capT`) |
| `p1_world.js` | noise/fbm, `MAPS` (adriatic, arctic, tropic, odyssey), island shapes (`islandH`, kinds hill/mount/atoll/cay/volcano/mesa/coast), `depthAt`, Gerstner waves (`waveH`, `waveExtra` hook), wind & weather, the mythic mainland coast (`mythCoastZ`, `coastH`) |
| `p2_render.js` | renderer, sky (scattering + clouds → cube render target used as IBL and sea reflections; `skyClouds` shared with the dome), `CLOUD_GLSL` (`cloudShade`: soft cloud shadows, per vertex, JS twin `cloudShadeAt` dims `sunLight` for the boat via `uCloudB`), `HAZE_GLSL` (aerial perspective that thins with height `uHazeH` (low for sea mist) + warm glow toward the sun, greyed by `uMist`), sky dome: two cloud layers (`skyClouds`: high cirrus `uCirrus`/`uCloudOff2` lit by `uCirSun`, which stays coloured after sunset; low deck with dark thick cores and warm undersides), crepuscular rays when the sun is behind broken cloud (`uRays`), stars + Milky Way turned by `uStarRot`, moon with phase shading; `RAIN` line-streak box round the camera (`updateRain`), ocean shader (sun glitter near the sun path, moonlight path + sparkle, wind-driven whitecap patches and gale streaks, rain rings, caustics, surf lines) (shallows atlas of the 8 nearest islands, whirlpool uniform `uWhirl`), `patch()` for curvature, haze and cloud shadow on materials, island meshes, baked AO (`bakeAO`/`aoAt`: sky visibility on the island grid + canopy shade under trees, also used by the detail tiles), ground colour (`terrainColor`: blended moisture/meadow/scrub/earth/rock fields; `tintAt`: km-sized lush/dry colour drift, also on trees), trees (`TREES` species geometries broad/pine/cypress/olive + one-lobe `TREES_FAR` + camera-facing impostor cards `TREES_IMP`/`impMaterial`, `forestAt`/`treeKind` shared with the detail tiles; `SWAY_GLSL`/`patchTree`: wind sway from `U.uWindV`; `rimLight`: backlit edge against a low sun), vegetation, villages (`windowExtra`: windows on the instanced walls, dark by day, half lit from dusk), icebergs, glow points (mode 0 steady, 1 lighthouse flash, 2 fire flicker) |
| `p2b_detail.js` | near-land detail LOD: tiles of ~3 m terrain (5 m on `LOWQ`) around the camera with crags, shore boulders, baked rocks/shrubs/trees (dense woods near the boat; baked trees sink only at the far edge, flagged by `aCo.x < -5000`) and a per-pixel ground texture; each vertex also carries the coarse mesh's height/normal/colour (`aCo`, `aCc`) and the vertex shader morphs to them between `DET.r0` and `DET.r1`, so there is no seam or popping. The coarse island triangles under finished tiles are dropped from its index (`cutBase`). `landExtra` (shared by the coarse mesh and the tiles, uniforms `LAND_U`, rock per style in `LAND_ROCK`): per-pixel rock outcrops on steep ground, ground grain out to a few km, a wet glossy band at the waterline that moves with the swash, rim light. Baked shrubs are flagged `aCo.x < -15000` and sway like the baked trees. Built a few ms per frame (generator), nearest first. `treeLod` swaps island trees to the far geometry beyond 1.4 km and to impostor cards beyond 3.5 km, and thins them a little beyond 14 km. Visual only: `depthAt`/physics still use the coarse grid |
| `p3a_core.js` | boat-building toolkit: materials `M` (`M.stay` = rigging wire kept ≥0.7 px wide with alpha-to-coverage, `wireAA`; `rod()` swaps `M.wire` for it), hull/deck/coachroof/rig builders, `updateSails`, live helm instruments (canvas screens, analog brass dials), flags, `BUILDERS`, `setBoatModel`. Boat finish (shading only, no geometry): `phys()` = clearcoat physical material off `LOWQ` (varnish with grain `woodTex`, gelcoat, painted hulls), bump maps from canvases (teak seams/raised grain `teakBumpTex`, non-slip `deckBump`, sail seams `sailTex(...).userData.bump`, rope lay `ropeBump` on coiled-rope tori), brushed roughness `brushTex`; `hullMaterial` adds fairing waves (screen-derivative `bumpH`), waterline stain, salt/dirt streaks and the wet hull (`FIN.uWetT`: per side × 16 stations, filled in `updateBoatWater`, dries a few cm/s); Rounded shapes: `rboxGeo`/`rbox`/`teakRBox` (rounded boxes), `roundPoly` + `shapeOn` (a 2D shape laid onto a curved surface, e.g. windows), `loftZ` (profile swept along z), `roundHouse` (coachroof with rounded plan corners and a round-over into the roof; `wallPt`/`frontPt` for windows), `hullAt` (point + normal on the hull). `screenInst(screens)` drives the live canvas screens of a boat. `finishBoat()` (end of `setBoatModel`) bakes a top-down height map of the boat (`AO.rt`, mipmapped) for ambient occlusion on every boat material (`aoPatch`, boat frame via `FIN.uBoatInv`) and gives the sails translucency (`sailPatch`) |
| `p3b_boats.js` | the three boats: `BUILDERS.cruiser` (modern 31 ft GRP cruiser: `roundHouse` coachroof, lofted round-topped coamings, teak-slatted seats with cushions, cockpit table, nav pod with chartplotter and compass on the binnacle, bulkhead instruments, clutches and rope bags, lit saloon down the companionway), `.jclass` (1930s classic, wooden wheel, Kelvin-sphere binnacle, brass dials), `.garcia` (aluminium explorer, chartplotters, instrument pod, saloon) |
| `p3c_cat.js` | `BUILDERS.cat`: 5.3 m racing catamaran (two hulls built once and copied to ±`BT.twin`, trampoline, beams, bridle, rotating wing mast, trapeze, tiller bar), `sailor()` figures; `inst()` poses the crew each frame and moves `helmEye` to the windward hull; `heelY` lifts the platform as she pivots on the lee hull |
| `p3_wake.js` | boat–water effects, all visual: stern wake ribbon, Kelvin bow-wave arms (19.5°), waterline foam collar (hull section bisected against `waveH`), all three baked each frame as density + noise threshold into `foamBake.rt` (top-down, ±90·√wakeW m round the boat, max-blended) and drawn by the ocean shader so foam lies on the drawn waves; outside that square the on-sea meshes take over, see-through water over a submerged deck, bow/rail spray particles (own pool, not `emit()`), and `hullCut` — the ocean shader discards sea fragments inside the hull outline (cockpit, cabin, flooded side deck). Needs `BT.hull` (the lofted `H`, captured by `hullGeometry`); with `BT.twin` everything runs per hull (twin stern trails, outer Kelvin arms, spray only from hulls in the water) |
| `p7_myth.js` | Odyssey map static content, merged per island with `Bag`: temples, walled cities, theatres, harbours, ships, Trojan horse, episode landmarks, giant statues, smoke/mist (`softPuffs`) |
| `p8_monsters.js` | animated monsters (all harmless): Polyphemus + Laestrygonian giants throwing boulders, Scylla's six necks, Charybdis whirlpool (shader + pull in `mythPhysics`), Sirens (+ song, autohelm lure), sea serpent |
| `p4_game.js` | state, sky/time, boat selection, weather save/load, sky moods (`MOODS` fair/overcast/mist/rain, `weather.sky`, `weather.changing`, eased live values `wxs`, `updateMood`/`applyWeather`), `build(mapId)` world rebuild, input, `physics()`, `updateVisuals()` (floating origin `O`) |
| `p5b_look.js` | Look settings (menu → Look, key L), saved in `openwater.look`: field of view (30–90°, default 55) and `present()`, which replaces `renderer.render`. Natural renders straight to screen; Cinematic/Widescreen render into a half-float MSAA target flagged `isXRRenderTarget` (so three still tone-maps per material into linear), then a quarter-res glow (bright pass + diffusion), sun shafts (`sunRays`: radial march toward the sun on the bright pass, so masts and sails cut shafts) and one grade pass (contrast, split toning, vignette, grain, faint fringing, 2.39:1 bars in landscape for Widescreen). Also the Camera life toggle (`look.life`: spring-follow chase camera + slow drift, used in `updateVisuals`) and Auto resolution (`look.adapt`, `adaptRes`/`RES`: pixel ratio down to 60% when frames are slower than ~45 fps, undone if it does not help) |
| `p5_ui.js` | HUD, sliders, weather panel, chart (parchment style for odyssey, route + episodes), audio (`sfx`), main loop, `begin`, map/boat cards, episode banner (`sagaCheck`), `window.__sail` test hook |
| `p6_life.js` | wildlife per map (`LIFE`): birds, dolphins, whales, fish, turtles, seals; particle `emit()` |

Coordinates: world uses a floating origin `O`; island content lives in `I.group` in island-local coordinates;
`-z` is north. Earth curvature is applied in shaders (`7.848e-8 * d²`). Materials with custom shader code
need a unique `customProgramCacheKey`.

## Conventions / taste

- Realistic wind, sea, light and boat behaviour on the normal maps; the **odyssey** map may be mythic and less realistic.
- Wildlife: a bit more than in reality, but not overdone.
- The **helm view** matters most for boat detail.
- The catamaran's auto-trim plays the mainsheet to keep a hull just flying and never capsizes; with manual trim she can go over, and the crew rights her after ~10 s.
- Monsters are scenery with harmless effects (near-miss boulders, splashes, whirlpool pull you can sail out of).
- Phones must stay smooth: `LOWQ` flag lowers pixel ratio, sky-cube size and some effects; test portrait and landscape.
- Distances are long on purpose; teleport (chart) exists for skipping.

## Testing

Headless Chrome via Playwright with SwiftShader works. Set `window.__TEST = 1` before load to stop the main loop, then
drive it through `window.__sail`: `selectMap(id)`, `selectBoatModel(id)`, `begin(false)`, `hours` + `updateSky(true)`,
`teleport(x, z, heading)`, `advance(seconds)` (physics only), `play(seconds, fps)` (physics + per-frame visuals, so wake/spray build up), `water()` (wake/spray/boat/camera objects), `mon(seconds)` (monsters), `cam.{yaw,pitch,dist,hy,hp}`, `toggleView()`
(helm), `toggleChart()`, `render()`, `setLook(mode)`, `setFov(deg)`, `detail()` (finish all near-land tiles now), `depthAt(x, z)`, `U` (shared shader uniforms), `RES`/`adaptRes(dt)`, `FIN`/`AO` (boat finish uniforms, wet heights, AO height map). Map building is asynchronous: wait until the `#go` button is enabled again.
Check the console for errors after a live run on each map and boat.

## Deploying

Push to `main` → Cloudflare Workers Builds runs `npx wrangler deploy` → live at
https://sailonjob.kl-lampret.workers.dev. Always run `./src/build.sh` and commit `public/index.html` together with the
source change.
