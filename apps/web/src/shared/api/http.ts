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

export async function api<T>(path: string, init: RequestOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(BASE_URL + path, {
      method: init.method ?? 'GET',
      signal: init.signal,
      headers: {
        ...(await authHeader()),
        ...init.headers,
        ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new ApiError(0, 'Немає зв’язку із сервером. Перевірте інтернет і спробуйте ще раз.');
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    const message = response.status < 500 && typeof body?.message === 'string' ? body.message : null;
    throw new ApiError(response.status, message ?? 'Сервер не зміг відповісти. Спробуйте ще раз за хвилину.', body ?? {});
  }
  // 204: сервер виконав дію, і відповідати йому нічим.
  return (response.status === 204 ? undefined : await response.json()) as T;
}
