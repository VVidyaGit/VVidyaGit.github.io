import * as THREE from 'three';
import type { PetSpeciesId } from '../types/game';
import { sides, tau } from './figurineGeometry';
import { addMesh } from './objects';

function canvas(size: number) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d')!;
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  return { ctx, map };
}
type Ctx = CanvasRenderingContext2D;
function oval(c: Ctx, ink: string | CanvasGradient, x: number, y: number, rx: number, ry = rx, angle = 0) {
  c.fillStyle = ink;
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, tau);
  c.fill();
}
function path(c: Ctx, ink: string, d: string, w = 0) {
  const p = new Path2D(d);
  if (!w) {
    c.fillStyle = ink;
    c.fill(p);
  } else {
    c.strokeStyle = ink;
    c.lineWidth = w;
    c.lineCap = 'round';
    c.stroke(p);
  }
}
function soft(c: Ctx, x: number, y: number, r: number, color: string) {
  const grad = c.createRadialGradient(x, y, 2, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(255,125,104,0)');
  oval(c, grad, x, y, r);
}
function eye(c: Ctx, girl: boolean, blink: number, x: number, y: number, s: number) {
  c.save();
  c.translate(x, y);
  if (girl) {
    c.save();
    c.scale(s, 1);
    path(c, '#854533', 'M-34 -75 Q3 -103 38 -78 Q2 -94 -34 -70 Z');
    c.restore();
  }
  if (blink === 2) {
    path(c, '#46201d', 'M-37 9 Q0 29 38 6', 8);
  } else {
    c.scale(girl ? 1 : 0.833, (girl ? 1 : 0.819) * (blink === 1 ? 0.4 : 1));
    if (girl) oval(c, '#fff8ef', 0, 0, 48, 51);
    const iris = c.createLinearGradient(0, -31, 0, 49);
    iris.addColorStop(0, '#2f1818');
    iris.addColorStop(0.58, '#6e3522');
    iris.addColorStop(1, girl ? '#e3984e' : '#8e512a');
    oval(c, '#472222', 0, 1, 40, 48);
    oval(c, iris, 0, 2, 37, 45);
    oval(c, '#2a1515', 0, -6, 27, 32);
    if (girl) {
      path(c, '#ffc87e', 'M-23 29 Q0 49 24 27 Q0 57 -23 29');
      c.save();
      c.scale(s, 1);
      path(c, '#412021', 'M-49 -4 C-49 -76 44 -73 53 -8 L64 -26 Q59 -5 48 0 C40 -52 -30 -64 -49 -4');
      path(c, '#41201d', 'M38 -34 Q51 -30 54 -43 Q55 -24 43 -24 Z');
      c.restore();
      oval(c, '#ffe4a4', -13, 33, 5, 4);
    }
    oval(c, '#fffffd', -13, -21, 11, 12);
    oval(c, '#fff3d2', 16, 11, 5, 5);
  }
  c.restore();
}

function drawFace(c: Ctx, species: PetSpeciesId | undefined, blink: number) {
  const girl = !species,
    cat = species === 'orange_cat',
    pup = species === 'corgi_pup',
    dino = species === 'baby_dino';
  const base = girl ? '#ffbf95' : cat ? '#ef983b' : pup ? '#df873f' : dino ? '#94ca62' : '#fff5e8';
  const grad = c.createRadialGradient(256, 281, 57, 256, 268, 272);
  grad.addColorStop(0, girl ? '#ffdbb7' : cat ? '#ffc66c' : pup ? '#f4a65b' : dino ? '#acd980' : '#fffaf2');
  grad.addColorStop(1, base);
  c.fillStyle = grad;
  c.fillRect(0, 0, 512, 512);
  if (pup) {
    path(
      c,
      '#fff8e6',
      'M212 0 Q245 142 223 234 Q218 299 135 305 Q28 292 0 373 L0 512 H512 V373 Q484 292 377 305 Q294 299 289 234 Q267 142 300 0Z',
    );
    for (const s of sides) oval(c, '#ffe6be', 256 + s * 93, 207, 24, 13, s * 0.17);
  }
  if (cat) {
    const bib = c.createLinearGradient(0, 276, 0, 432);
    bib.addColorStop(0, 'rgba(255,250,228,0)');
    bib.addColorStop(0.67, '#fff0ce');
    c.fillStyle = bib;
    c.fillRect(0, 275, 512, 237);
    path(c, '#bb5c25', 'M227 0 Q237 126 256 164 Q278 144 287 0');
    for (const s of sides) {
      c.save();
      c.translate(256, 0);
      c.scale(s, 1);
      path(c, '#c56729', 'M53 0 Q53 114 68 125 Q96 76 113 0');
      for (let j = 0; j < 2; j++) oval(c, '#c16429', 37 + j * 40, 163 + j * 13, 8, 24, -0.18);
      path(
        c,
        '#bf5f24',
        'M260 243 Q227 246 166 262 Q220 290 260 290 M260 321 Q211 314 174 324 Q226 358 260 361',
      );
      c.restore();
    }
  }
  for (const s of sides) {
    soft(c, 256 + s * (girl ? 151 : 144), girl ? 367 : 324, 75, girl ? '#ff827bdb' : '#ff8481db');
    if (girl)
      for (let j = 0; j < 3; j++) oval(c, '#ffdbb7', 256 + s * (147 + j * 10), 359 + (j % 2) * 4, 2, 3);
    eye(c, girl, blink, 256 + s * (girl ? 97 : dino ? 112 : 96), girl ? 307 : 259, s);
  }
  if (girl) {
    path(c, '#8c3930', 'M210 387 Q256 378 302 387 C297 456 215 456 210 387');
    path(c, '#ff8379', 'M219 410 Q256 389 293 410 Q256 461 219 410');
    path(c, '#fff1dc', 'M220 389 Q256 385 292 389 Q256 397 220 389');
  } else if (dino) {
    path(c, '#602f23', 'M150 337 Q256 366 362 337 Q262 503 150 337');
    oval(c, '#ee8279', 256, 390, 52, 20);
    path(c, '#fff8da', 'M188 347 L214 350 Q198 384 188 347 M298 350 L324 347 Q314 383 298 350');
    for (const s of sides) oval(c, '#568140', 256 + s * 25, 302, 5, 8, s * 0.31);
  } else {
    c.save();
    c.translate(256, 337);
    c.scale(pup ? 1.23 : 0.883, pup ? 1.13 : 1);
    path(c, '#552224', 'M-56 4 Q0 10 56 4 C46 75 -46 75 -56 4');
    oval(c, '#ff827d', 0, 34, 32, 21);
    path(c, '#bd4a51', 'M0 16 L0 34', 2);
    for (const s of sides) {
      c.save();
      c.scale(s, 1);
      path(c, '#fff4e1', 'M0 -18 Q17 27 62 -1 L53 -17Z');
      path(c, '#562a21', 'M0 -12 Q17 29 62 -3', 5);
      c.restore();
    }
    c.restore();
  }
}

// 正面按实际雕塑后的 XY 投影分配 UV，过耳线渐收至画布边，接缝位于后脑。
export function sculptHead(g: THREE.Group, rx: number, ry: number, rz: number, species?: PetSpeciesId) {
  const { ctx, map } = canvas(512);
  drawFace(ctx, species, 0);
  const geo = new THREE.SphereGeometry(1, 44, 32, -Math.PI / 2);
  const { position: p, uv } = geo.attributes;
  for (let i = 0; i < p.count; i++) {
    const v = p.getY(i),
      front = p.getZ(i),
      side = p.getX(i);
    const cheek = Math.exp(-(((v + 0.41) * 2.71) ** 2));
    const x = side * (1 + cheek * (species ? 0.064 : 0.059) - v * (species ? 0.048 : 0));
    const y = v * (1 + 0.085 * (1 - v * v));
    const muzzle = Math.exp(-((side * 2.8) ** 2 + ((v + 0.35) * 4) ** 2));
    const z =
      front *
      (1 +
        cheek * 0.057 +
        (front > 0 ? (species === 'baby_dino' ? 0.34 : species ? 0.184 : 0.044) * muzzle : 0));
    const end = uv.getX(i) < 0.5 ? 0 : 1;
    const edge = THREE.MathUtils.smoothstep(-front, 0, 0.23);
    uv.setXY(i, THREE.MathUtils.lerp(0.5 + x * 0.486, end, edge), 0.5 + y * 0.5);
    p.setXYZ(i, x * rx, y * ry, z * rz);
  }
  geo.computeVertexNormals();
  addMesh(
    g,
    geo,
    new THREE.MeshStandardMaterial({
      map,
      roughness: 0.82,
      emissive: 0xffe9e2,
      emissiveMap: map,
      emissiveIntensity: 0.184,
    }),
    0,
    0,
    0,
  );
  let last = 0;
  return (t: number) => {
    const phase = t % 4.31;
    const lid = phase < 4.12 ? 0 : phase < 4.166 || phase > 4.264 ? 1 : 2;
    if (last === lid) return;
    last = lid;
    drawFace(ctx, species, lid);
    map.needsUpdate = true;
  };
}

export function fabric(key: string, base: number) {
  const { ctx: c, map } = canvas(256);
  c.fillStyle = '#' + base.toString(16).padStart(6, '0');
  c.fillRect(0, 0, 256, 256);
  if (key === 'red_cape' || key === 'chef') {
    for (let j = 0; j < 256; j += 64) {
      c.fillStyle = key === 'chef' ? '#fff9e399' : '#163524ad';
      c.fillRect(j, 0, 29, 256);
      c.fillRect(0, j, 256, 29);
      c.fillStyle = '#fff3b680';
      c.fillRect(j + 15, 0, 2, 256);
      c.fillRect(0, j + 15, 256, 2);
    }
  } else if (key === 'daily') {
    for (let j = 0; j < 256; j += 32)
      for (let k = 0; k < 256; k += 16)
        for (const s of sides) {
          oval(c, '#bf771f73', j + 15 + s * 5, k + 9, 4, 10, s * 0.63);
          oval(c, '#fff0a488', j + 14 + s * 5, k + 7, 3, 9, s * 0.63);
        }
  } else if (['sunflower', 'hanfu', 'strawberry', 'fairy_crown', 'ice_princess', 'starry'].includes(key)) {
    for (let j = 0; j < 16; j++) {
      c.save();
      c.translate(20 + 64 * (j % 4) + (j % 8 < 4 ? 0 : 18), 28 + 64 * Math.floor(j / 4));
      c.rotate(Math.sin(j * 3.7) * 0.327);
      if (key === 'ice_princess') {
        for (let k = 0; k < 6; k++) {
          path(c, '#effdff', 'M0 0 V20 M-5 14 L0 9 L5 14', 2);
          c.rotate(tau / 6);
        }
      } else if (key === 'starry') {
        path(c, '#ffec92', 'M0 -20L4 -4L16 0L4 4L0 20L-4 4L-16 0L-4 -4Z');
        oval(c, 'white', 12, 12, 2);
      } else if (key === 'strawberry') {
        path(c, '#e14856', 'M0 -7 C18 -18 14 5 0 16 C-14 5 -18 -18 0 -7');
        oval(c, '#679e4a', 0, -9, 9, 4);
        oval(c, '#ffe194', -5, -2, 2);
      } else {
        const sun = key === 'sunflower';
        oval(c, '#83ad61', 13, 13, 5, 10, 0.98);
        for (let k = 0; k < (sun ? 8 : 5); k++) {
          oval(c, sun ? '#ffb524' : '#f992a3', 0, 10, 5, 8);
          c.rotate(tau / (sun ? 8 : 5));
        }
        oval(c, sun ? '#ac5b16' : '#fff5b4', 0, 0, 6);
      }
      c.restore();
    }
  }
  for (let j = 0; j < 256; j += 4) {
    c.fillStyle = '#fff5ef19';
    c.fillRect(j, 0, 1, 256);
    c.fillRect(0, j, 256, 1);
  }
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(key === 'daily' ? 3 : 4, key === 'daily' ? 1.5 : 1);
  return new THREE.MeshStandardMaterial({ map, roughness: 0.84 });
}
