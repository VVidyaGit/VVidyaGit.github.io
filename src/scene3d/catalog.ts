export const looks = [
  'hanfu',
  'sailor',
  'fairy_crown',
  'ice_princess',
  'christmas',
  'chef',
  'starry',
  'sunflower',
  'raincoat',
  'bunny_pj',
  'red_cape',
  'ballet',
  'Sunny',
  'Rose',
  'Forest',
] as const;
export const pets = ['orange_cat', 'baby_dino', 'white_bunny', 'corgi_pup'] as const;
export type Look = (typeof looks)[number];
export type Pet = (typeof pets)[number];
export type Asset = Look | Pet | import('./decor').DecorId;
export type Style = { hair: Look | 'Bob'; outfit: Look; shoes: Look };
export type Choice = Style | Pet;
export type Library = Partial<Record<Asset, ArrayBuffer>>;
export type Source = (id: Asset, signal?: AbortSignal) => Promise<ArrayBuffer>;
export function preset(k: Look): Style {
  return { hair: k, outfit: k, shoes: k };
}
export function isStyle(value: unknown): value is Style {
  const s = value as Style;
  return (
    !!s && (s.hair === 'Bob' || looks.includes(s.hair)) && looks.includes(s.outfit) && looks.includes(s.shoes)
  );
}
export function sources(s: Choice): Asset[] {
  if (typeof s === 'string') {
    if (!pets.includes(s)) throw Error('未知的宠物');
    return [s];
  }
  if (!isStyle(s)) throw Error('未知的穿搭');
  return [...new Set<Look>([s.hair === 'Bob' ? 'Sunny' : s.hair, s.outfit, s.shoes])];
}
export function selected(name: string, from: Asset, s: Style) {
  if (name.startsWith('Hair_')) return from === s.hair;
  if (name.startsWith('Shoe_')) return from === s.shoes;
  switch (name) {
    case 'Bob':
    case 'Portrait':
      return from === (s.hair === 'Bob' ? 'Sunny' : s.hair);
    case 'Star':
    case 'Pigtails':
    case 'Beret':
      return s.hair === from;
    case 'Sneakers':
    case 'MaryJanes':
    case 'Boots':
      return s.shoes === from;
    default:
      return s.outfit === from;
  }
}
