# Backend (Go)

**Estado:** as 5 fatias do [ADR 0004](../adr/0004-backend.md) estão prontas (estrutura, `GET /health`, display,
quadros, auth, histórico e favoritos).

## O que existe

- Módulo Go `ferrofluid-display/backend` em `App/backend/` (Go 1.25: as dependências transitivas do Gin exigem 1.24+).
- `cmd/server/main.go` só monta tudo; o resto vive em `internal/`: `config` (ambiente, falha listando
  todas as variáveis ausentes), `database` (GORM/MySQL) e `httpapi` (roteador Gin, log por request).
- `GET /health`: `200 {"status":"ok"}` ou `503 {"status":"unavailable"}`; o erro vai só para o log.
- `GET /api/v1/display` devolve `{rows, columns}` (de `DISPLAY_ROWS`/`DISPLAY_COLS`, obrigatórias).
- `POST /api/v1/frames` (`{rows, columns, data}`): `204`; `400 invalid_json`; `413 payload_too_large`
  (> 1 MiB); `422 dimensions_mismatch` ou `invalid_frame`; `502 display_unavailable`. Erros no formato
  `{"error":{"code","message"}}` (`internal/apierror`).
- **Auth** (`internal/auth`): `POST /api/v1/auth/signup` (`{email, username, password}` → `201
  {id, email, username}`, sem token) e `POST /api/v1/auth/login` (`{identifier, password, remember}` →
  `200 {token, expiresAt, user}`). JWT HS256 de 12 h, ou 30 dias com `remember`; senha em bcrypt.
  Email e usuário são aparados e guardados em minúsculas; usuário: 3–32 de `a-z 0-9 _ . -`, sem `@`;
  senha: 8 caracteres a 72 bytes. Erros: `401 invalid_credentials` (igual para usuário inexistente e senha
  errada), `409 email_taken`/`username_taken`, `422 invalid_email`/`invalid_username`/`invalid_password`.
- **Histórico** (`internal/frames`): `POST /frames` aceito pelo display grava o quadro para o usuário e
  mantém só os 10 mais recentes (corte na mesma transação). Quadro inválido ou falha do display não
  gravam; se só a gravação falhar, o envio responde 204 e o erro vai para o log.
  `GET /api/v1/frames/history` → `200 {"items":[{id, rows, columns, data, createdAt}]}`, mais recente
  primeiro; `DELETE /api/v1/frames/history` → `204`, idempotente. Cada usuário vê só o seu.
- **Favoritos** (`internal/favorites`): cópia independente do quadro, com nome de 1 a 50 caracteres e até
  50 por usuário (o teto é checado numa transação que trava a linha do usuário). `POST /api/v1/favorites`
  (`{name, rows, columns, data}`, quadro com as dimensões atuais) → `201`; `GET /favorites` →
  `{"items":[{id, name, rows, columns, data, createdAt}]}`, mais recente primeiro; `DELETE /favorites/:id`
  → `204`; `POST /favorites/:id/send` → `204`, pelo mesmo caminho de `POST /frames` (entra no histórico).
  Erros: `422 invalid_name`/`invalid_frame`/`dimensions_mismatch` (também no send de favorito com
  dimensão antiga, que continua salvo), `409 favorite_limit_reached`, `404 favorite_not_found` (id
  inexistente, não numérico ou de outro usuário).
- `/display`, `/frames` (inclusive o histórico) e `/favorites` exigem `Authorization: Bearer <jwt>` (`401 unauthorized`); `/health` e as rotas
  de auth são públicas. Sem limite de tentativas de login por enquanto.
- `JWT_SECRET` é obrigatório e tem de ter 32+ caracteres (`openssl rand -hex 32`).
- Testes de repositório com MySQL real: `docker compose exec backend go test -tags integration ./internal/auth/ ./internal/frames/ ./internal/favorites/` (sem `-race`: a imagem Alpine não tem cgo; o `-race` roda no host).
- O display fica atrás de `display.Sink`; hoje é um `LogSink` falso. `frames.Service` serializa os
  envios com mutex (o último a chegar vence). `internal/display` guarda `Frame`, `Sink` e a validação.
- Encerramento limpo em SIGINT/SIGTERM. Testes: `cd App/backend && go test ./...`.
- **CORS** (`internal/httpapi/cors.go`): libera só a origem de `CORS_ALLOWED_ORIGIN` (obrigatória), com
  `GET, POST, DELETE, OPTIONS` e os headers `Authorization, Content-Type`; o preflight responde `204`.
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

## Decidido (a implementar): protocolo com o firmware

[ADR 0007](../adr/0007-protocolo-backend-firmware.md): o `LogSink` dá lugar a um `Sink` HTTP que chama o Pi
(`DISPLAY_URL`, `DISPLAY_TOKEN`, timeout de 2 s). `DISPLAY_ROWS`/`DISPLAY_COLS` saem: `GET /display`
consulta o Pi na hora, e o `422 dimensions_mismatch` passa a vir do Pi. Qualquer outra falha do Pi vira
`502 display_unavailable`.

## A definir

- Prazos dos tokens, CI, deploy.
