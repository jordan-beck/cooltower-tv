// ═══════════════════════════════════════════════════════════════
// LEVEL TYPE: type-answer
// ═══════════════════════════════════════════════════════════════
// Used by Level II.
// Type the `answer` (case-insensitive) to advance; `hint` appears after `hintAfter` misses.
// Oath pattern: ONCE on completion.

registerLevelType('type-answer', function renderTypeAnswer(level) {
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
});
