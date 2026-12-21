/**
 * ============================================================================
 * 暖阳童话庄园 · 全量 9 大模块核心状态机（Zustand + Dexie IndexedDB）
 * ============================================================================
 * 由主架构师编写并锁死全部经济规则、防通胀日上限、连签里程碑、跨天刷新、
 * 现实奖励兑奖券核销/退币、分层换装互斥、萌宠温和衰减、三面墙碰撞与农场离线结算。
 * 下游 UI 页面直接调用本 Store 的 actions，严禁绕过 Store 直接修改余额或表数据。
 * ============================================================================
 */
import { create } from 'zustand';
import { db, exportFullBackup, importFullBackup } from '../db/database';
import {
  type ActiveDrawer,
  type ActiveScene,
  type AvatarSlot,
  type ChildProfile,
  type CoinLedgerEntry,
  type CoinSource,
  type CropId,
  type DailyTaskLog,
  type EaselArtwork,
  type EquippedAvatar,
  type FullBackupPayload,
  type GameInventory,
  type GardenPlotState,
  type LocalDateString,
  type OwnedPet,
  type ParentSettings,
  type PetSpeciesId,
  type PlacedFurniture,
  type RealRewardItem,
  type RewardVoucher,
  type TaskItem,
} from '../types/game';
import { DEFAULT_TASKS, getTaskStarReward, STREAK_MILESTONES } from '../data/taskTemplates';
import { DEFAULT_REAL_REWARDS, getRewardStarCost } from '../data/rewardTemplates';
import { AVATAR_CATALOG, DEFAULT_EQUIPPED_AVATAR } from '../data/catalogAvatar';
import { PET_CARE_SHOP, PET_SKINS, PET_SPECIES } from '../data/catalogPets';
import {
  FURNITURE_CATALOG,
  FURNITURE_SETS,
  LEGACY_FURNITURE_PRICES,
  STARTER_FURNITURE_IDS,
} from '../data/catalogFurniture';
import { KITCHEN_RECIPE_MAP, type KitchenRecipeDef } from '../data/catalogRecipes';
import { CROP_CATALOG, DEFAULT_GARDEN_PLOTS } from '../data/catalogCrops';
import {
  getDayOfWeek,
  getLogicalDateString,
  getPreviousDateString,
  getWeekStartDateString,
} from '../utils/date';
import {
  hashPin,
  hashSecurityAnswer,
  verifyPin,
  verifySecurityAnswer,
} from '../utils/crypto';
import { setSoundEnabled } from '../utils/sound';
import {
  evaluateRoomSets,
  findFirstFreeSlot,
  findNearestRotationSlot,
  hasGridCollision,
  normalizeRotation,
} from '../utils/roomCollision';
import {
  applyGentlePetDecay,
  computeIntimacyLevel,
  computePlotGrowth,
} from '../utils/gardenLogic';

export interface ActionResult<T = undefined> {
  ok: boolean;
  message: string;
  data?: T;
}

export interface CelebrationEvent {
  id: string;
  title: string;
  coins: number;
  stars: number;
  voiceText: string;
  badgeIcon?: string;
}

const FURNITURE_MAP = new Map(FURNITURE_CATALOG.map((item) => [item.id, item]));
const AVATAR_MAP = new Map(AVATAR_CATALOG.map((item) => [item.id, item]));
const CROP_MAP = new Map(CROP_CATALOG.map((item) => [item.id, item]));
const PET_SPECIES_MAP = new Map(PET_SPECIES.map((item) => [item.id, item]));
const PET_SKIN_MAP = new Map(PET_SKINS.map((item) => [item.id, item]));

function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function isTaskScheduledForDate(task: TaskItem, dateStr: LocalDateString): boolean {
  if (!task.enabled) return false;
  if (task.schedule === 'daily') return true;
  if (task.schedule === 'once') return task.onceDate === dateStr;
  const dow = getDayOfWeek(dateStr);
  if (task.schedule === 'weekdays') return dow >= 1 && dow <= 5;
  if (task.schedule === 'weekends') return dow === 0 || dow === 6;
  return true;
}

function createInitialProfile(today: LocalDateString): ChildProfile {
  return {
    id: 'primary',
    name: '小宝贝',
    coins: 30, // 新手见面礼 30 金币，第一天就能体验买种子或小零食
    honorStars: 0,
    streakDays: 0,
    lastStreakDate: null,
    streakShields: 0,
    claimedStreakMilestones: [],
    waterDrops: 5,
    lastDailyRefreshDate: today,
    soundEnabled: true,
    speechEnabled: true,
    speechRate: 0.92,
  };
}

function createInitialParentSettings(): ParentSettings {
  return {
    id: 'primary',
    pinHash: null,
    securityQuestion: '妈妈的出生年份（4位数字）',
    securityAnswerHash: null,
    dayResetHour: 4,
    dailyTaskCoinCap: 80,
    dailyStarCap: 12,
    dailyFarmCoinCap: 40,
    streakRequiredTasksPerDay: 3,
    autoApproveLightTasks: false,
    sessionGuardEnabled: true,
    sessionLimitMinutes: 10,
    sessionCooldownMinutes: 30,
  };
}

function createInitialInventory(): GameInventory {
  const defaultAvatarIds = AVATAR_CATALOG.filter((a) => a.isDefault).map((a) => a.id);
  return {
    id: 'primary',
    avatarItemIds: defaultAvatarIds,
    petSkinIds: [],
    furnitureOwned: {
      [STARTER_FURNITURE_IDS.rug]: 1,
      [STARTER_FURNITURE_IDS.plant]: 1,
    },
    seeds: {
      strawberry: 2,
      carrot: 1,
      sunflower: 0,
      pumpkin: 0,
      blueberry: 0,
    },
    harvestedCrops: {
      strawberry: 0,
      carrot: 0,
      sunflower: 0,
      pumpkin: 0,
      blueberry: 0,
    },
    petSnacks: 2,
    soapBubbles: 2,
    claimedRoomSetBonuses: [],
    cookedDishes: {},
    furnitureMigratedV2: true,
  };
}

function createStarterPet(nowMs: number): OwnedPet {
  return {
    speciesId: 'orange_cat',
    nickname: '橘猫团团',
    adoptedAt: nowMs,
    hunger: 85,
    cleanliness: 90,
    intimacy: 20,
    intimacyLevel: 1,
    equippedSkinId: null,
    lastUpdatedAt: nowMs,
    isActiveCompanion: true,
  };
}

function createInitialRoomLayout(): PlacedFurniture[] {
  return [
    {
      instanceId: 'starter_rug_1',
      itemId: STARTER_FURNITURE_IDS.rug,
      layer: 'rug',
      x: 3,
      y: 3,
      flipped: false,
      rotation: 0,
    },
    {
      instanceId: 'starter_plant_1',
      itemId: STARTER_FURNITURE_IDS.plant,
      layer: 'floor',
      x: 1,
      y: 0,
      flipped: false,
      rotation: 0,
    },
  ];
}

export interface GameStoreState {
  initialized: boolean;
  today: LocalDateString;
  activeScene: ActiveScene;
  activeDrawer: ActiveDrawer;
  parentModeOpen: boolean;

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

  celebrationQueue: CelebrationEvent[];

  // --- Lifecycle & Navigation ---
  hydrate: () => Promise<void>;
  ensureDailyRefresh: () => Promise<void>;
  setActiveScene: (scene: ActiveScene) => void;
  setActiveDrawer: (drawer: ActiveDrawer) => void;
  setParentModeOpen: (open: boolean) => void;
  shiftCelebration: () => void;
  updateAudioPreferences: (patch: Partial<Pick<ChildProfile, 'soundEnabled' | 'speechEnabled' | 'speechRate' | 'name'>>) => Promise<void>;

  // --- Economy Helpers ---
  getTodayEarnedCoins: (source: 'task_reward' | 'farm_sell') => number;
  getTodayEarnedStars: () => number;
  getTodayTaskLogs: () => DailyTaskLog[];
  getPendingReviewLogs: () => DailyTaskLog[];
  getRewardPeriodUsedCount: (reward: RealRewardItem) => number;

  // --- Module 2: Tasks ---
  submitTaskDone: (taskId: string) => Promise<ActionResult>;
  approveTaskLog: (logId: string, feedback?: string) => Promise<ActionResult<{ coinsAwarded: number; starsAwarded: number }>>;
  approveAllPendingTasks: () => Promise<ActionResult<{ count: number; totalCoins: number; totalStars: number }>>;
  rejectTaskLog: (logId: string, feedback?: string) => Promise<ActionResult>;
  markTodayCelebrationsSeen: () => Promise<void>;
  giveParentBonusCoins: (coins: number, reason: string) => Promise<ActionResult>;
  giveParentBonusStars: (stars: number, reason: string) => Promise<ActionResult>;
  upsertTask: (task: Omit<TaskItem, 'id' | 'sortOrder'> & { id?: string; sortOrder?: number }) => Promise<ActionResult<TaskItem>>;
  toggleTaskEnabled: (taskId: string, enabled: boolean) => Promise<void>;
  deleteCustomTask: (taskId: string) => Promise<ActionResult>;

  // --- Module 9: Real-World Rewards & Vouchers ---
  redeemRealReward: (rewardId: string) => Promise<ActionResult<RewardVoucher>>;
  fulfillVoucher: (voucherId: string, parentNote?: string) => Promise<ActionResult>;
  refundVoucher: (voucherId: string, parentNote?: string) => Promise<ActionResult>;
  upsertRealReward: (reward: Omit<RealRewardItem, 'id' | 'sortOrder'> & { id?: string; sortOrder?: number }) => Promise<ActionResult<RealRewardItem>>;
  toggleRealRewardEnabled: (rewardId: string, enabled: boolean) => Promise<void>;
  deleteCustomRealReward: (rewardId: string) => Promise<ActionResult>;

  // --- Module 3: Avatar ---
  buyAvatarItem: (itemId: string) => Promise<ActionResult>;
  equipAvatarItem: (itemId: string) => Promise<ActionResult>;
  unequipAvatarSlot: (slot: Extract<AvatarSlot, 'headwear' | 'accessory'>) => Promise<void>;

  // --- Module 4: Pets ---
  adoptPet: (speciesId: PetSpeciesId) => Promise<ActionResult>;
  setActiveCompanion: (speciesId: PetSpeciesId) => Promise<void>;
  buyPetCareItem: (careId: 'pet_snack' | 'soap_bubble') => Promise<ActionResult>;
  feedPetWithSnack: (speciesId: PetSpeciesId) => Promise<ActionResult>;
  feedPetWithCrop: (speciesId: PetSpeciesId, cropId: CropId) => Promise<ActionResult>;
  bathPet: (speciesId: PetSpeciesId) => Promise<ActionResult>;
  petTouchInteract: (speciesId: PetSpeciesId) => Promise<ActionResult>;
  buyPetSkin: (skinId: string) => Promise<ActionResult>;
  equipPetSkin: (speciesId: PetSpeciesId, skinId: string | null) => Promise<ActionResult>;

