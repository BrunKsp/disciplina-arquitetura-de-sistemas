#!/usr/bin/env bash

# Testa rapidamente os endpoints publicados pelo Kong com chamadas GET.
# Uso: BASE_URL=http://localhost:8000 bash scripts/test-endpoints.sh
#      bash scripts/test-endpoints.sh http://localhost:8000

set -euo pipefail

BASE_URL="${1:-${BASE_URL:-http://localhost:8000}}"

endpoints=(
  "Users|/users"
  "Products|/products"
  "Orders|/orders"
  "Payments|/payments"
  "Payment types|/payments/types"
)

echo "Base URL: ${BASE_URL}"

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
