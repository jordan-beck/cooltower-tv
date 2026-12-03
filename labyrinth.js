// ═══════════════════════════════════════════════════════════════
// ALLEGIANCE LABYRINTH — ENGINE
// ═══════════════════════════════════════════════════════════════
// The engine owns the shell (header, footer, pips, completion overlay,
// transitions, progress). It does not know about any specific level.
//
//   labyrinth/levels.js         — the LEVELS array (play order + per-level data)
//   labyrinth/types/<type>.js   — one renderer per level type
//   labyrinth/types/<type>.css  — that type's styles
//
// A type file registers itself with registerLevelType(). The engine loads a
// type's .js and .css the first time a level of that type is reached, so adding
// a level never requires editing this file or labyrinth.html.
//
// Contributors building levels should not need to change this file.

const STORAGE_KEY = 'ct-labyrinth-level';

let currentIndex = 0;
let levelDone    = false;
let rafId        = null;

// Elements
const arenaEl       = document.getElementById('arena');
const levelBadge    = document.getElementById('level-badge');
const footerText    = document.getElementById('footer-text');
const pipTrack      = document.getElementById('pip-track');
const overlay       = document.getElementById('complete');
const completeTitleEl = document.getElementById('complete-title');
const completeSubEl   = document.getElementById('complete-sub');
const advanceBtn      = document.getElementById('advance-btn');
const transitionEl    = document.getElementById('transition');
const headerEl        = document.getElementById('header');
const footerEl        = document.getElementById('footer');

// ── Layout ──────────────────────────────────────────────────────
function measureLayout() {
  document.documentElement.style.setProperty('--header-h', headerEl.offsetHeight + 'px');
  document.documentElement.style.setProperty('--footer-h', footerEl.offsetHeight + 'px');
}
window.addEventListener('resize', measureLayout);

// ── Audio ────────────────────────────────────────────────────────
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let actx;
function ensureAudio() { if (!actx) actx = new AudioCtx(); }

function playHitmarker() {
  if (!actx) return;
  [0, 0.06].forEach(o => {
    const osc = actx.createOscillator(), g = actx.createGain();
    osc.connect(g); g.connect(actx.destination);
    osc.type = 'square';
    osc.frequency.setValueAtTime(1800, actx.currentTime + o);
    osc.frequency.exponentialRampToValueAtTime(900, actx.currentTime + o + 0.04);
    g.gain.setValueAtTime(0.18, actx.currentTime + o);
    g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + o + 0.06);
    osc.start(actx.currentTime + o);
    osc.stop(actx.currentTime + o + 0.07);
  });
}

function playSuccess() {
  if (!actx) return;
  [[523,0],[659,0.12],[784,0.24],[1047,0.38]].forEach(([f,t]) => {
    const osc = actx.createOscillator(), g = actx.createGain();
    osc.connect(g); g.connect(actx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, actx.currentTime + t);
    g.gain.setValueAtTime(0.15, actx.currentTime + t);
    g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + t + 0.4);
    osc.start(actx.currentTime + t);
    osc.stop(actx.currentTime + t + 0.45);
  });
}

function playError() {
  if (!actx) return;
  const osc = actx.createOscillator(), g = actx.createGain();
  osc.connect(g); g.connect(actx.destination);
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(180, actx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(90, actx.currentTime + 0.18);
  g.gain.setValueAtTime(0.12, actx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + 0.22);
  osc.start(actx.currentTime);
  osc.stop(actx.currentTime + 0.25);
}

// ── Firebase oath counter ────────────────────────────────────────
const PLEDGE_DB = 'https://cooltowertv-9a0a6-default-rtdb.firebaseio.com/pledges.json';

function incrementOathCount() {
  fetch(PLEDGE_DB, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ count: { '.sv': { increment: 1 } } }),
  }).catch(() => {}); // fire and forget, fail silently
}

// ── Hitmarker ────────────────────────────────────────────────────
function spawnHitmarker(cx, cy) {
  const hm = document.createElement('div');
  hm.className = 'hm';
  ['hm-l','hm-r','hm-t','hm-b'].forEach(c => {
    const el = document.createElement('div'); el.className = c; hm.appendChild(el);
  });
  hm.style.left = cx + 'px';
  hm.style.top  = cy + 'px';
  document.body.appendChild(hm);
  setTimeout(() => hm.remove(), 500);
}

// ── Complete ─────────────────────────────────────────────────────
function showComplete(level) {
  completeTitleEl.textContent = level.completeTitle;
  completeSubEl.textContent   = level.completeSub;
  overlay.classList.add('show');
}

// ── Engine message (end of Labyrinth / missing type) ─────────────
function showArenaMessage(html) {
  arenaEl.innerHTML = `<div class="lab-message"><p>${html}</p></div>`;
}

