/**
 * ============================================================================
 * 暖阳童话庄园 · 4 只 3D 盲盒手办萌宠渲染组件（精准像素锚点饰品贴合）
 * ============================================================================
 * - 主图采用 384x384 无白边 3D 盲盒透明 PNG（/assets/pets/*.png）；
 * - 12 款宠物饰品全部依据 4 张真实 PNG 实测的头顶 / 双眼 / 脖颈 / 后背像素坐标
 *   精准定位，彻底消除帽子飘移、墨镜错位、项圈下垂等问题。
 * ============================================================================
 */
import type { PetSpeciesId } from '../../types/game';
import { Bow, Flower, Paints, Star, Wings, usePaint } from '../common/Miniature';

export type Reaction = 'idle' | 'happy' | 'eat' | 'bath';

interface Props {
  speciesId: PetSpeciesId;
  equippedSkinId?: string | null;
  hunger?: number;
  cleanliness?: number;
  reaction?: Reaction;
  walking?: boolean;
  facingLeft?: boolean;
  className?: string;
}

export interface PetAnchorSpec {
  headTop: { x: number; y: number };
  halo: { x: number; y: number };
  eyes: { x: number; y: number; span: number };
  neck: { x: number; y: number; width: number };
  back: { x: number; y: number; scale: number };
  hatScale: number;
}

/** 依据 public/assets/pets/*.png 在 200x200 viewBox（image x=10 y=6 w=180 h=180）下逐像素标定的锚点 */
export const PET_ANCHORS: Record<PetSpeciesId, PetAnchorSpec> = {
  orange_cat: {
    headTop: { x: 114, y: 27 },
    halo: { x: 114, y: 12 },
    eyes: { x: 114, y: 68, span: 44 },
    neck: { x: 114, y: 108, width: 62 },
    back: { x: 110, y: 124, scale: 0.92 },
    hatScale: 0.92,
  },
  baby_dino: {
    headTop: { x: 78, y: 22 },
    halo: { x: 78, y: 8 },
    eyes: { x: 73, y: 58, span: 38 },
    neck: { x: 84, y: 98, width: 52 },
    back: { x: 96, y: 118, scale: 0.9 },
    hatScale: 0.85,
  },
  white_bunny: {
    headTop: { x: 96, y: 26 },
    halo: { x: 96, y: 11 },
    eyes: { x: 95, y: 69, span: 48 },
    neck: { x: 96, y: 105, width: 54 },
    back: { x: 96, y: 122, scale: 0.92 },
    hatScale: 0.9,
  },
  corgi_pup: {
    headTop: { x: 84, y: 34 },
    halo: { x: 84, y: 14 },
    eyes: { x: 82, y: 71, span: 42 },
    neck: { x: 86, y: 112, width: 58 },
    back: { x: 90, y: 126, scale: 0.92 },
    hatScale: 0.84,
  },
};

