# CLAUDE.md — Croma

> Keep this file current. **Update it at the end of every session** (structure, decisions, roadmap status).

## Vision

**Croma** (provisional name) is a web platform that lets anyone *experience synesthesia* —
specifically **chromesthesia**, seeing sound as color. It is created by **Marcus Escalona**:
physicist, musician, audio engineer and developer, who has synesthesia himself. The colors
are his.

The goal is to compete for **Webby Awards, Awwwards, FWA and CSS Design Awards**. Every
decision is held to award level: impeccable aesthetics, 60 fps, accessible (WCAG 2.2 AA),
Lighthouse ≈ 100. It ships as an installable **PWA** (not an app-store app).

Aesthetic: pure black (`#000`), Apple-like minimalism, light as the only ornament.

## Stack (do not change)

| Concern | Choice |
| --- | --- |
| Framework | **Astro 5** + **TypeScript strict**. React islands **only** where there is interaction. |
| Graphics | **WebGL2, no libraries** for the hero and the color engine. three.js is allowed **only** in `/spaces` (phase 5). |
| Audio | **Web Audio API**, native. |
| PWA | `@vite-pwa/astro` (Workbox `generateSW`). |
| Hosting | **Netlify** (`netlify.toml`). |
| Package manager | **npm**. Node ≥ 22.18 (native TS type stripping is used by `scripts/generate-icons.mjs`). |
| Font | **Geist** variable, self-hosted in `public/fonts/` (OFL). |
| Motion | **GSAP + ScrollTrigger + Lenis**, lazy-loaded (`src/scripts/motion.ts`), off with reduced motion. |
| Forms | **Netlify Forms** (no backend). |
| SEO | `@astrojs/sitemap` (i18n), `robots.txt` endpoint, JSON-LD (WebSite + Person), per-locale OG images. |

## Structure

```
src/
  config/
    brand.ts            ← ALL brand text/colors/links. Rename the product here only.
    synesthesia-map.ts  ← Marcus's map: 12 notes → hex, per-octave params, optional per-timbre.
                          ⚠ PROVISIONAL values until phase 2.
    hero-tuning.ts      ← HERO_TUNING: every knob of the hero effect.
    features.ts         ← FEATURES flags (experience, spaces): false ⇒ "Coming soon" pills;
                          true ⇒ real links to /experience/ and /spaces/ (per locale).
  engine/               ← UI-independent engine (no DOM except its canvas).
    ChromaEngine.ts     ← WebGL2 renderer. API: new ChromaEngine(canvas, opts), emit(), start(),
                          stop(), resize(), destroy(), setTuning(partial), now(), liveDrops.
                          Option `sharedContext` renders via the shared offscreen core.
    gl-core.ts          ← GLCore (context + program + draw). Dedicated (hero, 404) or the
                          single shared offscreen core (acquireSharedCore/releaseSharedCore).
    shaders.ts · color.ts · music.ts · audio/Voice.ts · index.ts
  components/
    Header.astro        ← fixed header: logo, links (Experience, Spaces, About, Waitlist),
                          EN/ES, sound toggle. Phones show only Waitlist.
    Hero.astro + HeroCanvas.tsx (client:load) + hero/hero-controller.ts
    sections/
      Synesthesia.astro ← "What is synesthesia?" word-by-word reveal; [word|NOTE] keywords.
      Story.astro       ← "This is how I see it" (#about) + NoteKeyboard island.
      HowItWorks.astro  ← pinned 3-step Sound → Frequency → Color (canvas 2D wave).
      Teaser.astro      ← #experience: mockup driven by a ChromaEngine melody + FeatureCta.
      Spaces.astro      ← #spaces: black poster with slow deep waves + FeatureCta.
      Waitlist.astro    ← Netlify Forms (email, language, synesthesia y/n/unsure, honeypot).
    NoteKeyboard.tsx    ← 12-key color keyboard (client:visible): engine ripple + synth note.
    FeatureCta.astro    ← "Coming soon" pill or live link (from FEATURES) + secondary link.
    SoundToggle.tsx · InstallButton.tsx · Footer.astro · Home.astro · ThanksPage.astro
  lib/
    sound-store.ts      ← global sound on/off shared between islands.
    lazy-engine.ts      ← mountLazyEngine(): creates a ChromaEngine only near the viewport.
    rich-text.ts        ← parses "[word|NOTE]" → colored words.
  scripts/
    motion.ts           ← Lenis + GSAP/ScrollTrigger (lazy), reveals ([data-reveal]),
                          word scrub ([data-words]), smooth anchors; onMotionReady(cb).
    how-it-works.ts · teaser.ts · spaces.ts · not-found.ts
  i18n/                 ← en.ts, es.ts (typed by types.ts), index.ts helpers.
  layouts/Base.astro    ← <head>, SEO, hreflang, OG, JSON-LD, SW registration.
  pages/  index (EN "/") · es/index ("/es/") · thanks + es/thanks (form no-JS fallback,
          noindex) · 404 (engine draws a subtle "404"; ES copy on /es/* paths) · robots.txt.ts
  styles/global.css     ← tokens, fonts, layout primitives (.container/.section/.eyebrow/.cta),
                          island styles.
scripts/generate-icons.mjs ← PWA icons + OG images (og.png EN, og-es.png ES, with text via
                          opentype.js + Geist TTF from the `geist` devDependency).
public/                 ← fonts, favicon.svg. public/icons/ is generated (gitignored).
netlify.toml            ← build, security headers (CSP…), cache headers.
```

