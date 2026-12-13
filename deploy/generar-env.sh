#!/bin/sh
# Genera .env con secretos nuevos. Se corre UNA vez, en el servidor.
# Los secretos no salen de la notebook: nunca se escriben en tu compu.
set -eu
cd "$(dirname "$0")/.."
[ -f .env ] && { echo "Ya existe .env, no lo piso."; exit 1; }

PG=$(openssl rand -hex 24)
JWT=$(openssl rand -hex 32)

# JWT HS256 firmado con JWT, con el claim role que PostgREST lee.
b64() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }
firmar() {
  h=$(printf '{"alg":"HS256","typ":"JWT"}' | b64)
  p=$(printf '{"role":"%s","iss":"merida","iat":1767139200,"exp":2240179200}' "$1" | b64)
  s=$(printf '%s.%s' "$h" "$p" | openssl dgst -sha256 -hmac "$JWT" -binary | b64)
  printf '%s.%s.%s' "$h" "$p" "$s"
}

umask 077
cat > .env <<ENV
POSTGRES_PASSWORD=$PG
JWT_SECRET=$JWT
NEXT_PUBLIC_SUPABASE_URL=http://api:3000
NEXT_PUBLIC_SUPABASE_ANON_KEY=$(firmar anon)
SUPABASE_SERVICE_ROLE_KEY=$(firmar service_role)
NEXT_PUBLIC_APP_URL=https://presupuesto.merida.ortellado.com
GEMINI_API_KEY=
EVOLUTION_API_URL=
EVOLUTION_API_KEY=
ENV

# authenticator usa la misma clave que Postgres.
sed -i "s/password '[^']*'/password '$PG'/" deploy/init/00-roles.sql
echo "Listo: .env creado (chmod 600). Completá GEMINI_API_KEY y las de Evolution a mano."
