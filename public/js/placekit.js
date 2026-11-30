// Small helpers shared by the ready-made places (places.js) and the story packs' home maps (packs.js).
export const SKY = {
  day: { sky: ['#3b8fe8', '#cfe9ff'], glow: '#fff4c8' },
  sunset: { sky: ['#3e3a8c', '#ff9a5c'], glow: '#ffb070' },
  night: { sky: ['#050818', '#19224f'], glow: '#26346b' },
};
export const o = (type, x, z, extra = {}) => ({ type, x, z, ...extra });
export const row = (type, count, xr, z, extra = {}) => ({ type, count, xr, zr: [z, z], x: (xr[0] + xr[1]) / 2, z, ...extra });
export const scatter = (type, count, xr, zr, extra = {}) => ({ type, count, xr, zr, x: (xr[0] + xr[1]) / 2, z: (zr[0] + zr[1]) / 2, ...extra });

/** Sun / moon / stars / clouds for an open-air place. */
export function heavens(t, o2 = {}) {
  const cl = o2.clouds === undefined ? 4 : o2.clouds;
  if (t === 'night') return [o('moon', -14, -110, { s: 1.6, y: 36 }), scatter('star', 24, [-80, 80], [-130, -130], { yr: [20, 70], seed: 4 }), ...(cl ? [scatter('cloud', Math.min(cl, 2), [-50, 50], [-70, -55], { s: 2.4, yr: [20, 30], color: '#3a4470', seed: 8 })] : [])];
  if (t === 'sunset') return [o('sun', 16, -110, { s: 1.8, y: 14 }), ...(cl ? [scatter('cloud', cl, [-60, 60], [-75, -55], { s: 3, yr: [16, 30], color: '#ffc4a0', seed: 8 })] : [])];
  return [o('sun', 22, -110, { s: 1.5, y: 36 }), ...(cl ? [scatter('cloud', cl, [-60, 60], [-75, -55], { s: 3, yr: [18, 34], seed: 8 })] : [])];
}
export const lamps = (t, xr = [-12, 12], z = -6) => row('lamp', 3, xr, z, {});
export const night = (t) => t === 'night';
