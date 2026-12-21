import * as THREE from 'three';
import { useGameStore } from '../store/useGameStore';
import type { FurnitureItem, PlacedFurniture } from '../types/game';
import { say } from '../components/common/toyActions';
import { playCelebrate, playClick, playErrorSoft, playPetHappy } from '../utils/sound';
import {
  getInteriorWalkHeight,
  walkTarget,
  LOFT_HEIGHT,
  LOFT_FRONT,
  LOFT_LEFT,
  GRID_ORIGIN_Z,
  GRID_ORIGIN_X,
  GRID_CELL_W,
  GRID_CELL_D,
} from './interiorWalk';
import { RoomRoutes } from './roomRoutes';
import { DollhousePlay, PlayPose, playEffects } from './dollhousePlay';
import { getRotatedFootprint, hasGridCollision, isLoftCell } from '../utils/roomCollision';
import { buildGirl3D, buildPet3D, type AnimatedActor3D } from './buildCharacters3D';
import { createMaple, fileLibrary, preset, type Look, type MapleActor, type Pet } from './maple';
import { buildInteriorRoom3D, CATALOG_MAP, ROOM_D, displayLayout } from './buildInteriorRoom';
import { loadExteriorFarm, type ExteriorFarm } from './loadExteriorFarm';
import { followPitch, liftCamera, overviewRadius } from './exteriorCamera';
import type { ExteriorLandmarks } from './exteriorLandmarks';
import { growth } from './garden3D';
import { contactShadow, disposeTree } from './objects';
import { isPerfHudEnabled, resolveGraphicsQuality, loadDetail } from './detail';
import { stageLight } from './lighting';
import { bindControls } from './controls';
import { createManorTextures } from './textures';

export type Excursion = Exclude<keyof ExteriorLandmarks, 'mailbox_spot'> | 'home';

export interface StageOptions {
  dusk: boolean;
  overview: boolean;
  blocked: boolean;
  editing: boolean;
  setEditing: (editing: boolean) => void;
  onPlot: (index: number) => void;
  onFurnitureInteract?: (placed: PlacedFurniture, item: FurnitureItem) => void;
}
interface StageUI extends StageOptions {
  selected: string | null;
  select: (id: string | null) => void;
  progress: (n: number) => void;
  report: (value: string) => void;
  fail: () => void;
}
type Drag = {
  placed: PlacedFurniture;
  item: FurnitureItem;
  start: THREE.Vector3;
  drop?: { x: number; y: number; blocked: boolean };
};
const state = useGameStore.getState;
const clamp = THREE.MathUtils.clamp;
const MAPLE_LOOKS: Record<string, Look> = {
  avatar_dress_sunny: 'Sunny',
  avatar_outfit_forest: 'Forest',
  avatar_outfit_sunflower: 'sunflower',
  avatar_outfit_sailor: 'sailor',
  avatar_outfit_raincoat: 'raincoat',
  avatar_outfit_chef: 'chef',
  avatar_outfit_bunny_pj: 'bunny_pj',
  avatar_outfit_strawberry: 'Rose',
  avatar_outfit_red_cape: 'red_cape',
  avatar_outfit_ballet: 'ballet',
  avatar_outfit_christmas: 'christmas',
  avatar_outfit_hanfu: 'hanfu',
  avatar_outfit_starry: 'starry',
  avatar_outfit_ice_princess: 'ice_princess',
  avatar_outfit_fairy_crown: 'fairy_crown',
};
const MAPLE_PETS: Record<string, Pet> = {
  orange_cat: 'orange_cat',
  baby_dino: 'baby_dino',
  white_bunny: 'white_bunny',
  corgi_pup: 'corgi_pup',
};

type StageActor = AnimatedActor3D & Pick<MapleActor, 'equip' | 'setDistance'>;
function wrapMapleActor(m: MapleActor, isPet = false): StageActor {
  const shadow = contactShadow(m.root, isPet ? 0.72 : 0.82, isPet ? 0.62 : 0.55, isPet ? 0.46 : 0.54);
  let zTex: THREE.CanvasTexture | undefined;
  let zMat: THREE.SpriteMaterial | undefined;
  let zzz: THREE.Sprite | undefined;
  if (!isPet) {
    const zCanvas = document.createElement('canvas');
    zCanvas.width = 64;
    zCanvas.height = 64;
    const zCtx = zCanvas.getContext('2d')!;
    zCtx.font = 'bold 42px sans-serif';
    zCtx.textAlign = 'center';
    zCtx.textBaseline = 'middle';
    zCtx.fillStyle = '#FFE89A';
    zCtx.strokeStyle = '#7A4F2B';
    zCtx.lineWidth = 4;
    zCtx.strokeText('Zzz', 32, 34);
    zCtx.fillText('Zzz', 32, 34);
    zTex = new THREE.CanvasTexture(zCanvas);
    zTex.colorSpace = THREE.SRGBColorSpace;
    zMat = new THREE.SpriteMaterial({ map: zTex, transparent: true, depthWrite: false });
    zzz = new THREE.Sprite(zMat);
    zzz.scale.set(0.52, 0.52, 1);
    zzz.visible = false;
    m.root.add(zzz);
  }
  let t = 0;
  return {
    root: m.root,
    equip: m.equip,
    setDistance: m.setDistance,
    updateAnimation(dt, walking, happyTimer, sleeping = false) {
      t += dt;
      m.updateAnimation(dt, walking, happyTimer, isPet ? false : sleeping);
      shadow.visible = isPet || !sleeping;
      if (zzz && zMat) {
        zzz.visible = sleeping;
        if (sleeping) {
          const zCycle = (t * 0.55) % 1;
          zzz.position.set(0.533 + Math.sin(t * 2.2) * 0.08, 0.429 + zCycle * 0.55, -1.134);
          zMat.opacity = Math.sin(zCycle * Math.PI) * 0.95;
        }
      }
    },
    dispose() {
      const sMat = shadow.material as THREE.MeshBasicMaterial;
      sMat.map?.dispose();
      sMat.dispose();
      shadow.geometry.dispose();
      shadow.removeFromParent();
      zTex?.dispose();
      zMat?.dispose();
      zzz?.removeFromParent();
      m.dispose();
    },
  };
}

