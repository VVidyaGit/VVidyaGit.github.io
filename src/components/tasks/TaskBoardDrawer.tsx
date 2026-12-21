/**
 * 暖阳童话庄园 · 孩子端每日任务打卡抽屉
 * - 顶部 7 个分类筛选胶囊（全部 / 六大分类）；
 * - 每张任务卡片：超大图标 + 标题 + 金币徽章 + 🔊 语音朗读按钮 + 四态操作区；
 * - 四态：todo（我做完啦！）/ pending_review（⏳ 等爸爸妈妈点赞）/ approved（🌟 已完成 +X 币）/ rejected（温柔粉色反馈 + 💪 再试一次）。
 * 全部业务动作通过 useGameStore actions 完成，UI 不直接读写数据库。
 */
import { StoryIcon } from '../common/StoryIcon';
import { useMemo, useState } from 'react';
import type { DailyTaskLog, TaskCategory, TaskItem } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { getTaskStarReward } from '../../data/taskTemplates';
import { DrawerShell } from '../common/DrawerShell';
import { TASK_CATEGORY_META, TASK_CATEGORY_ORDER } from './taskCategoryMeta';
import { speak } from '../../utils/speech';
import { playClick, playErrorSoft } from '../../utils/sound';

type CategoryFilter = TaskCategory | 'all';

const CATEGORY_FILTERS: Array<{ id: CategoryFilter; emoji: string; label: string }> = [
  { id: 'all', emoji: '🌈', label: '全部' },
  ...TASK_CATEGORY_ORDER.map((id) => ({
    id,
    emoji: TASK_CATEGORY_META[id].emoji,
    label: TASK_CATEGORY_META[id].label,
  })),
];

