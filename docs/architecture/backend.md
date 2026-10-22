# Backend (Go)

**Estado:** placeholder. `backend/main.go` expõe só `GET /health`, que faz `Ping` no MySQL e
responde `200 ok` ou `503`. O próprio arquivo avisa que deve ser substituído pelo código real.

## O que existe

- Módulo Go em `backend/` (`go.mod`), driver `github.com/go-sql-driver/mysql`.
- Configuração por variáveis de ambiente: `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`,
  `MYSQL_USER`, `MYSQL_PASSWORD` (modelo em [`.env.example`](../../.env.example)).
- Roda como serviço `backend` do [`docker-compose.yml`](../../docker-compose.yml), porta `8080`.

## A definir

- Responsabilidades reais do backend (telemetria? comandos para o display? API para o frontend?).
- Estrutura de pacotes, roteamento, testes.
- Contrato com o firmware e com o frontend.
