// READY-MADE PLACES: beach, forest, snow, farm, harbor, carnival, rooftop, suburb, kitchen, bedroom, classroom, library, gym, mall, subway...
// Each one is just a scenery description (exactly what the AI writes for a custom place: sky, ground, room, objects, crowd), so a ready-made
// place gets the real floors, the background people, the props and the ambient motion of every custom place, in BOTH the 2D and the 3D look.
// scene.setting names one of them (see PLACE_IDS); the renderers call placeScenery(setting, time) when the scene has no scenery of its own.
import { sanitizeScenery } from './design.js';

const SKY = {
  day: { sky: ['#3b8fe8', '#cfe9ff'], glow: '#fff4c8' },
  sunset: { sky: ['#3e3a8c', '#ff9a5c'], glow: '#ffb070' },
  night: { sky: ['#050818', '#19224f'], glow: '#26346b' },
};
const o = (type, x, z, extra = {}) => ({ type, x, z, ...extra });
const row = (type, count, xr, z, extra = {}) => ({ type, count, xr, zr: [z, z], x: (xr[0] + xr[1]) / 2, z, ...extra });
const scatter = (type, count, xr, zr, extra = {}) => ({ type, count, xr, zr, x: (xr[0] + xr[1]) / 2, z: (zr[0] + zr[1]) / 2, ...extra });

/** Sun / moon / stars / clouds for an open-air place. */
function heavens(t, o2 = {}) {
  const cl = o2.clouds === undefined ? 4 : o2.clouds;
  if (t === 'night') return [o('moon', -14, -110, { s: 1.6, y: 36 }), scatter('star', 24, [-80, 80], [-130, -130], { yr: [20, 70], seed: 4 }), ...(cl ? [scatter('cloud', Math.min(cl, 2), [-50, 50], [-70, -55], { s: 2.4, yr: [20, 30], color: '#3a4470', seed: 8 })] : [])];
  if (t === 'sunset') return [o('sun', 16, -110, { s: 1.8, y: 14 }), ...(cl ? [scatter('cloud', cl, [-60, 60], [-75, -55], { s: 3, yr: [16, 30], color: '#ffc4a0', seed: 8 })] : [])];
  return [o('sun', 22, -110, { s: 1.5, y: 36 }), ...(cl ? [scatter('cloud', cl, [-60, 60], [-75, -55], { s: 3, yr: [18, 34], seed: 8 })] : [])];
}
const lamps = (t, xr = [-12, 12], z = -6) => row('lamp', 3, xr, z, {});
const night = (t) => t === 'night';

