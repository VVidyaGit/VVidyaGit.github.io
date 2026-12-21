import { useState } from 'react';
import type { FurnitureInteractionKind } from '../../types/game';
import { FURNITURE_CATALOG, FURNITURE_SETS } from '../../data/catalogFurniture';
import { useGameStore } from '../../store/useGameStore';
import { evaluateRoomSets } from '../../utils/roomCollision';
import { HoldConfirmButton } from '../common/HoldConfirmButton';
import { say, useToyActions } from '../common/toyActions';
import { FurnitureSprite } from './FurnitureSprite';

const INTERACT_LABEL: Partial<Record<FurnitureInteractionKind, string>> = {
  sleep: '点一下睡觉',
  sit: '点一下坐下',
  cook: '点一下做饭',
  fridge: '点一下开冰箱',
  dine: '点一下开吃',
  vanity: '照镜子换装',
  rock: '骑木马摇摆',
  music: '弹小钢琴',
  plant: '点一下浇花',
  clock: '互动认时间',
  bookshelf: '绘本百科角',
  easel: '小小画板',
};

const SET_EMOJI: Record<string, string> = {
  sweet_bedroom: '🛏️',
  sweet_kitchen: '🍳',
  sweet_living: '🛋️',
  sweet_study: '📚',
};

export function FurnitureDrawer({ onEdit }: { onEdit: () => void }) {
  const [tab, setTab] = useState(0);
  const [theme, setTheme] = useState('');
  const layout = useGameStore((s) => s.roomLayout);
  const inventory = useGameStore((s) => s.inventory);
  const coins = useGameStore((s) => s.profile.coins);
  const store = useGameStore.getState();
  const { perform, message, tell } = useToyActions();
  const left = (id: string) =>
    (inventory.furnitureOwned[id] || 0) - layout.filter((a) => a.itemId === id).length;
  const items = FURNITURE_CATALOG.filter((i) => (tab === 0 ? left(i.id) > 0 : !theme || theme === i.setId));
  function edit() {
    store.setActiveScene('interior_room');
    store.setActiveDrawer(null);
    onEdit();
  }
  return (
    <section
      role="dialog"
      aria-label="小屋装扮"
      data-section="furniture"
      className="room-shelf absolute inset-x-0 bottom-0 z-40 flex h-[42%] min-h-[275px] flex-col rounded-t-[32px] border-t-4 border-amber-200 bg-[#FFFDF7]/95 p-3 font-bold text-amber-950 shadow-xl"
    >
      <div className="flex shrink-0 gap-3 overflow-x-auto pb-1">
        {['📦 我的仓库', '🛍️ 甜心家具店', '✨ 生活角奖励'].map((label, i) => (
          <button
            className="toy-card flex-1 whitespace-nowrap"
            key={i}
            aria-pressed={tab === i}
            onClick={() => {
              setTab(i);
              tell(label);
            }}
          >
            {label}
          </button>
        ))}
        <button
          className="toy-card px-3 whitespace-nowrap"
          onClick={() => {
            edit();
            say('拖动家具，摆到喜欢的位置吧！');
          }}
        >
          🏠 收起去拖动
        </button>
        <HoldConfirmButton
          size="sm"
          className="!min-h-[72px] whitespace-nowrap"
          durationMs={1200}
          onShortTap={() => tell('按住久一点，把家具都收进仓库。')}
          onConfirm={() => perform(store.clearRoomToInventory(), 'idle', '家具全部收好啦！')}
        >
          📦 长按收纳全屋
        </HoldConfirmButton>
        <button
          className="toy-card text-xl"
          aria-label="收起家居"
          onClick={() => {
            store.setActiveDrawer(null);
            say('收好啦！');
          }}
        >
          ✕
        </button>
      </div>
      <div className="flex items-center gap-4 py-1">
        <strong>🪙 {coins}</strong>
        <span role="status" className="truncate">
          {message || '摆好家具后退出编辑，点一下小灶台、沙发或床就能过家家哦！'}
        </span>
      </div>
      <div className="flex min-h-0 flex-1 gap-3 overflow-auto pb-1">
        {tab === 1 && (
          <div className="grid shrink-0 grid-cols-2 gap-2 min-h-[156px] self-start">
            {[{ id: '', name: '🌈 全部' }, ...FURNITURE_SETS].map((s) => (
              <button
                key={s.id}
                className="toy-card px-2 text-sm"
                aria-pressed={theme === s.id}
                onClick={() => {
                  setTheme(s.id);
                  tell(s.name);
                }}
              >
                {s.id ? (SET_EMOJI[s.id] ?? '🎀') : ''}
                {s.name}
              </button>
            ))}
          </div>
        )}
        {tab === 2
          ? evaluateRoomSets(layout, FURNITURE_SETS).map(
              ({ setDef: s, placedUniqueCount: n, totalCount }) => (
                <div
                  key={s.id}
                  className="min-w-[245px] flex-1 rounded-2xl border-2 border-orange-200 bg-orange-50 p-3"
                >
                  <button
                    className="flex min-h-[64px] w-full items-center gap-3 text-lg"
                    onClick={() => say(s.voiceText + '已经摆好' + n + '件。')}
                  >
                    🔊 {s.name} {n}/{totalCount}
                  </button>
                  <progress className="w-full accent-orange-400" value={n} max={totalCount} />
                  {s.milestones.map((m) => (
                    <p key={m.effectKey}>
                      {n >= m.requiredCount ? '✨' : '🔒'} {m.requiredCount} 件 · 🪙 +{m.bonusCoins}{' '}
                      {inventory.claimedRoomSetBonuses.includes(s.id + '_' + m.requiredCount)
                        ? '已领取'
                        : '待领取'}
                    </p>
                  ))}
                </div>
              ),
            )
          : items.map((item) =>
              tab === 0 ? (
                <button
                  className="toy-card w-44 shrink-0"
                  key={item.id}
                  onClick={async () => {
                    const result = await store.placeFurnitureFromInventory(item.id);
                    if (result.ok) edit();
                    tell(result.message);
                  }}
                >
                  <span className="h-20 w-32">
                    <FurnitureSprite item={item} />
                  </span>
                  {item.name} × {left(item.id)}
                  <small>🏡 摆进小屋</small>
                </button>
              ) : (
                <div className="flex min-w-[185px] flex-col gap-3 min-h-[156px] self-start" key={item.id}>
                  <button
                    className="flex min-h-[72px] items-center rounded-2xl bg-orange-50"
                    onClick={() => tell(item.voiceText + '需要' + item.price + '枚金币。')}
                  >
                    <span className="h-[70px] w-[70px] shrink-0">
                      <FurnitureSprite item={item} />
                    </span>
                    <span className="pr-2 text-left text-sm">
                      🔊 {item.name}
                      <br />
                      <span className="text-xs text-rose-500">
                        {item.interactionKind && INTERACT_LABEL[item.interactionKind]
                          ? `✨ ${INTERACT_LABEL[item.interactionKind]}`
                          : `${item.gridW}×${item.gridH} · ${{ floor: '地面', rug: '地毯', wall_back: '墙面' }[item.layer]}`}
                      </span>
                    </span>
                  </button>
                  <HoldConfirmButton
                    className="!min-h-[72px] shrink-0"
                    size="sm"
                    onShortTap={() => tell('长按购买' + item.name)}
                    onConfirm={() => perform(store.buyFurniture(item.id))}
                  >
                    🛍️ 长按买 🪙 {item.price}
                  </HoldConfirmButton>
                </div>
              ),
            )}
        {tab === 0 && !items.length && (
          <button
            className="toy-card w-full"
            onClick={() => {
              setTab(1);
              tell('去家具商店看看吧！');
            }}
          >
            <b>🛍️</b>仓库空空，去挑新家具
          </button>
        )}
      </div>
    </section>
  );
}
