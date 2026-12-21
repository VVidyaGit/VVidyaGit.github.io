import * as THREE from 'three';
import { blockedByScenery, meadowBounds } from './exteriorLandmarks';

const step = 0.2;
const { x: halfWidth, z: halfDepth } = meadowBounds;
const cols = Math.round((2 * halfWidth) / step) + 1,
  rows = Math.round((2 * halfDepth) / step) + 1;
const wx = (id: number) => (id % cols) * step - halfWidth;
const wz = (id: number) => Math.floor(id / cols) * step - halfDepth;
const col = (x: number) => (x + halfWidth) / step;
const row = (z: number) => (z + halfDepth) / step;
const cell = (x: number, z: number) => Math.round(col(x)) + cols * Math.round(row(z));

// 只在加载时把可行走三角形投影到高度表。手指点地仍用原网格射线，行走每帧查表。
function raster(meshes: THREE.Mesh[], left: number, back: number, step: number, cols: number, rows: number) {
  const heights = new Float32Array(rows * cols).fill(-Infinity);
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3();
  for (const mesh of meshes) {
    const geo = mesh.geometry,
      idx = geo.index,
      pos = geo.getAttribute('position');
    const read = (v: THREE.Vector3, i: number) =>
      v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(mesh.matrixWorld);
    for (let i = 0; i < (idx?.count ?? pos.count); i += 3) {
      read(a, i);
      read(b, i + 1);
      read(c, i + 2);
      const x0 = Math.max(0, Math.ceil((Math.min(a.x, b.x, c.x) - left) / step));
      const x1 = Math.min(cols - 1, Math.floor((Math.max(a.x, b.x, c.x) - left) / step));
      const z0 = Math.max(0, Math.ceil((Math.min(a.z, b.z, c.z) - back) / step));
      const z1 = Math.min(rows - 1, Math.floor((Math.max(a.z, b.z, c.z) - back) / step));
      const det = (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
      if (Math.abs(det) < 1e-7) continue;
      for (let j = z0; j <= z1; j++)
        for (let k = x0; k <= x1; k++) {
          const id = j * cols + k,
            x = left + k * step - a.x,
            z = back + j * step - a.z;
          const u = (x * (c.z - a.z) - z * (c.x - a.x)) / det;
          const v = ((b.x - a.x) * z - (b.z - a.z) * x) / det;
          if (u >= -0.0001 && v >= -0.0001 && u + v <= 1.0001)
            heights[id] = Math.max(heights[id], a.y + (b.y - a.y) * u + (c.y - a.y) * v);
        }
    }
  }
  return heights;
}

export function fieldSampler(ground: THREE.Mesh) {
  const data = raster([ground], -25, -25, 0.25, 201, 201);
  return (x: number, z: number) => data[Math.round((x + 25) * 4) + 201 * Math.round((z + 25) * 4)];
}

export function walkSurface(meshes: THREE.Mesh[]) {
  const heights = raster(meshes, -halfWidth, -halfDepth, step, cols, rows);
  const open = new Uint8Array(heights.length);
  // 水面在 -0.38，给岸边留半个格子。桥板和碎石路已经一起投影到高度表。
  for (let i = 0; i < open.length; i++)
    if (heights[i] >= -0.25 && !blockedByScenery(wx(i), wz(i))) open[i] = 1;

  // 加载、点击和宠物绕障时广搜。复用队列和前驱表，大地图格号已经超过 Int16 上限。
  const prev = new Int32Array(open.length),
    queue = new Int32Array(open.length);
  function visit(next: number, id: number, tail: number) {
    if (open[next] && prev[next] === -1) {
      prev[next] = id;
      queue[tail++] = next;
    }
    return tail;
  }
  function search(start: number, end = -1) {
    prev.fill(-1);
    prev[start] = start;
    queue[0] = start;
    let tail = 1;
    for (let head = 0; head < tail; head++) {
      const id = queue[head];
      if (id === end) break;
      const column = id % cols;
      if (column > 0) tail = visit(id - 1, id, tail);
      if (column < cols - 1) tail = visit(id + 1, id, tail);
      if (id >= cols) tail = visit(id - cols, id, tail);
      if (id < open.length - cols) tail = visit(id + cols, id, tail);
    }
  }
  // 孤立石尖和被水包围的小格不能作为吸附目标。
  search(cell(-2, 3));
  for (let i = 0; i < open.length; i++) if (prev[i] === -1) open[i] = 0;

  function canWalk(x: number, z: number) {
    // 走完最后一小步时浮点累加可能使 18 变成 18.000000000000007。
    const epsilon = 1e-8;
    return Math.abs(x) <= halfWidth + epsilon && Math.abs(z) <= halfDepth + epsilon && open[cell(x, z)] === 1;
  }
  function height(x: number, z: number) {
    const u = THREE.MathUtils.clamp(col(x), 0, cols - 1),
      v = THREE.MathUtils.clamp(row(z), 0, rows - 1);
    const i = Math.min(cols - 2, Math.floor(u)),
      j = Math.min(rows - 2, Math.floor(v)),
      k = i + j * cols;
    const lerp = THREE.MathUtils.lerp;
    const y = lerp(
      lerp(heights[k], heights[k + 1], u - i),
      lerp(heights[k + cols], heights[k + cols + 1], u - i),
      v - j,
    );
    return Number.isFinite(y) ? y : 0;
  }
  function nearest(x: number, z: number) {
    if (!canWalk(x, z)) {
      let best = Infinity,
        found = 0;
      for (let i = 0; i < open.length; i++) {
        if (!open[i]) continue;
        const distance = (wx(i) - x) ** 2 + (wz(i) - z) ** 2;
        if (distance < best) {
          best = distance;
          found = i;
        }
      }
      x = wx(found);
      z = wz(found);
    }
    return new THREE.Vector3(x, height(x, z), z);
  }

  // 逐条跨过栅格边线。即使低帧率下单步大于一格，也不能穿角或跨过窄栏杆。
  function clear(x: number, z: number, tx: number, tz: number) {
    if (!canWalk(tx, tz) || !canWalk(x, z)) return false;
    const u = col(x),
      v = row(z);
    let i = Math.round(u),
      j = Math.round(v);
    const endI = Math.round(col(tx)),
      endJ = Math.round(row(tz));
    const di = Math.sign(tx - x),
      dj = Math.sign(tz - z);
    const du = Math.abs(tx - x),
      dv = Math.abs(tz - z);
    while (i !== endI || j !== endJ) {
      const a = i === endI ? Infinity : (0.5 + (i - u) * di) * dv;
      const b = j === endJ ? Infinity : (0.5 + (j - v) * dj) * du;
      if (Math.abs(a - b) < 1e-8 && (!open[i + di + j * cols] || !open[i + (j + dj) * cols])) return false;
      if (a <= b) i += di;
      if (b <= a) j += dj;
      if (!open[i + j * cols]) return false;
    }
    return true;
  }

  function path(from: THREE.Vector3, to: THREE.Vector3) {
    const dest = nearest(to.x, to.z);
    if (clear(from.x, from.z, dest.x, dest.z)) return [dest];
    const origin = canWalk(from.x, from.z) ? from : nearest(from.x, from.z);
    const start = cell(origin.x, origin.z),
      end = cell(dest.x, dest.z);
    search(start, end);
    if (prev[end] === -1) return [];
    const points = [dest];
    for (let k = end; k !== start; k = prev[k]) points.push(new THREE.Vector3(wx(k), heights[k], wz(k)));
    const route: THREE.Vector3[] = origin === from ? [] : [origin];
    let p = origin;
    while (points.length) {
      // 栅格路线上选最远的直达点，保留桥头和转弯处。
      const i = points.findIndex((q) => clear(p.x, p.z, q.x, q.z));
      if (i < 0) return [];
      p = points[i];
      route.push(p);
      points.length = i;
    }
    return route;
  }
  return { canWalk, height, path, nearest, clear };
}
