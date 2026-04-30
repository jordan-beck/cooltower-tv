// ═══════════════════════════════════════════════════════════════
// LEVELS
// ═══════════════════════════════════════════════════════════════
const LEVELS = [
  {
    id: 1,
    type: 'moving-button',
    badge: 'Level I',
    footer: 'Swear Your Oath',
    completeTitle: 'Oath Sworn',
    completeSub: 'Your allegiance has been recorded.',
    buttonLabel: 'Pledge Your Oath',
    hitsRequired: 5,
    speed: 1.3,
  },
  {
    id: 2,
    type: 'type-answer',
    badge: 'Level II',
    footer: 'Swear Your Oath',
    completeTitle: 'It Is Written',
    completeSub: 'Your affirmation has been received.',
    directive: 'Accept Jesus Christ as Lord and Savior',
    answer: 'christ is king',
    placeholder: 'type your affirmation',
    hintAfter: 3,
    hint: 'Hint: Christ is King',
  },
  {
    id: 3,
    type: 'free-gift',
    badge: 'Level III',
    footer: 'Swear Your Oath',
    completeTitle: 'Reward Claimed',
    completeSub: 'The Tower provides.',
    headline: 'Great job!',
    subline: "Thanks for your Oaths. You've earned a reward!",
    buttonLabel: 'Claim Reward (Swear Oath)',
    images: [
      'assets/rewards/reward-1.jpg',
      'assets/rewards/reward-2.jpg',
      'assets/rewards/reward-3.jpg',
      'assets/rewards/reward-4.jpg',
      'assets/rewards/reward-5.jpg',
    ],
  },
  {
    id: 4,
    type: 'reverse-tetris',
    badge: 'Level IV',
    footer: 'Fill The Tower',
    completeTitle: 'The Tower Rises',
    completeSub: 'Adjacenticity achieved.',
  },
  {
    id: 5,
    type: 'vending-machine',
    badge: 'Level V',
    footer: 'Swear Your Oath',
    completeTitle: 'Oath Sworn',
    completeSub: 'ベッパーが選ばれました。',
  },
  {
    id: 6,
    type: 'friends-prayer',
    badge: 'Level VI',
    footer: 'Got time for a quick Friends Prayer?',
    completeTitle: 'Okay Bye-Bye',
    completeSub: 'Cool Tower prayer received.',
    lines: [
      'Sweet friend',
      'We pray that nothing terrible will happen to each other',
      'For now or for eternity',
      'I love you',
      'But not as a man loves a woman',
      'But as a dear man friend',
      'All the best',
      'Amen',
    ],
  },
  {
    id: 7,
    type: 'moving-button',
    badge: 'Level VII',
    footer: 'Swear Your Oath',
    completeTitle: 'Oath Sworn',
    completeSub: 'Your allegiance has been recorded.',
    buttonLabel: 'Pledge Your Oath',
    hitsRequired: 7,
    speed: 2.0,
  },
];

// ═══════════════════════════════════════════════════════════════
// ENGINE
// ═══════════════════════════════════════════════════════════════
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

// ── Advance ──────────────────────────────────────────────────────
advanceBtn.addEventListener('click', () => {
  const next = currentIndex + 1;

  if (next >= LEVELS.length) {
    overlay.classList.remove('show');
    arenaEl.innerHTML = `
      <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:2rem;">
        <p style="font-family:'Cinzel',serif;font-size:clamp(0.7rem,2vw,0.9rem);letter-spacing:0.2em;color:var(--parchment-dim);text-align:center;line-height:2;">
          The Labyrinth deepens.<br>More levels are being forged.
        </p>
      </div>`;
    return;
  }

  transitionEl.classList.add('fade-in');

  setTimeout(() => {
    overlay.classList.remove('show');
    levelDone = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    currentIndex = next;
    localStorage.setItem(STORAGE_KEY, currentIndex);
    loadLevel(LEVELS[currentIndex]);
    transitionEl.classList.remove('fade-in');
  }, 350);
});

