/**
 * 暖阳童话庄园 · 过家家小厨房互动浮层（支持小灶台做饭 / 小冰箱看食材 / 下午茶餐桌开吃）
 * - 零文字障碍：超大食物图标 + 温柔中文语音引导 + 3 步趣味互动搅拌出锅；
 * - 严守老 iPad Air 2 红线：不透明暖奶油底色，超大热区 >= 64px。
 */
import { useMemo, useState } from 'react';
import { CROP_CATALOG } from '../../data/catalogCrops';
import { KITCHEN_RECIPES, type KitchenRecipeDef } from '../../data/catalogRecipes';
import { useGameStore } from '../../store/useGameStore';
import { playCelebrate, playClick, playCoin, playErrorSoft, playPetHappy } from '../../utils/sound';
import { speak } from '../../utils/speech';

export type KitchenModalMode = 'stove' | 'fridge' | 'table';

const CROP_MAP = new Map(CROP_CATALOG.map((c) => [c.id, c]));

const STIR_PHRASES = [
  '拌一拌，加入甜甜的魔法奶油！',
  '咕嘟咕嘟冒泡啦，香味飘满小屋啦！',
  '最后撒上亮晶晶的小星星，准备出锅！',
];

export function KitchenMiniGameModal({
  initialMode,
  onClose,
}: {
  initialMode: KitchenModalMode;
  onClose: () => void;
}) {
  const profile = useGameStore((s) => s.profile);
  const inventory = useGameStore((s) => s.inventory);
  const pets = useGameStore((s) => s.pets);
  const cookDish = useGameStore((s) => s.cookDish);
  const serveDish = useGameStore((s) => s.serveDish);
  const setActiveDrawer = useGameStore((s) => s.setActiveDrawer);
  const setActiveScene = useGameStore((s) => s.setActiveScene);

  const [mode, setMode] = useState<KitchenModalMode>(initialMode);
  const [cookingRecipe, setCookingRecipe] = useState<KitchenRecipeDef | null>(null);
  const [stirStep, setStirStep] = useState(0);
  const [justCooked, setJustCooked] = useState<KitchenRecipeDef | null>(null);
  const [notice, setNotice] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const speechOptions = { enabled: profile.speechEnabled, rate: profile.speechRate };
  const activePet = pets.find((p) => p.isActiveCompanion) ?? pets[0];
  const cookedDishes = inventory.cookedDishes ?? {};

  const dishEntries = useMemo(
    () =>
      KITCHEN_RECIPES.map((recipe) => ({
        recipe,
        count: cookedDishes[recipe.id] ?? 0,
      })).filter((item) => item.count > 0),
    [cookedDishes],
  );

  const totalDishes = dishEntries.reduce((sum, item) => sum + item.count, 0);

  const canCookRecipe = (recipe: KitchenRecipeDef) => {
    if (!recipe.cropId || recipe.cropQty <= 0) return true;
    return (inventory.harvestedCrops[recipe.cropId] ?? 0) >= recipe.cropQty;
  };

  const handleSelectRecipe = (recipe: KitchenRecipeDef) => {
    if (!canCookRecipe(recipe)) {
      playErrorSoft();
      const cropName = recipe.cropId ? CROP_MAP.get(recipe.cropId)?.name ?? '果果' : '';
      const msg = `菜篮里还没有${cropName}，先烤免费的小熊黄油曲奇，或者去菜地摘一点吧！`;
      setNotice(msg);
      speak(msg, speechOptions);
      return;
    }
    playClick();
    setJustCooked(null);
    setCookingRecipe(recipe);
    setStirStep(0);
    setNotice(recipe.cookVoice);
    speak(recipe.cookVoice, speechOptions);
  };

  const handleStir = async () => {
    if (!cookingRecipe || busy) return;
    const nextStep = stirStep + 1;
    if (nextStep < 3) {
      playCoin();
      setStirStep(nextStep);
      const phrase = STIR_PHRASES[nextStep - 1];
      setNotice(phrase);
      speak(phrase, speechOptions);
      return;
    }

    setBusy(true);
    try {
      const res = await cookDish(cookingRecipe.id);
      if (res.ok && res.data) {
        playCelebrate();
        setJustCooked(res.data);
        setCookingRecipe(null);
        setStirStep(0);
        setNotice(res.message);
        speak(res.message, speechOptions);
      } else {
        playErrorSoft();
        setNotice(res.message);
        speak(res.message, speechOptions);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleServe = async (recipe: KitchenRecipeDef, serveMode: 'table' | 'pet') => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await serveDish(recipe.id, serveMode);
      if (res.ok) {
        playPetHappy();
        playCelebrate();
        setJustCooked(null);
        setNotice(res.message);
        speak(res.message, speechOptions);
      } else {
        playErrorSoft();
        setNotice(res.message);
        speak(res.message, speechOptions);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGoGarden = () => {
    playClick();
    onClose();
    setActiveScene('exterior_manor');
    setActiveDrawer('garden');
    speak('去小菜地摘新鲜果果吧！', speechOptions);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#3E2C1C]/55 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="过家家甜心小厨房"
    >
      <div className="flex max-h-[92%] w-full max-w-[780px] flex-col overflow-hidden rounded-[36px] border-4 border-rose-200 bg-[#FFFDF7] text-[#5B4636] shadow-[0_14px_0_0_rgba(145,86,62,0.32)]">
        {/* 顶部标题与三模式切换 */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-rose-100 bg-rose-50 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="text-4xl" aria-hidden="true">
              {mode === 'stove' ? '🍳' : mode === 'fridge' ? '🧊' : '🍽️'}
            </span>
            <div>
              <h2 className="text-2xl font-black text-[#6B3E3E]">
                {mode === 'stove'
                  ? '奶油迷你小灶台'
                  : mode === 'fridge'
                    ? '蜜桃甜心小冰箱'
                    : '草莓下午茶餐桌'}
              </h2>
              <p className="text-xs font-bold text-[#A56A6A]">
                {mode === 'stove'
                  ? '选一道喜欢的美食，点锅铲拌三下就能热腾腾出锅啦！'
                  : mode === 'fridge'
                    ? '里面冰着菜地摘来的新鲜果果和做好的香甜餐食～'
                    : `和 ${activePet?.nickname ?? '小宠物'} 坐在一起品尝你亲手做的美食吧！`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              playClick();
              onClose();
            }}
            aria-label="关闭小厨房"
            className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-rose-200 bg-white text-2xl font-black text-rose-500 active:translate-y-[2px]"
          >
            ✕
          </button>
        </div>

        {/* 模式切换胶囊 */}
        <div className="flex gap-2 border-b border-warm-100 bg-[#FFF8EE] px-4 py-2.5">
          {[
            { id: 'stove' as const, label: '🍳 小灶台做饭' },
            { id: 'fridge' as const, label: `🧊 小冰箱（${totalDishes}份）` },
            { id: 'table' as const, label: `🍽️ 餐桌开吃（${totalDishes}份）` },
          ].map((tabItem) => {
            const active = mode === tabItem.id;
            return (
              <button
                key={tabItem.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  playClick();
                  setCookingRecipe(null);
                  setJustCooked(null);
                  setMode(tabItem.id);
                }}
                className={`flex min-h-[60px] flex-1 items-center justify-center rounded-full border-2 px-3 text-base font-extrabold active:translate-y-[2px] ${
                  active
                    ? 'border-rose-300 bg-rose-200 text-[#6B3240] shadow-inner'
                    : 'border-warm-200 bg-white text-[#8A6A4A]'
                }`}
              >
                {tabItem.label}
              </button>
            );
          })}
        </div>

        {/* 语音文字气泡提示 */}
        {notice ? (
          <div className="mx-4 mt-3 rounded-3xl border-2 border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-extrabold text-amber-800">
            ✨ {notice}
          </div>
        ) : null}

        {/* 主内容区 */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {/* 1. 正在搅拌做菜中 */}
          {mode === 'stove' && cookingRecipe ? (
            <div className="flex flex-col items-center rounded-[30px] border-2 border-rose-200 bg-rose-50/70 px-5 py-6 text-center">
              <div className="flex h-32 w-32 items-center justify-center rounded-full border-4 border-white bg-amber-100 text-7xl shadow-md">
                {cookingRecipe.icon}
              </div>
              <h3 className="mt-3 text-2xl font-black text-[#6B3E3E]">
                正在制作：{cookingRecipe.name}
              </h3>
              <p className="mt-1 text-sm font-bold text-[#9C6565]">
                进度 {stirStep} / 3 · 再点 {3 - stirStep} 下就香喷喷出锅啦！
              </p>
              <div className="mt-3 flex gap-3">
                {[0, 1, 2].map((idx) => (
                  <span
                    key={idx}
                    className={`flex h-12 w-12 items-center justify-center rounded-full border-2 text-2xl ${
                      idx < stirStep
                        ? 'border-amber-400 bg-amber-200'
                        : 'border-warm-200 bg-white opacity-60'
                    }`}
                  >
                    {idx < stirStep ? '⭐' : '🫧'}
                  </span>
                ))}
              </div>
              <div className="mt-5 flex w-full max-w-[420px] flex-col gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStir()}
                  className="flex min-h-[80px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-rose-400 to-orange-400 px-6 text-2xl font-black text-white shadow-[0_7px_0_0_#C25959] active:translate-y-[3px]"
                >
                  {stirStep < 2 ? '🥄 点我拌一拌！' : '🔥 咕嘟咕嘟出锅！'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setCookingRecipe(null);
                    setStirStep(0);
                  }}
                  className="min-h-[52px] rounded-full border-2 border-warm-200 bg-white px-5 text-base font-extrabold text-[#8A6A4A]"
                >
                  换一道美食做
                </button>
              </div>
            </div>
          ) : mode === 'stove' && justCooked ? (
            /* 2. 刚刚出锅庆祝 */
            <div className="flex flex-col items-center rounded-[30px] border-2 border-amber-300 bg-amber-50 px-5 py-6 text-center">
              <div className="flex h-32 w-32 items-center justify-center rounded-full border-4 border-white bg-rose-100 text-7xl shadow-md">
                {justCooked.icon}
              </div>
              <h3 className="mt-3 text-2xl font-black text-[#6B3E3E]">
                🎉 {justCooked.name}出锅啦！
              </h3>
              <p className="mt-1 text-sm font-bold text-[#9C6565]">
                已经同步摆上草莓餐桌，并存进小冰箱和萌宠背包啦！
              </p>
              <div className="mt-5 grid w-full max-w-[560px] gap-3 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    playClick();
                    const dishName = justCooked.name;
                    setJustCooked(null);
                    setMode('table');
                    const msg = `${dishName}已经香喷喷摆上草莓餐桌啦，点一下就能和小伙伴一起开吃！`;
                    setNotice(msg);
                    speak(msg, speechOptions);
                  }}
                  className="flex min-h-[72px] items-center justify-center rounded-full bg-emerald-500 px-4 text-lg font-black text-white shadow-[0_5px_0_0_#2F855A] active:translate-y-[2px]"
                >
                  🍽️ 去餐桌开吃
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleServe(justCooked, 'pet')}
                  className="flex min-h-[72px] items-center justify-center rounded-full bg-amber-400 px-4 text-lg font-black text-[#5B391B] shadow-[0_5px_0_0_#C9852B] active:translate-y-[2px]"
                >
                  🐾 立刻喂{activePet?.nickname ?? '小宠物'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setJustCooked(null);
                    setNotice('已经摆上餐桌并放进冰箱啦，关掉窗口就能在3D餐桌上看到它哦！');
                  }}
                  className="flex min-h-[72px] items-center justify-center rounded-full border-2 border-sky-200 bg-sky-50 px-4 text-lg font-extrabold text-sky-800 active:translate-y-[2px]"
                >
                  🍳 继续做美食
                </button>
              </div>
            </div>
          ) : mode === 'stove' ? (
            /* 3. 小灶台食谱墙 */
            <div className="grid gap-3 sm:grid-cols-2">
              {KITCHEN_RECIPES.map((recipe) => {
                const crop = recipe.cropId ? CROP_MAP.get(recipe.cropId) : null;
                const haveCrop = recipe.cropId ? inventory.harvestedCrops[recipe.cropId] ?? 0 : 99;
                const ready = canCookRecipe(recipe);
                const cookedCount = cookedDishes[recipe.id] ?? 0;
                return (
                  <button
                    key={recipe.id}
                    type="button"
                    onClick={() => handleSelectRecipe(recipe)}
                    style={{ backgroundColor: ready ? recipe.accentColor : '#F5EFE8' }}
                    className={`flex min-h-[112px] items-center gap-3 rounded-[28px] border-2 p-3.5 text-left active:translate-y-[2px] ${
                      ready ? 'border-rose-200' : 'border-stone-200 opacity-80'
                    }`}
                  >
                    <span
                      className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl bg-white/90 text-5xl shadow-inner"
                      aria-hidden="true"
                    >
                      {recipe.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-lg font-black text-[#5B3E36]">{recipe.name}</span>
                        {cookedCount > 0 ? (
                          <span className="rounded-full bg-white/90 px-2 py-0.5 text-xs font-extrabold text-rose-600">
                            冰箱×{cookedCount}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs font-extrabold text-[#8A6150]">
                        {crop
                          ? `需要 ${crop.icon} ${crop.name} ×${recipe.cropQty}（背包有 ${haveCrop} 个）`
                          : '✨ 厨房自带免费面粉奶油，随时可做！'}
                      </p>
                      <span
                        className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-black ${
                          ready ? 'bg-rose-500 text-white' : 'bg-stone-300 text-stone-700'
                        }`}
                      >
                        {ready ? '🍳 点我开始做' : '🌱 去菜地种果果'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : mode === 'fridge' ? (
            /* 4. 蜜桃小冰箱：食材与成品双分区 */
            <div className="space-y-4">
              <div className="rounded-[28px] border-2 border-sky-200 bg-sky-50/70 p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-lg font-black text-sky-900">🍓 菜地新鲜果果库存</h3>
                  <button
                    type="button"
                    onClick={handleGoGarden}
                    className="min-h-[48px] rounded-full bg-emerald-500 px-4 text-sm font-extrabold text-white active:translate-y-[1px]"
                  >
                    🌱 去菜地采摘
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {CROP_CATALOG.map((crop) => {
                    const count = inventory.harvestedCrops[crop.id] ?? 0;
                    return (
                      <div
                        key={crop.id}
                        className="flex flex-col items-center rounded-2xl border-2 border-white bg-white/90 p-2.5 text-center"
                      >
                        <span className="text-3xl">{crop.icon}</span>
                        <span className="mt-1 text-xs font-extrabold text-[#6B4A2B]">{crop.name}</span>
                        <span className="text-sm font-black text-emerald-700">× {count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-[28px] border-2 border-rose-200 bg-rose-50/60 p-4">
                <h3 className="mb-2 text-lg font-black text-[#6B3E3E]">
                  🧁 冰箱里做好的甜点与热汤（共 {totalDishes} 份）
                </h3>
                {dishEntries.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-6 text-center">
                    <span className="text-4xl">🍳</span>
                    <p className="text-base font-extrabold text-[#8A6A4A]">小冰箱空空的，去小灶台做第一道甜点吧！</p>
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setMode('stove');
                      }}
                      className="min-h-[60px] rounded-full bg-rose-400 px-6 text-base font-black text-white shadow-[0_4px_0_0_#C25959]"
                    >
                      去小灶台做饭 →
                    </button>
                  </div>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {dishEntries.map(({ recipe, count }) => (
                      <div
                        key={recipe.id}
                        className="flex items-center justify-between gap-2 rounded-2xl border-2 border-white bg-white p-3"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="text-4xl">{recipe.icon}</span>
                          <div>
                            <p className="text-base font-black text-[#5B3E36]">{recipe.name}</p>
                            <p className="text-xs font-bold text-rose-500">剩余 {count} 份</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleServe(recipe, 'table')}
                          className="min-h-[56px] rounded-full bg-amber-400 px-4 text-sm font-black text-[#5B391B] active:translate-y-[1px]"
                        >
                          🍽️ 端去吃
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* 5. 下午茶餐桌：选做好的餐食和小宠物开吃 */
            <div className="space-y-3">
              <div className="rounded-[28px] border-2 border-amber-200 bg-amber-50/80 p-4 text-center">
                <p className="text-lg font-black text-[#6B4A2B]">
                  🍽️ 欢迎来到下午茶餐桌！点一道做好的美食，和 {activePet?.nickname ?? '小宠物'} 一起开吃吧～
                </p>
              </div>
              {dishEntries.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-[28px] border-2 border-dashed border-warm-200 bg-white px-4 py-8 text-center">
                  <span className="text-5xl">🍰</span>
                  <p className="text-lg font-extrabold text-[#8A6A4A]">餐桌上还没有美食呢！</p>
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setMode('stove');
                    }}
                    className="min-h-[64px] rounded-full bg-rose-400 px-6 text-lg font-black text-white shadow-[0_5px_0_0_#C25959]"
                  >
                    🍳 去小灶台现做一份 →
                  </button>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {dishEntries.map(({ recipe, count }) => (
                    <div
                      key={recipe.id}
                      style={{ backgroundColor: recipe.accentColor }}
                      className="flex flex-col justify-between gap-3 rounded-[28px] border-2 border-rose-200 p-4"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-4xl shadow-inner">
                          {recipe.icon}
                        </span>
                        <div>
                          <h3 className="text-lg font-black text-[#5B3E36]">{recipe.name}</h3>
                          <p className="text-xs font-extrabold text-[#8A6150]">
                            剩余 {count} 份 · 宠物亲密 +{recipe.petIntimacyBonus}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleServe(recipe, 'table')}
                        className="flex min-h-[64px] w-full items-center justify-center rounded-full bg-emerald-500 px-4 text-lg font-black text-white shadow-[0_5px_0_0_#2F855A] active:translate-y-[2px]"
                      >
                        😋 啊呜啊呜一起吃！
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
