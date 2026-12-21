import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { ManorTextures } from './textures';
import { addLandscape } from './landscape';
import { addMesh, star } from './objects';
import { buildGarden } from './garden3D';
import { paintFarm } from './farmPalette';
import { fieldSampler, walkSurface } from './walkSurface';
import { createSightWindow, playerPin } from './exteriorCamera';
import { exteriorLandmarks } from './exteriorLandmarks';
import { addCrossings, addExteriorScenery } from './exteriorScenery';

import { compactPaintedMesh, type IndexLibrary } from './detail';

// GLB 中远山和积云均为无纹理的整球。重建透明全景贴图，透出随时光变化的天色。
function horizon(cloud: boolean, light: boolean) {
  const canvas = document.createElement('canvas');
  // 只绘制地平线上下 96 / 512 的纬度带。边缘像素延展到两极，提高清晰度且节省显存。
  canvas.width = light ? 2048 : 4096;
  canvas.height = light ? 192 : 384;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(canvas.width / 2048, canvas.height / 96);
  ctx.translate(0, -208);
  if (cloud) {
    // 不同大小的团云由一个连续轮廓填充，底边带一层薄蓝反光。
    for (let i = 0; i <= 24; i++) {
      const j = i % 24;
      const x = (i * 2048) / 24 + 11 * Math.sin(j * 7),
        y = 238 + 8 * Math.sin(j * 2.07);
      const width = 26 + 9 * Math.sin(j * 17),
        height = 9.8 + 3 * Math.cos(j * 9);
      const cloudGradient = ctx.createLinearGradient(0, -1, 0, 0.42);
      cloudGradient.addColorStop(0, '#fffdeb');
      cloudGradient.addColorStop(0.41, '#fffefd');
      cloudGradient.addColorStop(0.76, '#dfedff');
      cloudGradient.addColorStop(1, '#b9dafc');
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(j % 2 ? -width : width, height);
      ctx.fillStyle = cloudGradient;
      ctx.beginPath();
      ctx.moveTo(-1, 0.09);
      ctx.bezierCurveTo(-1, -0.28, -0.84, -0.42, -0.68, -0.32);
      ctx.bezierCurveTo(-0.63, -0.76, -0.37, -0.88, -0.22, -0.73);
      ctx.bezierCurveTo(-0.03, -1.31, 0.39, -1.04, 0.43, -0.45);
      ctx.bezierCurveTo(0.63, -0.56, 0.76, -0.33, 0.75, -0.16);
      ctx.bezierCurveTo(0.92, -0.22, 1.1, 0.14, 0.91, 0.26);
      ctx.bezierCurveTo(0.66, 0.45, 0.48, 0.25, 0.34, 0.34);
      ctx.bezierCurveTo(0.04, 0.5, -0.73, 0.42, -0.92, 0.28);
      ctx.quadraticCurveTo(-1, 0.24, -1, 0.09);
      ctx.fill();
      ctx.clip();
      for (let k = 0; k < 3; k++) {
        const dx = -0.69 + k * 0.538;
        const dy = k === 1 ? -0.19 : -0.03;
        const highlight = ctx.createRadialGradient(dx, dy, 0, dx, dy, 0.41);
        highlight.addColorStop(0, 'rgba(255,255,250,.88)');
        highlight.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = highlight;
        ctx.fillRect(dx - 0.41, dy - 0.41, 0.82, 0.82);
      }
      ctx.restore();
    }
  } else {
    for (let layer = 0; layer < 3; layer++) {
      const gradient = ctx.createLinearGradient(0, 239, 0, 284);
      gradient.addColorStop(0, ['#77b6d4', '#5aa2ad', '#448e85'][layer]);
      gradient.addColorStop(1, ['#acd9e8', '#9dd3c9', '#9fd497'][layer]);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(0, 512);
      for (let i = 0; i <= 2048; i++) {
        const t = (i * Math.PI) / 1024;
        ctx.lineTo(
          i,
          254 +
            layer * 5 +
            7 * Math.sin(12 * t + layer) +
            4 * Math.cos(21 * t + layer) +
            1.2 * Math.sin(41 * t + layer),
        );
      }
      ctx.lineTo(2048, 512);
      ctx.fill();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.repeat.y = 512 / 96;
  map.offset.y = -208 / 96;
  const geo = new THREE.SphereGeometry(cloud ? 160 : 145, 64, 20);
  return new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({
      map,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    }),
  );
}

function addMeadow(root: THREE.Group, light: boolean) {
  const count = light ? 52 : 76;
  const flowers = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, light ? 5 : 6, light ? 3 : 4),
    new THREE.MeshStandardMaterial({ roughness: 0.91 }),
    count * 8,
  );
  const m = new THREE.Object3D();
  const tint = new THREE.Color();
  let index = 0;
  function part(x: number, y: number, z: number, w: number, h: number, d: number, color: number, angle = 0) {
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.rotation.set(-0.33, 0, angle);
    m.updateMatrix();
    flowers.setMatrixAt(index, m.matrix);
    flowers.setColorAt(index++, tint.setHex(color));
  }
  for (let i = 0; i < count; i++) {
    const x = [0.72, -4.56, -3.54, -3.76, 1.85, 3.43, -10.15, 7.63][i % 8] + Math.sin(i * 19) * 0.61;
    const z = [6.46, 1.97, 3.56, 9.71, 7.21, 8.43, 3.71, 5.3][i % 8] + Math.cos(i * 2.36) * 0.76;
    const y = 0.313 + 0.107 * Math.sin(i * 24) + (z > 7 ? 0.149 : 0);
    part(x, y * 0.5, z, 0.027, y * 0.55, 0.026, 0x6d9637);
    part(x + 0.085, y * 0.39, z, 0.137, 0.057, 0.061, 0x70ae38, 0.68);
    for (let k = 0; k < 5; k++) {
      const a = 1.257 * k;
      part(
        x + 0.084 * Math.cos(a),
        y + 0.079 * Math.sin(a),
        z - 0.033 * Math.sin(a),
        0.083,
        0.061,
        0.052,
        [0xffefc5, 0xff879e, 0xffb934, 0xffffff, 0xffe367][i % 5],
        a,
      );
    }
    part(x, y, z + 0.041, 0.056, 0.057, 0.054, 0xffab1d);
  }
  root.add(flowers);
}
export async function loadExteriorFarm(
  textures: ManorTextures,
  onProgress: (pct: number) => void,
  light: boolean,
  detail: Promise<IndexLibrary | undefined>,
) {
  const { scene: root } = await new GLTFLoader().loadAsync('/assets/models/farm_lod.glb', (e) => {
    onProgress(Math.min(92, Math.round((e.loaded / (e.total || 17577800)) * 92)));
  });
  const ground: THREE.Mesh[] = [];
  const touchSurfaces: THREE.Mesh[] = [];
  let stream: THREE.Mesh | undefined;
  const animated: { sail?: THREE.Object3D; wheel?: THREE.Object3D; clouds?: THREE.Object3D } = {};
  const low = await detail;
  const sky = horizon(true, light),
    hills = horizon(false, light);
  const windows = new THREE.MeshStandardMaterial({ color: 0xffde8b, emissive: 0xff9a2a });
  const lantern = new THREE.MeshStandardMaterial({ color: 0xffcc55, emissive: 0xff8a21 });
  const lamp = new THREE.PointLight(0xffac3e, 1, 4);
  lamp.position.set(-2, 2.2, 1.75);
  const door = new THREE.Group();
  const beacon = new THREE.Group();
  const doorHit = addMesh(
    door,
    new THREE.BoxGeometry(2.25, 2.7, 1.18),
    new THREE.MeshBasicMaterial({ visible: false }),
    -2,
    1.35,
    1.42,
  );
  doorHit.castShadow = false;
  const trim = new THREE.MeshStandardMaterial({ color: 0x8f4924 });
  // Shared geometry for the pairs of porch lamps and six window panes.
  const panes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.246, 0.58, 0.04), windows, 6);
  const bulbs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.15, 0.34, 8), lantern, 2);
  const caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.19, 0.1, 8), trim, 4);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < 2; i++) {
    const side = i * 2 - 1;
    for (let j = -1; j <= 1; j++)
      panes.setMatrixAt(i * 3 + j + 1, matrix.makeTranslation(-2 + side * 2.08 + j * 0.31, 1.7, 0.713));
    const x = -2 + side * 1.04;
    bulbs.setMatrixAt(i, matrix.makeTranslation(x, 1.96, 1.14));
    caps.setMatrixAt(i * 2, matrix.makeTranslation(x, 1.77, 1.14));
    caps.setMatrixAt(i * 2 + 1, matrix.makeTranslation(x, 2.15, 1.14));
  }
  for (const part of [panes, bulbs, caps]) {
    part.castShadow = !light;
    part.receiveShadow = true;
    root.add(part);
  }
  addMesh(beacon, star(0.28), windows, 0, 0, 0);
  addMesh(beacon, new THREE.TorusGeometry(0.4, 0.032, 8, 32), lantern, 0, 0, 0);
  beacon.position.set(-2, 1.53, 2.58);
  door.add(beacon);
  root.add(door, lamp);
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.069, 9, 7), lantern, 19);
  for (let j = 0; j < 19; j++) {
    const x = j * 0.318 - 2.862;
    lamps.setMatrixAt(j, matrix.makeTranslation(x - 2, 2.91 - 0.106 * Math.cos(x * 2.32), 2.65));
  }
  root.add(lamps);
  root.traverse((obj) => {
    if (/阿七|摩尔|拉姆|^Mesh_(161|214)$/.test(obj.name)) obj.visible = false;
    if (obj.name.includes('棉布风帆')) animated.sail = obj;
    if (obj.name.includes('溪流水轮')) animated.wheel = obj;
    if (obj.name.includes('晴空积云')) animated.clouds = obj;
  });
  root.traverseVisible((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.name) return;
    const name = obj.name;
    if (/晴空积云|青岭与云涧/.test(name)) {
      const panorama = name.includes('晴空') ? sky : hills;
      obj.geometry.dispose();
      obj.geometry = panorama.geometry;
      obj.material = panorama.material;
      obj.position.set(0, 0, 0);
      obj.renderOrder = panorama === sky ? -20 : -19;
      return;
    }
    // 树干、草垛和水面只接收落点，不把它们的顶面烘焙成道路。
    if (/树干|播种畦|木箱|浅水/.test(name)) touchSurfaces.push(obj);
    if (name.includes('浅水')) {
      stream = obj;
      obj.receiveShadow = true;
      return;
    }
    if (name === 'Mesh_28') {
      obj.visible = false;
      return;
    }
    if (name.includes('雏菊花盘')) {
      // LOD 中这里是没有透明纹理的方形花盘，由上面的实例花簇代替。
      obj.visible = false;
      return;
    }
    if (name.includes('播种畦')) {
      // 只去掉前景旧六畦及栅栏，保留远处稻草垛和南瓜藤。
      const idx = obj.geometry.index;
      if (idx) {
        const kept: number[] = [];
        for (let i = 0; i < idx.count; i += 3)
          if (idx.getX(i) >= 6300) kept.push(idx.getX(i), idx.getX(i + 1), idx.getX(i + 2));
        obj.geometry.setIndex(kept);
      }
    }
    // 无纹理的平面投影由实时阴影代替。
    if (/^(Mesh_85|Mesh_100|Mesh_114|Mesh_129|谷堆和羊群)/.test(name)) {
      obj.visible = false;
      return;
    }
    if (name === 'Mesh_5' || /碎砖|木桥面/.test(name)) ground.push(obj);
    const indices = low?.('farm_lod/' + name, obj.geometry);
    // paintFarm regroups indices by material, so leave the library immutable.
    if (indices) obj.geometry.setIndex(new THREE.BufferAttribute(indices.slice(), 1));
    paintFarm(obj, textures);
    if (indices) compactPaintedMesh(obj);
    obj.castShadow = /磨坊|木门|木桥面|风车塔|风帆|水轮|木廊|木箱|绒毛|榛丛|播种畦|花冠/.test(name);
    obj.receiveShadow = ground.includes(obj) || obj.castShadow || /浅水|野花|花冠/.test(name);
  });
  sky.material.opacity = 0.92;
  // 原文件略去了实例化的麦田、花瓣和漂浮小叶片。合并成一次实例绘制。
  addMeadow(root, light);
  root.updateMatrixWorld(true);
  const terrain = ground.find((m) => m.name === 'Mesh_5')!;
  const sample = fieldSampler(terrain);
  ground.push(...addCrossings(root, sample, light));
  touchSurfaces.push(...ground);
  const surface = walkSurface(ground);
  const landmarks = exteriorLandmarks(surface.height);
  const scenery = addExteriorScenery(root, surface, landmarks, light);
  const updateSight = createSightWindow(root, ground);
  const animateMeadow = stream ? addLandscape(root, sample, stream, light, landmarks) : undefined;
  const garden = buildGarden(textures.tilledSoil, light);
  root.add(garden.root);
  if (light) {
    for (const moving of [animated.sail, animated.wheel, beacon, garden.root])
      moving?.traverse((part) => {
        part.castShadow = false;
      });
  }
  const dawn = new THREE.Color(0xffffff),
    evening = new THREE.Color(0xffaf8e);
  const pin = playerPin();
  root.add(pin);
  function update(dt: number, time: number, dusk: number, girl: THREE.Vector3, overview: boolean) {
    pin.visible = overview;
    pin.position.copy(girl);
    pin.position.y += 1.8 + 0.17 * Math.sin(time * 3);
    const motion = scenery.update(dt, time, dusk);
    animated.sail?.rotateZ(-dt * (0.52 + 2.8 * motion.sail));
    animated.wheel?.rotateX(dt * (0.74 + 2 * motion.wheel));
    if (animated.clouds) animated.clouds.rotation.y = time * 0.004;
    sky.material.color.lerpColors(dawn, evening, dusk);
    hills.material.color.lerpColors(dawn, evening, dusk);
    windows.emissiveIntensity = 0.217 + 3.22 * dusk;
    lantern.emissiveIntensity = 0.32 + dusk * 3.46;
    lamp.intensity = 1.2 + 7 * dusk;
    beacon.position.y = 1.55 + 0.085 * Math.sin(time * 2.4);
    beacon.rotation.y = 0.38 * Math.sin(time * 2);
    animateMeadow?.(time, girl);
    garden.update(time);
  }
  return { root, door, ground, touchSurfaces, garden, surface, landmarks, scenery, updateSight, update };
}
export type ExteriorFarm = Awaited<ReturnType<typeof loadExteriorFarm>>;
