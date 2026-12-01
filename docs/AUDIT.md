# Croma — final audit report (phase 6)

Audit date: **2026-11-30**, on the production build (`npm run build && npm run preview`).
Every check is scripted and reproducible (`scripts/audit/*`, see CLAUDE.md → Audits).

## Summary

| Area | Result |
| --- | --- |
| Lighthouse 13.6 (12 routes × mobile/desktop = 24 runs) | **100 / 100 / 100 / 100 on all 24** (after fixing `/about-project`: 63–70 → 100) |
| Accessibility — axe-core, WCAG 2.0/2.1/2.2 A+AA + best practices | **0 violations** in 36 runs (12 routes × normal/reduced motion + /experience tabs + Spaces player) after 1 fix |
| Keyboard | Every route walked with Tab: **every stop has a visible focus indicator**, no traps |
| SEO / social / PWA (`audit:seo`) | **0 issues**: titles, descriptions, canonical, reciprocal hreflang, OG/Twitter per route, JSON-LD, sitemap ↔ noindex, robots, manifest (icons, maskable, screenshots, shortcuts), SW |
| Compatibility | 15 issues found and resolved (table in §4); device-emulation smoke test clean on 5 profiles |
| Performance | Shader work per frame −15% (benchmark), shared-context copy removed where it was costly; bundles code-split (three.js/omnitone never on first load) |
| Build | `npm run build`: 0 errors, 0 warnings, 0 hints |

## 1. Lighthouse

Simulated throttling (Lighthouse defaults), headless Chromium, local server. All routes in both
languages:

| Route | Device | Perf | A11y | Best pr. | SEO | LCP | TBT | CLS |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | mobile | 100 | 100 | 100 | 100 | 0.9 s | 10 ms | 0 |
| `/` | desktop | 100 | 100 | 100 | 100 | 0.3 s | 0 ms | 0 |
| `/es/` | mobile | 100 | 100 | 100 | 100 | 0.9 s | 0 ms | 0 |
| `/es/` | desktop | 100 | 100 | 100 | 100 | 0.5 s | 0 ms | 0 |
| `/experience/` | mobile | 100 | 100 | 100 | 100 | 0.9 s | 10 ms | 0 |
| `/experience/` | desktop | 100 | 100 | 100 | 100 | 0.2 s | 0 ms | 0.001 |
| `/es/experience/` | mobile | 100 | 100 | 100 | 100 | 0.9 s | 0 ms | 0 |
| `/es/experience/` | desktop | 100 | 100 | 100 | 100 | 0.2 s | 0 ms | 0.001 |
| `/spaces/` | mobile | 100 | 100 | 100 | 100 | 1.4 s | 0 ms | 0 |
| `/spaces/` | desktop | 100 | 100 | 100 | 100 | 0.5 s | 0 ms | 0 |
| `/es/spaces/` | mobile | 100 | 100 | 100 | 100 | 1.5 s | 10 ms | 0 |
| `/es/spaces/` | desktop | 100 | 100 | 100 | 100 | 0.3 s | 0 ms | 0 |
| `/spaces/metro-cdmx/` | mobile | 100 | 100 | 100 | 100 | 0.9 s | 0 ms | 0 |
| `/spaces/metro-cdmx/` | desktop | 100 | 100 | 100 | 100 | 0.5 s | 0 ms | 0 |
| `/es/spaces/metro-cdmx/` | mobile | 100 | 100 | 100 | 100 | 0.9 s | 0 ms | 0 |
| `/es/spaces/metro-cdmx/` | desktop | 100 | 100 | 100 | 100 | 0.5 s | 0 ms | 0 |
| `/about-project/` | mobile | 100 | 100 | 100 | 100 | 0.8 s | 0 ms | 0 |
| `/about-project/` | desktop | 100 | 100 | 100 | 100 | 0.2 s | 0 ms | 0 |
| `/es/about-project/` | mobile | 100 | 100 | 100 | 100 | 0.8 s | 0 ms | 0 |
| `/es/about-project/` | desktop | 100 | 100 | 100 | 100 | 0.4 s | 0 ms | 0 |
| `/press/` | mobile | 100 | 100 | 100 | 100 | 0.8 s | 0 ms | 0 |
| `/press/` | desktop | 100 | 100 | 100 | 100 | 0.5 s | 0 ms | 0 |
| `/es/press/` | mobile | 100 | 100 | 100 | 100 | 0.8 s | 10 ms | 0 |
| `/es/press/` | desktop | 100 | 100 | 100 | 100 | 0.2 s | 0 ms | 0 |

