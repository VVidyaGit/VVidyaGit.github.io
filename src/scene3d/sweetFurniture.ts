import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { FurnitureItem } from '../types/game';
import { addMesh, batchSolids, contactShadow, star } from './objects';
import { GRID_CELL_D, GRID_CELL_W } from './interiorWalk';

const milk = 0xfff3dc,
  icing = 0xfffbf4,
  blush = 0xffc5cb,
  peach = 0xfa927e,
  rose = 0xe85879,
  berry = 0xca3451,
  gold = 0xf3b34f,
  butter = 0xffdf86,
  wood = 0xd48a56,
  toast = 0x914b36,
  cocoa = 0x502a37,
  mint = 0x79cfac,
  leaf = 0x399974,
  sky = 0x87d5e4,
  lilac = 0xb9a3ed;
const sweets = [rose, mint, butter, lilac, peach, sky];
const sides = [-1, 1];
const { sin, cos, PI } = Math;
type Point = [number, number, number];
type Paint = number | T.Material;
const paint = (c: Paint) =>
  typeof c === 'number' ? new T.MeshStandardMaterial({ color: c, roughness: 0.56 }) : c;
function group(g: T.Group, x = 0, y = 0, z = 0) {
  const part = new T.Group();
  part.position.set(x, y, z);
  g.add(part);
  return part;
}
function box(
  g: T.Group,
  c: Paint,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0.035,
) {
  return addMesh(
    g,
    r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
    paint(c),
    x,
    y,
    z,
  );
}
function bead(g: T.Group, c: Paint, x: number, y: number, z: number, w: number, h = w, d = w) {
  const n = g.scale.x < 0.32 ? 8 : w > 0.25 || h > 0.36 ? 16 : w > 0.08 ? 10 : 8;
  const b = addMesh(g, new T.SphereGeometry(1, n, n * 0.67), paint(c), x, y, z);
  b.scale.set(w, h, d);
  return b;
}
function cup(g: T.Group, c: Paint, x: number, y: number, z: number, r: number, h: number, base = r) {
  return addMesh(g, new T.CylinderGeometry(r, base, h, r > 0.35 ? 32 : r > 0.08 ? 16 : 9), paint(c), x, y, z);
}
function hoop(g: T.Group, c: Paint, x: number, y: number, z: number, r: number, t: number, flat = false) {
  const b = addMesh(g, new T.TorusGeometry(r, t, 7, r > 0.32 ? 40 : 18), paint(c), x, y, z);
  if (flat) b.rotation.x = -PI / 2;
  return b;
}
function pipe(g: T.Group, c: Paint, r: number, ...points: Point[]) {
  const line = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  return addMesh(g, new T.TubeGeometry(line, points.length * 4, r, 7, false), paint(c), 0, 0, 0);
}
function bow(g: T.Group, x: number, y: number, z: number, s: number) {
  const b = group(g, x, y, z);
  b.scale.setScalar(s);
  for (const i of sides) {
    box(b, rose, i * 0.155, -0.16, -0.045, 0.145, 0.37, 0.079, 0.035).rotation.z = i * 0.6;
    bead(b, rose, i * 0.197, 0.02, 0, 0.211, 0.163, 0.086).rotation.z = i * 0.23;
    bead(b, blush, i * 0.204, 0.061, 0.046, 0.171, 0.092, 0.051).rotation.z = i * 0.33;
    bead(b, peach, i * 0.17, 0, 0.077, 0.105, 0.018, 0.029).rotation.z = i * 0.14;
  }
  bead(b, berry, 0, 0, 0.037, 0.114, 0.124, 0.094);
  bead(b, butter, 0, 0.012, 0.12, 0.067);
}
function fruit(g: T.Group, x: number, y: number, z: number, r: number) {
  const b = group(g, x, y, z);
  b.scale.setScalar(r);
  bead(b, berry, 0, -0.09, 0, 0.92, 1, 0.78);
  for (const i of sides) bead(b, rose, i * 0.36, 0.24, 0, 0.62, 0.66, 0.74);
  for (let i = -1; i <= 1; i++) {
    bead(b, leaf, i * 0.35, 0.86, 0.29, 0.23, 0.44, 0.18).rotation.z = -i * 1.05;
    bead(b, butter, i * 0.44, 0.15, 0.79, 0.068, 0.106, 0.052);
  }
  for (const i of sides) bead(b, butter, i * 0.25, -0.38, 0.72, 0.066, 0.1, 0.042);
  return b;
}
function bear(g: T.Group, x: number, y: number, z: number, r: number) {
  const b = group(g, x, y, z);
  b.scale.setScalar(r);
  bead(b, wood, 0, 0, 0, 1, 0.89, 0.75);
  for (const s of sides) {
    bead(b, wood, s * 0.7, 0.65, 0, 0.36);
    bead(b, peach, s * 0.7, 0.65, 0.21, 0.205);
    bead(b, cocoa, s * 0.39, 0, 0.69, 0.098, 0.125, 0.063);
    bead(b, blush, s * 0.6, -0.205, 0.575, 0.164, 0.083, 0.061);
  }
  bead(b, milk, 0, -0.25, 0.7, 0.39, 0.287, 0.149);
  bead(b, cocoa, 0, -0.175, 0.845, 0.133, 0.09, 0.057);
}
function stool(g: T.Group, x: number, z: number, y: number, r: number) {
  for (const i of [-1, 0, 1]) {
    const a = (i * 2 * PI) / 3;
    cup(g, wood, x + r * 0.62 * sin(a), y * 0.42, z + r * 0.62 * cos(a), r * 0.145, y * 0.84, r * 0.2);
  }
  cup(g, gold, x, y - 0.13, z, r * 0.88, 0.083);
  bead(g, rose, x, y - 0.082, z, r, 0.104, r);
  bead(g, blush, x, y - 0.052, z, r * 0.99, 0.092, r * 0.99);
}
function cake(g: T.Group, x: number, y: number, z: number, s = 1) {
  const b = group(g, x, y, z);
  b.scale.setScalar(s);
  cup(b, peach, 0, 0.092, 0, 0.15, 0.184, 0.115);
  for (let j = 0; j < 3; j++)
    bead(b, icing, 0, 0.19 + j * 0.06, 0, 0.169 - j * 0.042, 0.081, 0.169 - j * 0.042);
  fruit(b, 0, 0.4, 0, 0.065);
}
function macaron(g: T.Group, x: number, y: number, z: number, c: number, r = 0.146) {
  bead(g, c, x, y + r * 0.34, z, r, r * 0.39, r);
  cup(g, milk, x, y + r * 0.65, z, r * 0.95, r * 0.28);
  bead(g, c, x, y + r * 0.98, z, r, r * 0.39, r);
}

