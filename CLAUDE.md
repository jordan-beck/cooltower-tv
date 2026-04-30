# CLAUDE.md

This file provides guidance to Claude Code when working with code in this repository.

---

## General Workflow

**Always plan before coding.** Before writing a single line of code, think through the task and ask any clarifying questions. For new levels, this means discussing the mechanic, win condition, oath behavior, and any assets needed before touching any file. Do not begin implementation until the plan has been explicitly approved.

---

## Project: cooltower.tv

Static streaming hub — embeds Twitch (`oddlysuggestive`) and YouTube (`cooltowerfan`) streams, checks live status, shows a VOD gallery when offline, and has a pledge mini-game gating a membership CTA.

No build system, no framework, no package manager. Serve with any static file server (e.g. `npx serve .` or VS Code Live Server).

### Architecture

| File | Purpose |
|------|---------|
| `index.html` | Structure only — no inline scripts or styles |
| `style.css` | All main site styling; CSS custom properties in `:root` are the full design token system |
| `script.js` | All main site behavior; no modules, plain global scope |

### Design Tokens (`style.css :root`)

- **Stone** (`--stone` → `--stone-5`): dark backgrounds
- **Parchment** (`--parchment` → `--parchment-3`): text colors
- **Torch** (`--torch`, `--torch-dim`, `--torch-glow`, `--torch-glow2`): amber accent

Always use these variables. Never introduce raw hex colors for UI elements.

### Typography

- **Cinzel** — labels, headings, buttons, nav
- **Crimson Text** — body copy, flavor text

### External APIs

| API | Purpose | Auth |
|-----|---------|------|
| Twitch Embed | Stream player + live events | `TWITCH_CLIENT_ID` |
| Twitch Helix | VOD gallery | Client credentials |
| YouTube IFrame API | Stream player | none |
| YouTube Data API v3 | Live check (every 5 min) | `YT_API_KEY` |
| RSS2JSON | YouTube VOD gallery | none |
| Firebase Realtime DB | Global oath counter | open read/write |

**Note:** `TWITCH_CLIENT_SECRET` and API keys are hardcoded in `script.js`. Do not rotate or redact without a replacement in place.

### Key Logic Flows

**Live detection:** Twitch fires embed events → `setTwitchLive()`. YouTube polls `checkYoutubeLive()` on load and every 5 min.

**Gallery:** `updateGallery()` runs on every live-state change. Hidden while live, shown when offline. Cached per-stream in `galleryLoadedFor`.

**Pledge mini-game:** 30 clicks reveal `#join-real-btn` which links to `/labyrinth.html`. Each click increments the Firebase oath counter. The same counter is shared with the Allegiance Labyrinth.

**Stream switching:** `switchTo(stream)` toggles `.active` on nav buttons and `.stream-pane` wrappers. YouTube player initialized lazily via `window.onYouTubeIframeAPIReady`; live video ID held in `pendingLiveVideoId` if it arrives early.

### Deployment

Static files, auto-deployed via Netlify on push to `main`. Twitch embed `parent` array in `script.js` must include any new dev origin or the embed will be blocked.

---

## Project: Allegiance Labyrinth (`/labyrinth.html`)

A 100-level single-page gauntlet. Each level is a self-contained challenge rendered in the arena between a locked header and footer.

### Files

| File | Purpose |
|------|---------|
| `labyrinth.html` | Shell only — ~42 lines, links to CSS and JS |
| `labyrinth.css` | All labyrinth styles — independent from `style.css` |
| `labyrinth.js` | Level data, engine, and all renderers |
| `assets/rewards/` | Images for Level 3 reward pool |

### Design System (`labyrinth.css`)

Core color variables (defined in `:root`):
- `--stone`, `--stone-mid`: dark backgrounds
- `--torch`, `--torch-dim`, `--torch-bright`: amber accent
- `--parchment`, `--parchment-dim`: text
- `--error-bright`: red for wrong answer states
- `--header-h`, `--footer-h`: measured by JS on load via `measureLayout()`

Typography: same Google Fonts as main site — **Cinzel** and **Crimson Text**.

Never introduce raw hex colors. Never use inline styles for anything that belongs in `labyrinth.css`.

### Chrome Rule — Header and Footer Are Locked

