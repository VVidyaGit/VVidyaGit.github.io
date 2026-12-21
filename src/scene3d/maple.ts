import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { preset, sources, type Library, type Source, type Choice } from './catalog';
import { exportLook, withDecor } from './export';
import { rack } from './mount';
import { decorations, type Equipment } from './decor';
import { actorDetail, type IndexLibrary } from './detail';
export * from './decor';
export * from './catalog';
export type Motion = 'Idle' | 'Walk' | 'Joy';

// Store references to the sources, never a permanent list of parsed scenes.
export function fileLibrary(base = './models/'): Source {
  return async (id, signal) => {
    const r = await fetch(base + id + '.glb', { signal });
    if (!r.ok) throw Error('无法读取 ' + id + '.glb');
    return r.arrayBuffer();
  };
}
export async function modelBytes(
  read: Source,
  value: Choice,
  signal?: AbortSignal,
  equipment: Equipment = {},
) {
  const base = await bodyBytes(read, value, signal);
  const ids = decorations(value, equipment);
  if (!ids.length) return base;
  return withDecor(base, value, ids, read, signal);
}
async function bodyBytes(read: Source, value: Choice, signal?: AbortSignal) {
  const ids = sources(value);
  if (ids.length === 1 && (typeof value === 'string' || value.hair !== 'Bob')) return read(ids[0], signal);
  const lib: Library = {};
  for (const id of ids) {
    if (signal?.aborted) throw new DOMException('cancelled', 'AbortError');
    lib[id] = await read(id, signal);
  }
  // Mix only the binary ranges we need before decoding textures or allocating GPU buffers.
  return exportLook(lib, value as Exclude<Choice, string>).arrayBuffer();
}
function animated(scene: T.Group, clips: T.AnimationClip[], value: Choice) {
  const pet = typeof value === 'string';
  const pieces = rack(scene, value);
  const mixer = new T.AnimationMixer(scene);
  const mats = new Set<T.Material>(),
    textures = new Set<T.Texture>(),
    skeletons = new Set<T.Skeleton>();
  const geo = new Set<T.BufferGeometry>();
  let face: T.Texture | undefined;
  scene.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    o.castShadow = o.receiveShadow = true;
    if (o instanceof T.SkinnedMesh) {
      skeletons.add(o.skeleton);
      o.frustumCulled = false;
    }
    geo.add(o.geometry);
    for (const mat of Array.isArray(o.material) ? o.material : [o.material]) {
      mats.add(mat);
      if (mat.map) textures.add(mat.map);
      if (o.name === 'Portrait') face = mat.map;
    }
  });
  const actions = Object.fromEntries(clips.map((c) => [c.name, mixer.clipAction(c)])) as Record<
    Motion,
    T.AnimationAction
  >;
  let current: Motion = 'Idle',
    elapsed = 0,
    lie = 0;
  actions.Idle.play();
  return {
    scene,
    pet,
    pieces,
    update(dt: number, motion: Motion, sleeping: boolean) {
      if (current !== motion) {
        actions[current].fadeOut(0.16);
        actions[motion].reset().fadeIn(0.16).play();
        current = motion;
      }
      elapsed += dt;
      mixer.update(dt);
      pieces.tick(elapsed, motion === 'Joy', sleeping);
      if (!pet) {
        lie = T.MathUtils.damp(lie, Number(sleeping), 10, dt);
        scene.rotation.x = -lie * Math.PI * 0.5;
        const blink = sleeping || elapsed % 4.62 > 4.5 || (elapsed % 4.62 > 2.26 && elapsed % 4.62 < 2.37);
        if (face) face.offset.x = blink ? 0.5 : 0;
      }
    },
    dispose() {
      pieces.dispose();
      scene.removeFromParent();
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      for (const s of skeletons) s.dispose();
      for (const g of geo) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of textures) {
        t.dispose();
        if (typeof ImageBitmap !== 'undefined' && t.image instanceof ImageBitmap) t.image.close();
      }
      scene.clear();
    },
  };
}
export async function createMaple(
  source: Source | Library = fileLibrary(),
  initial: Choice = preset('Sunny'),
  equipment: Equipment = {},
  detail?: Promise<IndexLibrary | undefined>,
) {
  let chooseDetail: ((distance: number) => void) | undefined;
  const read: Source = typeof source === 'function' ? source : async (id) => source[id]!;
  const loader = new GLTFLoader(),
    root = new T.Group();
  root.name = 'Maple';
  let current: ReturnType<typeof animated> | undefined;
  let request: AbortController | undefined,
    closed = false;
  let queue = Promise.resolve();
  let currentKey = '';
  // Serialize rapid taps. A superseded parse never enters the render tree.
  function equip(value: Choice, selection: Equipment = {}): Promise<void> {
    if (closed) return Promise.reject(new Error('Maple has been disposed'));
    request?.abort();
    request = new AbortController();
    const signal = request.signal;
    const ids = decorations(value, selection);
    const key = typeof value === 'string' ? value : [value.hair, value.outfit, value.shoes].join('/');
    const task = queue.then(async () => {
      if (signal.aborted) return;
      try {
        if (current && key === currentKey) {
          await current.pieces.swap(ids, read, loader, signal);
          if (detail)
            current.scene.traverse((node) => {
              node.castShadow = false;
            });
          return;
        }
        const bytes = await bodyBytes(read, value, signal);
        if (signal.aborted) return;
        const data = await loader.parseAsync(bytes, '');
        const next = animated(data.scene, data.animations, value);
        const low = await detail;
        try {
          await next.pieces.swap(ids, read, loader, signal);
        } catch (error) {
          next.dispose();
          throw error;
        }
        if (signal.aborted || closed) {
          next.dispose();
          return;
        }
        const idsForBody = sources(value);
        chooseDetail = detail
          ? actorDetail(next.scene, idsForBody[0], idsForBody.length === 1 ? low : undefined)
          : undefined;
        current?.dispose();
        current = next;
        currentKey = key;
        root.add(next.scene);
      } catch (error) {
        if (!signal.aborted) throw error;
      }
    });
    queue = task.catch(() => {});
    return task;
  }
  await equip(initial, equipment);
  function update(dt: number, motion: Motion = 'Idle', sleeping = false) {
    current?.update(dt, motion, sleeping);
    // WebGLRenderer updates the entire scene once, including both rigs.
  }
  return {
    root,
    update,
    setDistance(distance: number) {
      chooseDetail?.(distance);
    },
    equip,
    get pet() {
      return !!current?.pet;
    },
    updateAnimation(dt: number, walking: boolean, happyTimer: number, sleeping = false) {
      update(dt, sleeping ? 'Idle' : happyTimer > 0 ? 'Joy' : walking ? 'Walk' : 'Idle', sleeping);
    },
    dispose() {
      closed = true;
      request?.abort();
      current?.dispose();
      current = undefined;
      chooseDetail = undefined;
      root.removeFromParent();
    },
  };
}
export type MapleActor = Awaited<ReturnType<typeof createMaple>>;