**Fixed during the audit**

- `/about-project` scored 63 (desktop) / 70 (mobile) on Performance: the case-study banner
  started at load and, as a *shared-context* engine, copied each WebGL frame into a 2D canvas.
  Without a GPU (Lighthouse, PageSpeed Insights) that copy is a synchronous readback → a long
  task every frame (TBT 8.7 s). The banner now uses its own context (it's the only canvas on
  the page) and starts on first interaction or 3.5 s after load → **100**.
- `/es/about-project` meta description was 178 characters → shortened (≤ 170).

## 2. Runtime performance

`npm run audit:perf` measures fps (mean and 1% low) and long tasks while each experience is in
use. **In this sandbox WebGL runs on SwiftShader (CPU)**, so the fps below are *not*
representative of real devices — they are recorded for completeness and to compare runs:

GPU: ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)  ⚠ software rendering — fps not representative

| Scenario | fps (mean) | fps (1% low) | long tasks | long-task ms |
| --- | --- | --- | --- | --- |
| Hero (cursor painting) | 5.0 | 3.3 | 0 | 0 |
| /experience (playing) | 5.2 | 3.0 | 23 | 4234 |
| /spaces scene (playing, turning) | 25.1 | 10.0 | 48 | 3277 |

To get real numbers: `HEADED=1 npm run audit:perf` on a mid-range laptop and with Chrome
remote debugging on a phone. Targets: ≥ 60 fps laptop, ≥ 30 fps phone. Both engines already
adapt: below 45 fps (hero/experience) or 50/28 fps (Spaces desktop/phone) they enter
low-power mode (lower resolution, fewer rings/particles) and show a badge.

**Optimizations made in this phase**

