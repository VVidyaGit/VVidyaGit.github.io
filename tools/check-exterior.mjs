// 从项目根目录运行 node tools/check-exterior.mjs。直接加载实际农场模型，无需浏览器或存档。
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
try {
  const { walkSurface, fieldSampler } = await server.ssrLoadModule('/src/scene3d/walkSurface.ts');
  const { exteriorLandmarks, meadowBounds, bridges } = await server.ssrLoadModule(
    '/src/scene3d/exteriorLandmarks.ts',
  );
  const { addCrossings } = await server.ssrLoadModule('/src/scene3d/exteriorScenery.ts');
  const bytes = await readFile('public/assets/models/farm_lod.glb');
  const { scene } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    '',
  );
  const meshes = [];
  scene.traverseVisible((m) => {
    if (m.isMesh && (m.name === 'Mesh_5' || /碎砖|木桥面/.test(m.name))) meshes.push(m);
  });
  scene.updateMatrixWorld(true);
  const sample = fieldSampler(scene.getObjectByName('Mesh_5'));
  const pos = (x, z) => new THREE.Vector3(x, 0, z);
  const home = pos(-2, 3);
  for (const light of [true, false]) {
    const root = new THREE.Group();
    const surface = walkSurface([...meshes, ...addCrossings(root, sample, light)]);
    const { height, path, clear, canWalk } = surface;
    let cells = 0;
    for (let i = -meadowBounds.x * 5; i <= meadowBounds.x * 5; i++)
      for (let j = -meadowBounds.z * 5; j <= meadowBounds.z * 5; j++) if (canWalk(i / 5, j / 5)) cells++;
    const area = cells * 0.04;
    assert(area > 3 * 137.24);
    const destinations = [
      [-1.96, 6.95],
      [-2.79, 6.66],
      [-11, 6],
      [-2, -10],
      [-11, -11.7],
      [5.2, -4.2],
      [6.5, -16],
      [14, 3],
      [-20, 16],
      [21, 16],
      [20, -16],
      [-21, -16],
      [4.4, 4],
      ...bridges.map((b) => [(b.left + b.right) / 2, b.z]),
    ].map(([x, z]) => pos(x, z));
    for (const anchor of Object.values(exteriorLandmarks(height))) {
      const { position: a, interactPoint: b } = anchor;
      assert(clear(a.x, a.z, b.x, b.z), anchor.id);
      assert(Math.abs(Math.atan2(b.x - a.x, b.z - a.z) - anchor.facingY) < 1e-5);
      for (const p of [a, b]) {
        assert.equal(p.y, height(p.x, p.z));
        for (const [dx, dz] of [
          [0.28, 0],
          [-0.28, 0],
          [0, 0.28],
          [0, -0.28],
        ])
          assert(canWalk(p.x + dx, p.z + dz), anchor.id);
        destinations.push(pos(p.x, p.z));
      }
    }
    for (const [x, z] of [
      [2, -9.8],
      [10, 12],
      [4.4, 4],
    ])
      assert(clear(x - 2.6, z, x + 2.6, z), 'bridge ' + z);
    for (const [x, z] of [
      [-2, -2],
      [-7, 6],
      [6.4, -13.5],
      [12, 7.6],
      [4.4, 3],
      [3, -8],
      [14.6, 4.1],
      [0, 30],
      [-35, 0],
    ]) {
      assert(!canWalk(x, z), x + ',' + z);
      const end = path(home, pos(x, z)).at(-1);
      assert(end && canWalk(end.x, end.z));
      assert(end.distanceTo(surface.nearest(x, z)) < 1e-6);
    }
    let routes = 0;
    for (const a of [home, ...destinations])
      for (const b of [home, ...destinations]) {
        const route = path(a, b);
        let p = a;
        for (const q of route) {
          assert(clear(p.x, p.z, q.x, q.z));
          const n = Math.max(1, Math.ceil(p.distanceTo(q) / 0.04));
          for (let k = 1; k <= n; k++) {
            const t = k / n;
            assert(canWalk(p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t));
          }
          p = q;
        }
        assert(Math.hypot(p.x - b.x, p.z - b.z) < 1e-6, JSON.stringify({ a, b, p }));
        routes++;
      }
    // 固定种子包含地图外点击以及斜向抵达边界。按不同帧率拆分每段，检查与实际移动一致的碰撞。
    let seed = 8;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    let previous = home;
    for (let i = 0; i < 1200; i++) {
      const click = pos(52 * random() - 26, 44 * random() - 22);
      const target = surface.nearest(click.x, click.z);
      const route = path(previous, click);
      assert(route.length);
      for (const q of route) {
        const n = Math.max(1, Math.ceil(previous.distanceTo(q) / [0.081, 0.118, 0.283][i % 3]));
        const dx = q.x - previous.x,
          dz = q.z - previous.z;
        for (let k = 0; k < n; k++)
          assert(
            clear(
              previous.x + (dx * k) / n,
              previous.z + (dz * k) / n,
              previous.x + (dx * (k + 1)) / n,
              previous.z + (dz * (k + 1)) / n,
            ),
            'random route ' + i,
          );
        previous = q;
      }
      assert(previous.distanceTo(target) < 1e-6);
    }
    console.log(
      light ? 'light' : 'high',
      area.toFixed(2),
      'walkable,',
      routes,
      'fixed routes + 1200 random routes OK',
    );
  }
} finally {
  await server.close();
}
