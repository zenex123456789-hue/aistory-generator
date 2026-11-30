// More original genre packs (see packs-anime.js): monster hunters, curse school, alchemists, exam adventurers, guild mages,
// virtual worlds, deadpan heroes, space bounty hunters, mecha pilots and double-life neighbours.
import { o, row, scatter, heavens } from './placekit.js';
import { pack, hero, item, hp, bp, tiers, gateArch, facade, dome, pillarRow, ring, blade,
  hood, goggles, visor, faceMask, headband, spikes, mane, ponytail, topknot, horns, earTips, brimHat, helmet, beard, glassesRound, halo, antenna,
  necklace, eyepatch, collar, holster, floatMark, cape, scarf, mantle, shoulderPads, chestPlate, emblem, sash, apron, belt, backpack, backBlade, wings, tail, flare, rocks, eyesGlow, bracers, gauntletR, lanternHip, bandage } from './packkit.js';

// ===== 8. MOONBLADE ORDER — swordsmen who hunt night creatures ============================================================
const MOONBLADE = pack('moonblade-order', 'Moonblade Order', 'night-creature hunter swordsmen',
  'A secret order of blade hunters, moonlit mountain paths and a quiet estate with a koi garden.', [
    hero('moonblade-initiate', 'Moonblade Initiate', 'earnest young hunter in a deep navy coat with a softly glowing blade on his back', { skin: '#e8c4a0', hair: '#3a2a4a', style: 'short', shirt: '#2a3a52', pants: '#1f2433' },
      { h: 1.0, b: 0.95, outfit: 'robe', accent: '#cfe0ff', shoes: '#1a1c28', parts: [sash('#9fb8e8'), belt('#1f2433', '#cfe0ff'), backBlade('#cfe0ff', true), bracers('#3a4a6a')] }),
    hero('veteran-hunter', 'Veteran Hunter', 'scarred veteran with a long white braid, an eyepatch and a wine-red cloak', { skin: '#c99468', hair: '#e4e4ec', style: 'long', shirt: '#3a3040', pants: '#2a2230' },
      { h: 1.1, b: 1.1, outfit: 'suit', accent: '#c8352f', shoes: '#1a1520', parts: [cape('#6a2a3a', 1.4), eyepatch('#161616'), bandage('#e8e2d0'), belt('#3a2a30', '#c8352f')] }),
    hero('shrine-guide', 'Shrine Guide', 'calm shrine guide in a white blouse and crimson skirt with a long ponytail', { skin: '#f4d8bc', hair: '#14141e', style: 'long', shirt: '#f4f1e8', pants: '#c8352f' },
      { h: 0.98, b: 0.9, outfit: 'dress', accent: '#c8352f', shoes: '#f4f1e8', parts: [ponytail('#14141e', 1.0), sash('#c8352f'), halo('#ffd86a')] }),
  ], {
    'moon-blade': item(-0.2, blade(1.0, 0.12, '#bcd4f0', '#e8f4ff', true)),
    'warding-talisman': item(0, hp('box', [0.2, 0.56, 0.02], [0, 0.38, 0.14], '#f2ecd0'), hp('box', [0.1, 0.4, 0.025], [0, 0.4, 0.15], '#c8352f'), hp('sph', [0.07, 0.07, 0.04], [0, 0.34, 0.16], '#ffd86a', { glow: true })),
    'hunter-lantern': item(-0.05, hp('cyl', [0.05, 0.9, 0.05], [0, 0.45, 0.14], '#5a4a30'), hp('box', [0.3, 0.34, 0.3], [0.1, 1.0, 0.14], '#f2e6c0', { glow: true }), hp('box', [0.34, 0.06, 0.34], [0.1, 1.2, 0.14], '#3a2a24')),
  }, {
    'moonlit-path': (t) => ({ name: 'Moonlit Path', light: 'night', sky: ['#070b22', '#2a3a7a'], glow: '#6a7ab8', fog: '#2a3466', crowd: 'none', ground: { kind: 'dirt', color: '#6a6a74', color2: '#34343e', verge: '#2a3a3a' }, objects: [
      o('moon', 14, -110, { s: 1.8, y: 38 }), scatter('star', 22, [-80, 80], [-130, -130], { yr: [20, 70], seed: 4 }), scatter('pine', 10, [-30, 30], [-12, -50], { s: 1.7, color: '#1f3a3a', seed: 6 }), o('build', 0, -24, { s: 1.1, parts: gateArch(6, 5.5, '#a8322e', '#ffd86a') }), o('build', -9, -9, { s: 1, parts: [bp('box', [1, 1.6, 1], [0, 0.8, 0], '#8a8a92'), bp('box', [1.4, 0.4, 1.4], [0, 1.8, 0], '#8a8a92'), bp('sph', [0.7, 0.7, 0.7], [0, 1.2, 0.2], '#ffd86a', { glow: true })] }), o('build', 9, -10, { s: 1, parts: [bp('box', [1, 1.6, 1], [0, 0.8, 0], '#8a8a92'), bp('box', [1.4, 0.4, 1.4], [0, 1.8, 0], '#8a8a92'), bp('sph', [0.7, 0.7, 0.7], [0, 1.2, 0.2], '#ffd86a', { glow: true })] }),
      scatter('firefly', 14, [-14, 14], [-4, -20], { yr: [0.6, 4], seed: 23 }), scatter('grass', 14, [-14, 14], [-3, -9], { seed: 6, color: '#4a7a5a' }), scatter('rock', 6, [-14, 14], [-4, -14], { s: 1.2, color: '#6a6a74', seed: 4 }), scatter('bush', 5, [-14, 14], [-6, -16], { s: 1, color: '#2a4a3a', seed: 2 }) ] }),
    'hunter-estate': (t) => ({ name: 'Hunter Estate', crowd: 'few', ground: { kind: 'dirt', color: '#b8a888', color2: '#9a8a6a', verge: '#5a8a4a' }, objects: [
      ...heavens(t, { clouds: 3 }), o('build', 0, -20, { s: 1.2, parts: [bp('box', [14, 3, 6], [0, 1.5, 0], '#e8dcc0'), bp('prism', [16, 3, 8], [0, 4.5, 0], '#4a4a56'), bp('box', [3, 2.4, 0.2], [0, 1.4, 3.1], '#7a5a3a'), bp('box', [2, 1.4, 0.2], [-4.5, 1.8, 3.1], '#7a8aa0'), bp('box', [2, 1.4, 0.2], [4.5, 1.8, 3.1], '#7a8aa0')] }),
      o('pond', 6, -8, { s: 1.2 }), o('bridge', 6, -8, { s: 0.7 }), scatter('tree', 5, [-18, 18], [-10, -24], { s: 1.2, color: '#f0a0c0', seed: 7 }), scatter('rock', 5, [-12, 12], [-5, -10], { s: 1, seed: 3 }), row('lantern', 4, [-10, 6], -5, {}), row('fence', 6, [-14, 14], -30, { color: '#7a5a3a' }), scatter('leaf', 10, [-10, 10], [-4, -14], { yr: [2, 8], seed: 31, color: '#f0a0c0' }) ] }),
  });

