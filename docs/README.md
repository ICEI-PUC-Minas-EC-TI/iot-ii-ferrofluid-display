# Documentação técnica — Display de Ferrofluido

Esta pasta é a fonte de verdade sobre **o que existe e o que foi decidido** no projeto. Não trata de como um agente de IA deve se comportar (isso vive em `.claude/`) — trata de arquitetura, decisões técnicas e como o projeto está organizado.

## Índice

- [`architecture/`](./architecture/README.md) — arquitetura por área: [firmware](./architecture/firmware.md), [backend](./architecture/backend.md), [frontend](./architecture/frontend.md), [banco de dados](./architecture/database.md), [infra](./architecture/infra.md). O README da pasta é o mapa de como as áreas se falam.
- [`adr/`](./adr) — Architecture Decision Records (ADRs). Cada decisão técnica relevante tem um arquivo próprio, com contexto, alternativas, decisão e status. Uma decisão que muda **não edita o ADR antigo** — cria um novo ADR que a substitui e referencia o anterior. Isso preserva o histórico de raciocínio. Novo ADR parte de [`_template.md`](./adr/_template.md).
  - [`0001-driver-eletroima-i2c-vs-spi.md`](./adr/0001-driver-eletroima-i2c-vs-spi.md) — **Aceito: rota I2C.** Rota SPI (TPIC6B595) vs. rota I2C (PCA9685+ULN2803) para os drivers dos eletroímãs.
  - [`0002-plataforma-rpi5-vs-teensy.md`](./adr/0002-plataforma-rpi5-vs-teensy.md) — **Aceito: Raspberry Pi 5** (sem gate). Raspberry Pi 5 vs. Teensy 4.0 como controlador principal.
- [`../GLOSSARY.md`](../GLOSSARY.md) — termos de domínio (hardware, protocolos, referências de projeto), na raiz porque é o arquivo que o `/grill-with-docs` lê e atualiza.
- [`project/timeline.md`](./project/timeline.md) — as 10 fases e ~98 tarefas do projeto, com o racional de cada fase.
- [`project/jira.md`](./project/jira.md) — como o board Jira (projeto `KAN`) espelha essa timeline: epics, campos nativos usados no lugar de custom fields, e links de dependência.
- [`project/restricoes.md`](./project/restricoes.md) — prazo, orçamento, componentes, limites elétricos e exigências do curso. **A preencher.**
- [`workflow/grill-with-docs.md`](./workflow/grill-with-docs.md) — como usamos o `/grill-with-docs` antes de cada decisão técnica.
- [`code-style/git.md`](./code-style/git.md) — formato de commit (`tipo(escopo): mensagem`) e escopos por área.

## Como manter isso atualizado

Este conteúdo nasceu de uma migração manual do histórico de planejamento (chat) para o repositório. Daqui pra frente:

- Toda decisão técnica nova ou revisitada passa pelo [`/grill-with-docs`](./workflow/grill-with-docs.md) e vira um novo arquivo em `adr/`, numerado sequencialmente (`000N-titulo.md`).
- Quando uma decisão "em aberto" for finalmente tomada (ex.: `0001`, driver), o próprio ADR é atualizado: o campo `Status` muda para `Aceito`, e a seção "Decisão" registra a escolha final e a data — sem apagar o histórico do debate que já estava lá.
- Depois do ADR, o doc da área em `architecture/` é atualizado com o resultado.
- O deck de slides (`proposta-display-ferrofluido.pptx`) ainda reflete decisões antigas/desatualizadas (driver "já escolhido" como SPI, plataforma como ESP32) — está fora do escopo desta pasta atualizá-lo automaticamente; isso é uma tarefa própria da timeline (Fase 9, `doc_slides_update`).
