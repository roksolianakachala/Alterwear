import { MAX_IMAGE_BYTES } from '@alterwear/shared';
import { apiUpload } from '@/shared/api/http';

const MAX_SIDE = 1400;

/** Зменшує фото в браузері: сайт не потребує знімка на 10 МБ просто з телефона. Місце зйомки з файлу теж зникає. */
export async function shrinkImage(file: File, maxSide = MAX_SIDE): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('Не вдалося відкрити фото. Підходять JPEG, PNG або WebP.');
  });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // Safari не вміє записувати WebP і сам віддає PNG.
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85));
  if (!blob || blob.size > MAX_IMAGE_BYTES) throw new Error('Фото завелике. Спробуйте інше.');
  return blob;
}

export async function uploadImage(file: File, path = '/admin/images'): Promise<string> {
  return (await apiUpload<{ url: string }>(path, await shrinkImage(file))).url;
}
