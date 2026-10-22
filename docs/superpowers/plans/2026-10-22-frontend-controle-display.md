# Frontend — tela de controle do display: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar em `App/frontend/` a tela de controle do display (grade de pixels clicáveis, Enviar, Limpar quadro) e a aba de Configurações (`cols`/`rows`), com estética liquid glass e animação fluida.

**Architecture:** SPA React sem roteador. Toda a lógica (quadro, configurações, envio) é pura ou vive em hooks testáveis; os componentes só desenham. O estado do quadro e do envio fica em `App` para sobreviver à troca de aba. O envio passa por `sendFrame`, um mock isolado em `src/services/`.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), Motion (`motion/react`), pnpm, Biome, Vitest + Testing Library (jsdom).

**Spec:** [ADR 0003](../../adr/0003-stack-frontend.md) e [`docs/architecture/frontend.md`](../../architecture/frontend.md).

## Global Constraints

- Código em `App/frontend/`; mensagens de commit `tipo(frontend): mensagem`, em português, sem assinatura de IA ([`git.md`](../../code-style/git.md)).
- `Frame = boolean[][]` (linhas por colunas). Pixel desligado = branco; ligado = preto.
- Padrão `cols=16`, `rows=9`; limites de UI de 1 a 32 por eixo; valores são **placeholders de desenvolvimento**, não restrição de hardware.
- Redimensionar preserva a área comum e completa o resto com desligado.
- Texto da interface em português.
- Sem roteador, sem store global, sem canvas.
- Respeitar `prefers-reduced-motion` (`MotionConfig reducedMotion="user"`).
- Refração SVG do vidro é melhoria progressiva; o fallback (blur) deve ficar bom sozinho.

## Review Focus

- `localStorage` corrompido, indisponível ou com valores fora do limite (`NaN`, `0`, `99`, string) → cai no padrão ou é limitado, nunca quebra a tela. (Task 3)
- Campo de configuração vazio ou não numérico durante a digitação → não aplica, mantém o último valor válido; ao sair do campo, volta a mostrá-lo. (Task 7)
- Soltar o ponteiro **fora** da grade durante o arrasto → a pintura para. (Task 5)
- Clicar em Enviar enquanto já envia → ignorado; trocar de aba durante o envio não perde quadro nem status. (Tasks 4 e 8)
- Índice fora da grade em `toggle`/`set` → quadro devolvido sem alteração. (Task 2)

## Estrutura de arquivos

```
App/frontend/
  package.json  vite.config.ts  tsconfig*.json  biome.json  index.html
  src/
    main.tsx  App.tsx  index.css
    test/setup.ts
    components/GlassPanel.tsx  GlassFilter.tsx  TabBar.tsx
    services/sendFrame.ts
    features/display-control/
      frame.ts          # tipo Frame e funções puras
      frameReducer.ts   # reducer do quadro
      useSendFrame.ts   # estado do envio
      PixelGrid.tsx     # grade + arrastar para pintar
      DisplayControl.tsx# grade + Enviar + Limpar quadro
    features/settings/
      settings.ts       # tipo, limites, load/save
      SettingsPanel.tsx
```

Cada arquivo de lógica/componente tem um `*.test.ts(x)` ao lado.

---

### Task 1: Scaffold do projeto

**Files:**
- Create: `App/frontend/` (via `pnpm create vite`, template `react-ts`), `biome.json`, `src/test/setup.ts`, `src/smoke.test.ts`
- Modify: `vite.config.ts` (plugins `react()` e `tailwindcss()`; `test: { environment: 'jsdom', setupFiles: './src/test/setup.ts', globals: true }`), `src/index.css` (`@import "tailwindcss";`), `package.json` (scripts `dev`, `build`, `test` = `vitest run`, `lint` = `biome check .`)

**Interfaces:**
- Produces: `pnpm dev | build | test | lint` funcionando; `src/test/setup.ts` importa `@testing-library/jest-dom/vitest`.

