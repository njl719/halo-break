# Halo Break 11

This WebGL 2 game uses Three.js, Web Audio, a Worker and D1. The game opens at the site root. No installation, account or purchase is required to play.

## Victory stage

Open `/#victory=scout` and tap the raccoon to play the ten-second performance. The other rehearsal keys are `naiwa`, `flare`, `titan`, `pelican` and `qin`. Rehearsal links contain a costume key and never enter a room, award experience or submit a score. The gallery opens the selected costume directly.

- A confirmed win or a new positive personal best starts the performance. Defeated players can opt in to the winning player's show. A draw awards no victory. The authoritative room report freezes at the end of the round and can be recovered on reconnection.
- Music follows the game volume and the music switch. The soundtrack is *Pocket Disco*, an original instrumental generated with Sound. Playback follows the audio clock. Reduced motion keeps the camera steady.
- Where browser recording is available, 存短片 renders the same choreography at 720 × 1280. The browser saves an MP4 or WebM locally. Recording omits microphones and network identifiers.
- Run `node tests/encore.mjs` for timeline and ranking cases. Run `node tests/settlement.mjs` with Node 22.13 or later for settlement, end-of-round disconnects and rematches in a local SQLite database.

## 鹤鸣风光

- Open `/#gis=south` for the southern district or `/#campus=9` to walk from the plaza. Street paving gains a 64-metre detail window in first person. Structural meshes share dimensions with the physics solids. A tapered trunk intersects rays independently of leaves. The navigator checks narrow edges and connects a player to a route from the accessible side of an obstacle.
- Press 4 to select the sniper rifle. Press X to cycle through 2×, 4.7× and 8×. The wheel changes magnification while aiming. Tap the power badge on the touch HUD or use the equipment menu to save a default. Reticle shape, field of view, mouse motion and replay optics change together. The ammunition and weapon identity are unchanged.
- The camera retracts a weapon approaching a wall. The last 150 ms of a reload, equip animation or weapon cooldown can retain one trigger press. Resuming from a menu clears pending input.

## Campus and arena expansion

- `/#gis=north` opens the interactive 3D campus overview. Also try `/#gis=all`, `/#gis=library`, `/#gis=gate`, `/#gis=south` and `/#gis=park`. Drag to pan, use the wheel or pinch to zoom, and select a label or tap a playable wing to see its floors. 标注 toggles labels. Buildings outside the campus and the distant shoreline are stylized scenery in perspective views. The same geometry is used during play.
- `/#campus=0` opens the 14-stop university atlas. Choose a location for an untimed walk. The tour button starts a continuous route from the south gate. M or the touch radar opens the atlas again. In a match, hold the same control for the tactical view. Relocation between landmarks is confined to free exploration.
- `/#run=AT4613010` prepares a five-minute team lobby with six filled seats, normal opponents and pickups. After creating the room, share the generated invite. The preset itself creates no room. The four rally areas rotate between games. A five-minute match also moves subsequent spawns, patrols and supply pads at 84, 168 and 231 seconds without moving living players.
- `/#parkour=4` opens the campus footbridge time trial. Routes 0 through 3 are the garden flank, cargo bridge, sandstone platforms and compact lakeside arena. Each has seven checkpoints. The client stores personal bests on the current device.
- Playable extents in game metres are 24 by 40, 27.2 by 44, 29 by 42, 32 by 50 and 720 by 1600. The first three retain their core lanes. The compact lakeside arena and full campus use separate geometry and rules.
- The exterior uses selected geometry from the owner's 99-mesh glTF, extended with new profiles, wings, gardens and rooflines. The layout uses visual estimates from the public isometric map, preserving its view angle and relative landmarks. Neither physical dimensions nor indoor layouts are surveyed. The client loads vector paths, meshes, canopy instances and a baked ambient field from the local binary. It never requests school tiles or screenshots.
- The client and Worker share a 720 by 1600 terrain grid, oriented exterior solids and a spatial index. The footbridge has a separate low ceiling. An oriented local solid model handles the playable sections of 32 buildings, including window openings, ceilings, stair ramps and furnishings. Ground-level match obstacles are disabled in free exploration.
- The packed assets ship with the source. To regenerate them, use `python scripts/pack-campus.py /path/to/web_viewer/public/models/campus.glb` with NumPy, SciPy, Numba and Pillow. The packer reads the adjacent `public/data/education_buildings.json` for signage. Run `node scripts/pack-landmarks.mjs /path/to/model.glb` for the lakeside landmarks, then rebuild the client. Keep the original model outside the deployable directory.
- Campus cartography is derived from the owner's project and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Level design references include [Valve on visual clarity](https://www.counter-strike.net/dust2) and [Riot on iterative lane design](https://playvalorant.com/en-us/news/dev/the-creation-of-split/). All layouts and course routes are original.

