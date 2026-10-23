# 0004 — Backend (Go + Gin)

- **Status:** Aceito e implementado (protocolo backend→firmware segue em aberto)
- **Fase da timeline:** Fase 7 — Cloud & Frontend
- **Depende de:** [ADR 0003](./0003-stack-frontend.md); o protocolo com o firmware depende do [ADR 0002](./0002-plataforma-rpi5-vs-teensy.md)

## Contexto

O backend era só `GET /health`. O frontend já tem login, cadastro e envio de quadro mockados, e
precisa de um contrato real. O firmware (plataforma e driver) ainda não está decidido.

## Alternativas consideradas

- **`database/sql` puro + `golang-migrate`:** schema auditável e migrations destrutivas seguras,
  porém mais código. Descartado em favor do GORM.
- **Proxy do Vite para `/api`:** evita CORS, mas só funciona com o dev server. Descartado.
- **Servir o frontend pelo Go:** adiado; o deploy do frontend é da Fase 7.
- **Quadro como `boolean[][]` na API:** descartado por `{rows, columns, data}` achatado, que
  permite intensidade contínua depois sem mudar a forma.

## Decisão

Decidido em 2026-10-23 via `/grill-with-docs`.

**Escopo:** receber e validar quadros, repassá-los ao display, autenticar **usuários** e persistir
usuários, **histórico** e **favoritos**. Telemetria fica fora desta fase.

**Protocolo com o frontend:** HTTP/REST, JSON, sob `/api/v1`. Com o firmware: **em aberto**. O display
fica atrás de uma interface Go (`DisplaySink`) com implementação fake/log; o envio é serializado por
mutex e o último a chegar vence.

**Quadro:** `{ "rows": 2, "columns": 3, "data": [0,1,0,1,1,0] }`, `data` achatado em ordem de
linha, só `0`/`1`, tamanho `rows × columns`. Dimensão diferente da do display, tamanho incoerente
ou valor inválido: **422**. JSON malformado: **400**. As dimensões do display vêm de `DISPLAY_ROWS`
e `DISPLAY_COLS` até a tarefa `matriz_contagem`; o frontend as lê de `GET /api/v1/display`.

**Endpoints** (JWT em todos, exceto os dois primeiros):

- `POST /auth/signup`, `POST /auth/login`
- `GET /display`
- `POST /frames` (envia e grava no histórico), `GET /frames/history`, `DELETE /frames/history`
- `GET /favorites`, `POST /favorites`, `DELETE /favorites/:id`, `POST /favorites/:id/send`

**Autenticação:** JWT no header `Authorization: Bearer`, senha em bcrypt, sem refresh token. Login
por email ou usuário, ambos únicos e sem diferenciar maiúsculas. "Manter conectado" emite token de
vida longa; o contrário, de vida curta. Logout é no cliente.

**Persistência:** MySQL via **GORM**, migrations por `AutoMigrate`. Tabelas `users`,
`frame_history` e `favorite_frames`, as duas últimas ligadas a `users`, com `rows`, `columns` e o
array achatado em coluna JSON.

- Histórico: 10 quadros por usuário; só envios aceitos gravam; o mais antigo sai na mesma transação.
- Favorito: cópia independente, com nome obrigatório, teto de 50 por usuário. Favorito com dimensão
  antiga permanece salvo, mas o envio é recusado com 422.

**Código:** `App/backend/internal/` por funcionalidade (`auth`, `frames`, `favorites`, `display`,
`config`, `httpapi`), cada uma com `handler`, `service` e `repository`; interfaces do lado de quem
consome. Erros como `{"error":{"code","message"}}`. Configuração só por ambiente, validada na
subida (`JWT_SECRET` sem padrão). Logs com `log/slog` em JSON. Testes: unitários com fakes,
handlers com `httptest`, repositórios contra MySQL real (build tag).

**Ambiente:** `docker compose up` sobe `mysql`, `backend` (air, hot reload) e `frontend`
(`vite dev`), com código montado. Também é possível subir só parte, ou rodar `pnpm dev` no host. O
frontend acha o backend por `VITE_API_URL`; o backend libera `CORS_ALLOWED_ORIGIN`.

**Ordem:** (1) estrutura, Gin, config, slog, `/health`; (2) `GET /display` e `POST /frames` com sink
fake; (3) auth; (4) histórico; (5) favoritos. Cada fatia começa depois de aprovada. Entre a 1 e a 2
entrou a fatia 1b: Compose de desenvolvimento com hot reload.

## Implementação

As 5 fatias foram implementadas em 2026-10-23. O resultado está descrito em
[`backend.md`](../architecture/backend.md) e [`database.md`](../architecture/database.md). Onde a
implementação detalhou ou se afastou do que está acima:

- **Go 1.25, não 1.23:** as dependências transitivas do Gin (`x/net`, `x/crypto`) exigem Go 1.24+.
  Ao adicionar dependências, não deixar `go get` subir o `go` do módulo para 1.26.
- **air fixado em `v1.65.0`:** o `latest` exige Go 1.26.
- **Quadro inválido:** além de 400 e 422, corpo acima de 1 MiB responde `413 payload_too_large`.
- **Favoritos:** o nome tem 1 a 50 caracteres e pode repetir; o teto de 50 é checado numa transação
  que trava a linha do usuário (`409 favorite_limit_reached`). Enviar um favorito passa pelo mesmo
  caminho de `POST /frames` e entra no histórico. Favorito inexistente, de outro usuário ou com id
  não numérico responde `404 favorite_not_found`.
- **Histórico:** falha ao gravar depois de o display aceitar o quadro não desfaz o envio (204); o
  erro vai para o log.
- **Banco:** `frame_history.user_id` tem índice só em `user_id`, não em `(user_id, id)`; o InnoDB já
  inclui a chave primária nos índices secundários.
- **Logs do GORM:** `record not found` é ignorado, porque é resultado normal em login inexistente e 404.
- **Testes de integração** dos repositórios rodam no container do backend, sem `-race` (Alpine sem cgo).

## Consequências

- `AutoMigrate` só cria e adiciona; não remove nem renomeia colunas. Mudança destrutiva em
  desenvolvimento exige apagar o volume do MySQL. Reavaliar antes da entrega final.
- O frontend precisa, no futuro, adotar `GET /display`, converter `boolean[][]` ↔ `data` no
  `sendFrame` e esconder `cols`/`rows` em Configurações.
- Trocar o fake pelo protocolo real do firmware muda só a implementação de `DisplaySink`.
- JWT sem refresh e sem revogação: token vazado vale até expirar.
- Não há limite de tentativas de login.
- Todas as rotas exceto `/health`, signup e login exigem JWT; o `DisplaySink` real ainda não existe.
