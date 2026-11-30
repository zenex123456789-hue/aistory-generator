// Original story packs inspired by the GENRES of popular anime. Every name, design, item and map here is invented for this app:
// nothing is a copy of an existing series, character, outfit or place. A pack is a toolbox: characters (usable in ANY place), held
// items and a few home places (usable with ANY character). Mix them freely — a "what if I gained the power of ..." story can use a
// pack character in an ordinary street, and a pack place can host an ordinary cast.
import { o, row, scatter, heavens } from './placekit.js';
import { pack, hero, item, hp, bp, tiers, gateArch, facade, dome, pillarRow, ring, blade,
  hood, goggles, visor, faceMask, headband, spikes, mane, ponytail, topknot, horns, earTips, brimHat, helmet, beard, glassesRound, halo, antenna,
  necklace, eyepatch, jerseyBand, kneePads, whistle, cape, scarf, mantle, shoulderPads, chestPlate, emblem, sash, apron, belt, backpack, backBlade, wings, tail, flare, rocks, eyesGlow, bracers, gauntletR, lanternHip, bandage } from './packkit.js';

// ===== 1. EMBER VEIL CLANS — hidden-village ninja-clan adventure ===========================================================
const EMBER_VEIL = pack('ember-veil', 'Ember Veil Clans', 'ninja-clan village adventure',
  'Hidden mountain villages, rival clans, scroll techniques and rooftop chases.', [
    hero('veil-scout', 'Veil Scout', 'young clan scout in a charcoal tunic with an ember scarf', { skin: '#e9bf98', hair: '#1f7a8a', style: 'spiky', shirt: '#2c3038', pants: '#2c3038' },
      { h: 0.95, b: 0.92, outfit: 'tee', accent: '#e8553c', shoes: '#1a1c20', parts: [scarf('#e8553c', 1.1), bracers('#4a505c'), belt('#6a4a30', '#e8553c'), backBlade('#aeb6c4')] }),
    hero('clan-elder', 'Clan Elder', 'wise old clan head with a long white beard and a heavy mantle', { skin: '#d9ac84', hair: '#e8e8e8', style: 'bald', shirt: '#5a3a3a', pants: '#3a2a2a' },
      { h: 0.9, b: 1.15, outfit: 'robe', accent: '#d8a63c', shoes: '#2a1f1a', parts: [beard('#f2f2f2'), topknot('#d8d8d8'), mantle('#7a2f2a'), belt('#d8a63c')] }),
    hero('mist-rogue', 'Mist Rogue', 'tall wandering blade-for-hire with a half mask and twin back blades', { skin: '#cf9d78', hair: '#1c1c28', style: 'long', shirt: '#3b4a56', pants: '#262c34' },
      { h: 1.12, b: 1.02, outfit: 'suit', accent: '#9fd0e0', shoes: '#16181c', parts: [faceMask('#3a4350'), cape('#50607a', 1.4), bandage('#e8e2d0'), backBlade('#cfd8e6'), backBlade('#cfd8e6')] }),
  ], {
    'smoke-pellet': item(0, hp('sph', [0.26, 0.26, 0.26], [0, 0.2, 0.14], '#3a3f4a'), hp('cyl', [0.04, 0.16, 0.04], [0, 0.4, 0.14], '#8a6a40'), hp('sph', [0.1, 0.1, 0.1], [0, 0.5, 0.14], '#ff9a3a', { glow: true })),
    'throwing-knife': item(-0.2, hp('cyl', [0.07, 0.3, 0.07], [0, 0.08], '#3a2a24'), hp('cyl', [0.2, 0.05, 0.2], [0, -0.1], '#aab2c0', { rot: [1.5708, 0, 0] }), hp('box', [0.12, 0.5, 0.04], [0, 0.48], '#cfd8e6'), hp('prism', [0.12, 0.2, 0.04], [0, 0.82], '#cfd8e6')),
    'scroll-case': item(-0.1, hp('cyl', [0.18, 0.7, 0.18], [0, 0.35, 0.14], '#8a5a3a'), hp('cyl', [0.22, 0.08, 0.22], [0, 0.04, 0.14], '#d8a63c'), hp('cyl', [0.22, 0.08, 0.22], [0, 0.7, 0.14], '#d8a63c'), hp('box', [0.2, 0.3, 0.02], [0.14, 0.4, 0.14], '#efe4c0')),
  }, {
    'ember-village': (t) => ({ name: 'Ember Village', crowd: 'some', ground: { kind: 'dirt', color: '#8a6b45', color2: '#6f5535', verge: '#4f7a3a' }, objects: [
      ...heavens(t, { clouds: 3 }), o('mountain', -34, -100, { s: 5, color: '#5f7a6a', color2: '#e8f0ec' }), o('mountain', 30, -112, { s: 6, color: '#6a8472', color2: '#e8f0ec' }),
      o('build', -13, -17, { s: 1, parts: tiers(3, 4.2, '#7a5a40', '#a8322e') }), o('build', 14, -20, { s: 1, parts: tiers(2, 3.6, '#8a6a4a', '#7a2f2a') }), o('house', 4, -14, { s: 1.1 }),
      row('lantern', 5, [-14, 14], -6, {}), o('stall', 7, -6.5, { color: '#a8322e' }), o('well', -6, -7), scatter('log', 3, [-10, 10], [-4, -8], { seed: 3 }), scatter('pine', 8, [-30, 30], [-24, -46], { s: 1.5, seed: 4 }),
      o('build', 0, -38, { s: 1.1, parts: gateArch(9, 5.5, '#7a2a26', '#ff8a3a') }), scatter('leaf', 8, [-10, 10], [-4, -14], { yr: [2, 10], seed: 31 }) ] }),
    'veil-training-grounds': (t) => ({ name: 'Veil Training Grounds', crowd: 'few', ground: { kind: 'dirt', color: '#a58a5e', color2: '#8a704a', verge: '#4f7a3a' }, objects: [
      ...heavens(t, { clouds: 2 }), scatter('pine', 10, [-30, 30], [-18, -46], { s: 1.5, seed: 6 }), scatter('log', 4, [-10, 10], [-6, -12], { s: 1.3, seed: 8 }), scatter('crate', 3, [-12, 12], [-5, -9], { seed: 2 }),
      o('build', -8, -12, { s: 1, parts: [bp('cyl', [0.4, 3, 0.4], [0, 1.5, 0], '#7a5a40'), bp('cyl', [0.16, 1.6, 0.16], [0, 2.3, 0.4], '#a8322e', { rot: [1.2, 0, 0] })] }),
      o('build', 9, -12, { s: 1, parts: [bp('cyl', [0.4, 3, 0.4], [0, 1.5, 0], '#7a5a40'), bp('cyl', [0.9, 0.12, 0.9], [0, 2.5, 0.2], '#e8e2d0', { rot: [1.5708, 0, 0] }), bp('cyl', [0.5, 0.14, 0.5], [0, 2.5, 0.25], '#c8352f', { rot: [1.5708, 0, 0] })] }),
      o('banner', -4, -20, { s: 1.2, color: '#a8322e' }), o('banner', 5, -22, { s: 1.2, color: '#a8322e' }), o('torch', -10, -5), o('torch', 10, -5), o('rock', 14, -9, { s: 1.4 }) ] }),
  });


