// ── Element refs ──────────────────────────────────────────────
const btnTwitch      = document.getElementById('btn-twitch');
const btnYoutube     = document.getElementById('btn-youtube');
const btnTwitchM     = document.getElementById('btn-twitch-m');
const btnYoutubeM    = document.getElementById('btn-youtube-m');
const wrapTwitch     = document.getElementById('wrap-twitch');
const wrapYoutube    = document.getElementById('wrap-youtube');
const twitchDot      = document.getElementById('twitch-dot');
const youtubeDot     = document.getElementById('youtube-dot');
const twitchDotM     = document.getElementById('twitch-dot-m');
const youtubeDotM    = document.getElementById('youtube-dot-m');
const twitchBadge    = document.getElementById('twitch-badge');
const youtubeBadge   = document.getElementById('youtube-badge');
const twitchOffline  = document.getElementById('twitch-offline');
const youtubeOffline = document.getElementById('youtube-offline');
const gallery        = document.getElementById('gallery');
const galleryGrid    = document.getElementById('gallery-grid');
const members        = document.getElementById('members');

// ── State ──────────────────────────────────────────────────────
let twitchLive       = false;
let youtubeLive      = false;
let activeStream     = 'youtube';
let galleryLoadedFor = null;
let vodPlaying       = false; // true while a VOD is loaded in the stage

// ── Credentials ────────────────────────────────────────────────
const TWITCH_CLIENT_ID     = 'loaplaf0gcp9s9ky0xtsn9npkp7ox9';
const TWITCH_CLIENT_SECRET = 'b1z2ndil0iiavaemp52wx0tcic942l';
const YT_API_KEY           = 'AIzaSyBVTDeJeFB_Nzb15G5eQYQ72sd7y0Fcd2Y';
const YT_CHANNEL_ID        = 'UCzgk4Jx__6oBeLoMKcydo_Q';
const TWITCH_USER          = 'oddlysuggestive';

// ── VOD back button (injected into stage) ──────────────────────
function createBackBtn() {
  const btn = document.createElement('button');
  btn.id        = 'vod-back-btn';
  btn.className = 'vod-back-btn';
  btn.innerHTML = '&#8592; Back';
  btn.setAttribute('aria-label', 'Stop watching VOD');
  btn.addEventListener('click', stopVod);
  return btn;
}

function stopVod() {
  vodPlaying = false;

  // Remove back button
  document.getElementById('vod-back-btn')?.remove();

  // Remove VOD iframes if present
  document.getElementById('youtube-vod')?.remove();
  document.getElementById('twitch-vod')?.remove();

  // Stop YouTube player if it was playing a VOD
  if (activeStream === 'youtube' && ytPlayer?.stopVideo) {
    ytPlayer.stopVideo();
  }

  // Restore normal offline/live state
  const isLive = activeStream === 'twitch' ? twitchLive : youtubeLive;
  if (activeStream === 'twitch') {
    twitchOffline.classList.toggle('visible', !twitchLive);
  } else {
    youtubeOffline.classList.toggle('visible', !youtubeLive);
  }

  // Show gallery again
  gallery.classList.toggle('visible', !isLive);

  // Deselect all gallery cards
  document.querySelectorAll('.gallery-card.playing').forEach(c => c.classList.remove('playing'));
}

function playYoutubeVod_OLD(videoId, cardEl) {
  vodPlaying = true;

  // Switch to YouTube pane if not already there
  if (activeStream !== 'youtube') switchTo('youtube');

  // Hide offline overlay
  youtubeOffline.classList.remove('visible');

  // Load video into existing player
  if (ytPlayer?.loadVideoById) {
    ytPlayer.loadVideoById(videoId);
  }

  // Hide gallery, show back btn
  gallery.classList.remove('visible');
  const activePane = document.getElementById('wrap-youtube');
  if (!document.getElementById('vod-back-btn')) {
    activePane.appendChild(createBackBtn());
  }

  // Mark card as playing
  document.querySelectorAll('.gallery-card.playing').forEach(c => c.classList.remove('playing'));
  cardEl?.classList.add('playing');
}

