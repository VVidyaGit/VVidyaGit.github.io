import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { addMesh, star } from './objects';

export type V = [number, number, number];
export type Paint = number | THREE.MeshStandardMaterial;
export const tau = Math.PI * 2;
export const sides = [-1, 1];
export const cream = 0xfff4e1,
  pink = 0xf57893,
  gold = 0xffb331,
  hair = 0x86452e,
  skin = 0xffc298;
export const paint = (p: Paint) =>
  typeof p === 'number' ? new THREE.MeshStandardMaterial({ color: p, roughness: 0.67 }) : p;
export function joint(g: THREE.Group, name: string, x = 0, y = 0, z = 0) {
  const node = new THREE.Group();
  node.name = name;
  node.position.set(x, y, z);
  g.add(node);
  return node;
}
export function ball(
  g: THREE.Group,
  col: Paint,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry = rx,
  rz = rx,
  n = 10,
) {
  const mesh = addMesh(
    g,
    new THREE.SphereGeometry(1, n, Math.max(6, Math.ceil(n * 0.72))),
    paint(col),
    x,
    y,
    z,
  );
  mesh.scale.set(rx, ry, rz);
  return mesh;
}
export function ring(
  g: THREE.Group,
  col: Paint,
  x: number,
  y: number,
  z: number,
  r: number,
  t: number,
  depth = 1,
) {
  const o = addMesh(g, new THREE.TorusGeometry(r, t, 6, 26), paint(col), x, y, z);
  o.rotation.x = Math.PI / 2;
  o.scale.y = depth;
  return o;
}
export function sparkle(g: THREE.Group, col: Paint, x: number, y: number, z: number, r: number) {
  return addMesh(g, star(r), paint(col), x, y, z);
}

// 变截面曲线扫掠。法线沿曲线平行移动，发梢可逐渐收尖或外卷。
export function sweep(
  g: THREE.Group,
  col: Paint,
  way: V[],
  radii: number[] | number,
  depth = 1,
  silk = false,
) {
  const curve = new THREE.CatmullRomCurve3(way.map((a) => new THREE.Vector3(...a)));
  const n = silk ? 17 : Math.max(7, way.length * 2),
    m = silk ? 12 : 9;
  const geo = new THREE.TubeGeometry(curve, n, 1, m, false);
  const { position: p, normal } = geo.attributes;
  const tint = new THREE.Float32BufferAttribute(new Float32Array(p.count * 3), 3);
  const c = new THREE.Vector3();
  for (let j = 0; j <= n; j++) {
    const u = j / n;
    curve.getPointAt(u, c);
    let r: number;
    if (typeof radii === 'number') r = radii;
    else {
      const f = (radii.length - 1) * u,
        k = Math.min(radii.length - 2, Math.floor(f));
      r = THREE.MathUtils.lerp(radii[k], radii[k + 1], f - k);
    }
    for (let i = 0; i <= m; i++) {
      const idx = j * (m + 1) + i;
      const shine = silk ? Math.exp(-Math.pow((u - 0.484 + 0.027 * Math.cos(i * 1.88)) * 10, 2)) : 0;
      const strand = silk ? 0.89 + 0.114 * Math.cos(i * 2.61) + shine * 0.593 : 1;
      tint.setXYZ(idx, strand, strand + shine * 0.073, strand + shine * 0.046);
      p.setXYZ(
        idx,
        c.x + normal.getX(idx) * r,
        c.y + normal.getY(idx) * r,
        c.z + normal.getZ(idx) * r * depth,
      );
    }
  }
  if (silk) geo.setAttribute('color', tint);
  geo.computeVertexNormals();
  return addMesh(g, geo, paint(col), 0, 0, 0);
}

// 母线从下往上。褶深沿腰线衰减，蕾丝与裙身共享相位。
export function lathe(
  g: THREE.Group,
  col: Paint,
  profile: [number, number][],
  depth = 0.86,
  fold = 0,
  lace = false,
) {
  const geo = new THREE.LatheGeometry(
    profile.map((p) => new THREE.Vector2(...p)),
    fold ? 72 : 24,
  );
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      a = Math.atan2(x, z),
      v = i % profile.length;
    const ripple = Math.sin(a * 12 + 0.2 * Math.sin(a * 3)) + 0.27 * Math.cos(6 * a);
    const f = 1 + fold * ripple * (lace ? 1 : Math.pow(1 - v / profile.length, 0.68));
    p.setXYZ(i, x * f, p.getY(i) - (lace ? 0.005 * (1 + Math.cos(a * 24)) : 0), z * depth * f);
  }
  // 按高度映射布纹，腰部与裙边加密的母线不挤压花纹。
  const ys = profile.map((pair) => pair[1]),
    min = Math.min(...ys),
    height = Math.max(...ys) - min;
  if (typeof col !== 'number' && col.map && height > 0)
    for (let i = 0; i < p.count; i++) geo.attributes.uv.setY(i, (p.getY(i) - min) / height);
  geo.computeVertexNormals();
  return addMesh(g, geo, paint(col), 0, 0, 0);
}

