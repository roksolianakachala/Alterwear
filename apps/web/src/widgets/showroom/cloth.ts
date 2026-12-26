import { BufferAttribute, BufferGeometry, DynamicDrawUsage } from 'three';

/**
 * Симуляція тканини методом Верле.
 * Тканина це сітка точок. На кожному кроці точки рухаються за інерцією та гравітацією,
 * а потім зв'язки між сусідами повертають їм початкову відстань.
 */
export type Vec = [x: number, y: number, z: number];
export type Ellipsoid = { center: Vec; radius: Vec };

/** Де зараз тіло: поворот навколо осі y та висота, на яку воно піднялося. */
export type Pose = { angle: number; lift: number };

type ClothOptions = {
  columns: number;
  rows: number;
  /** Точка на пласкій викрійці, у метрах. З неї беремо довжини зв'язків. */
  pattern: (u: number, v: number) => [x: number, y: number];
  /** Де точка починає рух. */
  start: (u: number, v: number) => Vec;
  /** Точки, пришиті до тіла. */
  isPinned: (column: number, row: number) => boolean;
  /** Пари точок, зшиті між собою. */
  seams?: [a: number, b: number][];
  body: Ellipsoid[];
  /** Наскільки далі від тіла тримати точку: так шари складок не злипаються. 0 означає впритул. */
  puff?: (u: number, v: number) => number;
  bendStiffness: number;
};

const GRAVITY = 9.8;
const STEP = 1 / 60;
const DAMPING = 0.984;
const ITERATIONS = 8;
/** Діагоналі та згин менш важливі, тому рахуються рідше: так помітно швидше. */
const SOFT_EVERY = 4;
/** Наскільки тканина чіпляється за тіло. */
const FRICTION = 0.45;

export class Cloth {
  readonly geometry = new BufferGeometry();
  /** Поворот тіла на попередньому кроці. */
  private angle = 0;
  private readonly count: number;
  private readonly position: Float32Array;
  private readonly previous: Float32Array;
  /** Для показу сітка вдвічі густіша: складки гладкі, а рахувати треба вчетверо менше точок. */
  private readonly fine: Float32Array;
  private readonly normal: Float32Array;
  private readonly fineColumns: number;
  private readonly fineRows: number;
  private readonly pinned: Uint8Array;
  private readonly home: Float32Array;
  private readonly puff: Float32Array;
  private readonly threads: number;
  private readonly links: Int32Array;
  private readonly lengths: Float32Array;
  private readonly stiffness: Float32Array;

