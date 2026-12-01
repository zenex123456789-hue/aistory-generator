# AI Story Studio

Describe any idea, like you would to an assistant, and get a vertical (9:16) narrated video with captions, music and sound effects, then download it for TikTok / Reels / Shorts. Then keep chatting to change it.

**Your message is the whole brief.** The AI is told to do what you ask, the way you ask it: a particular narrator ("a sarcastic pirate", "a nature-documentary host", rhyming, first person), characters speaking their own lines, your exact quoted lines, any language, any length from 3 to 24 scenes, up to 6 characters (3 on screen at once), and briefs up to 4,000 characters. It does not ask questions back; it decides and tells you what it chose. Limits that remain: the video is built from the app's own animated characters and generated scenery (no real photos or footage), and the AI model itself (Google Gemini) applies its own safety filtering, which this app does not and cannot switch off.

- **Prompt anything**: a story, an explainer ("how do black holes work?"), a how-to, an ad, a skit, a motivational clip. The AI picks the format, follows any details you give (characters, place, mood, language, length) and writes the scenes to match.
- **Chat to change it**: under the video (beside it on wide screens) ask for changes in plain words ("make it funnier", "set it at night", "add a dragon"). The AI rewrites the video and replies, and **Undo** steps back up to five changes.
- **3 character types × 3 looks, in 3D and 2D.** The type comes from the prompt (`public/js/body.js`, unit-tested): say *roblox*, *blocky* or *minecraft* and the people are **blocky** (Blocks / Voxel / Brick); say *stickman* or *stick figure* and they are **stick figures** (Ink / Neon / Marker); say nothing and they are **normal** (3D: smooth toy-like people, looks Toy / City / Cel; 2D: Classic silhouettes / Cartoon / Comic). Both the 3D and the 2D renderer draw all of them from the same poses, faces and outfits (`bodies3d.js`, `bodies2d.js`, `cartoon2d.js`). On the Create tab: **Design** (3D / 2D), **Characters** (Auto follows the idea; or force one), the three **Look** cards, and **Lighting** (AI picks / Day / Golden hour / Night). A follow-up like "make it a stickman" in the chat changes the type. Old saved settings are migrated.
- **3D low-poly scenes** with blocky characters, crowds, long sunset shadows and a "dancing wall shadow" effect for café and room scenes.
- **Built-in AI**: the story writer and the narrator voices (ElevenLabs and Gemini) run on this app's server, so everyone who opens the app can use them without typing a key.
- **Dark / light / system** theme.
- **Installable app (PWA)** on Android, iPhone and desktop. Works in any modern browser.
- No npm dependencies. The server is one Node file; the video engine is plain WebGL + Canvas.

## Deploy it (so the built-in AI works for everyone)

**The API key is never in this repo** (the repo is public). You give it to your host as an environment variable and it stays on the server.

Set these three variables on your host:

| Variable | Value |
| --- | --- |
| `OPENAI_COMPAT_BASE_URL` | `https://generativelanguage.googleapis.com/v1beta/openai` |
| `OPENAI_COMPAT_MODEL` | `gemini-3.5-flash-lite` |
| `OPENAI_COMPAT_API_KEY` | your key |
| `ELEVENLABS_API_KEY` | *(optional)* your ElevenLabs key. When set, ElevenLabs becomes the default narrator |

**Render (free plan):** New + → Blueprint → select this repo. `render.yaml` and the `Dockerfile` do the rest; Render asks you for the three values. Any host that runs Node 18+ or Docker works too (Railway, Fly.io, a VPS): start command `node server.js`, port from `PORT`.

Open the URL it gives you on a phone or PC. That URL is what you share.

**Choosing the model:** `OPENAI_COMPAT_MODEL` is just a name, so any Gemini model that reads text (and pictures, for reference uploads) works, for example `gemini-3.8-flash`. Newer models think before they answer, which can make a video take longer; set `OPENAI_COMPAT_REASONING_EFFORT` to `low` to speed that up (and `medium` / `high` for more careful thinking). If a model refuses a setting the app sends (Gemini 3.8 Flash deprecates `temperature`), the server drops that setting and retries by itself, so you do not need to change anything.

Optional tuning: `AI_RATE_PER_IP_10MIN` (default 25) and `AI_GLOBAL_PER_HOUR` (default 400) cap how much of your key the public can use. `TTS_MODEL` can override the Gemini voice model (default `gemini-2.5-flash-preview-tts`).

**ElevenLabs credits:** every narrated line costs characters from your ElevenLabs plan. `ELEVEN_CHARS_PER_HOUR` (default 40000) caps what the whole app may spend per hour; when it is used up, or ElevenLabs errors, the app quietly switches to the Gemini voice. Repeated lines are cached on the server so replays don't cost twice. `ELEVENLABS_MODEL` (default `eleven_flash_v2_5`, the cheapest) can be changed, for example to `eleven_multilingual_v2` for higher quality.