// ===== 9. HEXWORK ACADEMY — school for young curse-sorcerers ==============================================================
const HEXWORK = pack('hexwork-academy', 'Hexwork Academy', 'curse-sorcery school',
  'A moody academy at night, curse-spirits in the shadows, and a mentor who never takes anything seriously.', [
    hero('hexwork-student', 'Hexwork Student', 'sharp first-year in a burgundy high-collar jacket with a gold hex bracelet', { skin: '#f0d0b0', hair: '#2a1a3a', style: 'spiky', shirt: '#5a1f3a', pants: '#241a28' },
      { h: 1.0, b: 0.95, outfit: 'suit', accent: '#d8a63c', shoes: '#16101a', parts: [collar('#5a1f3a'), bracers('#d8a63c'), belt('#241a28', '#d8a63c')] }),
    hero('mirror-mentor', 'Mirror Mentor', 'tall laid-back mentor with mirror shades, lavender hair and a long dark coat', { skin: '#f4dcc0', hair: '#b8a6e8', style: 'spiky', shirt: '#2a2a46', pants: '#1c1c30', acc: 'glasses' },
      { h: 1.22, b: 1.05, outfit: 'suit', accent: '#b8a6e8', shoes: '#14141e', parts: [cape('#2a2a46', 1.6), collar('#2a2a46'), belt('#1c1c30', '#b8a6e8')] }),
    hero('whisper-curse', 'Whisper Curse', 'hulking purple curse-spirit with many glowing eyes and curved horns', { skin: '#6a3a8a', hair: '#2a1a3a', style: 'bald', shirt: '#4a2a66', pants: '#3a2050' },
      { h: 1.3, b: 1.5, hs: 1.5, outfit: 'tee', bottoms: 'shorts', accent: '#ffe27a', shoes: '#3a2050', parts: [eyesGlow('#ffe27a', 5), horns('#c9b6e8', 0.5), tail('#4a2a66', 1.1), rocks('#4a2a66', '#5a3478')] }),
  ], {
    'hex-seal': item(0, hp('cyl', [0.6, 0.04, 0.6], [0, 0.4, 0.14], '#6a3aa8', { rot: [1.5708, 0, 0], glow: true }), hp('cyl', [0.4, 0.05, 0.4], [0, 0.4, 0.15], '#1a1030', { rot: [1.5708, 0, 0] }), hp('sph', [0.14, 0.14, 0.06], [0, 0.4, 0.2], '#e8d0ff', { glow: true })),
    'curse-chain': item(-0.1, ...Array.from({ length: 6 }, (_, i) => hp('sph', [0.16, 0.16, 0.12], [Math.sin(i * 1.2) * 0.12, 0.1 + i * 0.16, 0.14], i % 2 ? '#8a8f9a' : '#6a3aa8', { glow: i % 2 === 0 }))),
    'exorcism-bell': item(-0.05, hp('cyl', [0.06, 0.4, 0.06], [0, 0.2, 0.14], '#6b4a2b'), hp('cone', [0.46, 0.42, 0.46], [0, 0.6, 0.14], '#d8a63c', { rot: [3.1416, 0, 0] }), hp('sph', [0.1, 0.1, 0.1], [0, 0.4, 0.14], '#e8d0ff', { glow: true })),
  }, {
    'hexwork-courtyard': (t) => ({ name: 'Hexwork Courtyard', light: 'sunset', sky: ['#0a0618', '#3a1f5a'], glow: '#7a3fb0', fog: '#2a1a46', crowd: 'few', ground: { kind: 'cobble', color: '#5a5666', color2: '#43404f' }, objects: [
      o('moon', -16, -110, { s: 1.7, y: 34 }), scatter('star', 18, [-80, 80], [-130, -130], { yr: [20, 70], seed: 4 }), o('build', 0, -26, { s: 1.2, parts: [bp('box', [18, 8, 7], [0, 4, 0], '#4a4660'), bp('prism', [20, 3, 9], [0, 9.5, 0], '#2a2640'), bp('box', [3, 3, 0.2], [0, 4, 3.6], '#b88aff', { glow: true }), ...Array.from({ length: 4 }, (_, i) => bp('box', [1.4, 2, 0.1], [-6.5 + i * 4.3, 5.5, 3.6], '#e8d0ff', { glow: true }))] }),
      o('build', 12, -12, { s: 1, parts: gateArch(4, 4, '#3a2a50', '#b88aff') }), row('lantern', 5, [-14, 14], -5, { s: 1.1 }), scatter('tree', 5, [-20, 20], [-14, -30], { s: 1.3, color: '#2a2a46', seed: 4 }), scatter('firefly', 12, [-14, 14], [-4, -20], { yr: [0.6, 4], seed: 23, color: '#d0a0ff' }), o('smoke', -8, -14, { s: 2 }), o('statue', -9, -8, { s: 1.2 }) ] }),
    'haunted-tower': (t) => ({ name: 'Haunted Tower', light: 'sunset', sky: ['#0c0814', '#2a2040'], glow: '#4a3a66', fog: '#241a38', crowd: 'none', ground: { kind: 'dirt', color: '#55555e', color2: '#2a2a32', verge: '#243024' }, objects: [
      o('moon', 12, -110, { s: 1.5, y: 40 }), o('build', 0, -22, { s: 1.2, parts: [bp('box', [7, 22, 7], [0, 11, 0], '#4a4650'), bp('prism', [9, 5, 9], [0, 24.5, 0], '#2a2630'), bp('box', [1.2, 2.4, 0.2], [0, 14, 3.6], '#d8b0ff', { glow: true }), bp('box', [1.2, 2.4, 0.2], [0, 8, 3.6], '#d8b0ff', { glow: true }), bp('box', [2, 4, 0.3], [0, 2, 3.6], '#2a2028')] }),
      scatter('tree', 7, [-26, 26], [-8, -34], { s: 1.4, color: '#2a2630', seed: 5 }), scatter('rock', 6, [-14, 14], [-4, -12], { s: 1.2, color: '#55555e', seed: 3 }), o('fence', -6, -6, { color: '#3a3a44' }), scatter('smoke', 3, [-6, 6], [-18, -24], { s: 2.2, seed: 2 }), scatter('firefly', 10, [-12, 12], [-4, -22], { yr: [0.6, 5], seed: 8, color: '#b88aff' }), scatter('grass', 14, [-14, 14], [-3, -9], { seed: 5, color: '#5a6a4a' }), o('lantern', 6, -4.5, { s: 1.2 }) ] }),
  });