export function PetSprite({
  speciesId,
  equippedSkinId,
  hunger = 100,
  cleanliness = 100,
  reaction = 'idle',
  walking = false,
  facingLeft = false,
  className = 'w-full h-full',
}: Props) {
  const { id, paint: p } = usePaint();
  const src = `/assets/pets/${speciesId}.png`;
  const a = PET_ANCHORS[speciesId];
  const skin = equippedSkinId?.replace('pet_skin_', '') ?? null;
  const isGlasses = skin === 'star_glasses' || skin === 'dino_sunglasses';
  const halfEye = a.eyes.span / 2;
  const halfNeck = a.neck.width / 2;

  return (
    <svg
      viewBox="0 0 200 200"
      className={className}
      style={{ overflow: 'visible' }}
      aria-hidden="true"
    >
      <Paints id={id} />
      {/* 脚底柔和落地投影 */}
      <ellipse cx={a.neck.x} cy="182" rx="68" ry="11" fill={p('shade')} />

      <g transform={facingLeft ? 'translate(200 0) scale(-1 1)' : undefined}>
        <g
          className={
            reaction === 'happy'
              ? 'toy-jump'
              : walking
                ? 'toy-walk'
                : reaction === 'idle'
                  ? 'toy-live'
                  : 'toy-' + reaction
          }
        >
          {/* 背后层饰品：精灵小翅膀 / 超人小披风 */}
          {skin === 'fairy_wings' && (
            <g
              transform={`translate(${a.back.x} ${a.back.y}) scale(${a.back.scale} ${a.back.scale * 0.66})`}
              fill={p('blue')}
            >
              <Wings />
            </g>
          )}
          {skin === 'corgi_cape' && (
            <g transform={`translate(${a.neck.x} ${a.neck.y - 2})`}>
              <path
                d={`M${-halfNeck * 0.9} 0 Q${-halfNeck * 1.5} 34 ${-halfNeck * 1.9} 52 Q0 72 ${halfNeck * 1.9} 52 Q${halfNeck * 1.5} 34 ${halfNeck * 0.9} 0 Z`}
                fill={p('red')}
              />
            </g>
          )}

          {/* 主体层：3D 盲盒手办透明 PNG 萌宠 */}
          <image
            href={src}
            x="10"
            y="6"
            width="180"
            height="180"
            preserveAspectRatio="xMidYMax meet"
          />

          {/* 脖颈层饰品：红铃铛项圈 / 小领结 / 彩虹围巾 / 超人星扣 */}
          <g transform={`translate(${a.neck.x} ${a.neck.y})`}>
            {skin === 'red_bell' && (
              <>
                <path
                  d={`M${-halfNeck} -5 Q0 8 ${halfNeck} -5`}
                  stroke="#cf3f37"
                  strokeWidth="8"
                  strokeLinecap="round"
                  fill="none"
                />
                <circle cy="8" r="9" fill={p('gold')} />
                <path d="M-5 9 H5 M0 9 V16" stroke="#854822" strokeWidth="1.8" />
              </>
            )}
            {skin === 'bowtie' && (
              <g transform="scale(0.85)" fill={p('pink')}>
                <Bow />
              </g>
            )}
            {skin === 'rainbow_scarf' && (
              <>
                {['#ff8383', '#ffcd64', '#81cba0', '#79afed'].map((c, idx) => (
                  <path
                    key={c}
                    transform={`translate(0 ${idx * 3.5})`}
                    d={`M${-halfNeck} -5 Q0 7 ${halfNeck} -5 L${halfNeck * 0.62} 16`}
                    stroke={c}
                    strokeLinecap="round"
                    strokeWidth="5"
                    fill="none"
                  />
                ))}
              </>
            )}
            {skin === 'corgi_cape' && (
              <g transform="translate(0 2) scale(0.75)" fill={p('gold')}>
                <Star />
              </g>
            )}
          </g>

          {/* 眼部层饰品：星星墨镜 / 酷墨镜（精准贴合双眼跨度） */}
          {isGlasses && (
            <g transform={`translate(${a.eyes.x} ${a.eyes.y})`}>
              <path
                d={`M${-halfEye + 6} 0 H${halfEye - 6}`}
                stroke={skin === 'star_glasses' ? '#f3b73c' : '#353144'}
                strokeWidth="4"
              />
              {[-halfEye, halfEye].map((ex) =>
                skin === 'star_glasses' ? (
                  <g key={ex} transform={`translate(${ex} 0) scale(1.22)`} fill={p('gold')}>
                    <Star />
                    <g transform="scale(0.55)" fill="#583c6b">
                      <Star />
                    </g>
                  </g>
                ) : (
                  <rect
                    key={ex}
                    x={ex - 16}
                    y="-11"
                    width="32"
                    height="22"
                    rx="7"
                    fill="#343043"
                    stroke="#6f6b82"
                    strokeWidth="2"
                  />
                ),
              )}
            </g>
          )}

          {/* 头顶层饰品：草莓帽 / 巫师帽 / 花环 / 天使光环 */}
          {skin === 'strawberry_hat' && (
            <g transform={`translate(${a.headTop.x} ${a.headTop.y + 8}) scale(${a.hatScale})`}>
              <path d="M-32 4 Q0 -44 32 4 Q0 -2 -32 4 Z" fill={p('red')} />
              <path d="M-14 -16 L0 -23 L14 -15 L3 -16 L0 -9 L-4 -16 Z" fill={p('mint')} />
              {[-12, 0, 12].map((sx) => (
                <circle key={sx} cx={sx} cy="-6" r="2.2" fill="#fff8d6" />
              ))}
            </g>
          )}

          {skin === 'cat_wizard_hat' && (
            <g transform={`translate(${a.headTop.x} ${a.headTop.y + 6}) scale(${a.hatScale})`} fill="#6b58a0">
              <path d="M-28 2 L8 -38 L24 -22 L8 -25 L28 2 Z" />
              <ellipse cx="0" cy="4" rx="40" ry="7" />
              <g transform="translate(2 -10) scale(0.7)" fill={p('gold')}>
                <Star />
              </g>
            </g>
          )}

          {(skin === 'flower_crown' || skin === 'bunny_flower_crown') && (
            <g transform={`translate(${a.headTop.x} ${a.headTop.y + 8}) scale(${a.hatScale})`}>
              {[-2, -1, 0, 1, 2].map((n) => (
                <g
                  key={n}
                  transform={`translate(${15 * n} ${2.5 * n * n - 4}) scale(0.88)`}
                  fill={p(n % 2 ? 'cream' : skin === 'flower_crown' ? 'pink' : 'gold')}
                >
                  <Flower />
                </g>
              ))}
            </g>
          )}

          {skin === 'angel_halo' && (
            <ellipse
              cx={a.halo.x}
              cy={a.halo.y}
              rx="32"
              ry="8"
              stroke={p('gold')}
              strokeWidth="6"
              fill="none"
            />
          )}
        </g>
      </g>

      {/* 温柔状态小气泡（饥饿/想洗澡） */}
      {[hunger < 35, cleanliness < 35].map(
        (show, idx) =>
          show && (
            <g key={idx} transform={`translate(${idx ? 180 : 20} 30)`}>
              <circle r="17" fill="#fffaf0" stroke="#ffcf88" strokeWidth="2" />
              <text textAnchor="middle" y="7" fontSize="20">
                {idx ? '🫧' : '🍪'}
              </text>
            </g>
          ),
      )}

      {/* 互动飘浮爱心/泡泡 */}
      {reaction !== 'idle' &&
        Array.from({ length: 6 }, (_, i) => (
          <g key={i} transform={`translate(${16 + 32 * i} ${54 + (i % 2) * 50})`}>
            <text className="toy-float" style={{ animationDelay: `${i * 45}ms` }} fontSize="18">
              {reaction === 'bath' ? '🫧' : reaction === 'eat' ? '✨' : '💕'}
            </text>
          </g>
        ))}
    </svg>
  );
}
