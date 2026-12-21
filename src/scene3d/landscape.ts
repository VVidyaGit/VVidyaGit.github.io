import * as THREE from 'three';
import { bridges, type ExteriorLandmarks } from './exteriorLandmarks';
import { oval, batchSolids } from './objects';

// 一簇四支麦穗，根部深、穗尖亮。只存一份顶点，实例矩阵在加载时写一次。
function tuft(wheat: boolean, compact: boolean) {
  const points: number[] = [],
    colors: number[] = [];
  function vertex(x: number, y: number, z: number, l: number) {
    points.push(x, y, z);
    colors.push(l, l, l);
  }
  for (let i = 0; i < (wheat ? (compact ? 3 : 4) : 6); i++) {
    const a = i * 2.41,
      x = Math.sin(a) * 0.136,
      z = Math.cos(a) * 0.136,
      h = 0.82 + Math.sin(8 * i) * 0.105;
    const dx = Math.cos(a) * 0.056,
      dz = -Math.sin(a) * 0.056;
    for (const side of [1, -1]) {
      vertex(x - dx, 0, z - dz, 0.36);
      vertex(x + dx, 0, z + dz, 0.38);
      vertex(x + side * dx * 2.75, h * (wheat ? 0.69 : 1), z + side * dz * 2.75, 0.975);
    }
    if (!wheat) continue;
    vertex(x - 0.026, 0, z, 0.48);
    vertex(x + 0.026, 0, z, 0.48);
    vertex(x + 0.036, h, z, 1.16);
    const mx = x + 0.04;
    const step = (Math.PI * 2) / (compact ? 3 : 4);
    for (let k = 0; k < (compact ? 3 : 4); k++) {
      const p = k * step,
        q = p + step;
      const left = () => vertex(mx + 0.079 * Math.cos(p), h, z + 0.079 * Math.sin(p), 1.09);
      const right = () => vertex(mx + 0.079 * Math.cos(q), h, z + 0.079 * Math.sin(q), 1.05);
      left();
      right();
      vertex(mx + 0.065, h + 0.265, z, 1.7);
      right();
      left();
      vertex(mx - 0.018, h - 0.191, z, 0.77);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

export function addLandscape(
  root: THREE.Group,
  ground: (x: number, z: number) => number,
  water: THREE.Mesh,
  light: boolean,
  landmarks: ExteriorLandmarks,
) {
  const clearings = Object.values(landmarks).flatMap((l) => [l.position, l.interactPoint]);
  let seed = 0x3412;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const walker = { value: new THREE.Vector2() };
  const clock = { value: 0 };
  function meadow(wheat: boolean) {
    const mat = new THREE.MeshLambertMaterial({
      side: THREE.DoubleSide,
      vertexColors: true,
      emissive: wheat ? 0x643607 : 0x153610,
      emissiveIntensity: 0.47,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.breeze = clock;
      shader.uniforms.walker = walker;
      shader.vertexShader =
        'uniform float breeze; uniform vec2 walker;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        vec2 field = instanceMatrix[3].xz;
        float gust = sin(field.x*.93+field.y*.7+breeze*1.8)+.47*sin(field.y*2.1+breeze*2.7);
        vec3 bend = vec3(.118, -.012, .043)*gust*position.y*position.y;
        transformed+=bend*mat3(instanceMatrix);
        // 麦秆在脚边轻轻伏下，给随行小动物留出视线。
        transformed.y*=mix(.22,1.,smoothstep(1.25,2.56,distance(field,walker)));
      `,
        );
    };
    const compact = light || matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1;
    const count = light ? (wheat ? 880 : 490) : wheat ? 2750 : 1160;
    const plants = new THREE.InstancedMesh(tuft(wheat, compact), mat, count);
    const transform = new THREE.Object3D();
    const tint = new THREE.Color();
    const palette = wheat ? [0xf2be3e, 0xe6a428, 0xffda66, 0xf7b92d] : [0x7dc846, 0x5ba635, 0x9cc940];
    let n = 0;
    for (let tries = 0; n < count && tries < count * 10; tries++) {
      const side = random() > 0.5 ? 1 : -1;
      let x = side * (6 + random() * 14),
        z = random() * 16 - 13;
      if (wheat) {
        if (z > 1.44 && Math.abs(x) < 10.36) continue;
        if (x < 0 && x > -11.38 && z > -2.67) continue;
        if (x > 0 && x < 11.87 && z > -2.74) continue;
        if (x > 0 && x < 8.22 && z < -10) continue;
        if (z > 2.35 - Math.cos(x) * 1.46) continue;
      } else {
        x = random() * 32 - 16;
        z = random() * 23 - 10;
        if (x > -10.28 && x < -0.68 && z > 1 && z < 9.91) continue;
        if (Math.abs(z - 4) < 1.35 && x > -0.7 && x < 11) continue;
        if (z < 1.67 && x > -10 && x < 3.76) continue;
      }
      // 麦浪里留两条弯曲的小路，一条通茶会、一条通风车，站位周围不长高草。
      if (Math.abs(z + 10.1 - Math.sin(x * 0.57)) < 0.92 || Math.abs(x + 11 + Math.sin(z * 0.74)) < 0.86)
        continue;
      if (Math.abs(x + 11) < 2 && Math.abs(z + 13) < 1.7) continue;
      if (Math.abs(x - 9.8) < 3 && Math.abs(z + 10.4) < 3) continue;
      if (clearings.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 0.94)) continue;
      if (bridges.some((b) => x > b.left && x < b.right && Math.abs(z - b.z) < 1.2)) continue;
      const y = ground(x, z);
      if (!Number.isFinite(y) || y < -0.26) continue;
      transform.position.set(x, y - 0.051, z);
      transform.rotation.y = random() * Math.PI * 2;
      const size = wheat ? 0.96 + random() * 0.36 : 0.42 + random() * 0.41;
      const spread = light ? size * 1.44 : size;
      transform.scale.set(
        spread,
        wheat ? size * (0.81 + 0.148 * Math.sin(x + z * 0.47)) : size * 0.57,
        spread,
      );
      transform.updateMatrix();
      plants.setMatrixAt(n, transform.matrix);
      plants.setColorAt(n++, tint.setHex(palette[Math.floor(random() * palette.length)]));
    }
    plants.count = n;
    plants.name = wheat ? '晴风麦田' : '河谷嫩草';
    plants.receiveShadow = !light;
    root.add(plants);
  }
  meadow(true);
  meadow(false);

  const stream = new THREE.MeshStandardMaterial({
    color: 0x28bbcc,
    roughness: 0.235,
    metalness: 0.08,
    envMapIntensity: 1.28,
  });
  stream.onBeforeCompile = (shader) => {
    shader.uniforms.riverTime = clock;
    shader.vertexShader =
      'varying vec2 streamXZ;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      streamXZ=position.xz;
    `,
      );
    shader.fragmentShader =
      'uniform float riverTime;varying vec2 streamXZ;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 p=streamXZ;
      float f=sin(p.x*4.+p.y*5.-riverTime*1.6);
      float r=sin(p.y*28.-riverTime*3.+f*1.4);
      float shine=smoothstep(.8,.995,r)*smoothstep(.55,.93,sin(p.x*9.+3.*f+riverTime));
      diffuseColor.rgb=mix(vec3(.009,.29,.41),vec3(.033,.695,.59),.52+.22*f+.12*r);
      diffuseColor.rgb+=vec3(.68,.91,.94)*shine;
    `,
      );
  };
  water.material = stream;
  const lilies = new THREE.Group();
  root.add(lilies);
  const pad = new THREE.MeshStandardMaterial({ color: 0x5ba746 });
  const pink = new THREE.MeshStandardMaterial({ color: 0xff98b2 });
  const core = new THREE.MeshStandardMaterial({ color: 0xffbc44 });
  const reed = new THREE.MeshStandardMaterial({ color: 0x648b28 });
  for (const [x, z] of [
    [4.74, 5.88],
    [5.26, 6.12],
    [5.97, 6.47],
    [6.87, 7.27],
    [3.6, 2.36],
    [4.48, 1.8],
  ]) {
    oval(lilies, pad, x, -0.337, z, 0.318, 0.035, 0.227);
    for (let i = 0; i < 7; i++) {
      const a = (i * 2 * Math.PI) / 7;
      oval(
        lilies,
        pink,
        x + 0.075 * Math.cos(a),
        -0.247,
        z + 0.075 * Math.sin(a),
        0.049,
        0.092,
        0.049,
      ).rotation.z = -Math.cos(a) * 0.71;
    }
    oval(lilies, core, x, -0.209, z, 0.047);
  }
  for (let i = 0; i < (light ? 30 : 62); i++) {
    const z = 5.63 + random() * 4.53;
    let x = 1.42;
    while (x < 11 && ground(x, z) > -0.285) x += 0.13;
    if (x > 10.9) continue;
    const h = 0.33 + random() * 0.366;
    oval(lilies, reed, x, h / 2 - 0.376, z, 0.027, h * 0.58, 0.026).rotation.z = 0.32 * Math.cos(i);
  }
  batchSolids(lilies);
  lilies.traverse((o) => {
    o.castShadow = false;
  });
  return (time: number, girl: THREE.Vector3) => {
    walker.value.set(girl.x, girl.z);
    clock.value = time;
  };
}