function playTwitchVod(vodId, cardEl) {
  vodPlaying = true;

  // Switch to Twitch pane if not already there
  if (activeStream !== 'twitch') switchTo('twitch');

  // Hide offline overlay
  twitchOffline.classList.remove('visible');

  // Remove any existing VOD iframe
  document.getElementById('twitch-vod')?.remove();

  // Inject a VOD iframe on top of the live embed
  const iframe = document.createElement('iframe');
  iframe.id    = 'twitch-vod';
  iframe.src   = `https://player.twitch.tv/?video=${vodId}&parent=cooltower.tv&parent=www.cooltower.tv&parent=localhost&autoplay=true`;
  iframe.allowFullscreen = true;
  iframe.allow = 'autoplay; fullscreen';
  iframe.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:none;z-index:4;';
  wrapTwitch.appendChild(iframe);

  // Hide gallery, show back btn
  gallery.classList.remove('visible');
  if (!document.getElementById('vod-back-btn')) {
    wrapTwitch.appendChild(createBackBtn());
  }

  // Mark card as playing
  document.querySelectorAll('.gallery-card.playing').forEach(c => c.classList.remove('playing'));
  cardEl?.classList.add('playing');
}

// ── Live state helpers ─────────────────────────────────────────
function setTwitchLive(live) {
  twitchLive = live;
  twitchDot?.classList.toggle('live', live);
  twitchDotM?.classList.toggle('live', live);
  twitchBadge?.classList.toggle('visible', live);
  // Only update offline overlay if no VOD is playing
  if (!vodPlaying || activeStream !== 'twitch') {
    twitchOffline?.classList.toggle('visible', !live);
  }
}

function setYoutubeLive(live, videoId) {
  youtubeLive = live;
  youtubeDot?.classList.toggle('live', live);
  youtubeDotM?.classList.toggle('live', live);
  youtubeBadge?.classList.toggle('visible', live);

  // Only touch the player/overlay if no VOD is playing
  if (!vodPlaying || activeStream !== 'youtube') {
    youtubeOffline?.classList.toggle('visible', !live);
    if (live && videoId) {
      if (ytPlayer?.loadVideoById) ytPlayer.loadVideoById(videoId);
      else pendingLiveVideoId = videoId;
    } else if (!live && ytPlayer?.stopVideo) {
      ytPlayer.stopVideo();
    }
  }
}

// ── Gallery ────────────────────────────────────────────────────
function updateGallery() {
  if (vodPlaying) return; // don't touch gallery state while VOD is playing
  const isLive = activeStream === 'twitch' ? twitchLive : youtubeLive;
  gallery.classList.toggle('visible', !isLive);
  if (!isLive && galleryLoadedFor !== activeStream) loadGallery(activeStream);
}

function showSkeletons(count = 8) {
  galleryGrid.innerHTML = Array.from({ length: count }, () => `
    <div class="gallery-skeleton" role="listitem" aria-label="Loading...">
      <div class="gallery-skeleton-thumb"></div>
      <div class="gallery-skeleton-line"></div>
      <div class="gallery-skeleton-line short"></div>
    </div>
  `).join('');
}

async function loadGallery(stream) {
  galleryLoadedFor = stream;
  showSkeletons();
  stream === 'youtube' ? await loadYoutubeGallery() : await loadTwitchGallery();
}