| Change | Effect |
| --- | --- |
| Hero/engine shader: everything that depends only on a drop's age (radius, ring width, amplitude envelope, core amplitude, dispersion) moved from the fragment shader (once per pixel per drop) to the CPU (once per drop per frame), via a third uniform array (192 + ~12 vectors, within WebGL2's guaranteed 224) | Same image, fewer ALU ops per pixel |
| Squared-distance early-out (no `sqrt` for pixels a drop can't reach); ring gaussians only evaluated near each ring's band; `1/width` hoisted | Fewer `exp` per pixel |
| Drops whose envelope is imperceptible are no longer uploaded | Less work in the long tail |
| **Combined** (controlled benchmark: 40 identical drops, 1280 px, forced readback, A/B against the previous commit) | **−15% GPU time per frame** (≈655 → ≈555 ms on CPU rendering) |
| `/about-project` banner: dedicated context + deferred start | No per-frame readback; TBT 8.7 s → 0 |

**Bundles** (gzip): first-load JS is the React runtime (65 kB, shared by every island) plus
small islands; everything heavy is on demand —

| Chunk | gzip | Loaded |
| --- | --- | --- |
| three.js | 126 kB | `/spaces/<scene>` after “Enter” only (not precached; cached on first use) |
| React client | 66 kB | first load (islands) |
| GSAP + ScrollTrigger | 45 kB | landing, on first scroll |
| omnitone | 18 kB | only for ambisonic (FOA) scenes |
| /experience app | 13 kB | /experience |
| Spaces player | 11 kB | after “Enter” |
| Lenis | 6 kB | landing, on first scroll |
| ChromaEngine | 5 kB | when an engine is created |

**Fonts**: one variable Geist file per subset (latin 29 kB, latin-ext 16 kB, loaded only if
needed via `unicode-range`), latin preloaded, `font-display: swap`, metric-matched fallback →
CLS 0 on every route.

## 3. Accessibility

- **axe-core** (`npm run audit:a11y`): 36 runs → **0 violations** after one fix:
  - WCAG 2.5.3 *Label in Name*: the EN/ES links showed “EN”/“ES” but were named
    “English”/“Español” → accessible name now “EN — English”.
- **Keyboard**: automated Tab walk on all 12 routes (focus always visible, no traps); /experience
  tabs (arrow keys, Home/End), keyboard piano (roving focus), Spaces (arrows turn, +/− zoom,
  Space play/pause); the photosensitivity notice is a modal dialog that receives focus.
- **Screen readers (basics)**: landmarks (banner, navigation ×2, main, contentinfo), one h1 per
  page, decorative canvases `aria-hidden`, toggles with `aria-pressed`, tabs with
  `role=tablist/tab/tabpanel`, live regions for notes (throttled) and Spaces captions, form
  errors with `role=alert`, external links announce “(opens in a new tab)” (added).
  *Not tested with VoiceOver/NVDA in this sandbox — do a 10-minute pass before submitting.*
- **Contrast**: AA everywhere (axe); reveals animate color instead of opacity where text must
  stay readable.
- **Reduced motion** (every section): hero → static poster; landing → no smooth scroll, no
  reveals; how-it-works → unpinned, final state; /experience → soft color field; Spaces → fewer
  particles, slower pulses, gyroscope never automatic; 404 → static. Verified by axe runs with
  `reducedMotion: 'reduce'` and the walkthroughs of previous phases.
- **Photosensitivity**: notices before /experience and Spaces; flash guard ≤ 3 bright flashes/s
  in code (both).

## 4. Compatibility

**How it was checked.** This sandbox can only run Chromium (Firefox/WebKit downloads are
blocked), so compatibility was covered three ways: (1) a line-by-line review of every Web API
the code uses against the support of Chrome, Safari macOS/iOS, Firefox and Chrome Android;
(2) `scripts/audit/devices.mjs` — device profiles (iPhone 13, Pixel 7, iPad) and desktop
profiles where the APIs Safari/Firefox lack are *removed* before the page loads, to prove the
fallbacks work; (3) the full functional walkthroughs of previous phases. **Real-device testing
is still required** (checklist at the end).

### Problems found and resolved

| # | Browser | Problem | Fix |
| --- | --- | --- | --- |
| 1 | Safari iOS | Web Audio is silenced by the ringer/silent switch | `navigator.audioSession.type = 'playback'` on first audio (Safari 16.4+) |
| 2 | Safari iOS | Microphone capture needs a record-capable audio session | `play-and-record` while the mic is on, back to `playback` after |
| 3 | Safari iOS < 16.4 | `screen.orientation` missing → gyroscope misaligned in landscape | Fallback to `window.orientation` |
| 4 | Safari iOS | Motion permission must be requested inside a tap | Requested synchronously in the “Enter” tap (before any `await`) |
| 5 | Safari (all) | No `requestIdleCallback` | Every use guarded with a `setTimeout` fallback (verified by removing the API in the device test) |
| 6 | Safari, Firefox | No `AudioListener.forwardX…` AudioParams (Firefox) | Falls back to `setOrientation()` |
| 7 | Safari | No Web MIDI | “Web MIDI isn’t available” message; computer + on-screen keyboard still work |
| 8 | Firefox | Web MIDI behind a site-permission prompt | Requested only on “Connect MIDI”; denied/none states explained |
| 9 | Safari iPhone | No element fullscreen | Fullscreen button hidden; webkit-prefixed API on iPad/macOS |
| 10 | Safari iOS | Video autoplay/texture rules | `playsinline` + `crossOrigin` + play inside the user gesture |
| 11 | All (Chrome low-latency canvases) | Reading a `desynchronized` WebGL canvas could return a stale frame | Capture uses `readPixels` right after rendering (phase 4) |
| 12 | All | Service-worker routes referenced outer constants (undefined inside `sw.js`) | Self-contained matchers (phase 5) |
| 13 | Firefox < 121, Safari < 15.4 | No `:has()` → header scrim over 360° stages missing | Cosmetic only; text keeps AA contrast via its own backgrounds |
| 14 | Older engines | No `@property` → reduced-motion color field changes without cross-fade | Graceful (still a soft field, just no interpolation) |
| 15 | All | WCAG 2.5.3: EN/ES links announced as “English/Español” while showing “EN/ES” | Accessible name now “EN — English” |

### Known risks to verify on real devices

- **Ambisonic (4-channel) video audio in Safari**: some engines downmix a `<video>`'s
  multichannel audio before Web Audio sees it. If Safari does, ship the Metro scene with a
  pre-rendered binaural stereo track for Safari (or as `audio: "stereo"`). Untested here.
- **60 fps** on a mid-range laptop and 30+ fps on phones: measured only on a software renderer
  here; run `HEADED=1 npm run audit:perf` on real hardware.
- **WebXR**: “Enter VR” appears only where `immersive-vr` is supported (Quest Browser, Chrome
  with a headset, visionOS Safari); not tested on a headset.
- **PWA install**: manifest, icons (incl. maskable), screenshots and shortcuts validated
  (`audit:seo`); Android “Install app” prompt and iOS “Add to Home Screen” need a real device.

### Real-device checklist (15 minutes per device)

1. `/` hero ripples follow the finger/cursor; sound toggle plays notes (iOS: also with the
   silent switch on).
2. `/experience`: notice → Your voice (sing a note: correct note shown) → Play (keys + chord) →
   Listen (pick a song) → My colors (save, reload, fingerprint PNG) → Capture.
3. `/spaces/metro-cdmx`: Enter → Motion (iOS permission prompt) → turn around; captions; slider.
4. Install the PWA, open it offline after one visit.
5. Turn on “Reduce motion” in the OS and reload each page.

**Device-emulation smoke test** (`node scripts/audit/devices.mjs`): iPhone 13 (Safari-like:
no Web MIDI, no `requestIdleCallback`, no fullscreen), Pixel 7, iPad (gen 7), desktop
Firefox-like (no `AudioListener` AudioParams) and desktop Safari-like — 7 routes each, the
/experience Play + MIDI flow and the Spaces player: **no page errors, no horizontal overflow**;
fallback messages shown; fullscreen hidden on the iPhone profile; Motion toggle only on touch
devices.

## 5. SEO, social and PWA

- Per-route **Open Graph images** (1200×630, generated at build): home, experience, spaces,
  about-project, press (EN/ES) and one per scene composed over its poster.
- `npm run audit:seo`: titles (10–70 chars), descriptions (50–170), canonical = page,
  `<html lang>` per locale, one h1, OG + Twitter tags with existing images, valid JSON-LD
  (WebSite + Person), **reciprocal hreflang** en/es/x-default on all 12 indexable pages,
  sitemap lists exactly the indexable pages (thank-you pages and 404 are noindex and excluded),
  robots points to the sitemap.
- **PWA**: manifest (standalone, theme/background black, 192/512 + maskable icons) now with
  **screenshots** (wide + narrow → richer install dialog on Android/desktop) and **shortcuts**
  (Experience, Spaces); service worker precaches the app shell, HTML network-first, offline
  after one visit (verified in phase 4). iOS: apple-touch-icon + `apple-mobile-web-app-*`
  meta; “Add to Home Screen” instructions behind the Install button. *Install prompts must be
  confirmed on a real Android phone and iPhone.*

## 6. Reproduce

```bash
npm run build && npm run preview          # terminal 1 (http://localhost:4321)
npm run audit:lighthouse                  # terminal 2
npm run audit:a11y
npm run audit:perf                        # HEADED=1 for your real GPU
node scripts/audit/devices.mjs
npm run audit:seo                         # no server needed
```

Raw reports: `audit-reports/` (gitignored).

---

## 7. Session 7 — the home as an "obra" (2026-11-30)

The home was rebuilt (gate, liquid-light world, acts, sound). Re-audited:

| Check | Result |
| --- | --- |
| `npm run build` | 0 errors · 0 warnings · 0 hints |
| `npm test` (physics of act III) | 19/19 pass |
| Lighthouse `/`, `/es/` (mobile + desktop) | **100 / 100 / 100 / 100** all four runs (mobile LCP 0.9 s, TBT ≤ 70 ms, CLS 0) |
| Lighthouse `/experience/`, `/spaces/`, `/spaces/metro-cdmx/`, `/about-project/`, `/press/` | 99–100 in every category (scene mobile perf 99) |
| `npm run audit:a11y` | 40 axe runs (now incl. home after the gate and act III slider, with/without reduced motion): **0 violations**; keyboard walk OK |
| `npm run audit:seo` | no issues |
| `scripts/audit/devices.mjs` | iPhone, Pixel, iPad, Firefox-like, Safari-like: no overflow, no page errors |
| Gate flows | iPhone profile (fluid at 1/8 res) and reduced motion (CSS color fields): no errors, acts and cues work |

Fixed during the audit: the world canvas was measured while hidden (1×1 px simulation ⇒ any
splat flooded the screen); act III spectrum labels inherited the bar's opacity (contrast 4.26:1
→ fixed); the phone header wrapped "Lista de espera" (now nowrap, icon-only sound button below
520 px, no nav link below 400 px); press screenshots regenerated for the new home.

