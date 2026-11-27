# Croma

**Hear in color.** A chromesthesia experience by [Marcus Escalona](https://marcusescalona.art):
move your cursor (or finger) and every gesture becomes a note and a ripple of colored light.

- Astro 5 · TypeScript (strict) · React islands
- Hand-written WebGL2 engine (`src/engine/ChromaEngine.ts`) and Web Audio synth (`src/engine/audio/Voice.ts`)
- Installable PWA, English (`/`) and Spanish (`/es/`)

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # → dist/
npm run preview
```

Requires Node ≥ 22.18. Deployed on Netlify (`netlify.toml`).

See [`CLAUDE.md`](./CLAUDE.md) for architecture, conventions and roadmap.
Tune the hero in [`src/config/hero-tuning.ts`](./src/config/hero-tuning.ts); colors live in
[`src/config/synesthesia-map.ts`](./src/config/synesthesia-map.ts) (provisional).

Font: [Geist](https://github.com/vercel/geist-font), SIL Open Font License 1.1.
