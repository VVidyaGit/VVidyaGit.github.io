/**
 * 暖阳童话庄园 · 家长端 Tab 1：待审与核销（默认首屏）
 * - 待审核任务区：一键全部通过 / 单条通过发币 / 单条退回并鼓励（3 个快捷鼓励语 + 自定义输入）；
 * - 待兑现现实奖券区：每张支持「✅ 已兑现核销」与「↩️ 取消并全额退币」；
 * - 快捷临时表扬红包区：金币数（快捷 +5 / +10 / +20）与表扬理由，调用 giveParentBonusCoins。
 */
import { useMemo, useState } from 'react';
import type { DailyTaskLog, RewardVoucher } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { getTaskStarReward } from '../../data/taskTemplates';
import { TASK_CATEGORY_META } from '../tasks/taskCategoryMeta';
import { formatShortDateTime } from '../../utils/format';
import { playClick, playCoin, playErrorSoft } from '../../utils/sound';
import {
  EmptyHint,
  NoticeBanner,
  PARENT_BTN_DANGER,
  PARENT_BTN_PRIMARY,
  PARENT_BTN_SECONDARY,
  PARENT_BTN_SUCCESS,
  PARENT_INPUT,
  SectionCard,
  useTransientNotice,
} from './ParentUi';

const QUICK_ENCOURAGEMENTS = ['再认真检查一下哦', '没关系，明天继续加油！', '再试一次一定可以！'];
const QUICK_BONUS_REASONS = ['主动帮妈妈收碗', '自己乖乖收玩具', '今天特别有礼貌'];
const BONUS_AMOUNTS = [5, 10, 20];
const BONUS_STAR_AMOUNTS = [1, 2, 5];

