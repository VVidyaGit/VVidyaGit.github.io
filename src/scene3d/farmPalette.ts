import * as THREE from 'three';
import type { ManorTextures } from './textures';

// 这份 LOD 把每种材质合并成一个网格，导出时没有保留 COLOR_0、UV 和天空纹理。
// 对同一构件的连续顶点一次性着色，避免为每块瓦片创建材质和 draw call。
type Paint = (index: number, x: number, y: number, z: number) => number;
const wood = [0xa35934, 0xc57a44, 0x945032, 0xb96b39];
const stones = [0xead2ac, 0xc3ad95, 0xe7ba8e, 0xf4dcba, 0xd6a67b];
const tiles = [0xcc432b, 0xe96133, 0xff8546, 0xe44c29, 0xb93726, 0xf56d36];
const leaves = [0x80b940, 0x589846, 0xb3cf42, 0x70b349, 0x438957];
const flowers = [0xffeda1, 0xfffafa, 0xff95a3, 0xffbc45, 0xd798f8];

function pick(palette: number[], seed: number) {
  return palette[Math.abs(Math.floor(Math.sin(seed * 12.9898) * 43758)) % palette.length];
}

function cottage(i: number, x: number, y: number, z: number) {
  // 本地坐标，原点在 (-2,0,-2)。分别为灰泥、石基、窗棂、拱门、阳台、瓦顶和附属建筑。
  if (i < 876) return 0xffe3a5;
  if (i < 38724) return i % 9444 < 300 ? 0x89472d : pick(stones, Math.floor(i / 324));
  if (i < 42796) {
    const local = (i - 38724) % 1760;
    if (local >= 1092 && local < 1236) return local % 48 < 24 ? 0xffce69 : 0x84462c;
    if (local >= 768 && local < 1092) return 0x66bfc2;
    if (local >= 444 && local < 768) return 0xffe69f;
  }
  if (i >= 45740 && i < 46172) return 0x8fd5d5;
  if (i >= 70238 && i < 82286)
    return i < 70778 ? 0x743e2b : i < 71318 ? 0xfccd78 : pick(stones, Math.floor(i / 324));
  if (i >= 82286 && i < 84500)
    return i < 82506 ? pick(wood, Math.floor((i - 82286) / 24)) : i < 84082 ? 0xe4a648 : 0xc5966c;
  if (i >= 84754 && i < 88530) return y > 0.7 ? 0x6aaf3b : 0xcc643e;
  if (i >= 89566 && i < 96694) return pick(wood, Math.floor((i - 89566) / 324));
  if (i >= 102482 && i < 193962) {
    if (i < 104000 || Math.abs(x) > 3.84 || z > 3.19) return 0x7a3d29;
    const start = x < 0 ? 104330 : 149006;
    return pick(tiles, Math.floor((i - start) / 324));
  }
  if (i >= 193962 && i < 196650) return 0xffc275;
  if (i >= 196650 && i < 204000) return y > 5.2 ? 0xe3562a : 0x974d2e;
  if (x < -4 && y > 1.9) return y > 2.4 ? 0xd45d38 : 0xffc864;
  if (i >= 258198 && i < 267214) return pick(stones, Math.floor(i / 324));
  return pick(wood, Math.floor(i / 324));
}

