import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { GardenPlotState, CropId } from '../types/game';
import { CROP_CATALOG } from '../data/catalogCrops';
import { computePlotGrowth } from '../utils/gardenLogic';
import { addMesh, batchSolids, contactShadow, disposeTree, oval, star } from './objects';

const crops = new Map(CROP_CATALOG.map((c) => [c.id, c]));
export function growth(plot: GardenPlotState) {
  return computePlotGrowth(plot, plot.cropId ? crops.get(plot.cropId) : undefined);
}

const mat = (color: number) => new THREE.MeshStandardMaterial({ color });
function lock(g: THREE.Group) {
  const gold = mat(0xffb817);
  const shadow = mat(0x7e4927);
  addMesh(g, new RoundedBoxGeometry(0.702, 0.522, 0.099, 2, 0.049), shadow, 0, 0.371, -0.104);
  addMesh(g, new THREE.CylinderGeometry(0.042, 0.059, 0.39, 9), shadow, 0, 0.115, -0.114);
  oval(g, mat(0xfff7ba), -0.149, 0.438, 0.106, 0.071, 0.022, 0.009);
  addMesh(g, new THREE.TorusGeometry(0.18, 0.053, 8, 20, Math.PI), gold, 0, 0.52, 0);
  addMesh(g, new RoundedBoxGeometry(0.58, 0.4, 0.21, 2, 0.07), gold, 0, 0.35, 0);
  for (const side of [-1, 1]) {
    oval(g, shadow, 0, 0.39, side * 0.1, 0.055);
    addMesh(g, new THREE.ConeGeometry(0.048, 0.16, 8), shadow, 0, 0.32, side * 0.105);
  }
}

function plant(g: THREE.Group, id: CropId, stage: number) {
  if (stage === 0) {
    for (const x of [-0.32, 0, 0.32]) oval(g, mat(0xffda8c), x, 0.045, 0, 0.064, 0.06, 0.1);
    return;
  }
  const green = mat(0x56ad31);
  const stemHeight = stage === 1 ? 0.27 : id === 'sunflower' ? 0.96 : 0.56;
  addMesh(g, new THREE.CylinderGeometry(0.035, 0.052, stemHeight, 8), green, 0, stemHeight / 2, 0);
  for (const side of [-1, 1]) {
    oval(g, green, side * 0.16, stemHeight * 0.7, 0, 0.24, 0.084, 0.12).rotation.z = side * 0.62;
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.35;
    oval(
      g,
      mat(i % 2 ? 0x79c734 : 0x44952c),
      0.213 * Math.sin(a),
      0.115,
      0.213 * Math.cos(a),
      0.107,
      0.061,
      0.243,
    ).rotation.y = a;
  }
  if (stage === 1) return;
  if (stage === 2 || id === 'sunflower') {
    const flower = new THREE.Group();
    flower.position.y = stemHeight;
    flower.rotation.x = -0.52;
    if (stage === 2) flower.scale.setScalar(0.62);
    g.add(flower);
    const petal = mat(stage === 2 ? 0xfff0e2 : 0xffbd13);
    for (let j = 0; j < 10; j++) {
      const a = (j * Math.PI) / 5;
      oval(flower, petal, Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0, 0.16, 0.092, 0.074).rotation.z = a;
    }
    oval(flower, mat(stage === 2 ? 0xffbc29 : 0x95421c), 0, 0, 0.04, 0.2, 0.2, 0.115);
  } else if (id === 'pumpkin') {
    const orange = mat(0xff7914);
    for (let j = 0; j < 8; j++)
      oval(g, orange, 0.221 * Math.sin(j * 0.785), 0.32, 0.221 * Math.cos(j * 0.785), 0.207, 0.31, 0.207);
    oval(g, green, 0, 0.63, 0, 0.08, 0.16, 0.08).rotation.z = 0.34;
  } else if (id === 'carrot') {
    addMesh(g, new THREE.ConeGeometry(0.245, 0.73, 16), mat(0xff6516), 0, 0.33, 0).rotation.z = Math.PI;
    for (const s of [-1, 0, 1]) oval(g, green, 0.093 * s, 0.8, 0, 0.077, 0.22, 0.07).rotation.z = -s * 0.61;
  } else if (id === 'blueberry') {
    const blue = mat(0x4d53bd);
    for (const [x, y, z] of [
      [-0.2, 0.34, 0.1],
      [0.2, 0.35, 0.14],
      [0, 0.34, -0.18],
      [0, 0.61, 0.04],
    ]) {
      oval(g, blue, x, y, z, 0.206);
      oval(g, mat(0x2c2765), x, y + 0.145, z + 0.132, 0.08, 0.036, 0.05);
    }
  } else {
    const berry = oval(g, mat(0xff3149), 0, 0.38, 0.1, 0.32, 0.36, 0.32);
    const p = berry.geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const taper = 0.86 + p.getY(i) * 0.35;
      p.setXYZ(i, p.getX(i) * taper, p.getY(i), p.getZ(i) * taper);
    }
    berry.geometry.computeVertexNormals();
    const seeds = mat(0xffed90);
    for (let j = 0; j < 12; j++) {
      const r = j % 2 ? 0.295 : 0.236;
      oval(
        g,
        seeds,
        Math.sin(j * 2.4) * r,
        j % 2 ? 0.5 : 0.3,
        0.1 + Math.cos(j * 2.4) * r,
        0.026,
        0.04,
        0.026,
      );
    }
    for (let j = 0; j < 3; j++) oval(g, green, 0, 0.71, 0.1, 0.25, 0.06, 0.082).rotation.y = j * 1.05;
  }
}

