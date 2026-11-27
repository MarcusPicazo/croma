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

## Structure

```
src/
  config/
    brand.ts            ← ALL brand text/colors/links. Rename the product here only.
    synesthesia-map.ts  ← Marcus's map: 12 notes → hex, per-octave params, optional per-timbre.
                          ⚠ PROVISIONAL values until phase 2.
    hero-tuning.ts      ← HERO_TUNING: every knob of the hero effect.
  engine/               ← UI-independent engine (no DOM except its canvas).
    ChromaEngine.ts     ← WebGL2 renderer. API: new ChromaEngine(canvas, opts), emit(), start(),
                          stop(), resize(), destroy(), setTuning(partial), now(), liveDrops.
    shaders.ts          ← GLSL ES 3.00 (fullscreen triangle + ripple fragment shader).
    color.ts            ← note/octave/timbre → linear RGB (allocation-free).
    music.ts            ← pentatonic scale, x → note, note → frequency.
    audio/Voice.ts      ← Synth (8-voice pool) + Voice (sine + light bell FM, ADSR, LPF,
                          generated-IR convolver reverb, limiter).
    index.ts            ← public exports.
  components/
    Hero.astro          ← hero markup + styles + static poster.
    HeroCanvas.tsx      ← React island (client:load), thin wrapper.
    hero/hero-controller.ts ← pointer → brush (lerp) → drops, idle breathing, sound.
    Header.astro, Footer.astro, Home.astro
    SoundToggle.tsx     ← island (client:idle), aria-pressed.
    InstallButton.tsx   ← island (client:idle), beforeinstallprompt / iOS instructions.
  lib/sound-store.ts    ← global sound on/off store shared between islands.
  i18n/                 ← en.ts, es.ts (typed by types.ts), index.ts helpers.
  layouts/Base.astro    ← <head>, SEO, hreflang, OG, SW registration.
  pages/index.astro (EN, "/")   pages/es/index.astro (ES, "/es/")
  styles/global.css     ← tokens, fonts, base, island styles.
scripts/generate-icons.mjs ← renders PWA icons + OG image procedurally (runs in predev/build).
public/                 ← fonts, favicon.svg, robots.txt. public/icons/ is generated (gitignored).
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

## Conventions

- **No hard-coded brand or copy.** Brand → `brand.ts`. Copy → `i18n/en.ts` + `i18n/es.ts`
  (both must satisfy `Dictionary`). English at `/`, Spanish at `/es/`.
- **No hard-coded colors for sound.** Always go through `synesthesia-map.ts` / `engine/color.ts`.
- Engine code must stay **UI-agnostic** (it will be fed by audio analysis in `/experience`).
- Render loops: **no allocations**, no closures created per frame, typed arrays preallocated.
- React only for interactive islands; prefer `client:idle`/`client:visible` unless it must be
  interactive immediately.
- CSS: component-scoped `<style>` in `.astro`; island styles in `global.css`. Tokens in `:root`.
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
2. **Marcus's real colors** — ⏳ next. Replace `synesthesia-map.ts` (notes, octave curve,
   timbres) with Marcus's actual perception; re-tune `HERO_TUNING` against them.
3. **Full landing** — story of chromesthesia, Marcus's bio, how it works, CTA to /experience.
4. **Platform `/experience`** — mic / file / MIDI input → pitch + timbre analysis → ChromaEngine.
5. **360° Spaces `/spaces`** — immersive scenes (three.js allowed here only).
6. **Polish & awards submission** — perf/a11y audits, OG/press kit, case-study video, submissions.

### Open items / notes

- `BRAND.siteUrl` is a placeholder (`https://croma.netlify.app`) — set the real domain.
- OG image is the procedural ring mark without text; a designed one comes in phase 3/6.
- Lighthouse mobile in the cloud sandbox scores ~91 because WebGL runs on SwiftShader
  (CPU) under 4× throttling; verify on real devices.
