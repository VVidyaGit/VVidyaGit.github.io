import { useId } from 'react';

type Drawing =
  | 'tasks'
  | 'avatar'
  | 'pets'
  | 'furniture'
  | 'garden'
  | 'rewards'
  | 'yard'
  | 'coin'
  | 'star'
  | 'fire'
  | 'water'
  | 'sun'
  | 'moon'
  | 'camera'
  | 'lock'
  | 'music'
  | 'speech'
  | 'read'
  | 'ribbon'
  | 'wand';

const star =
  'M32 6Q34 6 40 21L56 24Q60 25 56 30L45 40L47 55Q47 59 42 56L32 50L20 56Q15 58 17 52L19 40L7 28Q4 24 11 23L24 21Q29 6 32 6Z';

// Shared vector artwork stays at CSS resolution even when the 3D layer scales down.
export function StoryIcon({ name, size = 40 }: { name: Drawing; size?: number }) {
  const id = 'paint' + useId().replace(/:/g, '');
  const paint = 'url(#' + id + ')';
  const colors: Partial<Record<Drawing, string[]>> = {
    avatar: ['#ffb6c7', '#ed6e8c'],
    pets: ['#ffdc8e', '#f29945'],
    furniture: ['#9ee2d3', '#43adae'],
    garden: ['#ccee83', '#63b951'],
    tasks: ['#ffd785', '#f79944'],
    rewards: ['#ff9a8f', '#eb5365'],
    water: ['#9ceaff', '#3aa8ed'],
    camera: ['#ade3fa', '#68aad6'],
    speech: ['#bbecdf', '#76c7b0'],
    fire: ['#ffba53', '#fa6756'],
    music: ['#c7b6ef', '#9984d8'],
    ribbon: ['#ff9ab0', '#ee6080'],
  };
  const [from, to] = colors[name] || ['#fff297', '#fbb039'];
  const drawing = () => {
    switch (name) {
      case 'tasks':
        return (
          <g transform="rotate(-9 32 32)">
            <rect x="10" y="9" width="42" height="49" rx="8" fill={paint} />
            <rect x="15" y="14" width="32" height="38" rx="5" fill="#fffdf0" strokeWidth="1.5" />
            <path
              d="M20 14V9Q20 6 26 6C27 0 36 0 37 6Q43 6 43 10V15Q42 18 38 18H25Q20 18 20 14"
              fill="#87dace"
            />
            <path d="M21 26H37M21 33H31M21 40H27" stroke="#ca9567" strokeWidth="3" />
            <circle cx="45" cy="45" r="14" fill="#74c99b" stroke="#498b70" />
            <path d="M38 45L43 50L52 40" stroke="#fffef2" strokeWidth="4.5" />
          </g>
        );
      case 'avatar':
        return (
          <g>
            <path d="M26 10Q24 6 31 5Q37 5 35 10L32 14L50 21H14L31 14" strokeWidth="2.7" />
            <path
              d="M19 13L25 11Q32 23 39 11L45 13L54 24L47 29L43 25L41 33Q50 39 56 52Q32 63 8 52Q14 39 23 33L21 25L17 29L10 24Z"
              fill={paint}
            />
            <path d="M24 14Q29 22 32 16Q36 22 41 14M12 49Q31 58 52 49" stroke="#fff6d8" strokeWidth="3" />
            <path d="M26 36L22 49M38 36L42 49" stroke="#c84f73" opacity=".65" />
            <path d="M32 31Q16 20 22 37L32 34Q48 43 42 26Z" fill="#ffdf6c" strokeWidth="2" />
            <circle cx="32" cy="32" r="3.5" fill="#fff4b1" strokeWidth="1.6" />
          </g>
        );
      case 'pets':
        return (
          <g>
            <path
              d="M9 29Q5 17 10 8Q14 5 25 16Q31 14 39 16Q50 5 54 8Q59 18 55 29C67 62 0 63 9 29Z"
              fill={paint}
            />
            <path d="M13 22L13 13L21 18M43 18L51 13L51 22" fill="#fb9281" stroke="none" />
            <path d="M25 17L27 23M32 17V24M39 17L37 23" stroke="#cb733d" strokeWidth="3" />
            <path
              d="M11 38Q20 42 27 34Q32 30 37 34Q43 42 54 38C55 56 12 56 11 38"
              fill="#fff6db"
              stroke="none"
            />
            <circle cx="21" cy="31" r="2.6" fill="currentColor" />
            <circle cx="43" cy="31" r="2.6" fill="currentColor" />
            <path d="M30 36L32 38L34 36ZM32 38Q29 44 25 40M32 38Q35 44 39 40M5 35L14 36M50 36L59 35" />
            <path d="M20 50Q32 56 44 50L43 55Q32 59 21 55Z" fill="#ef7871" />
            <circle cx="32" cy="56" r="4.4" fill="#ffdf56" />
          </g>
        );
      case 'furniture':
        return (
          <g>
            <path d="M14 46V56H21L23 48M50 46V56H43L41 48" fill="#be8151" />
            <rect x="11" y="10" width="42" height="34" rx="10" fill={paint} />
            <path d="M19 19Q32 13 44 19" stroke="#daf9df" strokeWidth="3" />
            <rect x="20" y="22" width="19" height="16" rx="4" fill="#ffdc77" transform="rotate(12 30 30)" />
            <path
              d="M6 34C6 23 19 23 19 34V37H45V34C45 23 58 23 58 34V45Q58 51 52 51H12Q6 51 6 45Z"
              fill={paint}
            />
            <path d="M20 43H44" stroke="#2b9389" />
            <path d="M10 33Q12 29 15 32M49 33Q51 29 54 32" stroke="#eefff0" />
          </g>
        );
      case 'garden':
        return (
          <g>
            <path d="M31 34Q5 36 5 12Q27 9 31 34M32 30Q31 5 58 6Q59 31 32 30" fill={paint} />
            <path d="M31 39L32 31L48 16M31 33L15 21" stroke="#478052" strokeWidth="3.2" />
            <path d="M14 37L18 54Q32 61 46 54L50 37" fill="#d87b4e" />
            <rect x="10" y="34" width="44" height="10" rx="4" fill="#ffb064" />
            <path d="M16 38H33M23 48L24 52" stroke="#ffe1a2" strokeWidth="3" />
            <path d="M47 25Q55 31 49 34Q42 34 47 25" fill="#91ddff" strokeWidth="1.4" />
          </g>
        );
      case 'rewards':
        return (
          <g transform="rotate(8 32 32)">
            <rect x="11" y="23" width="42" height="34" rx="6" fill={paint} />
            <path d="M32 20C1 19 16 -9 32 19C46 -9 64 18 32 20Z" fill="#ffda69" />
            <rect x="6" y="18" width="52" height="13" rx="4" fill="#ff9e93" />
            <path d="M27 18H37V57H27Z" fill="#ffe47c" />
            <path d="M12 23H21M16 36V45" stroke="#ffe7cf" strokeWidth="3" />
            <circle cx="32" cy="17" r="5" fill="#fff2a4" />
          </g>
        );
      case 'yard':
        return (
          <g>
            <path d="M43 22V9H51V30" fill="#e78e64" />
            <path d="M12 29V54H52V29L32 13Z" fill="#ffe4a5" />
            <path d="M5 28L29 7Q32 4 35 7L59 28L54 35L32 17L10 35Z" fill="#f7855b" />
            <path d="M24 54V42C24 31 40 31 40 42V54" fill="#67bdb3" />
            <circle cx="32" cy="27" r="4" fill="#ffe370" />
            <path d="M21 55C16 43 1 45 6 55ZM43 55C48 43 63 45 58 55Z" fill="#95ce74" />
          </g>
        );
      case 'coin':
        return (
          <g>
            <circle cx="32" cy="32" r="26" fill={paint} stroke="#bd742d" strokeWidth="4" />
            <circle cx="32" cy="32" r="19" fill="#fcb844" stroke="#ffe98f" strokeWidth="3" />
            <path
              d={star}
              transform="translate(16 16) scale(.5)"
              fill="#fff09b"
              stroke="#cd852f"
              strokeWidth="4"
            />
          </g>
        );
      case 'star':
        return <path d={star} fill={paint} stroke="#d68d36" strokeWidth="4" />;
      case 'fire':
        return (
          <g>
            <path
              d="M29 5Q49 17 45 31L52 24C73 67 -1 72 12 31L19 22L21 31Q30 23 29 5"
              fill={paint}
              stroke="#c86b35"
              strokeWidth="3.5"
            />
            <path d="M31 31C54 56 14 64 25 43Z" fill="#ffef97" stroke="none" />
          </g>
        );
      case 'water':
        return (
          <g>
            <path
              d="M32 4C23 19 10 25 12 40A20 20 0 0 0 52 40Q54 28 32 4"
              fill={paint}
              stroke="#378cc5"
              strokeWidth="3.5"
            />
            <path d="M20 39Q20 33 26 28" stroke="white" strokeWidth="5" />
          </g>
        );
      case 'sun':
        return (
          <g stroke="#cd7e34" strokeWidth="4">
            <circle cx="32" cy="32" r="18" fill={paint} />
            {Array.from({ length: 8 }, (_, i) => (
              <path key={i} d="M32 3V8" transform={'rotate(' + i * 45 + ' 32 32)'} />
            ))}
            <path d="M21 30Q23 23 29 22" stroke="#ffffc2" />
          </g>
        );
      case 'moon':
        return (
          <g>
            <path d="M33 6C-4 7 0 63 38 56Q53 52 57 39C35 50 17 25 33 6" fill={paint} />
            <path d={star} transform="translate(33 6) scale(.42)" fill="#ffe06c" strokeWidth="5" />
          </g>
        );
      case 'camera':
        return (
          <g>
            <path
              d="M13 18H21L25 12H39L43 18H51Q58 18 58 25V46Q58 53 51 53H13Q6 53 6 46V25Q6 18 13 18Z"
              fill={paint}
            />
            <circle cx="32" cy="35" r="13" fill="#fff9db" />
            <circle cx="32" cy="35" r="8" fill="#567899" />
            <circle cx="29" cy="32" r="3.2" stroke="none" fill="#fff" />
            <path d="M47 25H51" />
          </g>
        );
      case 'lock':
        return (
          <g strokeWidth="4">
            <path d="M19 29V20C19 1 45 1 45 20V29" strokeWidth="7" />
            <rect x="10" y="25" width="44" height="32" rx="9" fill={paint} />
            <path d="M32 38V46" strokeWidth="6" />
            <circle cx="32" cy="38" r="3" />
          </g>
        );
      case 'music':
        return (
          <path
            d="M21 38V14L52 7V43C52 56 29 56 35 44Q37 38 46 38V20L27 24V47C27 61 4 61 9 47Q11 41 21 41Z"
            fill={paint}
            strokeWidth="3.3"
          />
        );
      case 'speech':
        return (
          <g>
            <path d="M17 47C-4 36 6 9 32 9C65 9 67 49 34 51L16 57Z" fill={paint} strokeWidth="3.5" />
            <path d="M21 29V31M32 29V31M43 29V31" strokeWidth="6" />
          </g>
        );
      case 'read':
        return (
          <g strokeWidth="4">
            <path d="M7 24H17L33 11V53L17 40H7Z" fill="#86cce3" />
            <path d="M42 22Q51 32 42 42M50 16Q65 32 50 48" stroke="#3989af" />
          </g>
        );
      case 'ribbon':
        return (
          <g>
            <path d="M32 27L14 50L24 49L29 57L33 36L40 56L45 49H54Z" fill="#ffb2bd" />
            <path d="M31 24Q2 -3 7 32Q9 46 31 32Q59 48 57 24Q56 0 31 24Z" fill={paint} />
            <circle cx="32" cy="28" r="8" fill="#ffdc67" />
          </g>
        );
      case 'wand':
        return (
          <g>
            <path d="M11 55L38 26" strokeWidth="9" />
            <path d="M11 55L38 26" strokeWidth="4" stroke="#b99aea" />
            <path d={star} transform="translate(20 2) scale(.69)" fill={paint} strokeWidth="4" />
            <path d="M11 12V22M6 17H16M48 45V55M43 50H53" stroke="#d19847" strokeWidth="3" />
          </g>
        );
    }
  };
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      color="#72462e"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      {drawing()}
    </svg>
  );
}
