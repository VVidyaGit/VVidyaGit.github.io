/**
 * 暖阳童话庄园 · 5 种作物成长参数与 3x3 九宫格菜地初始状态
 * 严格遵循 src/types/game.ts 中 CropDef / GardenPlotState 契约。
 * 前 4 块菜地默认解锁（0~3），后 5 块按 60 / 100 / 150 / 220 / 300 币递增解锁。
 */
import type { CropDef, GardenPlotState } from '../types/game';
import { GARDEN_PLOT_COUNT } from '../types/game';

export const CROP_CATALOG: CropDef[] = [
  {
    id: 'strawberry',
    name: '草莓',
    voiceText: '红彤彤的小草莓，15 分钟就成熟啦，橘猫团团最爱吃！',
    seedPrice: 5,
    sellPrice: 12,
    petHungerBonus: 8,
    petIntimacyBonus: 6,
    growMinutes: 15,
    waterSkipMinutes: 5,
    icon: '🍓',
    stageIcons: ['🌱', '🌿', '🌼', '🍓'],
  },
  {
    id: 'carrot',
    name: '胡萝卜',
    voiceText: '脆生生的胡萝卜，20 分钟就能拔出来，白兔雪球最喜欢！',
    seedPrice: 6,
    sellPrice: 15,
    petHungerBonus: 10,
    petIntimacyBonus: 6,
    growMinutes: 20,
    waterSkipMinutes: 7,
    icon: '🥕',
    stageIcons: ['🌱', '🌿', '🥬', '🥕'],
  },
  {
    id: 'sunflower',
    name: '向日葵',
    voiceText: '金灿灿的向日葵，30 分钟开出大花盘，像小太阳一样温暖！',
    seedPrice: 9,
    sellPrice: 22,
    petHungerBonus: 12,
    petIntimacyBonus: 8,
    growMinutes: 30,
    waterSkipMinutes: 10,
    icon: '🌻',
    stageIcons: ['🌱', '🌿', '🌼', '🌻'],
  },
  {
    id: 'pumpkin',
    name: '大南瓜',
    voiceText: '圆滚滚的大南瓜，45 分钟慢慢长大，小恐龙咕噜最爱它！',
    seedPrice: 12,
    sellPrice: 30,
    petHungerBonus: 16,
    petIntimacyBonus: 10,
    growMinutes: 45,
    waterSkipMinutes: 15,
    icon: '🎃',
    stageIcons: ['🌱', '🌿', '🌼', '🎃'],
  },
  {
    id: 'blueberry',
    name: '蓝莓',
    voiceText: '蓝莹莹的小蓝莓，60 分钟才成熟，柯基豆豆愿意等它！',
    seedPrice: 18,
    sellPrice: 38,
    petHungerBonus: 18,
    petIntimacyBonus: 12,
    growMinutes: 60,
    waterSkipMinutes: 20,
    icon: '🫐',
    stageIcons: ['🌱', '🌿', '🌸', '🫐'],
  },
];

/** 后 5 块菜地逐块递增的解锁价格（地块 4~8） */
const LOCKED_PLOT_PRICES = [60, 100, 150, 220, 300] as const;

/** 前 4 块默认解锁的地块数量 */
const DEFAULT_UNLOCKED_PLOTS = 4;

/** 9 块菜地初始状态（3x3 九宫格，全部为空地、未种植） */
export const DEFAULT_GARDEN_PLOTS: GardenPlotState[] = Array.from(
  { length: GARDEN_PLOT_COUNT },
  (_, plotIndex): GardenPlotState => {
    const unlocked = plotIndex < DEFAULT_UNLOCKED_PLOTS;
    return {
      plotIndex,
      unlocked,
      unlockPrice: unlocked ? 0 : LOCKED_PLOT_PRICES[plotIndex - DEFAULT_UNLOCKED_PLOTS],
      cropId: null,
      plantedAt: null,
      waterCount: 0,
      lastWateredAt: null,
      boostedMinutes: 0,
    };
  }
);
