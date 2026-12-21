import * as THREE from 'three';
import type { EquippedAvatar, PetSpeciesId } from '../types/game';
import { addMesh, contactShadow, disposeTree } from './objects';
import {
  ball,
  bow,
  cream,
  finish,
  flower,
  gold,
  hair,
  joint,
  lathe,
  paint,
  pink,
  ring,
  sides,
  skin,
  sparkle,
  sweep,
  tau,
  wings,
  wreath,
  type V,
} from './figurineGeometry';
import { sculptHead, fabric } from './figurinePaint';

export interface AnimatedActor3D {
  root: THREE.Group;
  updateAnimation: (dt: number, walking: boolean, happyTimer: number, sleeping?: boolean) => void;
  dispose: () => void;
}

function crown(g: THREE.Group, y: number, r: number) {
  ring(g, gold, 0, y, 0, r, 0.014, 0.974);
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10;
    const edge = (angle: number): V => [r * Math.sin(angle), y, r * Math.cos(angle)];
    const peak: V = [r * 1.06 * Math.sin(a), y + r * (i % 2 ? 0.38 : 0.623), r * 1.06 * Math.cos(a)];
    sweep(g, gold, [edge(a - 0.314), peak, edge(a + 0.314)], 0.009);
    ball(g, i % 2 ? gold : pink, ...peak, 0.017);
  }
}
function hairdo(g: THREE.Group, key: string, hw?: string) {
  const twin = key === 'strawberry',
    braid = key === 'sunflower' || key === 'ice_princess',
    bun = key === 'ballet' || key === 'raincoat',
    han = key === 'hanfu',
    long = key === 'starry' || key === 'fairy_crown',
    hood = key === 'bunny_pj';
  const bob = !twin && !braid && !bun && !han && !long && !hood;
  const springs: THREE.Group[] = [];
  // 发际线从前额绕耳后下收到枕骨，顶部向后偏移，刘海和后发覆盖接缝。
  const cap = new THREE.SphereGeometry(1, 56, 28);
  const { position: p, uv } = cap.attributes;
  for (let i = 0; i < p.count; i++) {
    const a = uv.getX(i) * tau;
    const t = (1 - uv.getY(i)) * (2.88 - 1.75 * THREE.MathUtils.smoothstep(Math.sin(a), -0.03, 0.81));
    const r = Math.sin(t) * (1 + 0.019 * Math.sin(17 * a + t * 0.5));
    const inset = 0.73 + 0.27 * THREE.MathUtils.smoothstep(uv.getY(i), 0, 0.102);
    p.setXYZ(
      i,
      -0.406 * r * Math.cos(a) * inset,
      0.401 * Math.cos(t) * inset + 0.01,
      0.376 * r * Math.sin(a) * inset - 0.024,
    );
  }
  cap.computeVertexNormals();
  addMesh(g, cap, paint(hair), 0, 0, 0);
  // 刘海按额头曲率分成九绺，不同长度和分缝。
  const ends = [
    [-0.367, -0.078],
    [-0.346, -0.024],
    [-0.246, 0.065],
    [-0.114, 0.073],
    [0.061, 0.029],
    [0.116, 0.057],
    [0.168, 0.116],
    [0.273, 0.065],
    [0.335, -0.061],
  ];
  ends.forEach(([x, y], i) => {
    const a = Math.asin(x / 0.399),
      s = Math.sin(a),
      z = Math.cos(a);
    const curl = i === 4 || i === 5 || i === 3 ? 0.085 : 0.035 * Math.sign(x);
    const w = i === 4 ? 0.101 : i === 3 || i === 5 ? 0.081 : 0.076;
    sweep(
      g,
      i % 3 === 1 ? 0x904d32 : hair,
      [
        [-0.036 + 0.065 * s, 0.383, 0.017],
        [s * 0.197 - 0.036, 0.344, 0.196 * z + 0.025],
        [s * 0.321 - curl * 0.65, 0.228, 0.299 * z + 0.034],
        [s * 0.39 - curl * 0.681, Math.max(y + 0.082, 0.096), 0.354 * z + 0.021],
        [x, y, 0.341 * z + 0.008],
      ],
      [0.013, w * 0.57, w * 0.806, w, w * 0.97, w * 0.85, w * 0.566, 0.003],
      0.676,
      true,
    );
  });
  if (!bob && !long && !hood) {
    // 收起的发束向颈后汇拢。
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.262,
        x = Math.sin(a),
        z = -Math.cos(a);
      sweep(
        g,
        i % 2 ? hair : 0x81412b,
        [
          [0.145 * x, 0.344, 0.145 * z],
          [0.31 * x, 0.165, 0.295 * z],
          [0.357 * x, -0.082, 0.332 * z],
          [0.258 * x, -0.254, 0.25 * z],
          [0.121 * x, -0.315, 0.163 * z],
        ],
        [0.022, 0.071, 0.087, 0.062, 0.004],
        0.86,
        true,
      );
    }
  }
  if (bob || long) {
    for (let i = -6; i <= 6; i++) {
      const a = i * 0.293,
        x = Math.sin(a),
        z = -Math.cos(a),
        color = [0x773a28, hair, 0x924d32][(i + 6) % 3];
      const h = (long ? -0.732 : -0.34) + 0.028 * Math.cos(i * 1.83);
      const pts: V[] = [
        [0.102 * x, 0.375, 0.103 * z],
        [0.317 * x, 0.184, 0.301 * z],
        [0.356 * x, -0.046, 0.32 * z],
      ];
      if (long)
        pts.push(
          [0.397 * x, -0.235, 0.347 * z],
          [0.352 * x, -0.421, 0.31 * z],
          [0.452 * x, -0.604, 0.333 * z],
          [0.374 * x, h, 0.276 * z],
        );
      else pts.push([0.403 * x, -0.242, 0.338 * z], [0.342 * x, h, 0.279 * z]);
      sweep(
        g,
        color,
        pts,
        long ? [0.035, 0.102, 0.088, 0.096, 0.081, 0.077, 0.006] : [0.013, 0.089, 0.097, 0.091, 0.004],
        1,
        true,
      );
    }
  }
  for (const s of sides) {
    ball(g, skin, s * 0.356, -0.101, 0.035, 0.059, 0.083, 0.057, 14);
    ball(g, 0xef926f, s * 0.372, -0.1, 0.077, 0.027, 0.043, 0.018);
    sweep(
      g,
      0x834029,
      [
        [s * 0.217, 0.273, 0.165],
        [s * 0.328, 0.159, 0.182],
        [s * 0.357, -0.019, 0.178],
        [s * 0.346, -0.165, 0.147],
        [s * 0.296, -0.27, 0.177],
      ],
      [0.025, 0.062, 0.051, 0.034, 0.003],
      0.862,
      true,
    );
    if (twin || braid) {
      const lock = joint(
        g,
        'hairSpring',
        s * (twin ? 0.36 : 0.319),
        twin ? 0.153 : -0.125,
        twin ? -0.093 : -0.054,
      );
      springs.push(lock);
      if (twin) {
        for (let k = -1; k <= 1; k++) {
          const z = k * 0.069;
          sweep(
            lock,
            k ? hair : 0x924b31,
            [
              [0, 0, 0],
              [s * 0.11, 0.046, z],
              [s * 0.16, -0.076, z],
              [s * 0.153, -0.246, z + 0.058],
              [s * (0.203 + k * 0.025), -0.364, z + 0.093],
              [s * (0.157 + k * 0.069), -0.471 + k * 0.024, z + 0.125],
            ],
            [0.043, 0.083, 0.081, 0.066, 0.071, 0.003],
            1,
            true,
          );
        }
        const tie = joint(g, 'hairRibbon', s * 0.398, 0.178, 0.141);
        tie.rotation.z = -s * 0.85;
        bow(tie, 0, 0, 0, 0.104);
      } else {
        for (let k = 0; k < 8; k++) {
          const x = s * (0.042 * Math.sin(0.54 * k) + 0.031 * (k % 2)),
            y = -k * 0.054;
          ball(
            lock,
            k % 2 ? 0x763a28 : 0x965132,
            x,
            y,
            0.027 * k,
            0.059 - k * 0.003,
            0.077 - k * 0.003,
            0.063,
          ).rotation.z = (k % 2 ? 1 : -1) * s * 0.69;
        }
        sweep(
          lock,
          hair,
          [
            [0, -0.402, 0.193],
            [s * 0.03, -0.459, 0.217],
            [s * 0.05, -0.507, 0.201],
          ],
          [0.016, 0.047, 0.002],
        );
        bow(lock, 0, -0.399, 0.235, 0.055, key === 'ice_princess' ? 0x88cafa : gold);
        if (key === 'ice_princess') flower(g, s * 0.32, 0.132, 0.251, 0.048, 0xc3eeff);
      }
    }
    if (han) {
      ball(g, hair, s * 0.359, 0.239, -0.075, 0.123, 0.13, 0.127, 18);
      ring(g, pink, s * 0.361, 0.223, -0.077, 0.124, 0.011);
      bow(g, s * 0.394, 0.188, 0.055, 0.074);
      for (let j = 0; j < 2; j++)
        sweep(
          g,
          j ? pink : 0xffadb9,
          [
            [s * 0.39, 0.19, 0.041],
            [s * (0.431 + j * 0.021), 0.025, 0.067],
            [s * 0.51, -0.122, 0.094],
            [s * (0.456 + j * 0.048), -0.321 + j * 0.07, 0.09],
          ],
          0.019,
          0.415,
        );
    }
  }
  let top = 0.408;
  if (bun) {
    ball(g, hair, 0, 0.397, -0.093, 0.16, 0.152, 0.158, 20);
    ring(g, pink, 0, 0.392, -0.094, 0.156, 0.015);
    for (let i = -2; i <= 2; i++)
      ball(g, 0x914d30, i * 0.049, 0.434, -0.08, 0.059, 0.119 - Math.abs(i) * 0.012, 0.13).rotation.z = -0.4;
    if (key === 'ballet') bow(g, 0, 0.401, 0.103, 0.127, 0xffb6bd);
    else flower(g, 0.285, 0.205, 0.253, 0.057);
    top = 0.552;
  }
  if (hood) {
    ball(g, cream, 0, 0.013, -0.123, 0.466, 0.467, 0.397, 26);
    const rim = ring(g, cream, 0, 0.005, 0.155, 0.389, 0.076);
    rim.rotation.x = 0.174;
    for (const s of sides) {
      ball(g, cream, s * 0.477, 0.049, 0.012, 0.118, 0.353, 0.123, 18).rotation.z = s * 0.365;
      ball(g, 0xffb5ae, s * 0.492, 0.028, 0.104, 0.072, 0.266, 0.041, 18).rotation.z = s * 0.365;
    }
    top = 0.498;
  }
  if (key === 'forest' || key === 'sailor' || key === 'christmas' || key === 'chef') {
    const hat = joint(g, 'hat', key === 'sailor' ? 0.178 : 0, key === 'sailor' ? 0.362 : 0.243, 0);
    if (key === 'forest') {
      hat.rotation.z = -0.143;
      ball(hat, 0xffe0a9, 0, 0.065, 0, 0.441, 0.208, 0.403, 26);
      ring(hat, cream, 0, 0.038, 0, 0.396, 0.031, 0.971);
      ball(hat, cream, 0, 0.274, 0, 0.032, 0.037, 0.026);
      top = 0.54;
    } else if (key === 'sailor') {
      hat.rotation.z = -0.398;
      ball(hat, cream, 0, 0.052, 0, 0.154, 0.082, 0.149, 16);
      ring(hat, 0x639ac6, 0, 0.033, 0, 0.157, 0.021);
      ring(hat, cream, 0, 0.069, 0, 0.163, 0.023);
      top = 0.503;
    } else if (key === 'chef') {
      lathe(
        hat,
        cream,
        [
          [0.319, 0],
          [0.393, 0.019],
          [0.389, 0.138],
          [0.31, 0.219],
        ],
        0.975,
      );
      for (let i = 0; i < 11; i++)
        ball(
          hat,
          cream,
          Math.sin((i * tau) / 11) * 0.289,
          0.237,
          Math.cos((i * tau) / 11) * 0.27,
          0.137,
          0.126,
          0.131,
        );
      ball(hat, cream, 0, 0.292, 0, 0.329, 0.125, 0.311, 20);
      top = 0.657;
    } else {
      sweep(
        hat,
        0xc61e36,
        [
          [0, 0.025, 0],
          [0.078, 0.209, 0],
          [0.318, 0.211, 0],
          [0.471, -0.008, 0.046],
        ],
        [0.359, 0.242, 0.125, 0.012],
      );
      ball(hat, 0xc61e36, 0, 0.062, 0, 0.354, 0.157, 0.338, 22);
      ring(hat, cream, 0, 0.037, 0, 0.367, 0.056, 0.945);
      ball(hat, cream, 0.471, -0.013, 0.046, 0.074);
      top = 0.618;
    }
  }
  if (hw === 'star_clip' || (!hw && key === 'daily'))
    sparkle(g, gold, 0.285, 0.091, 0.306, 0.058).rotation.y = 0.52;
  if (hw === 'pink_bow') bow(g, 0.21, top - 0.033, 0.202, 0.123);
  if (hw === 'flower_crown') wreath(g, 0.283, top - 0.077);
  if (hw === 'tiara' || (!hw && key === 'fairy_crown')) crown(g, top - 0.044, 0.185);
  if (hw === 'halo') ring(g, gold, 0, top + 0.081, 0, 0.236, 0.017);
  return springs;
}

