# Infra (Docker)

**Estado:** ambiente local de desenvolvimento via Docker Compose.

## O que existe

[`docker-compose.yml`](../../docker-compose.yml) sobe dois serviços:

| Serviço | Origem | Porta | Observação |
|---|---|---|---|
| `mysql` | `mysql:8.0` | `MYSQL_HOST_PORT` (padrão 3306) | volume `mysql_data`, healthcheck |
| `backend` | [`App/backend/`](../../App/backend/Dockerfile), alvo `dev` | 8080 | air recompila ao mudar `.go`; `depends_on` o `mysql` saudável; `extra_hosts` com `host.docker.internal` |
| `frontend` | [`App/frontend/`](../../App/frontend/Dockerfile) | 5173 | `vite dev --host` com HMR; `node_modules` em volume nomeado |

O código de `backend` e `frontend` é montado por volume ([ADR 0004](../adr/0004-backend.md)). Em bind
mounts os eventos de arquivo não chegam, então o air e o Vite usam polling (no Vite, só quando
`VITE_USE_POLLING` está definida, o que o Compose faz; no host o padrão é desligado). O Dockerfile do
backend tem o alvo final enxuto (sem `--target`) para o deploy futuro.

```bash
cp .env.example .env     # preencha os valores reais
docker compose up --build            # mysql + backend + frontend
docker compose up mysql backend      # só o backend
curl localhost:8080/health           # frontend em http://localhost:5173
```

O backend precisa do firmware no ar ([ADR 0007](../adr/0007-protocolo-backend-firmware.md)): sem o Pi, rode o
firmware em modo simulação no host e use `DISPLAY_URL=http://host.docker.internal:8000` (o `extra_hosts`
faz esse nome funcionar no Linux). Ver [firmware](./firmware.md).

`pnpm dev` no host continua funcionando. Se a porta 3306 estiver ocupada, defina `MYSQL_HOST_PORT`
no `.env`. O `frontend` ainda não consome `VITE_API_URL`: o envio segue mockado até o backend ter as
rotas.

## A definir

- Deploy do frontend e fora da máquina local (o glossário cita AWS no escopo do monorepo, sem decisão).
- CI.
- Atualização do firmware no Pi além do `scp` + restart manual ([firmware](./firmware.md)).
