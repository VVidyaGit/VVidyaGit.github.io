import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  GRID_CELL_D,
  GRID_CELL_W,
  GRID_ORIGIN_X,
  GRID_ORIGIN_Z,
  LOFT_HEIGHT,
  LOFT_LEFT,
  LOFT_FRONT,
} from './interiorWalk';
export { GRID_CELL_D, GRID_CELL_W, GRID_ORIGIN_X, GRID_ORIGIN_Z, LOFT_HEIGHT } from './interiorWalk';
/**
 * ============================================================================
 * 暖阳童话庄园 · 真实 Three.js 3D 三面墙微缩大盒屋 & 16 件 3D 家具网格系统
 * ============================================================================
 * 1:1 呼应参考图的 U 型三面墙大开间（左石阶拱门 + 宽敞暖木地板 + 右侧复式木梯阁楼
 * + 右墙大窗斜射阳光），实时同步全部 16 件主题 3D 家具并支持 3D 地板红绿碰撞网格。
 * ============================================================================
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { FURNITURE_SETS } from '../data/catalogFurniture';
import {
  BLOCKED_FLOOR_CELLS,
  isLoftCell,
  LOFT_COLUMN,
  LOFT_ROWS,
  crossesBuilding,
  hasGridCollision,
  evaluateRoomSets,
  getRotatedFootprint,
  normalizeRotation,
} from '../utils/roomCollision';
import { addMesh, batchSolids, disposeTree, oval } from './objects';
import { ROOM_GRID_COLS, ROOM_GRID_ROWS, type FurnitureLayer, type PlacedFurniture } from '../types/game';
import { FURNITURE_CATALOG } from '../data/catalogFurniture';
import { buildSweetFurniture, type SweetFurniture } from './sweetFurniture';
import type { ManorTextures } from './textures';

export const ROOM_W = 17.4;
export const ROOM_D = 10.96;
export const WALL_H = 5.4;
const HW = ROOM_W / 2;
const HD = ROOM_D / 2;

export interface InteriorRoom3D {
  root: THREE.Group;
  floorPlane: THREE.Mesh;
  walkSurfaces: THREE.Mesh[];
  interactiveMeshes: THREE.Object3D[];
  furnitureMeshes: SweetFurniture[];
  syncFurniture: (layout: PlacedFurniture[], selectedId: string | null) => void;
  syncTableDishes: (cookedDishes?: Record<string, number>) => void;
  syncEaselArtwork: (dataUrl?: string | null) => void;
  setGridVisible: (visible: boolean) => void;
  setDragPreview: (
    preview: {
      layer: FurnitureLayer;
      x: number;
      y: number;
      gridW: number;
      gridH: number;
      blocked: boolean;
    } | null,
  ) => void;
  worldToGrid: (layer: FurnitureLayer, worldX: number, worldZ: number) => { x: number; y: number };
  update: (time: number, dusk: number) => void;
}

export const CATALOG_MAP = new Map(FURNITURE_CATALOG.map((item) => [item.id, item]));

// 旧存档（含默认盆栽）可能占用了新增的建筑格。只重排显示，不在加载时写入存档。
export function displayLayout(layout: PlacedFurniture[]) {
  const occupied = layout.filter((p) => {
    const item = CATALOG_MAP.get(p.itemId);
    return item && !crossesBuilding(item, p.x, p.y, p.rotation);
  });
  const slots = Array.from({ length: ROOM_GRID_COLS * ROOM_GRID_ROWS }, (_, i) => ({
    x: i % ROOM_GRID_COLS,
    y: Math.floor(i / ROOM_GRID_COLS),
  }));
  return layout.map((p) => {
    const item = CATALOG_MAP.get(p.itemId);
    if (!item || !crossesBuilding(item, p.x, p.y, p.rotation)) return p;
    const distance = (v: { x: number; y: number }) => Math.abs(v.x - p.x) + Math.abs(v.y - p.y);
    const slot = slots
      .sort((a, b) => distance(a) - distance(b))
      .find((pos) => !hasGridCollision({ item, ...pos, rotation: p.rotation }, occupied, CATALOG_MAP));
    if (!slot) return p;
    const moved = { ...p, ...slot };
    occupied.push(moved);
    return moved;
  });
}

function stdMat(
  color: string | number,
  roughness = 0.76,
  extra: Partial<THREE.MeshStandardMaterialParameters> = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, ...extra });
}

export function buildInteriorRoom3D(textures: ManorTextures, lightweight = false): InteriorRoom3D {
  const root = new THREE.Group();
  const interactiveMeshes: THREE.Object3D[] = [];
  const furnitureMeshes: SweetFurniture[] = [];

  const plankMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    roughness: 0.48,
    bumpMap: textures.woodPlank,
    bumpScale: 0.015,
  });
  const beamMat = new THREE.MeshStandardMaterial({ map: textures.woodBeam, roughness: 0.78 });
  const plasterMat = new THREE.MeshStandardMaterial({
    map: textures.plasterWall,
    color: 0xffe4ca,
    roughness: 0.88,
  });

  // ==========================================================================
  // 1. 宽敞 U 型三面墙大盒屋结构（木地板 + 左/后/右三面墙 + 木梁框架）
  // ==========================================================================
  // 接缝、墙边及阁楼下的静态遮蔽由顶点承担，不需要屏幕空间后处理。
  const floorGeo = new THREE.BoxGeometry(ROOM_W, 0.4, ROOM_D, 44, 1, 30);
  const vertices = floorGeo.attributes.position;
  const shades = new THREE.Float32BufferAttribute(new Float32Array(vertices.count * 3), 3);
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      z = vertices.getZ(i);
    const edge = Math.min(HW - Math.abs(x), z + HD);
    const occlusion =
      THREE.MathUtils.smoothstep(x, -0.35, 1.4) *
      (1 - THREE.MathUtils.smoothstep(z, LOFT_FRONT - 1.72, LOFT_FRONT + 0.33));
    const k = (1 - 0.47 * occlusion) * (1 - 0.42 * Math.exp(-edge * 2.38));
    shades.setXYZ(i, k * 0.852, k * 0.647, k * 0.63);
  }
  floorGeo.setAttribute('color', shades);
  plankMat.vertexColors = true;
  const floorPlane = new THREE.Mesh(floorGeo, plankMat);
  floorPlane.position.set(0, -0.2, 0);
  floorPlane.receiveShadow = true;
  floorPlane.userData = { action: 'walk_ground' };
  root.add(floorPlane);

  const wallT = 0.36;
  // 后墙
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W + wallT * 2, WALL_H, wallT), plasterMat);
  backWall.position.set(0, WALL_H / 2, -HD - wallT / 2);
  backWall.receiveShadow = true;
  root.add(backWall);

  // 左墙
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, WALL_H, ROOM_D), plasterMat);
  leftWall.position.set(-HW - wallT / 2, WALL_H / 2, 0);
  leftWall.receiveShadow = true;
  root.add(leftWall);

  // 右墙
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, WALL_H, ROOM_D), plasterMat);
  rightWall.position.set(HW + wallT / 2, WALL_H / 2, 0);
  rightWall.receiveShadow = true;
  root.add(rightWall);

  // 厚实的胡桃木底座和蜂蜜色镶边，随墙体旋转，保持正面敞开。
  const baseTrim = stdMat('#87442E');
  addMesh(root, new RoundedBoxGeometry(ROOM_W + 0.81, 0.265, ROOM_D + 0.64, 2, 0.105), baseTrim, 0, -0.435, -0.141);
  addMesh(root, new RoundedBoxGeometry(ROOM_W + 0.72, 0.093, ROOM_D + 0.55, 2, 0.04), stdMat('#de9948'), 0, -0.294, -0.141);
  for (const side of [-1, 1]) {
    addMesh(root, new THREE.BoxGeometry(0.376, WALL_H, 0.152), beamMat, side * (HW + 0.175), WALL_H / 2, HD + 0.001);
    addMesh(root, new THREE.BoxGeometry(0.155, 0.217, ROOM_D - 0.02), beamMat, side * (HW - 0.067), 0.11, 0);
  }
  // 木裙墙、榫接立柱和斜撑。将相同木料的静态构件合并，门和踏面单独拾取。
  const oak = stdMat('#9e6240'),
    walnut = stdMat('#78432b'),
    honey = stdMat('#bd8051');
  const trim = new THREE.Group();
  root.add(trim);
  function timber(
    parent: THREE.Group,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
  ) {
    return addMesh(
      parent,
      r ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d),
      mat,
      x,
      y,
      z,
    );
  }
  const sidePanels = Math.floor((ROOM_D - 0.36) / 0.33);
  const backPanels = Math.floor((ROOM_W - 0.28) / 0.33);
  for (const side of [-1, 1]) {
    timber(trim, oak, side * (HW + 0.05), 5.39, 0, 0.46, 0.39, ROOM_D + 0.4, 0.034);
    for (const z of [-HD + 0.12, HD - 0.08]) {
      timber(trim, oak, side * (HW - 0.06), 2.7, z, 0.38, 5.4, 0.32);
      timber(trim, honey, side * (HW - 0.06), 5.09, z, 0.43, 0.22, 0.39, 0.023);
      timber(trim, oak, side * (HW - 0.15), 4.76, z * 0.906, 0.19, 1.47, 0.2).rotation.x = Math.sign(z) * 0.67;
    }
    for (const z of [-HD + 1.67, 1.46])
      timber(trim, oak, side * (HW - 0.052), 2.63, side === 1 && z > 0 ? 4.08 : z, 0.17, 5.24, 0.182);
    timber(trim, walnut, side * (HW - 0.06), 0.65, 0, 0.12, 1.3, ROOM_D - 0.16);
    for (let i = 0; i < sidePanels; i++)
      timber(trim, i % 3 ? oak : beamMat, side * (HW - 0.12), 0.68, -HD + 0.3 + i * 0.33, 0.048, 1.21, 0.312);
    timber(trim, oak, side * (HW - 0.13), 1.32, 0, 0.24, 0.137, ROOM_D - 0.1, 0.021);
    timber(trim, oak, side * (HW - 0.57), 4.69, -HD + 0.129, 0.208, 1.58, 0.19).rotation.z = -side * 0.807;
    timber(trim, oak, side * 0.643, 4.692, -HD + 0.13, 0.226, 1.75, 0.211).rotation.z = -side * 0.795;
  }
  timber(trim, oak, 0, 5.39, -HD - 0.01, ROOM_W + 0.59, 0.39, 0.49, 0.032);
  timber(trim, walnut, 0, 0.65, -HD + 0.06, ROOM_W, 1.3, 0.12);
  for (let i = 0; i < backPanels; i++)
    timber(trim, i % 4 ? oak : beamMat, -HW + 0.235 + i * 0.33, 0.64, -HD + 0.13, 0.31, 1.24, 0.044);
  for (const y of [0.09, 1.32]) timber(trim, oak, 0, y, -HD + 0.137, ROOM_W, 0.15, 0.157, 0.025);
  timber(trim, oak, 0, 3.27, -HD + 0.123, 0.325, 3.94, 0.253, 0.026);
  timber(trim, oak, -0.087, 0.673, -HD + 0.203, 0.16, 1.346, 0.125);

  // 平底半圆券，局部 +Z 朝室内，楔形石逐块沿拱线砌筑。
  const stone = ['#b59a7c', '#c6ad91', '#d4bca1', '#c9b192'].map((c) => stdMat(c));
  const iron = stdMat('#543934', 0.48),
    brass = stdMat('#e7a342', 0.35);
  function arch(z: number, base: number, r: number, h: number, door: boolean) {
    const frame = new THREE.Group();
    frame.position.set(-HW + 0.031, base, z);
    frame.rotation.y = Math.PI / 2;
    root.add(frame);
    const t = door ? 0.238 : 0.156;
    const opening = new THREE.Shape();
    opening.moveTo(-r, 0);
    opening.lineTo(r, 0);
    opening.lineTo(r, h);
    opening.absarc(0, h, r, 0, Math.PI, false);
    opening.closePath();
    addMesh(
      frame,
      new THREE.ExtrudeGeometry(opening, { depth: 0.07, bevelEnabled: false }),
      door ? beamMat : stdMat('#654337'),
      0,
      0,
      0.027,
    );
    for (const side of [-1, 1]) {
      const n = door ? 6 : 3;
      for (let j = 0; j < n; j++)
        timber(
          frame,
          stone[(j + side + 4) % 4],
          side * (r + t / 2),
          (h * (j + 0.5)) / n,
          0.181,
          t,
          h / n - 0.008,
          0.36,
          0.019,
        );
    }
    const n = door ? 11 : 9;
    for (let j = 0; j < n; j++) {
      const a = ((j + 0.5) * Math.PI) / n;
      const block = new THREE.Shape();
      const half = (Math.PI / n) * 0.477;
      block.moveTo(-r * Math.sin(half), r * Math.cos(half));
      block.lineTo(r * Math.sin(half), r * Math.cos(half));
      block.lineTo((r + t) * Math.sin(half), (r + t) * Math.cos(half));
      block.lineTo(-(r + t) * Math.sin(half), (r + t) * Math.cos(half));
      block.closePath();
      addMesh(
        frame,
        new THREE.ExtrudeGeometry(block, {
          depth: 0.344,
          bevelSize: 0.009,
          bevelThickness: 0.012,
          bevelSegments: 1,
        }),
        stone[(j + 2) % 4],
        0,
        h,
        0,
      ).rotation.z = a - Math.PI / 2;
    }
    if (door) {
      for (let j = -3; j <= 3; j++) {
        const x = j * r * 0.27,
          height = h + Math.sqrt(r * r - x * x) - 0.045;
        timber(frame, j % 2 ? honey : oak, x, height / 2, 0.117, r * 0.26, height, 0.065, 0.012);
      }
      for (const y of [0.427, 1.861]) {
        timber(frame, iron, 0, y, 0.163, r * 1.98, 0.107, 0.041, 0.012);
        for (let j = -2; j <= 2; j++) oval(frame, brass, j * r * 0.397, y, 0.187, 0.022);
      }
      timber(frame, iron, r * 0.63, 1.006, 0.164, 0.116, 0.301, 0.05, 0.029);
      oval(frame, brass, r * 0.63, 1.022, 0.255, 0.084);
      for (let j = 0; j < 3; j++) {
        const d = 1.434 - j * 0.376;
        for (let i = -1; i <= 1; i++)
          timber(
            frame,
            stone[(i + j + 2) % 4],
            i * 0.806,
            -base + 0.105 + j * 0.21,
            d / 2,
            0.8,
            0.21,
            d,
            0.023,
          );
      }
      batchSolids(frame);
      frame.traverse((o) => {
        o.userData.action = 'exit_room';
      });
      interactiveMeshes.push(frame);
    } else {
      timber(frame, oak, 0, -0.059, 0.246, r * 2 + 0.43, 0.139, 0.541, 0.025);
      batchSolids(frame);
    }
  }
  arch(-1.425, 0.63, 0.879, 1.821, true);
  arch(2.95, 2.03, 0.62, 0.849, false);
  const lamp = new THREE.Group();
  lamp.position.set(-HW + 0.493, 3.119, -3.176);
  root.add(lamp);
  timber(lamp, iron, -0.25, 0.291, 0, 0.53, 0.061, 0.069);
  addMesh(lamp, new THREE.CylinderGeometry(0.096, 0.256, 0.19, 4), iron, 0, 0.208, 0).rotation.y =
    Math.PI / 4;
  const wallLamp = addMesh(
    lamp,
    new THREE.CylinderGeometry(0.158, 0.132, 0.33, 4),
    stdMat('#fff7bd', 0.33, { emissive: '#ffc554' }),
    0,
    -0.052,
    0,
  );
  wallLamp.rotation.y = Math.PI / 4;
  timber(lamp, iron, 0, -0.234, 0, 0.289, 0.045, 0.289);
  for (const x of [-0.113, 0.113])
    for (const z of [-0.113, 0.113]) timber(lamp, iron, x, -0.059, z, 0.022, 0.326, 0.022);
  const lamplight = new THREE.PointLight(0xffb04a, 3, 3.8);
  lamplight.position.set(0.252, 0, 0.119);
  lamp.add(lamplight);
  batchSolids(lamp);

  // 楼板顶面和网格共用坐标。第六级延伸到后墙，形成通向右侧的平层入口。
  const walkSurfaces: THREE.Mesh[] = [floorPlane];
  const deckWood = plankMat.clone();
  deckWood.vertexColors = false;
  deckWood.color.setHex(0xedcdbe);
  deckWood.map = textures.woodPlank.clone();
  deckWood.map.repeat.set(1, 1);
  deckWood.bumpMap = deckWood.map;
  const L = LOFT_HEIGHT,
    F = LOFT_FRONT;
  const loftWidth = HW - LOFT_LEFT;
  const loftRightPost = HW - 0.167;
  const loftRailRight = HW - 0.179;
  const loftRailSpan = loftRailRight - 1.74;
  const deck = timber(
    root,
    deckWood,
    (HW + LOFT_LEFT) / 2,
    L - 0.106,
    (F - HD) / 2,
    loftWidth,
    0.212,
    F + HD,
    0.027,
  );
  walkSurfaces.push(deck);
  timber(trim, oak, (HW + LOFT_LEFT) / 2 - 0.015, L - 0.184, F, loftWidth + 0.01, 0.296, 0.187, 0.021);
  for (const x of [1.74, loftRightPost]) {
    timber(trim, oak, x, L / 2, F - 0.033, 0.264, L, 0.25, 0.023);
    timber(trim, oak, x, 0.102, F - 0.033, 0.324, 0.204, 0.3, 0.018);
    timber(trim, oak, x + (x < 2 ? 0.46 : -0.46), 1.315, F - 0.083, 0.165, 1.187, 0.173).rotation.z =
      x < 2 ? -0.815 : 0.815;
  }
  function post(x: number, y: number, z: number, h: number, thick = 0.141) {
    timber(trim, oak, x, y + h / 2, z, thick, h, thick, 0.016);
    timber(trim, honey, x, y + h, z, thick * 1.26, 0.063, thick * 1.26, 0.019);
  }
  for (const x of [1.74, loftRailRight]) post(x, L, F, 0.847, 0.187);
  const railSpindles = 14;
  for (let i = 1; i < railSpindles; i++)
    timber(trim, oak, 1.74 + (i * loftRailSpan) / railSpindles, L + 0.393, F, 0.096, 0.765, 0.096, 0.013);
  timber(trim, honey, (1.74 + loftRailRight) / 2, L + 0.775, F, loftRailSpan + 0.073, 0.115, 0.185, 0.023);
  const sideRailBack = F - 2.109;
  post(1.74, L, sideRailBack, 0.846, 0.165);
  timber(trim, honey, 1.74, L + 0.775, (F + sideRailBack) / 2, 0.165, 0.115, 2.11, 0.024);
  for (let j = 1; j <= 4; j++) timber(trim, oak, 1.74, L + 0.393, F - j * 0.421, 0.106, 0.765, 0.106);
  for (let j = 0; j < 6; j++) {
    const h = (L * (j + 1)) / 6,
      front = -1.99 - j * 0.45,
      back = j === 5 ? -(HD - 0.012) : front - 0.45;
    walkSurfaces.push(
      timber(root, oak, 0.85, (h - 0.071) / 2, (front + back) / 2, 1.648, h - 0.071, front - back),
    );
    walkSurfaces.push(
      timber(
        root,
        honey,
        0.85,
        h - 0.05,
        (front + back) / 2 + 0.024,
        1.686,
        0.1,
        front - back + 0.056,
        0.024,
      ),
    );
    post(0.074, h, front + 0.025, 0.751, j === 0 || j === 5 ? 0.17 : 0.098);
  }
  post(0.074, 0, -1.85, 0.93, 0.192);
  timber(trim, honey, 0.074, 1.758, -3.075, 0.19, 0.141, 3.081, 0.027).rotation.x = Math.atan2(L, 2.7);
  timber(trim, honey, 0.074, 2.672, -4.813, 0.169, 0.123, 1.133, 0.02);
  // 顶框只作剖面示意，避免把不存在的屋顶阴影重复投到窗光和床上。
  const edging = new THREE.Group();
  for (const child of [...trim.children]) if (child.position.y > 3.8) edging.add(child);
  root.add(edging);
  batchSolids(edging);
  edging.children.forEach((o) => (o.castShadow = false));
  batchSolids(trim);
  // 纹理梁单独合批
  const beams = trim.children.filter(
    (o) => o instanceof THREE.Mesh && o.material === beamMat,
  ) as THREE.Mesh[];
  const boards = beams.map((mesh) => {
    mesh.updateMatrix();
    mesh.removeFromParent();
    return mesh.geometry.applyMatrix4(mesh.matrix);
  });
  addMesh(trim, mergeGeometries(boards), beamMat, 0, 0, 0);
  boards.forEach((g) => g.dispose());

  // 右墙四扇木格窗与有景深的树冠色块
  const winZ = 1.55;
  const winFrame = timber(root, oak, HW - 0.063, 2.878, winZ, 0.23, 3.164, 3.992, 0.034);
  winFrame.castShadow = false;
  const winPane = addMesh(
    root,
    new THREE.BoxGeometry(0.08, 2.875, 3.673),
    stdMat('#faffed', 0.75, { emissive: 0xffffff }),
    HW - 0.187,
    2.871,
    winZ,
  );
  winPane.castShadow = false;
  // 玻璃后方的树冠与远景
  const outside = document.createElement('canvas');
  outside.width = outside.height = 256;
  const view = outside.getContext('2d')!;
  const azure = view.createLinearGradient(0, 0, 0, 256);
  azure.addColorStop(0, '#71c9ff');
  azure.addColorStop(0.63, '#fdf6ce');
  view.fillStyle = azure;
  view.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 27; i++) {
    view.fillStyle = ['#72b06a', '#8fc659', '#cae875'][i % 3];
    view.beginPath();
    view.arc((i * 107) % 256, 171 + Math.sin(i * 1.7) * 36, 36 + i * 0.4, 0, 2 * Math.PI);
    view.fill();
  }
  for (let i = 0; i < 320; i++) {
    view.fillStyle = ['#faffba88', '#94de6388', '#559b5b66', '#fffdab66'][i % 4];
    view.beginPath();
    view.ellipse(
      (i * 79) % 256,
      118 + ((i * 57) % 139) + Math.sin(i) * 26,
      3 + (i % 9),
      4,
      i,
      0,
      Math.PI * 2,
    );
    view.fill();
  }
  const scenery = new THREE.CanvasTexture(outside);
  scenery.colorSpace = THREE.SRGBColorSpace;
  winPane.material.map = scenery;
  winPane.material.emissiveMap = scenery;
  winPane.material.emissive.setHex(0xffffff);
  const windowTrim = new THREE.Group();
  root.add(windowTrim);
  for (const dz of [-1.874, 0, 1.874])
    timber(windowTrim, oak, HW - 0.266, 2.872, winZ + dz, 0.178, 2.987, dz ? 0.16 : 0.085, 0.014);
  for (const dy of [-1.47, 0, 1.47])
    timber(windowTrim, oak, HW - 0.26, 2.872 + dy, winZ, 0.178, dy ? 0.15 : 0.078, 3.98, 0.014);
  timber(windowTrim, honey, HW - 0.34, 1.341, winZ, 0.64, 0.154, 4.19, 0.022);
  batchSolids(windowTrim);
  windowTrim.children.forEach((o) => (o.castShadow = false));
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 256;
  const light = glowCanvas.getContext('2d')!;
  light.shadowColor = '#fff1c9';
  light.shadowBlur = 10;
  light.fillStyle = '#ffedb9';
  for (const x of [14, 132]) for (const y of [16, 132]) light.fillRect(x, y, 110, 108);
  const sunPatchMat = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(glowCanvas),
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
  });
  const sunlight = addMesh(root, new THREE.PlaneGeometry(4.73, 3.39), sunPatchMat, HW - 3.473, 0.018, winZ + 0.555);
  sunlight.rotation.order = 'YXZ';
  sunlight.rotation.set(-Math.PI / 2, 0.223, 0);
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new THREE.Float32BufferAttribute(new Float32Array(20 * 3), 3);
  dustGeo.setAttribute('position', dustPos);
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      size: 0.091,
      color: 0xffed97,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  dust.frustumCulled = false;
  root.add(dust);

  // ==========================================================================
  // 5. 8×5 网格编辑参考线 & 拖拽红绿碰撞预览块 & 家具层
  // ==========================================================================
  const gridHelperGroup = new THREE.Group();
  gridHelperGroup.visible = false;
  root.add(gridHelperGroup);

  const lineMat = new THREE.LineBasicMaterial({
    color: '#FFF4D4',
    transparent: true,
    opacity: 0.87,
    depthWrite: false,
  });
  const blockedMat = new THREE.MeshBasicMaterial({
    map: textures.woodBeam,
    transparent: true,
    opacity: 0.61,
    color: 0x8f6541,
    depthWrite: false,
  });
  for (const [x, y] of BLOCKED_FLOOR_CELLS) {
    const tile = addMesh(
      gridHelperGroup,
      new THREE.PlaneGeometry(GRID_CELL_W - 0.056, GRID_CELL_D - 0.056),
      blockedMat,
      GRID_ORIGIN_X + (x + 0.5) * GRID_CELL_W,
      0.033,
      GRID_ORIGIN_Z + (y + 0.5) * GRID_CELL_D,
    );
    tile.rotation.x = -Math.PI / 2;
  }
  const gridPoints: THREE.Vector3[] = [];
  function lines(col: number, row: number, w: number, d: number, height: number) {
    const x = GRID_ORIGIN_X + col * GRID_CELL_W,
      z = GRID_ORIGIN_Z + row * GRID_CELL_D;
    for (let i = 0; i <= w; i++)
      gridPoints.push(
        new THREE.Vector3(x + i * GRID_CELL_W, height, z),
        new THREE.Vector3(x + i * GRID_CELL_W, height, z + d * GRID_CELL_D),
      );
    for (let j = 0; j <= d; j++)
      gridPoints.push(
        new THREE.Vector3(x, height, z + j * GRID_CELL_D),
        new THREE.Vector3(x + w * GRID_CELL_W, height, z + j * GRID_CELL_D),
      );
  }
  lines(0, 0, LOFT_COLUMN - 1, LOFT_ROWS, 0.034);
  lines(0, LOFT_ROWS, ROOM_GRID_COLS, ROOM_GRID_ROWS - LOFT_ROWS, 0.034);
  lines(LOFT_COLUMN, 0, ROOM_GRID_COLS - LOFT_COLUMN, LOFT_ROWS, LOFT_HEIGHT + 0.08);
  const gridLines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(gridPoints), lineMat);
  gridHelperGroup.add(gridLines);
  gridLines.renderOrder = 13;

  const dragPreviewMat = new THREE.MeshBasicMaterial({
    color: '#4ADE80',
    transparent: true,
    opacity: 0.65,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const dragPreviewMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), dragPreviewMat);
  dragPreviewMesh.rotation.x = -Math.PI / 2;
  dragPreviewMesh.position.y = 0.04;
  dragPreviewMesh.visible = false;
  dragPreviewMesh.renderOrder = 12;
  root.add(dragPreviewMesh);

  const furnitureGroup = new THREE.Group();
  root.add(furnitureGroup);

  let milestone = false;
  let lastDishes: Record<string, number> | undefined;
  let lastArtwork: string | null | undefined;
  const syncTableDishes = (cookedDishes?: Record<string, number>) => {
    lastDishes = cookedDishes;
    for (const mesh of furnitureMeshes) {
      mesh.syncDishes?.(cookedDishes);
    }
  };
  const syncEaselArtwork = (dataUrl?: string | null) => {
    lastArtwork = dataUrl ?? null;
    for (const mesh of furnitureMeshes) {
      mesh.syncArtwork?.(lastArtwork);
    }
  };
  const syncFurniture = (layout: PlacedFurniture[], selectedId: string | null) => {
    milestone = evaluateRoomSets(layout, FURNITURE_SETS).some((p) => p.activeEffectKeys.length > 0);
    const previous = new Map(furnitureMeshes.map((o) => [o.userData.instanceId, o]));
    furnitureMeshes.length = 0;

    layout.forEach((placed) => {
      const item = CATALOG_MAP.get(placed.itemId);
      if (!item) return;

      const selected = placed.instanceId === selectedId;
      const old = previous.get(placed.instanceId);
      const reuse = old && old.userData.itemId === item.id;
      const mesh = reuse ? old : buildSweetFurniture(item, lightweight);
      mesh.ring.visible = selected;
      if (reuse) previous.delete(placed.instanceId);
      const rot = item.layer === 'wall_back' ? 0 : normalizeRotation(placed.rotation);
      const { gridW: effW, gridH: effH } = getRotatedFootprint(item, rot);
      const cx = GRID_ORIGIN_X + (placed.x + effW / 2) * GRID_CELL_W;
      const yaw = -(rot * Math.PI) / 2;
      mesh.rotation.set(0, yaw, 0);
      mesh.scale.set(rot === 0 && placed.flipped ? -1 : 1, 1, 1);
      mesh.userData.rotation = rot;
      if (placed.layer === 'wall_back') {
        const aboveLoft = placed.x >= LOFT_COLUMN;
        mesh.position.set(cx, aboveLoft ? 4.28 : 3.55, -HD + (aboveLoft ? 0.09 : 0.14));
        // 阁楼后墙和高柜之间只有一小段空隙。
        if (aboveLoft) mesh.scale.z = 0.38;
      } else {
        const cz = GRID_ORIGIN_Z + (placed.y + effH / 2) * GRID_CELL_D;
        mesh.position.set(cx, isLoftCell(placed.x, placed.y) ? LOFT_HEIGHT : 0, cz);
        if (item.layer === 'floor') {
          const box = mesh.userData.bounds as THREE.Box3;
          const rotBox = box.clone().applyMatrix4(
            new THREE.Matrix4().compose(
              new THREE.Vector3(),
              new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw),
              mesh.scale.clone(),
            ),
          );
          const loft = mesh.position.y === LOFT_HEIGHT;
          const spanX = rotBox.max.x - rotBox.min.x;
          // 楼梯出口就在阁楼第一列。在原有占格内靠右收窄外形，给两行家具都留出侧边通道。
          if (loft && placed.x === LOFT_COLUMN) {
            const aisle = 0.65;
            const width = effW * GRID_CELL_W - aisle - 0.046;
            const fit = Math.min(1, width / Math.max(0.01, spanX));
            if (rot % 2 === 1) mesh.scale.z *= fit;
            else mesh.scale.x *= fit;
            mesh.position.x = LOFT_LEFT + aisle - rotBox.min.x * fit;
          }
          if (placed.y === 0) mesh.position.z = GRID_ORIGIN_Z - rotBox.min.z + 0.052;
          const frontRow = placed.y + effH === (loft ? LOFT_ROWS : ROOM_GRID_ROWS);
          if (frontRow && effH === 1 && rot === 0) {
            // 最前一排同样需要给角色留出脚下空间，尤其是阁楼栏杆前。
            const kind = item.interactionKind;
            if (kind === 'sit' || kind === 'music' || kind === 'cook' || kind === 'vanity') {
              mesh.scale.z = (kind === 'sit' ? 0.64 : kind === 'cook' ? 0.733 : 0.827) + (loft ? 0 : 0.076);
              mesh.position.z = GRID_ORIGIN_Z + placed.y * GRID_CELL_D - box.min.z * mesh.scale.z + 0.026;
            }
          }
          if (placed.x === 0) mesh.position.x = GRID_ORIGIN_X - rotBox.min.x;
          if (placed.x + effW === ROOM_GRID_COLS) {
            const sill = !loft && box.max.y > 1.26 && mesh.position.z + rotBox.min.z < winZ + 2.1;
            const inset = sill ? 0.48 : 0.052;
            const fit = Math.min(1, (effW * GRID_CELL_W - inset - 0.04) / Math.max(0.01, spanX));
            if (rot % 2 === 1) mesh.scale.z *= fit;
            else mesh.scale.x *= fit;
            mesh.position.x = -GRID_ORIGIN_X - inset - rotBox.max.x * fit;
          }
        }
      }
      if (!reuse) {
        mesh.traverse((child) => {
          child.userData = {
            ...child.userData,
            action: 'furniture',
            instanceId: placed.instanceId,
            itemId: item.id,
          };
        });
        furnitureGroup.add(mesh);
      }
      mesh.syncDishes?.(lastDishes);
      mesh.syncArtwork?.(lastArtwork);
      furnitureMeshes.push(mesh);
    });
    previous.forEach(disposeTree);
  };

  const setDragPreview: InteriorRoom3D['setDragPreview'] = (preview) => {
    if (!preview) {
      dragPreviewMesh.visible = false;
      return;
    }
    dragPreviewMesh.visible = true;
    dragPreviewMat.color.set(preview.blocked ? '#FB7185' : '#4ADE80');
    const pw = preview.gridW * GRID_CELL_W;
    const pd = preview.layer === 'wall_back' ? 0.5 : preview.gridH * GRID_CELL_D;
    dragPreviewMesh.scale.set(pw, pd, 1);
    const cx = GRID_ORIGIN_X + (preview.x + preview.gridW / 2) * GRID_CELL_W;
    if (preview.layer === 'wall_back') {
      dragPreviewMesh.rotation.x = 0;
      dragPreviewMesh.position.set(cx, preview.x >= LOFT_COLUMN ? 4.28 : 3.55, -ROOM_D / 2 + 0.25);
    } else {
      dragPreviewMesh.rotation.x = -Math.PI / 2;
      const cz = GRID_ORIGIN_Z + (preview.y + preview.gridH / 2) * GRID_CELL_D;
      dragPreviewMesh.position.set(cx, (isLoftCell(preview.x, preview.y) ? LOFT_HEIGHT : 0) + 0.082, cz);
    }
  };

  const worldToGrid = (layer: FurnitureLayer, worldX: number, worldZ: number) => {
    const gx = Math.floor((worldX - GRID_ORIGIN_X) / GRID_CELL_W);
    const gy = layer === 'wall_back' ? 0 : Math.floor((worldZ - GRID_ORIGIN_Z) / GRID_CELL_D);
    return { x: gx, y: gy };
  };

  return {
    root,
    floorPlane,
    walkSurfaces,
    interactiveMeshes,
    furnitureMeshes,
    syncFurniture,
    syncTableDishes,
    syncEaselArtwork,
    setGridVisible: (v) => {
      gridHelperGroup.visible = v;
    },
    setDragPreview,
    worldToGrid,
    update: (time, dusk) => {
      for (const mesh of furnitureMeshes) mesh.update(time, dusk);
      sunPatchMat.opacity = (0.226 + Math.sin(time * 0.8) * 0.035) * (1 - dusk);
      winPane.material.emissiveIntensity = 0.97 - dusk * 0.69;
      wallLamp.material.emissiveIntensity = 1 + dusk * 2;
      lamplight.intensity = 3.5 + dusk * 7;

      dust.material.size = milestone ? 0.066 : 0.047;
      dust.material.opacity = milestone ? 0.91 : 0.72;
      {
        for (let j = 0; j < dustPos.count; j++) {
          dustPos.setXYZ(
            j,
            (j < 15 ? 5.2 + Math.sin(j * 14.2) * 2.4 : Math.sin(j * 14.2) * 6.2) + 0.17 * Math.sin(time + j),
            (j * 2.19 + time * 0.315) % 4.4,
            j < 15 ? winZ + Math.cos(j * 4.13) * 1.6 : Math.cos(j * 4.13) * 4.0,
          );
        }
        dustPos.needsUpdate = true;
      }
    },
  };
}
