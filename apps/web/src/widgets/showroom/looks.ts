export type VelvetLook = { velvet: string; sheen: string; lining: string; swatch: string };
export type MaskLook = { base: string; line: string; metalness: number; roughness: number; swatch: string };

/** Кольори збігаються зі справжніми варіантами плаща й маски на складі. */
export const CLOAKS = {
  бордовий: { velvet: '#6b0214', sheen: '#8c1526', lining: '#2a060c', swatch: '#8f1428' },
  чорний: { velvet: '#0d0c0f', sheen: '#37333b', lining: '#4d0a15', swatch: '#1d1b20' },
} satisfies Record<string, VelvetLook>;
export const MASKS = {
  золотий: { base: '#d99a2b', line: '#7a4408', metalness: 1, roughness: 0.28, swatch: '#d99a2b' },
  чорний: { base: '#121114', line: '#d99a2b', metalness: 0.2, roughness: 0.3, swatch: '#1d1b20' },
  білий: { base: '#efe6d8', line: '#b87a1e', metalness: 0, roughness: 0.42, swatch: '#efe6d8' },
} satisfies Record<string, MaskLook>;
export type CloakColor = keyof typeof CLOAKS;
export type MaskColor = keyof typeof MASKS;

export const GOWNS = {
  бордовий: { velvet: '#74061c', sheen: '#a01c34', lining: '#2a060c', brocade: '#4a0413', swatch: '#8f1428' },
  смарагдовий: { velvet: '#04382a', sheen: '#0f6a4c', lining: '#04160f', brocade: '#02271c', swatch: '#0c5a42' },
} satisfies Record<string, VelvetLook & { brocade: string }>;
export const CROWNS = {
  золотий: { metal: '#e0a035', swatch: '#d99a2b' },
  срібний: { metal: '#cfd2d6', swatch: '#c4c8cd' },
} as const;
/** Однотонний оксамит або сукно для камзолів, жупанів і мантій. */
export const CLOTHS = {
  синій: { velvet: '#0b1c4a', sheen: '#27458f', lining: '#1a0d10', swatch: '#23408f' },
  червоний: { velvet: '#5c060d', sheen: '#8f1f26', lining: '#2a0a08', swatch: '#b3202c' },
  фіолетовий: { velvet: '#2a1052', sheen: '#6a3fb0', lining: '#12071f', swatch: '#5b3a94' },
  зелений: { velvet: '#0f3d20', sheen: '#3a7a4c', lining: '#07190d', swatch: '#2f6b3c' },
  сірий: { velvet: '#4c4f56', sheen: '#8a8d95', lining: '#1b1c20', swatch: '#7d7f85' },
} satisfies Record<string, VelvetLook>;
export type FeltLook = { felt: string; sheen: string };
/** Капелюхи. */
export const FELTS = {
  чорний: { felt: '#0d0c0e', sheen: '#4a4550', swatch: '#1d1b20' },
  коричневий: { felt: '#3a2113', sheen: '#8a5a38', swatch: '#6b4426' },
  синій: { felt: '#0b1c4a', sheen: '#35539c', swatch: '#23408f' },
} as const;
export type FeltColor = keyof typeof FELTS;
export type GownColor = keyof typeof GOWNS;
export type CrownColor = keyof typeof CROWNS;
/** Блискучі зірки й парча до свят. */
export const WINTER_METALS = {
  золотий: { metal: '#e0a035', cloth: '#d99a2b', swatch: '#d99a2b' },
  срібний: { metal: '#cfd2d6', cloth: '#aeb4bf', swatch: '#c4c8cd' },
} as const;
