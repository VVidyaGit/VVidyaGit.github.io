/**
 * 暖阳童话庄园 · iPadOS 15.8.5 Safari 兼容纯本地离线 Service Worker
 * - 首次联网打开后自动将程序、3D 农场模型、15 套女孩造型、4 只萌宠、22 件配饰与配乐全部缓存至本机；
 * - 装饰和游戏程序安装完成后可离线打开，配乐暂不可用时仍能进入游戏；
 * - 仅缓存 200 OK 完整响应，安全跳过 Safari 音频 206 Range 分片响应，避免 iOS 播放报错。
 */
// 在原有缓存内增量更新，避免升级时同时存放两份庄园和人物模型。
const CACHE_NAME = 'kids-manor-offline-v3';
const SOUNDTRACK = '/assets/audio/farm_bgm.mp3';
const VOICE_ROOT = '/assets/audio/voice/';
const VOICE_MANIFEST = '__VOICE_MANIFEST__';

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/apple-touch-icon.png',
  '/icon-512.png',
  '/assets/models/farm_lod.glb',
  '/assets/models/manor-lod-v1.glb',
  '/assets/models/maple/Sunny.glb',
  '/assets/models/maple/Rose.glb',
  '/assets/models/maple/Forest.glb',
  '/assets/models/maple/sunflower.glb',
  '/assets/models/maple/sailor.glb',
  '/assets/models/maple/raincoat.glb',
  '/assets/models/maple/chef.glb',
  '/assets/models/maple/bunny_pj.glb',
  '/assets/models/maple/red_cape.glb',
  '/assets/models/maple/ballet.glb',
  '/assets/models/maple/christmas.glb',
  '/assets/models/maple/hanfu.glb',
  '/assets/models/maple/starry.glb',
  '/assets/models/maple/ice_princess.glb',
  '/assets/models/maple/fairy_crown.glb',
  '/assets/models/maple/orange_cat.glb',
  '/assets/models/maple/baby_dino.glb',
  '/assets/models/maple/white_bunny.glb',
  '/assets/models/maple/corgi_pup.glb',
  '/assets/models/maple/avatar_headwear_star_clip.glb',
  '/assets/models/maple/avatar_headwear_pink_bow.glb',
  '/assets/models/maple/avatar_headwear_flower_crown.glb',
  '/assets/models/maple/avatar_headwear_tiara.glb',
  '/assets/models/maple/avatar_headwear_halo.glb',
  '/assets/models/maple/avatar_accessory_strawberry_bag.glb',
  '/assets/models/maple/avatar_accessory_rainbow_bag.glb',
  '/assets/models/maple/avatar_accessory_magic_wand.glb',
  '/assets/models/maple/avatar_accessory_heart_balloon.glb',
  '/assets/models/maple/avatar_accessory_fairy_wings.glb',
  '/assets/models/maple/pet_skin_red_bell.glb',
  '/assets/models/maple/pet_skin_bowtie.glb',
  '/assets/models/maple/pet_skin_strawberry_hat.glb',
  '/assets/models/maple/pet_skin_rainbow_scarf.glb',
  '/assets/models/maple/pet_skin_star_glasses.glb',
  '/assets/models/maple/pet_skin_flower_crown.glb',
  '/assets/models/maple/pet_skin_angel_halo.glb',
  '/assets/models/maple/pet_skin_fairy_wings.glb',
  '/assets/models/maple/pet_skin_cat_wizard_hat.glb',
  '/assets/models/maple/pet_skin_dino_sunglasses.glb',
  '/assets/models/maple/pet_skin_bunny_flower_crown.glb',
  '/assets/models/maple/pet_skin_corgi_cape.glb',
  SOUNDTRACK,
  '/assets/pets/orange_cat.png',
  '/assets/pets/baby_dino.png',
  '/assets/pets/white_bunny.png',
  '/assets/pets/corgi_pup.png',
  '/assets/avatar/outfits/outfit_daily.webp',
  '/assets/avatar/outfits/outfit_forest.webp',
  '/assets/avatar/outfits/outfit_sunflower.webp',
  '/assets/avatar/outfits/outfit_sailor.webp',
  '/assets/avatar/outfits/outfit_raincoat.webp',
  '/assets/avatar/outfits/outfit_chef.webp',
  '/assets/avatar/outfits/outfit_bunny_pj.webp',
  '/assets/avatar/outfits/outfit_strawberry.webp',
  '/assets/avatar/outfits/outfit_red_cape.webp',
  '/assets/avatar/outfits/outfit_ballet.webp',
  '/assets/avatar/outfits/outfit_christmas.webp',
  '/assets/avatar/outfits/outfit_hanfu.webp',
  '/assets/avatar/outfits/outfit_starry.webp',
  '/assets/avatar/outfits/outfit_ice_princess.webp',
  '/assets/avatar/outfits/outfit_fairy_crown.webp',
];

// Only the decoded MP3 is stored. No audio strings enter the game's JS bundle.
async function cacheSoundtrack(cache, url) {
  const pack = await fetch('/offline-audio.json', { cache: 'reload' });
  if (!pack.ok) return;
  const { mp3 } = await pack.json();
  const bytes = Uint8Array.from(atob(mp3), (ch) => ch.charCodeAt(0));
  await cache.put(
    url,
    new Response(bytes, {
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(bytes.length),
        'Accept-Ranges': 'bytes',
      },
    }),
  );
}

