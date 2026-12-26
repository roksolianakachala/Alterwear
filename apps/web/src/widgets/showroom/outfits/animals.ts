import { tagged, type Outfit } from '../outfit';
import { beastHood, beastTail, chestPatch, cuff, felt, furCollar, wristCuff, type Beast, type Tail } from '../props';
import { torso } from '../mannequin';
import { jacket } from '../tailoring';
import { ensemble } from './ensemble';

type Animal = Beast & { tail: Tail; paws: string };

export const ANIMALS = {
  fox: {
    color: '#e0701f',
    light: '#fff3df',
    ears: 'pointed',
    inner: '#2a1712',
    tip: '#2a1712',
    muzzle: [0.029, 0.02, 0.05],
    tail: 'bushy',
    paws: '#3a2018',
  },
  wolf: {
    color: '#80868f',
    light: '#e9e7e2',
    ears: 'pointed',
    inner: '#3a3d44',
    tip: '#4c5058',
    muzzle: [0.034, 0.025, 0.056],
    tail: 'bushy',
    paws: '#5b6069',
  },
  hare: {
    color: '#f1ece4',
    light: '#ffffff',
    ears: 'long',
    inner: '#eda8b6',
    nose: '#d9798c',
    muzzle: [0.032, 0.021, 0.026],
    tail: 'pom',
    paws: '#f4efe8',
  },
  bear: {
    color: '#8a5530',
    light: '#dcb88c',
    ears: 'round',
    inner: '#dcb88c',
    muzzle: [0.041, 0.03, 0.038],
    tail: 'stub',
    paws: '#6b3f22',
  },
  cat: {
    color: '#35333b',
    light: '#f4efe8',
    ears: 'pointed',
    inner: '#eda8b6',
    nose: '#d9798c',
    muzzle: [0.031, 0.02, 0.026],
    hasWhiskers: true,
    tail: 'thin',
    paws: '#f4efe8',
  },
  lion: {
    color: '#dfa04a',
    light: '#fbe6bd',
    ears: 'round',
    inner: '#fbe6bd',
    mane: '#9a4f1c',
    tip: '#9a4f1c',
    muzzle: [0.04, 0.027, 0.036],
    hasWhiskers: true,
    tail: 'tuft',
    paws: '#c98a38',
  },
} satisfies Record<string, Animal>;

type Kind = keyof typeof ANIMALS;

/** Плюшевий костюм звірятка: зі штанами або з пишною спідничкою. */
function animal(kind: Kind, hasSkirt: boolean): Outfit<object> {
  const beast: Animal = ANIMALS[kind];
  const { color, light, tail, tip, paws } = beast;
  return ensemble<object>(
    [
      ...(hasSkirt
        ? ([['dress', 'short', 'velvet', color]] as const)
        : ([
            ['shirt', 'smooth', 'velvet', color],
            ['trousers', 'straight', 'velvet', color],
          ] as const)
      ).map((piece) => [...piece] as [(typeof piece)[0], string, 'velvet', string]),
      ['accessory', 'mittens', 'velvet', paws],
      ['footwear', 'shoes', 'velvet', paws],
    ],
    { legs: felt(light), arms: hasSkirt ? felt(color) : undefined },
    ({ add }) => {
      const body = hasSkirt ? torso : jacket;
      add(
        tagged('head', beastHood(beast)),
        beastTail(tail, color, tail === 'pom' ? light : kind === 'fox' ? light : tip),
        chestPatch(body, light, 1.41, hasSkirt ? 1.09 : 1.0, hasSkirt ? 0.5 : 0.62),
        furCollar(light, body),
      );
      for (const side of [1, -1]) {
        add(wristCuff(side, [0.283, 0.955, 0.055], 0.034, 0.017, light, 0.012));
        add(cuff(side * 0.112, 0.1, 0.01, 0.052, 0.02, light, 0.014));
      }
    },
  );
}

export const createAnimal = (kind: Kind, hasSkirt: boolean) => () => animal(kind, hasSkirt);
