import { memo } from 'react';
import type { FurnitureItem } from '../../types/game';
import { Paints, usePaint, Star, Bow, Flower } from '../common/Miniature';

// The catalog ships vector furniture. Render its local SVG directly, without
// probing a missing PNG per card each time the shop is opened offline.
export const FurnitureSprite = memo(function FurnitureSprite({
  item,
  flipped = false,
}: {
  item: FurnitureItem;
  flipped?: boolean;
}) {
  const { id, paint: p } = usePaint();
  const style = { transform: flipped ? 'scaleX(-1)' : undefined };
  const pink =
      item.setId === 'strawberry_sweet' || (item.setId?.startsWith('sweet_') ?? false),
    night = item.setId === 'starry_tale';
  const type = item.assetKey.split('/').pop() ?? '';
  const wood = p('wood'),
    cream = p('cream'),
    gold = p('gold'),
    base = p(pink ? 'pink' : night ? 'violet' : 'wood'),
    cloth = p(pink ? 'pink' : night ? 'violet' : 'gold');
  const emblem = night ? (
    <Star />
  ) : pink ? (
    <g>
      <path d="M-12-5Q-9-13 0-9Q12-14 12-4Q0 24-12-5" fill={p('red')} />
      <path d="M-9-10L0-6L9-10L0-15Z" fill="#79a84c" />
      <path d="M-6-3h2M2 2h2M5-4h2" stroke="white" strokeWidth="2" />
    </g>
  ) : (
    <Flower />
  );
  const moon = <path d="M8-20A22 22 0 1 0 22 11Q-8 11 8-20" fill={gold} />;
  const tall = ['clock', 'plant', 'bookshelf', 'telescope', 'wallpiece', 'fridge', 'teastand', 'easel', 'lamp'].includes(type);
  return (
    <svg
      viewBox={type === 'rug' ? '0 25 160 82' : tall ? '25 0 110 134' : '0 0 160 134'}
      className="pointer-events-none h-full w-full"
      preserveAspectRatio="xMidYMax meet"
      style={style}
      aria-hidden
    >
      <Paints
        id={id}
        colors={{ wood: ['#ffe1a6', '#d79150', '#8c492f'], violet: ['#bfccff', '#817bd2', '#473f96'] }}
      />
      <ellipse cx="80" cy={type === 'rug' ? 76 : 120} rx={tall ? 51 : 79} ry="13" fill={p('shade')} />
      <g fill={base} strokeLinejoin="round" strokeLinecap="round">
        {type === 'rug' && (
          <>
            <ellipse cx="80" cy="69" rx="77" ry="36" />
            <ellipse
              cx="80"
              cy="64"
              rx="74"
              ry="35"
              fill={cloth}
              stroke="#fff1cd"
              strokeWidth="5"
              strokeDasharray="3 4"
            />
            <ellipse cx="80" cy="64" rx="62" ry="28" stroke="#fff5da" strokeWidth="3" fill="none" />
            <g transform="translate(78 65) scale(2 1.5)" fill={night ? gold : cream}>
              {emblem}
            </g>
            {[39, 120].map((x) => (
              <g key={x} transform={'translate(' + x + ' 63) scale(.62)'} fill={cream}>
                <Star />
              </g>
            ))}
          </>
        )}
        {type === 'bed' && (
          <>
            <rect x="15" y="14" width="101" height="69" rx="21" />
            <rect x="24" y="22" width="82" height="45" rx="18" fill={cloth} />
            <g transform="translate(64 33) scale(.75)" fill={cream}>
              {night ? moon : pink ? <Bow /> : emblem}
            </g>
            <path d="M15 65L48 122H148V99L114 54Z" />
            <path d="M18 60L52 106H148L112 50Z" fill={cream} stroke="#fff4da" strokeWidth="6" />
            <rect x="31" y="43" width="68" height="24" rx="10" fill={cream} transform="rotate(-4 65 55)" />
            <path d="M32 74L53 104H147L124 70Z" fill={cloth} strokeWidth="7" stroke={cloth} />
            <path d="M35 75L125 72" stroke="#fff7eb" strokeWidth="6" />
            <g transform="translate(91 88) scale(.9 .67)" fill={night ? gold : cream}>
              {emblem}
            </g>
            <rect x="46" y="101" width="107" height="21" rx="8" />
            {[49, 148].map((x) => (
              <g key={x}>
                <rect x={x - 5} y="98" width="10" height="30" rx="4" />
                <circle cx={x} cy="98" r="8" fill={gold} />
              </g>
            ))}
          </>
        )}
        {type === 'table' && (
          <>
            <ellipse cx="80" cy="108" rx="42" ry="14" />
            <path
              d={pink ? 'M36 56L51 108Q80 119 109 108L124 56Z' : 'M62 51L56 104Q80 119 104 104L98 51Z'}
              fill={base}
            />
            {pink &&
              [-2, -1, 0, 1, 2].map((i) => (
                <path
                  key={i}
                  d={'M' + (80 + i * 15) + ' 70L' + (80 + i * 11) + ' 105'}
                  stroke="#ffdad5"
                  strokeWidth="5"
                />
              ))}
            <ellipse cx="80" cy="57" rx="69" ry="29" />
            <ellipse
              cx="80"
              cy="47"
              rx="69"
              ry="29"
              fill={pink ? cream : cloth}
              stroke="#fff0cb"
              strokeWidth="3"
            />
            {night && (
              <ellipse
                cx="80"
                cy="47"
                rx="76"
                ry="16"
                transform="rotate(-13 80 47)"
                fill="none"
                stroke={gold}
                strokeWidth="5"
              />
            )}
            <g transform="translate(78 43) scale(1.4)" fill={night ? gold : cream}>
              {emblem}
            </g>
          </>
        )}
        {type === 'bookshelf' && (
          <>
            <path d="M36 21L52 9H127V108L111 124H36Z" />
            <rect x="34" y="20" width="80" height="103" rx="6" />
            {[30, 73].map((y, j) => (
              <g key={y} transform={'translate(41 ' + y + ')'}>
                <rect width="66" height="37" rx="4" fill="#81442c" />
                {['red', 'mint', 'cream', 'blue', 'gold'].map((c, i) => (
                  <g key={c} transform={'translate(' + (i * 12 + 2) + ' ' + (i % 2 ? 9 : 4) + ')'}>
                    <rect width="11" height={i % 2 ? 28 : 33} rx="2" fill={p(j && i === 0 ? 'pink' : c)} />
                    <path d="M2 7h7" stroke="#fff9cd" strokeWidth="3" />
                  </g>
                ))}
              </g>
            ))}
            <path d="M34 21H112L125 10H50Z" fill="#ffda96" />
          </>
        )}
        {type === 'plant' && (
          <>
            {[0, 1, 2, 3, 4].map((i) => (
              <g key={i} transform={'translate(80 92) rotate(' + (i - 2) * 19 + ')'}>
                <path d="M0 0V-51" stroke="#648949" strokeWidth="5" />
                <path d="M0-12Q-33-28-18-48Q5-43 0-12" fill={p('mint')} />
                <g transform={'translate(0 ' + (-51 - (i % 2) * 14) + ')'}>
                  {pink ? (
                    <path d="M-15-10L-6-4L0-17L8-4L15-10Q16 15 0 15Q-16 15-15-10" fill={p('pink')} />
                  ) : night ? (
                    <g fill={p('violet')}>
                      <Flower />
                      <g transform="translate(0 -13) scale(.78)">
                        <Flower />
                      </g>
                    </g>
                  ) : (
                    <path d="M0 10Q-30-13 0-23Q28-12 0 10" fill={p('mint')} />
                  )}
                </g>
              </g>
            ))}
            <path d="M44 81L55 118Q80 132 105 118L116 81" />
            <ellipse cx="80" cy="82" rx="36" ry="10" fill="#835338" stroke={cream} strokeWidth="6" />
            <g transform="translate(80 107) scale(.8)" fill={night ? gold : cream}>
              {emblem}
            </g>
          </>
        )}
        {type === 'clock' && (
          <>
            <path d="M80 85V111" stroke={wood} strokeWidth="7" />
            <circle cx="80" cy="112" r="12" fill={gold} />
            <rect x="42" y="30" width="76" height="66" rx="12" />
            <path d="M36 44L80 10L124 44" fill={wood} stroke="#985130" strokeWidth="10" />
            <circle cx="80" cy="62" r="28" fill={cream} stroke={gold} strokeWidth="4" />
            <path d="M80 45V63L96 69" stroke="#8e4f2e" strokeWidth="5" fill="none" />
          </>
        )}
        {type === 'sofa' && (
          <>
            <rect x="20" y="26" width="120" height="87" rx="35" />
            {[52, 106].map((x) => (
              <g key={x}>
                <circle cx={x} cy="57" r="26" fill={cream} />
                <circle cx={x} cy="57" r="10" />
              </g>
            ))}
            <rect x="18" y="85" width="124" height="37" rx="16" />
            <rect x="23" y="73" width="113" height="30" rx="15" fill={cream} />
            {[8, 122].map((x) => (
              <rect key={x} x={x} y="63" width="30" height="54" rx="15" />
            ))}
            <g transform="translate(102 75) rotate(18) scale(1.3)">{emblem}</g>
          </>
        )}
        {type === 'telescope' && (
          <>
            <path d="M40 115L80 59L122 115M80 59V124" stroke={wood} strokeWidth="8" fill="none" />
            <g transform="translate(80 50) rotate(-30)">
              <rect x="-54" y="-8" width="44" height="16" rx="5" fill={gold} />
              <rect x="-36" y="-19" width="80" height="38" rx="8" />
              <ellipse cx="42" rx="9" ry="22" fill={p('blue')} stroke={gold} strokeWidth="5" />
              <path d="M-21-17V17" stroke={gold} strokeWidth="6" />
            </g>
            <circle cx="80" cy="65" r="10" fill={gold} />
          </>
        )}
        {type === 'stove' && (
          <>
            <rect x="20" y="34" width="120" height="84" rx="14" />
            <rect x="26" y="40" width="108" height="16" rx="6" fill={cream} />
            <circle cx="56" cy="48" r="7" fill="#7c4e43" />
            <circle cx="104" cy="48" r="7" fill="#7c4e43" />
            <ellipse cx="56" cy="36" rx="16" ry="8" fill={p('red')} />
            <rect x="44" y="25" width="24" height="12" rx="4" fill={p('red')} />
            <rect x="34" y="66" width="54" height="42" rx="8" fill={cream} stroke={gold} strokeWidth="4" />
            <rect x="96" y="66" width="32" height="42" rx="8" fill="#ffe7ed" />
            <circle cx="48" cy="60" r="4" fill={gold} />
            <circle cx="66" cy="60" r="4" fill={gold} />
            <circle cx="84" cy="60" r="4" fill={gold} />
          </>
        )}
        {type === 'fridge' && (
          <>
            <rect x="38" y="14" width="84" height="106" rx="18" />
            <rect x="44" y="20" width="72" height="46" rx="12" fill={cream} />
            <rect x="44" y="72" width="72" height="42" rx="12" fill="#ffeaf0" />
            <rect x="102" y="32" width="6" height="22" rx="3" fill={gold} />
            <rect x="102" y="80" width="6" height="24" rx="3" fill={gold} />
            <g transform="translate(72 44) scale(.9)">{emblem}</g>
          </>
        )}
        {type === 'teastand' && (
          <>
            <rect x="76" y="22" width="8" height="94" rx="4" fill={gold} />
            <ellipse cx="80" cy="114" rx="28" ry="8" fill={gold} />
            <ellipse cx="80" cy="90" rx="42" ry="11" fill={cream} stroke={base} strokeWidth="4" />
            <ellipse cx="80" cy="60" rx="34" ry="9" fill={cream} stroke={base} strokeWidth="4" />
            <ellipse cx="80" cy="34" rx="24" ry="7" fill={cream} stroke={base} strokeWidth="4" />
            <circle cx="62" cy="84" r="8" fill={p('pink')} />
            <circle cx="80" cy="83" r="8" fill={p('mint')} />
            <circle cx="98" cy="84" r="8" fill={gold} />
            <circle cx="70" cy="54" r="7" fill={p('red')} />
            <circle cx="90" cy="54" r="7" fill={p('pink')} />
            <circle cx="80" cy="27" r="7" fill={p('red')} />
          </>
        )}
        {type === 'vanity' && (
          <>
            <ellipse cx="80" cy="40" rx="32" ry="26" fill={base} />
            <ellipse cx="80" cy="40" rx="24" ry="19" fill="#dff5ff" stroke={gold} strokeWidth="4" />
            <g transform="translate(80 15) scale(.95)">
              <Bow />
            </g>
            <rect x="24" y="64" width="112" height="24" rx="9" />
            <rect x="34" y="70" width="40" height="12" rx="4" fill={cream} />
            <rect x="86" y="70" width="40" height="12" rx="4" fill={cream} />
            <rect x="30" y="86" width="12" height="32" rx="5" />
            <rect x="118" y="86" width="12" height="32" rx="5" />
            <ellipse cx="80" cy="108" rx="20" ry="10" fill={cream} stroke={base} strokeWidth="4" />
          </>
        )}
        {type === 'horse' && (
          <>
            <path d="M24 106Q80 130 136 106" fill="none" stroke={wood} strokeWidth="10" />
            <rect x="50" y="74" width="12" height="34" rx="5" fill={cream} />
            <rect x="98" y="74" width="12" height="34" rx="5" fill={cream} />
            <ellipse cx="80" cy="68" rx="34" ry="18" fill={cream} />
            <path d="M98 58L116 30L132 42L118 68Z" fill={cream} />
            <ellipse cx="80" cy="56" rx="16" ry="8" fill={base} />
            <circle cx="118" cy="39" r="3" fill="#593c30" />
            <path d="M46 66Q32 62 34 80" fill="none" stroke={base} strokeWidth="7" />
          </>
        )}
        {type === 'piano' && (
          <>
            <rect x="20" y="28" width="120" height="86" rx="14" />
            <rect x="26" y="62" width="108" height="22" rx="5" fill={cream} />
            {[36, 52, 76, 92, 108].map((x) => (
              <rect key={x} x={x} y="62" width="8" height="13" rx="2" fill="#5b3e36" />
            ))}
            <rect x="52" y="34" width="56" height="22" rx="4" fill={cream} stroke={gold} strokeWidth="3" />
            <g transform="translate(80 45) scale(.75)">{emblem}</g>
            <rect x="30" y="86" width="14" height="30" rx="5" />
            <rect x="116" y="86" width="14" height="30" rx="5" />
          </>
        )}
        {type === 'easel' && (
          <>
            <path d="M46 118L80 18L114 118M80 28V114" stroke={wood} strokeWidth="8" fill="none" />
            <rect x="40" y="32" width="80" height="58" rx="8" fill={cream} stroke={base} strokeWidth="6" />
            <circle cx="62" cy="56" r="10" fill={gold} />
            <path d="M52 76Q80 54 106 76" fill="none" stroke={p('pink')} strokeWidth="6" />
          </>
        )}
        {type === 'lamp' && (
          <>
            <ellipse cx="80" cy="116" rx="24" ry="8" fill={gold} />
            <rect x="76" y="54" width="8" height="62" rx="4" fill={gold} />
            <path d="M46 58L58 22H102L114 58Z" fill={cream} stroke={base} strokeWidth="5" />
            <circle cx="62" cy="22" r="8" fill={base} />
            <circle cx="98" cy="22" r="8" fill={base} />
            <circle cx="80" cy="40" r="8" fill={gold} />
          </>
        )}
        {type === 'wallpiece' &&
          (night ? (
            <>
              <rect x="32" y="22" width="96" height="88" rx="9" stroke={gold} strokeWidth="8" />
              <g transform="translate(69 60)">{moon}</g>
              <g transform="translate(103 78)" fill={gold}>
                <Star />
              </g>
            </>
          ) : (
            <>
              <path d="M66 51L45 111L68 105L78 123L90 56L107 117L114 98L129 102L100 45Z" />
              <g transform="translate(80 45) scale(2.4)">
                <Bow />
              </g>
              <g transform="translate(80 55) scale(1.5)">{emblem}</g>
            </>
          ))}
      </g>
    </svg>
  );
});
