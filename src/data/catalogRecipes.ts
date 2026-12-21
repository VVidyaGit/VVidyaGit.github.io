/**
 * 暖阳童话庄园 · 过家家小厨房食谱目录
 * - 包含 1 款无需作物的免费练习点心（小熊黄油曲奇），保证随时都能在小灶台玩过家家；
 * - 包含 5 款与菜地 5 种作物一一联动的美味餐食，做好后可端上餐桌吃或喂给小宠物大涨亲密度。
 */
import type { CropId } from '../types/game';

export interface KitchenRecipeDef {
  id: string;
  name: string;
  icon: string;
  /** 所需菜地收获作物；null 表示使用厨房自带免费基础面粉与奶油 */
  cropId: CropId | null;
  cropQty: number;
  /** 做菜过程中的温柔语音步骤提示 */
  cookVoice: string;
  /** 出锅时的庆祝语音 */
  doneVoice: string;
  /** 端上餐桌/喂宠时增加的宠物饱食度 */
  petHungerBonus: number;
  /** 端上餐桌/喂宠时增加的宠物亲密度 */
  petIntimacyBonus: number;
  accentColor: string;
}

export const KITCHEN_RECIPES: KitchenRecipeDef[] = [
  {
    id: 'dish_butter_cookie',
    name: '小熊黄油曲奇',
    icon: '🍪',
    cropId: null,
    cropQty: 0,
    cookVoice: '把香香的黄油和面粉拌一拌，捏成小熊饼干放进小烤箱！',
    doneVoice: '叮咚！香酥酥的小熊黄油曲奇烤好啦，快端上餐桌尝一口吧！',
    petHungerBonus: 12,
    petIntimacyBonus: 8,
    accentColor: '#FDE8C8',
  },
  {
    id: 'dish_strawberry_cake',
    name: '草莓奶油小蛋糕',
    icon: '🍰',
    cropId: 'strawberry',
    cropQty: 1,
    cookVoice: '挤上白白的奶油，放上一颗红彤彤的大草莓，转圈圈抹平！',
    doneVoice: '哇！粉嫩嫩的草莓奶油小蛋糕做好啦，橘猫团团都要流口水啦！',
    petHungerBonus: 24,
    petIntimacyBonus: 18,
    accentColor: '#FFE0E8',
  },
  {
    id: 'dish_carrot_soup',
    name: '暖暖胡萝卜浓汤',
    icon: '🥣',
    cropId: 'carrot',
    cropQty: 1,
    cookVoice: '把脆生生的胡萝卜切块下锅，咕嘟咕嘟熬成金黄香浓的热汤！',
    doneVoice: '好香呀！一碗暖呼呼的胡萝卜浓汤出锅啦，白兔雪球肯定超爱喝！',
    petHungerBonus: 26,
    petIntimacyBonus: 18,
    accentColor: '#FFE8D2',
  },
  {
    id: 'dish_sunflower_tea',
    name: '向日葵蜂蜜茶',
    icon: '🫖',
    cropId: 'sunflower',
    cropQty: 1,
    cookVoice: '泡上金灿灿的向日葵花瓣，加一勺甜甜蜂蜜轻轻搅一搅！',
    doneVoice: '叮当！暖阳蜂蜜下午茶泡好啦，喝一口浑身都暖洋洋的！',
    petHungerBonus: 22,
    petIntimacyBonus: 20,
    accentColor: '#FFF3C4',
  },
  {
    id: 'dish_pumpkin_pie',
    name: '金黄大南瓜派',
    icon: '🥧',
    cropId: 'pumpkin',
    cropQty: 1,
    cookVoice: '把圆滚滚的大南瓜捣成香甜南瓜泥，铺进脆脆派皮里烤一烤！',
    doneVoice: '太厉害啦！金黄喷香的大南瓜派出炉啦，小恐龙咕噜最喜欢它！',
    petHungerBonus: 32,
    petIntimacyBonus: 24,
    accentColor: '#FFE1BF',
  },
  {
    id: 'dish_blueberry_pudding',
    name: '蓝莓云朵布丁',
    icon: '🍮',
    cropId: 'blueberry',
    cropQty: 1,
    cookVoice: '把蓝莹莹的小蓝莓拌进奶香布丁里，晃呀晃变成软萌小云朵！',
    doneVoice: 'duang duang！滑嫩嫩的蓝莓云朵布丁做好啦，柯基豆豆开心得直摇尾巴！',
    petHungerBonus: 34,
    petIntimacyBonus: 26,
    accentColor: '#E2E8FF',
  },
];

export const KITCHEN_RECIPE_MAP = new Map(KITCHEN_RECIPES.map((r) => [r.id, r]));
