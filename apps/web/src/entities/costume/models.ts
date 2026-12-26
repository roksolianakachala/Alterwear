import { useTheme } from '@/shared/lib/theme';

/** Костюми, які вже мають 3D-модель. Назва збігається з назвою файлу картинки. */
export const MODELS = [
  'royal-gown',
  'pirate-captain',
  'venetian-domino',
  'knight',
  'forest-elf',
  'wizard',
  'flapper',
  'tuxedo',
  'vampire-count',
  'midnight-witch',
  'space-explorer',
  'cossack',
  'fox-boy',
  'fox-girl',
  'wolf-boy',
  'wolf-girl',
  'hare-boy',
  'hare-girl',
  'bear-boy',
  'bear-girl',
  'cat-boy',
  'cat-girl',
  'lion-boy',
  'lion-girl',
  'starlet',
  'angel',
  'santa',
  'helper',
  'fir-tree',
  'mary',
  'joseph',
  'magus',
  'shepherd',
  'star-bearer',
  'easter-bunny',
  'chick',
  'easter-egg',
  'malvina',
  'buratino',
  'red-hood',
  'cinderella',
  'puss-in-boots',
] as const;
export type ModelName = (typeof MODELS)[number];

export function modelOf(imageUrl: string | null | undefined): ModelName | undefined {
  const name = imageUrl?.split('/').at(-1)?.split('.')[0];
  return MODELS.find((model) => model === name);
}

const isChildPicture = (imageUrl: string) => imageUrl.startsWith('/costumes/child/');

/** Для костюма з моделлю показуємо її знімок, у світлій темі денний. Завантажені фото віддає сервер. */
export function usePictureOf(): (imageUrl: string) => string {
  const theme = useTheme() === 'light' ? '/light' : '';
  return (imageUrl) => {
    const model = modelOf(imageUrl);
    return model ? `/costumes${isChildPicture(imageUrl) ? '/child' : ''}${theme}/${model}.webp` : fileUrl(imageUrl);
  };
}

/** Повна адреса завантаженого файлу. */
export function fileUrl(imageUrl: string): string {
  return imageUrl.startsWith('/api/') ? `${import.meta.env.VITE_API_URL ?? ''}${imageUrl}` : imageUrl;
}
