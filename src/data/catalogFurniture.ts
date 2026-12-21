/**
 * 暖阳童话庄园 · 统一梦幻女童风「奶油蜜桃甜心屋」16 件可互动过家家家具目录
 * 严格遵循 src/types/game.ts 中 FurnitureItem / FurnitureSetDef 契约。
 * 按 4 大过家家生活角分组（卧室甜梦角 / 过家家小厨房 / 温馨客厅角 / 成长互动角），
 * 告别重复三套风格，让每一件家具种类丰富、点一下就能玩过家家或学知识。
 */
import type { FurnitureItem, FurnitureSetDef } from '../types/game';

/** 旧版三风格 18 件家具的原价映射表（用于 Batch 10A 首次启动自动全额退还金币） */
export const LEGACY_FURNITURE_PRICES: Record<string, number> = {
  fur_sw_bed: 140,
  fur_sw_rug: 70,
  fur_sw_table: 85,
  fur_sw_bookshelf: 80,
  fur_sw_plant: 45,
  fur_sw_clock: 55,
  fur_ss_bed: 160,
  fur_ss_rug: 80,
  fur_ss_table: 95,
  fur_ss_sofa: 100,
  fur_ss_plant: 50,
  fur_ss_wallpiece: 60,
  fur_st_bed: 180,
  fur_st_rug: 90,
  fur_st_table: 110,
  fur_st_telescope: 120,
  fur_st_plant: 55,
  fur_st_wallpiece: 65,
};

/** 新版默认免费赠送给新老玩家的两件起步软装 */
export const STARTER_FURNITURE_IDS = {
  rug: 'fur_sweet_rug',
  plant: 'fur_sweet_plant',
} as const;

