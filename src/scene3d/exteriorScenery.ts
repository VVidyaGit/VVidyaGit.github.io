import * as THREE from 'three';
import { addMesh, batchSolids, star } from './objects';
import { bridges, meadowBounds, mushrooms, type ExteriorLandmarks } from './exteriorLandmarks';
import type { walkSurface } from './walkSurface';

type Surface = ReturnType<typeof walkSurface>;
const cream = 0xfff2c9,
  rose = 0xff527b,
  gold = 0xffb51f,
  mint = 0x36c6ac,
  cocoa = 0x7e3926;
const rainbow = [rose, 0xff8c35, 0xffd942, 0x70ce70, 0x45c6f3, 0x9964ee];

function solid(g: THREE.Group, color: number, geo: THREE.BufferGeometry, x: number, y: number, z: number) {
  return addMesh(g, geo, new THREE.MeshStandardMaterial({ color }), x, y, z);
}
function box(
  g: THREE.Group,
  color: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  return solid(g, color, new THREE.BoxGeometry(w, h, d), x, y, z);
}
function bead(g: THREE.Group, color: number, x: number, y: number, z: number, w: number, h = w, d = w) {
  const mesh = solid(g, color, new THREE.SphereGeometry(1, 10, 7), x, y, z);
  mesh.scale.set(w, h, d);
  return mesh;
}
function merge(group: THREE.Group, light: boolean) {
  batchSolids(group);
  for (const mesh of group.children) mesh.castShadow = mesh.receiveShadow = !light;
}

// 两座花桥的踏板先合批，独立参与射线与栅格采样，扶手不会误入高度表。
export function addCrossings(root: THREE.Group, terrain: (x: number, z: number) => number, light: boolean) {
  const decks = new THREE.Group(),
    trim = new THREE.Group();
  root.add(decks, trim);
  for (const { left, right, z } of bridges) {
    const start = terrain(left, z) + 0.06,
      end = terrain(right, z) + 0.06;
    const x = (t: number) => left + (right - left) * t;
    const y = (t: number) => THREE.MathUtils.lerp(start, end, t) + 0.38 * Math.sin(Math.PI * t);
    const n = 17,
      width = (right - left) / n;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const dy = y((i + 1) / n) - y(i / n);
      const plank = box(
        decks,
        [0xfeb976, 0xe18a51, 0xf7a763][i % 3],
        x(t),
        y(t) - 0.09,
        z,
        Math.hypot(width, dy) + 0.012,
        0.18,
        2.08,
      );
      plank.rotation.z = Math.atan2(dy, width);
    }
    for (const side of [-1, 1]) {
      const pz = z + side * 0.94;
      for (let i = 0; i <= 4; i++) {
        const t = i / 4;
        box(trim, mint, x(t), y(t) + 0.15, pz, 0.15, 1.12, 0.15);
        bead(trim, i % 2 ? rose : gold, x(t), y(t) + 0.76, pz, 0.135);
        if (i === 4) continue;
        const next = (i + 1) / 4;
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(x(t), y(t) + 0.61, pz),
          new THREE.Vector3(x(t + 0.125), y(t + 0.125) + 0.26, pz),
          new THREE.Vector3(x(next), y(next) + 0.61, pz),
        );
        solid(trim, cream, new THREE.TubeGeometry(curve, 6, 0.044, 5, false), 0, 0, 0);
      }
    }
  }
  merge(decks, light);
  merge(trim, light);
  root.updateMatrixWorld(true);
  return decks.children as THREE.Mesh[];
}

