import * as Device from 'expo-device';
import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { api, ApiError, setUnauthorizedHandler } from '@/lib/api';
import { secureStorage } from '@/lib/secure-storage';
import type { Church, Profile } from '@/lib/types';

/** Mensagem neutra (spec §11.1): nunca mostra o motivo interno da inativação. */
export const INACTIVE_MESSAGE = 'Seu acesso está indisponível. Procure a administração da igreja.';

/** Intervalo mínimo entre revalidações do perfil quando o app volta ao primeiro plano. */
const REFRESH_INTERVAL_MS = 60_000;

type SessionValue = {
  isLoading: boolean;
  token: string | null;
  user: Profile | null;
  /** Aviso para a tela de login (sessão encerrada, acesso desativado). */
  notice: string | null;
  isAdmin: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: (notice?: string) => Promise<void>;
  refresh: () => Promise<void>;
  clearNotice: () => void;
};

const SessionContext = createContext<SessionValue | null>(null);

export function useSession(): SessionValue {
  const value = use(SessionContext);
  if (!value) {
    throw new Error('useSession deve ser usado dentro de <SessionProvider>.');
  }
  return value;
}

/** Congregações às quais a pessoa está vinculada: a principal e as autorizadas (só informativo: a agenda é única). */
export function authorizedChurches(user: Profile): Church[] {
  const all = [...(user.primary_church ? [user.primary_church] : []), ...user.churches];
  return all.filter((church, index) => all.findIndex((c) => c.id === church.id) === index);
}

function deviceName(): string {
  return [Device.manufacturer, Device.modelName].filter(Boolean).join(' ').slice(0, 100) || 'Celular';
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<Profile | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const lastRefresh = useRef(0);
  /** Token atual para os callbacks (o estado `token` controla as telas). */
  const tokenRef = useRef<string | null>(null);

  const clearSession = useCallback(async (message?: string) => {
    tokenRef.current = null;
    setToken(null);
    setUser(null);
    setNotice(message ?? null);
    await Promise.all([secureStorage.clearToken(), secureStorage.clearProfile()]).catch(() => undefined);
  }, []);

  const signOut = useCallback(
    async (message?: string) => {
      const current = tokenRef.current;
      const pushToken = await secureStorage.getPushToken();
      await clearSession(message);
      // Revoga o token no servidor e desliga o push deste aparelho; se estiver sem internet, o token expira sozinho.
      if (current) {
        api.logout(current, pushToken).catch(() => undefined);
      }
    },
    [clearSession],
  );

  const applyProfile = useCallback(async (profile: Profile) => {
    setUser(profile);
    await secureStorage.setProfile(profile);
  }, []);

  const refresh = useCallback(async () => {
    const current = tokenRef.current;
    if (!current) return;
    lastRefresh.current = Date.now();
    try {
      await applyProfile(await api.me(current));
    } catch (error) {
      // 401 / inativo: o handler global já encerrou a sessão. Sem internet: segue com o perfil em cache.
      if (!(error instanceof ApiError)) throw error;
    }
  }, [applyProfile]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const result = await api.login({
        email: email.trim().toLowerCase(),
        password,
        device_name: deviceName(),
      });
      await secureStorage.setToken(result.token);
      tokenRef.current = result.token;
      lastRefresh.current = Date.now();
      setNotice(null);
      await applyProfile(result.user);
      setToken(result.token);
    },
    [applyProfile],
  );

  // Abertura do app: lê a sessão guardada e mostra o app na hora; o perfil é revalidado em seguida.
  useEffect(() => {
    let active = true;
    (async () => {
      const [savedToken, savedProfile] = await Promise.all([secureStorage.getToken(), secureStorage.getProfile()]);
      if (!active) return;
      if (savedToken && savedProfile) {
        tokenRef.current = savedToken;
        setToken(savedToken);
        setUser(savedProfile);
      } else if (savedToken) {
        await secureStorage.clearToken();
      }
      setIsLoading(false);
      if (savedToken && savedProfile) {
        refresh();
      }
    })();
    return () => {
      active = false;
    };
  }, [refresh]);

  // Token recusado pelo servidor (expirado, revogado ou usuário inativado): volta ao login.
  useEffect(() => {
    setUnauthorizedHandler((error) => {
      const message = error.code === 'user_inactive' ? INACTIVE_MESSAGE : 'Sua sessão terminou. Entre novamente.';
      clearSession(message);
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  // Ao voltar para o app, confere se o acesso continua válido (ex.: inativação feita pelo administrador).
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && tokenRef.current && Date.now() - lastRefresh.current > REFRESH_INTERVAL_MS) {
        refresh();
      }
    });
    return () => subscription.remove();
  }, [refresh]);

  const isAdmin = !!user && (user.is_super_admin || user.permissions.length > 0);

  return (
    <SessionContext
      value={{
        isLoading,
        token,
        user,
        notice,
        isAdmin,
        signIn,
        signOut,
        refresh,
        clearNotice: () => setNotice(null),
      }}>
      {children}
    </SessionContext>
  );
}