const palette: Record<string, [number, number, number]> = {
  daily: [0xffcf58, 0x5079a2, 0xf57656],
  forest: [0xffefcb, 0x739158, 0x955033],
  sunflower: [0xfff1bd, 0xfff1bd, 0xffbb34],
  sailor: [cream, 0x679fd9, 0x76b6df],
  raincoat: [0x77ceb4, 0x84d9b6, 0xffc62c],
  chef: [cream, 0xf8c94b, cream],
  bunny_pj: [cream, cream, cream],
  strawberry: [0xff8fa1, 0xff9dad, 0x6e392f],
  red_cape: [0xe4ba89, 0xb93838, 0x87452b],
  ballet: [0xffb3b1, 0xffc3be, 0xffa49e],
  christmas: [0xd31f38, 0xd51b32, 0xc52339],
  hanfu: [0xffbba6, 0xa6d9b5, 0xffdfbd],
  starry: [0xb198ed, 0x9991ed, 0x8abfea],
  ice_princess: [0x97dcff, 0x7bc8ed, 0x94d9ff],
  fairy_crown: [0xffdf74, 0xffbdaf, 0xf4aa29],
};

function dress(g: THREE.Group, key: string, acc?: string) {
  const [top, bottom, shoe] = palette[key];
  const daily = key === 'daily',
    forest = key === 'forest',
    pj = key === 'bunny_pj',
    chef = key === 'chef',
    red = key === 'red_cape',
    xmas = key === 'christmas',
    rain = key === 'raincoat',
    han = key === 'hanfu',
    ballet = key === 'ballet',
    ice = key === 'ice_princess',
    sail = key === 'sailor';
  const pants = daily || forest || pj || chef,
    layered = ice || key === 'starry' || key === 'fairy_crown' || ballet;
  const long = red || xmas || rain || pj || daily || chef || han || ice;
  const cloth = fabric(key, daily ? top : bottom);
  const waist = joint(g, 'waist', 0, 0.754);
  if (!pants) {
    ball(g, cream, 0, 0.554, 0, 0.182, 0.135, 0.149);
    const r = ballet ? 0.396 : rain ? 0.291 : layered ? 0.414 : 0.366;
    const hem = ballet ? -0.189 : han || ice ? -0.486 : red || xmas ? -0.334 : -0.376;
    lathe(
      waist,
      cloth,
      [
        [0.088, hem + 0.017],
        [r - 0.016, hem - 0.005],
        [r, hem + 0.01],
        [r * 0.932, hem * 0.736],
        [r * 0.735, hem * 0.348],
        [0.172, 0],
        [0.143, 0.022],
      ],
      0.916,
      0.057,
    );
    const edge = rain ? 0xffd770 : cream;
    lathe(
      waist,
      edge,
      [
        [r - 0.032, hem - 0.017],
        [r - 0.003, hem - 0.024],
        [r + 0.006, hem],
        [r - 0.012, hem + 0.026],
      ],
      0.916,
      0.052,
      true,
    );
    lathe(
      waist,
      rain ? pink : cream,
      [
        [r - 0.013, hem + 0.043],
        [r - 0.018, hem + 0.054],
      ],
      0.916,
      0.049,
    );
    if (layered) {
      const layer = ballet
        ? new THREE.MeshStandardMaterial({
            color: 0xffebe5,
            transparent: true,
            opacity: 0.576,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        : paint(top);
      lathe(
        waist,
        layer,
        [
          [r * 0.94, hem * 0.637],
          [r * 0.946, hem * 0.607],
          [r * 0.75, hem * 0.301],
          [0.151, 0.046],
        ],
        0.935,
        0.076,
      );
      for (let j = -3; j <= 3; j++) {
        const a = j * 0.39;
        sparkle(
          waist,
          ice ? cream : gold,
          r * 0.903 * Math.sin(a),
          hem * 0.535,
          r * 0.841 * Math.cos(a),
          0.021,
        );
      }
    }
    ring(g, han ? 0x6abe9d : bottom, 0, 0.77, 0, 0.163, 0.021, 0.876);
    if (!rain) bow(g, 0, 0.761, -0.166, 0.089, top);
  }
  ball(g, skin, 0, 1.032, 0, 0.089, 0.127, 0.085);
  const shirt = daily ? cloth : top;
  lathe(
    g,
    shirt,
    [
      [0.108, pants ? 0.58 : 0.733],
      [pants && !forest ? 0.212 : 0.17, pants ? 0.602 : 0.747],
      [pants && !forest ? 0.212 : 0.168, 0.768],
      [0.193, 0.913],
      [0.172, 0.964],
      [0.091, 1.013],
      [0.071, 1.018],
    ],
    0.86,
  );
  if (daily)
    for (const y of [0.602, 0.624, 1.003]) ring(g, 0xf2ae32, 0, y, 0, y > 1 ? 0.103 : 0.205, 0.016, 0.866);
  if (forest || pj || daily || chef) {
    const bc = pj ? cream : forest ? bottom : 0x5079a2;
    lathe(
      g,
      bc,
      [
        [0.04, 0.455],
        [0.174, 0.48],
        [0.204, 0.519],
        [0.205, 0.605],
        [0.189, 0.63],
      ],
      0.708,
    );
    if (forest) {
      lathe(
        g,
        bottom,
        [
          [0.202, 0.53],
          [0.208, 0.667],
          [0.189, 0.834],
        ],
        0.916,
      );
      for (const s of sides) {
        sweep(
          g,
          bottom,
          [
            [s * 0.117, 0.793, 0.138],
            [s * 0.141, 0.974, 0.077],
            [s * 0.135, 0.976, -0.088],
            [s * 0.11, 0.799, -0.145],
          ],
          0.032,
          0.56,
        );
        ball(g, gold, s * 0.119, 0.837, 0.151, 0.021);
      }
      ball(g, 0x66814f, 0, 0.736, 0.176, 0.086, 0.067, 0.014);
    }
    if (chef)
      lathe(
        g,
        cloth,
        [
          [0.248, 0.481],
          [0.236, 0.652],
          [0.204, 0.759],
        ],
        0.905,
        0.018,
      );
    if (pj)
      sweep(
        g,
        0xe8cdb4,
        [
          [0, 0.448, 0.142],
          [0, 0.715, 0.19],
          [0, 1, 0.121],
        ],
        0.008,
      );
  }
  if (red || xmas) {
    const cape = lathe(
      g,
      0xbc1931,
      [
        [0.312, 0.737],
        [0.323, 0.773],
        [0.265, 0.92],
        [0.146, 1.024],
      ],
      0.843,
      0.035,
    );
    cape.scale.z = 1.06;
    lathe(
      g,
      cream,
      [
        [0.287, 0.731],
        [0.318, 0.731],
        [0.329, 0.754],
        [0.326, 0.781],
        [0.305, 0.79],
      ],
      0.896,
      0.039,
      true,
    );
    ring(g, cream, 0, 0.993, 0, 0.156, 0.033, 0.953);
    if (xmas) for (const y of [0.678, 0.559]) ball(g, cream, 0, y, 0.364 - y * 0.175, 0.036);
  }
  if (rain) {
    ring(g, 0x70c3ab, 0, 0.969, 0, 0.182, 0.047, 0.898);
    for (let i = 0; i < 5; i++)
      ball(g, gold, 0, 0.923 - 0.105 * i, i < 2 ? 0.169 : 0.18 + 0.043 * (i - 2), 0.015);
    for (const s of sides) ball(g, 0x6cb9a4, s * 0.154, 0.571, 0.174, 0.066, 0.071, 0.018);
  } else if (han) {
    for (const s of sides) {
      sweep(
        g,
        cream,
        [
          [s * 0.113, 0.978, 0.114],
          [0, 0.88, 0.166],
          [-s * 0.128, 0.796, 0.116],
        ],
        0.027,
        0.57,
      );
      sweep(
        g,
        top,
        [
          [s * 0.111, 0.756, 0.133],
          [s * 0.139, 0.551, 0.236],
          [s * 0.202, 0.336, 0.282],
        ],
        0.022,
        0.482,
      );
    }
  } else if (!daily && !pj && !forest && !ballet) {
    for (const s of sides)
      ball(g, sail ? 0x669ad8 : cream, s * 0.081, 0.959, 0.123, 0.091, 0.046, 0.043).rotation.z = s * 0.43;
    bow(
      g,
      0,
      0.901,
      red || xmas ? 0.286 : 0.182,
      red ? 0.099 : 0.069,
      sail || xmas ? 0xcc2133 : red ? cream : ice ? 0x72bcff : pink,
    );
    if (!red && !xmas) for (let i = 0; i < 2; i++) ball(g, gold, 0, 0.846 - 0.046 * i, 0.153, 0.012);
  }
  const arms: THREE.Group[] = [],
    legs: THREE.Group[] = [];
  let balloon: THREE.Group | undefined;
  for (const s of sides) {
    const arm = joint(g, 'shoulder', s * 0.165, 0.922);
    arms.push(arm);
    arm.rotation.z = s * (daily || pj ? 0.359 : 0.627);
    ball(arm, skin, 0, -0.19, 0, 0.063, 0.216, 0.062, 14);
    ball(arm, skin, 0, -0.403, 0.012, 0.053, 0.079, 0.052);
    ball(arm, skin, -s * 0.046, -0.394, 0.039, 0.025, 0.044, 0.023).rotation.z = -s * 0.498;
    if (long) {
      const sleeve = red ? 0xaf1e31 : ice ? cream : shirt;
      lathe(
        arm,
        sleeve,
        [
          [0.06, -0.362],
          [han ? 0.139 : 0.078, -0.342],
          [han ? 0.115 : 0.088, -0.29],
          [0.079, -0.073],
          [0.069, 0.013],
          [0.033, 0.042],
        ],
        0.989,
        han ? 0.047 : 0,
      );
      ring(
        arm,
        xmas || red ? cream : rain ? gold : daily ? 0xf9bd4a : top,
        0,
        -0.341,
        0,
        han ? 0.128 : 0.068,
        0.017,
      );
    } else if (!ballet) {
      ball(arm, top, 0, -0.063, 0, 0.094, 0.122, 0.105, 14);
      ring(arm, sail ? bottom : cream, 0, -0.143, 0, 0.078, 0.014);
    }
    const leg = joint(g, 'hip', s * 0.104, 0.508);
    legs.push(leg);
    ball(leg, ballet || xmas ? cream : red ? 0x573631 : skin, 0, -0.207, 0, 0.076, 0.269, 0.074, 14);
    if (pants) {
      const bc = pj ? cream : forest ? bottom : 0x4a749b;
      const end = pj || forest ? -0.371 : -0.129;
      lathe(
        leg,
        bc,
        [
          [0.075, end - 0.012],
          [0.096, end],
          [0.102, end + 0.056],
          [0.106, 0.015],
          [0.087, 0.079],
          [0.001, 0.089],
        ],
        1.111,
      );
      ring(leg, pj ? 0xf7e5d5 : forest ? 0x94ab73 : 0x82a9cd, 0, end + 0.013, 0, 0.095, 0.017, 1.089);
    }
    if (!forest && !pj && !rain && !red && !xmas) {
      lathe(
        leg,
        cream,
        [
          [0.071, -0.413],
          [0.081, -0.373],
          [0.084, -0.286],
          [0.058, -0.281],
        ],
        1,
      );
      ring(leg, cream, 0, -0.287, 0, 0.079, 0.009);
    }
    ball(leg, shoe, 0, -0.43, 0.032, 0.091, 0.079, 0.125, 14);
    ball(leg, daily || pj ? cream : shoe, 0, -0.477, 0.036, 0.093, 0.029, 0.125, 14);
    if (pj) {
      ball(leg, cream, 0, -0.414, 0.106, 0.086, 0.069, 0.076);
      for (const u of sides) {
        ball(leg, cream, u * 0.039, -0.35, 0.109, 0.021, 0.057, 0.023).rotation.z = -u * 0.291;
        ball(leg, 0x482932, u * 0.03, -0.408, 0.173, 0.009);
      }
      ball(leg, pink, 0, -0.428, 0.182, 0.009);
    } else if (red || rain || xmas || forest) {
      lathe(
        leg,
        shoe,
        [
          [0.087, -0.441],
          [0.081, -0.277],
          [0.063, -0.257],
        ],
        1,
      );
      ring(leg, red || xmas ? cream : shoe, 0, -0.271, 0, 0.079, 0.017);
    } else {
      ball(leg, daily ? cream : shoe, 0, -0.369, 0.066, 0.076, 0.016, 0.032);
      if (daily)
        for (let i = 0; i < 3; i++)
          ball(leg, cream, 0, -0.374 - i * 0.017, 0.102 + i * 0.014, 0.045, 0.006, 0.009);
    }
    if (s === -1 && acc === 'magic_wand') {
      sweep(
        arm,
        gold,
        [
          [0, -0.512, 0.047],
          [0, -0.393, 0.052],
          [-0.134, 0.045, 0.135],
        ],
        0.014,
      );
      sparkle(arm, gold, -0.145, 0.058, 0.147, 0.099);
    }
    if (s === 1 && acc === 'heart_balloon') {
      balloon = joint(arm, 'string', 0, -0.399, 0.041);
      balloon.rotation.z = -arm.rotation.z;
      sweep(
        balloon,
        cream,
        [
          [0, 0, 0],
          [0.219, 0.417, 0.03],
          [0.309, 1.116, 0],
        ],
        0.005,
      );
      const heart = new THREE.Shape();
      heart.moveTo(0, 0);
      heart.bezierCurveTo(-0.498, 0.315, -0.159, 0.553, 0, 0.348);
      heart.bezierCurveTo(0.159, 0.553, 0.498, 0.315, 0, 0);
      addMesh(
        balloon,
        new THREE.ExtrudeGeometry(heart, {
          depth: 0.073,
          bevelThickness: 0.086,
          bevelSize: 0.035,
          bevelSegments: 4,
        }),
        paint(0xff4e82),
        0.309,
        1.116,
        -0.069,
      );
      ball(balloon, cream, 0.153, 1.451, 0.092, 0.027, 0.049, 0.012).rotation.z = -0.489;
    }
  }
  if (acc === 'fairy_wings') wings(joint(g, 'wings', 0, 0.855, -0.209), 0.511);
  if (acc === 'rainbow_bag' || acc === 'strawberry_bag') {
    const berry = acc === 'strawberry_bag';
    sweep(
      g,
      0x995a33,
      [
        [-0.131, 0.993, 0.07],
        [0.028, 0.829, 0.212],
        [0.233, 0.646, 0.201],
      ],
      0.014,
    );
    ball(g, berry ? 0xed3453 : 0xf39f45, 0.228, 0.593, 0.216, 0.123, 0.108, 0.06);
    if (berry) flower(g, 0.228, 0.676, 0.254, 0.041, 0x8dbc67);
    else
      [pink, gold, 0x84dfb4, 0x69bde6].forEach((c, i) => {
        const r = 0.089 - 0.018 * i;
        sweep(
          g,
          c,
          [
            [0.228 - r, 0.566, 0.265],
            [0.228, 0.566 + r, 0.276],
            [0.228 + r, 0.566, 0.265],
          ],
          0.01,
        );
      });
  }
  return { arms, legs, waist, balloon };
}

export function buildGirl3D(equipped: EquippedAvatar): AnimatedActor3D {
  const key = equipped.dress?.replace('avatar_outfit_', '') || 'daily';
  const root = new THREE.Group(),
    body = joint(root, 'body'),
    head = joint(body, 'head', 0, 1.228);
  head.scale.setScalar(0.6);
  const blink = sculptHead(head, 0.376, 0.355, 0.338);
  ball(head, 0xffbc90, 0, -0.141, 0.34, 0.015, 0.012, 0.014, 12);
  const outfit = palette[key] ? key : 'daily';
  const springs = hairdo(head, outfit, equipped.headwear?.replace('avatar_headwear_', ''));
  const { arms, legs, waist, balloon } = dress(
    body,
    outfit,
    equipped.accessory?.replace('avatar_accessory_', ''),
  );
  finish(root);
  const shadow = contactShadow(root, 0.794, 0.53, 0.514);
  // 躺床午休时的轻柔飘浮 Zzz 气泡（仅在 sleeping === true 时显示）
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
  const zTex = new THREE.CanvasTexture(zCanvas);
  zTex.colorSpace = THREE.SRGBColorSpace;
  const zzz = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: zTex, transparent: true, depthWrite: false }),
  );
  zzz.scale.set(0.52, 0.52, 1);
  zzz.visible = false;
  root.add(zzz);

  let t = 0,
    phase = 0,
    pace = 0,
    lie = 0;
  return {
    root,
    dispose: () => disposeTree(root),
    updateAnimation(dt, moving, joy, sleeping = false) {
      t += dt;
      blink(sleeping ? 4.21 : t);
      lie = THREE.MathUtils.damp(lie, sleeping ? 1 : 0, 12, dt);
      shadow.visible = lie < 0.25;
      zzz.visible = sleeping;
      if (sleeping) {
        const zCycle = (t * 0.55) % 1;
        zzz.position.set(0.28 + Math.sin(t * 2.2) * 0.08, 0.45 + zCycle * 0.55, -0.78);
        zzz.material.opacity = Math.sin(zCycle * Math.PI) * 0.95;
      }

      if (lie > 0.01) {
        body.rotation.x = (-Math.PI / 2) * lie;
      } else {
        body.rotation.x = 0;
      }

      if (sleeping) {
        pace = 0;
        body.position.y = Math.sin(t * 1.9) * 0.016;
        body.rotation.z = 0;
        head.rotation.x = 0.05;
        head.rotation.z = Math.sin(t * 1.3) * 0.03;
        waist.rotation.set(0, 0, 0);
        for (let i = 0; i < 2; i++) {
          legs[i].rotation.x = 0.04;
          arms[i].rotation.x = 0.1;
          if (springs[i]) springs[i].rotation.x = 0.05;
        }
        if (balloon) {
          balloon.rotation.z = 0.04 * Math.sin(2 * t);
          balloon.rotation.x = 0;
        }
        return;
      }

      pace = THREE.MathUtils.damp(pace, +moving, 15, dt);
      phase += dt * 11.6 * pace;
      const stride = pace * Math.sin(phase),
        jump = Math.sin((joy * Math.PI) / 0.64);
      body.position.y = 0.037 * Math.abs(stride) + 0.268 * jump;
      body.rotation.z = 0.026 * stride;
      head.rotation.x = -0.139 + 0.023 * Math.sin(2.37 * t) - jump * 0.11;
      head.rotation.z = 0.026 * Math.cos(1.82 * t) - stride * 0.044;
      waist.rotation.y = 0.097 * stride;
      waist.rotation.x = 0.034 * stride;
      for (let i = 0; i < 2; i++) {
        const u = stride * sides[i];
        legs[i].rotation.x = u * 0.527 + jump * 0.228;
        arms[i].rotation.x = -u * 0.514 - jump * 0.932;
        if (springs[i])
          springs[i].rotation.x = 0.137 * pace * Math.sin(phase - 0.55) + 0.039 * Math.cos(2.37 * t);
      }
      if (balloon) {
        balloon.rotation.z = -arms[1].rotation.z + 0.052 * Math.sin(2 * t);
        balloon.rotation.x = -arms[1].rotation.x * 0.92;
      }
    },
  };
}

