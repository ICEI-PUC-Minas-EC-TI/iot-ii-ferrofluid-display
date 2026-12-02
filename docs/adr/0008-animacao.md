# 0008 — Animação de quadros: o firmware toca sozinho

- **Status:** Aceito; implementado (falta validar no Pi e medir a duração mínima por quadro)
- **Fase da timeline:** Fase 8 — Integração
- **Depende de:** [ADR 0005](./0005-integracao-frontend-backend.md), [ADR 0006](./0006-carrossel-de-quadros.md), [ADR 0007](./0007-protocolo-backend-firmware.md)

## Contexto

Hoje o usuário monta **um** quadro e o envia ao display. A feature permite montar uma sequência de quadros e
enviá-la como animação, para o display físico mostrar movimento. Falta decidir **quem mantém o tempo** entre
os quadros e como isso muda o contrato do [ADR 0007](./0007-protocolo-backend-firmware.md). Spec completa em
[`docs/superpowers/specs/2026-12-02-animacao-design.md`](../superpowers/specs/2026-12-02-animacao-design.md).

## Alternativas consideradas

- **A. O firmware toca sozinho (escolhida).** O Pi recebe a sequência inteira e toca com o relógio dele.
  Tempo preciso, independe de rede e de navegador. Custo: o firmware ganha estado e uma thread de
  reprodução, e o contrato do ADR 0007 ganha um endpoint.
- **B. O backend toca**, mandando um `POST /frame` por quadro com timer. Descartada: o tempo oscila com a
  rede e a animação some se o backend reiniciar no meio.
- **C. O frontend toca.** Descartada: fechar a aba ou perder a conexão interrompe a animação.

## Decisão

Alternativa **A**. Formato de erro e autenticação iguais ao [ADR 0007](./0007-protocolo-backend-firmware.md).

- **Backend** — `POST /api/v1/animations` com `{rows, columns, frame_ms, repeat, frames: [data, ...]}`;
  `repeat` é um inteiro ≥ 1 ou `null` ("até o limite"). Valida quadros só com `0`/`1`,
  `len(data) == rows × columns` em cada um, ao menos 1 quadro, `frame_ms` dentro dos limites e total dentro
  de 30 s; senão `422`. Repassa ao Pi; só o `204` dele conta como sucesso, e timeout de 2 s ou falha vira
  `502 display_unavailable`. **Não grava histórico** (animações ficam fora do histórico e dos favoritos).
- **Firmware** — `POST /animation`, mesmo corpo e mesmo token. `204` ao **aceitar** (valida e começa a
  tocar), não ao terminar; `422` `dimensions_mismatch` / `invalid_animation`; `401 unauthorized`. O limite de
  30 s vale também aqui, como defesa independente do backend. O `--simular` serve o mesmo contrato, só
  registrando no log.
- **Regras de tempo:** `total = min(30 s, quadros × duração × repetições)`. "Até o limite" toca em loop e
  para em 30 s, mesmo no meio de um quadro. Repetição finita, ou uma volta só, que passaria de 30 s: o
  frontend impede e backend e firmware recusam com `422`.
- **Apagar ao fim:** ao terminar ou ao ser cortada em 30 s, todas as bobinas desligam.
- **Cancelamento:** um `POST /frame` ou `POST /animation` **válido** cancela a animação em curso (sem
  apagar o display); envio inválido (`422`) não cancela.
- **Tamanho do display:** não há confirmação extra ao mudar o tamanho com uma animação montada. A
  sobrescrita já pede confirmação em Configurações (`SettingsPanel`, [ADR 0005](./0005-integracao-frontend-backend.md)),
  e a animação é redimensionada como o quadro único.
- **Em aberto — duração mínima por quadro:** depende de medir, na bancada, quanto o ferrofluido leva para
  reagir a um quadro. Não há valor definido; o máximo de quadros (`30 s / mínimo`) fica em aberto junto. O
  código usa uma constante provisória por camada, a trocar depois da medição.

Decidido em 2026-12-02. Interface: ver [`frontend.md`](../architecture/frontend.md).

## Consequências

- O firmware passa a ter estado (animação em curso) e concorrência: `/frame` e `/animation` precisam
  coordenar com a thread de reprodução.
- Se o Pi cair no meio da animação, ela some; o backend só sabe que o Pi **aceitou**, não que terminou.
- O corte em 30 s e o apagar ao fim reduzem, mas não resolvem, a pendência de segurança do ADR 0007 (quadro
  único ainda mantém as bobinas energizadas até o próximo).
- A verificação até agora são testes unitários e uma simulação só do firmware: backend e frontend não foram
  rodados juntos de ponta a ponta, os testes de integração do backend com MySQL não rodaram e o Pi não foi testado.
- Animações no histórico ou nos favoritos ficam para depois e exigiriam outra tabela e outro carrossel.