export class SweetFurniture extends T.Group {
  body = group(this);
  // 负数表示静止。灯光开关与这次表演的寿命相互独立。
  age = -1;
  weight = 0;
  lamp?: boolean;
  ring!: T.Mesh;
  // 室内寻路用的占地，允许走到凳子、台面前的空处。
  footprint?: T.Box3;
  syncDishes?: (cookedDishes?: Record<string, number>) => void;
  syncArtwork?: (dataUrl?: string | null) => void;
  animate?: (time: number, dusk: number, t: number, k: number) => void;
  update(time: number, dusk: number) {
    this.animate?.(time, dusk, Math.max(0, this.age), this.weight);
  }
}

function bed(f: SweetFurniture) {
  const g = f.body;
  for (const i of sides)
    for (const j of sides) {
      cup(g, wood, 1.18 * i, 0.124, j * 1.22, 0.097, 0.248, 0.123);
      cup(g, gold, 1.18 * i, 0.077, j * 1.22, 0.124, 0.061);
    }
  box(g, rose, 0, 0.27, 0, 2.83, 0.25, 2.89, 0.12);
  box(g, blush, 0, 0.353, 0, 2.92, 0.185, 2.95, 0.092);
  box(g, milk, 0, 0.523, 0, 2.75, 0.25, 2.8, 0.124);
  box(g, peach, 0, 0.822, -1.345, 2.91, 1.16, 0.19, 0.094);
  for (let j = -2; j <= 2; j++) {
    const h = 1.24 - 0.1 * j * j;
    bead(g, blush, j * 0.488, h, -1.306, 0.454, 0.516, 0.167);
    bead(g, milk, j * 0.488, h, -1.241, 0.387, 0.45, 0.147);
    bead(g, gold, j * 0.488, h, -1.082, 0.052);
  }
  bow(g, 0, 1.658, -1.096, 1.32);
  box(g, icing, 0, 0.685, -0.803, 1.28, 0.167, 0.722, 0.081);
  for (const i of sides) {
    box(g, blush, i * 0.952, 0.806, -0.747, 0.56, 0.427, 0.477, 0.18).rotation.z = -i * 0.19;
    fruit(g, 0.951 * i, 0.962, -0.56, 0.229).rotation.z = -i * 0.22;
  }
  const quilt = group(f);
  // 细分床面后做一条形变轨道，缝线、蕾丝和草莓随棉被一起隆起，两侧仍垂在床沿。
  addMesh(quilt, new T.BoxGeometry(2.738, 0.253, 1.817, 24, 1, 18), paint(blush), 0, 0.716, 0.537);
  addMesh(quilt, new T.BoxGeometry(2.755, 0.156, 0.32, 24, 1, 3), paint(milk), 0, 0.833, -0.23);
  for (let j = -5; j <= 5; j++) {
    bead(quilt, icing, j * 0.245, 0.797, -0.058, 0.154, 0.083, 0.147);
    bead(quilt, milk, j * 0.247, 0.653, 1.387, 0.143, 0.117, 0.077);
    for (const z of [0.36, 1.075]) bead(quilt, j % 2 ? milk : rose, j * 0.236, 0.843, z, 0.044, 0.016, 0.044);
  }
  for (const i of [-1, 0, 1]) fruit(quilt, i * 0.746, 0.85, 0.711, 0.135).rotation.x = -PI / 2;
  batchSolids(quilt);
  const cloth = quilt.children.find((child) => child instanceof T.Mesh) as T.Mesh;
  const fabric = cloth.geometry;
  const rest = fabric.getAttribute('position');
  const raised = rest.clone();
  for (let i = 0; i < rest.count; i++) {
    const x = rest.getX(i),
      z = rest.getZ(i);
    const hem =
      T.MathUtils.smoothstep(Math.abs(x), 1.18, 1.38) * 0.076 + T.MathUtils.smoothstep(z, 1.26, 1.45) * 0.072;
    const y = rest.getY(i) - hem;
    rest.setY(i, y);
    const lift =
      (1 - T.MathUtils.smoothstep(Math.abs(x), 0.17, 1.105)) * (1 - T.MathUtils.smoothstep(z, 0.547, 1.376));
    raised.setXYZ(i, x, y + 0.39 * lift, z + 0.121 * lift);
  }
  fabric.computeVertexNormals();
  fabric.morphAttributes.position = [raised];
  cloth.updateMorphTargets();
  f.animate = (_time, _dusk, t, k) => {
    cloth.morphTargetInfluences![0] = k * (1 + 0.024 * sin(2.5 * t));
  };
}
function vanity(f: SweetFurniture) {
  const g = f.body;
  for (const i of sides) {
    for (const j of sides) cup(g, wood, 1.177 * i, 0.373, -0.233 + j * 0.274, 0.092, 0.746, 0.067);
    box(g, blush, 0.727 * i, 0.753, -0.254, 1.413, 0.313, 0.75, 0.085);
    box(g, milk, 0.727 * i, 0.753, 0.131, 1.275, 0.216, 0.061);
    bead(g, gold, 0.727 * i, 0.753, 0.195, 0.074);
  }
  box(g, rose, 0, 0.92, -0.25, 2.995, 0.096, 0.883);
  box(g, milk, 0, 0.992, -0.25, 3.032, 0.115, 0.938, 0.056);
  for (const i of sides) cup(g, gold, i * 0.498, 1.295, -0.578, 0.039, 0.51);
  bead(g, peach, 0, 1.659, -0.546, 0.772, 0.743, 0.099);
  hoop(g, gold, 0, 1.659, -0.459, 0.666, 0.047);
  bead(
    g,
    new T.MeshStandardMaterial({
      color: 0xadd8eb,
      metalness: 0.29,
      roughness: 0.19,
      emissive: 0x3d5f78,
      emissiveIntensity: 0.18,
    }),
    0,
    1.659,
    -0.468,
    0.645,
    0.636,
    0.053,
  );
  for (const i of [0, 1])
    box(
      g,
      new T.MeshBasicMaterial({ color: icing }),
      -0.284 + 0.139 * i,
      1.79,
      -0.403,
      0.068 - i * 0.033,
      0.574 - i * 0.183,
      0.017,
    ).rotation.z = -0.52;
  for (const j of sides)
    for (let i = -2; i <= 2; i++)
      bead(g, milk, j * 0.721 * cos(i * 0.37), 1.659 + 0.693 * sin(i * 0.37), -0.43, 0.051);
  bow(g, 0, 2.347, -0.357, 1.04);
  for (const [x, r, c] of [
    [-0.932, 0.146, lilac],
    [-1.237, 0.106, rose],
    [1.22, 0.129, sky],
  ]) {
    bead(g, c, x, 1.05 + r, -0.162, r, r, r * 0.815);
    cup(g, gold, x, 1.07 + 2 * r, -0.162, 0.057, 0.075);
    bead(g, butter, x, 1.135 + 2 * r, -0.162, 0.061);
  }
  box(g, peach, 0.789, 1.09, -0.104, 0.452, 0.069, 0.08);
  for (let j = 0; j < 7; j++) box(g, peach, 0.652 + 0.045 * j, 1.085, -0.012, 0.023, 0.029, 0.174, 0);
  stool(g, -0.936, 0.46, 0.465, 0.327);
}
function rug(f: SweetFurniture) {
  const g = f.body;
  // 2×2 正圆形云朵草莓圆毯，四边对称不偏椭圆。
  cup(g, rose, 0, 0.016, 0, 1.48, 0.032);
  cup(g, blush, 0, 0.034, 0, 1.32, 0.012);
  for (let j = 0; j < 24; j++) {
    const a = (j * PI) / 12;
    bead(g, milk, 1.42 * cos(a), 0.021, 1.42 * sin(a), 0.26, 0.02, 0.26);
    bead(g, peach, 1.48 * cos(a), 0.041, 1.48 * sin(a), 0.068, 0.009, 0.068);
    const stitch = bead(g, icing, 1.19 * cos(a), 0.043, 1.19 * sin(a), 0.09, 0.009, 0.027);
    stitch.rotation.y = Math.atan2(cos(a), sin(a));
  }
  const motif = fruit(g, 0, 0.05, 0, 0.62);
  motif.rotation.x = -PI / 2;
  motif.scale.z = 0.019;
  for (const i of sides)
    for (const j of sides) {
      const flower = group(g, i * 0.68, 0.05, j * 0.68);
      for (let k = 0; k < 5; k++)
        bead(flower, icing, 0.12 * sin(k * 1.257), 0, 0.12 * cos(k * 1.257), 0.082, 0.014, 0.082);
      bead(flower, butter, 0, 0.006, 0, 0.078, 0.018, 0.078);
    }
}
function wreath(f: SweetFurniture) {
  const g = f.body;
  hoop(g, wood, 0, -0.026, 0.018, 0.545, 0.071);
  for (let j = 0; j < 24; j++) {
    const a = (j * PI) / 12,
      x = 0.574 * sin(a),
      y = 0.574 * cos(a) - 0.03;
    bead(g, j % 2 ? mint : leaf, x, y, 0.069, 0.083, 0.178, 0.068).rotation.z = 1.069 - a;
    if (j % 4 === 2) {
      for (let i = 0; i < 5; i++)
        bead(
          g,
          j % 8 === 2 ? icing : blush,
          x + 0.087 * sin(1.257 * i),
          y + 0.087 * cos(1.257 * i),
          0.144,
          0.071,
        );
      bead(g, butter, x, y, 0.201, 0.059);
    } else if (!(j % 2)) fruit(g, x, y, 0.152, 0.087).rotation.z = -a * 0.5;
  }
  bow(g, 0, 0.463, 0.193, 1.29);
  addMesh(g, star(0.169), paint(gold), 0, -0.026, 0.09);
  cup(g, gold, 0, 0.247, 0.075, 0.015, 0.4);
}

