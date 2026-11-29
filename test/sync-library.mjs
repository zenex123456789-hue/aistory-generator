// Keeps public/data/library.json (read by the server to describe the toolkit to the AI) in step with the code:
// the scenery type list (design.js) and the held props (props.js).   node test/sync-library.mjs [--check]
import fs from 'node:fs';
import { DESIGN_DEFAULTS } from '../public/js/design.js';
import { HELD_PROPS } from '../public/js/props.js';

const file = new URL('../public/data/library.json', import.meta.url);
const lib = JSON.parse(fs.readFileSync(file, 'utf8'));
const want = { ...lib, props: HELD_PROPS, design: { ...lib.design, sceneryTypes: DESIGN_DEFAULTS.sceneryTypes } };
const same = JSON.stringify(want) === JSON.stringify(lib);
if (process.argv.includes('--check')) { console.log(same ? 'library.json is in step with the code' : 'library.json is OUT OF STEP: run  npm run sync:library'); process.exit(same ? 0 : 1); }
if (!same) { fs.writeFileSync(file, JSON.stringify(want, null, 2) + '\n'); console.log('library.json updated: ' + HELD_PROPS.length + ' props, ' + DESIGN_DEFAULTS.sceneryTypes.length + ' scenery types'); } else console.log('library.json already up to date');
