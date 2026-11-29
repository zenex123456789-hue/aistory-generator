// BACKGROUND PEOPLE for custom places, so a street, plaza, beach or stadium never looks dead and empty.
// A place can say how busy it is ("crowd": none | few | some | busy | packed). When it does not, the amount is chosen from what the
// place is: a road or square gets some people, a beach or park a few, a bedroom, a desert or open space none.
// The result is plain scenery entries (walkers, joggers, kids, chatting pairs, people on benches, cheering groups) that the shared
// expandScenery() turns into instances, so the 2D and 3D renderers show the same crowd moving the same way.

export const CROWD_LEVELS = ['none', 'few', 'some', 'busy', 'packed'];
const COUNT = { none: 0, few: 5, some: 10, busy: 18, packed: 28 };
// things that tell us people live, work or gather here
const URBAN = new Set(['building', 'house', 'lamp', 'trafficlight', 'stall', 'bench', 'fountain', 'billboard', 'neon', 'bus', 'car', 'vending', 'statue', 'castle', 'tower',
  'sign', 'bridge', 'bike', 'tent', 'ferris', 'stage', 'arch', 'column', 'banner', 'palm', 'boat', 'campfire', 'table', 'lighthouse', 'goal', 'hoop', 'barn', 'windmill']);

/** The crowd level a place gets when it does not say. */
export function autoLevel(sc) {
  const k = sc.ground.kind;
  if (k === 'none' || sc.room) return 'none';   // open space has nobody; an indoor place belongs to the characters unless the AI asks for people
  let urban = 0; for (const o of sc.objects) if (URBAN.has(o.type)) urban += Math.max(1, Math.min(o.count || 1, 4));
  let lv;
  if (k === 'road' || k === 'sidewalk' || k === 'cobble' || k === 'pavement' || k === 'court') lv = 'some';
  else if (k === 'tile') lv = urban ? 'some' : 'few';
  else if (k === 'sand' || k === 'snow' || k === 'grass' || k === 'wood') lv = urban ? 'few' : 'none';
  else if (k === 'metal' || k === 'carpet') lv = 'none';
  else lv = urban >= 5 ? 'some' : urban >= 2 ? 'few' : 'none';   // plain / checker / dirt ground: a town if there are buildings and lamps
  if (sc.light === 'night' && lv !== 'none') lv = CROWD_LEVELS[Math.max(1, CROWD_LEVELS.indexOf(lv) - 1)];
  return lv;
}

const MEMO = new WeakMap();
/** Scenery entries (same shape as sanitized objects) for the place's background people. */
export function crowdEntries(sc) {
  let out = MEMO.get(sc);
  if (out) return out;
  const level = sc.crowd || autoLevel(sc), N = COUNT[level] || 0;
  out = [];
  if (N > 0) {
    let seed = 700;
    const E = (type, count, xr, zr, extra = {}) => { if (count < 1) return; out.push({ type, s: 1, x: (xr[0] + xr[1]) / 2, z: (zr[0] + zr[1]) / 2, ry: 0, count: Math.max(1, Math.min(24, count)), xr, zr, sr: [0.92, 1.08], seed: seed += 37, ...extra }); };
    const share = (f, min = 0) => Math.max(min, Math.round(N * f));
    const k = sc.ground.kind, lay = sc.room ? 'room' : k === 'sidewalk' ? 'sidewalk' : k === 'road' ? 'road' : k === 'court' ? 'court' : 'plaza';
    if (lay === 'sidewalk') {
      E('person', share(0.34, 2), [-3, 3], [-2.1, -2.9], { span: 46 }); E('person', share(0.26, 1), [-3, 3], [-12.4, -14.4], { span: 46 });
      E('stander', share(0.14, 1), [-9, 9], [-2.2, -3], {}); E('stander', share(0.1), [-9, 9], [-12.2, -14.6], {});
      E('chatters', share(0.07, N > 4 ? 1 : 0), [-9, 9], [-2.3, -3.2], {}); E('kid', share(0.06), [-7, 7], [-2.2, -3.3], {}); E('jogger', share(0.05), [-3, 3], [-2.5, -3.2], { span: 54 });
    } else if (lay === 'road') {
      E('person', share(0.34, 1), [-3, 3], [-11.4, -13.4], { span: 46 }); E('person', share(0.14), [-3, 3], [-11.6, -13.8], { span: 46 });
      E('stander', share(0.18, 1), [-9, 9], [-11.2, -14.2], {}); E('chatters', share(0.07), [-9, 9], [-11.4, -13.8], {}); E('jogger', share(0.06), [-3, 3], [-11.4, -13.6], { span: 54 });
    } else if (lay === 'court') {
      E('stander', share(0.4, 2), [-12, 12], [-13.6, -15.4], {}); E('huddle', N >= 10 ? Math.round(N / 9) : 0, [-10, 10], [-13.8, -15.2], {});
      E('chatters', share(0.08), [-12, 12], [-13.6, -15], {}); E('kid', share(0.1), [-9, 9], [-7, -11], {}); E('jogger', share(0.12, 1), [-3, 3], [-6.5, -10], { span: 50 });
    } else if (lay === 'room') {
      E('stander', share(0.4, 1), [-8, 8], [-2.6, -4.6], {}); E('chatters', share(0.16, 1), [-8, 8], [-2.8, -4.4], {}); E('person', share(0.3, 1), [-1, 1], [-2.6, -4.2], { span: 18 });
    } else {   // plaza, park, beach, snowfield, a town on plain ground
      const sit = k === 'grass' || k === 'tile' || k === 'cobble' || k === 'pavement';
      E('person', Math.round(N * 0.4 * 1.5) || 2, [-4, 4], [-2.4, -15], { span: 44 }); E('stander', share(0.22, 1), [-10, 10], [-2.6, -14], {});
      E('chatters', share(0.1, 1), [-9, 9], [-3, -13], {}); E('kid', share(0.08, 1), [-8, 8], [-3, -12], {}); E('jogger', share(0.06), [-4, 4], [-3, -9], { span: 52 });
      if (sit) E('sitter', share(0.06, 1), [-9, 9], [-4, -12], {});
      if (N >= 18) E('huddle', Math.round(N / 14), [-9, 9], [-6, -14], {});
    }
  }
  MEMO.set(sc, out);
  return out;
}