export function TaskReviewTab() {
  const tasks = useGameStore((s) => s.tasks);
  const dailyTaskLogs = useGameStore((s) => s.dailyTaskLogs);
  const rewardVouchers = useGameStore((s) => s.rewardVouchers);
  const coinLedger = useGameStore((s) => s.coinLedger);
  const today = useGameStore((s) => s.today);
  const parentSettings = useGameStore((s) => s.parentSettings);
  const profile = useGameStore((s) => s.profile);
  const approveTaskLog = useGameStore((s) => s.approveTaskLog);
  const approveAllPendingTasks = useGameStore((s) => s.approveAllPendingTasks);
  const rejectTaskLog = useGameStore((s) => s.rejectTaskLog);
  const fulfillVoucher = useGameStore((s) => s.fulfillVoucher);
  const refundVoucher = useGameStore((s) => s.refundVoucher);
  const giveParentBonusCoins = useGameStore((s) => s.giveParentBonusCoins);
  const giveParentBonusStars = useGameStore((s) => s.giveParentBonusStars);

  const { notice, showNotice } = useTransientNotice();
  const [busy, setBusy] = useState(false);
  const [rejectOpenId, setRejectOpenId] = useState<string | null>(null);
  const [rejectFeedback, setRejectFeedback] = useState(QUICK_ENCOURAGEMENTS[0]);
  const [bonusMode, setBonusMode] = useState<'coins' | 'stars'>('stars');
  const [bonusAmount, setBonusAmount] = useState(2);
  const [bonusReason, setBonusReason] = useState('');

  const pendingLogs = useMemo(
    () => useGameStore.getState().getPendingReviewLogs(),
    [dailyTaskLogs],
  );
  const taskMap = useMemo(() => new Map(tasks.map((task) => [task.id, task])), [tasks]);
  const pendingVouchers = useMemo(
    () => rewardVouchers.filter((v) => v.status === 'pending_fulfill'),
    [rewardVouchers],
  );
  const earnedToday = useMemo(
    () => useGameStore.getState().getTodayEarnedCoins('task_reward'),
    [coinLedger, today],
  );
  const earnedStarsToday = useMemo(
    () => useGameStore.getState().getTodayEarnedStars(),
    [dailyTaskLogs, today],
  );

  const handleApproveAll = async () => {
    if (busy || pendingLogs.length === 0) return;
    playClick();
    setBusy(true);
    try {
      const res = await approveAllPendingTasks();
      showNotice({ kind: res.ok ? 'success' : 'error', text: res.message });
      if (res.ok) playCoin();
    } finally {
      setBusy(false);
    }
  };

  const handleApproveOne = async (log: DailyTaskLog) => {
    if (busy) return;
    playClick();
    setBusy(true);
    try {
      const res = await approveTaskLog(log.id, '真棒！继续保持哦');
      showNotice({ kind: res.ok ? 'success' : 'error', text: res.message });
      if (res.ok) playCoin();
      else playErrorSoft();
    } finally {
      setBusy(false);
    }
  };

  const handleRejectConfirm = async (log: DailyTaskLog) => {
    if (busy) return;
    playClick();
    setBusy(true);
    try {
      const feedback = rejectFeedback.trim() || '再认真检查一下，加油哦！';
      const res = await rejectTaskLog(log.id, feedback);
      showNotice({ kind: res.ok ? 'success' : 'error', text: res.message });
      if (res.ok) {
        playErrorSoft();
        setRejectOpenId(null);
        setRejectFeedback(QUICK_ENCOURAGEMENTS[0]);
      } else {
        playErrorSoft();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleFulfill = async (voucher: RewardVoucher) => {
    if (busy) return;
    playClick();
    setBusy(true);
    try {
      const res = await fulfillVoucher(voucher.id);
      showNotice({ kind: res.ok ? 'success' : 'error', text: res.message });
      if (res.ok) playCoin();
      else playErrorSoft();
    } finally {
      setBusy(false);
    }
  };

  const handleRefund = async (voucher: RewardVoucher) => {
    if (busy) return;
    playClick();
    setBusy(true);
    try {
      const res = await refundVoucher(voucher.id);
      showNotice({ kind: res.ok ? 'success' : 'error', text: res.message });
      if (res.ok) playCoin();
      else playErrorSoft();
    } finally {
      setBusy(false);
    }
  };

  const handleGiveBonus = async () => {
    const amount = Math.floor(Number(bonusAmount));
    const maxAllowed = bonusMode === 'stars' ? 50 : 200;
    if (!Number.isFinite(amount) || amount <= 0 || amount > maxAllowed) {
      playErrorSoft();
      showNotice({
        kind: 'error',
        text:
          bonusMode === 'stars'
            ? '表扬荣誉星数需在 1 ~ 50 之间哦'
            : '表扬红包金币数需在 1 ~ 200 之间哦',
      });
      return;
    }
    if (busy) return;
    playClick();
    setBusy(true);
    try {
      const res =
        bonusMode === 'stars'
          ? await giveParentBonusStars(amount, bonusReason)
          : await giveParentBonusCoins(amount, bonusReason);
      showNotice({ kind: res.ok ? 'success' : 'error', text: res.message });
      if (res.ok) {
        playCoin();
        setBonusReason('');
      } else {
        playErrorSoft();
      }
    } finally {
      setBusy(false);
    }
  };

  const bumpBonus = (delta: number) => {
    playClick();
    const maxAllowed = bonusMode === 'stars' ? 50 : 200;
    setBonusAmount((prev) => {
      const base = Number.isFinite(prev) ? prev : 0;
      return Math.min(maxAllowed, Math.max(0, Math.floor(base) + delta));
    });
  };

  return (
    <div className="space-y-4">
      <NoticeBanner notice={notice} />

      {/* 待审核任务区 */}
      <SectionCard
        title={`待审核任务（${pendingLogs.length}）`}
        icon="📝"
        right={
          <button
            type="button"
            disabled={busy || pendingLogs.length === 0}
            onClick={() => void handleApproveAll()}
            className={PARENT_BTN_SUCCESS}
          >
            ⚡ 一键全部通过
          </button>
        }
      >
        <p className="mb-3 text-sm font-bold text-[#A08060]">
          今日任务金币已发 🪙 {earnedToday} / 上限 {parentSettings.dailyTaskCoinCap} · 今日荣誉星 ⭐{' '}
          {earnedStarsToday} / 上限 {parentSettings.dailyStarCap ?? 12}（当前孩子：{profile.name}，拥有 ⭐{' '}
          {profile.honorStars}）
        </p>

        {pendingLogs.length === 0 ? (
          <EmptyHint text="现在没有等待审核的任务，孩子提交后会出现在这里～" />
        ) : (
          <div className="space-y-2">
            {pendingLogs.map((log) => {
              const task = taskMap.get(log.taskId);
              const meta = task ? TASK_CATEGORY_META[task.category] : null;
              const rejecting = rejectOpenId === log.id;
              return (
                <div
                  key={log.id}
                  className="rounded-2xl border-2 border-warm-100 bg-[#FFFDF7] p-3"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-warm-100 text-3xl"
                      aria-hidden="true"
                    >
                      {task?.icon ?? '📌'}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-lg font-extrabold leading-snug text-[#5B4636]">
                        {task?.title ?? log.taskId}
                      </p>
                      <p className="mt-0.5 text-xs font-bold text-[#A08060]">
                        {meta ? `${meta.emoji} ${meta.label} · ` : ''}奖励 🪙 {task?.coins ?? 0} + ⭐{' '}
                        {task ? getTaskStarReward(task.difficulty) : 1} · 提交于{' '}
                        {log.submittedAt ? formatShortDateTime(log.submittedAt) : '刚刚'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleApproveOne(log)}
                        className={PARENT_BTN_SUCCESS}
                      >
                        ✅ 通过发币
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          playClick();
                          setRejectOpenId(rejecting ? null : log.id);
                          setRejectFeedback(QUICK_ENCOURAGEMENTS[0]);
                        }}
                        className={PARENT_BTN_DANGER}
                      >
                        ↩️ 退回并鼓励
                      </button>
                    </div>
                  </div>

                  {rejecting ? (
                    <div className="mt-3 rounded-2xl border-2 border-rose-200 bg-rose-50 p-3">
                      <p className="mb-2 text-sm font-extrabold text-rose-600">
                        选一句温柔鼓励的话，或者自己写一句：
                      </p>
                      <div className="mb-2 flex flex-wrap gap-2">
                        {QUICK_ENCOURAGEMENTS.map((phrase) => (
                          <button
                            key={phrase}
                            type="button"
                            onClick={() => {
                              playClick();
                              setRejectFeedback(phrase);
                            }}
                            className={`min-h-[44px] rounded-full border-2 px-3 text-sm font-extrabold ${
                              rejectFeedback === phrase
                                ? 'border-rose-400 bg-rose-200 text-rose-700'
                                : 'border-rose-200 bg-white text-rose-500'
                            }`}
                          >
                            {phrase}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={rejectFeedback}
                          onChange={(event) => setRejectFeedback(event.target.value)}
                          className={`${PARENT_INPUT} min-w-[220px] flex-1`}
                          placeholder="给孩子写一句温柔的鼓励"
                          maxLength={60}
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRejectConfirm(log)}
                          className={PARENT_BTN_DANGER}
                        >
                          确认退回并鼓励
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playClick();
                            setRejectOpenId(null);
                          }}
                          className={PARENT_BTN_SECONDARY}
                        >
                          取消
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* 待兑现现实奖券区 */}
      <SectionCard title={`待兑现现实奖券（${pendingVouchers.length}）`} icon="🎫">
        {pendingVouchers.length === 0 ? (
          <EmptyHint text="现在没有待兑现的奖券～孩子在兑奖屋兑换后会出现在这里。" />
        ) : (
          <div className="space-y-2">
            {pendingVouchers.map((voucher) => (
              <div
                key={voucher.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/70 p-3"
              >
                <span
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-3xl"
                  aria-hidden="true"
                >
                  {voucher.iconSnapshot}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-lg font-extrabold leading-snug text-[#5B4636]">
                    {voucher.titleSnapshot}
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-[#A08060]">
                    消耗{' '}
                    {voucher.currency === 'stars'
                      ? `⭐ ${voucher.starsSpent ?? voucher.coinsSpent} 星星`
                      : `🪙 ${voucher.coinsSpent} 币`}{' '}
                    · 兑换于 {formatShortDateTime(voucher.redeemedAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleFulfill(voucher)}
                    className={PARENT_BTN_SUCCESS}
                  >
                    ✅ 已兑现核销
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRefund(voucher)}
                    className={PARENT_BTN_DANGER}
                  >
                    {voucher.currency === 'stars' ? '↩️ 取消并全额退星' : '↩️ 取消并全额退币'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {/* 快捷临时表扬红包区 */}
      <SectionCard
        title="快捷临时表扬红包（支持发荣誉星或金币）"
        icon="💖"
        right={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                playClick();
                setBonusMode('stars');
                setBonusAmount(2);
              }}
              className={`min-h-[44px] rounded-full border-2 px-3 text-sm font-extrabold ${
                bonusMode === 'stars'
                  ? 'border-amber-400 bg-amber-200 text-[#4A3118]'
                  : 'border-warm-200 bg-white text-[#8A6A4A]'
              }`}
            >
              ⭐ 奖励荣誉星
            </button>
            <button
              type="button"
              onClick={() => {
                playClick();
                setBonusMode('coins');
                setBonusAmount(10);
              }}
              className={`min-h-[44px] rounded-full border-2 px-3 text-sm font-extrabold ${
                bonusMode === 'coins'
                  ? 'border-warm-400 bg-warm-300 text-[#4A3118]'
                  : 'border-warm-200 bg-white text-[#8A6A4A]'
              }`}
            >
              🪙 奖励金币
            </button>
          </div>
        }
      >
        <div className="grid gap-3 md:grid-cols-[auto_1fr_auto] md:items-end">
          <div>
            <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">
              {bonusMode === 'stars' ? '荣誉星数（1 ~ 50）' : '金币数（1 ~ 200）'}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min={1}
                max={bonusMode === 'stars' ? 50 : 200}
                value={bonusAmount}
                onChange={(event) => setBonusAmount(Number(event.target.value))}
                className={`${PARENT_INPUT} w-24 text-center`}
                aria-label={bonusMode === 'stars' ? '临时表扬荣誉星数' : '临时表扬金币数'}
              />
              {(bonusMode === 'stars' ? BONUS_STAR_AMOUNTS : BONUS_AMOUNTS).map((amount) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => bumpBonus(amount)}
                  className={PARENT_BTN_SECONDARY}
                >
                  +{amount}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">表扬理由</label>
            <input
              type="text"
              value={bonusReason}
              onChange={(event) => setBonusReason(event.target.value)}
              className={`${PARENT_INPUT} w-full`}
              placeholder="例如：主动帮妈妈收碗"
              maxLength={50}
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {QUICK_BONUS_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => {
                    playClick();
                    setBonusReason(reason);
                  }}
                  className="min-h-[44px] rounded-full border-2 border-warm-200 bg-white px-3 text-sm font-extrabold text-[#8A6A4A]"
                >
                  {reason}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGiveBonus()}
            className={PARENT_BTN_PRIMARY}
          >
            💖 发奖励（{bonusMode === 'stars' ? '⭐' : '🪙'}{' '}
            {Number.isFinite(bonusAmount) ? Math.max(0, Math.floor(bonusAmount)) : 0}）
          </button>
        </div>
        <p className="mt-2 text-xs font-bold text-[#A08060]">
          奖励会立刻到账；等您点击右上角「← 返回孩子界面」，孩子就会看到惊喜庆祝礼花哦！
        </p>
      </SectionCard>
    </div>
  );
}