// ===== 10. GILDWRIGHT GUILD — alchemists, chalk circles and clockwork ======================================================
const GILDWRIGHT = pack('gildwright-guild', 'Gildwright Guild', 'alchemy and clockwork adventure',
  'Guild alchemists draw chalk circles, brass automatons hum in the workshops and the city runs on steam.', [
    hero('gildwright-apprentice', 'Gildwright Apprentice', 'quick apprentice in a green waistcoat with brass goggles, brass gauntlets and a tool satchel', { skin: '#e0b890', hair: '#d8a03a', style: 'short', shirt: '#3a6a4a', pants: '#4a3a2a' },
      { h: 0.98, b: 0.95, outfit: 'tee', accent: '#c89a3a', shoes: '#3a2a1a', parts: [goggles('#8a6a2a', '#ffe27a'), backpack('#6a4a30'), bracers('#c89a3a'), belt('#5a3a22', '#c89a3a')] }),
    hero('sigil-marshal', 'Sigil Marshal', 'stern marshal in a long cream coat with a glowing violet sigil on the chest', { skin: '#e0b890', hair: '#2a2a3a', style: 'long', shirt: '#e8e0cc', pants: '#3a3a4a' },
      { h: 1.14, b: 1.05, outfit: 'suit', accent: '#c89a3a', shoes: '#2a2018', parts: [cape('#e8e0cc', 1.5), emblem('#b88aff', true), shoulderPads('#c89a3a'), belt('#3a3a4a', '#c89a3a')] }),
    hero('brass-automaton', 'Brass Automaton', 'tall clockwork guardian with a glowing amber core and a single antenna', { skin: '#b8863a', hair: '#6a4a1a', style: 'bald', shirt: '#8a6a2a', pants: '#6a4a1a' },
      { h: 1.25, b: 1.35, outfit: 'armor', accent: '#ffd86a', shoes: '#6a4a1a', parts: [antenna('#8a6a2a', '#ffd86a'), eyesGlow('#ffd86a', 2), chestPlate('#c89a3a', '#ffd86a'), emblem('#ffd86a', true), shoulderPads('#c89a3a')] }),
  ], {
    'alchemy-flask': item(0, hp('sph', [0.4, 0.4, 0.4], [0, 0.3, 0.14], '#7aff9a', { glow: true }), hp('cyl', [0.14, 0.3, 0.14], [0, 0.6, 0.14], '#d8f0e8'), hp('cyl', [0.17, 0.06, 0.17], [0, 0.78, 0.14], '#8a5a3a')),
    'chalk-tablet': item(-0.05, hp('box', [0.6, 0.5, 0.05], [0, 0.4, 0.14], '#2a3a3a'), hp('cyl', [0.4, 0.02, 0.4], [0, 0.4, 0.17], '#f4f1e8', { rot: [1.5708, 0, 0] }), hp('prism', [0.2, 0.2, 0.02], [0, 0.4, 0.19], '#b88aff', { glow: true })),
    'clock-key': item(-0.1, hp('cyl', [0.08, 0.8, 0.08], [0, 0.4, 0.14], '#c89a3a'), hp('cyl', [0.4, 0.06, 0.4], [0, 0.88, 0.14], '#c89a3a', { rot: [1.5708, 0, 0] }), hp('cyl', [0.2, 0.08, 0.2], [0, 0.88, 0.14], '#2a2018', { rot: [1.5708, 0, 0] }), hp('box', [0.2, 0.08, 0.08], [0.1, 0.1, 0.14], '#c89a3a')),
  }, {
    'guildhall-library': (t) => ({ name: 'Guildhall Library', crowd: 'few', room: { wall: '#6a4a3a' }, ground: { kind: 'wood', color: '#7a5a3a', color2: '#5a4128' }, objects: [
      o('bookshelf', -10, -4.6, { s: 1.1 }), o('bookshelf', 0, -4.6, { s: 1.1 }), o('bookshelf', 10, -4.6, { s: 1.1 }), o('rug', 0, -6, { s: 1.6, color: '#7a2f4a', color2: '#c89a3a' }), o('build', 0, -6, { s: 1, parts: [bp('cyl', [4, 0.05, 4], [0, 0.03, 0], '#f4f1e8', { glow: false }), bp('cyl', [2.6, 0.06, 2.6], [0, 0.05, 0], '#b88aff', { glow: true })] }),
      o('desk', -6, -5, { s: 1.1 }), o('desk', 6, -5, { s: 1.1 }), o('floorlamp', -12, -4, { s: 1 }), o('floorlamp', 12, -4, { s: 1 }), o('window', 0, -4.9, { y: 3.2, s: 1.3 }), o('wallclock', 6, -4.9, { s: 1 }), o('plant', 8, -3, { s: 1 }) ] }),
    'brass-quarter': (t) => ({ name: 'Brass Quarter', crowd: 'busy', ground: { kind: 'cobble', color: '#8a7a6a', color2: '#6a5a4a' }, objects: [
      ...heavens(t === 'day' ? 'sunset' : t, { clouds: 5 }), o('build', -12, -16, { s: 1, parts: [...facade(7, 9, '#8a5a3a', '#ffd86a', true, 3, 3), bp('cyl', [0.9, 4, 0.9], [2, 11, 0], '#5a4a40'), bp('cyl', [1.2, 0.3, 1.2], [2, 13.1, 0], '#3a2f2a')] }), o('build', 13, -18, { s: 1, parts: [...facade(8, 7, '#6a5a52', '#ffd86a', true, 4, 2), bp('cyl', [3.4, 0.4, 3.4], [-1, 7.2, 0], '#c89a3a', { rot: [1.5708, 0, 0] }), bp('cyl', [2, 0.5, 2], [-1, 7.2, 0.2], '#8a6a2a', { rot: [1.5708, 0, 0] })] }),
      scatter('smoke', 3, [-14, 14], [-18, -24], { s: 2.2, seed: 2 }), row('lamp', 4, [-14, 14], -5, {}), o('train', 0, -34, { s: 1.2, life: 'patrol', span: 60 }), scatter('crate', 3, [-12, 12], [-4, -7], { seed: 3 }), o('stall', 8, -6, { color: '#8a5a3a' }), o('balloon', 12, -40, { s: 1.4, y: 14 }) ] }),
  });

