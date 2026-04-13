# Anti-Scroll Everything

> A Chrome browser extension that strips doomscrolling mechanics from YouTube and Instagram leaving only what you need to browse with intent.

---

## Motivation

Modern social media platforms are engineered to maximise session time, not user value. Infinite scroll, algorithmic shelves, autoplay, and discovery surfaces like Shorts and Reels are dark patterns more than features. This extension removes them surgically, leaving the platforms functional but not addictive. Yes, this measure is brutal, but this is what it had to come to. Since this has helped me personally, I hope other users can benefit too. 

The design constraint is precise: **nothing that serves intentional use is removed**. Search is untouched. Video playback is untouched. Profiles are untouched. Only the machinery of passive consumption is stripped out.

---

## What It Does

### YouTube

| Surface | Action |
|---|---|
| Homepage feed | Capped at 6 videos. Refresh available after a 5-minute cooldown. Your attention span will thank you. |
| Shorts — nav, homepage shelf, channel tab, reel items | Removed entirely |
| Search results — Shorts results | Scroll-locked: you can view a Short if you searched for it, but cannot scroll past it into the Shorts feed |
| Watch page sidebar | Capped at 6 recommendations |
| Watch page end screen overlays | Removed |
| Autoplay widget | Removed |
| Topic/chip filter bar | Removed |
| Notification bell, voice search, Create button | Removed |

### Instagram

| Surface | Action |
|---|---|
| Homepage feed | Capped at 6 posts. Scroll-locked at the boundary. Refresh after 5-minute cooldown. |
| Reels tab | Removed from nav. `/reels` redirects to homepage. |
| Explore tab | Removed from nav. `/explore` redirects to homepage. |
| Shop tab | Removed from nav |
| Suggested posts in feed | Hidden |
| Reel posts inside the feed | Hidden |
| Search | Untouched |
| Profiles | Untouched |

---

## Architecture

A Chrome Manifest V3 extension. I've approached simplicity. No backend, no accounts, no data collection. One content script and one stylesheet per platform.

```
extension/
├── manifest.json              # MV3 config — permissions, host matches, content scripts
├── background.js              # Service worker — install events only
├── content/
│   ├── youtube.js             # YouTube DOM logic
│   ├── youtube.css            # YouTube element removal
│   ├── instagram.js           # Instagram DOM logic
│   └── instagram.css          # Instagram element removal
└── popup/
    ├── popup.html             # Per-platform on/off toggles
    └── popup.js               # Reads/writes chrome.storage.sync
```

### Key Technical Decisions

**MutationObserver + rAF throttle** — Both platforms are React/Polymer SPAs that inject content asynchronously. A one-time DOM scan on load misses lazy-loaded posts, nav tabs injected after hydration, and sidebar content. A MutationObserver on `document.body` re-runs `applyRules()` on every DOM change, throttled through `requestAnimationFrame` to avoid thrashing.

**SPA navigation interception** — YouTube and Instagram use `history.pushState` for in-app navigation without page reloads. The extension intercepts `pushState` and listens for `popstate` to detect route changes and re-apply rules on every navigation.

**Scroll lock** — Hiding DOM elements with `display: none` does not reduce document height, so the page remains scrollable into hidden content. Both platforms use a `scroll` event listener that enforces a hard document-absolute ceiling at the banner position, snapping the viewport back instantly if the user scrolls past it.

**Selector resilience on Instagram** — Instagram generates obfuscated CSS class names (e.g. `_aatb_cftj`, `x1qjc9v5`) that change on every deploy. Every selector in the Instagram implementation targets `aria-label`, `role`, `href`, or structural DOM position and never class names. Nav links use exact `href` matches scoped to `nav` elements, not wildcards, to avoid matching internal API and CDN URLs that happen to contain the same path strings.

---

## Installation

1. Download and unzip the extension package
2. Go to `chrome://extensions`
3. Enable **Developer mode** (top right)
4. Click **Load unpacked** → select the `extension/` folder
5. Navigate to `youtube.com` or `instagram.com`

To update after a code change: hit the refresh icon on the extension card in `chrome://extensions`.

---

## Limitations & Known Issues

- **Refresh timer is localStorage-based** — the 5-minute cooldown can be bypassed by clearing browser storage. A server-side timer would be tamper-resistant (planned for v2).
- **Instagram selector drift** — Meta redeploys frequently. Structural selectors are resilient but not immune. If something breaks, inspect the element and check whether its `aria-label` or `href` has changed.
- **YouTube ad injection** — Promoted cards sometimes use non-standard element types that the video counter skips, which can result in slightly fewer than 6 real videos showing.
- **No cross-device sync** — the cooldown timer is local to the browser session.

---

## Roadmap/ WHAT'S NEXT for ANTI-SCROLL?

**v0.2 — Backend**
- FastAPI (Python) server for tamper-resistant timer enforcement and cross-session state
- C++ analytics module via `pybind11` for local session tracking without external data transmission

**v0.3 — Platform expansion**
- X / Twitter: cap home feed, remove For You tab, keep Following only
- Reddit: remove r/popular and r/all, subscribed subreddits only

**v0.4 — Session budgeting**
- Configurable daily time limits per platform via `chrome.alarms`
- Usage dashboard in the popup

---

## File Reference

| File | Responsibility |
|---|---|
| `content/youtube.js` | Feed capping, Shorts removal, sidebar limit, scroll lock on search Shorts, SPA nav interception |
| `content/youtube.css` | Structural removal of Shorts shelves, nav clutter, chips, end cards |
| `content/instagram.js` | Feed capping, scroll lock, page redirects, nav cleanup, observer |
| `content/instagram.css` | Nav link removal, Reel/Suggested post hiding |
| `popup/popup.js` | Per-platform enable/disable toggle with `chrome.storage.sync` |
| `manifest.json` | Host permissions for `youtube.com` and `instagram.com`, MV3 service worker declaration |

---

*Built as a personal tool and learning project. Not affiliated with Google or Meta.*