- [ ] **Step 1:** Verificar `pnpm --version`; se faltar, `corepack enable`. Criar o projeto com `pnpm create vite@latest App/frontend --template react-ts` e instalar `tailwindcss @tailwindcss/vite motion` e, em dev, `vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom @biomejs/biome`.
- [ ] **Step 2:** Remover o boilerplate do template (`App.css`, assets, contador). Configurar `vite.config.ts`, `biome.json` (`biome init`) e o `setup.ts`.
- [ ] **Step 3: Teste de fumaça** em `src/smoke.test.ts`: `expect(1 + 1).toBe(2)`.
- [ ] **Step 4:** Rodar `pnpm test` → 1 teste passa; `pnpm build` → sem erro; `pnpm lint` → sem erro.
- [ ] **Step 5:** Apagar `smoke.test.ts` na Task 2 (ela traz testes reais). Commit: `chore(frontend): cria projeto react com vite, tailwind, motion e vitest`.

---

### Task 2: Quadro (funções puras e reducer)

**Files:**
- Create: `src/features/display-control/frame.ts`, `frameReducer.ts`
- Test: `src/features/display-control/frame.test.ts`, `frameReducer.test.ts`

**Interfaces:**
- Produces (`frame.ts`):
  - `type Frame = boolean[][]`
  - `createFrame(rows: number, cols: number): Frame`
  - `resizeFrame(frame: Frame, rows: number, cols: number): Frame`
- Produces (`frameReducer.ts`):
  - `type FrameAction = { type: 'toggle'; row: number; col: number } | { type: 'set'; row: number; col: number; value: boolean } | { type: 'clear' } | { type: 'resize'; rows: number; cols: number }`
  - `frameReducer(frame: Frame, action: FrameAction): Frame` — imutável; `set` com valor igual e índices fora da grade devolvem **a mesma referência**; `clear` mantém as dimensões.

- [ ] **Step 1: Testes que falham**
  - `createFrame(2, 3)` → `[[false,false,false],[false,false,false]]`
  - `resizeFrame([[true,false],[false,true]], 3, 3)` → `[[true,false,false],[false,true,false],[false,false,false]]`
  - `resizeFrame([[true,false],[false,true]], 1, 1)` → `[[true]]`
  - redimensionar para menor e voltar não restaura o que foi cortado
  - `toggle` liga e desliga o mesmo pixel; `set` com `value: true` num pixel ligado devolve `Object.is` a mesma referência
  - `toggle` em `row: 5` num quadro 2×2 devolve a mesma referência; `row: -1` idem
  - `clear` num quadro 3×4 com pixels ligados devolve 3×4 todo `false`
- [ ] **Step 2:** `pnpm vitest run src/features/display-control` → FAIL (módulos não existem).
- [ ] **Step 3:** Implementar `frame.ts` e `frameReducer.ts` conforme as assinaturas.
- [ ] **Step 4:** Mesmo comando → PASS.
- [ ] **Step 5:** Commit: `feat(frontend): adiciona modelo e reducer do quadro`.

---

### Task 3: Configurações (tipo, limites, persistência)

**Files:**
- Create: `src/features/settings/settings.ts`
- Test: `src/features/settings/settings.test.ts`

**Interfaces:**
- Produces:
  - `type Settings = { rows: number; cols: number }`
  - `DEFAULT_SETTINGS: Settings` = `{ rows: 9, cols: 16 }`; `DIMENSION_MIN = 1`; `DIMENSION_MAX = 32`; `STORAGE_KEY = 'ferrofluid.settings'`
  - `clampDimension(value: number, fallback: number): number` — `NaN`/`Infinity` → `fallback`; trunca para inteiro; limita a [1, 32]
  - `loadSettings(): Settings` — nunca lança; JSON inválido, chave ausente, campos faltando ou storage que lança → `DEFAULT_SETTINGS`; campos fora do limite são limitados
  - `saveSettings(settings: Settings): void` — engole erros de storage

- [ ] **Step 1: Testes que falham**
  - `clampDimension(0, 9)` → 1; `clampDimension(99, 9)` → 32; `clampDimension(NaN, 9)` → 9; `clampDimension(7.9, 9)` → 7
  - `loadSettings()` sem nada salvo → `{ rows: 9, cols: 16 }`
  - com `localStorage.setItem(STORAGE_KEY, '{oops')` → padrão
  - com `'{"rows":99,"cols":"x"}'` → `{ rows: 32, cols: 16 }`
  - `saveSettings({rows:5, cols:7})` seguido de `loadSettings()` → `{rows:5, cols:7}`
  - com `Storage.prototype.getItem` mockado para lançar → `loadSettings()` devolve o padrão sem lançar
