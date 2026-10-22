# Infra (Docker)

**Estado:** ambiente local de desenvolvimento via Docker Compose.

## O que existe

[`docker-compose.yml`](../../docker-compose.yml) sobe dois serviços:

| Serviço | Imagem | Porta | Observação |
|---|---|---|---|
| `mysql` | `mysql:8.0` | 3306 | volume `mysql_data`, healthcheck |
| `backend` | build de [`backend/`](../../backend/Dockerfile) | 8080 | `depends_on` o `mysql` saudável |

Comandos:

```bash
cp .env.example .env     # preencha os valores reais
docker compose up --build
curl localhost:8080/health
```

## A definir

- Deploy fora da máquina local (o glossário cita AWS no escopo do monorepo, sem decisão).
- CI.
- Onde o firmware roda e como é atualizado.
