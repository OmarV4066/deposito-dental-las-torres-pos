# Despliegue con Docker

## Requisitos

- Docker Desktop o Docker Engine 24 o posterior.
- Docker Compose v2.
- Puerto `3000` disponible, o definir otro mediante `APP_PORT`.

## Primer arranque

```bash
cp .env.example .env
```

Cambie al menos:

```dotenv
ADMIN_NAME="Administrador Las Torres"
ADMIN_EMAIL="admin@lastorres.local"
ADMIN_PASSWORD="una-contraseña-unica-y-segura"
```

Después ejecute:

```bash
docker compose up -d --build
docker compose ps
```

La aplicación queda en `http://localhost:3000`.

Las variables del administrador sólo crean la cuenta en una base vacía. Cambiarlas posteriormente no modifica contraseñas existentes.

## Persistencia

| Volumen | Montaje | Contenido |
| --- | --- | --- |
| `sistemaventasdepositodental_deposito_dental_data` | `/app/data` | SQLite |
| `sistemaventasdepositodental_deposito_dental_uploads` | `/app/public/uploads/users` | Avatares |

Es seguro recrear el contenedor:

```bash
docker compose down
docker compose up -d
```

No ejecute en producción:

```bash
docker compose down -v
```

`-v` elimina la base y las fotografías.

## Respaldo consistente

Ejecute el respaldo fuera del horario de venta:

```bash
mkdir -p backups
docker compose stop
docker run --rm \
  -v sistemaventasdepositodental_deposito_dental_data:/data:ro \
  -v sistemaventasdepositodental_deposito_dental_uploads:/uploads:ro \
  -v "$PWD/backups:/backup" \
  alpine sh -c 'tar -czf /backup/deposito-dental-backup.tar.gz /data /uploads'
docker compose start
```

Conserve respaldos diarios en otro disco. Un respaldo que permanece únicamente en la misma computadora no protege ante una falla física.

## Restauración

1. Detenga el servicio.
2. Haga un respaldo de emergencia del estado actual.
3. Verifique que el archivo elegido sea el correcto.
4. Restaure en volúmenes nuevos o en un entorno aislado primero.
5. Inicie la aplicación y valide login, último folio, inventario y avatares.

No sobrescriba una instalación operativa sin haber probado previamente la restauración.

## Actualización

```bash
docker compose stop
# Realizar respaldo
git pull --ff-only
docker compose build --no-cache
docker compose up -d
docker compose ps
```

Las actualizaciones no deben eliminar los volúmenes.

## Diagnóstico

```bash
docker compose ps
docker compose logs --tail=200
docker inspect deposito-dental-las-torres-pos --format '{{json .State.Health}}'
```

El servicio usa `restart: unless-stopped`; volverá a iniciar cuando Docker arranque, excepto si fue detenido manualmente.
