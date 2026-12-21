/**
 * 暖阳童话庄园 · 默认现实奖励模板（亲子愿望屋 · 荣誉星星兑换）
 * 严格遵循 src/types/game.ts 中 RealRewardItem 契约，家长后续可自由增删改。
 * 荣誉星星仅通过真实打卡任务、连签里程碑与后续知识互动获得，防止虚拟金币通胀导致过快兑现。
 */
import type { RealRewardItem } from '../types/game';

/** 统一读取现实奖励所需荣誉星星数（兼容旧存档） */
export function getRewardStarCost(reward: Pick<RealRewardItem, 'starsCost' | 'coinsCost'>): number {
  return Math.max(1, Math.floor(reward.starsCost ?? reward.coinsCost));
}

export const DEFAULT_REAL_REWARDS: RealRewardItem[] = [
  {
    id: 'reward_read_book',
    title: '共读绘本',
    voiceText: '用 5 颗荣誉星星，换一次和爸爸妈妈一起读绘本的甜蜜时光吧！',
    icon: '📖',
    coinsCost: 5,
    starsCost: 5,
    limitPeriod: 'none',
    limitCount: 0,
    enabled: true,
    isBuiltIn: true,
    sortOrder: 1,
  },
  {
    id: 'reward_cartoon_en',
    title: '看英文动画片10分钟',
    voiceText: '用 10 颗荣誉星星，换 10 分钟好看的英文动画片哦！',
    icon: '📺',
    coinsCost: 10,
    starsCost: 10,
    limitPeriod: 'daily',
    limitCount: 1,
    enabled: true,
    isBuiltIn: true,
    sortOrder: 2,
  },
  {
    id: 'reward_cartoon_free',
    title: '自由看喜欢的动画片20分钟',
    voiceText: '用 15 颗荣誉星星，换 20 分钟自己最喜欢的动画片，每天可以换一次哦！',
    icon: '🎬',
    coinsCost: 15,
    starsCost: 15,
    limitPeriod: 'daily',
    limitCount: 1,
    enabled: true,
    isBuiltIn: true,
    sortOrder: 3,
  },
  {
    id: 'reward_sticker',
    title: '选一件小贴纸或小发卡',
    voiceText: '用 18 颗荣誉星星，挑选一件亮晶晶的小贴纸或小发卡，每周可以换一次哦！',
    icon: '🎀',
    coinsCost: 18,
    starsCost: 18,
    limitPeriod: 'weekly',
    limitCount: 1,
    enabled: true,
    isBuiltIn: true,
    sortOrder: 4,
  },
  {
    id: 'reward_snack',
    title: '买一个喜欢的小零食',
    voiceText: '用 20 颗荣誉星星，换一个香香甜甜的小零食，每周可以换两次哦！',
    icon: '🍓',
    coinsCost: 20,
    starsCost: 20,
    limitPeriod: 'weekly',
    limitCount: 2,
    enabled: true,
    isBuiltIn: true,
    sortOrder: 5,
  },
  {
    id: 'reward_park',
    title: '周末去公园玩一次',
    voiceText: '用 30 颗荣誉星星，换一次周末去公园撒欢玩耍的机会，每周可以换一次哦！',
    icon: '🎡',
    coinsCost: 30,
    starsCost: 30,
    limitPeriod: 'weekly',
    limitCount: 1,
    enabled: true,
    isBuiltIn: true,
    sortOrder: 6,
  },
];
