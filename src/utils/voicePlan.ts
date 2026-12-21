import recordings from '../data/voiceIndex.json';
import { voiceKey } from './voiceText';

const clips: Record<string, string> = recordings;
const lookup = (key: string) => Object.prototype.hasOwnProperty.call(clips, key) ? clips[key] : undefined;

export type VoiceFallback = 'guide' | 'task' | 'praise' | 'reward';
const prompts: Record<VoiceFallback, string> = {
  guide: '宝贝，点一点，一起试试看吧！',
  task: '来看看这个小任务吧！',
  praise: '太棒啦！你做得真好，继续加油哦！',
  reward: '和爸爸妈妈一起看看这份奖励吧！',
};

// Keep a whole amount together. Never read 105 as "十、五" or as a phone number.
function amount(n: number): string[] {
  const whole = lookup(String(n));
  if (whole) return [whole];
  const place = n >= 10000 ? 10000 : n >= 1000 ? 1000 : 100;
  const rest = n % place;
  const first = place === 10000
    ? [...amount(Math.floor(n / place)), clips['万']]
    : [clips[String(n - rest)]];
  if (!rest) return first;
  const tail = amount(rest);
  if (!tail.length) return [];
  if (rest < place / 10) tail.unshift(clips['0']);
  if (rest >= 10 && rest < 20) tail.unshift(clips['1']);
  return [...first, ...tail];
}

// Exact takes win. Otherwise find a complete sequence of recorded clauses.
// Memoize failed offsets so an unknown parent-entered sentence stays cheap.
export function matchVoice(text: string): string[] | null {
  const key = voiceKey(text);
  const whole = lookup(key);
  if (whole) return [whole];
  if (!key || key.length > 150) return null;
  const memo = new Map<number, string[] | null>();
  function match(start: number): string[] | null {
    if (start === key.length) return [];
    if (memo.has(start)) return memo.get(start)!;
    for (let end = key.length; end > start; end--) {
      if (end < key.length && /\d/.test(key[end - 1]) && /\d/.test(key[end])) continue;
      const part = key.slice(start, end);
      const clip = lookup(part);
      const prefix = clip ? [clip] : /^[1-9]\d{2,7}$/.test(part) ? amount(Number(part)) : [];
      if (!prefix.length) continue;
      const tail = match(end);
      if (tail && prefix.length + tail.length <= 12) {
        const result = prefix.concat(tail);
        memo.set(start, result);
        return result;
      }
    }
    memo.set(start, null);
    return null;
  }
  return match(0);
}

export function planVoice(text: string, fallback: VoiceFallback = 'guide'): string[] {
  const plan = matchVoice(text);
  if (plan) return plan;
  // Keep the original text visible. Only play a local guide for custom names or copy.
  if (/^你好呀/.test(text)) return [clips[voiceKey('你好呀，小宝贝！点点地面，一起去散步吧！')]];
  if (/^(哇|太棒啦|兑换成功)/.test(text)) fallback = 'praise';
  else if (/兑换|奖券/.test(text)) fallback = 'reward';
  return [clips[voiceKey(prompts[fallback])]];
}
