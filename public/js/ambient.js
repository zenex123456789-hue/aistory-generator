// Ambient life for the built-in places (street, court, cafe, park, desert, city, and the newer places in places.js): clouds drifting, birds,
// butterflies, falling leaves, fireflies at night, a plane and a helicopter over the city, and background people (walkers, joggers, kids,
// chatting pairs, people on benches) wherever a place would have them. It is an extra, objects-only "scenery" drawn on top of the place's own
// background by both renderers, so the built-in places are never static or empty. A bedroom has none.
import { sanitizeScenery } from './design.js';

const cloud = (n, o = {}) => ({ type: 'cloud', count: n, xr: [-70, 70], zr: [-60, -95], yr: [18, 32], sr: [2.2, 3.8], seed: 5, ...o });
const birds = (n, o = {}) => ({ type: 'birds', count: n, xr: [-40, 40], zr: [-35, -60], yr: [12, 20], seed: 9, ...o });

// background people for a built-in place. 3D and flat 2D frame the world differently, so each gets its own layout
const P = (type, count, xr, zr, o = {}) => ({ type, count, xr, zr, x: (xr[0] + xr[1]) / 2, z: (zr[0] + zr[1]) / 2, seed: 40 + Math.round(Math.abs(xr[0] * 3 + zr[0])), ...o });
function peopleFor(setting, mode, night) {
  const d = (n) => (night ? Math.max(1, Math.round(n * 0.55)) : n), flat = mode === '2d';
  switch (setting) {
    case 'street': return flat
      ? [P('person', d(7), [-3, 3], [-2.2, -3.4], { span: 46 }), P('stander', d(3), [-8, 8], [-3, -6]), P('chatters', 1, [-6, 6], [-3.4, -5]), P('kid', 2, [-6, 6], [-3, -6]), P('jogger', 1, [-3, 3], [-2.6, -3.2], { span: 56 })]
      : [P('person', d(5), [-5.6, -4.0], [-21, -19], { axis: 'z', span: 36 }), P('person', d(5), [4.0, 5.6], [-21, -19], { axis: 'z', span: 36 }), P('stander', 2, [-5.6, -4.1], [-5, -16]), P('stander', 2, [4.1, 5.6], [-8, -18]),
        P('chatters', 1, [-5.2, -4.4], [-9, -10]), P('chatters', 1, [4.4, 5.2], [-13, -14]), P('kid', 2, [4.2, 5.6], [-5, -9]), P('jogger', 1, [-5.4, -4.4], [-21, -19], { axis: 'z', span: 40 }), P('dog', 1, [4.6, 5.2], [-20, -19], { axis: 'z', span: 30 })];
    case 'city': return flat
      ? [P('person', d(9), [-3, 3], [-2.2, -3.6], { span: 46 }), P('stander', d(4), [-8, 8], [-3, -6]), P('chatters', 2, [-6, 6], [-3.4, -5.4]), P('kid', 1, [-6, 6], [-3, -6]), P('jogger', 1, [-3, 3], [-2.6, -3.2], { span: 56 })]
      : [P('person', d(7), [-7.4, -5.4], [-24, -22], { axis: 'z', span: 40 }), P('person', d(7), [5.4, 7.4], [-24, -22], { axis: 'z', span: 40 }), P('stander', 3, [-7.4, -5.4], [-4, -18]), P('stander', 3, [5.4, 7.4], [-6, -20]),
        P('chatters', 2, [-7, -5.6], [-8, -16]), P('chatters', 1, [5.6, 7], [-10, -12]), P('jogger', 1, [5.6, 7], [-24, -22], { axis: 'z', span: 44 })];
    case 'court': return [P('stander', d(5), [-12, 12], [-14.2, -15.2]), P('huddle', 2, [-9, 9], [-14, -15.2]), P('jogger', 2, [-2, 2], [-8, -10], { span: 24 }), P('kid', 1, [-6, 6], [-7, -9])];
    case 'cafe': return [P('person', d(4), [-3, 3], [-1.7, -2.4], { span: 30 }), P('stander', 2, [3, 4.5], [-2, -2.4]), P('chatters', 1, [8, 10], [-2.2, -2.8]), P('sitter', 1, [-10, -9], [-2.6, -2.8], { life: 'none' }), P('kid', 1, [-8, 8], [-2.2, -3])];
    case 'park': return flat
      ? [P('person', d(5), [-3, 3], [-2.4, -4.5], { span: 44 }), P('stander', 2, [-8, 8], [-4, -9]), P('chatters', 1, [-7, 7], [-4, -8]), P('kid', 2, [-6, 6], [-3.5, -8]), P('jogger', 1, [-3, 3], [-3, -4], { span: 54 }), P('dog', 1, [-4, 4], [-3.4, -4.2], { span: 30 })]
      : [P('person', d(5), [-1.2, 1.2], [-19, -17], { axis: 'z', span: 32 }), P('jogger', 1, [-1.2, 1.2], [-20, -18], { axis: 'z', span: 40 }), P('dog', 1, [-0.8, 0.8], [-18, -16], { axis: 'z', span: 26 }),
        P('stander', 3, [-12, 12], [-6, -16]), P('chatters', 2, [-10, 10], [-6, -14]), P('kid', 2, [-9, 9], [-5, -12]), P('sitter', 1, [8, 10], [-8, -9], { life: 'none' })];
    default: return [];
  }
}

