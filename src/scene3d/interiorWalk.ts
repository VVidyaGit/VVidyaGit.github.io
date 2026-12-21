import * as THREE from 'three';
import { LOFT_COLUMN, LOFT_ROWS } from '../utils/roomCollision';

export const GRID_ORIGIN_X = -8.5,
  GRID_ORIGIN_Z = -5.28;
export const GRID_CELL_W = 1.7,
  GRID_CELL_D = 1.76;
export const LOFT_HEIGHT = 1.95;
export const LOFT_LEFT = GRID_ORIGIN_X + LOFT_COLUMN * GRID_CELL_W;
export const LOFT_FRONT = GRID_ORIGIN_Z + LOFT_ROWS * GRID_CELL_D;
const clamp = THREE.MathUtils.clamp;

export function getInteriorWalkHeight(x: number, z: number) {
  if (x >= 1.65 && x <= 8.3 && z >= -5.08 && z <= -1.98) return LOFT_HEIGHT;
  if (x >= 0.05 && x < 1.65 && z >= -5.08 && z < -1.78) return LOFT_HEIGHT * clamp((-1.78 - z) / 2.7, 0, 1);
  return 0;
}

// 连通的凸区域，只在梯脚和顶端平台相接。留出身体与栏杆之间的余量。
const left = 0,
  floor = 1,
  stairs = 2,
  landing = 3,
  deck = 4;
function zone(x: number, z: number) {
  if (z >= -1.38) return floor;
  if (x < 0) return left;
  if (z <= -4.48) return landing;
  return x < LOFT_LEFT ? stairs : deck;
}
export function canWalkInside(x: number, z: number) {
  if (z < -5.01 || z > 4.96 || x < -8.14 || x > 8.18) return false;
  if (x < -6.86 && z > -3.2 && z < 0.38) return false;
  return (
    z >= -1.38 ||
    x <= -0.32 ||
    (x >= 0.36 && x <= 1.34) ||
    (x >= 0.36 && z <= -4.48) ||
    (x >= 2.04 && z <= -2.2)
  );
}
function point(x: number, z: number) {
  return new THREE.Vector3(x, getInteriorWalkHeight(x, z), z);
}
export function walkTarget(hit: THREE.Vector3, surface: THREE.Object3D, ground: THREE.Object3D) {
  const { x, z } = hit;
  if (surface !== ground) {
    if (x >= LOFT_LEFT) return point(clamp(x, 2.14, 8.14), clamp(z, -4.94, -2.26));
    return point(0.85, clamp(z, -4.68, -1.78));
  }
  return point(clamp(x, -6.82, 8.12), clamp(z, x < -0.32 ? -4.94 : -1.36, 4.88));
}

// 人和宠物使用相同的有序通道。途中特别是半梯处反向时，从所在段开始。
export function interiorPath(from: THREE.Vector3, to: THREE.Vector3) {
  const a = zone(from.x, from.z),
    b = zone(to.x, to.z);
  const portals = [
    [-1, -1.38],
    [0.85, -1.38],
    [0.85, -4.48],
    [2.32, -4.48],
  ];
  const result: THREE.Vector3[] = [];
  const dir = a < b ? 1 : -1;
  for (let i = a; i !== b; i += dir) {
    const [x, z] = portals[Math.min(i, i + dir)];
    if (Math.hypot(x - from.x, z - from.z) > 0.001) result.push(point(x, z));
  }
  result.push(to.clone());
  return result;
}
