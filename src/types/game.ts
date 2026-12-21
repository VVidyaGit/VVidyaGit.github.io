/**
 * ============================================================================
 * 暖阳童话庄园 · 儿童打卡成长游戏 — 核心数据契约 (SINGLE SOURCE OF TRUTH)
 * ============================================================================
 * 架构红线：
 * 1. 本文件由主架构师维护，下游工单（WorkBuddy / Codex）严禁擅自删除或修改已有字段名与类型。
 * 2. 所有 9 大模块共享本契约，保证 IndexedDB、Zustand Store、UI 与导出备份 100% 类型一致。
 * ============================================================================
 */

export const GAME_APP_ID = 'kids-checkin-manor' as const;
export const GAME_SCHEMA_VERSION = 1 as const;

/** 本地逻辑自然日字符串，格式 YYYY-MM-DD（按 ParentSettings.dayResetHour 计算） */
export type LocalDateString = string;

/** 主舞台场景切换 */
export type ActiveScene = 'exterior_manor' | 'interior_room';

/** 儿童端底部 6 大核心功能抽屉 */
export type ActiveDrawer =
  | null
  | 'tasks'
  | 'avatar'
  | 'pets'
  | 'furniture'
  | 'garden'
  | 'rewards';

// ============================================================================
// 0. 儿童档案与家长配置（纯本地，不上云）
// ============================================================================

export interface ChildProfile {
  id: 'primary';
  name: string;
  coins: number;
  /** 达到每日任务金币上限后，继续打卡获得的荣誉星星（保持正向激励而不通胀） */
  honorStars: number;
  streakDays: number;
  lastStreakDate: LocalDateString | null;
  /** 连续打卡免断签保护卡数量 */
  streakShields: number;
  /** 已领取的连签里程碑天数（例如 [3, 7, 14, 30]） */
  claimedStreakMilestones: number[];
  /** 农场浇水滴（每日赠送基础量 + 打卡审核通过赠送） */
  waterDrops: number;
  lastDailyRefreshDate: LocalDateString | null;
  soundEnabled: boolean;
  speechEnabled: boolean;
  /** 语音播报语速 0.75 ~ 1.15，面向 4~6 岁默认 0.92 */
  speechRate: number;
}

export interface ParentSettings {
  id: 'primary';
  /** 4 位数字 PIN 码的本地哈希（首次进入引导设置，未设置时为 null） */
  pinHash: string | null;
  /** 本地找回安全问题（例如“妈妈的出生年份”） */
  securityQuestion: string;
  securityAnswerHash: string | null;
  /** 每日跨天刷新小时数（0~6，默认 4 代表凌晨 4:00 刷新新一天） */
  dayResetHour: number;
  /** 防通胀：每日通过任务获得的金币硬上限（默认 80） */
  dailyTaskCoinCap: number;
  /** 防通胀：每日通过任务获得的荣誉星星上限（默认 12） */
  dailyStarCap?: number;
  /** 防通胀：每日通过农场售卖农产品获得的金币硬上限（默认 40） */
  dailyFarmCoinCap: number;
  /** 每日至少完成几个审核通过任务才算连续打卡（默认 3） */
  streakRequiredTasksPerDay: number;
  /** 是否允许轻任务（5 币）免审核直发（默认 false，推荐由家长确认） */
  autoApproveLightTasks: boolean;
  /** 护眼防沉迷开关（默认开启） */
  sessionGuardEnabled?: boolean;
  /** 单次游玩时长上限（分钟，默认 10） */
  sessionLimitMinutes?: number;
  /** 触发晚安休息屏后的冷却休息时长（分钟，默认 30） */
  sessionCooldownMinutes?: number;
}

// ============================================================================
// 1. 金币经济系统（Coin Economy）
// ============================================================================

