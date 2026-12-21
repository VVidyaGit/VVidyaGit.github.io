import { Welcome } from '../components/common/Welcome';
import { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../store/useGameStore';
import { say, useToyActions } from '../components/common/toyActions';
import { playClick } from '../utils/sound';
import { CATALOG_MAP } from './buildInteriorRoom';
import { QUALITY_CHANGE_EVENT } from './detail';
import { StoryIcon } from '../components/common/StoryIcon';
import { createWorld, type Excursion, type StageOptions } from './world';

const places: [Excursion, string, string][] = [
  ['windmill_plaza', '🐰', '风车'],
  ['creek_market', '🍓', '集市'],
  ['flower_meadow', '🌈', '花坡'],
  ['home', '🏡', '回家'],
];

export function Manor3DCanvas(options: StageOptions) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<ReturnType<typeof createWorld>>();
  const [signOpen, setSignOpen] = useState(false);
  const [pct, progress] = useState(0);
  const [performanceLabel, report] = useState('');
  const [error, setError] = useState(false);
  const [attempt, retry] = useState(0);
  const [selected, select] = useState<string | null>(null);
  const activeScene = useGameStore((s) => s.activeScene);
  const drawer = useGameStore((s) => s.activeDrawer);
  const placed = useGameStore((s) => s.roomLayout.find((p) => p.instanceId === selected));
  const { perform } = useToyActions();
  const ui = { ...options, selected, select, progress, report, fail: () => setError(true) };
  const latest = useRef(ui);
  latest.current = ui;
  useEffect(() => {
    if (!options.editing || !placed) select(null);
  }, [options.editing, placed]);
  useEffect(() => {
    const onQualityChange = () => {
      setError(false);
      report('');
      progress(0);
      retry((n) => n + 1);
    };
    window.addEventListener(QUALITY_CHANGE_EVENT, onQualityChange);
    return () => window.removeEventListener(QUALITY_CHANGE_EVENT, onQualityChange);
  }, []);
  useEffect(() => {
    // 延迟到首帧，避免 StrictMode 开发环境模拟卸载时重复请求 GLB。
    const id = requestAnimationFrame(() => {
      if (!canvas.current) return;
      try {
        world.current = createWorld(canvas.current, () => latest.current);
      } catch {
        setError(true);
      }
    });
    return () => {
      cancelAnimationFrame(id);
      world.current?.dispose();
      world.current = undefined;
    };
  }, [attempt]);
  const indoor = activeScene === 'interior_room';
  useEffect(() => setSignOpen(false), [indoor, drawer, options.blocked]);
  const button =
    'min-h-[64px] rounded-full px-5 text-lg font-black text-amber-950 shadow-sm active:translate-y-1';
  return (
    <>
      <canvas
        ref={canvas}
        onPointerDown={() => setSignOpen(false)}
        key={attempt}
        aria-label={indoor ? '三面墙小屋，可拖动家具' : '暖阳农场，拖动看四周，点地面走路'}
        className="absolute inset-0 h-full w-full touch-none cursor-grab active:cursor-grabbing"
      />
      {!indoor && !error && pct === 100 && !drawer && !options.blocked && (
        <div className="absolute left-4 top-[38%] z-10 flex items-center gap-2 text-sm font-black text-amber-950">
          <button
            type="button"
            aria-label="探索路牌"
            aria-expanded={signOpen}
            className="flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 border-[#fff7da] bg-gradient-to-b from-[#fffef6] to-[#ffdf91] shadow-[var(--cushion)] active:translate-y-1"
            onClick={() => {
              playClick();
              if (!signOpen) say('想去哪儿玩？点一点吧！');
              setSignOpen(!signOpen);
            }}
          >
            <StoryIcon name="wand" size={32} />
            去玩
          </button>
          {signOpen && (
            <div className="grid grid-cols-2 gap-2 rounded-[28px] border-2 border-[#fff7da] bg-[#ffedb9] p-2 shadow-[var(--cushion)] sm:grid-cols-4">
              {places.map(([id, icon, name]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    world.current?.visit(id);
                    setSignOpen(false);
                  }}
                  className="flex h-[72px] w-16 flex-col items-center justify-center rounded-[20px] bg-[#fffdf4] shadow-sm active:translate-y-1"
                >
                  <span aria-hidden="true" className="text-3xl">
                    {icon}
                  </span>
                  {name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {performanceLabel && !drawer && !options.blocked && (
        <span className="pointer-events-none absolute left-4 top-24 z-10 rounded-full bg-[#3E2C1C]/75 px-3 py-1 text-xs font-extrabold text-[#FFF8E7] shadow-sm">
          {performanceLabel}
        </span>
      )}
      {pct < 100 && !error && <Welcome progress={pct} />}
      {error && (
        <div
          role="status"
          className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-5 bg-amber-50 text-xl font-black text-amber-900"
        >
          <span>小木门没打开，请检查设备是否支持 WebGL 2。</span>
          <button
            className={button + ' bg-white'}
            onClick={() => {
              setError(false);
              progress(0);
              retry(attempt + 1);
            }}
          >
            再试一次
          </button>
        </div>
      )}
      {indoor && options.editing && !drawer && !options.blocked && (
        <div className="pointer-events-none absolute inset-x-0 top-28 z-20 flex justify-center">
          <div className="pointer-events-auto flex items-center gap-3 rounded-full bg-[#fffdf7] p-2 shadow-lg">
            {placed ? (
              <>
                {CATALOG_MAP.get(placed.itemId)?.canFlip &&
                  CATALOG_MAP.get(placed.itemId)?.layer !== 'wall_back' && (
                    <button
                      className={button + ' bg-sky-100'}
                      onClick={() => perform(useGameStore.getState().rotatePlacedFurniture(placed.instanceId))}
                    >
                      ↻ 顺时针旋转
                    </button>
                  )}
                <button
                  className={button + ' bg-amber-100'}
                  onClick={() => perform(useGameStore.getState().removePlacedFurniture(placed.instanceId))}
                >
                  📦 收回仓库
                </button>
              </>
            ) : (
              <span className="px-4 font-bold">👆 拖动家具，选中可顺时针旋转方向</span>
            )}
            <button
              className={button + ' bg-lime-200'}
              onClick={() => {
                playClick();
                options.setEditing(false);
                select(null);
                say('小屋布置好啦！');
              }}
            >
              ✅ 完成摆设
            </button>
          </div>
        </div>
      )}
    </>
  );
}
