import * as T from 'three';
import type { FurnitureInteractionKind, FurnitureItem, PlacedFurniture } from '../types/game';
import type { SweetFurniture } from './sweetFurniture';
import { playPianoKey } from '../utils/sound';
import { star } from './objects';
import { RoomRoutes } from './roomRoutes';

const { sin, cos, PI } = Math;
const ease = (v: number) => T.MathUtils.smoothstep(v, 0, 1);
type Kind = FurnitureInteractionKind;
type Effect = 'star' | 'heart' | 'note' | 'steam' | 'drop';

function icon(which: Effect) {
  if (which === 'star') return star(1);
  if (which === 'steam' || which === 'drop') return new T.SphereGeometry(1, 10, 7);
  const s = new T.Shape();
  if (which === 'heart') {
    s.moveTo(0, -0.88);
    s.bezierCurveTo(-2, 0.61, -0.53, 1.36, 0, 0.57);
    s.bezierCurveTo(0.53, 1.36, 2, 0.61, 0, -0.88);
  } else {
    s.moveTo(0.16, -0.51);
    s.bezierCurveTo(0.13, -0.98, -1, -0.92, -0.76, -0.38);
    s.quadraticCurveTo(-0.57, -0.06, -0.09, -0.22);
    s.lineTo(-0.09, 0.98);
    s.quadraticCurveTo(1, 0.83, 0.66, 0.12);
    s.quadraticCurveTo(0.54, 0.49, 0.16, 0.49);
    s.closePath();
  }
  return new T.ExtrudeGeometry(s, {
    depth: 0.18,
    bevelThickness: 0.059,
    bevelSize: 0.046,
    bevelSegments: 1,
    curveSegments: 7,
  });
}

// 整间屋共享一组特效，同时只有一个道具表演。隐藏的图形既不拾取也不投影。
export function playEffects(root: T.Group, light: boolean) {
  const pools = new Map<Effect, T.Group>();
  let active: T.Group | undefined;
  const icons: Partial<Record<Kind, Effect>> = {
    cook: 'steam',
    music: 'note',
    plant: 'drop',
    vanity: 'heart',
    sit: 'heart',
    dine: 'heart',
  };
  const heights: Partial<Record<Kind, number>> = {
    cook: 1.64,
    sit: 1.15,
    rock: 1.64,
    vanity: 1.44,
    plant: 1.49,
    music: 1.75,
  };
  const colors = {
    star: [0xffb426, 0xffe182],
    heart: [0xff497e, 0xff9db5],
    note: [0x7954c8, 0xf24676, 0x309bad],
    steam: [0xfffaf3],
    drop: [0x42d2ff, 0x67a7ff],
  };
  function get(which: Effect) {
    let g = pools.get(which);
    if (g) return g;
    g = new T.Group();
    root.add(g);
    const shape = icon(which),
      palette = colors[which];
    const mats = palette.map(
      (color) =>
        new T.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: which === 'steam' ? 0.59 : 0.34,
          transparent: which === 'steam',
          depthWrite: which !== 'steam',
          opacity: 0.66,
        }),
    );
    for (let i = 0; i < (light ? 4 : 7); i++) {
      const mesh = new T.Mesh(shape, mats[i % mats.length]);
      mesh.raycast = () => {};
      g.add(mesh);
    }
    pools.set(which, g);
    return g;
  }
  return (play?: DollhousePlay) => {
    if (active) active.visible = false;
    if (!play || !play.f.weight || play.kind === 'sleep') return;
    const { f, kind } = play;
    const t = f.age;
    const which = play.item.id === 'fur_sweet_wallpiece' ? 'heart' : (icons[kind] ?? 'star');
    if ((kind === 'sit' && t > 2.65) || (play.item.id === 'fur_sweet_lamp' && !f.lamp)) return;
    const g = get(which);
    active = g;
    g.visible = true;
    const wall = play.item.layer === 'wall_back';
    const top = heights[kind] ?? Math.min(f.userData.bounds.max.y, 2.13) - 0.27;
    const localOffset = new T.Vector3(
      kind === 'cook' ? -0.639 : 0,
      wall ? 0.12 : play.item.layer === 'rug' ? 0.09 : top,
      wall ? 0.38 : kind === 'cook' ? -0.121 : kind === 'sit' ? 0.859 : 0.22,
    );
    localOffset.multiply(f.scale).applyQuaternion(f.quaternion);
    g.position.copy(f.position).add(localOffset);
    g.rotation.y = f.rotation.y;
    g.children.forEach((m, i) => {
      const phase = (t * (which === 'steam' ? 1.06 : 0.76) + i / g.children.length) % 1;
      const a = i * 2.4;
      const drift = 0.6 + phase * 0.67;
      const size =
        f.weight * (which === 'steam' ? 0.117 : which === 'drop' ? 0.072 : 0.131) * sin(PI * phase) ** 0.66;
      m.position.set(cos(a) * drift + 0.09 * sin(6 * t + i), phase * 1.169, 0.28 * sin(a));
      if (which === 'steam') m.position.set(0.221 * sin(a + phase * 3), phase * 1.119, 0.135 * cos(a));
      if (which === 'drop') m.position.y = sin(PI * phase) * 0.742;
      if (kind === 'sit') m.position.x = (0.78 + 0.31 * cos(a)) * f.scale.x;
      m.scale.set(size, size * (which === 'drop' ? 1.5 : 1), size);
      m.rotation.set(-0.24, sin(t * 3 + i) * 0.559, sin(t * 4 + i) * 0.34);
    });
  };
}

