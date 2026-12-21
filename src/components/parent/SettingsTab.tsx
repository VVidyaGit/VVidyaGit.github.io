/**
 * 暖阳童话庄园 · 家长端 Tab 4：经济与防通胀设置
 * - 修改孩子昵称、每日任务金币上限（默认 80）、每日农场售卖上限（默认 40）、
 *   连签每日所需完成数（默认 3）、跨天刷新时间（默认凌晨 4 点）、轻任务免审直发开关。
 * - 分别调用 updateAudioPreferences / updateParentSettings，不绕过 Store。
 */
import { useState } from 'react';
import { db } from '../../db/database';
import {
  getSavedGraphicsQuality,
  isPerfHudEnabled,
  resolveGraphicsQuality,
  setPerfHudEnabled,
  setSavedGraphicsQuality,
  type GraphicsQualityMode,
} from '../../scene3d/detail';
import { useGameStore } from '../../store/useGameStore';
import { clearSessionPersisted, unlockSessionNow } from '../../utils/sessionGuard';
import { playClick, playCoin, playErrorSoft } from '../../utils/sound';
import {
  NoticeBanner,
  PARENT_BTN_DANGER,
  PARENT_BTN_PRIMARY,
  PARENT_BTN_SECONDARY,
  PARENT_INPUT,
  SectionCard,
  ToggleSwitch,
  useTransientNotice,
} from './ParentUi';

const RESET_HOURS = [0, 1, 2, 3, 4, 5, 6];
const RECOMMENDED_DEFAULTS = {
  dailyTaskCoinCap: 80,
  dailyStarCap: 12,
  dailyFarmCoinCap: 40,
  streakRequiredTasksPerDay: 3,
  dayResetHour: 4,
  autoApproveLightTasks: false,
  sessionGuardEnabled: true,
  sessionLimitMinutes: 10,
  sessionCooldownMinutes: 30,
};