export function bow(g: THREE.Group, x: number, y: number, z: number, r: number, c: Paint = pink) {
  for (const s of sides) {
    ball(g, c, x + s * r * 0.51, y + r * 0.09, z, r * 0.55, r * 0.445, r * 0.245).rotation.z = s * 0.427;
    sweep(
      g,
      c,
      [
        [x, y, z],
        [x + s * r * 0.38, y - r * 0.46, z - 0.007],
        [x + s * r * 0.67, y - r * 0.86, z],
      ],
      [r * 0.1, r * 0.186, r * 0.144],
      0.59,
    );
  }
  ball(g, c, x, y, z + r * 0.128, r * 0.296, r * 0.312, r * 0.26);
}
export function flower(g: THREE.Group, x: number, y: number, z: number, r: number, c: Paint = cream) {
  for (let i = 0; i < 5; i++) {
    const a = (tau * i) / 5;
    ball(
      g,
      c,
      x + Math.sin(a) * r * 0.61,
      y + Math.cos(a) * r * 0.61,
      z,
      r * 0.343,
      r * 0.491,
      r * 0.22,
      7,
    ).rotation.z = -a;
  }
  ball(g, gold, x, y, z + r * 0.148, r * 0.346);
}
export function wreath(g: THREE.Group, r: number, y: number) {
  ring(g, 0x87a554, 0, y, 0, r, 0.012, 0.94);
  for (let j = 0; j < 12; j++) {
    const a = (j * tau) / 12;
    flower(
      g,
      Math.sin(a) * r,
      y,
      Math.cos(a) * r * 0.94,
      r * 0.244,
      j % 3 === 0 ? pink : j % 3 === 1 ? cream : 0xffbe59,
    );
  }
}
export function wings(g: THREE.Group, r: number) {
  const glass = new THREE.MeshStandardMaterial({
    color: 0xb8edff,
    roughness: 0.28,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  for (const s of sides)
    for (const k of [1, -1]) {
      const l = k > 0 ? r : r * 0.734;
      ball(g, glass, s * l * 0.65, k * l * 0.49, -0.097, l * 0.27, l * 0.799, l * 0.093, 14).rotation.z =
        -s * k * 0.856;
      sweep(
        g,
        0xffdb81,
        [
          [0, 0, 0],
          [s * l * 0.67, k * l * 0.44, -0.047],
          [s * l * 1.18, k * l * 0.99, -0.094],
        ],
        [0.014, 0.008, 0.002],
      );
      sparkle(g, cream, s * l * 0.846, k * l * 0.716, -0.05, l * 0.082);
    }
}

// 只合并同一关节的刚性子件，保留所有关节、贴图、半透明件和挂点。
export function finish(g: THREE.Group) {
  const meshes: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
  for (const node of g.children) {
    if (node instanceof THREE.Group) finish(node);
    if (
      node instanceof THREE.Mesh &&
      node.material instanceof THREE.MeshStandardMaterial &&
      !node.material.map &&
      !node.material.transparent
    )
      meshes.push(node);
  }
  if (meshes.length < 2) return;
  const parts = meshes.map((m) => {
    m.updateMatrix();
    const geo = m.geometry.applyMatrix4(m.matrix);
    const n = geo.attributes.position.count;
    if (!geo.index) geo.setIndex(Array.from({ length: n }, (_, i) => i));
    const c = m.material.color;
    const tint = geo.attributes.color ?? new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3);
    for (let i = 0; i < n; i++) tint.setXYZ(i, c.r * tint.getX(i), c.g * tint.getY(i), c.b * tint.getZ(i));
    geo.setAttribute('color', tint);
    geo.deleteAttribute('uv');
    return geo;
  });
  const geo = mergeGeometries(parts);
  meshes.forEach((m) => {
    m.removeFromParent();
    m.geometry.dispose();
    m.material.dispose();
  });
  addMesh(g, geo, new THREE.MeshStandardMaterial({ roughness: 0.62, vertexColors: true }), 0, 0, 0);
}
