// Character types ("body") and their three looks ("skin"), plus the prompt rules that pick a type.  Pure: no DOM, unit-tested in Node.
//
//   normal  - everything that does not ask for a body style.  2D: the classic silhouette style, the cartoon style, the comic style.
//             3D: smooth rounded toy-like people (like the city / news-report videos): toy, city, cel-shaded.
//   blocky  - "roblox", "blocky", "minecraft"...  The boxy figure, in 2D as well as 3D: blocks, voxel, brick.
//   stick   - "stickman", "stick figure"...  Line figures in 2D and 3D: ink, neon, marker.
export const BODIES = ['normal', 'blocky', 'stick'];
export const LIGHTS = ['auto', 'day', 'sunset', 'night'];

export const BODY_LABEL = { normal: 'Normal', blocky: 'Blocky', stick: 'Stickman' };
export const SKINS = {
  normal: {
    '2d': [
      { name: 'Classic', hint: 'The original flat look: dark-faced characters with a soft rim light and layered scenery.' },
      { name: 'Cartoon', hint: 'Cartoon people with big expressive faces, hands and bright colours. Great for explainers and "what if" stories.' },
      { name: 'Comic', hint: 'Cartoon people with bold ink outlines, like a comic strip.' },
    ],
    '3d': [
      { name: 'Toy', hint: 'Smooth, rounded, glossy toy-like people with big heads and bright colours, in a clean city or room.' },
      { name: 'City', hint: 'Smooth people in a softer, hazier, more realistic game-engine look: muted colours, long soft shadows.' },
      { name: 'Cel', hint: 'Smooth people with bold black outlines and flat cartoon shading.' },
    ],
  },
  blocky: {
    '2d': [
      { name: 'Blocks', hint: 'Roblox-style blocky people: boxy head, body, arms and legs.' },
      { name: 'Voxel', hint: 'Minecraft-style: pixelated skin and clothes, hard square edges.' },
      { name: 'Brick', hint: 'Glossy plastic toy-brick people with studs.' },
    ],
    '3d': [
      { name: 'Blocks', hint: 'Roblox-style blocky people in a low-poly world.' },
      { name: 'Voxel', hint: 'Minecraft-style: pixelated skin and clothes, hard square shading.' },
      { name: 'Brick', hint: 'Glossy plastic toy-brick people with studs.' },
    ],
  },
  stick: {
    '2d': [
      { name: 'Ink', hint: 'Black stick figures drawn with ink on pale paper.' },
      { name: 'Neon', hint: 'Glowing neon stick figures on a dark background.' },
      { name: 'Marker', hint: 'Thick coloured marker stick figures on bright flat colour.' },
    ],
    '3d': [
      { name: 'Ink', hint: 'Black stick figures in a pale, sketch-like 3D world.' },
      { name: 'Neon', hint: 'Glowing neon stick figures in a dark 3D world.' },
      { name: 'Marker', hint: 'Thick coloured stick figures in a bright 3D world.' },
    ],
  },
};

// -------------------------------------------------------------------------------------------------- prompt rules
// "if they say roblox / blocky / minecrafty, they want the blocky body; stickman -> stickman; otherwise normal"
const BLOCKY = /\b(roblox\w*|bloxburg|brookhaven|blocky|blockier|block[- ]?(?:style|people|characters?|figures?|guys?|men|man|world)|minecraft\w*|mine[- ]craft\w*|voxel\w*|lego\w*|r6|r15)\b/ig;
const STICK = /\b(stick[- ]?(?:man|men|figures?|people|person|guys?|girls?|characters?|animations?|style|dude|dudes)|stickfigures?|stickmen|stickmans?)\b/ig;
const NEG = /\b(?:not|no|non|without|never|avoid|instead of|rather than|don'?t|do not)\b[\w\s,'-]{0,14}$/i;

