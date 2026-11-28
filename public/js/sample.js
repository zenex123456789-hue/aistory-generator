// A ready-made story so the preview works instantly, before anything is written.
// Two scenes use AI-style custom backgrounds and the main character has a custom body, to show what the AI can design.
import { sanitizeDesign, sanitizeScenery } from './design.js';
const GOLDEN_FIELD = sanitizeScenery({
  name: 'Golden field', light: 'sunset', sky: ['#6a4aa8', '#ffb36b'], glow: '#ff9a4a', ground: { color: '#d9b36a' },
  objects: [
    { type: 'sun', x: 24, y: 10, z: -110, s: 2.4 }, { type: 'mountain', x: -34, z: -92, s: 3.4, color: '#9a5a7a', color2: '#ffd9c0' },
    { type: 'cloud', count: 3, xr: [-45, 45], yr: [22, 34], z: -65, sr: [2, 3.5], color: '#ffd9c0', seed: 3 },
    { type: 'pine', count: 9, xr: [-24, 24], zr: [-6, -34], sr: [1, 1.8], color: '#3d5a46', seed: 11 },
    { type: 'rock', count: 5, xr: [-16, 16], zr: [-4, -16], seed: 5 }, { type: 'fence', count: 5, xr: [-12, 12], z: -8, color: '#8a5a3c' },
  ],
});
const NEON_NIGHT = sanitizeScenery({
  name: 'Neon night court', light: 'night', sky: ['#07051f', '#2f2a7a'], glow: '#5a3fb0', ground: { color: '#26304f', color2: '#2d3a5e', kind: 'checker' },
  objects: [
    { type: 'moon', x: 20, y: 36, z: -105, s: 2 }, { type: 'star', count: 24, xr: [-80, 80], yr: [20, 70], z: -130, s: 1.2, seed: 7 },
    { type: 'building', count: 7, xr: [-40, 40], zr: [-40, -70], sr: [1.2, 2.4], color: '#3a3f6a', seed: 2 },
    { type: 'lamp', count: 4, xr: [-10, 10], z: -6, color: '#8a93ff' }, { type: 'sign', x: 8, z: -9, text: 'FINALS', color: '#e8453c', color2: '#ffffff' },
  ],
});
export const SAMPLE = {
  title: 'The Smallest Player',
  cast: [
    { id: 'a', name: 'Huss', skin: '#f2c9a0', hair: '#4a2f1b', hairStyle: 'short', shirt: '#3d5bd9', pants: '#2a3a9c', accessory: 'beanie', shirtText: 'HUSS', design: sanitizeDesign({ height: 0.78, build: 0.9, headSize: 1.3, outfit: 'hoodie', bottoms: 'shorts', accent: '#ffd23f', shoes: '#e8453c' }) },
    { id: 'b', name: 'Mia', skin: '#d9a073', hair: '#2b1a12', hairStyle: 'long', shirt: '#e86fa4', pants: '#4b3a5c', accessory: 'none', shirtText: '' },
    { id: 'c', name: 'Coach', skin: '#8a5a3c', hair: '#1a1a1a', hairStyle: 'bald', shirt: '#e8453c', pants: '#f4f4f4', accessory: 'glasses', shirtText: '21' },
  ],
  scenes: [
    { text: 'Everyone said Huss was too small to play basketball.', setting: 'court', time: 'day', shot: 'wide', camera: 'push', chars: [{ id: 'a', emote: 'dribble', face: 'neutral', pos: 'center', move: 'none' }], props: ['ball'], crowd: false, hud: null, sfx: 'none' },
    { text: 'But every single morning, he showed up before the sun.', scenery: GOLDEN_FIELD, setting: 'street', time: 'sunset', shot: 'wide', camera: 'static', chars: [{ id: 'a', emote: 'run', face: 'smile', pos: 'center', move: 'toward' }], props: [], crowd: false, hud: { label: 'DAY 1', value: '4 km/h', progress: 0.1 }, sfx: 'whoosh' },
    { text: 'Mia watched from the fence and could not believe it.', setting: 'park', time: 'day', shot: 'closeup', camera: 'static', chars: [{ id: 'b', emote: 'think', face: 'shock', pos: 'center', move: 'none' }], props: [], crowd: false, hud: null, sfx: 'pop' },
    { text: 'Then came the big game, and the whole town showed up!', setting: 'court', time: 'day', shot: 'low', camera: 'orbit', chars: [{ id: 'a', emote: 'wave', face: 'laugh', pos: 'left', move: 'none' }, { id: 'c', emote: 'point', face: 'angry', pos: 'right', move: 'none' }], props: [], crowd: true, hud: { label: 'DAY 30', value: '38 km/h', progress: 0.8 }, sfx: 'crowd' },
    { text: 'Three seconds left. He took the shot...', scenery: NEON_NIGHT, setting: 'court', time: 'night', shot: 'closeup', camera: 'push', chars: [{ id: 'a', emote: 'dribble', face: 'shock', pos: 'center', move: 'none' }], props: ['ball'], crowd: true, hud: null, sfx: 'boom' },
    { text: 'And the smallest player in town changed everything.', setting: 'cafe', time: 'sunset', shot: 'medium', camera: 'pull', chars: [{ id: 'a', emote: 'happy', face: 'laugh', pos: 'center', move: 'none' }, { id: 'b', emote: 'dance', face: 'smile', pos: 'right', move: 'none' }], props: ['trophy'], crowd: false, hud: null, sfx: 'ding', shadowTwin: true },
  ],
};
export const IDEA_FALLBACKS = [
  'A tiny kid trains in secret every morning and shocks the whole town at the school basketball final.',
  'Two rivals get stuck in an elevator and have to work together to escape.',
  'A robot learns to dance for the school talent show.',
  'The last bus home leaves in 60 seconds and he is on the wrong side of town.',
  'A shy café owner notices her shadow starts dancing on its own.',
  'A boy races a train to save his dog.',
  'A new kid at school turns out to be a secret genius at chess.',
  'Someone leaves a mystery gift at the same park bench every day.',
  'Explain how black holes work, taught by a very serious robot teacher.',
  'A 30-second how-to: make the perfect pancake, with a chef who panics.',
  'An upbeat ad for a lemonade stand, sunny day, three friends.',
  'Why do we dream? A calm night-time explainer with a sleepy owl.',
  'A motivational clip about starting before you feel ready, sunrise over the mountains.',
  'A funny skit: a cat tries to return a gift to the shop.',
];
