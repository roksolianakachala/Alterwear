import { useMutation } from '@tanstack/react-query';
import { fileUrl } from '@/entities/costume/models';
import { uploadImage } from '@/shared/lib/upload-image';

type Props = { photos: string[]; max: number; path?: string; error?: string; onChange: (photos: string[]) => void };

export function PhotosField({ photos, max, path, error, onChange }: Props) {
  const upload = useMutation({
    mutationFn: (files: File[]) => Promise.all(files.map((file) => uploadImage(file, path))),
    onSuccess: (urls) => onChange([...photos, ...urls]),
  });
  const message = error ?? upload.error?.message;
  return (
    <>
      <ul className="mb-3 flex flex-wrap gap-4 empty:hidden">
        {photos.map((url) => (
          <li key={url}>
            <img src={fileUrl(url)} alt="" className="h-32 rounded-xl object-cover" />
            <button
              type="button"
              className="min-h-11 text-sm font-semibold text-accent hover:underline"
              onClick={() => onChange(photos.filter((item) => item !== url))}
            >
              Прибрати
            </button>
          </li>
        ))}
      </ul>
      {photos.length < max && (
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-line bg-surface px-6 font-semibold hover:border-ink has-focus-visible:outline-2">
          {upload.isPending ? 'Завантажуємо…' : 'Додати фото'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            disabled={upload.isPending}
            onChange={(event) => {
              const files = [...(event.target.files ?? [])].slice(0, max - photos.length);
              event.target.value = '';
              if (files.length > 0) upload.mutate(files);
            }}
          />
        </label>
      )}
      {message && (
        <p role="alert" className="mt-2 text-sm text-accent">
          {message}
        </p>
      )}
    </>
  );
}
