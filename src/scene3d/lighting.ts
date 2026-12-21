import * as THREE from 'three';

function skyReflection(pmrem: THREE.PMREMGenerator, dusk: boolean) {
  // 只在进入舞台时烘焙，环境反射不需要每帧捕获整座庄园。
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const ramp = ctx.createLinearGradient(0, 0, 0, 256);
  const palette = dusk
    ? ['#544883', '#d67774', '#ffd29e', '#944931', '#4b2941']
    : ['#439cec', '#89cfff', '#fff4d5', '#b1a360', '#866343'];
  [0, 0.35, 0.49, 0.61, 1].forEach((v, i) => ramp.addColorStop(v, palette[i]));
  ctx.fillStyle = ramp;
  ctx.fillRect(0, 0, 512, 256);
  const glow = ctx.createRadialGradient(160, 79, 3, 160, 79, 76);
  glow.addColorStop(0, '#fffef4');
  glow.addColorStop(1, 'rgba(255,249,206,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 512, 256);
  const source = new THREE.CanvasTexture(canvas);
  source.colorSpace = THREE.SRGBColorSpace;
  source.mapping = THREE.EquirectangularReflectionMapping;
  const target = pmrem.fromEquirectangular(source);
  source.dispose();
  return target;
}

export function stageLight(scene: THREE.Scene, renderer: THREE.WebGLRenderer, light: boolean) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envDay = skyReflection(pmrem, false);
  const envNight = light ? envDay : skyReflection(pmrem, true);
  pmrem.dispose();
  const sun = new THREE.DirectionalLight(0xfff2d6, 2.35);
  sun.castShadow = true;
  const mobile = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1;
  const size = light ? 512 : mobile ? 1024 : 2048;
  sun.shadow.mapSize.set(size, size);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.5, far: 60 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = light ? 0.045 : 0.022;
  sun.shadow.bias = -0.00018;
  sun.shadow.radius = light ? 1.05 : mobile ? 1.45 : 2.1;
  const sky = new THREE.HemisphereLight(0xcbebff, 0xd4a86a, 0.88);
  const fill = new THREE.DirectionalLight(0xffeadb, 0.34);
  fill.position.set(-4, 6, 10);
  scene.add(sky, sun, sun.target, fill);
  const fog = new THREE.Fog(0xd8f3ff, 54, 145);
  scene.fog = fog;
  const gradient = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        high: { value: new THREE.Color() },
        mid: { value: new THREE.Color() },
        low: { value: new THREE.Color() },
        room: { value: 0 },
      },
      vertexShader: 'varying float h;void main(){h=uv.y;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: `uniform vec3 high,mid,low;uniform float room;varying float h;
    void main(){
      float v=smoothstep(.61,1.,h);
      vec3 color=mix(mix(low,mid,smoothstep(0.,.66,v)),high,smoothstep(.64,1.,v));
      gl_FragColor=vec4(mix(color,mix(low,high,h),room),1.);
      #include <colorspace_fragment>
    }`,
    }),
  );
  gradient.frustumCulled = false;
  gradient.renderOrder = -100;
  scene.add(gradient);
  const day = [0x429edb, 0x88d7f9, 0xfff1d9, 0xfff2d6, 0xcbebff, 0xd4a86a].map((c) => new THREE.Color(c));
  const sunset = [0x55468e, 0xd97a73, 0xffc685, 0xff9344, 0xa99ad5, 0xc37448].map((c) => new THREE.Color(c));
  const dayNightHigh = new THREE.Color(0x42304f);
  const dayNightLow = new THREE.Color(0x271d36);
  let last = -1,
    room = false;
  function update(inside: boolean, dusk: number) {
    if (last === dusk && room === inside) return;
    last = dusk;
    room = inside;
    const u = gradient.material.uniforms;
    u.room.value = inside ? 1 : 0;
    u.high.value.lerpColors(day[0], sunset[0], dusk);
    u.mid.value.lerpColors(day[1], sunset[1], dusk);
    u.low.value.lerpColors(day[2], sunset[2], dusk);
    if (inside) {
      u.high.value.setHex(0x8e7286).lerp(dayNightHigh, dusk);
      u.low.value.setHex(0x513d57).lerp(dayNightLow, dusk);
    }
    scene.environment = dusk > 0.56 ? envNight.texture : envDay.texture;
    scene.environmentIntensity = (inside ? 0.36 : 0.29) - dusk * 0.095;
    fog.color.lerpColors(day[2], sunset[2], dusk);
    // 太阳高度角约 38°，夕阳移到屋子另一侧，避免夜间正面全黑。
    if (inside) sun.position.set(13, 15, 7);
    else sun.position.set(13.5 - 29 * dusk, 14.2 - 7.7 * dusk, 15 - 4 * dusk);
    sun.target.position.set(0, 0, inside ? 0 : 3);
    sun.intensity = inside ? 2.08 - dusk * 0.93 : 2.35 - dusk * 0.46;
    sun.color.lerpColors(day[3], sunset[3], dusk);
    sky.color.lerpColors(day[4], sunset[4], dusk);
    sky.groundColor.lerpColors(day[5], sunset[5], dusk);
    sky.intensity = (inside ? 0.96 : 0.88) - dusk * 0.32;
    fill.intensity = (inside ? 0.57 : 0.36) - dusk * 0.13;
  }
  return {
    update,
    dispose: () => {
      scene.environment = null;
      envDay.dispose();
      if (envNight !== envDay) envNight.dispose();
      sun.shadow.dispose();
    },
  };
}
