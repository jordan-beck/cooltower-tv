// ═══════════════════════════════════════════════════════════════
// LEVEL TYPE: _template
// ═══════════════════════════════════════════════════════════════
// Copy this file and _template.css to start a new level type:
//   labyrinth/types/<your-type>.js   and   labyrinth/types/<your-type>.css
// then add a level object with `type: '<your-type>'` to labyrinth/levels.js.
//
// This example is a complete, working level: tap the button 3 times.
// Oath pattern: ONCE on completion.  (Decide and state yours here.)
//
// What the engine gives you (globals from labyrinth.js):
//   arenaEl              — the only element you render into
//   pipTrack             — footer pip row (add .pip children, then add .visible)
//   levelDone            — set true when the player wins; check it to ignore late input
//   rafId                — store requestAnimationFrame ids here; the engine cancels it
//   showComplete(level)  — shows the completion overlay (call once, on win)
//   incrementOathCount() — +1 to the shared oath counter (see the Oath Counter Rule)
//   ensureAudio(), playHitmarker(), playSuccess(), playError(), spawnHitmarker(x, y)

registerLevelType('_template', function renderTemplate(level) {
  const TAPS_REQUIRED = level.tapsRequired ?? 3;

  // ── Pips (optional progress dots in the footer) ──
  for (let i = 0; i < TAPS_REQUIRED; i++) {
    const pip = document.createElement('div');
    pip.className = 'pip';
    pipTrack.appendChild(pip);
  }
  pipTrack.classList.add('visible');
  const pips = pipTrack.querySelectorAll('.pip');

  // ── Markup: everything goes inside arenaEl ──
  const card = document.createElement('div');
  card.className = 'tpl-card';
  card.innerHTML = `
    <div class="tpl-inner">
      <p class="tpl-directive">${level.directive ?? 'Prove your allegiance.'}</p>
      <button class="ct-btn tpl-btn">${level.buttonLabel ?? 'Swear'}</button>
    </div>`;
  arenaEl.appendChild(card);

  const btn = card.querySelector('.tpl-btn');
  let taps = 0;

  // ── Gameplay ──
  function tap() {
    if (levelDone) return;
    ensureAudio();
    playHitmarker();
    pips[taps].classList.add('lit');
    taps++;
    if (taps >= TAPS_REQUIRED) {
      levelDone = true;
      incrementOathCount();          // ONCE, on completion
      playSuccess();
      setTimeout(() => showComplete(level), 600);
    }
  }

  // Mouse AND touch — every level must be playable on a phone
  btn.addEventListener('click', tap);
  btn.addEventListener('touchend', e => { e.preventDefault(); tap(); }, { passive: false });

  // Anything attached OUTSIDE arenaEl (window listeners, intervals, elements
  // added to <body>) must be undone in the cleanup function you return.
  const onKey = e => { if (e.key === 'Enter') tap(); };   // desktop nicety only
  window.addEventListener('keydown', onKey);

  return () => {
    window.removeEventListener('keydown', onKey);
  };
});
