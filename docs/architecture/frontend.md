# Frontend

**Estado:** implementado em `App/frontend/` (a pasta `App/` também guarda `App/backend/`), integrado ao backend (login, cadastro,
tamanho do display, envio de quadro e histórico; favoritos ainda sem interface). Stack decidida no [ADR 0003](../adr/0003-stack-frontend.md).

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
envia ao display. Pixel desligado é branco; ligado é preto. Há três visões: **Frame** (grade +
botões Enviar e Limpar quadro), **Animação** (sequência de quadros) e **Configurações** (`cols` e `rows`). Telemetria está fora do escopo,
mas a estrutura não impede novas telas.

## Login

O app abre numa tela de login (`src/features/auth/`) sobre o mesmo fundo, num `GlassSurface`. Campos:
"Email ou usuário" e "Senha"; o link "Cadastre-se" troca o **conteúdo do mesmo pane** (altura animada
por `AutoHeight`) para email, usuário, senha e confirmar senha. Depois de cadastrar, volta ao login
com o usuário preenchido.

- **Validação (`validation.ts`):** login só exige os dois campos preenchidos; cadastro exige todos,
  email válido, usuário e senha nas regras do backend e confirmação igual à senha.
- **Serviços:** `src/services/api.ts` (`apiFetch`, `ApiError`) fala com `VITE_API_URL` sob `/api/v1`;
  `auth.ts` tem `login` e `signup`. Decisões no [ADR 0005](../adr/0005-integracao-frontend-backend.md).
- **Sessão:** `session.ts` guarda `{token, expiresAt, user}` em `localStorage` com "Manter
  conectado" e em `sessionStorage` sem ele; sessão vencida é descartada ao abrir. Um 401 numa chamada
  autenticada limpa a sessão e volta ao login com "Sessão expirada". O botão **Sair** fica em
  Configurações, limpa a sessão e volta ao login com um fade simples.
- **Erros:** os do backend e de rede aparecem no `ErrorModal` (vidro, mensagem em vermelho, texto
  de `services/errorMessages.ts`). A validação local do formulário segue inline.
- **Transição:** `App` guarda `authenticated` (sem roteador) e usa `AnimatePresence mode="wait"`. O
  pane de login sobe (~0,7 s) até sair da tela e só então o display surge devagar (~1,6 s).
  `opacity` é animada no próprio `GlassSurface`/`TabBar` (`motionProps`), não num ancestral, para não
  perder a refração do `backdrop-filter`.

## Histórico

O botão **Histórico** (vidro, na lateral esquerda; no celular, no canto inferior) abre um
**carrossel** sobre o display, com o fundo desfocado. Decisões no [ADR 0006](../adr/0006-carrossel-de-quadros.md).

- **Cards:** cada quadro enviado vira uma imagem SVG (`features/display-control/frameSvg.ts`) com o
  visual do display: mesmas células, gotas e filtro, e a luz em repouso. O carrossel é o
  `CircularCarousel` do React Bits, copiado para `src/components/` e adaptado (animação de saída,
  legenda só com o contador). `CarouselOverlay` cuida do portal, do blur e do ciclo de abrir e fechar.
- **Abrir e fechar:** os cards sobem por baixo (`rise`) e, ao fechar, afundam. Esc e clique fora
  fecham sem carregar. Com a lista vazia aparece "Nenhum quadro enviado ainda".
- **Escolher um card** carrega o quadro no editor (ação `load`) e fecha; **não envia**. Se o tamanho
  difere do atual, o `ConfirmModal` avisa antes e, ao confirmar, liga a sobrescrita de tamanho.
- **Dados:** `useHistory` busca `GET /frames/history` a cada abertura e guarda as imagens por `id`.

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
- **Dimensão:** depois do login o app lê `GET /display` e monta a grade com esse tamanho. Em
  Configurações, `cols`/`rows` ficam desabilitados; a caixa **Sobrescrever tamanho do display**
  (com modal de confirmação) os habilita, com limites de UI de 1 a 32. Desmarcar refaz o `GET`. O
  estado `{rows, cols, override}` fica em `localStorage`; sem sobrescrita, `rows`/`cols` são o último
  tamanho conhecido do backend (padrão `9×16` antes da primeira resposta). Quadro de tamanho
  sobrescrito recebe `422` no envio, mostrado no modal de erro.
- **Redimensionar:** preserva a área comum ao quadro antigo e ao novo; o restante entra desligado.
- **Envio:** `sendFrame(frame, rows, cols): Promise<void>` faz `POST /frames` com
  `{rows, columns, data}` (0/1 achatado); a UI tem estados de enviando, sucesso e erro.
- **Organização:** por funcionalidade (`src/features/display-control/`, `src/features/settings/`, `src/features/history/`).

## Animação (implementado; falta validar no Pi e medir a duração mínima por quadro)

Nova aba **Animação** (abas: Frame, Animação, Configurações), com timeline de quadros, prévia na tela e
envio por `POST /animations`. Comportamento e regras de tempo: [ADR 0008](../adr/0008-animacao.md) e a
[spec](../superpowers/specs/2026-12-02-animacao-design.md).

## A definir

- Interface dos favoritos (os endpoints já existem, [ADR 0004](../adr/0004-backend.md)); reaproveita o `CarouselOverlay`, com giro para a direita.
- Deploy do frontend (Fase 7; Amplify é a intenção da timeline).
- Dimensão real da matriz (tarefa `matriz_contagem`).