### Why the server sits in the middle
The browser only talks to `/api/ideas`, `/api/script`, `/api/revise` and `/api/tts`. These are fixed-purpose endpoints with their own prompts, size limits and rate limits, not a generic chat proxy, so the shared key can't be used as a free general chatbot.

## Run locally

```bash
cp .env.example .env     # then put your key in .env (it is gitignored)
node server.js           # http://localhost:3000
```

No key handy? Try everything against a built-in fake AI: `npm run dev:mock`.

## Install on your device

AI Story Studio is a Progressive Web App, so the same site installs on every platform with no app store. On first visit a "Get the app" banner appears (hide it for two weeks with ✕; **Settings → How to install** always has the steps). It detects the device and shows the right instructions, plus a one-tap **Install now** button wherever the browser allows one.

| Device | How |
| --- | --- |
| **Android** (Chrome, Edge) | Tap **Install** on the banner, or ⋮ menu → **Install app**. Samsung Internet: menu → Add page to → Home screen. |
| **iPhone / iPad** | Safari → **Share** → **Add to Home Screen** → **Add**. (Apple gives websites no install button, so this is the only way.) |
| **Windows / Linux / ChromeOS** (Chrome, Edge) | Click **Install** on the banner, or the install icon at the right end of the address bar. |
| **Mac** | Chrome / Edge: same install icon. Safari (Sonoma or newer): File → **Add to Dock**. |

Firefox on computers can't install web apps. Once installed, the app opens in its own window with its own icon, the app files are cached so it reopens fast (and offline, though the AI and voices need the network), and long-pressing the icon offers a **New story** shortcut.

**Real installer files (.exe / .dmg / .AppImage / .apk).** These are built from your *deployed* site, so deploy first. See [`packaging/README.md`](packaging/README.md):

- **Windows, Mac, Linux:** GitHub → **Actions → Build desktop apps → Run workflow**, paste your site address, and download the installers a few minutes later (unsigned, so the first launch shows a standard warning).
- **Android:** [`packaging/android/README.md`](packaging/android/README.md) builds a signed `.apk`/`.aab` with PWABuilder in about five minutes; set `ANDROID_APP_ID` and `ANDROID_SHA256_FINGERPRINTS` on the server so it opens without a browser bar.
- **iPhone:** an App Store app needs an Apple Developer account (US$99/year) and a Mac with Xcode. Until then, Add to Home Screen gives iPhone users the same app.

## AI-designed characters and backgrounds

The AI does not just pick from the built-in places. For every story it also writes an art direction (in the same JSON as the script):

- **Characters** can get a custom body (height, build, head size), an outfit (tee, hoodie, dress, suit, armor, robe, overalls, shorts) and extra pieces such as horns, wings, tails, antennas, capes or a glowing sword.
- **Space and cosmic looks** (black holes, planets, "what if" science): a place can be open space (`ground.kind: "none"`: no floor, automatic starfield) with `blackhole`, `planet` and `nebula` objects that are painted procedurally (`public/js/cosmic.js`, no image files) and look the same in 2D and 3D. `grow` makes an object swell over a scene so the viewer seems to fall towards it. A scene can add a full-screen `fx`: `vortex` (light streaks rushing out of a dark centre), `flash`, `fade` or `vignette`. For a documentary look the script can ask for `captions: "cinema"` (italic serif subtitles; also a manual option in Settings) and a minimal `hud` with `style: "readout"` (small label, big serif value, tiny sub-line). Try: *"What if Earth fell into a black hole? Documentary style, 6 scenes."*
- **Places** are built from scratch: sky colours, ground (plain, checker or one of 13 real floors, see below), lighting (day / sunset / night), optional indoor room, background people (`crowd`), and scenery objects (trees, mountains, castles, crystals, signs, lamps, cars, boats, stars, the moon and a free-form "block" for anything else).

The same description is drawn by both the 3D and the 2D renderer (`public/js/scenery3d.js`, `scenery2d.js`, `design.js`). Everything the AI sends is validated and clamped before drawing, so odd answers can't crash the app. In the **Scenes** tab you can tweak the body sliders and outfit, remove the AI's extra parts, or switch a scene back to a built-in place. Leave **Lighting** on *AI picks* to let the AI choose each scene's time of day and sky; Day / Golden hour / Night keep the AI's objects but use their own lighting.

## Sizes, creatures and a more realistic normal 3D look

Every character can have a **size**: `baby`, `toddler`, `kid`, `teen`, `adult` (the default), `tall`, `brute`, `giant`, `titan`, `tiny`, `goblin`, `troll` or `monster`. A size is a full set of body proportions, not a plain scale: a kid has a big head, big eyes and short legs, a brute is wide with long arms, a giant is about 2.5 times an adult and a titan 4 times. The AI picks one by name (`"size": "kid"` on a cast member); numbers it writes itself (height, build, head, legs, arms, eyes) still win over the size, and an exact `1` counts as "not set". The camera frames the biggest character in the scene and spaces everyone out, in both the 3D and 2D renderers, for all three body types.

