import { StoryIcon } from '../common/StoryIcon';
import { useState } from 'react';
import { PET_CARE_SHOP, PET_SKINS, PET_SPECIES } from '../../data/catalogPets';
import { CROP_CATALOG } from '../../data/catalogCrops';
import { KITCHEN_RECIPES } from '../../data/catalogRecipes';
import { useGameStore } from '../../store/useGameStore';
import { DrawerShell } from '../common/DrawerShell';
import { HoldConfirmButton } from '../common/HoldConfirmButton';
import { closeRoom, useToyActions } from '../common/toyActions';
import { PetSprite } from './PetSprite';

function Meter({
  name,
  value,
  max = 100,
  color,
}: {
  name: string;
  value: number;
  max?: number;
  color: string;
}) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="w-32">{name}</span>
      <div className="flex-1 rounded-full bg-white p-1">
        <div className="h-3 rounded-full" style={{ width: (value / max) * 100 + '%', background: color }} />
      </div>
      {value}
    </div>
  );
}
export function PetCareDrawer() {
  const pets = useGameStore((s) => s.pets);
  const coins = useGameStore((s) => s.profile.coins);
  const inv = useGameStore((s) => s.inventory);
  const store = useGameStore.getState();
  const [id, select] = useState(() => pets.find((p) => p.isActiveCompanion)?.speciesId ?? 'orange_cat');
  const [tab, setTab] = useState(0);
  const [trial, setTrial] = useState<string | null>(null);
  const pet = pets.find((p) => p.speciesId === id);
  const def = PET_SPECIES.find((p) => p.id === id)!;
  const skin = PET_SKINS.find((s) => s.id === trial);
  const { message, tell, perform, reaction } = useToyActions();
  const crops = CROP_CATALOG.filter((c) => inv.harvestedCrops[c.id] > 0);
  const cookedDishes = KITCHEN_RECIPES.filter((r) => (inv.cookedDishes?.[r.id] ?? 0) > 0);
  const hint = () => tell('按住不松手，就可以确认啦！');
  const shop = (
    <>
      <h3>🛍️ 护理小铺</h3>
      <div className="toy-row">
        {PET_CARE_SHOP.map((item) => (
          <HoldConfirmButton
            key={item.id}
            size="sm"
            className="!min-h-[76px]"
            onShortTap={() => tell(item.voiceText + '长按购买哦！')}
            onConfirm={() => perform(store.buyPetCareItem(item.id))}
          >
            <span>
              {item.icon} {item.name}
              <br />
              长按买 · 🪙 {item.price}
            </span>
          </HoldConfirmButton>
        ))}
      </div>
    </>
  );
  return (
    <DrawerShell
      section="pets"
      title="萌宠乐园"
      subtitle="轻轻点一下，摸摸小伙伴"
      headerExtra={
        <strong>
          <StoryIcon name="coin" size={26} /> {coins}
        </strong>
      }
      onClose={closeRoom}
    >
      <div className="toy-room">
        <div className="toy-mirror">
          <strong className="text-xl">{pet?.nickname || def.name}</strong>
          <button
            className="min-h-[140px] w-full flex-1 basis-0"
            aria-label={'摸摸' + def.name}
            onClick={() => (pet ? perform(store.petTouchInteract(id), 'happy') : tell(def.voiceText))}
          >
            <PetSprite
              key={id}
              speciesId={id}
              reaction={reaction}
              hunger={pet?.hunger}
              cleanliness={pet?.cleanliness}
              equippedSkinId={trial || pet?.equippedSkinId}
            />
          </button>
          {pet ? (
            <>
              <div className="w-full space-y-1">
                <Meter name="🍖 饱食度" value={pet.hunger} color="#f5a447" />
                <Meter name="🫧 清洁度" value={pet.cleanliness} color="#63bfdf" />
                <Meter
                  name={'💖 亲密度 Lv.' + pet.intimacyLevel}
                  value={pet.intimacy}
                  max={1000}
                  color="#ed8295"
                />
              </div>
              <button
                className="toy-card w-full"
                aria-pressed={pet.isActiveCompanion}
                onClick={() => perform(store.setActiveCompanion(id), 'happy', pet.nickname + '陪你一起玩！')}
              >
                {pet.isActiveCompanion ? '⭐ 今日随行伙伴' : '⭐ 设为今日随行伙伴'}
              </button>
            </>
          ) : (
            <HoldConfirmButton
              key={id}
              onShortTap={hint}
              onConfirm={() => perform(store.adoptPet(id), 'happy')}
            >
              💗 长按领养 🪙 {def.adoptPrice}
            </HoldConfirmButton>
          )}
          <div className="toy-row w-full shrink-0">
            {PET_SPECIES.map((d) => {
              const owned = pets.find((p) => p.speciesId === d.id);
              return (
                <button
                  key={d.id}
                  className="toy-card"
                  aria-label={d.name}
                  aria-pressed={d.id === id}
                  onClick={() => {
                    select(d.id);
                    setTrial(null);
                    tell(d.voiceText);
                  }}
                >
                  <img
                    src={`/assets/pets/${d.id}.png`}
                    alt={d.name}
                    draggable={false}
                    className="h-11 w-11 select-none object-contain"
                  />
                  <small>
                    {owned ? (owned.isActiveCompanion ? '⭐ 随行' : '已领养') : '🔒🪙' + d.adoptPrice}
                  </small>
                </button>
              );
            })}
          </div>
        </div>
        <div className="toy-shelf" key={id}>
          <div className="toy-row">
            {['🍖 喂食与洗澡', '🎀 皮肤衣橱', '🛍️ 护理小铺'].map((label, i) => (
              <button
                className="toy-card"
                key={label}
                aria-pressed={tab === i}
                onClick={() => {
                  setTab(i);
                  setTrial(null);
                  tell(label.slice(3));
                }}
              >
                <span className="text-lg">{label}</span>
              </button>
            ))}
          </div>
          <div className="my-3 rounded-2xl bg-amber-100 p-3" role="status">
            {message || '💗 ' + def.voiceText}
          </div>
          {tab === 2 ? (
            <>
              {shop}
              <h3>🎒 我的背包</h3>
              <p>
                🍪 小饼干 × {inv.petSnacks}　🫧 沐浴露 × {inv.soapBubbles}
              </p>
              {cookedDishes.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {cookedDishes.map((dish) => (
                    <span
                      key={dish.id}
                      className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-sm font-extrabold text-rose-700"
                    >
                      {dish.icon} {dish.name} × {inv.cookedDishes?.[dish.id] ?? 0}
                    </span>
                  ))}
                </div>
              )}
            </>
          ) : !pet ? (
            <div className="toy-card">💗 长按领养，就能照顾{def.name}啦！</div>
          ) : tab === 0 ? (
            <>
              <div className="toy-row">
                <button className="toy-card" onClick={() => perform(store.feedPetWithSnack(id), 'eat')}>
                  <b>🍪</b>喂饼干 × {inv.petSnacks}
                </button>
                <button className="toy-card" onClick={() => perform(store.bathPet(id), 'bath')}>
                  <b>🫧</b>洗泡泡澡 × {inv.soapBubbles}
                </button>
              </div>
              {cookedDishes.length > 0 && (
                <>
                  <h3>🍳 小厨房美食</h3>
                  <div className="toy-grid">
                    {cookedDishes.map((dish) => (
                      <button
                        key={dish.id}
                        className="toy-card"
                        onClick={() => perform(store.serveDish(dish.id, 'pet', id), 'eat')}
                      >
                        <b>{dish.icon}</b>
                        {dish.name} × {inv.cookedDishes?.[dish.id] ?? 0}
                        {dish.cropId && def.favoriteCropId === dish.cropId && <small>💖 最爱加倍</small>}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <h3>🧺 农场果蔬</h3>
              {crops.length ? (
                <div className="toy-grid">
                  {crops.map((c) => (
                    <button
                      key={c.id}
                      className="toy-card"
                      onClick={() => perform(store.feedPetWithCrop(id, c.id), 'eat')}
                    >
                      <b>{c.icon}</b>
                      {c.name} × {inv.harvestedCrops[c.id]}
                      {def.favoriteCropId === c.id && <small>💖 亲密翻倍</small>}
                    </button>
                  ))}
                </div>
              ) : (
                <p>去菜地收获果蔬，就能带来分享啦！</p>
              )}
              {shop}
            </>
          ) : (
            <>
              {skin && (
                <div className="flex items-center gap-3">
                  <HoldConfirmButton
                    key={skin.id}
                    size="sm"
                    className="!min-h-[72px]"
                    onShortTap={hint}
                    onConfirm={async () => {
                      if (await perform(store.buyPetSkin(skin.id))) {
                        setTrial((old) => (old === skin.id ? null : old));
                        await perform(store.equipPetSkin(id, skin.id), 'happy', skin.voiceText);
                      }
                    }}
                  >
                    🛍️ 长按买下并穿戴 🪙 {skin.price}
                  </HoldConfirmButton>
                  <button
                    className="toy-card"
                    onClick={() => {
                      setTrial(null);
                      tell('恢复原来的装扮啦！');
                    }}
                  >
                    ↩️ 恢复
                  </button>
                </div>
              )}
              <div className="toy-grid">
                <button
                  className="toy-card"
                  onClick={() => {
                    setTrial(null);
                    void perform(store.equipPetSkin(id, null));
                  }}
                >
                  <b>🚫</b>摘下
                </button>
                {PET_SKINS.filter((s) => s.speciesId === 'all' || s.speciesId === id).map((s) => {
                  const owned = inv.petSkinIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      className="toy-card"
                      aria-pressed={(trial || pet.equippedSkinId) === s.id}
                      onClick={() => {
                        if (owned) {
                          setTrial(null);
                          void perform(store.equipPetSkin(id, s.id), 'happy', s.voiceText);
                        } else {
                          setTrial(s.id);
                          tell('试穿' + s.name + '，需要' + s.price + '枚金币。');
                        }
                      }}
                    >
                      <b>{s.icon}</b>
                      {s.name}
                      <small>
                        {pet.equippedSkinId === s.id ? '✨ 穿着' : owned ? '✅ 已拥有' : '🔒 🪙 ' + s.price}
                      </small>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </DrawerShell>
  );
}