export function createWorld(canvas: HTMLCanvasElement, ui: () => StageUI) {
  const quality = resolveGraphicsQuality();
  const exteriorLight = quality !== 'high';
  const interiorLight = quality === 'light';
  const useAntialias = quality === 'high' || quality === 'hybrid';
  const highDpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const targetRatioFor = (isInside: boolean) => (isInside ? (interiorLight ? 1 : highDpr) : exteriorLight ? 1 : highDpr);
  const showStats = isPerfHudEnabled();
  let sampleStart = 0,
    sampleFrames = 0;
  const detail = exteriorLight ? loadDetail() : undefined;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: useAntialias,
    alpha: false,
    powerPreference: 'low-power',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  let ratio = targetRatioFor(state().activeScene === 'interior_room');
  renderer.setPixelRatio(ratio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  let shadowAt = 0;
  // r187 的 PCFSoftShadowMap 已移除，渲染器会回退至同一 PCF 滤波器。
  renderer.shadowMap.type = Number(THREE.REVISION) >= 187 ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const lights = stageLight(scene, renderer, interiorLight);
  const camera = new THREE.PerspectiveCamera(46, 1, 0.08, 220);
  const ray = new THREE.Raycaster();
  const textures = createManorTextures();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  if (interiorLight) {
    for (const texture of Object.values(textures))
      if (texture instanceof THREE.Texture) texture.anisotropy = 1;
  } else if (exteriorLight) {
    for (const [k, texture] of Object.entries(textures)) {
      if (texture instanceof THREE.Texture) {
        const indoorTex = k === 'woodPlank' || k === 'woodBeam' || k === 'plasterWall';
        texture.anisotropy = Math.min(maxAniso, indoorTex ? 4 : 2);
      }
    }
  }
  // The loft and its editing helpers are only needed after entering the house.
  let room: ReturnType<typeof buildInteriorRoom3D>;
  const ripple = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 1, 36),
    new THREE.MeshBasicMaterial({
      color: 0xffd12d,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );
  ripple.rotation.x = -Math.PI / 2;
  ripple.visible = false;
  scene.add(ripple);
  let farm: ExteriorFarm | undefined;
  let disposed = false,
    frame = 0,
    inside = false,
    ready = false;
  let elapsed = 0,
    last = 0,
    dusk = ui().dusk ? 1 : 0;
  let drag: Drag | null = null;
  let goal: THREE.Vector3[] = [];
  let petRoute: THREE.Vector3[] = [];
  const routes = new RoomRoutes();
  let play: DollhousePlay | undefined;
  let effects: ReturnType<typeof playEffects> | undefined;
  const pose = new PlayPose();
  const dismount = new THREE.Vector3();
  let recovery = 0;
  let closeUp = 0;
  let nextPetPath = 0;
  let cookTimer: number | undefined;
  const girl = new THREE.Group(),
    pet = new THREE.Group();

  let visibleLayout: PlacedFurniture[] = [];
  scene.add(girl, pet);
  const yard = [new THREE.Vector3(-1.96, 0, 6.95), new THREE.Vector3(-2.79, 0, 6.66)];
  const house = [new THREE.Vector3(-2.0, 0, 2.2), new THREE.Vector3(-3.1, 0, 2.2)];
  let girlModel: AnimatedActor3D | undefined,
    fallbackGirlModel: AnimatedActor3D | undefined,
    mapleGirl: StageActor | undefined,
    petModel: AnimatedActor3D | undefined,
    fallbackPetModel: AnimatedActor3D | undefined,
    maplePet: StageActor | undefined;
  let outfit = '',
    skin = '',
    girlJoy = 0,
    petJoy = 0;
  let lastLayout: PlacedFurniture[] | undefined,
    lastSelection: string | null = null,
    lastDishes: Record<string, number> | undefined,
    lastArtwork: string | null | undefined;
  let plots = state().gardenPlots,
    growthAt = 0;
  const target = new THREE.Vector3(),
    focus = new THREE.Vector3();
  let yaw = 0,
    pitch = 0.22,
    zoom = 1,
    angle = 0,
    elevation = 0.22,
    radius = 16;
  let overview = ui().overview;
  let until = 0,
    nextFrame = 0,
    interval = 0;
  let slow = 0,
    fast = 0;
  let lastLight = -1;
  function wake() {
    until = performance.now() + 1050;
  }
  function resize() {
    wake();
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    last = 0;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  let previousOutfit: ReturnType<typeof state>['equippedAvatar'] | undefined;
  let previousPets: ReturnType<typeof state>['pets'] | undefined;
  function syncActors() {
    const { equippedAvatar, pets } = state();
    const show = !(inside && (ui().editing || state().activeDrawer === 'furniture'));
    girl.visible = show;
    pet.visible = show && !!petModel;
    if (previousOutfit === equippedAvatar && previousPets === pets) return;
    previousOutfit = equippedAvatar;
    previousPets = pets;
    const mapleLook: Look | undefined = equippedAvatar.dress ? MAPLE_LOOKS[equippedAvatar.dress] : 'Sunny';
    const useMapleGirl = Boolean(mapleLook && mapleGirl);
    const key = useMapleGirl
      ? ['maple', mapleLook, equippedAvatar.headwear, equippedAvatar.accessory].join('/')
      : ['proc', equippedAvatar.dress, equippedAvatar.headwear, equippedAvatar.accessory].join('/');
    if (key !== outfit) {
      if (useMapleGirl && mapleGirl && mapleLook) {
        if (fallbackGirlModel) {
          fallbackGirlModel.dispose();
          fallbackGirlModel = undefined;
        }
        void mapleGirl.equip(preset(mapleLook), equippedAvatar).catch((err) => {
          console.warn('[Maple3D] 切换服装或配饰失败：', key, err);
        });
        if (mapleGirl.root.parent !== girl) girl.add(mapleGirl.root);
        girlModel = mapleGirl;
      } else {
        mapleGirl?.root.removeFromParent();
        fallbackGirlModel?.dispose();
        fallbackGirlModel = buildGirl3D(equippedAvatar);
        if (exteriorLight)
          fallbackGirlModel.root.traverse((part) => {
            part.castShadow = false;
          });
        girl.add(fallbackGirlModel.root);
        girlModel = fallbackGirlModel;
      }
      outfit = key;
    }
    const companion = pets.find((p) => p.isActiveCompanion);
    const maplePetId: Pet | undefined = companion ? MAPLE_PETS[companion.speciesId] : undefined;
    const useMaplePet = Boolean(companion && maplePetId && maplePet);
    const next = !companion
      ? ''
      : useMaplePet
        ? 'maple:' + maplePetId + '/' + companion.equippedSkinId
        : 'proc:' + companion.speciesId + '/' + companion.equippedSkinId;
    if (next !== skin) {
      if (!inside && farm && next && !skin && pet.position.distanceTo(girl.position) > 3) {
        pet.position.copy(farm.surface.nearest(girl.position.x - 0.86, girl.position.z));
        petRoute = [];
      }
      if (!companion) {
        maplePet?.root.removeFromParent();
        fallbackPetModel?.dispose();
        fallbackPetModel = undefined;
        petModel = undefined;
      } else if (useMaplePet && maplePet && maplePetId) {
        if (fallbackPetModel) {
          fallbackPetModel.dispose();
          fallbackPetModel = undefined;
        }
        void maplePet.equip(maplePetId, companion).catch((err) => {
          console.warn('[Maple3D] 切换宠物或装饰失败：', next, err);
        });
        if (maplePet.root.parent !== pet) pet.add(maplePet.root);
        petModel = maplePet;
      } else {
        maplePet?.root.removeFromParent();
        fallbackPetModel?.dispose();
        fallbackPetModel = buildPet3D(companion.speciesId, companion.equippedSkinId);
        if (exteriorLight)
          fallbackPetModel.root.traverse((part) => {
            part.castShadow = false;
          });
        pet.add(fallbackPetModel.root);
        petModel = fallbackPetModel;
      }
      skin = next;
    }
    pet.visible = show && !!petModel;
  }
  function stopPlay(smooth = true) {
    window.clearTimeout(cookTimer);
    pose.restore();
    if (play) {
      const previous = girl.position.clone();
      play.end(girl);
      if (smooth && !girl.position.equals(previous)) {
        dismount.subVectors(previous, girl.position);
        recovery = 0.32;
      }
      play = undefined;
      goal = [];
      petRoute = [];
      effects?.();
    }
    if (!smooth) {
      recovery = 0;
      girlModel?.root.position.setScalar(0);
    }
  }
  function startPlay(placed: PlacedFurniture, item: FurnitureItem) {
    const f = room.furnitureMeshes.find((m) => m.userData.instanceId === placed.instanceId);
    if (!f) return;
    const same = play?.placed.instanceId === placed.instanceId && play.seated;
    stopPlay();
    if (same) {
      playClick();
      if (item.interactionKind === 'sleep') say('睡醒啦，精神满满去玩吧！');
      return;
    }
    play = new DollhousePlay(placed, item, f, routes, girl, ui().dusk);
    goal = play.route;
    if (play.kind === 'cook') {
      // 慢帧设备也不必等走完楼梯。切场景、开始拖动或中断行走都会撤销这次通知。
      const cooking = play;
      cookTimer = window.setTimeout(() => {
        if (
          play === cooking &&
          enabled() &&
          !ui().editing &&
          !controls.keys.size &&
          state().activeScene === 'interior_room' &&
          state().roomLayout === lastLayout
        )
          notifyFurniture(true);
      }, 1050);
    }
    if (play.approach) {
      petRoute = routes.path(pet.position, play.petTarget);
      playClick();
    }
    girlJoy = petJoy = 0;
    wake();
  }
  function notifyFurniture(timeout = false) {
    if (!play || play.sent || (!timeout && !play.due)) return;
    window.clearTimeout(cookTimer);
    const { placed, item } = play;
    play.sent = true;
    if (play.sleeping) playPetHappy();
    ui().onFurnitureInteract?.(placed, item);
  }
  function syncRoom() {
    const { roomLayout, activeDrawer, inventory } = state();
    const selected = ui().editing ? ui().selected : null;
    if (roomLayout !== lastLayout || selected !== lastSelection) {
      stopPlay(false);
      goal = [];
      petRoute = [];
      visibleLayout = displayLayout(roomLayout);
      room.syncFurniture(visibleLayout, selected);
      renderer.shadowMap.needsUpdate = true;
      if (roomLayout !== lastLayout) {
        routes.sync(room.furnitureMeshes);
        routes.unstick(girl.position);
        routes.unstick(pet.position);
      }
      lastLayout = roomLayout;
      lastSelection = selected;
    }
    if (inventory.cookedDishes !== lastDishes) {
      room.syncTableDishes(inventory.cookedDishes);
      lastDishes = inventory.cookedDishes;
    }
    const artwork = inventory.easelArtworkDataUrl ?? null;
    if (artwork !== lastArtwork) {
      room.syncEaselArtwork(artwork);
      lastArtwork = artwork;
      wake();
    }
    room.setGridVisible(ui().editing || activeDrawer === 'furniture');
  }
  const enabled = () =>
    ready && !ui().blocked && !state().activeDrawer && !state().parentModeOpen && !document.hidden;

  function project(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2),
      camera,
    );
  }
  function pick() {
    const objects: THREE.Object3D[] = inside
      ? [...room.interactiveMeshes, ...room.furnitureMeshes]
      : farm
        ? [farm.garden.root, ...farm.scenery.targets, ...(camera.position.z > 1 ? [farm.door] : [])]
        : [];
    if (girl.visible) objects.push(girl);
    if (pet.visible) objects.push(pet);
    return ray.intersectObjects(objects, true).find(({ object }) => {
      for (let p: THREE.Object3D | null = object; p; p = p.parent) if (!p.visible) return false;
      return true;
    });
  }
  function belongs(o: THREE.Object3D, root: THREE.Object3D) {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === root) return true;
    return false;
  }
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const wall = new THREE.Plane(new THREE.Vector3(0, 0, 1), ROOM_D / 2 - 0.14);
  const upper = new THREE.Plane(new THREE.Vector3(0, 1, 0), -LOFT_HEIGHT);
  function dragPoint(item: FurnitureItem) {
    const p = new THREE.Vector3();
    if (item.layer === 'wall_back') return ray.ray.intersectPlane(wall, p);
    if (
      ray.ray.intersectPlane(upper, p) &&
      p.x >= LOFT_LEFT &&
      p.x <= -GRID_ORIGIN_X &&
      p.z >= GRID_ORIGIN_Z &&
      p.z <= LOFT_FRONT
    )
      return p;
    return ray.ray.intersectPlane(floor, p);
  }
  function begin(e: PointerEvent) {
    wake();
    if (!inside) return;
    project(e);
    const hit = pick();
    if (!hit) return;
    const id = hit.object.userData.instanceId;
    const placed = visibleLayout.find((p) => p.instanceId === id);
    if (!placed) return;
    const item = CATALOG_MAP.get(placed.itemId);
    if (!item) return;
    drag = { placed, item, start: hit.point };
  }
  function select(placed: PlacedFurniture) {
    stopPlay(false);
    ui().select(placed.instanceId);
    ui().setEditing(true);
  }
  function move(e: PointerEvent, dx: number, dy: number) {
    wake();
    if (!drag) {
      yaw -= dx * 0.006;
      if (inside) yaw = clamp(yaw, -0.56, 0.56);
      pitch = clamp(pitch + dy * 0.005, inside ? 0.31 : 0.13, 1.17);
      return;
    }
    project(e);
    const { item, placed, start } = drag;
    if (!drag.drop) select(placed);
    const point = dragPoint(item);
    if (!point) {
      drag.drop = undefined;
      room.setDragPreview(null);
      return;
    }
    // 用被抓取的三维表面定位手指在占格中的偏移。高床头不会投到后一排。
    const { gridW: effW, gridH: effH } = getRotatedFootprint(item, placed.rotation);
    const gx = (start.x - GRID_ORIGIN_X) / GRID_CELL_W - placed.x;
    const gy = (start.z - GRID_ORIGIN_Z) / GRID_CELL_D - placed.y;
    const x = Math.round((point.x - GRID_ORIGIN_X) / GRID_CELL_W - clamp(gx, 0.5, effW - 0.5));
    const y =
      item.layer === 'wall_back'
        ? 0
        : Math.round((point.z - GRID_ORIGIN_Z) / GRID_CELL_D - clamp(gy, 0.5, effH - 0.5));
    const blocked =
      (item.layer !== 'wall_back' && isLoftCell(x, y) !== point.y > LOFT_HEIGHT / 2) ||
      hasGridCollision(
        { item, instanceId: placed.instanceId, x, y, rotation: placed.rotation },
        visibleLayout,
        CATALOG_MAP,
      );
    drag.drop = { x, y, blocked };
    room.setDragPreview({ layer: item.layer, gridW: effW, gridH: effH, ...drag.drop });
  }
  function cancel() {
    drag = null;
    room?.setDragPreview(null);
  }
  const up = new THREE.Vector3(0, 0, 1);
  const normal = new THREE.Vector3();
  function showRipple(p: THREE.Vector3) {
    if (!inside && farm) {
      const { height: h } = farm.surface;
      normal.set(h(p.x - 0.18, p.z) - h(p.x + 0.18, p.z), 0.36, h(p.x, p.z - 0.18) - h(p.x, p.z + 0.18));
      ripple.quaternion.setFromUnitVectors(up, normal.normalize());
    } else ripple.rotation.set(-Math.PI / 2, 0, 0);
    ripple.position.copy(p);
    ripple.position.y = height(p) + 0.078;
    ripple.material.opacity = 1;
    ripple.visible = true;
  }
  function explore(point: THREE.Vector3) {
    if (!farm) return;
    goal = farm.surface.path(girl.position, point);
    if (goal.length) showRipple(goal[goal.length - 1]);
    wake();
  }
  function visit(place: Excursion) {
    if (!enabled() || inside || !farm) return;
    playClick();
    if (place === 'home') {
      controls.reset();
      goal = [];
      petRoute = [];
      girl.position.copy(farm.surface.nearest(-2, 3.6));
      pet.position.copy(farm.surface.nearest(-2.95, 3.55));
      girl.rotation.y = pet.rotation.y = 0.12;
      yaw = 0;
      pitch = overview ? 1.02 : 0.26;
      zoom = 1;
      aim(0, true);
      showRipple(girl.position);
      say('到家啦！小菜园就在旁边。');
      wake();
      return;
    }
    const { label, interactPoint: p } = farm.landmarks[place];
    explore(new THREE.Vector3(p.x, p.y, p.z));
    say('一起去' + label + '吧！');
  }
  async function tap(e: PointerEvent) {
    project(e);
    const ground = ray.intersectObjects(inside ? room.walkSurfaces : (farm?.touchSurfaces ?? []), false)[0];
    const hit = pick();
    const obj = hit && (inside || !ground || hit.distance <= ground.distance + 0.05) ? hit.object : undefined;
    const s = state();
    if (obj) {
      const { plotIndex, action } = obj.userData;
      const stop = !inside && farm?.scenery.activate(obj);
      if (stop) {
        explore(stop.destination);
        playPetHappy();
        say(stop.message);
      } else if (action === 'exit_room' || (farm && belongs(obj, farm.door))) {
        playClick();
        s.setActiveScene(inside ? 'exterior_manor' : 'interior_room');
        say(inside ? '回到暖阳小院啦！' : '走进暖暖的小屋啦！');
      } else if (typeof plotIndex === 'number') {
        const plot = s.gardenPlots.find((p) => p.plotIndex === plotIndex);
        if (plot && growth(plot).isRipe) {
          const result = await s.harvestPlot(plotIndex);
          if (result.ok) {
            girlJoy = 0.64;
            playCelebrate();
          }
          say(result.message);
        } else {
          playClick();
          ui().onPlot(plotIndex);
          s.setActiveDrawer('garden');
          say('看看第' + (plotIndex + 1) + '块菜地吧！');
        }
      } else if (belongs(obj, girl)) {
        if (play?.seated) {
          const sleeping = play.sleeping;
          stopPlay();
          playClick();
          if (sleeping) say('起床啦！今天也要元气满满哦！');
        } else {
          girlJoy = 0.64;
          playClick();
          say('你好呀，' + s.profile.name + '！点点地面，一起去散步吧！');
        }
      } else if (belongs(obj, pet)) {
        const active = s.pets.find((p) => p.isActiveCompanion);
        if (active) {
          petJoy = 0.54;
          playPetHappy();
          say((await s.petTouchInteract(active.speciesId)).message);
        }
      }
      return;
    }
    if (ui().editing) {
      ui().select(null);
      return;
    }
    if (!inside && farm) {
      const p = ground?.point ?? ray.ray.intersectPlane(floor, new THREE.Vector3());
      if (p) explore(p);
      return;
    }
    if (!ground) return;
    stopPlay();
    const p = walkTarget(ground.point, ground.object, room.floorPlane);
    goal = routes.path(girl.position, p);
    if (goal.length) showRipple(p);
  }
  const saveError = () => say('暂时没能保存，请稍后再试哦。');
  function end(e: PointerEvent, tapped: boolean) {
    const current = drag;
    cancel();
    if (!current) {
      if (tapped) void tap(e).catch(saveError);
      return;
    }
    const { placed, item, drop } = current;
    if (tapped && !ui().editing && !state().activeDrawer) {
      startPlay(placed, item);
    } else if (tapped) {
      select(placed);
      playClick();
      say('选好了' + item.name + '，拖动它试试吧！');
    } else if (drop) {
      if (drop.blocked) {
        playErrorSoft();
        say('这里放不下，换个空位吧！');
      } else
        void state()
          .movePlacedFurniture(placed.instanceId, drop.x, drop.y)
          .then((result) => {
            if (result.ok) playClick();
            say(result.message);
          })
          .catch(saveError);
    }
  }
  const controls = bindControls(canvas, {
    enabled,
    start: begin,
    drag: move,
    end,
    cancel,
    zoom: (ratio) => {
      wake();
      zoom = clamp(zoom * ratio, inside ? 0.51 : 0.28, !inside && overview ? 1.12 : 1.65);
    },
    jump: () => {
      if (!ui().editing) {
        if (play) stopPlay();
        else girlJoy = 0.64;
      }
    },
  });

  function height(p: THREE.Vector3) {
    return inside ? getInteriorWalkHeight(p.x, p.z) : (farm?.surface.height(p.x, p.z) ?? 0);
  }
  function canWalk(x: number, z: number) {
    return inside ? routes.canWalk(x, z) : !!farm?.surface.canWalk(x, z);
  }
  function step(actor: THREE.Group, dx: number, dz: number, dt: number) {
    const p = actor.position;
    const reachable = (x: number, z: number) =>
      inside ? canWalk(x, z) : farm!.surface.clear(p.x, p.z, x, z);
    if (!reachable(p.x + dx, p.z + dz)) {
      if (dx && reachable(p.x + dx, p.z)) dz = 0;
      else if (dz && reachable(p.x, p.z + dz)) dx = 0;
      else return false;
    }
    if (Math.abs(dx) + Math.abs(dz) < 0.00001) return false;
    const turn = Math.atan2(dx, dz) - actor.rotation.y;
    actor.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 14));
    p.x += dx;
    p.z += dz;
    p.y = height(p);
    return true;
  }
  function walk(dt: number) {
    const pressed = (k: string, k2: string) => Number(controls.keys.has(k) || controls.keys.has(k2));
    const side = pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft');
    const front = pressed('KeyW', 'ArrowUp') - pressed('KeyS', 'ArrowDown');
    let moving = false,
      following = false;
    const p = girl.position,
      q = pet.position;
    if (side || front) {
      if (play) stopPlay();
      goal = [];
      const dist = (dt * 3.6) / Math.hypot(side, front);
      moving = step(
        girl,
        (side * Math.cos(angle) - front * Math.sin(angle)) * dist,
        (-side * Math.sin(angle) - front * Math.cos(angle)) * dist,
        dt,
      );
    } else if (goal.length) {
      const dest = goal[0],
        dx = dest.x - p.x,
        dz = dest.z - p.z;
      const len = Math.hypot(dx, dz);
      const speed = play ? (play.kind === 'cook' ? 6.2 : 4.66) : 3.55;
      const ratio = Math.min(1, (speed * dt) / Math.max(0.001, len));
      moving = step(girl, dx * ratio, dz * ratio, dt);
      if (!moving && len > 0.001) {
        goal = [];
        if (play) play.exit.copy(p);
      } else if (len <= speed * dt + 0.00001) goal.shift();
    }
    if (play) {
      const previous = play.t;
      play.tick(dt, girl, goal.length === 0);
      if (previous < 0 && play.t >= 0 && play.kind === 'dine') {
        girlJoy = 0.64;
        petJoy = 0.54;
      }
      notifyFurniture();
      if (play.finished) stopPlay();
    }
    if (inside && petModel) {
      const waitBy = play?.approach;
      const dest = waitBy ? play!.petTarget : p;
      const dist = q.distanceTo(dest);
      const direct = routes.clear(q, dest);
      if (direct) petRoute.length = 0;
      else if (!petRoute.length && !waitBy && dist > 0.8 && elapsed >= nextPetPath) {
        petRoute = routes.path(q, dest);
        nextPetPath = elapsed + 0.24;
      }
      const via = petRoute[0] ?? dest;
      const vx = via.x - q.x,
        vz = via.z - q.z,
        len = Math.hypot(vx, vz);
      const stride = Math.min(dt * (waitBy ? 5.19 : 4.38), len, direct && !waitBy ? dist - 0.76 : len);
      if (stride > 0.001 && (direct || petRoute.length))
        following = step(pet, (vx * stride) / len, (vz * stride) / len, dt);
      if (petRoute.length && (stride >= len - 0.00001 || !following)) petRoute.shift();
      if (waitBy && !following) {
        const turn = Math.atan2(p.x - q.x, p.z - q.z) - pet.rotation.y;
        pet.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 8));
      }
    } else if (!inside && petModel && farm) {
      // 看得见就跟随；拐弯后沿缓存的安全路点追上，直到能直走再抄近路。
      const dist = Math.hypot(p.x - q.x, p.z - q.z);
      const direct = farm.surface.clear(q.x, q.z, p.x, p.z);
      if (direct) petRoute.length = 0;
      else if (!petRoute.length) petRoute = farm.surface.path(q, p);
      const via = petRoute[0] ?? p;
      const vx = via.x - q.x,
        vz = via.z - q.z,
        len = Math.hypot(vx, vz);
      const stride = Math.min(dt * (4.7 + Math.min(2, Math.max(0, dist - 2))), direct ? len - 1.13 : len);
      if (stride > 0.001) following = step(pet, (vx * stride) / len, (vz * stride) / len, dt);
      if (!direct && (stride >= len - 0.00001 || !following)) petRoute.shift();
    }
    girlJoy = Math.max(0, girlJoy - dt);
    petJoy = Math.max(0, petJoy - dt);
    pose.restore();
    girlModel?.updateAnimation(dt, moving, girlJoy, play?.sleeping);
    petModel?.updateAnimation(dt, following, petJoy);
    if (play && play.t >= 0 && girlModel) {
      const k = THREE.MathUtils.smoothstep(play.t, 0, 0.39) * play.f.weight;
      pose.apply(girlModel.root, play.kind, play.t, k);
      if (petModel && play.kind === 'sit' && !following) pose.cuddle(petModel.root, play.t, k);
    }
    if (recovery && girlModel) {
      recovery = Math.max(0, recovery - dt);
      const k = THREE.MathUtils.smoothstep(recovery, 0, 0.32);
      const offset = girlModel.root.position;
      offset
        .copy(dismount)
        .applyAxisAngle(THREE.Object3D.DEFAULT_UP, -girl.rotation.y)
        .multiplyScalar(k / Math.max(0.1, girl.scale.x));
      offset.y += (0.193 / Math.max(0.1, girl.scale.y)) * Math.sin(Math.PI * k);
    }
  }

  function aim(dt: number, instant: boolean) {
    if (drag?.drop) return;
    const full = overview || ui().editing;
    if (inside) {
      // 坐稳后轻缓拉近。全景、编辑以及手动缩放优先。
      const framing = !full && play?.seated && play.t > 0.1 ? clamp(1 - Math.abs(zoom - 1) * 3, 0, 1) : 0;
      closeUp = instant || full ? 0 : THREE.MathUtils.damp(closeUp, framing, 2.95, dt);
      if (full) focus.set(0, ui().editing && canvas.clientHeight < 900 ? 2.62 : 2.02, 0);
      else {
        const follow = clamp((1 - zoom) * 2, 0, 1);
        focus.set(
          girl.position.x * (0.08 + follow * 0.79),
          2.06 + follow * (girl.position.y - 1.22),
          girl.position.z * (0.12 + follow * 0.76),
        );
        if (closeUp > 0.001)
          focus.lerp(
            offset.set(girl.position.x, girl.position.y + 0.74, girl.position.z - 0.21),
            closeUp * 0.89,
          );
      }
    } else {
      const follow = clamp((zoom - 0.3) / 0.7, 0, 1);
      focus.set(
        girl.position.x - Math.sin(yaw) * zoom,
        girl.position.y + 1 + 1.2 * follow,
        girl.position.z - Math.cos(yaw) * zoom,
      );
      // 全景放大时逐渐回到女孩所在的位置，避免只能看到地图中央。
      if (full)
        focus.lerp(
          offset.set(Math.sin(yaw) * 2.6, 1.25, Math.cos(yaw) * 2.6),
          clamp((zoom - 0.35) / 0.65, 0, 1),
        );
    }
    const ease = instant ? 1 : 1 - Math.exp(-dt * 10);
    const size = inside ? (full ? 24.8 : 24.0 - 11.5 * closeUp) : 15.5;
    const distance =
      !inside && full
        ? overviewRadius(camera.aspect, camera.fov, yaw)
        : size * Math.max(1, 1.31 / camera.aspect);
    target.lerp(focus, ease);
    radius += (distance * zoom - radius) * ease;
    angle += (yaw - angle) * ease;
    const desiredPitch = inside || full ? pitch : followPitch(girl.position, angle, pitch, radius);
    elevation += (desiredPitch - elevation) * ease;
    const reach = radius * Math.cos(elevation);
    offset.set(Math.sin(angle) * reach, Math.sin(elevation) * radius, Math.cos(angle) * reach);
    camera.position.copy(target).add(offset);
    if (!inside && farm) liftCamera(camera.position, farm.surface.height);
    camera.lookAt(target);
    if (!inside) farm?.updateSight(camera, girl.position);
  }
  const offset = new THREE.Vector3();

  function changeScene(next: boolean) {
    stopPlay(false);
    if (ready) {
      const [a, b] = inside ? house : yard;
      a.copy(girl.position);
      b.copy(pet.position);
    }
    inside = next;
    petRoute = [];
    controls.reset();
    goal = [];
    ripple.visible = false;
    const [a, b] = inside ? house : yard;
    girl.position.copy(a);
    pet.position.copy(b);
    girl.position.y = height(a);
    pet.position.y = height(b);
    girl.scale.setScalar(1.2);
    pet.scale.copy(girl.scale);
    girl.rotation.y = 0.12;
    pet.rotation.y = 0.3;
    if (inside && !room) {
      room = buildInteriorRoom3D(textures, interiorLight);
      effects = playEffects(room.root, interiorLight);
    }
    const nextRatio = targetRatioFor(inside);
    if (nextRatio !== ratio) {
      ratio = nextRatio;
      renderer.setPixelRatio(ratio);
    }
    slow = fast = 0;
    // Detach the inactive tree so WebGLRenderer skips its world matrix updates too.
    if (room) room.root.removeFromParent();
    farm!.root.removeFromParent();
    scene.add(inside ? room.root : farm!.root);
    yaw = 0;
    pitch = inside ? 0.526 : overview ? 1.02 : 0.26;
    zoom = 1;
    aim(0, true);
  }
  let wasEnabled = false;
  let wasEditing = false;
  let shelfOpen = false;
  let paused = false;
  let contextLost = false;
  function onLost(event: Event) {
    event.preventDefault();
    contextLost = true;
    cancelAnimationFrame(frame);
    controls.reset();
  }
  function onRestored() {
    contextLost = false;
    renderer.shadowMap.needsUpdate = true;
    resume();
  }
  function resume() {
    cancelAnimationFrame(frame);
    last = nextFrame = 0;
    if (!document.hidden && !disposed && !contextLost) {
      wake();
      frame = requestAnimationFrame(render);
    }
  }
  document.addEventListener('visibilitychange', resume);
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  function render(now: number) {
    if (disposed || document.hidden || contextLost) return;
    frame = requestAnimationFrame(render);
    const s = state(),
      options = ui();
    const next = s.activeScene === 'interior_room';
    if (!farm) return;
    // Keep the house visible behind the furniture shelf and repaint only when it changes.
    const blocked = !!s.activeDrawer || s.parentModeOpen || options.blocked;
    const shelf = s.activeDrawer === 'furniture';
    const repaintShelf = shelf && (!shelfOpen || s.roomLayout !== lastLayout || !inside || !last);
    shelfOpen = shelf;
    if (blocked && !paused) {
      controls.reset();
      if (inside && (shelf || !play?.sent)) stopPlay(false);
      if (!play) goal = [];
      paused = true;
    } else if (!blocked && paused) {
      paused = false;
      last = nextFrame = 0;
      wake();
    }
    if (ready && blocked && !repaintShelf && next === inside && last) return;
    const changed = !ready || inside !== next;
    if (changed) {
      changeScene(next);
      wake();
    }
    if (
      overview !== options.overview ||
      options.editing !== wasEditing ||
      options.dusk !== Boolean(Math.round(dusk)) ||
      controls.keys.size ||
      (play && play.t < 6) ||
      recovery ||
      goal.length ||
      drag ||
      girlJoy ||
      petJoy ||
      ripple.visible
    )
      until = now + 1050;
    const busy = now < until;
    const sceneLight = inside ? interiorLight : exteriorLight;
    const period = 1000 / (busy ? (sceneLight ? 30 : 60) : sceneLight ? 15 : 30);
    const forced = changed || period !== interval || repaintShelf || !last;
    if (!forced && now + 1 < nextFrame) return;
    // Deadline accumulation avoids a 30 -> 20 fps drop from a single late vsync.
    nextFrame = (forced || now - nextFrame >= period ? now : nextFrame) + period;
    interval = period;
    const gap = last ? now - last : period;
    if (exteriorLight && busy && !forced && gap < 500) {
      const highTarget = targetRatioFor(inside);
      const lowTarget = inside && !interiorLight ? Math.min(highTarget, 1.25) : 0.85;
      const slowThresh = inside && !interiorLight ? 54 : 44;
      slow = gap > slowThresh ? slow + 1 : Math.max(0, slow - 1);
      fast = gap <= 38 ? fast + 1 : 0;
      if ((ratio > lowTarget && slow >= 10) || (ratio < highTarget && fast >= 180)) {
        ratio = ratio > lowTarget ? lowTarget : highTarget;
        renderer.setPixelRatio(ratio);
        slow = fast = 0;
      }
    } else slow = fast = 0;
    // Keep movement stable when the first touch wakes the 15 Hz idle loop.
    const dt = Math.min(0.08, Math.max(0, (forced ? period : gap) / 1000));
    last = now;
    elapsed += dt;
    if (overview !== options.overview) {
      overview = options.overview;
      zoom = 1;
      yaw = 0;
      pitch = inside ? (overview ? 0.62 : 0.526) : overview ? 1.02 : 0.26;
    }
    if (inside && options.editing && !wasEditing) stopPlay(false);
    if (options.editing && !wasEditing && inside && !drag) {
      yaw = 0;
      pitch = 0.59;
      zoom = 1;
    }
    wasEditing = options.editing;
    const active = enabled() && !options.editing;
    if (!enabled() && wasEnabled) controls.reset();
    wasEnabled = enabled();
    if (!active && !play) goal = [];
    syncActors();
    if (inside) syncRoom();
    else if (farm && (changed || s.gardenPlots !== plots || now >= growthAt)) {
      plots = s.gardenPlots;
      growthAt = now + 1000;
      farm.garden.sync(plots);
    }
    if (active) walk(dt);
    else if (!options.editing) {
      girlModel?.updateAnimation(dt, false, 0, play?.sleeping);
      petModel?.updateAnimation(dt, false, 0);
    }
    if (ripple.visible) {
      ripple.material.opacity = Math.max(0, ripple.material.opacity - dt * 1.72);
      ripple.scale.setScalar(0.15 + (1 - ripple.material.opacity) * 0.63);
      ripple.visible = ripple.material.opacity > 0;
    }
    dusk = THREE.MathUtils.damp(dusk, Number(options.dusk), 5, dt);
    if (Math.abs(dusk - Number(options.dusk)) < 0.001) dusk = Number(options.dusk);
    lights.update(inside, dusk);
    if (inside) {
      room.update(elapsed, dusk);
      effects?.(play);
    } else farm?.update(dt, elapsed, dusk, girl.position, overview);
    aim(dt, changed);
    if (exteriorLight) {
      mapleGirl?.setDistance(inside ? 0 : camera.position.distanceTo(girl.position));
      maplePet?.setDistance(inside ? 0 : camera.position.distanceTo(pet.position));
    }
    // Moving actors use soft contact shadows on tablets. A stationary sun and
    // static scenery can share a depth pass until a placement or light changes.
    const lightChanged = dusk !== lastLight && (dusk === 0 || dusk === 1 || now >= shadowAt);
    if (changed || lightChanged || (quality === 'high' && (now >= shadowAt || drag))) {
      renderer.shadowMap.needsUpdate = true;
      lastLight = dusk;
      shadowAt = now + (exteriorLight ? 180 : busy ? 67 : 250);
    }
    renderer.render(scene, camera);
    if (showStats) {
      if (!sampleStart || forced) {
        sampleStart = now;
        sampleFrames = 0;
      } else {
        sampleFrames++;
        if (now - sampleStart >= 1000) {
          const fps = ((1000 * sampleFrames) / (now - sampleStart)).toFixed(1);
          const qualityTag =
            quality === 'high'
              ? '全局高清'
              : quality === 'light'
                ? '极速流畅'
                : quality === 'hybrid'
                  ? inside
                    ? '混合高清·室内'
                    : '混合高清·室外'
                  : inside
                    ? '混合省电·室内'
                    : '混合省电·室外';
          options.report(
            [
              qualityTag,
              busy ? '操作' : '待机',
              fps + ' FPS',
              canvas.width + '×' + canvas.height,
            ].join(' · '),
          );
          sampleStart = now;
          sampleFrames = 0;
        }
      }
    }
    if (!ready) {
      ready = true;
      options.progress(100);
    }
  }
  const mapleRead = fileLibrary(import.meta.env.BASE_URL + 'assets/models/maple/');
  const initAvatar = state().equippedAvatar;
  const initLook: Look = (initAvatar.dress && MAPLE_LOOKS[initAvatar.dress]) || 'Sunny';
  void createMaple(mapleRead, preset(initLook), initAvatar, detail)
    .then((loaded) => {
      if (disposed) {
        loaded.dispose();
        return;
      }
      mapleGirl = wrapMapleActor(loaded, false);
      outfit = '';
      previousOutfit = undefined;
      syncActors();
    })
    .catch((err) => {
      console.warn('[Maple3D] 高精人物加载失败，已自动回退程序化人物：', err);
    });
  const initCompanion = state().pets.find((p) => p.isActiveCompanion);
  const initPet: Pet = (initCompanion && MAPLE_PETS[initCompanion.speciesId]) || 'orange_cat';
  void createMaple(mapleRead, initPet, initCompanion, detail)
    .then((loaded) => {
      if (disposed) {
        loaded.dispose();
        return;
      }
      maplePet = wrapMapleActor(loaded, true);
      skin = '';
      previousPets = undefined;
      syncActors();
    })
    .catch((err) => {
      console.warn('[Maple3D] 高精宠物加载失败，已自动回退程序化宠物：', err);
    });
  void loadExteriorFarm(
    textures,
    (n) => {
      if (!disposed) ui().progress(n);
    },
    exteriorLight,
    detail ?? Promise.resolve(undefined),
  )
    .then((loaded) => {
      if (disposed) {
        disposeTree(loaded.root);
        return;
      }
      farm = loaded;
      wake();
    })
    .catch(() => {
      if (!disposed) ui().fail();
    });
  frame = requestAnimationFrame(render);
  return {
    visit,
    dispose() {
      disposed = true;
      window.clearTimeout(cookTimer);
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', resume);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      controls.dispose();
      lights.dispose();
      mapleGirl?.dispose();
      fallbackGirlModel?.dispose();
      maplePet?.dispose();
      fallbackPetModel?.dispose();

      if (farm && !farm.root.parent) disposeTree(farm.root);
      if (room && !room.root.parent) disposeTree(room.root);
      disposeTree(scene);
      textures.dispose();
      renderer.dispose();
    },
  };
}
