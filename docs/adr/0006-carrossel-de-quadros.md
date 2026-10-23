# 0006 — Carrossel de quadros (histórico e favoritos)

- **Status:** Aceito; histórico implementado, favoritos pendentes
- **Fase da timeline:** Fase 7 — Cloud & Frontend
- **Depende de:** [ADR 0003](./0003-stack-frontend.md), [ADR 0004](./0004-backend.md), [ADR 0005](./0005-integracao-frontend-backend.md)

## Contexto

O backend já guarda o histórico (10 quadros) e os favoritos (50); falta a interface para o usuário
escolher um deles e voltar a editá-lo. A vista escolhida é um carrossel 3D em anel, com cada quadro
desenhado o mais parecido possível com o display.

## Alternativas consideradas

- **Renderizar o `PixelGrid` (DOM + filtro SVG) dentro de cada card:** é o visual idêntico, mas o
  `CircularCarousel` clona cada card em 8 faixas na frente e 8 atrás (~160 cópias para 10 quadros),
  cada uma com o filtro. Pesado demais, sobretudo com os 50 favoritos. Descartado.
- **Miniaturas com gotas em CSS simples (sem filtro):** leve, mas perde a fusão das gotas e o brilho.
  Fica como reserva, se a imagem SVG pesar.
- **Canvas:** não reproduz o `feSpecularLighting`. Descartado.
- **Carrossel como biblioteca npm:** o React Bits distribui o componente por cópia, não por pacote.

## Decisão

Decidido em 2026-10-23 via `/grill-with-docs`.

- **Imagem do card:** `frameToSvg` gera um SVG standalone do quadro com as mesmas células, gotas e o
  mesmo filtro do display (`FerrofluidFilter`); as constantes do filtro vivem em
  `features/display-control/ferrofluid.ts`, compartilhadas pelos dois. A luz fica na posição de
  repouso. Ficam de fora a oscilação das gotas e a luz que segue o ponteiro. A escala é a do display
  em tela larga (grade de 680 px), porque os parâmetros do filtro são em px.
- **Componente:** `CircularCarousel` do React Bits copiado para `src/components/`, convertido para
  TypeScript, sem dependência nova. Alterado: animação de saída (`exiting`/`onExited`, o `rise` ao
  contrário) e legenda só com o contador.
- **Vista:** overlay em portal sobre o display, com o fundo desfocado como o `Modal`. Entra com o
  `rise` do próprio carrossel e sai com ele ao contrário. Esc e clique fora fecham sem carregar.
- **Escolher um card** só **carrega** o quadro no editor (ação `load` do `frameReducer`); não envia ao
  display. Se o tamanho difere do atual, o `ConfirmModal` de sobrescrita aparece antes; confirmar liga
  a sobrescrita com o tamanho do quadro e carrega.
- **Dados:** `GET /frames/history` a cada abertura; as imagens são geradas uma vez por `id`.

## Consequências

- O visual dos cards é uma segunda implementação do desenho do display (SVG); mudar a aparência do
  ferrofluido exige mexer nos dois. As constantes do filtro compartilhadas reduzem a divergência.
- O componente copiado é código do projeto: atualizações do React Bits não chegam sozinhas, e a
  licença dele deve ser conferida antes da entrega.
- Os favoritos reaproveitam o `CarouselOverlay` e o gerador de imagem; só faltam o botão, a busca e a
  ação de salvar com nome.