function palette(name: string): Paint | undefined {
  if (name === 'Mesh_5')
    return (_, x, y, z) => {
      if (y < -0.2) return 0x61b7ae;
      if (y < -0.025) return 0xd6cc7c;
      const path = Math.min(Math.abs(x + 2 + 0.34 * Math.sin(z)), Math.abs(z - 4.1) + Math.max(0, -x - 2));
      if (path < 1.15 && z > 1 && z < 10 && x < 12) return 0xe4b56e;
      return y > 2 ? 0x509769 : Math.sin(x * 1.3) + Math.sin(z * 1.7) > 0.6 ? 0x99c863 : 0x83bc5a;
    };
  if (name.includes('磨坊')) return cottage;
  if (name.includes('木桥面'))
    return (i) =>
      i < 22292
        ? pick(stones, Math.floor(i / 324))
        : [0xce6543, 0xf8b956, 0x50aaa4, 0x72b982, 0xdb7946][Math.floor((i - 22292) / 1620) % 5];
  if (name.includes('碎砖')) return (i) => pick(stones, Math.floor(i / 432));
  if (name.includes('风车塔'))
    return (i) =>
      i >= 4097
        ? pick(tiles, Math.floor((i - 4097) / 148))
        : i >= 1654 && i < 1676
          ? 0xfff1cd
          : i > 1830
            ? 0x964b2d
            : 0xdab592;
  if (name.includes('风帆'))
    return (i) => (i % 288 >= 24 && i % 288 < 48 ? 0xfff6d6 : i % 288 >= 264 ? 0xf55332 : 0x904428);
  if (name.includes('水轮')) return (i) => (i > 8300 ? 0xd08041 : 0x804427);
  if (name.includes('二层木门'))
    return (_, x, y) =>
      Math.abs(x) > 0.16 && Math.abs(x) < 0.7 && y > 0.72 && y < 1.8 ? 0x63b7bc : 0x31817e;
  if (name.includes('绿藤棚'))
    return (i) => (i < 34000 ? pick(wood, Math.floor(i / 324)) : pick(leaves, Math.floor(i / 20)));
  if (name.includes('木箱')) return (_, x, y) => (y > 0.68 && x < -5 ? 0xe44629 : 0xc57a3b);
  if (name.includes('浅水')) return (_i, x, _y, z) => (Math.sin(z * 6 + x * 4) > 0.35 ? 0x56dadd : 0x32b8ce);
  if (name.includes('桃花')) return (i) => pick(leaves, Math.floor(i / 48));
  if (name.includes('野花'))
    return (i, x, y) => (y > 0.26 && Math.sin(x * 5) > -0.1 ? pick(flowers, Math.floor(i / 18)) : 0x73ac35);
  if (name.includes('雏菊')) return () => 0xffe879;
  if (name.includes('树干')) return () => 0x95522b;
  if (/花冠|榛丛/.test(name))
    return (_, x, y, z) =>
      y > 4.5 ? 0x83b944 : pick(leaves, Math.floor(x * 0.45) + Math.floor(z * 0.5) * 10);
  if (name === 'Mesh_28') return (i) => pick([0x98c647, 0xc1db63, 0xa9cd51], Math.floor(i / 30));
  if (name.includes('播种畦')) return (i) => (i < 7900 ? 0xf98926 : 0xe9b447);
  if (name.includes('阴影')) return () => 0x799b39;
  if (/绒毛|小羊|毛球/.test(name)) return (_, x, y) => (y < 0.13 && Math.abs(x) > 0.05 ? 0x664439 : 0xfff0ce);
  if (/耳朵|三角耳|尾巴/.test(name)) return () => 0x32273a;
  if (/麦穗|铃铛|眼睛|田垄/.test(name)) return () => 0xffba35;
  if (name.includes('围铃')) return () => 0xe54333;
  return undefined;
}

