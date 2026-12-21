/**
 * 暖阳童话庄园 · 应用入口
 * - 启动时调用 hydrate() 从本地 IndexedDB 恢复全部数据，加载完成后渲染 4:3 主舞台 MainStage；
 * - 绑定全局首次 pointerdown 解锁 iOS 语音播报与 Web Audio；
 * - 卸载时停止语音播报。100% 纯本地离线，无任何网络请求。
 */
import { Welcome } from './components/common/Welcome';
import { useEffect, useRef } from 'react';
import { db } from './db/database';
import { useGameStore } from './store/useGameStore';
import { MainStage } from './components/stage/MainStage';
import { stopSpeaking, unlockSpeechOnIOS } from './utils/speech';

export default function App() {
  const hydrate = useGameStore((s) => s.hydrate);
  const initialized = useGameStore((s) => s.initialized);
  const hydrateStartedRef = useRef(false);

  useEffect(() => {
    if (hydrateStartedRef.current) return;
    hydrateStartedRef.current = true;
    void hydrate()
      .then(async () => {
        // 支持快捷测试参数 ?testcoins=10000（自动刷测试金币并清掉地址栏参数）
        const params = new URLSearchParams(window.location.search);
        const testCoins = Number(params.get('testcoins'));
        if (Number.isFinite(testCoins) && testCoins > 0) {
          const st = useGameStore.getState();
          const nextProfile = {
            ...st.profile,
            coins: Math.max(st.profile.coins, Math.floor(testCoins)),
            waterDrops: Math.max(st.profile.waterDrops, 30),
          };
          await db.profile.put(nextProfile);
          useGameStore.setState({ profile: nextProfile });
          window.history.replaceState(null, '', window.location.pathname);
        }
      })
      .catch((error: unknown) => {
        console.error('暖阳童话庄园：初始化本地数据失败', error);
      });
  }, [hydrate]);

  useEffect(() => {
    // Touch Safari may grant audio permission only on release.
    const events = ['pointerdown', 'touchend', 'click', 'keydown'];
    events.forEach(event => window.addEventListener(event, unlockSpeechOnIOS, { once: true, passive: true }));
    return () => events.forEach(event => window.removeEventListener(event, unlockSpeechOnIOS));
  }, []);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  if (!initialized) return <Welcome />;

  return <MainStage />;
}
