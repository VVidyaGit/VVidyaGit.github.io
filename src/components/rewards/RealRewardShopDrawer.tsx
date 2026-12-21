/**
 * 暖阳童话庄园 · 孩子端现实奖励兑奖屋与奖券夹抽屉
 * - 顶部两大切换：愿望商店 / 🎫 我的奖券夹（待兑现数）；
 * - 愿望商店：展示所有 enabled 的现实奖励，长按 800ms 兑换（HoldConfirmButton），
 *   成功播放金币+庆祝音效并弹出「小奖券已收进奖券夹」提示，失败温柔语音鼓励并播放 playErrorSoft；
 * - 我的奖券夹：上半区金色虚线电影票展示待兑现奖券，下半区折叠弱化展示历史已兑现/已退币记录。
 */
import { StoryIcon } from '../common/StoryIcon';
import { useEffect, useMemo, useState } from 'react';
import type { RealRewardItem, RewardVoucher } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { getRewardStarCost } from '../../data/rewardTemplates';
import { DrawerShell } from '../common/DrawerShell';
import { HoldConfirmButton } from '../common/HoldConfirmButton';
import { formatShortDateTime } from '../../utils/format';
import { playCelebrate, playClick, playCoin, playErrorSoft } from '../../utils/sound';
import { speak } from '../../utils/speech';

type ShopTab = 'shop' | 'wallet';

interface ShopNotice {
  kind: 'success' | 'error';
  text: string;
}