function flowerGate(g: THREE.Group) {
  for (let i = 0; i < 6; i++) {
    const r = 2.38 - i * 0.155;
    solid(g, rainbow[i], new THREE.TorusGeometry(r, 0.098, 7, 32, Math.PI), 0, 1.94, 0);
    for (const side of [-1, 1]) box(g, rainbow[i], side * r, 0.84, 0, 0.16, 2.22, 0.17);
  }
  for (const side of [-1, 1]) {
    const x = side * 2;
    for (const dx of [-0.36, 0.34, 0]) bead(g, 0xfffcf1, x + dx, 1.9, 0, 0.45, dx === 0 ? 0.54 : 0.34, 0.39);
    for (const dx of [-0.17, 0.17]) {
      bead(g, cocoa, x + dx, 1.94, 0.38, 0.042, 0.074, 0.043);
      bead(g, 0xff97a9, x + dx * 2, 1.83, 0.32, 0.105, 0.047, 0.05);
    }
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4;
      bead(g, 0xffb2d8, x + Math.cos(a) * 0.29, 0.48 + Math.sin(a) * 0.29, 0.16, 0.205, 0.21, 0.14);
    }
    bead(g, gold, x, 0.48, 0.26, 0.2);
  }
  for (const dx of [-0.89, 0, 0.89]) {
    const h = dx === 0 ? 3.02 : 2.82;
    box(g, gold, dx, h + 0.27, 0, 0.022, 0.64, 0.022);
    solid(g, cream, star(dx === 0 ? 0.28 : 0.21), dx, h, 0);
  }
}

function berryShop(g: THREE.Group) {
  // 草莓奶油棚、波浪裙边、分色果篮。
  for (const side of [-1, 1]) {
    box(g, 0xbe6333, side * 1.37, 1.06, -0.31, 0.13, 2.87, 0.13);
    box(g, cream, side * 1.37, 1.47, -0.31, 0.15, 0.16, 0.15);
  }
  box(g, 0xa54928, 0, 0.31, 0, 2.92, 1.18, 1.1);
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.36,
      tint = i % 2 === 0 ? rose : cream;
    box(g, tint, x, 2.31, 0, 0.36, 0.12, 2.01).rotation.x = 0.23;
    bead(g, tint, x, 2.08, 0.96, 0.185, 0.22, 0.102);
    box(g, i % 2 === 0 ? mint : 0x60dac6, x, 0.43, 0.55, 0.36, 0.83, 0.06);
  }
  box(g, 0xffc580, 0, 0.91, 0, 3.32, 0.14, 1.38);
  for (let i = -1; i <= 1; i++) {
    const x = i * 1.012;
    box(g, 0xc36c3a, x, 1.06, 0, 0.94, 0.21, 0.89);
    for (let j = 0; j < 5; j++) {
      bead(
        g,
        [0xef334d, 0xffab19, 0x8248ce][i + 1],
        x + 0.203 * Math.sign(j) * Math.cos(j * Math.PI * 0.5 + 0.6),
        j === 0 ? 1.48 : 1.24,
        0.23 * Math.sin(j * Math.PI * 0.5 + 0.6),
        0.198,
      );
    }
    bead(g, 0x4caf3f, x + 0.1, 1.68, 0, 0.16, 0.06, 0.076).rotation.z = 0.57;
  }
  bead(g, rose, 0, 2.74, 0, 0.54, 0.53, 0.46);
  for (const side of [-1, 1]) {
    bead(g, 0x53bb58, side * 0.19, 3.22, 0, 0.3, 0.12, 0.18).rotation.z = 0.47 * side;
    bead(g, cocoa, side * 0.17, 2.77, 0.44, 0.055, 0.092, 0.037);
    bead(g, cream, side * 0.27, 2.56, 0.36, 0.055);
  }
  bead(g, cream, 0, 2.46, 0.39, 0.05);
  solid(g, gold, star(0.26), 0, 0.47, 0.61);
}

function bunnyBalloon(g: THREE.Group) {
  // 风车旁的兔兔热气球。耳朵、腮红与吊篮随气球一起漂动。
  for (const side of [-1, 1]) {
    bead(g, cream, side * 0.48, 1.12, 0, 0.34, 0.91, 0.31).rotation.z = -side * 0.26;
    bead(g, 0xff95a5, side * 0.52, 1.25, 0.215, 0.176, 0.62, 0.115).rotation.z = -side * 0.26;
    bead(g, cocoa, side * 0.35, 0.1, 0.907, 0.085, 0.128, 0.06);
    bead(g, 0xffffff, side * 0.335, 0.15, 0.956, 0.032);
    bead(g, 0xff879a, side * 0.6, -0.085, 0.79, 0.179, 0.096, 0.053).rotation.y = side * 0.63;
    for (const sz of [-1, 1])
      box(g, cocoa, side * 0.395, -1.25, sz * 0.31, 0.032, 1.16, 0.032).rotation.z = -side * 0.14;
    bead(g, rose, side * 0.2, -0.87, 0.59, 0.25, 0.165, 0.132).rotation.z = side * 0.28;
  }
  bead(g, cream, 0, 0, 0, 1, 1, 0.96);
  bead(g, 0xfe7167, 0, -0.057, 0.958, 0.092, 0.062, 0.049);
  bead(g, gold, 0, -0.88, 0.64, 0.12);
  box(g, 0xd68738, 0, -2, 0, 0.8, 0.47, 0.7);
  box(g, 0xffcc70, 0, -1.795, 0, 0.9, 0.106, 0.8);
  solid(g, cream, star(0.15), 0, -2, 0.35);
}

