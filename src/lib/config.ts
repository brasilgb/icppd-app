/**
 * Configuração pública do app. Valores vêm de variáveis EXPO_PUBLIC_* (.env),
 * que são embutidas no APK: nunca coloque segredos aqui.
 */
const apiUrl = (process.env.EXPO_PUBLIC_API_URL ?? 'https://icppd.com.br/api/v1').replace(/\/+$/, '');

export const config = {
  apiUrl,
  /** Site (recuperação de senha). Por padrão, a mesma origem da API. */
  siteUrl: (process.env.EXPO_PUBLIC_SITE_URL ?? apiUrl.replace(/\/api\/v1$/, '')).replace(/\/+$/, ''),
} as const;
