import * as SecureStore from 'expo-secure-store';

/** Chaves aceitas pelo SecureStore: alfanuméricos, ".", "-" e "_". */
const KEYS = {
  authToken: 'icppd.auth_token',
} as const;

export const secureStorage = {
  getToken: (): Promise<string | null> => SecureStore.getItemAsync(KEYS.authToken),
  setToken: (token: string): Promise<void> => SecureStore.setItemAsync(KEYS.authToken, token),
  clearToken: (): Promise<void> => SecureStore.deleteItemAsync(KEYS.authToken),
};
