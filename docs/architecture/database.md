# Banco de dados (MySQL)

**Estado:** serviço provisionado, sem schema.

## O que existe

- MySQL 8.0 como serviço `mysql` no [`docker-compose.yml`](../../docker-compose.yml), porta `3306`,
  volume `mysql_data`, com healthcheck (`mysqladmin ping`).
- Credenciais e nome do banco vêm de variáveis de ambiente (modelo em
  [`.env.example`](../../.env.example)); o `.env` real não é versionado.

A pasta `Banco de Dados/` do template do curso existe e está vazia — estado esperado.

## A definir

- Modelo de dados (o que é persistido: telemetria, padrões exibidos, configuração?).
- Estratégia de migrations.
- Política de retenção.