- [ ] **Step 2:** `pnpm vitest run src/features/settings` → FAIL.
- [ ] **Step 3:** Implementar `settings.ts`.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit: `feat(frontend): adiciona configurações de dimensão com persistência`.

---

### Task 4: Serviço e estado de envio

**Files:**
- Create: `src/services/sendFrame.ts`, `src/features/display-control/useSendFrame.ts`
- Test: `src/services/sendFrame.test.ts`, `src/features/display-control/useSendFrame.test.ts`

**Interfaces:**
- Consumes: `Frame` (Task 2).
- Produces:
  - `type SendFrame = (frame: Frame, rows: number, cols: number) => Promise<void>`
  - `sendFrame: SendFrame` — mock: resolve após `SEND_DELAY_MS = 600`; não fala com rede
  - `type SendStatus = 'idle' | 'sending' | 'success' | 'error'`
  - `useSendFrame(send?: SendFrame): { status: SendStatus; send: (frame: Frame, rows: number, cols: number) => Promise<void> }` — `send` padrão é `sendFrame`; `sending` ignora chamadas novas; `success` volta a `idle` após `SUCCESS_RESET_MS = 2000`; rejeição → `error` (volta a `idle` na próxima chamada de envio)

- [ ] **Step 1: Testes que falham** (com `vi.useFakeTimers()`)
  - `sendFrame` não resolve em 599 ms e resolve em 600 ms
  - hook: começa em `idle`; ao chamar `send` vai a `sending`; resolvido → `success`; 2000 ms depois → `idle`
  - hook com `send` que rejeita → `error`; chamar de novo com sucesso → `sending` → `success`
  - chamar `send` duas vezes enquanto `sending` → a função injetada é chamada **uma** vez
- [ ] **Step 2:** `pnpm vitest run src/services src/features/display-control/useSendFrame.test.ts` → FAIL.
- [ ] **Step 3:** Implementar o serviço e o hook (`renderHook` do Testing Library nos testes).
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit: `feat(frontend): adiciona serviço mock e estado de envio do quadro`.

---

### Task 5: PixelGrid (clique, arrastar, teclado, animação)

**Files:**
- Create: `src/features/display-control/PixelGrid.tsx`
- Test: `src/features/display-control/PixelGrid.test.tsx`

**Interfaces:**
- Consumes: `Frame`, `FrameAction` (Task 2).
- Produces: `PixelGrid({ frame, dispatch }: { frame: Frame; dispatch: (action: FrameAction) => void }): JSX.Element`

Comportamento: cada pixel é um `motion.button` com `aria-pressed={ligado}` e `aria-label="Pixel linha {r+1}, coluna {c+1}"`; a grade usa `grid-template-columns: repeat(cols, 1fr)`, `touch-action: none` e `aria-label="Matriz de pixels"`. Pressionar um pixel (`pointerdown`) liga o modo de pintura com `value = !pixel atual` e despacha `set`; entrar noutro pixel (`pointerenter`) com o ponteiro pressionado despacha `set` com o mesmo valor; `pointerup`/`pointercancel` no `window` encerra o modo. No `pointerdown` chamar `releasePointerCapture` (com guarda, jsdom não implementa) para que o toque também dispare `pointerenter`. Teclado: `click` com `event.detail === 0` despacha `toggle` (evita contar duas vezes o clique de mouse). Animação: `animate` de cor de fundo (branco↔preto) com spring e `whileTap={{ scale: 0.88 }}`.

- [ ] **Step 1: Testes que falham** (`dispatch = vi.fn()`, `fireEvent.pointerDown/pointerEnter/pointerUp`)
  - quadro 2×3 renderiza 6 botões com `aria-pressed="false"`
  - `pointerDown` no pixel (0,1) → `dispatch({ type:'set', row:0, col:1, value:true })`
  - `pointerDown` num pixel já ligado → `value:false`
  - `pointerDown` em (0,0) e `pointerEnter` em (0,1) e (1,1) → três `set` com o mesmo `value`
  - `pointerEnter` sem `pointerDown` antes → nenhum `dispatch`
  - `pointerDown`, `pointerUp` em `window` (fora da grade), `pointerEnter` → nenhum `set` novo (Review Focus 3)
  - `fireEvent.click(botão, { detail: 0 })` → `toggle`; `fireEvent.click(botão, { detail: 1 })` → nenhum `dispatch`
