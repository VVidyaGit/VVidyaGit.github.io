/**
 * 暖阳童话庄园 · 轻量展示格式化工具（纯本地，无任何时区/网络依赖）
 */
import type { LocalDateString } from '../types/game';

function pad2(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

/** 将时间戳格式化为「M月D日 HH:mm」 */
export function formatShortDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad2(date.getHours())}:${pad2(
    date.getMinutes(),
  )}`;
}

/** 将 YYYY-MM-DD 转为 YYYYMMDD，用于导出文件名后缀 */
export function formatDateCompact(date: LocalDateString): string {
  return date.replace(/-/g, '');
}
