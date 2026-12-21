/**
 * 暖阳童话庄园 · 10 分钟护眼童话晚安锁屏浮层
 * - 严格遵守老 iPad Air 2 兼容与流畅度规范：采用不透明柔和星夜底色与轻量静态布局；
 * - 玩满单次上限后温和展示小月亮与入睡文案 + 冷却倒计时，孩子无法自行关闭；
 * - 家长可长按 2 秒触发 PIN 验证，验证后支持「延长 5 分钟」「立即重新开始」或「进入家长后台」。
 */
import { useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { formatCountdown, type SessionGuardSnapshot } from '../../utils/sessionGuard';
import { HoldConfirmButton } from './HoldConfirmButton';
import { PinGateModal } from '../parent/PinGateModal';
import { playClick, playCoin, playErrorSoft } from '../../utils/sound';
import { speak, stopSpeaking } from '../../utils/speech';

export interface SessionGuardOverlayProps {
  snapshot: SessionGuardSnapshot;
  limitMinutes: number;
  cooldownMinutes: number;
  onExtend: (extraMinutes: number) => void;
  onUnlockNow: () => void;
  onOpenParentDashboard: () => void;
}

export function SessionGuardOverlay({
  snapshot,
  limitMinutes,
  cooldownMinutes,
  onExtend,
  onUnlockNow,
  onOpenParentDashboard,
}: SessionGuardOverlayProps) {
  const profile = useGameStore((s) => s.profile);
  const parentModeOpen = useGameStore((s) => s.parentModeOpen);
  const [pinOpen, setPinOpen] = useState(false);
  const [parentActionsOpen, setParentActionsOpen] = useState(false);

  if (!snapshot.locked || parentModeOpen) return null;

  const speechOptions = { enabled: profile.speechEnabled, rate: profile.speechRate };

  const handleShortTapParent = () => {
    stopSpeaking();
    playErrorSoft();
    speak('这是爸爸妈妈的钥匙，需要长按 2 秒才能解锁哦！', speechOptions);
  };

  const handleConfirmParentHold = () => {
    playClick();
    setPinOpen(true);
  };

  const handleExtendFive = () => {
    playCoin();
    setParentActionsOpen(false);
    onExtend(5);
    speak('爸爸妈妈帮忙延长了 5 分钟，玩完记得保护小眼睛哦！', speechOptions);
  };

  const handleResetFull = () => {
    playCoin();
    setParentActionsOpen(false);
    onUnlockNow();
    speak('庄园重新开园啦，我们继续开心探险吧！', speechOptions);
  };

  const handleEnterDashboard = () => {
    playClick();
    setParentActionsOpen(false);
    onOpenParentDashboard();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1D1C3D]/95 p-4 text-amber-50"
      role="dialog"
      aria-modal="true"
      aria-label="庄园晚安护眼休息"
    >
      <div className="relative w-full max-w-[540px] rounded-[40px] border-4 border-amber-200/70 bg-[#2A2856] px-6 py-7 text-center shadow-[0_14px_0_0_rgba(12,11,30,0.65)]">
        {/* 顶部静态星星与月亮装饰（零高开销动画，老平板稳帧） */}
        <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-full border-4 border-amber-200/60 bg-[#3B3873] text-6xl shadow-inner">
          <span aria-hidden="true">🌙</span>
        </div>

        <h2 className="mt-4 text-3xl font-black tracking-wide text-amber-200">
          庄园晚安啦，休息保护小眼睛
        </h2>

        <p className="mx-auto mt-2.5 max-w-[430px] text-base font-bold leading-relaxed text-indigo-100">
          本次已经开心玩满 {limitMinutes} 分钟啦！小女孩和小宠物已经爬上阁楼小床盖好被子呼呼大睡
          Zzz～ 休息 {cooldownMinutes} 分钟后，太阳公公就会再升起来哦！
        </p>

        {/* 醒目倒计时胶囊 */}
        <div className="mx-auto mt-5 inline-flex flex-col items-center rounded-[28px] border-2 border-amber-300/60 bg-[#1F1D44] px-8 py-4">
          <span className="text-xs font-extrabold tracking-wider text-amber-200/80">
            距离下次开园还有
          </span>
          <span className="mt-1 font-mono text-5xl font-black tracking-widest text-amber-300">
            {formatCountdown(snapshot.remainingCooldownSeconds)}
          </span>
        </div>

        {/* 家长验证通过后的快捷操作面板 */}
        {parentActionsOpen ? (
          <div className="mt-5 rounded-[28px] border-2 border-amber-300/60 bg-[#35326A] p-4">
            <p className="mb-3 text-sm font-extrabold text-amber-200">
              🔓 家长身份已验证，请选择操作：
            </p>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                onClick={handleExtendFive}
                className="flex min-h-[64px] items-center justify-center rounded-full bg-emerald-500 px-4 text-base font-extrabold text-white shadow-[0_4px_0_0_#2F855A] active:translate-y-[2px]"
              >
                ⏰ 延长 5 分钟
              </button>
              <button
                type="button"
                onClick={handleResetFull}
                className="flex min-h-[64px] items-center justify-center rounded-full bg-amber-400 px-4 text-base font-extrabold text-[#4A3118] shadow-[0_4px_0_0_#C97A2B] active:translate-y-[2px]"
              >
                🔓 重新开始
              </button>
              <button
                type="button"
                onClick={handleEnterDashboard}
                className="flex min-h-[64px] items-center justify-center rounded-full bg-sky-200 px-4 text-base font-extrabold text-sky-950 shadow-[0_4px_0_0_#63A8CF] active:translate-y-[2px]"
              >
                ⚙️ 家长后台
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                playClick();
                setParentActionsOpen(false);
              }}
              className="mt-3 text-xs font-bold text-indigo-200 underline"
            >
              收起家长面板
            </button>
          </div>
        ) : (
          <div className="mt-6 flex flex-col items-center gap-2">
            <HoldConfirmButton
              size="sm"
              durationMs={2000}
              onConfirm={handleConfirmParentHold}
              onShortTap={handleShortTapParent}
              ariaLabel="家长延长或解锁，需长按 2 秒"
              className="border-amber-200/50 bg-[#3C3975] text-amber-100"
            >
              <span>🔒 长按 2 秒 · 家长延长 / 解锁</span>
            </HoldConfirmButton>
          </div>
        )}
      </div>

      {pinOpen ? (
        <PinGateModal
          onClose={() => setPinOpen(false)}
          onVerified={() => setParentActionsOpen(true)}
        />
      ) : null}
    </div>
  );
}
