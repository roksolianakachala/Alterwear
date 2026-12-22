import type { Profile } from '@alterwear/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { api } from '@/shared/api/http';
import { supabase } from '@/shared/api/supabase';

type SessionState = { status: 'loading' | 'guest' | 'signed-in'; userId: string | null };

const SessionContext = createContext<SessionState>({ status: 'loading', userId: null });

/** Стежить за входом і виходом, зокрема в інших вкладках. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<SessionState>(
    supabase ? { status: 'loading', userId: null } : { status: 'guest', userId: null },
  );

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setState(session ? { status: 'signed-in', userId: session.user.id } : { status: 'guest', userId: null });
      // Дані попереднього користувача не мають лишитися в пам'яті.
      if (event === 'SIGNED_OUT') queryClient.removeQueries({ queryKey: ['me'] });
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  return <SessionContext value={state}>{children}</SessionContext>;
}

export const useSession = () => use(SessionContext);

export function useProfile() {
  const { userId } = useSession();
  return useQuery({
    queryKey: ['me', userId],
    queryFn: ({ signal }) => api<Profile>('/me', { signal }),
    enabled: userId !== null,
  });
}