// ===== 2. SKYFIST TRIALS — sky-tournament martial-arts saga with glowing energy fighters ==================================
const SKYFIST = pack('skyfist-trials', 'Skyfist Trials', 'sky-tournament martial-arts saga',
  'Floating arenas above the clouds, energy fighters, rival warriors and a temple of trials.', [
    hero('sky-challenger', 'Sky Challenger', 'teal-tunic fighter with violet flame-shaped hair and a glowing aura', { skin: '#e0b088', hair: '#7a3fd0', style: 'spiky', shirt: '#1f9aa8', pants: '#2a3350' },
      { h: 1.0, b: 1.08, outfit: 'tee', accent: '#f2e6b8', shoes: '#f2e6b8', parts: [spikes('#9a5ff0', 4, 0.7), sash('#f2e6b8'), bracers('#f2e6b8'), flare('#6fe8ff', 3)] }),
    hero('tide-monk', 'Tide Monk', 'broad bald temple master with a glowing halo and prayer beads', { skin: '#c99468', hair: '#222222', style: 'bald', shirt: '#efe6d2', pants: '#c8352f' },
      { h: 1.05, b: 1.45, outfit: 'robe', accent: '#c8352f', shoes: '#c8352f', parts: [halo('#ffd86a'), necklace('#b8452f', 7), belt('#c8352f')] }),
    hero('starforged-rival', 'Starforged Rival', 'tall green-skinned armoured warrior with a white mane and a tail', { skin: '#6fbf8a', hair: '#eef0f6', style: 'long', shirt: '#26402f', pants: '#26402f' },
      { h: 1.2, b: 1.2, outfit: 'armor', accent: '#ffcf5a', shoes: '#b9803a', parts: [chestPlate('#b9803a', '#ffcf5a'), shoulderPads('#b9803a'), tail('#6fbf8a', 1.2), earTips('#6fbf8a'), belt('#3a2a1a', '#ffcf5a')] }),
  ], {
    'sun-shard': item(-0.05, hp('prism', [0.34, 0.7, 0.2], [0, 0.45, 0.14], '#ffb62e', { glow: true }), hp('prism', [0.2, 0.4, 0.14], [0.14, 0.32, 0.14], '#ffe08a', { glow: true, rot: [0, 0, -0.4] })),
    'gale-orb': item(0, hp('sph', [0.46, 0.46, 0.46], [0, 0.34, 0.14], '#7fe6ff', { glow: true }), hp('cyl', [0.7, 0.04, 0.7], [0, 0.34, 0.14], '#e8fbff', { rot: [0.5, 0, 0.3], glow: true })),
    'trial-medal': item(0, hp('cyl', [0.4, 0.06, 0.4], [0, 0.34, 0.14], '#e8b830', { rot: [1.5708, 0, 0] }), hp('sph', [0.18, 0.18, 0.08], [0, 0.34, 0.2], '#c8352f', { glow: true }), hp('box', [0.08, 0.4, 0.02], [0, 0.66, 0.14], '#c8352f')),
  }, {
    'sky-arena': (t) => ({ name: 'Sky Arena', crowd: 'none', ground: { kind: 'tile', color: '#d6dde8', color2: '#aeb9cc', verge: '#dbe6f4' }, objects: [
      ...heavens(t, { clouds: 6 }), scatter('cloud', 8, [-60, 60], [-30, -60], { s: 3.2, yr: [1, 6], seed: 3 }), o('build', 0, -18, { s: 1, parts: ring(11, 2.4, '#e8ecf4', 10) }),
      o('build', -13, -8, { s: 1, parts: [bp('cyl', [1.2, 7, 1.2], [0, 3.5, 0], '#cfd6e2'), bp('cyl', [1.6, 0.5, 1.6], [0, 7.2, 0], '#e8b830'), bp('sph', [0.8, 0.8, 0.8], [0, 8, 0], '#7fe6ff', { glow: true })] }),
      o('build', 13, -8, { s: 1, parts: [bp('cyl', [1.2, 7, 1.2], [0, 3.5, 0], '#cfd6e2'), bp('cyl', [1.6, 0.5, 1.6], [0, 7.2, 0], '#e8b830'), bp('sph', [0.8, 0.8, 0.8], [0, 8, 0], '#7fe6ff', { glow: true })] }),
      o('banner', -8, -26, { s: 1.4, color: '#1f9aa8' }), o('banner', 8, -26, { s: 1.4, color: '#7a3fd0' }), scatter('rock', 5, [-30, 30], [-30, -50], { s: 2.2, y: 8, color: '#9aa4b8', seed: 6 }), o('birds', 0, -40, { s: 1.6, y: 16 }) ] }),
    'cloud-temple': (t) => ({ name: 'Cloud Temple', crowd: 'few', ground: { kind: 'tile', color: '#f0ece0', color2: '#d8d0bc', verge: '#dbe6f4' }, objects: [
      ...heavens(t, { clouds: 6 }), o('build', 0, -22, { s: 1.1, parts: [...tiers(3, 9, '#efe6d2', '#c8352f', { th: 2.2, rh: 1.1, shrink: 0.22 }), bp('box', [4, 1.6, 7], [0, 0.8, 4], '#d8d0bc')] }),
      row('column', 4, [-12, 12], -9, { s: 1.2, color: '#efe6d2' }), o('statue', -8, -6, { s: 1.2 }), o('statue', 8, -6, { s: 1.2 }), row('lantern', 4, [-10, 10], -4, {}), scatter('cloud', 7, [-50, 50], [-26, -50], { s: 3.2, yr: [1, 8], seed: 5 }),
      scatter('flowers', 4, [-12, 12], [-3, -6], { seed: 4, color: '#ffb0c8' }), o('fountain', 0, -12, { s: 0.9 }) ] }),
  });

