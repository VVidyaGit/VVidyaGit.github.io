import { useEffect, useState } from 'react';
import { useGameStore, type ActionResult } from '../../store/useGameStore';
import { playClick, playPetHappy, playWater } from '../../utils/sound';
import { speak } from '../../utils/speech';
import type { Reaction } from '../pets/PetSprite';

export function say(message: string) {
  const { speechEnabled: enabled, speechRate: rate } = useGameStore.getState().profile;
  speak(message, { enabled, rate });
}
export function closeRoom() {
  playClick();
  say('回到庄园啦！');
  useGameStore.getState().setActiveDrawer(null);
}
export function useToyActions() {
  const [message, setMessage] = useState('');
  const [effect, setEffect] = useState<{ reaction: Reaction }>({ reaction: 'idle' });
  useEffect(() => {
    if (effect.reaction === 'idle') return;
    const timer = setTimeout(() => setEffect({ reaction: 'idle' }), 1250);
    return () => clearTimeout(timer);
  }, [effect]);
  function tell(text: string) {
    setMessage(text);
    say(text);
  }
  async function perform(
    task: Promise<ActionResult<unknown> | void>,
    reaction: Reaction = 'idle',
    success?: string,
  ) {
    try {
      const result = await task;
      if (result && !result.ok) {
        tell(result.message);
        return false;
      }
      if (reaction === 'bath') playWater();
      else if (reaction === 'idle') playClick();
      else playPetHappy();
      setEffect({ reaction });
      tell(success || result?.message || '好啦！');
      return true;
    } catch {
      tell('暂时没能保存，请稍后再试哦。');
      return false;
    }
  }
  return { perform, tell, message, reaction: effect.reaction };
}
