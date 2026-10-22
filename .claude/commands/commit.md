---
description: "Cria commits atômicos no formato tipo(escopo): mensagem, sem assinatura de IA"
allowed-tools:
  [
    "Bash(git add:*)",
    "Bash(git status:*)",
    "Bash(git commit:*)",
    "Bash(git diff:*)",
    "Bash(git log:*)",
  ]
---

# Comando: Commit

Analisa as alterações e cria commits estruturados e atômicos.

## Uso

```text
/commit
```

## Processo

1. **Análise de stage**: veja `git status`. Se houver arquivos em stage, atue só neles.
2. **Análise de diff**: leia o `git diff` para entender contexto e extensão.
3. **Split**: se o diff mistura áreas (firmware, backend, frontend, banco-de-dados, docker, docs),
   tipos ou tarefas não relacionadas, proponha a separação em vários commits **antes** de commitar.
4. **Regras**: leia e aplique [`docs/code-style/git.md`](../../docs/code-style/git.md) — formato,
   idioma, tipos e escopos. Não invente regra de commit; a única fonte é esse arquivo.
5. **Sem assinatura de IA**: nunca adicione `Co-Authored-By` nem "Generated with Claude Code".

## Notas

- O escopo é a **área do monorepo** tocada, não um módulo ou arquivo.
- Não faça `git push` — este comando só cria commits locais.