function firstHit(re, text) {
  re.lastIndex = 0; let m;
  while ((m = re.exec(text))) {
    const before = text.slice(Math.max(0, m.index - 24), m.index).split(/\b(?:but|and|then|so|yet|just|instead)\b|[.;!?]/i).pop();   // a negation ends at "but", "and", a full stop...
    if (!NEG.test(before)) return m.index;     // "not blocky", "no stickman" do not count
  }
  return -1;
}

/** Which body does this prompt ask for?  'blocky' | 'stick' | 'normal'.  If it names both, whichever is mentioned first wins. */
export function detectBody(text) {
  const s = typeof text === 'string' ? text.slice(0, 4000) : '';
  if (!s) return 'normal';
  const b = firstHit(BLOCKY, s), k = firstHit(STICK, s);
  if (b < 0 && k < 0) return 'normal';
  if (b < 0) return 'stick';
  if (k < 0) return 'blocky';
  return b <= k ? 'blocky' : 'stick';
}

/** Like detectBody, but null when the text names no body (used for follow-up messages: "make it a stickman"). */
export function bodyAsked(text) {
  const s = typeof text === 'string' ? text.slice(0, 2000) : '';
  const b = firstHit(BLOCKY, s), k = firstHit(STICK, s);
  if (b < 0 && k < 0) {
    return /\b(normal|regular|realistic|smooth|toy)\s+(?:people|characters?|style|look|bodies|body)\b/i.test(s) ? 'normal' : null;
  }
  return detectBody(s);
}

// -------------------------------------------------------------------------------------------------- settings -> style
const int = (v, a, b, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };

/** What the user picked: { mode: '3d'|'2d', body: 'auto'|BODIES, skin: 0..2, light: LIGHTS }; anything else is repaired. */
export function cleanChoice(c) {
  c = c && typeof c === 'object' ? c : {};
  return {
    mode: c.mode === '2d' ? '2d' : '3d',
    body: c.body === 'auto' || BODIES.includes(c.body) ? c.body : 'auto',
    skin: int(c.skin, 0, 2, 0),
    light: LIGHTS.includes(c.light) ? c.light : 'auto',
  };
}

/** The old single "design" ids ("3d-auto", "2d-night", "toon-sunset"...) as a choice, so saved settings keep working. */
export function choiceFromLegacy(id) {
  const m = /^(3d|2d|toon)-(day|sunset|night|auto)$/.exec(String(id || ''));
  if (!m) return null;
  return cleanChoice({ mode: m[1] === '3d' ? '3d' : '2d', body: 'auto', skin: m[1] === 'toon' ? 1 : 0, light: m[2] });
}

/** The saved app settings as a choice: the new fields if they are there, else the old single "design" id, else the defaults. */
export function choiceFromSettings(saved) {
  const s = saved && typeof saved === 'object' ? saved : {};
  if (s.dim || s.body || s.light || s.skin !== undefined) return cleanChoice({ mode: s.dim, body: s.body, skin: s.skin, light: s.light });
  return choiceFromLegacy(s.styleId) || cleanChoice({});
}

/**
 * The style object the renderers get:  { mode, look, body, skin, char, label, hint }
 *   look  - the lighting ('auto' = each scene's own time of day)
 *   body  - the type that is actually drawn (the user's pick, or what the prompt asked for when the pick is 'auto')
 *   skin  - 0..2, which of the three looks of that type
 *   char  - what the renderers switch on: 'cartoon' | 'smooth' | 'blocky' | 'stick' | undefined (the classic 2D figure)
 */
export function resolveStyle(choice, detected) {
  const c = cleanChoice(choice);
  const body = c.body === 'auto' ? (BODIES.includes(detected) ? detected : 'normal') : c.body;
  const sk = SKINS[body][c.mode][c.skin];
  const char = body === 'blocky' ? 'blocky' : body === 'stick' ? 'stick' : (c.mode === '3d' ? 'smooth' : c.skin >= 1 ? 'cartoon' : undefined);
  return { id: `${c.mode}-${body}-${c.skin}-${c.light}`, mode: c.mode, look: c.light, body, skin: c.skin, char, label: `${BODY_LABEL[body]} · ${sk.name}`, hint: sk.hint };
}
