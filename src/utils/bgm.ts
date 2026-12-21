import { useGameStore } from '../store/useGameStore';
import { onSpeechChange } from './speech';

export function mountFarmBgm() {
  const audio = new Audio();
  audio.preload = 'none';
  audio.loop = true;
  audio.volume = 0.22;
  let context: AudioContext | undefined;
  let gain: GainNode | undefined;
  let unlocked = false;
  let playing = false;
  let closed = false;
  let ducked = false;
  const enabled = () => useGameStore.getState().profile.soundEnabled && !document.hidden && !closed;
  function volume() {
    const level = ducked ? 0.07 : 0.22;
    if (gain && context) gain.gain.setTargetAtTime(level, context.currentTime, ducked ? 0.04 : 0.18);
    else audio.volume = level;
  }
  function sync() {
    if (!enabled()) {
      audio.pause();
      return;
    }
    if (!unlocked || !audio.paused || playing) return;
    if (!audio.src) {
      audio.src = '/assets/audio/farm_bgm.mp3';
      // iOS 忽略媒体元素的 volume，使用增益节点控制音乐和语音的相对音量。
      if (window.AudioContext) {
        try {
          context = new AudioContext();
          const node = context.createGain();
          node.gain.value = 0.22;
          node.connect(context.destination);
          context.createMediaElementSource(audio).connect(node);
          gain = node;
          audio.volume = 1;
        } catch {
          audio.volume = 0.22;
        }
      }
    }
    if (context?.state === 'suspended') void context.resume().catch(() => {});
    volume();
    playing = true;
    void audio
      .play()
      .catch(() => {})
      .finally(() => {
        playing = false;
      });
  }
  function unlock() {
    unlocked = true;
    sync();
  }
  const unsubscribe = useGameStore.subscribe((s, p) => {
    if (s.profile.soundEnabled !== p.profile.soundEnabled) sync();
  });
  const unsubscribeSpeech = onSpeechChange((playing) => {
    ducked = playing;
    volume();
  });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pointerup', unlock);
  window.addEventListener('click', unlock);
  window.addEventListener('keydown', unlock);
  return () => {
    closed = true;
    unsubscribe();
    unsubscribeSpeech();
    window.removeEventListener('pointerup', unlock);
    window.removeEventListener('click', unlock);
    window.removeEventListener('keydown', unlock);
    document.removeEventListener('visibilitychange', sync);
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    gain?.disconnect();
    void context?.close().catch(() => {});
  };
}
