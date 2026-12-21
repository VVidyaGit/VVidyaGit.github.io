/**
 * 暖阳童话庄园 · 家长端 Tab 3：现实奖励自定义管理
 * - 展示全部现实奖励（共读绘本 / 英文动画片 / 自由动画片 / 小零食等），支持一键上下架开关；
 * - 支持「+ 新增奖励」与编辑 / 删除（标题、图标候选网格、语音播报词、所需金币、频率限制：不限次 / 每日限 N 次 / 每周限 N 次）。
 */
import { useState } from 'react';
import type { RealRewardItem, RewardLimitPeriod } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { getRewardStarCost } from '../../data/rewardTemplates';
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

const REWARD_ICON_CANDIDATES = [
  '📖',
  '📺',
  '🎬',
  '🍓',
  '🎡',
  '🎀',
  '🧸',
  '🍦',
  '🍿',
  '🎨',
  '⚽',
  '🛝',
  '🎁',
  '🚲',
  '🏊',
  '🎠',
  '🍰',
  '🧁',
  '🎮',
  '🎪',
];

const LIMIT_PERIOD_OPTIONS: Array<{ id: RewardLimitPeriod; label: string }> = [
  { id: 'none', label: '不限次' },
  { id: 'daily', label: '每日限 N 次' },
  { id: 'weekly', label: '每周限 N 次' },
];

interface RewardDraft {
  title: string;
  icon: string;
  voiceText: string;
  coinsCost: number;
  limitPeriod: RewardLimitPeriod;
  limitCount: number;
  enabled: boolean;
}

const EMPTY_DRAFT: RewardDraft = {
  title: '',
  icon: '🎁',
  voiceText: '',
  coinsCost: 5,
  limitPeriod: 'none',
  limitCount: 1,
  enabled: true,
};

function describeRewardLimit(reward: Pick<RealRewardItem, 'limitPeriod' | 'limitCount'>): string {
  if (reward.limitPeriod === 'none' || reward.limitCount <= 0) return '不限次';
  return reward.limitPeriod === 'daily'
    ? `每日限 ${reward.limitCount} 次`
    : `每周限 ${reward.limitCount} 次`;
}

