// Ambient life for the built-in places (street, court, park, desert, city): clouds drifting, birds, butterflies, falling leaves,
// fireflies at night, a plane and a helicopter over the city. It is an extra, objects-only "scenery" drawn on top of the place's own
// background by both renderers, so the built-in places are never static. Indoor places (cafe, room) have none.
import { sanitizeScenery } from './design.js';

const cloud = (n, o = {}) => ({ type: 'cloud', count: n, xr: [-70, 70], zr: [-60, -95], yr: [18, 32], sr: [2.2, 3.8], seed: 5, ...o });
const birds = (n, o = {}) => ({ type: 'birds', count: n, xr: [-40, 40], zr: [-35, -60], yr: [12, 20], seed: 9, ...o });

function objectsFor(setting, time) {
  const night = time === 'night', sunset = time === 'sunset';
  const cloudCol = night ? '#39446f' : sunset ? '#ffd2b8' : undefined;
  const out = [];
  if (setting === 'cafe' || setting === 'room') return out;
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
export function ambientScenery(setting, time) {
  const key = setting + '|' + time;
  if (!CACHE.has(key)) {
    const objects = objectsFor(setting, time);
    CACHE.set(key, objects.length ? sanitizeScenery({ name: 'ambient ' + key, light: time, sky: SKY[time] || SKY.day, ground: { color: '#6fbf5a' }, objects }, null) : null);
  }
  return CACHE.get(key);
}
