// ═══════════════════════════════════════════════════════════════
// LEVEL TYPE: free-gift
// ═══════════════════════════════════════════════════════════════
// Used by Level III.
// Claim a random reward image from `images`.
// Oath pattern: ONCE, on claim.

registerLevelType('free-gift', function renderFreeGift(level) {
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
});