function stove(f: SweetFurniture) {
  const g = f.body;
  box(g, rose, 0, 0.11, -0.17, 2.694, 0.22, 0.89, 0.09);
  box(g, blush, 0, 0.518, -0.254, 2.872, 0.875, 0.858, 0.118);
  box(g, peach, 0, 0.911, -0.17, 2.945, 0.103, 1.043);
  box(g, milk, 0, 0.963, -0.17, 3.026, 0.114, 1.056, 0.055);
  box(g, milk, 0, 1.397, -0.668, 2.865, 0.955, 0.106, 0.052);
  box(g, wood, 0, 1.873, -0.63, 2.994, 0.086, 0.18);
  for (let i = -3; i <= 3; i++) bead(g, i % 2 ? blush : icing, i * 0.39, 1.788, -0.561, 0.229, 0.133, 0.065);
  // 烤箱凹槽前沿保留独立玻璃，里面的小蛋糕能从正面看见。
  box(g, milk, -0.487, 0.45, 0.207, 1.721, 0.589, 0.064);
  box(g, toast, -0.487, 0.45, 0.247, 1.55, 0.491, 0.04);
  for (const x of [-0.875, -0.487, -0.099]) cake(g, x, 0.26, 0.377, 0.733);
  box(
    g,
    new T.MeshStandardMaterial({
      color: 0x92ddff,
      roughness: 0.18,
      transparent: true,
      opacity: 0.23,
      depthWrite: false,
    }),
    -0.487,
    0.45,
    0.508,
    1.548,
    0.488,
    0.015,
  );
  box(g, gold, -0.487, 0.677, 0.514, 1.294, 0.067, 0.074);
  for (const i of sides) {
    box(g, milk, 0.905, 0.423 + i * 0.139, 0.266, 0.831, 0.257, 0.193);
    box(g, blush, -0.487 + i * 0.82, 0.45, 0.359, 0.094, 0.571, 0.315);
    box(g, blush, -0.487, 0.45 + i * 0.263, 0.359, 1.709, 0.068, 0.315);
  }
  box(g, blush, 0, 0.835, 0.229, 2.819, 0.215, 0.282);
  for (const i of sides) bead(g, gold, 0.905, 0.423 + i * 0.139, 0.42, 0.061);
  for (let j = -2; j <= 2; j++) {
    const x = j * 0.544;
    cup(g, rose, x, 0.835, 0.363, 0.085, 0.08).rotation.x = PI / 2;
    box(g, butter, x, 0.856, 0.406, 0.025, 0.091, 0.03).rotation.z = 0.421;
  }
  for (const x of [-0.639, 0.639]) {
    cup(g, cocoa, x, 1.039, -0.121, 0.396, 0.046);
    hoop(g, wood, x, 1.071, -0.121, 0.272, 0.023, true);
    for (let i = 0; i < 4; i++)
      box(
        g,
        toast,
        x + 0.31 * sin((i * PI) / 2),
        1.105,
        -0.121 + 0.31 * cos((i * PI) / 2),
        0.06,
        0.093,
        0.175,
        0.016,
      ).rotation.y = (i * PI) / 2;
  }
  const pot = group(g, -0.639, 1.14, -0.121);
  cup(pot, rose, 0, 0.176, 0, 0.375, 0.34, 0.31);
  hoop(pot, milk, 0, 0.315, 0, 0.37, 0.026, true);
  const lid = group(f, -0.639, 1.495, -0.121);
  bead(lid, berry, 0, 0, 0, 0.39, 0.091, 0.39);
  bead(lid, butter, 0, 0.106, 0, 0.077);
  hoop(lid, milk, 0, 0.08, 0, 0.113, 0.02, true);
  batchSolids(lid);
  for (const s of sides) hoop(pot, gold, s * 0.389, 0.214, 0, 0.094, 0.032);
  fruit(pot, 0, 0.16, 0.36, 0.119);
  for (const i of [-1, 0, 1]) {
    const x = 0.736 + i * 0.323;
    hoop(g, gold, x, 1.665, -0.505, 0.051, 0.017);
    cup(g, i ? wood : mint, x, 1.467, -0.499, 0.027, 0.335);
    if (i === 0) box(g, mint, x, 1.256, -0.498, 0.147, 0.189, 0.03);
    else bead(g, wood, x, 1.265, -0.485, 0.081, 0.126, 0.041);
  }
  const flame = group(f, -0.639, 1.063, -0.121);
  hoop(flame, icing, 0, 0.02, 0, 0.304, 0.04, true);
  for (let i = 0; i < 10; i++)
    bead(flame, icing, 0.324 * sin(0.628 * i), 0.059, 0.324 * cos(0.628 * i), 0.054, 0.112, 0.048);
  batchSolids(flame);
  const fire = flame.children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
  const hot = fire.material.emissive;
  fire.material.color.setHex(0x8e2000);
  fire.castShadow = false;
  flame.visible = false;
  f.animate = (_time, _dusk, t, k) => {
    flame.visible = k > 0;
    flame.scale.y = k * (0.91 + 0.173 * sin(t * 19));
    hot.setRGB(2.2, 0.32 + 0.185 * sin(16 * t), 0.003);
    lid.position.y = 1.495 + k * 0.071 * Math.abs(sin(9 * t));
    lid.rotation.z = k * 0.138 * sin(9 * t);
  };
}
function fridge(f: SweetFurniture) {
  const g = f.body;
  for (const i of sides) for (const j of sides) cup(g, wood, i * 0.458, 0.09, j * 0.385, 0.09, 0.18);
  box(g, peach, 0, 1.148, -0.068, 1.285, 2.112, 1.109, 0.191);
  box(g, toast, 0, 1.399, 0.375, 1.191, 0.103, 0.19);
  for (const [y, h] of [
    [0.754, 1.253],
    [1.822, 0.803],
  ]) {
    box(g, blush, 0, y, 0.405, 1.314, h, 0.384, 0.144);
    box(g, gold, -0.438, y, 0.666, 0.071, h * 0.42, 0.089);
    for (const s of sides) bead(g, gold, -0.438, y + s * h * 0.21, 0.631, 0.075);
  }
  bear(g, 0.182, 1.814, 0.598, 0.209);
  box(g, milk, 0.175, 0.876, 0.602, 0.523, 0.469, 0.024).rotation.z = -0.157;
  fruit(g, 0.179, 1.09, 0.663, 0.136);
  for (const i of sides)
    box(g, i === 1 ? rose : mint, 0.193, 0.82 + i * 0.068, 0.625, 0.303, 0.045, 0.011, 0).rotation.z = -0.157;
  box(g, gold, 0, 0.172, 0.57, 0.898, 0.039, 0.038);
}
function table(f: SweetFurniture) {
  const g = f.body;
  cup(g, wood, 0, 0.084, 0, 0.504, 0.168, 0.63);
  cup(g, wood, 0, 0.489, 0, 0.228, 0.738, 0.174);
  bead(g, gold, 0, 0.394, 0, 0.235, 0.142, 0.235);
  cup(g, peach, 0, 0.89, 0, 1.056, 0.145);
  cup(g, milk, 0, 0.957, 0, 1.105, 0.092, 1.139);
  for (let j = 0; j < 26; j++) {
    const a = (j * PI) / 13;
    bead(g, icing, 1.063 * sin(a), 0.839, 1.063 * cos(a), 0.162, 0.157, 0.162);
    bead(g, blush, 1.208 * sin(a), 0.825, 1.208 * cos(a), 0.052);
  }
  hoop(g, rose, 0, 1.007, 0, 0.954, 0.02, true);
  cup(g, blush, 0, 1.027, 0, 0.41, 0.05);
  for (const i of sides) {
    const x = i * 0.642,
      z = -i * 0.221;
    cup(g, icing, x, 1.024, z, 0.251, 0.039, 0.21);
    cup(g, i === 1 ? mint : blush, x, 1.15, z, 0.168, 0.226, 0.113);
    hoop(g, gold, x, 1.26, z, 0.157, 0.014, true);
    cup(g, toast, x, 1.256, z, 0.145, 0.012);
    hoop(g, gold, x + i * 0.17, 1.16, z, 0.07, 0.023);
    stool(g, i * 1.173, 0.897, 0.499, 0.364);
  }

  // 与小灶台实时联动的 6 道 3D 美食槽位：做好即摆上餐桌，吃完自动清空。
  const dishSlots = new Map<string, T.Group>();
  const makeSlot = (id: string, x: number, y: number, z: number, build: (slot: T.Group) => void) => {
    const slot = group(f, x, y, z);
    build(slot);
    batchSolids(slot);
    slot.visible = false;
    dishSlots.set(id, slot);
  };
  makeSlot('dish_strawberry_cake', 0, 1.051, 0, (s) => {
    cake(s, 0, 0, 0, 1.69);
  });
  makeSlot('dish_butter_cookie', 0, 1.03, 0.48, (s) => {
    cup(s, icing, 0, 0.018, 0, 0.24, 0.036, 0.2);
    for (const [cx, cz] of [
      [-0.08, 0.02],
      [0.08, 0.03],
      [0, -0.07],
    ]) {
      cup(s, butter, cx, 0.052, cz, 0.07, 0.034);
      bead(s, wood, cx - 0.045, 0.07, cz - 0.03, 0.025);
      bead(s, wood, cx + 0.045, 0.07, cz - 0.03, 0.025);
    }
  });
  makeSlot('dish_carrot_soup', -0.44, 1.03, 0.42, (s) => {
    cup(s, milk, 0, 0.07, 0, 0.21, 0.14, 0.14);
    cup(s, peach, 0, 0.132, 0, 0.185, 0.02);
    bead(s, icing, 0, 0.146, 0, 0.075, 0.012, 0.075);
    box(s, gold, 0.14, 0.16, 0, 0.028, 0.18, 0.028, 0.01).rotation.z = -0.5;
  });
  makeSlot('dish_sunflower_tea', 0.46, 1.03, 0.4, (s) => {
    bead(s, butter, 0, 0.14, 0, 0.17, 0.14, 0.17);
    bead(s, icing, 0, 0.27, 0, 0.09, 0.04, 0.09);
    bead(s, gold, 0, 0.32, 0, 0.035);
    hoop(s, gold, -0.17, 0.15, 0, 0.075, 0.02);
    cup(s, butter, 0.17, 0.17, 0, 0.025, 0.15, 0.042).rotation.z = -0.65;
  });
  makeSlot('dish_pumpkin_pie', -0.42, 1.03, -0.44, (s) => {
    cup(s, wood, 0, 0.045, 0, 0.23, 0.09, 0.19);
    cup(s, gold, 0, 0.092, 0, 0.195, 0.026);
    bead(s, icing, 0, 0.125, 0, 0.065, 0.04, 0.065);
  });
  makeSlot('dish_blueberry_pudding', 0.42, 1.03, -0.44, (s) => {
    cup(s, icing, 0, 0.016, 0, 0.21, 0.032, 0.18);
    cup(s, milk, 0, 0.095, 0, 0.11, 0.13, 0.15);
    bead(s, lilac, 0, 0.16, 0, 0.115, 0.035, 0.115);
    bead(s, sky, 0, 0.205, 0, 0.048);
  });

  f.syncDishes = (cookedDishes) => {
    dishSlots.forEach((slot, id) => {
      slot.visible = (cookedDishes?.[id] ?? 0) > 0;
    });
  };
}
function tea(f: SweetFurniture) {
  const g = f.body;
  cup(g, wood, 0, 0.102, 0, 0.321, 0.204, 0.438);
  cup(g, gold, 0, 0.793, 0, 0.044, 1.454);
  for (let j = 0; j < 3; j++) {
    const r = 0.666 - 0.105 * j,
      y = 0.247 + 0.481 * j,
      n = 8 - 2 * j;
    cup(g, j % 2 ? blush : milk, 0, y, 0, r, 0.076, r - 0.091);
    hoop(g, gold, 0, y + 0.034, 0, r, 0.021, true);
    for (let i = 0; i < n; i++) {
      const x = sin((2 * PI * i) / n) * (r - 0.179),
        z = cos((2 * PI * i) / n) * (r - 0.179);
      if (j === 2 || i % 4 === 3) cake(g, x, y + 0.04, z, 0.874);
      else macaron(g, x, y + 0.04, z, sweets[(i + j) % 6]);
    }
  }
  hoop(g, gold, 0, 1.687, 0, 0.197, 0.034);
  bow(g, 0, 1.521, 0.1, 0.56);
}
function sofa(f: SweetFurniture) {
  const g = f.body;
  f.animate = (_time, _dusk, t, k) => {
    const landing = Math.max(0, t - 0.39);
    g.scale.y = 1 - 0.068 * k * sin(landing * 15) * Math.exp(-landing * 5);
  };
  for (const i of sides) for (const j of sides) cup(g, wood, 1.18 * i, 0.112, 0.493 * j, 0.083, 0.224, 0.109);
  box(g, peach, 0, 0.294, 0, 2.881, 0.295, 1.295, 0.145);
  box(g, blush, 0, 0.43, 0, 2.947, 0.336, 1.342, 0.165);
  for (let j = -2; j <= 2; j++) {
    const h = 0.922 - 0.057 * j * j;
    bead(g, blush, j * 0.501, h, -0.442, 0.51, 0.52, 0.274);
    bead(g, milk, j * 0.501, h, -0.354, 0.457, 0.443, 0.271);
    bead(g, peach, j * 0.501, h + 0.019, -0.086, 0.049);
  }
  box(g, milk, 0, 0.526, 0.218, 2.314, 0.215, 0.941, 0.105);
  for (const i of sides) {
    box(g, blush, i * 1.289, 0.635, 0.03, 0.451, 0.601, 1.34, 0.224);
    bead(g, peach, i * 1.289, 0.621, 0.692, 0.155, 0.161, 0.038);
    bead(g, butter, i * 1.289, 0.621, 0.725, 0.057);
    const pillow = group(g, i * 0.8, 0.873, 0.189);
    pillow.rotation.set(-0.141, 0, -i * 0.276);
    box(pillow, i === 1 ? rose : mint, 0, 0, 0, 0.543, 0.531, 0.253, 0.125);
    if (i === 1) fruit(pillow, 0, 0, 0.131, 0.157);
    else addMesh(pillow, star(0.151), paint(milk), 0, 0, 0.13);
  }
}