  constructor(private readonly options: ClothOptions) {
    const { columns, rows, pattern, start, isPinned, seams = [], bendStiffness } = options;
    this.count = columns * rows;
    this.position = new Float32Array(this.count * 3);
    this.fineColumns = columns * 2 - 1;
    this.fineRows = rows * 2 - 1;
    const fineCount = this.fineColumns * this.fineRows;
    this.fine = new Float32Array(fineCount * 3);
    this.normal = new Float32Array(fineCount * 3);
    this.pinned = new Uint8Array(this.count);
    this.puff = new Float32Array(this.count).fill(1);
    const uv = new Float32Array(fineCount * 2);

    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const index = row * columns + column;
        const u = column / (columns - 1);
        const v = row / (rows - 1);
        this.position.set(start(u, v), index * 3);
        this.puff[index] = 1 + (options.puff?.(u, v) ?? 0);
        this.pinned[index] = isPinned(column, row) ? 1 : 0;
      }
    }
    this.previous = this.position.slice();
    this.home = this.position.slice();

    const links: number[] = [];
    const lengths: number[] = [];
    const stiffness: number[] = [];
    const link = (column: number, row: number, toColumn: number, toRow: number, strength: number) => {
      if (toColumn < 0 || toColumn >= columns || toRow >= rows) return;
      const [ax, ay] = pattern(column / (columns - 1), row / (rows - 1));
      const [bx, by] = pattern(toColumn / (columns - 1), toRow / (rows - 1));
      links.push(row * columns + column, toRow * columns + toColumn);
      lengths.push(Math.hypot(ax - bx, ay - by));
      stiffness.push(strength);
    };
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        // Нитки вздовж і впоперек не розтягуються.
        link(column, row, column + 1, row, 1);
        link(column, row, column, row + 1, 1);
      }
    }
    for (const [a, b] of seams) {
      links.push(a, b);
      lengths.push(0);
      stiffness.push(1);
    }
    this.threads = lengths.length;
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        // Діагоналі проти перекосу, зв'язки через одну точку проти зламів.
        link(column, row, column + 1, row + 1, 0.35);
        link(column, row, column - 1, row + 1, 0.35);
        link(column, row, column + 2, row, bendStiffness);
        link(column, row, column, row + 2, bendStiffness);
      }
    }
    this.links = Int32Array.from(links);
    this.lengths = Float32Array.from(lengths);
    this.stiffness = Float32Array.from(stiffness);

    const triangles: number[] = [];
    const { fineColumns, fineRows } = this;
    for (let row = 0; row < fineRows; row += 1) {
      for (let column = 0; column < fineColumns; column += 1) {
        const a = row * fineColumns + column;
        uv.set([column / (fineColumns - 1), 1 - row / (fineRows - 1)], a * 2);
        if (row === fineRows - 1 || column === fineColumns - 1) continue;
        triangles.push(a, a + fineColumns, a + 1, a + 1, a + fineColumns, a + fineColumns + 1);
      }
    }
    this.geometry.setIndex(triangles);
    this.geometry.setAttribute('position', new BufferAttribute(this.fine, 3).setUsage(DynamicDrawUsage));
    this.geometry.setAttribute('normal', new BufferAttribute(this.normal, 3).setUsage(DynamicDrawUsage));
    this.geometry.setAttribute('uv', new BufferAttribute(uv, 2));
    this.updateGeometry();
  }

  /** Ставить тканину поруч із тілом до першого кроку. */
  place({ angle, lift }: Pose) {
    this.angle = angle;
    const { position, home } = this;
    for (let i = 0; i < position.length; i += 3) {
      position[i] = home[i]! * Math.cos(angle) + home[i + 2]! * Math.sin(angle);
      position[i + 1] = home[i + 1]! + lift;
      position[i + 2] = home[i + 2]! * Math.cos(angle) - home[i]! * Math.sin(angle);
    }
    this.previous.set(position);
  }

  /** force повертає прискорення для точки, наприклад вітер. */
  step(pose: Pose, force: (x: number, y: number, z: number, out: Vec) => void) {
    const { position, previous, pinned, home, count } = this;
    const cos = Math.cos(pose.angle);
    const sin = Math.sin(pose.angle);
    const push: Vec = [0, 0, 0];

    for (let index = 0; index < count; index += 1) {
      const i = index * 3;
      const x = position[i]!;
      const y = position[i + 1]!;
      const z = position[i + 2]!;
      if (pinned[index]) {
        const hx = home[i]!;
        const hz = home[i + 2]!;
        position[i] = hx * cos + hz * sin;
        position[i + 1] = home[i + 1]! + pose.lift;
        position[i + 2] = hz * cos - hx * sin;
        continue;
      }
      force(x, y, z, push);
      position[i] = x + (x - previous[i]!) * DAMPING + push[0] * STEP * STEP;
      position[i + 1] = y + (y - previous[i + 1]!) * DAMPING + (push[1] - GRAVITY) * STEP * STEP;
      position[i + 2] = z + (z - previous[i + 2]!) * DAMPING + push[2] * STEP * STEP;
      previous[i] = x;
      previous[i + 1] = y;
      previous[i + 2] = z;
    }
    for (let iteration = 0; iteration < ITERATIONS; iteration += 1) {
      this.satisfyLinks(iteration % SOFT_EVERY === 0 ? this.lengths.length : this.threads);
    }
    this.collide(cos, sin, pose.lift, pose.angle - this.angle);
    this.angle = pose.angle;
  }

  private satisfyLinks(limit: number) {
    const { position, pinned, links, lengths, stiffness } = this;
    for (let k = 0; k < limit; k += 1) {
      const a = links[k * 2]!;
      const b = links[k * 2 + 1]!;
      const freeA = 1 - pinned[a]!;
      const freeB = 1 - pinned[b]!;
      const free = freeA + freeB;
      if (free === 0) continue;
      const i = a * 3;
      const j = b * 3;
      const dx = position[j]! - position[i]!;
      const dy = position[j + 1]! - position[i + 1]!;
      const dz = position[j + 2]! - position[i + 2]!;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
      const shift = (((distance - lengths[k]!) / distance) * stiffness[k]!) / free;
      position[i] = position[i]! + dx * shift * freeA;
      position[i + 1] = position[i + 1]! + dy * shift * freeA;
      position[i + 2] = position[i + 2]! + dz * shift * freeA;
      position[j] = position[j]! - dx * shift * freeB;
      position[j + 1] = position[j + 1]! - dy * shift * freeB;
      position[j + 2] = position[j + 2]! - dz * shift * freeB;
    }
  }

  /** Невидиме тіло з еліпсоїдів виштовхує тканину назовні. */
  private collide(cos: number, sin: number, lift: number, turn: number) {
    const { position, previous, pinned, count } = this;
    for (let index = 0; index < count; index += 1) {
      if (pinned[index]) continue;
      const i = index * 3;
      const reach = this.puff[index]!;
      for (const { center, radius } of this.options.body) {
        const wx = position[i]!;
        const wz = position[i + 2]!;
        const x = (wx * cos - wz * sin - center[0]) / radius[0];
        const y = (position[i + 1]! - lift - center[1]) / radius[1];
        const z = (wz * cos + wx * sin - center[2]) / radius[2];
        const depth = x * x + y * y + z * z;
        if (depth >= reach * reach) continue;
        const scale = reach / Math.sqrt(depth || 1e-6);
        const lx = x * scale * radius[0] + center[0];
        const lz = z * scale * radius[2] + center[2];
        position[i] = lx * cos + lz * sin;
        position[i + 1] = y * scale * radius[1] + center[1] + lift;
        position[i + 2] = lz * cos - lx * sin;
        for (let axis = i; axis < i + 3; axis += 1) {
          previous[axis] = previous[axis]! + (position[axis]! - previous[axis]!) * FRICTION;
        }
        // Тіло повертається й тягне за собою тканину, що на ньому лежить. Інакше вона закручувалась би.
        previous[i] = previous[i]! - position[i + 2]! * turn * FRICTION;
        previous[i + 2] = previous[i + 2]! + position[i]! * turn * FRICTION;
      }
    }
  }

  /** Проміжні точки ставимо на плавну криву через чотири сусідні. */
  private refine() {
    const { position, fine, fineColumns, fineRows } = this;
    const { columns, rows } = this.options;
    const middle = (at: number, step: number, hasBefore: boolean, hasAfter: boolean) => {
      for (let i = at; i < at + 3; i += 1) {
        const a = fine[i - step]!;
        const b = fine[i + step]!;
        const before = hasBefore ? fine[i - step * 3]! : 2 * a - b;
        const after = hasAfter ? fine[i + step * 3]! : 2 * b - a;
        fine[i] = (9 * (a + b) - before - after) / 16;
      }
    };
    for (let row = 0; row < rows; row += 1) {
      const line = row * 2 * fineColumns * 3;
      for (let column = 0; column < columns; column += 1) {
        const from = (row * columns + column) * 3;
        const to = line + column * 6;
        fine[to] = position[from]!;
        fine[to + 1] = position[from + 1]!;
        fine[to + 2] = position[from + 2]!;
      }
      for (let column = 1; column < fineColumns; column += 2) {
        middle(line + column * 3, 3, column > 1, column < fineColumns - 2);
      }
    }
    const line = fineColumns * 3;
    for (let row = 1; row < fineRows; row += 2) {
      for (let i = 0; i < line; i += 3) middle(row * line + i, line, row > 1, row < fineRows - 2);
    }
  }

  updateGeometry() {
    this.refine();
    const { fine: p, normal, fineColumns: columns, fineRows: rows } = this;
    for (let row = 0; row < rows; row += 1) {
      const up = Math.max(0, row - 1) * columns;
      const down = Math.min(rows - 1, row + 1) * columns;
      for (let column = 0; column < columns; column += 1) {
        const left = (row * columns + Math.max(0, column - 1)) * 3;
        const right = (row * columns + Math.min(columns - 1, column + 1)) * 3;
        const a = (up + column) * 3;
        const b = (down + column) * 3;
        const ux = p[right]! - p[left]!;
        const uy = p[right + 1]! - p[left + 1]!;
        const uz = p[right + 2]! - p[left + 2]!;
        const vx = p[b]! - p[a]!;
        const vy = p[b + 1]! - p[a + 1]!;
        const vz = p[b + 2]! - p[a + 2]!;
        const nx = vy * uz - vz * uy;
        const ny = vz * ux - vx * uz;
        const nz = vx * uy - vy * ux;
        const length = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        const i = (row * columns + column) * 3;
        normal[i] = nx / length;
        normal[i + 1] = ny / length;
        normal[i + 2] = nz / length;
      }
    }
    this.geometry.attributes.position!.needsUpdate = true;
    this.geometry.attributes.normal!.needsUpdate = true;
  }
}