Every level uses the **exact same header and footer**. These never change structurally between levels. The only thing that updates is:
- `#level-badge` text (e.g. "Level I", "Level II")
- `#footer-text` text (set per level in the LEVELS array)
- `#pip-track` contents (injected by renderers that need it)

The arena (`#arena`) is the only zone where level content lives. All level HTML is injected into `#arena` by the renderer. Never modify the header or footer structure when adding a level.

### Adding a New Level — Required Steps (Always All Three)

1. **LEVELS array** — add a new object to the `LEVELS` array in `labyrinth.js`
2. **Switch statement** — add a `case` for the level's `type` in the `loadLevel()` switch
3. **Renderer function** — add a `renderXxx(level)` function that injects content into `arenaEl`

If any of these three are missing, the level will not work. Always verify all three are present before considering a level complete.

### Level Data Object Shape

```js
{
  id: 1,                        // level number (1-indexed)
  type: 'moving-button',        // matches switch case and renderer name
  badge: 'Level I',             // displayed in header
  footer: 'Swear Your Oath',    // displayed in footer
  completeTitle: 'Oath Sworn',  // completion overlay heading
  completeSub: '...',           // completion overlay subtext
  // ...any additional level-specific properties
}
```

### Oath Counter Rule

The Firebase oath counter (`incrementOathCount()`) tracks all oaths across the main site and labyrinth. The shared Firebase path is:
```
https://cooltowertv-9a0a6-default-rtdb.firebaseio.com/pledges.json
```

**Rule:** Every level calls `incrementOathCount()` exactly **once on completion**, UNLESS the level has been explicitly built with multiple per-action oath moments (e.g. Level 1 calls it on every hit). In that case, completion itself does NOT add an additional oath.

When building a new level, explicitly decide and note which oath pattern applies before coding.

### Progress & State

- Current level index stored in `localStorage` under key `ct-labyrinth-level`
- Engine resumes from saved state on page load
- `measureLayout()` runs via `document.fonts.ready` before first level loads to ensure accurate header/footer measurement

### Renderer Conventions

- All level HTML injected into `arenaEl` — never directly into `document.body` or elsewhere
- Renderers clean up after themselves — the engine clears `arenaEl` before calling each renderer
- RAF loops must use the shared `rafId` variable so the engine can cancel them on level transition
- Shared button style: use class `ct-btn` — never restyle buttons from scratch

### Mobile Requirements — All Levels Must Be Fully Playable on Touch

Every level must work on a phone with no physical keyboard or mouse. Verify each of the following before considering a level complete:

- **Touch targets:** All interactive elements must be at least 44×44px. `ct-btn` handles this automatically.
- **Touch events:** Any element that responds to `click` or `mousedown` for gameplay must also handle `touchstart` or `touchend` alongside it (with `e.preventDefault()` to block ghost clicks).
- **No keyboard-only mechanics:** Keyboard shortcuts are a nice-to-have for desktop, but the core mechanic must be completable without one. Levels that use `window.addEventListener('keydown', ...)` must provide on-screen controls as the primary input.
- **Typing levels:** Use a hidden `<input>` (focused on render, re-focused on arena tap) to summon the mobile keyboard. Set `autocomplete="off" autocorrect="off" spellcheck="false"`. Set `autocapitalize` based on the expected input — use `"off"` for all-lowercase answers, omit it (or use `"sentences"`) for mixed-case text. Make comparisons case-insensitive when the user is expected to type natural language.
- **Canvas levels:** Size the canvas from `arenaEl.offsetWidth` / `arenaEl.offsetHeight` so it fits any screen.

---

## Completed Levels

| # | Type | Summary |
|---|------|---------|
| 1 | `moving-button` | DVD-bounce button, 5 hits to advance. Per-hit oaths. |
| 2 | `type-answer` | Type "Christ is King" to advance. Hint after 3 wrong tries. |
| 3 | `free-gift` | Claim a random reward image (pool of 5). One oath on claim. |
| 4 | `reverse-tetris` | Fill the board to top out and win. One oath on completion. |
| 5 | `vending-machine` | Japanese vending machine — pick ベッパー from 8 shuffled slots. 6 coins, fail state on 0. One oath on completion. |
| 6 | `friends-prayer` | Type the Friend's Prayer line by line. Case-insensitive. 8 pips. One oath on completion. |
| 7 | `moving-button` | Same as Level 1 — 7 hits, speed 2.0. Per-hit oaths. |
