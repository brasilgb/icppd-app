import { useEffect, useEffectEvent, useState } from 'react';

import { useSession } from '@/features/auth/session';
import { ApiError } from '@/lib/api';

type Loaded<T> = { key: string | null; data: T | null; error: string | null };

/**
 * Busca dados da API com o token da sessão. `key` identifica a consulta (ex.: período e filtros):
 * quando muda, a tela mostra o skeleton; "puxar para atualizar" mantém os dados visíveis.
 */
export function useApi<T>(fetcher: (token: string) => Promise<T>, key: string) {
  const { token } = useSession();
  const [loaded, setLoaded] = useState<Loaded<T>>({ key: null, data: null, error: null });
  const [refreshing, setRefreshing] = useState(false);
  const [nonce, setNonce] = useState(0);
  const fetchNow = useEffectEvent((t: string) => fetcher(t));

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetchNow(token)
      .then((data) => {
        if (!active) return;
        setLoaded({ key, data, error: null });
        setRefreshing(false);
      })
      .catch((error: unknown) => {
        if (!active) return;
        const message = error instanceof ApiError ? error.message : 'Não foi possível carregar. Tente de novo.';
        setLoaded((current) => ({ key, data: current.key === key ? current.data : null, error: message }));
        setRefreshing(false);
      });
    return () => {
      active = false;
    };
  }, [token, key, nonce]);

  const current = loaded.key === key;

  return {
    data: current ? loaded.data : null,
    error: current ? loaded.error : null,
    loading: !current,
    refreshing,
    refresh: () => {
      setRefreshing(true);
      setNonce((n) => n + 1);
    },
    reload: () => setNonce((n) => n + 1),
    setData: (updater: (current: T | null) => T | null) => setLoaded((s) => ({ ...s, data: updater(s.data) })),
  };
}
