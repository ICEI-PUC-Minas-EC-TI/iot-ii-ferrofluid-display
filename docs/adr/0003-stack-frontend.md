# 0003 — Stack do frontend

- **Status:** Aceito
- **Fase da timeline:** Fase 7 — Cloud & Frontend
- **Depende de:** nenhum ADR (deploy e protocolo com o backend continuam em aberto)

## Contexto

A timeline prevê "app React" na Fase 7, mas nada estava decidido. O primeiro passo é a tela que
controla o display (pixels clicáveis, enviar quadro), com experiência fluida e estética liquid glass.

## Alternativas consideradas

- **Svelte 5 / Vue:** animação mais "nativa", mas fora do que a timeline já prevê (React + Amplify).
- **Next.js:** SSR não é necessário; o app é uma SPA estática.
- **Canvas para a grade:** só compensaria acima de ~1000 células; o DOM dá animação por célula e acessibilidade.
- **Pixel com intensidade contínua na UI:** o dado de intensidade é do backend e do firmware; a UI é binária.
- **React Router desde já:** duas visões cabem em abas por estado local; adotar na terceira visão.

## Decisão

Decidido em 2026-10-22 via `/grill-with-docs`:

- React 19 + TypeScript + Vite (SPA), Tailwind CSS v4 + Motion, grid em DOM com pointer events.
- pnpm, Biome, Vitest + Testing Library. Estado em `useReducer` local.
- Código em `App/frontend/`; `backend/` passa a `App/backend/`.
- Quadro é `boolean[][]`. `rows` e `cols` são configuráveis (padrão 16×9, placeholder).
- O envio passa por `sendFrame`, isolado num serviço (mock até o contrato existir).

## Consequências

- O frontend envia as dimensões junto com o quadro; **o backend deve validar `rows`/`cols` contra o
  hardware real**, ou um quadro de tamanho errado chega ao firmware.
- Trocar o mock pelo cliente real muda um arquivo só.
- Deploy fora da máquina local (Amplify, nginx no Compose ou servido pelo backend Go) segue em aberto.
- Como o frontend não é um serviço do Compose, o desenvolvimento usa `vite dev` fora do Docker.
