type Point = { x: number; y: number; z: number };

export interface ExteriorLandmarkAnchor {
  id: 'windmill_plaza' | 'creek_market' | 'flower_meadow' | 'mailbox_spot' | string;
  label: string;
  position: Point;
  /** 绕 Y 轴的弧度，0 面向 +Z。 */
  facingY: number;
  interactPoint: Point;
}

// Batch 12/13：直接使用加载后的 farm.landmarks，或把 surface.height 传给此工厂。
// 物体和互动点分别贴地，保留两点之间的空地，造景和麦田共用这份定位。
export function exteriorLandmarks(height: (x: number, z: number) => number) {
  function anchor(id: string, label: string, x: number, z: number, facingY = 0): ExteriorLandmarkAnchor {
    const point = (x: number, z: number) => ({ x, y: height(x, z), z });
    return {
      id,
      label,
      position: point(x, z),
      facingY,
      interactPoint: point(x + Math.sin(facingY) * 1.4, z + Math.cos(facingY) * 1.4),
    };
  }
  return {
    windmill_plaza: anchor('windmill_plaza', '风车广场', 9.8, -10.4),
    creek_market: anchor('creek_market', '小溪集市', 14.6, 6),
    flower_meadow: anchor('flower_meadow', '彩虹花坡', -15, 7.4),
    mailbox_spot: anchor('mailbox_spot', '门前信箱', -3.6, 2.6),
  };
}

export type ExteriorLandmarks = ReturnType<typeof exteriorLandmarks>;

export const meadowBounds = { x: 22, z: 18 };
export const bridges = [
  { left: -1, right: 5.4, z: -9.8 },
  { left: 6.8, right: 13.6, z: 12 },
];

// GLB 把建筑、草垛、树等合并成少数大网格。只挡住落地部分，保留檐下和树冠下的通路。
const footprints = [
  [-5.7, 1.7, -6.9, 1.1], // 磨坊
  [-10.5, -8.1, -2.3, 1.6],
  [-7.35, -5.4, -1.2, 0.6],
  [-8.1, -5.4, 0.4, 2.1], // 附屋与果车
  [-0.9, 1.2, 0.8, 1.9],
  [1.1, 3, -6, -1.7], // 木箱、水轮
  [-10.25, -4, 3.8, 9.22], // 菜地绳栏
  [12.95, 16.25, 3.3, 4.9], // 果摊
];
export const mushrooms = [
  { x: -4.6, z: 13.8, size: 0.75 },
  { x: -3, z: 13.35, size: 1.13 },
  { x: -1.38, z: 13.94, size: 0.64 },
];
const trunks = [
  ...mushrooms.map(({ x, z, size }) => [x, z, size * 0.52]),
  [-11, -13, 0.47], // 茶壶
  [6.43, -13.5, 1.8], // 风车塔
  [-6.7, -7.4, 0.54],
  [-4, -7.75, 0.48],
  [-2.2, -7.8, 0.48],
  [12.1, 7.55, 0.66],
  [-9.25, 13.65, 0.5],
  [-18.8, -0.85, 1.73],
  [-14, -1.2, 1.58],
  [-16.4, -5, 1.86], // 草垛
  [8, -5.25, 1.36],
  [10.45, -3.25, 1.63],
  [11.05, 0, 1.32],
  [7.3, 0.35, 0.68],
  [8.35, -0.55, 0.57],
  [9.05, 0.96, 0.69], // 小羊
  [-17, 5.8, 0.48],
  [-13, 5.8, 0.48], // 彩虹门柱
];
export function blockedByScenery(x: number, z: number) {
  const rail = Math.abs(z - 4);
  if (x >= 1.3 && x <= 7.4 && rail > 0.7 && rail < 1.45) return true;
  for (const bridge of bridges) {
    if (x >= bridge.left && x <= bridge.right && Math.abs(Math.abs(z - bridge.z) - 0.96) < 0.28) return true;
  }
  for (const [left, right, back, front] of footprints)
    if (x >= left && x <= right && z >= back && z <= front) return true;
  for (const [cx, cz, r] of trunks) if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return true;
  return false;
}