function petAccessory(
  id: string | undefined,
  top: THREE.Group,
  eyes: THREE.Group,
  neck: THREE.Group,
  back: THREE.Group,
  dino: boolean,
) {
  if (id === 'star_glasses' || id === 'dino_sunglasses') {
    const stars = id === 'star_glasses';
    const frame = stars ? gold : 0x302038;
    const x = dino ? 0.109 : 0.094;
    for (const s of sides) {
      if (stars) {
        const points: V[] = [];
        for (let j = 0; j <= 10; j++) {
          const a = (tau * j) / 10,
            r = j % 2 ? 0.047 : 0.073;
          points.push([s * x + r * Math.sin(a), r * Math.cos(a), 0]);
        }
        sweep(eyes, gold, points, 0.008);
      } else {
        ball(eyes, 0x251e3e, s * x, 0, 0, 0.079, 0.054, 0.017);
        ball(eyes, 0x806698, s * x - 0.026, 0.021, 0.014, 0.029, 0.006, 0.003).rotation.z = 0.7;
      }
      sweep(
        eyes,
        frame,
        [
          [s * (x + 0.062), 0.013, 0],
          [s * 0.213, 0.016, -0.067],
          [s * 0.244, 0.021, -0.199],
        ],
        0.007,
      );
    }
    sweep(
      eyes,
      frame,
      [
        [-0.057, 0.006, 0.001],
        [0, 0.019, 0.008],
        [0.057, 0.006, 0.001],
      ],
      0.008,
    );
  } else if (id === 'angel_halo') ring(top, gold, 0, 0.143, 0, 0.144, 0.013);
  else if (id === 'flower_crown' || id === 'bunny_flower_crown') wreath(top, 0.147, -0.025);
  else if (id === 'cat_wizard_hat') {
    ball(top, 0x523775, 0, 0.012, 0, 0.179, 0.023, 0.168);
    sweep(
      top,
      0x5e388a,
      [
        [0, 0, 0],
        [0.016, 0.137, 0.011],
        [0.143, 0.202, 0],
      ],
      [0.13, 0.079, 0.001],
    );
    ring(top, gold, 0, 0.061, 0, 0.112, 0.012);
    sparkle(top, gold, 0.139, 0.194, 0.008, 0.037);
  } else if (id === 'strawberry_hat') {
    ball(top, 0xec3047, 0, 0.016, 0, 0.165, 0.116, 0.151, 16);
    for (let i = 0; i < 10; i++)
      ball(
        top,
        cream,
        0.152 * Math.sin((i * tau) / 10),
        0.051,
        0.144 * Math.cos((i * tau) / 10),
        0.009,
        0.014,
        0.007,
      );
    flower(top, 0, 0.122, 0, 0.043, 0x66913c);
  } else if (id === 'fairy_wings') wings(back, 0.295);
  else if (id === 'corgi_cape') {
    const cape = lathe(
      back,
      0xd92a42,
      [
        [0.235, -0.212],
        [0.242, -0.193],
        [0.165, -0.026],
        [0.115, 0.036],
      ],
      1.011,
      0.048,
    );
    cape.rotation.x = 0.532;
    cape.position.z = 0.089;
    bow(neck, 0, 0, 0.181, 0.065, 0xdf2347);
  } else if (id === 'rainbow_scarf') {
    [0xed4949, 0xffb133, 0x8dd765, 0x6496df].forEach((c, i) =>
      ring(neck, c, 0, 0.011 - i * 0.021, 0, 0.17, 0.017, 1.071),
    );
    sweep(
      neck,
      0xf64e57,
      [
        [0.078, -0.013, 0.151],
        [0.12, -0.074, 0.149],
        [0.134, -0.133, 0.157],
      ],
      0.029,
      0.487,
    );
  } else if (id === 'bowtie' || id === 'red_bell') {
    ring(neck, 0xb61e26, 0, 0, 0, 0.153, 0.021, 1.08);
    if (id === 'red_bell') {
      ring(neck, gold, 0, -0.019, 0.183, 0.018, 0.005).rotation.x = 0;
      ball(neck, gold, 0, -0.058, 0.187, 0.041);
      ring(neck, 0xc9780b, 0, -0.054, 0.187, 0.041, 0.004);
      ball(neck, 0x603022, 0, -0.07, 0.225, 0.009);
    } else bow(neck, 0, -0.027, 0.187, 0.082, 0xd8233e);
  }
}