export const FURNITURE_CATALOG: FurnitureItem[] = [
  // ==========================================================================
  // 生活角一：卧室甜梦角 sweet_bedroom（4 件）
  // ==========================================================================
  {
    id: 'fur_sweet_bed',
    name: '草莓奶油公主床',
    voiceText: '软绵绵的草莓奶油公主床，摆到二楼阁楼点一下就能盖被子睡香香哦！',
    price: 120,
    layer: 'floor',
    gridW: 2,
    gridH: 2,
    setId: 'sweet_bedroom',
    interactionKind: 'sleep',
    icon: '🛏️',
    assetKey: 'furniture/sweet/bed',
    canFlip: true,
  },
  {
    id: 'fur_sweet_vanity',
    name: '蝴蝶结梦幻梳妆台',
    voiceText: '带亮晶晶小镜子的蝴蝶结梳妆台，点一下照镜子转圈圈换漂亮裙子！',
    price: 85,
    layer: 'floor',
    gridW: 2,
    gridH: 1,
    setId: 'sweet_bedroom',
    interactionKind: 'vanity',
    icon: '🪞',
    assetKey: 'furniture/sweet/vanity',
    canFlip: true,
  },
  {
    id: 'fur_sweet_rug',
    name: '云朵草莓圆毯',
    voiceText: '软乎乎的草莓奶油云朵圆毯，光着小脚丫踩上去像踩在棉花糖上！',
    price: 50,
    layer: 'rug',
    gridW: 3,
    gridH: 2,
    setId: 'sweet_bedroom',
    interactionKind: 'decor',
    icon: '🍓',
    assetKey: 'furniture/sweet/rug',
    canFlip: true,
  },
  {
    id: 'fur_sweet_wallpiece',
    name: '蜜桃蝴蝶结花环',
    voiceText: '挂在后墙的蜜桃蝴蝶结花环，整间小屋都变得香香甜甜啦！',
    price: 45,
    layer: 'wall_back',
    gridW: 1,
    gridH: 1,
    setId: 'sweet_bedroom',
    interactionKind: 'decor',
    icon: '🎀',
    assetKey: 'furniture/sweet/wallpiece',
    canFlip: false,
  },

  // ==========================================================================
  // 生活角二：过家家小厨房 sweet_kitchen（4 件）
  // ==========================================================================
  {
    id: 'fur_sweet_stove',
    name: '奶油迷你小灶台',
    voiceText: '会冒热气的小灶台！点一下就能用菜地果果烤蛋糕、煮热汤玩过家家啦！',
    price: 95,
    layer: 'floor',
    gridW: 2,
    gridH: 1,
    setId: 'sweet_kitchen',
    interactionKind: 'cook',
    icon: '🍳',
    assetKey: 'furniture/sweet/stove',
    canFlip: true,
  },
  {
    id: 'fur_sweet_fridge',
    name: '蜜桃甜心小冰箱',
    voiceText: '圆滚滚的蜜桃双门小冰箱，点一下打开看看存了多少新鲜果果和小甜点！',
    price: 75,
    layer: 'floor',
    gridW: 1,
    gridH: 1,
    setId: 'sweet_kitchen',
    interactionKind: 'fridge',
    icon: '🧊',
    assetKey: 'furniture/sweet/fridge',
    canFlip: true,
  },
  {
    id: 'fur_sweet_table',
    name: '草莓下午茶餐桌',
    voiceText: '粉嫩的蛋糕小圆桌，点一下就能把做好的美食端上来和小宠物一起享用！',
    price: 90,
    layer: 'floor',
    gridW: 2,
    gridH: 2,
    setId: 'sweet_kitchen',
    interactionKind: 'dine',
    icon: '🍽️',
    assetKey: 'furniture/sweet/table',
    canFlip: true,
  },
  {
    id: 'fur_sweet_teastand',
    name: '马卡龙点心茶架',
    voiceText: '三层马卡龙甜点架，点一下就能和好朋友开启梦幻下午茶派对！',
    price: 55,
    layer: 'floor',
    gridW: 1,
    gridH: 1,
    setId: 'sweet_kitchen',
    interactionKind: 'dine',
    icon: '🧁',
    assetKey: 'furniture/sweet/teastand',
    canFlip: true,
  },

  // ==========================================================================
  // 生活角三：温馨客厅角 sweet_living（4 件）
  // ==========================================================================
  {
    id: 'fur_sweet_sofa',
    name: '软萌云朵小沙发',
    voiceText: '软绵绵的云朵小沙发，点一下就能窝上去摇小脚丫和小宠物撒娇！',
    price: 85,
    layer: 'floor',
    gridW: 2,
    gridH: 1,
    setId: 'sweet_living',
    interactionKind: 'sit',
    icon: '🛋️',
    assetKey: 'furniture/sweet/sofa',
    canFlip: true,
  },
  {
    id: 'fur_sweet_horse',
    name: '奶油摇摇小木马',
    voiceText: '童话里的奶油小木马，点一下就能骑上去摇呀摇，开心得笑出声！',
    price: 70,
    layer: 'floor',
    gridW: 1,
    gridH: 2,
    setId: 'sweet_living',
    interactionKind: 'rock',
    icon: '🎠',
    assetKey: 'furniture/sweet/horse',
    canFlip: true,
  },
  {
    id: 'fur_sweet_piano',
    name: '粉桃童话小钢琴',
    voiceText: '叮叮咚咚的小钢琴，点一下就能弹奏清脆好听的小星星旋律！',
    price: 110,
    layer: 'floor',
    gridW: 2,
    gridH: 1,
    setId: 'sweet_living',
    interactionKind: 'music',
    icon: '🎹',
    assetKey: 'furniture/sweet/piano',
    canFlip: true,
  },
  {
    id: 'fur_sweet_plant',
    name: '蜜桃郁金香盆栽',
    voiceText: '香香的粉嫩郁金香盆栽，点一下给它浇浇水，花朵会摇晃冒小星星哦！',
    price: 35,
    layer: 'floor',
    gridW: 1,
    gridH: 1,
    setId: 'sweet_living',
    interactionKind: 'plant',
    icon: '🌷',
    assetKey: 'furniture/sweet/plant',
    canFlip: true,
  },

  // ==========================================================================
  // 生活角四：成长互动角 sweet_study（4 件 · 互动教具预备位）
  // ==========================================================================
  {
    id: 'fur_sweet_bookshelf',
    name: '童话绘本小书架',
    voiceText: '装满图画书的小书架，点一下可以听庄园百科故事和认识新字宝宝！',
    price: 75,
    layer: 'floor',
    gridW: 1,
    gridH: 2,
    setId: 'sweet_study',
    interactionKind: 'bookshelf',
    icon: '📚',
    assetKey: 'furniture/sweet/bookshelf',
    canFlip: true,
  },
  {
    id: 'fur_sweet_clock',
    name: '布谷鸟蜜桃挂钟',
    voiceText: '滴答滴答的布谷鸟挂钟，点一下能听报时、拨指针学认时间哦！',
    price: 50,
    layer: 'wall_back',
    gridW: 1,
    gridH: 1,
    setId: 'sweet_study',
    interactionKind: 'clock',
    icon: '🕰️',
    assetKey: 'furniture/sweet/clock',
    canFlip: false,
  },
  {
    id: 'fur_sweet_easel',
    name: '小小画家涂鸦板',
    voiceText: '可以画画和描红的小画板，以后画好的漂亮作品还能挂在小屋墙上哦！',
    price: 80,
    layer: 'floor',
    gridW: 1,
    gridH: 1,
    setId: 'sweet_study',
    interactionKind: 'easel',
    icon: '🎨',
    assetKey: 'furniture/sweet/easel',
    canFlip: true,
  },
  {
    id: 'fur_sweet_lamp',
    name: '小熊云朵落地灯',
    voiceText: '暖融融的小熊云朵落地灯，傍晚亮起来像守在身边的童话月亮！',
    price: 60,
    layer: 'floor',
    gridW: 1,
    gridH: 1,
    setId: 'sweet_study',
    interactionKind: 'decor',
    icon: '💡',
    assetKey: 'furniture/sweet/lamp',
    canFlip: true,
  },
];

