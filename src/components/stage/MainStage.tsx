import { useEffect, useMemo, useRef, useState } from 'react';
import { Manor3DCanvas } from '../../scene3d/Manor3DCanvas';
import { mountFarmBgm } from '../../utils/bgm';
import { useGameStore } from '../../store/useGameStore';
import { WardrobeDrawer } from '../avatar/WardrobeDrawer';
import { PetCareDrawer } from '../pets/PetCareDrawer';
import { TopBar } from './TopBar';
import { BottomDock } from './BottomDock';
import { TaskBoardDrawer } from '../tasks/TaskBoardDrawer';
import { CelebrationOverlay } from '../tasks/CelebrationOverlay';
import { RealRewardShopDrawer } from '../rewards/RealRewardShopDrawer';
import { FurnitureDrawer } from '../home/FurnitureDrawer';
import { KitchenMiniGameModal, type KitchenModalMode } from '../home/KitchenMiniGameModal';
import { ClockStudyModal } from '../home/ClockStudyModal';
import { BookshelfStudyModal } from '../home/BookshelfStudyModal';
import { EaselStudyModal } from '../home/EaselStudyModal';
import { GardenDrawer } from '../garden/GardenDrawer';
import { PinGateModal } from '../parent/PinGateModal';
import { ParentDashboard } from '../parent/ParentDashboard';
import { SessionGuardOverlay } from '../common/SessionGuardOverlay';
import {
  DEFAULT_SESSION_COOLDOWN_MINUTES,
  DEFAULT_SESSION_LIMIT_MINUTES,
  evaluateSessionGuard,
  grantSessionExtension,
  unlockSessionNow,
  type SessionGuardSnapshot,
} from '../../utils/sessionGuard';
import { playCelebrate, playClick, playCuckoo, playErrorSoft, playPetHappy } from '../../utils/sound';
import { speak } from '../../utils/speech';
import type { FurnitureItem, PlacedFurniture } from '../../types/game';

