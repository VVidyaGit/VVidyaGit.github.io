/**
 * ============================================================================
 * 暖阳童话庄园 · 程序化手绘 3D 质感贴图工厂（CanvasTexture）
 * ============================================================================
 * 零外部贴图依赖，按需生成暖木地板、奶油抹灰墙、红陶瓦片、鹅卵石路、
 * 菜地翻耕土、阳光草地等手绘立体材质，让 Three.js 场景自带童话绘本微缩温度。
 * ============================================================================
 */
import * as THREE from 'three';

export interface ManorTextures {
  woodPlank: THREE.CanvasTexture;
  woodBeam: THREE.CanvasTexture;
  plasterWall: THREE.CanvasTexture;
  roofTile: THREE.CanvasTexture;
  stoneCobble: THREE.CanvasTexture;
  grassMeadow: THREE.CanvasTexture;
  tilledSoil: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function toRepeatTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createWoodPlankCanvas(baseHex: string, darkHex: string, rows = 6): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  const rowH = 512 / rows;

  for (let r = 0; r < rows; r += 1) {
    const y = r * rowH;
    // Slight warm plank tint variation
    const shade = ((r % 3) - 1) * 8;
    ctx.fillStyle = shade >= 0 ? `rgba(255,236,200,${shade / 200})` : `rgba(110,60,20,${-shade / 180})`;
    ctx.fillRect(0, y, 512, rowH);

    // Soft organic wood grain streaks
    ctx.strokeStyle = 'rgba(120, 68, 28, 0.14)';
    ctx.lineWidth = 2;
    for (let g = 0; g < 7; g += 1) {
      const gy = y + ((g + 0.5) / 7) * rowH;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(170, gy + Math.sin(r + g) * 4, 340, gy - Math.cos(r * 2 + g) * 4, 512, gy);
      ctx.stroke();
    }

    // 深浅双线木纹、局部木节与短纤维
    for (let k = 0; k < 74; k++) {
      const x = (k * 143 + r * 39) % 512,
        gy = y + 4 + ((k * 71 + r * 13) % (rowH - 7));
      ctx.fillStyle = k % 3 ? 'rgba(94,44,15,.092)' : 'rgba(255,228,172,.20)';
      ctx.fillRect(x, gy, 7 + ((k * 17) % 49), 0.82);
    }
    const kx = 60 + ((r * 111) % 394);
    ctx.strokeStyle = 'rgba(120,57,23,.23)';
    ctx.lineWidth = 1;
    for (let j = 1; j < 4; j++) {
      ctx.beginPath();
      ctx.ellipse(kx, y + rowH * 0.6, j * 5, j * 1.43, -0.07, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Horizontal plank seam
    ctx.fillStyle = darkHex;
    ctx.fillRect(0, y, 512, 3);
    ctx.fillStyle = 'rgba(255,244,218,0.22)';
    ctx.fillRect(0, y + 3, 512, 2);

    // Vertical staggered joint
    const jointX = ((r * 173 + 90) % 420) + 40;
    ctx.fillStyle = darkHex;
    ctx.fillRect(jointX, y, 3, rowH);
  }
  return c;
}

function createPlasterCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#FFF8E7');
  grad.addColorStop(1, '#F3E3C3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 240; i += 1) {
    const x = (i * 73) % 256;
    const y = (i * 139) % 256;
    const rad = 6 + (i % 14);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(210,180,132,0.1)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

// Safari 15 的 CanvasRenderingContext2D 还没有 roundRect。
function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function createRoofTileCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#D9643A';
  ctx.fillRect(0, 0, 256, 256);
  const rows = 6;
  const cols = 6;
  const rw = 256 / cols;
  const rh = 256 / rows;

  for (let r = 0; r < rows; r += 1) {
    const offset = (r % 2) * (rw * 0.5);
    for (let col = -1; col <= cols; col += 1) {
      const x = col * rw + offset;
      const y = r * rh;
      const palette = ['#DF6B3E', '#D15931', '#E67A4A', '#C9522C'];
      ctx.fillStyle = palette[(r * 3 + col + 8) % palette.length];
      ctx.beginPath();
      rounded(ctx, x + 2, y + 2, rw - 4, rh - 2, 9);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,228,180,0.22)';
      ctx.fillRect(x + 5, y + 5, rw - 10, 5);
      ctx.strokeStyle = 'rgba(115,38,18,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  return c;
}

function createStoneCobbleCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#B8A68E';
  ctx.fillRect(0, 0, 256, 256);
  const stones = [
    [16, 16, 74, 52],
    [100, 12, 82, 58],
    [192, 18, 54, 50],
    [10, 80, 58, 62],
    [78, 82, 92, 58],
    [180, 78, 68, 64],
    [20, 152, 86, 48],
    [116, 150, 72, 52],
    [198, 154, 48, 46],
    [12, 208, 66, 40],
    [88, 210, 84, 38],
    [182, 208, 64, 40],
  ];
  const shades = ['#E4D9C6', '#D9CCB7', '#ECE2D0', '#D0C2AC'];
  stones.forEach(([x, y, w, h], idx) => {
    ctx.fillStyle = shades[idx % shades.length];
    ctx.beginPath();
    rounded(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(122,102,80,0.38)';
    ctx.lineWidth = 3;
    ctx.stroke();
  });
  return c;
}

function createGrassMeadowCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#84C353';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 650; i += 1) {
    const x = (i * 97 + 13) % 512;
    const y = (i * 193 + 29) % 512;
    const rad = 10 + (i % 26);
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(164, 215, 92, 0.25)'
        : i % 3 === 1
          ? 'rgba(104, 168, 60, 0.2)'
          : 'rgba(225, 224, 114, 0.14)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

function createTilledSoilCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(124, 124, 24, 128, 128, 169);
  grad.addColorStop(0, '#AC6237');
  grad.addColorStop(0.8, '#914926');
  grad.addColorStop(1, '#69371e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    const x = ((Math.sin(i * 74.71) + 1) * 831) % 256,
      y = ((Math.cos(i * 49.43) + 1) * 619) % 256;
    const r = i % 9 === 0 ? 3.3 : 1.48;
    ctx.fillStyle = i % 2 ? 'rgba(82,35,16,.33)' : 'rgba(255,189,105,.32)';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.35, r, i, 0, 2 * Math.PI);
    ctx.fill();
  }
  return c;
}

export function createManorTextures(): ManorTextures {
  const woodPlank = toRepeatTexture(createWoodPlankCanvas('#CFA066', '#946233', 7), 2.5, 2.5);
  const woodBeam = toRepeatTexture(createWoodPlankCanvas('#9B6435', '#6A3F1D', 3), 1, 1);
  const plasterWall = toRepeatTexture(createPlasterCanvas(), 2, 2);
  const roofTile = toRepeatTexture(createRoofTileCanvas(), 3, 2.5);
  const stoneCobble = toRepeatTexture(createStoneCobbleCanvas(), 2, 2);
  const grassMeadow = toRepeatTexture(createGrassMeadowCanvas(), 8, 8);
  const tilledSoil = toRepeatTexture(createTilledSoilCanvas(), 1, 1);

  return {
    woodPlank,
    woodBeam,
    plasterWall,
    roofTile,
    stoneCobble,
    grassMeadow,
    tilledSoil,
    dispose: () => {
      woodPlank.dispose();
      woodBeam.dispose();
      plasterWall.dispose();
      roofTile.dispose();
      stoneCobble.dispose();
      grassMeadow.dispose();
      tilledSoil.dispose();
    },
  };
}
