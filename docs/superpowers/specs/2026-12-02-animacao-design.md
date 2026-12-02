# Animação de quadros — design

- **Data:** 2026-12-02
- **Branch:** `feat/animacao`
- **Status:** aprovada; implementada (ver [ADR 0008](../../adr/0008-animacao.md))
- **Depende de:** [ADR 0005](../../adr/0005-integracao-frontend-backend.md), [ADR 0006](../../adr/0006-carrossel-de-quadros.md), [ADR 0007](../../adr/0007-protocolo-backend-firmware.md)

## Intenção

Hoje o usuário monta **um** quadro e o envia ao display. A feature permite montar uma **sequência de
quadros** e enviá-la como animação, que o display toca sozinho. O porquê é expressividade: o display
físico passa a mostrar movimento, não só uma imagem parada.

## Objetivos

- Nova aba **Animação** (as abas ficam **Frame | Animação | Configurações**; "Controle" vira "Frame").
- Montar a animação no mesmo canvas do quadro, com uma **timeline** de quadros abaixo dele.
- **Prévia** na tela: toca a animação inteira do zero, sem enviar nada ao display.
- Parâmetros: **duração de cada quadro**, **repetir ou não** e, se repetir, **quantas vezes** ou
  "até o limite" (loop infinito).
- **Enviar** manda a animação ao display, que toca sozinho.
- Limite de **30 s no total**, somando todas as repetições.

## Não-objetivos

- Animações **não** entram no histórico nem nos favoritos (ADR 0006). Ficam para depois; exigiriam
  outra tabela e outro carrossel.
- Duração **por quadro** (há um valor único para a animação toda).
- Reordenar quadros por arrastar, exportar/importar animação, vários displays.

## Anti-objetivos

- O display ficar energizado sem ninguém olhando: a animação nunca pode passar de 30 s nem deixar
  bobinas ligadas ao terminar.
- A animação depender do navegador aberto ou da rede para manter o tempo.

## Regras de tempo

- `total = min(30 s, quadros × duração × repetições)`. Com "até o limite", o total é sempre 30 s.
- Repetição finita, ou uma volta só, que passaria de 30 s: o **frontend impede** (o limite de
  repetições acompanha a duração e o número de quadros) e o backend recusa com `422`.
- "Até o limite": toca em loop e **para ao chegar em 30 s**, mesmo no meio de um quadro.
- **Duração mínima por quadro: a definir.** Depende de medir, na bancada, quanto o ferrofluido leva
  para reagir a um quadro. Não há número inventado aqui; enquanto não for medido, o valor fica como
  pendência registrada. O mesmo vale para o máximo de quadros (consequência do mínimo: no máximo
  `30 s / mínimo`).
- **Ao terminar** (ou ao ser cortada em 30 s), o display **apaga tudo**: todas as bobinas desligam.

## Abordagens consideradas

- **A. O firmware toca sozinho (escolhida).** O Pi recebe a sequência inteira e toca com o relógio
  dele. Tempo preciso, independe de rede e de navegador. Custo: o firmware ganha estado e uma thread de
  reprodução, e o contrato do ADR 0007 ganha um endpoint.
- **B. O backend toca**, mandando um `POST /frame` por quadro com timer. Descartada: o tempo oscila com
  a rede e a animação some se o backend reiniciar no meio.
- **C. O frontend toca.** Descartada: fechar a aba ou perder a conexão interrompe a animação.

## Contrato

Formato de erro igual ao do resto do sistema (`{"error":{"code","message"}}`). `data` de cada quadro
segue o mesmo formato do `POST /frame` atual.

**Backend** — `POST /api/v1/animations`
`{rows, columns, frame_ms, repeat, frames: [data, ...]}`, onde `repeat` é um inteiro ≥ 1 ou `null`
(até o limite).
- Valida: quadros só com `0`/`1`, `len(data) == rows × columns` em cada um, ao menos 1 quadro,
  `frame_ms` dentro dos limites, total dentro de 30 s → senão `422`.
- Repassa ao Pi. Só o `204` do Pi conta como sucesso; timeout de 2 s ou falha → `502 display_unavailable`
  (mesma regra do ADR 0007).
- **Não** grava histórico.

**Firmware** — `POST /animation` (mesmo corpo, mesma autenticação por token)
- `204` ao **aceitar** (valida e começa a tocar), não ao terminar.
- `422` `dimensions_mismatch` / `invalid_animation`; `401 unauthorized`.
- Tem o **limite de 30 s também**, como defesa independente do backend.
- Qualquer novo `POST /frame` ou `POST /animation` **cancela** a animação em curso.
- Ao terminar ou ao ser cortada: desliga todas as bobinas.
- O modo `--simular` serve o mesmo contrato, só registrando no log.

## Frontend

- `DisplayScreen` ganha a aba `animacao`. O estado da animação (lista de quadros, índice selecionado,
  `frame_ms`, `repeat`) fica separado do quadro único da aba Frame; trocar de aba não perde nenhum
  dos dois.
- Layout, de cima para baixo: canvas do quadro selecionado, timeline rolável, parâmetros com o total
  ao vivo ("6 s de 30 s"), botões **Limpar quadro**, **Prévia**, **Enviar**. A timeline vai **abaixo** do
  canvas em qualquer largura (a coluna é `max-w-3xl`).
- Miniaturas da timeline: reaproveitam `frameToSvg` (ADR 0006).
- **Prévia:** toca no próprio canvas, com a mesma regra de tempo (inclusive o corte em 30 s); o botão
  vira **Parar** enquanto toca. Não envia nada.
- **Enviar** usa o mesmo padrão de estado de `useSendFrame` (enviando, enviado, falha) e o mesmo
  `ErrorModal`.
- O `BounceCards` do React Bits **não** entra: é um leque de poucas imagens, ruim para uma timeline
  com muitos quadros.

## Decisões minhas (confira)

- "Adicionar quadro" cria o novo quadro como **cópia do selecionado**, logo depois dele; o usuário
  edita a partir daí. (Quadro vazio exigiria limpar toda vez.)
- Há como **remover** o quadro selecionado (sem isso a timeline só cresce); a animação mantém ao menos
  1 quadro.
- Mudar o tamanho do display (aba Configurações) com uma animação montada **não exige confirmação
  extra**: a sobrescrita já pede confirmação em Configurações e todos os quadros da animação são
  redimensionados. Regra em [ADR 0008](../../adr/0008-animacao.md).
- Cortar em 30 s é exato, mesmo no meio de um quadro.

## Fica para quem constrói

- Estruturas de dados, reducer da animação, nomes de arquivos e de componentes, e a thread de
  reprodução do firmware.
- Os valores finais de duração mínima/máxima e do máximo de quadros, depois da medição.

## Depois da aprovação

Registrar o contrato novo em um ADR (via `/grill-with-docs`) e atualizar `docs/architecture/`
(firmware, backend, frontend). Só então o plano de implementação.