function horse(f: SweetFurniture) {
  const g = f.body;
  for (const i of sides) {
    const x = i * 0.4;
    pipe(
      g,
      wood,
      0.083,
      [x, 0.384, -1.235],
      [x, 0.151, -0.631],
      [x, 0.083, 0],
      [x, 0.151, 0.631],
      [x, 0.384, 1.235],
    );
    for (const j of sides) {
      bead(g, gold, x, 0.384, 1.235 * j, 0.093);
      const leg = group(g, i * 0.302, 0.454, j * 0.452);
      leg.rotation.x = -j * 0.249;
      cup(leg, milk, 0, 0, 0, 0.142, 0.558, 0.103);
      cup(leg, peach, 0, -0.217, 0, 0.128, 0.127, 0.133);
    }
    cup(g, toast, 0, 0.161, i * 0.536, 0.067, 0.911).rotation.z = PI / 2;
  }
  bead(g, milk, 0, 0.77, -0.076, 0.373, 0.351, 0.776);
  bead(g, rose, 0, 1, -0.124, 0.389, 0.149, 0.412);
  bead(g, peach, 0, 1.065, -0.123, 0.352, 0.116, 0.382);
  bead(g, milk, 0, 1.117, 0.514, 0.266, 0.512, 0.31).rotation.x = 0.276;
  bead(g, icing, 0, 1.49, 0.721, 0.34, 0.34, 0.393);
  bead(g, blush, 0, 1.401, 1.011, 0.305, 0.191, 0.238);
  cup(g, wood, 0, 1.237, 0.348, 0.046, 0.938).rotation.z = PI / 2;
  for (const i of sides) {
    bead(g, gold, 0.467 * i, 1.237, 0.348, 0.068);
    bead(g, milk, i * 0.196, 1.798, 0.683, 0.088, 0.182, 0.107).rotation.z = -i * 0.266;
    bead(g, peach, i * 0.196, 1.812, 0.762, 0.052, 0.115, 0.034).rotation.z = -i * 0.266;
    bead(g, cocoa, i * 0.238, 1.549, 0.973, 0.045, 0.061, 0.047);
    bead(g, icing, i * 0.252, 1.576, 1.004, 0.017);
    bead(g, rose, i * 0.298, 1.459, 0.894, 0.035, 0.036, 0.066);
    bead(g, toast, i * 0.115, 1.441, 1.222, 0.032, 0.022, 0.017);
    addMesh(g, star(0.106), paint(gold), i * 0.381, 0.825, -0.126).rotation.y = (i * PI) / 2;
  }
  for (let j = 0; j < 5; j++) {
    bead(g, j % 2 ? rose : peach, 0, 1.743 - j * 0.117, 0.921 - j * 0.142, 0.202, 0.154, 0.149);
    bead(g, j % 2 ? peach : blush, 0, 1 - j * 0.112, -0.739 - j * 0.068, 0.157, 0.172, 0.191);
  }
  bow(g, -0.212, 1.748, 0.915, 0.446);
  f.animate = (_time, _dusk, t, k) => {
    const a = 0.185 * k * sin(t * 5.39);
    g.rotation.x = a;
    // 两条摇板的最低点随俯仰移动，补偿弧线高度。
    g.position.y = 1.39 * a * a;
  };
}