  // --- Module 5: Home Room Grid & Kitchen Pretend Play ---
  buyFurniture: (itemId: string) => Promise<ActionResult>;
  placeFurnitureFromInventory: (itemId: string, preferredPos?: { x: number; y: number }) => Promise<ActionResult<PlacedFurniture>>;
  movePlacedFurniture: (instanceId: string, x: number, y: number) => Promise<ActionResult>;
  flipPlacedFurniture: (instanceId: string) => Promise<ActionResult>;
  rotatePlacedFurniture: (instanceId: string) => Promise<ActionResult>;
  removePlacedFurniture: (instanceId: string) => Promise<ActionResult>;
  clearRoomToInventory: () => Promise<void>;
  cookDish: (recipeId: string) => Promise<ActionResult<KitchenRecipeDef>>;
  serveDish: (
    recipeId: string,
    mode: 'table' | 'pet',
    targetSpeciesId?: PetSpeciesId,
  ) => Promise<ActionResult<{ recipe: KitchenRecipeDef; petName?: string }>>;

  // --- Module 5B: Study Corner Educational Toys (Batch 11) ---
  saveEaselArtwork: (dataUrl: string, title?: string) => Promise<ActionResult<EaselArtwork>>;
  selectEaselArtwork: (artworkId: string | null) => Promise<ActionResult>;
  deleteEaselArtwork: (artworkId: string) => Promise<ActionResult>;
  markBookCompleted: (bookId: string, title: string) => Promise<ActionResult<{ starAwarded: boolean }>>;
  markCharMastered: (charId: string) => Promise<ActionResult>;
  claimStudyStarReward: (activityName: string) => Promise<ActionResult<{ starAwarded: boolean }>>;

  // --- Module 6: Garden ---
  unlockGardenPlot: (plotIndex: number) => Promise<ActionResult>;
  buySeed: (cropId: CropId, qty?: number) => Promise<ActionResult>;
  plantSeed: (plotIndex: number, cropId: CropId) => Promise<ActionResult>;
  waterPlot: (plotIndex: number) => Promise<ActionResult>;
  harvestPlot: (plotIndex: number) => Promise<ActionResult<{ cropId: CropId }>>;
  sellHarvestedCrop: (cropId: CropId, qty?: number) => Promise<ActionResult<{ coinsEarned: number }>>;

  // --- Module 8: Parent PIN, Settings, Backup & CSV ---
  setupParentPin: (pin: string, securityQuestion: string, securityAnswer: string) => Promise<ActionResult>;
  verifyParentPin: (pin: string) => boolean;
  resetParentPinWithAnswer: (answer: string, newPin: string) => Promise<ActionResult>;
  updateParentSettings: (
    patch: Partial<
      Pick<
        ParentSettings,
        | 'dayResetHour'
        | 'dailyTaskCoinCap'
        | 'dailyStarCap'
        | 'dailyFarmCoinCap'
        | 'streakRequiredTasksPerDay'
        | 'autoApproveLightTasks'
        | 'sessionGuardEnabled'
        | 'sessionLimitMinutes'
        | 'sessionCooldownMinutes'
      >
    >,
  ) => Promise<void>;
  exportBackupJson: () => Promise<FullBackupPayload>;
  importBackupJson: (payload: unknown) => Promise<ActionResult>;
  buildCheckinCsv: () => string;
}

const fallbackToday = getLogicalDateString(4);

