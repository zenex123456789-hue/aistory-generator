// Unit tests for the story packs (packs.js): structure, valid designs/items/places, template resolution in sanitizeScript,
// and an ORIGINALITY guard: nothing in a pack may carry the name of an existing franchise, character, place or signature item.
// node test/packs.test.mjs
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { PACKS, TEMPLATES, PACK_PROPS, PACK_PLACE_DEFS, PACK_INFO } from '../public/js/packs.js';
import { sanitizeDesign, sanitizeProp, DESIGN_DEFAULTS } from '../public/js/design.js';
import { sanitizeScript } from '../public/js/ai.js';
import { HELD_PROPS, propParts } from '../public/js/props.js';
import { PLACE_IDS, placeScenery } from '../public/js/places.js';

const lib = JSON.parse(fs.readFileSync(new URL('../public/data/library.json', import.meta.url), 'utf8'));
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL', m); } else if (process.env.VERBOSE) console.log('PASS', m); };
const HEX = /^#[0-9a-f]{6}$/i;

// ---- structure ----
ok(PACKS.length >= 20, `${PACKS.length} packs (want 20+)`);
const ids = (xs) => new Set(xs).size === xs.length;
ok(ids(PACKS.map((p) => p.id)), 'pack ids are unique');
const charIds = PACKS.flatMap((p) => p.characters.map((c) => c.id)), itemIds = PACKS.flatMap((p) => Object.keys(p.items)), placeIds = PACKS.flatMap((p) => Object.keys(p.places));
ok(ids(charIds) && ids(itemIds) && ids(placeIds), 'character, item and place ids are unique across all packs');
ok(Object.keys(TEMPLATES).length === charIds.length && Object.keys(PACK_PROPS).length === itemIds.length && Object.keys(PACK_PLACE_DEFS).length === placeIds.length, 'registries hold everything');
const BASE_PROPS = HELD_PROPS.filter((x) => !itemIds.includes(x));
ok(itemIds.every((i) => !BASE_PROPS.includes(i)), 'pack items do not shadow built-in props');
ok(placeIds.every((i) => !DESIGN_DEFAULTS.sceneryTypes.includes(i)), 'pack places do not collide with scenery types');
for (const p of PACKS) {
  ok(p.characters.length >= 3, `${p.id}: 3+ characters (${p.characters.length})`);
  ok(Object.keys(p.items).length >= 3, `${p.id}: 3+ held items (${Object.keys(p.items).length})`);
  ok(Object.keys(p.places).length >= 2, `${p.id}: 2+ home places (${Object.keys(p.places).length})`);
  ok(p.name && p.genre && p.blurb && p.blurb.length > 20, `${p.id}: has a name, genre and blurb`);
}

// ---- characters ----
for (const [id, t] of Object.entries(TEMPLATES)) {
  const d = sanitizeDesign(t.design, lib);
  ok(!!d && d.parts.length === t.design.parts.length && t.design.parts.length >= 1 && t.design.parts.length <= 14, `${id}: design survives validation with ${t.design.parts.length} parts`);
  ok(d && d.parts.every((q, i) => ['head', 'torso', 'hips', 'handL', 'handR'].includes(q.on) && HEX.test(q.color) && q.size.every((v, k) => v === t.design.parts[i].size[k]) && q.pos.every((v, k) => v === t.design.parts[i].pos[k])), `${id}: no part was clamped or dropped`);
  ok([t.skin, t.hair, t.shirt, t.pants].every((c) => HEX.test(c)) && lib.hairStyles.includes(t.hairStyle) && lib.accessories.includes(t.accessory), `${id}: colours, hair style and accessory are valid`);
  ok(t.shirtText.length <= 5 && t.name.length <= 24 && t.note && t.note.length > 10, `${id}: name, note and shirt text are sane`);
}
ok(new Set(Object.values(TEMPLATES).map((t) => JSON.stringify([t.skin, t.hair, t.shirt, t.pants, t.design.outfit, t.design.parts.length]))).size === charIds.length, 'every character looks different from every other');

