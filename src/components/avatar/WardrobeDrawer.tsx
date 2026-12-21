/**
 * 暖阳童话庄园 · 盲盒手办级小女孩试衣间抽屉
 * - 3 个超大儿童友好分类：👗 15 套盲盒造型 / 🎀 头饰 / 🪄 配饰；
 * - 每张造型卡片直接展示真实 3D 盲盒透明缩略图，4~6 岁不识字也能一眼挑中最喜欢的裙子；
 * - 支持未解锁造型免费大图试穿，喜欢就长按 0.8s 确认金币解锁。
 */
import { StoryIcon } from '../common/StoryIcon';
import { useState } from 'react';
import { AVATAR_CATALOG } from '../../data/catalogAvatar';
import type { AvatarItem, AvatarSlot, EquippedAvatar } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { playClick } from '../../utils/sound';
import { DrawerShell } from '../common/DrawerShell';
import { HoldConfirmButton } from '../common/HoldConfirmButton';
import { closeRoom, useToyActions } from '../common/toyActions';
import { PaperDollRenderer } from './PaperDollRenderer';

const tabs: [AvatarSlot, 'avatar' | 'ribbon' | 'wand', string][] = [
  ['dress', 'avatar', '盲盒造型'],
  ['headwear', 'ribbon', '头饰'],
  ['accessory', 'wand', '魔法配饰'],
];

function buildPreview(equipped: EquippedAvatar, item: AvatarItem | null): EquippedAvatar {
  if (!item) return equipped;
  const next: EquippedAvatar = { ...equipped, [item.slot]: item.id };
  if (item.slot === 'dress') {
    next.top = null;
    next.bottom = null;
  }
  return next;
}