async function loadYoutubeGallery() {
  const feed = `https://www.youtube.com/feeds/videos.xml?channel_id=${YT_CHANNEL_ID}`;
  try {
    const res  = await fetch(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feed)}`);
    const { status, items } = await res.json();
    if (status !== 'ok' || !items?.length) { galleryGrid.innerHTML = ''; return; }
    galleryGrid.innerHTML = items.slice(0, 8).map(({ link, title }) => {
      const id = new URL(link).searchParams.get('v');
      return `
        <a class="gallery-card" href="${link}" data-vod-id="${id}" data-vod-type="youtube" role="listitem">
          <img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="${escHtml(title)}" loading="lazy">
          <div class="gallery-card-title">${escHtml(title)}</div>
          <div class="gallery-card-play" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
          </div>
        </a>`;
    }).join('');
    attachGalleryClicks();
  } catch { galleryGrid.innerHTML = ''; }
}

let cachedTwitchToken = null;

async function getTwitchAppToken() {
  if (cachedTwitchToken) return cachedTwitchToken;
  const res = await fetch('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `client_id=${TWITCH_CLIENT_ID}&client_secret=${TWITCH_CLIENT_SECRET}&grant_type=client_credentials`,
  });
  const { access_token } = await res.json();
  cachedTwitchToken = access_token;
  return access_token;
}

async function loadTwitchGallery() {
  try {
    const token   = await getTwitchAppToken();
    const headers = { 'Client-Id': TWITCH_CLIENT_ID, 'Authorization': `Bearer ${token}` };
    const { data: [user] } = await fetch(`https://api.twitch.tv/helix/users?login=${TWITCH_USER}`, { headers }).then(r => r.json());
    if (!user) { galleryGrid.innerHTML = ''; return; }
    const { data: videos } = await fetch(`https://api.twitch.tv/helix/videos?user_id=${user.id}&type=archive&first=8`, { headers }).then(r => r.json());
    if (!videos?.length) { galleryGrid.innerHTML = ''; return; }
    galleryGrid.innerHTML = videos.map(({ url, thumbnail_url, title, id }) => {
      const thumb = thumbnail_url.replace('%{width}', '480').replace('%{height}', '270');
      return `
        <a class="gallery-card" href="${url}" data-vod-id="${id}" data-vod-type="twitch" role="listitem">
          <img src="${thumb}" alt="${escHtml(title)}" loading="lazy">
          <div class="gallery-card-title">${escHtml(title)}</div>
          <div class="gallery-card-play" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
          </div>
        </a>`;
    }).join('');
    attachGalleryClicks();
  } catch { galleryGrid.innerHTML = ''; }
}

function attachGalleryClicks() {
  galleryGrid.querySelectorAll('.gallery-card').forEach(card => {
    card.addEventListener('click', e => {
      e.preventDefault();
      const type  = card.dataset.vodType;
      const vodId = card.dataset.vodId;
      if (!vodId) return;

      // Scroll to top of stage smoothly
      document.getElementById('stage').scrollIntoView({ behavior: 'smooth', block: 'start' });

      if (type === 'youtube') playYoutubeVod(vodId, card);
      if (type === 'twitch')  playTwitchVod(vodId, card);
    });
  });
}

// ── Twitch embed ───────────────────────────────────────────────
const twitchEmbed = new Twitch.Embed('twitch-embed', {
  width: '100%',
  height: '100%',
  channel: TWITCH_USER,
  layout: 'video',
  parent: ['cooltower.tv', 'www.cooltower.tv', 'localhost'],
});

twitchEmbed.addEventListener(Twitch.Embed.ONLINE,  () => { setTwitchLive(true);  updateGallery(); });
twitchEmbed.addEventListener(Twitch.Embed.OFFLINE, () => { setTwitchLive(false); updateGallery(); });
setTwitchLive(false);

// ── YouTube embed + live check ─────────────────────────────────
let ytPlayer = null;
let pendingLiveVideoId = null;

window.onYouTubeIframeAPIReady = function () {
  ytPlayer = new YT.Player('youtube-player', {
    width: '100%',
    height: '100%',
    playerVars: { autoplay: 0, playsinline: 1, rel: 0 },
    events: {
      onReady() {
        if (pendingLiveVideoId) {
          ytPlayer.loadVideoById(pendingLiveVideoId);
          pendingLiveVideoId = null;
        }
      },
    },
  });
};