export function RealRewardShopDrawer() {
  const profile = useGameStore((s) => s.profile);
  const realRewards = useGameStore((s) => s.realRewards);
  const rewardVouchers = useGameStore((s) => s.rewardVouchers);
  const today = useGameStore((s) => s.today);
  const redeemRealReward = useGameStore((s) => s.redeemRealReward);
  const setActiveDrawer = useGameStore((s) => s.setActiveDrawer);

  const [tab, setTab] = useState<ShopTab>('shop');
  const [notice, setNotice] = useState<ShopNotice | null>(null);
  const [busyRewardId, setBusyRewardId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const speechOptions = { enabled: profile.speechEnabled, rate: profile.speechRate };

  // 提示条自动消失
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const enabledRewards = useMemo(() => realRewards.filter((reward) => reward.enabled), [realRewards]);

  const pendingVouchers = useMemo(
    () => rewardVouchers.filter((v) => v.status === 'pending_fulfill'),
    [rewardVouchers],
  );

  const historyVouchers = useMemo(
    () =>
      rewardVouchers
        .filter((v) => v.status === 'fulfilled' || v.status === 'refunded')
        .sort((a, b) => (b.resolvedAt ?? b.redeemedAt) - (a.resolvedAt ?? a.redeemedAt)),
    [rewardVouchers],
  );

  /**
   * 周期剩余次数提示：直接调用 Store 的 getRewardPeriodUsedCount，不自行计算周期口径。
   * 组件已订阅 rewardVouchers 与 today，兑换后会立即重新渲染。
   */
  const describeLimit = (reward: RealRewardItem): { text: string; available: boolean } => {
    if (reward.limitPeriod === 'none' || reward.limitCount <= 0) {
      return { text: '不限次', available: true };
    }
    void today;
    const used = useGameStore.getState().getRewardPeriodUsedCount(reward);
    const remaining = Math.max(0, reward.limitCount - used);
    const periodLabel = reward.limitPeriod === 'daily' ? '今天' : '这周';
    if (remaining <= 0) {
      return { text: `${periodLabel}已换完啦`, available: false };
    }
    return { text: `${periodLabel}还可换 ${remaining} 次`, available: true };
  };

  const handleSpeakReward = (reward: RealRewardItem) => {
    playClick();
    speak(reward.voiceText, { ...speechOptions, fallback: 'reward' });
  };

  const handleSpeakVoucher = (voucher: RewardVoucher) => {
    playClick();
    speak(`快拿给爸爸妈妈兑现吧！我想兑换${voucher.titleSnapshot}！`, speechOptions);
  };

  const handleRedeem = async (reward: RealRewardItem) => {
    if (busyRewardId) return;
    setBusyRewardId(reward.id);
    try {
      const res = await redeemRealReward(reward.id);
      if (res.ok) {
        playCoin();
        playCelebrate();
        speak(res.message, speechOptions);
        setNotice({ kind: 'success', text: `🎫 小奖券已收进奖券夹！${res.message}` });
      } else {
        playErrorSoft();
        speak(res.message, speechOptions);
        setNotice({ kind: 'error', text: res.message });
      }
    } finally {
      setBusyRewardId(null);
    }
  };

  const handleShortTapShop = (reward: RealRewardItem) => {
    playClick();
    speak(`长按一下就能兑换「${reward.title}」啦！`, speechOptions);
  };

  return (
    <DrawerShell
      section="rewards"
      title="愿望兑奖屋"
      subtitle="用努力攒下的荣誉星星，换一件现实里的小愿望吧"
      onClose={() => setActiveDrawer(null)}
      headerExtra={
        <span className="flex h-12 items-center gap-1 rounded-full border-2 border-amber-200 bg-amber-50 px-3 text-base font-extrabold text-amber-700">
          <StoryIcon name="star" size={26} /> {profile.honorStars}
        </span>
      }
    >
      {/* 顶部两大切换按钮 */}
      <div className="paper-tabs ">
        <button
          type="button"
          onClick={() => {
            playClick();
            setTab('shop');
          }}
          aria-pressed={tab === 'shop'}
          className={`flex min-h-[64px] flex-1 items-center justify-center gap-2 rounded-full border-2 px-4 text-lg font-extrabold active:translate-y-[2px] ${
            tab === 'shop'
              ? 'border-warm-400 bg-warm-300 text-[#5B4636] shadow-inner'
              : 'border-warm-200 bg-white text-[#8A6A4A]'
          }`}
        >
          <StoryIcon name="rewards" size={30} /> 愿望商店
        </button>
        <button
          type="button"
          onClick={() => {
            playClick();
            setTab('wallet');
          }}
          aria-pressed={tab === 'wallet'}
          className={`flex min-h-[64px] flex-1 items-center justify-center gap-2 rounded-full border-2 px-4 text-lg font-extrabold active:translate-y-[2px] ${
            tab === 'wallet'
              ? 'border-amber-400 bg-amber-200 text-[#6B4A2B] shadow-inner'
              : 'border-warm-200 bg-white text-[#8A6A4A]'
          }`}
        >
          🎫 我的奖券夹（{pendingVouchers.length}）
        </button>
      </div>

      {/* 操作结果提示 */}
      {notice ? (
        <div
          className={`mb-3 flex flex-wrap items-center justify-between gap-2 rounded-3xl border-2 px-4 py-3 text-base font-extrabold ${
            notice.kind === 'success'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
              : 'border-rose-200 bg-rose-50 text-rose-600'
          }`}
          role="status"
        >
          <span>{notice.text}</span>
          {notice.kind === 'success' && tab === 'shop' ? (
            <button
              type="button"
              onClick={() => {
                playClick();
                setTab('wallet');
              }}
              className="flex min-h-[48px] items-center justify-center rounded-full bg-emerald-500 px-4 text-sm font-extrabold text-white active:translate-y-[1px]"
            >
              去奖券夹看看 →
            </button>
          ) : null}
        </div>
      ) : null}

      {tab === 'shop' ? (
        enabledRewards.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-[30px] border-2 border-dashed border-warm-200 bg-white/80 px-4 py-10 text-center">
            <span className="text-5xl">🎁</span>
            <p className="text-lg font-extrabold text-[#8A6A4A]">愿望商店暂时没有上架的奖励</p>
            <p className="text-sm font-bold text-[#B89B7D]">请爸爸妈妈在家长端「奖励管理」里上架新愿望哦～</p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {enabledRewards.map((reward) => {
              const limit = describeLimit(reward);
              const starCost = getRewardStarCost(reward);
              const diff = starCost - profile.honorStars;
              const canAfford = diff <= 0;
              return (
                <article key={reward.id} className="story-card">
                  <div className="flex items-start gap-3">
                    <div
                      className="flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-[26px] bg-gradient-to-b from-amber-100 to-rose-100 text-4xl"
                      aria-hidden="true"
                    >
                      {reward.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-xl font-extrabold leading-snug text-[#5B4636]">{reward.title}</h3>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-sm font-extrabold text-amber-700">
                          ⭐ {starCost} 星星
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            limit.available ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'
                          }`}
                        >
                          {limit.text}
                        </span>
                      </div>
                      {!canAfford ? (
                        <p className="mt-1 text-xs font-extrabold text-rose-500">
                          还差 {diff} 颗荣誉星星哦，认真完成小任务攒星星吧！
                        </p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSpeakReward(reward)}
                      aria-label={`朗读奖励：${reward.title}`}
                      className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-sky-200 bg-sky-50 text-2xl active:translate-y-[2px]"
                    >
                      <StoryIcon name="read" size={30} />
                    </button>
                  </div>

                  <HoldConfirmButton
                    durationMs={800}
                    disabled={busyRewardId === reward.id}
                    onConfirm={() => void handleRedeem(reward)}
                    onShortTap={() => handleShortTapShop(reward)}
                    ariaLabel={`长按兑换${reward.title}`}
                    className="w-full"
                  >
                    <span className="text-2xl leading-none" aria-hidden="true">
                      <StoryIcon name="rewards" size={32} />
                    </span>
                    <span>长按兑换</span>
                  </HoldConfirmButton>
                </article>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-3">
          <div className="rounded-3xl border-2 border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-800">
            🎫 把待兑现的小奖券拿给爸爸妈妈看，他们点「已兑现核销」就可以啦！
          </div>

          {/* 上半区：待兑现奖券（金色虚线电影票样式） */}
          {pendingVouchers.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-[30px] border-2 border-dashed border-warm-200 bg-white/80 px-4 py-8 text-center">
              <span className="text-5xl">🎫</span>
              <p className="text-lg font-extrabold text-[#8A6A4A]">还没有待兑现的奖券哦</p>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setTab('shop');
                }}
                className="flex min-h-[64px] items-center justify-center rounded-full bg-warm-400 px-6 text-lg font-extrabold text-[#5B4636] shadow-[0_5px_0_0_#D99A4E] active:translate-y-[2px]"
              >
                去愿望商店看看 →
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {pendingVouchers.map((voucher) => (
                <article
                  key={voucher.id}
                  className="relative flex items-center gap-3 overflow-hidden rounded-[28px] border-4 border-dashed border-amber-400 bg-gradient-to-r from-amber-50 via-yellow-50 to-orange-50 p-4"
                >
                  <div
                    className="flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-3xl bg-white text-4xl shadow-inner"
                    aria-hidden="true"
                  >
                    {voucher.iconSnapshot}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-extrabold text-white">
                        待兑现
                      </span>
                      <span className="text-xs font-extrabold text-amber-700">
                        {voucher.currency === 'stars'
                          ? `⭐ ${voucher.starsSpent ?? voucher.coinsSpent} 星星`
                          : `🪙 ${voucher.coinsSpent} 币`}
                      </span>
                    </div>
                    <h3 className="mt-1 text-xl font-extrabold leading-snug text-[#6B4A2B]">
                      {voucher.titleSnapshot}
                    </h3>
                    <p className="text-xs font-bold text-[#A08060]">
                      兑换时间：{formatShortDateTime(voucher.redeemedAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSpeakVoucher(voucher)}
                    aria-label={`朗读奖券：${voucher.titleSnapshot}`}
                    className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-amber-300 bg-white text-2xl active:translate-y-[2px]"
                  >
                    🔊
                  </button>
                </article>
              ))}
            </div>
          )}

          {/* 下半区：折叠弱化的历史记录 */}
          {historyVouchers.length > 0 ? (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setShowHistory((prev) => !prev);
                }}
                aria-expanded={showHistory}
                className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-full border-2 border-warm-200 bg-white px-4 text-base font-extrabold text-[#8A6A4A] active:translate-y-[1px]"
              >
                {showHistory ? '收起历史奖券记录 ▲' : `查看历史奖券记录（${historyVouchers.length}）▼`}
              </button>
              {showHistory ? (
                <div className="mt-2 space-y-2">
                  {historyVouchers.map((voucher) => (
                    <div
                      key={voucher.id}
                      className="flex items-center gap-3 rounded-2xl border border-warm-200 bg-white/70 px-4 py-2.5 opacity-80"
                    >
                      <span className="text-2xl" aria-hidden="true">
                        {voucher.iconSnapshot}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-extrabold text-[#6B4A2B]">
                          {voucher.titleSnapshot}
                        </p>
                        <p className="text-xs font-semibold text-[#A08060]">
                          {voucher.status === 'fulfilled'
                            ? '已兑现 ✅'
                            : voucher.currency === 'stars'
                              ? '已退星 ↩️'
                              : '已退币 ↩️'}{' '}
                          · {formatShortDateTime(voucher.resolvedAt ?? voucher.redeemedAt)}
                          {voucher.parentNote ? ` · ${voucher.parentNote}` : ''}
                        </p>
                      </div>
                      <span className="text-sm font-extrabold text-[#8A6A4A]">
                        {voucher.currency === 'stars'
                          ? `⭐ ${voucher.starsSpent ?? voucher.coinsSpent}`
                          : `🪙 ${voucher.coinsSpent}`}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </DrawerShell>
  );
}
