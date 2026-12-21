/**
 * 暖阳童话庄园 · 中文 Web Speech API 语音播报封装
 * - 优先选择 zh-CN 中文女声（婷婷 / 美佳 / 晓晓等），无中文语音时回退任意可用语音；
 * - 每次播报先 cancel 上一句，避免排队重叠；
 * - 无 SpeechSynthesis 环境（部分老浏览器 / 静音模式）全部静默跳过，绝不抛错。
 */

export interface SpeakOptions {
  /** 是否允许播报（对应 ChildProfile.speechEnabled），默认 true */
  enabled?: boolean;
  /** 语速 0.75 ~ 1.15，默认 0.92（面向 4~6 岁儿童） */
  rate?: number;
}

const DEFAULT_SPEECH_RATE = 0.92;
const MIN_SPEECH_RATE = 0.75;
const MAX_SPEECH_RATE = 1.15;
const DEFAULT_PITCH = 1.12;

const FEMALE_VOICE_HINTS = [
  'tingting',
  'ting-ting',
  '婷婷',
  'meijia',
  '美佳',
  'lili',
  '丽丽',
  'xiaoxiao',
  '晓晓',
  'xiaoyi',
  'female',
  '女',
];

const PREFERRED_VOICE_HINTS = [
  'tingting',
  'ting-ting',
  '婷婷',
  'meijia',
  '美佳',
  'xiaoxiao',
  '晓晓',
  'google 普通话',
];

let cachedVoices: SpeechSynthesisVoice[] = [];
let iosPrimed = false;

function getSynth(): SpeechSynthesis | null {
  if (typeof window === 'undefined') return null;
  if (typeof SpeechSynthesisUtterance === 'undefined') return null;
  if (!('speechSynthesis' in window)) return null;
  return window.speechSynthesis ?? null;
}

function refreshVoices(): SpeechSynthesisVoice[] {
  const synth = getSynth();
  if (!synth) return cachedVoices;
  try {
    const list = synth.getVoices();
    if (list && list.length > 0) {
      cachedVoices = Array.from(list);
    }
  } catch {
    // 某些旧版 Safari 在未用户交互前调用 getVoices 会抛错，忽略即可
  }
  return cachedVoices;
}

// 模块加载时预取一次语音列表，并监听异步加载完成事件（Safari / Chrome 均为异步）
if (typeof window !== 'undefined' && getSynth()) {
  refreshVoices();
  try {
    window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
  } catch {
    // iPadOS 15.6 Safari 仅支持 onvoiceschanged 属性赋值
  }
  try {
    window.speechSynthesis.onvoiceschanged = refreshVoices;
  } catch {
    // 忽略
  }
}

function scoreChineseVoice(voice: SpeechSynthesisVoice): number {
  const name = voice.name.toLowerCase();
  const lang = voice.lang.toLowerCase();
  let score = 0;

  if (/zh[-_]?cn/.test(lang)) score += 10;
  else if (/zh[-_]?(tw|hk)/.test(lang)) score -= 2;

  for (const hint of FEMALE_VOICE_HINTS) {
    if (name.includes(hint)) {
      score += 6;
      break;
    }
  }
  for (const hint of PREFERRED_VOICE_HINTS) {
    if (name.includes(hint)) {
      score += 8;
      break;
    }
  }
  if (voice.localService) score += 1;
  if (voice.default) score += 1;

  return score;
}

function pickChineseVoice(): SpeechSynthesisVoice | null {
  const voices = cachedVoices.length > 0 ? cachedVoices : refreshVoices();
  if (voices.length === 0) return null;

  const chineseVoices = voices.filter(
    (voice) =>
      /^zh([-_]|$)/i.test(voice.lang) ||
      /chinese|中文|普通话|國語|国语/i.test(voice.name),
  );
  if (chineseVoices.length === 0) return null;

  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -Infinity;
  for (const voice of chineseVoices) {
    const score = scoreChineseVoice(voice);
    if (score > bestScore) {
      bestScore = score;
      best = voice;
    }
  }
  return best;
}

/**
 * iOS / iPadOS 首次触摸解锁：必须在用户手势（pointerdown / touchend / click）中调用一次。
 * 播报一个静音空语句以激活语音引擎，并恢复被系统暂停的队列。
 */
export function unlockSpeechOnIOS(): void {
  const synth = getSynth();
  if (!synth) return;
  try {
    refreshVoices();
    if (!iosPrimed) {
      const primer = new SpeechSynthesisUtterance(' ');
      primer.lang = 'zh-CN';
      primer.volume = 0;
      primer.rate = 1;
      primer.pitch = 1;
      primer.onerror = () => {};
      synth.speak(primer);
      iosPrimed = true;
    }
    if (synth.paused) synth.resume();
  } catch {
    // 无语音环境静默兜底
  }
}

/**
 * 中文语音播报。自动打断上一句，防止语音重叠；
 * enabled=false 或环境不支持时静默跳过。
 */
export function speak(text: string, options: SpeakOptions = {}): void {
  const { enabled = true } = options;
  const requestedRate =
    typeof options.rate === 'number' && Number.isFinite(options.rate)
      ? options.rate
      : DEFAULT_SPEECH_RATE;

  if (!enabled) return;
  const content = typeof text === 'string' ? text.trim() : '';
  if (!content) return;

  const synth = getSynth();
  if (!synth) return;

  try {
    // 打断上一句，避免队列重叠
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(content);
    const voice = pickChineseVoice();
    if (voice) utterance.voice = voice;
    utterance.lang = voice && /^zh/i.test(voice.lang) ? voice.lang : 'zh-CN';
    utterance.rate = Math.min(MAX_SPEECH_RATE, Math.max(MIN_SPEECH_RATE, requestedRate));
    utterance.pitch = DEFAULT_PITCH;
    utterance.volume = 1;
    utterance.onerror = () => {};

    synth.speak(utterance);
    if (synth.paused) synth.resume();
  } catch {
    // 静默兜底：任何异常都不影响儿童端游戏流程
  }
}

/** 立即停止当前播报并清空队列 */
export function stopSpeaking(): void {
  const synth = getSynth();
  if (!synth) return;
  try {
    synth.cancel();
  } catch {
    // 静默兜底
  }
}
