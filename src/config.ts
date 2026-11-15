interface RuntimeConfig {
  oidcAuthority?: string
  oidcClientId?: string
  oidcScope?: string
  apiBase?: string
}

declare global {
  interface Window {
    __PIER_CONFIG__?: RuntimeConfig
  }
}

// Настройки контейнера (public/config.js) важнее настроек сборки.
const runtime: RuntimeConfig = window.__PIER_CONFIG__ ?? {}

/** Значения по умолчанию подходят для стенда pier-stand. */
export const config = {
  oidcAuthority:
    runtime.oidcAuthority ||
    import.meta.env.VITE_OIDC_AUTHORITY ||
    'http://localhost:8080/realms/demo',
  oidcClientId: runtime.oidcClientId || import.meta.env.VITE_OIDC_CLIENT_ID || 'pier-ui',
  oidcScope: runtime.oidcScope || import.meta.env.VITE_OIDC_SCOPE || 'openid',
  apiBase: runtime.apiBase || import.meta.env.VITE_API_BASE || '',
}