export type CoinSource =
  | 'task_reward'
  | 'streak_milestone'
  | 'parent_bonus'
  | 'farm_sell'
  | 'room_set_bonus'
  | 'avatar_buy'
  | 'pet_adopt'
  | 'pet_care_buy'
  | 'pet_skin_buy'
  | 'furniture_buy'
  | 'furniture_refund'
  | 'kitchen_cook'
  | 'seed_buy'
  | 'plot_unlock'
  | 'real_reward_redeem'
  | 'real_reward_refund';

export interface CoinLedgerEntry {
  id: string;
  date: LocalDateString;
  timestamp: number;
  /** 正数为收入，负数为支出 */
  delta: number;
  balanceAfter: number;
  source: CoinSource;
  refId?: string;
  note: string;
}

export interface StreakMilestoneDef {
  days: number;
  bonusCoins: number;
  /** 连续打卡里程碑额外奖励荣誉星星 */
  bonusStars?: number;
  grantShield: boolean;
  badgeIcon: string;
  title: string;
}

// ============================================================================
// 2. 任务系统（Task System）
// ============================================================================

export type TaskCategory =
  | 'literacy' // 识字
  | 'math'     // 算术
  | 'english'  // 英语
  | 'sports'   // 运动
  | 'logic'    // 逻辑
  | 'habit';   // 日常好习惯

export type TaskDifficulty = 'light' | 'standard' | 'challenge';

export type TaskSchedule = 'daily' | 'weekdays' | 'weekends' | 'once';

export interface TaskItem {
  id: string;
  category: TaskCategory;
  title: string;
  /** 给 4~6 岁孩子朗读的温柔语音播报文案 */
  voiceText: string;
  /** 高辨识度 Emoji 或图标 key */
  icon: string;
  difficulty: TaskDifficulty;
  coins: number;
  schedule: TaskSchedule;
  /** 当 schedule === 'once' 时指定的目标日期 */
  onceDate?: LocalDateString;
  enabled: boolean;
  isBuiltIn: boolean;
  sortOrder: number;
}

export type TaskStatus = 'todo' | 'pending_review' | 'approved' | 'rejected';

export interface DailyTaskLog {
  /** 主键格式 `${date}_${taskId}` */
  id: string;
  date: LocalDateString;
  taskId: string;
  status: TaskStatus;
  submittedAt?: number;
  reviewedAt?: number;
  /** 实际发放的金币（受日上限约束可能小于 task.coins） */
  coinsAwarded: number;
  /** 触发日上限溢出时转发的荣誉星星 */
  starsAwarded: number;
  /** 孩子端是否已经播放过庆祝与金币飞入动画 */
  celebrated: boolean;
  parentFeedback?: string;
}

// ============================================================================
// 3. 人物装扮系统（小女孩专属分层纸娃娃）
// ============================================================================

export type AvatarSlot =
  | 'hair'
  | 'top'
  | 'dress'
  | 'bottom'
  | 'shoes'
  | 'headwear'
  | 'accessory';

export interface AvatarItem {
  id: string;
  slot: AvatarSlot;
  name: string;
  voiceText: string;
  price: number;
  icon: string;
  /** 渲染资源标识，对应分层组件或透明 PNG 图层 */
  assetKey: string;
  /** 推荐主题色（用于商城卡片底色点缀） */
  accentColor: string;
  isDefault?: boolean;
}

export interface EquippedAvatar {
  hair: string;
  /** 穿连衣裙 (dress) 时自动互斥隐藏 top 与 bottom */
  dress: string | null;
  top: string | null;
  bottom: string | null;
  shoes: string;
  headwear: string | null;
  accessory: string | null;
}

// ============================================================================
// 4. 宠物系统（萌宠养成、随行与皮肤）
// ============================================================================

export type PetSpeciesId =
  | 'orange_cat'
  | 'baby_dino'
  | 'white_bunny'
  | 'corgi_pup';

export interface PetSpeciesDef {
  id: PetSpeciesId;
  name: string;
  voiceText: string;
  adoptPrice: number;
  favoriteCropId: CropId;
  icon: string;
  assetKey: string;
  isStarter?: boolean;
}

