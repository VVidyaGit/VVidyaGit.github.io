import { StoryIcon } from './StoryIcon';

export function Welcome({ progress = 0 }: { progress?: number }) {
  return (
    <div role="status" className="welcome">
      <svg viewBox="0 0 1000 370" className="welcome-hills" preserveAspectRatio="none" aria-hidden="true">
        <path fill="#91c6b3" d="M0 80 Q135 -10 300 128 T651 110 Q830 8 1000 65V370H0Z" />
        <path fill="#bed982" d="M0 93 Q183 70 387 170 Q580 232 1000 104 V370H0Z" />
        <path fill="#90c978" d="M0 160 Q335 275 696 194 Q904 137 1000 173 V370H0Z" />
        <path fill="#ffe3a0" d="M504 172C716 222 316 252 606 370H385C191 262 666 227 493 172Z" />
        {[74, 151, 259, 814, 867, 959].map((x, i) => (
          <g key={x} transform={'translate(' + x + ' ' + (125 + (i % 3) * 38) + ')'}>
            <ellipse cy="74" rx="40" ry="9" fill="#6dad6b" />
            <path d="M0 44V74" stroke="#8f6047" strokeWidth="12" />
            <path
              d="M-38 14Q-18 -102 24 -36 Q70 46 12 52 Q-48 57 -38 14"
              fill={i % 2 ? '#4d9d7c' : '#5cab73'}
            />
            <g fill="#ffcf70">
              <circle cx="-17" r="7" />
              <circle cx="19" cy="-14" r="7" />
              <circle cx="9" cy="27" r="7" />
            </g>
          </g>
        ))}
        {Array.from({ length: 36 }, (_, i) => (
          <path
            key={i}
            transform={
              'translate(' +
              (i % 2 ? 585 + ((i * 53) % 410) : (i * 73) % 348) +
              ' ' +
              (245 + ((i * 37) % 114)) +
              ')'
            }
            d="M0 -8Q2 0 8 0Q1 1 0 8Q-2 0 -8 0Q-1 -2 0 -8"
            fill={i % 3 ? '#fff9de' : '#fdd676'}
          />
        ))}
      </svg>
      <div className="welcome-story">
        <StoryIcon name="sun" size={58} />
        <h1>暖阳童话庄园</h1>
        <div className="welcome-progress">
          <span style={{ transform: 'scaleX(' + Math.max(0.03, progress / 100) + ')' }} />
        </div>
        <p>{progress ? '正在打开庄园的小木门… ' + progress + '%' : '正在整理你的童话小庄园…'}</p>
      </div>
      <div className="welcome-house">
        <StoryIcon name="yard" size={118} />
      </div>
    </div>
  );
}
