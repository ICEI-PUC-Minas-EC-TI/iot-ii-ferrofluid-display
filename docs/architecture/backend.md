# Backend (Go)

**Estado:** placeholder. `App/backend/main.go` expõe só `GET /health`, que faz `Ping` no MySQL e
responde `200 ok` ou `503`. O próprio arquivo avisa que deve ser substituído pelo código real.

## O que existe

- Módulo Go em `App/backend/` (`go.mod`), driver `github.com/go-sql-driver/mysql`.
- Configuração por variáveis de ambiente: `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`,
  `MYSQL_USER`, `MYSQL_PASSWORD` (modelo em [`.env.example`](../../.env.example)).
- Roda como serviço `backend` do [`docker-compose.yml`](../../docker-compose.yml), porta `8080`.

## A definir

- Responsabilidades reais do backend (telemetria? comandos para o display? API para o frontend?).
- Estrutura de pacotes, roteamento, testes.
- Contrato com o firmware e com o frontend. O frontend espera receber um quadro (`boolean[][]`)
  junto com `rows` e `cols`; **validar essas dimensões contra o hardware real é responsabilidade
  do backend** ([ADR 0003](../adr/0003-stack-frontend.md)).
