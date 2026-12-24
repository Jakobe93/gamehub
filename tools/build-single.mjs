// Builds GameNight.html: the whole app in one file that runs by double-clicking it (no server, no install).
// node tools/build-single.mjs   (needs esbuild: npm i --no-save esbuild)
import { build } from 'esbuild';
import fs from 'fs';

const root = new URL('..', import.meta.url).pathname;
const read = p => fs.readFileSync(root + p);
const safe = s => s.replace(/<\/script/gi, '<\\/script'); // keep inline code from closing its tag

const js = (await build({ entryPoints: [root + 'js/app.js'], bundle: true, format: 'iife', write: false, minify: true, target: 'es2020' })).outputFiles[0].text;
const css = read('css/style.css').toString().replace(/url\('\.\.\/fonts\/([\w-]+\.woff2)'\)/g, (_, f) => `url(data:font/woff2;base64,${read('fonts/' + f).toString('base64')})`);
const assets = {};
for (const dir of ['assets/pieces', 'assets/cards']) for (const f of fs.readdirSync(root + dir).filter(f => f.endsWith('.svg'))) assets[dir + '/' + f] = 'data:image/svg+xml;base64,' + read(dir + '/' + f).toString('base64');
for (const dir of ['assets/conquest', 'assets/frontier', 'assets/goose', 'assets/dreadgate', 'assets/curling', 'assets/susstation', 'assets/backs', 'assets/cribbage', 'assets/table', 'assets/mahjong', 'assets/boards', 'assets/fleet', 'assets/snakepit', 'assets/chips', 'assets/carved', 'assets/starswarm', 'assets/airhockey', 'assets/blockfall', 'assets/pool', 'assets/shuffle', 'assets/ninepots', 'assets/bubbles', 'assets/runner', 'assets/looks', 'assets/covers', 'assets/stormglass']) for (const f of fs.existsSync(root + dir) ? fs.readdirSync(root + dir).filter(f => /\.(jpg|png|webp)$/.test(f)) : []) assets[dir + '/' + f] = `data:image/${f.endsWith('.png') ? 'png' : f.endsWith('.webp') ? 'webp' : 'jpeg'};base64,` + read(dir + '/' + f).toString('base64');
for (const dir of ['assets/runner3d', 'assets/curling']) for (const f of fs.readdirSync(root + dir).filter(f => f.endsWith('.glb'))) assets[dir + '/' + f] = 'data:model/gltf-binary;base64,' + read(dir + '/' + f).toString('base64');
for (const f of fs.readdirSync(root + 'assets/stormglass').filter(f => f.endsWith('.json'))) assets['assets/stormglass/' + f] = 'data:application/json;base64,' + read('assets/stormglass/' + f).toString('base64');
for (const f of fs.readdirSync(root + 'assets/sfx').filter(f => f.endsWith('.mp3'))) assets['assets/sfx/' + f] = 'data:audio/mpeg;base64,' + read('assets/sfx/' + f).toString('base64');
const icon = 'data:image/png;base64,' + read('icons/icon-192.png').toString('base64');
const version = JSON.parse(fs.readFileSync(root + 'tools/version.json', 'utf8')).version;

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#12131b">
<title>Game Night</title>
<link rel="icon" href="${icon}">
<style>${css}</style>
</head><body>
<div id="app"></div><div id="toasts"></div>
<script type="text/plain" id="gn-words">${read('words.txt').toString()}</script>
<script type="text/plain" id="gn-sf">${safe(read('vendor/stockfish/stockfish-19-lite-single.js').toString())}</script>
<script type="text/plain" id="gn-wasm">${read('vendor/stockfish/stockfish-19-lite-single.wasm').toString('base64')}</script>
<script>
window.__GN = { single: true, version: ${JSON.stringify(version)}, assets: ${JSON.stringify(assets)},
  get words() { return document.getElementById('gn-words').textContent; },
  get stockfish() { return { js: document.getElementById('gn-sf').textContent, wasm: document.getElementById('gn-wasm').textContent }; } };
</script>
<script>${safe(read('vendor/peerjs.min.js').toString())}</script>
<script>${safe(js)}</script>
</body></html>`;
fs.writeFileSync(root + 'GameNight.html', html);
console.log('GameNight.html', (html.length / 1048576).toFixed(1), 'MB');
