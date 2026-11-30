// STORY PACKS: ready-made, ORIGINAL characters, held items and home places in the style of popular genres (ninja clans, sky tournaments,
// pirate crews, spirit wardens, hero academies, mecha pilots, city heroes, mythic icons ...). Packs are only a toolbox:
//   - a character template can be used in ANY place (a "what if I got the power of ..." story in an ordinary street is fine),
//   - a pack place can host ANY cast, and a pack item can be held by anyone.
// Nothing in here copies an existing series: names, designs and maps are invented.
import { ANIME_PACKS_A } from './packs-anime.js';
import { ANIME_PACKS_B } from './packs-anime2.js';
import { HERO_PACKS } from './packs-hero.js';
import { SIGNATURE } from './powers.js';

export const PACKS = [...ANIME_PACKS_A, ...ANIME_PACKS_B, ...HERO_PACKS];

/** id -> a full cast entry (skin, hair, hairStyle, shirt, pants, accessory, shirtText, design) */
export const TEMPLATES = {};
export const PACK_PROPS = {};
export const PACK_PLACE_DEFS = {};
export const PACK_INFO = [];   // what the AI is told: id, name, genre, blurb, characters [{id,name,note}], items [names], places [ids]
for (const p of PACKS) {
  for (const c of p.characters) TEMPLATES[c.id] = { ...c, pack: p.id, ...(SIGNATURE[c.id] ? { power: SIGNATURE[c.id] } : {}) };
  Object.assign(PACK_PROPS, p.items);
  Object.assign(PACK_PLACE_DEFS, p.places);
  PACK_INFO.push({ id: p.id, name: p.name, genre: p.genre, blurb: p.blurb, characters: p.characters.map((c) => ({ id: c.id, name: c.name, note: c.note, ...(SIGNATURE[c.id] ? { power: SIGNATURE[c.id] } : {}) })), items: Object.keys(p.items), places: Object.keys(p.places) });
}
export const TEMPLATE_IDS = Object.keys(TEMPLATES);