async function checkYoutubeLive() {
  try {
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/search?part=id&channelId=${YT_CHANNEL_ID}&eventType=live&type=video&key=${YT_API_KEY}`
    );
    const { items } = await res.json();
    const liveVideoId = items?.[0]?.id?.videoId ?? null;
    const isNowLive   = !!liveVideoId;
    if (isNowLive !== youtubeLive) {
      setYoutubeLive(isNowLive, liveVideoId);
      updateGallery();
    }
  } catch {
    setYoutubeLive(false, null);
    updateGallery();
  }
}

setYoutubeLive(false, null);
checkYoutubeLive();
setInterval(checkYoutubeLive, 5 * 60 * 1000);

// ── Stream switching ───────────────────────────────────────────
function switchTo(stream) {
  if (activeStream === stream) return;

  // If switching streams while VOD is playing, stop the VOD
  if (vodPlaying) stopVod();

  activeStream = stream;

  btnTwitch?.classList.toggle('active', stream === 'twitch');
  btnTwitch?.setAttribute('aria-selected', stream === 'twitch');
  btnYoutube?.classList.toggle('active', stream === 'youtube');
  btnYoutube?.setAttribute('aria-selected', stream === 'youtube');
  btnTwitchM?.classList.toggle('active', stream === 'twitch');
  btnYoutubeM?.classList.toggle('active', stream === 'youtube');

  wrapTwitch.classList.toggle('active', stream === 'twitch');
  wrapYoutube.classList.toggle('active', stream === 'youtube');

  updateGallery();
}

btnTwitch?.addEventListener('click',   () => switchTo('twitch'));
btnYoutube?.addEventListener('click',  () => switchTo('youtube'));
btnTwitchM?.addEventListener('click',  () => switchTo('twitch'));
btnYoutubeM?.addEventListener('click', () => switchTo('youtube'));

updateGallery();

// ── Pledge mini-game ───────────────────────────────────────────
const pledgeBtn   = document.getElementById('pledge-btn');
const pledgeMsg   = document.getElementById('pledge-msg');
const joinRealBtn = document.getElementById('join-real-btn');

const pledgeMessages = {
  1:  'Bold of you.',
  3:  'Again.',
  5:  'You want this, don\'t you?',
  8:  'Do you even want it?',
  10: 'A third of the way there. Maybe.',
  13: 'The Tower does not yield easily.',
  15: 'Halfway. We think.',
  17: 'Still here. Impressive.',
  20: 'You\'re almost there?',
  23: 'The gates are beginning to creak.',
  25: 'We respect your commitment.',
  27: 'We can hear your breathing.',
  29: 'One. More. Click.',
};

let pledgeCount = 0;

function updatePledgeGlow(count) {
  const progress = Math.min(count / 30, 1); // 0 → 1
  const btn = pledgeBtn;

  // Interpolate border and text color from stone → torch
  const r = Math.round(46  + (200 - 46)  * progress); // stone-4 R → torch R
  const g = Math.round(41  + (122 - 41)  * progress);
  const b = Math.round(34  + (24  - 34)  * progress);
  const borderColor = `rgb(${r},${g},${b})`;

  // Text brightens from parchment-3 toward full parchment
  const tr = Math.round(90  + (200 - 90)  * progress);
  const tg = Math.round(80  + (180 - 80)  * progress);
  const tb = Math.round(64  + (138 - 64)  * progress);
  const textColor = `rgb(${tr},${tg},${tb})`;

  // Outer glow intensity grows
  const glowOpacity = progress * 0.45;
  const innerGlow   = progress * 0.9;
  const spreadPx    = Math.round(progress * 28);

  btn.style.setProperty('--pledge-border',     borderColor);
  btn.style.setProperty('--pledge-color',      textColor);
  btn.style.setProperty('--pledge-inner-glow', innerGlow);
  btn.style.setProperty('--pledge-shadow',
    `0 0 ${spreadPx}px rgba(200,122,24,${glowOpacity}), inset 0 0 ${Math.round(spreadPx * 0.5)}px rgba(200,122,24,${glowOpacity * 0.6})`
  );
}

pledgeBtn.addEventListener('click', () => {
  pledgeCount++;
  incrementPledgeCount().catch(() => {});
  updatePledgeGlow(pledgeCount);

  if (pledgeCount >= 30) {
    pledgeMsg.textContent = '';
    pledgeBtn.textContent = 'Allegiance Pledged';
    pledgeBtn.disabled    = true;
    joinRealBtn.classList.add('revealed');
    joinRealBtn.removeAttribute('tabindex');
    joinRealBtn.removeAttribute('aria-hidden');
    return;
  }

  const msg = pledgeMessages[pledgeCount];
  if (msg) {
    pledgeMsg.classList.remove('flash');
    void pledgeMsg.offsetWidth;
    pledgeMsg.textContent = msg;
    pledgeMsg.classList.add('flash');
  }
});

// ── Firebase pledge counter ────────────────────────────────────
const clickCounterEl = document.getElementById('click-counter');
const PLEDGE_DB = 'https://cooltowertv-9a0a6-default-rtdb.firebaseio.com/pledges.json';

async function incrementPledgeCount() {
  const res = await fetch(PLEDGE_DB, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ count: { '.sv': { increment: 1 } } }),
  });
  const { count } = await res.json();
  clickCounterEl.textContent = `${count.toLocaleString()} oaths sworn`;
}

(async () => {
  try {
    const data  = await fetch(PLEDGE_DB).then(r => r.json());
    const count = data?.count ?? 0;
    clickCounterEl.textContent = `${count.toLocaleString()} oaths sworn`;
  } catch { /* fail silently */ }
})();

// ── Keep scroll reveal ─────────────────────────────────────────
new IntersectionObserver(
  ([entry]) => { if (entry.isIntersecting) members.classList.add('visible'); },
  { threshold: 0.1 }
).observe(members);

// ── Bepper counter ─────────────────────────────────────────────
const BEPPERS_DB     = 'https://cooltowertv-9a0a6-default-rtdb.firebaseio.com/beppers.json';
const bepperCountEl  = document.getElementById('header-bepper-count');
const bepperCountMEl = document.getElementById('header-bepper-count-m');

(async () => {
  try {
    const data  = await fetch(BEPPERS_DB).then(r => r.json());
    const total = data?.totalBeppers ?? 1384;
    const formatted = total.toLocaleString();
    if (bepperCountEl)  bepperCountEl.textContent  = formatted;
    if (bepperCountMEl) bepperCountMEl.textContent = formatted;
  } catch { /* fail silently */ }
})();

// ── Utility ────────────────────────────────────────────────────
function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── Replaced playYoutubeVod — uses iframe for reliable autoplay ─
function playYoutubeVod(videoId, cardEl) {
  vodPlaying = true;

  if (activeStream !== 'youtube') switchTo('youtube');

  youtubeOffline.classList.remove('visible');

  // Remove any existing VOD iframe
  document.getElementById('youtube-vod')?.remove();

  // Direct iframe is more reliable than ytPlayer.loadVideoById for autoplay
  const iframe = document.createElement('iframe');
  iframe.id              = 'youtube-vod';
  iframe.src             = `https://www.youtube.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0`;
  iframe.allowFullscreen = true;
  iframe.allow           = 'autoplay; fullscreen; picture-in-picture';
  iframe.style.cssText   = 'position:absolute;inset:0;width:100%;height:100%;border:none;z-index:4;';
  wrapYoutube.appendChild(iframe);

  gallery.classList.remove('visible');
  if (!document.getElementById('vod-back-btn')) {
    wrapYoutube.appendChild(createBackBtn());
  }

  document.querySelectorAll('.gallery-card.playing').forEach(c => c.classList.remove('playing'));
  cardEl?.classList.add('playing');
}
