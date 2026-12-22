export type VelvetLook = { velvet: string; sheen: string; lining: string; swatch: string };
export type MaskLook = { base: string; line: string; metalness: number; roughness: number; swatch: string };

/** Кольори збігаються зі справжніми варіантами плаща й маски на складі. */
export const CLOAKS = {
  бордовий: { velvet: '#6b0214', sheen: '#8c1526', lining: '#2a060c', swatch: '#8f1428' },
  чорний: { velvet: '#0d0c0f', sheen: '#37333b', lining: '#7a0f20', swatch: '#1d1b20' },
} satisfies Record<string, VelvetLook>;
export const MASKS = {
  золотий: { base: '#d99a2b', line: '#7a4408', metalness: 1, roughness: 0.28, swatch: '#d99a2b' },
  чорний: { base: '#121114', line: '#d99a2b', metalness: 0.2, roughness: 0.3, swatch: '#1d1b20' },
  білий: { base: '#efe6d8', line: '#b87a1e', metalness: 0, roughness: 0.42, swatch: '#efe6d8' },
} satisfies Record<string, MaskLook>;
export type CloakColor = keyof typeof CLOAKS;
export type MaskColor = keyof typeof MASKS;

export const GOWNS = {
  бордовий: { velvet: '#74061c', sheen: '#a01c34', lining: '#2a060c', brocade: '#a32640', swatch: '#8f1428' },
  смарагдовий: { velvet: '#04382a', sheen: '#0f6a4c', lining: '#04160f', brocade: '#0f6a4e', swatch: '#0c5a42' },
} satisfies Record<string, VelvetLook & { brocade: string }>;
export const CROWNS = {
  золотий: { metal: '#e0a035', swatch: '#d99a2b' },
  срібний: { metal: '#cfd2d6', swatch: '#c4c8cd' },
} as const;
export type GownColor = keyof typeof GOWNS;
export type CrownColor = keyof typeof CROWNS;
