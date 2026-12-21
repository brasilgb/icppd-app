import * as SecureStore from 'expo-secure-store';

import { config } from '@/lib/config';
import type { Profile } from '@/lib/types';

/**
 * Sessão separada por servidor: um token emitido pelo servidor de desenvolvimento
 * não é reaproveitado em produção (o app abre no login ao trocar de servidor).
 */
const serverKey = config.apiUrl.replace(/^https?:\/\//, '').replace(/[^A-Za-z0-9._-]/g, '_');

/** Chaves aceitas pelo SecureStore: alfanuméricos, ".", "-" e "_". */
const KEYS = {
  authToken: `icppd.auth_token.${serverKey}`,
  profile: `icppd.profile.${serverKey}`,
  pushToken: 'icppd.push_token',
} as const;

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await SecureStore.getItemAsync(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    // Valor corrompido ou chave do Keystore perdida (ex.: restauração de backup): começa do zero.
    await SecureStore.deleteItemAsync(key).catch(() => undefined);
    return null;
  }
}

/**
 * Sessão guardada no armazenamento criptografado do aparelho (Android Keystore).
 * O perfil fica em cache para o app abrir sem internet; o servidor continua sendo a fonte da verdade.
 */
export const secureStorage = {
  getToken: (): Promise<string | null> => SecureStore.getItemAsync(KEYS.authToken).catch(() => null),
  setToken: (token: string): Promise<void> => SecureStore.setItemAsync(KEYS.authToken, token),
  clearToken: (): Promise<void> => SecureStore.deleteItemAsync(KEYS.authToken),

  getProfile: (): Promise<Profile | null> => readJson<Profile>(KEYS.profile),
  setProfile: (profile: Profile): Promise<void> => SecureStore.setItemAsync(KEYS.profile, JSON.stringify(profile)),
  clearProfile: (): Promise<void> => SecureStore.deleteItemAsync(KEYS.profile),

  /** Token FCM deste aparelho: enviado ao sair, para o servidor parar de mandar push para ele. */
  getPushToken: (): Promise<string | null> => SecureStore.getItemAsync(KEYS.pushToken).catch(() => null),
  setPushToken: (token: string): Promise<void> => SecureStore.setItemAsync(KEYS.pushToken, token),
};