// ===== 11. WAYFARER LICENCE — explorers who take the great exam ============================================================
const WAYFARER = pack('wayfarer-licence', 'Wayfarer Licence', 'exam-taking explorers',
  'A licence that opens every door, an airship to the trial tower and strange examiners.', [
    hero('licensed-wayfarer', 'Licensed Wayfarer', 'cheerful young explorer in a mustard vest, olive shorts and a travel pack', { skin: '#e8b890', hair: '#2a2a2a', style: 'spiky', shirt: '#e8b830', pants: '#4a5a3a' },
      { h: 0.95, b: 0.95, outfit: 'tee', bottoms: 'shorts', accent: '#8a5a3a', shoes: '#5a3a22', parts: [backpack('#8a5a3a'), belt('#5a3a22', '#e8b830'), bracers('#5a3a22')] }),
    hero('prodigy-drifter', 'Prodigy Drifter', 'quiet prodigy in black with a long dark braid and a wine-red scarf', { skin: '#f4dcc0', hair: '#1a1a2a', style: 'long', shirt: '#2a2a3a', pants: '#3a3a52' },
      { h: 1.0, b: 0.9, outfit: 'hoodie', accent: '#8a1f3a', shoes: '#1a1a22', parts: [scarf('#8a1f3a', 1.0), bracers('#8a1f3a'), belt('#1a1a22', '#8a1f3a')] }),
    hero('exam-proctor', 'Exam Proctor', 'old proctor with round glasses, a white beard and a plum robe', { skin: '#d9ac84', hair: '#e4e4e8', style: 'bald', shirt: '#5a3a4a', pants: '#3a2a3a' },
      { h: 0.92, b: 1.15, outfit: 'robe', accent: '#c8a24a', shoes: '#2a1f2a', parts: [beard('#f0f0f4'), glassesRound('#3a3a3a'), mantle('#5a3a4a'), belt('#c8a24a')] }),
  ], {
    'wayfarer-card': item(0, hp('box', [0.46, 0.3, 0.03], [0, 0.34, 0.14], '#e8c24a'), hp('box', [0.36, 0.08, 0.035], [0, 0.42, 0.14], '#3a2a1a'), hp('sph', [0.1, 0.1, 0.04], [-0.12, 0.28, 0.16], '#7fe8ff', { glow: true })),
    'rope-coil': item(-0.1, ...[0, 1, 2, 3].map((i) => hp('cyl', [0.4, 0.07, 0.4], [0, 0.2 + i * 0.07, 0.14], '#c8a468', { rot: [1.5708, 0, 0] })), hp('cyl', [0.06, 0.4, 0.06], [0.2, 0.3, 0.14], '#c8a468', { rot: [0, 0, -0.6] })),
    'field-map': item(-0.1, hp('box', [0.5, 0.6, 0.03], [0, 0.4, 0.14], '#e8dcb8'), hp('box', [0.5, 0.02, 0.035], [0, 0.4, 0.14], '#b8a478'), hp('box', [0.02, 0.6, 0.035], [0, 0.4, 0.14], '#b8a478'), hp('sph', [0.08, 0.08, 0.04], [0.12, 0.5, 0.16], '#c8352f')),
  }, {
    'airship-deck': (t) => ({ name: 'Airship Deck', crowd: 'few', ground: { kind: 'wood', color: '#9a7a52', color2: '#7a5a3a', verge: '#9ab8e8' }, objects: [
      ...heavens(t, { clouds: 7 }), scatter('cloud', 8, [-60, 60], [-30, -60], { s: 3.4, yr: [2, 8], seed: 3 }), o('build', 0, -8, { s: 1, parts: [bp('sph', [16, 8, 8], [0, 12, 0], '#c8352f'), bp('box', [0.2, 6, 0.2], [-4, 6, 0], '#5a4a3a'), bp('box', [0.2, 6, 0.2], [4, 6, 0], '#5a4a3a'), bp('box', [8, 0.3, 0.3], [0, 9, 0], '#5a4a3a')] }),
      row('fence', 6, [-13, 13], -5, { color: '#6a4a2a' }), scatter('crate', 4, [-12, 12], [-3, -7], { seed: 4 }), o('flag', 11, -9, { s: 1.3, color: '#e8b830' }), o('lantern', -8, -4, { s: 1.2 }), o('birds', 0, -36, { s: 1.5, y: 14 }) ] }),
    'trial-tower': (t) => ({ name: 'Trial Tower', crowd: 'some', ground: { kind: 'pavement', color: '#b8b4aa', color2: '#8f8b82', verge: '#7aa85a' }, objects: [
      ...heavens(t, { clouds: 4 }), o('build', 0, -34, { s: 1.3, parts: [...tiers(5, 9, '#b8a888', '#5a4a3a', { th: 3, rh: 0.8, shrink: 0.12 }), bp('box', [3, 4, 0.3], [0, 2, 4.8], '#3a2a1a')] }), o('column', -12, -10, { s: 1.4 }), o('column', 12, -10, { s: 1.4 }),
      scatter('tree', 7, [-26, 26], [-12, -26], { s: 1.2, seed: 5 }), row('lamp', 3, [-12, 12], -5, {}), o('banner', -6, -14, { s: 1.4, color: '#e8b830' }), o('banner', 6, -14, { s: 1.4, color: '#e8b830' }), scatter('flowers', 6, [-14, 14], [-4, -9], { seed: 4 }), o('birds', 4, -50, { s: 1.5, y: 20 }) ] }),
  });

// ===== 12. SIGIL GUILD — wandering guild mages ============================================================================
const SIGIL = pack('sigil-guild', 'Sigil Guild', 'guild-mage fantasy',
  'Rowdy guild halls, request boards, rune spells and a castle town market.', [
    hero('sigil-mage', 'Sigil Mage', 'confident mage in a maroon robe with a rune-glowing chest and amber hair', { skin: '#f0c8a0', hair: '#f0a030', style: 'spiky', shirt: '#7a2f4a', pants: '#3a2a3a' },
      { h: 1.0, b: 0.95, outfit: 'robe', accent: '#ffd27a', shoes: '#2a1f26', parts: [cape('#7a2f4a', 1.2), emblem('#ffd27a', true, 'prism'), bracers('#ffd27a', true), belt('#3a2a3a', '#ffd27a')] }),
    hero('guild-brawler', 'Guild Brawler', 'heavy-built brawler with bandaged fists, steel shoulder guards and a red belt', { skin: '#d9a073', hair: '#8a3a1a', style: 'spiky', shirt: '#2a2a3a', pants: '#3a3a44' },
      { h: 1.1, b: 1.42, outfit: 'tee', accent: '#c8352f', shoes: '#2a2018', parts: [bandage('#e8e2d0'), shoulderPads('#8a8f98'), belt('#c8352f', '#e8e2d0')] }),
    hero('tome-keeper', 'Tome Keeper', 'tiny elderly tome keeper with spectacles and a very large green hat', { skin: '#e8c4a0', hair: '#e8e8ec', style: 'bald', shirt: '#3a6a5a', pants: '#2a4a3e' },
      { h: 0.7, b: 0.95, hs: 1.2, outfit: 'robe', accent: '#d8c27a', shoes: '#2a3a2a', parts: [brimHat('#3a6a5a', 1.5), glassesRound('#d8c27a'), mantle('#2a4a3e'), belt('#d8c27a')] }),
  ], {
    'rune-lance': item(-0.1, hp('cyl', [0.07, 1.5, 0.07], [0, 0.7, 0.14], '#5a3a2a'), hp('prism', [0.22, 0.5, 0.06], [0, 1.65, 0.14], '#ffd27a', { glow: true }), hp('box', [0.3, 0.06, 0.1], [0, 1.45, 0.14], '#ffd27a', { glow: true })),
    'guild-stamp': item(0, hp('cyl', [0.12, 0.36, 0.12], [0, 0.2, 0.14], '#6b4a2b'), hp('cyl', [0.34, 0.1, 0.34], [0, 0.44, 0.14], '#c8352f'), hp('sph', [0.12, 0.12, 0.06], [0, 0.5, 0.14], '#ffd27a', { glow: true })),
    'glow-grimoire': item(-0.05, hp('box', [0.5, 0.64, 0.12], [0, 0.4, 0.14], '#4a2a5a'), hp('box', [0.44, 0.58, 0.14], [0, 0.4, 0.15], '#f4ecd0'), hp('prism', [0.2, 0.2, 0.02], [0, 0.42, 0.24], '#ffd27a', { glow: true })),
  }, {
    'guild-hall': (t) => ({ name: 'Guild Hall', crowd: 'busy', room: { wall: '#6a4a32' }, ground: { kind: 'wood', color: '#8a6a44', color2: '#6a4e32' }, objects: [
      o('table', -7, -6, { s: 1.4 }), o('table', 7, -6, { s: 1.4 }), o('chair', -9, -7, { s: 1 }), o('chair', 9, -7, { s: 1 }), o('fireplace', 0, -4.8, { s: 1.4 }), o('whiteboard', -11, -4.8, { s: 1.4 }), o('banner', 8, -4.8, { s: 1.4, color: '#7a2f4a' }), o('banner', -5, -4.8, { s: 1.4, color: '#f0a030' }),
      scatter('crate', 3, [10, 13], [-3, -5], { seed: 3, color: '#a9784a' }), o('lantern', 4, -3, { s: 1.2 }), o('lantern', -4, -3, { s: 1.2 }), o('chest', 12, -6, { s: 1 }), o('window', 0, -4.9, { y: 3.4, s: 1.2 }) ] }),
    'castle-town-market': (t) => ({ name: 'Castle Town Market', crowd: 'busy', ground: { kind: 'cobble', color: '#9a8a76', color2: '#7a6a58', verge: '#6a8a4a' }, objects: [
      ...heavens(t, { clouds: 4 }), o('castle', 0, -48, { s: 1.6 }), o('house', -12, -14, { s: 1.3, color: '#a8754a' }), o('house', 13, -16, { s: 1.4, color: '#b9674a' }), o('stall', -6, -7, { color: '#7a2f4a' }), o('stall', 6, -7, { color: '#f0a030' }), o('fountain', 0, -11, { s: 1 }),
      row('banner', 4, [-12, 12], -20, { color: '#7a2f4a' }), row('lamp', 3, [-12, 12], -4.5, {}), scatter('crate', 4, [-12, 12], [-3.6, -6], { seed: 2 }), scatter('flowers', 4, [-12, 12], [-3, -5], { seed: 7 }), o('birds', 8, -34, { s: 1.4, y: 12 }) ] }),
  });

