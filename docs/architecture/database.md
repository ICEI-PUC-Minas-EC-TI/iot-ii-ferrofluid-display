# Banco de dados (MySQL)

**Estado:** serviço provisionado, tabela `users` criada pelo backend na subida (`AutoMigrate`). Modelo decidido no [ADR 0004](../adr/0004-backend.md).

## O que existe

- MySQL 8.0 como serviço `mysql` no [`docker-compose.yml`](../../docker-compose.yml), porta `3306`,
  volume `mysql_data`, com healthcheck (`mysqladmin ping`).
- Credenciais e nome do banco vêm de variáveis de ambiente (modelo em
  [`.env.example`](../../.env.example)); o `.env` real não é versionado.

A pasta `Banco de Dados/` do template do curso existe e está vazia — estado esperado.

## Tabelas

- `users`: `id`, `email` (único), `username` (único), `password_hash` (bcrypt), `created_at`. Email e
  username em minúsculas.
- `frame_history`: `id`, `user_id` (FK para `users`, `ON DELETE CASCADE`, indexado), `rows`, `columns`,
  `data` (JSON com o array achatado), `created_at`. No máximo 10 linhas por usuário.
- `favorite_frames`: `id`, `user_id` (FK para `users`, `ON DELETE CASCADE`, indexado), `name` (até 50),
  `rows`, `columns`, `data` (JSON), `created_at`. No máximo 50 linhas por usuário; nomes podem repetir.

## Modelo decidido

- `users`, `frame_history` (10 por usuário) e `favorite_frames` (teto de 50), as duas últimas ligadas a `users`.
- Quadros guardam `rows`, `columns` e o array achatado em coluna JSON.
- Migrations: `AutoMigrate` do GORM (só cria e adiciona colunas).

## A definir

- Política de retenção.