export interface PetSkinItem {
  id: string;
  speciesId: PetSpeciesId | 'all';
  name: string;
  voiceText: string;
  price: number;
  icon: string;
  assetKey: string;
}

export interface OwnedPet {
  speciesId: PetSpeciesId;
  nickname: string;
  adoptedAt: number;
  /** 饱食度 0~100（绝不死亡，最低仅撒娇提醒） */
  hunger: number;
  /** 清洁度 0~100 */
  cleanliness: number;
  /** 亲密度经验值 0~1000 */
  intimacy: number;
  /** 亲密等级 1~10 */
  intimacyLevel: number;
  equippedSkinId: string | null;
  lastUpdatedAt: number;
  isActiveCompanion: boolean;
}

// ============================================================================
// 5. 家居装扮系统（三面墙微缩盒屋网格编辑）
// ============================================================================

export const ROOM_GRID_COLS = 10 as const;
export const ROOM_GRID_ROWS = 6 as const;

export type FurnitureRotation = 0 | 1 | 2 | 3;

export type FurnitureLayer = 'rug' | 'floor' | 'wall_back';

export type FurnitureSetId =
  | 'sunlit_wood'
  | 'strawberry_sweet'
  | 'starry_tale'
  | 'sweet_bedroom'
  | 'sweet_kitchen'
  | 'sweet_living'
  | 'sweet_study';

export type FurnitureInteractionKind =
  | 'sleep'
  | 'sit'
  | 'cook'
  | 'fridge'
  | 'dine'
  | 'vanity'
  | 'rock'
  | 'music'
  | 'plant'
  | 'clock'
  | 'bookshelf'
  | 'easel'
  | 'decor';

export interface FurnitureItem {
  id: string;
  name: string;
  voiceText: string;
  price: number;
  layer: FurnitureLayer;
  /** 占用网格宽度（列数） */
  gridW: number;
  /** 占用网格深度（行数，wall_back 固定为 1） */
  gridH: number;
  setId?: FurnitureSetId;
  /** 点击后的过家家/教具互动类型（Batch 10A 起启用） */
  interactionKind?: FurnitureInteractionKind;
  icon: string;
  assetKey: string;
  canFlip: boolean;
}

export interface PlacedFurniture {
  instanceId: string;
  itemId: string;
  layer: FurnitureLayer;
  /** 网格左上角列坐标 0 .. ROOM_GRID_COLS - gridW */
  x: number;
  /** 网格左上角行坐标 0 .. ROOM_GRID_ROWS - gridH */
  y: number;
  flipped: boolean;
  /** 顺时针旋转步数：0=0°(朝前), 1=90°(朝左), 2=180°(朝后), 3=270°(朝右) */
  rotation?: FurnitureRotation;
}

export interface FurnitureSetMilestone {
  requiredCount: number;
  bonusCoins: number;
  effectKey: string;
  title: string;
}

export interface FurnitureSetDef {
  id: FurnitureSetId;
  name: string;
  voiceText: string;
  itemIds: string[];
  milestones: FurnitureSetMilestone[];
}

// ============================================================================
// 6. 种植系统（室外木屋 3x3 九宫格菜地）
// ============================================================================

export const GARDEN_PLOT_COUNT = 9 as const;

export type CropId =
  | 'strawberry'
  | 'carrot'
  | 'sunflower'
  | 'pumpkin'
  | 'blueberry';

/** 0=种子, 1=发芽, 2=开花, 3=成熟可采摘 */
export type CropGrowthStage = 0 | 1 | 2 | 3;

export interface CropDef {
  id: CropId;
  name: string;
  voiceText: string;
  seedPrice: number;
  sellPrice: number;
  petHungerBonus: number;
  petIntimacyBonus: number;
  /** 自然成熟所需分钟数（离线按本地时间戳计算） */
  growMinutes: number;
  /** 每次浇水加速的分钟数 */
  waterSkipMinutes: number;
  icon: string;
  stageIcons: [string, string, string, string];
}

