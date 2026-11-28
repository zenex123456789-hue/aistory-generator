'use strict';
// Pure helpers for the desktop wrapper (kept free of Electron imports so they can be unit-tested with plain Node).

// The site the desktop app opens. Set at build time (app-config.json, written by the build workflow) or at run time
// with AI_STORY_STUDIO_URL. Must be https, except for localhost (handy while developing).
function normalizeAppUrl(raw) {
  if (typeof raw !== 'string') return null;
  let u;
  try { u = new URL(raw.trim()); } catch { return null; }
  const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]';
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) return null;
  if (u.username || u.password) return null;
  u.hash = '';
  return u.href;
}

function resolveAppUrl(env, fileConfig) {
  return normalizeAppUrl(env && env.AI_STORY_STUDIO_URL) || normalizeAppUrl(fileConfig && fileConfig.url) || null;
}

function sameOrigin(a, b) {
  try { return new URL(a).origin === new URL(b).origin; } catch { return false; }
}

// Only ordinary web links may be handed to the system browser. Never file:, javascript:, custom protocols, etc.
function isSafeExternal(url) {
  try { const p = new URL(url).protocol; return p === 'https:' || p === 'http:' || p === 'mailto:'; } catch { return false; }
}

// The app only needs to copy a link and go full screen. Everything else (camera, microphone, location...) is refused.
const ALLOWED_PERMISSIONS = new Set(['clipboard-sanitized-write', 'fullscreen']);
function isPermissionAllowed(permission) { return ALLOWED_PERMISSIONS.has(permission); }

module.exports = { normalizeAppUrl, resolveAppUrl, sameOrigin, isSafeExternal, isPermissionAllowed };