## How the hero works

1. `hero-controller.ts` smooths the pointer with a frame-rate-independent lerp (`cursorLerp`).
2. Every `dropSpacing` CSS px of brush travel (max `maxDropsPerSecond`) it emits a drop:
   **X → 2-octave C-major pentatonic (C3 … C5)**, **Y → brightness**, **speed → velocity**.
3. `ChromaEngine.emit()` writes into a **64-slot ring buffer**; each frame live drops are
   compacted into `uDrops[64]` (xy, t0, scale) + `uColors[64]` (linear rgb, amplitude).
4. Fragment shader (CSS-px space ⇒ always circular): per drop, 1–4 concentric gaussian rings
   + core glow, exponential decay of amplitude and thickness, per-channel radius offsets
   (chromatic dispersion), signed-height cross-term interference, additive light,
   `1 − exp(−c·exposure)` tone mapping, grain + triangular dither (pure black stays `#000`).
5. Idle: after `idleDelay` s without input, faint random drops near the centre.
6. Perf: DPR cap 1.75, adaptive resolution (never below 50%), async shader compile
   (`KHR_parallel_shader_compile`), pauses on `document.hidden` / off-screen, skips GPU work
   when nothing is alive, zero allocations per frame, context-loss recovery.
7. Fallbacks: `prefers-reduced-motion` or no WebGL2 or no JS ⇒ static poster
   (gradient built from `synesthesia-map.ts`).

Dev console: `window.__croma.setTuning({ exposure: 2 })` (dev only).

### Performance strategy (Lighthouse 100 on mobile)

Nothing below the fold costs anything at load:
- Hero GL context: created on first interaction or when the idle breathing is due (~4 s).
- Section engines (`mountLazyEngine`): only when within 200 px of the viewport; paused off-screen;
  all render through **one shared offscreen WebGL2 context** (`gl-core.ts`) and blit into their
  own 2D canvas ⇒ the page never holds more than 2 contexts (hero + shared).
- GSAP/ScrollTrigger/Lenis: dynamic import on first scroll/wheel/touch/key (or 3.5 s after load).
  Content is never hidden before GSAP runs (no CSS pre-hiding) ⇒ no-JS / slow-JS safe.
- Reveals use color, not opacity, where text must keep AA contrast (word scrub).

### Responsive

375 px → 2560 px. Phones: header shows Waitlist only; pinned How-it-works shows only the
active step's body. ≥ 1920 px / ≥ 2400 px: wider `--max` and a larger root font size so
rem-capped type scales with the screen.

## Conventions

