# Infra (Docker)

**Estado:** ambiente local de desenvolvimento via Docker Compose.

## O que existe

[`docker-compose.yml`](../../docker-compose.yml) sobe dois serviços:

| Serviço | Imagem | Porta | Observação |
|---|---|---|---|
| `mysql` | `mysql:8.0` | 3306 | volume `mysql_data`, healthcheck |
| `backend` | build de [`App/backend/`](../../App/backend/Dockerfile) | 8080 | `depends_on` o `mysql` saudável |

Comandos:

```bash
cp .env.example .env     # preencha os valores reais
docker compose up --build
curl localhost:8080/health
```

**Planejado** ([ADR 0004](../adr/0004-backend.md)): serviço `frontend` (`vite dev`) e `backend` com hot reload (air), código montado por volume. `docker compose up` sobe tudo; `pnpm dev` no host e subir só parte continuam possíveis. Hoje o frontend roda local com `vite dev` ([ADR 0003](../adr/0003-stack-frontend.md)).

## A definir

- Deploy do frontend e fora da máquina local (o glossário cita AWS no escopo do monorepo, sem decisão).
- CI.
- Onde o firmware roda e como é atualizado.