**Creature features** (`design.features`): `horns`, `fangs`, `tusks`, `pointy-ears`, `tail`, `wings`, `spikes`, `antenna`. They are ready-made pieces, coloured from the character's skin, drawn on every body in 2D and 3D. A goblin has pointy ears, a troll tusks and a monster horns and fangs unless the AI lists its own set.

In the **Scenes** tab each character has a **Size** picker (it fills in the proportions and features), sliders from 30% to 400% (height, build, head, legs, arms, eyes) and a chip for each feature. The code is in `public/js/sizes.js` (pure, unit-tested) and `design.js`; the generated pieces are rebuilt whenever the skin colour changes, never kept from the AI's raw output and never sent back to it.

The normal 3D body (`bodies3d.js`) was reworked to look less like a toy: smaller head, tapered limbs with knees and elbows, hands with fingers and a thumb, shoes with soles, a nose and chin, eyes with iris and highlight, thick brows, skin that wraps soft light and glows warmly at the edge of a shadow, a sky-light rim, a contact shadow under the feet and a light filmic curve. It is still a stylised low-poly engine, not photoreal (see "Limitations").

## Moving action: fights, chases and flights in one scene

A scene does not have to be one pose in one spot. Any character can carry `acts`, a timeline of **beats** (`{ "at": 0..1, "do": "run", "toward": "b" }`) so they travel across the scene, fly, trade blows and get knocked down **on screen**, with the camera following, instead of cutting from "they face off" to "he is on the floor". A scene's `hold` (seconds, 1-30) keeps it on screen longer than its narration.

- A beat has a pose (`do`: any emote, including the new `fly`, `hover`, `charge`, `leap`, `crouch`, `strike`, `kick`, `slam`, `block`, `dodge`, `lie`, `getup`) and optionally `to` (a place name or `[x, z]` metres), `toward` (run or fly up to another character), `alt` (flying height), `hit` (this blow connects with that character) and `force` (`light` / `heavy`).
- The engine (`public/js/motion.js`, pure and deterministic: the same time always gives the same picture, so preview, scrubbing and export agree) does the physics. A blow that lands makes the victim stagger back, or fly and crash to the floor on their own, and gives an impact flash (`impact.js`), a camera shake and a hit sound. Nobody has to write the reaction.
- **The AI's own moves:** when none of the built-in poses fits (a backflip, a spin kick, a signature dance step), the AI can write its own as a few keyframes in the script's `moves` (`public/js/moves.js`): body lift, flip, spin and lean, and arm and leg angles at moments in the move, which the engine smooths between. A flip can turn about the middle of the body (`pivot`), a move can loop, keep a flyer's height, say when its blow lands and count as a dodge. It is plain numbers, clamped and validated like everything else, and it plays in every look in 2D and 3D. The names then work in a beat's `do` or as a character's Action; the **Scenes** tab lists the story's custom moves and lets you remove one.
- Both renderers, every character type (normal, blocky, stick) and all looks use it. Scenes without `acts` take the old code paths untouched.
- The AI is taught when and how to write it (the "MOVING ACTION" section of its prompt, `server.js`). In the **Scenes** tab a choreographed character shows how many moves it has, with a **Clear moves** button, and the scene gets an **Action length** menu.

## Dialogue: characters with their own voices, and the narrator on/off switch

Characters can talk. Each scene has an optional list of **lines** (`"lines": [{ "who": "a", "text": "That slice is mine!" }, ...]`, up to 8 per scene), and the scene's `text` stays the narrator's line.

- **Narrator switch** (Scenes tab, above the characters): on, the narrator reads each scene's text and then the characters speak their lines; off, only the characters speak (`"narrator": false` in the script). With the narrator off the scene text becomes a silent note, and a scene with nobody speaking is a short 2.5 s beat. The AI is told about the switch, so "no narrator, just the characters talking" in the prompt or in a change request works.
- **A voice for every character** (`voice` on each cast member, a pick of 8 types in `library.json`: deep man, bright woman, firm man, breezy woman, fierce man, young girl, calm woman, upbeat guy). The AI chooses one that fits each character, anything missing gets the next unused one so friends do not sound alike, and you can change it in the **Characters** card. A type maps to a Gemini voice, an ElevenLabs voice and a device-voice pitch, so it works with all three voice modes.
- **On screen**: the speaker's mouth moves and the others stand quietly, the close-up shots follow whoever is talking, and the captions show a name tag in the speaker's colour (Big word, Phrase and Cinematic styles). Nobody on screen talks while the narrator does.
- **Editing**: each scene lists its lines with a "who" menu, a text box and a remove button; **Add line** picks someone other than the last speaker, so a conversation goes back and forth.
- **Cost**: every spoken line is its own voice request, so a 3-scene dialogue is about 8 requests instead of 3 (they are cached; free Gemini keys can hit their rate limit, in which case the app waits and retries). The device voice is for the preview only, as before.

The pure logic (cleaning lines, segments, voice assignment) is in `public/js/speech.js`; timing and playback are in `studio.js`.

## A living world: assets, ambient life and props

