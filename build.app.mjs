/**
 * build.app.mjs — bundles the React prototype into one self-contained HTML file.
 *
 *   app/main.jsx  -> esbuild (jsx automatic, minified IIFE)
 *   app/styles.css
 *   assets/*      -> data URIs (GLB, baked map, 4 subsetted woff faces)
 *
 * troika needs a real font FILE, and it cannot read woff2 (no brotli), so the
 * same subsetted .woff files serve both @font-face and the SDF text.
 */

import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const p = (...s) => path.join(root, ...s);
const b64 = async f => (await readFile(f)).toString('base64');
const kb = n => (n / 1024).toFixed(0) + ' KB';

const FACES = [
  ['inter', 400], ['inter', 500], ['newsreader', 400], ['newsreader', 500]
];

const fontFace = data => FACES.map(([fam, w], i) =>
  `@font-face{font-family:"${fam === 'inter' ? 'Inter' : 'Newsreader'}";font-style:normal;font-weight:${w};` +
  `font-display:block;src:url(${data[i]}) format("woff");}`
).join('\n');

const run = async () => {
  const out = await build({
    entryPoints: [p('app/main.jsx')],
    bundle: true,
    format: 'iife',
    jsx: 'automatic',
    target: ['chrome110', 'safari16', 'firefox115'],
    minify: !process.argv.includes('--dev'),
    legalComments: 'none',
    define: { 'process.env.NODE_ENV': '"production"' },
    loader: { '.js': 'jsx' },
    write: false,
    logLevel: 'info'
  });
  const js = out.outputFiles[0].text;

  const fontData = await Promise.all(FACES.map(async ([fam, w]) =>
    `data:font/woff;base64,${await b64(p('assets/fonts', `${fam}-${w}.woff`))}`));

  const [css, glb, bake] = await Promise.all([
    readFile(p('app/styles.css'), 'utf8'),
    b64(p('assets/bowl.glb')),
    b64(p('assets/bowl-bake.webp'))
  ]);

  const assets = {
    glb: `data:model/gltf-binary;base64,${glb}`,
    bake: `data:image/webp;base64,${bake}`
  };
  const fonts = { inter: fontData[0], newsreader: fontData[2] };

  const head =
    `<title>Insight Bowl Ring</title>\n` +
    `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n` +
    `<style>${css.replace('/* __FONTFACE__ */', () => fontFace(fontData))}</style>`;

  const body =
    `<div id="root"></div>\n` +
    `<script>window.__IT_ASSETS__=${JSON.stringify(assets)};window.__IT_FONTS__=${JSON.stringify(fonts)};</script>\n` +
    `<script>${js}</script>`;

  const page =
    `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n${head}\n</head>\n<body>\n${body}\n</body>\n</html>\n`;

  await mkdir(p('dist'), { recursive: true });
  // three names, one build:
  //   index.html              what a static host serves (Vercel's outputDirectory)
  //   insight-timer-v2.html   the file you hand to someone, offline, no server
  //   artifact-v2.html        head + body only: the Artifact tool supplies the skeleton
  await writeFile(p('dist/index.html'), page);
  await writeFile(p('dist/insight-timer-v2.html'), page);
  await writeFile(p('dist/artifact-v2.html'), `${head}\n${body}\n`);

  console.log('\n  js    ', kb(js.length));
  console.log('  css   ', kb(css.length));
  console.log('  fonts ', kb(fontData.join('').length));
  console.log('  assets', kb(glb.length + bake.length));
  console.log('  ------------------------');
  console.log('  html  ', kb(head.length + body.length), '-> dist/insight-timer-v2.html\n');
};

run().catch(e => { console.error(e); process.exit(1); });
