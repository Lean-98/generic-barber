#!/usr/bin/env bash
# Copia los backups de la VPS a esta máquina (correr desde tu PC, por cron).
# Idempotente: rsync solo baja lo nuevo, así que se puede correr seguido.
# Ver docs/backups.md.
set -euo pipefail
umask 077

VPS="${VPS:?Falta VPS, ej: VPS=debian@IP_DEL_VPS}"
KEY="${KEY:-$HOME/.ssh/vps_backup}"
DEST="${DEST:-$HOME/backups-vps/authentic-barber}"
KEEP_DAYS="${KEEP_DAYS:-30}"

mkdir -p "$DEST"
rsync -a --include='*.sql.gz' --exclude='*' \
  -e "ssh -i $KEY -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=15" \
  "$VPS:backups/authentic-barber/" "$DEST/"

# Si la VPS dejó de generar backups, se avisa y no se borra ninguno: si no, la
# retención terminaría eliminando los últimos que quedan.
if [ -z "$(find "$DEST" -name 'authentic_barber_*.sql.gz' -mtime -2)" ]; then
  echo "$(date '+%F %T') ERROR: no hay ningún backup de los últimos 2 días. Revisar el cron de la VPS." >&2
  exit 1
fi

find "$DEST" -name 'authentic_barber_*.sql.gz' -mtime +"$KEEP_DAYS" -delete
echo "$(date '+%F %T') OK -> $DEST ($(ls "$DEST" | wc -l) archivos)"
