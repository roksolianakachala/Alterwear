import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Mesh, TubeGeometry, Vector3, type Material } from 'three';
import type { Vec } from './cloth';

/** Поверхня за формулою. Нормалі рахуємо з самої формули, тому на стику країв немає шва. */
export function surface(columns: number, rows: number, point: (u: number, v: number) => Vec) {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const triangles: number[] = [];
  const small = 0.002;
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const u = column / columns;
      const v = row / rows;
      position.push(...point(u, v));
      const across = new Vector3(...point(u + small, v)).sub(new Vector3(...point(u - small, v)));
      const along = new Vector3(...point(u, Math.min(1, v + small))).sub(new Vector3(...point(u, Math.max(0, v - small))));
      const direction = along.cross(across).normalize();
      normal.push(direction.x, direction.y, direction.z);
      uv.push(u, 1 - v);
      if (row === rows || column === columns) continue;
      const a = row * (columns + 1) + column;
      const b = a + columns + 1;
      triangles.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(triangles);
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(Float32Array.from(normal), 3));
  geometry.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2));
  return geometry;
}

export function solid(geometry: BufferGeometry, material: Material) {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Шнур, тасьма або обідок уздовж точок. */
export function cord(points: Vec[], thickness: number, material: Material, closed = false) {
  const path = new CatmullRomCurve3(
    points.map((point) => new Vector3(...point)),
    closed,
  );
  return solid(new TubeGeometry(path, points.length * 5, thickness, 8, closed), material);
}

/** Плавна крива через опорні точки [місце, ...значення], місця за зростанням. */
export function profile(stops: number[][]) {
  return (at: number): number[] => {
    let k = 0;
    while (k < stops.length - 2 && at > stops[k + 1]![0]!) k += 1;
    const from = stops[k]!;
    const to = stops[k + 1]!;
    const before = stops[Math.max(0, k - 1)]!;
    const after = stops[Math.min(stops.length - 1, k + 2)]!;
    const span = to[0]! - from[0]!;
    const t = Math.min(1, Math.max(0, (at - from[0]!) / span));
    return from.slice(1).map((start, index) => {
      const i = index + 1;
      const end = to[i]!;
      const slope = (a: number[], b: number[]) => ((b[i]! - a[i]!) / (b[0]! - a[0]! || 1)) * span;
      const m0 = slope(before, to);
      const m1 = slope(from, after);
      return (
        (2 * t ** 3 - 3 * t ** 2 + 1) * start +
        (t ** 3 - 2 * t ** 2 + t) * m0 +
        (3 * t ** 2 - 2 * t ** 3) * end +
        (t ** 3 - t ** 2) * m1
      );
    });
  };
}

export const ring = <T>(count: number, make: (angle: number, index: number) => T): T[] =>
  Array.from({ length: count }, (_, index) => make((index / count) * Math.PI * 2, index));