- **About 90 scenery objects**: nature (grass, flowers, cactus, mushrooms, ponds, snowmen, windmills, volcanoes…), sky life (birds, butterflies, fireflies, falling leaves and snow, bubbles, embers, smoke, planes, hot-air balloons, UFOs, rainbows, auroras), structures and furniture (benches, sofas, beds, desks, TVs, traffic lights, lighthouses, bridges, market stalls, neon and billboard signs, fountains, ferris wheels, stages, campfires…), vehicles (bus, train, bike, rocket, helicopter) and living things (people, dogs, cows). Each has a flat 2D drawing (`assets2d.js`) and a low-poly 3D model (`assets3d.js`).
- **Nothing is static.** Trees, grass and flags sway, clouds drift, birds fly across, buses, people and dogs pass by, smoke rises, fires flicker, water flows, wheels and blades turn. The motion is one shared model (`life.js`) that depends only on time, so scrubbing, playing and exporting always agree. The AI can override it per object with `life` (`none`, `sway`, `drift`, `bob`, `patrol`, `wander`, `fall`, `rise`), `speed`, `span` and `dir`.
- **Build-your-own assets**: the AI can compose a new object from up to 24 simple parts (`{ "type": "build", "parts": [...] }`), e.g. a spaceship or a hover-cart, drawn in both 2D and 3D.
- **The built-in places are alive too** (`ambient.js`): drifting clouds and birds, butterflies and falling leaves in the park, fireflies at night, a plane and helicopter over the city.
- **44 held props** (swords, shields, wands, staffs, guitars, cameras, food, tools, potions, a flag, a bomb, a gift…) listed in `props.js`, and the AI can build its own prop from up to 10 parts (`{ "name": "lollipop", "parts": [...] }`). Both renderers draw the same part list. After adding objects or props run `npm run sync:library` so the AI is told about them.

## Real floors, crowds and 34 ready-made places

- **Real floors** (`public/js/floors.js`): a place's ground `kind` can be `road` (asphalt with dashed lane lines, edge lines and kerbs), `sidewalk` (raised slabs, kerb, a road with a crosswalk, the far pavement), `pavement`, `cobble`, `wood` (planks), `tile`, `carpet`, `grass`, `dirt`, `sand`, `snow`, `court` (a ball court with lines and keys) or `metal` (deck plates). One floor plan (a short list of flat rectangles) is shared by both renderers: low-poly slabs and a textured quad in 3D, perspective polygons and joints in 2D, so a place looks the same in both.
- **Background people** (`public/js/crowd.js`): no street, plaza or beach looks dead any more. The amount comes from the place (`autoLevel`: streets and squares get some people, parks a few, bedrooms, deserts and open space none) or from the AI's `crowd: none | few | some | busy | packed`. They are normal scenery entries (walkers, joggers, kids, chatting pairs, people on benches, cheering groups), so they move, cast shadows and are drawn identically in 2D and 3D. The built-in places get people through `ambient.js`.
- **43 more props and people types** (mailboxes, hydrants, bus stops, fridges, stoves, pianos, fireplaces, whiteboards, lockers, swings, slides, haystacks, wells, scarecrows, pools, chests, portals, robots, holograms, server racks, ice-cream carts, signposts, arcade machines, standers, sitters, chatters, joggers, kids, huddles), each with a 3D and a 2D recipe. Walkers can also move towards or away from the camera (`axis: "z"`).
- **34 ready-made places** (`public/js/places.js`): beach, forest, jungle, snow, mountain, farm, village, castle, harbor, carnival, rooftop, suburb, highway, playground, stadium, campsite, graveyard, moon, space, parking, and indoors kitchen, bedroom, classroom, library, gym, mall, subway, hospital, office, lab, arcade, museum, concert and garage. They are ordinary scenery descriptions (floor, props, crowd, day / sunset / night) that `scene.setting` can name, so they work in 2D and 3D, appear in the Place menu and are described to the AI. Add one by adding an entry to `PLACE_DEFS` and running `npm run sync:library`.
- **No three.js**: the 3D look is still the small custom WebGL renderer (`gl3d.js`), with no third-party dependency.

## Story packs: 20 original genre toolboxes

Ready-made **original** characters, held items and home places in the style of popular genres. Nothing is copied from an existing series: every name, outfit, gadget and map was invented for this app, and the tests refuse any pack text that names a real franchise, character or place (`test/packs.test.mjs`). If a story asks for an existing franchise's character, the AI is told to write an original one of the same genre instead.

| Genre style | Packs (`public/js/packs-*.js`) |
| --- | --- |
| Anime-style genres | Ember Veil Clans (ninja-clan villages), Skyfist Trials (sky tournaments and energy fighters), Ashen Rim Garrison (walled cities and stone giants), Tideborn Crew (pirate crews), Lantern Wardens (spirit guardians), Apex Striker Camp (football talent camp), Luminary Academy (hero school), Moonblade Order (night-creature hunters), Hexwork Academy (curse-sorcery school), Gildwright Guild (alchemy and clockwork), Wayfarer Licence (exam explorers), Sigil Guild (guild mages), Aetherline Online (virtual world), Deadpan Champion (comedy hero), Starlane Bounty (space bounty hunters), Ironhelm Pilots (mecha), Cloak & Cradle (double-life neighbours) |
| Superhero verses | Brightline City (bright city heroes), Pantheon League (mythic icons, a golden capital and a gothic harbour), Skyward Legacy (a teen hero, a famous father and a visitor from far away) |