function piano(f: SweetFurniture) {
  const g = f.body;
  box(g, peach, 0, 0.844, -0.421, 2.797, 1.639, 0.506, 0.131);
  box(g, blush, 0, 1.282, -0.273, 2.836, 0.862, 0.408, 0.13);
  box(g, milk, 0, 1.718, -0.382, 2.95, 0.112, 0.692, 0.051);
  box(g, rose, 0, 0.748, -0.064, 2.862, 0.142, 0.627);
  for (const i of sides) {
    box(g, blush, i * 1.314, 0.459, 0.113, 0.17, 0.916, 0.187);
    box(g, gold, i * 1.314, 0.088, 0.106, 0.213, 0.175, 0.266);
    box(g, gold, i * 0.166, 0.094, -0.017, 0.126, 0.065, 0.438);
    box(g, milk, i * 0.267, 1.259, -0.014, 0.529, 0.446, 0.054).rotation.y = 0.13 * i;
    for (let j = 0; j < 4; j++) box(g, toast, i * 0.248, 1.144 + j * 0.073, 0.026, 0.353, 0.011, 0.01, 0);
    for (let j = 0; j < 2; j++)
      bead(g, cocoa, i * (0.163 + j * 0.163), 1.179 + 0.073 * j, 0.039, 0.04, 0.029, 0.015);
  }
  // 两组交错按键，黑键保持在半音位置。
  const keys = [group(f), group(f)];
  for (let j = 0; j < 14; j++) {
    const x = (j - 6.5) * 0.176;
    box(keys[j % 2], icing, x, 0.842, 0.089, 0.169, 0.08, 0.426, 0.014);
    if (![2, 6].includes(j % 7)) box(g, cocoa, x + 0.088, 0.912, 0.002, 0.106, 0.074, 0.264, 0.012);
  }
  for (const k of keys) batchSolids(k);
  box(g, gold, 0, 1.014, -0.014, 1.341, 0.071, 0.194);
  cup(g, toast, 0.977, 1.944, -0.373, 0.107, 0.357, 0.209).rotation.y = PI / 4;
  const pendulum = group(f, 0.977, 1.815, -0.172);
  box(pendulum, gold, 0, 0.139, 0, 0.027, 0.316, 0.032);
  bead(pendulum, butter, 0, 0.255, 0, 0.05);
  stool(g, 0, 0.564, 0.513, 0.299);
  f.animate = (_time, _dusk, t, k) => {
    pendulum.rotation.z = 0.416 * k * sin(7 * t);
    keys.forEach((key, i) => (key.position.y = -k * 0.04 * Math.max(0, sin(14 * t + PI * i))));
  };
}
function plant(f: SweetFurniture) {
  const g = f.body;
  cup(g, peach, 0, 0.069, 0, 0.455, 0.138, 0.412);
  cup(g, milk, 0, 0.352, 0, 0.505, 0.531, 0.345);
  hoop(g, blush, 0, 0.59, 0, 0.49, 0.055, true);
  cup(g, toast, 0, 0.606, 0, 0.458, 0.046);
  bow(g, 0, 0.408, 0.463, 0.743);
  const blooms = group(f, 0, 0.617);
  for (let j = -1; j <= 1; j++) {
    const stem = group(blooms, 0.169 * j, 0, j === 0 ? -0.144 : 0.041);
    stem.rotation.z = -j * 0.203;
    const y = 1.149 - (j ? (j === -1 ? 0.238 : 0.381) : 0);
    cup(stem, leaf, 0, y * 0.5, 0, 0.026, y);
    bead(stem, mint, 0.127 * j, 0.358, 0.044, 0.105, 0.395, 0.077).rotation.z = -j * 0.371;
    const c = j === 0 ? rose : j === 1 ? butter : peach;
    bead(stem, c, 0, y, 0, 0.179, 0.21, 0.177);
    for (let i = 0; i < 5; i++) {
      const petal = group(stem, 0, y);
      petal.rotation.y = i * 1.257;
      bead(petal, i % 2 ? c : j === 1 ? milk : blush, 0, 0.047, 0.121, 0.128, 0.213, 0.087).rotation.x =
        0.221;
    }
  }
  for (const i of sides)
    bead(blooms, leaf, 0.209 * i, 0.221, 0.173, 0.108, 0.331, 0.114).rotation.z = -i * 0.7;
  batchSolids(blooms);
  f.animate = (_time, _dusk, t, k) => {
    blooms.rotation.z = k * 0.264 * sin(10 * t) * Math.exp(-t);
    g.scale.y = 1 + k * 0.119 * sin(14 * t) * Math.exp(-2 * t);
  };
}
function shelf(f: SweetFurniture) {
  const g = f.body;
  box(g, wood, 0, 0.986, -0.341, 1.427, 1.948, 0.126);
  bead(g, wood, 0, 1.939, -0.268, 0.713, 0.412, 0.124);
  bead(g, milk, 0, 1.938, -0.172, 0.639, 0.345, 0.102);
  for (const i of sides) box(g, milk, i * 0.648, 1, 0, 0.141, 2, 0.788, 0.057);
  for (let j = 0; j < 4; j++) {
    const y = 0.118 + j * 0.574;
    box(g, wood, 0, y, 0.016, 1.476, 0.111, 0.844, 0.055);
    box(g, j === 3 ? rose : butter, 0, y, 0.429, 1.387, 0.052, 0.035);
    if (j === 3) break;
    for (let i = 0; i < (j === 2 ? 3 : 6); i++) {
      const x = -0.473 + i * 0.174,
        h = 0.334 + 0.049 * ((i + j) % 4);
      const b = group(g, x, y + 0.057, 0.066);
      b.rotation.z = i === 5 ? -0.186 : 0;
      box(b, sweets[(i + 2 * j) % 6], 0, h / 2, 0, 0.153, h, 0.446);
      box(b, milk, 0, 0.084, 0.224, 0.115, 0.037, 0.014, 0);
      bead(b, milk, 0, h - 0.067, 0.22, 0.025);
    }
  }
  bead(g, wood, 0.289, 1.421, 0.15, 0.141, 0.164, 0.116);
  bear(g, 0.289, 1.583, 0.161, 0.172);
  bow(g, 0, 2.087, 0.027, 0.738);
  // 纵深两格的前半放一个带把手的收纳筐。
  box(g, peach, 0, 0.197, 0.877, 1.107, 0.394, 0.689, 0.102);
  box(g, blush, 0, 0.39, 0.877, 1.163, 0.089, 0.726);
  box(g, toast, 0, 0.261, 1.234, 0.354, 0.094, 0.039);
  for (let i = 0; i < 4; i++)
    box(g, sweets[i], -0.38 + 0.252 * i, 0.464, 0.844, 0.202, 0.386, 0.397).rotation.z = -0.132;
}
function clock(f: SweetFurniture) {
  const g = f.body;
  box(g, wood, 0, 0.084, 0.039, 1.175, 1.13, 0.214, 0.103);
  box(g, milk, 0, 0.069, 0.148, 1.033, 1.009, 0.086);
  for (const i of sides)
    box(g, rose, i * 0.327, 0.644, 0.062, 0.866, 0.149, 0.381, 0.073).rotation.z = -i * 0.564;
  box(g, peach, 0, -0.486, 0.095, 1.287, 0.103, 0.306);
  hoop(g, gold, 0, 0.026, 0.213, 0.428, 0.041);
  cup(g, icing, 0, 0.026, 0.21, 0.414, 0.072).rotation.x = PI / 2;
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6;
    box(
      g,
      i % 3 ? toast : rose,
      0.341 * sin(a),
      0.026 + 0.341 * cos(a),
      0.251,
      i % 3 ? 0.031 : 0.044,
      i % 3 ? 0.052 : 0.087,
      0.025,
      0.011,
    ).rotation.z = -a;
  }
  const minute = group(f, 0, 0.026, 0.29),
    hour = group(f, 0, 0.026, 0.265);
  box(minute, berry, 0, 0.129, 0, 0.032, 0.319, 0.019);
  box(hour, cocoa, 0, 0.084, 0, 0.053, 0.236, 0.022);
  bead(g, gold, 0, 0.026, 0.31, 0.046);
  const pendulum = group(f, 0, -0.484, 0.092);
  box(pendulum, gold, 0, -0.194, 0, 0.041, 0.391, 0.032);
  bead(pendulum, gold, 0, -0.369, 0, 0.137, 0.137, 0.053);
  bead(pendulum, rose, 0, -0.369, 0.044, 0.078, 0.078, 0.027);
  batchSolids(pendulum);
  const bird = group(f, 0, 0.604, 0.21);
  bead(g, toast, 0, 0.6, 0.166, 0.146, 0.156, 0.046);
  bead(bird, butter, 0, 0, 0, 0.114);
  for (const i of sides) bead(bird, cocoa, 0.05 * i, 0.018, 0.097, 0.018);
  bead(bird, peach, 0, -0.027, 0.119, 0.043, 0.032, 0.055);
  batchSolids(bird);
  let nextCheck = 0;
  f.animate = (time, _dusk, t, k) => {
    if (time >= nextCheck) {
      const now = new Date();
      minute.rotation.z = (-now.getMinutes() * PI) / 30;
      hour.rotation.z = (-((now.getHours() % 12) + now.getMinutes() / 60) * PI) / 6;
      nextCheck = time + 1;
    }
    pendulum.rotation.z = 0.224 * sin(time * 3.36) + 0.491 * k * sin(t * 9);
    bird.position.z = 0.217 + k * 0.161 * Math.abs(sin(t * 5));
    bird.rotation.z = 0.298 * k * sin(t * 10);
  };
}
function easel(f: SweetFurniture) {
  const g = f.body;
  for (const i of sides) box(g, wood, i * 0.4, 0.947, 0.081, 0.103, 1.953, 0.11).rotation.z = i * 0.169;
  box(g, wood, 0, 0.919, -0.334, 0.123, 1.942, 0.113).rotation.x = 0.349;
  box(g, wood, 0, 1.257, 0.167, 1.381, 1.128, 0.127, 0.062);
  const canvasMat = new T.MeshStandardMaterial({ color: icing, emissive: 0x151514 });
  const canvas = addMesh(
    g,
    new T.PlaneGeometry(1.239, 0.994),
    canvasMat,
    0,
    1.257,
    0.246,
  );
  canvas.name = 'EaselCanvas';
  canvas.userData.easelCanvasMesh = true;
  let appliedUrl: string | null | undefined;
  let loadSeq = 0;
  f.syncArtwork = (dataUrl) => {
    const nextUrl = dataUrl ?? null;
    if (nextUrl === appliedUrl) return;
    appliedUrl = nextUrl;
    const seq = ++loadSeq;
    if (!nextUrl) {
      canvasMat.map?.dispose();
      canvasMat.map = null;
      canvasMat.color.setHex(icing);
      canvasMat.emissive.setHex(0x151514);
      canvasMat.needsUpdate = true;
      return;
    }
    const img = new Image();
    img.onload = () => {
      if (seq !== loadSeq) return;
      const tex = new T.Texture(img);
      tex.colorSpace = T.SRGBColorSpace;
      tex.needsUpdate = true;
      canvasMat.map?.dispose();
      canvasMat.map = tex;
      canvasMat.color.setHex(0xffffff);
      canvasMat.emissive.setHex(0x181818);
      canvasMat.needsUpdate = true;
    };
    img.src = nextUrl;
  };
  box(g, peach, 0, 0.711, 0.287, 1.427, 0.111, 0.39);
  box(g, gold, 0, 1.798, 0.25, 0.305, 0.14, 0.068);
  for (let i = 0; i < 5; i++) box(g, sweets[i], -0.489 + 0.177 * i, 0.799, 0.36, 0.086, 0.079, 0.168);
  cup(g, mint, 0.487, 0.896, 0.382, 0.119, 0.262, 0.088);
  for (let i = -1; i <= 1; i++)
    cup(g, sweets[2 + i], 0.487 + 0.06 * i, 1.085, 0.397, 0.023, 0.364).rotation.z = -i * 0.169;
}
function lamp(f: SweetFurniture, light: boolean) {
  const g = f.body;
  cup(g, wood, 0, 0.075, 0, 0.394, 0.15, 0.449);
  bead(g, gold, 0, 0.135, 0, 0.319, 0.099, 0.319);
  cup(g, gold, 0, 0.934, 0, 0.052, 1.636);
  bow(g, 0, 1.056, 0.064, 0.716);
  const silk = new T.MeshStandardMaterial({ color: milk, emissive: 0xffae3b, emissiveIntensity: 0 });
  cup(g, silk, 0, 1.786, 0, 0.427, 0.697, 0.656);
  for (const i of sides) {
    bead(g, wood, i * 0.362, 2.153, 0, 0.213, 0.217, 0.137);
    bead(g, blush, i * 0.362, 2.153, 0.099, 0.135, 0.142, 0.051);
    bead(g, cocoa, i * 0.193, 1.842, 0.506, 0.047, 0.063, 0.033);
    bead(g, peach, i * 0.312, 1.74, 0.459, 0.075, 0.04, 0.035);
  }
  bead(g, blush, 0, 1.727, 0.561, 0.158, 0.114, 0.047);
  bead(g, cocoa, 0, 1.763, 0.608, 0.061, 0.046, 0.035);
  for (let j = 0; j < 16; j++)
    bead(g, milk, 0.553 * sin((j * PI) / 8), 1.446, 0.553 * cos((j * PI) / 8), 0.143, 0.127, 0.143);
  cup(g, gold, 0.376, 1.217, 0.21, 0.012, 0.417);
  addMesh(g, star(0.084), paint(gold), 0.376, 1.004, 0.21);
  // 不随开关添加/删除光源，避免切换时重新编译所有着色器。
  const bulb = light ? undefined : new T.PointLight(0xffaf50, 0, 3.6, 1.6);
  if (bulb) {
    bulb.position.set(0, 1.261, 0);
    f.add(bulb);
  }
  const pool = contactShadow(f, 3.18, 3.18, 0);
  pool.userData.glow = true;
  const tex = pool.material.map!;
  const ctx = (tex.image as HTMLCanvasElement).getContext('2d')!;
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#ffb039';
  ctx.fillRect(0, 0, 64, 64);
  const glow = new T.Sprite(
    new T.SpriteMaterial({ map: tex, transparent: true, blending: T.AdditiveBlending, depthWrite: false }),
  );
  glow.scale.setScalar(2.86);
  glow.position.y = 1.753;
  glow.userData.glow = true;
  glow.raycast = () => {};
  f.add(glow);
  pool.material.blending = T.AdditiveBlending;
  pool.position.y = 0.087;
  let level = 0;
  f.animate = (_time, dusk) => {
    const target = f.lamp === undefined ? dusk : Number(f.lamp);
    level += 0.22 * (target - level);
    silk.emissiveIntensity = level * (2.13 + dusk);
    glow.material.opacity = level * (0.328 + 0.186 * dusk);
    pool.material.opacity = level * (0.65 + 0.31 * dusk);
    if (bulb) bulb.intensity = level * (3.75 + 2.3 * dusk);
  };
}

