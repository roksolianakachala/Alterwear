import { supabase } from './supabase';

const BASE_URL = `${import.meta.env.VITE_API_URL ?? ''}/api/v1`;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Додаткові поля відповіді, наприклад nearestFrom. */
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

async function authHeader(): Promise<Record<string, string>> {
  const session = (await supabase?.auth.getSession())?.data.session;
  return session ? { Authorization: `Bearer ${session.access_token}` } : {};
}

type RequestOptions = { method?: string; body?: unknown; signal?: AbortSignal; headers?: Record<string, string> };

/** Надсилає файл як є. */
export const apiUpload = <T>(path: string, file: Blob) => request<T>(path, { method: 'POST' }, file, file.type);

export const api = <T>(path: string, init: RequestOptions = {}) =>
  init.body === undefined ? request<T>(path, init) : request<T>(path, init, JSON.stringify(init.body), 'application/json');

async function request<T>(path: string, init: RequestOptions, body?: BodyInit, contentType?: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(BASE_URL + path, {
      method: init.method ?? 'GET',
      signal: init.signal,
      headers: {
        ...(await authHeader()),
        ...init.headers,
        ...(contentType ? { 'Content-Type': contentType } : {}),
      },
      body,
    });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new ApiError(0, 'Немає зв’язку із сервером. Перевірте інтернет і спробуйте ще раз.');
  }
  if (!response.ok) {
    const details = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    const message = response.status < 500 && typeof details?.message === 'string' ? details.message : null;
    throw new ApiError(response.status, message ?? 'Сервер не зміг відповісти. Спробуйте ще раз за хвилину.', details ?? {});
  }
  // 204: сервер виконав дію, і відповідати йому нічим.
  return (response.status === 204 ? undefined : await response.json()) as T;
}
