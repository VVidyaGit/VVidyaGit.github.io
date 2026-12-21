import * as THREE from 'three';

export type GraphicsQualityMode = 'auto' | 'hybrid' | 'hybrid_smooth' | 'light' | 'high';
export type ResolvedGraphicsQuality = 'hybrid' | 'hybrid_smooth' | 'light' | 'high';

const QUALITY_STORAGE_KEY = 'kids_manor_graphics_quality';
const PERF_HUD_STORAGE_KEY = 'kids_manor_show_perf_hud';
export const QUALITY_CHANGE_EVENT = 'kids-manor-quality-change';

const VALID_MODES: readonly GraphicsQualityMode[] = ['auto', 'hybrid', 'hybrid_smooth', 'light', 'high'];

export function isPerfHudEnabled(): boolean {
  const param = new URLSearchParams(location.search).get('perf');
  if (param === '0') return false;
  if (param === '1') return true;
  try {
    const raw = window.localStorage.getItem(PERF_HUD_STORAGE_KEY);
    if (raw === '0') return false;
    if (raw === '1') return true;
  } catch {
    // 忽略 storage 异常
  }
  // 默认日常开启帧率与画质状态显示
  return true;
}

export function setPerfHudEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(PERF_HUD_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // 忽略异常
  }
  window.dispatchEvent(new CustomEvent(QUALITY_CHANGE_EVENT, { detail: { perfHud: enabled } }));
}

export function isCompactTouchDevice(): boolean {
  return (
    (navigator.maxTouchPoints > 1 || matchMedia('(pointer: coarse)').matches) &&
    Math.min(innerWidth, innerHeight) <= 1024
  );
}

export function getSavedGraphicsQuality(): GraphicsQualityMode {
  try {
    const raw = window.localStorage.getItem(QUALITY_STORAGE_KEY);
    if (raw && (VALID_MODES as readonly string[]).includes(raw)) {
      return raw as GraphicsQualityMode;
    }
  } catch {
    // 忽略隐私模式或禁用 storage 的异常
  }
  return 'auto';
}

export function setSavedGraphicsQuality(mode: GraphicsQualityMode): void {
  try {
    if (mode === 'auto') window.localStorage.removeItem(QUALITY_STORAGE_KEY);
    else window.localStorage.setItem(QUALITY_STORAGE_KEY, mode);
  } catch {
    // 忽略异常
  }
  window.dispatchEvent(new CustomEvent(QUALITY_CHANGE_EVENT, { detail: mode }));
}

export function resolveGraphicsQuality(): ResolvedGraphicsQuality {
  const override = new URLSearchParams(location.search).get('quality');
  if (override === 'high' || override === 'light' || override === 'hybrid' || override === 'hybrid_smooth') {
    return override;
  }
  const saved = getSavedGraphicsQuality();
  if (saved !== 'auto') return saved;
  // 平板/触控设备默认启用「方案 B」：室内 1.5x 视网膜高清 + 室外 LOD 流畅 + 抗锯齿
  return isCompactTouchDevice() ? 'hybrid' : 'high';
}

export function prefersLightGraphics() {
  return resolveGraphicsQuality() !== 'high';
}

interface LibraryDocument {
  extras: { parts: Record<string, [vertices: number, fullCount: number, accessor: number]> };
  accessors: { bufferView: number; count: number }[];
  bufferViews: { byteOffset: number }[];
}
export type IndexLibrary = (key: string, geo: THREE.BufferGeometry) => Uint16Array | Uint32Array | undefined;

// Optional, versioned acceleration data. A failed fetch must not block access to the game.
export async function loadDetail(): Promise<IndexLibrary | undefined> {
  try {
    const response = await fetch('/assets/models/manor-lod-v1.glb');
    if (!response.ok) return;
    const data = await response.arrayBuffer();
    const header = new DataView(data);
    if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(8, true) !== data.byteLength) return;
    const length = header.getUint32(12, true);
    if (length > 131072) return;
    const doc: LibraryDocument = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, length)));
    const start = 28 + length;
    return (key, geo) => {
      const entry = doc.extras.parts[key];
      if (!entry) return;
      const [vertices, fullCount, accessor] = entry;
      const { count, bufferView } = doc.accessors[accessor];
      const offset = doc.bufferViews[bufferView].byteOffset;
      const View = vertices > 65535 ? Uint32Array : Uint16Array;
      if (
        geo.attributes.position.count !== vertices ||
        geo.index?.count !== fullCount ||
        start + offset + count * View.BYTES_PER_ELEMENT > data.byteLength
      )
        return;
      return new View(data, start + offset, count);
    };
  } catch {
    return;
  }
}

// Reuse one GPU index buffer per part. A clone of the original index order suffices
// for close-ups. Hysteresis prevents repeated uploads at the pinch threshold.
export function actorDetail(root: THREE.Group, id: string, read?: IndexLibrary) {
  const parts: { geo: THREE.BufferGeometry; near: THREE.TypedArray; far: Uint16Array | Uint32Array }[] = [];
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = false;
    const geo: THREE.BufferGeometry = o.geometry;
    const far = read?.(id + '/' + o.name, geo);
    if (far && geo.index) parts.push({ geo, near: geo.index.array.slice(), far });
  });
  let close = true;
  return (distance: number) => {
    if (close ? distance < 12 : distance > 10.8) return;
    close = !close;
    for (const { geo, near, far } of parts) {
      const order = close ? near : far;
      geo.index!.array.set(order);
      geo.index!.needsUpdate = true;
      geo.setDrawRange(0, order.length);
    }
  };
}

// Only keep the vertices used by the reduced building, wheel and foliage. Painting
// MUST precede compaction because the original vertex IDs determine the material.
export function compactPaintedMesh(mesh: THREE.Mesh) {
  const source: THREE.BufferGeometry = mesh.geometry;
  if (!source.index) return;
  const map = new Int32Array(source.attributes.position.count).fill(-1);
  let count = 0;
  const order = source.index.array;
  for (let i = 0; i < order.length; i++) {
    const id = order[i];
    if (map[id] === -1) map[id] = count++;
    order[i] = map[id];
  }
  const result = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(source.attributes)) {
    const size = attr.itemSize;
    const target = new THREE.BufferAttribute(
      new (attr.array.constructor as THREE.TypedArrayConstructor)(size * count),
      size,
      attr.normalized,
    );
    for (let i = 0; i < map.length; i++) {
      if (map[i] < 0) continue;
      for (let j = 0; j < size; j++) target.setComponent(map[i], j, attr.getComponent(i, j));
    }
    result.setAttribute(name, target);
  }
  result.setIndex(source.index);
  for (const g of source.groups) result.addGroup(g.start, g.count, g.materialIndex);
  mesh.geometry = result;
  source.dispose();
}