// ═══════════════════════════════════════════════════════════════
// LEVEL TYPES — registry + on-demand loader
// ═══════════════════════════════════════════════════════════════
const LEVEL_TYPES   = {};   // type name → render(level) function
const typeLoading   = {};   // type name → Promise for its files

// Called by each labyrinth/types/<type>.js file.
// render(level) injects the level into arenaEl. It may return a cleanup
// function; the engine calls it when the level is left (remove window
// listeners, clear intervals, remove anything added outside the arena).
function registerLevelType(type, render) {
  if (LEVEL_TYPES[type]) console.warn(`[labyrinth] level type "${type}" registered twice`);
  LEVEL_TYPES[type] = render;
}

function loadFile(tag, attrs) {
  return new Promise((resolve, reject) => {
    const el = document.createElement(tag);
    Object.assign(el, attrs);
    el.onload  = resolve;
    el.onerror = () => reject(new Error(`[labyrinth] failed to load ${attrs.src || attrs.href}`));
    document.head.appendChild(el);
  });
}

function ensureLevelType(type) {
  if (LEVEL_TYPES[type]) return Promise.resolve();
  if (!typeLoading[type]) {
    const base = `labyrinth/types/${type}`;
    typeLoading[type] = Promise.all([
      loadFile('link',   { rel: 'stylesheet', href: base + '.css' }),
      loadFile('script', { src: base + '.js' }),
    ]).catch(err => {
      delete typeLoading[type]; // allow a retry on a later visit to this level
      throw err;
    });
  }
  return typeLoading[type];
}

// Warm up the next level's files so the transition doesn't wait on them
function preloadLevel(index) {
  const level = LEVELS[index];
  if (level) ensureLevelType(level.type).catch(() => {});
}

// ═══════════════════════════════════════════════════════════════
// LEVEL LIFECYCLE
// ═══════════════════════════════════════════════════════════════
let levelCleanup = null;
let loadToken    = 0;

function teardownLevel() {
  if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  if (levelCleanup) {
    try { levelCleanup(); } catch (err) { console.error('[labyrinth] cleanup failed', err); }
    levelCleanup = null;
  }
}

async function loadLevel(level) {
  teardownLevel();
  const token = ++loadToken;

  levelBadge.textContent = level.badge;
  footerText.textContent = level.footer;
  arenaEl.innerHTML = '';
  pipTrack.innerHTML = '';
  pipTrack.classList.remove('visible');
  levelDone = false;

  try {
    await ensureLevelType(level.type);
  } catch (err) {
    console.error(err);
  }
  if (token !== loadToken) return; // a newer loadLevel() call took over

  const render = LEVEL_TYPES[level.type];
  if (!render) {
    console.error(`[labyrinth] no level type "${level.type}" for level ${level.id}`);
    showArenaMessage(`Level ${level.id}`);
    return;
  }

  try {
    const cleanup = render(level);
    if (typeof cleanup === 'function') levelCleanup = cleanup;
  } catch (err) {
    console.error(`[labyrinth] level ${level.id} (${level.type}) crashed while rendering`, err);
  }

  preloadLevel(currentIndex + 1);
}

// ── Advance ──────────────────────────────────────────────────────
advanceBtn.addEventListener('click', () => {
  const next = currentIndex + 1;

  if (next >= LEVELS.length) {
    overlay.classList.remove('show');
    teardownLevel();
    showArenaMessage('The Labyrinth deepens.<br>More levels are being forged.');
    return;
  }

  transitionEl.classList.add('fade-in');

  setTimeout(async () => {
    overlay.classList.remove('show');
    currentIndex = next;
    localStorage.setItem(STORAGE_KEY, currentIndex);
    await loadLevel(LEVELS[currentIndex]);
    transitionEl.classList.remove('fade-in');
  }, 350);
});

// ═══════════════════════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════════════════════
// Measure, then wait for fonts before loading so pip track position is accurate
measureLayout();

const saved = parseInt(localStorage.getItem(STORAGE_KEY) ?? '0', 10);
currentIndex = (saved >= 0 && saved < LEVELS.length) ? saved : 0;

// Play-testing shortcut: ?level=8 jumps straight to Level 8 — but only on
// preview/dev hosts (Netlify deploy previews, localhost), never on cooltower.tv.
const IS_LIVE_SITE = /(^|\.)cooltower\.tv$/.test(location.hostname);
const jumpTo = parseInt(new URLSearchParams(location.search).get('level'), 10);
if (!IS_LIVE_SITE && jumpTo) {
  const idx = LEVELS.findIndex(l => l.id === jumpTo);
  if (idx !== -1) currentIndex = idx;
}

function init() {
  measureLayout();
  loadLevel(LEVELS[currentIndex]);
}

// document.fonts.ready ensures fonts are loaded and layout is stable
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(init);
} else {
  window.addEventListener('load', init);
}
