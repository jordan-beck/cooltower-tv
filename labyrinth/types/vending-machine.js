// ═══════════════════════════════════════════════════════════════
// LEVEL TYPE: vending-machine
// ═══════════════════════════════════════════════════════════════
// Used by Level V.
// Pick ベッパー from 8 shuffled slots before your 6 coins run out.
// Oath pattern: ONCE on completion.

registerLevelType('vending-machine', function renderVendingMachine(level) {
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

  // Cleanup — the engine calls this when the level is left.
  // The game-over overlay lives in <body>, outside the arena, so remove it here.
  return () => document.getElementById('l5-gameover')?.remove();
});