function picnic(g: THREE.Group) {
  for (let i = -3; i <= 3; i++)
    for (let j = -2; j <= 2; j++) {
      const pink = i % 2 !== 0,
        peach = j % 2 !== 0;
      box(
        g,
        pink && peach ? 0xe4395a : pink || peach ? 0xff9da4 : cream,
        i * 0.45,
        0.01,
        j * 0.45,
        0.45,
        0.025,
        0.45,
      );
    }
  bead(g, mint, 0, 0.32, 0, 0.4, 0.35, 0.38);
  solid(g, cream, new THREE.TorusGeometry(0.19, 0.047, 6, 14), -0.41, 0.39, 0);
  solid(g, mint, new THREE.CylinderGeometry(0.085, 0.136, 0.48, 9), 0.396, 0.446, 0).rotation.z = -0.82;
  bead(g, cream, 0, 0.63, 0, 0.26, 0.07, 0.26);
  bead(g, gold, 0, 0.731, 0, 0.085);
  for (const x of [-0.92, 0.92]) {
    bead(g, cream, x, 0.059, 0.43, 0.287, 0.051, 0.28);
    solid(g, rose, new THREE.CylinderGeometry(0.188, 0.125, 0.221, 12), x, 0.18, 0.43);
    bead(g, cocoa, x, 0.289, 0.43, 0.15, 0.012, 0.15);
    solid(g, rose, new THREE.TorusGeometry(0.076, 0.024, 6, 12), x + 0.17, 0.183, 0.43);
  }
}

// 边界、花海、彩色踏石共享一份低模。矩阵与颜色只在加载时上传一次。
function plantBorders(root: THREE.Group, surface: Surface, light: boolean) {
  const parts = new THREE.InstancedMesh(
    light ? new THREE.IcosahedronGeometry(1) : new THREE.SphereGeometry(1, 8, 5),
    new THREE.MeshLambertMaterial(),
    light ? 1250 : 2000,
  );
  const pose = new THREE.Object3D(),
    color = new THREE.Color();
  let n = 0;
  function part(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: number,
    rotation = 0,
  ) {
    pose.position.set(x, y, z);
    pose.scale.set(w, h, d);
    pose.rotation.z = rotation;
    pose.updateMatrix();
    parts.setMatrixAt(n, pose.matrix);
    parts.setColorAt(n++, color.setHex(tint));
  }
  let seed = 1908;
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  const { x: w, z: d } = meadowBounds;
  for (const side of [-1, 1]) {
    for (const vertical of [false, true]) {
      const length = vertical ? d : w;
      for (let i = -length; i <= length; i += 0.78) {
        const x = vertical ? side * (w + 0.72) : i,
          z = vertical ? i : side * (d + 0.72);
        const y = surface.height(x, z);
        if (y < -0.36) continue;
        const h = 0.52 + 0.41 * random();
        part(
          x,
          y + 0.2,
          z,
          0.72,
          h,
          0.73,
          [0x538e44, 0x73ad41, 0x498c56, 0x88bf49][Math.floor(random() * 4)],
        );
        if (!light || random() < 0.52)
          part(x + 0.1, y + h + 0.16, z, 0.172, 0.164, 0.16, random() < 0.5 ? 0xff7975 : 0xffe794);
      }
    }
  }
  for (let i = 0; i < (light ? 74 : 163); i++) {
    const a = i * 2.4,
      r = 2.15 + random() * 3.55;
    const x = -15 + r * Math.sin(a),
      z = 7.25 + r * Math.cos(a);
    if (Math.abs(x + 15) < 1.28) continue;
    const y = surface.height(x, z),
      h = 0.28 + 0.44 * random(),
      tint = rainbow[i % 6];
    part(x, y + h * 0.42, z, 0.036, h * 0.65, 0.036, 0x498c39);
    part(x + 0.08, y + h * 0.35, z, 0.18, 0.072, 0.074, 0x64b648, 0.57);
    for (let j = 0; j < 5; j++) {
      const angle = (j * 2 * Math.PI) / 5;
      part(
        x + 0.119 * Math.cos(angle),
        y + h + 0.116 * Math.sin(angle),
        z - 0.057 * Math.sin(angle),
        0.126,
        0.083,
        0.08,
        tint,
        angle,
      );
    }
    part(x, y + h, z + 0.058, 0.082, 0.085, 0.089, cream);
  }
  // 风车前的圆形石花，留出中间的 NPC 站位。
  for (let i = 0; i < 24; i++) {
    const x = 9.8 + 2.21 * Math.cos((Math.PI * i) / 12),
      z = -10.4 + 2.21 * Math.sin((Math.PI * i) / 12);
    part(x, surface.height(x, z) - 0.008, z, 0.29, 0.085, 0.27, [cream, 0xe59b6d, 0xffcb7c][i % 3]);
  }
  parts.count = n;
  parts.receiveShadow = !light;
  root.add(parts);
}

