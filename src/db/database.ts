/**
 * ============================================================================
 * 纯本地 IndexedDB 数据库契约（Dexie.js）
 * ============================================================================
 * 架构红线：
 * - 100% 纯本地运行，严禁任何云端同步、埋点或外部 API 请求。
 * - 所有持久化表结构由本文件统一定义，提供全量 JSON 导出与事务级安全恢复。
 * ============================================================================
 */
import Dexie, { type Table } from 'dexie';
import {
  GAME_APP_ID,
  GAME_SCHEMA_VERSION,
  type ChildProfile,
  type CoinLedgerEntry,
  type DailyTaskLog,
  type EquippedAvatar,
  type FullBackupPayload,
  type GameInventory,
  type GardenPlotState,
  type OwnedPet,
  type ParentSettings,
  type PlacedFurniture,
  type RealRewardItem,
  type RewardVoucher,
  type TaskItem,
} from '../types/game';

export interface EquippedAvatarRecord extends EquippedAvatar {
  id: 'primary';
}

export class KidsCheckinDB extends Dexie {
  profile!: Table<ChildProfile, 'primary'>;
  parentSettings!: Table<ParentSettings, 'primary'>;
  equippedAvatar!: Table<EquippedAvatarRecord, 'primary'>;
  inventory!: Table<GameInventory, 'primary'>;
  tasks!: Table<TaskItem, string>;
  dailyTaskLogs!: Table<DailyTaskLog, string>;
  coinLedger!: Table<CoinLedgerEntry, string>;
  pets!: Table<OwnedPet, string>;
  roomLayout!: Table<PlacedFurniture, string>;
  gardenPlots!: Table<GardenPlotState, number>;
  realRewards!: Table<RealRewardItem, string>;
  rewardVouchers!: Table<RewardVoucher, string>;

  constructor() {
    super('kids_checkin_manor_db');
    this.version(1).stores({
      profile: 'id',
      parentSettings: 'id',
      equippedAvatar: 'id',
      inventory: 'id',
      tasks: 'id, category, enabled, sortOrder',
      dailyTaskLogs: 'id, date, taskId, status, [date+status]',
      coinLedger: 'id, date, timestamp, source',
      pets: 'speciesId, isActiveCompanion',
      roomLayout: 'instanceId, itemId, layer',
      gardenPlots: 'plotIndex, unlocked',
      realRewards: 'id, enabled, sortOrder',
      rewardVouchers: 'id, rewardId, redeemedDate, status, redeemedAt',
    });
  }
}

export const db = new KidsCheckinDB();

/** 导出纯本地全量 JSON 备份包 */
export async function exportFullBackup(): Promise<FullBackupPayload> {
  const [
    profile,
    parentSettings,
    equippedAvatarRec,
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

  if (!profile || !parentSettings || !equippedAvatarRec || !inventory) {
    throw new Error('本地档案尚未初始化，无法导出备份。');
  }

  const { id: _avatarId, ...equippedAvatar } = equippedAvatarRec;

  return {
    appId: GAME_APP_ID,
    schemaVersion: GAME_SCHEMA_VERSION,
    exportedAt: Date.now(),
    data: {
      profile,
      parentSettings,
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
    },
  };
}

/** 校验并事务级恢复全量本地备份（失败自动回滚，绝不损坏原数据） */
export async function importFullBackup(payload: unknown): Promise<void> {
  if (!payload || typeof payload !== 'object') {
    throw new Error('备份文件格式无效。');
  }
  const parsed = payload as Partial<FullBackupPayload>;
  if (parsed.appId !== GAME_APP_ID || !parsed.data) {
    throw new Error('不是本游戏的有效备份文件。');
  }
  const d = parsed.data;
  if (!d.profile || !d.parentSettings || !d.equippedAvatar || !d.inventory) {
    throw new Error('备份文件缺少核心档案数据。');
  }

  await db.transaction(
    'rw',
    [
      db.profile,
      db.parentSettings,
      db.equippedAvatar,
      db.inventory,
      db.tasks,
      db.dailyTaskLogs,
      db.coinLedger,
      db.pets,
      db.roomLayout,
      db.gardenPlots,
      db.realRewards,
      db.rewardVouchers,
    ],
    async () => {
      await Promise.all([
        db.profile.clear(),
        db.parentSettings.clear(),
        db.equippedAvatar.clear(),
        db.inventory.clear(),
        db.tasks.clear(),
        db.dailyTaskLogs.clear(),
        db.coinLedger.clear(),
        db.pets.clear(),
        db.roomLayout.clear(),
        db.gardenPlots.clear(),
        db.realRewards.clear(),
        db.rewardVouchers.clear(),
      ]);

      await db.profile.put({ ...d.profile, id: 'primary' });
      await db.parentSettings.put({ ...d.parentSettings, id: 'primary' });
      await db.equippedAvatar.put({ ...d.equippedAvatar, id: 'primary' });
      await db.inventory.put({ ...d.inventory, id: 'primary' });

      if (d.tasks?.length) await db.tasks.bulkPut(d.tasks);
      if (d.dailyTaskLogs?.length) await db.dailyTaskLogs.bulkPut(d.dailyTaskLogs);
      if (d.coinLedger?.length) await db.coinLedger.bulkPut(d.coinLedger);
      if (d.pets?.length) await db.pets.bulkPut(d.pets);
      if (d.roomLayout?.length) await db.roomLayout.bulkPut(d.roomLayout);
      if (d.gardenPlots?.length) await db.gardenPlots.bulkPut(d.gardenPlots);
      if (d.realRewards?.length) await db.realRewards.bulkPut(d.realRewards);
      if (d.rewardVouchers?.length) await db.rewardVouchers.bulkPut(d.rewardVouchers);
    }
  );
}