export interface GardenPlotState {
  /** 地块编号 0~8（3x3 网格） */
  plotIndex: number;
  unlocked: boolean;
  unlockPrice: number;
  cropId: CropId | null;
  plantedAt: number | null;
  waterCount: number;
  lastWateredAt: number | null;
  /** 通过浇水累计加速的分钟数 */
  boostedMinutes: number;
}

// ============================================================================
// 9. 真实世界奖励兑换系统（亲子愿望屋 & 奖券核销）
// ============================================================================

export type RewardLimitPeriod = 'none' | 'daily' | 'weekly';

export interface RealRewardItem {
  id: string;
  title: string;
  voiceText: string;
  icon: string;
  /** 保留历史字段兼容；现实奖励现统一使用荣誉星星定价（同步写入 starsCost） */
  coinsCost: number;
  /** 兑换所需荣誉星星数量（优先读取，缺失时回退 coinsCost） */
  starsCost?: number;
  limitPeriod: RewardLimitPeriod;
  /** limitPeriod !== 'none' 时生效的最大可兑换次数 */
  limitCount: number;
  enabled: boolean;
  isBuiltIn: boolean;
  sortOrder: number;
}

export type VoucherStatus = 'pending_fulfill' | 'fulfilled' | 'refunded';

export interface RewardVoucher {
  id: string;
  rewardId: string;
  titleSnapshot: string;
  iconSnapshot: string;
  coinsSpent: number;
  /** 实际消耗的荣誉星星数 */
  starsSpent?: number;
  /** 兑换时的货币类型：Batch 8 起为 'stars'，历史旧券缺省视为 'coins' */
  currency?: 'stars' | 'coins';
  redeemedAt: number;
  redeemedDate: LocalDateString;
  status: VoucherStatus;
  resolvedAt?: number;
  parentNote?: string;
}

// ============================================================================
// 库存与全量纯本地备份包
// ============================================================================

export interface EaselArtwork {
  id: string;
  title: string;
  dataUrl: string;
  createdAt: number;
}

export interface GameInventory {
  id: 'primary';
  avatarItemIds: string[];
  petSkinIds: string[];
  /** 已购家具总数量（含已摆放与仓库中） */
  furnitureOwned: Record<string, number>;
  seeds: Record<CropId, number>;
  harvestedCrops: Record<CropId, number>;
  petSnacks: number;
  soapBubbles: number;
  /** 已领过的家居套装奖励 key，格式 `${setId}_${requiredCount}` */
  claimedRoomSetBonuses: string[];
  /** 小灶台做好的过家家餐食库存（recipeId -> 份数） */
  cookedDishes?: Record<string, number>;
  /** 标记旧三风格家具是否已完成全额退币迁移至统一甜心女童屋 */
  furnitureMigratedV2?: boolean;
  /** Batch 11：当前挂在 3D 小画架上的画作 DataURL */
  easelArtworkDataUrl?: string | null;
  /** Batch 11：小小画家画廊历史作品（最多 8 幅） */
  easelGallery?: EaselArtwork[];
  /** Batch 11：已完整阅读打卡的绘本 ID 列表 */
  completedBookIds?: string[];
  /** Batch 11：已在听音找字中点亮的字宝宝 ID 列表 */
  masteredCharIds?: string[];
  /** Batch 11：当日教具学习星星发放日期与计数（每日温柔上限 3 颗） */
  studyStarDate?: LocalDateString;
  studyStarsToday?: number;
}

export interface FullBackupPayload {
  appId: typeof GAME_APP_ID;
  schemaVersion: number;
  exportedAt: number;
  data: {
    profile: ChildProfile;
    parentSettings: ParentSettings;
    equippedAvatar: EquippedAvatar;
    inventory: GameInventory;
    tasks: TaskItem[];
    dailyTaskLogs: DailyTaskLog[];
    coinLedger: CoinLedgerEntry[];
    pets: OwnedPet[];
    roomLayout: PlacedFurniture[];
    gardenPlots: GardenPlotState[];
    realRewards: RealRewardItem[];
    rewardVouchers: RewardVoucher[];
  };
}
