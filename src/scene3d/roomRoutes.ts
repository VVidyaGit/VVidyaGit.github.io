import { Box3, Vector3 } from 'three';
import { canWalkInside, getInteriorWalkHeight } from './interiorWalk';
import type { SweetFurniture } from './sweetFurniture';

// 同一张可达网格服务于女孩、宠物和家具。只在摆放变化时重建，不在逐帧跟随时寻路。
const step = 0.16,
  cols = 107,
  rows = 67;
const count = cols * rows;
const xAt = (i: number) => ((i % cols) - 53) * step;
const zAt = (i: number) => (Math.floor(i / cols) - 33) * step;
function point(x: number, z: number) {
  return new Vector3(x, getInteriorWalkHeight(x, z), z);
}
export class RoomRoutes {
  private solids: Box3[] = [];
  private free = new Uint8Array(count);
  private previous = new Int16Array(count);
  private queue = new Int16Array(count);

  sync(objects: SweetFurniture[]) {
    this.solids = [];
    for (const f of objects) {
      if (!f.footprint) continue;
      f.updateMatrix();
      const box = f.footprint.clone().applyMatrix4(f.matrix);
      this.solids.push(box.expandByScalar(0.197));
    }
    for (let i = 0; i < count; i++) this.free[i] = Number(this.canWalk(xAt(i), zAt(i)));
  }
  canWalk(x: number, z: number) {
    if (!canWalkInside(x, z)) return false;
    return !this.solids.some((b) => x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z);
  }
  onLevel(p: Vector3) {
    return this.canWalk(p.x, p.z) && Math.abs(getInteriorWalkHeight(p.x, p.z) - p.y) < 0.001;
  }
  clear(from: Vector3, to: Vector3) {
    const n = Math.ceil(from.distanceTo(to) / 0.062);
    for (let i = 1; i <= n; i++) {
      const x = from.x + ((to.x - from.x) * i) / n,
        z = from.z + ((to.z - from.z) * i) / n;
      if (!this.canWalk(x, z)) return false;
    }
    return true;
  }
  private closest(p: Vector3, reachable = false) {
    let best = -1,
      distance = Infinity;
    for (let i = 0; i < count; i++) {
      if (!this.free[i] || (reachable && this.previous[i] < 0)) continue;
      const x = xAt(i),
        z = zAt(i);
      const delta = getInteriorWalkHeight(x, z) - p.y;
      const d =
        (x - p.x) ** 2 + (z - p.z) ** 2 + 4 * delta ** 2 + (reachable && Math.abs(delta) > 0.001 ? 100 : 0);
      if (d < distance) {
        distance = d;
        best = i;
      }
    }
    return best;
  }
  unstick(p: Vector3) {
    if (this.onLevel(p)) return;
    const i = this.closest(p);
    if (i >= 0) p.copy(point(xAt(i), zAt(i)));
  }
  path(from: Vector3, to: Vector3) {
    if (this.onLevel(to) && this.clear(from, to)) return [to.clone()];
    const start = this.closest(from);
    if (start < 0) return [from.clone()];
    this.previous.fill(-1);
    this.previous[start] = start;
    this.queue[0] = start;
    let end = 1;
    for (let j = 0; j < end; j++) {
      const at = this.queue[j];
      for (const next of [at + cols, at - cols, at - 1, at + 1]) {
        if (!this.free[next] || this.previous[next] >= 0) continue;
        this.queue[end++] = next;
        this.previous[next] = at;
      }
    }
    // 前方被挡时，选同层最近的可达边缘。绝不把穿过栏杆的直线当作捷径。
    const path: Vector3[] = [];
    for (let i = this.closest(to, true); ; i = this.previous[i]) {
      path.push(point(xAt(i), zAt(i)));
      if (i === start) break;
    }
    if (this.onLevel(to) && this.clear(path[0], to)) path.unshift(to.clone());
    const result: Vector3[] = [];
    let anchor = from;
    for (let j = path.length - 1; j >= 0; j--) {
      if (j > 0 && this.clear(anchor, path[j - 1])) continue;
      anchor = path[j];
      result.push(anchor);
    }
    return result;
  }
}