- **No hard-coded brand or copy.** Brand → `brand.ts`. Copy → `i18n/en.ts` + `i18n/es.ts`
  (both must satisfy `Dictionary`). English at `/`, Spanish at `/es/`.
- **No hard-coded colors for sound.** Always go through `synesthesia-map.ts` / `engine/color.ts`.
- Engine code must stay **UI-agnostic** (it will be fed by audio analysis in `/experience`).
- Render loops: **no allocations**, no closures created per frame, typed arrays preallocated.
- React only for interactive islands; prefer `client:idle`/`client:visible` unless it must be
  interactive immediately.
- CSS: component-scoped `<style>` in `.astro`; island styles in `global.css`. Tokens in `:root`.
- Rich text keywords in copy: `[word|NOTE]` → tinted with that note's color.
- New sections: `<section class="section" id aria-labelledby>`, inner `.container`,
  `data-reveal` on blocks to fade in. Placeholders start with `[Placeholder` (rendered dashed).
- Commits: conventional commits (`feat:`, `fix:`, `perf:`, `docs:`, `chore:`…).

## Quality rules (definition of done)

- `npm run build` passes with **0 errors, 0 warnings, 0 hints** (`astro check` runs in build).
- Lighthouse desktop 100/100/100/100; mobile perf ≥ 95 on real hardware.
- 60 fps on a mid-range laptop; no long tasks > 50 ms caused by our code.
- WCAG 2.2 AA: contrast, keyboard operability, visible focus, `prefers-reduced-motion`,
  decorative canvas `aria-hidden`, toggle buttons with `aria-pressed`.
- Sound is **off by default**, never clips (limiter), max 8 voices.
- Test in Chrome, Safari (macOS + iOS), Firefox; touch + mouse.

## Commands

```bash
npm install
npm run dev       # generates icons, then astro dev (http://localhost:4321)
npm run build     # icons + astro check + astro build → dist/
npm run preview   # serve dist/ (service worker active here, not in dev)
```

## Roadmap

1. **Base + hero + PWA** — ✅ done (session 1).
   Astro + TS, ChromaEngine (WebGL2), Voice synth, hero, header/footer, i18n EN/ES,
   PWA (manifest, generated icons, SW), Netlify config.
2. **Marcus's real colors** — ⏳ pending (needs Marcus). Replace `synesthesia-map.ts` (notes,
   octave curve, timbres) with Marcus's actual perception; re-tune `HERO_TUNING` against them.
3. **Full landing** — ✅ done (sessions 2–3), copy placeholders pending (see below).
   Synesthesia, Story + keyboard, pinned How-it-works, Experience teaser, Spaces teaser,
   Waitlist (Netlify Forms), footer, 404, sitemap/robots/JSON-LD/OG, shared WebGL context,
   large-display scaling. Lighthouse 100/100/100/100 mobile + desktop (local CLI, `/` and `/es/`).
4. **Platform `/experience`** — mic / file / MIDI input → pitch + timbre analysis → ChromaEngine.
   When it ships: `FEATURES.experience = true`.
5. **360° Spaces `/spaces`** — immersive scenes (three.js allowed here only).
   When it ships: `FEATURES.spaces = true`.
6. **Polish & awards submission** — perf/a11y audits, OG/press kit, case-study video, submissions.

### Open items / notes

- `BRAND.siteUrl` is a placeholder (`https://croma.netlify.app`) — set the real domain
  (canonical, hreflang, sitemap, robots and OG URLs all derive from it).
- Copy Marcus must write: `story.paragraphs` (3 placeholders) in `i18n/en.ts` + `es.ts`.
  Copy Marcus should review (drafted by Claude): synesthesia statement, story title, how
  steps, teaser/spaces body copy, waitlist, 404.
- Fact to verify with a source: `synesthesia.notes[1]` (TODO in both dictionaries).
- Netlify Forms: after the first deploy, enable form detection in the Netlify UI
  (Forms → Enable) and set up email notifications for the `waitlist` form.
- Waitlist submit only works on Netlify (locally it shows the error state — expected).
