/**
 * 暖阳童话庄园 · 家长端 Tab 2：任务管理与模板库
 * - 按 6 大分类展示全部内置与自定义任务，一键开关 toggleTaskEnabled；
 * - 支持「+ 新建任务」与点击编辑任务（标题、分类、图标候选网格、温柔语音播报词、难度/金币、周期 daily/weekdays/weekends/once）；
 * - 自定义任务支持二次确认后删除 deleteCustomTask（内置模板只可停用）。
 */
import { useState } from 'react';
import type { TaskCategory, TaskDifficulty, TaskItem, TaskSchedule } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { TASK_CATEGORY_META, TASK_CATEGORY_ORDER } from '../tasks/taskCategoryMeta';
import { playClick, playCoin, playErrorSoft } from '../../utils/sound';
import {
  EmptyHint,
  NoticeBanner,
  PARENT_BTN_DANGER,
  PARENT_BTN_PRIMARY,
  PARENT_BTN_SECONDARY,
  PARENT_INPUT,
  SectionCard,
  ToggleSwitch,
  useTransientNotice,
} from './ParentUi';

const TASK_ICON_CANDIDATES = [
  '📖',
  '🔤',
  '🔢',
  '✏️',
  '📚',
  '🎵',
  '🃏',
  '➕',
  '🔺',
  '🧱',
  '⚖️',
  '📿',
  '🎶',
  '🌈',
  '👋',
  '📺',
  '🏃‍♀️',
  '🤸',
  '⚽',
  '🧘',
  '🦩',
  '🚴',
  '🧩',
  '🌀',
  '🗂️',
  '🏰',
  '🎴',
  '♟️',
  '🪥',
  '🧸',
  '👗',
  '🌙',
  '🥦',
  '🍽️',
  '🧼',
  '🌟',
  '🧹',
  '🎨',
  '💧',
  '🎒',
];

const DIFFICULTY_LABEL: Record<TaskDifficulty, string> = {
  light: '轻松',
  standard: '标准',
  challenge: '挑战',
};

const DIFFICULTY_OPTIONS: Array<{ id: TaskDifficulty; label: string; defaultCoins: number }> = [
  { id: 'light', label: '轻松 🌱', defaultCoins: 5 },
  { id: 'standard', label: '标准 ⭐', defaultCoins: 10 },
  { id: 'challenge', label: '挑战 🏆', defaultCoins: 20 },
];

const SCHEDULE_LABEL: Record<TaskSchedule, string> = {
  daily: '每天',
  weekdays: '周一到周五',
  weekends: '周末',
  once: '指定一天',
};

const SCHEDULE_OPTIONS: Array<{ id: TaskSchedule; label: string }> = [
  { id: 'daily', label: '每天' },
  { id: 'weekdays', label: '周一到周五' },
  { id: 'weekends', label: '周末' },
  { id: 'once', label: '指定一天' },
];

const COIN_CHOICES = [5, 10, 20];

interface TaskDraft {
  title: string;
  category: TaskCategory;
  icon: string;
  voiceText: string;
  difficulty: TaskDifficulty;
  coins: number;
  schedule: TaskSchedule;
  onceDate: string;
  enabled: boolean;
}

const EMPTY_DRAFT: TaskDraft = {
  title: '',
  category: 'habit',
  icon: '🌟',
  voiceText: '',
  difficulty: 'light',
  coins: 5,
  schedule: 'daily',
  onceDate: '',
  enabled: true,
};

