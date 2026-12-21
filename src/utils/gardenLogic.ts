/**
 * ============================================================================
 * 暖阳童话庄园 · 农场离线成长与宠物温和状态衰减计算器（纯函数）
 * ============================================================================
 */
import type {
  CropDef,
  CropGrowthStage,
  GardenPlotState,
  OwnedPet,
} from '../types/game';

export interface PlotGrowthSnapshot {
  stage: CropGrowthStage;
  progress: number; // 0 ~ 1
  remainingMinutes: number;
  isRipe: boolean;
}

/** 按本地时间戳 + 浇水加速分钟数计算当前地块成长阶段 */
export function computePlotGrowth(
  plot: GardenPlotState,
  crop: CropDef | undefined,
  nowMs: number = Date.now(),
): PlotGrowthSnapshot {
  if (!plot.cropId || !plot.plantedAt || !crop) {
    return { stage: 0, progress: 0, remainingMinutes: 0, isRipe: false };
  }

  const elapsedMinutes = Math.max(0, (nowMs - plot.plantedAt) / 60000) + plot.boostedMinutes;
  const total = Math.max(1, crop.growMinutes);
  const progress = Math.min(1, elapsedMinutes / total);
  const remainingMinutes = Math.max(0, Math.ceil(total - elapsedMinutes));

  let stage: CropGrowthStage = 0;
  if (progress >= 1) stage = 3;
  else if (progress >= 0.65) stage = 2;
  else if (progress >= 0.25) stage = 1;
  else stage = 0;

  return {
    stage,
    progress,
    remainingMinutes,
    isRipe: stage === 3,
  };
}

/**
 * 温和计算宠物离线状态自然下降（面向 4~6 岁儿童：绝不死亡，最低保留 15 撒娇值）
 * 约每小时饱食度 -3、清洁度 -2（离开一天也不会归零吓到孩子）。
 */
export function applyGentlePetDecay(pet: OwnedPet, nowMs: number = Date.now()): OwnedPet {
  const elapsedHours = Math.max(0, (nowMs - pet.lastUpdatedAt) / 3600000);
  if (elapsedHours < 0.25) return pet;

  const hungerLoss = Math.floor(elapsedHours * 3);
  const cleanLoss = Math.floor(elapsedHours * 2);
  if (hungerLoss === 0 && cleanLoss === 0) return pet;

  return {
    ...pet,
    hunger: Math.max(15, pet.hunger - hungerLoss),
    cleanliness: Math.max(15, pet.cleanliness - cleanLoss),
    lastUpdatedAt: nowMs,
  };
}

/** 按亲密度经验值计算亲密等级（1~10 级，每 100 亲密度升 1 级） */
export function computeIntimacyLevel(intimacy: number): number {
  return Math.min(10, Math.max(1, Math.floor(intimacy / 100) + 1));
}
