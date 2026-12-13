# Deploy en Merida

La app corre con tres contenedores: `web` (Next), `api` (PostgREST) y `db` (Postgres 16).
PostgREST habla el mismo dialecto REST que Supabase, así que el código no cambió.

| Servicio | Puerto en la notebook |
|---|---|
| web | 127.0.0.1:3100 |
| db  | 127.0.0.1:3150 |
| api | solo red interna, no se publica |

## Primera vez

```sh
git clone https://github.com/mariamiska/presupuesto-familiar.git ~/proyectos/presupuesto-familiar
cd ~/proyectos/presupuesto-familiar
./deploy/generar-env.sh          # genera .env con secretos nuevos
docker compose up -d --build
```

Después, en Pangolin: recurso HTTP, subdominio `presupuesto`, site `merida`,
host `localhost`, puerto `3100`.

## Actualizar

```sh
cd ~/proyectos/presupuesto-familiar && git pull && docker compose up -d --build web
```

## Backup de la base

```sh
docker compose exec -T db pg_dump -U postgres presupuesto | gzip > ~/backups/presupuesto-$(date +%F).sql.gz
```

## Entrar con DBeaver

```sh
ssh -N -L 5432:localhost:3150 merida      # desde tu compu, dejarlo abierto
```
Usuario `postgres`, base `presupuesto`, clave: la de `POSTGRES_PASSWORD` en el `.env` del servidor.

## Si cambiás el schema

PostgREST cachea las tablas al arrancar. Después de un `alter table`:
```sh
docker compose restart api
```
