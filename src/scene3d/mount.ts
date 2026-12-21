import * as T from 'three';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Choice, Source } from './catalog';
import { fit, hiddenParts, type DecorId } from './decor';

// A rack belongs to exactly one decoded base rig. Swaps keep the current mixer and face atlas alive.
export function rack(scene: T.Group, value: Choice) {
  type Part = { object: T.Mesh; joint: T.Object3D; y: number; motion: string };
  const worn = new Map<DecorId, Part[]>();
  const originals = new Map(scene.children.map((node) => [node, node.visible]));
  function release(parts: Part[]) {
    for (const { object } of parts) {
      object.removeFromParent();
      object.geometry.dispose();
      for (const mat of Array.isArray(object.material) ? object.material : [object.material]) mat.dispose();
    }
  }
  async function swap(ids: DecorId[], read: Source, loader: GLTFLoader, signal: AbortSignal) {
    const batch = new Map<DecorId, Part[]>();
    try {
      for (const id of ids) {
        if (signal.aborted) return;
        if (worn.has(id)) continue;
        const bytes = await read(id, signal);
        if (signal.aborted) return;
        const data = await loader.parseAsync(bytes, '');
        const parts: Part[] = [];
        batch.set(id, parts);
        for (const node of data.scene.children) {
          if (!(node instanceof T.Mesh)) throw Error('无效的装饰部件 ' + id);
          const joint = scene.getObjectByName(node.userData.joint);
          const { delta, scale } = fit(value, id, node.name);
          node.position.add(new T.Vector3(...delta));
          node.scale.set(...scale);
          node.castShadow = !node.material.transparent;
          node.receiveShadow = true;
          parts.push({
            object: node,
            joint: joint ?? scene,
            y: node.position.y,
            motion: node.userData.motion,
          });
          if (!joint) throw Error('装饰缺少绑定关节 ' + id);
        }
      }
      if (signal.aborted) return;
      for (const [id, parts] of worn)
        if (!ids.includes(id)) {
          release(parts);
          worn.delete(id);
        }
      for (const [id, parts] of batch) {
        for (const { joint, object } of parts) joint.add(object);
        worn.set(id, parts);
      }
      batch.clear();
      const hidden = hiddenParts(ids);
      for (const [node, visible] of originals) node.visible = visible && !hidden.has(node.name);
    } finally {
      for (const parts of batch.values()) release(parts);
    }
  }
  const inverse = new T.Quaternion(),
    q = new T.Quaternion();
  function tick(t: number, joy: boolean, sleeping: boolean) {
    const flap = (0.12 + 0.205 * Math.sin(t * (joy ? 10 : 4.6))) * (sleeping ? 0.15 : 1);
    for (const parts of worn.values())
      for (const { object, joint, y, motion } of parts) {
        if (motion === 'hover') object.position.y = y + 0.009 * Math.sin(2.6 * t);
        if (motion === 'flapL' || motion === 'flapR')
          object.rotation.y = flap * (motion === 'flapL' ? 1 : -1);
        if (motion === 'float') {
          // Keep the balloon upright relative to the actor, even during the Joy arm swing.
          inverse.identity();
          for (let p: T.Object3D | null = joint; p && p !== scene; p = p.parent)
            inverse.premultiply(p.quaternion);
          object.quaternion
            .copy(inverse.invert())
            .multiply(q.setFromAxisAngle(T.Object3D.DEFAULT_UP, 0.1 * Math.sin(t * 1.8)));
          object.rotateZ(0.042 * Math.sin(t * 2.05));
        }
      }
  }
  function dispose() {
    for (const parts of worn.values()) release(parts);
    worn.clear();
  }
  return { swap, tick, dispose };
}