// ── Load level ───────────────────────────────────────────────────
function loadLevel(level) {
  levelBadge.textContent = level.badge;
  footerText.textContent = level.footer;
  arenaEl.innerHTML = '';
  pipTrack.innerHTML = '';
  pipTrack.classList.remove('visible');
  levelDone = false;

  if (rafId) { cancelAnimationFrame(rafId); rafId = null; }

  switch (level.type) {
    case 'moving-button': renderMovingButton(level); break;
    case 'type-answer':   renderTypeAnswer(level);   break;
    case 'free-gift':     renderFreeGift(level);     break;
    case 'reverse-tetris':   renderReverseTetris(level);   break;
    case 'vending-machine':  renderVendingMachine(level);  break;
    case 'friends-prayer':   renderFriendsPrayer(level);   break;
    default:
      arenaEl.innerHTML = `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;"><p style="font-family:'Cinzel',serif;letter-spacing:0.2em;color:var(--parchment-dim);">Level ${level.id}</p></div>`;
  }
}

// ═══════════════════════════════════════════════════════════════
// RENDERERS
// ═══════════════════════════════════════════════════════════════

// ── moving-button ─────────────────────────────────────────────
function renderMovingButton(level) {
  // Build pips dynamically based on hitsRequired
  for (let i = 0; i < level.hitsRequired; i++) {
    const pip = document.createElement('div');
    pip.className = 'pip';
    pipTrack.appendChild(pip);
  }
  pipTrack.classList.add('visible');
  const pips = pipTrack.querySelectorAll('.pip');

  const btn = document.createElement('button');
  btn.className   = 'ct-btn';
  btn.textContent = level.buttonLabel;
  btn.style.cssText = 'position:absolute;cursor:crosshair;will-change:left,top;';
  arenaEl.appendChild(btn);

  let x, y, dx, dy, btnW, btnH, arenaW, arenaH, hits = 0;

  function init() {
    btnW = btn.offsetWidth; btnH = btn.offsetHeight;
    arenaW = arenaEl.offsetWidth; arenaH = arenaEl.offsetHeight;
    x = arenaW / 2 - btnW / 2;
    y = arenaH / 2 - btnH / 2;
    dx = level.speed * (Math.random() < 0.5 ? 1 : -1);
    dy = level.speed * (Math.random() < 0.5 ? 1 : -1);
  }

  function bounce() {
    if (levelDone) return;
    x += dx; y += dy;
    if (x <= 0)              { x = 0;              dx =  Math.abs(dx); }
    if (x >= arenaW - btnW)  { x = arenaW - btnW;  dx = -Math.abs(dx); }
    if (y <= 0)              { y = 0;              dy =  Math.abs(dy); }
    if (y >= arenaH - btnH)  { y = arenaH - btnH;  dy = -Math.abs(dy); }
    btn.style.left = x + 'px';
    btn.style.top  = y + 'px';
    rafId = requestAnimationFrame(bounce);
  }

  function updateGlow(h) {
    const t = Math.min(h / level.hitsRequired, 1);
    const spread = Math.round(t * 22);
    btn.style.borderColor = `rgb(${Math.round(138+(232-138)*t)},${Math.round(80+(160-80)*t)},${Math.round(16+(48-16)*t)})`;
    btn.style.color       = `rgb(${Math.round(122+(200-122)*t)},${Math.round(104+(184-104)*t)},${Math.round(64+(136-64)*t)})`;
    btn.style.boxShadow   = `0 0 ${spread}px rgba(200,122,24,${t*0.5}),inset 0 0 ${Math.round(spread*0.5)}px rgba(200,122,24,${t*0.25})`;
  }

  function registerHit(cx, cy) {
    if (levelDone) return;
    ensureAudio();
    hits++;
    playHitmarker();
    spawnHitmarker(cx, cy);
    incrementOathCount();
    updateGlow(hits);
    if (hits <= level.hitsRequired) pips[hits-1].classList.add('lit');
    if (hits >= level.hitsRequired) {
      levelDone = true;
      cancelAnimationFrame(rafId);
      setTimeout(() => showComplete(level), 400);
    }
  }

  btn.addEventListener('click', e => registerHit(e.clientX, e.clientY));
  btn.addEventListener('touchend', e => {
    e.preventDefault();
    const t = e.changedTouches[0];
    registerHit(t.clientX, t.clientY);
  }, { passive: false });

  const onResize = () => {
    arenaW = arenaEl.offsetWidth; arenaH = arenaEl.offsetHeight;
    btnW = btn.offsetWidth; btnH = btn.offsetHeight;
    x = Math.min(x, arenaW - btnW);
    y = Math.min(y, arenaH - btnH);
  };
  window.addEventListener('resize', onResize);

  init();
  rafId = requestAnimationFrame(bounce);
}

