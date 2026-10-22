# Fluxo: `/grill-with-docs`

Como usamos o `/grill-with-docs` neste projeto. A skill vem de
[`mattpocock/skills`](https://github.com/mattpocock/skills) e está instalada em `.agents/skills/`
(com `grilling` e `domain-modeling`, que ela chama). Este documento define **quando** usar e **o que
ler e escrever** — o comportamento da entrevista em si é o da skill.

## Quando usar

**Antes de qualquer decisão técnica.** Exemplos: driver dos eletroímãs
([ADR 0001](../adr/0001-driver-eletroima-i2c-vs-spi.md)), plataforma de controle
([ADR 0002](../adr/0002-plataforma-rpi5-vs-teensy.md)), protocolo firmware↔backend, modelo de dados,
stack do frontend.

Não precisa para: ajuste de texto, typo, mudança que não escolhe entre alternativas.

A skill é de invocação manual (`disable-model-invocation`): só roda quando você digita
`/grill-with-docs <o que você quer decidir>`.

## O que o agente lê antes de perguntar

1. [`GLOSSARY.md`](../../GLOSSARY.md) — vocabulário. Termo em conflito com o glossário é apontado na hora.
2. [`docs/adr/`](../adr) — o que já foi decidido e o que está em aberto.
3. [`docs/project/restricoes.md`](../project/restricoes.md) — orçamento, prazo, limites elétricos, exigências do curso.
4. [`docs/architecture/`](../architecture/README.md) — só a área tocada pela decisão.
5. O código, quando você afirmar como algo funciona (a skill confere se o código concorda).

Fato que dá para descobrir no repositório é trabalho do agente, não pergunta para você.

## Como a sessão corre

- Perguntas em **rodadas numeradas**, cada uma com a resposta recomendada pelo agente, redigida
  para que "sim" aceite a recomendação.
- Uma decisão que depende de outra ainda aberta fica para a rodada seguinte.
- A sessão termina quando não resta ramo sem visitar. **O agente não age sobre o resultado até você
  confirmar** que o entendimento está fechado.

## O que a sessão escreve

| Resultado | Onde | Quando |
|---|---|---|
| Termo novo ou afiado | [`GLOSSARY.md`](../../GLOSSARY.md) | Na hora em que o termo é resolvido, sem acumular |
| Decisão técnica | `docs/adr/000N-titulo.md` | Só se for difícil de reverter, surpreendente sem contexto **e** fruto de trade-off real |
| ADR já em aberto que foi decidido | O próprio ADR: `Status` → `Aceito`, seção "Decisão" com a escolha e a data | Ao fechar a decisão; o debate anterior **não** é apagado |
| Decisão que substitui outra | Novo ADR que referencia o antigo | Nunca edite o histórico do ADR substituído |
| Mudança de estado de uma área | [`docs/architecture/`](../architecture/README.md) | Depois do ADR, descrevendo só o resultado |
| Restrição nova descoberta | [`docs/project/restricoes.md`](../project/restricoes.md) | Quando você a informar |

O glossário **não** guarda decisão de implementação — só linguagem de domínio. Decisão vai para ADR.

## Regras

- O agente **não inventa** restrição, medição ou resultado de teste para fechar uma pergunta. Se
  falta dado real (preço, prazo, medição), a pergunta fica registrada como pendente.
- ADR novo segue [`docs/adr/_template.md`](../adr/_template.md) e numeração sequencial.
- Depois da sessão, o plano de implementação é outro passo: a decisão fica registrada primeiro.
