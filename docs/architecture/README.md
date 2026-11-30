# Arquitetura — visão geral

Este arquivo é só o mapa. O detalhe de cada área vive no seu próprio documento.

> **Estado:** rascunho. Só está escrito o que já existe no repositório ou foi decidido em ADR.
> O que ainda não foi decidido aparece como **a definir** — não é omissão, é a verdade do projeto hoje.

## Áreas

| Área | Doc | Estado hoje |
|---|---|---|
| Firmware (C/C++) | [`firmware.md`](./firmware.md) | Rota I2C no Raspberry Pi 5; protótipo 1×5 ([ADR 0001](../adr/0001-driver-eletroima-i2c-vs-spi.md), [ADR 0002](../adr/0002-plataforma-rpi5-vs-teensy.md)) |
| Backend (Go) | [`backend.md`](./backend.md) | Decidido no [ADR 0004](../adr/0004-backend.md); só `/health` implementado |
| Frontend | [`frontend.md`](./frontend.md) | Tela de controle implementada com envio mockado ([ADR 0003](../adr/0003-stack-frontend.md)) |
| Banco de dados (MySQL) | [`database.md`](./database.md) | Serviço no compose, sem schema |
| Infra (Docker) | [`infra.md`](./infra.md) | `docker-compose.yml` com `mysql` + `backend` |

## Como as áreas se falam

**Frontend ↔ backend:** HTTP/REST em JSON sob `/api/v1` ([ADR 0004](../adr/0004-backend.md)).

**Backend → firmware:** HTTP na rede local, com o backend chamando o servidor HTTP do Pi
(`GET /dimensions`, `POST /frame`, token compartilhado). O firmware é a fonte da verdade das dimensões.
Implementado; falta validar no Pi ([ADR 0007](../adr/0007-protocolo-backend-firmware.md)).

## Monorepo

O repositório é um monorepo. As pastas `App/`, `Codigo/`, `Banco de Dados/`, `Documentacao/`,
`Manual/` e `Apresentacao/` vêm do template do curso (IoT II, PUC Minas). O código de software vive
em `App/`: `App/backend/` (Go) e `App/frontend/` (React). O firmware vive em `App/firmware/` (Python).

## Regra de manutenção

- Cada área tem **um** doc; não duplique o conteúdo de um doc em outro, aponte com link.
- Decisão técnica → ADR em [`../adr/`](../adr) (via [`/grill-with-docs`](../workflow/grill-with-docs.md)).
  O doc da área só descreve o resultado e linka o ADR.
