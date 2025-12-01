#!/usr/bin/env bash

# Testa rapidamente os endpoints publicados pelo Kong com chamadas GET.
# Uso: BASE_URL=http://localhost:8000 bash scripts/test-endpoints.sh
#      bash scripts/test-endpoints.sh http://localhost:8000

set -euo pipefail

BASE_URL="${1:-${BASE_URL:-http://localhost:8000}}"

ORDER_CLIENT_ID="${ORDER_CLIENT_ID:-}"

if [[ -z "${ORDER_CLIENT_ID}" ]]; then
  ORDER_CLIENT_ID="$(curl -sS -H 'Accept: application/json' "${BASE_URL}/users" \
    | grep -o '\"id\":\"[^\"]*\"' \
    | head -n 1 \
    | cut -d '"' -f 4)"
fi

endpoints=(
  "Users|/users"
  "Products|/products"
)

if [[ -n "${ORDER_CLIENT_ID}" ]]; then
  endpoints+=("Orders|/orders?clientId=${ORDER_CLIENT_ID}")
else
  echo "Aviso: nao encontrei clientId para testar /orders (defina ORDER_CLIENT_ID)."
fi

endpoints+=(
  "Payments|/payments"
  "Payment types|/payments/types"
)

echo "Base URL: ${BASE_URL}"
if [[ -n "${ORDER_CLIENT_ID}" ]]; then
  echo "Usando clientId para /orders: ${ORDER_CLIENT_ID}"
fi

for entry in "${endpoints[@]}"; do
  IFS='|' read -r label path <<< "${entry}"
  tmp_body="$(mktemp)"

  echo
  echo "=> ${label} -> ${BASE_URL}${path}"

  status="$(curl -sS -o "${tmp_body}" -w '%{http_code}' -H 'Accept: application/json' "${BASE_URL}${path}")"
  body_preview="$(head -c 500 "${tmp_body}")"
  rm -f "${tmp_body}"

  echo "   status: ${status}"
  echo "   body: ${body_preview:-<empty>}"

  if [[ "${status}" -lt 200 || "${status}" -ge 300 ]]; then
    echo "   Erro: resposta nao-2xx, verifique o servico acima."
    exit 1
  fi
done

echo
echo "Todos os endpoints responderam com 2xx."
