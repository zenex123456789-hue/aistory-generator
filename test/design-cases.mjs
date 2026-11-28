// Builds render-test cases for AI-designed looks, using the real sanitizers.  usage: node test/design-cases.mjs > /tmp/dcases.json
import fs from 'node:fs';
import { sanitizeDesign, sanitizeScenery } from '../public/js/design.js';
const lib = JSON.parse(fs.readFileSync(new URL('../public/data/library.json', import.meta.url), 'utf8'));

const robot = sanitizeDesign({
  height: 1.25, build: 1.35, headSize: 1.3, outfit: 'armor', accent: '#00e5ff', shoes: '#333b4d',
  parts: [
    { on: 'head', shape: 'cyl', size: [0.06, 0.4, 0.06], pos: [0, 0.5, 0], color: '#9aa3b2' },
    { on: 'head', shape: 'sph', size: [0.16, 0.16, 0.16], pos: [0, 0.74, 0], color: '#ff3d71', glow: true },
    { on: 'torso', shape: 'box', size: [0.6, 0.7, 0.28], pos: [0, 0.0, -0.36], color: '#5a6478' },
    { on: 'handR', shape: 'box', size: [0.08, 1.1, 0.12], pos: [0, 0.4, 0.15], color: '#00e5ff', glow: true },
  ],
}, lib);
const dragon = sanitizeDesign({
  height: 1.5, build: 1.2, headSize: 0.9, outfit: 'robe', accent: '#ffd23f',
  parts: [
    { on: 'head', shape: 'cone', size: [0.14, 0.45, 0.14], pos: [-0.2, 0.5, 0], rot: [0, 0, 0.3], color: '#f4f1e8' },
    { on: 'head', shape: 'cone', size: [0.14, 0.45, 0.14], pos: [0.2, 0.5, 0], rot: [0, 0, -0.3], color: '#f4f1e8' },
    { on: 'torso', shape: 'prism', size: [1.4, 1.1, 0.06], pos: [-0.95, 0.35, -0.3], rot: [0, 0.4, 0.5], color: '#7a2fb0' },
    { on: 'torso', shape: 'prism', size: [1.4, 1.1, 0.06], pos: [0.95, 0.35, -0.3], rot: [0, -0.4, -0.5], color: '#7a2fb0' },
    { on: 'hips', shape: 'cone', size: [0.3, 1.3, 0.3], pos: [0, -0.2, -0.7], rot: [-1.2, 0, 0], color: '#2e8f4f' },
  ],
}, lib);
const kid = sanitizeDesign({ height: 0.7, build: 0.85, headSize: 1.45, outfit: 'hoodie', bottoms: 'shorts', accent: '#ffd23f', shoes: '#e8453c' }, lib);
const chef = sanitizeDesign({ height: 1.05, build: 1.1, outfit: 'overalls', accent: '#ffd23f',
  parts: [{ on: 'head', shape: 'cyl', size: [0.6, 0.5, 0.6], pos: [0, 0.55, 0], color: '#ffffff' }] }, lib);

const cast = [
  { id: 'a', name: 'Bolt', skin: '#b8c2d6', hair: '#222', hairStyle: 'bald', shirt: '#3a4560', pants: '#2b3350', accessory: 'none', shirtText: '', design: robot },
  { id: 'b', name: 'Ember', skin: '#5fbf6a', hair: '#1a4a2a', hairStyle: 'bald', shirt: '#7a2fb0', pants: '#4a2275', accessory: 'none', shirtText: '', design: dragon },
  { id: 'c', name: 'Pip', skin: '#f2c9a0', hair: '#4a2f1b', hairStyle: 'spiky', shirt: '#3d5bd9', pants: '#2a3a9c', accessory: 'none', shirtText: '', design: kid },
  { id: 'd', name: 'Chef', skin: '#d9a073', hair: '#2b1a12', hairStyle: 'short', shirt: '#f4f1e8', pants: '#3b5bd0', accessory: 'none', shirtText: '', design: chef },
];

