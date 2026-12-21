import { getAudioContext, unlockAudioOnIOS } from './sound';
import { planVoice, type VoiceFallback } from './voicePlan';

export interface SpeakOptions {
  enabled?: boolean;
  /** 0.75–1.15. The saved default 0.92 plays the approved recording at 1x. */
  rate?: number;
  fallback?: VoiceFallback;
}

interface Take {
  buffer: AudioBuffer;
  offset: number;
  duration: number;
  bytes: number;
}

interface Utterance {
  controller: AbortController;
  sources: AudioBufferSourceNode[];
}

const recent = new Map<string, Take>();
const listeners = new Set<(playing: boolean) => void>();
let cachedBytes = 0;
let current: Utterance | null = null;
let playing = false;

export function onSpeechChange(listener: (value: boolean) => void): () => void {
  listeners.add(listener);
  listener(playing);
  return () => listeners.delete(listener);
}

function setPlaying(value: boolean) {
  if (playing === value) return;
  playing = value;
  listeners.forEach(fn => fn(value));
}

export function unlockSpeechOnIOS(): void {
  unlockAudioOnIOS();
}

// Trim only the leading/trailing encoder padding and near-silence. Keep a
// short margin for quiet initial consonants and natural joins between takes.
function bounds(buffer: AudioBuffer): Take {
  const pcm = buffer.getChannelData(0);
  let first = 0;
  let last = pcm.length;
  while (first < last && Math.abs(pcm[first]) < 0.001) first++;
  while (last > first && Math.abs(pcm[last - 1]) < 0.001) last--;
  const offset = Math.max(0, first / buffer.sampleRate - 0.018);
  const end = Math.min(buffer.duration, last / buffer.sampleRate + 0.045);
  return { buffer, offset, duration: end - offset, bytes: pcm.byteLength * buffer.numberOfChannels };
}

async function load(ctx: AudioContext, id: string, signal: AbortSignal): Promise<Take> {
  const cached = recent.get(id);
  if (cached) {
    recent.delete(id);
    recent.set(id, cached);
    return cached;
  }
  const response = await fetch('/assets/audio/voice/' + id + '.mp3', { signal });
  if (response.status !== 200) throw Error('Missing voice clip');
  const data = await response.arrayBuffer();
  if (signal.aborted) throw Error('Cancelled');
  const clip = bounds(await ctx.decodeAudioData(data));
  if (!signal.aborted) {
    recent.set(id, clip);
    cachedBytes += clip.bytes;
    while (recent.size > 20 || cachedBytes > 12 * 1024 * 1024) {
      const oldest = recent.keys().next().value!;
      cachedBytes -= recent.get(oldest)!.bytes;
      recent.delete(oldest);
    }
  }
  return clip;
}

export function stopSpeaking(): void {
  const previous = current;
  current = null;
  if (!previous) return;
  previous.controller.abort();
  for (const source of previous.sources) {
    source.onended = null;
    try { source.stop(); } catch { /* already finished */ }
    source.disconnect();
  }
  setPlaying(false);
}

async function play(ctx: AudioContext, request: Utterance, ids: string[], speed: number) {
  const pending = new Map<string, Promise<Take>>();
  const clips = await Promise.all(ids.map(id => {
    if (!pending.has(id)) pending.set(id, load(ctx, id, request.controller.signal));
    return pending.get(id)!;
  }));
  if (current !== request) return;
  // Schedule the complete sentence on the audio clock. JS timers and
  // onended chains would introduce pauses while rendering the 3D scene.
  let at = ctx.currentTime + 0.025;
  setPlaying(true);
  for (const clip of clips) {
    const source = ctx.createBufferSource();
    source.buffer = clip.buffer;
    source.playbackRate.value = speed;
    source.connect(ctx.destination);
    request.sources.push(source);
    source.start(at, clip.offset);
    at += clip.duration / speed;
    source.stop(at);
  }
  request.sources[request.sources.length - 1].onended = () => {
    if (current !== request) return;
    current = null;
    for (const source of request.sources) source.disconnect();
    setPlaying(false);
  };
}

export function speak(text: string, options: SpeakOptions = {}): void {
  if (options.enabled === false || typeof text !== 'string' || !text.trim()) return;
  stopSpeaking();
  const ctx = getAudioContext();
  if (!ctx) return;
  const request: Utterance = { controller: new AbortController(), sources: [] };
  current = request;
  const rate = typeof options.rate === 'number' && Number.isFinite(options.rate) ? options.rate : 0.92;
  const speed = Math.min(1.15, Math.max(0.75, rate)) / 0.92;
  if (ctx.state !== 'running') void ctx.resume().catch(() => {});
  void play(ctx, request, planVoice(text, options.fallback), speed).catch(() => {
    if (current === request) stopSpeaking();
  });
}