// ===== 13. AETHERLINE ONLINE — a full-immersion virtual world ==============================================================
const AETHERLINE = pack('aetherline-online', 'Aetherline Online', 'full-immersion virtual world adventure',
  'Players log in to a glowing world of plazas, dungeons and raid bosses where every health bar is real.', [
    hero('starter-avatar', 'Starter Avatar', 'plain new player with a floating cursor marker above their head', { skin: '#f0d0b0', hair: '#1a1a1a', style: 'short', shirt: '#2a8ad8', pants: '#5a4a3a' },
      { h: 1.0, b: 0.95, outfit: 'tee', accent: '#7fffd0', shoes: '#3a2a1a', parts: [floatMark('#7fffd0'), bracers('#7fffd0', true), belt('#5a4a3a', '#7fffd0')] }),
    hero('raid-knight', 'Raid Knight', 'heavily armoured raid knight with glowing-edged plates and a long blue cape', { skin: '#d9a073', hair: '#2a2a3a', style: 'spiky', shirt: '#3a4a6a', pants: '#2a3a52' },
      { h: 1.15, b: 1.35, outfit: 'armor', accent: '#7fe8ff', shoes: '#aab4c8', parts: [chestPlate('#aab4c8', '#7fe8ff'), shoulderPads('#aab4c8', true), cape('#2a3a6a', 1.4), floatMark('#ff7a7a'), belt('#2a3a52', '#7fe8ff')] }),
    hero('healer-sprite', 'Healer Sprite', 'tiny winged healer with mint hair and a halo of light', { skin: '#fbe4d4', hair: '#b8f0d8', style: 'long', shirt: '#f0f8f4', pants: '#cfeee0' },
      { h: 0.78, b: 0.85, hs: 1.2, outfit: 'dress', accent: '#7fffd0', shoes: '#f0f8f4', parts: [wings('#b8f0d8', true, 0.9), halo('#7fffd0'), floatMark('#7fff9a')] }),
  ], {
    'aether-blade': item(-0.2, blade(1.1, 0.14, '#7fe8ff', '#d8fbff', true)),
    'hp-crystal': item(0, hp('prism', [0.34, 0.5, 0.2], [0, 0.4, 0.14], '#5aff8a', { glow: true }), hp('prism', [0.34, 0.3, 0.2], [0, 0.2, 0.14], '#5aff8a', { glow: true, rot: [0, 0, 3.1416] })),
    'menu-panel': item(-0.1, hp('box', [0.56, 0.44, 0.02], [0, 0.42, 0.2], '#14304a', { glow: true }), hp('box', [0.44, 0.05, 0.03], [0, 0.54, 0.2], '#7fe8ff', { glow: true }), hp('box', [0.44, 0.05, 0.03], [0, 0.42, 0.2], '#7fe8ff', { glow: true }), hp('box', [0.3, 0.05, 0.03], [-0.07, 0.3, 0.2], '#7fe8ff', { glow: true })),
  }, {
    'aetherline-plaza': (t) => ({ name: 'Aetherline Plaza', light: 'day', sky: ['#5ab0f0', '#d8f4ff'], crowd: 'busy', ground: { kind: 'tile', color: '#bcd4e8', color2: '#8fb0cc' }, objects: [
      o('sun', 20, -110, { s: 1.5, y: 36 }), scatter('cloud', 5, [-60, 60], [-75, -55], { s: 3, yr: [18, 34], seed: 8 }), o('build', 0, -34, { s: 1.4, parts: [bp('cyl', [10, 14, 10], [0, 7, 0], '#e4f0fa'), bp('sph', [11, 6, 11], [0, 15, 0], '#7fe8ff', { glow: true }), bp('box', [3, 5, 0.3], [0, 2.5, 5.1], '#14304a')] }),
      o('fountain', 0, -10, { s: 1.2 }), o('portal', 11, -10, { s: 1.2 }), o('hologram', -10, -9, { s: 1.2 }), o('hologram', 6, -14, { s: 1 }), row('lamp', 4, [-14, 14], -5, {}), scatter('tree', 6, [-24, 24], [-14, -28], { s: 1.2, color: '#5ad8a0', seed: 5 }), o('banner', -7, -16, { s: 1.4, color: '#2a8ad8' }), o('banner', 7, -16, { s: 1.4, color: '#2a8ad8' }), scatter('flowers', 5, [-12, 12], [-4, -8], { seed: 3, color: '#7fffd0' }) ] }),
    'boss-dungeon': (t) => ({ name: 'Boss Dungeon', crowd: 'none', room: { wall: '#2a2a46' }, ground: { kind: 'metal', color: '#2a2a40', color2: '#1a1a2c' }, objects: [
      row('column', 4, [-12, 12], -9, { s: 1.4, color: '#3a3a58' }), o('build', 0, -14, { s: 1.2, parts: [bp('box', [6, 1, 4], [0, 0.5, 0], '#2a2a40'), bp('box', [2.4, 4, 1.2], [0, 3, -1], '#3a1f4a'), bp('prism', [2.4, 1.5, 1.2], [0, 6, -1], '#3a1f4a'), bp('sph', [0.8, 0.8, 0.8], [0, 4.2, -0.2], '#ff4d6a', { glow: true })] }), scatter('crystal', 6, [-12, 12], [-4, -9], { s: 1, color: '#7a5aff', seed: 4 }), o('portal', -10, -5, { s: 1.1 }), o('chest', 10, -4.4, { s: 1 }), row('torch', 4, [-12, 12], -4.6, { s: 1 }), scatter('smoke', 3, [-8, 8], [-8, -12], { s: 1.6, seed: 2 }) ] }),
  });

