import type { Group, Material } from 'three';
import type { Cloth } from './cloth';

/** Тканина рахується у світових координатах: коли тіло повертається, вона відстає за інерцією. */
export type Fabric = {
  cloth: Cloth;
  materials: Material[];
  /** Наскільки сильно тканину рухає вітер. */
  wind: number;
};

export type Outfit<Look> = {
  fabrics: Fabric[];
  /** Усе, що повертається разом із тілом: маска, корсет, корона. */
  wearer: Group;
  paint: (look: Look) => void;
};
