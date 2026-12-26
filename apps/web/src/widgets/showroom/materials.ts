import {
  CanvasTexture,
  DoubleSide,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  BackSide,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
} from 'three';
import type { MaskLook, VelvetLook } from './looks';

export const GOLD = '#d8942c';
type Context = CanvasRenderingContext2D;

export function canvas(width: number, height: number): Context {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  return element.getContext('2d')!;
}

/** Завиток вишивки: спіраль із листочками. */
export function drawScroll(context: Context, x: number, y: number, size: number, turn: number, flip: number) {
  context.save();
  context.translate(x, y);
  context.rotate(turn);
  context.scale(flip, 1);
  context.beginPath();
  for (let t = 0; t <= 1; t += 0.02) {
    const radius = size * (1 - t) ** 1.25;
    const angle = t * Math.PI * 3.1;
    const px = size - Math.cos(angle) * radius;
    const py = -Math.sin(angle) * radius * 0.92;
    if (t === 0) context.moveTo(px, py);
    else context.lineTo(px, py);
  }
  context.stroke();
  for (const [t, length] of [
    [0.08, 0.62],
    [0.22, 0.5],
    [0.36, 0.36],
  ] as const) {
    const radius = size * (1 - t) ** 1.25;
    const angle = t * Math.PI * 3.1;
    context.save();
    context.translate(size - Math.cos(angle) * radius, -Math.sin(angle) * radius * 0.92);
    context.rotate(-angle * 0.9 - 2.2);
    context.beginPath();
    context.moveTo(0, 0);
    context.quadraticCurveTo(size * length * 0.5, -size * 0.26, size * length, 0);
    context.quadraticCurveTo(size * length * 0.5, size * 0.12, 0, 0);
    context.fill();
    context.restore();
  }
  context.restore();
}

/** Кайма вздовж подолу та обох країв плаща. Довжина тканини внизу більша, тому узор там ширший. */
function drawBorder(context: Context) {
  const { width, height } = context.canvas;
  const band = height * 0.16;
  context.lineWidth = height * 0.006;
  context.lineCap = 'round';

  for (const y of [height - 8, height - band]) context.fillRect(0, y - 5, width, 10);
  const repeats = 22;
  for (let index = 0; index < repeats; index += 1) {
    const x = ((index + 0.5) * width) / repeats;
    const size = width / repeats / 4.4;
    for (const flip of [1, -1]) {
      drawScroll(context, x, height - band * 0.45, size, 0, flip);
      drawScroll(context, x, height - band * 0.62, size * 0.55, -0.9 * flip, flip);
    }
    context.beginPath();
    context.ellipse(x, height - band * 0.62, size * 0.16, size * 0.5, 0, 0, Math.PI * 2);
    context.fill();
  }
  const side = width * 0.021;
  for (const mirror of [false, true]) {
    context.save();
    if (mirror) {
      context.translate(width, 0);
      context.scale(-1, 1);
    }
    context.fillRect(0, 0, 9, height);
    context.fillRect(side, 0, 5, height - band);
    for (let y = height * 0.05; y < height - band * 1.2; y += side * 1.35) {
      drawScroll(context, side * 0.5, y, side * 0.34, Math.PI / 2, 1);
      drawScroll(context, side * 0.5, y, side * 0.34, Math.PI / 2, -1);
    }
    context.restore();
  }
}