## Building interiors

- `/#inside=library`, `/#inside=school`, and `/#inside=dorm` open the building selector. Append `&floor=2` or `&floor=roof` to preview a floor. Selecting a floor in the lobby updates the address bar for sharing. Exterior previews frame each facade with all neighbouring buildings present. The selector covers one library, 16 academic buildings and 15 residences. It has 176 interior levels and 32 roofs. The player can enter the selected level in free exploration. The radar shows yellow stairs and cyan open window sills. Approach an open sill and jump while moving forward.
- `/#run=AT46130101` prepares a six-seat team game centered on the library. The final building ID selects the venue. The original shorter preset keeps its rotating starts. In matches, the server picks separated starting positions and checks each movement, ray hit and pickup in three dimensions. The whole campus stays open.
- The library has five playable levels and a rooftop.
- Exterior references include the owner's glTF and the owner's reference map. Floor heights, interiors, stairs, windows, furniture and play areas are original game designs. The game does not provide real indoor directions.
- `shared/houses.mjs` describes the sites and `shared/interiors.mjs` provides shared geometry. Run `node tests/houses.mjs`, `node tests/windows.mjs`, `node tests/indoor-routes.mjs` and `node tests/framing.mjs` after changes. Also run the other suites in `tests/` and rebuild using `node client/build.mjs`.
- To regenerate the editable kit from the project root, create a working folder named `art`. Run `blender --background --factory-startup --python-exit-code 1 --python scripts/furnish.py -- /path/to/sculta-rattle art`. The [Sculta Rattle](https://github.com/ShuaixinHuang/sculta-rattle) binary produces the OBJ primitives. Blender 5.3 creates `art/After-Class.blend` and `public/fixtures.bin`. The packed web assets are included.
- Export a game-scale Blender scene with `node scripts/scene-layout.mjs art/layout.json` and `python scripts/export-paving.py art/Ground.png` (Python Playwright with Edge). Then run `blender --background --factory-startup --python-exit-code 1 --python scripts/assemble.py -- art/layout.json art/After-Class.blend art/Houguan-Lake.blend`. The self-contained scene includes the ground texture, exterior, four cameras, trees, structural geometry, stairs and instances of the kit. Signs, lighting, animated features and finishing details are drawn by the game.

## Mouse controls on desktop

Tap and release the right mouse button, then move to track. Tap again to exit the scope. Z toggles the sight in either mode. The settings panel remembers an optional hold mode. Right-click still inspects blades. Weapon changes, losing focus, death, dash, and inspection clear aim.

Some Edge configurations recognize a right drag as a browser command. The game consumes secondary mouse events during pointer lock. A short-lived beforeunload listener covers right drags and expires 900 ms after the last gesture. The browser decides whether to show a confirmation. There is no history or browser preference modification.

## Local build

Install the locked dependencies with `npm ci` from the project root. Rebuild the browser bundle after a change to the client or a shared module. The source files in `client` share a lexical scope. The explicit order in `client/build.mjs` produces an ignored intermediate in `work` and the checked-in `public/game.js`.

```sh
node client/build.mjs
node node_modules/typescript/bin/tsc --noEmit --incremental false
node tests/journey.mjs
node tests/variants.mjs
node tests/sparring.mjs
node tests/campus.mjs
node tests/traversal.mjs
node tests/openings.mjs
```

Run `npm run dev` to rebuild, apply the numbered SQL migrations to a local D1 database and serve the Worker on the loopback interface. The static files depend on the room and leaderboard endpoints. With a local preview active, use Python Playwright and Edge to run `python tests/overview.py http://127.0.0.1:8787`. It checks a fresh first click, projected selections on buildings, label layout, drag, wheel, touch and pinch without writing a leaderboard entry. Screenshots stay in the ignored `work/survey` folder.

## Play

- Open `/#hero=cast` to see the new lineup. Individual links include `/#hero=naiwa`, `/#hero=flare`, `/#hero=scout`, `/#hero=titan` and `/#hero=pelican`. Visit `/#hero=qin` for the costumed pelican on a polar bear. The gallery accepts two to five unique pilots, for example `/#hero=cast&looks=57469&map=1`. Tap a model to perform, drag to rotate, or select the action button. In a single portrait, 试跑 loops through a sprint, jump, sidesteps, reverse and crouch using the same joint solver as live play. The per-actor video control records a clean 720 by 1280 clip with game audio when supported. A post-match portrait uses suit indices from the frozen scoreboard, with no names or room identifier.
- Move with WASD. Use the mouse to look, tap the right mouse button or Z to toggle aim, and left click to attack. Shift sprints, Space jumps, C crouches, R reloads, Q swaps, V draws a blade, and F inspects. Keys 1 through 4 select guns, 5 selects the short blade, and 6 equips the katana. E dashes in a room. G, H and B trigger three shared reactions. Hold Tab for scores. Mobile controls use a landscape layout.
- The 30-second warm-up starts a novice match with two bots. The default practice is a 60-second free-for-all. A friend lobby starts with no bots and a 120-second clock. Hosts can change the arena, population, bot difficulty, duration, loadout, pickup and solo scaling before a match. The 60-second drone score attack has its own persistent ranking.
- A recipe such as `/#run=AF0411100` preloads rules for a new lobby. An invitation such as `/#room=ABCDEFG` points to a particular room. Identify these by their hash key. No recipe or invite embeds a session key.
- Career progress, daily goals and cosmetic titles live in the browser. They do not alter weapons, health or hit volumes. The optional post-match poll records daily counts by topic, with one participation marker per seat and round. A maintainer with database access can run `SELECT day, topic, SUM(votes) FROM pulse GROUP BY day, topic ORDER BY day DESC, topic` and map the topic with `opinions` in `shared/variants.mjs`.

## Character loading

The build packs the six existing sculpt files into `public/crew/cast.bin`. Each record is independently compressed. The build verifies an exact byte round trip for every model before writing the archive. A partial download retains valid records and requests the missing `.orb` files separately. Keep these files available for cached clients. Rebuild after changing a sculpt.

## Multiplayer

Rooms hold six active participants, with three per side in teams. Retired IDs 0 to 3 resolve to 4. The roster uses 4 to 8 and the alternate appearance 9 belongs to pilot 8. Old clients see the bicycle instead. All appearances share collision geometry, speeds and combat data. A per-room key stays in the tab. The Worker resolves membership, host succession, clock, respawns, hit geometry, cover, shields, weapon pools and results. A reserved bot seat cannot take a human's place or become host. The bot step uses a conditional lease to serialize writes. A pickup is consumed with an atomic claim. A match report freezes scores and rules before a rematch changes them.

If both visitors enable direct connections, an unordered WebRTC data channel exchanges motion snapshots. Peers may learn each other's network addresses. Cloudflare STUN assists discovery. Turning off this option retains server synchronization. The game targets friendly groups. Movement and aim are client-reported within bounds. The solo leaderboard does not rank multiplayer matches.

When both clients advertise sync-v2, one sequence counter orders movement over both transports. The receiver discards older positions during fallback and resets the pose history on respawn and rejoin. Prediction in `motion.js` stops at cover and decelerates over a bounded interval. The animation in `stride.js` follows the distance the viewer sees and applies independent knee and ankle rotations. Portraits, matches and replays share this gait.

The local highlight buffer reconstructs a short segment from game state. Browser support determines whether [canvas capture](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/captureStream) and MediaRecorder can export MP4 or WebM. Recording uses the game canvas and the game's sound mix. It requests neither microphone nor desktop access. A hidden tab cancels an export. A new round replaces the preceding replay.

## Art and audio

The six Blender sculpts for five available pilots in `public/crew` retain their pivots, vertex tints, material groups and facial variants. The cyclist's crank sets the ankle targets for two-link leg animation. The sword, scabbard and tassels use separate geometry under `client/rain.js`. The glove colors follow each pilot. Original rotating solids were generated with [Sculta Rattle](https://github.com/ShuaixinHuang/sculta-rattle). The runtime loads the precomputed meshes. The Three.js notice is in `public/THREE-LICENSE.txt`. The clips under `public/sfx` are game audio.

The visual workflow applies [Blender Studio's sculpting guidance](https://studio.blender.org/blog/sprite-fright-sculpting-advice-for-production/) to silhouettes, [Cornell Lab's pelican identification guide](https://www.allaboutbirds.org/guide/american_white_pelican/id) to the bird's bill and shape, and [Riot's gameplay clarity notes](https://www.riotgames.com/en/news/valorant-shaders-and-gameplay-clarity) to separation of actors and scenery. Character designs use references provided by the project owner. The [rider exchange joke](https://www.douyin.com/video/7524345181559131401) informed the polar bear's leap. The pelican wears the court costume. The timing of the laugh uses measured audio peaks and [Brian Lemay's animation notes](https://www.brianlemay.com/Pages/animationschool/animation/4thsemesteranimation/02laugh/laugh.html). The [San Diego Zoo's polar bear profile](https://animals.sandiegozoo.org/animals/polar-bear) informed the animal's fur, paws and head shape.
