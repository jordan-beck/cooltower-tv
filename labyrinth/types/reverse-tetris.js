// ═══════════════════════════════════════════════════════════════
// LEVEL TYPE: reverse-tetris
// ═══════════════════════════════════════════════════════════════
// Used by Level IV.
// Fill the board to the top to win.
// Oath pattern: ONCE on completion.

registerLevelType('reverse-tetris', function renderReverseTetris(level) {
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

  // Cleanup — the engine calls this when the level is left
  return () => {
    clearInterval(fallTimer);
    window.removeEventListener('keydown', onKey);
  };
});
