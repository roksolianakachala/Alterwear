import { FELTS, type MaskColor } from '../looks';
import type { Outfit } from '../outfit';
import { createHoodedCloak } from './hooded-cloak';
import { createTricorn } from './pirate-captain';

/** Плащ доміно з каптуром і маска. Трикутний капелюх за звичаєм надягали поверх каптура. */
export function createVenetianDomino(): Outfit<{ mask: MaskColor; hat: 'чорний' | 'коричневий' | 'немає' }> {
  const { fabrics, wearer, paint } = createHoodedCloak();
  const { hat, paint: paintHat } = createTricorn();
  hat.scale.set(1.3, 1.15, 1.3);
  hat.position.y = 1.768;
  hat.position.z = -0.012;
  wearer.add(hat);
  return {
    fabrics,
    wearer,
    paint: (look) => {
      paint({ cloak: 'чорний', mask: look.mask });
      hat.visible = look.hat !== 'немає';
      if (look.hat !== 'немає') paintHat(FELTS[look.hat]);
    },
  };
}
