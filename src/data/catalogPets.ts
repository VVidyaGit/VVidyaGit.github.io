/**
 * 暖阳童话庄园 · 4 只萌宠物种、皮肤配饰与护理商店目录
 * 严格遵循 src/types/game.ts 中 PetSpeciesDef / PetSkinItem 契约。
 */
import type { PetSkinItem, PetSpeciesDef } from '../types/game';

/** 4 只萌宠物种：橘猫为免费初始伙伴，其余 3 只靠打卡金币领养 */
export const PET_SPECIES: PetSpeciesDef[] = [
  {
    id: 'orange_cat',
    name: '橘猫团团',
    voiceText: '喵呜～我是橘猫团团，从今天起就是你的好朋友啦！',
    adoptPrice: 0,
    favoriteCropId: 'strawberry',
    icon: '🐱',
    assetKey: 'pets/orange_cat',
    isStarter: true,
  },
  {
    id: 'baby_dino',
    name: '小恐龙咕噜',
    voiceText: '咕噜咕噜～我是小恐龙咕噜，最喜欢圆滚滚的大南瓜啦！',
    adoptPrice: 260,
    favoriteCropId: 'pumpkin',
    icon: '🦖',
    assetKey: 'pets/baby_dino',
  },
  {
    id: 'white_bunny',
    name: '白兔雪球',
    voiceText: '蹦蹦跳跳～我是白兔雪球，脆脆的胡萝卜是我的最爱！',
    adoptPrice: 320,
    favoriteCropId: 'carrot',
    icon: '🐰',
    assetKey: 'pets/white_bunny',
  },
  {
    id: 'corgi_pup',
    name: '柯基豆豆',
    voiceText: '汪汪！我是柯基豆豆，甜甜的蓝莓果是我的最爱哦！',
    adoptPrice: 380,
    favoriteCropId: 'blueberry',
    icon: '🐶',
    assetKey: 'pets/corgi_pup',
  },
];

/** 12 款可爱宠物皮肤 / 配饰（40~120 币），speciesId 为 'all' 表示 4 只萌宠通用 */
export const PET_SKINS: PetSkinItem[] = [
  {
    id: 'pet_skin_red_bell',
    speciesId: 'all',
    name: '小红铃铛项圈',
    voiceText: '叮铃叮铃，戴上小红铃铛项圈，走到哪里都香香甜甜！',
    price: 40,
    icon: '🔔',
    assetKey: 'pets/skins/red-bell',
  },
  {
    id: 'pet_skin_bowtie',
    speciesId: 'all',
    name: '绅士小领结',
    voiceText: '系上小领结，今天的小宠物是最有礼貌的小绅士！',
    price: 40,
    icon: '🎀',
    assetKey: 'pets/skins/bowtie',
  },
  {
    id: 'pet_skin_strawberry_hat',
    speciesId: 'all',
    name: '草莓小帽子',
    voiceText: '戴上一顶草莓小帽子，像一颗甜甜的草莓糯米团！',
    price: 45,
    icon: '🍓',
    assetKey: 'pets/skins/strawberry-hat',
  },
  {
    id: 'pet_skin_rainbow_scarf',
    speciesId: 'all',
    name: '彩虹小围巾',
    voiceText: '围上彩虹小围巾，暖暖和和的，像抱住了小彩虹！',
    price: 50,
    icon: '🌈',
    assetKey: 'pets/skins/rainbow-scarf',
  },
  {
    id: 'pet_skin_star_glasses',
    speciesId: 'all',
    name: '星星小墨镜',
    voiceText: '戴上星星小墨镜，小宠物也变成酷酷的小明星啦！',
    price: 55,
    icon: '🌟',
    assetKey: 'pets/skins/star-glasses',
  },
  {
    id: 'pet_skin_cat_wizard_hat',
    speciesId: 'orange_cat',
    name: '橘猫魔法巫师帽',
    voiceText: '喵～团团戴上魔法帽，要变出小鱼干魔法啦！',
    price: 60,
    icon: '🧙',
    assetKey: 'pets/skins/orange-cat-wizard-hat',
  },
  {
    id: 'pet_skin_dino_sunglasses',
    speciesId: 'baby_dino',
    name: '小恐龙酷墨镜',
    voiceText: '咕噜戴上酷墨镜，走路都带风！',
    price: 50,
    icon: '😎',
    assetKey: 'pets/skins/baby-dino-sunglasses',
  },
  {
    id: 'pet_skin_bunny_flower_crown',
    speciesId: 'white_bunny',
    name: '雪球兔花花环',
    voiceText: '雪球戴上花花环，像从月亮上跳下来的小仙兔！',
    price: 65,
    icon: '🌼',
    assetKey: 'pets/skins/white-bunny-flower-crown',
  },
  {
    id: 'pet_skin_corgi_cape',
    speciesId: 'corgi_pup',
    name: '豆豆超人披风',
    voiceText: '豆豆披上小披风，短腿也能飞一样地跑去保护你！',
    price: 80,
    icon: '🦸',
    assetKey: 'pets/skins/corgi-cape',
  },
  {
    id: 'pet_skin_flower_crown',
    speciesId: 'all',
    name: '花园小皇冠',
    voiceText: '戴上花园小皇冠，小宠物就是今天的花园小王子和小公主！',
    price: 70,
    icon: '🌸',
    assetKey: 'pets/skins/flower-crown',
  },
  {
    id: 'pet_skin_angel_halo',
    speciesId: 'all',
    name: '天使小光环',
    voiceText: '头顶亮起天使小光环，乖宝宝小宠物会发光哦！',
    price: 90,
    icon: '😇',
    assetKey: 'pets/skins/angel-halo',
  },
  {
    id: 'pet_skin_fairy_wings',
    speciesId: 'all',
    name: '精灵小翅膀',
    voiceText: '扑扇扑扇精灵小翅膀，小宠物要带着你的愿望飞起来啦！',
    price: 120,
    icon: '🧚',
    assetKey: 'pets/skins/fairy-wings',
  },
];

/** 宠物护理商店条目（纯图标 + 语音 + 价格 + 恢复量） */
export interface PetCareShopItem {
  /** 对应 GameInventory.petSnacks / soapBubbles 两种库存 */
  id: 'pet_snack' | 'soap_bubble';
  name: string;
  voiceText: string;
  price: number;
  icon: string;
  /** 使用后恢复的饱食度（0~100） */
  hungerGain: number;
  /** 使用后恢复的清洁度（0~100） */
  cleanlinessGain: number;
}

export const PET_CARE_SHOP: PetCareShopItem[] = [
  {
    id: 'pet_snack',
    name: '宠物小饼干',
    voiceText: '香喷喷的小饼干，小宠物吃了饱食度满满！',
    price: 10,
    icon: '🍪',
    hungerGain: 30,
    cleanlinessGain: 0,
  },
  {
    id: 'soap_bubble',
    name: '泡泡沐浴露',
    voiceText: '搓出香香的大泡泡，小宠物洗得干干净净！',
    price: 8,
    icon: '🫧',
    hungerGain: 0,
    cleanlinessGain: 30,
  },
];
