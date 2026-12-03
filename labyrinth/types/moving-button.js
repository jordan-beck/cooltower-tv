// ═══════════════════════════════════════════════════════════════
// LEVEL TYPE: moving-button
// ═══════════════════════════════════════════════════════════════
// Used by Level I and Level VII.
// A button DVD-bounces around the arena; hit it `hitsRequired` times.
// Oath pattern: PER-ACTION (one oath per hit, none extra on completion).

registerLevelType('moving-button', function renderMovingButton(level) {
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

  // Cleanup — the engine calls this when the level is left
  return () => window.removeEventListener('resize', onResize);
});
