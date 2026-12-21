import { useEffect, useState } from 'react';
import { EXTERIOR_ANCHORS } from '../../data/assetManifest';
import { CROP_CATALOG } from '../../data/catalogCrops';
import { useGameStore } from '../../store/useGameStore';
import { computePlotGrowth } from '../../utils/gardenLogic';
import { playClick, playCoin } from '../../utils/sound';
import { say } from '../common/toyActions';
import './garden.css';

export function usePlots() {
  const plots = useGameStore((s) => s.gardenPlots);
  const [, refresh] = useState(0);
  useEffect(() => {
    const tick = () => refresh(Date.now());
    const timer = setInterval(tick, 15000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  const now = Date.now();
  return plots.map((plot) => {
    const crop = CROP_CATALOG.find((c) => c.id === plot.cropId);
    const growth = computePlotGrowth(plot, crop, now);
    const label = !plot.unlocked
      ? '开垦'
      : !crop
        ? '空地'
        : crop.name + (growth.isRipe ? '成熟' : '成长中');
    return { ...plot, ...growth, crop, label };
  });
}
export type Plot = ReturnType<typeof usePlots>[number];
export function PlotIcon({ plot }: { plot: Plot }) {
  return (
    <>
      <span className={plot.isRipe ? 'ripe-fruit' : ''}>
        {!plot.unlocked ? '🔒' : plot.crop ? plot.crop.stageIcons[plot.stage] : '＋🌱'}
      </span>
      {plot.crop && !plot.isRipe && (
        <span className="h-2 w-2/3 overflow-hidden rounded-full bg-amber-950/60">
          <span
            className="block h-full rounded-full bg-lime-300"
            style={{ width: plot.progress * 100 + '%' }}
          />
        </span>
      )}
    </>
  );
}
// 实景栅栏内各块泥土的中心，坐标相对 gardenBedZone，按从远到近的顺序。
const centres = [
  [48, 23],
  [69, 29],
  [90, 36],
  [26, 42],
  [47, 49],
  [69, 57],
  [6, 62],
  [28, 72],
  [51, 82],
];
export function GardenOverlay({ onOpen }: { onOpen: (index: number) => void }) {
  const plots = usePlots();
  const b = EXTERIOR_ANCHORS.gardenBedZone;
  return (
    <div
      className="absolute z-10"
      style={{
        left: b.leftPct + '%',
        top: b.topPct + '%',
        width: b.widthPct + '%',
        height: b.heightPct + '%',
      }}
    >
      {plots.map((plot) => (
        <button
          className="field-cell absolute -translate-x-1/2 -translate-y-1/2 !text-xl"
          style={{ left: centres[plot.plotIndex][0] + '%', top: centres[plot.plotIndex][1] + '%' }}
          key={plot.plotIndex}
          aria-label={'菜地' + (plot.plotIndex + 1) + plot.label}
          onClick={async () => {
            if (plot.isRipe) {
              const r = await useGameStore.getState().harvestPlot(plot.plotIndex);
              if (r.ok) playCoin();
              say(r.ok ? '大丰收啦！' + r.message : r.message);
            } else {
              playClick();
              onOpen(plot.plotIndex);
              say(
                !plot.unlocked
                  ? '长按小金锁，开垦这块地吧！'
                  : plot.crop
                    ? '给' + plot.crop.name + '浇点水吧！'
                    : '选一颗种子吧！',
              );
            }
          }}
        >
          <PlotIcon plot={plot} />
        </button>
      ))}
    </div>
  );
}
