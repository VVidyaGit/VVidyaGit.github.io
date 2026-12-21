/**
 * 暖阳童话庄园 · 纯 Web Audio API 儿童音效合成（零外部音频文件）
 * - 所有音效由振荡器实时合成，轻量柔和，适合老 iPad (A8X)；
 * - 内置静音开关判断（对应 ChildProfile.soundEnabled）与 iOS AudioContext.resume() 解锁；
 * - 任何不支持 Web Audio 的环境静默跳过，绝不抛错。
 */

type AudioContextCtor = new () => AudioContext;

interface ToneSpec {
  freq: number;
  /** 若提供则做指数滑音（水滴声 / 上扬啾啾声） */
  endFreq?: number;
  /** 相对当前时间的延迟（秒） */
  startAt: number;
  /** 持续时长（秒） */
  duration: number;
  type?: OscillatorType;
  volume?: number;
}

let audioCtx: AudioContext | null = null;
let soundEnabled = true;

/** 设置全局音效静音开关（由 Store 根据 ChildProfile.soundEnabled 同步） */
export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
}

/** 读取当前静音开关状态 */
export function isSoundEnabled(): boolean {
  return soundEnabled;
}

// Speech shares this hardware context but has its own mute preference.
export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (audioCtx) return audioCtx;
  const w = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  const Ctor = w.AudioContext ?? w.webkitAudioContext;
  if (!Ctor) return null;
  try {
    audioCtx = new Ctor();
  } catch {
    audioCtx = null;
  }
  return audioCtx;
}

/**
 * iOS / iPadOS 首次触摸解锁 AudioContext：
 * 在用户手势中调用 resume() 并播放 1 帧静音 buffer，避免老 Safari 无声。
 */
export function unlockAudioOnIOS(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state !== 'running') {
      ctx.resume().catch(() => {});
    }
    const silentBuffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = silentBuffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // 静默兜底
  }
}

function withContext(): AudioContext | null {
  if (!soundEnabled) return null;
  const ctx = getAudioContext();
  if (!ctx) return null;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function playTone(ctx: AudioContext, spec: ToneSpec): void {
  const { freq, endFreq, startAt, duration, type = 'sine', volume = 0.16 } = spec;
  const t0 = ctx.currentTime + Math.max(0, startAt);
  const tEnd = t0 + Math.max(0.035, duration);
  const attackEnd = Math.min(t0 + 0.015, tEnd - 0.005);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(1, freq), t0);
  if (endFreq && endFreq > 0 && endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), tEnd);
  }

  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), attackEnd);
  gain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(tEnd + 0.02);
  osc.onended = () => {
    try {
      osc.disconnect();
      gain.disconnect();
    } catch {
      // 忽略断开异常
    }
  };
}

/** 轻点按钮：清脆短促的「嗒」 */
export function playClick(): void {
  const ctx = withContext();
  if (!ctx) return;
  try {
    playTone(ctx, {
      freq: 740,
      endFreq: 620,
      startAt: 0,
      duration: 0.07,
      type: 'triangle',
      volume: 0.12,
    });
  } catch {
    // 静默兜底
  }
}

/** 金币入账：亮晶晶的双音「叮当」 */
export function playCoin(): void {
  const ctx = withContext();
  if (!ctx) return;
  try {
    playTone(ctx, { freq: 987.77, startAt: 0, duration: 0.09, type: 'sine', volume: 0.14 });
    playTone(ctx, { freq: 1318.51, startAt: 0.07, duration: 0.2, type: 'sine', volume: 0.14 });
    playTone(ctx, {
      freq: 1567.98,
      startAt: 0.13,
      duration: 0.24,
      type: 'triangle',
      volume: 0.08,
    });
  } catch {
    // 静默兜底
  }
}

