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

## Login

O app abre numa tela de login (`src/features/auth/`) sobre o mesmo fundo, num `GlassSurface`. Campos:
"Email ou usuário" e "Senha"; o link "Cadastre-se" troca o **conteúdo do mesmo pane** (altura animada
por `AutoHeight`) para email, usuário, senha e confirmar senha. Depois de cadastrar, volta ao login
com o usuário preenchido.

- **Validação (`validation.ts`):** login só exige os dois campos preenchidos; cadastro exige todos,
  email com formato válido e confirmação igual à senha.
- **Serviço:** `src/services/auth.ts` tem `login` e `signup` mockados com atraso, no mesmo molde do
  `sendFrame`. Sem backend, não há autenticação real.
- **Manter conectado:** checkbox no login (desmarcada por padrão). Marcada, `session.ts` grava
  `{ identifier }` em `localStorage` (`ferrofluid.session`) e o app abre direto no display; sem ela,
  recarregar volta ao login. Sem token, isso é só uma flag sem valor de segurança; com o backend, o
  módulo passa a guardar o token. O botão **Sair** fica em Configurações, limpa a sessão e volta ao
  login com um fade simples.
- **Transição:** `App` guarda `authenticated` (sem roteador) e usa `AnimatePresence mode="wait"`. O
  pane de login sobe (~0,7 s) até sair da tela e só então o display surge devagar (~1,6 s).
  `opacity` é animada no próprio `GlassSurface`/`TabBar` (`motionProps`), não num ancestral, para não
  perder a refração do `backdrop-filter`.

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

- Adotar o contrato do [ADR 0004](../adr/0004-backend.md): login, cadastro, `GET /display` e `{rows, columns, data}` no `sendFrame` seguem o [ADR 0005](../adr/0005-integracao-frontend-backend.md); histórico e favoritos ainda não têm interface.
- Deploy do frontend (Fase 7; Amplify é a intenção da timeline).
- Dimensão real da matriz (tarefa `matriz_contagem`) e se o backend passa a informá-la.
