import { StoryIcon } from '../common/StoryIcon';
import { useMemo } from 'react';
import type { ActiveScene } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { HoldConfirmButton } from '../common/HoldConfirmButton';
import { speak, stopSpeaking } from '../../utils/speech';
import { playClick, playErrorSoft } from '../../utils/sound';
import { formatCountdown, type SessionGuardSnapshot } from '../../utils/sessionGuard';

export interface TopBarProps {
  onOpenParentGate: () => void;
  dusk: boolean;
  overview: boolean;
  onTime: () => void;
  onCamera: () => void;
  sessionGuardEnabled: boolean;
  sessionSnapshot: SessionGuardSnapshot;
}

export function TopBar({
  onOpenParentGate,
  dusk,
  overview,
  onTime,
  onCamera,
  sessionGuardEnabled,
  sessionSnapshot,
}: TopBarProps) {
  const profile = useGameStore((s) => s.profile);
  const parentSettings = useGameStore((s) => s.parentSettings);
  const activeScene = useGameStore((s) => s.activeScene);
  const setActiveScene = useGameStore((s) => s.setActiveScene);
  const updateAudioPreferences = useGameStore((s) => s.updateAudioPreferences);
  const dailyTaskLogs = useGameStore((s) => s.dailyTaskLogs);
  const rewardVouchers = useGameStore((s) => s.rewardVouchers);
  const coinLedger = useGameStore((s) => s.coinLedger);
  const today = useGameStore((s) => s.today);

  const speechOptions = { enabled: profile.speechEnabled, rate: profile.speechRate };

  const todayEarned = useMemo(
    () => useGameStore.getState().getTodayEarnedCoins('task_reward'),
    [coinLedger, today],
  );
  const pendingReviewCount = useMemo(
    () => dailyTaskLogs.filter((log) => log.status === 'pending_review').length,
    [dailyTaskLogs],
  );
  const pendingVoucherCount = useMemo(
    () => rewardVouchers.filter((v) => v.status === 'pending_fulfill').length,
    [rewardVouchers],
  );
  const parentBadgeCount = pendingReviewCount + pendingVoucherCount;

  const handleSwitchScene = (scene: ActiveScene) => {
    playClick();
    setActiveScene(scene);
    speak(scene === 'exterior_manor' ? '回到暖阳小院啦！' : '走进暖暖的小屋啦！', speechOptions);
  };

  const handleToggleSound = () => {
    const next = !profile.soundEnabled;
    void updateAudioPreferences({ soundEnabled: next });
    if (next) playClick();
  };

  const handleToggleSpeech = () => {
    const next = !profile.speechEnabled;
    void updateAudioPreferences({ speechEnabled: next });
    if (!next) stopSpeaking();
    playClick();
  };

  const handleParentShortTap = () => {
    stopSpeaking();
    playErrorSoft();
    speak('这是爸爸妈妈的钥匙，需要长按 2 秒哦！', speechOptions);
  };

  const handleParentConfirm = () => {
    playClick();
    onOpenParentGate();
  };

  return (
    <header className="manor-hud">
      <div className="scene-switch">
        <button
          type="button"
          onClick={() => handleSwitchScene('exterior_manor')}
          aria-pressed={activeScene === 'exterior_manor'}
        >
          <StoryIcon name="yard" size={34} />
          小院
        </button>
        <button
          type="button"
          onClick={() => handleSwitchScene('interior_room')}
          aria-pressed={activeScene === 'interior_room'}
        >
          <StoryIcon name="furniture" size={34} />
          小屋
        </button>
      </div>
      <div className="treasures">
        <div title="金币罐 · 今日任务金币 / 每日上限">
          <StoryIcon name="coin" size={33} />
          <div className="coin-counter">
            {profile.coins}
            <small>
              {todayEarned} / {parentSettings.dailyTaskCoinCap}
            </small>
          </div>
        </div>
        <div title="荣誉星星">
          <StoryIcon name="star" size={30} />
          {profile.honorStars}
        </div>
        <div title="连续打卡天数 / 免断签保护卡">
          <StoryIcon name="fire" size={31} />
          {profile.streakDays}天{profile.streakShields > 0 && <small>🛡️{profile.streakShields}</small>}
        </div>
        <div title="浇水用的水滴">
          <StoryIcon name="water" size={31} />
          {profile.waterDrops}
        </div>
        {sessionGuardEnabled && !sessionSnapshot.locked ? (
          <div
            title="护眼游玩剩余时间"
            className={sessionSnapshot.warningSoon ? 'text-orange-600' : undefined}
          >
            <span aria-hidden="true">{sessionSnapshot.warningSoon ? '🌅' : '⏱️'}</span>
            <span>{formatCountdown(sessionSnapshot.remainingPlaySeconds)}</span>
          </div>
        ) : null}
      </div>
      <div className="manor-tools">
        <button
          type="button"
          onClick={handleToggleSound}
          className="sound-switch"
          aria-label={profile.soundEnabled ? '关闭音效' : '打开音效'}
          aria-pressed={profile.soundEnabled}
        >
          <StoryIcon name="music" size={34} />
        </button>
        <button
          type="button"
          onClick={handleToggleSpeech}
          className="sound-switch"
          aria-label={profile.speechEnabled ? '关闭语音播报' : '打开语音播报'}
          aria-pressed={profile.speechEnabled}
        >
          <StoryIcon name="speech" size={35} />
        </button>
        <div className="relative">
          <HoldConfirmButton
            size="sm"
            durationMs={2000}
            onConfirm={handleParentConfirm}
            onShortTap={handleParentShortTap}
            ariaLabel="家长入口，长按两秒"
            className="parent-key"
          >
            <StoryIcon name="lock" size={27} />
            <span>家长</span>
          </HoldConfirmButton>
          {parentBadgeCount > 0 && (
            <span className="manor-badge" aria-label={`待处理 ${parentBadgeCount} 项`}>
              {parentBadgeCount}
            </span>
          )}
        </div>
      </div>
      <div className="manor-view">
        <button
          type="button"
          aria-label="切换时光"
          aria-pressed={dusk}
          onClick={() => {
            playClick();
            onTime();
            speak(dusk ? '早上好，阳光出来啦！' : '太阳下山，小屋亮灯啦！', speechOptions);
          }}
        >
          <StoryIcon name={dusk ? 'moon' : 'sun'} size={32} />
          {dusk ? '日暮' : '晨光'}
        </button>
        <button
          type="button"
          aria-label="切换视角"
          aria-pressed={overview}
          onClick={() => {
            playClick();
            onCamera();
            speak(overview ? '跟着我一起走吧！' : '看看庄园全景吧！', speechOptions);
          }}
        >
          <StoryIcon name="camera" size={32} />
          {overview ? '全景' : '视角'}
        </button>
      </div>
    </header>
  );
}
