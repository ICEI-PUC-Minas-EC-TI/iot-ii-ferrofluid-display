# Frontend

**Estado:** implementado em `App/frontend/` (a pasta `App/` também guarda `App/backend/`), com envio
mockado. Stack decidida no [ADR 0003](../adr/0003-stack-frontend.md).

```bash
cd App/frontend
pnpm install
pnpm dev      # servidor local
pnpm test     # Vitest
pnpm lint     # Biome
pnpm build
```

## O que o frontend faz

Só controla o display: o usuário monta um **quadro** clicando (ou arrastando sobre) **pixels** e o
envia ao display. Pixel desligado é branco; ligado é preto. Há duas visões: **Controle** (grade +
botões Enviar e Limpar quadro) e **Configurações** (`cols` e `rows`). Telemetria está fora do escopo,
mas a estrutura não impede novas telas.

## Stack

| Camada | Escolha |
|---|---|
| Framework / build | React 19 + TypeScript + Vite (SPA, sem SSR) |
| Estilo / animação | Tailwind CSS v4 + Motion; estética liquid glass em preto, cimento e branco; `GlassSurface` (vidro com refração de borda em Chromium e fosco nos demais) envolve a aba ativa |
| Grid | DOM (um `<button>` por pixel), pointer events, arrastar para pintar; teclado com setas (roving tabindex) |
| Ferrofluido | Camada de tinta sobre os botões, fundida por filtro SVG (blur + limiar no alfa) e iluminada por `fePointLight` que segue o ponteiro, relativa à grade |
| Estado | `useReducer` local; sem store global nem roteador até a terceira visão |
| Testes | Vitest + Testing Library |
| Ferramentas | pnpm, Biome |

## Decisões de comportamento

- **Efeito de ferrofluido:** pixel ligado é uma gota preta que sobe com overshoot; vizinhos ligados tremem em onda
  ao ligar/desligar; vizinhos se fundem numa mancha contínua. O brilho concentra sob o ponteiro e some
  longe dele. A oscilação das formas só roda com o mouse sobre a grade, porque cada frame refaz o
  filtro inteiro (medido: ~15 fps contínua vs ~54-59 em repouso, em Chrome sem GPU).
  Respeita `prefers-reduced-motion`.
- **Quadro:** `boolean[][]` (linhas por colunas). Intensidade contínua é assunto do backend e do firmware.
- **Dimensão:** padrão `cols=16`, `rows=9`, editável em Configurações, salvo em `localStorage`, limites
  de UI de 1 a 32 por eixo. Os valores são **placeholders de desenvolvimento**, não restrição do hardware.
- **Redimensionar:** preserva a área comum ao quadro antigo e ao novo; o restante entra desligado.
- **Envio:** módulo de serviço com `sendFrame(frame, rows, cols): Promise<void>`, hoje um mock com
  atraso; a UI tem estados de enviando, sucesso e erro.
- **Organização:** por funcionalidade (`src/features/display-control/`, `src/features/settings/`).

## A definir

- Protocolo e contrato com o backend (REST, WebSocket ou MQTT).
- Deploy do frontend (Fase 7; Amplify é a intenção da timeline).
- Dimensão real da matriz (tarefa `matriz_contagem`) e se o backend passa a informá-la.
