# Croma — awards submission kit

Texts ready to paste into the entry forms of the **Webby Awards**, **Awwwards**, **The FWA** and
**CSS Design Awards**. Everything marked **TODO** must be checked against the official rules of
each competition (categories, fees, deadlines and requirements change every season) or filled in
by Marcus.

> Research for this document was done on 2026-11-30. Category names below were taken from the
> 2026 Webby winners pages; the 2027 call for entries had not been published yet.

---

## 0. Before you submit (blocking checklist)

- [ ] **Real colors**: `src/config/synesthesia-map.ts` and `src/config/sound-colors.ts` hold
      Marcus's actual perception (roadmap phase 2). The whole concept rests on this being true.
- [ ] **Placeholders filled**: story paragraphs (`i18n/*.ts → story.paragraphs`), case-study
      placeholders (`aboutProject`), press bio and contact (`press`). `npm run build` shows any
      `[Placeholder` left on screen as dashed boxes — search the repo for `[Placeholder`.
- [ ] **Fact with TODO verified** (`synesthesia.notes[1]`) or removed.
- [ ] **Real Metro recording** in Synesthetic Spaces (`docs/SPACES.md`); remove the
      “Preview scene” state by setting the video URLs and `"placeholder": null`.
- [ ] **Final domain** in `BRAND.siteUrl` (canonical/OG/sitemap derive from it); deploy; enable
      Netlify Forms.
- [ ] **Real-device QA** (see `docs/AUDIT.md` → compatibility): iPhone (Safari), Android
      (Chrome), Safari macOS, Firefox. 60 fps check with `HEADED=1 npm run audit:perf`.
- [ ] **Regenerate media** after the above: `npm run press:screenshots`, `npm run press:video`.
- [ ] **Credits & tools disclosure — TODO(Marcus)**: decide how to credit collaborators and the
      tools used to build Croma (including AI-assisted development), and check each
      competition's current rules on AI-generated or AI-assisted work.
- [ ] Final name: “Croma” is provisional (`BRAND.name`). Rename before submitting if it changes.

---

## 1. Shared entry data

