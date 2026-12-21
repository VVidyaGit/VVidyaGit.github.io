import * as THREE from 'three';
import { meadowBounds } from './exteriorLandmarks';

// 只有全景显示的爱心定位标，朝向相机，不参与拾取和深度测试。
export function playerPin() {
  const c = document.createElement('canvas');
  c.width = c.height = 80;
  const ctx = c.getContext('2d')!;
  ctx.beginPath();
  ctx.moveTo(40, 74);
  ctx.bezierCurveTo(-58, -4, 40, -9, 40, 24);
  ctx.bezierCurveTo(40, -9, 138, -4, 40, 74);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#9a4531';
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#fff6d0';
  ctx.stroke();
  ctx.fillStyle = '#ff4166';
  ctx.fill();
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const pin = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      sizeAttenuation: false,
    }),
  );
  pin.scale.setScalar(0.038);
  pin.center.y = 0;
  pin.renderOrder = 10;
  return pin;
}

// 广角全景在透视缩短后仍要给近端两角、上下操作栏留白。
export function overviewRadius(aspect: number, fov: number, yaw: number) {
  const tangent = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const a = Math.abs(Math.sin(yaw)),
    b = Math.abs(Math.cos(yaw));
  const width = meadowBounds.x * b + meadowBounds.z * a;
  const depth = meadowBounds.z * b + meadowBounds.x * a;
  return Math.max(56, 2.75 * depth, 9 + (width + 3) / (aspect * tangent));
}

// 让镜头本身绕开屋顶、塔楼、棚架和山坡。远处遮挡用局部透视窗解决，
// 不因一片屋檐或一个树干把整个镜头突然推到孩子脸上。
const roofs = [
  [-2, -2.6, 4.65, 4.65, 8.8],
  [-8, -0.65, 2.6, 2.8, 4.4],
  [2.8, -0.7, 1.75, 3.6, 4],
  [6.5, -13.4, 1.9, 2, 7.8],
  [14.6, 4.1, 1.7, 1.3, 4],
  [-15, 5.8, 2.6, 0.55, 5],
  [12.6, -12, 1.25, 1.35, 7],
];
// 顺着玩家的观察方向找会遮住地面的建筑，靠近时平滑转成俯视，
// 在墙角逐渐减弱权重。手动旋转离开遮挡后回到原来选择的高度。
export function followPitch(player: THREE.Vector3, yaw: number, pitch: number, radius: number) {
  const dx = Math.sin(yaw),
    dz = Math.cos(yaw);
  let result = pitch;
  for (const [cx, cz, w, d, h] of roofs) {
    if (h < 4.4) continue;
    for (let s = 0.8; s < Math.min(radius, 20); s += 0.8) {
      const inset = Math.min(w - Math.abs(player.x + dx * s - cx), d - Math.abs(player.z + dz * s - cz));
      if (inset <= 0) continue;
      const high = Math.min(1.23, Math.atan2(h - player.y, Math.max(0.2, s - 1.5)));
      result = Math.max(
        result,
        THREE.MathUtils.lerp(pitch, high, THREE.MathUtils.smoothstep(inset, 0, 1.35)),
      );
      if (inset > 1.35) break;
    }
  }
  return result;
}

export function liftCamera(eye: THREE.Vector3, terrain: (x: number, z: number) => number) {
  let min = terrain(eye.x, eye.z) + 0.68;
  for (const [x, z, w, d, h] of roofs) {
    const outside = Math.max(Math.abs(x - eye.x) - w, Math.abs(z - eye.z) - d, 0);
    min = Math.max(min, h + 0.6 - 1.45 * outside);
  }
  eye.y = Math.max(eye.y, min);
}

// 只裁掉视线前方遮住主角的一小块实物。保留轮廓、地面及阴影；不需要透明排序、
// 额外的深度贴图或每帧对整个农场做射线拾取。vViewPosition 在 Three 中指向镜头。
export function createSightWindow(root: THREE.Group, ground: THREE.Mesh[]) {
  const eyeToGirl = { value: new THREE.Vector3() };
  const materials = new Set<THREE.MeshStandardMaterial>();
  root.traverseVisible((o) => {
    if (!(o instanceof THREE.Mesh) || ground.includes(o)) return;
    if (
      !/磨坊|木门|风车塔|风帆|水轮|木廊|花冠|树干|桃花|播种畦/.test(o.name) &&
      !/彩虹云朵门|草莓果铺|兔兔热气球/.test(o.parent?.name ?? '')
    )
      return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material])
      if (m instanceof THREE.MeshStandardMaterial && !m.transparent) materials.add(m);
  });
  for (const mat of materials) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.eyeToGirl = eyeToGirl;
      shader.fragmentShader =
        'uniform vec3 eyeToGirl;\n' +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
        float depthToGirl = -eyeToGirl.z;
        if(vViewPosition.z < depthToGirl - .22) {
          vec2 delta = vViewPosition.xy + eyeToGirl.xy * (vViewPosition.z / depthToGirl);
          float r = max(1.68,depthToGirl*.046) * (vViewPosition.z / depthToGirl);
          if (dot(delta,delta) < r*r) discard;
        }`,
        );
    };
  }
  return (camera: THREE.Camera, girl: THREE.Vector3) => {
    camera.updateMatrixWorld();
    eyeToGirl.value.copy(girl);
    eyeToGirl.value.y += 0.82;
    eyeToGirl.value.applyMatrix4(camera.matrixWorldInverse);
  };
}