// ===== 3. ASHEN RIM GARRISON — walled-city survival against stone giants ===================================================
const ASHEN_RIM = pack('ashen-rim', 'Ashen Rim Garrison', 'walled-city survival against stone giants',
  'A ring of enormous walls, a garrison of scouts and the stone giants roaming the broken plains outside.', [
    hero('rim-scout', 'Rim Scout', 'young scout in a slate-grey cloak with a patched backpack', { skin: '#e3b48c', hair: '#5a3a22', style: 'short', shirt: '#b49a6a', pants: '#3a3a30' },
      { h: 1.0, b: 0.95, outfit: 'tee', accent: '#c8a24a', shoes: '#3a2a1a', parts: [cape('#5a6a7a', 1.3), backpack('#7a5a3a'), belt('#5a3a22', '#c8a24a'), bracers('#3a2a1a')] }),
    hero('garrison-captain', 'Garrison Captain', 'broad wall-guard captain in a heavy grey mantle and steel breastplate', { skin: '#d0a07a', hair: '#2a2a2a', style: 'short', shirt: '#4a505a', pants: '#2e323a' },
      { h: 1.1, b: 1.4, outfit: 'armor', accent: '#c8a24a', shoes: '#2a2a2e', parts: [mantle('#6a6f78'), chestPlate('#9aa0aa', '#c8a24a'), belt('#3a2a1a', '#c8a24a'), helmet('#7a808a', '#c8a24a')] }),
    hero('stoneside-giant', 'Stoneside Giant', 'towering grey giant with rock plating and glowing amber eyes', { skin: '#9a9186', hair: '#3a342e', style: 'bald', shirt: '#7a7268', pants: '#6a6258' },
      { h: 1.6, b: 1.7, hs: 1.3, outfit: 'tee', bottoms: 'shorts', accent: '#8a8176', shoes: '#6a6258', parts: [rocks('#7a7268', '#8a8176'), eyesGlow('#ffb02a', 2), horns('#6a6258', 0.3)] }),
  ], {
    'long-pike': item(-0.1, hp('cyl', [0.07, 1.5, 0.07], [0, 0.7, 0.14], '#6b4a2b'), hp('prism', [0.2, 0.5, 0.06], [0, 1.65, 0.14], '#cfd6e0'), hp('box', [0.3, 0.06, 0.1], [0, 1.45, 0.14], '#8a8f98')),
    'signal-flare': item(-0.15, hp('cyl', [0.1, 0.5, 0.1], [0, 0.25, 0.14], '#a8322e'), hp('cone', [0.3, 0.4, 0.3], [0, 0.68, 0.14], '#ff5a2a', { glow: true }), hp('sph', [0.16, 0.16, 0.16], [0, 0.9, 0.14], '#ffe27a', { glow: true })),
    'war-horn': item(-0.3, hp('cone', [0.5, 0.9, 0.5], [0.1, 0.5, 0.14], '#e8dcc0', { rot: [0, 0, -0.9] }), hp('cyl', [0.12, 0.2, 0.12], [-0.2, 0.2, 0.14], '#c8a24a'), hp('cyl', [0.54, 0.05, 0.54], [0.4, 0.7, 0.14], '#c8a24a', { rot: [0, 0, -0.9] })),
  }, {
    'rim-city': (t) => ({ name: 'Rim City', crowd: 'busy', ground: { kind: 'cobble', color: '#9a948a', color2: '#7a756c', verge: '#5a6a4a' }, objects: [
      ...heavens(t, { clouds: 3 }), o('build', -30, -62, { s: 1, parts: [bp('box', [38, 18, 4], [0, 9, 0], '#8e8a82'), bp('box', [38, 1, 5], [0, 18.4, 0], '#6a665e')] }), o('build', 10, -62, { s: 1, parts: [bp('box', [38, 18, 4], [0, 9, 0], '#8e8a82'), bp('box', [38, 1, 5], [0, 18.4, 0], '#6a665e')] }), o('build', 46, -62, { s: 1, parts: [bp('box', [38, 18, 4], [0, 9, 0], '#8e8a82'), bp('box', [38, 1, 5], [0, 18.4, 0], '#6a665e')] }),
      o('house', -12, -16, { s: 1.3, color: '#b9674a' }), o('house', 12, -18, { s: 1.4, color: '#a8754a' }), o('house', -2, -26, { s: 1.2, color: '#c08a5a' }), o('tower', 0, -40, { s: 1.4 }), row('lamp', 4, [-14, 14], -5, {}), o('stall', 8, -6, { color: '#c8352f' }), o('fountain', -7, -8, { s: 0.9 }), scatter('crate', 4, [-12, 12], [-4, -7], { seed: 5 }), scatter('flag', 2, [-10, 10], [-9, -9], { color: '#5a6a7a' }) ] }),
    'rim-wall-top': (t) => ({ name: 'Wall Top', crowd: 'few', ground: { kind: 'pavement', color: '#8a867e', color2: '#6f6b64' }, objects: [
      ...heavens(t === 'day' ? 'sunset' : t, { clouds: 4 }), o('build', 0, -4.6, { s: 1, parts: [bp('box', [34, 1.2, 0.8], [0, 0.6, 0], '#6f6b64'), ...Array.from({ length: 8 }, (_, i) => bp('box', [1.6, 0.8, 0.8], [-14 + i * 4, 1.6, 0], '#6f6b64'))] }),
      row('torch', 4, [-12, 12], -4, {}), o('banner', -9, -5, { s: 1.3, color: '#5a6a7a' }), o('banner', 9, -5, { s: 1.3, color: '#5a6a7a' }), o('build', 12, -8, { s: 1, parts: [bp('cyl', [1.4, 1, 1.4], [0, 0.5, 0], '#3a3a40'), bp('cyl', [0.6, 3, 0.6], [0, 1.8, 0.8], '#2a2a30', { rot: [1.1, 0, 0] })] }),
      o('crate', -11, -7, { s: 1.2 }), scatter('crate', 3, [-13, -8], [-6, -8], { seed: 3 }), scatter('rock', 6, [-40, 40], [-30, -70], { s: 2.2, color: '#7a756c', seed: 9 }), scatter('pine', 5, [-40, 40], [-40, -70], { s: 1.6, color: '#3a4a3a', seed: 3 }), o('birds', 8, -30, { s: 1.4, y: 12 }) ] }),
    'broken-plains': (t) => ({ name: 'Broken Plains', crowd: 'none', ground: { kind: 'dirt', color: '#8a7a5a', color2: '#6f6048', verge: '#6a7a4a' }, objects: [
      ...heavens(t, { clouds: 5 }), o('build', -6, -20, { s: 1, parts: [bp('box', [5, 3, 4], [0, 1.5, 0], '#7a6a58'), bp('box', [2, 4.5, 3], [-2, 2.2, 0], '#6a5a48', { rot: [0, 0.3, 0.1] })] }),
      scatter('rock', 10, [-24, 24], [-6, -30], { s: 1.6, color: '#7a756c', seed: 4 }), scatter('tree', 6, [-30, 30], [-14, -50], { s: 1.2, color: '#4a3a2a', seed: 8 }), o('pond', 8, -9, { s: 1.1 }), scatter('grass', 10, [-14, 14], [-3, -10], { seed: 6 }),
      o('mountain', -28, -100, { s: 5, color: '#6f7480' }), o('mountain', 26, -110, { s: 6, color: '#7a8088' }), o('smoke', -4, -22, { s: 2.2 }), scatter('bush', 5, [-14, 14], [-4, -14], { s: 1, color: '#5a6a3a', seed: 2 }) ] }),
  });