function addFence(root: THREE.Group) {
  const fence = new THREE.Group();
  const wood = mat(0xb3692f),
    top = mat(0xffcc7c),
    hemp = mat(0xdeb278);
  const posts = [
    [-2.88, -2.46],
    [0, -2.46],
    [2.88, -2.46],
    [2.88, 0],
    [2.88, 2.46],
    [0, 2.46],
    [-2.88, 2.46],
    [-2.88, 0],
  ];
  posts.forEach(([x, z], i) => {
    const [nx, nz] = posts[(i + 1) % posts.length];
    addMesh(fence, new THREE.CylinderGeometry(0.117, 0.149, 0.796, 12), wood, x, 0.325, z);
    oval(fence, top, x, 0.716, z, 0.117, 0.046, 0.117);
    for (const y of [0.538, 0.589])
      addMesh(fence, new THREE.TorusGeometry(0.126, 0.026, 7, 14), hemp, x, y, z).rotation.x = Math.PI / 2;
    const sag = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(x, 0.58, z),
      new THREE.Vector3((x + nx) / 2, 0.174, (z + nz) / 2),
      new THREE.Vector3(nx, 0.58, nz),
    );
    addMesh(fence, new THREE.TubeGeometry(sag, 12, 0.032, 6, false), hemp, 0, 0, 0);
  });
  batchSolids(fence);
  fence.traverse((o) => {
    o.raycast = () => {};
  });
  fence.position.set(-7.13, 0, 6.51);
  root.add(fence);
}

