/**
 * 暖阳童话庄园 · 纯本地护眼防沉迷计时引擎
 * - 默认单次游玩上限 10 分钟，玩满自动触发晚安入睡锁屏，冷却 30 分钟；
 * - 实时持久化至 localStorage，刷新页面或杀后台重进均不重置本轮已玩秒数；
 * - 若离开/休息已满冷却时长，下次进入自动开启全新一轮；
 * - 家长模式不计入儿童游玩时长，且支持家长输 PIN 临时延长 5 分钟或立即重置解锁。
 */

const STORAGE_KEY = 'kids_manor_session_guard_v1';

export interface SessionGuardPersisted {
  /** 本轮累计儿童活跃游玩秒数 */
  activeSeconds: number;
  /** 最近一次记录活跃/状态变更的时间戳（毫秒） */
  lastTickAt: number;
  /** 处于晚安冷却期时的解锁时间戳（毫秒）；null 表示当前可游玩 */
  cooldownUntil: number | null;
  /** 家长临时延长赋予的额外游玩秒数（仅本轮有效） */
  bonusSeconds: number;
}

export interface SessionGuardSnapshot {
  locked: boolean;
  /** 可游玩状态下距离本轮晚安锁屏还剩多少秒 */
  remainingPlaySeconds: number;
  /** 锁屏状态下距离下次开园还剩多少秒 */
  remainingCooldownSeconds: number;
  /** 当前是否处于最后 1 分钟温柔预告期 */
  warningSoon: boolean;
  /** 本轮总上限秒数（含临时延长） */
  totalLimitSeconds: number;
}

export interface SessionGuardConfig {
  enabled: boolean;
  limitMinutes: number;
  cooldownMinutes: number;
}

export const DEFAULT_SESSION_LIMIT_MINUTES = 10;
export const DEFAULT_SESSION_COOLDOWN_MINUTES = 30;

function safeNow(): number {
  return Date.now();
}

function defaultPersisted(now = safeNow()): SessionGuardPersisted {
  return {
    activeSeconds: 0,
    lastTickAt: now,
    cooldownUntil: null,
    bonusSeconds: 0,
  };
}

export function loadSessionPersisted(now = safeNow()): SessionGuardPersisted {
  if (typeof window === 'undefined') return defaultPersisted(now);
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultPersisted(now);
    const parsed = JSON.parse(raw) as Partial<SessionGuardPersisted>;
    const activeSeconds =
      typeof parsed.activeSeconds === 'number' && Number.isFinite(parsed.activeSeconds)
        ? Math.max(0, Math.floor(parsed.activeSeconds))
        : 0;
    const lastTickAt =
      typeof parsed.lastTickAt === 'number' && Number.isFinite(parsed.lastTickAt)
        ? parsed.lastTickAt
        : now;
    const cooldownUntil =
      typeof parsed.cooldownUntil === 'number' && Number.isFinite(parsed.cooldownUntil)
        ? parsed.cooldownUntil
        : null;
    const bonusSeconds =
      typeof parsed.bonusSeconds === 'number' && Number.isFinite(parsed.bonusSeconds)
        ? Math.max(0, Math.floor(parsed.bonusSeconds))
        : 0;
    return { activeSeconds, lastTickAt, cooldownUntil, bonusSeconds };
  } catch {
    return defaultPersisted(now);
  }
}

export function saveSessionPersisted(state: SessionGuardPersisted): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 无痕模式或存储受限时静默忽略
  }
}

export function clearSessionPersisted(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 忽略
  }
}

function normalizeConfig(config: SessionGuardConfig): {
  enabled: boolean;
  limitSec: number;
  cooldownMs: number;
} {
  const limitMin = Math.min(60, Math.max(1, Math.floor(config.limitMinutes || DEFAULT_SESSION_LIMIT_MINUTES)));
  const cooldownMin = Math.min(
    180,
    Math.max(1, Math.floor(config.cooldownMinutes || DEFAULT_SESSION_COOLDOWN_MINUTES)),
  );
  return {
    enabled: config.enabled,
    limitSec: limitMin * 60,
    cooldownMs: cooldownMin * 60 * 1000,
  };
}