export function MainStage() {
  const activeScene = useGameStore((s) => s.activeScene);
  const activeDrawer = useGameStore((s) => s.activeDrawer);
  const parentModeOpen = useGameStore((s) => s.parentModeOpen);
  const parentSettings = useGameStore((s) => s.parentSettings);
  const profile = useGameStore((s) => s.profile);
  const setActiveDrawer = useGameStore((s) => s.setActiveDrawer);
  const setParentModeOpen = useGameStore((s) => s.setParentModeOpen);
  const celebrating = useGameStore((s) => s.celebrationQueue.length > 0);
  const [pinGateOpen, setPinGateOpen] = useState(false);
  const [plot, setPlot] = useState(0);
  const [editing, setEditing] = useState(false);
  const [dusk, setDusk] = useState(false);
  const [overview, setOverview] = useState(false);
  const [kitchenMode, setKitchenMode] = useState<KitchenModalMode | null>(null);
  const [studyMode, setStudyMode] = useState<'clock' | 'bookshelf' | 'easel' | null>(null);

  const sessionConfig = useMemo(
    () => ({
      enabled: parentSettings.sessionGuardEnabled ?? true,
      limitMinutes: parentSettings.sessionLimitMinutes ?? DEFAULT_SESSION_LIMIT_MINUTES,
      cooldownMinutes: parentSettings.sessionCooldownMinutes ?? DEFAULT_SESSION_COOLDOWN_MINUTES,
    }),
    [
      parentSettings.sessionGuardEnabled,
      parentSettings.sessionLimitMinutes,
      parentSettings.sessionCooldownMinutes,
    ],
  );

  const [sessionSnapshot, setSessionSnapshot] = useState<SessionGuardSnapshot>(() =>
    evaluateSessionGuard(sessionConfig, 0),
  );
  const warnedRef = useRef(false);
  const wasLockedRef = useRef(sessionSnapshot.locked);

  useEffect(mountFarmBgm, []);
  useEffect(() => {
    if (activeDrawer === 'furniture') useGameStore.getState().setActiveScene('interior_room');
  }, [activeDrawer]);
  useEffect(() => {
    if (activeScene === 'exterior_manor') setEditing(false);
    if (activeDrawer !== 'garden') setPlot(0);
  }, [activeScene, activeDrawer]);

  // 护眼防沉迷每秒心跳（家长模式与切后台时不消耗游玩时长；冷却期照常倒计时）
  useEffect(() => {
    const syncNow = (advance: number) => {
      const next = evaluateSessionGuard(sessionConfig, advance);
      setSessionSnapshot(next);
    };
    syncNow(0);
    const timer = window.setInterval(() => {
      const canTickPlay =
        sessionConfig.enabled && !parentModeOpen && !pinGateOpen && !document.hidden;
      syncNow(canTickPlay ? 1 : 0);
    }, 1000);
    const onVisible = () => {
      if (!document.hidden) syncNow(0);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [sessionConfig, parentModeOpen, pinGateOpen]);

  // 9 分钟温柔语音预告 & 10 分钟童话入睡联动
  useEffect(() => {
    const speechOptions = { enabled: profile.speechEnabled, rate: profile.speechRate };
    if (!sessionSnapshot.warningSoon) {
      warnedRef.current = false;
    } else if (!warnedRef.current && !parentModeOpen && !sessionSnapshot.locked) {
      warnedRef.current = true;
      playErrorSoft();
      speak(
        '太阳公公还有 1 分钟就要下山啦，快把手里的小事做完，准备休息保护小眼睛哦！',
        speechOptions,
      );
    }

    if (sessionSnapshot.locked && !wasLockedRef.current) {
      setDusk(true);
      setEditing(false);
      setKitchenMode(null);
      setStudyMode(null);
      setActiveDrawer(null);
      if (!parentModeOpen) {
        speak(
          `玩满 ${sessionConfig.limitMinutes} 分钟啦！太阳公公下班了，小女孩和小宠物也爬上小床呼呼大睡啦，我们休息一会儿保护小眼睛哦！`,
          speechOptions,
        );
      }
    }
    wasLockedRef.current = sessionSnapshot.locked;
  }, [
    sessionSnapshot.warningSoon,
    sessionSnapshot.locked,
    parentModeOpen,
    profile.speechEnabled,
    profile.speechRate,
    sessionConfig.limitMinutes,
    setActiveDrawer,
  ]);

  const handleExtendSession = (extraMinutes: number) => {
    grantSessionExtension(extraMinutes, sessionConfig.limitMinutes);
    warnedRef.current = false;
    setDusk(false);
    setSessionSnapshot(evaluateSessionGuard(sessionConfig, 0));
  };

  const handleUnlockSessionNow = () => {
    unlockSessionNow();
    warnedRef.current = false;
    setDusk(false);
    setSessionSnapshot(evaluateSessionGuard(sessionConfig, 0));
  };

  const handleFurnitureInteract = (_placed: PlacedFurniture, item: FurnitureItem) => {
    const speechOptions = { enabled: profile.speechEnabled, rate: profile.speechRate };
    const kind = item.interactionKind ?? 'decor';
    if (kind === 'cook') {
      playClick();
      setKitchenMode('stove');
      speak('打开奶油迷你小灶台啦，今天想做什么美食呀？', speechOptions);
      return;
    }
    if (kind === 'fridge') {
      playClick();
      setKitchenMode('fridge');
      speak('打开蜜桃小冰箱，看看里面有什么好吃的吧！', speechOptions);
      return;
    }
    if (kind === 'dine') {
      playClick();
      setKitchenMode('table');
      speak('来下午茶餐桌坐好啦，挑一道做好的美食一起享用吧！', speechOptions);
      return;
    }
    if (kind === 'vanity') {
      playCelebrate();
      setActiveDrawer('avatar');
      speak('照照蝴蝶结小镜子，挑一套漂漂亮亮的裙子换上吧！', speechOptions);
      return;
    }
    if (kind === 'sit') {
      playPetHappy();
      speak('窝进软绵绵的云朵小沙发，晃晃小脚丫真舒服呀！', speechOptions);
      return;
    }
    if (kind === 'rock') {
      playCelebrate();
      speak('驾驾驾！骑上奶油小木马摇呀摇，好开心呀！', speechOptions);
      return;
    }
    if (kind === 'music') {
      speak('叮叮咚咚～一闪一闪亮晶晶，你弹的小钢琴真好听！', speechOptions);
      return;
    }
    if (kind === 'plant') {
      playPetHappy();
      speak('给郁金香小盆栽浇浇水，花瓣香香的开得更漂亮啦！', speechOptions);
      return;
    }
    if (kind === 'sleep') {
      speak('盖好软软的草莓小被子，晚安，做个甜甜的好梦哦！', speechOptions);
      return;
    }
    if (kind === 'clock') {
      const now = new Date();
      playCuckoo();
      setStudyMode('clock');
      speak(`布谷布谷～现在是 ${now.getHours()} 点 ${now.getMinutes()} 分，来拨一拨指针学认时间吧！`, speechOptions);
      return;
    }
    if (kind === 'bookshelf') {
      playClick();
      setStudyMode('bookshelf');
      speak('打开童话绘本小书架啦，想听故事还是认识字宝宝呀？', speechOptions);
      return;
    }
    if (kind === 'easel') {
      playClick();
      setStudyMode('easel');
      speak('打开小小画家涂鸦板啦，画完可以挂到小屋的木画架上哦！', speechOptions);
      return;
    }
    if (item.id === 'fur_sweet_lamp') {
      playClick();
      speak('小熊云朵落地灯咔哒一声切换啦，暖融融的好像童话月亮！', speechOptions);
      return;
    }
    playClick();
    speak(item.voiceText, speechOptions);
  };

  return (
    <main className="fixed inset-0 overflow-hidden bg-warm-100" data-drawer={activeDrawer ?? undefined}>
      <Manor3DCanvas
        dusk={dusk}
        overview={overview}
        editing={editing}
        setEditing={setEditing}
        blocked={
          pinGateOpen ||
          parentModeOpen ||
          celebrating ||
          sessionSnapshot.locked ||
          kitchenMode !== null ||
          studyMode !== null
        }
        onPlot={setPlot}
        onFurnitureInteract={handleFurnitureInteract}
      />
      <TopBar
        onOpenParentGate={() => setPinGateOpen(true)}
        dusk={dusk}
        onTime={() => setDusk(!dusk)}
        overview={overview}
        onCamera={() => setOverview(!overview)}
        sessionGuardEnabled={sessionConfig.enabled}
        sessionSnapshot={sessionSnapshot}
      />
      <BottomDock />
      {/* 孩子端抽屉浮层 */}
      {activeDrawer === 'tasks' ? <TaskBoardDrawer /> : null}
      {activeDrawer === 'rewards' ? <RealRewardShopDrawer /> : null}
      {activeDrawer === 'avatar' ? <WardrobeDrawer /> : null}
      {activeDrawer === 'pets' ? <PetCareDrawer /> : null}
      {activeDrawer === 'furniture' ? <FurnitureDrawer onEdit={() => setEditing(true)} /> : null}
      {activeDrawer === 'garden' ? <GardenDrawer initialPlot={plot} /> : null}

      {/* 过家家小厨房（灶台 / 冰箱 / 下午茶餐桌） */}
      {kitchenMode ? (
        <KitchenMiniGameModal initialMode={kitchenMode} onClose={() => setKitchenMode(null)} />
      ) : null}

      {/* Batch 11 成长互动角启蒙教具（布谷鸟挂钟 / 绘本识字书架 / 小小画家涂鸦板） */}
      {studyMode === 'clock' ? <ClockStudyModal onClose={() => setStudyMode(null)} /> : null}
      {studyMode === 'bookshelf' ? <BookshelfStudyModal onClose={() => setStudyMode(null)} /> : null}
      {studyMode === 'easel' ? <EaselStudyModal onClose={() => setStudyMode(null)} /> : null}

      {/* 庆祝礼花浮层（仅在非家长端时自动弹出） */}
      <CelebrationOverlay />

      {/* 10 分钟童话护眼防沉迷晚安锁屏 */}
      <SessionGuardOverlay
        snapshot={sessionSnapshot}
        limitMinutes={sessionConfig.limitMinutes}
        cooldownMinutes={sessionConfig.cooldownMinutes}
        onExtend={handleExtendSession}
        onUnlockNow={handleUnlockSessionNow}
        onOpenParentDashboard={() => setParentModeOpen(true)}
      />

      {/* 家长端 PIN 门禁（验证通过后自行 setParentModeOpen(true)） */}
      {pinGateOpen ? <PinGateModal onClose={() => setPinGateOpen(false)} /> : null}

      {/* 家长管理后台（全屏） */}
      {parentModeOpen ? <ParentDashboard /> : null}
    </main>
  );
}