/** Дрібний шум ворсу, щоб оксамит не здавався пластиком. */
export function pileTexture() {
  const context = canvas(256, 256);
  const image = context.createImageData(256, 256);
  for (let i = 0; i < image.data.length; i += 4) {
    const shade = 110 + Math.random() * 70;
    image.data.set([shade, shade, shade, 255], i);
  }
  context.putImageData(image, 0, 0);
  const texture = new CanvasTexture(context.canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  return texture;
}

/** border: золота кайма плаща або власний узор. Без нього оксамит однотонний. */
export function createVelvet(border: boolean | ((context: Context) => void)) {
  const withBorder = border !== false;
  const drawPattern = typeof border === 'function' ? border : drawBorder;
  const size: [number, number] = withBorder ? [4096, 1024] : [16, 16];
  const color = canvas(...size);
  const surface = canvas(...size);
  const sheen = canvas(...size);
  const maps = [color, surface, sheen].map((context) => new CanvasTexture(context.canvas));
  const [map, surfaceMap, sheenColorMap] = maps as [CanvasTexture, CanvasTexture, CanvasTexture];
  map.colorSpace = SRGBColorSpace;
  sheenColorMap.colorSpace = SRGBColorSpace;
  for (const texture of maps) texture.anisotropy = 8;
  const bumpMap = pileTexture();
  bumpMap.repeat = withBorder ? new Vector2(40, 12) : new Vector2(8, 4);

  const outside = new MeshPhysicalMaterial({
    map,
    roughnessMap: surfaceMap,
    metalnessMap: surfaceMap,
    metalness: 1,
    roughness: 1,
    bumpMap,
    bumpScale: 0.6,
    sheen: 0.35,
    sheenRoughness: 0.34,
    sheenColor: '#ffffff',
    sheenColorMap,
    envMapIntensity: 0.3,
  });
  const lining = new MeshPhysicalMaterial({
    side: BackSide,
    roughness: 0.95,
    specularIntensity: 0.25,
    sheen: 0.1,
    sheenRoughness: 0.5,
    envMapIntensity: 0.12,
  });

  const paint = (look: VelvetLook) => {
    // У surfaceMap зелений канал це шорсткість, а синій металевість.
    for (const [context, base, gold] of [
      [color, look.velvet, GOLD],
      [surface, 'rgb(0,235,0)', 'rgb(0,90,235)'],
      [sheen, look.sheen, '#000000'],
    ] as const) {
      context.fillStyle = base;
      context.fillRect(0, 0, ...size);
      if (withBorder) {
        context.fillStyle = gold;
        context.strokeStyle = gold;
        drawPattern(context);
      }
    }
    for (const texture of maps) texture.needsUpdate = true;
    lining.color.set(look.lining);
    lining.sheenColor.set(look.sheen);
  };
  return { outside, lining, paint };
}

/** Контур півмаски в одиницях полотна 1024 на 640. */
function maskPath(context: Context) {
  context.beginPath();
  context.moveTo(512, 118);
  context.bezierCurveTo(620, 60, 800, 70, 1004, 20);
  context.bezierCurveTo(1010, 210, 985, 390, 850, 480);
  context.bezierCurveTo(740, 545, 640, 500, 590, 440);
  context.bezierCurveTo(565, 500, 545, 590, 512, 600);
  context.bezierCurveTo(479, 590, 459, 500, 434, 440);
  context.bezierCurveTo(384, 500, 284, 545, 174, 480);
  context.bezierCurveTo(39, 390, 14, 210, 20, 20);
  context.bezierCurveTo(224, 70, 404, 60, 512, 118);
  context.closePath();
}
function eyePath(context: Context, mirror: number, grow = 0) {
  const x = (value: number) => 512 + mirror * value;
  context.beginPath();
  context.moveTo(x(110 - grow), 318 + grow * 0.4);
  context.bezierCurveTo(x(150), 226 - grow, x(270), 214 - grow, x(352 + grow), 232 - grow);
  context.bezierCurveTo(x(330 + grow), 318 + grow, x(210), 372 + grow, x(110 - grow), 318 + grow * 0.4);
  context.closePath();
}

export function createMaskMaterial() {
  const color = canvas(1024, 640);
  const height = canvas(1024, 640);
  const alpha = canvas(1024, 640);
  alpha.fillStyle = '#000';
  alpha.fillRect(0, 0, 1024, 640);
  alpha.fillStyle = '#fff';
  maskPath(alpha);
  alpha.fill();
  alpha.fillStyle = '#000';
  for (const mirror of [1, -1]) {
    eyePath(alpha, mirror);
    alpha.fill();
  }

  const drawLines = (context: Context) => {
    context.lineCap = 'round';
    context.lineWidth = 13;
    maskPath(context);
    context.stroke();
    context.lineWidth = 8;
    for (const mirror of [1, -1]) {
      eyePath(context, mirror, 13);
      context.stroke();
      context.lineWidth = 6;
      for (const [x, y, size, turn, flip] of [
        [365, 420, 52, -0.5, 1],
        [250, 440, 40, 0.2, -1],
        [180, 150, 44, 0.2, 1],
        [310, 140, 44, -0.2, 1],
        [430, 190, 40, 0.9, 1],
        [445, 300, 32, 1.6, 1],
      ] as const) {
        drawScroll(context, 512 + mirror * x, y, size, turn * mirror, flip * mirror);
      }
    }
    context.lineWidth = 7;
    context.beginPath();
    context.ellipse(512, 205, 22, 44, 0, 0, Math.PI * 2);
    context.fill();
    for (const mirror of [1, -1]) drawScroll(context, 512, 262, 30, 0.9 * mirror, mirror);
  };

  const map = new CanvasTexture(color.canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  height.fillStyle = '#555';
  height.fillRect(0, 0, 1024, 640);
  height.fillStyle = '#fff';
  height.strokeStyle = '#fff';
  height.filter = 'blur(1.5px)';
  drawLines(height);
  const material = new MeshStandardMaterial({
    map,
    bumpMap: new CanvasTexture(height.canvas),
    bumpScale: 5,
    alphaMap: new CanvasTexture(alpha.canvas),
    alphaTest: 0.5,
    side: DoubleSide,
    envMapIntensity: 1.5,
  });
  const paint = (look: MaskLook) => {
    color.fillStyle = look.base;
    color.fillRect(0, 0, 1024, 640);
    color.fillStyle = look.line;
    color.strokeStyle = look.line;
    drawLines(color);
    map.needsUpdate = true;
    material.metalness = look.metalness;
    material.roughness = look.roughness;
  };
  return { material, paint };
}

function repeating(texture: CanvasTexture, x: number, y: number) {
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(x, y);
  texture.anisotropy = 8;
  return texture;
}

/** Парча: атлас із золотим тканим візерунком. */
export function createBrocade(repeatX: number, repeatY: number) {
  const size = 512;
  const color = canvas(size, size);
  const surfaceContext = canvas(size, size);
  const map = repeating(new CanvasTexture(color.canvas), repeatX, repeatY);
  map.colorSpace = SRGBColorSpace;
  const surfaceMap = repeating(new CanvasTexture(surfaceContext.canvas), repeatX, repeatY);
  const material = new MeshPhysicalMaterial({
    map,
    roughnessMap: surfaceMap,
    metalnessMap: surfaceMap,
    metalness: 1,
    roughness: 1,
    sheen: 0.15,
    sheenRoughness: 0.4,
    envMapIntensity: 0.45,
    side: DoubleSide,
  });
  const motif = (context: CanvasRenderingContext2D, x: number, y: number) => {
    for (const flip of [1, -1]) {
      drawScroll(context, x, y, 58, -0.5 * flip, flip);
      drawScroll(context, x, y + 66, 40, 0.5 * flip, flip);
      drawScroll(context, x, y - 60, 34, -1.1 * flip, flip);
    }
    context.beginPath();
    context.ellipse(x, y - 84, 11, 34, 0, 0, Math.PI * 2);
    context.ellipse(x, y + 20, 8, 22, 0, 0, Math.PI * 2);
    context.fill();
  };
  const paint = (base: string) => {
    for (const [context, ground, thread] of [
      [color, base, GOLD],
      [surfaceContext, 'rgb(0,165,0)', 'rgb(0,88,225)'],
    ] as const) {
      context.fillStyle = ground;
      context.fillRect(0, 0, size, size);
      context.fillStyle = thread;
      context.strokeStyle = thread;
      context.lineWidth = 9;
      context.lineCap = 'round';
      motif(context, 128, 128);
      motif(context, 384, 384);
    }
    map.needsUpdate = true;
    surfaceMap.needsUpdate = true;
    material.sheenColor.set(base);
  };
  return { material, paint };
}

/** Мереживо: прозоре полотно з петель, фестони по краю. */
export function createLace(repeat: number) {
  const context = canvas(256, 256);
  context.fillStyle = '#000';
  context.fillRect(0, 0, 256, 256);
  context.fillStyle = '#fff';
  context.strokeStyle = '#fff';
  context.fillRect(0, 0, 256, 26);
  context.lineWidth = 6;
  for (let y = 26; y < 190; y += 26) {
    for (let x = (y / 26) % 2 ? 0 : 16; x <= 256; x += 32) {
      context.beginPath();
      context.ellipse(x, y + 12, 14, 14, 0, 0, Math.PI * 2);
      context.stroke();
    }
  }
  for (const x of [64, 192]) {
    for (let petal = 0; petal < 6; petal += 1) {
      context.beginPath();
      context.ellipse(
        x + Math.cos(petal * 1.047) * 24,
        112 + Math.sin(petal * 1.047) * 24,
        20,
        10,
        petal * 1.047,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
    context.beginPath();
    context.arc(x, 178, 60, 0, Math.PI);
    context.lineWidth = 18;
    context.stroke();
  }
  const alphaMap = repeating(new CanvasTexture(context.canvas), repeat, 1);
  return new MeshStandardMaterial({
    color: '#efe3cf',
    alphaMap,
    alphaTest: 0.4,
    side: DoubleSide,
    roughness: 0.9,
    envMapIntensity: 0.5,
  });
}
