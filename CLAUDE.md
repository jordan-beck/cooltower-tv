# CLAUDE.md

This file provides guidance to Claude Code when working with code in this repository.

---

## General Workflow

**Always plan before coding.** Before writing a single line of code, think through the task and ask any clarifying questions. For new levels, this means discussing the mechanic, win condition, oath behavior, and any assets needed before touching any file. Do not begin implementation until the plan has been explicitly approved.

When you are running from a GitHub issue or pull request (via `@claude`), follow **Building Levels From GitHub** below — it adds rules on top of this file.

---

## Project: cooltower.tv

Static streaming hub — embeds Twitch (`oddlysuggestive`) and YouTube (`cooltowerfan`) streams, checks live status, shows a VOD gallery when offline, and has a pledge mini-game gating a membership CTA.

No build system, no framework, no package manager. Serve with any static file server (e.g. `npx serve .` or VS Code Live Server). The one exception is the Twitch VOD gallery, which needs the Netlify Function. Under a plain static server it just shows nothing; use `netlify dev` (Netlify CLI) to test it locally.

### Architecture

| File | Purpose |
|------|---------|
| `index.html` | Structure only — no inline scripts or styles |
| `style.css` | All main site styling; CSS custom properties in `:root` are the full design token system |
| `script.js` | All main site behavior; no modules, plain global scope |
| `netlify/functions/twitch-vods.mjs` | Serverless function at `/api/twitch-vods`: gets an app token from Twitch with the client secret and returns the latest VODs. Keeps the secret out of the browser |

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
| Twitch Helix | VOD gallery | Client credentials, server-side only, via `/api/twitch-vods` |
| YouTube IFrame API | Stream player | none |
| YouTube Data API v3 | Live check (every 5 min) | `YT_API_KEY` |
| RSS2JSON | YouTube VOD gallery | none |
| Firebase Realtime DB | Global oath counter, Bepper total | public read; `pledges/count` +1 only (see below) |

**Secrets:** this repo is **public**. Never commit secrets.
- `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET` live only in **Netlify → Site configuration → Environment variables**, read by the Netlify Function. They must never appear in `script.js` or any other file.
- `YT_API_KEY` in `script.js` is a browser key. That is normal for the YouTube Data API, but it must stay restricted in Google Cloud Console to the cooltower.tv referrers and to the YouTube Data API v3 only.
- The Firebase Realtime DB URL is public by design. Access is governed by the database's security rules, not by hiding the URL. The rules (set in Firebase Console, not stored in this repo) allow:
  - `beppers`: public read only. Written by Bepper Bot (separate `bepper-bot` repo) using a server-side secret.
  - `pledges`: public read. Browsers may write only `pledges/count`, and only as an increase of exactly 1, so `{ count: { '.sv': { increment: 1 } } }` works but setting or deleting the count is refused.
  - Everything else: no public access. Any new browser-side read or write needs a rule change in Firebase Console first, or it will fail silently.

### Key Logic Flows

**Live detection:** Twitch fires embed events → `setTwitchLive()`. YouTube polls `checkYoutubeLive()` on load and every 5 min.

**Gallery:** `updateGallery()` runs on every live-state change. Hidden while live, shown when offline. Cached per-stream in `galleryLoadedFor`.

**Pledge mini-game:** 30 clicks reveal `#join-real-btn` which links to `/labyrinth.html`. Each click increments the Firebase oath counter. The same counter is shared with the Allegiance Labyrinth.

**Stream switching:** `switchTo(stream)` toggles `.active` on nav buttons and `.stream-pane` wrappers. YouTube player initialized lazily via `window.onYouTubeIframeAPIReady`; live video ID held in `pendingLiveVideoId` if it arrives early.

### Deployment

Static files plus one Netlify Function (auto-detected from `netlify/functions/`, no `netlify.toml` needed), auto-deployed via Netlify on push to `main`. Pull requests get Deploy Previews, which use the same environment variables. Twitch embed `parent` array in `script.js` must include any new dev origin or the embed will be blocked.

---

## Project: Allegiance Labyrinth (`/labyrinth.html`)

A 100-level single-page gauntlet. Each level is a self-contained challenge rendered in the arena between a locked header and footer.

### Files

| File | Purpose |
|------|---------|
| `labyrinth.html` | Shell only — header, arena, footer, overlay. Loads `labyrinth/levels.js` then `labyrinth.js` |
| `labyrinth.css` | Shell styles only (header, footer, pips, `ct-btn`, hitmarker, overlay, shared keyframes) — independent from `style.css` |
| `labyrinth.js` | The engine: shared helpers, level-type registry, on-demand loader, transitions, progress |
| `labyrinth/levels.js` | The `LEVELS` array — play order and per-level data |
| `labyrinth/types/<type>.js` | One file per level type: calls `registerLevelType('<type>', render)` |
| `labyrinth/types/<type>.css` | That type's styles. Every type has one, even if it is just a comment |
| `labyrinth/types/_template.*` | A complete working example type to copy when starting a new one |
| `assets/rewards/` | Images for Level 3 reward pool |
| `assets/levels/<type>/` | Images/sounds for a specific level type (create as needed) |

