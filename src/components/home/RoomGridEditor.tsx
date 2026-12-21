import { useState, useRef, type PointerEvent } from 'react';
import { INTERIOR_ANCHORS } from '../../data/assetManifest';
import { FURNITURE_CATALOG, FURNITURE_SETS } from '../../data/catalogFurniture';
import { ROOM_GRID_COLS, ROOM_GRID_ROWS, type PlacedFurniture } from '../../types/game';
import { evaluateRoomSets, getFurnitureZIndex, hasGridCollision } from '../../utils/roomCollision';
import { playClick, playErrorSoft } from '../../utils/sound';
import { useGameStore } from '../../store/useGameStore';
import { say } from '../common/toyActions';
import { FurnitureSprite } from './FurnitureSprite';
import './room.css';

const catalog = new Map(FURNITURE_CATALOG.map((i) => [i.id, i]));
const cols = ROOM_GRID_COLS;
interface Drag {
  placed: PlacedFurniture;
  pointer: number;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
}
interface Target {
  x: number;
  y: number;
  blocked: boolean;
}

export function RoomGridEditor({
  editing,
  onEdit,
}: {
  editing: boolean;
  onEdit: (on: boolean) => void;
}) {
  const layout = useGameStore((s) => s.roomLayout);
  const drawer = useGameStore((s) => s.activeDrawer);
  const celebrating = useGameStore((s) => s.celebrationQueue.length > 0);
  const store = useGameStore.getState();
  const [selected, select] = useState('');
  const [target, preview] = useState<Target | null>(null);
  const [bounce, reject] = useState('');
  const drag = useRef<Drag | null>(null);
  const active = layout.find((i) => i.instanceId === selected);
  const grid = editing || drawer === 'furniture';
  function choose(placed: PlacedFurniture) {
    onEdit(true);
    select(placed.instanceId);
    say(catalog.get(placed.itemId)?.name + '，拖动它试试看！');
  }
  function start(e: PointerEvent<HTMLButtonElement>, placed: PlacedFurniture) {
    if (e.button !== 0 || drag.current || !e.isPrimary) return;
    const area = e.currentTarget.parentElement!.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      placed,
      pointer: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dx: area.width / cols,
      dy: area.height / (placed.layer === 'wall_back' ? 1 : ROOM_GRID_ROWS),
    };
    choose(placed);
  }
  function locate(e: PointerEvent, d: Drag) {
    const { placed, dx, dy, startX, startY } = d;
    const x = placed.x + Math.round((e.clientX - startX) / dx);
    const y = placed.y + Math.round((e.clientY - startY) / dy);
    const item = catalog.get(placed.itemId)!;
    return {
      x,
      y,
      blocked: hasGridCollision({ instanceId: placed.instanceId, item, x, y }, layout, catalog),
    };
  }
  function move(e: PointerEvent) {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    const next = locate(e, d);
    if (target?.x !== next.x || target.y !== next.y) preview(next);
  }
  function cancel(e: PointerEvent) {
    if (drag.current?.pointer !== e.pointerId) return;
    drag.current = null;
    preview(null);
  }
  async function finish(e: PointerEvent) {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    const { x, y, blocked } = locate(e, d);
    cancel(e);
    const a = d.placed;
    if (x === a.x && y === a.y) return;
    if (blocked || !(await store.movePlacedFurniture(a.instanceId, x, y)).ok) {
      reject(a.instanceId);
      playErrorSoft();
      say('这里放不下，试试旁边吧！');
    } else {
      playClick();
      say('摆好啦！');
    }
  }
  return (
    <div className={'absolute inset-0 pointer-events-none ' + (grid ? 'z-[25]' : 'z-[15]')}>
      {grid && (
        <div
          className="absolute inset-0 pointer-events-auto"
          onClick={() => {
            select('');
            onEdit(false);
          }}
        />
      )}
      {[true, false].map((wall) => {
        const b = wall ? INTERIOR_ANCHORS.backWallBounds : INTERIOR_ANCHORS.floorGridBounds;
        const rows = wall ? 1 : ROOM_GRID_ROWS;
        const pos = (x: number, y: number) => ({
          left: (x / cols) * 100 + '%',
          top: (y / rows) * 100 + '%',
        });
        return (
          <div
            key={String(wall)}
            className={'absolute ' + (grid ? 'room-lines' : '')}
            style={{
              left: b.leftPct + '%',
              top: b.topPct + '%',
              width: b.widthPct + '%',
              height: b.heightPct + '%',
              backgroundSize: 100 / cols + '% ' + 100 / rows + '%',
            }}
          >
            {layout
              .filter((a) => (a.layer === 'wall_back') === wall)
              .map((a) => {
                const item = catalog.get(a.itemId);
                if (!item) return null;
                const picked = a === active && grid;
                const ghost = picked ? target : null;
                const point = ghost || a;
                const width = (item.gridW / cols) * 100 + '%',
                  height = (item.gridH / rows) * 100 + '%';
                return (
                  <button
                    key={a.instanceId}
                    aria-label={item.name}
                    aria-pressed={picked}
                    className={'room-piece ' + (bounce === a.instanceId ? 'room-reject' : '')}
                    onAnimationEnd={() => reject('')}
                    style={{
                      ...pos(point.x, point.y),
                      width,
                      height,
                      zIndex: picked ? 150 : getFurnitureZIndex(a, item),
                    }}
                    onPointerDown={(e) => start(e, a)}
                    onPointerMove={move}
                    onPointerUp={finish}
                    onPointerCancel={cancel}
                    onLostPointerCapture={cancel}
                    onContextMenu={(e) => e.preventDefault()}
                    onClick={(e) => {
                      if (e.detail === 0) choose(a);
                    }}
                  >
                    <span
                      className="absolute bottom-0 left-0 w-full pointer-events-none"
                      style={{
                        height: wall
                          ? '100%'
                          : a.layer === 'rug'
                            ? '100%'
                            : item.gridH === 1
                              ? '165%'
                              : '125%',
                        bottom: wall ? '34%' : 0,
                        opacity: ghost?.blocked ? 0.64 : 1,
                      }}
                    >
                      <FurnitureSprite item={item} flipped={a.flipped} />
                    </span>
                    {picked && (
                      <span
                        className="absolute inset-0 rounded-xl border-4"
                        style={{
                          borderColor: ghost ? (ghost.blocked ? '#ef5858' : '#3eaf77') : '#ffe38a',
                          background: ghost
                            ? ghost.blocked
                              ? '#ff555566'
                              : '#59ed9966'
                            : 'transparent',
                        }}
                      />
                    )}
                  </button>
                );
              })}
            {grid && active && !target && (active.layer === 'wall_back') === wall && (
              <div
                className="absolute z-[160] flex gap-3 pointer-events-auto"
                style={{
                  ...pos(active.x + catalog.get(active.itemId)!.gridW / 2, active.y),
                  transform: wall ? 'translate(-50%,-100%)' : 'translate(-50%,calc(-100% - 36px))',
                }}
              >
                {catalog.get(active.itemId)?.canFlip && (
                  <button
                    className="room-action"
                    aria-label="翻转"
                    onClick={async () => {
                      const r = await store.flipPlacedFurniture(selected);
                      playClick();
                      say(r.message);
                    }}
                  >
                    🔄
                  </button>
                )}
                <button
                  className="room-action"
                  aria-label="收回仓库"
                  onClick={async () => {
                    const r = await store.removePlacedFurniture(selected);
                    select('');
                    playClick();
                    say(r.message);
                  }}
                >
                  📦
                </button>
              </div>
            )}
          </div>
        );
      })}
      {editing && !drawer && (
        <div className="absolute top-[18%] right-[3%] flex flex-col gap-3 pointer-events-auto z-[170]">
          <button
            className="toy-card px-4"
            onClick={() => {
              select('');
              onEdit(false);
              say('小屋布置好啦！');
            }}
          >
            ✅ 完成
          </button>
          {layout.length > 0 && (
            <button
              className="toy-card"
              onClick={() =>
                choose(layout[(layout.findIndex((a) => a.instanceId === selected) + 1) % layout.length])
              }
            >
              👉 下一件
            </button>
          )}
        </div>
      )}
      {!grid &&
        !drawer &&
        !celebrating &&
        evaluateRoomSets(layout, FURNITURE_SETS).map(({ activeEffectKeys }, i) =>
          Array.from({ length: activeEffectKeys.length * 2 }, (_, j) => (
            <span
              key={i + '-' + j}
              className="room-spark"
              style={{
                left: 22 + ((i * 17 + j * 29) % 58) + '%',
                top: 27 + ((i * 11 + j * 17) % 48) + '%',
                color: ['#fff4a5', '#ffb5cc', '#c8eeff'][i],
                animationDelay: -j * 0.7 + 's',
              }}
            >
              ✦
            </span>
          )),
        )}
    </div>
  );
}