How Lighthouse stays at 100 with a WebGL fluid and a synthesized piece: nothing heavy starts
before intent — GL context, 11 shader programs (one per task, parallel compile) and the offline
render of the provisional piece (node graphs built in chunks, rendered off the main thread)
begin on the first pointer/key/wheel event or 3.5 s after load, behind the gate, whose text is
the LCP. No audio file is requested while `piece.json` / `narration.json` say provisional.

Fluid frame rate can't be measured here (SwiftShader). On real hardware run
`HEADED=1 npm run audit:perf` (scenarios now include "Home — liquid light" and "Home — act II");
the engine steps quality down by itself below 45 fps (Jacobi iterations → DPR → resolution → bloom).

---

## 8. Session 8 — act IV "Say your name" (2026-12-01)

| Check | Result |
| --- | --- |
| `npm run build` | 0 errors · 0 warnings · 0 hints |
| `npm test` | 30/30 (19 physics + 11 voice analysis / typed-name plans) |
| Lighthouse `/`, `/es/` | 100 / 100 / 100 / 100 mobile + desktop (one noisy `/` mobile run at 87 re-ran twice at 100, TBT 0) |
| `npm run audit:a11y` | 44 axe runs (adds act IV typing form and finished portrait, ± reduced motion): 0 violations; keyboard walk OK |
| `npm run audit:seo` | no issues |
| Flows (Chromium) | typed name → portrait, download, re-sign, story format; fake microphone (keyboard tap on Space) → portrait in Spanish; 6-s story video recorded (H.264 here) — no console errors |

The act's code (analysis, renderer, recorder) is in its own lazy chunks, prefetched only when
the act is within 800 px, so the home's initial load is unchanged. Portrait renders step the
fluid 8 times per frame offscreen (CPU-only WebGL here: ≈ 20–30 s per 2160×2700 portrait; a real
GPU takes a second or two). Video frame rate depends on the GPU (30 fps target).

