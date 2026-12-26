import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
} from 'three';
import type { Vec } from './cloth';
import { solid, surface } from './shapes';

const TURN = Math.PI * 2;
const LAYERS = 7;

/** Ворсинки згори: посередині кожної світло, до країв темніше. Чим вищий шар, тим тонші ворсинки він показує. */
function strands() {
  const size = 128;
  const height = new Float32Array(size * size);
  // Псевдовипадкові числа однакові щоразу, тому хутро не змінюється між відкриттями.
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let index = 0; index < 620; index += 1) {
    const x = random() * size;
    const y = random() * size;
    const reach = 2.6 + random() * 2.2;
    const tall = 0.62 + random() * 0.38;
    for (let dy = -5; dy <= 5; dy += 1) {
      for (let dx = -5; dx <= 5; dx += 1) {
        const px = Math.floor(x) + dx;
        const py = Math.floor(y) + dy;
        const at = ((py + size) % size) * size + ((px + size) % size);
        const value = tall * (1 - Math.hypot(px - x, py - y) / reach);
        height[at] = Math.max(height[at]!, value);
      }
    }
  }
  const data = new Uint8Array(size * size * 4);
  height.forEach((value, index) => {
    const shade = 8 + value * 247;
    data.set([shade, shade, shade, 255], index * 4);
  });
  const texture = new DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export type FurOptions = {
  /** Довжина ворсу, у метрах. */
  length?: number;
  /** Скільки разів узор повторюється вздовж і впоперек. */
  repeat?: [x: number, y: number];
  /** Наскільки ворс звисає. */
  droop?: number;
  color: string | ((u: number, v: number) => string);
};

/** Хутро: кілька прозорих шарів над поверхнею, об'єднаних в одну сітку. */
export function fur(
  columns: number,
  rows: number,
  point: (u: number, v: number) => Vec,
  { length = 0.012, repeat = [4, 4], droop = 0.35, color }: FurOptions,
) {
  const base = surface(columns, rows, point);
  const from = base.attributes.position!.array;
  const normals = base.attributes.normal!.array;
  const uvs = base.attributes.uv!.array;
  const triangles = base.index!.array;
  const count = from.length / 3;
  const position = new Float32Array(count * 3 * LAYERS);
  const normal = new Float32Array(count * 3 * LAYERS);
  const uv = new Float32Array(count * 2 * LAYERS);
  const tint = new Float32Array(count * 4 * LAYERS);
  const index = new Uint32Array(triangles.length * LAYERS);
  const paint = new Color();
  for (let layer = 0; layer < LAYERS; layer += 1) {
    const t = layer / (LAYERS - 1);
    const shade = 0.38 + 0.62 * t;
    for (let at = 0; at < count; at += 1) {
      const to = layer * count + at;
      for (let axis = 0; axis < 3; axis += 1) {
        const grown = from[at * 3 + axis]! + normals[at * 3 + axis]! * length * t;
        position[to * 3 + axis] = axis === 1 ? grown - length * droop * t * t : grown;
        normal[to * 3 + axis] = normals[at * 3 + axis]!;
      }
      const u = uvs[at * 2]!;
      const v = uvs[at * 2 + 1]!;
      uv[to * 2] = u;
      uv[to * 2 + 1] = v;
      paint.set(typeof color === 'string' ? color : color(u, 1 - v));
      // Четверте число це густота шару: перший суцільний, далі лишаються самі кінчики.
      tint.set([paint.r * shade, paint.g * shade, paint.b * shade, layer === 0 ? 100 : 0.5 / (0.12 + 0.72 * t)], to * 4);
    }
    for (let at = 0; at < triangles.length; at += 1) index[layer * triangles.length + at] = triangles[at]! + layer * count;
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(new BufferAttribute(index, 1));
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setAttribute('color', new BufferAttribute(tint, 4));
  const alphaMap = strands();
  alphaMap.repeat.set(...repeat);
  const mesh = solid(
    geometry,
    new MeshStandardMaterial({
      vertexColors: true,
      alphaMap,
      alphaTest: 0.5,
      roughness: 1,
      envMapIntensity: 0.45,
      side: DoubleSide,
    }),
  );
  // Тінь кидає невидима гладка основа: крізь окремі ворсинки на одяг падали б плями.
  mesh.castShadow = false;
  mesh.add(solid(base, new MeshBasicMaterial({ colorWrite: false, depthWrite: false })));
  return mesh;
}

/** Хутряна опушка: валик навколо кола. at дає точку осі для кута. */
export const furRing = (at: (angle: number) => Vec, thick: number, options: FurOptions, columns = 56) =>
  fur(
    columns,
    12,
    (u, v) => {
      const angle = u * TURN;
      const around = v * TURN;
      const [x, y, z] = at(angle);
      const out = Math.cos(around) * thick;
      return [x + Math.sin(angle) * out, y - Math.sin(around) * thick, z + Math.cos(angle) * out];
    },
    { repeat: [9, 1], length: thick * 0.7, ...options },
  );

/** Пухнаста куля або еліпсоїд. */
export const furBall = ([x, y, z]: Vec, [a, b, c]: Vec, options: FurOptions) =>
  fur(
    28,
    20,
    (u, v) => {
      const angle = u * TURN;
      const tilt = v * Math.PI;
      return [x + Math.sin(angle) * Math.sin(tilt) * a, y + Math.cos(tilt) * b, z + Math.cos(angle) * Math.sin(tilt) * c];
    },
    { repeat: [3, 2], length: Math.min(a, b, c) * 0.3, ...options },
  );