// Each place: (time) => { name, ground, room?, crowd?, objects }.  Colours are chosen for the light, objects for the story.
export const PLACE_DEFS = {
  beach: (t) => ({ name: 'Beach', crowd: 'few', ground: { kind: 'sand', color: t === 'night' ? '#b9a074' : '#ecd29a', color2: '#d4b874' }, objects: [
    ...heavens(t, { clouds: 3 }), o('water', 0, -40, { s: 2.2, color: t === 'sunset' ? '#e0875a' : '#3fa5e8' }), o('water', 0, -58, { s: 3, color: t === 'sunset' ? '#b66a6a' : '#2f8fd8' }),
    row('palm', 3, [-14, 14], -16, { s: 1 }), o('boat', 14, -28, { s: 0.8, life: 'patrol', span: 20 }), o('umbrella', -6, -5, { color: '#ef4444', color2: '#ffffff' }), o('umbrella', 7, -7, { color: '#3b82f6', color2: '#ffffff' }),
    o('sandcastle', 4.5, -3.4), o('rug', -4.5, -3.2, { s: 0.7, color: '#ff7ab6', color2: '#ffffff' }), scatter('rock', 4, [-14, 14], [-9, -14], { s: 0.8, seed: 3 }),
    scatter('flowers', 5, [-12, 12], [-10, -14], { seed: 5 }), o('birds', 0, -40, { s: 1.3, y: 14 }), ...(t === 'night' ? [o('campfire', -8, -4)] : [o('lighthouse', -22, -50, { s: 1.1 })]) ] }),
  forest: (t) => ({ name: 'Forest', crowd: 'none', ground: { kind: 'grass', color: t === 'night' ? '#2c5b34' : '#4f9a45', color2: '#6dbb5a' }, objects: [
    ...heavens(t, { clouds: 2 }), scatter('pine', 8, [-26, 26], [-18, -40], { s: 1.4, seed: 2 }), scatter('tree', 7, [-22, 22], [-10, -30], { s: 1.2, seed: 7 }), scatter('pine', 6, [-30, 30], [-45, -75], { s: 1.8, seed: 12 }),
    scatter('bush', 7, [-12, 12], [-5, -14], { s: 1, seed: 21 }), scatter('mushroom', 4, [-8, 8], [-4, -9], { seed: 9 }), o('log', 5.5, -5, { s: 1 }), scatter('flowers', 6, [-12, 12], [-4, -12], { seed: 15 }), scatter('grass', 8, [-14, 14], [-3, -10], { seed: 17 }),
    scatter('leaf', 10, [-10, 10], [-4, -14], { yr: [2, 10], seed: 31 }), ...(t === 'night' ? [scatter('firefly', 14, [-12, 12], [-4, -16], { yr: [0.6, 3], seed: 23 })] : [scatter('butterfly', 3, [-8, 8], [-4, -12], { yr: [1, 3], seed: 25 }), o('birds', 8, -30, { y: 15 })]), o('rock', -6.5, -6, { s: 1.2 }) ] }),
  jungle: (t) => ({ name: 'Jungle', crowd: 'none', ground: { kind: 'dirt', color: '#5a4630', color2: '#3f5a2a', verge: '#2f6a2f' }, objects: [
    ...heavens(t, { clouds: 1 }), scatter('palm', 8, [-24, 24], [-8, -34], { s: 1.2, seed: 3 }), scatter('tree', 6, [-26, 26], [-14, -50], { s: 1.7, color: '#2f7a2f', seed: 11 }), scatter('bush', 10, [-14, 14], [-4, -14], { s: 1.3, color: '#2f8a3a', seed: 14 }),
    o('pond', 7, -10, { s: 0.9 }), scatter('flowers', 8, [-12, 12], [-3, -10], { seed: 6, color: '#ff4f8a' }), o('log', -6, -5), o('rock', 9, -4, { s: 1.4 }), scatter('butterfly', 4, [-8, 8], [-4, -12], { yr: [1, 3], seed: 25 }), o('birds', -6, -30, { s: 1.5, y: 15 }), ...(t === 'night' ? [scatter('firefly', 18, [-12, 12], [-4, -16], { yr: [0.6, 3], seed: 23 })] : []) ] }),
  snow: (t) => ({ name: 'Snowy Village', crowd: 'few', ground: { kind: 'snow', color: t === 'night' ? '#aeb9d6' : '#f3f8fd', color2: '#d4e2f2' }, objects: [
    ...heavens(t, { clouds: 3 }), scatter('pine', 9, [-26, 26], [-14, -45], { s: 1.5, color: '#2c6a4a', color2: '#ffffff', seed: 5 }), o('house', -9, -12, { s: 1.2, color: '#a8553a' }), o('house', 10, -16, { s: 1.1, color: '#6a7ab8' }), o('smoke', -9.5, -12, { y: 6.2 }),
    o('snowman', 6.5, -5, { s: 1 }), o('igloo', -8, -6, { s: 0.9 }), row('lamp', 3, [-12, 12], -8, {}), scatter('rock', 4, [-14, 14], [-8, -16], { s: 0.9, color: '#9aa3b8', seed: 3 }), scatter('snow', 24, [-12, 12], [-3, -16], { yr: [2, 12], seed: 40 }),
    o('bench', 2, -5.5, { s: 1 }), ...(t === 'night' ? [o('campfire', -4, -4)] : []) ] }),
  mountain: (t) => ({ name: 'Mountains', crowd: 'none', ground: { kind: 'dirt', color: '#8a7a5a', color2: '#6f6048', verge: '#5a7a4a' }, objects: [
    ...heavens(t, { clouds: 5 }), o('mountain', -22, -95, { s: 5, color: '#7a8aa0', color2: '#ffffff' }), o('mountain', 14, -105, { s: 6, color: '#6a7a92', color2: '#ffffff' }), o('mountain', 44, -90, { s: 4, color: '#8a98ac', color2: '#ffffff' }),
    scatter('pine', 8, [-22, 22], [-14, -40], { s: 1.4, seed: 4 }), scatter('rock', 8, [-14, 14], [-4, -16], { s: 1.2, color: '#8a8f99', seed: 6 }), o('tent', -7, -7, { s: 1, color: '#ef6a3a' }), o('campfire', 4.5, -4.5), o('log', 7.5, -5), o('flag', 11, -8, { s: 0.8 }),
    scatter('flowers', 6, [-12, 12], [-4, -10], { seed: 9 }), o('birds', 6, -45, { s: 1.5, y: 20 }) ] }),
  farm: (t) => ({ name: 'Farm', crowd: 'few', ground: { kind: 'grass', color: '#7bb55a', color2: '#9bd070', verge: '#8a6a40' }, objects: [
    ...heavens(t, { clouds: 4 }), o('barn', -9, -18, { s: 1.2 }), o('windmill', 16, -30, { s: 1.1 }), o('haystack', 8, -9, { s: 1 }), o('haystack', 12, -11, { s: 0.8 }), o('scarecrow', -5.5, -10), o('well', 6, -7, { s: 0.9 }),
    row('fence', 6, [-14, 14], -12, {}), scatter('cow', 3, [-10, 10], [-14, -20], { life: 'wander', seed: 4 }), scatter('tree', 4, [-24, 24], [-25, -40], { seed: 8 }), scatter('flowers', 8, [-12, 12], [-4, -10], { seed: 11 }), scatter('grass', 10, [-14, 14], [-3, -9], { seed: 13 }),
    o('dog', 3, -4, { life: 'wander' }), o('birds', 4, -35, { y: 16 }), scatter('crate', 3, [-12, -6], [-6, -8], { s: 0.9, seed: 3 }) ] }),
  village: (t) => ({ name: 'Old Village', crowd: 'some', ground: { kind: 'cobble', color: '#9a9690', color2: '#6a6660', verge: '#6f8a4a' }, objects: [
    ...heavens(t, { clouds: 3 }), o('castle', 0, -85, { s: 1.8 }), o('house', -12, -9, { s: 1.2, color: '#c27a4a' }), o('house', 12, -10, { s: 1.2, color: '#8a9ac8' }), o('house', -26, -14, { s: 1.1, color: '#d6b46a' }), o('house', 26, -16, { s: 1.1, color: '#b8626a' }),
    o('well', 0, -9, { s: 1 }), o('stall', -7, -6.5, { color: '#d9534f' }), o('stall', 7, -6.5, { color: '#3a7ad8' }), row('lamp', 4, [-18, 18], -5.5, {}), o('banner', 0, -10, { y: 4.6, s: 1.3 }), scatter('tree', 3, [-20, 20], [-20, -32], { seed: 4 }), o('dog', 4, -4, { life: 'wander' }),
    o('cow', -16, -7, { life: 'none' }), scatter('crate', 3, [3, 9], [-5, -6], { s: 0.8, seed: 3 }) ] }),
  castle: (t) => ({ name: 'Castle Grounds', crowd: 'few', ground: { kind: 'cobble', color: '#8f8b86', color2: '#65615c', verge: '#5f8a45' }, objects: [
    ...heavens(t, { clouds: 3 }), o('castle', 0, -50, { s: 2.4 }), o('castle', -34, -70, { s: 1.5 }), row('column', 4, [-12, 12], -9, { s: 0.8 }), row('torch', 4, [-9, 9], -6, {}), o('flag', -9, -7, { s: 1 }), o('flag', 9, -7, { s: 1 }), o('statue', -5.5, -11, { s: 1 }), o('statue', 5.5, -11, { s: 1 }),
    scatter('banner', 2, [-8, 8], [-8, -8], { y: 5, s: 1.2, seed: 5 }), o('chest', 7.5, -4.4, { s: 0.9 }), scatter('bush', 5, [-14, 14], [-14, -22], { seed: 9 }), o('fountain', 0, -16, { s: 1 }), o('birds', 5, -35, { y: 18 }) ] }),
  harbor: (t) => ({ name: 'Harbour', crowd: 'some', ground: { kind: 'wood', color: '#9a7048', color2: '#6f4f30', verge: '#3a5a6a' }, objects: [
    ...heavens(t, { clouds: 3 }), o('water', 0, -34, { s: 2.4, color: t === 'sunset' ? '#d98a5a' : '#2f86d0' }), o('boat', -10, -26, { s: 1.4 }), o('boat', 12, -30, { s: 1.1, color: '#d9534f', life: 'patrol', span: 24 }), o('lighthouse', 22, -50, { s: 1.2 }),
    scatter('crate', 6, [-12, 12], [-4.5, -8], { s: 1, seed: 3, color: '#a9784a' }), row('lamp', 3, [-12, 12], -5, {}), o('signpost', -6, -4.5, { s: 1 }), o('bench', 6, -4.5, { s: 1 }), scatter('birds', 2, [-10, 10], [-30, -40], { y: 12, seed: 7 }), o('build', 14, -10, { s: 1, parts: [
      { shape: 'box', size: [0.6, 8, 0.6], pos: [0, 4, 0], color: '#e0a21a' }, { shape: 'box', size: [7, 0.5, 0.6], pos: [-2.8, 8.2, 0], color: '#e0a21a' }, { shape: 'box', size: [0.1, 3, 0.1], pos: [-5.5, 6.7, 0], color: '#444444' }, { shape: 'box', size: [1.4, 1, 1], pos: [-5.5, 5, 0], color: '#cc3a3a' } ] }) ] }),
  carnival: (t) => ({ name: 'Carnival', crowd: 'packed', ground: { kind: 'dirt', color: '#a88a62', color2: '#8a6e48' }, objects: [
    ...heavens(t === 'day' ? 'sunset' : t, { clouds: 2 }), o('ferris', 12, -24, { s: 1.2 }), o('stall', -8, -7, { color: '#ff5a7a' }), o('stall', 8, -7, { color: '#ffb02e' }), o('icecream', -3.4, -4.4, { s: 1 }), o('arcade', 4.2, -5, { s: 1 }),
    row('banner', 3, [-10, 10], -9, { y: 5, s: 1.3 }), row('lamp', 4, [-14, 14], -6, {}), o('neon', -2.2, -12, { text: 'CARNIVAL', s: 1, color: '#2a1a4a', color2: '#ff4fd8' }), o('balloon', -12, -14, { y: 7, color: '#ff4f8a' }), o('balloon', 15, -12, { y: 9, color: '#4fd0ff' }),
    scatter('trashcan', 2, [-12, 12], [-4, -6], { seed: 5 }), o('tent', -16, -16, { s: 1.4, color: '#e04a4a' }), scatter('bubble', 8, [-10, 10], [-4, -12], { yr: [1, 6], seed: 33 }) ] }),
  rooftop: (t) => ({ name: 'Rooftop', crowd: 'none', ground: { kind: 'metal', color: '#6a7078', color2: '#4a5058', verge: '#2a2e34' }, objects: [
    ...heavens(t === 'day' ? 'sunset' : t, { clouds: 2 }), row('building', 6, [-60, 60], -45, { s: 1.8, color: '#4a5268' }), row('building', 5, [-50, 50], -80, { s: 2.4, color: '#3a4258' }), o('tower', 30, -70, { s: 1.4 }),
    row('fence', 6, [-14, 14], -9, { color: '#9aa1ab' }), o('vending', -8, -6, { s: 1 }), scatter('crate', 4, [4, 12], [-5, -8], { s: 1, seed: 4 }), o('plant', 8, -4.4, { s: 1 }), o('build', 11, -7, { s: 1, parts: [{ shape: 'cyl', size: [0.12, 6, 0.12], pos: [0, 3, 0], color: '#a9b0ba' }, { shape: 'box', size: [2, 0.1, 0.1], pos: [0, 5, 0], color: '#a9b0ba' }, { shape: 'sph', size: [0.3, 0.3, 0.3], pos: [0, 6.1, 0], color: '#ff3030', glow: true }] }),
    o('bench', -3, -5.5, { s: 1 }), o('helicopter', -30, -60, { y: 16, life: 'patrol', span: 80 }), o('birds', 6, -35, { y: 14 }) ] }),
  suburb: (t) => ({ name: 'Suburb', crowd: 'some', ground: { kind: 'sidewalk', color: '#cfcbc0', color2: '#4a4d55', verge: '#6aaa4a' }, objects: [
    ...heavens(t, { clouds: 4 }), row('house', 3, [-18, 18], -22, { s: 1.2 }), o('house', -10, -22, { color: '#e8c9a0' }), o('house', 4, -22, { color: '#a8c8e8' }), o('house', 18, -22, { color: '#e8a8a8' }), row('tree', 4, [-16, 16], -16, { s: 1 }),
    o('mailbox', -6, -12, { s: 1 }), o('hydrant', 6, -11.5, { s: 1 }), row('lamp', 3, [-12, 12], -11, {}), o('car', 12, -6, { s: 1, life: 'none', color: '#d9534f' }), o('car', -14, -7, { s: 1, life: 'patrol', span: 60, color: '#3a7ad8' }), o('trashcan', 9, -12, { s: 1 }), o('bike', -3, -7.5, { s: 1, life: 'patrol', span: 30 }),
    scatter('bush', 5, [-14, 14], [-15, -19], { seed: 8 }), o('dog', 5, -12.4, { life: 'wander' }), o('birds', 0, -35, { y: 14 }) ] }),
  highway: (t) => ({ name: 'Highway', crowd: 'none', ground: { kind: 'road', color: '#44474f', color2: '#f2efe4', verge: '#7a8a4a' }, objects: [
    ...heavens(t, { clouds: 4 }), o('mountain', -30, -100, { s: 4, color: '#8a98ac', color2: '#ffffff' }), o('mountain', 20, -105, { s: 5, color: '#7a8aa0', color2: '#ffffff' }), o('car', -10, -6, { s: 1.1, life: 'patrol', span: 110, speed: 3, color: '#d9534f' }), o('car', 8, -8, { s: 1.1, life: 'patrol', span: 110, speed: 2.2, dir: -1, color: '#4a90e2' }),
    o('bus', -2, -9.5, { s: 1.1, life: 'patrol', span: 120, speed: 1.6 }), row('cone', 5, [-8, 8], -3.4, { s: 1 }), row('barrier', 5, [-12, 12], -12.5, { s: 1 }), o('signpost', 11, -13, { s: 1.1 }), row('lamp', 4, [-18, 18], -14, {}), scatter('bush', 6, [-20, 20], [-16, -24], { seed: 6 }),
    scatter('tree', 4, [-24, 24], [-22, -36], { seed: 9 }), o('birds', 0, -40, { y: 16 }) ] }),
  playground: (t) => ({ name: 'Playground', crowd: 'some', ground: { kind: 'sand', color: '#e3c488', color2: '#cfae6e', verge: '#6fbf5a' }, objects: [
    ...heavens(t, { clouds: 4 }), o('swing', -6.5, -6, { s: 1.1 }), o('slide', 6.5, -6.5, { s: 1.1 }), o('bench', 0, -9, { s: 1 }), o('bench', -12, -10, { s: 1, ry: 0.4 }), scatter('tree', 5, [-22, 22], [-14, -30], { seed: 4 }), row('fence', 6, [-16, 16], -16, { color: '#c9a36a' }),
    o('trashcan', 11, -8, { s: 1 }), scatter('flowers', 6, [-12, 12], [-10, -14], { seed: 12 }), scatter('bush', 5, [-14, 14], [-14, -18], { seed: 14 }), o('block', 3, -4, { shape: 'sph', size: [0.6, 0.6, 0.6], color: '#ff5a3a' }), scatter('butterfly', 3, [-8, 8], [-4, -10], { yr: [1, 3], seed: 25 }), o('house', -26, -26, { s: 1.2 }) ] }),
  stadium: (t) => ({ name: 'Stadium', crowd: 'busy', ground: { kind: 'grass', color: '#3f9a4a', color2: '#58b560', verge: '#2a6a34' }, objects: [
    ...heavens(t, { clouds: 2 }), o('goal', -10, -9, { s: 1.2 }), o('goal', 10, -9, { s: 1.2, ry: 3.14 }), row('flag', 4, [-14, 14], -5, { s: 0.8 }), row('banner', 4, [-14, 14], -15, { y: 3.4, s: 1.3 }), row('building', 7, [-50, 50], -34, { s: 1.4, color: '#5a6a8a' }),
    row('lamp', 4, [-18, 18], -20, { s: 1.6 }), o('stage', 0, -26, { s: 1.4 }), o('spotlight', -12, -24, { s: 1.2 }), o('spotlight', 12, -24, { s: 1.2 }), o('block', 2.5, -3, { shape: 'sph', size: [0.6, 0.6, 0.6], color: '#ffffff' }), o('trashcan', 12, -6, { s: 1 }) ] }),
  campsite: (t) => ({ name: 'Campsite', crowd: 'few', ground: { kind: 'grass', color: t === 'night' ? '#2c5b34' : '#5aa04a', color2: '#7bbf62' }, objects: [
    ...heavens(t === 'day' ? 'sunset' : t, { clouds: 2 }), o('tent', -7, -8, { s: 1.1, color: '#e0703a' }), o('tent', 8, -9, { s: 1.1, color: '#3a8ad8' }), o('campfire', 4.2, -4.6, { s: 1.1 }), o('log', 1.6, -4.4, { s: 0.9, ry: 0.5 }), o('log', 6.8, -4.4, { s: 0.9, ry: -0.5 }),
    scatter('pine', 9, [-26, 26], [-14, -40], { s: 1.5, seed: 4 }), scatter('rock', 5, [-14, 14], [-6, -14], { seed: 6 }), o('smoke', 4.2, -4.6, { y: 1.4 }), scatter('firefly', 12, [-12, 12], [-4, -16], { yr: [0.6, 3], seed: 23 }), o('lantern', 3.4, -6, { y: 1.2 }), o('crate', -2.5, -6, { s: 0.8, color: '#3a7ad8' }) ] }),
  graveyard: (t) => ({ name: 'Graveyard', crowd: 'none', ground: { kind: 'dirt', color: '#4a4a40', color2: '#2f3a2a', verge: '#2a3a2a' }, objects: [
    ...heavens(t === 'day' ? 'sunset' : 'night', { clouds: 2 }), row('fence', 7, [-18, 18], -16, { color: '#2a2a30' }), scatter('block', 12, [-14, 14], [-5, -14], { shape: 'box', size: [0.9, 1.3, 0.25], color: '#8f939c', yr: [0.65, 0.65], seed: 4 }), scatter('block', 6, [-12, 12], [-6, -12], { shape: 'box', size: [1.4, 0.2, 0.9], color: '#7a7e88', seed: 8 }),
    o('tree', -10, -20, { s: 1.3, color: '#3a3a30' }), o('tree', 11, -18, { s: 1.2, color: '#3a3a30' }), o('statue', 0, -13, { s: 1.2 }), o('arch', 0, -17, { s: 1.2, color: '#4a4a52' }), row('torch', 3, [-8, 8], -8, {}), scatter('firefly', 8, [-10, 10], [-4, -14], { yr: [0.5, 2.5], seed: 23, color: '#9aff9a' }), scatter('leaf', 8, [-10, 10], [-4, -12], { yr: [2, 8], seed: 31 }) ] }),
  moon: (t) => ({ name: 'Moon Surface', light: 'night', crowd: 'none', sky: ['#000004', '#07070f'], ground: { kind: 'dirt', color: '#8c8c94', color2: '#6a6a72', verge: '#5a5a62' }, objects: [
    scatter('star', 40, [-80, 80], [-130, -130], { yr: [8, 70], seed: 4 }), o('planet', 22, -100, { s: 3, y: 26, color: '#2f6fd8', color2: '#4fa05a' }), scatter('rock', 10, [-16, 16], [-5, -22], { s: 1.4, color: '#7a7a82', seed: 6 }), o('rocket', -9, -10, { s: 1 }), o('flag', 6, -7, { s: 1 }),
    scatter('block', 5, [-14, 14], [-8, -20], { shape: 'cyl', size: [3.2, 0.12, 3.2], color: '#6a6a72', seed: 3 }), o('crystal', 12, -12, { s: 0.8 }), o('robot', -4, -6, { s: 1, life: 'wander' }) ] }),
  space: () => ({ name: 'Deep Space', light: 'night', crowd: 'none', sky: ['#000004', '#0a0a1c'], ground: { kind: 'none' }, objects: [
    scatter('star', 60, [-90, 90], [-130, -130], { yr: [-30, 80], seed: 4 }), o('nebula', -15, -125, { s: 1.4, color: '#7a3cff', color2: '#ff4fa0', y: 22 }), o('planet', 20, -100, { s: 4, y: 16, color: '#d98a4a', color2: '#f2d29a' }), o('planet', -26, -90, { s: 1.5, y: 30, color: '#4a8ad8', color2: '#9ad0ff' }), o('ufo', 10, -40, { s: 1, life: 'patrol', span: 30 }) ] }),
  parking: (t) => ({ name: 'Car Park', crowd: 'few', ground: { kind: 'road', color: '#3f424a', color2: '#e8e4d4', verge: '#5a5d65' }, objects: [
    ...heavens(t, { clouds: 3 }), row('building', 5, [-40, 40], -40, { s: 1.5, color: '#5a6a82' }), row('car', 4, [-14, 14], -9, { s: 1, life: 'none' }), o('car', 6, -5.2, { s: 1, life: 'patrol', span: 40, color: '#d9534f' }), row('lamp', 3, [-14, 14], -13, { s: 1.2 }), o('trafficlight', -9, -4, { s: 1 }), row('cone', 4, [-6, 6], -3.2, { s: 1 }),
    o('barrier', 11, -3.6, { s: 1 }), o('sign', -5, -13, { text: 'PARKING', color: '#1a4a9a', color2: '#ffffff' }), o('trashcan', 12, -11, { s: 1 }) ] }),
  // ----------------------------------------------------------------------------------------------------------------- indoors
  kitchen: (t) => ({ name: 'Kitchen', crowd: 'none', room: { wall: '#f2e6c8' }, ground: { kind: 'tile', color: '#e9e4d8', color2: '#bdb6a6' }, objects: [
    o('fridge', -8.5, -4.3, { s: 1 }), o('counter', -3.2, -4.2, { s: 1, color: '#8a5a38' }), o('sink', -3.2, -4.2, { s: 1 }), o('stove', 3, -4.2, { s: 1 }), o('counter', 8.5, -4.2, { s: 1, color: '#8a5a38' }), o('window', 0, -4.9, { y: 2.6, s: 1.2 }), o('wallclock', 6, -4.9, { s: 0.9 }),
    o('table', 0, -2.2, { s: 1 }), o('chair', -1.8, -2.4, { s: 1 }), o('chair', 1.8, -2.4, { s: 1, ry: 3.14 }), o('plant', 11, -4, { s: 1 }), o('rug', 0, -1.2, { s: 1.2, color: '#c9564a', color2: '#f2d8b0' }), o('floorlamp', -11, -3.6, { s: 1 }) ] }),
  bedroom: (t) => ({ name: 'Bedroom', crowd: 'none', room: { wall: '#cfd8f2' }, ground: { kind: 'wood', color: '#b88a5a', color2: '#8a6238' }, objects: [
    o('bed', -5, -3.8, { s: 1.15 }), o('wardrobe', 7.5, -4.2, { s: 1.1 }), o('desk', 11, -3.6, { s: 1 }), o('chair', 11, -2.4, { s: 1, ry: 3.14 }), o('window', 1, -4.9, { y: 2.4, s: 1.2 }), o('painting', -5, -4.9, { y: 3.2 }), o('rug', 1.2, -1.4, { s: 1.5, color: '#7a4ac8', color2: '#d8c8f2' }),
    o('floorlamp', -10, -4, { s: 1 }), o('plant', 4.5, -4.2, { s: 0.9 }), o('bookshelf', -13, -4.2, { s: 1 }), o('tv', 14, -4.6, { s: 0.8 }) ] }),
  classroom: (t) => ({ name: 'Classroom', crowd: 'few', room: { wall: '#e8e2c8' }, ground: { kind: 'wood', color: '#c29a64', color2: '#8f6a3c' }, objects: [
    o('whiteboard', 0, -4.7, { s: 1.4 }), o('wallclock', 7, -4.9, { s: 1 }), o('lockers', -11, -4, { s: 1 }), o('bookshelf', 11, -4.2, { s: 1 }), scatter('desk', 6, [-9, 9], [-3.2, -4], { s: 0.9, seed: 4 }), scatter('chair', 6, [-9, 9], [-2.6, -3.4], { s: 0.9, seed: 5 }), o('window', -5, -4.9, { y: 2.6, s: 1.1 }), o('window', 4, -4.9, { y: 2.6, s: 1.1 }),
    o('plant', 13.5, -4, { s: 1 }), o('flag', -13.5, -4.2, { s: 0.7 }), o('desk', -6, -3.2, { s: 1 }) ] }),
  library: (t) => ({ name: 'Library', crowd: 'few', room: { wall: '#d8c6a0' }, ground: { kind: 'carpet', color: '#7a3a3a', color2: '#9a5a5a' }, objects: [
    row('bookshelf', 6, [-15, 15], -4.4, { s: 1.1 }), o('table', -3, -2.4, { s: 1.1 }), o('table', 6, -2.2, { s: 1.1 }), o('chair', -4.4, -2.6, { s: 1 }), o('chair', -1.6, -2.6, { s: 1, ry: 3.14 }), o('chair', 5, -2.4, { s: 1 }), o('chair', 7.6, -2.4, { s: 1, ry: 3.14 }), o('floorlamp', -10, -3.2, { s: 1 }), o('floorlamp', 11, -3.2, { s: 1 }),
    o('window', 0, -4.9, { y: 3.4, s: 1 }), o('wallclock', 3, -4.9, { y: 4, s: 0.8 }), o('plant', 14, -3.4, { s: 1 }), o('rug', 1.5, -1.2, { s: 1.6, color: '#2a4a7a', color2: '#d8c8a0' }) ] }),
  gym: (t) => ({ name: 'Gym', crowd: 'some', room: { wall: '#d8dce6' }, ground: { kind: 'court', color: '#c98a4a', color2: '#ffffff' }, objects: [
    o('hoop', -9, -8, { s: 1.2 }), o('hoop', 9, -8, { s: 1.2, ry: 3.14 }), row('banner', 3, [-10, 10], -4.7, { y: 5, s: 1.4 }), o('lockers', -13, -4.5, { s: 1 }), o('bench', 12, -4.4, { s: 1 }), o('wallclock', 0, -4.9, { y: 5.6, s: 1.2 }), o('block', 4, -2.4, { shape: 'sph', size: [0.6, 0.6, 0.6], color: '#ff7a1a' }),
    o('whiteboard', 6, -4.7, { s: 0.9 }), o('trashcan', -6, -4.4, { s: 1 }) ] }),
  mall: (t) => ({ name: 'Shopping Mall', crowd: 'busy', room: { wall: '#ece6f2' }, ground: { kind: 'tile', color: '#e4dfd6', color2: '#bfb8aa' }, objects: [
    o('fountain', 0, -9, { s: 1.1 }), o('neon', -9, -4.6, { text: 'SALE', s: 0.9, color: '#2a1a4a', color2: '#ff4fa0' }), o('neon', 9, -4.6, { text: 'SHOP', s: 0.9, color: '#1a2a4a', color2: '#4fd0ff' }), o('stall', -5, -6, { color: '#ff7a5a' }), o('stall', 5, -6, { color: '#5ad0a8' }),
    row('plant', 4, [-13, 13], -7, { s: 1 }), o('bench', -4, -3.4, { s: 1 }), o('bench', 4, -3.4, { s: 1 }), o('vending', -13, -4.4, { s: 1 }), o('icecream', 13, -4.4, { s: 1 }), o('banner', 0, -4.8, { y: 5.4, s: 1.4 }), o('trashcan', 7, -3.2, { s: 1 }), o('window', -13, -4.9, { y: 3, s: 1 }) ] }),
  subway: (t) => ({ name: 'Subway Station', crowd: 'some', room: { wall: '#bfc7c8' }, ground: { kind: 'tile', color: '#c9c6bc', color2: '#8f8c82' }, objects: [
    o('train', 0, -9, { s: 1.1, life: 'patrol', span: 120, speed: 1.4 }), row('column', 5, [-16, 16], -5.6, { s: 0.8, color: '#9aa1a8' }), row('lamp', 4, [-14, 14], -4.6, { s: 0.9 }), o('bench', -5, -4.6, { s: 1 }), o('bench', 6, -4.6, { s: 1 }), o('sign', 0, -4.9, { text: 'PLATFORM 2', y: 4.2, color: '#1a4a9a', color2: '#ffffff' }),
    o('vending', 12, -4.5, { s: 1 }), o('trashcan', -9, -4.4, { s: 1 }), o('signpost', 9, -4.6, { s: 1 }), o('barrier', -12, -3.2, { s: 1 }) ] }),
  hospital: (t) => ({ name: 'Hospital', crowd: 'few', room: { wall: '#eaf3f5' }, ground: { kind: 'tile', color: '#e4eef0', color2: '#b7c9cc' }, objects: [
    o('bed', -6, -4, { s: 1.1, color: '#ffffff' }), o('bed', 6.5, -4, { s: 1.1, color: '#ffffff' }), o('whiteboard', 0, -4.8, { s: 1 }), o('window', -11, -4.9, { y: 2.6, s: 1 }), o('plant', 0, -3.8, { s: 0.9 }), o('wallclock', 11, -4.9, { s: 0.9 }), o('vending', 13, -4.2, { s: 1 }),
    o('chair', -2.6, -2.8, { s: 1 }), o('chair', 2.6, -2.8, { s: 1, ry: 3.14 }), o('hologram', -13, -3.4, { s: 0.9 }), o('floorlamp', 9.5, -3.6, { s: 1 }) ] }),
  office: (t) => ({ name: 'Office', crowd: 'few', room: { wall: '#dfe3ea' }, ground: { kind: 'carpet', color: '#5a6478', color2: '#6f7a90' }, objects: [
    o('desk', -8, -3.6, { s: 1 }), o('desk', 0, -3.6, { s: 1 }), o('desk', 8, -3.6, { s: 1 }), o('chair', -8, -2.4, { s: 1, ry: 3.14 }), o('chair', 0, -2.4, { s: 1, ry: 3.14 }), o('chair', 8, -2.4, { s: 1, ry: 3.14 }), o('whiteboard', 12, -4.8, { s: 1.2 }), o('window', -4, -4.9, { y: 2.8, s: 1.4 }),
    o('wallclock', 4, -4.9, { y: 3.6, s: 0.9 }), o('plant', -13, -3.6, { s: 1.1 }), o('server', 14, -3.4, { s: 0.9 }), o('vending', -13.5, -4.4, { s: 1 }), o('trashcan', 3, -4.2, { s: 1 }) ] }),
  lab: (t) => ({ name: 'Laboratory', crowd: 'none', room: { wall: '#cfd8e0' }, ground: { kind: 'tile', color: '#dfe6ea', color2: '#a7b4bd' }, objects: [
    o('server', -10, -4, { s: 1.1 }), o('server', -7.6, -4, { s: 1.1 }), o('counter', 0, -4.2, { s: 1.2, color: '#5a6a78' }), o('hologram', 2, -3.4, { s: 1.2 }), o('portal', 9, -4, { s: 0.9 }), o('robot', 5.5, -2.6, { s: 1, life: 'wander' }), o('whiteboard', -3, -4.8, { s: 1.1 }),
    o('desk', 12.5, -3.6, { s: 1 }), o('wallclock', 6, -4.9, { s: 0.9 }), o('window', -13, -4.9, { y: 2.6, s: 1 }), o('crystal', -4, -2.4, { s: 0.5, color: '#4fd0ff' }), o('chest', 13, -2.4, { s: 0.8 }) ] }),
  arcade: (t) => ({ name: 'Arcade', crowd: 'some', room: { wall: '#1a1634' }, light: 'night', ground: { kind: 'carpet', color: '#2a2250', color2: '#4a3a8a' }, objects: [
    row('arcade', 6, [-14, 14], -4.2, { s: 1 }), o('neon', 0, -4.9, { text: 'ARCADE', y: 4.4, s: 1.1, color: '#2a1a4a', color2: '#ff4fd8' }), o('vending', 14, -3.6, { s: 1 }), o('icecream', -14, -3.4, { s: 1 }), o('rug', 0, -1.4, { s: 2, color: '#3a2a7a', color2: '#ff4fd8' }), o('banner', 6, -4.8, { y: 5.2, s: 1.2 }) ] }),
  museum: (t) => ({ name: 'Museum', crowd: 'few', room: { wall: '#efe9dc' }, ground: { kind: 'tile', color: '#d8d2c4', color2: '#a9a290' }, objects: [
    row('painting', 4, [-12, 12], -4.9, { y: 3.4, s: 1.3 }), o('statue', -6, -3.6, { s: 1.1 }), o('statue', 6, -3.6, { s: 1.1 }), row('column', 4, [-14, 14], -5.4, { s: 0.9 }), o('bench', 0, -2.8, { s: 1 }), o('chest', -12, -3.2, { s: 0.9 }), o('hologram', 11, -3.4, { s: 1 }), o('rug', 0, -1, { s: 2.2, color: '#7a2a2a', color2: '#d8c8a0' }), o('floorlamp', 13, -3.4, { s: 1 }) ] }),
  concert: (t) => ({ name: 'Concert Stage', light: 'sunset', crowd: 'packed', room: { wall: '#3a2a62' }, ground: { kind: 'wood', color: '#5a4a7a', color2: '#3a2a5a' }, objects: [
    o('stage', 0, -8, { s: 1.5, color: '#5a2fc8' }), o('spotlight', -8, -9, { s: 1.2 }), o('spotlight', 8, -9, { s: 1.2 }), o('spotlight', 0, -10, { s: 1.2 }), o('neon', 0, -4.9, { text: 'LIVE', y: 5, s: 1.2, color: '#2a1a4a', color2: '#ff4f8a' }), row('banner', 3, [-12, 12], -4.8, { y: 6, s: 1.3 }), o('piano', 5, -6.5, { s: 1 }), o('block', -12, -4, { shape: 'box', size: [2, 2.4, 1.2], color: '#1a1a22' }) ] }),
  garage: (t) => ({ name: 'Garage', crowd: 'none', room: { wall: '#9aa1a8' }, ground: { kind: 'metal', color: '#6a7078', color2: '#4a5058' }, objects: [
    o('car', 2, -6, { s: 1.2, life: 'none', color: '#d9534f' }), scatter('crate', 4, [-12, -6], [-4, -5], { s: 1, seed: 3 }), o('lockers', 11, -4.2, { s: 1 }), o('bike', -3, -3.4, { s: 1, life: 'none' }), o('lamp', -8, -4.4, { s: 1.1 }), o('sign', 8, -4.9, { text: 'GARAGE', y: 3.6, color: '#2a2a30', color2: '#ffd21a' }), o('trashcan', 13.5, -3.6, { s: 1 }), o('cone', 6, -3, { s: 1 }) ] }),
};

export const PLACE_IDS = Object.keys(PLACE_DEFS);
export const isPlace = (s) => Object.prototype.hasOwnProperty.call(PLACE_DEFS, s);

const MEMO = new Map();
/** The scenery description of a ready-made place at a time of day (sanitized, shared by 2D and 3D). null when `setting` is one of the original built-in places. */
export function placeScenery(setting, time) {
  if (!isPlace(setting)) return null;
  const t = SKY[time] ? time : 'day', key = setting + '|' + t;
  let sc = MEMO.get(key);
  if (!sc) {
    const d = PLACE_DEFS[setting](t), look = SKY[d.light || t] || SKY[t];
    if (d.room) { const k = 0.55; d.objects = d.objects.map((ob) => ({ ...ob, x: ob.x * k, ...(ob.xr ? { xr: ob.xr.map((v) => v * k) } : {}) })); }   // rooms are narrow in the picture: keep the furniture where the camera can see it
    sc = sanitizeScenery({ ...d, light: d.light || t, sky: d.sky || look.sky, glow: d.glow || look.glow, fog: d.fog }, null);
    MEMO.set(key, sc || null);
  }
  return sc;
}