// ===== 14. DEADPAN CHAMPION — the hero who wins every fight in one hit and is bored about it ===============================
const DEADPAN = pack('deadpan-champion', 'Deadpan Champion', 'deadpan comedy hero',
  'A hero who ends every fight in one hit, an eager disciple, a loud rival and very ordinary errands.', [
    hero('deadpan-champion', 'Deadpan Champion', 'unbothered hero in a grey hoodie with a towel round the neck and sandals', { skin: '#e8c4a0', hair: '#6a4a2a', style: 'spiky', shirt: '#6a7a8a', pants: '#3a3a44' },
      { h: 1.0, b: 1.0, outfit: 'hoodie', accent: '#f4f1e8', shoes: '#c89a5a', parts: [scarf('#f4f1e8', 0.5), bracers('#3a3a44')] }),
    hero('eager-disciple', 'Eager Disciple', 'wide-eyed disciple with blue hair, a red headband and a stuffed notebook bag', { skin: '#f4d0b0', hair: '#1a3a6a', style: 'short', shirt: '#e8f0f8', pants: '#1f2a3a', acc: 'glasses' },
      { h: 0.95, b: 0.9, outfit: 'tee', accent: '#e8453c', shoes: '#f4f1e8', parts: [headband('#e8453c', true), backpack('#e8453c'), belt('#1f2a3a', '#e8453c')] }),
    hero('rival-brute', 'Rival Brute', 'huge shouting rival with a bald head, spiked pauldrons and a scarred face', { skin: '#a86a4a', hair: '#222222', style: 'bald', shirt: '#2a2a2a', pants: '#3a2a2a' },
      { h: 1.25, b: 1.6, outfit: 'tee', accent: '#c8352f', shoes: '#1a1a1a', parts: [shoulderPads('#3a3a3a'), faceMask('#8a4a3a'), belt('#c8352f', '#e8b830'), bracers('#3a3a3a')] }),
  ], {
    'sale-flyer': item(0, hp('box', [0.4, 0.52, 0.02], [0, 0.4, 0.14], '#f6f2e6'), hp('box', [0.34, 0.14, 0.025], [0, 0.55, 0.14], '#e8453c'), hp('box', [0.3, 0.04, 0.03], [0, 0.38, 0.14], '#3a3a44'), hp('box', [0.3, 0.04, 0.03], [0, 0.3, 0.14], '#3a3a44')),
    'noodle-cup': item(0, hp('cyl', [0.34, 0.36, 0.34], [0, 0.22, 0.14], '#e8453c'), hp('cyl', [0.36, 0.05, 0.36], [0, 0.42, 0.14], '#f4f1e8'), hp('cyl', [0.04, 0.34, 0.04], [0.1, 0.62, 0.14], '#e8c24a', { rot: [0, 0, -0.5] }), hp('sph', [0.12, 0.12, 0.12], [-0.05, 0.56, 0.14], '#fff6e0')),
    'ranking-slip': item(0, hp('box', [0.5, 0.3, 0.02], [0, 0.36, 0.14], '#e8e2d0'), hp('box', [0.4, 0.07, 0.025], [0, 0.42, 0.14], '#3a3a44'), hp('sph', [0.08, 0.08, 0.04], [0.18, 0.28, 0.16], '#c8352f')),
  }, {
    'crater-suburb': (t) => ({ name: 'Crater Suburb', crowd: 'few', ground: { kind: 'pavement', color: '#9a9aa2', color2: '#7a7a82', verge: '#7ab85a' }, objects: [
      ...heavens(t, { clouds: 4 }), o('house', -12, -14, { s: 1.3, color: '#e8b890' }), o('house', 13, -16, { s: 1.3, color: '#a8c8e0' }), o('build', 2, -9, { s: 1, parts: [bp('cyl', [9, 0.1, 9], [0, 0.04, 0], '#4a4038'), bp('cyl', [6, 0.12, 6], [0, 0.06, 0], '#2f2a24')] }), scatter('rock', 8, [-9, 12], [-5, -12], { s: 0.9, color: '#7a756c', seed: 4 }), o('smoke', 2, -9, { s: 1.8 }),
      row('lamp', 3, [-12, 12], -4.6, {}), o('mailbox', -6, -4.8, { s: 1 }), o('hydrant', 8, -4.6, { s: 1 }), scatter('tree', 5, [-20, 20], [-16, -26], { s: 1.2, seed: 6 }), o('car', -4, -12, { s: 1.1, life: 'none', color: '#e8453c' }), o('trashcan', 10, -5, { s: 1 }) ] }),
    'hero-hall': (t) => ({ name: 'Hero Hall Lobby', crowd: 'some', room: { wall: '#e8e0d0' }, ground: { kind: 'tile', color: '#c8c4bc', color2: '#a8a49c' }, objects: [
      o('counter', 0, -6, { s: 1.5 }), o('neon', 0, -4.9, { text: 'HERO HALL', y: 5, s: 1.3, color: '#e8453c' }), o('whiteboard', -10, -4.8, { s: 1.4 }), o('whiteboard', 10, -4.8, { s: 1.4 }), row('bench', 3, [-9, 9], -3, { s: 1 }), o('plant', -12, -4, { s: 1.1 }), o('plant', 12, -4, { s: 1.1 }), o('vending', 11, -6, { s: 1 }), o('wallclock', 6, -4.9, { s: 1 }), o('floorlamp', -7, -4, { s: 1 }) ] }),
  });

