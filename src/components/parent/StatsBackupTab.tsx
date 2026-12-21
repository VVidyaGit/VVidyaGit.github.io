/**
 * 暖阳童话庄园 · 家长端 Tab 5：统计看板与纯本地备份
 * - 近 7 天 / 近 30 天六大任务分类完成次数横向进度条（纯 Tailwind，不引入重型图表库）；
 * - 最近 30 条金币收支流水明晰表（日期、来源、变动额、余额、说明）；
 * - 一键导出 .json 全量备份 / 导入 .json 恢复（二次确认）/ 导出 .csv 打卡成长记录表。
 */
import { useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import type { CoinSource, TaskCategory } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { TASK_CATEGORY_META, TASK_CATEGORY_ORDER } from '../tasks/taskCategoryMeta';
import { getPreviousDateString } from '../../utils/date';
import { formatDateCompact } from '../../utils/format';
import { playClick, playCoin, playErrorSoft } from '../../utils/sound';
import {
  EmptyHint,
  NoticeBanner,
  PARENT_BTN_SECONDARY,
  SectionCard,
  useTransientNotice,
} from './ParentUi';

const COIN_SOURCE_LABEL: Record<CoinSource, string> = {
  task_reward: '任务奖励',
  streak_milestone: '连签里程碑',
  parent_bonus: '家长表扬红包',
  farm_sell: '农场售卖',
  room_set_bonus: '家居套装奖励',
  avatar_buy: '换装消费',
  pet_adopt: '领养宠物',
  pet_care_buy: '宠物护理',
  pet_skin_buy: '宠物皮肤',
  furniture_buy: '购买家具',
  furniture_refund: '旧家具全额退币',
  kitchen_cook: '小厨房做餐食',
  seed_buy: '购买种子',
  plot_unlock: '开垦菜地',
  real_reward_redeem: '兑换现实奖励',
  real_reward_refund: '奖券退币',
};

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

const EXPORT_BTN_CLS =
  'inline-flex min-h-[64px] items-center justify-center gap-2 rounded-2xl border-2 border-warm-300 bg-warm-50 px-4 text-base font-extrabold text-[#6B4A2B] active:translate-y-[2px] disabled:opacity-40';

export function StatsBackupTab() {
  const tasks = useGameStore((s) => s.tasks);
  const dailyTaskLogs = useGameStore((s) => s.dailyTaskLogs);
  const coinLedger = useGameStore((s) => s.coinLedger);
  const today = useGameStore((s) => s.today);
  const exportBackupJson = useGameStore((s) => s.exportBackupJson);
  const importBackupJson = useGameStore((s) => s.importBackupJson);
  const buildCheckinCsv = useGameStore((s) => s.buildCheckinCsv);

  const { notice, showNotice } = useTransientNotice(5000);
  const [period, setPeriod] = useState<7 | 30>(7);
  const [busy, setBusy] = useState(false);
  const [pendingImport, setPendingImport] = useState<unknown>(null);
  const [pendingImportName, setPendingImportName] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const periodDates = useMemo(() => {
    const dates = new Set<string>();
    let cursor = today;
    for (let i = 0; i < period; i += 1) {
      dates.add(cursor);
      cursor = getPreviousDateString(cursor);
    }
    return dates;
  }, [today, period]);

  const categoryStats = useMemo(() => {
    const taskMap = new Map(tasks.map((task) => [task.id, task]));
    const counts: Record<TaskCategory, number> = {
      literacy: 0,
      math: 0,
      english: 0,
      sports: 0,
      logic: 0,
      habit: 0,
    };
    for (const log of dailyTaskLogs) {
      if (log.status !== 'approved' || !periodDates.has(log.date)) continue;
      const task = taskMap.get(log.taskId);
      if (task) counts[task.category] += 1;
    }
    const max = Math.max(1, ...TASK_CATEGORY_ORDER.map((category) => counts[category]));
    const total = TASK_CATEGORY_ORDER.reduce((sum, category) => sum + counts[category], 0);
    return { counts, max, total };
  }, [dailyTaskLogs, tasks, periodDates]);

  const recentLedger = useMemo(
    () =>
      [...coinLedger]
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, 30),
    [coinLedger],
  );

  const handleExportJson = async () => {
    if (busy) return;
    playClick();
    setBusy(true);
    try {
      const payload = await exportBackupJson();
      const filename = `kids-manor-backup-${formatDateCompact(today)}.json`;
      triggerDownload(filename, JSON.stringify(payload, null, 2), 'application/json');
      showNotice({ kind: 'success', text: `已导出全量 JSON 备份：${filename}` });
    } catch (error) {
      playErrorSoft();
      showNotice({
        kind: 'error',
        text: error instanceof Error ? error.message : '导出备份失败，请稍后再试。',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = () => {
    if (busy) return;
    playClick();
    try {
      const csv = buildCheckinCsv();
      const filename = `kids-manor-checkin-${formatDateCompact(today)}.csv`;
      triggerDownload(filename, csv, 'text/csv;charset=utf-8');
      showNotice({
        kind: 'success',
        text: `已导出打卡成长记录表（UTF-8 BOM，Excel 可直接打开）：${filename}`,
      });
    } catch {
      playErrorSoft();
      showNotice({ kind: 'error', text: '导出 CSV 失败，请稍后再试。' });
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // 立刻清空 input 值，保证可以重复选择同一个文件
    event.target.value = '';
    if (!file) return;
    playClick();
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = typeof reader.result === 'string' ? reader.result : '';
        const parsed: unknown = JSON.parse(text);
        setPendingImport(parsed);
        setPendingImportName(file.name);
        showNotice({
          kind: 'info',
          text: `已读取备份文件「${file.name}」，请在下方进行二次确认后恢复。`,
        });
      } catch {
        playErrorSoft();
        showNotice({ kind: 'error', text: '文件内容不是有效的 JSON，无法导入。' });
      }
    };
    reader.onerror = () => {
      playErrorSoft();
      showNotice({ kind: 'error', text: '读取备份文件失败，请重试。' });
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = async () => {
    if (pendingImport === null || busy) return;
    playClick();
    setBusy(true);
    try {
      const res = await importBackupJson(pendingImport);
      showNotice({ kind: res.ok ? 'success' : 'error', text: res.message });
      if (res.ok) {
        playCoin();
        setPendingImport(null);
        setPendingImportName('');
      } else {
        playErrorSoft();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCancelImport = () => {
    playClick();
    setPendingImport(null);
    setPendingImportName('');
    showNotice({ kind: 'info', text: '已取消导入备份，本地数据未做任何改动。' });
  };

  return (
    <div className="space-y-4">
      <NoticeBanner notice={notice} />

      {/* 六大分类完成次数统计 */}
      <SectionCard
        title="任务分类完成次数"
        icon="📊"
        right={
          <div className="flex gap-2" role="group" aria-label="统计时间范围">
            {([7, 30] as const).map((days) => {
              const active = period === days;
              return (
                <button
                  key={days}
                  type="button"
                  onClick={() => {
                    playClick();
                    setPeriod(days);
                  }}
                  aria-pressed={active}
                  className={`inline-flex min-h-[48px] items-center justify-center rounded-full border-2 px-4 text-sm font-extrabold ${
                    active
                      ? 'border-warm-400 bg-warm-300 text-[#4A3118]'
                      : 'border-warm-200 bg-white text-[#8A6A4A]'
                  }`}
                >
                  近 {days} 天
                </button>
              );
            })}
          </div>
        }
      >
        <div className="space-y-3">
          {TASK_CATEGORY_ORDER.map((category) => {
            const meta = TASK_CATEGORY_META[category];
            const count = categoryStats.counts[category];
            const percent = Math.round((count / categoryStats.max) * 100);
            return (
              <div key={category} className="flex items-center gap-3">
                <div className="flex w-24 shrink-0 items-center gap-1.5 text-sm font-extrabold text-[#5B4636]">
                  <span className="text-xl leading-none" aria-hidden="true">
                    {meta.emoji}
                  </span>
                  {meta.label}
                </div>
                <div className="h-5 min-w-0 flex-1 overflow-hidden rounded-full bg-warm-100">
                  <div
                    className={`h-full rounded-full ${meta.barClass}`}
                    style={{ width: `${count > 0 ? Math.max(percent, 6) : 0}%` }}
                  />
                </div>
                <div className="w-16 shrink-0 text-right text-sm font-extrabold text-[#8A6A4A]">
                  {count} 次
                </div>
              </div>
            );
          })}
          <p className="pt-1 text-sm font-bold text-[#A08060]">
            近 {period} 天共审核通过 {categoryStats.total} 项任务（按逻辑自然日统计，跨天刷新时间可在「经济设置」中调整）。
          </p>
        </div>
      </SectionCard>

      {/* 最近 30 条金币收支流水 */}
      <SectionCard title="最近 30 条金币收支流水" icon="🪙">
        {recentLedger.length === 0 ? (
          <EmptyHint text="还没有金币收支记录哦～孩子完成任务或兑换奖励后会出现明细。" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b-2 border-warm-200 text-xs font-extrabold text-[#A08060]">
                  <th className="whitespace-nowrap px-2 py-2">日期</th>
                  <th className="whitespace-nowrap px-2 py-2">来源</th>
                  <th className="whitespace-nowrap px-2 py-2 text-right">变动额</th>
                  <th className="whitespace-nowrap px-2 py-2 text-right">余额</th>
                  <th className="px-2 py-2">说明</th>
                </tr>
              </thead>
              <tbody>
                {recentLedger.map((entry) => (
                  <tr key={entry.id} className="border-b border-warm-100 font-bold text-[#5B4636]">
                    <td className="whitespace-nowrap px-2 py-2 text-xs text-[#8A6A4A]">
                      {entry.date}
                    </td>
                    <td className="whitespace-nowrap px-2 py-2">
                      {COIN_SOURCE_LABEL[entry.source] ?? entry.source}
                    </td>
                    <td
                      className={`whitespace-nowrap px-2 py-2 text-right font-extrabold ${
                        entry.delta >= 0 ? 'text-emerald-600' : 'text-rose-500'
                      }`}
                    >
                      {entry.delta >= 0 ? `+${entry.delta}` : entry.delta}
                    </td>
                    <td className="whitespace-nowrap px-2 py-2 text-right">
                      🪙 {entry.balanceAfter}
                    </td>
                    <td className="px-2 py-2 text-xs">{entry.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {/* 纯本地备份与导出 */}
      <SectionCard title="纯本地备份与导出" icon="💾">
        {pendingImport !== null ? (
          <div className="mb-4 rounded-2xl border-2 border-rose-300 bg-rose-50 p-4">
            <p className="text-base font-extrabold leading-relaxed text-rose-700">
              ⚠️ 二次确认：将用备份「{pendingImportName}」覆盖当前设备上的全部本地数据（档案、任务、金币流水、奖券、宠物、菜地等），覆盖后无法撤销！
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmImport()}
                className="inline-flex min-h-[52px] items-center justify-center rounded-full bg-rose-500 px-5 text-base font-extrabold text-white shadow-sm active:translate-y-[2px] disabled:opacity-40"
              >
                {busy ? '恢复中…' : '确认覆盖恢复'}
              </button>
              <button type="button" onClick={handleCancelImport} className={PARENT_BTN_SECONDARY}>
                取消
              </button>
            </div>
          </div>
        ) : null}

        <div className="grid gap-3 md:grid-cols-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleExportJson()}
            className={EXPORT_BTN_CLS}
          >
            📦 导出 JSON 全量备份
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              playClick();
              fileInputRef.current?.click();
            }}
            className={EXPORT_BTN_CLS}
          >
            📥 导入 JSON 恢复备份
          </button>
          <button type="button" disabled={busy} onClick={handleExportCsv} className={EXPORT_BTN_CLS}>
            📊 导出 CSV 打卡记录
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleFileChange}
          aria-label="选择 JSON 备份文件"
        />
        <p className="mt-3 text-xs font-bold leading-relaxed text-[#A08060]">
          所有数据 100% 保存在本机浏览器 IndexedDB 中，不联网、不上传云端。建议每周导出一次 JSON
          备份到家长手机或电脑保存；恢复前请确认文件名与时间，避免覆盖最新进度。
        </p>
      </SectionCard>
    </div>
  );
}