/** 完成任务庆祝：上行五音琶音 + 高音星光 */
export function playCelebrate(): void {
  const ctx = withContext();
  if (!ctx) return;
  try {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, index) => {
      playTone(ctx, {
        freq,
        startAt: index * 0.085,
        duration: index === notes.length - 1 ? 0.34 : 0.2,
        type: 'triangle',
        volume: 0.13,
      });
    });
    playTone(ctx, {
      freq: 1567.98,
      startAt: 0.44,
      duration: 0.3,
      type: 'sine',
      volume: 0.09,
    });
  } catch {
    // 静默兜底
  }
}

/** 浇水 / 水滴：三连下行滑音「咕噜咕噜」 */
export function playWater(): void {
  const ctx = withContext();
  if (!ctx) return;
  try {
    playTone(ctx, {
      freq: 920,
      endFreq: 340,
      startAt: 0,
      duration: 0.16,
      type: 'sine',
      volume: 0.15,
    });
    playTone(ctx, {
      freq: 760,
      endFreq: 280,
      startAt: 0.11,
      duration: 0.15,
      type: 'sine',
      volume: 0.1,
    });
    playTone(ctx, {
      freq: 1180,
      endFreq: 520,
      startAt: 0.24,
      duration: 0.13,
      type: 'sine',
      volume: 0.07,
    });
  } catch {
    // 静默兜底
  }
}

/** 抚摸 / 喂食宠物：上扬的开心「啾啾」 */
export function playPetHappy(): void {
  const ctx = withContext();
  if (!ctx) return;
  try {
    playTone(ctx, {
      freq: 560,
      endFreq: 760,
      startAt: 0,
      duration: 0.11,
      type: 'triangle',
      volume: 0.13,
    });
    playTone(ctx, {
      freq: 760,
      endFreq: 1010,
      startAt: 0.1,
      duration: 0.13,
      type: 'triangle',
      volume: 0.13,
    });
    playTone(ctx, { freq: 1180, startAt: 0.22, duration: 0.16, type: 'sine', volume: 0.1 });
  } catch {
    // 静默兜底
  }
}

/** 轻快小脚步声：极轻柔的木板/草地哒哒声 */
export function playStep(): void {
  const ctx = withContext();
  if (!ctx) return;
  try {
    playTone(ctx, {
      freq: 290,
      endFreq: 210,
      startAt: 0,
      duration: 0.045,
      type: 'triangle',
      volume: 0.055,
    });
  } catch {
    // 静默兜底
  }
}

/** 温柔提示（非报错）：柔和下行两音，绝不吓到孩子 */
export function playErrorSoft(): void {
  const ctx = withContext();
  if (!ctx) return;
  try {
    playTone(ctx, {
      freq: 392,
      endFreq: 370,
      startAt: 0,
      duration: 0.16,
      type: 'sine',
      volume: 0.1,
    });
    playTone(ctx, {
      freq: 311.13,
      endFreq: 294,
      startAt: 0.15,
      duration: 0.22,
      type: 'sine',
      volume: 0.09,
    });
  } catch {
    // 静默兜底
  }
}

/** 逐键发声，沿用全局静音与 iOS 解锁逻辑，离开琴凳后不会再排入音符。 */
export function playPianoKey(freq: number) {
  const ctx = withContext();
  if (!ctx) return;
  try {
    playTone(ctx, { freq, startAt: 0, duration: 0.48, volume: 0.115 });
    playTone(ctx, { freq: 2 * freq, startAt: 0, duration: 0.16, volume: 0.033 });
  } catch {
    // 与其他玩具音效一样，在无音频设备时静默跳过。
  }
}

/** 布谷鸟挂钟报时：清脆可爱的「布—谷！」双音 */
export function playCuckoo(): void {
  const ctx = withContext();
  if (!ctx) return;
  try {
    playTone(ctx, { freq: 880, startAt: 0, duration: 0.14, type: 'sine', volume: 0.14 });
    playTone(ctx, { freq: 698.46, startAt: 0.17, duration: 0.24, type: 'sine', volume: 0.14 });
  } catch {
    // 静默兜底
  }
}