// Parallelism is limited to two 512 KiB groups. Only full MP3 responses are
// stored, even when the host serves partial responses for media URLs.
async function installVoices(cache) {
  const response = await fetch(VOICE_MANIFEST, { cache: 'no-store' });
  if (response.status !== 200) throw Error('Missing voice manifest');
  const groups = await response.clone().json();
  const existing = new Set((await cache.keys()).map(req => new URL(req.url).pathname));
  const wanted = new Set();
  async function next() {
    while (groups.length) {
      const { url, clips } = groups.shift();
      const paths = clips.map(([id]) => VOICE_ROOT + id + '.mp3');
      for (const path of paths) wanted.add(path);
      if (paths.every(path => existing.has(path))) continue;
      const res = await fetch(url, { cache: 'no-store' });
      if (res.status !== 200) throw Error(url);
      const data = await res.arrayBuffer();
      if (data.byteLength !== clips.reduce((n, clip) => n + clip[1], 0)) throw Error(url);
      let offset = 0;
      for (let i = 0; i < clips.length; i++) {
        const length = clips[i][1];
        if (!existing.has(paths[i])) {
          const bytes = data.slice(offset, offset + length);
          await cache.put(paths[i], new Response(bytes, {
            headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': String(length), 'Accept-Ranges': 'bytes' },
          }));
        }
        offset += length;
      }
    }
  }
  await Promise.all([next(), next()]);
  await cache.put(VOICE_MANIFEST, response);
  return wanted;
}

async function installGame() {
  const cache = await caches.open(CACHE_NAME);
  const index = await fetch('/index.html', { cache: 'reload' });
  if (index.status !== 200) throw Error('index.html');
  const html = await index.clone().text();
  // Vite 的文件名含内容哈希，包括旧版 Safari 使用的脚本。
  const bundles = Array.from(html.matchAll(/(?:href|src)="(\/assets\/[^"]+\.(?:js|css))"/g), (m) => m[1]);
  const queue = [...new Set([...bundles, ...PRECACHE_URLS.slice(2)])];
  async function cacheNext() {
    while (queue.length) {
      const url = queue.shift();
      if (await cache.match(url)) continue;
      try {
        const res = await fetch(url, { cache: 'reload' });
        if (res.status !== 200 || res.headers.get('content-type')?.includes('text/html')) throw Error(url);
        await cache.put(url, res);
      } catch (error) {
        if (url === SOUNDTRACK) await cacheSoundtrack(cache, url).catch(() => {});
        // 音频和减面索引可以缺省，完整模型和入口脚本必须可用。
        if (url !== SOUNDTRACK && !url.endsWith('/manor-lod-v1.glb')) throw error;
      }
    }
  }
  await Promise.all([cacheNext(), cacheNext(), cacheNext()]);
  const voices = await installVoices(cache);
  await cache.put('/index.html', index.clone());
  await cache.put('/', index);
  // Retire only superseded Vite entry files, after the full replacement has been cached.
  const urls = await cache.keys();
  for (const req of urls) {
    const path = new URL(req.url).pathname;
    if ((path.startsWith(VOICE_ROOT) && !voices.has(path)) ||
        (path.startsWith('/offline-voice/') && path !== VOICE_MANIFEST) ||
        path.startsWith('/assets/audio/voice-preview/')) await cache.delete(req);
    if (/^\/assets\/(?:index|polyfills)-[\w-]+\.(?:js|css)$/.test(path) && !bundles.includes(path))
      await cache.delete(req);
  }
  await self.skipWaiting();
}

self.addEventListener('install', (event) => event.waitUntil(installGame()));

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('kids-manor-offline-') && k !== CACHE_NAME)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function audioRange(req, path) {
  const cached = await caches.match(path, { cacheName: CACHE_NAME, ignoreVary: true });
  if (!cached) return fetch(req);
  const match = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!match || (!match[1] && !match[2])) return cached;
  const data = await cached.blob();
  const start = match[1] ? Number(match[1]) : Math.max(0, data.size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), data.size - 1) : data.size - 1;
  if (start > end)
    return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + data.size } });
  return new Response(data.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Accept-Ranges': 'bytes',
      'Content-Range': 'bytes ' + start + '-' + end + '/' + data.size,
      'Content-Length': String(end - start + 1),
    },
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 页面导航：优先走网络拿最新版，断网/离线立即回落本地缓存 index.html
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => (res.ok ? res : Promise.reject(Error('navigation failed'))))
        .catch(() => caches.match('/index.html').then((hit) => hit || caches.match('/'))),
    );
    return;
  }

  // Respond to Safari's initial two-byte probe and subsequent seek requests.
  if (url.pathname.startsWith('/offline-voice/') && url.pathname.endsWith('.bin')) return;
  if (req.headers.has('range') && url.pathname.endsWith('.mp3')) {
    event.respondWith(audioRange(req, url.pathname));
    return;
  }

  // 静态资源（JS/CSS/GLB/WebP/PNG/MP3）：缓存优先，首次命中自动写入缓存
  event.respondWith(
    // 预缓存请求与带 crossorigin 的入口标签可能具有不同的 Origin 请求头。
    caches
      .match(req, {
        cacheName: CACHE_NAME,
        ignoreVary: url.pathname.startsWith('/assets/'),
      })
      .then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.status === 200 && res.type === 'basic' &&
              (!url.pathname.startsWith(VOICE_ROOT) || res.headers.get('content-type')?.startsWith('audio/'))) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        });
      }),
  );
});