| Field | Value |
| --- | --- |
| Project name | Croma *(provisional — TODO final name)* |
| URL | `https://TODO-domain/` (EN) · `https://TODO-domain/es/` (ES) |
| Tagline | Hear in color. / Escucha el color. |
| Client | Self-initiated (personal project) |
| Country | **TODO**(Marcus) |
| Launch date | **TODO** (must fall inside each competition's eligibility window) |
| Languages | English, Spanish |
| Platforms | Web (desktop, mobile, tablet), installable PWA; WebXR headsets for Spaces |
| Video | `press-output/croma-<date>-1080p.mp4` (≈65 s, 1080p30, H.264/AAC) — upload to Vimeo/YouTube (unlisted) and paste the link |
| Screenshots | `public/press/screens/01…06.jpg` (2880 × 1620) |
| Press kit | `https://TODO-domain/press/` |
| Case study | `https://TODO-domain/about-project/` |

### Descriptions

Use the versions in `src/i18n/press-descriptions.ts` (also on `/press`), exactly **50** and
**200** words, EN and ES. Short EN:

> Croma is an interactive web experience by physicist, musician and developer Marcus Escalona,
> who has chromesthesia: he sees sound as color. Visitors move a cursor, sing, play or step inside
> 360° places and watch every sound turn into light, in real time, in the browser, mapped from
> Marcus’s own perception.

One-line (≈20 words), for fields with tight limits:

> A synesthete’s map of sound and color, made playable in the browser — in real time, private, and
> accessible.

### Credits

| Role | Name |
| --- | --- |
| Concept, synesthetic map, music & sound design | Marcus Escalona |
| Design & development | Marcus Escalona |
| Additional credits | **TODO**(Marcus) — collaborators, recordings, testers; tools disclosure (see checklist) |

### Technologies (for “built with” fields)

Astro 5 · TypeScript · React (islands) · WebGL2 (custom engine, no graphics library) ·
Web Audio API · pitchy (McLeod pitch method) · Web MIDI · three.js (Spaces only) ·
Omnitone (first-order ambisonics → binaural) · WebXR · GSAP + ScrollTrigger · Lenis ·
Workbox (PWA) · Netlify.

### Technical highlights (for “technical achievement / innovation” fields)

- Hand-written WebGL2 light engine: 64-drop ring buffer, gaussian ripples with chromatic
  dispersion, wave interference and soft tone mapping; zero allocations per frame; async shader
  compilation; one shared offscreen WebGL context for every section canvas.
- Real-time audio on the device: pitch detection from the microphone, spectral onset detection
  for music files, Web MIDI, a synth with a generated-impulse reverb. Audio never leaves the device.
- 360° video with ambisonic audio decoded binaurally and rotated with the viewer's head; each
  tagged sound rendered in its color where it happens; WebXR support.
- Accessibility by design: reduced-motion alternatives, a hard cap of three bright flashes per
  second, captions that describe each sound's color and direction, full keyboard operation.
- Performance: Lighthouse 100 in all four categories on mobile and desktop for every route
  (see `docs/AUDIT.md`).

---

## 2. Webby Awards

Entry types seen on the 2026 winners site include **Websites and Mobile Sites** and
**Apps, Software & Immersive** (plus **AI, Immersive & Games**). **TODO**: confirm the 2027
category list, eligibility window, entry fees and deadlines on
<https://www.webbyawards.com/about/categories/> and
<https://www.webbyawards.com/eligibility-and-guidelines/>.

Suggested categories (pick 2–4; each entry is paid separately):

| Entry type | Category | Why | Status |
| --- | --- | --- | --- |
| Websites and Mobile Sites → Features & Design | **Best Visual Design – Aesthetic** | Pure-black, light-only aesthetic; the visual language *is* the concept | Seen in 2026 ✅ |
| Websites and Mobile Sites → Features & Design | **Best Visual Design – Function** | Visuals carry information (pitch → color, direction captions) | Seen in 2026 ✅ |
| Websites and Mobile Sites → General | **Weird** | An unusual, personal, sensory experience | Seen in 2026 ✅ |
| Websites and Mobile Sites → General | Arts & Culture *(or closest equivalent)* | Art/music project | **TODO verify name** |
| Websites and Mobile Sites | **Accessible Technology** *(listing seen in 2026)* | Flash guard, reduced motion, color/direction captions | **TODO verify** |
| Apps, Software & Immersive | **Arts, Fashion & Culture** | The platform as a creative tool | Seen in 2026 ✅ |
| Apps, Software & Immersive | **Best Immersive Storytelling** | Synesthetic Spaces (360°, spatial audio) | Seen in 2026 ✅ |
| Apps, Software & Immersive | **Accessibility & Inclusion** | As above | Seen in 2026 ✅ |
| AI, Immersive & Games | Best VR Headset Experience | Only if Spaces is tested and polished on a headset | **TODO** |

Webby forms typically ask for: entry title, URL, a short description, credits, and optionally a
case video and screenshots. Use the 50/200-word descriptions above; tailor the first sentence
to each category (e.g. for *Function*: “Every visual in Croma carries information: …”).

---

## 3. Awwwards

- Submit: <https://www.awwwards.com/submit> — tiers **Standard / Professional / International**.
  **TODO**: confirm current prices on the submit page (third-party sources quote older figures).
- Scoring: **Design 40% · Usability 30% · Creativity 20% · Content 10%**. Only sites that win
  Site of the Day get their scores published.
- They vet veracity, quality and standards compliance before publishing.

Suggested fields:

| Field | Value |
| --- | --- |
| Title | Croma — Hear in color |
| Description | Short EN description (50 words) |
| Categories/tags | Music & Sound · Experimental · Art · Interactive · WebGL · Web Audio · Accessibility *(**TODO** pick from their current list)* |
| Technologies | WebGL, Three.js, GSAP, Astro, React, Web Audio API, WebXR |
| Credits | Marcus Escalona — Design, Development, Sound |
| Also consider | Developer Award (code quality) — the custom engine is the strongest argument |

Usability is 30% of the score: before submitting, re-run `npm run audit:a11y` and test on a
phone; make sure the “Move your cursor / Touch the screen” hint and the sound button are obvious.

---

## 4. The FWA

- Submit at <https://thefwa.com> (FWA of the Day / Month / Year). **TODO**: the submission fee and
  requirements are only published on their site — check before preparing the entry.
- FWA leans towards innovation and craft: lead with the engine, real-time audio and Spaces.

Suggested pitch (≈60 words):

> Croma lets anyone see sound the way its creator does. Marcus Escalona has chromesthesia; his own
> map of notes and colors drives a hand-written WebGL2 light engine that responds to the cursor,
> a voice, an instrument or a song in real time — and extends into 360° places with spatial audio,
> where every sound appears in its color.

---

## 5. CSS Design Awards

- Submit at <https://www.cssdesignawards.com> — scored on **UI**, **UX** and **Innovation**
  *(**TODO** confirm)*. **TODO**: current submission fee (older sources quote ~$50 per site;
  likely outdated).
- Description: short EN (50 words). Tags: Black, Minimal, Interactive, WebGL, Sound, Experimental.

---

## 6. Assets checklist

| Asset | Where | Notes |
| --- | --- | --- |
| Screenshots 2880×1620 | `public/press/screens/01…06.jpg` | Regenerate after real colors: `npm run press:screenshots` |
| Video ≈65 s 1080p | `press-output/` (gitignored) | `npm run press:video` (needs ffmpeg); upload unlisted |
| Logos SVG/PNG | `/press/brand/*` (generated at build) | Light/dark wordmark, mark, lockups |
| OG images | `/icons/og-*.png` | Per route and per scene, generated at build |
| Thumbnail (some forms ask 1600×1200 or similar) | **TODO** | Crop from `02-silence.jpg` to the requested size |

Sources consulted (2026-11-30): [Webby categories](https://www.webbyawards.com/about/categories/),
[Webby 2026 winners — Websites and Mobile Sites](https://winners.webbyawards.com/winners/websites-and-mobile-sites),
[Webby 2026 winners — Apps, Software & Immersive](https://winners.webbyawards.com/winners/apps-software-immersive),
[Webby eligibility & fees](https://www.webbyawards.com/eligibility-and-guidelines/),
[Awwwards evaluation](https://awwwards.com/about-evaluation), [Awwwards FAQ](https://awwwards.com/faqs),
[FWA / CSSDA reference](https://www.webdesignawards.io/compare/cssda-vs-fwa).