function clampInt(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

export function SettingsTab() {
  const profile = useGameStore((s) => s.profile);
  const parentSettings = useGameStore((s) => s.parentSettings);
  const updateAudioPreferences = useGameStore((s) => s.updateAudioPreferences);
  const updateParentSettings = useGameStore((s) => s.updateParentSettings);

  const { notice, showNotice } = useTransientNotice();
  const [name, setName] = useState(profile.name);
  const [taskCap, setTaskCap] = useState<number>(parentSettings.dailyTaskCoinCap);
  const [starCap, setStarCap] = useState<number>(parentSettings.dailyStarCap ?? 12);
  const [farmCap, setFarmCap] = useState<number>(parentSettings.dailyFarmCoinCap);
  const [streakReq, setStreakReq] = useState<number>(
    parentSettings.streakRequiredTasksPerDay,
  );
  const [resetHour, setResetHour] = useState<number>(parentSettings.dayResetHour);
  const [autoApprove, setAutoApprove] = useState<boolean>(
    parentSettings.autoApproveLightTasks,
  );
  const [guardEnabled, setGuardEnabled] = useState<boolean>(
    parentSettings.sessionGuardEnabled ?? true,
  );
  const [sessionLimit, setSessionLimit] = useState<number>(
    parentSettings.sessionLimitMinutes ?? 10,
  );
  const [cooldownMinutes, setCooldownMinutes] = useState<number>(
    parentSettings.sessionCooldownMinutes ?? 30,
  );
  const [graphicsMode, setGraphicsMode] = useState<GraphicsQualityMode>(() =>
    getSavedGraphicsQuality(),
  );
  const [showPerfHud, setShowPerfHud] = useState<boolean>(() => isPerfHudEnabled());
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleGrantTestCoins = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const state = useGameStore.getState();
      const nextProfile = {
        ...state.profile,
        coins: state.profile.coins + 10000,
        honorStars: state.profile.honorStars + 50,
        waterDrops: Math.max(state.profile.waterDrops, 30),
      };
      await db.profile.put(nextProfile);
      useGameStore.setState({ profile: nextProfile });
      playCoin();
      showNotice({
        kind: 'success',
        text: `已发放 10,000 测试金币、50 颗荣誉星与 30 滴水（当前：🪙 ${nextProfile.coins} / ⭐ ${nextProfile.honorStars}）！测完可随时点下方一键还原。`,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetToInitial = async () => {
    if (!confirmReset) {
      playClick();
      setConfirmReset(true);
      showNotice({
        kind: 'info',
        text: '将清空所有测试购买的服装、宠物、家具、金币与荣誉星，恢复到最初 30 金币新手状态。请再点一次「确认彻底重置」。',
      });
      return;
    }
    setSaving(true);
    try {
      clearSessionPersisted();
      await db.delete();
      window.location.href = window.location.pathname;
    } catch {
      playErrorSoft();
      setSaving(false);
    }
  };

  const handleResetSessionTimer = () => {
    playClick();
    unlockSessionNow();
    showNotice({
      kind: 'success',
      text: '已重置本次护眼计时与冷却状态，返回孩子界面将重新开始完整一轮游玩！',
    });
  };

  const handleFillDefaults = () => {
    playClick();
    setTaskCap(RECOMMENDED_DEFAULTS.dailyTaskCoinCap);
    setStarCap(RECOMMENDED_DEFAULTS.dailyStarCap);
    setFarmCap(RECOMMENDED_DEFAULTS.dailyFarmCoinCap);
    setStreakReq(RECOMMENDED_DEFAULTS.streakRequiredTasksPerDay);
    setResetHour(RECOMMENDED_DEFAULTS.dayResetHour);
    setAutoApprove(RECOMMENDED_DEFAULTS.autoApproveLightTasks);
    setGuardEnabled(RECOMMENDED_DEFAULTS.sessionGuardEnabled);
    setSessionLimit(RECOMMENDED_DEFAULTS.sessionLimitMinutes);
    setCooldownMinutes(RECOMMENDED_DEFAULTS.sessionCooldownMinutes);
    showNotice({ kind: 'info', text: '已填入推荐默认值，记得点「💾 保存设置」生效哦。' });
  };

  const handleSave = async () => {
    if (saving) return;
    const safeName = name.trim() || '小宝贝';
    const safeTaskCap = clampInt(Number(taskCap), 10, 500, 80);
    const safeStarCap = clampInt(Number(starCap), 3, 50, 12);
    const safeFarmCap = clampInt(Number(farmCap), 0, 500, 40);
    const safeStreakReq = clampInt(Number(streakReq), 1, 10, 3);
    const safeResetHour = clampInt(Number(resetHour), 0, 6, 4);
    const safeLimit = clampInt(Number(sessionLimit), 1, 60, 10);
    const safeCooldown = clampInt(Number(cooldownMinutes), 5, 180, 30);

    setSaving(true);
    try {
      await updateAudioPreferences({ name: safeName.slice(0, 12) });
      await updateParentSettings({
        dailyTaskCoinCap: safeTaskCap,
        dailyStarCap: safeStarCap,
        dailyFarmCoinCap: safeFarmCap,
        streakRequiredTasksPerDay: safeStreakReq,
        dayResetHour: safeResetHour,
        autoApproveLightTasks: autoApprove,
        sessionGuardEnabled: guardEnabled,
        sessionLimitMinutes: safeLimit,
        sessionCooldownMinutes: safeCooldown,
      });
      playCoin();
      showNotice({ kind: 'success', text: '设置已保存并立即生效！' });
      setTaskCap(safeTaskCap);
      setStarCap(safeStarCap);
      setFarmCap(safeFarmCap);
      setStreakReq(safeStreakReq);
      setResetHour(safeResetHour);
      setSessionLimit(safeLimit);
      setCooldownMinutes(safeCooldown);
      setName(safeName.slice(0, 12));
    } catch {
      playErrorSoft();
      showNotice({ kind: 'error', text: '保存设置时遇到问题，请再试一次。' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <NoticeBanner notice={notice} />

      <SectionCard title="孩子档案与经济防通胀设置" icon="⚙️">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-2xl border-2 border-warm-100 bg-[#FFFDF7] p-3">
            <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">
              孩子昵称（孩子在任务和庆祝里看到的名字）
            </label>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className={`${PARENT_INPUT} w-full`}
              placeholder="小宝贝"
              maxLength={12}
            />
          </div>

          <div className="rounded-2xl border-2 border-warm-100 bg-[#FFFDF7] p-3">
            <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">
              每日任务金币上限（10 ~ 500，推荐 80）
            </label>
            <input
              type="number"
              min={10}
              max={500}
              step={5}
              value={taskCap}
              onChange={(event) => setTaskCap(Number(event.target.value))}
              className={`${PARENT_INPUT} w-36 text-center`}
            />
            <p className="mt-1 text-xs font-bold text-[#A08060]">
              超出上限后，孩子继续完成任务仍会获得荣誉星 ⭐ 和语音表扬，防止金币通胀也不扫兴。
            </p>
          </div>

          <div className="rounded-2xl border-2 border-warm-100 bg-[#FFFDF7] p-3">
            <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">
              每日任务荣誉星上限 ⭐（3 ~ 50，推荐 12）
            </label>
            <input
              type="number"
              min={3}
              max={50}
              step={1}
              value={starCap}
              onChange={(event) => setStarCap(Number(event.target.value))}
              className={`${PARENT_INPUT} w-36 text-center`}
            />
            <p className="mt-1 text-xs font-bold text-[#A08060]">
              轻任务 +1⭐ / 标准 +2⭐ / 挑战 +3⭐，荣誉星专用于愿望兑奖屋兑换现实奖励。
            </p>
          </div>

          <div className="rounded-2xl border-2 border-warm-100 bg-[#FFFDF7] p-3">
            <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">
              每日农场售卖金币上限（0 ~ 500，推荐 40）
            </label>
            <input
              type="number"
              min={0}
              max={500}
              step={5}
              value={farmCap}
              onChange={(event) => setFarmCap(Number(event.target.value))}
              className={`${PARENT_INPUT} w-36 text-center`}
            />
            <p className="mt-1 text-xs font-bold text-[#A08060]">
              卖出收获果实每日最多获得的金币数；到达上限后仍可把果子留着喂小宠物或明天再卖。
            </p>
          </div>

          <div className="rounded-2xl border-2 border-warm-100 bg-[#FFFDF7] p-3">
            <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">
              连签每日所需完成数（1 ~ 10，推荐 3）
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={streakReq}
              onChange={(event) => setStreakReq(Number(event.target.value))}
              className={`${PARENT_INPUT} w-36 text-center`}
            />
            <p className="mt-1 text-xs font-bold text-[#A08060]">
              当天至少审核通过这么多任务，才算完成连续打卡 +1 天；达到 3 / 7 / 14 / 30 天有里程碑奖励。
            </p>
          </div>

          <div className="rounded-2xl border-2 border-warm-100 bg-[#FFFDF7] p-3">
            <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">
              跨天刷新时间（0 ~ 6 点，推荐凌晨 4:00）
            </label>
            <select
              value={resetHour}
              onChange={(event) => setResetHour(Number(event.target.value))}
              className={`${PARENT_INPUT} w-48`}
              aria-label="跨天刷新时间"
            >
              {RESET_HOURS.map((hour) => (
                <option key={hour} value={hour}>
                  {hour === 0 ? '凌晨 0 点（午夜）' : `凌晨 ${hour}:00`}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs font-bold text-[#A08060]">
              到了这个时间才刷新成新一天的任务。凌晨 4 点前完成任务仍算前一天，避免熬夜打卡丢进度。
            </p>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-2xl border-2 border-warm-100 bg-[#FFFDF7] p-3">
            <div>
              <p className="text-sm font-extrabold text-[#8A6A4A]">
                轻任务（5 币）免审直发
              </p>
              <p className="mt-1 text-xs font-bold text-[#A08060]">
                开启后，孩子提交「轻松」（light）难度任务会立即自动通过并发币，无需家长逐条确认；推荐由家长确认时保持关闭。
              </p>
            </div>
            <ToggleSwitch
              checked={autoApprove}
              onChange={setAutoApprove}
              label="轻任务免审直发开关"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={handleFillDefaults} className={PARENT_BTN_SECONDARY}>
            填入推荐默认值
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className={PARENT_BTN_PRIMARY}
          >
            {saving ? '保存中…' : '💾 保存设置'}
          </button>
        </div>
      </SectionCard>

      <SectionCard title="护眼防沉迷守卫（默认玩满 10 分钟入睡休息 30 分钟）" icon="🌙">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="flex items-start justify-between gap-3 rounded-2xl border-2 border-warm-100 bg-[#FFFDF7] p-3">
            <div>
              <p className="text-sm font-extrabold text-[#8A6A4A]">开启童话晚安防沉迷</p>
              <p className="mt-1 text-xs font-bold text-[#A08060]">
                玩满上限自动进入夜空入睡锁屏，刷新网页不重置；家长后台期间不计入游玩时间。
              </p>
            </div>
            <ToggleSwitch
              checked={guardEnabled}
              onChange={setGuardEnabled}
              label="开启童话晚安防沉迷"
            />
          </div>

          <div className="rounded-2xl border-2 border-warm-100 bg-[#FFFDF7] p-3">
            <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">
              单次游玩上限（1 ~ 60 分钟，推荐 10）
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={sessionLimit}
              onChange={(event) => setSessionLimit(Number(event.target.value))}
              className={`${PARENT_INPUT} w-32 text-center`}
            />
            <p className="mt-1 text-xs font-bold text-[#A08060]">
              最后 1 分钟会发出温柔语音预告提醒孩子收尾。
            </p>
          </div>

          <div className="rounded-2xl border-2 border-warm-100 bg-[#FFFDF7] p-3">
            <label className="mb-1 block text-sm font-extrabold text-[#8A6A4A]">
              休息冷却时长（5 ~ 180 分钟，推荐 30）
            </label>
            <input
              type="number"
              min={5}
              max={180}
              step={5}
              value={cooldownMinutes}
              onChange={(event) => setCooldownMinutes(Number(event.target.value))}
              className={`${PARENT_INPUT} w-32 text-center`}
            />
            <p className="mt-1 text-xs font-bold text-[#A08060]">
              锁屏期间保护眼睛；家长也可随时在锁屏页输密码延长 5 分钟或立即解锁。
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleResetSessionTimer}
            className={PARENT_BTN_SECONDARY}
          >
            🔓 立即重置本次防沉迷计时
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className={PARENT_BTN_PRIMARY}
          >
            {saving ? '保存中…' : '💾 保存防沉迷与经济设置'}
          </button>
        </div>
      </SectionCard>

      <SectionCard title="3D 画质与流畅度模式（实时生效，无需刷新）" icon="🖼️">
        <p className="mb-3 text-sm font-bold text-[#8A6A4A]">
          老 iPad 推荐「室内高清 + 室外流畅」：进屋自动 1.5× 视网膜高清，出屋自动切换轻量流畅模式。若室外开抗锯齿略掉帧，可一键切换「省电版」对比！
        </p>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {(
            [
              {
                id: 'hybrid' as const,
                title: '✨ 室内高清 + 室外流畅（抗锯齿 · 默认）',
                desc: '室内 1.5× 视网膜高清 + 硬件抗锯齿 + 静态阴影；室外自动降载保流畅。',
              },
              {
                id: 'hybrid_smooth' as const,
                title: '⚡ 室内高清 + 室外流畅（省电版）',
                desc: '同样室内 1.5× 高清 / 室外流畅，但关闭抗锯齿以省显存并提升室外帧率。',
              },
              {
                id: 'light' as const,
                title: '🌿 极速流畅（全场景省电）',
                desc: '室外与室内均以最高帧率和最低发热为先，适合老设备长时间游玩。',
              },
              {
                id: 'high' as const,
                title: '💎 全局高清（新款 iPad / 电脑）',
                desc: '室外与室内全程 1.5× 视网膜高清 + 完整模型 + 抗锯齿。',
              },
            ] as const
          ).map((opt) => {
            const effectiveMode =
              graphicsMode === 'auto' ? resolveGraphicsQuality() : graphicsMode;
            const active = effectiveMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  playClick();
                  setGraphicsMode(opt.id);
                  setSavedGraphicsQuality(opt.id);
                  showNotice({
                    kind: 'success',
                    text: `已切换为「${opt.title}」，关闭家长后台即可看到最新 3D 画质！`,
                  });
                }}
                className={`flex min-h-[78px] flex-col items-start justify-center rounded-2xl border-2 p-3 text-left active:translate-y-[1px] ${
                  active
                    ? 'border-amber-400 bg-amber-100 text-[#5B3618] shadow-sm'
                    : 'border-warm-200 bg-[#FFFDF7] text-[#6B4A2B]'
                }`}
              >
                <span className="text-sm font-black">{opt.title}</span>
                <span className="mt-1 text-xs font-bold text-[#8A6A4A]">{opt.desc}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border-2 border-warm-100 bg-[#FFFDF7] p-3">
          <div>
            <p className="text-sm font-extrabold text-[#8A6A4A]">📊 左上角显示实时画质与帧率（FPS）</p>
            <p className="mt-0.5 text-xs font-bold text-[#A08060]">
              默认开启，便于随时观察室内外画质档位与流畅度；正式交付孩子也可随时关闭。
            </p>
          </div>
          <ToggleSwitch
            checked={showPerfHud}
            onChange={(checked) => {
              playClick();
              setShowPerfHud(checked);
              setPerfHudEnabled(checked);
              showNotice({
                kind: 'success',
                text: checked ? '已开启左上角实时帧率显示！' : '已隐藏左上角帧率显示！',
              });
            }}
            label="显示实时帧率开关"
          />
        </div>
      </SectionCard>

      <SectionCard title="体验测试工具（测试完可一键恢复最初新手状态）" icon="🧪">
        <p className="mb-3 text-sm font-bold text-[#8A6A4A]">
          用于家长验收全部 15 套服装、4 只萌宠、18 件家具与 9 块菜地。验收满意后点「恢复最初新手状态」即可回到 30 金币初始装扮交给孩子正式使用。
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleGrantTestCoins()}
            className={PARENT_BTN_PRIMARY}
          >
            🪙 发放 10,000 测试金币 + 50 ⭐ + 30 水滴
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleResetToInitial()}
            className={PARENT_BTN_DANGER}
          >
            {confirmReset ? '⚠️ 确认彻底重置回 30 金币新手档' : '🔄 恢复最初新手状态'}
          </button>
          {confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className={PARENT_BTN_SECONDARY}
            >
              取消
            </button>
          ) : null}
        </div>
      </SectionCard>
    </div>
  );
}