// ===== 4. TIDEBORN CREW — pirate-crew sea adventure ========================================================================
const TIDEBORN = pack('tideborn-crew', 'Tideborn Crew', 'pirate-crew sea adventure',
  'Harbour towns, stormy decks, hidden coral islands and a crew chasing the horizon.', [
    hero('tide-captain', 'Tide Captain', 'swaggering captain in a long teal coat and a plum brimmed hat', { skin: '#c98f66', hair: '#1a1a2a', style: 'long', shirt: '#1f5a6a', pants: '#2a2a3a' },
      { h: 1.05, b: 1.0, outfit: 'suit', accent: '#e8c050', shoes: '#3a2418', parts: [brimHat('#5a2a4a', 1.3), cape('#1f5a6a', 1.2), belt('#5a3a22', '#e8c050'), sash('#e8c050')] }),
    hero('bosk-quartermaster', 'Quartermaster Bosk', 'huge ruddy-bearded quartermaster with a red bandana and an eyepatch', { skin: '#b87850', hair: '#8a4a22', style: 'bald', shirt: '#e8e2d0', pants: '#4a3a2a' },
      { h: 1.1, b: 1.5, outfit: 'tee', accent: '#c8352f', shoes: '#2a1f1a', parts: [beard('#8a4a22'), headband('#c8352f', true), eyepatch('#161616'), belt('#5a3a22', '#c8a24a')] }),
    hero('fenn-navigator', 'Fenn the Navigator', 'small quick navigator with copper hair, brass goggles and a chart satchel', { skin: '#f0c8a0', hair: '#e8704a', style: 'short', shirt: '#f2e6d0', pants: '#3a5a8a' },
      { h: 0.85, b: 0.85, hs: 1.15, outfit: 'tee', bottoms: 'shorts', accent: '#c8a24a', shoes: '#5a3a22', parts: [goggles('#5a3a22', '#9fe8ff'), ponytail('#e8704a', 0.6), backpack('#8a5a3a'), belt('#5a3a22', '#c8a24a')] }),
  ], {
    'sea-chart': item(-0.1, hp('cyl', [0.12, 0.62, 0.12], [-0.12, 0.34, 0.14], '#e8d8b0'), hp('box', [0.5, 0.58, 0.03], [0.14, 0.36, 0.14], '#efe0b8'), hp('box', [0.1, 0.1, 0.04], [0.14, 0.34, 0.16], '#c8352f'), hp('box', [0.34, 0.02, 0.04], [0.14, 0.5, 0.16], '#3a5a8a')),
    'tide-compass': item(0, hp('cyl', [0.46, 0.08, 0.46], [0, 0.34, 0.14], '#c8a24a', { rot: [1.5708, 0, 0] }), hp('cyl', [0.38, 0.09, 0.38], [0, 0.34, 0.15], '#f2ecd8', { rot: [1.5708, 0, 0] }), hp('prism', [0.08, 0.34, 0.04], [0, 0.34, 0.2], '#ff4d4d', { glow: true, rot: [0, 0, 0.6] })),
    'grapple-anchor': item(-0.1, hp('cyl', [0.07, 0.8, 0.07], [0, 0.45, 0.14], '#5a606a'), hp('box', [0.5, 0.07, 0.07], [0, 0.72, 0.14], '#5a606a'), hp('box', [0.4, 0.07, 0.07], [0, 0.08, 0.14], '#5a606a', { rot: [0, 0, 0.5] }), hp('sph', [0.14, 0.14, 0.14], [0, 0.9, 0.14], '#5a606a')),
  }, {
    'tideborn-port': (t) => ({ name: 'Tideborn Port', crowd: 'busy', ground: { kind: 'wood', color: '#8a6a44', color2: '#6f5535', verge: '#3a6a8a' }, objects: [
      ...heavens(t, { clouds: 4 }), o('water', 0, -34, { s: 2.4, color: '#2f8fd8' }), o('water', 0, -55, { s: 3, color: '#2a78c0' }), o('boat', -14, -22, { s: 1.6, life: 'patrol', span: 24 }), o('boat', 16, -30, { s: 1.4, life: 'patrol', span: 18 }),
      o('build', -13, -12, { s: 1, parts: facade(7, 6, '#a8754a', '#ffe9a0', t !== 'day', 3, 2) }), o('build', 13, -14, { s: 1, parts: facade(8, 7, '#8a6a52', '#ffe9a0', t !== 'day', 3, 2) }), o('stall', 3, -6, { color: '#2f7a9a' }),
      scatter('crate', 6, [-12, 12], [-4, -8], { seed: 3 }), row('lamp', 3, [-12, 12], -5, {}), o('lighthouse', 26, -44, { s: 1.2 }), o('birds', 0, -30, { s: 1.5, y: 12 }), o('flag', 8, -9, { color: '#1f5a6a' }) ] }),
    'storm-deck': (t) => ({ name: 'Storm Deck', light: 'sunset', sky: ['#10182c', '#3a4a6c'], crowd: 'none', ground: { kind: 'wood', color: '#7a5a3a', color2: '#5a4128', verge: '#1f4a6a' }, objects: [
      o('water', 0, -30, { s: 3, color: '#1f4a6a' }), o('moon', 18, -110, { s: 1.3, y: 34 }), scatter('cloud', 6, [-60, 60], [-70, -55], { s: 3, yr: [14, 26], color: '#3a4056', seed: 8 }),
      o('build', 0, -10, { s: 1, parts: [bp('cyl', [0.7, 16, 0.7], [0, 8, 0], '#5a3a22'), bp('box', [5, 4.5, 0.2], [2.8, 8, 0.5], '#e8dcc0', { rot: [0, 0, 0.04] }), bp('box', [3.4, 2.6, 0.2], [2.4, 13, 0.5], '#d8cca8')] }),
      row('fence', 6, [-13, 13], -5, { color: '#6a4a2a' }), scatter('crate', 4, [-12, 12], [-3, -8], { seed: 4 }), o('lantern', -8, -4, { s: 1.2 }), o('lantern', 8, -4, { s: 1.2 }), o('flag', 11, -9, { s: 1.2, color: '#5a2a4a' }) ] }),
    'coral-isle': (t) => ({ name: 'Coral Isle', crowd: 'none', ground: { kind: 'sand', color: '#ecd29a', color2: '#d4b874' }, objects: [
      ...heavens(t, { clouds: 3 }), o('water', 0, -30, { s: 3, color: '#3fc5d8' }), o('water', 0, -55, { s: 3, color: '#2fa5d8' }), row('palm', 4, [-14, 14], -12, { s: 1.1 }), o('chest', 4, -5, { s: 1 }), o('pyramid', -14, -22, { s: 0.8, color: '#9a9488' }),
      scatter('rock', 5, [-14, 14], [-6, -14], { s: 1.1, color: '#8a8f99', seed: 4 }), scatter('flowers', 6, [-12, 12], [-4, -10], { seed: 5, color: '#ff6aa0' }), o('boat', 18, -34, { s: 1.1, life: 'patrol', span: 20 }), o('birds', -4, -34, { s: 1.4, y: 14 }) ] }),
  });

