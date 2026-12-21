// Bundle the already-local soundtrack for offline installation on static hosts that
// only return partial media responses. Never add the encoded copy to Cache Storage.
import { readFileSync, writeFileSync } from 'node:fs';
const audio = readFileSync('dist/assets/audio/farm_bgm.mp3');
const html = readFileSync('dist/index.html', 'utf8');
const entries = [...html.matchAll(/(?:href|src)="(\/assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
if (!entries.length) throw Error('No offline entry points found');
writeFileSync('dist/offline-audio.json', JSON.stringify({ mp3: audio.toString('base64') }));
// A change to an entry bundle must also trigger the browser's SW update check.
const worker = readFileSync('public/sw.js', 'utf8');
writeFileSync('dist/sw.js', worker + '\n// ' + entries.join(' ') + '\n');