Together that is **63 characters, 60 held items and 47 places** (each pack also has its own buildings, drawn from simple parts).

- **Characters work in any place.** A pack is a toolbox, not a world. For a "what if I gained the power of a hero" story in an ordinary street or school, give a cast member `"template": "<character id>"` and keep the normal setting. The template supplies the whole look (body, outfit, hair, colours, extra pieces); the AI still writes the character's own `id` and `name`, and any field it also writes (`shirt`, `hair`, `design`…) overrides the template. Unknown templates are ignored. Resolution happens in `sanitizeScript` (`ai.js`), so saved projects keep a plain character.
- **Items and places work with anyone.** A pack place is a normal `setting` value (beach, kitchen… or `ember-village`, `sky-arena`, `rim-city`…) and a pack item is a normal prop name (`moon-blade`, `sea-chart`, `hex-seal`…). They get the same real floors, crowds, ambient life and 2D/3D drawing as the built-in places and props.
- **In the editor**, every character card has a *Pack character…* picker that applies any ready-made look (you can still tweak the colours, sliders and name afterwards).
- **How it is built:** `packkit.js` has the building blocks (hoods, scarves, capes, wings, armour plates, blades, tiered towers, gates, façades…), `packs-anime.js` / `packs-anime2.js` / `packs-hero.js` hold the packs as plain data, `packs.js` registers them. `props.js` merges the items, `places.js` merges the places, and `npm run sync:library` writes the pack list into `public/data/library.json` so `server.js` can describe every pack to the AI (the *STORY PACKS* part of the art guide).
- **Adding your own pack:** copy a pack in one of the `packs-*.js` files, give it new ids (they must be unique across all packs), add it to that file's export, then run `npm run sync:library` and `node test/packs.test.mjs`.

## Superpowers: 30 original powers for any character