// ===== 15. STARLANE BOUNTY — drifting bounty hunters on a worn-out freighter ================================================
const STARLANE = pack('starlane-bounty', 'Starlane Bounty', 'space bounty-hunter drama',
  'A rusty freighter, a crew of misfit hunters, dust-planet outposts and neon bars at the edge of the lanes.', [
    hero('starlane-drifter', 'Starlane Drifter', 'lazy-grinning bounty hunter in a rust jacket with a holstered blaster and mint hair', { skin: '#e8c4a0', hair: '#4aa88a', style: 'spiky', shirt: '#a85a2a', pants: '#3a3a4a' },
      { h: 1.1, b: 0.95, outfit: 'suit', accent: '#c8a24a', shoes: '#2a2018', parts: [collar('#a85a2a'), holster('#2a2018'), belt('#3a2a1a', '#c8a24a'), backpack('#5a3a22')] }),
    hero('freighter-pilot', 'Freighter Pilot', 'tall cool pilot with a glowing visor, a silver ponytail and a flight vest', { skin: '#d9a073', hair: '#dcdcec', style: 'long', shirt: '#e8e0d0', pants: '#3a4a6a' },
      { h: 1.14, b: 0.95, outfit: 'tee', accent: '#7fe8ff', shoes: '#1f2a3a', parts: [visor('#7fe8ff'), ponytail('#dcdcec', 0.9), shoulderPads('#6a7a8a'), belt('#1f2a3a', '#7fe8ff')] }),
    hero('gadget-kid', 'Gadget Kid', 'tiny hacker kid with orange spiky hair, big goggles and a bag full of wires', { skin: '#f0c8a0', hair: '#ff7a2a', style: 'spiky', shirt: '#3a3a52', pants: '#2a2a3a', acc: 'headphones' },
      { h: 0.7, b: 0.85, hs: 1.4, outfit: 'hoodie', accent: '#ff7a2a', shoes: '#ff7a2a', parts: [goggles('#3a3a52', '#ff7a2a'), backpack('#5a5a7a')] }),
  ], {
    'blaster-pistol': item(-0.4, hp('box', [0.14, 0.34, 0.1], [0, 0.06, 0.14], '#3a3a44'), hp('box', [0.14, 0.2, 0.5], [0, 0.3, 0.3], '#8a909c'), hp('cyl', [0.1, 0.3, 0.1], [0, 0.3, 0.6], '#5a5a66', { rot: [1.5708, 0, 0] }), hp('sph', [0.08, 0.08, 0.08], [0, 0.4, 0.2], '#ff5a3a', { glow: true })),
    'bounty-slate': item(-0.1, hp('box', [0.5, 0.64, 0.04], [0, 0.42, 0.14], '#2a2f3a'), hp('box', [0.42, 0.54, 0.045], [0, 0.42, 0.14], '#0f3a4a', { glow: true }), hp('box', [0.3, 0.06, 0.05], [0, 0.56, 0.15], '#7fe8ff', { glow: true })),
    'star-chart-orb': item(0, hp('sph', [0.46, 0.46, 0.46], [0, 0.36, 0.14], '#1a2a5a', { glow: true }), hp('sph', [0.06, 0.06, 0.06], [-0.1, 0.4, 0.34], '#ffe27a', { glow: true }), hp('sph', [0.06, 0.06, 0.06], [0.12, 0.3, 0.34], '#7fe8ff', { glow: true }), hp('cyl', [0.6, 0.03, 0.6], [0, 0.36, 0.14], '#c8a24a', { rot: [0.5, 0, 0.2] })),
  }, {
    'freighter-bridge': (t) => ({ name: 'Freighter Bridge', crowd: 'none', room: { wall: '#5a6272' }, ground: { kind: 'metal', color: '#5a6070', color2: '#3a4050' }, objects: [
      o('tv', 0, -4.9, { s: 3.4, y: 1.6 }), o('desk', -7, -6, { s: 1.4 }), o('desk', 7, -6, { s: 1.4 }), o('tv', -7, -6.4, { s: 1.2, y: 1.2 }), o('tv', 7, -6.4, { s: 1.2, y: 1.2 }), o('chair', -7, -4.4, { s: 1 }), o('chair', 7, -4.4, { s: 1 }), o('hologram', 0, -8, { s: 1.2 }), o('server', 12, -4.6, { s: 1 }), o('lantern', -11, -4.2, { s: 1 }), o('crate', 11, -3, { s: 1 }) ] }),
    'dust-outpost': (t) => ({ name: 'Dust Outpost', light: 'sunset', sky: ['#5a2a3a', '#ff9a5c'], glow: '#ffb070', crowd: 'few', ground: { kind: 'sand', color: '#c89a68', color2: '#a87a48' }, objects: [
      o('moon', -20, -110, { s: 1.6, y: 30 }), o('moon', 22, -110, { s: 0.8, y: 42 }), o('sun', 4, -110, { s: 2, y: 14 }), o('build', -12, -14, { s: 1, parts: [bp('box', [6, 3.5, 5], [0, 1.75, 0], '#8a6a52'), bp('box', [6.6, 0.4, 5.6], [0, 3.7, 0], '#5a4a40'), bp('box', [1.2, 2, 0.2], [0, 1, 2.6], '#2a2018')] }), o('build', 13, -16, { s: 1, parts: [bp('box', [8, 4, 6], [0, 2, 0], '#7a6a5a'), bp('box', [3, 0.5, 0.1], [0, 4.6, 3.1], '#ff7ac8', { glow: true }), bp('box', [1.4, 2.4, 0.2], [2, 1.2, 3.1], '#2a2018')] }),
      o('rocket', 4, -26, { s: 1.4 }), scatter('cactus', 5, [-18, 18], [-8, -22], { s: 1.2, seed: 3 }), scatter('rock', 6, [-20, 20], [-6, -26], { s: 1.4, color: '#a8785a', seed: 4 }), o('vending', 6, -5, { s: 1 }), o('sign', -4, -5, { s: 1 }), scatter('crate', 3, [-10, 10], [-4, -7], { seed: 5 }) ] }),
  });

// ===== 16. IRONHELM PILOTS — young pilots and their giant machines ========================================================
const IRONHELM = pack('ironhelm-pilots', 'Ironhelm Pilots', 'giant-mecha pilot drama',
  'Hangars full of towering frames, a flight academy and the pilots who bond with their machines.', [
    hero('ace-pilot', 'Ace Pilot', 'young ace in a teal flight suit with white stripes and tousled crimson hair', { skin: '#e8c4a0', hair: '#a02a3a', style: 'spiky', shirt: '#1f6a7a', pants: '#1a4a58' },
      { h: 1.0, b: 0.95, outfit: 'tee', accent: '#ffffff', shoes: '#f4f1e8', parts: [belt('#f4f1e8', '#ffd86a'), bracers('#f4f1e8'), emblem('#ffd86a', false, 'prism')] }),
    hero('iron-frame', 'Iron Frame', 'towering grey-white mecha with a glowing amber visor and shoulder armour', { skin: '#8a98b0', hair: '#5a6a88', style: 'bald', shirt: '#5a6a88', pants: '#4a5a78' },
      { h: 1.6, b: 1.6, hs: 1.1, outfit: 'armor', accent: '#ff4d4d', shoes: '#4a5a78', parts: [visor('#ffd86a'), antenna('#e8e8f0', '#ff4d4d'), shoulderPads('#e8e8f0'), chestPlate('#e8e8f0', '#ff4d4d'), emblem('#ff4d4d', true)] }),
    hero('chief-engineer', 'Chief Engineer', 'stout chief engineer in yellow overalls with a hard hat and welding goggles', { skin: '#c99468', hair: '#d8d8d8', style: 'short', shirt: '#e8a02a', pants: '#e8a02a' },
      { h: 0.92, b: 1.3, outfit: 'overalls', accent: '#3a3a44', shoes: '#3a3a44', parts: [helmet('#e8c030', '#3a3a44'), goggles('#3a3a44', '#9fe8ff'), belt('#3a3a44', '#c8c8d0')] }),
  ], {
    'plasma-torch': item(-0.3, hp('cyl', [0.12, 0.5, 0.12], [0, 0.2, 0.14], '#4a4f5a'), hp('cyl', [0.06, 0.3, 0.06], [0, 0.55, 0.14], '#8a909c'), hp('cone', [0.2, 0.5, 0.2], [0, 0.95, 0.14], '#7fb8ff', { glow: true })),
    'flight-helmet': item(0, hp('sph', [0.5, 0.5, 0.5], [0, 0.34, 0.14], '#f4f1e8'), hp('box', [0.4, 0.18, 0.2], [0, 0.36, 0.34], '#1f6a7a', { glow: true }), hp('box', [0.1, 0.3, 0.1], [0.22, 0.34, 0.14], '#ff4d4d')),
    'control-yoke': item(-0.1, hp('cyl', [0.08, 0.5, 0.08], [0, 0.2, 0.14], '#3a3f4a'), hp('box', [0.7, 0.1, 0.1], [0, 0.5, 0.14], '#3a3f4a'), hp('sph', [0.14, 0.14, 0.14], [-0.34, 0.5, 0.14], '#ff4d4d', { glow: true }), hp('sph', [0.14, 0.14, 0.14], [0.34, 0.5, 0.14], '#7fe8ff', { glow: true })),
  }, {
    'mecha-hangar': (t) => ({ name: 'Mecha Hangar', crowd: 'few', room: { wall: '#5a6272' }, ground: { kind: 'metal', color: '#6a7080', color2: '#4a5060' }, objects: [
      o('build', -6, -14, { s: 1.3, parts: [bp('box', [3, 5, 2], [0, 4.5, 0], '#d8dce8'), bp('box', [2, 2, 2], [0, 8, 0], '#e8ecf4'), bp('box', [3.4, 1, 1.4], [0, 1.2, 0], '#8a909c'), bp('box', [1.2, 0.3, 0.2], [0, 8.2, 1.1], '#ffd86a', { glow: true }), bp('box', [1, 5, 1], [-2.4, 4.4, 0], '#8a909c'), bp('box', [1, 5, 1], [2.4, 4.4, 0], '#8a909c')] }),
      o('build', 10, -8, { s: 1, parts: [bp('box', [0.6, 9, 0.6], [0, 4.5, 0], '#e8a02a'), bp('box', [6, 0.6, 0.6], [-3, 8.6, 0], '#e8a02a')] }), scatter('barrier', 4, [-12, 12], [-3, -5], { s: 1, seed: 3 }), scatter('crate', 4, [-12, 12], [-3.6, -7], { seed: 5 }), row('lamp', 4, [-12, 12], -4.6, {}), o('spotlight', 0, -10, { s: 1.4 }), o('lockers', -12, -4.4, { s: 1 }), o('crate', 9, -3.6, { s: 1.2 }) ] }),
    'launch-field': (t) => ({ name: 'Launch Field', crowd: 'few', ground: { kind: 'pavement', color: '#a8a8b0', color2: '#8a8a92', verge: '#7ab85a' }, objects: [
      ...heavens(t, { clouds: 4 }), o('build', -4, -22, { s: 1.4, parts: [bp('box', [2, 14, 2], [0, 7, 0], '#c8c8d4'), bp('box', [6, 0.5, 0.5], [3, 12, 0], '#c8c8d4'), bp('box', [0.6, 3, 0.6], [6, 10.5, 0], '#e8453c'), bp('box', [6, 0.6, 6], [0, 0.3, 0], '#5a5a66')] }), o('rocket', 8, -20, { s: 1.5 }),
      o('mountain', -28, -100, { s: 5, color: '#7a8aa0' }), o('flag', -10, -8, { color: '#e8453c' }), o('flag', 12, -8, { color: '#e8453c' }), row('lamp', 3, [-12, 12], -4.6, {}), scatter('cone', 5, [-10, 10], [-3, -6], { s: 0.9, seed: 3 }), o('helicopter', 14, -30, { s: 1.2, y: 8 }) ] }),
  });

