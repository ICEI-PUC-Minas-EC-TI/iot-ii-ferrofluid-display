# 0005 — Integração frontend–backend

- **Status:** Aceito (a implementar)
- **Fase da timeline:** Fase 7 — Cloud & Frontend
- **Depende de:** [ADR 0003](./0003-stack-frontend.md), [ADR 0004](./0004-backend.md)

## Contexto

O backend já expõe auth, display, quadros, histórico e favoritos; o frontend tem login, cadastro e
envio mockados. Esta decisão cobre a troca dos mocks por chamadas reais de **login, cadastro e envio
de quadro**. Histórico e favoritos não têm interface ainda e ficam para depois.

## Alternativas consideradas

- **Proxy do Vite para `/api`:** sem CORS em dev, mas não serve ao deploy. Descartado (já recusado no
  ADR 0004).
- **Sobrescrita de tamanho adaptando o quadro no envio** (recortar/preencher até o tamanho real):
  manteria o backend intacto, mas esconde do usuário a divergência com o display. Descartado.
- **Remover a edição de `cols`/`rows` das Configurações:** mais simples, mas tira do usuário a
  possibilidade de testar outro tamanho. Descartado em favor da sobrescrita explícita.

## Decisão

Decidido em 2026-10-23 via `/grill-with-docs`.

- **CORS:** middleware no Gin, origem vinda de `CORS_ALLOWED_ORIGIN`. O frontend usa `VITE_API_URL`.
- **Cliente HTTP único** (`services/api.ts`): anexa `Authorization: Bearer`, lê o erro
  `{error:{code,message}}` e lança `ApiError` com o `code`.
- **Sessão:** `{token, expiresAt, user}`. Com "Manter conectado" vai para `localStorage` (e o login
  envia `remember`); sem ele, para `sessionStorage`. `expiresAt` é checado ao abrir o app.
- **401 fora das rotas de auth:** limpa a sessão e volta ao login com aviso de sessão expirada.
- **Tamanho da grade:** vem de `GET /api/v1/display`, buscado logo depois do login.
- **Sobrescrita de tamanho:** em Configurações, `cols`/`rows` ficam desabilitados e uma caixa
  "Sobrescrever tamanho do display" os habilita, depois de um modal de confirmação avisando que o
  tamanho pode ficar incompatível com o display físico. O quadro é enviado com o tamanho
  sobrescrito, sem adaptação: se divergir do display, o backend responde `422 dimensions_mismatch`
  e o erro aparece no modal. Desmarcar refaz o `GET /display` e volta ao tamanho do backend. A
  sobrescrita (`{override, cols, rows}`) persiste em `localStorage` e sobrevive ao logout; sem
  sobrescrita, o tamanho é rebuscado a cada login. Se o `GET /display` falhar, vale o último tamanho
  conhecido ou o padrão de desenvolvimento.
- **`sendFrame`** converte `boolean[][]` em `{rows, columns, data}` (0/1 achatado).
- **Erros do backend e de rede:** um único `ErrorModal`, no mesmo estilo de vidro do app, com a
  mensagem em português (mapa de `code` para texto) em vermelho. Validação local de formulário
  continua inline no campo.
- **Validação do cadastro** espelha o backend: usuário 3–32 de `a-z 0-9 _ . -` sem `@`; senha de 8
  caracteres a 72 bytes. Os `invalid_*` do backend seguem tratados como reserva.
- **Ordem:** (1) CORS e cliente HTTP, (2) auth com sessão e 401, (3) `GET /display`, sobrescrita e
  `sendFrame` real. Testes do front passam a mockar `fetch`.

## Consequências

- O backend passa a ter CORS; o `.env.example` já previa as variáveis.
- A tela de Configurações ganha estado novo (sobrescrita) e dois modais (confirmação e erro).
- Quem sobrescreve o tamanho assume o 422 no envio; é uma ferramenta de teste, não um modo suportado.
- O token em `localStorage` fica exposto a XSS; é o preço de JWT Bearer numa SPA sem cookie httpOnly.