function objectsFor(setting, time, mode, part) {
  const night = time === 'night', sunset = time === 'sunset';
  const cloudCol = night ? '#39446f' : sunset ? '#ffd2b8' : undefined;
  const out = [];
  if (setting === 'room') return out;
  if (part === 'people') return peopleFor(setting, mode, night);
  if (setting === 'cafe') return part === 'sky' ? out : peopleFor('cafe', mode, night);
  if (part !== 'sky') out.push(...peopleFor(setting, mode, night));
  out.push(cloud(setting === 'desert' || night ? 2 : 4, cloudCol ? { color: cloudCol } : {}));
  if (!night && setting !== 'city') out.push(birds(setting === 'desert' ? 1 : 2));
  switch (setting) {
    case 'park':
      if (night) out.push({ type: 'firefly', count: 14, xr: [-9, 9], zr: [-2, -14], yr: [0.6, 3.4], seed: 3 });
      else { out.push({ type: 'butterfly', count: 5, xr: [-8, 8], zr: [-3, -12], yr: [1, 3.2], seed: 2 }); out.push({ type: 'leaf', count: 9, xr: [-9, 9], zr: [-2, -12], yr: [2, 8], seed: 4 }); }
      break;
    case 'street':
      if (night) out.push({ type: 'firefly', count: 6, xr: [-8, 8], zr: [-3, -10], yr: [1, 3], seed: 6, color: '#ffe9a0' });
      else out.push({ type: 'leaf', count: 6, xr: [-9, 9], zr: [-2, -10], yr: [2, 7], seed: 8 });
      break;
    case 'city':
      out.push({ type: 'plane', speed: 0.8 }); out.push({ type: 'helicopter', x: -20, z: -45 }); if (!night) out.push(birds(1, { yr: [14, 22] }));
      break;
    default: break;
  }
  return out;
}

const SKY = { day: ['#3b8be0', '#cfeaff'], sunset: ['#d79a7b', '#f8dfb8'], night: ['#0b1030', '#2d386a'] };   // only used to haze far objects
const CACHE = new Map();
/** The ambient-life scenery for a built-in place (a sanitized scenery that holds only objects), or null when there is none. */
/** part: 'all' (3D draws everything in one go), or 'sky' (clouds, birds...) / 'people' for the flat 2D look, which paints the people after the ground. */
export function ambientScenery(setting, time, mode = '3d', part = 'all') {
  const key = setting + '|' + time + '|' + mode + '|' + part;
  if (!CACHE.has(key)) {
    const objects = objectsFor(setting, time, mode, part);
    CACHE.set(key, objects.length ? sanitizeScenery({ name: 'ambient ' + key, light: time, sky: SKY[time] || SKY.day, ground: { color: '#6fbf5a' }, crowd: 'none', objects }, null) : null);
  }
  return CACHE.get(key);
}
