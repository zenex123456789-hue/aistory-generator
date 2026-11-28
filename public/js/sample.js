// A ready-made story so the preview works instantly, before anything is written.
export const SAMPLE = {
  title: 'The Smallest Player',
  cast: [
    { id: 'a', name: 'Huss', skin: '#f2c9a0', hair: '#4a2f1b', hairStyle: 'short', shirt: '#3d5bd9', pants: '#2a3a9c', accessory: 'beanie', shirtText: 'HUSS' },
    { id: 'b', name: 'Mia', skin: '#d9a073', hair: '#2b1a12', hairStyle: 'long', shirt: '#e86fa4', pants: '#4b3a5c', accessory: 'none', shirtText: '' },
    { id: 'c', name: 'Coach', skin: '#8a5a3c', hair: '#1a1a1a', hairStyle: 'bald', shirt: '#e8453c', pants: '#f4f4f4', accessory: 'glasses', shirtText: '21' },
  ],
  scenes: [
    { text: 'Everyone said Huss was too small to play basketball.', setting: 'court', time: 'day', shot: 'wide', camera: 'push', chars: [{ id: 'a', emote: 'dribble', face: 'neutral', pos: 'center', move: 'none' }], props: ['ball'], crowd: false, hud: null, sfx: 'none' },
    { text: 'But every single morning, he showed up before the sun.', setting: 'street', time: 'sunset', shot: 'wide', camera: 'static', chars: [{ id: 'a', emote: 'run', face: 'smile', pos: 'center', move: 'toward' }], props: [], crowd: false, hud: { label: 'DAY 1', value: '4 km/h', progress: 0.1 }, sfx: 'whoosh' },
    { text: 'Mia watched from the fence and could not believe it.', setting: 'park', time: 'day', shot: 'closeup', camera: 'static', chars: [{ id: 'b', emote: 'think', face: 'shock', pos: 'center', move: 'none' }], props: [], crowd: false, hud: null, sfx: 'pop' },
    { text: 'Then came the big game, and the whole town showed up!', setting: 'court', time: 'day', shot: 'low', camera: 'orbit', chars: [{ id: 'a', emote: 'wave', face: 'laugh', pos: 'left', move: 'none' }, { id: 'c', emote: 'point', face: 'angry', pos: 'right', move: 'none' }], props: [], crowd: true, hud: { label: 'DAY 30', value: '38 km/h', progress: 0.8 }, sfx: 'crowd' },
    { text: 'Three seconds left. He took the shot...', setting: 'court', time: 'sunset', shot: 'closeup', camera: 'push', chars: [{ id: 'a', emote: 'dribble', face: 'shock', pos: 'center', move: 'none' }], props: ['ball'], crowd: true, hud: null, sfx: 'boom' },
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
];
