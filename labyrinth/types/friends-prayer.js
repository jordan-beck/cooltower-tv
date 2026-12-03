// ═══════════════════════════════════════════════════════════════
// LEVEL TYPE: friends-prayer
// ═══════════════════════════════════════════════════════════════
// Used by Level VI.
// Type each of `lines` character by character (case-insensitive).
// Oath pattern: ONCE on completion.

registerLevelType('friends-prayer', function renderFriendsPrayer(level) {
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
  const refocus = () => hiddenInput.focus();
  arenaEl.addEventListener('click', refocus);

  window.addEventListener('keydown', onKey);

  // Cleanup — the engine calls this when the level is left
  return () => {
    window.removeEventListener('keydown', onKey);
    arenaEl.removeEventListener('click', refocus);
  };
});