// ===== 5. LANTERN WARDENS — guardians of the spirit crossing ==============================================================
const LANTERN = pack('lantern-wardens', 'Lantern Wardens', 'spirit-guardian fantasy',
  'Pale-coated wardens guide lost spirits across a misty bridge with their lanterns.', [
    hero('dusk-courier', 'Dusk Courier', 'young warden in a pale grey coat with a lavender scarf and a hip lantern', { skin: '#efd0b0', hair: '#9a7ad0', style: 'short', shirt: '#cfd4e0', pants: '#4a4a6a' },
      { h: 1.0, b: 0.95, outfit: 'suit', accent: '#9fd8ff', shoes: '#3a3a52', parts: [scarf('#7a5ac0', 1.1), lanternHip('#9fd8ff'), cape('#cfd4e0', 1.0), belt('#4a4a6a', '#9fd8ff')] }),
    hero('veiled-elder', 'Veiled Elder', 'tall elder warden hidden under a white veil and a layered robe', { skin: '#e0c4a4', hair: '#f4f4f8', style: 'long', shirt: '#e8e4f0', pants: '#cfcadc' },
      { h: 1.12, b: 1.05, outfit: 'robe', accent: '#b8a6e8', shoes: '#9a96b0', parts: [hood('#f4f4f8'), mantle('#cfcadc'), sash('#b8a6e8'), halo('#9fd8ff')] }),
    hero('mournful-wisp', 'Mournful Wisp', 'small glowing spirit in a hooded shroud with pale blue eyes', { skin: '#dfeaff', hair: '#bcd4ff', style: 'bald', shirt: '#cfe0ff', pants: '#cfe0ff' },
      { h: 0.8, b: 0.85, hs: 1.2, outfit: 'robe', accent: '#8fc4ff', shoes: '#cfe0ff', parts: [hood('#e4eeff'), eyesGlow('#6fb8ff', 2), flare('#9fd8ff', 3)] }),
  ], {
    'spirit-lantern': item(-0.05, hp('box', [0.3, 0.4, 0.3], [0, 0.3, 0.14], '#3a3048'), hp('sph', [0.26, 0.26, 0.26], [0, 0.3, 0.14], '#9fd8ff', { glow: true }), hp('box', [0.36, 0.06, 0.36], [0, 0.54, 0.14], '#5a4a70'), hp('cyl', [0.04, 0.24, 0.04], [0, 0.72, 0.14], '#5a4a70')),
    'binding-chime': item(-0.1, hp('cyl', [0.05, 0.9, 0.05], [0, 0.45, 0.14], '#8a7a5a'), hp('cone', [0.34, 0.3, 0.34], [0, 0.98, 0.14], '#d8c27a', { rot: [3.1416, 0, 0] }), hp('sph', [0.08, 0.08, 0.08], [0, 0.82, 0.14], '#9fd8ff', { glow: true })),
    'paper-charm': item(0, hp('box', [0.22, 0.52, 0.02], [0, 0.36, 0.14], '#f2ecd0'), hp('box', [0.12, 0.34, 0.025], [0, 0.38, 0.15], '#c8352f'), hp('sph', [0.07, 0.07, 0.04], [0, 0.66, 0.15], '#9fd8ff', { glow: true })),
  }, {
    'lantern-crossing': (t) => ({ name: 'Lantern Crossing', light: 'sunset', sky: ['#0a0a22', '#3a3a7a'], glow: '#5a6ab8', fog: '#2a2a58', crowd: 'few', ground: { kind: 'wood', color: '#6a5a4a', color2: '#4a3d30', verge: '#1f2a5a' }, objects: [
      o('moon', 12, -110, { s: 1.8, y: 36 }), scatter('star', 20, [-80, 80], [-130, -130], { yr: [20, 70], seed: 4 }), o('water', 0, -30, { s: 3, color: '#2a3a8a' }), o('bridge', 0, -20, { s: 1.6, color: '#7a5a4a' }), o('build', -16, -18, { s: 1, parts: gateArch(5, 6, '#7a2f4a', '#9fd8ff') }),
      row('lantern', 6, [-14, 14], -5, { s: 1.2 }), scatter('firefly', 18, [-16, 16], [-4, -24], { yr: [0.6, 5], seed: 23, color: '#9fd8ff' }), scatter('bush', 5, [-16, 16], [-8, -16], { s: 1, color: '#3a4a7a', seed: 3 }), o('lantern', 5, -3, { s: 1.4 }), o('smoke', -8, -16, { s: 2 }) ] }),
    'twilight-district': (t) => ({ name: 'Twilight District', light: 'sunset', crowd: 'some', ground: { kind: 'cobble', color: '#7a6a7a', color2: '#5a4a5a' }, objects: [
      ...heavens('sunset', { clouds: 4 }), o('build', -13, -13, { s: 1, parts: [...tiers(3, 4.6, '#6a4a5a', '#3a2a4a'), bp('box', [1.6, 0.3, 0.1], [0, 1.4, 2.4], '#9fd8ff', { glow: true })] }), o('build', 14, -16, { s: 1, parts: tiers(2, 4, '#7a5a6a', '#3a2a4a') }),
      row('lantern', 7, [-14, 14], -5, { s: 1.1 }), o('stall', 6, -6.5, { color: '#7a5ac0' }), o('stall', -6, -7, { color: '#9a7ad0' }), o('banner', -3, -9, { s: 1.4, color: '#cfd4e0' }), scatter('crate', 3, [-12, 12], [-4, -8], { seed: 2 }), o('smoke', 12, -16, { s: 1.8 }), scatter('leaf', 8, [-10, 10], [-4, -14], { yr: [2, 8], seed: 31, color: '#d8a0c0' }) ] }),
  });

