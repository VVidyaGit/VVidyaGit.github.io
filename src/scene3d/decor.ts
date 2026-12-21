import type { Choice, Pet } from './catalog';

export const headwear = {
  avatar_headwear_star_clip: '闪亮星星发卡',
  avatar_headwear_pink_bow: '粉色蝴蝶结发箍',
  avatar_headwear_flower_crown: '花园小花环',
  avatar_headwear_tiara: '亮晶晶小皇冠',
  avatar_headwear_halo: '天使小光环',
};
export const accessories = {
  avatar_accessory_strawberry_bag: '草莓斜挎小包',
  avatar_accessory_rainbow_bag: '彩虹迷你书包',
  avatar_accessory_magic_wand: '星星魔法棒',
  avatar_accessory_heart_balloon: '爱心小气球',
  avatar_accessory_fairy_wings: '透明精灵小翅膀',
};
export const universal = {
  pet_skin_red_bell: '小红铃铛项圈',
  pet_skin_bowtie: '绅士小领结',
  pet_skin_strawberry_hat: '草莓小帽子',
  pet_skin_rainbow_scarf: '彩虹小围巾',
  pet_skin_star_glasses: '星星小墨镜',
  pet_skin_flower_crown: '花园小皇冠',
  pet_skin_angel_halo: '天使小光环',
  pet_skin_fairy_wings: '精灵小翅膀',
};
export const exclusive = {
  orange_cat: { pet_skin_cat_wizard_hat: '橘猫魔法巫师帽' },
  baby_dino: { pet_skin_dino_sunglasses: '小恐龙酷墨镜' },
  white_bunny: { pet_skin_bunny_flower_crown: '雪球兔花花环' },
  corgi_pup: { pet_skin_corgi_cape: '豆豆超人披风' },
} as const;
export const labels = {
  ...headwear,
  ...accessories,
  ...universal,
  ...exclusive.orange_cat,
  ...exclusive.baby_dino,
  ...exclusive.white_bunny,
  ...exclusive.corgi_pup,
};
export type DecorId = keyof typeof labels;
export type Equipment = {
  headwear?: string | null;
  accessory?: string | null;
  equippedSkinId?: string | null;
};
export function petOptions(id: Pet) {
  return { ...universal, ...exclusive[id] };
}
function owns(obj: object, id?: string | null): id is DecorId {
  return !!id && Object.prototype.hasOwnProperty.call(obj, id);
}
export function decorations(value: Choice, e: Equipment = {}): DecorId[] {
  const ids: DecorId[] = [];
  if (typeof value === 'string') {
    if (owns(universal, e.equippedSkinId) || owns(exclusive[value], e.equippedSkinId))
      ids.push(e.equippedSkinId);
  } else {
    if (owns(headwear, e.headwear)) ids.push(e.headwear);
    if (owns(accessories, e.accessory)) ids.push(e.accessory);
  }
  return ids;
}

// Replace the default detachable piece only when its socket is occupied.
export function hiddenParts(ids: DecorId[]) {
  const hidden = new Set<string>();
  for (const id of ids) {
    if (id.startsWith('avatar_headwear_') && id !== 'avatar_headwear_halo') {
      hidden.add('Star');
      if (id !== 'avatar_headwear_star_clip') {
        for (const n of ['Beret', 'Hair_Hat', 'Hair_Cap', 'Hair_Fluff', 'Hair_Crown']) hidden.add(n);
      }
    }
    if (['pet_skin_red_bell', 'pet_skin_bowtie', 'pet_skin_rainbow_scarf'].includes(id)) hidden.add('Bell');
  }
  return hidden;
}
export type Socket = { joint: string; motion?: string };
export type Point = [number, number, number];
// Reference pixels in the authored rest pose. The GLBs themselves use metres.
export function fit(value: Choice, id: DecorId, part: string) {
  const animal = typeof value === 'string';
  const k = animal ? 0.00175 : 0.0026;
  let x = 0,
    y = 0,
    z = 0,
    s = 1;
  if (animal) {
    if (id === 'pet_skin_star_glasses') {
      y = value === 'baby_dino' ? -10 : 0;
      s = value === 'white_bunny' ? 1.065 : value === 'corgi_pup' ? 0.935 : 1;
    }
    if (id === 'pet_skin_strawberry_hat') {
      if (value === 'baby_dino') {
        y = -13;
        z = 12;
      }
      if (value === 'white_bunny') {
        x = -19;
        z = 16;
      }
      if (value === 'corgi_pup') y = 5;
    }
    if (id === 'pet_skin_flower_crown' && value === 'corgi_pup') y = 6;
    if (id === 'pet_skin_fairy_wings' && value === 'white_bunny') {
      s = 1.07;
      y = 6;
    }
    if (id === 'pet_skin_angel_halo' && value === 'white_bunny') y = 17;
  } else {
    const h = value.hair,
      long = h === 'fairy_crown' || h === 'starry',
      hood = h === 'bunny_pj';
    const bulky = ['red_cape', 'christmas', 'bunny_pj', 'raincoat', 'Sunny'].includes(value.outfit);
    if (id === 'avatar_headwear_halo')
      y =
        (
          {
            chef: -25,
            christmas: -42,
            sailor: -25,
            Forest: -14,
            fairy_crown: -20,
            ballet: -35,
            raincoat: -35,
          } as Record<string, number>
        )[h] || 0;
    if (id === 'avatar_headwear_star_clip') {
      if (hood) {
        z = 25;
        x = 8;
      }
      if (h === 'raincoat') {
        x = -166;
      }
      if (h === 'Forest' || h === 'chef') {
        y = 12;
        z = 5;
      }
    }
    if (
      hood &&
      ['avatar_headwear_flower_crown', 'avatar_headwear_pink_bow', 'avatar_headwear_tiara'].includes(id)
    ) {
      y = -8;
      z = 21;
      s = 1.09;
    }
    if (id === 'avatar_accessory_magic_wand' || id === 'avatar_accessory_heart_balloon') {
      if (['chef', 'raincoat', 'bunny_pj', 'Sunny', 'Forest'].includes(value.outfit)) {
        y = 17;
        x = -3;
      }
    }
    if (id === 'avatar_accessory_strawberry_bag') {
      if (bulky) z = 10;
      if (value.outfit === 'red_cape' || value.outfit === 'christmas') z = 20;
      if (value.outfit === 'fairy_crown' || value.outfit === 'ballet') z = 7;
    }
    if (id === 'avatar_headwear_flower_crown' && hood) {
      z = 13;
      y = -5;
      s = 1.05;
    }
    if (id === 'avatar_accessory_rainbow_bag') {
      if (part === 'Satchel') z = long ? -85 : bulky ? -11 : 0;
      else if (bulky) z = 8;
    }
    if (id === 'avatar_accessory_fairy_wings') z = long ? -47 : bulky ? -10 : 0;
  }
  return { delta: [x * k, -y * k, z * k] as Point, scale: [s, s, s] as Point };
}
