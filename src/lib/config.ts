/**
 * Configuração pública do app. Valores vêm de variáveis EXPO_PUBLIC_* (.env),
 * que são embutidas no APK: nunca coloque segredos aqui.
 */
export const config = {
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:8000/api/v1',
} as const;