// 旧版 GLB 已合并大量构件，没有 UV。按实际顶点段分出少量材质组，使用主法线投影局部 UV。
function paintedSurface(mesh: THREE.Mesh, t: ManorTextures, colors: THREE.Uint8BufferAttribute) {
  const geo = mesh.geometry,
    index = geo.index;
  if (!index) return;
  const cottage = mesh.name.includes('磨坊'),
    bridge = mesh.name.includes('木桥面');
  const stone = mesh.name.includes('碎砖');
  const land = mesh.name === 'Mesh_5';
  if (!cottage && !bridge && !stone && !land && !/木廊|木箱|木门|水轮|风车塔/.test(mesh.name)) return;
  const p = geo.getAttribute('position'),
    n = geo.getAttribute('normal');
  if (!n) return;
  const materials: THREE.MeshStandardMaterial[] = [];
  type Surface = 'roofTile' | 'woodPlank' | 'woodBeam' | 'plasterWall' | 'stoneCobble' | 'grassMeadow';
  function surface(i: number): Surface {
    if (land) return 'grassMeadow';
    if (stone) return 'stoneCobble';
    if (bridge) return i < 22292 ? 'stoneCobble' : 'woodPlank';
    if (cottage) {
      if (i < 876) return 'plasterWall';
      if (i < 38724 || (i >= 258198 && i < 267214) || (i >= 71318 && i < 82286)) return 'stoneCobble';
      if ((i >= 104090 && i < 193962) || (i >= 196650 && i < 204000)) return 'roofTile';
      if (i >= 89566 && i < 96694) return 'woodPlank';
      return 'woodBeam';
    }
    if (mesh.name.includes('风车塔')) return i >= 4097 ? 'roofTile' : 'plasterWall';
    if (mesh.name.includes('木廊') && i >= 34000) return 'plasterWall';
    return 'woodPlank';
  }
  // 归一化 Uint8 写入时超出 1 会回绕成黑色，先将线性颜色限幅。
  function tint(i: number, r: number, g: number, b: number) {
    colors.setXYZ(i, Math.min(1, r), Math.min(1, g), Math.min(1, b));
  }
  const uv = new THREE.Float32BufferAttribute(new Float32Array(p.count * 2), 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const ax = Math.abs(n.getX(i)),
      ay = Math.abs(n.getY(i)),
      az = Math.abs(n.getZ(i));
    const key = surface(i);
    const u = ax > az && ax > ay ? z : x,
      v = ay > Math.max(ax, az) ? z : y;
    const span =
      key === 'woodBeam'
        ? 2.27
        : key === 'roofTile'
          ? 7.91
          : key === 'grassMeadow'
            ? 88
            : key === 'stoneCobble'
              ? 5.1
              : 8;
    uv.setXY(i, u / span, v / span);
    const r = colors.getX(i),
      g = colors.getY(i),
      b = colors.getZ(i);
    if (key === 'woodBeam') tint(i, 0.62 + 0.82 * r, 0.58 + g * 1.64, 0.51 + b * 2.55);
    if (key === 'woodPlank') tint(i, r * 1.31 + 0.12, g * 1.61 + 0.063, b * 2.75 + 0.04);
    if (key === 'roofTile') tint(i, 0.58 + r * 0.59, 0.68 + g, 0.74 + b);
    if (key === 'grassMeadow') tint(i, 0.24 + r * 0.98, 0.36 + g * 1.17, 0.25 + b * 1.42);
    if (key === 'stoneCobble') tint(i, r * 0.9 + 0.293, g * 0.83 + 0.279, b * 0.94 + 0.19);
  }
  geo.setAttribute('uv', uv);
  const groups = new Map<Surface, number[]>();
  for (let j = 0; j < index.count; j += 3) {
    const key = surface(index.getX(j));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(index.getX(j), index.getX(j + 1), index.getX(j + 2));
  }
  let offset = 0;
  geo.clearGroups();
  for (const [key, indices] of groups) {
    index.array.set(indices, offset);
    geo.addGroup(offset, indices.length, materials.length);
    offset += indices.length;
    materials.push(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: t[key],
        roughness: key === 'woodPlank' ? 0.55 : key === 'roofTile' ? 0.62 : 0.81,
        side: land ? THREE.FrontSide : THREE.DoubleSide,
      }),
    );
  }
  index.needsUpdate = true;
  mesh.material = materials;
}

export function paintFarm(mesh: THREE.Mesh, textures: ManorTextures) {
  const paint = palette(mesh.name);
  const geo = mesh.geometry;
  if (!paint || geo.hasAttribute('color')) return;
  const p = geo.getAttribute('position');
  const colors = new THREE.Uint8BufferAttribute(new Uint8Array(p.count * 3), 3, true);
  const cache = new Map<number, THREE.Color>();
  for (let i = 0; i < p.count; i++) {
    const hex = paint(i, p.getX(i), p.getY(i), p.getZ(i));
    let c = cache.get(hex);
    if (!c) {
      c = new THREE.Color(hex);
      cache.set(hex, c);
    }
    colors.setXYZ(i, c.r, c.g, c.b);
  }
  geo.setAttribute('color', colors);
  paintedSurface(mesh, textures, colors);
  for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
    material.vertexColors = true;
  }
}
