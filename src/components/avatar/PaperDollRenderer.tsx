/**
 * ============================================================================
 * 暖阳童话庄园 · 3D 微缩盲盒小女孩渲染器（高清透明贴图 + 自由叠加头饰/配饰）
 * ============================================================================
 * - 主体采用 15 套 480x620 高清无黑线 3D 盲盒透明 .webp，与大庄园和三面墙木屋 100% 浑然一体；
 * - 支持背后精灵翅膀、头顶发卡/蝴蝶结/花环/小皇冠/天使光环、以及手持魔法棒/气球/斜挎小包自由叠加；
 * - 零大面积 filter/backdrop-blur，老 iPad Air 2 (A8X) 丝滑满帧。
 * ============================================================================
 */
import { useState } from 'react';
import type { EquippedAvatar } from '../../types/game';
import { AVATAR_CATALOG } from '../../data/catalogAvatar';
import { Bow, Flower, Paints, Star, Wings, usePaint } from '../common/Miniature';

interface Props {
  equipped: EquippedAvatar;
  className?: string;
  interactive?: boolean;
  happyPulse?: boolean;
  walking?: boolean;
  facingLeft?: boolean;
  onClick?: () => void;
}

const DEFAULT_OUTFIT_IMG = '/assets/avatar/outfits/outfit_daily.webp';

const OUTFIT_SRC_MAP = new Map(
  AVATAR_CATALOG.filter((item) => item.slot === 'dress').map((item) => [item.id, item.assetKey]),
);

function resolveOutfitSrc(equipped: EquippedAvatar): string {
  if (equipped.dress && OUTFIT_SRC_MAP.has(equipped.dress)) {
    return OUTFIT_SRC_MAP.get(equipped.dress)!;
  }
  return DEFAULT_OUTFIT_IMG;
}

