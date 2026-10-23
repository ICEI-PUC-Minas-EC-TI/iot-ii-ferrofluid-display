# Backend (Go)

**Estado:** fatias 1 e 2 do [ADR 0004](../adr/0004-backend.md) prontas (estrutura, `GET /health`,
`GET /api/v1/display`, `POST /api/v1/frames`). Auth, histórico e favoritos ainda não existem.

## O que existe

- Módulo Go `ferrofluid-display/backend` em `App/backend/` (Go 1.25: as dependências transitivas do Gin exigem 1.24+).
- `cmd/server/main.go` só monta tudo; o resto vive em `internal/`: `config` (ambiente, falha listando
  todas as variáveis ausentes), `database` (GORM/MySQL) e `httpapi` (roteador Gin, log por request).
- `GET /health`: `200 {"status":"ok"}` ou `503 {"status":"unavailable"}`; o erro vai só para o log.
- `GET /api/v1/display` devolve `{rows, columns}` (de `DISPLAY_ROWS`/`DISPLAY_COLS`, obrigatórias).
- `POST /api/v1/frames` (`{rows, columns, data}`): `204`; `400 invalid_json`; `413 payload_too_large`
  (> 1 MiB); `422 dimensions_mismatch` ou `invalid_frame`; `502 display_unavailable`. Erros no formato
  `{"error":{"code","message"}}` (`internal/apierror`). **Sem auth até a fatia 3.**
- O display fica atrás de `display.Sink`; hoje é um `LogSink` falso. `frames.Service` serializa os
  envios com mutex (o último a chegar vence). `internal/display` guarda `Frame`, `Sink` e a validação.
- Encerramento limpo em SIGINT/SIGTERM. Testes: `cd App/backend && go test ./...`.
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
