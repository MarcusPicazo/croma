# Content TODO — what Marcus has to deliver

No bracketed placeholder is ever shown on the site. Where real content doesn't exist yet, a
**provisional text** written in Marcus's voice is used and listed here. Replace each one (EN and
ES), then tick it off.

---

## 1. Audio deliverables

### 1.1 Narration — act I ("Silence")

| | |
| --- | --- |
| Files | `public/audio/narration/en/act1.mp3` · `public/audio/narration/es/act1.mp3` |
| Then | set `"audio": "/audio/narration/en/act1.mp3"` (and `es`) in `src/content/narration.json` |
| Text | exactly the words of `home.act1.phrase` in `src/i18n/en.ts` / `es.ts` (you may change the phrase — change both) |
| Duration | 8–15 s (current provisional timing: ≈ 9.5 s); leave ≈ 0.5 s of silence at the start, ≤ 1 s at the end |
| Recording | close mic, dry room, **no reverb, no music**; mono |
| Master (keep) | WAV, **48 kHz / 24-bit, mono** |
| Loudness | **−18 LUFS integrated** (±1), true peak **≤ −2 dBTP** (music is ducked ≈ −10 dB under it) |
| Web file | MP3, 44.1 kHz, mono, **128 kbps CBR** |
| Captions | update `public/audio/narration/{en,es}/act1.vtt` to the real timing. Best: one timestamp per word, e.g. `<00:00:01.240>silence.` (karaoke-style WebVTT; word-level timing from Whisper or Aegisub works). The words must match the phrase, in order. |

```bash
ffmpeg -i act1-en.wav -af loudnorm=I=-18:TP=-2:LRA=7 -ar 44100 -ac 1 -c:a libmp3lame -b:a 128k public/audio/narration/en/act1.mp3
```

### 1.2 The piece — act II ("My world"), five stems

| | |
| --- | --- |
| Files | `public/audio/piece/bass.mp3` · `voice.mp3` · `keys.mp3` · `percussion.mp3` · `pads.mp3` (exact names) |
| Then | in `src/content/piece.json`: `"provisional": false`, `"duration"` (s), re-time `"cues"`, and set `"firstNote"` / `"lastNote"` |
| Duration | **2:00–2:30** (memory: stems are decoded in full on phones) |
| Alignment | all five start at the **same sample 0** and have the **identical length** (export from the same session, same range). Stems must sum to the full mix. |
| Channels | **bass, voice: mono** · keys, percussion, pads: stereo |
| Masters (keep) | WAV, **48 kHz / 24-bit** |
| Loudness | the **sum** of the stems = the mix at **−16 LUFS integrated** (±1), true peak **≤ −1 dBTP**. Export stems with the master-bus processing that produced that mix (or none, if the mix is clean). Don't normalize stems individually. |
| Web files | MP3, 44.1 kHz, **192 kbps CBR** (mono stems 128 kbps), **same encoder and settings for all five** (identical encoder delay keeps them aligned) |
| First note | the gate plays the piece's first note (`firstNote`, now A4): start the piece with one clear note at t ≈ 0 |
| Last note | the credits end on `lastNote` (now A3): ideally the piece ends on it too |
| Cues | short lines (≤ 60 characters) at key moments: `{ "time": s, "text_en": "…", "text_es": "…" }` |

Each stem is analysed live (RMS, onsets, pitch with pitchy for bass/voice/keys/pads) and paints
the light in its own way (`STEM_STYLES` in `src/config/sound-colors.ts`): keep each stem
**clean and solo** (no bleed), monophonic where possible for voice and bass — pitch detection
needs it. Percussion without tonal elements.

```bash
# mono stems
ffmpeg -i bass.wav  -ar 44100 -ac 1 -c:a libmp3lame -b:a 128k public/audio/piece/bass.mp3
ffmpeg -i voice.wav -ar 44100 -ac 1 -c:a libmp3lame -b:a 128k public/audio/piece/voice.mp3
# stereo stems
ffmpeg -i keys.wav       -ar 44100 -c:a libmp3lame -b:a 192k public/audio/piece/keys.mp3
ffmpeg -i percussion.wav -ar 44100 -c:a libmp3lame -b:a 192k public/audio/piece/percussion.mp3
ffmpeg -i pads.wav       -ar 44100 -c:a libmp3lame -b:a 192k public/audio/piece/pads.mp3
```

Until then a provisional ≈ 2-minute piece (A minor, 84 BPM) is synthesized in the browser
(`src/audio/provisional-piece.ts`) and act II says so in small print.

### 1.3 Interface sounds

Nothing to deliver: hover/click tones and the cursor notes are synthesized (A minor pentatonic,
the piece's key). If the real piece is in another key, tell Claude to change `SCALE` in
`src/home/ui-sound.ts` and the cursor scale in `src/home/world.ts`.

---

## 2. Provisional texts (written by Claude, to replace or approve)

| Where | Key | Provisional text (EN) |
| --- | --- | --- |
| Home · act I | `home.act1.phrase` | “Before color, there was silence. Then I heard a note, and I saw it.” |
| Home · act II | `home.act2.title`, `.body` | “Listen with your eyes.” + description of the piece |
| Home · act II cues | `src/content/piece.json → cues` | six lines (“This is what I hear.” … “And then, one note stays.”) |
| Home · act III | `home.act3.*` | physics explanation (facts are verified by `npm test`) |
| Home · act IV | `home.act4.*` | “Say your name.” — entry point for name painting (next phase) |
| Home · rooms | `home.rooms.*` | room names and one-line descriptions |
| Home · credits | `home.credits.rows` | the “Thank you” line |
| /about-project | `aboutProject.sections[0].body[1]` | how the colors were named and documented |
| /about-project | `aboutProject.sections[3].body[1]` | the story of the process |
| /about-project | `aboutProject.credits.note` | additional thanks |
| /press | `press.bio.body[1]` | second sentence of the bio |
| /press | `press.contact.body` | press contact (now points to the portfolio site — add an email if wanted) |

Removed with the old landing (no longer needed): story paragraphs, the synesthesia statement and
its footnote facts.

## 3. Still pending from earlier phases

- Real colors in `src/config/synesthesia-map.ts` and `src/config/sound-colors.ts` (phase 2).
  Act III compares physics with *these* colors, so its verdicts change with them.
- Real Metro recording for Synesthetic Spaces (`docs/SPACES.md`).
- Final domain (`BRAND.siteUrl`).
