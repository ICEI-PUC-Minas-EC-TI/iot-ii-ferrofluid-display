# Backend (Go)

**Estado:** decisões no [ADR 0004](../adr/0004-backend.md); código ainda é o placeholder
`App/backend/main.go` com `GET /health` (faz `Ping` no MySQL e responde `200 ok` ou `503`).

## O que existe

- Módulo Go em `App/backend/` (`go.mod`), driver `github.com/go-sql-driver/mysql`.
- Configuração por variáveis de ambiente (modelo em [`.env.example`](../../.env.example)).
- Serviço `backend` do [`docker-compose.yml`](../../docker-compose.yml), porta `8080`.

## Decidido (a implementar)

- Gin, HTTP/REST em JSON sob `/api/v1`; GORM com `AutoMigrate`; JWT + bcrypt.
- Escopo: receber/validar quadros, repassar ao display, autenticar usuários, persistir usuários,
  histórico (10) e favoritos (50).
- Quadro na API: `{rows, columns, data}`, `data` achatado com `0`/`1`. Dimensões vêm de
  `DISPLAY_ROWS`/`DISPLAY_COLS`; divergência retorna 422.
- Endpoints, regras de histórico e favoritos, pacotes em `internal/`, formato de erro, logs, testes
  e ordem das 5 fatias: ver o ADR.

## A definir

- Protocolo backend→firmware (o display fica atrás de `DisplaySink`, com fake por enquanto;
  [ADR 0002](../adr/0002-plataforma-rpi5-vs-teensy.md)).
- Prazos dos tokens, CI, deploy.