Any character in any scene can have a power: `"power": "fire"` on a scene character (or the editor's *Superpower* menu on the scene card). The glow, flames, shards, rings and body changes are drawn by **both** the 2D and the 3D renderer from one shared description (`public/js/powers.js`), so a power looks the same whichever look you pick, and a frame is still a pure function of time (scrubbing, playback and export match).

| Kind | Powers |
| --- | --- |
| Elements | `fire`, `ice`, `lightning`, `water`, `wind`, `earth`, `plant` |
| Energy and mind | `blast` (charges, then fires a beam), `laser` (eye beams), `telekinesis`, `forcefield`, `healing`, `gravity`, `cosmic`, `magnet`, `sonic` |
| Movement and time | `flight`, `speed` (afterimages), `teleport` (vanishes and flashes back every 3.4 s), `timestop` |
| Body changes | `giant`, `shrink` (the camera reframes), `strength`, `metal` (the body turns to steel), `shadow`, `rage` |
| Ghostly and tricky | `invisible`, `ghost`, `clone` (two out-of-step copies), `slash` (blade waves) |

- **Signature powers.** Cast members can have their own power (`"power": "ice"` in `cast`, or the *Signature superpower* menu on the character card); a scene then writes `"power": "signature"` to use it. 62 of the 63 pack characters come with one that suits them (the ember-clan scout throws fire, the courier runs on lightning, the clockwork soldier is metal…), so `"template": "veil-scout"` brings its power along. This is also how the original anime-, Marvel/DC- and Invincible-*style* genre packs get their special moves, without copying any existing character.
- **Screen effects to match.** Every power has a ready-made screen effect (`flame-surge`, `frostbite`, `static-storm`, `mind-storm`, `beam-clash`, `sky-rush`, `speed-force`, `cloak-shimmer`, `earth-shatter`, `tiny-world`, `giant-steps`, `shield-dome`, `shadow-creep`, `healing-light`, `warp-jump`, `laser-burn`, `clockwork`, `rockfall`, `tidal-wave`, `twister`, `overgrowth`, `black-hole`, `sonic-boom`, `deep-space`, `chrome-flash`, `spirit-haze`, `mirror-split`, `rage-burst`, `slash-cut`, `magnetic-field`). The AI is told which one goes with which power and uses it for the big moment; nothing is added automatically, so you stay in control.
- **Poses.** Powers that move the body (flight, giant, shrink, strength, invisible, metal, shadow…) work best on a calm `idle` or `talk` action. A walking, running or dancing character keeps its own motion and only gets the glow.
- **How it is built:** a power is a list of small coloured pieces fixed to the hands, head, torso, hips or the ground (`root`) plus optional body changes (scale, lift, fade, recolour, afterimages, a pose). `chars3d.js` queues the pieces with the body's matrices and draws opaque pieces first and glowing/translucent ones last; `render2d.js` draws the same pieces with strokes and gradients. `ai.js` validates `power` fields (an invented power is dropped), `npm run sync:library` writes the list into `public/data/library.json` for the AI guide, and the editor menus read it.
- **Adding a power:** add an entry to `POW` in `powers.js` (name, note, `parts(t, k)` and optionally `mod(t, k)`), add its screen effect to `POWER_FX` and `effects.json`, run `npm run sync:library` and `node test/powers.test.mjs`.

## Visual effects library

Any scene can carry spectacle: power-ups, shockwaves, lightning, portals, time freezes, reality cracking apart, glitches, speed lines, rain, magic circles, and so on. There are three layers to it, all in plain JSON, so nothing the AI writes can run code:

- **Ready-made effects** (`presets` in `public/data/effects.json`, about 167): `reality-break`, `reality-warp`, `time-freeze`, `portal`, `shockwave`, `turbo`, `hyperspace`, `aura`, `glitch`, `matrix`, `vortex`, `rain`, and newer looks such as `underwater`, `fireworks`, `golden-hour`, `fog`, `found-footage`, `cctv`, `night-vision`, `old-film`, `noir`, `tv-static`, `northern-lights`, `blizzard`, `sandstorm`, `cherry-blossom`, `falling-leaves`, `love`, `comic-impact`, `anime-focus`, `dutch-angle`, `tilt-shift`, `cyberpunk`, `retro-wave`, `inferno`, `frozen`, `blink`, and the newest wave: one for every superpower (above) plus `thermal-vision`, `neon-outline`, `comic-poster`, `impact-frame`, `radar-ping`, `sonar-ping`, `smoke-screen`, `wildfire`, `crystal-cave`, `whirlpool`, `bleach-bypass`, `moonlight`, `tech-shield`, `war-zone`, `jungle`, `abyss`, `cloud-dive`, `aftershock`, `aura-burst`, `final-blow`, `dimension-cut`, `ember-storm`, `glass-shatter`, `storm-front`, `hypno-spiral`, `blueprint`, `photocopy`, `barrier-break`, `ice-spikes` and `lava-ground`. A scene lists up to five: `"fx": ["shockwave", "aura"]`. Any of them can be changed (`{ "preset": "aura", "color": "#ff3030", "i": 1.5, "start": 0.4, "end": 1 }`).
- **Building blocks** (`types`, 77 of them): picture-changing ones (shake, zoom, rgbsplit, glitch, wave, lens, tint, invert, gray, bloom, blur, pixelate, mirror, kaleido, echo, ripple, duotone, tiltshift, zoomblur, tilt, and newer posterize, thermal (heat camera, night vision, x-ray), edges (neon outlines), swirl, slice (cut the picture and slide the halves apart), bleach, motionblur) and ones drawn on top (flash, fade, vignette, bars, scanlines, lines, particles (dots, sparks, hearts, petals, leaves, bubbles, notes; they can sway down or be blown by wind), rings, beam, bolts, orb, shape, cracks, grid, code, text, vortex, magic, grain, fog, godrays, lensflare, spotlight, aurora, fireworks, rays, leak, camcorder, hazard, halftone, and newer flames, frost, arcs, hexshield, vines, tide, tornado, radar, slashes, smoke, crystals, creep, nebula, shards, pillar, clouds, burst, strobe, field, clockwork). Every layer has a time window (`start` / `end`), a `ramp` (flat, up, down, pulse, burst), a strength `i`, a screen position `x` / `y`, colours and a seed.
- **Effects the AI invents.** Because the AI is told about every block and its limits, it can combine them into something new for your idea, either inline in one scene or once in the top-level `effects` and then reused by name. "Someone bends reality" or "time stops and the sky shatters" does not need a preset to exist.

Scene cards show each effect as a chip (click to remove) with a menu to add any ready-made one, so you can also dress scenes up by hand. A preset can bring its own sound when the AI picks none.

**Speed:** `"pace": [1, 3]` makes a walking or running character speed up (or slow down) over the scene, covering more ground as it goes. Together with `turbo`, `speedlines` and a counter in `hud`, a prompt like "someone running faster every second" gets a proper build-up.

How it stays safe and consistent: `public/js/fx-schema.js` validates everything (unknown types and settings are dropped, numbers and colours clamped, at most 5 effects per scene, 10 layers per effect, 8 of the script's own, and a cap on how much is drawn per frame). `public/js/fx.js` draws it as a pure function of time, so scrubbing, playback and the exported video always match. The prompt's effect list is generated from the same JSON file the app draws from, so the AI is never told about something that does not exist. To add a new preset, edit `effects.json` only; to add a new kind of block, add its entry there and a drawing function in `fx.js` or, for the newer families, `fx-more.js` (the tests fail until both exist).

## On-screen graphics and the director's toolkit

Popular explainer, "what if" and challenge videos are mostly infographics, so the AI can put them on any scene. Like the effects they are plain JSON, validated before anything is drawn:

- **Graphics** (`public/data/graphics.json`, 12 types): `title` (headline bar, big card, name tag, rubber stamp), `label` (a tag with a pointer), `counter` (countdown, speed, score; turns red near zero), `meter` (progress / NEED vs HAVE), `gauge` (a dial with a needle), `choices` (a "CHOOSE ONE" card whose highlight scans and lands on a pick), `arrow`, `frame` (viewfinder / REC / scanning), `chart` (bars or line), `clock`, `sticker` (a big emoji) and `list` (a checklist, steps or a ranking). Each has a time window inside the scene (`start` / `end`), an animation (`pop`, `fade`, `slide`), a size, colours and a position. A scene holds up to 8.
- **Top banner**: `"banner": { "text": "What If You Could Stop Time?", "sub": "PART 1" }` keeps a white headline bar at the top of every scene (type it into the Top banner field to add your own).
- **Emphasis words**: `"emphasis": ["seconds", "disappear"]` colours those words in the captions, alternately red and yellow.
- **Two more camera shots**: `extreme` (eyes or one detail fill the screen) and `drone` (a view from far above), in both 2D and 3D.
- **The director's toolkit** in the AI's instructions covers hooks, showing instead of telling, escalation, camera language, sound on the beats, being original, and formats that work. The graphics section of the prompt is generated from `graphics.json`, like the effects, so the AI is never told about something that does not exist. Idea suggestions are also pushed to be bolder and more specific.

Scene cards get a graphics row: edit the main text of each graphic, remove it with the ✕, or add a ready-made starter (countdown, chart, "choose one", stamp...). To add a new graphic type, add its entry to `graphics.json` and a drawing function in `public/js/gfx.js`.

## Reference pictures and videos

Add pictures or videos (the 📎 button on the Create tab, in the chat box, and next to the change box on the Scenes tab; you can also paste or drag pictures into the text boxes) and the AI studies them for colours, camera angles, characters, on-screen graphics and structure, then makes something new in that spirit. With no text at all, a picture is enough: "make a video in the style of these". It never copies a copyrighted character and never tries to work out who a real person is.

- **Pictures** are shrunk to small JPEG stills in your browser. **Videos are not uploaded**: four frames are taken from them on your device (fewer if you attach several things; six stills at most per request), labelled with their time so the AI can read the structure of the video.
- Only those stills are sent, to the AI service, with your request. The app does not store them, and they are not saved in the project.
- The server checks everything again before using it: only JPEG / PNG / WebP data, at most 6 stills, about 450 KB each and 2 MB in total, labels cleaned, and any words inside a picture are treated as part of the picture, never as instructions. Requests over 3 MB are refused (the other routes keep a tiny 80 KB limit).
- iPhone HEIC photos cannot be opened by most browsers; save them as JPEG first.

## Making a video

1. **Create** – describe what you want (or tap *Surprise me*), choose length, design, caption style, voice, then **Make my video**.
2. **Chat** – ask for changes under the video; the AI answers and updates it. **Undo** reverts the last change.
3. **Scenes** – edit narration, character dialogue and voices (and the narrator on/off switch), places, camera, characters, props, crowds, counters by hand.
4. **Preview** – play it, scrub, then **Export video**.

## Leaving the app while it works

Phones put a page to sleep (or throw it away) when you switch to another app, so nothing important depends on the page staying open:

- **Making or changing a video runs on the server as a background job.** The app starts it, saves the job id on your device and then just asks for the result. If you switch apps, lose signal or the phone closes the page, the job keeps going; when you come back the app picks it up and shows the finished video. A job is kept for about 40 minutes. If the server restarted in the meantime, the app says so and offers *Try again*.
- **What you typed is kept**: the idea box is saved as you type, and your video, chat and settings are saved on the device as before.
- **Exporting records in real time in the page**, so it cannot run while the app is hidden. Instead of recording a frozen gap, the export **pauses when you leave and carries on from the same moment when you return** (recorder, sound and clock together). If the phone closes the page completely, the recording is lost and has to be started again; the story itself is safe.

## Voice troubleshooting

Open **Settings → Test the voices**. It tries each voice once and says what is wrong in plain words. Common causes:

- **ElevenLabs free plan:** ElevenLabs can block free accounts when requests come from a server (the error is "detected unusual activity"). [Their help page](https://elevenlabs.io/docs/help-center/account/general/what-does-unusual-activity-detected-free-tier-usage-disabled-if-you-are-using-proxy-vpn-you-might-need-to-purchase-a-paid-plan-to-not-trigger-our-abuse-detectors-mean) says paid plans are not affected; the cheapest is about US$5 a month. Voice Library voices also need a paid plan through the API.
- **Gemini voice:** it uses the same Google key as the story AI (`OPENAI_COMPAT_API_KEY`), so there is nothing extra to set up; pick **Gemini AI** under Narrator. Free Google keys allow only a few voice requests per minute, so the app asks for one scene at a time and, when Google says "slow down", shows *Waiting Ns…* and retries (up to about 2½ minutes) instead of giving up. For long videos, turn on billing for the key's project in Google AI Studio (Projects → Set up billing) to get much higher limits.
- If both voices fail, the app falls back to your device voice, which plays in the preview but **cannot be recorded into the exported video**. Fix a cloud voice (or choose *No voice* for captions only) before you export.

## Limitations (please read)

- The 3D engine is custom, low-poly WebGL with no photoreal materials: "more realistic" here means better proportions, faces, lighting and skin, not real-life photographs. People have no skeleton or cloth simulation, so loose clothing and hair do not flex. Up to 6 characters per story.
- Export records the video **in real time** in your browser, so a 40-second story takes about 40 seconds. It pauses while the app is in the background and carries on when you return (see *Leaving the app while it works*). Output is MP4 where the browser supports it (Safari, recent Chrome), otherwise WebM. Some WebM files show no length in a few players.
- The **ElevenLabs and Gemini voices** are recorded into the video. The **device voice** (your phone's built-in voice) can be heard in the preview but browsers can't record it, so a video exported with the device voice has music and effects only. If the AI voice is unavailable the app switches to the device voice and tells you.
- 3D needs WebGL. If a device has no WebGL the app falls back to the 2D designs.
- Rate limits and background jobs are kept in memory, so they reset when the server restarts (a job in progress is then lost and the app asks you to try again), and are per server instance.

## Tests

```bash
npm run dev:mock                       # terminal 1 (use PORT=3100 to match the default below)
node test/e2e.cjs http://localhost:3100 /tmp/e2e   # terminal 2: headless-Chrome smoke test + screenshots
```

`test/e2e.cjs` needs Playwright and Chrome installed; they are not project dependencies. The reference-upload checks also need `ffmpeg` (they make a test video). The mock server keeps some state between runs, so restart `npm run dev:mock` before each full e2e run.

```bash
node test/fx.test.mjs                  # effects validator: no browser needed (Node 22+)
node test/fx-smoke.cjs http://localhost:3100 /tmp/fxshots   # draws every effect in Chrome, saves a contact sheet (presets.png)
node test/gfx.test.mjs                 # graphics validator: no browser needed
node test/refs.test.mjs                # reference-picture helpers: no browser needed
node test/gfx-smoke.cjs http://localhost:3100 /tmp/gfxshots # draws every graphic in Chrome, saves a contact sheet (graphics.png)
node test/assets.test.mjs              # scenery assets, ambient life, props, custom builds: no browser needed
node test/assets-smoke.cjs http://localhost:3100 /tmp/assetshots # draws every asset and prop in 2D and 3D, saves contact sheets
node test/places-smoke.cjs http://localhost:3100 /tmp/placeshots # draws every ready-made and pack place at day / sunset / night in 2D and 3D (blank picture, missing floor, slow frame = fail)
node test/packs.test.mjs               # story packs: valid designs, items, places, templates in scripts, the AI prompt, and the originality guard (no browser needed)
node test/packs-smoke.cjs http://localhost:3100 /tmp/packshots # draws every pack character and item in 2D and 3D, saves a contact sheet (characters.png)
node test/powers.test.mjs              # superpowers: every power at many moments and poses, signature powers, script validation, library and effects agree (no browser needed)
node test/powers-smoke.cjs http://localhost:3100 /tmp/powershots # draws every power in 2D and 3D and checks it visibly changes the picture, saves a contact sheet (powers.png)
node test/moves.test.mjs               # the AI's own keyframe moves: cleaning, smooth playback, flips about the body's middle, timing, the sanitizer (no browser needed)
node test/motion.test.mjs              # choreography engine: poses, fights, flights, falls, continuity, determinism, the sanitizer (no browser needed)
node test/motion-smoke.cjs http://localhost:3100 /tmp/motionshots # a fight in 2D and 3D for every character type: the picture keeps changing, it lasts its hold, blows make sounds
node test/speech.test.mjs             # dialogue: cleaning lines, segments, voice assignment, who-is-talking poses, timing, the sanitizer (no browser needed)
node test/dialogue-smoke.cjs http://localhost:3100 # dialogue in Chrome: timing, narrator switch, one voice request per speaker (Gemini / ElevenLabs / device), name tags in all caption styles, playback order, recording, seeking
node test/sizes.test.mjs              # sizes and creature features: presets, how numbers and sizes combine, parts from features, the sanitizers, the AI prompt (no browser needed)
node test/export-pause.cjs                # leaving the app mid-export: the recording pauses and carries on (needs the mock server running)
node test/voice-double-tap.cjs          # tapping play twice while the narration is made must not start two runs (needs the mock server running)
npm run sync:library                   # after adding scenery types or props: updates public/data/library.json (the AI's toolkit)
```

`node test/packaging.test.js` checks the desktop wrapper (against a fake Electron), the build workflow and the Android asset-links endpoint. It needs nothing installed.

## Licences

- Fonts in `public/fonts/`: Archivo Black and Poppins, both under the SIL Open Font License 1.1 (licence texts are included next to the fonts).
- Everything else: MIT.