- [ ] **Step 2:** `pnpm vitest run src/features/display-control/PixelGrid.test.tsx` → FAIL.
- [ ] **Step 3:** Implementar `PixelGrid.tsx`.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit: `feat(frontend): adiciona grade de pixels com arrastar para pintar`.

---

### Task 6: DisplayControl (grade + Enviar + Limpar quadro)

**Files:**
- Create: `src/features/display-control/DisplayControl.tsx`
- Test: `src/features/display-control/DisplayControl.test.tsx`

**Interfaces:**
- Consumes: `PixelGrid` (Task 5), `SendStatus` (Task 4), `Frame`, `FrameAction`.
- Produces: `DisplayControl({ frame, dispatch, status, onSend }: { frame: Frame; dispatch: (a: FrameAction) => void; status: SendStatus; onSend: () => void }): JSX.Element`

Comportamento: botões **Limpar quadro** (despacha `{ type: 'clear' }`) e **Enviar** lado a lado, abaixo da grade. Enviar fica `disabled` em `sending`. Textos: `Enviar`, `Enviando…`, `Enviado`, `Falha ao enviar` (região `aria-live="polite"`). Transição animada entre os rótulos.

- [ ] **Step 1: Testes que falham**
  - clicar em "Limpar quadro" → `dispatch({ type:'clear' })`
  - clicar em "Enviar" → `onSend` chamado uma vez
  - `status="sending"` → botão "Enviando…" `disabled`
  - `status="success"` mostra "Enviado"; `status="error"` mostra "Falha ao enviar"
- [ ] **Step 2:** `pnpm vitest run src/features/display-control/DisplayControl.test.tsx` → FAIL.
- [ ] **Step 3:** Implementar `DisplayControl.tsx`.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit: `feat(frontend): adiciona tela de controle com enviar e limpar quadro`.

---

### Task 7: SettingsPanel

**Files:**
- Create: `src/features/settings/SettingsPanel.tsx`
- Test: `src/features/settings/SettingsPanel.test.tsx`

**Interfaces:**
- Consumes: `Settings`, `clampDimension`, `DIMENSION_MIN`, `DIMENSION_MAX` (Task 3).
- Produces: `SettingsPanel({ settings, onChange }: { settings: Settings; onChange: (next: Settings) => void }): JSX.Element`

Comportamento: dois `<input type="number">` com rótulos **Colunas** e **Linhas** (`min`/`max` dos limites). Cada campo guarda um rascunho em texto; ao digitar um inteiro válido chama `onChange` com o valor limitado por `clampDimension`; vazio ou não numérico não chama `onChange`; no `blur` o rascunho volta ao valor de `settings`. Mostrar o texto "Limites de 1 a 32 — valores de desenvolvimento, não do hardware."

- [ ] **Step 1: Testes que falham** (`userEvent`)
  - renderiza com `{rows:9, cols:16}` → campo Colunas `16`, Linhas `9`
  - digitar `20` em Colunas → `onChange({ rows:9, cols:20 })`
  - digitar `99` em Linhas → `onChange({ rows:32, cols:16 })`
  - apagar o campo → `onChange` não é chamado; após `blur` o campo volta a `16`
- [ ] **Step 2:** `pnpm vitest run src/features/settings/SettingsPanel.test.tsx` → FAIL.
- [ ] **Step 3:** Implementar `SettingsPanel.tsx`.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit: `feat(frontend): adiciona aba de configurações de linhas e colunas`.

---

### Task 8: App, abas e liquid glass

**Files:**
- Create: `src/components/GlassPanel.tsx`, `GlassFilter.tsx`, `TabBar.tsx`, `src/App.tsx` (substitui o do template), `src/main.tsx`
- Modify: `src/index.css`
- Test: `src/App.test.tsx`

**Interfaces:**
- Consumes: tudo das Tasks 2–7.
- Produces: `App(): JSX.Element`; `TabBar({ tabs, value, onChange }: { tabs: { id: string; label: string }[]; value: string; onChange: (id: string) => void })`; `GlassPanel({ children, className }: ...)`

