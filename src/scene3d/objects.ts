import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// 每个可替换子树独占其几何体、材质和贴图。同一子树里允许重复使用资源。
export function disposeTree(root: THREE.Object3D) {
  const resources = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>();
  root.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) o.dispose();
    if (
      !(
        o instanceof THREE.Mesh ||
        o instanceof THREE.Line ||
        o instanceof THREE.Points ||
        o instanceof THREE.Sprite
      )
    )
      return;
    if (!(o instanceof THREE.Sprite)) resources.add(o.geometry);
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (resources.has(m)) continue;
      resources.add(m);
      for (const value of Object.values(m)) if (value instanceof THREE.Texture) resources.add(value);
    }
  });
  resources.forEach((r) => r.dispose());
  root.removeFromParent();
}

export function addMesh<M extends THREE.Material>(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: M,
  x: number,
  y: number,
  z: number,
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = !material.transparent;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function oval(
  parent: THREE.Object3D,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry = rx,
  rz = rx,
) {
  const mesh = addMesh(parent, new THREE.SphereGeometry(1, 12, 9), material, x, y, z);
  mesh.scale.set(rx, ry, rz);
  return mesh;
}

export function star(radius: number) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5,
      r = i % 2 === 0 ? radius : radius * 0.49;
    if (i === 0) shape.moveTo(0, r);
    else shape.lineTo(Math.sin(angle) * r, Math.cos(angle) * r);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: radius * 0.16,
    bevelSegments: 2,
    bevelSize: radius * 0.065,
    bevelThickness: radius * 0.09,
  });
}

// 同一个静态道具的花瓣、叶片和小装饰烘焙为顶点色。发光和透明部件独立保留。
export function batchSolids(group: THREE.Group) {
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert();
  const pieces: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
  group.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh &&
      obj.material instanceof THREE.MeshStandardMaterial &&
      !obj.material.transparent &&
      !obj.material.map &&
      !obj.material.emissive.getHex()
    )
      pieces.push(obj);
  });
  if (pieces.length < 3) return;
  const parts = pieces.map((mesh) => {
    const geo = mesh.geometry.clone();
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld));
    const count = geo.getAttribute('position').count;
    const color = new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3);
    const c = mesh.material.color;
    for (let i = 0; i < count; i++) color.setXYZ(i, c.r, c.g, c.b);
    geo.setAttribute('color', color);
    if (!geo.index) geo.setIndex(Array.from({ length: count }, (_, i) => i));
    return geo;
  });
  const merged = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  if (!merged) return;
  pieces.forEach((mesh) => mesh.removeFromParent());
  new Set(pieces.map((o) => o.material)).forEach((m) => m.dispose());
  new Set(pieces.map((o) => o.geometry)).forEach((g) => g.dispose());
  addMesh(group, merged, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.76 }), 0, 0, 0);
}

// 渐变边缘避免接触暗部出现硬边。贴地层不参与投射和点击拾取。
export function contactShadow(parent: THREE.Object3D, width: number, depth: number, opacity = 0.38) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const fade = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  fade.addColorStop(0, '#421d13');
  fade.addColorStop(0.42, 'rgba(66,29,19,.66)');
  fade.addColorStop(1, 'rgba(66,29,19,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const m = addMesh(
    parent,
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      opacity,
      toneMapped: false,
    }),
    0,
    0.015,
    0,
  );
  m.rotation.x = -Math.PI / 2;
  m.raycast = () => {};
  return m;
}
