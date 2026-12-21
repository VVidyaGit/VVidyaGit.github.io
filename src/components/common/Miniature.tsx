import { useId } from 'react';
import './miniature.css';

export function usePaint() {
  const id = useId().replace(/:/g, '');
  return { id, paint: (name: string) => 'url(#' + id + name + ')' };
}
export function Paints({ id, colors = {} }: { id: string; colors?: Record<string, string[]> }) {
  const palette = {
    cream: ['#fff', '#fff6e2', '#d8b599'],
    pink: ['#ffe3df', '#fa9ca8', '#c75568'],
    gold: ['#fffac0', '#ffcf52', '#db8435'],
    skin: ['#fff4db', '#ffdfc2', '#e89777'],
    hair: ['#d3986d', '#975536', '#572e23'],
    eye: ['#ffd792', '#8a4725', '#361c1a'],
    mint: ['#dcf4b2', '#9bce83', '#548856'],
    blue: ['#e1ffff', '#8ed6ee', '#6990ca'],
    red: ['#ffad83', '#f15e55', '#b32e49'],
    ...colors,
  };
  return (
    <defs>
      {Object.entries(palette).map(([key, [light, mid, dark]]) => (
        <radialGradient key={key} id={id + key} cx="35%" cy={key === 'eye' ? '85%' : '23%'} r="79%">
          <stop stopColor={light} />
          <stop offset=".58" stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
      ))}
      {['#f56b71', '#98522a'].map((c, i) => (
        <radialGradient key={c} id={id + (i ? 'shade' : 'blush')}>
          <stop stopColor={c} stopOpacity=".56" />
          <stop offset="1" stopColor={c} stopOpacity="0" />
        </radialGradient>
      ))}
      <linearGradient id={id + 'silk'}>
        <stop stopColor="#914126" stopOpacity=".28" />
        <stop offset=".33" stopColor="white" stopOpacity=".38" />
        <stop offset=".65" stopColor="white" stopOpacity="0" />
        <stop offset="1" stopColor="#85301e" stopOpacity=".32" />
      </linearGradient>
    </defs>
  );
}
export function Eye({ fill }: { fill: string }) {
  return (
    <g className="toy-eye">
      <ellipse rx="14" ry="17" fill="#fff9ed" />
      <ellipse rx="12" ry="16" fill={fill} />
      <ellipse cy="-3" rx="9" ry="11" fill="#361e19" />
      <circle cx="-5" cy="-8" r="4.4" fill="white" />
      <circle cx="6" cy="6" r="2.2" fill="#fff4cd" />
    </g>
  );
}
export function Star() {
  return <path d="M0-12 4-5 12-4 6 2 8 11 0 7-8 11-6 2-12-4-4-5Z" strokeLinejoin="round" />;
}
export function Flower() {
  return (
    <g>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} transform={'rotate(' + a + ')'} cy="-6" rx="4" ry="6" />
      ))}
      <circle r="4" fill="#ffc553" />
    </g>
  );
}
export function Bow() {
  return (
    <g>
      <path d="M0 0Q-25-23-20 0Q-25 23 0 0Q25 23 20 0Q25-23 0 0" />
      <circle r="6" />
    </g>
  );
}
export function Wings() {
  return (
    <path
      d="M0 0C-82-136-138-72-63-14C-123 10-61 49 0 0C61 49 123 10 63-14C138-72 82-136 0 0"
      opacity=".9"
      stroke="#fff"
      strokeWidth="3"
    />
  );
}