/**
 * 读取并结算一次当前状态（包含“冷却到期自动解锁”与“离开超过冷却时长自动重置”）。
 * 若 advanceSeconds > 0（活跃游玩中每秒心跳），则推进游玩计时并在触达上限时进入冷却锁屏。
 */
export function evaluateSessionGuard(
  config: SessionGuardConfig,
  advanceSeconds = 0,
  now = safeNow(),
): SessionGuardSnapshot {
  const { enabled, limitSec, cooldownMs } = normalizeConfig(config);
  if (!enabled) {
    return {
      locked: false,
      remainingPlaySeconds: limitSec,
      remainingCooldownSeconds: 0,
      warningSoon: false,
      totalLimitSeconds: limitSec,
    };
  }

  let data = loadSessionPersisted(now);
  let dirty = false;

  // 1. 若处于冷却锁屏期，检查是否已到解锁时间
  if (data.cooldownUntil !== null) {
    if (now >= data.cooldownUntil) {
      data = defaultPersisted(now);
      dirty = true;
    } else {
      const remainingCooldownSeconds = Math.max(1, Math.ceil((data.cooldownUntil - now) / 1000));
      return {
        locked: true,
        remainingPlaySeconds: 0,
        remainingCooldownSeconds,
        warningSoon: false,
        totalLimitSeconds: limitSec,
      };
    }
  }

  // 2. 若未锁屏但距离上次游玩已真正休息满一个冷却周期，开启全新一轮
  if (data.activeSeconds > 0 && now - data.lastTickAt >= cooldownMs) {
    data = defaultPersisted(now);
    dirty = true;
  }

  // 3. 推进本次活跃游玩秒数
  const totalLimitSeconds = limitSec + data.bonusSeconds;
  if (advanceSeconds > 0) {
    data = {
      ...data,
      activeSeconds: data.activeSeconds + advanceSeconds,
      lastTickAt: now,
    };
    dirty = true;
  }

  // 4. 检查是否达到单次时长上限
  if (data.activeSeconds >= totalLimitSeconds) {
    const cooldownUntil = now + cooldownMs;
    data = {
      activeSeconds: 0,
      lastTickAt: now,
      cooldownUntil,
      bonusSeconds: 0,
    };
    saveSessionPersisted(data);
    return {
      locked: true,
      remainingPlaySeconds: 0,
      remainingCooldownSeconds: Math.ceil(cooldownMs / 1000),
      warningSoon: false,
      totalLimitSeconds,
    };
  }

  if (dirty) {
    saveSessionPersisted(data);
  }

  const remainingPlaySeconds = Math.max(0, totalLimitSeconds - data.activeSeconds);
  return {
    locked: false,
    remainingPlaySeconds,
    remainingCooldownSeconds: 0,
    warningSoon: remainingPlaySeconds > 0 && remainingPlaySeconds <= 60,
    totalLimitSeconds,
  };
}

/** 家长验证通过后：临时延长 N 分钟（从锁屏立即恢复，赋予 N 分钟游玩时长） */
export function grantSessionExtension(extraMinutes: number, limitMinutes: number, now = safeNow()): void {
  const safeExtra = Math.min(30, Math.max(1, Math.floor(extraMinutes)));
  const limitSec = Math.min(60, Math.max(1, Math.floor(limitMinutes || DEFAULT_SESSION_LIMIT_MINUTES))) * 60;
  // 把 activeSeconds 设为 limitSec，并给 bonusSeconds = safeExtra * 60，即精确还可玩 extraMinutes 分钟
  saveSessionPersisted({
    activeSeconds: limitSec,
    lastTickAt: now,
    cooldownUntil: null,
    bonusSeconds: safeExtra * 60,
  });
}

/** 家长验证通过后：立即解除冷却并重新开启完整一轮 */
export function unlockSessionNow(now = safeNow()): void {
  saveSessionPersisted(defaultPersisted(now));
}

/** 格式化倒计时为 MM:SS */
export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
