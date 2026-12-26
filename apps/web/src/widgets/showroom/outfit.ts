import type { Slot } from '@alterwear/shared';
import { Group, type Material, type Object3D } from 'three';
import type { Cloth } from './cloth';

/** Тканина рахується у світових координатах: коли тіло повертається, вона відстає за інерцією. */
export type Fabric = {
  /** Плащ і каптур можна зняти з одного костюма й накинути на інший. */
  slot?: 'shoulders' | 'hood';
  cloth: Cloth;
  materials: Material[];
  /** Наскільки сильно тканину рухає вітер. */
  wind: number;
};

/** Річ, яку знімають окремо від костюма. fur-head це голова звірятка, пришита до самого костюма, mantle хутро поверх плаща. */
export type Tag = Slot | 'fur-head' | 'mantle';

/** Позначає речі, з яких конструктор складає образи з різних костюмів. */
export function tagged(tag: Tag, ...items: Object3D[]) {
  const item = new Group();
  item.name = tag;
  if (items.length > 0) item.add(...items);
  return item;
}

export type Outfit<Look> = {
  fabrics: Fabric[];
  /** Усе, що повертається разом із тілом: маска, корсет, корона. */
  wearer: Group;
  paint: (look: Look) => void;
};