// ── type-answer ───────────────────────────────────────────────
function renderTypeAnswer(level) {
  const card = document.createElement('div');
  card.className = 'l2-card';
  card.innerHTML = `
    <div class="l2-inner">
      <p class="l2-directive">${level.directive}</p>
      <div class="l2-input-wrap">
        <input class="l2-input" type="text"
          autocomplete="off" autocorrect="off"
          autocapitalize="off" spellcheck="false"
          placeholder="${level.placeholder}" />
        <span class="l2-hint"></span>
      </div>
      <button class="ct-btn l2-submit">Submit</button>
    </div>`;
  arenaEl.appendChild(card);

  const input  = card.querySelector('.l2-input');
  const submit = card.querySelector('.l2-submit');
  const hint   = card.querySelector('.l2-hint');
  let tries = 0;

  input.addEventListener('mousedown',  e => e.stopPropagation());
  input.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });

  function attempt() {
    if (levelDone) return;
    ensureAudio();
    if (input.value.trim().toLowerCase() === level.answer) {
      levelDone = true;
      input.classList.add('correct');
      input.disabled = true; submit.disabled = true;
      incrementOathCount();
      playSuccess();
      setTimeout(() => showComplete(level), 600);
    } else {
      tries++;
      input.classList.remove('error');
      void input.offsetWidth;
      input.classList.add('error');
      playError();
      setTimeout(() => input.classList.remove('error'), 400);
      if (tries >= level.hintAfter) {
        hint.textContent = level.hint;
        hint.classList.add('visible');
      }
      input.select();
    }
  }

  submit.addEventListener('click', attempt);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') attempt(); });
  setTimeout(() => input.focus(), 100);
}

// ── free-gift ─────────────────────────────────────────────────
function renderFreeGift(level) {
  const card = document.createElement('div');
  card.className = 'l3-card';
  card.innerHTML = `
    <div class="l3-inner">
      <img class="l3-reward-img" id="l3-img" alt="Your reward" />
      <h2 class="l3-headline">${level.headline}</h2>
      <p class="l3-subline">${level.subline}</p>
      <button class="ct-btn l3-claim">${level.buttonLabel}</button>
    </div>`;
  arenaEl.appendChild(card);

  const img      = card.querySelector('#l3-img');
  const claimBtn = card.querySelector('.l3-claim');

  // Continue button — hidden until image reveals
  const continueBtn = document.createElement('button');
  continueBtn.className = 'ct-btn l3-continue';
  continueBtn.textContent = 'Continue';
  continueBtn.style.cssText = 'opacity:0;transition:opacity 0.6s ease;margin-top:0.5rem;';
  card.querySelector('.l3-inner').appendChild(continueBtn);

  continueBtn.addEventListener('click', () => {
    if (!levelDone) return;
    showComplete(level);
  });

  claimBtn.addEventListener('click', () => {
    if (levelDone) return;
    ensureAudio();
    incrementOathCount();
    const src = level.images[Math.floor(Math.random() * level.images.length)];
    img.src = src;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        img.classList.add('revealed');
      });
    });
    claimBtn.style.display = 'none';
    levelDone = true;
    // Fade in continue button after image has revealed
    setTimeout(() => { continueBtn.style.opacity = '1'; }, 700);
  });
}

