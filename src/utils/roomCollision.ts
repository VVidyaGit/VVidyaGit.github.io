/**
 * ============================================================================
 * 暖阳童话庄园 · 室内三面墙盒屋网格碰撞、排序与套装判定引擎（纯函数）
 * ============================================================================
 * 规则：
 * 1. `rug` 层仅与 `rug` 层碰撞（允许 `floor` 家具叠放在地毯上）；
 * 2. `floor` 层仅与 `floor` 层碰撞；
 * 3. `wall_back` 层固定 y=0，仅与 `wall_back` 层按 x 区间碰撞。
 * ============================================================================
 */
import {
  ROOM_GRID_COLS,
  ROOM_GRID_ROWS,
  type FurnitureItem,
  type FurnitureLayer,
  type FurnitureSetDef,
  type PlacedFurniture,
} from '../types/game';

// 楼梯和门阶占用地面。墙饰独立，地毯和家具都需要完整的连续支撑面。
export const BLOCKED_FLOOR_CELLS = [
  [0, 1],
  [0, 2],
  [4, 0],
  [4, 1],
] as const;
export const LOFT_COLUMN = 5;
export const LOFT_ROWS = 2;
export const isLoftCell = (x: number, y: number) =>
  x >= LOFT_COLUMN && x < ROOM_GRID_COLS && y >= 0 && y < LOFT_ROWS;

export function crossesFloors(x: number, y: number, w: number, h: number) {
  const overlaps = x + w > LOFT_COLUMN && y < LOFT_ROWS;
  return overlaps && (x < LOFT_COLUMN || y + h > LOFT_ROWS);
}
export function crossesBuilding(item: FurnitureItem, x: number, y: number) {
  if (item.layer === 'wall_back') return false;
  return (
    crossesFloors(x, y, item.gridW, item.gridH) ||
    BLOCKED_FLOOR_CELLS.some(([cx, cy]) => cx >= x && cx < x + item.gridW && cy >= y && cy < y + item.gridH)
  );
}

export interface GridPlacementCandidate {
  instanceId?: string;
  item: FurnitureItem;
  x: number;
  y: number;
}

export function getLayerMaxRows(layer: FurnitureLayer): number {
  return layer === 'wall_back' ? 1 : ROOM_GRID_ROWS;
}

/** 校验家具是否完整落在有效网格内 */
export function isWithinRoomBounds(
  layer: FurnitureLayer,
  x: number,
  y: number,
  gridW: number,
  gridH: number,
): boolean {
  const maxRows = getLayerMaxRows(layer);
  const effH = layer === 'wall_back' ? 1 : gridH;
  if (!Number.isInteger(x) || !Number.isInteger(y)) return false;
  return x >= 0 && y >= 0 && x + gridW <= ROOM_GRID_COLS && y + effH <= maxRows;
}

/** 同层 AABB 矩形碰撞检测 */
export function hasGridCollision(
  candidate: GridPlacementCandidate,
  placedList: PlacedFurniture[],
  catalogMap: ReadonlyMap<string, FurnitureItem>,
): boolean {
  const { item, x, y, instanceId } = candidate;
  const effH = item.layer === 'wall_back' ? 1 : item.gridH;
  if (!isWithinRoomBounds(item.layer, x, y, item.gridW, effH)) {
    return true;
  }

  if (crossesBuilding(item, x, y)) return true;
  for (const existing of placedList) {
    if (instanceId && existing.instanceId === instanceId) continue;
    if (existing.layer !== item.layer) continue;

    const existingItem = catalogMap.get(existing.itemId);
    if (!existingItem) continue;
    const exH = existing.layer === 'wall_back' ? 1 : existingItem.gridH;

    const overlapX = x < existing.x + existingItem.gridW && x + item.gridW > existing.x;
    const overlapY = y < existing.y + exH && y + effH > existing.y;
    if (overlapX && overlapY) {
      return true;
    }
  }
  return false;
}

/** 自动为新摆放家具寻找第一个无碰撞空位（找不到返回 null） */
export function findFirstFreeSlot(
  item: FurnitureItem,
  placedList: PlacedFurniture[],
  catalogMap: ReadonlyMap<string, FurnitureItem>,
): { x: number; y: number } | null {
  const maxRows = getLayerMaxRows(item.layer);
  const effH = item.layer === 'wall_back' ? 1 : item.gridH;
  for (let y = 0; y <= maxRows - effH; y += 1) {
    for (let x = 0; x <= ROOM_GRID_COLS - item.gridW; x += 1) {
      if (!hasGridCollision({ item, x, y }, placedList, catalogMap)) {
        return { x, y };
      }
    }
  }
  return null;
}

/** 计算家具在 2.5D 房间中的视觉渲染 Z-Index（地毯底层 < 后墙 < 地面按底边 y 从后往前） */
export function getFurnitureZIndex(placed: PlacedFurniture, item: FurnitureItem): number {
  if (placed.layer === 'wall_back') return 10;
  if (placed.layer === 'rug') return 20 + placed.y;
  // floor 层按占据的底边行号排序，靠前的家具自然遮挡靠后的家具
  return 40 + (placed.y + item.gridH) * 10 + placed.x;
}

export interface RoomSetProgress {
  setDef: FurnitureSetDef;
  placedUniqueCount: number;
  totalCount: number;
  activeEffectKeys: string[];
  unlockedMilestoneKeys: string[];
}

/** 统计每个主题套装在当前房间中的达成进度与已激活特效 */
export function evaluateRoomSets(placedList: PlacedFurniture[], sets: FurnitureSetDef[]): RoomSetProgress[] {
  const placedItemIds = new Set(placedList.map((p) => p.itemId));
  return sets.map((setDef) => {
    const placedUniqueCount = setDef.itemIds.filter((id) => placedItemIds.has(id)).length;
    const activeEffectKeys: string[] = [];
    const unlockedMilestoneKeys: string[] = [];

    for (const m of setDef.milestones) {
      if (placedUniqueCount >= m.requiredCount) {
        activeEffectKeys.push(m.effectKey);
        unlockedMilestoneKeys.push(`${setDef.id}_${m.requiredCount}`);
      }
    }

    return {
      setDef,
      placedUniqueCount,
      totalCount: setDef.itemIds.length,
      activeEffectKeys,
      unlockedMilestoneKeys,
    };
  });
}