export function RewardEditorTab() {
  const realRewards = useGameStore((s) => s.realRewards);
  const upsertRealReward = useGameStore((s) => s.upsertRealReward);
  const toggleRealRewardEnabled = useGameStore((s) => s.toggleRealRewardEnabled);
  const deleteCustomRealReward = useGameStore((s) => s.deleteCustomRealReward);

  const { notice, showNotice } = useTransientNotice();
  const [formOpen, setFormOpen] = useState(false);
  const [editingReward, setEditingReward] = useState<RealRewardItem | null>(null);
  const [draft, setDraft] = useState<RewardDraft>({ ...EMPTY_DRAFT });
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    playClick();
    setEditingReward(null);
    setDraft({ ...EMPTY_DRAFT });
    setFormOpen(true);
  };

  const openEdit = (reward: RealRewardItem) => {
    setEditingReward(reward);
    setDraft({
      title: reward.title,
      icon: reward.icon,
      voiceText: reward.voiceText,
      coinsCost: getRewardStarCost(reward),
      limitPeriod: reward.limitPeriod,
      limitCount: reward.limitCount > 0 ? reward.limitCount : 1,
      enabled: reward.enabled,
    });
    setFormOpen(true);
  };

  const closeForm = () => {
    playClick();
    setFormOpen(false);
    setEditingReward(null);
  };

  const handleToggle = (reward: RealRewardItem) => {
    playClick();
    void (async () => {
      await toggleRealRewardEnabled(reward.id, !reward.enabled);
      showNotice({
        kind: 'info',
        text: reward.enabled
          ? `已下架「${reward.title}」，孩子端愿望商店不再显示`
          : `已上架「${reward.title}」，孩子现在可以在愿望商店兑换啦`,
      });
    })();
  };

  const handleDelete = (reward: RealRewardItem) => {
    playClick();
    if (pendingDeleteId !== reward.id) {
      setPendingDeleteId(reward.id);
      return;
    }
    void (async () => {
      const res = await deleteCustomRealReward(reward.id);
      setPendingDeleteId(null);
      showNotice({ kind: res.ok ? 'success' : 'error', text: res.message });
      if (!res.ok) playErrorSoft();
    })();
  };

  const handleSave = async () => {
    if (saving) return;
    const title = draft.title.trim();
    const coinsCost = Math.floor(Number(draft.coinsCost));
    if (!title) {
      playErrorSoft();
      showNotice({ kind: 'error', text: '请填写奖励标题' });
      return;
    }
    if (!Number.isFinite(coinsCost) || coinsCost < 1 || coinsCost > 999) {
      playErrorSoft();
      showNotice({ kind: 'error', text: '所需荣誉星星需在 1 ~ 999 之间' });
      return;
    }
    const rawCount = Math.floor(Number(draft.limitCount));
    const limitCount =
      draft.limitPeriod === 'none'
        ? 0
        : Number.isFinite(rawCount)
          ? Math.min(99, Math.max(1, rawCount))
          : 1;

    setSaving(true);
    try {
      const voiceText =
        draft.voiceText.trim() ||
        `用 ${coinsCost} 颗荣誉星星，换一次「${title}」吧！`;
      const res = await upsertRealReward({
        id: editingReward?.id,
        title,
        voiceText,
        icon: draft.icon,
        coinsCost,
        starsCost: coinsCost,
        limitPeriod: draft.limitPeriod,
        limitCount,
        enabled: draft.enabled,
        isBuiltIn: editingReward ? editingReward.isBuiltIn : false,
      });
      if (res.ok) {
        playCoin();
        showNotice({ kind: 'success', text: res.message });
        setFormOpen(false);
        setEditingReward(null);
      } else {
        playErrorSoft();
        showNotice({ kind: 'error', text: res.message });
      }
    } finally {
      setSaving(false);
    }
  };

  const sortedRewards = [...realRewards].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="space-y-4">
      <NoticeBanner notice={notice} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold text-[#A08060]">
          现实奖励改用稀缺「荣誉星星 ⭐」兑换（仅靠真实打卡与连签获得，与庄园虚拟金币隔离），配合每日 / 每周次数上限帮孩子建立健康节奏。
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-[56px] items-center justify-center gap-1.5 rounded-full bg-[#E8933A] px-6 text-lg font-extrabold text-white shadow-[0_4px_0_0_#C97A2B] active:translate-y-[2px] active:shadow-none"
        >
          ＋ 新增奖励
        </button>
      </div>

      {formOpen ? (
        <SectionCard
          title={editingReward ? `编辑奖励：${editingReward.title}` : '新增现实奖励'}
          icon="🎁"
          right={
            <button type="button" onClick={closeForm} className={PARENT_BTN_SECONDARY}>
              收起表单
            </button>
          }
        >
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">奖励标题</label>
              <input
                type="text"
                value={draft.title}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, title: event.target.value }))
                }
                className={`${PARENT_INPUT} w-full`}
                placeholder="例如：周末去公园放风筝"
                maxLength={24}
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">
                选择图标（当前：{draft.icon}）
              </label>
              <div className="flex max-h-[132px] flex-wrap gap-1.5 overflow-y-auto rounded-2xl border-2 border-warm-100 bg-[#FFFDF7] p-2">
                {REWARD_ICON_CANDIDATES.map((icon) => {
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
                placeholder="用 5 颗荣誉星星，换一次香甜的小愿望吧！"
                maxLength={80}
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">
                所需荣誉星星 ⭐（1 ~ 999）
              </label>
              <input
                type="number"
                min={1}
                max={999}
                value={draft.coinsCost}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, coinsCost: Number(event.target.value) }))
                }
                className={`${PARENT_INPUT} w-36 text-center`}
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">频率限制</label>
              <div className="flex flex-wrap items-center gap-2">
                {LIMIT_PERIOD_OPTIONS.map((option) => {
                  const active = draft.limitPeriod === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => {
                        playClick();
                        setDraft((prev) => ({
                          ...prev,
                          limitPeriod: option.id,
                          limitCount:
                            option.id === 'none' ? prev.limitCount : Math.max(1, prev.limitCount),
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
                {draft.limitPeriod !== 'none' ? (
                  <span className="flex items-center gap-1.5 text-sm font-extrabold text-[#8A6A4A]">
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={draft.limitCount}
                      onChange={(event) =>
                        setDraft((prev) => ({
                          ...prev,
                          limitCount: Number(event.target.value),
                        }))
                      }
                      className={`${PARENT_INPUT} w-20 text-center`}
                      aria-label="周期限制次数"
                    />
                    次
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-warm-100 bg-[#FFFDF7] px-3 py-2 md:col-span-2">
              <span className="text-sm font-extrabold text-[#8A6A4A]">
                保存后立即上架到孩子端愿望商店
              </span>
              <ToggleSwitch
                checked={draft.enabled}
                onChange={(next) => setDraft((prev) => ({ ...prev, enabled: next }))}
                label="保存后立即上架"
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
              {saving ? '保存中…' : editingReward ? '💾 保存修改' : '💾 发布奖励'}
            </button>
          </div>
        </SectionCard>
      ) : null}

      <SectionCard title={`全部现实奖励（${sortedRewards.length}）`} icon="🎁">
        {sortedRewards.length === 0 ? (
          <EmptyHint text="现在还没有现实奖励，点上方「＋ 新增奖励」给孩子准备第一个小愿望吧～" />
        ) : (
          <div className="space-y-2">
            {sortedRewards.map((reward) => (
              <div
                key={reward.id}
                className={`flex flex-wrap items-center gap-3 rounded-2xl border-2 p-3 ${
                  reward.enabled
                    ? 'border-warm-100 bg-[#FFFDF7]'
                    : 'border-stone-200 bg-stone-50 opacity-75'
                }`}
              >
                <span
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-warm-100 text-2xl"
                  aria-hidden="true"
                >
                  {reward.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-extrabold text-[#5B4636]">
                      {reward.title}
                    </span>
                    {reward.isBuiltIn ? (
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
                    ⭐ {getRewardStarCost(reward)} 星星 · {describeRewardLimit(reward)} ·{' '}
                    {reward.enabled ? '上架中' : '已下架'}
                  </p>
                  {reward.voiceText ? (
                    <p className="mt-0.5 line-clamp-1 text-xs font-semibold text-[#B89B7D]">
                      🔊 {reward.voiceText}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <ToggleSwitch
                    checked={reward.enabled}
                    onChange={() => handleToggle(reward)}
                    label={`${reward.enabled ? '下架' : '上架'}奖励：${reward.title}`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      openEdit(reward);
                    }}
                    className={PARENT_BTN_SECONDARY}
                  >
                    ✏️ 编辑
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(reward)}
                    className={PARENT_BTN_DANGER}
                  >
                    {pendingDeleteId === reward.id ? '再点一次确认删除' : '🗑 删除'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
