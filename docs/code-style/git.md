# Git — branches e commits

Fonte única das regras de commit. O comando [`/commit`](../../.claude/commands/commit.md) e o
[`CLAUDE.md`](../../.claude/CLAUDE.md) apontam para cá.

## Formato

```
tipo(escopo): mensagem
```

- Mensagem em **português**, no imperativo ou infinitivo curto, sem ponto final, minúscula inicial.
- Corpo opcional, separado por linha em branco, explicando o **porquê** quando não for óbvio.
- **Sem assinatura de IA:** nada de `Co-Authored-By` nem "Generated with Claude Code".

## Tipos

`feat`, `fix`, `docs`, `chore`, `refactor`, `test`.

## Escopos

O escopo é a **área do monorepo** tocada:

| Escopo | Quando |
|---|---|
| `firmware` | Código C/C++ do controlador |
| `backend` | Código Go em `App/backend/` |
| `frontend` | Interface em `App/frontend/` |
| `banco-de-dados` | Schema, migrations, config do MySQL |
| `docker` | `docker-compose.yml`, `Dockerfile`, `.env.example` |
| `docs` | Mudança que toca só documentação (`docs/`, `GLOSSARY.md`, READMEs) |

Mudança que cruza áreas: divida em commits por área (ver abaixo). Mudança genuinamente genérica
(ex.: `.gitignore`) pode omitir o escopo: `chore: ajusta gitignore`.

## Um commit por tópico

Não agregue. Se o diff mistura responsabilidades — tipos diferentes, áreas diferentes, tarefas
não relacionadas — separe em commits atômicos.

## Exemplos

```
feat(backend): adiciona endpoint de telemetria
fix(docker): corrige healthcheck do mysql
docs: registra ADR 0004 sobre protocolo firmware-backend
chore(banco-de-dados): cria migration inicial
```

## Branches

**A definir.** Ainda não há convenção de branches; registre aqui quando houver.