// 只覆盖室内动作要用的骨骼。在下一帧混合器运行前恢复原姿态，避免未打关键帧的关节累积偏移。
export class PlayPose {
  private joints: T.Object3D[] = [];
  private previous = new WeakMap<T.Object3D, T.Euler>();
  private shadow?: T.Object3D;
  restore() {
    for (const joint of this.joints) joint.rotation.copy(this.previous.get(joint)!);
    this.joints.length = 0;
    if (this.shadow) this.shadow.visible = true;
    this.shadow = undefined;
  }
  private bend(node: T.Object3D | undefined, x: number, z: number, k: number) {
    if (!node) return;
    this.joints.push(node);
    const snapshot = this.previous.get(node);
    if (snapshot) snapshot.copy(node.rotation);
    else this.previous.set(node, node.rotation.clone());
    node.rotation.x += (x - node.rotation.x) * k;
    node.rotation.z += (z - node.rotation.z) * k;
  }
  apply(root: T.Group, kind: Kind, t: number, k: number) {
    if (!k) return;
    const seated = kind === 'sit' || kind === 'rock' || kind === 'music';
    if (seated || kind === 'sleep') {
      this.shadow = root.children.find((n) => n instanceof T.Mesh);
      if (this.shadow) this.shadow.visible = false;
    }
    if (!seated && kind !== 'cook' && kind !== 'vanity') return;
    const body = root.getObjectByName('body');
    for (const s of [-1, 1]) {
      const side = s === 1 ? 'L' : 'R';
      const limb = (name: string, fallback: string) =>
        root.getObjectByName(name + side) ??
        body?.children.find((o) => o.name === fallback && o.position.x * s > 0);
      const wave = sin(5 * t) * s;
      const arm = limb('Arm', 'shoulder'),
        leg = limb('Thigh', 'hip');
      const knee = root.getObjectByName('Knee' + side);
      if (seated) {
        const riding = kind === 'rock';
        this.bend(leg, riding ? -0.875 : knee ? -1.49 : -1.09 + 0.21 * wave, riding ? s * 1.05 : 0, k);
        this.bend(knee, riding ? 0.831 : 1.14 + wave * (kind === 'sit' ? 0.427 : 0.119), 0, k);
        this.bend(root.getObjectByName('Foot' + side), 0.108 * wave, 0, k);
      }
      const elbow = root.getObjectByName('Elbow' + side);
      if (kind === 'music' || kind === 'cook' || kind === 'rock') {
        const lift = kind === 'music' ? 0.166 * sin(t * 14) * s : kind === 'cook' ? 0.205 * wave : 0;
        this.bend(
          arm,
          (kind === 'cook' ? -1.656 : kind === 'rock' ? -1.211 : -1.354) + lift,
          body ? s * 0.198 : -s * 0.307,
          k,
        );
        this.bend(elbow, kind === 'rock' ? -0.157 : -0.4 + lift, 0, k);
      } else if (kind === 'vanity') this.bend(arm, -0.568, s * (body ? 1.43 : 0.96), k);
      else this.bend(arm, -0.502 + 0.13 * wave, s * (body ? 0.395 : 0.032), k);
    }
    this.bend(
      root.getObjectByName('Head') ?? body?.getObjectByName('head'),
      kind === 'music' || kind === 'cook' ? 0.297 : -0.09,
      0.071 * sin(t * 3),
      k,
    );
  }
  cuddle(root: T.Group, t: number, k: number) {
    this.bend(
      root.getObjectByName('Skull') ?? root.getObjectByName('head'),
      -0.456 + 0.103 * sin(7 * t),
      0.156 * sin(4 * t),
      k,
    );
    this.bend(root.getObjectByName('PawL'), -1.18 + 0.376 * sin(9 * t), 0.21, k);
    this.bend(root.getObjectByName('Tail'), -0.221, 0.51 * sin(8 * t), k);
  }
}