// ===== 6. APEX STRIKER CAMP — survival-of-the-fittest football academy =====================================================
const STRIKER = pack('apex-striker', 'Apex Striker Camp', 'football talent-camp rivalry',
  'A secret training dome, a ranking board and strikers fighting for the single top spot.', [
    hero('camp-striker', 'Camp Striker', 'hungry young striker in a lime camp kit, number 9', { skin: '#e8bc94', hair: '#1a1a1a', style: 'spiky', shirt: '#a8e02a', pants: '#1a1a22', text: '9' },
      { h: 1.0, b: 0.98, outfit: 'tee', bottoms: 'shorts', accent: '#1a1a22', shoes: '#ffffff', parts: [kneePads('#1a1a22'), headband('#ffffff', false)] }),
    hero('rival-playmaker', 'Rival Playmaker', 'cool violet-kit playmaker with sharp eyes and swept silver hair', { skin: '#f0d0b0', hair: '#c8d0e0', style: 'long', shirt: '#6a3ac8', pants: '#14141c', text: '10' },
      { h: 1.08, b: 0.92, outfit: 'tee', bottoms: 'shorts', accent: '#ffffff', shoes: '#14141c', parts: [kneePads('#14141c'), bracers('#ffffff')] }),
    hero('coach-brisk', 'Coach Brisk', 'stern coach in a track jacket, mirror shades and a whistle', { skin: '#c99468', hair: '#222222', style: 'short', shirt: '#1f2a3a', pants: '#1f2a3a', acc: 'glasses' },
      { h: 1.08, b: 1.12, outfit: 'hoodie', accent: '#e8453c', shoes: '#ffffff', parts: [whistle('#e8453c'), belt('#e8453c')] }),
  ], {
    'tactics-board': item(-0.1, hp('box', [0.58, 0.44, 0.04], [0, 0.4, 0.14], '#1f6a3a'), hp('box', [0.62, 0.48, 0.03], [0, 0.4, 0.12], '#e8e2d0'), hp('sph', [0.08, 0.08, 0.05], [-0.14, 0.45, 0.17], '#e8453c'), hp('sph', [0.08, 0.08, 0.05], [0.12, 0.34, 0.17], '#3a6ad8')),
    'golden-boot': item(-0.1, hp('box', [0.3, 0.2, 0.5], [0, 0.32, 0.14], '#e8b830'), hp('box', [0.28, 0.4, 0.28], [0, 0.55, 0.14], '#e8b830'), hp('box', [0.3, 0.06, 0.52], [0, 0.2, 0.14], '#c89820')),
    'ranking-card': item(0, hp('box', [0.4, 0.55, 0.03], [0, 0.38, 0.14], '#14141c'), hp('box', [0.3, 0.14, 0.035], [0, 0.55, 0.14], '#a8e02a', { glow: true }), hp('box', [0.3, 0.05, 0.035], [0, 0.35, 0.14], '#8a90a0'), hp('box', [0.3, 0.05, 0.035], [0, 0.25, 0.14], '#8a90a0')),
  }, {
    'striker-dome': (t) => ({ name: 'Striker Dome', crowd: 'few', room: { wall: '#2a3a5a' }, ground: { kind: 'court', color: '#2f9a4a', color2: '#ffffff' }, objects: [
      o('goal', -12, -10, { s: 1.4 }), o('goal', 12, -10, { s: 1.4 }), o('neon', 0, -4.9, { text: 'RANK 1', y: 5.2, s: 1.2, color: '#a8e02a' }), o('spotlight', -9, -9, { s: 1.2 }), o('spotlight', 9, -9, { s: 1.2 }), o('spotlight', 0, -10, { s: 1.2 }),
      o('build', 0, -4.7, { s: 1, parts: [bp('box', [14, 4, 0.3], [0, 4.2, 0], '#14161f'), ...Array.from({ length: 6 }, (_, i) => bp('box', [1.8, 0.4, 0.05], [-5.5 + i * 2.2, 5.4 - (i % 3) * 0.9, 0.2], i === 0 ? '#a8e02a' : '#8a90a0', { glow: i === 0 }))] }), scatter('cone', 6, [-10, 10], [-3, -6], { s: 0.8, color: '#ff8a2a', seed: 4 }), scatter('crate', 3, [8, 13], [-4, -6], { s: 1, seed: 6 }) ] }),
    'striker-stadium': (t) => ({ name: 'Striker Stadium', light: 'night', crowd: 'packed', ground: { kind: 'grass', color: '#2f9a4a', color2: '#4cbf68', verge: '#3a3f4c' }, objects: [
      o('moon', -20, -110, { s: 1.3, y: 40 }), scatter('star', 20, [-80, 80], [-130, -130], { yr: [20, 70], seed: 4 }), o('goal', 0, -14, { s: 1.8 }), row('spotlight', 4, [-16, 16], -26, { s: 1.6 }), o('build', 0, -34, { s: 1, parts: [bp('box', [40, 6, 6], [0, 3, 0], '#4a5060'), bp('box', [40, 5, 4], [0, 8.5, -1], '#3a4050')] }), o('banner', -10, -20, { s: 1.4, color: '#a8e02a' }), o('banner', 10, -20, { s: 1.4, color: '#6a3ac8' }), scatter('cone', 4, [-8, 8], [-3, -6], { s: 0.8, color: '#ff8a2a', seed: 2 }), scatter('grass', 14, [-14, 14], [-3, -9], { seed: 6, color: '#3fbf5a' }), scatter('flowers', 6, [-12, 12], [-3, -8], { seed: 9, color: '#ffffff' }) ] }),
  });