export function WardrobeDrawer() {
  const [slot, setSlot] = useState<AvatarSlot>('dress');
  const [trial, setTrial] = useState<AvatarItem | null>(null);
  const equipped = useGameStore((s) => s.equippedAvatar);
  const owned = useGameStore((s) => s.inventory.avatarItemIds);
  const coins = useGameStore((s) => s.profile.coins);
  const { buyAvatarItem, equipAvatarItem, unequipAvatarSlot } = useGameStore.getState();
  const { message, tell, perform } = useToyActions();
  const [pulse, setPulse] = useState(0);

  const pending = trial && !owned.includes(trial.id) && !trial.isDefault ? trial : null;
  const previewEquipped = buildPreview(equipped, pending);
  const items = AVATAR_CATALOG.filter((item) => item.slot === slot);

  function choose(item: AvatarItem) {
    setPulse((n) => n + 1);
    if (owned.includes(item.id) || item.isDefault) {
      setTrial(null);
      if (equipped[item.slot] === item.id && (item.slot === 'accessory' || item.slot === 'headwear')) {
        void perform(unequipAvatarSlot(item.slot), 'idle', '已经摘下啦！');
        return;
      }
      void perform(equipAvatarItem(item.id), 'idle', item.voiceText);
    } else {
      playClick();
      setTrial(item);
      tell(`试穿${item.name}，喜欢就长按买下吧！`);
    }
  }

  return (
    <DrawerShell
      section="avatar"
      title="盲盒试衣间"
      subtitle="点一点试穿，喜欢就长按带回家"
      headerExtra={
        <span className="flex h-12 items-center gap-1 rounded-full border-2 border-amber-200 bg-amber-50 px-3 text-base font-extrabold text-amber-700">
          <StoryIcon name="coin" size={26} /> {coins}
        </span>
      }
      onClose={closeRoom}
    >
      <div className="toy-room">
        {/* 左侧试衣大镜子 */}
        <div className="toy-mirror">
          <PaperDollRenderer
            key={pulse}
            className="min-h-[180px] w-full flex-1 basis-0"
            equipped={previewEquipped}
            happyPulse={pulse > 0}
          />
          <div role="status" className="text-center text-sm font-extrabold text-[#7B5939]">
            {message || '✨ 今天想换哪套漂亮造型呢？'}
          </div>
          {pending && (
            <>
              <div className="flex w-full items-center justify-center gap-3">
                <span className="text-base font-extrabold text-[#5B4636]">
                  {pending.name} · 🪙 {pending.price}
                </span>
                <button
                  type="button"
                  className="toy-card !min-h-[64px] !min-w-[64px] text-xl"
                  aria-label="朗读装扮"
                  onClick={() => tell(`${pending.voiceText}需要 ${pending.price} 枚金币哦。`)}
                >
                  <StoryIcon name="read" size={30} />
                </button>
              </div>
              <div className="flex w-full items-center justify-center gap-2">
                <HoldConfirmButton
                  key={pending.id}
                  size="sm"
                  className="!min-h-[68px] flex-1"
                  onShortTap={() => tell('按住不松手，就能买下这件漂亮装扮啦！')}
                  onConfirm={() => {
                    if (coins < pending.price) {
                      return tell(`还差 ${pending.price - coins} 枚金币哦，再完成一个小任务就能买啦！`);
                    }
                    void perform(buyAvatarItem(pending.id)).then((ok) => {
                      if (ok) setTrial((old) => (old?.id === pending.id ? null : old));
                    });
                  }}
                >
                  🛍️ 长按买下
                </HoldConfirmButton>
                <button
                  type="button"
                  className="toy-card !min-h-[68px] px-3 text-sm"
                  onClick={() => {
                    setTrial(null);
                    tell('换回原来的穿搭啦！');
                  }}
                >
                  ↩️ 恢复
                </button>
              </div>
            </>
          )}
        </div>

        {/* 右侧 3 大分类与盲盒展示架 */}
        <div className="toy-shelf">
          <div className="toy-row">
            {tabs.map(([key, icon, name]) => (
              <button
                key={key}
                type="button"
                className="toy-card flex-1"
                aria-pressed={key === slot}
                onClick={() => {
                  setSlot(key);
                  setTrial(null);
                  playClick();
                  tell(name);
                }}
              >
                <StoryIcon name={icon} size={34} />
                <span>{name}</span>
              </button>
            ))}
          </div>

          <div className="toy-grid">
            {items.map((item, index) => {
              const isOwned = owned.includes(item.id) || Boolean(item.isDefault);
              const isEquipped = equipped[slot] === item.id;
              const isPreviewing = previewEquipped[slot] === item.id;
              const isOutfitImg = item.slot === 'dress' && item.assetKey.startsWith('/assets/');

              return (
                <button
                  key={item.id}
                  type="button"
                  className="toy-card relative flex flex-col items-center justify-between gap-1 p-2"
                  style={{ backgroundColor: item.accentColor + '30' }}
                  aria-pressed={isPreviewing}
                  onClick={() => choose(item)}
                >
                  {isOutfitImg ? (
                    <div className="relative flex h-24 w-20 items-center justify-center">
                      <img
                        src={item.assetKey}
                        alt={item.name}
                        loading={index < 9 ? 'eager' : 'lazy'}
                        decoding="async"
                        draggable={false}
                        className="h-full w-full select-none object-contain"
                      />
                      {!isOwned && (
                        <span
                          aria-hidden="true"
                          className="absolute right-0 top-0 flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-xs text-white shadow"
                        >
                          🔒
                        </span>
                      )}
                    </div>
                  ) : (
                    <span
                      className="flex h-14 w-14 items-center justify-center rounded-full text-3xl"
                      style={{ backgroundColor: item.accentColor + '75' }}
                    >
                      {item.icon}
                    </span>
                  )}

                  <span className="line-clamp-1 text-sm font-extrabold text-[#5B4636]">{item.name}</span>
                  <small className="text-[11px] font-extrabold text-[#8A6A4A]">
                    {isEquipped ? '✨ 穿着' : isOwned ? '✅ 已拥有' : `🪙 ${item.price}`}
                  </small>
                </button>
              );
            })}

            {(slot === 'accessory' || slot === 'headwear') && (
              <button
                type="button"
                className="toy-card flex flex-col items-center justify-center gap-1"
                onClick={() => {
                  setTrial(null);
                  void perform(unequipAvatarSlot(slot), 'idle', '已经摘下啦！');
                }}
              >
                <b className="text-3xl">🚫</b>
                <span>摘下</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </DrawerShell>
  );
}
