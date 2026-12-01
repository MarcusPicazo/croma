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
| Graphics | **WebGL2, no libraries** for the hero and the color engine. **three.js only in `/spaces`**, dynamic-imported after "Enter" (own chunk, never precached). |
| Spatial audio | **omnitone** (FOA AmbiX → binaural), dynamic-imported only for `foa-ambix` scenes. |
| Audio | **Web Audio API**, native; one shared `AudioContext` (`engine/audio/context.ts`). Pitch detection: **pitchy** (McLeod). |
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
    hero-tuning.ts      ← HERO_TUNING: knobs of the ripple engine (ChromaEngine: /experience, 404, case banner).
    fluid-tuning.ts     ← FLUID_TUNING: every knob of the home's liquid light (FluidEngine).
    sound-colors.ts     ← Spaces: sound type → color/shape/band/names (⚠ PROVISIONAL), BAND_COLORS;
                          home: STEM_KINDS + STEM_STYLES (how each stem injects light: pool/ribbon/
                          drop/spark/mist, gates, onsets, pan).
    og-routes.ts        ← OG image texts per route (read by the Node build script) + path helpers.
    features.ts         ← FEATURES flags (experience, spaces) — legacy, both true.
  engine/               ← UI-independent engine (no DOM except its canvas).
    ChromaEngine.ts     ← WebGL2 renderer. API: new ChromaEngine(canvas, opts), emit(), start(),
                          stop(), resize(), destroy(), setTuning(partial), now(), liveDrops.
                          Option `sharedContext` renders via the shared offscreen core.
                          setPalette(hexes|null) (user maps), snapshot() (capture via readPixels),
                          low-power mode < 45 fps (onLowPower: lower DPR, one ring fewer).
    gl-core.ts          ← GLCore (context + program + draw). Dedicated (hero, 404, /experience)
                          or the single shared offscreen core (acquireSharedCore/releaseSharedCore).
    audio/context.ts    ← shared AudioContext + unlockAudioOnGesture() (iOS resume on gesture).
    audio/Voice.ts      ← Synth/Voice (`force` option bypasses the throttle for keyboards/MIDI).
    fluid/FluidEngine.ts← stable fluids (WebGL2): batched splats, curl, vorticity confinement,
                          divergence, Jacobi pressure (20 it.), gradient subtract, advection, dye that
                          fades slowly, bloom (prefilter + 2× separable blur, half res), composite:
                          B-spline upscale + ring/spark accents + exposure + desaturation + ACES +
                          vignette + grain/dither. Sim at 1/4 (desktop) or 1/8 (phones) of CSS px,
                          dye ×2. API: splat/ink/force/accent (CSS px), setFade, setTuning. Adaptive
                          quality < 45 fps (iterations → DPR → resolution → bloom), sleeps when idle,
                          programs compiled one per task (KHR_parallel_shader_compile).
    fluid/shaders.ts
    shaders.ts · color.ts (buildPalette) · music.ts · index.ts
  content/spaces/       ← one JSON per Synesthetic Space (schema in src/content.config.ts).
  content/piece.json    ← act II piece: provisional flag, duration, stems paths, cues {time,text_en,text_es},
                          firstNote (gate) / lastNote (credits).
  content/narration.json← act I narration: audio path (null ⇒ silent placeholder) + WebVTT per locale.
  audio/                ← home audio (framework-agnostic):
    mixer.ts            ← Mixer: music (duck) + narration + ui → master (volume × on) → glue compressor
                          → limiter (−1.5 dBFS); meter for living type. Routes the Synth (routeSynthTo).
    piece-player.ts     ← PiecePlayer: 5 stems as AudioBuffers, sample-locked; play/seek (crossfade
                          between playback groups)/pause (fade); per-stem AnalyserNode: RMS, onsets,
                          pitch (pitchy). Real stems decoded with OfflineAudioContext (no gesture).
    provisional-piece.ts← ≈2-min A-minor piece synthesized offline (OfflineAudioContext, 22.05 kHz mono,
                          chunked node creation) until the real stems exist.
    piece-config.ts · narration.ts (WebVTT parser incl. inline word timestamps, silent clock, ducking)
  name/                 ← act IV "Say your name" (framework-agnostic, lazy-loaded chunks):
    analyse.ts          ← local analysis of a take: frames 2048/512 → RMS, pitch (pitchy), spectral
                          centroid (own radix-2 FFT), voiced span, syllables (energy peaks, ±25 ms
                          smoothing), contour, dominant note, direction, energy, brightness, seed (FNV).
    from-text.ts        ← typed names: deterministic plan (vowel-group syllables, A-minor pentatonic
                          pitches) sung offline by a formant synth → same analysis as a real voice.
    compose.ts          ← PortraitScore: the voice as a score of light (path from contour/direction,
                          3 strands: note, note deeper, octave; syllables → drops + rings; dominant →
                          pool). Seeded ⇒ same voice, same portrait. Also used for the page "echo".
    portrait.ts         ← renderLight (FluidEngine manual mode, fixed size, 8 steps per frame, never
                          blocks), sign, toPng, recordVideo (6 s 1080×1920, canvas + voice + chord →
                          MediaRecorder; H.264/AAC MP4 when available, else WebM).
    signature.ts        ← FORMATS (post 2160×2700, story 1080×1920 with IG safe zones) + drawSignature.
    describe.ts         ← EN/ES text description ("Your name sounds like A3: deep blue ribbons rising…").
    recorder.ts         ← NameRecorder: getUserMedia → MediaRecorder (in memory) + analyser (pitch,
                          RMS, F1/F2 bands); never routed to speakers, mic released after each take.
  physics/light.ts      ← act III physics: f·2ⁿ → visible band, λ = c/f, CIE 1931 spectral locus →
                          sRGB with hue-preserving (OKLCh cusp) gamut mapping, OKLab hue agreement.
                          Self-contained; tested by tests/light.test.ts (npm test).
  home/                 ← home controllers (no React): home.ts (orchestration), gate.ts, world.ts
                          (FluidEngine or CSS color fields; cursor force + notes), stem-ink.ts (stems →
                          light), acts.ts (scroll/time logic of every act + living type), cursor.ts,
                          ui-sound.ts, note-bus.ts (last note heard → cursor color, page flow),
                          name-act.ts (act IV UI: hold/tap to speak, type instead, live voice in the
                          fluid, reveal with voice + chord, download/share/video, prefetch near view).
  spaces/               ← Spaces logic, framework-agnostic (no React):
    player.ts           ← SpacePlayer (three.js): inverted sphere + VideoTexture/CanvasTexture,
                          pulse pool (rings/glow/sparkle/burst shaders), band particles, edge
                          indicators, captions, gyro, WebXR, low-power, pause when hidden.
    audio.ts            ← SpaceAudio: limiter + analyser bands (low/mid/high), stereo or FOA.
    procedural.ts       ← placeholder: equirect painter + HRTF-spatialized synthesized soundscape.
    controls.ts         ← LookControls: drag/inertia, pinch/wheel FOV, arrows, gyro (iOS permission).
    shaders.ts · geometry.ts (yaw/pitch ↔ vector) · event-style.ts · captions.ts (live + WebVTT)
    timeline.ts · source.ts (2K/4K/placeholder policy) · scenes.ts (getCollection) · types.ts
  dev/spaces-editor.astro ← DEV-ONLY editor page (injected by astro.config `croma-dev-routes`).
  experience/           ← /experience logic, framework-agnostic (no React):
    stage.ts            ← Stage: dedicated ChromaEngine, or a soft color field (reduced motion /
                          no WebGL2); FlashGuard on every drop; arm() creates the GL lazily; capture().
    flash-guard.ts      ← ≤ 3 bright flashes per rolling second (others softened), ≤ 14 drops/s.
    mic.ts              ← MicAnalyser: getUserMedia → AnalyserNode → pitchy; RMS dBFS; never
                          recorded/sent, not routed to speakers.
    file-player.ts      ← FilePlayer: local file (object URL) → AnalyserNode; per-octave onset +
                          dominant frequency (parabolic peak).
    midi.ts             ← Web MIDI note-on (requested on click only).
    my-map.ts           ← user map: localStorage (try/catch), JSON export, fingerprint PNG.
    notes.ts · readout.ts (DOM-direct note readout + throttled SR announcements) · download.ts
  components/
    Header.astro        ← fixed header: logo, links (/experience, /spaces, /about-project, #waitlist),
                          EN/ES, SoundControls (mute + volume, always visible). Phones: Waitlist only.
    home/               ← the home "obra": Gate, World (fixed canvas + field + cursor), ActSilence (I),
                          ActWorld (II), ActPhysics (III, numbers computed at build), ActYourTurn (IV,
                          "Say your name": hold button, typing form, result panel), Rooms, Credits.
    sections/Waitlist.astro ← Netlify Forms (email, language, synesthesia y/n/unsure, honeypot).
    SoundControls.tsx   ← SoundToggle + volume range (sound-store; volume remembered in localStorage).
    ExperiencePage.astro← /experience page (header without section nav, island, no footer).
    experience/         ← React UI for /experience (client:load): Experience.tsx (shell:
                          notice, tabs, stage, capture, fullscreen, drag & drop), VoicePanel,
                          PlayPanel, ListenPanel, ColorsPanel, context.ts.
    case/               ← AboutProject.astro (/about-project case study), PressKit.astro (/press).
    spaces/             ← SpacesGallery.astro (/spaces), SpacePage.astro + SpaceView.tsx (player UI,
                          client:load, SSR pre-screen), SpaceEditor.tsx (dev only).
    SoundToggle.tsx · InstallButton.tsx · Footer.astro · Home.astro · ThanksPage.astro
  lib/
    sound-store.ts      ← global sound on/off + volume shared between islands.
    lazy-engine.ts      ← mountLazyEngine(): creates a ChromaEngine only near the viewport.
    rich-text.ts        ← parses "[word|NOTE]" → colored words.
  scripts/
    motion.ts           ← Lenis + GSAP/ScrollTrigger (lazy), reveals ([data-reveal]),
                          word scrub ([data-words]), smooth anchors; onMotionReady(cb).
    page-flow.ts        ← page transitions: the last note's color flows into the next page
                          (cross-document View Transitions; color wash fallback; none with reduced motion).
    case-banner.ts · not-found.ts
  i18n/                 ← en.ts, es.ts (typed by types.ts), index.ts helpers, press-descriptions.ts
                          (50/200-word EN/ES descriptions shared by /press and docs/SUBMISSIONS.md).
  layouts/Base.astro    ← <head>, SEO, hreflang, OG, JSON-LD, SW registration.
  pages/  index (EN "/") · es/index ("/es/") · experience + es/experience · spaces/ (index, [scene],
          captions/[file].ts → /spaces/captions/<slug>.<lang>.vtt) + es/spaces · thanks + es/thanks (form no-JS fallback,
          noindex) · about-project + es/about-project · press + es/press ·
          404 (engine draws a subtle "404"; ES copy on /es/* paths) · robots.txt.ts
  styles/global.css     ← tokens, fonts, layout primitives (.container/.section/.eyebrow/.cta),
                          island styles.
  styles/experience.css ← /experience (stage, dock, tabs, piano, transport, color map, notice).
  styles/spaces.css     ← /spaces gallery + player.
docs/SPACES.md          ← how to add a scene: record, export, ffmpeg 2K/4K, hosting (costs), editor.
docs/SUBMISSIONS.md     ← awards entry texts, categories, checklist (TODOs to verify).
docs/CONTENT-TODO.md    ← audio deliverables (exact formats) + every provisional text to replace.
tests/light.test.ts     ← physics tests (node --test, native TS stripping): npm test.
tests/name.test.ts      ← act IV: FFT, centroid, pitch/direction/syllables, determinism, typed plans.
public/audio/           ← narration/{en,es}/act1.vtt (committed); act1.mp3 + piece/*.mp3 when delivered.
docs/AUDIT.md           ← final audit report (Lighthouse, perf, a11y, compatibility, SEO/PWA).
scripts/audit/          ← lighthouse.mjs · a11y.mjs (axe + keyboard walk) · perf.mjs (fps, long
                          tasks, bundles) · seo.mjs (meta/OG/hreflang/sitemap/manifest/press counts).
scripts/press/          ← capture-kit.mjs (virtual clock) · screenshots.mjs (press + manifest
                          shots → public/press/screens/, committed) · record-video.mjs (≈65 s 1080p
                          video + re-synthesized soundtrack → press-output/, gitignored).
scripts/generate-icons.mjs ← PWA icons, OG images (home, per route, per scene), Spaces posters and
                          press brand assets (public/press/brand/), text via opentype.js + Geist TTF.
public/                 ← fonts, favicon.svg, press/screens/ (committed). public/icons/ and
                          public/press/brand/ are generated (gitignored).
netlify.toml            ← build, security headers (CSP…), cache headers.
```

## How the home works (the "obra")

1. **Gate** (`html[data-gate]` set before first paint by an inline script in Base; no-JS ⇒ no gate):
   black, "Put on headphones.", Enter / Enter without sound, a line of color that fills while
   fonts, shaders and audio load **behind** it — started on the first intent event or 3.5 s after
   load (keeps Lighthouse clean). The click is the gesture: Mixer + AudioContext, sound on (or
   muted, still analysing), the piece's first note, then the first color blooms in the centre
   and the page appears through a growing circle. Remembered in sessionStorage (`croma:entered`):
   later in the session there is no gate and sound returns on the first gesture.
2. **One world**: a single fixed canvas (FluidEngine) behind all content; acts are states of the
   same light, never cuts. Reduced motion / no WebGL2 / no float targets ⇒ two slow CSS color
   fields (`@property` transitions). The cursor pushes the fluid and plays a note every
   `noteSpacing` px (X → pentatonic), injecting its color.
3. **Acts** (`src/home/acts.ts`, one frame hook, reads then writes):
   - I Silence: narration (or silent clock) reveals the h1 word by word (VTT timing, inline
     word timestamps supported); each word breathes a little light; keyword → ring.
   - II My world: section 640svh with a sticky stage. Scroll progress = target time. The music
     plays at 1×; scrolling forward past it (or back) jumps there with a crossfade (rate-limited);
     stopping lets it play on. Leaves ⇒ fades out. Stems → light via StemInk; cues from piece.json;
     timeline + per-stem dots; play/pause button.
   - III Physics: 340svh sticky stage (normal flow on phones); scroll or slider walks C4…B4;
     numbers precomputed at build from `src/physics/light.ts`; MathML formulas; physics color
     left, Marcus right, verdict by OKLCh hue difference (≤ 20° match, ≤ 45° close).
   - IV Your turn — "Say your name." (`src/home/name-act.ts` + `src/name/*`): hold to speak (≤ 4 s;
     a short tap = toggle mode; Space/Enter work), or type the name. While speaking the voice
     paints the page's fluid live (pitch → height, RMS → amount, F1/F2 bands → size/whiteness).
     The take is decoded in memory, analysed, and painted offscreen as a deterministic portrait
     (post 2160×2700 + story 1080×1920, signed: name, dominant note, date, credit). It reveals
     itself while the voice plays back, then a chord of its note; the voice also passes through
     the page light. Download PNG, Share (Web Share with file, else download), 6-s story video
     (MediaRecorder), Try again. Text description for screen readers and alt. Audio never leaves
     the device; the mic is released after each take.
   - Rooms (doors leak their note's color), Waitlist, Credits (sticky roll, light fades to ≈0,
     last note A3), Footer.
4. **Sound**: on by default after Enter (unless "without sound"); master bus with glue
   compressor + limiter; music ducks under narration; mute + volume always in the header; UI
   hover/click play soft notes in the piece's key. **Living type**: act headings' weight follows
   the mix RMS (tracking tightens to compensate width).
5. **Craft**: custom cursor (color of the last note, grows on interactive, hidden on touch);
   page transitions where the color flows into the next page.

Dev console: `window.__croma.world.setTuning({ exposure: 1.2 })` (dev only).

### Performance strategy (Lighthouse 100 on mobile)

Nothing heavy runs before the visitor chooses:
- Home: GL context, shader compile and the provisional piece render start on intent or 3.5 s
  after load, in small tasks (one program per task; audio graph built in chunks, rendered
  off-thread). The gate text is the LCP.
- /experience GL context: created on "Continue" (notice) or first interaction/emission.
- Section engines (`mountLazyEngine`, 404 / case banner): only near the viewport.
- GSAP/ScrollTrigger/Lenis: dynamic import on first scroll/wheel/touch/key (or 3.5 s after load).
  Content is never hidden before GSAP runs (no CSS pre-hiding) ⇒ no-JS / slow-JS safe.

## How /experience works

- **Notice first**: photosensitivity notice (per session, `sessionStorage`); "Continue" arms the
  stage (creates the GL engine). Reduced motion ⇒ the notice says color changes softly.
- **Your voice**: explainer + privacy note → `getUserMedia` (no echo cancel/AGC) → pitchy each
  frame. Gate: sensitivity slider maps to −30…−70 dBFS; clarity ≥ 0.88; 60–1600 Hz. Loudness ⇒
  velocity and emission rate (new note emits immediately). Mic released when leaving the tab.
- **Play**: 2-octave on-screen piano; computer keys by `event.code` (A S D F G H J K L ; ' white,
  W E T Y U O P black, Z/X octave); Web MIDI on "Connect MIDI". Entering Play turns sound on
  once (the tab click is the gesture). Notes use `Synth.play(..., { force: true })` (chords).
- **Listen**: local file via object URL + `<audio>` → MediaElementSource → Analyser (FFT 4096),
  8 octave bands with onset detection; play/pause, seekable progress (`aria-valuetext`); drag &
  drop a file onto the stage. Paused when leaving the tab (file stays loaded).
- **My colors**: 12 color pickers vs Marcus's map, saved in `localStorage` (`croma:my-map:v1`),
  "See with my colors" (engine palette), export JSON, fingerprint PNG (1080×1350).
- **Capture** (PNG of the stage + signature) · **Full screen** (with webkit fallback; hidden where
  unsupported, e.g. iPhone) · **Low-power badge** when the engine drops below 45 fps.
- **Offline**: once visited, the page is served network-first from the SW cache; all JS is precached.

## How /spaces works (Synesthetic Spaces)

- Gallery `/spaces` (static cards). Scene `/spaces/<slug>`: SSR pre-screen (poster = LCP,
  headphones, controls, photosensitivity, captions links) → **Enter** (gesture: audio + video +
  iOS motion permission) → dynamic import of `spaces/player.ts` (three.js).
- Source: `source.ts` — placeholder (no URLs) → in-browser scene; else 2K, or 4K on desktop with a
  fast connection. Videos are never in the repo (CDN; CORS + CSP `media-src`). Local previews for
  the editor go in `public/spaces-media/` (gitignored, removed from `dist/` at build).
- Coordinates: yaw 0 = initial forward = center of the equirect (sphere rotated −90°), + right;
  pitch + up. Same convention in editor, player, captions, poster.
- Each frame: band energies modulate active events → pulses (pool of 56 additive quads, flash
  guard ≤ 3/s) at the event direction; background particles by band; edge glows for important
  off-screen sounds; captions every 250 ms (relative direction words).
- Slider "Synesthesia 0–100%" (video dims/desaturates as it rises) · "Synesthesia only" (video ≈ black).
- Reduced motion: fewer particles, slower pulses, gyro never auto-enabled.
- Editor: `npm run dev` → `/spaces/editor` (E = event at current time/direction; export JSON).

### Manual test script (/experience)

1. Load `/experience/` → notice appears, focus on "Continue"; Enter closes it, focus → "Your voice".
2. Voice: "Allow microphone" → sing/hold a note → readout e.g. "A4 · 440 Hz" in its color, meter
   moves, ripples follow pitch (left = low). Silence hides the readout. "Stop microphone".
3. Tabs: ← / → move between tabs. Play: sound turns on; press H (A4), X then A (C5); click keys;
   "Connect MIDI" with a controller plugged in → status lists it; play notes on it.
4. Listen: choose or drop an MP3/WAV/M4A → plays, ripples by band, readout of dominant note;
   pause, seek with the slider (keyboard arrows work).
5. My colors: change pickers → saved message; "See with my colors" → switch to Play and the
   ripples use your colors; export JSON; create fingerprint PNG; reload → map persists.
6. Capture → PNG download; Full screen → enters/exits.
7. OS "reduce motion" on → soft color field, no ripples. 8. Go offline after a visit → reload works.
9. Repeat on Safari macOS + iOS (sound after first tap), Firefox, and `/es/experience/`.

### Responsive

375 px → 2560 px. Phones: header shows Waitlist + sound controls; act III stage is not pinned. ≥ 1920 px / ≥ 2400 px: wider `--max` and a larger root font size so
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

## Audits & press tooling

```bash
npm run build && npm run preview          # serve dist/ on :4321, then in another terminal:
npm run audit:lighthouse                  # every route, mobile + desktop (fails if any < 95)
npm run audit:a11y                        # axe WCAG 2.2 AA (+ reduced motion, states) + keyboard walk
npm run audit:perf                        # fps/long tasks per experience + bundle sizes
HEADED=1 npm run audit:perf               # same with your real GPU (headed window)
npm run audit:seo                         # no server needed: meta/OG/hreflang/sitemap/manifest
npm run press:screenshots                 # regenerate public/press/screens/*
npm run press:video                       # ≈65 s 1080p video → press-output/ (needs ffmpeg)
npm test                                  # physics of act III + voice analysis of act IV (node --test)
npm run press:portraits                   # 3 sample name portraits (post + story) → press-output/portraits/
```

Capture scripts run pages on a **virtual clock** (`page.clock`, paused) and step frames
explicitly, so captures are complete and smooth even on CPU-only WebGL. `Synth.play` pushes to
`window.__cromaNoteLog` only when the video script defines it (soundtrack re-synthesis).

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
4. **Platform `/experience`** — ✅ done (session 4): voice (pitchy), play (on-screen/computer
   keyboard/Web MIDI), listen (local file FFT), my colors (local map, JSON, fingerprint PNG),
   capture, fullscreen, low-power, flash guard, reduced-motion field, offline, EN/ES.
   `FEATURES.experience = true` (landing teaser links here). Lighthouse 100×4 mobile + desktop.
   Next for this phase: timbre detection (feeds `timbre` in the map), real-device QA.
5. **360° Spaces `/spaces`** — ✅ done (session 5): gallery, player (video/placeholder, FOA,
   gyro, WebXR, synesthesia layer, slider/solo, edge indicators, captions + WebVTT), dev editor,
   docs/SPACES.md. Placeholder Metro scene until Marcus's recording. `FEATURES.spaces = true`.
   Lighthouse 100×4 (gallery + scene, mobile + desktop).
6. **Polish & awards submission** — ✅ done (session 6): full audit (Lighthouse 12 routes × 2,
   axe 36 runs, keyboard walk, perf + shader optimization ~15%, compatibility review + fixes,
   SEO/PWA checks, manifest screenshots/shortcuts), /about-project case study, /press kit
   (logos, 6 screenshots, 50/200-word descriptions EN/ES, bio), per-route OG images,
   docs/SUBMISSIONS.md, docs/AUDIT.md, automated submission video.
   Remaining before submitting: see docs/SUBMISSIONS.md §0 (real colors, placeholders, real
   Metro recording, domain, real-device QA, regenerate media).
7. **The home as an "obra"** — ✅ done (session 7): gate, one continuous liquid-light world
   (FluidEngine), acts I–IV + rooms + credits, narration/VTT, scroll-scrubbed piece in 5 stems
   (provisional synthesized piece), physics act with tests, mixer (compressor/limiter/ducking,
   volume), UI sounds, custom cursor, page-flow transitions, living type, no visible
   placeholders (docs/CONTENT-TODO.md). Needs from Marcus: narration, stems, texts.
8. **"Say your name"** — ✅ done (session 8): act IV name portraits (voice or typed), local
   analysis, deterministic composition, 4:5 + 9:16 PNG with signature, share, 6-s video,
   EN/ES description, a11y; press video includes it; `npm run press:portraits`.

### Open items / notes

- `BRAND.siteUrl` = `https://cromamarcus.netlify.app` (live Netlify site, deploys from `main`) — set the final domain when bought
  (canonical, hreflang, sitemap, robots and OG URLs all derive from it).
- Content Marcus must deliver or approve: docs/CONTENT-TODO.md (narration EN/ES, 5 stems,
  provisional texts on the home, /about-project and /press).
- Work directly on `main` (Netlify deploys it) or open PRs to `main`.
- Netlify Forms: after the first deploy, enable form detection in the Netlify UI
  (Forms → Enable) and set up email notifications for the `waitlist` form.
- Waitlist submit only works on Netlify (locally it shows the error state — expected).
- Spaces: record the Metro, encode (docs/SPACES.md), host (recommended: Cloudflare R2), set
  URLs + `"placeholder": null` in `metro-cdmx.json`, re-tag events in the editor, add the CDN
  host to `media-src` in netlify.toml. Real-device QA: iOS motion permission, Quest/Vision Pro WebXR.
- `sound-colors.ts` values are provisional (Marcus's real colors per sound type).
- /experience needs real-device QA: Safari macOS/iOS (mic + AudioContext resume), Firefox
  (Web MIDI asks for a site-permission add-on), Android Chrome. Automated tests used Chromium
  with a fake mic (440 Hz file) and CPU WebGL (SwiftShader).