export function buildGarden(soil: THREE.Texture, light: boolean) {
  const root = new THREE.Group();
  // 静态畦床共用贴图，作物单独更新，换季时不会释放共享资源。
  addFence(root);
  const pillow = new RoundedBoxGeometry(1.703, 0.574, 1.432, light ? 2 : 4, 0.281);
  const p = pillow.getAttribute('position');
  const uv = pillow.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    const rise = Math.max(0, 1 - (x / 0.851) ** 2) * Math.max(0, 1 - (z / 0.716) ** 2);
    p.setY(i, p.getY(i) + rise * 0.083);
    uv.setXY(i, x / 1.75 + 0.5, z / 1.48 + 0.5);
  }
  pillow.computeVertexNormals();
  const fog = new THREE.MeshStandardMaterial({
    color: 0xffebbf,
    transparent: true,
    opacity: 0.31,
    depthWrite: false,
  });
  const gold = new THREE.MeshBasicMaterial({ color: 0xffdd47, toneMapped: false });
  const plots = Array.from({ length: 9 }, (_, index) => {
    const bed = new THREE.Group();
    bed.position.set(-8.95 + 1.82 * (index % 3), 0.123, 4.96 + 1.55 * Math.floor(index / 3));
    const earth = new THREE.MeshStandardMaterial({
      map: soil,
      bumpMap: light ? null : soil,
      bumpScale: 0.026,
      roughness: 0.86,
    });
    addMesh(bed, pillow, earth, 0, 0, 0);
    const mist = addMesh(bed, pillow, fog, 0, 0.012, 0);
    mist.scale.setScalar(1.011);
    mist.raycast = () => {};
    const shade = contactShadow(bed, 2.33, 1.93, 0.55);
    shade.position.y = -0.094;
    const dew = new THREE.Group();
    for (let j = 0; j < 3; j++)
      oval(
        dew,
        new THREE.MeshStandardMaterial({ color: 0x68d8ff, roughness: 0.12, emissive: 0x226baa }),
        0.3 - j * 0.145,
        0.48 + (j % 2) * 0.09,
        0.31,
        0.046,
        0.071,
        0.046,
      );
    dew.traverse((o) => {
      o.raycast = () => {};
    });
    bed.add(dew);
    const ring = new THREE.Group();
    ring.position.y = 0.54;
    addMesh(ring, new THREE.TorusGeometry(0.567, 0.024, 6, 32), gold, 0, 0, 0).rotation.x = Math.PI / 2;
    addMesh(ring, star(0.113), gold, 0.566, 0, 0);
    const glow = addMesh(
      ring,
      new THREE.TorusGeometry(0.567, 0.069, 8, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffcc45,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
      0,
      0,
      0,
    );
    glow.rotation.x = Math.PI / 2;
    glow.castShadow = false;
    // 光圈只作提示，倾斜视角下不能挡住后一排菜地的点击。
    ring.traverse((o) => {
      o.raycast = () => {};
    });
    ring.visible = false;
    bed.add(ring);
    root.add(bed);
    return { bed, ring, earth, mist, dew, watered: 0, model: new THREE.Group(), key: '' };
  });
  function sync(states: GardenPlotState[]) {
    for (const plot of states) {
      const slot = plots[plot.plotIndex];
      if (!slot) continue;
      const snap = growth(plot);
      slot.mist.visible = !plot.unlocked;
      slot.earth.color.setHex(plot.waterCount ? 0x997568 : 0xffffff);
      slot.earth.roughness = plot.waterCount ? 0.47 : 0.87;
      slot.watered = plot.lastWateredAt ?? 0;
      const key = [plot.unlocked, plot.cropId, snap.stage].join('/');
      if (slot.key === key) continue;
      slot.key = key;
      disposeTree(slot.model);
      slot.model = new THREE.Group();
      slot.model.position.y = 0.334;
      if (!plot.unlocked) {
        lock(slot.model);
        slot.model.scale.setScalar(0.84);
      } else if (plot.cropId) {
        plant(slot.model, plot.cropId, snap.stage);
        slot.model.scale.setScalar(snap.isRipe ? 1.08 : 1);
      }
      batchSolids(slot.model);
      if (light)
        slot.model.traverse((part) => {
          part.castShadow = false;
        });
      slot.bed.add(slot.model);
      slot.ring.visible = snap.isRipe;
      slot.bed.traverse((o) => {
        o.userData.plotIndex = plot.plotIndex;
      });
    }
  }
  function update(t: number) {
    const now = Date.now();
    for (const { ring, dew, watered, model } of plots) {
      dew.visible = now - watered < 3800;
      if (dew.visible) dew.position.y = 0.107 * Math.abs(Math.sin(t * 5));
      if (ring.visible) {
        ring.rotation.y = t * 2;
        ring.position.y = 0.77 + 0.079 * Math.sin(t * 3);
        model.position.y = 0.37 + 0.032 * Math.sin(t * 2.69);
      }
    }
  }
  return { root, sync, update };
}