const crystalWorld = sanitizeScenery({
  name: 'Crystal Moon Valley', light: 'night', sky: ['#0b0626', '#3a2a7a'], glow: '#6a3fb0', fog: '#2a1f5a',
  ground: { color: '#2b1f4d', color2: '#33265c', kind: 'checker' },
  objects: [
    { type: 'moon', x: 22, y: 34, z: -100, s: 2 },
    { type: 'star', count: 24, xr: [-80, 80], yr: [18, 70], zr: [-130, -120], s: 1.2, seed: 5 },
    { type: 'mountain', x: -40, z: -95, s: 5, color: '#4a3d8a', color2: '#d9ccff' },
    { type: 'mountain', x: 30, z: -105, s: 6, color: '#3a2f78', color2: '#d9ccff' },
    { type: 'castle', x: -16, z: -45, s: 1.6, color: '#6a5aa8', color2: '#ff3d71' },
    { type: 'crystal', count: 14, xr: [-22, 22], zr: [-4, -30], sr: [0.7, 2.2], color: '#7ad7ff', seed: 8 },
    { type: 'crystal', count: 6, xr: [-12, 12], zr: [-8, -20], sr: [0.6, 1.4], color: '#ff7ad9', seed: 2 },
    { type: 'pine', count: 10, xr: [-30, 30], zr: [-14, -40], sr: [1.2, 2.2], color: '#2a4a6a', seed: 12 },
    { type: 'lamp', count: 5, xr: [-9, 9], z: -3.2, color: '#c9b8ff' },
  ],
}, lib);
const desert = sanitizeScenery({
  name: 'Dragon Isles', light: 'sunset', sky: ['#7a3a8c', '#ffb36b'], glow: '#ff9a4a',
  ground: { color: '#e8c27a' },
  objects: [
    { type: 'sun', x: 25, y: 10, z: -110, s: 2.4, color: '#ffd23f' },
    { type: 'mountain', x: -35, z: -90, s: 3.5, color: '#b5603b', color2: '#e8a070' },
    { type: 'palm', count: 9, xr: [-26, 26], zr: [-6, -30], sr: [1.0, 1.8], seed: 4 },
    { type: 'tent', x: -9, z: -9, s: 1.4, color: '#e8453c' },
    { type: 'boat', x: 12, z: -14, s: 1.2 },
    { type: 'rock', count: 8, xr: [-20, 20], zr: [-3, -26], sr: [0.8, 2], color: '#a89580', seed: 9 },
    { type: 'cloud', count: 4, xr: [-50, 50], yr: [22, 34], z: -70, sr: [2, 4], color: '#ffd9c0', seed: 3 },
  ],
}, lib);
const kitchen = sanitizeScenery({
  name: 'Bakery', light: 'day', sky: ['#bfe3ff', '#e8f4ff'],
  ground: { color: '#d9c7a0', color2: '#f4ecd8', kind: 'checker' }, room: { wall: '#f6c9c0' },
  objects: [
    { type: 'crate', x: -7, z: -3.5, s: 1.3 }, { type: 'crate', x: -5.4, z: -3.8, s: 1 },
    { type: 'block', shape: 'box', size: [6, 1.1, 1.3], x: 4, z: -4.2, color: '#8a5a3c' },
    { type: 'block', shape: 'cyl', size: [1.6, 0.2, 1.6], x: 4, y: 1.2, z: -4.2, color: '#ffffff' },
    { type: 'sign', x: 0, y: 0, z: -5.2, text: 'BAKERY', color: '#7a3b1b', color2: '#ffe9a8' },
    { type: 'block', shape: 'box', size: [2.4, 3, 0.3], x: -9, z: -5.2, color: '#c0503a' },
  ],
}, lib);

const sc = (setting, scenery, chars, shot, camera, extra = {}) => ({ text: 'x', setting, time: 'day', shot, camera, chars, props: [], crowd: false, hud: null, sfx: 'none', scenery, ...extra });
const C = (id, emote, face = 'smile', pos = 'center') => ({ id, emote, face, pos, move: 'none' });
const st = { mode: '3d', look: 'auto' };
const cases = [
  { name: 'd1-robot-crystal', scene: sc('court', crystalWorld, [C('a', 'talk')], 'wide', 'static'), cast, t: 1, dur: 4, style: st },
  { name: 'd2-dragon-isles', scene: sc('court', desert, [C('b', 'wave', 'laugh', 'left'), C('c', 'happy', 'laugh', 'right')], 'medium', 'static', { time: 'sunset' }), cast, t: 1, dur: 4, style: st },
  { name: 'd3-bakery-room', scene: sc('room', kitchen, [C('d', 'talk'), C('c', 'think', 'shock', 'right')], 'medium', 'static'), cast, t: 1, dur: 4, style: st },
  { name: 'd4-robot-closeup', scene: sc('court', crystalWorld, [C('a', 'shock', 'shock')], 'closeup', 'static'), cast, t: 1, dur: 4, style: st },
  { name: 'd5-fixed-day-look', scene: sc('court', crystalWorld, [C('a', 'dance', 'laugh')], 'wide', 'static'), cast, t: 1, dur: 4, style: { mode: '3d', look: 'day' } },
];
const st2 = { mode: '2d', look: 'auto' };
cases.push(
  { name: 'e1-2d-robot-crystal', scene: sc('court', crystalWorld, [C('a', 'talk')], 'wide', 'static'), cast, t: 1, dur: 4, style: st2 },
  { name: 'e2-2d-dragon-isles', scene: sc('court', desert, [C('b', 'wave', 'laugh', 'left'), C('c', 'happy', 'laugh', 'right')], 'medium', 'static', { time: 'sunset' }), cast, t: 1, dur: 4, style: st2 },
  { name: 'e3-2d-bakery', scene: sc('room', kitchen, [C('d', 'talk'), C('c', 'think', 'shock', 'right')], 'medium', 'static'), cast, t: 1, dur: 4, style: st2 },
  { name: 'e4-2d-closeup', scene: sc('court', crystalWorld, [C('a', 'shock', 'shock')], 'closeup', 'static'), cast, t: 1, dur: 4, style: st2 },
  { name: 'e5-2d-fixed-day', scene: sc('court', crystalWorld, [C('a', 'dance', 'laugh')], 'wide', 'static'), cast, t: 1, dur: 4, style: { mode: '2d', look: 'day' } },
);
process.stdout.write(JSON.stringify(cases));
