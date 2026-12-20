#!/usr/bin/env bash
# Levanta el entorno de desarrollo completo de Transportes Levante:
#
#   1. Una MariaDB desechable en Docker (misma imagen que la CI, mariadb:11.8),
#      con la base y el usuario que espera el backend. Se borra al terminar.
#   2. El backend de Spring Boot con el perfil de desarrollo (back/).
#   3. El frontend de Angular con recarga (web/), que hace proxy de /api al 8080.
#
# Uso:    scripts/dev.sh
# Parar:  Ctrl+C (detiene backend y frontend y borra el contenedor)
#
# Las credenciales son de desarrollo y valen solo dentro del contenedor
# desechable, igual que las efímeras de la CI en .github/workflows/ci.yml.
set -euo pipefail

cd "$(dirname "$0")/.."

CONTENEDOR_DB="transporte-dev-db"
IMAGEN_DB="mariadb:11.8"
PUERTO_DB=3306
PUERTO_BACK=8080
PUERTO_FRONT=4200

BACK_PID=""
FRONT_PID=""
DB_ARRANCADA=""

info()  { printf '\033[1;34m[dev]\033[0m %s\n' "$*"; }
error() { printf '\033[1;31m[dev]\033[0m %s\n' "$*" >&2; }

morir() { error "$*"; exit 1; }

usage() {
  sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'
}

puerto_ocupado() {
  (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null || return 1
  exec 3>&- 3<&-
  return 0
}

limpiar() {
  # Detiene los servidores y borra el contenedor, se llegue aquí por
  # Ctrl+C, por la muerte de un servidor o por un fallo del script.
  trap - EXIT INT TERM
  [ -n "$DB_ARRANCADA" ] && info "Parando el entorno…"
  for pid in "${FRONT_PID:-}" "${BACK_PID:-}"; do
    [ -n "$pid" ] && kill "$pid" 2>/dev/null || true
  done
  for pid in "${FRONT_PID:-}" "${BACK_PID:-}"; do
    [ -n "$pid" ] && wait "$pid" 2>/dev/null || true
  done
  if [ -n "$DB_ARRANCADA" ]; then
    docker rm --force --volumes "$CONTENEDOR_DB" >/dev/null 2>&1 || true
    info "Entorno parado: backend, frontend y contenedor $CONTENEDOR_DB eliminados."
  fi
}
trap limpiar EXIT INT TERM

[ "${1:-}" = "--help" ] && { usage; exit 0; }

# --- Comprobaciones previas -------------------------------------------------

for orden in docker mvn npm; do
  command -v "$orden" >/dev/null || morir "Falta «$orden» en el PATH."
done
docker info >/dev/null 2>&1 || morir "Docker no responde. ¿Está el demonio arrancado?"

if puerto_ocupado "$PUERTO_DB"; then
  # Un contenedor de una ejecución anterior que no llegó a limpiarse es el
  # caso más común: se elimina y se reintenta.
  docker rm --force --volumes "$CONTENEDOR_DB" >/dev/null 2>&1 || true
  if puerto_ocupado "$PUERTO_DB"; then
    ocupante=$(docker ps --format '{{.Names}}' --filter "publish=$PUERTO_DB" | head -1)
    if [ -n "$ocupante" ]; then
      morir "El puerto $PUERTO_DB lo ocupa el contenedor «$ocupante». Paralo antes (docker rm -f \"$ocupante\") o revisa docker ps."
    fi
    morir "El puerto $PUERTO_DB está ocupado por un proceso que no es de Docker. Consulta: ss -ltnp \"sport = :$PUERTO_DB\""
  fi
fi

for puerto in "$PUERTO_BACK" "$PUERTO_FRONT"; do
  if puerto_ocupado "$puerto"; then
    morir "El puerto $puerto ya está ocupado. Consulta: ss -ltnp \"sport = :$puerto\""
  fi
done

# --- MariaDB desechable -----------------------------------------------------

info "Arrancando MariaDB desechable ($IMAGEN_DB) en 127.0.0.1:$PUERTO_DB…"
docker run --detach --rm --name "$CONTENEDOR_DB" \
  --publish "127.0.0.1:$PUERTO_DB:3306" \
  --env MARIADB_ROOT_PASSWORD=transporte \
  --env MARIADB_DATABASE=transporte \
  --env MARIADB_USER=transporte \
  --env MARIADB_PASSWORD=transporte \
  --health-cmd="healthcheck.sh --connect --innodb_initialized" \
  --health-start-period=30s --health-interval=5s --health-timeout=5s --health-retries=12 \
  "$IMAGEN_DB" >/dev/null
DB_ARRANCADA=1

# Misma espera que el paso «Wait for MariaDB» de la CI.
estado_db="desconocido"
for intento in $(seq 1 60); do
  estado_db=$(docker inspect --format '{{.State.Status}}/{{.State.Health.Status}}' "$CONTENEDOR_DB")
  case "$estado_db" in
    running/healthy) break ;;
    running/starting) sleep 2 ;;
    *) morir "MariaDB no llega a estar sana (estado: $estado_db). Registros: docker logs $CONTENEDOR_DB" ;;
  esac
done
[ "$estado_db" = "running/healthy" ] || morir "MariaDB no está lista (estado: $estado_db)."
info "MariaDB lista. Flyway aplicará las migraciones al arrancar el backend."

# --- Backend ----------------------------------------------------------------

info "Arrancando el backend con el perfil dev (back/)…"
(
  cd back
  SPRING_PROFILES_ACTIVE=dev \
  SPRING_DATASOURCE_PASSWORD=transporte \
  mvn --batch-mode --no-transfer-progress spring-boot:run
) &
BACK_PID=$!

# --- Frontend ---------------------------------------------------------------

info "Arrancando el frontend con recarga (web/)…"
if [ ! -d web/node_modules ]; then
  info "Faltan las dependencias del frontend; instalándolas (npm ci)…"
  npm ci --prefix web --no-audit --no-fund
fi
npm start --prefix web &
FRONT_PID=$!

# --- Listo ------------------------------------------------------------------

info "Esperando al backend en 127.0.0.1:$PUERTO_BACK…"
for intento in $(seq 1 90); do
  puerto_ocupado "$PUERTO_BACK" && break
  kill -0 "$BACK_PID" 2>/dev/null || morir "El backend se paró durante el arranque; revisa sus registros más arriba."
  sleep 1
done
if puerto_ocupado "$PUERTO_BACK"; then
  info "El backend responde en http://127.0.0.1:$PUERTO_BACK"
else
  info "El backend sigue arrancando; continúa en segundo plano."
fi

cat <<EOF

  ────────────────────────────────────────────────────────────
  Entorno de desarrollo levantado.

    Aplicación : http://localhost:$PUERTO_FRONT
    API        : http://127.0.0.1:$PUERTO_BACK  (catálogo: /api/communities)
    MariaDB    : 127.0.0.1:$PUERTO_DB · base «transporte» · transporte/transporte
                 (desechable: se borra al parar)

  Para con Ctrl+C: detiene backend y frontend y borra el contenedor.
  Los registros de backend y frontend llegan mezclados a esta terminal.
  ────────────────────────────────────────────────────────────

EOF

# Si un servidor muere, se limpia todo y se sale con su código.
estado=0
wait -n "$BACK_PID" "$FRONT_PID" || estado=$?
[ "$estado" -ne 0 ] && error "Un servidor se ha parado (código $estado); retirando el entorno…"
exit "$estado"