// ===== 17. CLOAK & CRADLE — neighbours with secret double lives ============================================================
const CLOAK = pack('cloak-and-cradle', 'Cloak & Cradle', 'double-life spy-comedy',
  'A quiet townhouse street where every neighbour hides a second job, plus a very curious kid reporter.', [
    hero('agent-quill', 'Agent Quill', 'smooth-talking agent in a grey suit, red tie and round glasses', { skin: '#e8c4a0', hair: '#6a4a2a', style: 'short', shirt: '#5a606a', pants: '#43484f', acc: 'glasses' },
      { h: 1.08, b: 1.0, outfit: 'suit', accent: '#c8352f', shoes: '#1a1a1e', parts: [belt('#2a2a30', '#c8c8d0'), holster('#2a2a30')] }),
    hero('cake-shop-owner', 'Cake Shop Owner', 'cheerful shop owner in a pink blouse and white apron with a hidden thigh dagger', { skin: '#f0d0b0', hair: '#d8a03a', style: 'long', shirt: '#f4d8e0', pants: '#4a4a5a' },
      { h: 1.0, b: 0.92, outfit: 'tee', accent: '#e87aa0', shoes: '#f4f1e8', parts: [apron('#f4f1e8'), ponytail('#d8a03a', 0.8), holster('#2a2a30')] }),
    hero('nosy-kid-reporter', 'Nosy Kid Reporter', 'tiny curly-haired reporter in an orange shirt with giant round glasses and a notebook bag', { skin: '#e0b088', hair: '#5a2a1a', style: 'short', shirt: '#e87a2a', pants: '#3a5a8a' },
      { h: 0.72, b: 0.9, hs: 1.4, outfit: 'tee', bottoms: 'shorts', accent: '#f4f1e8', shoes: '#f4f1e8', parts: [glassesRound('#3a3a3a'), backpack('#3a5a8a'), headband('#f4f1e8', false)] }),
  ], {
    'secret-dossier': item(-0.05, hp('box', [0.46, 0.58, 0.05], [0, 0.4, 0.14], '#d8c28a'), hp('box', [0.4, 0.1, 0.055], [0, 0.55, 0.14], '#c8352f'), hp('box', [0.34, 0.04, 0.055], [0, 0.35, 0.14], '#8a7a52')),
    'tea-tray': item(0, hp('cyl', [0.7, 0.05, 0.5], [0, 0.34, 0.14], '#c8a24a'), hp('cyl', [0.18, 0.18, 0.18], [-0.16, 0.46, 0.14], '#f4f1e8'), hp('cyl', [0.18, 0.18, 0.18], [0.16, 0.46, 0.14], '#f4f1e8'), hp('cyl', [0.22, 0.26, 0.22], [0, 0.5, 0.2], '#e87aa0')),
    'lock-picks': item(-0.1, hp('box', [0.3, 0.14, 0.04], [0, 0.26, 0.14], '#6b4a2b'), hp('cyl', [0.03, 0.36, 0.03], [-0.08, 0.5, 0.14], '#c8c8d0'), hp('cyl', [0.03, 0.4, 0.03], [0, 0.52, 0.14], '#c8c8d0', { rot: [0, 0, 0.15] }), hp('cyl', [0.03, 0.32, 0.03], [0.08, 0.48, 0.14], '#c8c8d0', { rot: [0, 0, 0.3] })),
  }, {
    'quiet-townhouse': (t) => ({ name: 'Quiet Townhouse', crowd: 'none', room: { wall: '#efe0c8' }, ground: { kind: 'wood', color: '#a8794a', color2: '#8a5f38' }, objects: [
      o('sofa', -6, -6, { s: 1.3, color: '#8aa8c8' }), o('table', 0, -6, { s: 1 }), o('rug', -2, -5, { s: 1.4, color: '#e8c8a8', color2: '#c89a6a' }), o('tv', 8, -9.6, { s: 1.3 }), o('plant', -12, -4, { s: 1.2 }), o('bookshelf', 11, -4.6, { s: 1 }), o('floorlamp', -10, -5, { s: 1 }), o('window', -4, -4.9, { y: 2.8, s: 1.4 }), o('painting', 3, -4.9, { s: 1.1 }), o('wallclock', 7, -4.9, { s: 1 }), o('counter', 12, -8, { s: 1 }) ] }),
    'embassy-ballroom': (t) => ({ name: 'Embassy Ballroom', crowd: 'packed', light: 'sunset', room: { wall: '#6a2f3a' }, ground: { kind: 'wood', color: '#c8a46a', color2: '#a88548' }, objects: [
      row('column', 5, [-14, 14], -6, { s: 1.4, color: '#e8dcc0' }), row('banner', 4, [-12, 12], -4.8, { s: 1.5, color: '#c8a24a' }), o('rug', 0, -7, { s: 2.2, color: '#7a2f3a', color2: '#c8a24a' }), o('table', -9, -5, { s: 1.2 }), o('table', 9, -5, { s: 1.2 }), o('stage', 0, -9.5, { s: 1.4, color: '#7a2f3a' }), o('piano', -4, -8.5, { s: 1.1 }), row('lantern', 4, [-12, 12], -3, { s: 1.2 }), o('window', 0, -4.9, { y: 3.4, s: 1.4 }) ] }),
  });

export const ANIME_PACKS_B = [MOONBLADE, HEXWORK, GILDWRIGHT, WAYFARER, SIGIL, AETHERLINE, DEADPAN, STARLANE, IRONHELM, CLOAK];