// ===== 7. LUMINARY ACADEMY — school for young heroes with unusual gifts ====================================================
const LUMINARY = pack('luminary-academy', 'Luminary Academy', 'hero-school drama',
  'Students with unusual gifts train in a campus, a rescue-simulation dome and a cosy dorm lounge.', [
    hero('rookie-luminary', 'Rookie Luminary', 'eager first-year in a white-and-teal training suit with a glowing bracer', { skin: '#efc9a3', hair: '#24a8a0', style: 'spiky', shirt: '#f2f6f6', pants: '#1f6a78' },
      { h: 0.98, b: 0.95, outfit: 'tee', accent: '#24a8a0', shoes: '#f2f6f6', parts: [bracers('#24a8a0', true), goggles('#1f6a78', '#bff6ee'), belt('#1f6a78', '#bff6ee')] }),
    hero('veteran-beacon', 'Veteran Beacon', 'tall famous pro hero with a gold-trimmed white coat and a bright halo-star emblem', { skin: '#e8c19a', hair: '#cdd3e2', style: 'long', shirt: '#f4f1e8', pants: '#8a6a2a' },
      { h: 1.2, b: 1.3, outfit: 'suit', accent: '#e8b830', shoes: '#8a6a2a', parts: [cape('#f4f1e8', 1.5), emblem('#ffe27a', true, 'prism'), shoulderPads('#e8b830'), belt('#8a6a2a', '#ffe27a')] }),
    hero('rescue-medic', 'Rescue Medic', 'calm rescue hero in a coral-and-white suit with a respirator hood', { skin: '#d9a073', hair: '#2a1f1a', style: 'short', shirt: '#ff8a7a', pants: '#f4f1e8' },
      { h: 1.05, b: 1.0, outfit: 'hoodie', accent: '#f4f1e8', shoes: '#f4f1e8', parts: [faceMask('#f4f1e8'), backpack('#ff8a7a'), emblem('#ffffff', false, 'box'), bracers('#ff8a7a')] }),
  ], {
    'hero-license': item(0, hp('box', [0.46, 0.3, 0.03], [0, 0.34, 0.14], '#24a8a0'), hp('box', [0.34, 0.1, 0.035], [0, 0.4, 0.14], '#f2f6f6'), hp('sph', [0.1, 0.1, 0.04], [-0.14, 0.3, 0.16], '#ffe27a', { glow: true })),
    'power-gauntlet': item(-0.1, hp('box', [0.4, 0.46, 0.4], [0, 0.34, 0.14], '#3a4458'), hp('box', [0.44, 0.1, 0.44], [0, 0.6, 0.14], '#24a8a0', { glow: true }), hp('sph', [0.18, 0.18, 0.1], [0, 0.34, 0.36], '#bff6ee', { glow: true })),
    'rescue-flare': item(-0.1, hp('cyl', [0.1, 0.46, 0.1], [0, 0.23, 0.14], '#f4f1e8'), hp('cone', [0.28, 0.5, 0.28], [0, 0.7, 0.14], '#ff8a7a', { glow: true }), hp('sph', [0.14, 0.14, 0.14], [0, 0.92, 0.14], '#fff0d0', { glow: true })),
  }, {
    'luminary-campus': (t) => ({ name: 'Luminary Campus', crowd: 'some', ground: { kind: 'pavement', color: '#cfcfd6', color2: '#aeaeb8', verge: '#5ea84a' }, objects: [
      ...heavens(t, { clouds: 4 }), o('build', 0, -28, { s: 1.2, parts: [bp('box', [22, 9, 7], [0, 4.5, 0], '#e8ecf2'), bp('box', [8, 6, 6], [0, 12, 0], '#d8dde8'), ...Array.from({ length: 5 }, (_, i) => bp('box', [2, 2.2, 0.1], [-8 + i * 4, 5, 3.6], '#7fd6e8', { glow: t === 'night' })), bp('cyl', [0.3, 4, 0.3], [0, 17, 0], '#9aa4b8'), bp('sph', [1, 1, 1], [0, 19.4, 0], '#24a8a0', { glow: true })] }),
      o('fountain', 0, -9, { s: 1.1 }), scatter('tree', 8, [-20, 20], [-10, -20], { s: 1.2, seed: 3 }), row('lamp', 4, [-14, 14], -5, {}), scatter('bench', 2, [-10, 10], [-5, -6], { s: 1, seed: 2 }), o('flag', -9, -15, { color: '#24a8a0' }), o('flag', 9, -15, { color: '#24a8a0' }), scatter('flowers', 6, [-14, 14], [-4, -8], { seed: 5 }) ] }),
    'rescue-dome': (t) => ({ name: 'Rescue Simulation Dome', light: 'day', crowd: 'none', room: { wall: '#9aa8b8' }, ground: { kind: 'metal', color: '#7a8490', color2: '#5a6470' }, objects: [
      o('build', -9, -9, { s: 1, parts: [bp('box', [5, 7, 4], [0, 3.5, 0], '#8a8a92'), bp('box', [1.2, 2, 0.3], [1, 1, 2.1], '#3a3a44'), bp('box', [2, 1.2, 0.3], [-1, 4.5, 2.1], '#3a3a44')] }), o('build', 10, -10, { s: 1, parts: [bp('box', [6, 5, 4], [0, 2.5, 0], '#9a8a7a'), bp('box', [2, 1, 4], [2, 5.6, 0], '#7a6a5a', { rot: [0, 0, 0.5] })] }),
      scatter('crate', 5, [-10, 10], [-4, -8], { seed: 6, color: '#c89a5a' }), o('car', 2, -7, { s: 1.1, life: 'none', color: '#8a8f99' }), scatter('cone', 4, [-8, 8], [-3, -5], { s: 0.8, seed: 2 }), o('barrier', 6, -4.4, { s: 1 }), o('smoke', -9, -9, { s: 2 }), o('spotlight', 0, -10, { s: 1.2 }) ] }),
    'dorm-lounge': (t) => ({ name: 'Dorm Lounge', crowd: 'few', room: { wall: '#e8d8c0' }, ground: { kind: 'carpet', color: '#7a9ad0', color2: '#5a7ab0' }, objects: [
      o('sofa', -6, -6, { s: 1.2, color: '#24a8a0' }), o('sofa', 6, -6, { s: 1.2, color: '#ff8a7a' }), o('table', 0, -5, { s: 1 }), o('tv', 0, -9.6, { s: 1.4 }), o('bookshelf', -11, -4.6, { s: 1 }), o('plant', 11, -4.4, { s: 1 }), o('rug', 0, -5, { s: 1.4, color: '#f4f1e8', color2: '#24a8a0' }), o('floorlamp', 9, -5, { s: 1 }), o('window', 0, -4.9, { y: 2.6, s: 1.3 }), o('wallclock', 5, -4.9, { s: 1 }) ] }),
  });

export const ANIME_PACKS_A = [EMBER_VEIL, SKYFIST, ASHEN_RIM, TIDEBORN, LANTERN, STRIKER, LUMINARY];
