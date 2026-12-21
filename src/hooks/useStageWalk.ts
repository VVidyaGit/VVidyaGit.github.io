/**
 * ============================================================================
 * 暖阳童话庄园 · 2.5D 点地自由漫游 + 随行宠物紧跟 + 近大远小景深引擎
 * ============================================================================
 * - 面向 4~6 岁儿童与老 iPad Air 2：点地面任意可走区域，小女孩立刻蹦蹦跳跳走过去，
 *   随行小宠物在身后屁颠屁颠跟着跑；同时兼容桌面键盘 WASD / 方向键漫游；
 * - 严格限制在可走区域（石板路/前院/彩木桥 & 室内木地板），不会飞到天上或穿墙；
 * - 零 WebGL、纯 60fps requestAnimationFrame，老 iPad 丝滑不发烫。
 * ============================================================================
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActiveScene } from '../types/game';
import { EXTERIOR_ANCHORS, INTERIOR_ANCHORS } from '../data/assetManifest';
import { playStep } from '../utils/sound';

export interface WalkActor {
  x: number;
  y: number;
  facingLeft: boolean;
  walking: boolean;
  scale: number;
}

export interface TapRipple {
  id: number;
  x: number;
  y: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** 根据场景约束可走区域，确保人物始终脚踏实地走在路/草地/桥/木地板上 */
function clampWalkTarget(scene: ActiveScene, rawX: number, rawY: number): { x: number; y: number } {
  if (scene === 'exterior_manor') {
    const x = clamp(rawX, 10, 90);
    // 左边土路靠上一点可走，中间避开房屋墙体，右边彩木桥区走在桥面上
    let minY = 67;
    let maxY = 89;
    if (x < 34) {
      minY = 60;
      maxY = 74; // 避开左下角菜地主体，走在菜地上沿小路
    } else if (x > 64) {
      minY = 70;
      maxY = 82; // 稳稳走在彩木拱桥面上，不掉进溪水里
    }
    const y = clamp(rawY, minY, maxY);
    return { x, y };
  }

  // interior_room：宽敞的中央木地板区域
  const x = clamp(rawX, 20, 81);
  let minY = 52;
  const maxY = 81;
  // 避开左侧石阶拱门区
  if (x < 29) minY = 65;
  // 避开右上方实木楼梯与阁楼底座
  if (x > 54) minY = 58;
  const y = clamp(rawY, minY, maxY);
  return { x, y };
}

/** 2.5D 近大远小景深缩放 */
function computeDepthScale(scene: ActiveScene, y: number): number {
  if (scene === 'exterior_manor') {
    const t = clamp((y - 60) / 29, 0, 1);
    return 0.86 + t * 0.24;
  }
  const t = clamp((y - 52) / 29, 0, 1);
  return 0.88 + t * 0.2;
}

