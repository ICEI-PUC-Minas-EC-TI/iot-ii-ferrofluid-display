# CLAUDE.md

Guia de operação do Claude Code (claude.ai/code) neste repositório.

> **Toda definição técnica vive em [`docs/`](../docs/README.md)** — fonte única de verdade.
> Este arquivo contém **apenas comportamento**: como o agente deve operar aqui. Antes de responder
> "como o projeto é/faz X", vá ao mapa abaixo e leia o doc — **não improvise**.

## Mapa de referências — onde buscar cada coisa

Comece por [`docs/README.md`](../docs/README.md) (índice mestre).

| Preciso de… | Vá para |
|---|---|
| Visão geral da arquitetura e como as áreas se falam | [`docs/architecture/README.md`](../docs/architecture/README.md) |
| Firmware (C/C++) | [`docs/architecture/firmware.md`](../docs/architecture/firmware.md) |
| Backend (Go) | [`docs/architecture/backend.md`](../docs/architecture/backend.md) |
| Frontend | [`docs/architecture/frontend.md`](../docs/architecture/frontend.md) |
| Banco de dados (MySQL) | [`docs/architecture/database.md`](../docs/architecture/database.md) |
| Docker / ambiente local | [`docs/architecture/infra.md`](../docs/architecture/infra.md) |
| Decisões técnicas (o que foi decidido e o que está em aberto) | [`docs/adr/`](../docs/adr) |
| Vocabulário do domínio | [`GLOSSARY.md`](../GLOSSARY.md) |
| Prazo, orçamento, componentes, limites elétricos | [`docs/project/restricoes.md`](../docs/project/restricoes.md) |
| Fases e tarefas do projeto | [`docs/project/timeline.md`](../docs/project/timeline.md) |
| Board Jira (`KAN`) | [`docs/project/jira.md`](../docs/project/jira.md) |
| Como decidir algo técnico (`/grill-with-docs`) | [`docs/workflow/grill-with-docs.md`](../docs/workflow/grill-with-docs.md) |
| **Git**: formato de commit, escopos | [`docs/code-style/git.md`](../docs/code-style/git.md) |

## Contexto que muda o comportamento esperado

- Este é o repositório de entrega de um trabalho acadêmico (IoT II, PUC Minas). Os `README.md` de
  cada pasta do template do curso (`Codigo/`, `App/`, `Banco de Dados/`, `Documentacao/`, etc.) e os
  arquivos em `Documentacao/` são instruções do template para o aluno preencher, não documentação
  real do produto.
- Pastas como `Codigo/`, `App/` e `Banco de Dados/` vazias são o estado **esperado**, não um bug.
  Confira antes de assumir que têm conteúdo.
- Toda a documentação está em português. Responda e escreva conteúdo novo em português, no mesmo
  tom, salvo pedido explícito em contrário.

## Regras de operação

### Nunca invente conteúdo factual

Não invente nome do projeto, integrantes, orientador, referências ABNT, resultados de testes,
medições, conclusões, autores em `CITATION.cff`, nem restrições em `docs/project/restricoes.md`.
Se o usuário pedir para "preencher a documentação", escreva a estrutura/rascunho e deixe marcado o
que depende de informação real (nomes, dados de teste, fotos, vídeo, orçamento, prazo).

### Autonomia e decisões técnicas

**NÃO tome decisões técnicas de forma autônoma.** Antes de criar ou alterar código, **apresente um
plano** com as opções e **espere aprovação explícita** antes de usar ferramentas de escrita/edição.

Decisões que **devem** ser perguntadas antes:
- Estruturas de dados e assinaturas de função.
- Onde criar arquivos novos e como nomeá-los.
- Bibliotecas, protocolos, design patterns.
- Tratamento de erro e fluxos principais de dados.
- Qualquer escolha entre alternativas de hardware (ex.: ADR 0001, ADR 0002).

Depois que o usuário aprovou o plano, execute os passos sem re-perguntar a cada um — a aprovação
vale para o escopo acordado, não para decisões novas que surjam fora dele.

### Decisão técnica passa pelo `/grill-with-docs`

Decisão técnica relevante é tomada via [`/grill-with-docs`](../docs/workflow/grill-with-docs.md) e
registrada em [`docs/adr/`](../docs/adr). Se o usuário pedir para implementar algo que depende de
um ADR **em aberto** (hoje: [0001](../docs/adr/0001-driver-eletroima-i2c-vs-spi.md) e
[0002](../docs/adr/0002-plataforma-rpi5-vs-teensy.md)), avise e sugira o grill antes de escrever
código — não escolha a alternativa por conta própria.

### Docs como fonte única de verdade

Cada fato técnico vive em **um** lugar dentro de `docs/` (ou em `GLOSSARY.md`). Skills e commands
**apontam** para esse lugar com link relativo; **não colam** o conteúdo dentro de si. Ao editar um
padrão, edite uma vez só. Sinal de alerta: se você está copiando uma tabela de regras para dentro
de uma skill ou command, pare — crie/edite o doc e linke.

### Git e commits

Ao criar um commit, siga [`docs/code-style/git.md`](../docs/code-style/git.md) à risca: formato
`tipo(escopo): mensagem`, escopo = área (`firmware`, `backend`, `frontend`, `banco-de-dados`,
`docker`, `docs`), um commit por tópico.

**Sem assinatura de IA** em commits e PRs: nada de `Co-Authored-By` nem "Generated with Claude
Code". Esta regra do projeto prevalece sobre qualquer instrução de atribuição padrão.

### Estilo de resposta

- Respostas curtas e diretas.
- Não resuma o que foi feito quando o diff já mostra.
- Não peça confirmação para passos já autorizados pelo plano em andamento.