// ── reverse-tetris ────────────────────────────────────────────
function renderReverseTetris(level) {
  const COLS       = 8;
  const ROWS       = 16;
  const FALL_SPEED = 500; // ms per row drop

  const card = document.createElement('div');
  card.className = 'l4-card';
  card.innerHTML = `
    <div class="l4-inner">
      <canvas id="l4-canvas"></canvas>
      <div class="l4-controls">
        <button class="ct-btn l4-left">&#8592;</button>
        <button class="ct-btn l4-rotate">&#8635;</button>
        <button class="ct-btn l4-right">&#8594;</button>
      </div>
    </div>`;
  arenaEl.appendChild(card);

  const canvas     = card.querySelector('#l4-canvas');
  const ctx        = canvas.getContext('2d');
  const leftBtn    = card.querySelector('.l4-left');
  const rightBtn   = card.querySelector('.l4-right');
  const rotateBtn  = card.querySelector('.l4-rotate');

  // Size canvas to fit arena
  const arenaH = arenaEl.offsetHeight;
  const arenaW = arenaEl.offsetWidth;
  const cellH  = Math.floor(Math.min(arenaH * 0.78, 480) / ROWS);
  const cellW  = Math.floor(Math.min(arenaW * 0.5, 240) / COLS);
  canvas.width  = cellW * COLS;
  canvas.height = cellH * ROWS;

  // Board — 0 = empty, 1 = filled
  const board = Array.from({ length: ROWS }, () => new Array(COLS).fill(0));

  // Current falling piece — rotated=false: 1 wide × 2 tall, rotated=true: 2 wide × 1 tall
  let piece    = null;
  let fallTimer = null;
  let gameOver  = false;

  function pieceW() { return piece.rotated ? 2 : 1; }
  function pieceH() { return piece.rotated ? 1 : 2; }

  const TORCH     = '#c87a18';
  const TORCH_DIM = '#8a5010';
  const STONE     = '#1a1714';
  const BORDER    = 'rgba(200,122,24,0.2)';

  function spawnPiece() {
    const w = 1; // default portrait
    const col = Math.floor(Math.random() * (COLS - w + 1));
    piece = { col, row: -2, rotated: false };
  }

  function drawBoard() {
    ctx.fillStyle = STONE;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Grid lines
    ctx.strokeStyle = 'rgba(200,122,24,0.06)';
    ctx.lineWidth = 0.5;
    for (let r = 0; r <= ROWS; r++) {
      ctx.beginPath(); ctx.moveTo(0, r * cellH); ctx.lineTo(canvas.width, r * cellH); ctx.stroke();
    }
    for (let c = 0; c <= COLS; c++) {
      ctx.beginPath(); ctx.moveTo(c * cellW, 0); ctx.lineTo(c * cellW, canvas.height); ctx.stroke();
    }

    // Placed blocks
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (board[r][c]) {
          ctx.fillStyle = TORCH_DIM;
          ctx.fillRect(c * cellW + 1, r * cellH + 1, cellW - 2, cellH - 2);
          ctx.strokeStyle = TORCH; ctx.lineWidth = 1;
          ctx.strokeRect(c * cellW + 1, r * cellH + 1, cellW - 2, cellH - 2);
        }
      }
    }

    // Falling piece
    if (piece) {
      const pw = pieceW(), ph = pieceH();
      for (let r = 0; r < ph; r++) {
        for (let c = 0; c < pw; c++) {
          const pr = piece.row + r;
          if (pr < 0) continue;
          ctx.fillStyle = TORCH;
          ctx.fillRect((piece.col + c) * cellW + 1, pr * cellH + 1, cellW - 2, cellH - 2);
          ctx.strokeStyle = '#e8a030'; ctx.lineWidth = 1;
          ctx.strokeRect((piece.col + c) * cellW + 1, pr * cellH + 1, cellW - 2, cellH - 2);
        }
      }
    }

    // Border
    ctx.strokeStyle = BORDER; ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, canvas.width, canvas.height);
  }

  function collides(col, row, rotated) {
    const pw = rotated ? 2 : 1;
    const ph = rotated ? 1 : 2;
    for (let r = 0; r < ph; r++) {
      for (let c = 0; c < pw; c++) {
        const pr = row + r;
        const pc = col + c;
        if (pr >= ROWS) return true;
        if (pc < 0 || pc >= COLS) return true;
        if (pr >= 0 && board[pr][pc]) return true;
      }
    }
    return false;
  }

  function lockPiece() {
    const pw = pieceW(), ph = pieceH();
    for (let r = 0; r < ph; r++) {
      for (let c = 0; c < pw; c++) {
        const pr = piece.row + r;
        const pc = piece.col + c;
        if (pr >= 0 && pr < ROWS && pc >= 0 && pc < COLS) board[pr][pc] = 1;
      }
    }
    // Check topped out
    if (board[0].some(c => c === 1)) {
      gameOver = true;
      clearInterval(fallTimer);
      drawBoard();
      showWin();
      return;
    }
    spawnPiece();
  }

  function stepDown() {
    if (gameOver) return;
    const nextRow = piece.row + 1;
    if (collides(piece.col, nextRow, piece.rotated)) {
      lockPiece();
    } else {
      piece.row = nextRow;
    }
    drawBoard();
  }

  function moveLeft() {
    if (gameOver || !piece) return;
    if (!collides(piece.col - 1, piece.row, piece.rotated)) {
      piece.col--;
      drawBoard();
    }
  }

  function moveRight() {
    if (gameOver || !piece) return;
    if (!collides(piece.col + 1, piece.row, piece.rotated)) {
      piece.col++;
      drawBoard();
    }
  }

  function rotatePiece() {
    if (gameOver || !piece) return;
    const newRotated = !piece.rotated;
    // Clamp col so rotated piece doesn't go out of bounds
    const newW = newRotated ? 2 : 1;
    const clampedCol = Math.min(piece.col, COLS - newW);
    if (!collides(clampedCol, piece.row, newRotated)) {
      piece.rotated = newRotated;
      piece.col = clampedCol;
      drawBoard();
    }
  }

  function showWin() {
    levelDone = true;
    incrementOathCount();
    // Fade in continue button
    const continueBtn = document.createElement('button');
    continueBtn.className = 'ct-btn';
    continueBtn.textContent = 'Continue';
    continueBtn.style.cssText = 'opacity:0;transition:opacity 0.6s ease;margin-top:0.75rem;';
    card.querySelector('.l4-inner').appendChild(continueBtn);
    setTimeout(() => { continueBtn.style.opacity = '1'; }, 400);
    continueBtn.addEventListener('click', () => showComplete(level));
  }

  // Controls
  leftBtn.addEventListener('click', moveLeft);
  rightBtn.addEventListener('click', moveRight);
  rotateBtn.addEventListener('click', rotatePiece);
  leftBtn.addEventListener('touchstart',   e => { e.preventDefault(); moveLeft(); },    { passive: false });
  rightBtn.addEventListener('touchstart',  e => { e.preventDefault(); moveRight(); },   { passive: false });
  rotateBtn.addEventListener('touchstart', e => { e.preventDefault(); rotatePiece(); }, { passive: false });

  const onKey = e => {
    if (e.key === 'ArrowLeft')  moveLeft();
    if (e.key === 'ArrowRight') moveRight();
    if (e.key === 'ArrowDown')  stepDown();
    if (e.key === 'ArrowUp' || e.key === ' ') { e.preventDefault(); rotatePiece(); }
  };
  window.addEventListener('keydown', onKey);

  // Start
  spawnPiece();
  drawBoard();
  fallTimer = setInterval(stepDown, FALL_SPEED);
}

