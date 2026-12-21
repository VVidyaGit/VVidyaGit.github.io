// Bundle the already-local soundtrack for offline installation on static hosts that
// only return partial media responses. Never add the encoded copy to Cache Storage.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const audio = readFileSync('dist/assets/audio/farm_bgm.mp3');
const html = readFileSync('dist/index.html', 'utf8');
const entries = [...html.matchAll(/(?:href|src)="(\/assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
if (!entries.length) throw Error('No offline entry points found');
writeFileSync('dist/offline-audio.json', JSON.stringify({ mp3: audio.toString('base64') }));
// The application imports only text -> file IDs. For a first offline install
// transfer small binary groups instead of 1,000+ individual media requests.
// The SW unpacks directly into the normal URL cache, never storing a second copy.
const voiceDir = 'dist/assets/audio/voice';
const index = JSON.parse(readFileSync('src/data/voiceIndex.json', 'utf8'));
const ids = [...new Set(Object.values(index))].sort();
const files = readdirSync(voiceDir).sort();
if (!ids.length || files.length !== ids.length || ids.some((id, i) => files[i] !== id + '.mp3'))
  throw Error('Voice index differs from MP3 inventory. Run tools/generate-voices.py.');
const digest = data => createHash('sha256').update(data).digest('hex').slice(0, 20);
mkdirSync('dist/offline-voice', { recursive: true });
const groups = [];
let pending = [];
let bytes = 0;
function flush() {
  if (!pending.length) return;
  const pack = Buffer.concat(pending.map(item => item.audio));
  const url = '/offline-voice/' + digest(pack) + '.bin';
  writeFileSync('dist' + url, pack);
  groups.push({ url, clips: pending.map(item => [item.id, item.audio.length]) });
  pending = [];
  bytes = 0;
}
for (const id of ids) {
  const audio = readFileSync(voiceDir + '/' + id + '.mp3');
  if (!audio.length) throw Error('Empty recording: ' + id);
  if (bytes + audio.length > 512 * 1024) flush();
  pending.push({ id, audio });
  bytes += audio.length;
}
flush();
const manifest = JSON.stringify(groups);
const voiceUrl = '/offline-voice/' + digest(manifest) + '.json';
writeFileSync('dist' + voiceUrl, manifest);
console.log('Offline voice:', files.length, 'MP3 in', groups.length, 'groups');

// A change to a voice or entry bundle must trigger the browser's SW update check.
const worker = readFileSync('public/sw.js', 'utf8');
writeFileSync('dist/sw.js', worker.replace('__VOICE_MANIFEST__', voiceUrl) + '\n// ' + entries.join(' ') + '\n');
