/**
 * 暖阳童话庄园 · 满屏礼花金币庆祝浮层
 * - 监听 celebrationQueue[0]，仅在 !parentModeOpen 时自动弹出：
 *   家长在家长端批量审核完退出后，孩子一回到主界面就能看到惊喜庆祝；
 * - 最多 24 个轻量 Framer Motion 彩带与金币粒子（严守 iPad Air 2 <= 30 粒子红线）；
 * - 弹出瞬间触发 playCelebrate() + playCoin() + speak(event.voiceText)；
 * - 点击「🎉 太开心啦！」调用 shiftCelebration()，队列播完时调用 markTodayCelebrationsSeen()。
 */
import { useEffect, useMemo } from 'react';
import type { CSSProperties } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { playCelebrate, playCoin } from '../../utils/sound';
import { speak } from '../../utils/speech';

/** 粒子总数硬上限：24（架构红线 <= 30） */
const PARTICLE_COUNT = 24;
const CONFETTI_COLORS = ['#F8B65A', '#F27E93', '#7CC6F5', '#9BD68A', '#F7D35C', '#C7A2F2'];

interface Particle {
  id: number;
  leftPct: number;
  delay: number;
  duration: number;
  size: number;
  color: string;
  rotate: number;
  drift: number;
  isCoin: boolean;
}

/** 确定性伪随机：同一个庆祝事件 id 每次渲染生成相同分布，避免粒子跳动 */
function buildParticles(seed: string): Particle[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const rand = () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    h >>>= 0;
    return h / 4294967296;
  };

  const count = matchMedia('(pointer: coarse)').matches ? 14 : PARTICLE_COUNT;
  return Array.from({ length: count }, (_, index) => ({
    id: index,
    leftPct: 4 + rand() * 92,
    delay: rand() * 0.45,
    duration: 1.5 + rand() * 1.1,
    size: 12 + Math.round(rand() * 12),
    color: CONFETTI_COLORS[Math.floor(rand() * CONFETTI_COLORS.length) % CONFETTI_COLORS.length],
    rotate: Math.round(rand() * 640 - 320),
    drift: Math.round(rand() * 130 - 65),
    isCoin: index % 5 === 0,
  }));
}

export function CelebrationOverlay() {
  const celebrationQueue = useGameStore((s) => s.celebrationQueue);
  const parentModeOpen = useGameStore((s) => s.parentModeOpen);
  const profile = useGameStore((s) => s.profile);
  const shiftCelebration = useGameStore((s) => s.shiftCelebration);
  const markTodayCelebrationsSeen = useGameStore((s) => s.markTodayCelebrationsSeen);

  const current = celebrationQueue[0];
  const visible = Boolean(current) && !parentModeOpen;
  const currentId = current?.id ?? '';
  const particles = useMemo(() => buildParticles(currentId), [currentId]);

  useEffect(() => {
    if (!visible || !current) return;
    playCelebrate();
    playCoin();
    speak(current.voiceText, { enabled: profile.speechEnabled, rate: profile.speechRate });
    // 仅在新的庆祝事件弹出或从家长端返回时触发一次音效与语音
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, visible]);

  if (!visible || !current) return null;

  const handleClose = () => {
    const wasLast = celebrationQueue.length <= 1;
    shiftCelebration();
    if (wasLast) {
      void markTodayCelebrationsSeen();
    }
  };

  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#3E2C1C]/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="庆祝时刻"
    >
      {particles.map((particle) => (
        <span
          key={currentId + '-' + particle.id}
          aria-hidden="true"
          className="paper-confetti"
          style={
            {
              left: particle.leftPct + '%',
              width: particle.size,
              height: Math.round(particle.size * 0.58),
              fontSize: particle.size + 12,
              background: particle.isCoin ? 'none' : particle.color,
              animationDuration: particle.duration + 's',
              animationDelay: particle.delay + 's',
              '--drift': particle.drift + 'px',
              '--turn': particle.rotate + 'deg',
            } as CSSProperties
          }
        >
          {particle.isCoin ? '🪙' : ''}
        </span>
      ))}
      <div
        key={currentId}
        className="relative z-10 w-full max-w-[540px] rounded-[40px] border-4 border-amber-300 bg-[#FFFDF7] px-6 py-6 text-center shadow-[0_14px_0_0_rgba(150,100,45,0.35)]"
      >
        <div
          aria-hidden="true"
          className="mx-auto flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-b from-amber-200 to-orange-200 text-6xl shadow-inner"
        >
          {current.badgeIcon ?? '🎁'}
        </div>

        <h2 className="mt-3 text-2xl font-extrabold leading-snug text-[#6B4A2B]">{current.title}</h2>

        <div className="mt-1 flex flex-wrap items-center justify-center gap-4">
          {current.coins > 0 ? (
            <div className="text-4xl font-black text-amber-600">+{current.coins} 🪙</div>
          ) : null}
          {current.stars > 0 ? (
            <div className="text-3xl font-black text-amber-500">+{current.stars} ⭐</div>
          ) : null}
        </div>

        <p className="mx-auto mt-2 max-w-[420px] text-base font-bold leading-relaxed text-[#A08060]">
          {current.voiceText}
        </p>

        <button
          type="button"
          onClick={handleClose}
          className="mt-5 flex min-h-[84px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 px-6 text-2xl font-extrabold text-white shadow-[0_7px_0_0_#C97A2B] active:translate-y-[3px] active:shadow-[0_4px_0_0_#C97A2B]"
        >
          🎉 太开心啦！
        </button>

        {celebrationQueue.length > 1 ? (
          <p className="mt-2 text-sm font-extrabold text-amber-600">
            还有 {celebrationQueue.length - 1} 个惊喜在排队等着你哦！
          </p>
        ) : null}
      </div>
    </div>
  );
}