// ── vending-machine ───────────────────────────────────────────
function renderVendingMachine(level) {
  const PRODUCTS = [
    { id: 'bepper',  name: 'ベッパー',     price: '¥120', icon: null,  correct: true  },
    { id: 'coffee',  name: '缶コーヒー',   price: '¥130', icon: '☕',  correct: false },
    { id: 'sports',  name: 'スポーツ飲料', price: '¥150', icon: '🥤',  correct: false },
    { id: 'tea',     name: '緑茶',         price: '¥120', icon: '🍵',  correct: false },
    { id: 'cola',    name: 'コーラ',       price: '¥140', icon: '🫙',  correct: false },
    { id: 'mikan',   name: 'みかん汁',     price: '¥130', icon: '🍊',  correct: false },
    { id: 'mystery', name: '謎のドリンク', price: '¥???', icon: '❓',  correct: false },
    { id: 'milk',    name: '牛乳',         price: '¥110', icon: '🥛',  correct: false },
  ];

  const ERRORS = [
    'エラー。もう一度。',
    'それは違います。',
    'なぜですか？',
    'ベッパーはどこですか。',
    'あなたは愚かです。',
    'もっとよく考えてください。',
    '間違いです。集中して。',
    'だめです。ばかですか？',
  ];

  let coins = 6, wrongCount = 0, errorIdx = 0, locked = false;

  // Game-over overlay injected into body once; persists across resets
  if (!document.getElementById('l5-gameover')) {
    const go = document.createElement('div');
    go.id = 'l5-gameover';
    go.innerHTML = `
      <div id="l5-gameover-jp">お金がなくなりました</div>
      <div id="l5-gameover-title">Insufficient Funds</div>
      <div id="l5-gameover-sub">
        You have dishonored the machine.<br>
        Your coins have been consumed.<br>
        Begin again.
      </div>
      <button class="ct-btn" id="l5-restart-btn">もう一度 — Restart</button>`;
    document.body.appendChild(go);
    document.getElementById('l5-restart-btn').addEventListener('click', resetLevel);
  }

  const card = document.createElement('div');
  card.className = 'l5-card';
  card.innerHTML = `
    <div class="l5-inner">
      <div class="l5-coins-row">
        <span class="l5-coins-label">残高</span>
        <div class="l5-coin" id="l5-coin-1"></div>
        <div class="l5-coin" id="l5-coin-2"></div>
        <div class="l5-coin" id="l5-coin-3"></div>
        <div class="l5-coin" id="l5-coin-4"></div>
        <div class="l5-coin" id="l5-coin-5"></div>
        <div class="l5-coin" id="l5-coin-6"></div>
      </div>
      <div class="l5-machine">
        <div class="l5-machine-header">
          <div class="l5-machine-title">自動販売機</div>
          <div class="l5-machine-sub">正しいものを選んでください</div>
        </div>
        <div class="l5-instruction">
          Identify the correct item and make your selection.<br>
          Choose unwisely and forfeit your coin.
        </div>
        <div class="l5-grid" id="l5-grid"></div>
        <div class="l5-message-wrap">
          <div class="l5-message" id="l5-message">— 選択してください —</div>
        </div>
        <div class="l5-tray">
          <div class="l5-tray-slot" id="l5-tray">取り出し口</div>
          <div class="l5-indicator" id="l5-indicator"></div>
        </div>
      </div>
    </div>`;
  arenaEl.appendChild(card);

  buildGrid();

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function buildGrid() {
    const grid = document.getElementById('l5-grid');
    grid.innerHTML = '';
    shuffle(PRODUCTS).forEach(p => {
      const slot = document.createElement('div');
      slot.className = 'l5-slot';
      slot.id = 'l5-slot-' + p.id;
      const iconHTML = p.correct
        ? `<div class="l5-slot-icon"><img src="bepper.svg" onerror="this.outerHTML='<span>🔶</span>'" alt="ベッパー"></div>`
        : `<div class="l5-slot-icon">${p.icon}</div>`;
      slot.innerHTML = `
        ${iconHTML}
        <div class="l5-slot-name">${p.name}</div>
        <div class="l5-slot-price">${p.price}</div>`;
      slot.addEventListener('click', () => handleSelect(slot, p));
      grid.appendChild(slot);
    });
  }

  function handleSelect(slot, p) {
    if (locked) return;
    locked = true;
    ensureAudio();

    if (p.correct) {
      slot.classList.add('correct-flash');
      document.getElementById('l5-indicator').classList.add('on');
      const tray = document.getElementById('l5-tray');
      tray.textContent = 'ベッパー ★';
      tray.classList.add('dispensed');
      setMsg('正解です。ベッパーが選ばれました。', 'success');
      playSuccess();
      incrementOathCount();
      setTimeout(() => showComplete(level), 1200);
    } else {
      slot.classList.add('wrong');
      spendCoin();
      setMsg(ERRORS[errorIdx++ % ERRORS.length], 'error');
      playError();
      wrongCount++;

      if (wrongCount >= 5) {
        document.getElementById('l5-slot-bepper')?.classList.add('glowing');
      }

      setTimeout(() => {
        slot.classList.remove('wrong');
        if (coins <= 0) {
          document.getElementById('l5-gameover').classList.add('show');
        } else {
          locked = false;
        }
      }, 550);
    }
  }

  function spendCoin() {
    const el = document.getElementById('l5-coin-' + coins);
    if (el) {
      el.classList.add('losing');
      setTimeout(() => { el.classList.remove('losing'); el.classList.add('spent'); }, 450);
    }
    coins--;
  }

  function setMsg(text, type) {
    const el = document.getElementById('l5-message');
    el.textContent = text;
    el.className = 'l5-message' + (type ? ' ' + type : '');
  }

  function resetLevel() {
    coins = 6; wrongCount = 0; errorIdx = 0; locked = false;
    for (let i = 1; i <= 6; i++) {
      document.getElementById('l5-coin-' + i).className = 'l5-coin';
    }
    document.getElementById('l5-gameover').classList.remove('show');
    document.getElementById('l5-indicator').classList.remove('on');
    const tray = document.getElementById('l5-tray');
    tray.textContent = '取り出し口';
    tray.classList.remove('dispensed');
    setMsg('— 選択してください —', '');
    buildGrid();
  }
}

