#!/usr/bin/env bash
# Dump comprimido de la base de producción. Corre en la VPS, por cron.
# Ver docs/backups.md (instalación, restauración y cómo probar un backup).
set -euo pipefail
umask 077 # tiene datos personales de clientes: solo lo lee el dueño

cd "$(dirname "$0")/.."
BACKUP_DIR="${BACKUP_DIR:-$HOME/backups/authentic-barber}"
KEEP_DAYS="${KEEP_DAYS:-7}"

mkdir -p "$BACKUP_DIR"
FILE="$BACKUP_DIR/authentic_barber_$(date +%Y%m%d_%H%M%S).sql.gz"
# Se escribe con otro nombre y se renombra al final: si algo falla, no queda
# un archivo a medias que parezca un backup bueno.
TMP="$FILE.parcial"
trap 'rm -f "$TMP"' EXIT

docker compose --env-file .env.production -f docker-compose.prod.yml exec -T db \
  sh -c 'pg_dump -U "$POSTGRES_USER" --clean --if-exists "$POSTGRES_DB"' < /dev/null | gzip > "$TMP"

# pg_dump escribe esta línea solo si llegó hasta el final.
if ! gunzip -c "$TMP" | tail -n 20 | grep -c 'PostgreSQL database dump complete' > /dev/null; then
  echo "$(date '+%F %T') ERROR: el dump quedó incompleto" >&2
  exit 1
fi
mv "$TMP" "$FILE"

# Recién con el nuevo asegurado se borran los viejos.
find "$BACKUP_DIR" -name 'authentic_barber_*.sql.gz' -mtime +"$KEEP_DAYS" -delete
echo "$(date '+%F %T') OK -> $FILE ($(du -h "$FILE" | cut -f1))"
