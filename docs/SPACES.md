# Synesthetic Spaces — adding a scene

How to go from a 360° camera recording to a scene in `/spaces` (and `/es/spaces`).

```
camera (.insv/.360) ─► export equirectangular master ─► ffmpeg (2K + 4K + poster)
        └──► upload to video host/CDN ─► scene JSON (meta + URLs)
        └──► npm run dev → /spaces/editor: tag the sounds (events) ─► export JSON
        └──► npm run build (validates JSON, generates captions) ─► commit, deploy
```

## 1. How a scene works (30-second version)

- One JSON file per scene: `src/content/spaces/<slug>.json` (an Astro content collection,
  validated at build time by the schema in `src/content.config.ts`).
- `meta`: titles/descriptions EN/ES, credits, duration, video URLs (2K and 4K), audio layout
  (`stereo` | `foa-ambix` | `none`), poster, initial view.
- `events`: the labelled sounds — `start`/`end` (s), `type`, `direction` (`yaw`, `pitch` in
  degrees; yaw 0 = initial forward, + = right; pitch + = up), optional `note`/`octave`
  (musical sounds take the color of the note from `synesthesia-map.ts`), optional `color`
  (explicit override), `intensity` (0–1), optional `shape` (`rings`, `glow`, `sparkle`,
  `burst`) and optional caption `label` EN/ES.
- Color priority: `color` → `note` (synesthesia map) → sound type (`src/config/sound-colors.ts`).
- Captions (WebVTT EN/ES) are generated from the events at build time:
  `/spaces/captions/<slug>.<lang>.vtt`. Live captions in the player also say where the sound
  is relative to where you're looking ("behind you").
- Live analysis (low/mid/high bands of the actual audio) modulates the active events and
  drives the background particles, so the visuals follow the real recording.
- Videos are **never** committed to the repo. They stream from a video host / CDN.

## 2. Record

- Camera at ear height (≈ 1.6 m) on a thin monopod/tripod, level, still. Mark which way is
  "forward" — that will be yaw 0.
- Highest resolution the camera offers (5.7K/8K); 30 fps is enough (smoother encodes, smaller files).
- Audio:
  - **Best:** first-order ambisonics (FOA). Many 360 cameras record it (often exported as
    AmbiX); or a dedicated ambisonic mic (e.g. Zoom H3-VR, Røde NT-SF1) synced to the video.
  - **Fine:** stereo. The visuals are still placed in 3D from your tagged directions.

## 3. Export the equirectangular master

From the camera's desktop app (Insta360 Studio, GoPro Player, Ricoh Theta app…):

- Projection **equirectangular 2:1**, highest resolution, high bitrate (ProRes or H.265 at a
  high bitrate) → `master.mov`.
- Turn on horizon leveling / stabilization if available; turn **off** any "direction lock"
  that rotates the view over time (the events assume a fixed world).
- Spatial audio: export **AmbiX (ACN/SN3D), 4 channels** if offered. (FuMa is a different
  channel order; prefer AmbiX.)

## 4. Encode with ffmpeg (2K, 4K, poster)

H.264 MP4 with `+faststart` plays progressively in every browser and works as a WebGL texture.

```bash
# 2K (2560×1280) — every device. ~10–14 Mbps.
ffmpeg -i master.mov -vf "scale=2560:1280:flags=lanczos" \
  -c:v libx264 -preset slow -crf 21 -profile:v high -level 5.1 -pix_fmt yuv420p \
  -g 60 -maxrate 16M -bufsize 32M -movflags +faststart \
  -c:a aac -b:a 256k -ac 2 metro-2k.mp4

# 4K (3840×1920) — desktop on a fast connection only. ~25–35 Mbps.
ffmpeg -i master.mov -vf "scale=3840:1920:flags=lanczos" \
  -c:v libx264 -preset slow -crf 20 -profile:v high -level 5.2 -pix_fmt yuv420p \
  -g 60 -maxrate 35M -bufsize 70M -movflags +faststart \
  -c:a aac -b:a 256k -ac 2 metro-4k.mp4

# Poster (2:1 JPEG, shown before anything else loads).
ffmpeg -ss 3 -i master.mov -frames:v 1 -vf "scale=2048:1024" -q:v 3 metro-poster.jpg
```

**Ambisonic (FOA) audio** — keep the 4 AmbiX channels instead of `-ac 2`, and set
`"audio": "foa-ambix"` in the JSON:

```bash
ffmpeg -i master.mov -vf "scale=2560:1280:flags=lanczos" \
  -c:v libx264 -preset slow -crf 21 -profile:v high -level 5.1 -pix_fmt yuv420p \
  -g 60 -maxrate 16M -bufsize 32M -movflags +faststart \
  -c:a aac -b:a 512k -ac 4 metro-2k.mp4
```

The player decodes FOA to binaural with Omnitone and rotates it with the camera every frame
(only loaded for FOA scenes). Check the channel count with
`ffprobe -v error -show_entries stream=channels metro-2k.mp4`.

Notes:
- Phones get the 2K file even if 4K exists (4K H.264 decode is heavy on mobile).
- If a phone stutters at 2K, try `scale=2048:1024` and `-maxrate 10M`.
- Keep the first second still: it's what people see while the video buffers.

## 5. Host the videos

Requirements: plain MP4 over HTTPS with **range requests**, **CORS**
(`Access-Control-Allow-Origin: https://<your-domain>` — WebGL can't use a video as a texture
without it) and a CDN. Then add the host to `media-src` in `netlify.toml`'s CSP.

