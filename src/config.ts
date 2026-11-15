/** Настройки сборки. Значения по умолчанию подходят для стенда pier-stand. */
export const config = {
  oidcAuthority: import.meta.env.VITE_OIDC_AUTHORITY || 'http://localhost:8080/realms/demo',
  oidcClientId: import.meta.env.VITE_OIDC_CLIENT_ID || 'pier-ui',
  oidcScope: import.meta.env.VITE_OIDC_SCOPE || 'openid',
  apiBase: import.meta.env.VITE_API_BASE || '',
}
