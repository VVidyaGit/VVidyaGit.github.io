/**
 * 暖阳童话庄园 · 逻辑自然日与周范围工具
 * 所有「今天」均按 ParentSettings.dayResetHour 计算（默认凌晨 4:00 跨天）：
 * 例如 2026-12-19 凌晨 02:30 仍属于逻辑日 2026-12-18；04:00 起才算 2026-12-19。
 * 全部使用本地时区，不依赖任何网络或时区库。
 */
import type { LocalDateString } from '../types/game';

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_HOUR = 60 * 60 * 1000;
const DEFAULT_DAY_RESET_HOUR = 4;

function pad2(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

/** 将 Date 按本地时区格式化为 YYYY-MM-DD */
export function formatLocalDate(date: Date): LocalDateString {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * 解析 YYYY-MM-DD 为本地日期对象（固定在中午 12:00，避免夏令时切换导致偏移一天）。
 * 非法格式返回 Invalid Date。
 */
export function parseLocalDate(dateStr: LocalDateString): Date {
  const match = DATE_PATTERN.exec(dateStr);
  if (!match) return new Date(NaN);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

/**
 * 计算当前逻辑自然日字符串（YYYY-MM-DD）。
 * dayResetHour 默认为 4：凌晨 4:00 之前仍算前一天。
 */
export function getLogicalDateString(
  dayResetHour: number = DEFAULT_DAY_RESET_HOUR,
  now: Date = new Date(),
): LocalDateString {
  const resetHour = Number.isFinite(dayResetHour)
    ? Math.min(23, Math.max(0, Math.floor(dayResetHour)))
    : DEFAULT_DAY_RESET_HOUR;
  const shifted = new Date(now.getTime() - resetHour * MS_PER_HOUR);
  return formatLocalDate(shifted);
}

/**
 * 返回 YYYY-MM-DD 对应的星期几：0=周日，1=周一 …… 6=周六。
 * 工作日为 1~5，周末为 0 与 6。非法日期返回 NaN。
 */
export function getDayOfWeek(dateStr: LocalDateString): number {
  const date = parseLocalDate(dateStr);
  if (Number.isNaN(date.getTime())) return NaN;
  return date.getDay();
}

/** 判断是否为周末（周六 / 周日） */
export function isWeekendDate(dateStr: LocalDateString): boolean {
  const day = getDayOfWeek(dateStr);
  return day === 0 || day === 6;
}

/** 返回 YYYY-MM-DD 的前一天（跨月、跨年、闰年自动处理） */
export function getPreviousDateString(dateStr: LocalDateString): LocalDateString {
  const date = parseLocalDate(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  date.setDate(date.getDate() - 1);
  return formatLocalDate(date);
}

/** 返回 YYYY-MM-DD 的后一天 */
export function getNextDateString(dateStr: LocalDateString): LocalDateString {
  const date = parseLocalDate(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  date.setDate(date.getDate() + 1);
  return formatLocalDate(date);
}

/**
 * 返回 YYYY-MM-DD 所在自然周的周一日期（周一为一周起点）。
 * 供每周现实奖励次数上限校验使用：同一周内所有日期返回同一个周一日期。
 */
export function getWeekStartDateString(dateStr: LocalDateString): LocalDateString {
  const date = parseLocalDate(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  const dayOfWeek = date.getDay();
  // 周一=1 → 偏移 0；周二=2 → 偏移 1；…… 周日=0 → 偏移 6
  const offsetToMonday = (dayOfWeek + 6) % 7;
  date.setDate(date.getDate() - offsetToMonday);
  return formatLocalDate(date);
}
