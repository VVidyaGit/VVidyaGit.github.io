import { StoryIcon } from '../common/StoryIcon';
import { useState, useRef } from 'react';
import { CROP_CATALOG } from '../../data/catalogCrops';
import { KITCHEN_RECIPES } from '../../data/catalogRecipes';
import { PET_SPECIES } from '../../data/catalogPets';
import { useGameStore, type ActionResult } from '../../store/useGameStore';
import { playClick, playCoin, playCelebrate, playWater, playPetHappy } from '../../utils/sound';
import { DrawerShell } from '../common/DrawerShell';
import { HoldConfirmButton } from '../common/HoldConfirmButton';
import { say, closeRoom } from '../common/toyActions';
import { PlotIcon, usePlots, type Plot } from './GardenOverlay';
import type { CropDef } from '../../types/game';

export function GardenDrawer({ initialPlot }: { initialPlot: number }) {
  const plots = usePlots();
  const [index, select] = useState(initialPlot);
  const plot = plots.find((a) => a.plotIndex === index) ?? plots[0];
  const [seed, pick] = useState<CropDef | null>(null);
  const [bag, openBag] = useState(false);
  const [message, setMessage] = useState('');
  const inv = useGameStore((s) => s.inventory);
  const profile = useGameStore((s) => s.profile);
  const cap = useGameStore((s) => s.parentSettings.dailyFarmCoinCap);
  const earned = useGameStore((s) => s.getTodayEarnedCoins('farm_sell'));
  const pet = useGameStore((s) => s.pets.find((p) => p.isActiveCompanion));
  const store = useGameStore.getState();
  const busy = useRef(false);
  function tell(text: string) {
    say(text);
    setMessage(text);
  }
  async function act(task: () => Promise<ActionResult<unknown>>, sound = playClick) {
    if (busy.current) return;
    busy.current = true;
    try {
      const r = await task();
      if (r.ok) sound();
      tell(r.message);
      return r.ok;
    } catch {
      tell('暂时没能保存，请稍后再试。');
    } finally {
      busy.current = false;
    }
  }
  function plant(i: number, c: CropDef) {
    if (inv.seeds[c.id] <= 0) {
      pick(null);
      openBag(false);
      tell(c.name + '种子用完啦，去小铺看看吧！');
      return;
    }
    if (inv.seeds[c.id] === 1) pick(null);
    void act(() => store.plantSeed(i, c.id));
  }
  function tap(a: Plot) {
    select(a.plotIndex);
    if (!a.unlocked) tell('长按开垦，需要' + a.unlockPrice + '枚金币。');
    else if (!a.crop) {
      if (seed) plant(a.plotIndex, seed);
      else tell('点下面的种子，就能种下啦！');
    } else
      tell(
        a.isRipe ? '果子熟啦，快摘下来吧！' : a.crop.name + '还要' + a.remainingMinutes + '分钟就成熟啦。',
      );
  }
  const hint = () => tell('按住不松手，就能确认啦！');
  return (
    <DrawerShell
      section="garden"
      title="我的小菜地"
      subtitle="种下小种子，长出大果实"
      headerExtra={
        <strong>
          <StoryIcon name="coin" size={26} /> {profile.coins} <StoryIcon name="water" size={26} />{' '}
          {profile.waterDrops}
        </strong>
      }
      onClose={closeRoom}
    >
      <div className="toy-room" style={{ gridTemplateColumns: '49% 1fr' }}>
        <div className="flex min-w-0 flex-col gap-3 overflow-auto px-1 pb-2">
          <button
            className="toy-card shrink-0 !flex-row gap-3 text-lg"
            onClick={() => {
              pick(null);
              openBag(false);
              tell('点空地，选一颗种子吧！');
            }}
          >
            💧 {profile.waterDrops}　
            {seed ? seed.icon + seed.name + ' × ' + inv.seeds[seed.id] + '　✕ 取消' : '🌱 点空地选种子'}
          </button>
          <div className="garden-grid field-board min-h-[310px] flex-1">
            {plots.map((a) => (
              <button
                className="field-cell"
                key={a.plotIndex}
                aria-pressed={plot === a}
                aria-label={'地块' + (a.plotIndex + 1) + a.label}
                onClick={() => tap(a)}
              >
                <PlotIcon plot={a} />
                <small>
                  {!a.unlocked
                    ? '🪙 ' + a.unlockPrice
                    : a.isRipe
                      ? '摘果子'
                      : a.crop
                        ? a.remainingMinutes + ' 分钟'
                        : '播种'}
                </small>
              </button>
            ))}
          </div>
          {!plot.unlocked ? (
            <HoldConfirmButton
              key={index}
              className="shrink-0"
              onShortTap={hint}
              onConfirm={() => act(() => store.unlockGardenPlot(plot.plotIndex), playCoin)}
            >
              🔓 长按开垦 🪙 {plot.unlockPrice}
            </HoldConfirmButton>
          ) : !plot.crop ? (
            <div className="toy-row shrink-0">
              {CROP_CATALOG.map((c) => (
                <button
                  key={c.id}
                  aria-label={'播种' + c.name}
                  className="toy-card"
                  onClick={() => {
                    pick(c);
                    plant(plot.plotIndex, c);
                  }}
                >
                  <b>{c.icon}</b>× {inv.seeds[c.id]}
                </button>
              ))}
            </div>
          ) : plot.isRipe ? (
            <button
              className="toy-card shrink-0 !bg-amber-200 text-2xl"
              onClick={() => act(() => store.harvestPlot(plot.plotIndex), playCelebrate)}
            >
              🧺 摘果子！
            </button>
          ) : (
            <button
              className="toy-card shrink-0 !bg-sky-100 text-lg"
              onClick={() => act(() => store.waterPlot(plot.plotIndex), playWater)}
            >
              💧 浇水加速（减 {plot.crop.waterSkipMinutes} 分钟）
              <small>
                还要 {plot.remainingMinutes} 分钟 · {Math.floor(plot.progress * 100)}%
              </small>
            </button>
          )}
        </div>
        <div className="toy-shelf">
          <div className="toy-row">
            {['🌱 种子小铺', '🧺 农产品背包'].map((text, i) => (
              <button
                key={text}
                className="toy-card text-lg"
                aria-pressed={bag === !!i}
                onClick={() => {
                  openBag(!!i);
                  tell(text);
                }}
              >
                {text}
              </button>
            ))}
          </div>
          <div className="my-2 rounded-xl bg-amber-100 p-3" role="status">
            {message || '第 ' + (plot.plotIndex + 1) + ' 块地 · ' + plot.label}
          </div>
          {bag && (
            <div>
              🐻 今日换币 {earned} / {cap}
              <progress className="w-full accent-orange-400" max={cap || 1} value={earned} />
            </div>
          )}
          {CROP_CATALOG.map((c) => {
            const fav = PET_SPECIES.filter((d) => d.favoriteCropId === c.id);
            const count = inv.harvestedCrops[c.id];
            return (
              <div key={c.id} className="seed-card">
                {bag ? (
                  <>
                    <p className="mb-3 text-lg">
                      {c.icon} {c.name} × {count}　
                      {pet && fav.some((d) => d.id === pet.speciesId) && '💖 亲密翻倍'}
                    </p>
                    {count > 0 && (
                      <div className="toy-row">
                        <button
                          className="toy-card"
                          onClick={() =>
                            pet
                              ? act(() => store.feedPetWithCrop(pet.speciesId, c.id), playPetHappy)
                              : tell('先去选择随行伙伴吧！')
                          }
                        >
                          🐾 喂随行宠物<small>{pet?.nickname}</small>
                        </button>
                        <HoldConfirmButton
                          size="sm"
                          className="!min-h-[72px]"
                          onShortTap={hint}
                          onConfirm={() =>
                            earned >= cap
                              ? tell('明天再来卖，先喂小宠物吧！')
                              : act(() => store.sellHarvestedCrop(c.id), playCoin)
                          }
                        >
                          🐻 长按卖给小熊 🪙 {Math.min(c.sellPrice, Math.max(0, cap - earned))}
                        </HoldConfirmButton>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex items-center gap-3">
                    <button
                      className="toy-card flex-1"
                      aria-pressed={seed === c}
                      onClick={() => {
                        if (!inv.seeds[c.id]) return tell('长按买一颗' + c.name + '种子吧！');
                        pick(c);
                        tell('选好' + c.name + '啦，点一块空地播种吧！');
                      }}
                    >
                      <span className="text-lg">
                        {c.icon} {c.name} × {inv.seeds[c.id]}
                      </span>
                      <small>
                        {c.growMinutes} 分钟 · 卖 🪙 {c.sellPrice}
                      </small>
                      {fav.length > 0 && <small>{fav.map((d) => d.icon)} 最爱</small>}
                    </button>
                    <HoldConfirmButton
                      size="sm"
                      className="!min-h-[72px]"
                      onShortTap={() => tell(c.voiceText + '长按买一颗种子。')}
                      onConfirm={async () => {
                        if (await act(() => store.buySeed(c.id), playCoin)) pick(c);
                      }}
                    >
                      长按买 1 颗 🪙 {c.seedPrice}
                    </HoldConfirmButton>
                  </div>
                )}
              </div>
            );
          })}
          {bag && (() => {
            const dishes = KITCHEN_RECIPES.filter((r) => (inv.cookedDishes?.[r.id] ?? 0) > 0);
            if (!dishes.length) return null;
            return (
              <div className="seed-card !border-rose-200 !bg-rose-50/70">
                <p className="mb-2 text-lg font-black text-rose-800">🍳 小厨房做好的美食</p>
                <div className="space-y-2">
                  {dishes.map((dish) => (
                    <div
                      key={dish.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-white px-3 py-2"
                    >
                      <span className="text-base font-extrabold">
                        {dish.icon} {dish.name} × {inv.cookedDishes?.[dish.id] ?? 0}
                      </span>
                      <button
                        className="toy-card !min-h-[52px] !flex-row px-3 text-sm"
                        onClick={() =>
                          pet
                            ? act(() => store.serveDish(dish.id, 'pet', pet.speciesId), playPetHappy)
                            : tell('先去选择随行伙伴吧！')
                        }
                      >
                        🐾 喂{pet?.nickname ?? '小宠物'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </DrawerShell>
  );
}