export function buildPet3D(species: PetSpeciesId, skinId: string | null): AnimatedActor3D {
  const cat = species === 'orange_cat',
    dino = species === 'baby_dino',
    pup = species === 'corgi_pup',
    bunny = species === 'white_bunny';
  const fur = cat ? 0xf7a241 : dino ? 0x90c967 : pup ? 0xd88039 : 0xfff6e8,
    light = dino ? 0xffe391 : cream;
  const id = skinId?.replace('pet_skin_', '');
  const root = new THREE.Group(),
    body = joint(root, 'body'),
    head = joint(body, 'head', 0, 0.498, 0.059);
  const top = joint(head, 'headTopAnchor', 0, 0.19),
    eyes = joint(head, 'eyesAnchor', 0, -0.003, dino ? 0.229 : 0.215);
  const neck = joint(body, 'neckAnchor', 0, 0.306, 0.029),
    back = joint(body, 'backAnchor', 0, 0.31, -0.182);
  const tail = joint(body, 'tail', 0, 0.129, -0.168);
  const blink = sculptHead(head, 0.244, 0.198, 0.202, species);
  const paws: THREE.Group[] = [];
  // 腮、口鼻和下颌沿曲面起伏，耳朵与头部共用俯仰轴。
  if (!dino) {
    const nose = cat || bunny ? 0xff9298 : 0x402326;
    ball(head, nose, 0, -0.046, 0.247, pup ? 0.029 : 0.019, pup ? 0.02 : 0.013, 0.016, 14);
    ball(head, cream, -0.006, -0.041, 0.261, 0.004);
  } else {
    for (let i = 0; i < 5; i++) {
      const a = i * 0.53;
      ball(head, 0xffd341, 0, 0.186 * Math.cos(a), -0.198 * Math.sin(a), 0.041, 0.067, 0.058).rotation.x = -a;
    }
    for (let i = 0; i < 3; i++)
      ball(body, 0xffd341, 0, 0.373 - i * 0.084, -0.159 - i * 0.039, 0.036, 0.061, 0.05);
  }
  if (bunny && !['flower_crown', 'bunny_flower_crown', 'strawberry_hat'].includes(id ?? ''))
    bow(head, 0.104, 0.16, 0.14, 0.084);
  for (const s of sides) {
    if (cat || pup) {
      const h = pup ? 0.317 : 0.269;
      const ear = (z: number, y: number, rad: number, c: number) => {
        sweep(
          head,
          c,
          [
            [s * 0.147, 0.074, z],
            [s * 0.181, 0.164, z],
            [s * (pup ? 0.236 : 0.222), h - y, z - 0.019],
          ],
          [rad * 0.86, rad, rad * 0.78, rad * 0.482, 0.002],
          0.684,
        );
      };
      ear(-0.031, 0, pup ? 0.089 : 0.081, fur);
      ear(0.003, 0.021, pup ? 0.059 : 0.048, 0xff9b97);
      if (pup)
        for (let j = 0; j < 3; j++)
          sweep(
            head,
            cream,
            [
              [s * 0.146, -0.073, 0.087],
              [s * 0.197, -0.094, 0.071],
              [s * (0.249 - j * 0.012), -0.075 - j * 0.024, 0.038],
            ],
            [0.026, 0.03, 0.001],
          );
      if (cat)
        for (let j = 0; j < 3; j++)
          sweep(
            head,
            0x62331d,
            [
              [s * 0.151, -0.056 - j * 0.013, 0.165],
              [s * 0.238, -0.045 - j * 0.023, 0.144],
              [s * 0.314, -0.041 - j * 0.031, 0.13],
            ],
            [0.003, 0.002, 0.0006],
          );
    }
    if (bunny) {
      const ear = joint(head, 'floppyEar', s * 0.156, 0.139, -0.009);
      ball(ear, fur, s * 0.116, -0.144, 0, 0.089, 0.214, 0.089, 16).rotation.z = s * 0.553;
      ball(ear, 0xffacb1, s * 0.126, -0.158, 0.067, 0.052, 0.153, 0.027, 14).rotation.z = s * 0.553;
    }
    const foot = joint(body, 'haunch', s * 0.136, 0.144, -0.051);
    paws.push(foot);
    ball(foot, fur, 0, -0.029, 0, 0.107, 0.119, 0.134, 14);
    const seated = dino || bunny;
    const x = s * (seated ? 0.031 : 0.058),
      z = seated ? 0.191 : 0.073;
    const pad = ball(foot, seated ? fur : cream, x, -0.064, z, 0.078, seated ? 0.105 : 0.077, 0.077, 14);
    pad.rotation.x = seated ? 0.61 : 0;
    if (!cat)
      ball(foot, dino ? 0x83b853 : 0xffb4af, x, -0.076, z + (seated ? 0.086 : 0.075), 0.037, 0.043, 0.012);
    for (let j = -1; j <= 1; j++)
      ball(
        foot,
        dino ? cream : cat ? 0xffe4bf : 0xffbcb3,
        x + j * 0.031,
        -0.022 - 0.008 * Math.abs(j),
        z + (seated ? 0.09 : 0.066),
        0.012,
        0.015,
        0.01,
      );
    const arm = joint(body, 'frontPaw', s * 0.105, 0.281, 0.059);
    paws.push(arm);
    if (seated) {
      ball(arm, fur, s * 0.001, -0.063, 0.065, 0.053, 0.093, 0.056, 14).rotation.x = -0.788;
      if (dino) for (let j = -1; j <= 1; j++) ball(arm, cream, j * 0.02, -0.129, 0.127, 0.011);
    } else {
      ball(arm, fur, 0, -0.121, 0.052, 0.062, 0.148, 0.071, 14).rotation.x = -0.344;
      ball(arm, cream, 0, -0.236, 0.106, 0.058, 0.046, 0.071);
      for (let j = -1; j <= 1; j++) ball(arm, cream, j * 0.029, -0.248, 0.154, 0.021, 0.03, 0.023);
      if (cat)
        for (let j = 0; j < 2; j++)
          ring(
            arm,
            0xcc6625,
            0,
            -0.145 - j * 0.042,
            0.061 + j * 0.014,
            0.058 - j * 0.005,
            0.008,
            1.12,
          ).rotation.x = Math.PI / 2 - 0.345;
    }
    if (cat)
      for (let j = 0; j < 3; j++)
        sweep(
          body,
          0xce6729,
          [
            [s * 0.042, 0.309 - j * 0.06, -0.131 - j * 0.032],
            [s * 0.147, 0.268 - j * 0.057, -0.123 - j * 0.022],
            [s * 0.188, 0.223 - j * 0.045, -0.042],
          ],
          [0.005, 0.024, 0.002],
        );
  }
  ball(body, fur, 0, 0.195, -0.015, 0.195, 0.197, 0.206, 20);
  ball(body, light, 0, 0.169, 0.09, 0.143, 0.155, 0.119, 20);
  ball(body, fur, 0, 0.307, 0.029, 0.148, 0.105, 0.142, 16);
  if (pup) {
    ball(body, cream, 0, 0.248, 0.137, 0.167, 0.093, 0.09, 18);
    for (let j = -3; j <= 3; j++) {
      const x = j * 0.036;
      ball(
        body,
        cream,
        x,
        0.204 + 0.012 * Math.abs(j),
        0.164,
        0.05,
        0.092 - 0.007 * Math.abs(j),
        0.056,
        12,
      ).rotation.z = j * 0.116;
    }
  }
  if (cat) {
    sweep(
      tail,
      fur,
      [
        [0, 0, 0],
        [-0.219, -0.041, -0.063],
        [-0.291, 0.036, -0.043],
        [-0.29, 0.16, 0.012],
        [-0.349, 0.208, 0.046],
      ],
      0.04,
    );
    for (let j = 0; j < 3; j++)
      ring(tail, 0xc55d20, -0.293, 0.04 + 0.053 * j, -0.042 + 0.02 * j, 0.036, 0.008);
    ball(tail, cream, -0.342, 0.208, 0.047, 0.043, 0.044, 0.044);
  } else if (pup) {
    sweep(
      tail,
      fur,
      [
        [0, 0, 0],
        [0.18, 0.008, -0.066],
        [0.25, 0.059, -0.077],
        [0.271, 0.131, -0.078],
      ],
      [0.026, 0.084, 0.061, 0.006],
    );
    sweep(
      tail,
      cream,
      [
        [0.25, 0.067, -0.077],
        [0.267, 0.125, -0.073],
        [0.259, 0.18, -0.069],
      ],
      [0.045, 0.038, 0.001],
    );
  } else if (dino) {
    sweep(
      tail,
      fur,
      [
        [0, 0, 0],
        [0.147, -0.018, -0.132],
        [0.303, 0.012, -0.181],
        [0.429, 0.145, -0.241],
      ],
      [0.116, 0.094, 0.064, 0.003],
    );
    for (let i = 1; i < 5; i++)
      ball(tail, 0xffd341, i * 0.079, 0.047 + 0.006 * i, -0.065 - i * 0.032, 0.032, 0.039, 0.03);
  } else {
    ball(tail, cream, 0, 0.014, -0.079, 0.092, 0.093, 0.095, 14);
    for (let i = 0; i < 8; i++)
      ball(tail, fur, 0.056 * Math.sin(i * 0.785), 0.014 + 0.056 * Math.cos(i * 0.785), -0.115, 0.039);
  }
  petAccessory(id || (cat ? 'red_bell' : undefined), top, eyes, neck, back, dino);
  if (cat && id && !['bowtie', 'red_bell', 'rainbow_scarf'].includes(id))
    petAccessory('red_bell', top, eyes, neck, back, dino);
  finish(root);
  contactShadow(root, 0.738, 0.663, 0.564);
  let t = 0,
    pace = 0,
    phase = 0;
  return {
    root,
    dispose: () => disposeTree(root),
    updateAnimation(dt, moving, joy) {
      t += dt;
      blink(t + 0.7);
      pace = THREE.MathUtils.damp(pace, +moving, 17, dt);
      phase += dt * 14 * pace;
      const stride = pace * Math.sin(phase);
      body.position.y = 0.036 * Math.abs(stride) + 0.179 * Math.sin((Math.PI * joy) / 0.54);
      body.rotation.z = 0.063 * stride;
      head.rotation.z = 0.052 * Math.sin(t * 2.046);
      head.rotation.x = -0.066 + 0.041 * Math.sin(t * 2.994) + 0.083 * stride;
      tail.rotation.y = 0.416 * Math.sin(t * 4.97);
      paws.forEach((paw, i) => (paw.rotation.x = (i === 0 || i === 3 ? 1 : -1) * stride * 0.494));
    },
  };
}