const callbackDelay: Partial<Record<Kind, number>> = {
  vanity: 1.569,
  dine: 0.414,
  fridge: 0.364,
  cook: 0.566,
};
const melody = [523.25, 523.25, 783.99, 783.99, 880, 880, 783.99];
const durations: Partial<Record<Kind, number>> = {
  sleep: Infinity,
  sit: Infinity,
  rock: 5.46,
  music: 4.23,
  vanity: 1.944,
  cook: 2.338,
  dine: 1.533,
  plant: 2.18,
  clock: 2.34,
};

export class DollhousePlay {
  readonly kind: Kind;
  readonly route: T.Vector3[];
  readonly exit: T.Vector3;
  readonly petTarget: T.Vector3;
  readonly seated: boolean;
  readonly approach: boolean;
  readonly duration: number;
  private startYaw = 0;
  private target = new T.Vector3();
  sent = false;
  // t 从到达家具开始，负数表示仍在路上。age 从点击开始，含走路时间。
  t = -1;
  age = 0;
  constructor(
    readonly placed: PlacedFurniture,
    readonly item: FurnitureItem,
    readonly f: SweetFurniture,
    routes: RoomRoutes,
    girl: T.Group,
    dusk: boolean,
  ) {
    const kind = item.interactionKind ?? 'decor';
    this.kind = kind;
    this.duration = durations[kind] ?? 1.38;
    this.seated = kind === 'sit' || kind === 'sleep' || kind === 'rock' || kind === 'music';
    this.approach = this.seated || kind === 'cook' || kind === 'vanity' || kind === 'dine';
    if (item.id === 'fur_sweet_lamp') f.lamp = !(f.lamp ?? dusk);
    const bounds = f.userData.bounds as T.Box3;
    const front = bounds.max.z;
    const localToWorld = (lx: number, ly: number, lz: number) =>
      new T.Vector3(lx, ly, lz).multiply(f.scale).applyQuaternion(f.quaternion).add(f.position);
    const clampSpot = (v: T.Vector3) => {
      v.x = T.MathUtils.clamp(v.x, -8.08, 8.12);
      v.z = T.MathUtils.clamp(v.z, -4.96, f.position.y > 0 ? -2.24 : 4.9);
      return v;
    };
    let spot: T.Vector3;
    if (kind === 'rock' || kind === 'sleep') {
      const distance = kind === 'rock' ? 0.872 : 1.837;
      const candidates = [
        localToWorld(-distance, 0, 0),
        localToWorld(distance, 0, 0),
        localToWorld(0, 0, front + 0.45),
        localToWorld(0, 0, bounds.min.z - 0.45),
      ];
      spot = candidates.find((c) => routes.onLevel(c)) ?? clampSpot(candidates[0]);
    } else if (kind === 'cook') {
      spot = clampSpot(localToWorld(-0.639, 0, 0.826));
    } else if (kind === 'music' || kind === 'vanity') {
      spot = clampSpot(localToWorld(0, 0, kind === 'music' ? 0.891 : 0.718));
    } else {
      spot = clampSpot(localToWorld(0, 0, front + 0.346));
    }
    this.route = this.approach ? routes.path(girl.position, spot) : [];
    this.exit = this.route[this.route.length - 1]?.clone() ?? girl.position.clone();
    this.petTarget = this.exit.clone();
    const side =
      (kind === 'rock' || kind === 'sleep' ? Math.sign(this.exit.x - f.position.x) : Math.sign(f.scale.x)) ||
      1;
    // 被墙或凳子挡住时改坐另一侧，不能把宠物吸附到女孩脚下。
    for (const a of [0, PI, PI / 2, -PI / 2, 0.79, -0.79, 2.35, -2.35]) {
      this.petTarget.set(
        this.exit.x + side * 0.8 * cos(a),
        this.exit.y,
        this.exit.z + 0.8 * sin(a) + (kind === 'sit' ? 0.158 : 0),
      );
      if (routes.onLevel(this.petTarget) && routes.clear(this.exit, this.petTarget)) break;
    }
    routes.unstick(this.petTarget);
  }
  get sleeping() {
    return this.kind === 'sleep' && this.t > 0.346;
  }
  get finished() {
    return this.t >= this.duration;
  }
  get due() {
    if (this.sent) return false;
    if (this.kind === 'cook' && this.age >= 1.1) return true;
    const delay = callbackDelay[this.kind] ?? (this.seated ? 0.47 : 0);
    return this.t >= delay;
  }
  tick(dt: number, girl: T.Group, arrived: boolean) {
    this.age += dt;
    const { kind, f } = this;
    if (this.t < 0 && arrived) {
      this.t = 0;
      this.startYaw = girl.rotation.y;
    }
    if (this.t >= 0) {
      this.t += dt;
      if (kind === 'music') {
        const index = Math.floor((this.t - 0.92) / 0.373);
        if (index >= 0 && index < melody.length && Math.floor((this.t - dt - 0.92) / 0.373) !== index)
          playPianoKey(melody[index]);
      }
    }
    const t = this.t;
    // 远处点火也要先看到开锅，再交给 10A 暂停场景弹窗。
    f.age = kind === 'cook' ? this.age : t;
    if (f.age < 0) return;
    f.weight = ease(f.age / (kind === 'cook' ? 0.166 : 0.346)) * ease((this.duration - t) / 0.43);
    if (!this.approach || t < 0) return;
    const k = ease(t / 0.51) * ease((this.duration - t) / 0.51);
    let yaw = f.rotation.y;
    if (kind === 'music') yaw = f.rotation.y + PI;
    else if (!this.seated) {
      if (kind === 'cook') {
        const pot = new T.Vector3(-0.639, 0, -0.121)
          .multiply(f.scale)
          .applyQuaternion(f.quaternion)
          .add(f.position);
        yaw = Math.atan2(pot.x - this.exit.x, pot.z - this.exit.z);
      } else {
        yaw = Math.atan2(f.position.x - this.exit.x, f.position.z - this.exit.z);
      }
    }
    girl.rotation.order = 'YXZ';
    girl.rotation.y =
      this.startYaw + Math.atan2(sin(yaw - this.startYaw), cos(yaw - this.startYaw)) * ease(t / 0.322);
    if (kind === 'vanity') girl.rotation.y += 2 * PI * ease((t - 0.272) / 1.178);
    if (!this.seated) return;
    const pos = this.target;
    if (kind === 'sleep') pos.set(0, 1.04, 0.72);
    else if (kind === 'sit') pos.set(0, 0.215, 0.548);
    else if (kind === 'music') pos.set(0, 0.125, 0.575);
    else {
      pos.set(0, 0.735, -0.143);
      f.update(0, 0);
      pos.applyQuaternion(f.body.quaternion).add(f.body.position);
      girl.rotation.x = k * f.body.rotation.x;
    }
    pos.multiply(f.scale).applyQuaternion(f.quaternion).add(f.position);
    girl.position.lerpVectors(this.exit, pos, k);
    girl.position.y += sin(PI * k) * (kind === 'rock' ? 0.47 : 0.296);
  }
  end(girl: T.Group) {
    if (this.seated && this.t >= 0) girl.position.copy(this.exit);
    girl.rotation.x = 0;
    girl.rotation.order = 'XYZ';
    this.f.age = -1;
    this.f.weight = 0;
  }
}
