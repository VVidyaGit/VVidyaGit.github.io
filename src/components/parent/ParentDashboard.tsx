/**
 * 暖阳童话庄园 · 家长管理台（全屏高对比清爽后台）
 * 顶部显眼「← 返回孩子界面」按钮 + 5 个标签页：
 * 1. 待审与核销（默认首屏） 2. 任务管理 3. 奖励管理 4. 经济设置 5. 统计备份
 */
import { useMemo, useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { playClick } from '../../utils/sound';
import { TaskReviewTab } from './TaskReviewTab';
import { TaskEditorTab } from './TaskEditorTab';
import { RewardEditorTab } from './RewardEditorTab';
import { SettingsTab } from './SettingsTab';
import { StatsBackupTab } from './StatsBackupTab';

type ParentTabId = 'review' | 'tasks' | 'rewards' | 'settings' | 'stats';

interface TabDef {
  id: ParentTabId;
  icon: string;
  label: string;
  badge: number;
}

export function ParentDashboard() {
  const [tab, setTab] = useState<ParentTabId>('review');
  const profile = useGameStore((s) => s.profile);
  const dailyTaskLogs = useGameStore((s) => s.dailyTaskLogs);
  const rewardVouchers = useGameStore((s) => s.rewardVouchers);
  const setParentModeOpen = useGameStore((s) => s.setParentModeOpen);

  const pendingTaskCount = useMemo(
    () => dailyTaskLogs.filter((log) => log.status === 'pending_review').length,
    [dailyTaskLogs],
  );
  const pendingVoucherCount = useMemo(
    () => rewardVouchers.filter((v) => v.status === 'pending_fulfill').length,
    [rewardVouchers],
  );

  const tabs: TabDef[] = [
    {
      id: 'review',
      icon: '📝',
      label: '待审与核销',
      badge: pendingTaskCount + pendingVoucherCount,
    },
    { id: 'tasks', icon: '📋', label: '任务管理', badge: 0 },
    { id: 'rewards', icon: '🎁', label: '奖励管理', badge: 0 },
    { id: 'settings', icon: '⚙️', label: '经济设置', badge: 0 },
    { id: 'stats', icon: '📊', label: '统计备份', badge: 0 },
  ];

  const handleExit = () => {
    playClick();
    setParentModeOpen(false);
  };

  return (
    <div className="parent-desk fixed inset-0 z-[70] flex flex-col bg-[#F7F2E8] text-[#4A3A2A]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b-4 border-warm-200 bg-white px-4 py-3 shadow-sm">
        <div>
          <h1 className="text-2xl font-black text-[#5B4636]">👨‍👩‍👧 家长管理台</h1>
          <p className="mt-0.5 text-sm font-bold text-[#A08060]">
            本地离线数据 · {profile.name} · 🪙 {profile.coins} 金币 · ⭐ {profile.honorStars} 荣誉星 · 🔥 连签{' '}
            {profile.streakDays} 天
          </p>
        </div>
        <button
          type="button"
          onClick={handleExit}
          className="inline-flex min-h-[56px] items-center justify-center gap-2 rounded-full bg-emerald-600 px-6 text-lg font-extrabold text-white shadow-[0_4px_0_0_#276749] active:translate-y-[2px] active:shadow-none"
        >
          ← 返回孩子界面
        </button>
      </header>

      <nav className="flex gap-2 overflow-x-auto border-b-2 border-warm-100 bg-[#FFFDF7] px-4 py-2">
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                playClick();
                setTab(item.id);
              }}
              aria-pressed={active}
              className={`inline-flex min-h-[52px] shrink-0 items-center gap-2 rounded-2xl border-2 px-4 text-base font-extrabold active:translate-y-[1px] ${
                active
                  ? 'border-warm-400 bg-warm-300 text-[#4A3118]'
                  : 'border-warm-200 bg-white text-[#8A6A4A]'
              }`}
            >
              <span className="text-xl leading-none" aria-hidden="true">
                {item.icon}
              </span>
              {item.label}
              {item.badge > 0 ? (
                <span className="ml-1 inline-flex h-6 min-w-[24px] items-center justify-center rounded-full bg-rose-500 px-1 text-xs font-extrabold text-white">
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <main
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        <div className="mx-auto w-full max-w-[1180px]">
          {tab === 'review' ? <TaskReviewTab /> : null}
          {tab === 'tasks' ? <TaskEditorTab /> : null}
          {tab === 'rewards' ? <RewardEditorTab /> : null}
          {tab === 'settings' ? <SettingsTab /> : null}
          {tab === 'stats' ? <StatsBackupTab /> : null}
        </div>
      </main>
    </div>
  );
}
