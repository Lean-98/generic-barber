# Backups de la base de datos

Dos copias automáticas, en dos máquinas:

| Dónde | Script | Qué hace | Cuándo |
| --- | --- | --- | --- |
| VPS | `scripts/backup-db.sh` | Dump comprimido en `~/backups/authentic-barber/`. Guarda 7 días | Todos los días a las 00:30 (hora argentina) |
| Tu PC | `scripts/pull-backups.sh` | Baja esa carpeta a `~/backups-vps/authentic-barber/`. Guarda 30 días | 12:05 y al prender la PC |

La VPS conserva 7 días, así que la PC puede estar apagada algunos días sin perder ninguno.

**No incluye:** `.env.production` (guardar una copia aparte, en un lugar seguro: sin ese
archivo no se puede volver a levantar el sistema igual) ni las imágenes, que están en Cloudinary.

## Instalación en la VPS

Necesita `cron` y `rsync`. Primero, una prueba con el mismo entorno mínimo que usa cron:

```bash
env -i HOME=/home/debian PATH=/usr/bin:/bin /home/debian/clientes/authentic-barber/scripts/backup-db.sh
```

Tiene que terminar en `OK -> ...`. Después, `crontab -e` y agregar (la VPS está en UTC: 03:30 son las 00:30 de Argentina):

```
30 3 * * * /home/debian/clientes/authentic-barber/scripts/backup-db.sh >> /home/debian/backups/authentic-barber.log 2>&1
```

## Instalación en la PC

Usa la llave SSH `~/.ssh/vps_backup`, que tiene que estar autorizada en la VPS. Prueba manual:

```bash
VPS=debian@IP_DEL_VPS ./scripts/pull-backups.sh
```

Y en `crontab -e`:

```
5 12 * * * VPS=debian@IP_DEL_VPS /RUTA/AL/REPO/scripts/pull-backups.sh >> $HOME/backups-vps/pull-authentic-barber.log 2>&1
@reboot sleep 180 && VPS=debian@IP_DEL_VPS /RUTA/AL/REPO/scripts/pull-backups.sh >> $HOME/backups-vps/pull-authentic-barber.log 2>&1
```

Si la VPS deja de generar backups, el log de la PC dice `ERROR: no hay ningún backup de los
últimos 2 días` y no se borra ninguno de los viejos. No manda avisos: conviene mirarlo cada tanto.

## Probar que un backup sirve (no toca la base real)

En la VPS, desde la raíz del proyecto. Conviene repetirlo cada tanto.

```bash
DC="docker compose --env-file .env.production -f docker-compose.prod.yml"
$DC exec -T db sh -c 'createdb -U "$POSTGRES_USER" restore_test'
gunzip -c "$(ls -t ~/backups/authentic-barber/*.sql.gz | head -1)" | \
  $DC exec -T db sh -c 'psql -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" restore_test' > /dev/null
echo 'SELECT (SELECT count(*) FROM personas) AS clientes, (SELECT count(*) FROM turnos) AS turnos;' | \
  $DC exec -T db sh -c 'psql -U "$POSTGRES_USER" restore_test'
$DC exec -T db sh -c 'dropdb -U "$POSTGRES_USER" restore_test'
```

Los números tienen que parecerse a los del panel.

## Restaurar sobre la base real

**Reemplaza todo lo que haya**: se pierde lo cargado después de ese backup. Hacer antes un
backup del estado actual con `./scripts/backup-db.sh`.

```bash
DC="docker compose --env-file .env.production -f docker-compose.prod.yml"
$DC stop backend
gunzip -c ~/backups/authentic-barber/authentic_barber_FECHA.sql.gz | \
  $DC exec -T db sh -c 'psql -q --single-transaction -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" "$POSTGRES_DB"'
$DC start backend
```

Va todo en una transacción: si algo falla, la base queda como estaba.