export const useGameStore = create<GameStoreState>((set, get) => {
  /** 内部统一记账并持久化余额 */
  async function applyCoinDelta(
    delta: number,
    source: CoinSource,
    note: string,
    refId?: string,
  ): Promise<CoinLedgerEntry> {
    const state = get();
    const nextCoins = Math.max(0, state.profile.coins + delta);
    const nextProfile: ChildProfile = { ...state.profile, coins: nextCoins };
    const entry: CoinLedgerEntry = {
      id: uid('ledger'),
      date: state.today,
      timestamp: Date.now(),
      delta,
      balanceAfter: nextCoins,
      source,
      refId,
      note,
    };
    const nextLedger = [...state.coinLedger, entry];
    set({ profile: nextProfile, coinLedger: nextLedger });
    await Promise.all([db.profile.put(nextProfile), db.coinLedger.put(entry)]);
    return entry;
  }

  /** 检查并派发新达成的家居套装里程碑奖励 */
  async function checkAndGrantRoomSetBonuses(layout: PlacedFurniture[]): Promise<number> {
    const state = get();
    const progressList = evaluateRoomSets(layout, FURNITURE_SETS);
    const claimed = new Set(state.inventory.claimedRoomSetBonuses);
    let totalBonus = 0;
    const newCelebrations: CelebrationEvent[] = [];

    for (const p of progressList) {
      for (const m of p.setDef.milestones) {
        const key = `${p.setDef.id}_${m.requiredCount}`;
        if (p.placedUniqueCount >= m.requiredCount && !claimed.has(key)) {
          claimed.add(key);
          totalBonus += m.bonusCoins;
          await applyCoinDelta(m.bonusCoins, 'room_set_bonus', `家居套装达成：${m.title}`, key);
          newCelebrations.push({
            id: uid('cel'),
            title: m.title,
            coins: m.bonusCoins,
            stars: 0,
            badgeIcon: '🏡',
            voiceText: `哇！集齐了${m.title}，奖励你 ${m.bonusCoins} 枚金币！`,
          });
        }
      }
    }

    if (newCelebrations.length > 0) {
      const nextInv: GameInventory = {
        ...get().inventory,
        claimedRoomSetBonuses: Array.from(claimed),
      };
      set((s) => ({
        inventory: nextInv,
        celebrationQueue: [...s.celebrationQueue, ...newCelebrations],
      }));
      await db.inventory.put(nextInv);
    }

    return totalBonus;
  }

  return {
    initialized: false,
    today: fallbackToday,
    activeScene: 'exterior_manor',
    activeDrawer: null,
    parentModeOpen: false,

    profile: createInitialProfile(fallbackToday),
    parentSettings: createInitialParentSettings(),
    equippedAvatar: { ...DEFAULT_EQUIPPED_AVATAR },
    inventory: createInitialInventory(),
    tasks: [...DEFAULT_TASKS],
    dailyTaskLogs: [],
    coinLedger: [],
    pets: [createStarterPet(Date.now())],
    roomLayout: createInitialRoomLayout(),
    gardenPlots: [...DEFAULT_GARDEN_PLOTS],
    realRewards: [...DEFAULT_REAL_REWARDS],
    rewardVouchers: [],
    celebrationQueue: [],

    hydrate: async () => {
      let [
        profile,
        parentSettings,
        equippedRec,
        inventory,
        tasks,
        dailyTaskLogs,
        coinLedger,
        pets,
        roomLayout,
        gardenPlots,
        realRewards,
        rewardVouchers,
      ] = await Promise.all([
        db.profile.get('primary'),
        db.parentSettings.get('primary'),
        db.equippedAvatar.get('primary'),
        db.inventory.get('primary'),
        db.tasks.toArray(),
        db.dailyTaskLogs.toArray(),
        db.coinLedger.toArray(),
        db.pets.toArray(),
        db.roomLayout.toArray(),
        db.gardenPlots.toArray(),
        db.realRewards.toArray(),
        db.rewardVouchers.toArray(),
      ]);

      const defaults = createInitialParentSettings();
      const settings: ParentSettings = {
        ...defaults,
        ...(parentSettings ?? {}),
      };
      const settingsNeedSave =
        !parentSettings ||
        parentSettings.dailyStarCap === undefined ||
        parentSettings.sessionGuardEnabled === undefined ||
        parentSettings.sessionLimitMinutes === undefined ||
        parentSettings.sessionCooldownMinutes === undefined;
      const today = getLogicalDateString(settings.dayResetHour);
      const nowMs = Date.now();

      if (!profile) {
        profile = createInitialProfile(today);
        await db.profile.put(profile);
      }
      if (settingsNeedSave) {
        await db.parentSettings.put(settings);
      }
      if (!equippedRec) {
        equippedRec = { id: 'primary', ...DEFAULT_EQUIPPED_AVATAR };
        await db.equippedAvatar.put(equippedRec);
      }
      if (!inventory) {
        inventory = createInitialInventory();
        await db.inventory.put(inventory);
      }
      if (tasks.length === 0) {
        tasks = [...DEFAULT_TASKS];
        await db.tasks.bulkPut(tasks);
      }
      if (pets.length === 0) {
        pets = [createStarterPet(nowMs)];
        await db.pets.bulkPut(pets);
      } else {
        // 离线温和衰减结算
        const decayedPets = pets.map((p) => applyGentlePetDecay(p, nowMs));
        pets = decayedPets;
        await db.pets.bulkPut(decayedPets);
      }
      const migrationCelebrations: CelebrationEvent[] = [];
      if (!inventory.furnitureMigratedV2) {
        let refundCoins = 0;
        let refundedCount = 0;
        const cleanedOwned: Record<string, number> = {};
        for (const [id, qty] of Object.entries(inventory.furnitureOwned ?? {})) {
          if (qty <= 0) continue;
          const legacyPrice = LEGACY_FURNITURE_PRICES[id];
          if (legacyPrice !== undefined) {
            // 最初免费赠送的 1 张旧圆毯与 1 盆旧盆栽直接换新，其余所有购买过的旧家具 100% 全额退币
            const freeGiftCount = id === 'fur_sw_rug' || id === 'fur_sw_plant' ? 1 : 0;
            const paidQty = Math.max(0, qty - freeGiftCount);
            if (paidQty > 0) {
              refundCoins += legacyPrice * paidQty;
              refundedCount += paidQty;
            }
          } else if (FURNITURE_MAP.has(id)) {
            cleanedOwned[id] = qty;
          }
        }
        cleanedOwned[STARTER_FURNITURE_IDS.rug] = Math.max(1, cleanedOwned[STARTER_FURNITURE_IDS.rug] ?? 0);
        cleanedOwned[STARTER_FURNITURE_IDS.plant] = Math.max(1, cleanedOwned[STARTER_FURNITURE_IDS.plant] ?? 0);

        const keptLayout = roomLayout.filter((p) => FURNITURE_MAP.has(p.itemId));
        const nextLayout = keptLayout.length > 0 ? keptLayout : createInitialRoomLayout();

        inventory = {
          ...inventory,
          furnitureOwned: cleanedOwned,
          cookedDishes: inventory.cookedDishes ?? {},
          claimedRoomSetBonuses: (inventory.claimedRoomSetBonuses ?? []).filter(
            (key) => !/^(sunlit_wood|strawberry_sweet|starry_tale)_/.test(key),
          ),
          furnitureMigratedV2: true,
        };
        roomLayout = nextLayout;

        if (refundCoins > 0) {
          const nextCoins = profile.coins + refundCoins;
          profile = { ...profile, coins: nextCoins };
          const refundEntry: CoinLedgerEntry = {
            id: uid('ledger'),
            date: today,
            timestamp: nowMs,
            delta: refundCoins,
            balanceAfter: nextCoins,
            source: 'furniture_refund',
            note: `甜心家具店升级：${refundedCount} 件旧家具全额退币`,
          };
          coinLedger = [...coinLedger, refundEntry];
          await Promise.all([db.profile.put(profile), db.coinLedger.put(refundEntry)]);
          migrationCelebrations.push({
            id: uid('cel'),
            title: '甜心家具店全新开业！',
            coins: refundCoins,
            stars: 0,
            badgeIcon: '🏡',
            voiceText: `哇！小屋家具店全新升级成奶油蜜桃甜心屋啦！以前的旧家具已经全额退还 ${refundCoins} 枚金币，快去挑小灶台和云朵沙发吧！`,
          });
        }

        await db.inventory.put(inventory);
        await db.roomLayout.clear();
        if (roomLayout.length > 0) {
          await db.roomLayout.bulkPut(roomLayout);
        }
      } else if (roomLayout.length === 0 && Object.keys(inventory.furnitureOwned).length > 0 && coinLedger.length === 0) {
        roomLayout = createInitialRoomLayout();
        await db.roomLayout.bulkPut(roomLayout);
      }
      if (gardenPlots.length === 0) {
        gardenPlots = [...DEFAULT_GARDEN_PLOTS];
        await db.gardenPlots.bulkPut(gardenPlots);
      }
      if (realRewards.length === 0) {
        realRewards = [...DEFAULT_REAL_REWARDS];
        await db.realRewards.bulkPut(realRewards);
      } else {
        // 兼容旧存档：将尚未设置 starsCost 的现实奖励平滑迁移到荣誉星星定价体系
        const builtInMap = new Map(DEFAULT_REAL_REWARDS.map((r) => [r.id, r]));
        const migratedRewards: RealRewardItem[] = [];
        realRewards = realRewards.map((r) => {
          if (typeof r.starsCost === 'number' && Number.isFinite(r.starsCost)) return r;
          const builtIn = builtInMap.get(r.id);
          const next: RealRewardItem = builtIn
            ? {
                ...r,
                coinsCost: builtIn.starsCost ?? builtIn.coinsCost,
                starsCost: builtIn.starsCost ?? builtIn.coinsCost,
                voiceText: builtIn.voiceText,
                sortOrder: builtIn.sortOrder,
              }
            : {
                ...r,
                coinsCost: Math.max(1, Math.round(r.coinsCost / 5)),
                starsCost: Math.max(1, Math.round(r.coinsCost / 5)),
              };
          migratedRewards.push(next);
          return next;
        });
        if (migratedRewards.length > 0) {
          await db.realRewards.bulkPut(migratedRewards);
        }
      }

      const { id: _avatarId, ...equippedAvatar } = equippedRec;
      setSoundEnabled(profile.soundEnabled);

      // 排序整理
      tasks.sort((a, b) => a.sortOrder - b.sortOrder);
      realRewards.sort((a, b) => a.sortOrder - b.sortOrder);
      gardenPlots.sort((a, b) => a.plotIndex - b.plotIndex);
      coinLedger.sort((a, b) => a.timestamp - b.timestamp);
      rewardVouchers.sort((a, b) => b.redeemedAt - a.redeemedAt);

      set({
        initialized: true,
        today,
        profile,
        parentSettings: settings,
        equippedAvatar,
        inventory,
        tasks,
        dailyTaskLogs,
        coinLedger,
        pets,
        roomLayout,
        gardenPlots,
        realRewards,
        rewardVouchers,
        celebrationQueue: migrationCelebrations,
      });

      await get().ensureDailyRefresh();
    },

    ensureDailyRefresh: async () => {
      const state = get();
      const today = getLogicalDateString(state.parentSettings.dayResetHour);
      let profile = state.profile;
      let logs = [...state.dailyTaskLogs];
      let profileChanged = false;

      if (profile.lastDailyRefreshDate !== today) {
        // 新的一天赠送基础 3 滴水（最高存 30 滴）
        profile = {
          ...profile,
          waterDrops: Math.min(30, profile.waterDrops + 3),
          lastDailyRefreshDate: today,
        };
        profileChanged = true;
      }

      // 为今日应执行的任务补全 DailyTaskLog
      const existingIds = new Set(logs.map((l) => l.id));
      const createdLogs: DailyTaskLog[] = [];
      for (const task of state.tasks) {
        if (!isTaskScheduledForDate(task, today)) continue;
        const logId = `${today}_${task.id}`;
        if (!existingIds.has(logId)) {
          const newLog: DailyTaskLog = {
            id: logId,
            date: today,
            taskId: task.id,
            status: 'todo',
            coinsAwarded: 0,
            starsAwarded: 0,
            celebrated: false,
          };
          logs.push(newLog);
          createdLogs.push(newLog);
        }
      }

      if (profileChanged || createdLogs.length > 0 || state.today !== today) {
        set({ today, profile, dailyTaskLogs: logs });
        await Promise.all([
          profileChanged ? db.profile.put(profile) : Promise.resolve(),
          createdLogs.length > 0 ? db.dailyTaskLogs.bulkPut(createdLogs) : Promise.resolve(),
        ]);
      }
    },

    setActiveScene: (activeScene) => set({ activeScene }),
    setActiveDrawer: (activeDrawer) => set({ activeDrawer }),
    setParentModeOpen: (parentModeOpen) => set({ parentModeOpen }),

    shiftCelebration: () =>
      set((s) => ({ celebrationQueue: s.celebrationQueue.slice(1) })),

    updateAudioPreferences: async (patch) => {
      const nextProfile: ChildProfile = { ...get().profile, ...patch };
      if (typeof patch.soundEnabled === 'boolean') {
        setSoundEnabled(patch.soundEnabled);
      }
      set({ profile: nextProfile });
      await db.profile.put(nextProfile);
    },

    getTodayEarnedCoins: (source) => {
      const { coinLedger, today } = get();
      return coinLedger
        .filter((e) => e.date === today && e.source === source && e.delta > 0)
        .reduce((sum, e) => sum + e.delta, 0);
    },

    getTodayEarnedStars: () => {
      const { dailyTaskLogs, today } = get();
      return dailyTaskLogs
        .filter((l) => l.date === today && l.status === 'approved')
        .reduce((sum, l) => sum + (l.starsAwarded ?? 0), 0);
    },

    getTodayTaskLogs: () => {
      const { dailyTaskLogs, today, tasks } = get();
      const orderMap = new Map(tasks.map((t) => [t.id, t.sortOrder]));
      return dailyTaskLogs
        .filter((l) => l.date === today)
        .sort((a, b) => (orderMap.get(a.taskId) ?? 999) - (orderMap.get(b.taskId) ?? 999));
    },

    getPendingReviewLogs: () => {
      return get()
        .dailyTaskLogs.filter((l) => l.status === 'pending_review')
        .sort((a, b) => (a.submittedAt ?? 0) - (b.submittedAt ?? 0));
    },

    getRewardPeriodUsedCount: (reward) => {
      if (reward.limitPeriod === 'none' || reward.limitCount <= 0) return 0;
      const { rewardVouchers, today } = get();
      const weekStart = getWeekStartDateString(today);
      return rewardVouchers.filter((v) => {
        if (v.rewardId !== reward.id || v.status === 'refunded') return false;
        if (reward.limitPeriod === 'daily') return v.redeemedDate === today;
        if (reward.limitPeriod === 'weekly') {
          return getWeekStartDateString(v.redeemedDate) === weekStart;
        }
        return false;
      }).length;
    },

    // ========================================================================
    // Module 2: Tasks
    // ========================================================================
    submitTaskDone: async (taskId) => {
      await get().ensureDailyRefresh();
      const state = get();
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return { ok: false, message: '没有找到这个任务哦' };

      const logId = `${state.today}_${taskId}`;
      let target = state.dailyTaskLogs.find((l) => l.id === logId);
      if (!target) {
        target = {
          id: logId,
          date: state.today,
          taskId,
          status: 'todo',
          coinsAwarded: 0,
          starsAwarded: 0,
          celebrated: false,
        };
      }
      if (target.status === 'approved') {
        return { ok: false, message: '这个任务今天已经完成啦！' };
      }
      if (target.status === 'pending_review') {
        return { ok: false, message: '已经发给爸爸妈妈啦，请稍等点赞哦！' };
      }

      const updated: DailyTaskLog = {
        ...target,
        status: 'pending_review',
        submittedAt: Date.now(),
        parentFeedback: undefined,
      };
      const nextLogs = [
        ...state.dailyTaskLogs.filter((l) => l.id !== logId),
        updated,
      ];
      set({ dailyTaskLogs: nextLogs });
      await db.dailyTaskLogs.put(updated);

      // 若家长开启轻任务免审直发
      if (state.parentSettings.autoApproveLightTasks && task.difficulty === 'light') {
        await get().approveTaskLog(logId, '自动审核通过');
        return { ok: true, message: '太棒啦！金币已经飞进罐子啦！' };
      }

      return { ok: true, message: '提交成功！快去叫爸爸妈妈点赞发金币吧！' };
    },

    approveTaskLog: async (logId, feedback) => {
      const state = get();
      const log = state.dailyTaskLogs.find((l) => l.id === logId);
      if (!log) return { ok: false, message: '未找到该任务记录' };
      if (log.status === 'approved') return { ok: false, message: '该任务已审核通过' };

      const task = state.tasks.find((t) => t.id === log.taskId);
      if (!task) return { ok: false, message: '未找到对应任务定义' };

      // 防通胀日上限核算（双轨：金币供庄园虚拟消费 + 荣誉星星供现实愿望兑换）
      const earnedToday = get().getTodayEarnedCoins('task_reward');
      const remainingCap = Math.max(0, state.parentSettings.dailyTaskCoinCap - earnedToday);
      const coinsAwarded = Math.min(task.coins, remainingCap);

      const dailyStarCap = state.parentSettings.dailyStarCap ?? 12;
      const earnedStarsToday = get().getTodayEarnedStars();
      const remainingStarCap = Math.max(0, dailyStarCap - earnedStarsToday);
      const baseStars = getTaskStarReward(task.difficulty);
      let starsAwarded = Math.min(baseStars, remainingStarCap);
      // 若金币已达上限且未发星，仍温柔奖励 1 颗鼓励星，绝不让孩子扫兴
      if (coinsAwarded < task.coins && starsAwarded === 0) {
        starsAwarded = 1;
      }

      const updatedLog: DailyTaskLog = {
        ...log,
        status: 'approved',
        reviewedAt: Date.now(),
        coinsAwarded,
        starsAwarded,
        celebrated: false,
        parentFeedback: feedback,
      };

      const nextLogs = state.dailyTaskLogs.map((l) => (l.id === logId ? updatedLog : l));
      set({ dailyTaskLogs: nextLogs });
      await db.dailyTaskLogs.put(updatedLog);

      if (coinsAwarded > 0) {
        await applyCoinDelta(coinsAwarded, 'task_reward', `完成任务：${task.title}`, logId);
      }

      // 累加荣誉星 & 浇水滴（每次完成任务 +1 水滴）
      let profile = {
        ...get().profile,
        honorStars: get().profile.honorStars + starsAwarded,
        waterDrops: Math.min(30, get().profile.waterDrops + 1),
      };

      const rewardParts: string[] = [];
      if (coinsAwarded > 0) rewardParts.push(`${coinsAwarded} 枚金币`);
      if (starsAwarded > 0) rewardParts.push(`${starsAwarded} 颗荣誉星星`);
      const voiceText =
        coinsAwarded > 0
          ? `太棒啦！完成${task.title}，获得 ${rewardParts.join('和 ')}，还有 1 滴小水滴！`
          : `太棒啦！今天金币罐已经装满啦，额外奖励你 ${starsAwarded} 颗闪亮的荣誉星星！`;

      const newCelebrations: CelebrationEvent[] = [
        {
          id: uid('cel'),
          title: task.title,
          coins: coinsAwarded,
          stars: starsAwarded,
          badgeIcon: task.icon,
          voiceText,
        },
      ];

      // 连续打卡里程碑判定（按今日审核通过数量）
      const todayApprovedCount = nextLogs.filter(
        (l) => l.date === state.today && l.status === 'approved',
      ).length;

      if (
        todayApprovedCount >= state.parentSettings.streakRequiredTasksPerDay &&
        profile.lastStreakDate !== state.today
      ) {
        const yesterday = getPreviousDateString(state.today);
        const dayBeforeYesterday = getPreviousDateString(yesterday);
        let nextStreak = 1;
        let nextShields = profile.streakShields;

        if (profile.lastStreakDate === yesterday) {
          nextStreak = profile.streakDays + 1;
        } else if (profile.lastStreakDate === dayBeforeYesterday && nextShields > 0) {
          // 自动使用一张免断签保护卡
          nextShields -= 1;
          nextStreak = profile.streakDays + 1;
        }

        profile = {
          ...profile,
          streakDays: nextStreak,
          lastStreakDate: state.today,
          streakShields: nextShields,
        };

        // 检查里程碑发奖（同时发放金币与荣誉星星）
        const claimedSet = new Set(profile.claimedStreakMilestones);
        for (const ms of STREAK_MILESTONES) {
          if (nextStreak >= ms.days && !claimedSet.has(ms.days)) {
            claimedSet.add(ms.days);
            const bonusStars = ms.bonusStars ?? 0;
            if (ms.grantShield) {
              profile = { ...profile, streakShields: profile.streakShields + 1 };
            }
            profile = {
              ...profile,
              honorStars: profile.honorStars + bonusStars,
              claimedStreakMilestones: Array.from(claimedSet),
            };
            set({ profile });
            await db.profile.put(profile);
            await applyCoinDelta(
              ms.bonusCoins,
              'streak_milestone',
              `连续打卡 ${ms.days} 天里程碑：${ms.title}`,
              `streak_${ms.days}`,
            );
            profile = get().profile;
            newCelebrations.push({
              id: uid('cel'),
              title: `连续打卡 ${ms.days} 天 · ${ms.title}`,
              coins: ms.bonusCoins,
              stars: bonusStars,
              badgeIcon: ms.badgeIcon,
              voiceText:
                bonusStars > 0
                  ? `哇塞！连续打卡 ${ms.days} 天啦，获得${ms.title}奖励 ${ms.bonusCoins} 枚金币和 ${bonusStars} 颗荣誉星星！`
                  : `哇塞！连续打卡 ${ms.days} 天啦，获得${ms.title}奖励 ${ms.bonusCoins} 枚金币！`,
            });
          }
        }
      }

      set((s) => ({
        profile,
        celebrationQueue: [...s.celebrationQueue, ...newCelebrations],
      }));
      await db.profile.put(profile);

      const summaryParts: string[] = [];
      if (coinsAwarded > 0) summaryParts.push(`${coinsAwarded} 金币`);
      if (starsAwarded > 0) summaryParts.push(`${starsAwarded} 荣誉星`);
      return {
        ok: true,
        message:
          coinsAwarded > 0
            ? `已通过，发放 ${summaryParts.join(' + ')}`
            : `已通过（今日任务金币已达上限，发放 ${starsAwarded} 颗荣誉星）`,
        data: { coinsAwarded, starsAwarded },
      };
    },

    approveAllPendingTasks: async () => {
      const pending = get().getPendingReviewLogs();
      let count = 0;
      let totalCoins = 0;
      let totalStars = 0;
      for (const log of pending) {
        const res = await get().approveTaskLog(log.id);
        if (res.ok) {
          count += 1;
          totalCoins += res.data?.coinsAwarded ?? 0;
          totalStars += res.data?.starsAwarded ?? 0;
        }
      }
      return {
        ok: true,
        message: `已一键通过 ${count} 项任务，共发放 ${totalCoins} 金币 + ${totalStars} 颗荣誉星`,
        data: { count, totalCoins, totalStars },
      };
    },

    rejectTaskLog: async (logId, feedback) => {
      const state = get();
      const log = state.dailyTaskLogs.find((l) => l.id === logId);
      if (!log) return { ok: false, message: '未找到该任务记录' };
      const updated: DailyTaskLog = {
        ...log,
        status: 'rejected',
        reviewedAt: Date.now(),
        parentFeedback: feedback || '再认真检查一下，加油哦！',
      };
      const nextLogs = state.dailyTaskLogs.map((l) => (l.id === logId ? updated : l));
      set({ dailyTaskLogs: nextLogs });
      await db.dailyTaskLogs.put(updated);
      return { ok: true, message: '已退回并鼓励孩子再接再厉' };
    },

    markTodayCelebrationsSeen: async () => {
      const state = get();
      const toMark = state.dailyTaskLogs.filter(
        (l) => l.status === 'approved' && !l.celebrated,
      );
      if (toMark.length === 0) return;
      const marked = toMark.map((l) => ({ ...l, celebrated: true }));
      const markedMap = new Map(marked.map((m) => [m.id, m]));
      const nextLogs = state.dailyTaskLogs.map((l) => markedMap.get(l.id) ?? l);
      set({ dailyTaskLogs: nextLogs });
      await db.dailyTaskLogs.bulkPut(marked);
    },

    giveParentBonusCoins: async (coins, reason) => {
      const amount = Math.floor(coins);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 200) {
        return { ok: false, message: '临时表扬金币需在 1 ~ 200 之间' };
      }
      const note = reason.trim() || '爸爸妈妈特别表扬';
      await applyCoinDelta(amount, 'parent_bonus', note);
      set((s) => ({
        celebrationQueue: [
          ...s.celebrationQueue,
          {
            id: uid('cel'),
            title: note,
            coins: amount,
            stars: 0,
            badgeIcon: '💖',
            voiceText: `哇！爸爸妈妈特别表扬你${note}，奖励 ${amount} 枚金币！`,
          },
        ],
      }));
      return { ok: true, message: `已发放特别表扬 ${amount} 金币` };
    },

    giveParentBonusStars: async (stars, reason) => {
      const amount = Math.floor(stars);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 50) {
        return { ok: false, message: '临时表扬荣誉星需在 1 ~ 50 之间' };
      }
      const note = reason.trim() || '爸爸妈妈特别表扬';
      const nextProfile: ChildProfile = {
        ...get().profile,
        honorStars: get().profile.honorStars + amount,
      };
      set((s) => ({
        profile: nextProfile,
        celebrationQueue: [
          ...s.celebrationQueue,
          {
            id: uid('cel'),
            title: note,
            coins: 0,
            stars: amount,
            badgeIcon: '🌟',
            voiceText: `哇！爸爸妈妈特别表扬你${note}，奖励 ${amount} 颗闪亮的荣誉星星！`,
          },
        ],
      }));
      await db.profile.put(nextProfile);
      return { ok: true, message: `已发放特别表扬 ${amount} 颗荣誉星` };
    },

    upsertTask: async (input) => {
      const state = get();
      const existing = input.id ? state.tasks.find((t) => t.id === input.id) : undefined;
      const nextTask: TaskItem = {
        ...input,
        id: existing ? existing.id : uid('task_custom'),
        sortOrder:
          input.sortOrder ??
          existing?.sortOrder ??
          (state.tasks.reduce((max, t) => Math.max(max, t.sortOrder), 0) + 1),
      };
      const nextTasks = existing
        ? state.tasks.map((t) => (t.id === nextTask.id ? nextTask : t))
        : [...state.tasks, nextTask];
      nextTasks.sort((a, b) => a.sortOrder - b.sortOrder);

      set({ tasks: nextTasks });
      await db.tasks.put(nextTask);
      await get().ensureDailyRefresh();
      return { ok: true, message: existing ? '任务已更新' : '新任务已发布', data: nextTask };
    },

    toggleTaskEnabled: async (taskId, enabled) => {
      const state = get();
      const target = state.tasks.find((t) => t.id === taskId);
      if (!target) return;
      const updated = { ...target, enabled };
      const nextTasks = state.tasks.map((t) => (t.id === taskId ? updated : t));
      set({ tasks: nextTasks });
      await db.tasks.put(updated);
      if (enabled) await get().ensureDailyRefresh();
    },

    deleteCustomTask: async (taskId) => {
      const state = get();
      const target = state.tasks.find((t) => t.id === taskId);
      if (!target) return { ok: false, message: '未找到该任务' };
      if (target.isBuiltIn) return { ok: false, message: '内置模板不可删除，可关闭开关隐藏' };
      const nextTasks = state.tasks.filter((t) => t.id !== taskId);
      set({ tasks: nextTasks });
      await db.tasks.delete(taskId);
      return { ok: true, message: '自定义任务已删除' };
    },

    // ========================================================================
    // Module 9: Real-World Rewards & Vouchers
    // ========================================================================
    redeemRealReward: async (rewardId) => {
      const state = get();
      const reward = state.realRewards.find((r) => r.id === rewardId);
      if (!reward || !reward.enabled) {
        return { ok: false, message: '这个奖励暂时没有开放哦' };
      }

      if (reward.limitPeriod !== 'none' && reward.limitCount > 0) {
        const used = get().getRewardPeriodUsedCount(reward);
        if (used >= reward.limitCount) {
          const periodLabel = reward.limitPeriod === 'daily' ? '今天' : '这周';
          return {
            ok: false,
            message: `${periodLabel}已经换过 ${used} 次啦，改天再来换吧！`,
          };
        }
      }

      const starCost = getRewardStarCost(reward);
      if (state.profile.honorStars < starCost) {
        const diff = starCost - state.profile.honorStars;
        return {
          ok: false,
          message: `还差 ${diff} 颗荣誉星星哦，认真完成小任务攒星星吧！`,
        };
      }

      const voucher: RewardVoucher = {
        id: uid('voucher'),
        rewardId: reward.id,
        titleSnapshot: reward.title,
        iconSnapshot: reward.icon,
        coinsSpent: 0,
        starsSpent: starCost,
        currency: 'stars',
        redeemedAt: Date.now(),
        redeemedDate: state.today,
        status: 'pending_fulfill',
      };

      const nextProfile: ChildProfile = {
        ...state.profile,
        honorStars: Math.max(0, state.profile.honorStars - starCost),
      };
      const nextVouchers = [voucher, ...state.rewardVouchers];
      set({ profile: nextProfile, rewardVouchers: nextVouchers });
      await Promise.all([db.profile.put(nextProfile), db.rewardVouchers.put(voucher)]);

      return {
        ok: true,
        message: `兑换成功！花了 ${starCost} 颗荣誉星星，快把「${reward.title}」小奖券拿给爸爸妈妈吧！`,
        data: voucher,
      };
    },

    fulfillVoucher: async (voucherId, parentNote) => {
      const state = get();
      const v = state.rewardVouchers.find((item) => item.id === voucherId);
      if (!v) return { ok: false, message: '未找到该奖券' };
      if (v.status !== 'pending_fulfill') return { ok: false, message: '该奖券已处理过' };

      const updated: RewardVoucher = {
        ...v,
        status: 'fulfilled',
        resolvedAt: Date.now(),
        parentNote,
      };
      const next = state.rewardVouchers.map((item) => (item.id === voucherId ? updated : item));
      set({ rewardVouchers: next });
      await db.rewardVouchers.put(updated);
      return { ok: true, message: `已核销兑现「${v.titleSnapshot}」` };
    },

    refundVoucher: async (voucherId, parentNote) => {
      const state = get();
      const v = state.rewardVouchers.find((item) => item.id === voucherId);
      if (!v) return { ok: false, message: '未找到该奖券' };
      if (v.status !== 'pending_fulfill') return { ok: false, message: '仅待兑现奖券可退回' };

      const isStarVoucher = v.currency === 'stars';
      const refundStars = v.starsSpent ?? v.coinsSpent;

      const updated: RewardVoucher = {
        ...v,
        status: 'refunded',
        resolvedAt: Date.now(),
        parentNote: parentNote || (isStarVoucher ? '家长退回并全额退还荣誉星星' : '家长退回并全额退还金币'),
      };
      const next = state.rewardVouchers.map((item) => (item.id === voucherId ? updated : item));

      if (isStarVoucher) {
        const nextProfile: ChildProfile = {
          ...state.profile,
          honorStars: state.profile.honorStars + refundStars,
        };
        set({ profile: nextProfile, rewardVouchers: next });
        await Promise.all([db.profile.put(nextProfile), db.rewardVouchers.put(updated)]);
        return { ok: true, message: `已取消奖券并全额退还 ${refundStars} 颗荣誉星` };
      }

      set({ rewardVouchers: next });
      await db.rewardVouchers.put(updated);
      await applyCoinDelta(
        v.coinsSpent,
        'real_reward_refund',
        `奖券退回全额返币：${v.titleSnapshot}`,
        v.id,
      );
      return { ok: true, message: `已取消奖券并全额退还 ${v.coinsSpent} 金币` };
    },

    upsertRealReward: async (input) => {
      const state = get();
      const existing = input.id ? state.realRewards.find((r) => r.id === input.id) : undefined;
      const starCost = getRewardStarCost(input);
      const nextReward: RealRewardItem = {
        ...input,
        coinsCost: starCost,
        starsCost: starCost,
        id: existing ? existing.id : uid('reward_custom'),
        sortOrder:
          input.sortOrder ??
          existing?.sortOrder ??
          (state.realRewards.reduce((max, r) => Math.max(max, r.sortOrder), 0) + 1),
      };
      const nextList = existing
        ? state.realRewards.map((r) => (r.id === nextReward.id ? nextReward : r))
        : [...state.realRewards, nextReward];
      nextList.sort((a, b) => a.sortOrder - b.sortOrder);

      set({ realRewards: nextList });
      await db.realRewards.put(nextReward);
      return { ok: true, message: existing ? '奖励已更新' : '新奖励已上架', data: nextReward };
    },

    toggleRealRewardEnabled: async (rewardId, enabled) => {
      const state = get();
      const target = state.realRewards.find((r) => r.id === rewardId);
      if (!target) return;
      const updated = { ...target, enabled };
      const next = state.realRewards.map((r) => (r.id === rewardId ? updated : r));
      set({ realRewards: next });
      await db.realRewards.put(updated);
    },

    deleteCustomRealReward: async (rewardId) => {
      const state = get();
      const target = state.realRewards.find((r) => r.id === rewardId);
      if (!target) return { ok: false, message: '未找到该奖励' };
      const next = state.realRewards.filter((r) => r.id !== rewardId);
      set({ realRewards: next });
      await db.realRewards.delete(rewardId);
      return { ok: true, message: '奖励已删除' };
    },

    // ========================================================================
    // Module 3: Avatar
    // ========================================================================
    buyAvatarItem: async (itemId) => {
      const state = get();
      const item = AVATAR_MAP.get(itemId);
      if (!item) return { ok: false, message: '未找到这件装扮' };
      if (state.inventory.avatarItemIds.includes(itemId)) {
        return { ok: false, message: '已经拥有这件装扮啦！' };
      }
      if (state.profile.coins < item.price) {
        return {
          ok: false,
          message: `还差 ${item.price - state.profile.coins} 枚金币哦，再做一个小任务就能买啦！`,
        };
      }
      if (item.price > 0) {
        await applyCoinDelta(-item.price, 'avatar_buy', `解锁装扮：${item.name}`, item.id);
      }
      const nextInv: GameInventory = {
        ...get().inventory,
        avatarItemIds: [...get().inventory.avatarItemIds, itemId],
      };
      set({ inventory: nextInv });
      await db.inventory.put(nextInv);
      await get().equipAvatarItem(itemId);
      return { ok: true, message: `解锁并穿上「${item.name}」啦！` };
    },

    equipAvatarItem: async (itemId) => {
      const state = get();
      const item = AVATAR_MAP.get(itemId);
      if (!item) return { ok: false, message: '未找到这件装扮' };
      if (!state.inventory.avatarItemIds.includes(itemId) && !item.isDefault) {
        return { ok: false, message: '还没解锁这件装扮哦' };
      }

      const eq: EquippedAvatar = { ...state.equippedAvatar };
      if (item.slot === 'dress') {
        eq.dress = item.id;
        eq.top = null;
        eq.bottom = null;
      } else if (item.slot === 'top') {
        eq.dress = null;
        eq.top = item.id;
        if (!eq.bottom) {
          const defaultBottom = AVATAR_CATALOG.find((a) => a.slot === 'bottom' && a.isDefault);
          eq.bottom = defaultBottom?.id ?? 'avatar_bottom_denim';
        }
      } else if (item.slot === 'bottom') {
        eq.dress = null;
        eq.bottom = item.id;
        if (!eq.top) {
          const defaultTop = AVATAR_CATALOG.find((a) => a.slot === 'top' && a.isDefault);
          eq.top = defaultTop?.id ?? 'avatar_top_cream';
        }
      } else if (item.slot === 'hair') {
        eq.hair = item.id;
      } else if (item.slot === 'shoes') {
        eq.shoes = item.id;
      } else if (item.slot === 'headwear') {
        eq.headwear = eq.headwear === item.id ? null : item.id;
      } else if (item.slot === 'accessory') {
        eq.accessory = eq.accessory === item.id ? null : item.id;
      }

      set({ equippedAvatar: eq });
      await db.equippedAvatar.put({ id: 'primary', ...eq });
      return { ok: true, message: item.voiceText };
    },

    unequipAvatarSlot: async (slot) => {
      const eq: EquippedAvatar = { ...get().equippedAvatar, [slot]: null };
      set({ equippedAvatar: eq });
      await db.equippedAvatar.put({ id: 'primary', ...eq });
    },

    // ========================================================================
    // Module 4: Pets
    // ========================================================================
    adoptPet: async (speciesId) => {
      const state = get();
      const def = PET_SPECIES_MAP.get(speciesId);
      if (!def) return { ok: false, message: '未找到这只小宠物' };
      if (state.pets.some((p) => p.speciesId === speciesId)) {
        return { ok: false, message: '已经领养过这只小宠物啦！' };
      }
      if (state.profile.coins < def.adoptPrice) {
        return {
          ok: false,
          message: `还差 ${def.adoptPrice - state.profile.coins} 枚金币才能领养${def.name}哦！`,
        };
      }
      if (def.adoptPrice > 0) {
        await applyCoinDelta(-def.adoptPrice, 'pet_adopt', `领养萌宠：${def.name}`, speciesId);
      }
      const newPet: OwnedPet = {
        speciesId,
        nickname: def.name,
        adoptedAt: Date.now(),
        hunger: 90,
        cleanliness: 95,
        intimacy: 20,
        intimacyLevel: 1,
        equippedSkinId: null,
        lastUpdatedAt: Date.now(),
        isActiveCompanion: false,
      };
      const nextPets = [...get().pets, newPet];
      set({ pets: nextPets });
      await db.pets.put(newPet);
      await get().setActiveCompanion(speciesId);
      return { ok: true, message: def.voiceText };
    },

    setActiveCompanion: async (speciesId) => {
      const nextPets = get().pets.map((p) => ({
        ...p,
        isActiveCompanion: p.speciesId === speciesId,
      }));
      set({ pets: nextPets });
      await db.pets.bulkPut(nextPets);
    },

    buyPetCareItem: async (careId) => {
      const item = PET_CARE_SHOP.find((i) => i.id === careId);
      if (!item) return { ok: false, message: '未找到该护理用品' };
      if (get().profile.coins < item.price) {
        return { ok: false, message: `还差 ${item.price - get().profile.coins} 枚金币哦！` };
      }
      await applyCoinDelta(-item.price, 'pet_care_buy', `购买${item.name}`, careId);
      const inv = get().inventory;
      const nextInv: GameInventory = {
        ...inv,
        petSnacks: careId === 'pet_snack' ? inv.petSnacks + 1 : inv.petSnacks,
        soapBubbles: careId === 'soap_bubble' ? inv.soapBubbles + 1 : inv.soapBubbles,
      };
      set({ inventory: nextInv });
      await db.inventory.put(nextInv);
      return { ok: true, message: `买到 1 份${item.name}啦！` };
    },

    feedPetWithSnack: async (speciesId) => {
      const state = get();
      const pet = state.pets.find((p) => p.speciesId === speciesId);
      if (!pet) return { ok: false, message: '还没领养这只小宠物哦' };
      if (state.inventory.petSnacks <= 0) {
        return { ok: false, message: '小饼干吃完啦，去买一点吧！' };
      }
      const nextIntimacy = Math.min(1000, pet.intimacy + 12);
      const updatedPet: OwnedPet = {
        ...pet,
        hunger: Math.min(100, pet.hunger + 30),
        intimacy: nextIntimacy,
        intimacyLevel: computeIntimacyLevel(nextIntimacy),
        lastUpdatedAt: Date.now(),
      };
      const nextInv: GameInventory = {
        ...state.inventory,
        petSnacks: state.inventory.petSnacks - 1,
      };
      const nextPets = state.pets.map((p) => (p.speciesId === speciesId ? updatedPet : p));
      set({ pets: nextPets, inventory: nextInv });
      await Promise.all([db.pets.put(updatedPet), db.inventory.put(nextInv)]);
      return { ok: true, message: `${pet.nickname}吃得好开心，好感度上升啦！` };
    },

    feedPetWithCrop: async (speciesId, cropId) => {
      const state = get();
      const pet = state.pets.find((p) => p.speciesId === speciesId);
      const def = PET_SPECIES_MAP.get(speciesId);
      const crop = CROP_MAP.get(cropId);
      if (!pet || !def || !crop) return { ok: false, message: '喂食信息无效' };
      const count = state.inventory.harvestedCrops[cropId] ?? 0;
      if (count <= 0) return { ok: false, message: `背包里还没有${crop.name}哦，去菜地种种吧！` };

      const isFav = def.favoriteCropId === cropId;
      const intimacyGain = isFav ? crop.petIntimacyBonus * 2 : crop.petIntimacyBonus;
      const nextIntimacy = Math.min(1000, pet.intimacy + intimacyGain);

      const updatedPet: OwnedPet = {
        ...pet,
        hunger: Math.min(100, pet.hunger + crop.petHungerBonus),
        intimacy: nextIntimacy,
        intimacyLevel: computeIntimacyLevel(nextIntimacy),
        lastUpdatedAt: Date.now(),
      };
      const nextInv: GameInventory = {
        ...state.inventory,
        harvestedCrops: {
          ...state.inventory.harvestedCrops,
          [cropId]: count - 1,
        },
      };
      const nextPets = state.pets.map((p) => (p.speciesId === speciesId ? updatedPet : p));
      set({ pets: nextPets, inventory: nextInv });
      await Promise.all([db.pets.put(updatedPet), db.inventory.put(nextInv)]);
      return {
        ok: true,
        message: isFav
          ? `哇！${crop.name}是${pet.nickname}的最爱，亲密度翻倍上涨！`
          : `${pet.nickname}吃掉了香甜的${crop.name}，开心极了！`,
      };
    },

    bathPet: async (speciesId) => {
      const state = get();
      const pet = state.pets.find((p) => p.speciesId === speciesId);
      if (!pet) return { ok: false, message: '还没领养这只小宠物哦' };
      if (state.inventory.soapBubbles <= 0) {
        return { ok: false, message: '泡泡沐浴露用完啦，去买一瓶吧！' };
      }
      const nextIntimacy = Math.min(1000, pet.intimacy + 10);
      const updatedPet: OwnedPet = {
        ...pet,
        cleanliness: Math.min(100, pet.cleanliness + 35),
        intimacy: nextIntimacy,
        intimacyLevel: computeIntimacyLevel(nextIntimacy),
        lastUpdatedAt: Date.now(),
      };
      const nextInv: GameInventory = {
        ...state.inventory,
        soapBubbles: state.inventory.soapBubbles - 1,
      };
      const nextPets = state.pets.map((p) => (p.speciesId === speciesId ? updatedPet : p));
      set({ pets: nextPets, inventory: nextInv });
      await Promise.all([db.pets.put(updatedPet), db.inventory.put(nextInv)]);
      return { ok: true, message: `${pet.nickname}洗得香喷喷、亮晶晶的！` };
    },

    petTouchInteract: async (speciesId) => {
      const state = get();
      const pet = state.pets.find((p) => p.speciesId === speciesId);
      if (!pet) return { ok: false, message: '还没领养这只小宠物哦' };
      const nextIntimacy = Math.min(1000, pet.intimacy + 5);
      const updatedPet: OwnedPet = {
        ...pet,
        intimacy: nextIntimacy,
        intimacyLevel: computeIntimacyLevel(nextIntimacy),
        lastUpdatedAt: Date.now(),
      };
      const nextPets = state.pets.map((p) => (p.speciesId === speciesId ? updatedPet : p));
      set({ pets: nextPets });
      await db.pets.put(updatedPet);
      return { ok: true, message: `${pet.nickname}蹭了蹭你的小手，好喜欢你呀！` };
    },

    buyPetSkin: async (skinId) => {
      const state = get();
      const skin = PET_SKIN_MAP.get(skinId);
      if (!skin) return { ok: false, message: '未找到这款宠物装扮' };
      if (state.inventory.petSkinIds.includes(skinId)) {
        return { ok: false, message: '已经拥有这款宠物装扮啦！' };
      }
      if (state.profile.coins < skin.price) {
        return { ok: false, message: `还差 ${skin.price - state.profile.coins} 枚金币哦！` };
      }
      await applyCoinDelta(-skin.price, 'pet_skin_buy', `购买宠物皮肤：${skin.name}`, skinId);
      const nextInv: GameInventory = {
        ...get().inventory,
        petSkinIds: [...get().inventory.petSkinIds, skinId],
      };
      set({ inventory: nextInv });
      await db.inventory.put(nextInv);
      return { ok: true, message: `买到「${skin.name}」啦，快给小宠物戴上吧！` };
    },

    equipPetSkin: async (speciesId, skinId) => {
      const state = get();
      const pet = state.pets.find((p) => p.speciesId === speciesId);
      if (!pet) return { ok: false, message: '未找到小宠物' };
      if (skinId) {
        const skin = PET_SKIN_MAP.get(skinId);
        if (!skin || !state.inventory.petSkinIds.includes(skinId)) {
          return { ok: false, message: '还没解锁这款皮肤哦' };
        }
        if (skin.speciesId !== 'all' && skin.speciesId !== speciesId) {
          return { ok: false, message: '这款皮肤是其他小伙伴专属的哦' };
        }
      }
      const updatedPet: OwnedPet = { ...pet, equippedSkinId: skinId };
      const nextPets = state.pets.map((p) => (p.speciesId === speciesId ? updatedPet : p));
      set({ pets: nextPets });
      await db.pets.put(updatedPet);
      return { ok: true, message: skinId ? '换上新皮肤真帅气！' : '已取下宠物装扮' };
    },

    // ========================================================================
    // Module 5: Home Room Grid
    // ========================================================================
    buyFurniture: async (itemId) => {
      const state = get();
      const item = FURNITURE_MAP.get(itemId);
      if (!item) return { ok: false, message: '未找到这件家具' };
      if (state.profile.coins < item.price) {
        return { ok: false, message: `还差 ${item.price - state.profile.coins} 枚金币才能买${item.name}哦！` };
      }
      await applyCoinDelta(-item.price, 'furniture_buy', `购买家具：${item.name}`, itemId);
      const inv = get().inventory;
      const nextInv: GameInventory = {
        ...inv,
        furnitureOwned: {
          ...inv.furnitureOwned,
          [itemId]: (inv.furnitureOwned[itemId] ?? 0) + 1,
        },
      };
      set({ inventory: nextInv });
      await db.inventory.put(nextInv);
      return { ok: true, message: `买到「${item.name}」啦，快摆进小屋看看吧！` };
    },

    placeFurnitureFromInventory: async (itemId, preferredPos) => {
      const state = get();
      const item = FURNITURE_MAP.get(itemId);
      if (!item) return { ok: false, message: '未找到家具定义' };
      const ownedQty = state.inventory.furnitureOwned[itemId] ?? 0;
      const placedQty = state.roomLayout.filter((p) => p.itemId === itemId).length;
      if (placedQty >= ownedQty) {
        return { ok: false, message: '仓库里没有多余的这件家具啦' };
      }

      let targetPos: { x: number; y: number } | null = null;
      if (
        preferredPos &&
        !hasGridCollision({ item, x: preferredPos.x, y: preferredPos.y }, state.roomLayout, FURNITURE_MAP)
      ) {
        targetPos = preferredPos;
      } else {
        targetPos = findFirstFreeSlot(item, state.roomLayout, FURNITURE_MAP);
      }

      if (!targetPos) {
        return { ok: false, message: '房间里放不下啦，先收起一件家具腾出空位吧！' };
      }

      const placed: PlacedFurniture = {
        instanceId: uid('fur'),
        itemId,
        layer: item.layer,
        x: targetPos.x,
        y: targetPos.y,
        flipped: false,
        rotation: 0,
      };
      const nextLayout = [...state.roomLayout, placed];
      set({ roomLayout: nextLayout });
      await db.roomLayout.put(placed);
      await checkAndGrantRoomSetBonuses(nextLayout);
      return { ok: true, message: `放好「${item.name}」啦！`, data: placed };
    },

    movePlacedFurniture: async (instanceId, x, y) => {
      const state = get();
      const existing = state.roomLayout.find((p) => p.instanceId === instanceId);
      if (!existing) return { ok: false, message: '未找到家具实例' };
      const item = FURNITURE_MAP.get(existing.itemId);
      if (!item) return { ok: false, message: '未找到家具定义' };

      if (
        hasGridCollision(
          { instanceId, item, x, y, rotation: existing.rotation },
          state.roomLayout,
          FURNITURE_MAP,
        )
      ) {
        return { ok: false, message: '这里已经有别的家具挡住啦！' };
      }

      const updated: PlacedFurniture = { ...existing, x, y };
      const nextLayout = state.roomLayout.map((p) => (p.instanceId === instanceId ? updated : p));
      set({ roomLayout: nextLayout });
      await db.roomLayout.put(updated);
      return { ok: true, message: '摆好新位置啦！' };
    },

    flipPlacedFurniture: async (instanceId) => {
      return get().rotatePlacedFurniture(instanceId);
    },

    rotatePlacedFurniture: async (instanceId) => {
      const state = get();
      const existing = state.roomLayout.find((p) => p.instanceId === instanceId);
      if (!existing) return { ok: false, message: '未找到家具实例' };
      const item = FURNITURE_MAP.get(existing.itemId);
      if (!item || item.layer === 'wall_back' || !item.canFlip) {
        return { ok: false, message: '挂在墙上的装饰不需要旋转哦！' };
      }
      const nextRot = normalizeRotation((existing.rotation ?? 0) + 1);
      const slot = findNearestRotationSlot(existing, item, nextRot, state.roomLayout, FURNITURE_MAP);
      if (!slot) {
        return { ok: false, message: '周围有点挤转不开啦，先拖到空一点的地方再转吧！' };
      }
      const updated: PlacedFurniture = {
        ...existing,
        x: slot.x,
        y: slot.y,
        flipped: false,
        rotation: nextRot,
      };
      const nextLayout = state.roomLayout.map((p) => (p.instanceId === instanceId ? updated : p));
      set({ roomLayout: nextLayout });
      await db.roomLayout.put(updated);
      const labels = ['朝向前方', '顺时针转 90°', '朝向后方', '顺时针转 270°'];
      return { ok: true, message: `转好方向啦（${labels[nextRot]}）！` };
    },

    removePlacedFurniture: async (instanceId) => {
      const nextLayout = get().roomLayout.filter((p) => p.instanceId !== instanceId);
      set({ roomLayout: nextLayout });
      await db.roomLayout.delete(instanceId);
      return { ok: true, message: '已收回仓库！' };
    },

    clearRoomToInventory: async () => {
      set({ roomLayout: [] });
      await db.roomLayout.clear();
    },

    cookDish: async (recipeId) => {
      const state = get();
      const recipe = KITCHEN_RECIPE_MAP.get(recipeId);
      if (!recipe) return { ok: false, message: '没有找到这道美食食谱哦' };

      const nextHarvested = { ...state.inventory.harvestedCrops };
      if (recipe.cropId && recipe.cropQty > 0) {
        const have = nextHarvested[recipe.cropId] ?? 0;
        if (have < recipe.cropQty) {
          const cropName = CROP_MAP.get(recipe.cropId)?.name ?? '果果';
          return {
            ok: false,
            message: `还缺 ${recipe.cropQty} 个${cropName}哦，去菜地摘一点，或者先烤免费的小熊黄油曲奇吧！`,
          };
        }
        nextHarvested[recipe.cropId] = have - recipe.cropQty;
      }

      const prevDishes = state.inventory.cookedDishes ?? {};
      const nextDishes = {
        ...prevDishes,
        [recipe.id]: (prevDishes[recipe.id] ?? 0) + 1,
      };
      const nextInv: GameInventory = {
        ...state.inventory,
        harvestedCrops: nextHarvested,
        cookedDishes: nextDishes,
      };
      set({ inventory: nextInv });
      await db.inventory.put(nextInv);
      return {
        ok: true,
        message: recipe.doneVoice,
        data: recipe,
      };
    },

    serveDish: async (recipeId, mode, targetSpeciesId) => {
      const state = get();
      const recipe = KITCHEN_RECIPE_MAP.get(recipeId);
      if (!recipe) return { ok: false, message: '没有找到这道美食哦' };

      const prevDishes = state.inventory.cookedDishes ?? {};
      const count = prevDishes[recipe.id] ?? 0;
      if (count <= 0) {
        return { ok: false, message: '小冰箱里还没有这道美食，先去小灶台做一份吧！' };
      }

      const nextDishes = { ...prevDishes, [recipe.id]: count - 1 };
      const nextInv: GameInventory = {
        ...state.inventory,
        cookedDishes: nextDishes,
      };

      const activePet =
        (targetSpeciesId ? state.pets.find((p) => p.speciesId === targetSpeciesId) : undefined) ??
        state.pets.find((p) => p.isActiveCompanion) ??
        state.pets[0];
      if (!activePet) {
        set({ inventory: nextInv });
        await db.inventory.put(nextInv);
        return {
          ok: true,
          message: `啊呜啊呜～${recipe.name}真好吃！`,
          data: { recipe },
        };
      }

      const species = PET_SPECIES_MAP.get(activePet.speciesId);
      const isFav = Boolean(recipe.cropId && species?.favoriteCropId === recipe.cropId);
      const hungerGain = Math.round(recipe.petHungerBonus * (isFav ? 1.3 : 1));
      const intimacyGain = Math.round(recipe.petIntimacyBonus * (isFav ? 1.4 : 1));
      const nextIntimacy = Math.min(1000, activePet.intimacy + intimacyGain);
      const updatedPet: OwnedPet = {
        ...activePet,
        hunger: Math.min(100, activePet.hunger + hungerGain),
        intimacy: nextIntimacy,
        intimacyLevel: computeIntimacyLevel(nextIntimacy),
        lastUpdatedAt: Date.now(),
      };
      const nextPets = state.pets.map((p) =>
        p.speciesId === activePet.speciesId ? updatedPet : p,
      );

      set({ inventory: nextInv, pets: nextPets });
      await Promise.all([db.inventory.put(nextInv), db.pets.put(updatedPet)]);

      const msg =
        mode === 'table'
          ? isFav
            ? `端上小餐桌啦！${activePet.nickname}吃到最爱的${recipe.name}，开心得直冒爱心，亲密度 +${intimacyGain}！`
            : `和小女孩、${activePet.nickname}围坐餐桌一起享用${recipe.name}，香香甜甜，亲密度 +${intimacyGain}！`
          : isFav
            ? `${activePet.nickname}一口吃掉最爱的${recipe.name}！饱食度 +${hungerGain}，亲密度 +${intimacyGain}！`
            : `${activePet.nickname}开心地吃完了${recipe.name}，直夸你是小小大厨师！`;

      return {
        ok: true,
        message: msg,
        data: { recipe, petName: activePet.nickname },
      };
    },

    // --- Module 5B: Study Corner Educational Toys (Batch 11) ---
    saveEaselArtwork: async (dataUrl, title) => {
      const state = get();
      const prevGallery = state.inventory.easelGallery ?? [];
      const artwork: EaselArtwork = {
        id: uid('art'),
        title: title?.trim() || `我的小画作 #${prevGallery.length + 1}`,
        dataUrl,
        createdAt: Date.now(),
      };
      const nextGallery = [artwork, ...prevGallery].slice(0, 8);
      const nextInv: GameInventory = {
        ...state.inventory,
        easelArtworkDataUrl: dataUrl,
        easelGallery: nextGallery,
      };
      set({ inventory: nextInv });
      await db.inventory.put(nextInv);
      return {
        ok: true,
        message: '哇！你的大作已经稳稳挂到小屋的 3D 画架上啦！',
        data: artwork,
      };
    },

    selectEaselArtwork: async (artworkId) => {
      const state = get();
      if (!artworkId) {
        const nextInv: GameInventory = {
          ...state.inventory,
          easelArtworkDataUrl: null,
        };
        set({ inventory: nextInv });
        await db.inventory.put(nextInv);
        return { ok: true, message: '3D 画架换上干净的新画纸啦！' };
      }
      const found = (state.inventory.easelGallery ?? []).find((a) => a.id === artworkId);
      if (!found) return { ok: false, message: '没有找到这幅画作哦' };
      const nextInv: GameInventory = {
        ...state.inventory,
        easelArtworkDataUrl: found.dataUrl,
      };
      set({ inventory: nextInv });
      await db.inventory.put(nextInv);
      return { ok: true, message: `已经把「${found.title}」挂上小屋画架啦！` };
    },

    deleteEaselArtwork: async (artworkId) => {
      const state = get();
      const prevGallery = state.inventory.easelGallery ?? [];
      const target = prevGallery.find((a) => a.id === artworkId);
      const nextGallery = prevGallery.filter((a) => a.id !== artworkId);
      const nextActive =
        target && state.inventory.easelArtworkDataUrl === target.dataUrl
          ? (nextGallery[0]?.dataUrl ?? null)
          : state.inventory.easelArtworkDataUrl ?? null;
      const nextInv: GameInventory = {
        ...state.inventory,
        easelArtworkDataUrl: nextActive,
        easelGallery: nextGallery,
      };
      set({ inventory: nextInv });
      await db.inventory.put(nextInv);
      return { ok: true, message: '已从画廊收起这幅画作！' };
    },

    markBookCompleted: async (bookId, title) => {
      const state = get();
      const prev = state.inventory.completedBookIds ?? [];
      const nextIds = prev.includes(bookId) ? prev : [...prev, bookId];
      if (nextIds !== prev) {
        const nextInv: GameInventory = {
          ...state.inventory,
          completedBookIds: nextIds,
        };
        set({ inventory: nextInv });
        await db.inventory.put(nextInv);
      }
      return get().claimStudyStarReward(`读完《${title}》`);
    },

    markCharMastered: async (charId) => {
      const state = get();
      const prev = state.inventory.masteredCharIds ?? [];
      if (prev.includes(charId)) return { ok: true, message: '这个字宝宝已经认识啦！' };
      const nextInv: GameInventory = {
        ...state.inventory,
        masteredCharIds: [...prev, charId],
      };
      set({ inventory: nextInv });
      await db.inventory.put(nextInv);
      return { ok: true, message: '又点亮一个新字宝宝啦！' };
    },

    claimStudyStarReward: async (activityName) => {
      const state = get();
      const DAILY_STUDY_STAR_LIMIT = 3;
      const sameDay = state.inventory.studyStarDate === state.today;
      const used = sameDay ? (state.inventory.studyStarsToday ?? 0) : 0;
      if (used >= DAILY_STUDY_STAR_LIMIT) {
        return {
          ok: true,
          message: `太厉害啦，完成「${activityName}」！今天已经集齐 ${DAILY_STUDY_STAR_LIMIT} 颗启蒙小星星，你是最棒的小小学霸！`,
          data: { starAwarded: false },
        };
      }
      const nextInv: GameInventory = {
        ...state.inventory,
        studyStarDate: state.today,
        studyStarsToday: used + 1,
      };
      const nextProfile: ChildProfile = {
        ...state.profile,
        honorStars: state.profile.honorStars + 1,
      };
      set({ inventory: nextInv, profile: nextProfile });
      await Promise.all([db.inventory.put(nextInv), db.profile.put(nextProfile)]);
      return {
        ok: true,
        message: `哇！完成「${activityName}」，奖励你 1 颗亮晶晶的启蒙荣誉星星！（今日 ${used + 1}/${DAILY_STUDY_STAR_LIMIT}）`,
        data: { starAwarded: true },
      };
    },

    // ========================================================================
    // Module 6: Garden
    // ========================================================================
    unlockGardenPlot: async (plotIndex) => {
      const state = get();
      const plot = state.gardenPlots.find((p) => p.plotIndex === plotIndex);
      if (!plot) return { ok: false, message: '未找到这块菜地' };
      if (plot.unlocked) return { ok: false, message: '这块地已经开垦过啦！' };
      if (state.profile.coins < plot.unlockPrice) {
        return { ok: false, message: `开垦新菜地还差 ${plot.unlockPrice - state.profile.coins} 枚金币哦！` };
      }
      await applyCoinDelta(-plot.unlockPrice, 'plot_unlock', `扩建第 ${plotIndex + 1} 块菜地`, `plot_${plotIndex}`);
      const updated: GardenPlotState = { ...plot, unlocked: true, unlockPrice: 0 };
      const nextPlots = state.gardenPlots.map((p) => (p.plotIndex === plotIndex ? updated : p));
      set({ gardenPlots: nextPlots });
      await db.gardenPlots.put(updated);
      return { ok: true, message: '新菜地开垦成功，快去种喜欢的水果吧！' };
    },

    buySeed: async (cropId, qty = 1) => {
      const crop = CROP_MAP.get(cropId);
      const count = Math.max(1, Math.floor(qty));
      if (!crop) return { ok: false, message: '未找到这种种子' };
      const cost = crop.seedPrice * count;
      if (get().profile.coins < cost) {
        return { ok: false, message: `买种子还差 ${cost - get().profile.coins} 枚金币哦！` };
      }
      await applyCoinDelta(-cost, 'seed_buy', `购买 ${crop.name}种子 ×${count}`, cropId);
      const inv = get().inventory;
      const nextInv: GameInventory = {
        ...inv,
        seeds: {
          ...inv.seeds,
          [cropId]: (inv.seeds[cropId] ?? 0) + count,
        },
      };
      set({ inventory: nextInv });
      await db.inventory.put(nextInv);
      return { ok: true, message: `买到 ${count} 颗${crop.name}种子啦！` };
    },

    plantSeed: async (plotIndex, cropId) => {
      const state = get();
      const plot = state.gardenPlots.find((p) => p.plotIndex === plotIndex);
      const crop = CROP_MAP.get(cropId);
      if (!plot || !crop) return { ok: false, message: '地块或种子无效' };
      if (!plot.unlocked) return { ok: false, message: '这块地还没开垦哦' };
      if (plot.cropId) return { ok: false, message: '这块地已经种上宝宝啦！' };
      const seedQty = state.inventory.seeds[cropId] ?? 0;
      if (seedQty <= 0) return { ok: false, message: `没有${crop.name}种子啦，先去买几颗吧！` };

      const updatedPlot: GardenPlotState = {
        ...plot,
        cropId,
        plantedAt: Date.now(),
        waterCount: 0,
        lastWateredAt: null,
        boostedMinutes: 0,
      };
      const nextInv: GameInventory = {
        ...state.inventory,
        seeds: {
          ...state.inventory.seeds,
          [cropId]: seedQty - 1,
        },
      };
      const nextPlots = state.gardenPlots.map((p) => (p.plotIndex === plotIndex ? updatedPlot : p));
      set({ gardenPlots: nextPlots, inventory: nextInv });
      await Promise.all([db.gardenPlots.put(updatedPlot), db.inventory.put(nextInv)]);
      return { ok: true, message: `种下${crop.name}种子啦，记得浇水哦！` };
    },

    waterPlot: async (plotIndex) => {
      const state = get();
      const plot = state.gardenPlots.find((p) => p.plotIndex === plotIndex);
      if (!plot || !plot.cropId) return { ok: false, message: '先种下种子再浇水哦！' };
      const crop = CROP_MAP.get(plot.cropId);
      if (!crop) return { ok: false, message: '未找到作物定义' };
      const snap = computePlotGrowth(plot, crop);
      if (snap.isRipe) return { ok: false, message: `${crop.name}已经成熟啦，快采摘吧！` };
      if (state.profile.waterDrops <= 0) {
        return { ok: false, message: '水壶空啦！完成打卡任务就能得到新水滴哦！' };
      }

      const updatedPlot: GardenPlotState = {
        ...plot,
        waterCount: plot.waterCount + 1,
        lastWateredAt: Date.now(),
        boostedMinutes: plot.boostedMinutes + crop.waterSkipMinutes,
      };
      const nextProfile: ChildProfile = {
        ...state.profile,
        waterDrops: state.profile.waterDrops - 1,
      };
      const nextPlots = state.gardenPlots.map((p) => (p.plotIndex === plotIndex ? updatedPlot : p));
      set({ gardenPlots: nextPlots, profile: nextProfile });
      await Promise.all([db.gardenPlots.put(updatedPlot), db.profile.put(nextProfile)]);

      const afterSnap = computePlotGrowth(updatedPlot, crop);
      return {
        ok: true,
        message: afterSnap.isRipe
          ? `哗啦啦！${crop.name}喝饱水成熟啦，快摘下来吧！`
          : `浇水成功，${crop.name}又长高了一点点！`,
      };
    },

    harvestPlot: async (plotIndex) => {
      const state = get();
      const plot = state.gardenPlots.find((p) => p.plotIndex === plotIndex);
      if (!plot || !plot.cropId) return { ok: false, message: '这块地还是空的哦' };
      const crop = CROP_MAP.get(plot.cropId);
      if (!crop) return { ok: false, message: '未找到作物定义' };
      const snap = computePlotGrowth(plot, crop);
      if (!snap.isRipe) {
        return { ok: false, message: `${crop.name}还要再长 ${snap.remainingMinutes} 分钟才熟哦！` };
      }

      const harvestedCropId = plot.cropId;
      const clearedPlot: GardenPlotState = {
        ...plot,
        cropId: null,
        plantedAt: null,
        waterCount: 0,
        lastWateredAt: null,
        boostedMinutes: 0,
      };
      const nextInv: GameInventory = {
        ...state.inventory,
        harvestedCrops: {
          ...state.inventory.harvestedCrops,
          [harvestedCropId]: (state.inventory.harvestedCrops[harvestedCropId] ?? 0) + 1,
        },
      };
      const nextPlots = state.gardenPlots.map((p) => (p.plotIndex === plotIndex ? clearedPlot : p));
      set({ gardenPlots: nextPlots, inventory: nextInv });
      await Promise.all([db.gardenPlots.put(clearedPlot), db.inventory.put(nextInv)]);
      return {
        ok: true,
        message: `大丰收！摘到一颗香甜的${crop.name}，放进小背包啦！`,
        data: { cropId: harvestedCropId },
      };
    },

    sellHarvestedCrop: async (cropId, qty = 1) => {
      const state = get();
      const crop = CROP_MAP.get(cropId);
      const count = Math.max(1, Math.floor(qty));
      if (!crop) return { ok: false, message: '未找到作物' };
      const owned = state.inventory.harvestedCrops[cropId] ?? 0;
      if (owned < count) return { ok: false, message: `背包里${crop.name}不够啦` };

      // 农场日售卖防通胀上限校验
      const earnedFarmToday = get().getTodayEarnedCoins('farm_sell');
      const remainingCap = Math.max(0, state.parentSettings.dailyFarmCoinCap - earnedFarmToday);
      if (remainingCap <= 0) {
        return {
          ok: false,
          message: '小熊商人今天收购满啦！可以把果子留着喂小宠物，明天再来卖哦！',
        };
      }

      const rawValue = crop.sellPrice * count;
      const coinsEarned = Math.min(rawValue, remainingCap);
      const nextInv: GameInventory = {
        ...state.inventory,
        harvestedCrops: {
          ...state.inventory.harvestedCrops,
          [cropId]: owned - count,
        },
      };
      set({ inventory: nextInv });
      await db.inventory.put(nextInv);
      await applyCoinDelta(coinsEarned, 'farm_sell', `出售 ${crop.name} ×${count}`, cropId);

      return {
        ok: true,
        message:
          coinsEarned < rawValue
            ? `卖出${crop.name}获得 ${coinsEarned} 枚金币（达到今日农场兑换上限）！`
            : `卖出${crop.name}获得 ${coinsEarned} 枚金币啦！`,
        data: { coinsEarned },
      };
    },

    // ========================================================================
    // Module 8: Parent PIN, Settings, Backup & CSV
    // ========================================================================
    setupParentPin: async (pin, securityQuestion, securityAnswer) => {
      if (!/^\d{4}$/.test(pin)) {
        return { ok: false, message: '请输入 4 位数字密码' };
      }
      if (!securityQuestion.trim() || !securityAnswer.trim()) {
        return { ok: false, message: '请填写安全问题与答案，方便忘记密码时本地找回' };
      }
      const next: ParentSettings = {
        ...get().parentSettings,
        pinHash: hashPin(pin),
        securityQuestion: securityQuestion.trim(),
        securityAnswerHash: hashSecurityAnswer(securityAnswer),
      };
      set({ parentSettings: next });
      await db.parentSettings.put(next);
      return { ok: true, message: '家长密码设置成功！' };
    },

    verifyParentPin: (pin) => {
      const hash = get().parentSettings.pinHash;
      if (!hash) return true;
      return verifyPin(pin, hash);
    },

    resetParentPinWithAnswer: async (answer, newPin) => {
      if (!/^\d{4}$/.test(newPin)) {
        return { ok: false, message: '新密码必须是 4 位数字' };
      }
      const settings = get().parentSettings;
      if (!verifySecurityAnswer(answer, settings.securityAnswerHash)) {
        return { ok: false, message: '安全问题答案不正确' };
      }
      const next: ParentSettings = {
        ...settings,
        pinHash: hashPin(newPin),
      };
      set({ parentSettings: next });
      await db.parentSettings.put(next);
      return { ok: true, message: '家长密码已重置！' };
    },

    updateParentSettings: async (patch) => {
      const next: ParentSettings = { ...get().parentSettings, ...patch };
      set({ parentSettings: next });
      await db.parentSettings.put(next);
      if (typeof patch.dayResetHour === 'number') {
        await get().ensureDailyRefresh();
      }
    },

    exportBackupJson: async () => exportFullBackup(),

    importBackupJson: async (payload) => {
      try {
        await importFullBackup(payload);
        await get().hydrate();
        return { ok: true, message: '本地备份已成功恢复！' };
      } catch (err) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : '导入备份失败，请检查文件格式',
        };
      }
    },

    buildCheckinCsv: () => {
      const { dailyTaskLogs, tasks } = get();
      const taskMap = new Map(tasks.map((t) => [t.id, t]));
      const header = ['日期', '任务分类', '任务名称', '状态', '发放金币', '荣誉星', '家长评语'];
      const rows = [...dailyTaskLogs]
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((l) => {
          const t = taskMap.get(l.taskId);
          return [
            l.date,
            t?.category ?? '',
            t?.title ?? l.taskId,
            l.status,
            String(l.coinsAwarded),
            String(l.starsAwarded),
            (l.parentFeedback ?? '').replace(/"/g, '""'),
          ]
            .map((cell) => `"${cell}"`)
            .join(',');
        });
      // UTF-8 BOM 保证 Excel 直接双击打开中文不乱码
      return `\uFEFF${header.join(',')}\n${rows.join('\n')}`;
    },
  };
});