// ---- items ----
for (const [name, def] of Object.entries(PACK_PROPS)) {
  ok(HELD_PROPS.includes(name) && lib.props.includes(name), `${name}: registered as a held prop (and in library.json)`);
  ok(def.parts.length >= 2 && def.parts.length <= 10, `${name}: 2-10 parts (${def.parts.length})`);
  const pp = propParts(name);
  ok(Array.isArray(pp) && pp.length === def.parts.length && pp.every((q) => q.on === 'handR'), `${name}: propParts gives the hand parts`);
  const sp = sanitizeProp(name, lib);
  ok(sp === name, `${name}: the AI can name it as a prop`);
  const rt = sanitizeProp({ name, parts: def.parts }, lib);
  ok(rt && rt.parts.length === def.parts.length && rt.parts.every((q, i) => q.size.every((v, k) => v === def.parts[i].size[k])), `${name}: parts are within the prop limits`);
}

// ---- places ----
const TYPES = new Set(DESIGN_DEFAULTS.sceneryTypes);
for (const [id, fn] of Object.entries(PACK_PLACE_DEFS)) {
  ok(PLACE_IDS.includes(id) && lib.settings.includes(id), `${id}: is a setting (and in library.json)`);
  for (const time of ['day', 'sunset', 'night']) {
    const d = fn(time);
    ok(d && d.name && Array.isArray(d.objects) && d.objects.length >= 6 && d.objects.length <= 28, `${id}/${time}: ${d.objects.length} objects`);
    ok(d.objects.every((o) => TYPES.has(o.type)), `${id}/${time}: only known object types (${d.objects.filter((o) => !TYPES.has(o.type)).map((o) => o.type).join(',')})`);
    ok(d.objects.every((o) => o.type !== 'build' || (o.parts && o.parts.length >= 1 && o.parts.length <= 24)), `${id}/${time}: build objects have 1-24 parts`);
    const sc = placeScenery(id, time);
    ok(sc && sc.objects.length >= d.objects.length * 0.9, `${id}/${time}: the scenery description validates (${sc ? sc.objects.length : 0}/${d.objects.length} objects kept)`);
  }
}

// ---- templates in scripts ----
const base = (cast) => ({ cast, scenes: [{ text: 'hi', chars: [{ id: 'a' }] }] });
const tpl = Object.values(TEMPLATES)[0];
let s = sanitizeScript(base([{ id: 'a', name: 'Mira', template: tpl.id }]), lib);
ok(s.cast[0].name === 'Mira' && s.cast[0].shirt === tpl.shirt && s.cast[0].design && s.cast[0].design.parts.length === tpl.design.parts.length, 'a template gives the whole look but keeps the AI-written name');
s = sanitizeScript(base([{ id: 'a', name: 'Mira', template: tpl.id.toUpperCase(), shirt: '#123456', design: { outfit: 'robe' } }]), lib);
ok(s.cast[0].shirt === '#123456' && s.cast[0].design.outfit === 'robe' && s.cast[0].design.parts.length === tpl.design.parts.length, 'fields written next to a template override it (parts stay)');
s = sanitizeScript(base([{ id: 'a', name: 'Mira', template: 'no-such-hero' }]), lib);
ok(s.cast[0].name === 'Mira' && !s.cast[0].design, 'an unknown template is ignored');
s = sanitizeScript(base([{ id: 'a', template: tpl.id }]), lib);
ok(s.cast[0].name === tpl.name, 'no name written: the template name is used');
s = sanitizeScript(base(Object.keys(TEMPLATES).slice(0, 6).map((id, i) => ({ id: 'c' + i, template: id }))), lib);
ok(s.cast.length === 6 && s.cast.every((c) => c.design), 'six template characters in one cast');
s = sanitizeScript({ cast: [{ id: 'a' }], scenes: [{ text: 'x', setting: placeIds[0], props: [itemIds[0], itemIds[1]], chars: [{ id: 'a' }] }] }, lib);
ok(s.scenes[0].setting === placeIds[0] && s.scenes[0].props.length === 2, 'a pack place is a valid setting and pack items are valid props');

// ---- offline: every client module must be in the service worker's precache list ----
const sw = fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
const missing = fs.readdirSync(new URL('../public/js/', import.meta.url)).filter((f) => f.endsWith('.js') && !sw.includes(`'/js/${f}'`));
ok(missing.length === 0, 'every public/js module is precached by the service worker' + (missing.length ? ': missing ' + missing.join(', ') : ''));