export function useStageWalk(scene: ActiveScene, enabled: boolean) {
  const startGirl =
    scene === 'exterior_manor' ? EXTERIOR_ANCHORS.girlFoot : INTERIOR_ANCHORS.girlFoot;
  const startPet =
    scene === 'exterior_manor' ? EXTERIOR_ANCHORS.petFoot : INTERIOR_ANCHORS.petFoot;

  const [girl, setGirl] = useState<WalkActor>({
    x: startGirl.xPct,
    y: startGirl.yPct,
    facingLeft: false,
    walking: false,
    scale: computeDepthScale(scene, startGirl.yPct),
  });
  const [pet, setPet] = useState<WalkActor>({
    x: startPet.xPct,
    y: startPet.yPct,
    facingLeft: false,
    walking: false,
    scale: computeDepthScale(scene, startPet.yPct),
  });
  const [ripple, setRipple] = useState<TapRipple | null>(null);

  const girlRef = useRef(girl);
  const petRef = useRef(pet);
  const targetRef = useRef<{ x: number; y: number } | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const lastStepSoundRef = useRef(0);
  const sceneRef = useRef(scene);
  sceneRef.current = scene;

  // 切换场景时重置到对应门口站位
  useEffect(() => {
    const gStart =
      scene === 'exterior_manor' ? EXTERIOR_ANCHORS.girlFoot : INTERIOR_ANCHORS.girlFoot;
    const pStart =
      scene === 'exterior_manor' ? EXTERIOR_ANCHORS.petFoot : INTERIOR_ANCHORS.petFoot;
    const nextG: WalkActor = {
      x: gStart.xPct,
      y: gStart.yPct,
      facingLeft: false,
      walking: false,
      scale: computeDepthScale(scene, gStart.yPct),
    };
    const nextP: WalkActor = {
      x: pStart.xPct,
      y: pStart.yPct,
      facingLeft: false,
      walking: false,
      scale: computeDepthScale(scene, pStart.yPct),
    };
    girlRef.current = nextG;
    petRef.current = nextP;
    targetRef.current = null;
    setGirl(nextG);
    setPet(nextP);
    setRipple(null);
  }, [scene]);

  const walkTo = useCallback(
    (rawX: number, rawY: number) => {
      if (!enabled) return;
      const clamped = clampWalkTarget(sceneRef.current, rawX, rawY);
      targetRef.current = clamped;
      setRipple({ id: Date.now(), x: clamped.x, y: clamped.y });
    },
    [enabled],
  );

  // 键盘 WASD / 方向键支持（电脑端也能像原版一样键盘逛庄园！）
  useEffect(() => {
    if (!enabled) {
      keysRef.current.clear();
      return;
    }
    const onDown = (ev: KeyboardEvent) => {
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = ev.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        keysRef.current.add(k);
        targetRef.current = null;
      }
    };
    const onUp = (ev: KeyboardEvent) => {
      keysRef.current.delete(ev.key.toLowerCase());
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [enabled]);

  // 60fps 轻量漫游主循环（静止时零 setState 开销）
  useEffect(() => {
    if (!enabled) {
      targetRef.current = null;
      return;
    }
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const g = girlRef.current;
      const p = petRef.current;
      let gx = g.x;
      let gy = g.y;
      let gFacingLeft = g.facingLeft;
      let gWalking = false;

      // 1. 键盘输入优先，其次点击目标点
      const keys = keysRef.current;
      let kx = 0;
      let ky = 0;
      if (keys.has('a') || keys.has('arrowleft')) kx -= 1;
      if (keys.has('d') || keys.has('arrowright')) kx += 1;
      if (keys.has('w') || keys.has('arrowup')) ky -= 1;
      if (keys.has('s') || keys.has('arrowdown')) ky += 1;

      const speed = 24; // 百分比/秒
      if (kx !== 0 || ky !== 0) {
        const len = Math.hypot(kx, ky);
        const clamped = clampWalkTarget(
          sceneRef.current,
          gx + (kx / len) * speed * dt,
          gy + (ky / len) * speed * 0.78 * dt,
        );
        if (Math.hypot(clamped.x - gx, clamped.y - gy) > 0.02) {
          if (kx < 0) gFacingLeft = true;
          else if (kx > 0) gFacingLeft = false;
          gx = clamped.x;
          gy = clamped.y;
          gWalking = true;
        }
      } else if (targetRef.current) {
        const dx = targetRef.current.x - gx;
        const dy = targetRef.current.y - gy;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.6) {
          gx = targetRef.current.x;
          gy = targetRef.current.y;
          targetRef.current = null;
          gWalking = false;
        } else {
          const step = Math.min(dist, speed * dt);
          gx += (dx / dist) * step;
          gy += (dy / dist) * step;
          if (Math.abs(dx) > 0.3) gFacingLeft = dx < 0;
          gWalking = true;
        }
      }

      if (gWalking && now - lastStepSoundRef.current > 340) {
        lastStepSoundRef.current = now;
        playStep();
      }

      // 2. 随行小宠物紧跟小女孩身后 7.5% 位置小跑
      const desiredPetX = clamp(gx + (gFacingLeft ? 7.5 : -7.5), 10, 90);
      const desiredPetY = clamp(gy + 1.2, 54, 89);
      const pdx = desiredPetX - p.x;
      const pdy = desiredPetY - p.y;
      const pDist = Math.hypot(pdx, pdy);

      let px = p.x;
      let py = p.y;
      let pFacingLeft = p.facingLeft;
      let pWalking = false;

      if (pDist > 1.8) {
        const pSpeed = gWalking ? 21 : 17;
        const pStep = Math.min(pDist, pSpeed * dt);
        px += (pdx / pDist) * pStep;
        py += (pdy / pDist) * pStep;
        if (Math.abs(pdx) > 0.4) pFacingLeft = pdx < 0;
        pWalking = true;
      } else {
        pFacingLeft = gFacingLeft;
      }

      const gChanged =
        gWalking !== g.walking ||
        gFacingLeft !== g.facingLeft ||
        Math.abs(gx - g.x) > 0.01 ||
        Math.abs(gy - g.y) > 0.01;
      const pChanged =
        pWalking !== p.walking ||
        pFacingLeft !== p.facingLeft ||
        Math.abs(px - p.x) > 0.01 ||
        Math.abs(py - p.y) > 0.01;

      if (gChanged) {
        const nextG: WalkActor = {
          x: gx,
          y: gy,
          facingLeft: gFacingLeft,
          walking: gWalking,
          scale: computeDepthScale(sceneRef.current, gy),
        };
        girlRef.current = nextG;
        setGirl(nextG);
      }
      if (pChanged) {
        const nextP: WalkActor = {
          x: px,
          y: py,
          facingLeft: pFacingLeft,
          walking: pWalking,
          scale: computeDepthScale(sceneRef.current, py),
        };
        petRef.current = nextP;
        setPet(nextP);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [enabled]);

  return { girl, pet, ripple, walkTo };
}