type Stop = {
  motion?: 'sail' | 'wheel' | 'balloon' | 'mushrooms';
  message: string;
  destination: THREE.Vector3;
  origin: THREE.Vector3;
};
export function addExteriorScenery(
  root: THREE.Group,
  surface: Surface,
  landmarks: ExteriorLandmarks,
  light: boolean,
) {
  const hitTargets = new Map<THREE.Object3D, Stop>();
  function place(name: string, build: (g: THREE.Group) => void, x: number, z: number) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, surface.height(x, z), z);
    build(g);
    merge(g, light);
    root.add(g);
    return g;
  }
  const gate = place('彩虹云朵门', flowerGate, -15, 5.8);
  const shop = place('草莓果铺', berryShop, 14.6, 4.1);
  const balloon = place('兔兔热气球', bunnyBalloon, 12.6, -12);
  const tea = place('麦田茶会', picnic, -11, -13);
  tea.rotation.x = -0.2;
  tea.position.y += 0.045;
  const lift = balloon.position.y + 3.08;
  balloon.position.y = lift;
  plantBorders(root, surface, light);

  function stop(
    obj: THREE.Object3D,
    message: string,
    x: number,
    z: number,
    h: number,
    dest: { x: number; z: number },
    motion?: Stop['motion'],
  ) {
    const entry = {
      motion,
      message,
      origin: new THREE.Vector3(x, surface.height(x, z) + h, z),
      destination: surface.nearest(dest.x, dest.z),
    };
    obj.traverse((o) => {
      if (o instanceof THREE.Mesh) hitTargets.set(o, entry);
    });
  }
  stop(gate, '穿过彩虹门，找一找你最喜欢的颜色吧！', -15, 5.8, 2.6, landmarks.flower_meadow.interactPoint);
  stop(
    shop,
    '草莓小铺开门啦！红草莓，黄橘子，还有紫葡萄！',
    14.6,
    4.1,
    2.4,
    landmarks.creek_market.interactPoint,
  );
  stop(
    balloon,
    '兔兔，带我去云朵上看星星吧！',
    12.6,
    -12,
    4.35,
    landmarks.windmill_plaza.interactPoint,
    'balloon',
  );
  stop(tea, '嘘，麦穗们在开茶会。你想喝一杯花蜜茶吗？', -11, -13, 0.69, { x: -11, z: -11.7 });
  const choir = mushrooms.map(({ x, z, size }, i) => {
    const mushroom = place(
      '蘑菇合唱团',
      (g) => {
        bead(g, cream, 0, 0.46, 0, 0.41, 0.67, 0.4);
        bead(g, [gold, rose, 0x9475f5][i], 0, 1.05, 0, 0.86, 0.53, 0.85);
        for (let j = 0; j < 7; j++) {
          const a = (j * Math.PI * 2) / 7;
          bead(g, cream, 0.645 * Math.sin(a), 1.37, 0.645 * Math.cos(a), 0.122, 0.083, 0.122);
        }
        for (const side of [-1, 1]) {
          bead(g, cocoa, side * 0.135, 0.465, 0.38, 0.037, 0.064, 0.028);
          bead(g, 0xff897f, side * 0.238, 0.379, 0.312, 0.062, 0.036, 0.036);
        }
      },
      x,
      z,
    );
    mushroom.scale.setScalar(size);
    stop(mushroom, '咚，咚，咚！小蘑菇跳起来啦！', x, z, size * 1.3, { x, z: z + 1.36 }, 'mushrooms');
    return mushroom;
  });
  root.traverseVisible((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (/棉布风帆|风车塔/.test(o.name))
      stop(o, '呼噜噜，风车转快啦！', 6.6, -12, 4.7, landmarks.windmill_plaza.interactPoint, 'sail');
    if (o.name.includes('溪流水轮'))
      stop(o, '哗啦啦，小水轮在唱歌！', 2.5, -3.9, 2.4, { x: 5.2, z: -4.2 }, 'wheel');
    if (/绒毛与短腿|小羊脑袋|毛球尾巴/.test(o.name))
      stop(o, '咩，咩！数一数，有几只小羊呀？', 8.3, 0.46, 1.25, { x: 8.1, z: 1.96 });
  });

  // 一小群萤火虫在地标附近起伏，点中时飞到手指所指的景物旁散开。
  const glow = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({ color: 0xfff399, toneMapped: false }),
    light ? 12 : 24,
  );
  glow.frustumCulled = false;
  root.add(glow);
  const pose = new THREE.Object3D();
  const rest = [gate, balloon, tea, shop, choir[1]];
  let burst: Stop | undefined,
    age = 0;
  function activate(object: THREE.Object3D) {
    const found = hitTargets.get(object);
    if (found) {
      burst = found;
      age = 0;
    }
    return found;
  }
  function update(dt: number, time: number, dusk: number) {
    age += dt;
    if (age > 1.6) burst = undefined;
    const t = age / 1.6;
    const bounce = burst ? Math.sin(t * Math.PI) : 0;
    balloon.position.y =
      lift + 0.17 * Math.sin(time * 1.55) + (burst?.motion === 'balloon' ? bounce * 1.5 : 0);
    for (let i = 0; i < choir.length; i++) {
      const jump =
        burst?.motion === 'mushrooms' ? Math.max(0, Math.sin(t * Math.PI * 6 - i * 0.85)) * bounce : 0;
      choir[i].scale.y = mushrooms[i].size * (1 + 0.42 * jump);
    }
    balloon.rotation.z = 0.065 * Math.sin(time * 1.7);
    for (let i = 0; i < glow.count; i++) {
      const a = i * 2.4 + time * 0.8;
      const size = (0.032 + dusk * 0.02 + 0.043 * bounce) * (0.79 + 0.36 * Math.sin(time * 3 + i * 1.9));
      pose.scale.set(size, size * 1.67, size);
      if (burst) {
        const r = (0.28 + 1.84 * t) * (0.86 + 0.23 * Math.sin(i));
        pose.position.copy(burst.origin);
        pose.position.x += r * Math.sin(a);
        pose.position.y += 1.7 * bounce + 0.74 * Math.cos(i * 7.3) - t;
        pose.position.z += r * Math.cos(a);
        pose.scale.multiplyScalar(1 - t * t);
      } else {
        pose.position.copy(rest[i % rest.length].position);
        pose.position.x += 1.85 * Math.sin(a);
        pose.position.y += 1.18 + 0.72 * Math.cos(a * 1.41);
        pose.position.z += 1.25 * Math.cos(a);
      }
      pose.updateMatrix();
      glow.setMatrixAt(i, pose.matrix);
    }
    glow.instanceMatrix.needsUpdate = true;
    return { sail: burst?.motion === 'sail' ? bounce : 0, wheel: burst?.motion === 'wheel' ? bounce : 0 };
  }
  return { targets: Array.from(hitTargets.keys()), activate, update };
}