// ---- the library the AI reads ----
ok(JSON.stringify(lib.packs) === JSON.stringify(PACK_INFO), 'library.json lists the packs (run npm run sync:library if this fails)');
const server = fs.readFileSync(new URL('../server.js', import.meta.url), 'utf8');
ok(server.includes('STORY PACKS') && server.includes('LIB_PACKS') && server.includes('"template"'), 'the AI prompt explains packs and the "template" field');
const guide = createRequire(import.meta.url)('../server.js').artGuide();
ok(!guide.includes('${LIB_PACKS}') && PACKS.every((p) => guide.includes(p.id) && guide.includes(p.name)), 'the AI prompt lists every pack');
ok(Object.keys(TEMPLATES).every((id) => guide.includes(id)) && Object.keys(PACK_PROPS).every((id) => guide.includes(id)) && Object.keys(PACK_PLACE_DEFS).every((id) => guide.includes(id)), 'the AI prompt names every character, item and place');
ok(guide.length < 60000, `the art guide stays a sane size (${guide.length} chars)`);

// ---- originality guard ----
const BANNED = ['naruto', 'sasuke', 'sakura haruno', 'hokage', 'konoha', 'kakashi', 'sharingan', 'rasengan', 'akatsuki', 'dragon ball', 'dragonball', 'goku', 'vegeta', 'saiyan', 'kamehameha', 'frieza', 'attack on titan', 'shingeki', 'eren', 'mikasa', 'armin', 'survey corps', 'scout regiment', 'odm', 'one piece', 'luffy', 'zoro', 'sanji', 'straw hat', 'gum-gum', 'bleach', 'ichigo', 'shinigami', 'soul reaper', 'zanpakuto', 'soul society', 'blue lock', 'isagi', 'bachira', 'my hero academia', 'boku no hero', 'deku', 'bakugo', 'all might', 'quirk', 'demon slayer', 'tanjiro', 'nezuko', 'nichirin', 'hashira', 'jujutsu', 'gojo', 'itadori', 'sukuna', 'fullmetal', 'elric', 'hunter x hunter', 'killua', 'fairy tail', 'natsu', 'sword art', 'kirito', 'aincrad', 'one punch', 'saitama', 'genos', 'cowboy bebop', 'evangelion', 'gundam', 'spy x family', 'anya', 'forger', 'chainsaw', 'haikyuu', 'pokemon', 'pikachu', 'marvel', 'spider-man', 'spiderman', 'iron man', 'ironman', 'tony stark', 'captain america', 'avengers', 'x-men', 'wolverine', 'thanos', 'black panther', 'hulk', 'asgard', 'wakanda', 'stark tower', 'dc comics', 'superman', 'batman', 'bruce wayne', 'wonder woman', 'green lantern', 'aquaman', 'gotham', 'metropolis', 'krypton', 'justice league', 'joker', 'harley', 'invincible', 'omni-man', 'omniman', 'viltrum', 'grayson', 'daily planet', 'batcave', 'fortress of solitude', 'themyscira', 'atlantis', 'web-shooter', 'webshooter', 'jolly roger'];
const texts = [];
for (const p of PACKS) {
  texts.push(p.id, p.name, p.genre, p.blurb);
  for (const c of p.characters) texts.push(c.id, c.name, c.note, c.shirtText);
  for (const k of Object.keys(p.items)) texts.push(k);
  for (const [k, fn] of Object.entries(p.places)) texts.push(k, fn('day').name);
}
const blob = texts.join(' | ').toLowerCase();
const hits = BANNED.filter((w) => new RegExp('(^|[^a-z])' + w.replace(/[-.]/g, '[-. ]?') + '($|[^a-z])').test(blob));
ok(hits.length === 0, 'no pack text names an existing franchise, character or place' + (hits.length ? ': ' + hits.join(', ') : ''));
// signature looks that would make a character recognisable: none of these colour combinations on a template
const sig = Object.values(TEMPLATES).filter((t) => /straw|bat|web|spider|reactor/.test((t.id + t.name + t.note).toLowerCase()));
ok(sig.length === 0, 'no character description hints at a signature look');

console.log(fail ? `\n${fail} of ${n} FAILED` : `\nall ${n} checks passed (${PACKS.length} packs, ${charIds.length} characters, ${itemIds.length} items, ${placeIds.length} places)`);
process.exit(fail ? 1 : 0);
