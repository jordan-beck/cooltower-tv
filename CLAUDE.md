# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Static streaming hub for cooltower.tv — a single-page site that embeds Twitch (`oddlysuggestive`) and YouTube (`cooltowerfan`) streams, checks live status, shows a VOD gallery when offline, and has a pledge mini-game gating a membership CTA.

No build system, no framework, no package manager. Development is open `index.html` in a browser or serve with any static file server (e.g. `npx serve .` or VS Code Live Server).

## Architecture

Everything lives in three files:

- **`index.html`** — structure only; no inline scripts or styles
- **`style.css`** — all styling; CSS custom properties defined in `:root` are the entire design token system
- **`script.js`** — all behavior; no modules, plain global scope

### Design token system (`style.css` `:root`)

The palette is built on two scales:
- **Stone** (`--stone` → `--stone-5`): dark backgrounds, darkest to lightest
- **Parchment** (`--parchment` → `--parchment-3`): text colors, lightest to darkest
- **Torch** (`--torch`, `--torch-dim`, `--torch-glow`, `--torch-glow2`): amber accent — used for active states, glows, and the pledge mini-game heat progression

Always use these variables. Never introduce raw hex colors for UI elements.

### Typography

Two Google Fonts loaded in `index.html`:
- **Cinzel** — all labels, headings, buttons, nav (caps, spaced)
- **Crimson Text** — body copy, card titles, italic flavor text

### External APIs (`script.js`)

| API | Purpose | Auth |
|-----|---------|------|
| Twitch Embed (`embed.twitch.tv`) | Stream player + ONLINE/OFFLINE events | `TWITCH_CLIENT_ID` |
| Twitch Helix | VOD gallery when Twitch tab is offline | Client credentials (`TWITCH_CLIENT_ID` + `TWITCH_CLIENT_SECRET`) |
| YouTube IFrame API | Stream player | none |
| YouTube Data API v3 | Live check (polled every 5 min) | `YT_API_KEY` |
| RSS2JSON | YouTube VOD gallery via channel feed | none |
| Firebase Realtime DB | Global pledge oath counter | open read/write |

**Known issue:** `TWITCH_CLIENT_SECRET` and both API keys are hardcoded in `script.js`. A comment marks this for eventual migration to a serverless function. Do not rotate or redact them without a replacement in place.

### Key logic flows

**Live detection:**
- Twitch: Embed fires `Twitch.Embed.ONLINE` / `OFFLINE` events → `setTwitchLive()`
- YouTube: `checkYoutubeLive()` hits the Data API on load and every 5 minutes; compares against `youtubeLive` state before calling `setYoutubeLive()`

**Gallery visibility:** `updateGallery()` runs after every live-state change and on stream switch. Gallery is hidden while the active stream is live; shown (and lazy-loaded) when offline. Results are cached per-stream in `galleryLoadedFor`.

**Pledge mini-game:** 30 clicks reveal the "Enter the Keep" anchor (`#join-real-btn`). The button href is currently `PAYMENT_URL` — a placeholder for the real membership link. Each click also PATCHes Firebase to increment a global counter. Heat classes (`pledge-warm` at 8, `pledge-hot` at 16, `pledge-burning` at 24) are applied in the click handler.

**Stream switching:** `switchTo(stream)` toggles `.active` on both the nav buttons and the `.stream-pane` wrappers and updates ARIA attributes. The YouTube player is initialized lazily via `window.onYouTubeIframeAPIReady`; if a live video ID arrives before the player is ready, it's held in `pendingLiveVideoId`.

## Deployment

Static files served directly. The Twitch embed `parent` array in `script.js` is set to `['cooltower.tv', 'www.cooltower.tv', 'localhost']` — add any new dev origin here or the embed will be blocked.