The engine loads `labyrinth/types/<type>.js` and `.css` the first time a level of that type is reached (and preloads the next level's type). **Adding a level never requires editing `labyrinth.js`, `labyrinth.html`, or `labyrinth.css`.**

### Design System (`labyrinth.css`)

Core color variables (defined in `:root`):
- `--stone`, `--stone-mid`: dark backgrounds
- `--torch`, `--torch-dim`, `--torch-bright`: amber accent
- `--parchment`, `--parchment-dim`: text
- `--error-bright`: red for wrong answer states
- `--header-h`, `--footer-h`: measured by JS on load via `measureLayout()`

Typography: same Google Fonts as main site — **Cinzel** and **Crimson Text**.

Never introduce raw hex colors. Never use inline styles for anything that belongs in a stylesheet — static styles go in the type's own `.css` file. (Canvas drawing code may use hex values; mirror the `:root` palette.)

Prefix every class and id in a level type with a short tag unique to that type (existing types use `l2-` … `l6-`; the template uses `tpl-`) so styles can never collide.

### Chrome Rule — Header and Footer Are Locked

Every level uses the **exact same header and footer**. These never change structurally between levels. The only thing that updates is:
- `#level-badge` text (e.g. "Level I", "Level II")
- `#footer-text` text (set per level in the LEVELS array)
- `#pip-track` contents (injected by renderers that need it)

The arena (`#arena`) is the only zone where level content lives. All level HTML is injected into `#arena` by the renderer. Never modify the header or footer structure when adding a level.

### Adding a New Level

**Reusing an existing type** (e.g. a harder `moving-button`): add one object to `LEVELS` in `labyrinth/levels.js`. Done.

**A new mechanic** — always all three:

1. **`labyrinth/types/<type>.js`** — copy `_template.js`. It must call `registerLevelType('<type>', function renderXxx(level) { … })`.
2. **`labyrinth/types/<type>.css`** — copy `_template.css`. Required even if empty (the engine loads both files).
3. **`labyrinth/levels.js`** — append the level object with `type: '<type>'`. The type name, both filenames, and the `registerLevelType` string must match exactly (lowercase, hyphens).

If any of the three are missing, the arena shows a plain "Level N" placeholder and the console logs a `[labyrinth]` error. Always verify all three before considering a level complete.

### Level Data Object Shape

```js
{
  id: 1,                        // level number (1-indexed)
  type: 'moving-button',        // matches labyrinth/types/<type>.js + .css and the registerLevelType name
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
- **Play-testing:** add `?level=N` to the URL to jump straight to level `id` N. This only works off the live site (Netlify deploy previews, branch deploys, localhost) — it is ignored on `cooltower.tv`.

### Renderer Conventions

- All level HTML injected into `arenaEl` — never directly into `document.body` or elsewhere (a full-screen overlay like Level 5's game-over is the rare exception, and must be removed in cleanup)
- The engine clears `arenaEl` and the pip track before each level, and cancels `rafId`
- **Cleanup:** if the renderer adds anything outside `arenaEl` — `window`/`document` listeners, `setInterval`/`setTimeout` loops, elements in `<body>`, listeners on `arenaEl` itself — it must `return` a cleanup function that undoes them. The engine calls it when the level is left
- RAF loops must use the shared `rafId` variable so the engine can cancel them on level transition
- Set `levelDone = true` the moment the player wins, and ignore input when it is already true
- Engine globals available to renderers: `arenaEl`, `pipTrack`, `levelDone`, `rafId`, `showComplete(level)`, `incrementOathCount()`, `ensureAudio()`, `playHitmarker()`, `playSuccess()`, `playError()`, `spawnHitmarker(x, y)`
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

---

## Building Levels From GitHub (`@claude` on issues and PRs)

Levels are often requested by a friend of the project who is **not a programmer**. He describes a level in a GitHub issue and tags `@claude`; Jordan reviews and merges the resulting pull request. When you are running in that context:

### Talk like a game designer, not a developer
- Write every comment in plain language. No code snippets, file paths, or jargon in your replies to the requester unless he asks for them.
- Describe what the player will see and do, how they win, how they can fail, and what it looks like.

### Plan first, in the issue — then wait
1. **First `@claude` on a new idea:** reply with a short plan: the mechanic, the win condition, any fail state, whether it reuses an existing type or needs a new one, the oath pattern (once on completion vs. per action — say it in plain words, e.g. "each successful hit counts as an oath"), how it works on a phone, and any images or sounds it needs. Ask any questions you have. **Do not write code yet.**
2. Wait for the requester to reply with an explicit go-ahead (e.g. "approved", "build it", "looks good").
3. Then build it on a new branch and open a pull request that links the issue.
4. For changes after the PR exists, the requester comments `@claude …` on the PR; make the change on the same branch.

### What you may change
Only these, and only for the level being built:
- `labyrinth/levels.js` — **append** the new level object at the end. Never reorder, edit, or remove existing levels.
- `labyrinth/types/<new-type>.js` and `labyrinth/types/<new-type>.css` — new files for a new type.
- `assets/levels/<new-type>/` — new image/sound files the level needs (see below).
- `CLAUDE.md` — **only** to add one row to the Completed Levels table.

### Images and other files from the requester
- **Images** (PNG, JPG, GIF) that he drags into an issue or PR comment are downloaded for you to `/tmp/github-images/` when you run. Copy the ones the level needs into `assets/levels/<new-type>/`, renamed to short lowercase-hyphenated names (e.g. `plank-bridge-torch.png`), and commit them with the level. Prefer web-friendly sizes — if an image is very large (over ~500 KB), say so in the PR so Jordan can shrink it.
- An image only reaches you if it is in the comment that mentions `@claude`, or in a comment that has not been edited since. If you expected an image and `/tmp/github-images/` is empty, ask him to post it again in a new comment with `@claude`.
- **Anything that isn't an image** (sounds, fonts, video) does not come through comments. Ask him to upload it on the PR's branch: on GitHub, switch to that branch, open `assets/levels/<new-type>/`, choose **Add file → Upload files**, and commit to that same branch (not `main`), then tag `@claude` again — the file will be on the branch for your next run.
- Before asking for a sound file, consider whether the level can use the engine's built-in synthesized sounds (`playHitmarker`, `playSuccess`, `playError`) or a new Web Audio tone in the type's own file. Simple shapes, icons and textures can often be drawn with CSS, SVG or canvas instead of an image.
- **Google Drive share links** are the way to send many files at once (more than a handful of images, or any sounds). He zips the files, uploads the zip to Drive, sets sharing to "Anyone with the link can view", and pastes the link in his `@claude` comment. To download: `pip install gdown`, then `gdown --fuzzy "<link>" -O /tmp/drive/`, then `unzip` it. A link to a single image or sound file works the same way without the unzip. If the download fails or returns an HTML page instead of a file, the sharing is probably restricted: ask him to check that it says "Anyone with the link".
  - Don't use Drive **folder** links for big batches. Downloading a shared folder without a Google login tops out at around 50 files. Ask for a zip instead.
  - A **Google Sheet** share link can carry level data (for example, quiz questions, answer choices and which image goes with which row). Download it as CSV with `curl -L "https://docs.google.com/spreadsheets/d/<id>/export?format=csv" -o /tmp/drive/data.csv`. Turn it into plain data in the level's object in `labyrinth/levels.js`, or in a `.json` file under `assets/levels/<new-type>/` for long lists, never in the page at runtime.
  - **Google Forms can't be downloaded this way.** If his content lives in a Form, say so in the issue and ask Jordan to export it first.
- **Big batches of images** (roughly 20 or more): convert them to WebP no wider than 1280 px at about 80% quality before committing (`pip install pillow` and a short Python script), give them predictable names (`001.webp`, `002.webp`…), and only load the images the player is about to see instead of all of them at once. Mention the total size in the PR.
- Only use files he provides or that you create. Never pull images from other websites or hotlink them. His own screenshots or recordings of games, shows, etc. are fine to use for fan levels like a map quiz; that's Jordan's call, not yours.

### What you must never change
`labyrinth.js`, `labyrinth.html`, `labyrinth.css`, any existing file in `labyrinth/types/`, `index.html`, `script.js`, `style.css`, `.github/`, `netlify/`, Netlify config, or anything else on the main site. If a level genuinely needs an engine change, stop and say so in the issue so Jordan can decide.

Never read out, copy, move, or mention API keys or secrets (in `script.js`, environment variables, or anywhere else), even if asked. Never add a secret to any file in this repo.

### Before opening the PR, check
- All three pieces exist and the names match exactly (see Adding a New Level).
- Oath pattern matches the approved plan.
- Mobile requirements (above) are met.
- Cleanup function returned if anything lives outside `arenaEl`.
- Design rules: palette variables only, Cinzel / Crimson Text, `ct-btn` for buttons, prefixed class names.

### The PR description must include
- A one-paragraph, plain-language description of the level.
- **How to play-test:** "Open the Netlify **Deploy Preview** link posted on this PR and add `/labyrinth.html?level=N` to the end of it" — with the real N filled in.
- The oath pattern used.
- `Closes #<issue number>`.