export function TaskEditorTab() {
  const tasks = useGameStore((s) => s.tasks);
  const upsertTask = useGameStore((s) => s.upsertTask);
  const toggleTaskEnabled = useGameStore((s) => s.toggleTaskEnabled);
  const deleteCustomTask = useGameStore((s) => s.deleteCustomTask);

  const { notice, showNotice } = useTransientNotice();
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [draft, setDraft] = useState<TaskDraft>(EMPTY_DRAFT);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    playClick();
    setEditingTask(null);
    setDraft({ ...EMPTY_DRAFT });
    setFormOpen(true);
  };

  const openEdit = (task: TaskItem) => {
    setEditingTask(task);
    setDraft({
      title: task.title,
      category: task.category,
      icon: task.icon,
      voiceText: task.voiceText,
      difficulty: task.difficulty,
      coins: task.coins,
      schedule: task.schedule,
      onceDate: task.onceDate ?? '',
      enabled: task.enabled,
    });
    setFormOpen(true);
  };

  const closeForm = () => {
    playClick();
    setFormOpen(false);
    setEditingTask(null);
  };

  const handleToggle = (task: TaskItem) => {
    playClick();
    void (async () => {
      await toggleTaskEnabled(task.id, !task.enabled);
      showNotice({
        kind: 'info',
        text: task.enabled
          ? `已停用「${task.title}」，明天起不再出现`
          : `已启用「${task.title}」，今日任务清单已同步更新`,
      });
    })();
  };

  const handleDelete = (task: TaskItem) => {
    playClick();
    if (pendingDeleteId !== task.id) {
      setPendingDeleteId(task.id);
      return;
    }
    void (async () => {
      const res = await deleteCustomTask(task.id);
      setPendingDeleteId(null);
      showNotice({ kind: res.ok ? 'success' : 'error', text: res.message });
      if (!res.ok) playErrorSoft();
    })();
  };

  const handleSave = async () => {
    if (saving) return;
    const title = draft.title.trim();
    if (!title) {
      playErrorSoft();
      showNotice({ kind: 'error', text: '请填写任务名称' });
      return;
    }
    if (draft.schedule === 'once' && !draft.onceDate) {
      playErrorSoft();
      showNotice({ kind: 'error', text: '请选择「指定一天」的具体日期' });
      return;
    }
    setSaving(true);
    try {
      const voiceText =
        draft.voiceText.trim() ||
        `宝贝，完成「${title}」，就能得到 ${draft.coins} 枚金币哦！`;
      const res = await upsertTask({
        id: editingTask?.id,
        category: draft.category,
        title,
        voiceText,
        icon: draft.icon,
        difficulty: draft.difficulty,
        coins: draft.coins,
        schedule: draft.schedule,
        onceDate: draft.schedule === 'once' ? draft.onceDate : undefined,
        enabled: draft.enabled,
        isBuiltIn: editingTask ? editingTask.isBuiltIn : false,
      });
      if (res.ok) {
        playCoin();
        showNotice({ kind: 'success', text: res.message });
        setFormOpen(false);
        setEditingTask(null);
      } else {
        playErrorSoft();
        showNotice({ kind: 'error', text: res.message });
      }
    } finally {
      setSaving(false);
    }
  };

  const coinChoices = Array.from(
    new Set([...COIN_CHOICES, Number.isFinite(draft.coins) ? draft.coins : 5]),
  ).sort((a, b) => a - b);

  return (
    <div className="space-y-4">
      <NoticeBanner notice={notice} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold text-[#A08060]">
          内置模板可自由开关、修改内容；自定义任务可随时删除。默认启用的任务越轻，孩子越容易获得正反馈哦。
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-[56px] items-center justify-center gap-1.5 rounded-full bg-[#E8933A] px-6 text-lg font-extrabold text-white shadow-[0_4px_0_0_#C97A2B] active:translate-y-[2px] active:shadow-none"
        >
          ＋ 新建任务
        </button>
      </div>

      {formOpen ? (
        <SectionCard
          title={editingTask ? `编辑任务：${editingTask.title}` : '新建自定义任务'}
          icon="✏️"
          right={
            <button type="button" onClick={closeForm} className={PARENT_BTN_SECONDARY}>
              收起表单
            </button>
          }
        >
          <div className="grid gap-3 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">任务名称</label>
              <input
                type="text"
                value={draft.title}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, title: event.target.value }))
                }
                className={`${PARENT_INPUT} w-full`}
                placeholder="例如：自己整理小书桌"
                maxLength={24}
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">任务分类</label>
              <div className="flex flex-wrap gap-2">
                {TASK_CATEGORY_ORDER.map((category) => {
                  const meta = TASK_CATEGORY_META[category];
                  const active = draft.category === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => {
                        playClick();
                        setDraft((prev) => ({ ...prev, category }));
                      }}
                      className={`min-h-[44px] rounded-full border-2 px-3 text-sm font-extrabold ${
                        active
                          ? 'border-warm-400 bg-warm-300 text-[#4A3118]'
                          : 'border-warm-200 bg-white text-[#8A6A4A]'
                      }`}
                    >
                      {meta.emoji} {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">
                选择图标（当前：{draft.icon}）
              </label>
              <div className="flex max-h-[132px] flex-wrap gap-1.5 overflow-y-auto rounded-2xl border-2 border-warm-100 bg-[#FFFDF7] p-2">
                {TASK_ICON_CANDIDATES.map((icon) => {
                  const active = draft.icon === icon;
                  return (
                    <button
                      key={icon}
                      type="button"
                      aria-label={`选择图标 ${icon}`}
                      onClick={() => {
                        playClick();
                        setDraft((prev) => ({ ...prev, icon }));
                      }}
                      className={`flex h-11 w-11 items-center justify-center rounded-xl text-2xl ${
                        active ? 'bg-warm-300 ring-2 ring-warm-500' : 'bg-white'
                      }`}
                    >
                      {icon}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">
                温柔语音播报词（留空将自动生成）
              </label>
              <input
                type="text"
                value={draft.voiceText}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, voiceText: event.target.value }))
                }
                className={`${PARENT_INPUT} w-full`}
                placeholder="宝贝，完成这个小任务，就能得到 10 枚金币哦！"
                maxLength={80}
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">难度</label>
              <div className="flex flex-wrap gap-2">
                {DIFFICULTY_OPTIONS.map((option) => {
                  const active = draft.difficulty === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => {
                        playClick();
                        setDraft((prev) => ({
                          ...prev,
                          difficulty: option.id,
                          coins: option.defaultCoins,
                        }));
                      }}
                      className={`min-h-[44px] rounded-full border-2 px-3 text-sm font-extrabold ${
                        active
                          ? 'border-warm-400 bg-warm-300 text-[#4A3118]'
                          : 'border-warm-200 bg-white text-[#8A6A4A]'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">金币奖励</label>
              <div className="flex flex-wrap gap-2">
                {coinChoices.map((coins) => {
                  const active = draft.coins === coins;
                  return (
                    <button
                      key={coins}
                      type="button"
                      onClick={() => {
                        playClick();
                        setDraft((prev) => ({ ...prev, coins }));
                      }}
                      className={`min-h-[44px] rounded-full border-2 px-4 text-sm font-extrabold ${
                        active
                          ? 'border-amber-400 bg-amber-200 text-amber-800'
                          : 'border-warm-200 bg-white text-[#8A6A4A]'
                      }`}
                    >
                      🪙 {coins}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">重复周期</label>
              <div className="flex flex-wrap gap-2">
                {SCHEDULE_OPTIONS.map((option) => {
                  const active = draft.schedule === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => {
                        playClick();
                        setDraft((prev) => ({ ...prev, schedule: option.id }));
                      }}
                      className={`min-h-[44px] rounded-full border-2 px-3 text-sm font-extrabold ${
                        active
                          ? 'border-warm-400 bg-warm-300 text-[#4A3118]'
                          : 'border-warm-200 bg-white text-[#8A6A4A]'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
              {draft.schedule === 'once' ? (
                <input
                  type="date"
                  value={draft.onceDate}
                  onChange={(event) =>
                    setDraft((prev) => ({ ...prev, onceDate: event.target.value }))
                  }
                  className={`${PARENT_INPUT} mt-2 w-full`}
                  aria-label="指定任务日期"
                />
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-warm-100 bg-[#FFFDF7] px-3 py-2">
              <span className="text-sm font-extrabold text-[#8A6A4A]">保存后立即启用</span>
              <ToggleSwitch
                checked={draft.enabled}
                onChange={(next) => setDraft((prev) => ({ ...prev, enabled: next }))}
                label="保存后立即启用任务"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button type="button" onClick={closeForm} className={PARENT_BTN_SECONDARY}>
              取消
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className={PARENT_BTN_PRIMARY}
            >
              {saving ? '保存中…' : editingTask ? '💾 保存修改' : '💾 发布任务'}
            </button>
          </div>
        </SectionCard>
      ) : null}

      {TASK_CATEGORY_ORDER.map((category) => {
        const meta = TASK_CATEGORY_META[category];
        const list = tasks
          .filter((task) => task.category === category)
          .sort((a, b) => a.sortOrder - b.sortOrder);
        return (
          <SectionCard key={category} title={`${meta.label}（${list.length}）`} icon={meta.emoji}>
            {list.length === 0 ? (
              <EmptyHint text="这个分类还没有任务，点上方「＋ 新建任务」添加一个吧～" />
            ) : (
              <div className="space-y-2">
                {list.map((task) => (
                  <div
                    key={task.id}
                    className={`flex flex-wrap items-center gap-3 rounded-2xl border-2 p-3 ${
                      task.enabled
                        ? 'border-warm-100 bg-[#FFFDF7]'
                        : 'border-stone-200 bg-stone-50 opacity-75'
                    }`}
                  >
                    <span
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-warm-100 text-2xl"
                      aria-hidden="true"
                    >
                      {task.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-extrabold text-[#5B4636]">
                          {task.title}
                        </span>
                        {task.isBuiltIn ? (
                          <span className="rounded-full bg-warm-100 px-2 py-0.5 text-[11px] font-bold text-[#A08060]">
                            内置
                          </span>
                        ) : (
                          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-700">
                            自定义
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs font-bold text-[#A08060]">
                        🪙 {task.coins} · {DIFFICULTY_LABEL[task.difficulty]} ·{' '}
                        {SCHEDULE_LABEL[task.schedule]}
                        {task.schedule === 'once' && task.onceDate
                          ? `（${task.onceDate}）`
                          : ''}{' '}
                        · {task.enabled ? '已启用' : '已停用'}
                      </p>
                      {task.voiceText ? (
                        <p className="mt-0.5 line-clamp-1 text-xs font-semibold text-[#B89B7D]">
                          🔊 {task.voiceText}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <ToggleSwitch
                        checked={task.enabled}
                        onChange={() => handleToggle(task)}
                        label={`${task.enabled ? '停用' : '启用'}任务：${task.title}`}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          playClick();
                          openEdit(task);
                        }}
                        className={PARENT_BTN_SECONDARY}
                      >
                        ✏️ 编辑
                      </button>
                      {!task.isBuiltIn ? (
                        <button
                          type="button"
                          onClick={() => handleDelete(task)}
                          className={PARENT_BTN_DANGER}
                        >
                          {pendingDeleteId === task.id ? '再点一次确认删除' : '🗑 删除'}
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        );
      })}
    </div>
  );
}
