#!/bin/sh
# Записывает настройки интерфейса из переменных окружения контейнера. Один образ
# подходит для любой платформы: адрес поставщика удостоверений задаётся при запуске.
set -eu

escape() {
  printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'
}

cat > /usr/share/nginx/html/config.js <<EOF
window.__PIER_CONFIG__ = {
  oidcAuthority: "$(escape "${OIDC_AUTHORITY}")",
  oidcClientId: "$(escape "${OIDC_CLIENT_ID}")",
  oidcScope: "$(escape "${OIDC_SCOPE}")"
};
EOF
