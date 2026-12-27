import { MAX_MODEL_BYTES } from '@alterwear/shared';
import { apiUpload } from '@/shared/api/http';

/** Модель спершу відкриваємо в браузері, щоб на сайт не потрапив зіпсований файл. */
export async function uploadModel(file: File): Promise<string> {
  if (file.size > MAX_MODEL_BYTES) throw new Error(`Модель завелика: дозволено до ${MAX_MODEL_BYTES / 1024 / 1024} МБ.`);
  const content = await file.arrayBuffer();
  const { readModel } = await import('@/widgets/showroom/uploaded-model');
  await readModel(content).catch(() => {
    throw new Error('Не вдалося відкрити модель. Потрібен файл GLB з усіма текстурами всередині, без стиснення Draco.');
  });
  return (await apiUpload<{ url: string }>('/admin/models', new Blob([content], { type: 'model/gltf-binary' }))).url;
}
