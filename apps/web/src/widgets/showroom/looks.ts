/** Кольори збігаються зі справжніми варіантами плаща й маски на складі. */
export const CLOAKS = {
  бордовий: { velvet: '#6b0214', sheen: '#8c1526', lining: '#2a060c', swatch: '#8f1428' },
  чорний: { velvet: '#0d0c0f', sheen: '#37333b', lining: '#7a0f20', swatch: '#1d1b20' },
} as const;
export const MASKS = {
  золотий: { base: '#d99a2b', line: '#7a4408', metalness: 1, roughness: 0.28, swatch: '#d99a2b' },
  чорний: { base: '#121114', line: '#d99a2b', metalness: 0.2, roughness: 0.3, swatch: '#1d1b20' },
  білий: { base: '#efe6d8', line: '#b87a1e', metalness: 0, roughness: 0.42, swatch: '#efe6d8' },
} as const;
export type CloakColor = keyof typeof CLOAKS;
export type MaskColor = keyof typeof MASKS;