const makers: Record<string, (f: SweetFurniture, light: boolean) => void> = {
  fur_sweet_bed: bed,
  fur_sweet_vanity: vanity,
  fur_sweet_rug: rug,
  fur_sweet_wallpiece: wreath,
  fur_sweet_stove: stove,
  fur_sweet_fridge: fridge,
  fur_sweet_table: table,
  fur_sweet_teastand: tea,
  fur_sweet_sofa: sofa,
  fur_sweet_horse: horse,
  fur_sweet_piano: piano,
  fur_sweet_plant: plant,
  fur_sweet_bookshelf: shelf,
  fur_sweet_clock: clock,
  fur_sweet_easel: easel,
  fur_sweet_lamp: lamp,
};

export function buildSweetFurniture(item: FurnitureItem, light: boolean) {
  const f = new SweetFurniture();
  makers[item.id](f, light);
  batchSolids(f.body);
  // 仅用实体计算贴墙位置，排除灯晕、选中环和粒子。
  const bounds = new T.Box3();
  f.updateMatrixWorld();
  for (const child of f.children) if (!child.userData.glow) bounds.expandByObject(child, true);
  f.userData.bounds = bounds;
  if (item.layer === 'floor') {
    const size = bounds.getSize(new T.Vector3());
    contactShadow(f, size.x * 1.42, size.z * 1.43, 0.46);
    f.footprint = bounds.clone();
    if (item.interactionKind === 'music') f.footprint.max.z = 0.299;
    if (item.interactionKind === 'cook') f.footprint.max.z = 0.53;
    if (item.interactionKind === 'vanity') f.footprint.max.z = 0.234;
  }
  const wall = item.layer === 'wall_back';
  const w = item.gridW * GRID_CELL_W,
    d = wall ? w : item.gridH * GRID_CELL_D;
  const ring = addMesh(
    f,
    new T.RingGeometry(0.465, 0.5, 40),
    new T.MeshBasicMaterial({ color: 0xffbe37, side: T.DoubleSide }),
    0,
    wall ? 0 : 0.084,
    wall ? 0.267 : 0,
  );
  ring.scale.set(w, d, 1);
  if (!wall) ring.rotation.x = -PI / 2;
  ring.raycast = () => {};
  f.ring = ring;
  ring.visible = false;
  f.traverse((node) => {
    if (light || node === ring || item.layer === 'rug') node.castShadow = false;
  });
  // 以脚底为原点的弹性回馈，不挪动拾取根节点或网格锚点。
  if (!f.animate) {
    f.animate = (_time, _dusk, t, k) => {
      const kick = k * Math.exp(-2.7 * t);
      f.body.rotation.z = 0.115 * kick * sin(t * 15);
      if (item.layer === 'rug') {
        f.body.rotation.z = 0;
        f.body.scale.x = f.body.scale.z = 1 + 0.041 * kick * sin(t * 10);
      } else f.body.scale.y = 1 + 0.103 * kick * sin(t * 12);
    };
  }
  return f;
}