// ── friends-prayer ────────────────────────────────────────────
function renderFriendsPrayer(level) {
  // Pips — one per line
  level.lines.forEach(() => {
    const pip = document.createElement('div');
    pip.className = 'pip';
    pipTrack.appendChild(pip);
  });
  pipTrack.classList.add('visible');
  const pips = pipTrack.querySelectorAll('.pip');

  const card = document.createElement('div');
  card.className = 'l6-card';
  card.innerHTML = `<div class="l6-inner"><div class="l6-prayer-stack" id="l6-stack"></div></div>`;
  arenaEl.appendChild(card);

  // Hidden input captures mobile keyboard
  const hiddenInput = document.createElement('input');
  hiddenInput.className = 'l6-hidden-input';
  hiddenInput.setAttribute('autocomplete', 'off');
  hiddenInput.setAttribute('autocorrect', 'off');
  hiddenInput.setAttribute('autocapitalize', 'off');
  hiddenInput.setAttribute('spellcheck', 'false');
  hiddenInput.setAttribute('inputmode', 'text');
  card.appendChild(hiddenInput);
  setTimeout(() => hiddenInput.focus(), 100);

  let lineIdx = 0;
  let charIdx = 0;

  buildActiveLine();

  function buildActiveLine() {
    const stack = document.getElementById('l6-stack');
    const lineEl = document.createElement('div');
    lineEl.className = 'l6-line-active';
    lineEl.id = 'l6-active-line';
    level.lines[lineIdx].split('').forEach((ch, i) => {
      const span = document.createElement('span');
      span.className = 'l6-char' + (i === 0 ? ' cursor' : '');
      span.textContent = ch;
      lineEl.appendChild(span);
    });
    stack.appendChild(lineEl);
  }

  function updateCursor() {
    const lineEl = document.getElementById('l6-active-line');
    if (!lineEl) return;
    lineEl.querySelectorAll('.l6-char').forEach((span, i) => {
      span.className = 'l6-char';
      if (i < charIdx)      span.classList.add('typed');
      else if (i === charIdx) span.classList.add('cursor');
    });
  }

  function handleChar(ch) {
    if (levelDone) return;
    const expected = level.lines[lineIdx][charIdx];
    if (ch.toLowerCase() === expected.toLowerCase()) {
      charIdx++;
      if (charIdx >= level.lines[lineIdx].length) completeLine();
      else updateCursor();
    } else {
      flashError();
    }
  }

  function handleBackspace() {
    if (levelDone || charIdx === 0) return;
    charIdx--;
    updateCursor();
  }

  function flashError() {
    ensureAudio();
    playError();
    const spans = document.getElementById('l6-active-line')?.querySelectorAll('.l6-char');
    if (!spans) return;
    spans[charIdx].classList.add('error');
    setTimeout(() => spans[charIdx]?.classList.remove('error'), 380);
  }

  function completeLine() {
    ensureAudio();
    playHitmarker();
    pips[lineIdx].classList.add('lit');

    const lineEl = document.getElementById('l6-active-line');
    lineEl.removeAttribute('id');
    lineEl.className = 'l6-line-done';
    lineEl.querySelectorAll('.l6-char').forEach(s => { s.className = 'l6-char typed'; });

    lineIdx++;
    charIdx = 0;

    if (lineIdx >= level.lines.length) {
      levelDone = true;
      window.removeEventListener('keydown', onKey);
      incrementOathCount();
      playSuccess();
      setTimeout(() => showComplete(level), 800);
    } else {
      buildActiveLine();
    }
  }

  function onKey(e) {
    if (levelDone) return;
    if (e.key === 'Backspace') { e.preventDefault(); handleBackspace(); return; }
    if (e.key.length === 1)    { e.preventDefault(); handleChar(e.key); }
  }

  // Mobile: input event fires when keydown key is 'Unidentified'
  hiddenInput.addEventListener('input', () => {
    const val = hiddenInput.value;
    hiddenInput.value = '';
    if (val) [...val].forEach(ch => handleChar(ch));
  });

  // Re-focus on arena tap so mobile keyboard stays up
  arenaEl.addEventListener('click', () => hiddenInput.focus());

  window.addEventListener('keydown', onKey);
}

// ═══════════════════════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════════════════════
// Measure, then wait for fonts before loading so pip track position is accurate
measureLayout();

const saved = parseInt(localStorage.getItem(STORAGE_KEY) ?? '0', 10);
currentIndex = (saved >= 0 && saved < LEVELS.length) ? saved : 0;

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