| Option | What you pay | Fits Croma? |
| --- | --- | --- |
| **Cloudflare R2** (+ custom domain) — *recommended* | Storage $0.015/GB-month (10 GB free); **egress $0**; reads $0.36/million after 10 M free | ✅ Plain MP4, range requests, CORS rules, custom domain. Cost barely grows with views. |
| **Bunny Storage + Bunny CDN** | Storage ≈ $0.01/GB per region; CDN ≈ $0.01/GB (EU/NA), less at volume; $1/month minimum | ✅ Simple, fast in LatAm/EU; you pay per GB delivered. |
| **Cloudflare Stream / Bunny Stream / Mux** (video platforms) | Stream: $5 per 1,000 min stored + $1 per 1,000 min delivered | ⚠️ Built around adaptive HLS. Our player needs a progressive MP4 (or adding hls.js); check that MP4 downloads and 4K are available on the plan. |
| Netlify (same site) | Counts against site bandwidth | ❌ Not for large media. |
| AWS S3 + CloudFront | Egress ≈ $0.085/GB after the free tier | ⚠️ Works, but egress makes it the most expensive at scale. |

Rough monthly example — one 60 s scene, 2K ≈ 90 MB, 4K ≈ 230 MB, 10,000 views (2K):
R2 ≈ **$0.01** (storage only, egress free) · Bunny CDN ≈ **$9** (~0.9 TB delivered) ·
Cloudflare Stream ≈ **$10** delivery + storage prepay.

Prices as listed on the providers' pages in November 2026 — verify before choosing:
[R2 pricing](https://developers.cloudflare.com/r2/pricing),
[Bunny storage](https://bunny.net/pricing/storage/), [Bunny CDN](https://bunny.net/pricing/cdn/),
[Cloudflare Stream pricing](https://developers.cloudflare.com/stream/pricing).

**R2 setup:** create a bucket → connect a custom domain (e.g. `media.<your-domain>`) →
CORS policy:

```json
[{ "AllowedOrigins": ["https://<your-domain>", "http://localhost:4321"], "AllowedMethods": ["GET", "HEAD"], "AllowedHeaders": ["Range"], "ExposeHeaders": ["Content-Length", "Content-Range", "Accept-Ranges"], "MaxAgeSeconds": 86400 }]
```

Upload `*-2k.mp4`, `*-4k.mp4` and the poster (or put the poster in `public/`).

## 6. Create the scene JSON

Copy `src/content/spaces/metro-cdmx.json` to `src/content/spaces/<slug>.json` and edit `meta`:

```jsonc
"meta": {
  "title":       { "en": "…", "es": "…" },
  "location":    { "en": "…", "es": "…" },
  "description": { "en": "…", "es": "…" },
  "credits":     { "en": "Recording by Marcus Escalona.", "es": "Grabación de Marcus Escalona." },
  "duration": 62.4,                       // seconds (match the video)
  "order": 2,                             // position in the gallery
  "video": {
    "2k": "https://media.example.com/metro-2k.mp4",
    "4k": "https://media.example.com/metro-4k.mp4",
    "audio": "foa-ambix"                  // or "stereo" / "none"
  },
  "placeholder": null,                    // only the demo scene uses "metro-procedural"
  "poster": "https://media.example.com/metro-poster.jpg",
  "initialView": { "yaw": 0, "pitch": 0 }
}
```

**Replacing the Metro placeholder** with your real recording: set the two video URLs, the
`audio` layout, `poster` and `duration`, set `"placeholder": null`, and re-tag the events
with the editor (the demo events were invented).

## 7. Tag the sounds with the editor (dev only)

```bash
npm run dev
```

1. Put a local copy of the 2K video in `public/spaces-media/` (gitignored, never deployed).
2. Open <http://localhost:4321/spaces/editor>, choose the scene, type the local URL
   (e.g. `/spaces-media/metro-2k.mp4`) and the audio layout, then **Start**.
3. Play the video (Space). Look toward a sound (drag / arrows) — the circle in the middle is
   your aim — and press **E**: an event is created at the current time and direction.
4. In the panel: set the type, duration (start/end), note + octave for musical sounds, an
   optional color override, the shape, intensity and caption labels EN/ES.
   `[` / `]` seek ±2 s · Delete removes the selected event · "Use current view" re-aims it.
5. **Export JSON** (or Copy JSON) and save it as `src/content/spaces/<slug>.json`.

The editor route exists only in `astro dev`; it is never part of a production build.

## 8. Build, check, ship

```bash
npm run build      # validates the JSON (schema), generates captions + sitemap
npm run preview    # open /spaces and /es/spaces, enter the scene, look around
```

- New sound type? Add it to `SOUND_TYPES` and `SOUND_COLORS` in
  `src/config/sound-colors.ts` (color, shape, band, names, color names). Marcus's real
  colors replace the provisional ones there and in `synesthesia-map.ts`.
- Add the video host to `media-src` in `netlify.toml` (CSP) before deploying.
- Commit the JSON (never the video), push, deploy.

## 9. Quality checklist per scene

- [ ] Plays on Chrome, Safari (macOS + iOS: tap Enter, then Motion), Firefox, Android.
- [ ] 60 fps on a laptop, 30+ on a phone (watch for the "Low-power mode" badge).
- [ ] Headphones: sounds come from where their colors are.
- [ ] Captions EN/ES read well (`/spaces/captions/<slug>.en.vtt`, `.es.vtt`).
- [ ] No strobing: bright pulses are limited to 3 per second by the flash guard, but avoid
      tagging many simultaneous high-intensity `burst`/`sparkle` events.