Comportamento de `App`: lê `loadSettings()` na inicialização (lazy); `useReducer(frameReducer, undefined, () => createFrame(rows, cols))`; `useSendFrame()`; abas `controle` e `configuracoes` por `useState`. Ao mudar `Settings`: `saveSettings`, `setSettings` e `dispatch({ type:'resize', rows, cols })`. Enviar chama `send(frame, settings.rows, settings.cols)`. Envolver tudo em `MotionConfig reducedMotion="user"`. O quadro e o status vivem no `App`, então ambos sobrevivem à troca de aba.

Visual (`index.css` com `@theme`): tokens de cor para preto, cimento (cinzas) e branco; fundo cinza-cimento em gradiente suave com manchas difusas (para o vidro ter o que desfocar). `.glass`: `backdrop-filter: blur(24px) saturate(1.4)`, fundo translúcido, borda de 1 px translúcida, brilho interno (`inset` shadow) e sombra suave. `GlassFilter` injeta um `<svg>` com `<filter id="liquid-glass">` (`feTurbulence` + `feDisplacementMap`) e `.glass` ganha `backdrop-filter: url(#liquid-glass) blur(…)` dentro de `@supports (backdrop-filter: url(#a))`. Indicador da aba ativa com `layoutId` do Motion.

- [ ] **Step 1: Testes que falham** (`App.test.tsx`, `localStorage.clear()` no `beforeEach`)
  - inicia na aba Controle com 144 pixels (9×16)
  - na aba Configurações, mudar Colunas para 10 e voltar a Controle → 90 pixels (9×10)
  - ligar um pixel, ir a Configurações e voltar → o pixel continua ligado (Review Focus 4)
  - mudar Linhas para 20, voltar → o pixel (0,0) ligado antes ainda está ligado (área comum preservada)
  - mudar as dimensões e recarregar (`unmount` + novo `render`) → o `localStorage` restaura as dimensões
- [ ] **Step 2:** `pnpm vitest run src/App.test.tsx` → FAIL.
- [ ] **Step 3:** Implementar os componentes, o `App` e o CSS conforme descrito.
- [ ] **Step 4:** `pnpm test` (suíte inteira), `pnpm lint` e `pnpm build` → tudo passa.
- [ ] **Step 5: Verificação visual manual** com `pnpm dev`, usando a skill `run`: conferir em Chromium (refração) e Firefox (fallback de blur) que o vidro está legível, que clicar e arrastar pinta com animação fluida, que "Limpar quadro" e "Enviar" funcionam (estados enviando → enviado), e que o layout cabe em largura de celular. Relatar o que viu, sem afirmar o que não foi verificado.
- [ ] **Step 6:** Commit: `feat(frontend): monta app com abas e estética liquid glass`.

---

### Task 9: Documentação

**Files:**
- Modify: `docs/architecture/frontend.md`, `docs/architecture/README.md`

- [ ] **Step 1:** Em `frontend.md`, trocar o estado para "implementado (mock de envio)" e acrescentar os comandos (`cd App/frontend && pnpm install && pnpm dev`, `pnpm test`, `pnpm build`). Em `architecture/README.md`, atualizar a linha do frontend.
- [ ] **Step 2:** Commit: `docs: atualiza estado do frontend`.

---

## Decisões minhas neste plano (confira)

- Mock de envio com 600 ms de atraso e reset do "Enviado" após 2 s.
- Rótulos em português: Controle, Configurações, Enviar, Enviando…, Enviado, Falha ao enviar, Limpar quadro, Colunas, Linhas.
- Arrastar começa com `value = !pixel inicial` (pinta tudo com o mesmo valor, como editores de pixel).
- Troca de aba preserva o estado levantando-o para `App`, em vez de manter as duas telas montadas.
- `loadSettings` limita (não descarta) valores fora do limite.

## Auto-revisão

- **Cobertura da spec:** padrão 16×9 e limites (T3), `boolean[][]` (T2), resize preservando área comum (T2/T8), `sendFrame` isolado com estados (T4/T6), Enviar + Limpar lado a lado (T6), duas abas sem roteador (T8), pointer events e arrastar (T5), `localStorage` (T3/T8), liquid glass com fallback e `reducedMotion` (T8), Vitest + Biome + pnpm (T1), docs (T9).
- **Consistência de tipos:** `Frame`, `FrameAction`, `Settings`, `SendStatus`, `SendFrame` definidos uma vez e reusados com os mesmos nomes.
- **Fora do escopo:** telemetria, intensidade contínua, inverter quadro, contrato real com o backend, deploy.