export function TaskBoardDrawer() {
  const profile = useGameStore((s) => s.profile);
  const parentSettings = useGameStore((s) => s.parentSettings);
  const tasks = useGameStore((s) => s.tasks);
  const dailyTaskLogs = useGameStore((s) => s.dailyTaskLogs);
  const coinLedger = useGameStore((s) => s.coinLedger);
  const today = useGameStore((s) => s.today);
  const submitTaskDone = useGameStore((s) => s.submitTaskDone);
  const setActiveDrawer = useGameStore((s) => s.setActiveDrawer);

  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const speechOptions = { enabled: profile.speechEnabled, rate: profile.speechRate };

  const todayLogs = useMemo(() => useGameStore.getState().getTodayTaskLogs(), [dailyTaskLogs, tasks, today]);
  const taskMap = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const earnedToday = useMemo(
    () => useGameStore.getState().getTodayEarnedCoins('task_reward'),
    [coinLedger, today],
  );
  const earnedStarsToday = useMemo(
    () => useGameStore.getState().getTodayEarnedStars(),
    [dailyTaskLogs, today],
  );

  const approvedCount = useMemo(
    () => todayLogs.filter((log) => log.status === 'approved').length,
    [todayLogs],
  );

  const visibleLogs = useMemo(
    () =>
      todayLogs.filter((log) => {
        const task = taskMap.get(log.taskId);
        if (!task) return false;
        return filter === 'all' || task.category === filter;
      }),
    [todayLogs, taskMap, filter],
  );

  const handleSpeak = (task: TaskItem) => {
    playClick();
    speak(task.voiceText, { ...speechOptions, fallback: 'task' });
  };

  const handleSubmit = async (task: TaskItem) => {
    if (busyTaskId) return;
    playClick();
    setBusyTaskId(task.id);
    try {
      const res = await submitTaskDone(task.id);
      setNotice({ ok: res.ok, text: res.message });
      if (!res.ok) playErrorSoft();
      speak(res.message, speechOptions);
    } finally {
      setBusyTaskId(null);
    }
  };

  const renderStatus = (task: TaskItem, log: DailyTaskLog) => {
    if (log.status === 'todo') {
      return (
        <button
          type="button"
          onClick={() => void handleSubmit(task)}
          disabled={busyTaskId === task.id}
          className="flex min-h-[72px] w-full items-center justify-center gap-2 rounded-full bg-emerald-500 px-4 text-xl font-extrabold text-white shadow-[0_6px_0_0_#2F855A] active:translate-y-[2px] active:shadow-[0_4px_0_0_#2F855A] disabled:opacity-60"
        >
          <span className="check-tick" aria-hidden="true">
            ✓
          </span>{' '}
          我做完啦！
        </button>
      );
    }
    if (log.status === 'pending_review') {
      return (
        <div className="flex min-h-[72px] w-full items-center justify-center gap-2 rounded-full border-2 border-orange-300 bg-orange-100 px-4 text-lg font-extrabold text-orange-700">
          ⏳ 等爸爸妈妈点赞
        </div>
      );
    }
    if (log.status === 'approved') {
      return (
        <div className="flex min-h-[72px] w-full items-center justify-center gap-2 rounded-full border-2 border-amber-300 bg-gradient-to-r from-amber-100 to-yellow-100 px-4 text-lg font-extrabold text-amber-800">
          <span className="finish-stamp">✓ 已完成</span>
          <span>+{log.coinsAwarded} 币</span>
          {log.starsAwarded > 0 ? (
            <span className="rounded-full bg-yellow-200 px-2 py-0.5 text-sm font-extrabold text-yellow-800">
              +{log.starsAwarded} ⭐
            </span>
          ) : null}
        </div>
      );
    }
    // rejected：温柔粉色提示气泡 + 再试一次
    return (
      <div className="flex w-full flex-col gap-2">
        <div className="rounded-3xl border-2 border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-bold leading-relaxed text-rose-600">
          💗 爸爸妈妈说：{log.parentFeedback || '再认真检查一下，加油哦！'}
        </div>
        <button
          type="button"
          onClick={() => void handleSubmit(task)}
          disabled={busyTaskId === task.id}
          className="flex min-h-[64px] w-full items-center justify-center gap-2 rounded-full bg-emerald-500 px-4 text-lg font-extrabold text-white shadow-[0_5px_0_0_#2F855A] active:translate-y-[2px] disabled:opacity-60"
        >
          💪 再试一次
        </button>
      </div>
    );
  };

  return (
    <DrawerShell
      section="tasks"
      title="每日小任务"
      subtitle={`今日已完成 ${approvedCount}/${todayLogs.length} 项 · 金币 ${earnedToday}/${parentSettings.dailyTaskCoinCap} · 荣誉星 ${earnedStarsToday}/${parentSettings.dailyStarCap ?? 12}`}
      onClose={() => setActiveDrawer(null)}
      headerExtra={
        <>
          <div className="task-stars" aria-label={`已完成 ${approvedCount} 项任务`}>
            {todayLogs.slice(0, 8).map((log, i) => (
              <span
                key={log.id}
                data-done={i < Math.floor((approvedCount * Math.min(8, todayLogs.length)) / todayLogs.length)}
              >
                <StoryIcon name="star" size={22} />
              </span>
            ))}
          </div>
          <span className="flex h-12 items-center gap-1 rounded-full border-2 border-amber-200 bg-amber-50 px-3 text-base font-extrabold text-amber-700">
            <StoryIcon name="coin" size={26} /> {profile.coins}
          </span>
        </>
      }
    >
      {/* 分类筛选胶囊 */}
      <div className="paper-tabs categories">
        {CATEGORY_FILTERS.map((item) => {
          const active = filter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                playClick();
                setFilter(item.id);
              }}
              aria-pressed={active}
              className={`flex min-h-[64px] items-center gap-1.5 rounded-full border-2 px-4 text-base font-extrabold active:translate-y-[2px] ${
                active
                  ? 'border-warm-400 bg-warm-300 text-[#5B4636] shadow-inner'
                  : 'border-warm-200 bg-white text-[#8A6A4A]'
              }`}
            >
              <span className="text-xl leading-none" aria-hidden="true">
                {item.emoji}
              </span>
              {item.label}
            </button>
          );
        })}
      </div>

      {notice ? (
        <div
          className={`mb-3 rounded-3xl border-2 px-4 py-3 text-base font-extrabold ${
            notice.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
              : 'border-rose-200 bg-rose-50 text-rose-600'
          }`}
        >
          {notice.ok ? '🌟 ' : '💗 '}
          {notice.text}
        </div>
      ) : null}

      {visibleLogs.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-[30px] border-2 border-dashed border-warm-200 bg-white/80 px-4 py-10 text-center">
          <span className="text-5xl">🍃</span>
          <p className="text-lg font-extrabold text-[#8A6A4A]">
            {filter === 'all' ? '今天还没有小任务哦' : '这个分类今天没有安排任务哦'}
          </p>
          <p className="text-sm font-bold text-[#B89B7D]">
            去别的分类看看吧，或者请爸爸妈妈在家长端开启更多任务～
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {visibleLogs.map((log) => {
            const task = taskMap.get(log.taskId);
            if (!task) return null;
            const meta = TASK_CATEGORY_META[task.category];
            return (
              <article key={log.id} data-category={task.category} className="story-card">
                <div className="flex items-start gap-3">
                  <div
                    className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-[26px] bg-warm-100 text-4xl"
                    aria-hidden="true"
                  >
                    {task.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-warm-100 px-2.5 py-0.5 text-xs font-bold text-[#9A7448]">
                        {meta.emoji} {meta.label}
                      </span>
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-extrabold text-amber-700">
                        🪙 +{task.coins}
                      </span>
                      <span className="rounded-full bg-yellow-100 px-2.5 py-0.5 text-xs font-extrabold text-yellow-700">
                        ⭐ +{getTaskStarReward(task.difficulty)}
                      </span>
                    </div>
                    <h3 className="mt-1 text-xl font-extrabold leading-snug text-[#5B4636]">{task.title}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSpeak(task)}
                    aria-label={`朗读任务：${task.title}`}
                    className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-sky-200 bg-sky-50 text-2xl shadow-sm active:translate-y-[2px]"
                  >
                    <StoryIcon name="read" size={30} />
                  </button>
                </div>
                {renderStatus(task, log)}
              </article>
            );
          })}
        </div>
      )}
    </DrawerShell>
  );
}
