// Copies every runtime library, decoder and font into vendor/, so the game never needs a CDN (GitHub Pages, offline, App Store).
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const T = 'node_modules/three/', J = T + 'examples/jsm/', V = 'vendor/';
rmSync(V, { recursive: true, force: true });
const put = (from, to) => { mkdirSync(V + to.replace(/[^/]*$/, ''), { recursive: true }); cpSync(from, V + to); };
put(T + 'build/three.module.min.js', 'three.module.min.js'); put(T + 'LICENSE', 'three.LICENSE');
for (const f of ['loaders/GLTFLoader.js', 'loaders/DRACOLoader.js', 'loaders/KTX2Loader.js', 'utils/WorkerPool.js', 'utils/BufferGeometryUtils.js', 'utils/SkeletonUtils.js',
  'libs/ktx-parse.module.js', 'libs/zstddec.module.js', 'libs/meshopt_decoder.module.js']) put(J + f, 'jsm/' + f);
for (const f of ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js']) put(J + 'libs/draco/gltf/' + f, 'draco/' + f);
for (const f of ['basis_transcoder.js', 'basis_transcoder.wasm']) put(J + 'libs/basis/' + f, 'basis/' + f);
const faces = [['Lilita One', 'lilita-one', 400], ['Rubik', 'rubik', 500], ['Rubik', 'rubik', 700]];
for (const [, p, w] of faces) put(`node_modules/@fontsource/${p}/files/${p}-latin-${w}-normal.woff2`, `fonts/${p}-${w}.woff2`);
for (const p of ['lilita-one', 'rubik']) put(`node_modules/@fontsource/${p}/LICENSE`, `fonts/${p}.LICENSE`);
cpSync('licenses', V + 'licenses', { recursive: true });   // the texts for libraries that don't bring their own; they must ship with the game
writeFileSync(V + 'fonts/fonts.css', faces.map(([n, p, w]) => `@font-face{font-family:"${n}";font-weight:${w};font-display:swap;src:url(${p}-${w}.woff2) format("woff2")}`).join('\n') + '\n');
console.log('vendor/ ready, three r' + JSON.parse(readFileSync(T + 'package.json')).version);
