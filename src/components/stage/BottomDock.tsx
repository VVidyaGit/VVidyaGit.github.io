import { StoryIcon } from '../common/StoryIcon';
import { useMemo } from 'react';
import type { ActiveDrawer } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { speak } from '../../utils/speech';
import { playClick } from '../../utils/sound';

type DrawerId = Exclude<ActiveDrawer, null>;

interface DockItem {
  id: DrawerId;
  label: string;
  speakText: string;
}

const DOCK_ITEMS: DockItem[] = [
  { id: 'tasks', label: '任务', speakText: '打开每日小任务啦！' },
  { id: 'avatar', label: '换装', speakText: '打开小衣柜换装啦！' },
  { id: 'pets', label: '宠物', speakText: '去看看可爱的小宠物吧！' },
  { id: 'furniture', label: '小屋', speakText: '来布置暖暖的小屋吧！' },
  { id: 'garden', label: '菜地', speakText: '去小菜地种果果啦！' },
  { id: 'rewards', label: '兑奖屋', speakText: '打开愿望兑奖屋啦！' },
];

export function BottomDock() {
  const speechEnabled = useGameStore((s) => s.profile.speechEnabled);
  const speechRate = useGameStore((s) => s.profile.speechRate);
  const activeDrawer = useGameStore((s) => s.activeDrawer);
  const setActiveDrawer = useGameStore((s) => s.setActiveDrawer);
  const tasks = useGameStore((s) => s.tasks);
  const dailyTaskLogs = useGameStore((s) => s.dailyTaskLogs);
  const rewardVouchers = useGameStore((s) => s.rewardVouchers);
  const today = useGameStore((s) => s.today);

  const unfinishedTaskCount = useMemo(() => {
    return useGameStore
      .getState()
      .getTodayTaskLogs()
      .filter((log) => log.status !== 'approved').length;
  }, [dailyTaskLogs, tasks, today]);

  const pendingVoucherCount = useMemo(
    () => rewardVouchers.filter((v) => v.status === 'pending_fulfill').length,
    [rewardVouchers],
  );

  const handleClick = (item: DockItem) => {
    playClick();
    if (activeDrawer === item.id) {
      setActiveDrawer(null);
      return;
    }
    setActiveDrawer(item.id);
    speak(item.speakText, { enabled: speechEnabled, rate: speechRate });
  };

  const getBadge = (id: DrawerId): number => {
    if (id === 'tasks') return unfinishedTaskCount;
    if (id === 'rewards') return pendingVoucherCount;
    return 0;
  };

  return (
    <nav className="manor-dock" aria-label="庄园活动">
      <div className="dock-tray">
        {DOCK_ITEMS.map((item) => {
          const active = activeDrawer === item.id;
          const badge = getBadge(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleClick(item)}
              aria-label={item.label}
              aria-pressed={active}
              className="dock-item"
              data-section={item.id}
            >
              <StoryIcon name={item.id} size={51} />
              <span>{item.label}</span>
              {badge > 0 && (
                <span className="manor-badge" aria-hidden="true">
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
