import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/** Supabase використовується лише для входу. Дані прокату йдуть через наш сервер. */
export const supabase = url && key ? createClient(url, key) : null;
