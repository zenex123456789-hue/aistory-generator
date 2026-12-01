// Keeps public/data/library.json (read by the server to describe the toolkit to the AI) in step with the code:
// the scenery type list (design.js) and the held props (props.js).   node test/sync-library.mjs [--check]
import fs from 'node:fs';
import { DESIGN_DEFAULTS } from '../public/js/design.js';
import { HELD_PROPS } from '../public/js/props.js';
import { PLACE_IDS } from '../public/js/places.js';
import { PACK_INFO } from '../public/js/packs.js';
import { POWER_INFO } from '../public/js/powers.js';
import { EMOTES } from '../public/js/anim.js';
import { PLACE_NAMES } from '../public/js/motion.js';
import { SIZE_INFO, FEATURE_INFO } from '../public/js/sizes.js';

const BASE_SETTINGS = ['street', 'court', 'cafe', 'park', 'desert', 'city', 'room'];   // drawn by the original built-in sets

const file = new URL('../public/data/library.json', import.meta.url);
const lib = JSON.parse(fs.readFileSync(file, 'utf8'));
const want = { ...lib, sizes: SIZE_INFO.map(({ id, label, hint }) => ({ id, label, hint })), features: FEATURE_INFO, emotes: EMOTES, positions: PLACE_NAMES, packs: PACK_INFO, powers: POWER_INFO, settings: [...BASE_SETTINGS, ...PLACE_IDS], props: HELD_PROPS, design: { ...lib.design, sceneryTypes: DESIGN_DEFAULTS.sceneryTypes, groundKinds: DESIGN_DEFAULTS.groundKinds } };
const same = JSON.stringify(want) === JSON.stringify(lib);
if (process.argv.includes('--check')) { console.log(same ? 'library.json is in step with the code' : 'library.json is OUT OF STEP: run  npm run sync:library'); process.exit(same ? 0 : 1); }
if (!same) { fs.writeFileSync(file, JSON.stringify(want, null, 2) + '\n'); console.log('library.json updated: ' + HELD_PROPS.length + ' props, ' + DESIGN_DEFAULTS.sceneryTypes.length + ' scenery types'); } else console.log('library.json already up to date');