export function PaperDollRenderer({
  equipped,
  className = '',
  interactive,
  happyPulse,
  walking = false,
  facingLeft = false,
  onClick,
}: Props) {
  const { id, paint: p } = usePaint();
  const [jump, setJump] = useState(false);

  const outfitSrc = resolveOutfitSrc(equipped);
  const hat = equipped.headwear?.replace('avatar_headwear_', '') ?? null;
  const acc = equipped.accessory?.replace('avatar_accessory_', '') ?? null;

  const svg = (
    <svg
      viewBox="0 0 280 380"
      className="pointer-events-none h-full w-full overflow-visible"
      aria-label="暖阳童话小女孩"
      role="img"
    >
      <Paints id={id} />

      {/* 脚底暖阳落地投影，让手办自然站立在木地板与石板路上 */}
      <ellipse cx="140" cy="364" rx="76" ry="13" fill={p('shade')} />

      <g
        transform={facingLeft ? 'translate(280 0) scale(-1 1)' : undefined}
      >
        <g
          className={
            jump || happyPulse
              ? 'toy-jump'
              : walking
                ? 'toy-walk'
                : interactive
                  ? 'toy-live'
                  : ''
          }
          onAnimationEnd={(ev) => {
            if (ev.target === ev.currentTarget) setJump(false);
          }}
        >
        {/* 背后层：透明精灵小翅膀 */}
        {acc === 'fairy_wings' && (
          <g transform="translate(140 242) scale(1.38 0.9)" fill={p('blue')} opacity="0.92">
            <Wings />
          </g>
        )}

        {/* 背后层：飘飘爱心小气球（牵在左手旁） */}
        {acc === 'heart_balloon' && (
          <g transform="translate(46 154)">
            <path
              d="M20 96 Q14 55 20 18"
              fill="none"
              stroke="#e5b887"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M20 20 C2 6 0-22 14-24 C20-25 22-17 20-12 C22-17 26-25 32-24 C46-22 44 6 20 20 Z"
              fill={p('pink')}
            />
            <ellipse cx="13" cy="-12" rx="4" ry="7" fill="#fff" opacity="0.55" transform="rotate(-20 13 -12)" />
          </g>
        )}

        {/* 主体层：高清 3D 微缩盲盒小女孩立绘（480x620 等比对齐至 280x366） */}
        <image
          href={outfitSrc}
          x="3"
          y="4"
          width="274"
          height="356"
          preserveAspectRatio="xMidYMax meet"
        />

        {/* 前景配饰层：斜挎小包 / 手持魔法棒 */}
        {acc === 'strawberry_bag' && (
          <g transform="translate(182 254)">
            <path d="M-24-36 Q-4-12 0 4" fill="none" stroke="#e58c9b" strokeWidth="4" strokeLinecap="round" />
            <path d="M-16 0 Q0-8 16 0 C18 22 8 34 0 36 C-8 34-18 22-16 0 Z" fill={p('red')} />
            <path d="M-12 0 Q0 8 12 0 L6-7 L0-2 L-6-7 Z" fill={p('mint')} />
            <circle cx="-5" cy="14" r="2" fill="#fff4c4" />
            <circle cx="5" cy="12" r="2" fill="#fff4c4" />
            <circle cx="0" cy="22" r="2" fill="#fff4c4" />
          </g>
        )}

        {acc === 'rainbow_bag' && (
          <g transform="translate(184 252)">
            <path d="M-24-34 Q-4-10 0 4" fill="none" stroke="#85b7e0" strokeWidth="4" strokeLinecap="round" />
            <rect x="-16" y="0" width="32" height="30" rx="10" fill={p('blue')} />
            <path d="M-13 12 Q0 2 13 12" fill="none" stroke="#ff9aa2" strokeWidth="4" strokeLinecap="round" />
            <path d="M-10 16 Q0 8 10 16" fill="none" stroke="#ffdf7e" strokeWidth="4" strokeLinecap="round" />
            <path d="M-7 20 Q0 14 7 20" fill="none" stroke="#9ee0b8" strokeWidth="4" strokeLinecap="round" />
          </g>
        )}

        {acc === 'magic_wand' && (
          <g transform="translate(62 232) rotate(-26)">
            <rect x="-3.5" y="0" width="7" height="58" rx="3.5" fill={p('cream')} />
            <g transform="translate(0 -4) scale(1.45)" fill={p('gold')}>
              <Star />
            </g>
            <g transform="translate(0 -4) scale(0.75)" fill="#fffdf0">
              <Star />
            </g>
          </g>
        )}

        {/* 前景头饰层：发卡 / 蝴蝶结 / 花环 / 小皇冠 / 天使光环 */}
        {hat === 'star_clip' && (
          <g transform="translate(186 78) rotate(14) scale(1.25)" fill={p('gold')}>
            <Star />
          </g>
        )}

        {hat === 'pink_bow' && (
          <g transform="translate(140 44) scale(1.35)" fill={p('pink')}>
            <Bow />
          </g>
        )}

        {hat === 'flower_crown' && (
          <g transform="translate(140 52)">
            <path d="M-58 8 Q0-16 58 8" fill="none" stroke="#7fb36e" strokeWidth="6" strokeLinecap="round" />
            {[-42, -16, 16, 42].map((fx, idx) => (
              <g
                key={fx}
                transform={`translate(${fx} ${idx === 1 || idx === 2 ? -5 : 3}) scale(1.05)`}
                fill={idx % 2 === 0 ? p('pink') : p('cream')}
              >
                <Flower />
              </g>
            ))}
          </g>
        )}

        {hat === 'tiara' && (
          <g transform="translate(140 38)" fill={p('gold')}>
            <path d="M-32 14 L-26-10 L-10 4 L0-18 L10 4 L26-10 L32 14 Z" stroke="#fff6cc" strokeWidth="2" />
            <circle cx="0" cy="4" r="4.5" fill={p('pink')} />
            <circle cx="-17" cy="7" r="3" fill="#fffdf2" />
            <circle cx="17" cy="7" r="3" fill="#fffdf2" />
          </g>
        )}

        {hat === 'halo' && (
          <ellipse
            cx="140"
            cy="22"
            rx="44"
            ry="11"
            fill="none"
            stroke={p('gold')}
            strokeWidth="7"
            opacity="0.92"
          />
        )}
        </g>
      </g>
    </svg>
  );

  if (!interactive) return <div className={className}>{svg}</div>;

  return (
    <button
      type="button"
      className={className + ' block min-h-[64px] min-w-[64px]'}
      aria-label="点一点小女孩打招呼"
      onClick={() => {
        setJump(true);
        onClick?.();
      }}
    >
      {svg}
    </button>
  );
}
