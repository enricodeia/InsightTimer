# Insight Timer — bowl ring

A full-bleed WebGL hero: a preloader hands to a typed headline, the two word clusters part, a copper
singing bowl grows into the gap and lies back to the top view, a ring of practices is written around it
one word at a time, and only then does the interface arrive. Plus log in and a four-step sign up.

**It builds to one file.** `dist/insight-timer-v2.html` is ~3.4 MB and needs no server: the GLB, the
baked map, four subsetted `.woff` faces and the card photographs are all inlined as data URIs. Open it
from a USB stick on a plane and it works.

```bash
npm ci
npm run build     # -> dist/index.html, dist/insight-timer-v2.html, dist/artifact-v2.html
npm run serve     # build, then serve dist/ on localhost
npm run dev       # same build, unminified, for readable stack traces
```

## Deploying to Vercel

`vercel.json` is already set up for it — there is no framework to detect, just a build that writes a
directory.

1. Push this repo to GitHub.
2. On vercel.com → **Add New… → Project** → import the repo.
3. Framework preset **Other**. Leave build command and output directory alone; `vercel.json` sets
   `npm run build` and `dist`.
4. Deploy.

Or from the CLI:

```bash
npx vercel        # preview
npx vercel --prod # production
```

`dist/` is gitignored on purpose — Vercel builds it. The one setting that matters is Node **20 or
newer** (`.nvmrc` and `engines` both say so).

## Layout

```
app/
  App.jsx          the timeline, the ticker, every input, the CSS custom properties
  store.js         zustand store + `anim`, the mutable per-frame bus
  schema.js        ~445 inspector fields in 9 tabs — the whole surface of the thing
  data.js          the practice vocabulary, the ring builder, the sign-up steps
  variants.js      18 named directions
  three/           Scene (camera solve), Bowl, RingText, WordWheel, material, fracture, profile
  dom/             the furniture: card, dial, gooey search, nav, buttons, flow, inspector
  lib/             split, easing, generated image data
assets/            bowl.glb, bowl-bake.webp, subsetted fonts, card photography
tools/             refetch and re-inline the card imagery
qa/                Playwright probes (see below)
build.app.mjs      esbuild -> one HTML file
```

Two things are worth knowing before changing anything:

**`anim` is not state.** It is a plain object of mutable numbers, written by GSAP and read in
`useFrame` / `gsap.ticker`. Nothing per-frame goes through React. Calling `setState` at 60 fps, or
`killTweensOf(anim)`, breaks the whole machine.

**There are three coordinate systems, on purpose.** `.it-center` is authored against a 1472×881
artboard (the ring, bowl and headline are one composition). `.it-chrome` fills the real viewport and
anchors to real corners (a card "in the corner" must be in the corner). And the camera fits its own
number of world units into the canvas — *not* the artboard scale. `Scene.jsx` publishes
`anim.worldPerPx`; anything that measures the DOM and then places a mesh must convert through it.

## The inspector

Press **C**. Every number in the piece is there — 9 tabs, drag-to-scrub, dirty dots, copy/paste, and 18
named directions you can play from the preloader. Your own directions live in `localStorage` and export
as JSON. There is deliberately no on-screen button for it.

Other keys: **R** replays, **Esc** returns home, **↑/↓** step the ring or the sign-up answers.

## QA

The prototype is checked with Playwright against software GL, which is slow but honest:

```bash
pip install playwright && playwright install chromium
python qa/boot.py       # boots clean, no console errors
python qa/base.py       # the sign-up answer sits on the sentence's baseline (expects 0.00 px)
python qa/press3.py     # pressing a ring word selects that word
python qa/roll2.py      # the per-character button roll, both label layers in register
```

Under software GL this scene runs at roughly **1 fps**, so CSS transitions and springs advance in
visible jumps: a value that looks frozen is usually one frame, not a bug. Settling has to be polled on
the real condition — for the ring, `anim.ringRotation` against the target's own angle, because the
spring's velocity is near zero for a frame right after a new target is set.

## Assets, and what has to be replaced

Everything visual here is a stand-in, and some of it cannot ship:

* **Card photography** — four Unsplash photographs, fetched once at build time and inlined
  (`npm run images` regenerates `app/lib/morphImages.js`). Fine for a prototype under the Unsplash
  licence; replace with real imagery before this is a product.
* **Speaker avatars** — placeholder portraits from a placeholder service, drawn at 24 px. A real face
  next to an invented name would be inventing an endorsement.
* **Vocabulary and speakers** — invented. So are the session counts.
* **Fonts** — Inter and Newsreader, subsetted to the glyphs actually used, under the SIL Open Font
  License. troika needs a real font file and cannot read woff2, so the same `.woff` serves both
  `@font-face` and the SDF text.

## Credits

* The gooey search is Lucas Bebber's technique (blur → alpha ramp → `atop` composite), by way of the
  `oguzhantufenk/gooey-search` demo.
* The card's image transition is reactbits' **MorphSlider** (ogl), adapted from a self-driving carousel
  into a display that follows an external index.
* Scrolling is [smooothy](https://www.npmjs.com/package/smooothy), with a spring on top that pulls at
  the slot itself so the ring always lands on a word.
