import { MASKS, type MaskColor } from '../looks';
import { createMannequin } from '../mannequin';
import type { Outfit } from '../outfit';
import { createSuit, suitMaterials } from '../tailoring';
import { createMask } from './hooded-cloak';

export function createTuxedo(): Outfit<{ mask: MaskColor | 'немає' }> {
  const wearer = createMannequin(0);
  const { mask, paint } = createMask();
  wearer.add(createSuit(suitMaterials()), mask);
  return {
    fabrics: [],
    wearer,
    paint: (look) => {
      mask.visible = look.mask !== 'немає';
      if (look.mask !== 'немає') paint(MASKS[look.mask]);
    },
  };
}
