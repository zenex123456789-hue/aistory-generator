// Unit test for the reference-picture helpers (pure Node, no browser).  Run: node test/refs.test.mjs
import assert from 'node:assert/strict';
import { fitSize, frameTimes, fmtTime, framesFor, kindOf, REF_MAX, REF_MAX_SIDE, VIDEO_FRAMES, REF_TARGET_CHARS } from '../public/js/refs.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

// --- sizes
ok(JSON.stringify(fitSize(4000, 2000)) === `[${REF_MAX_SIDE},${REF_MAX_SIDE / 2}]`, 'a big landscape picture is scaled down to the longest side');
ok(JSON.stringify(fitSize(1080, 1920)) === `[${Math.round(1080 * REF_MAX_SIDE / 1920)},${REF_MAX_SIDE}]`, 'a vertical video frame keeps its shape');
ok(JSON.stringify(fitSize(300, 200)) === '[300,200]', 'a small picture is never enlarged');
ok(fitSize(0, 0).every((v) => v >= 1) && fitSize(1, 5000).every((v) => v >= 1), 'degenerate sizes stay at least 1 pixel');

// --- which moments of a video are looked at
const t4 = frameTimes(20, 4);
ok(t4.length === 4 && t4[0] > 0 && t4[0] < 2 && t4[3] > 18 && t4[3] < 20, 'four moments run from near the start to near the end');
ok(t4.every((t, i) => i === 0 || t > t4[i - 1]), 'moments are in playing order');
ok(JSON.stringify(frameTimes(10, 1)) === '[5]', 'one frame is taken from the middle');
ok(frameTimes(0.2, 4).every((t) => t >= 0 && t <= 0.2), 'a very short clip never asks for a moment past its end');
ok(frameTimes(NaN, 3).every((t) => t === 0) && frameTimes(-5, 2).every((t) => t === 0), 'an unknown or negative length gives time zero');

// --- labels
ok(fmtTime(0) === '0:00' && fmtTime(7) === '0:07' && fmtTime(65.4) === '1:05' && fmtTime(NaN) === '0:00' && fmtTime(-3) === '0:00', 'times are shown as m:ss');

// --- sharing the limited places between several files
ok(framesFor(6, 0) === VIDEO_FRAMES, 'one video with plenty of room uses the usual number of frames');
ok(framesFor(6, 2) === 4 && framesFor(5, 3) === 2 && framesFor(3, 2) === 1, 'later files always keep at least one place');
ok(framesFor(2, 5) === 0, 'no room left gives zero (the caller still takes one frame if a place is free)');
ok(REF_MAX === 6 && REF_TARGET_CHARS < 450000, 'the client limits sit inside the server limits (6 stills, 450000 characters each)');

// --- what counts as a picture or a video
ok(kindOf({ type: 'image/png', name: 'a' }) === 'image' && kindOf({ type: 'video/mp4', name: 'a' }) === 'video', 'by type');
ok(kindOf({ type: '', name: 'Photo.JPEG' }) === 'image' && kindOf({ type: '', name: 'clip.MOV' }) === 'video' && kindOf({ type: '', name: 'x.webm' }) === 'video', 'by extension when the type is missing');
ok(kindOf({ type: 'application/pdf', name: 'a.pdf' }) === '' && kindOf({ type: '', name: 'noext' }) === '' && kindOf(null) === '' && kindOf({}) === '', 'anything else is rejected');

console.log(`refs.test: ${n} checks passed`);