/**
 * 四大过家家生活角收集里程碑（替代旧三套重复主题）
 * 每个生活角摆出 2 件 / 4 件均可触发额外金币惊喜奖励。
 */
export const FURNITURE_SETS: FurnitureSetDef[] = [
  {
    id: 'sweet_bedroom',
    name: '卧室甜梦角',
    voiceText: '粉粉软软的卧室甜梦角，每晚都能在草莓公主床上做好梦！',
    itemIds: ['fur_sweet_bed', 'fur_sweet_vanity', 'fur_sweet_rug', 'fur_sweet_wallpiece'],
    milestones: [
      { requiredCount: 2, bonusCoins: 20, effectKey: 'sweet_bedroom_cozy', title: '甜梦卧室·初见' },
      { requiredCount: 4, bonusCoins: 50, effectKey: 'sweet_bedroom_full', title: '甜梦卧室·梦幻公主房' },
    ],
  },
  {
    id: 'sweet_kitchen',
    name: '过家家小厨房',
    voiceText: '香喷喷的过家家小厨房，自己动手做蛋糕和热汤请小宠物吃！',
    itemIds: ['fur_sweet_stove', 'fur_sweet_fridge', 'fur_sweet_table', 'fur_sweet_teastand'],
    milestones: [
      { requiredCount: 2, bonusCoins: 20, effectKey: 'sweet_kitchen_warm', title: '甜心厨房·开火啦' },
      { requiredCount: 4, bonusCoins: 50, effectKey: 'sweet_kitchen_full', title: '甜心厨房·小小大厨师' },
    ],
  },
  {
    id: 'sweet_living',
    name: '温馨客厅角',
    voiceText: '有云朵沙发、摇摇木马和小钢琴的温馨客厅，每天都是快乐派对！',
    itemIds: ['fur_sweet_sofa', 'fur_sweet_horse', 'fur_sweet_piano', 'fur_sweet_plant'],
    milestones: [
      { requiredCount: 2, bonusCoins: 20, effectKey: 'sweet_living_happy', title: '温馨客厅·欢笑角' },
      { requiredCount: 4, bonusCoins: 50, effectKey: 'sweet_living_full', title: '温馨客厅·童话游乐屋' },
    ],
  },
  {
    id: 'sweet_study',
    name: '成长互动角',
    voiceText: '摆满绘本、布谷鸟挂钟和小画板的成长学习角，边玩边涨新知识！',
    itemIds: ['fur_sweet_bookshelf', 'fur_sweet_clock', 'fur_sweet_easel', 'fur_sweet_lamp'],
    milestones: [
      { requiredCount: 2, bonusCoins: 20, effectKey: 'sweet_study_spark', title: '成长角落·爱学习' },
      { requiredCount: 4, bonusCoins: 50, effectKey: 'sweet_study_full', title: '成长角落·小小博学家' },
    ],
  },
];
