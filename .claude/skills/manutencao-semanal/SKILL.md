---
name: manutencao-semanal
description: Manutenção semanal segura da handball_muse — código morto reportado sem apagar, fuzz determinístico, testes instáveis, bundle/metas de optimização, docs frescos, revisão automática e CI. Usar na rotina semanal ou antes de optimizar/limpar código.
---

# Manutenção semanal — handball_muse

Objectivo: manter a app pequena, testada e documentada sem transformar
manutenção em risco. A rotina mede e reporta; não apaga, não publica e
não aprova nada sozinha. Detalhe e metas em `docs/manutencao-semanal.md`.

## Correr

```bash
npm run manutencao:instaveis
npm run qualidade:completa
```

## Regras

- Código morto é candidato reportado, nunca apagado pela rotina: registo
  dinâmico pode usar o que a pesquisa textual não vê. Remover exige
  revisão à mão e qualidade completa verde antes/depois.
- Fuzz com seed fixa: falha reproduz-se, corrige-se na causa e o caso
  mínimo fica como teste. Nunca mudar a seed para esconder falha.
- Teste instável corrige-se na causa (tempo, ordem, estado); nunca
  repetir até passar nem subir timeout sem medir.
- Meta de bundle/CI falhada pede optimização medida antes/depois; nunca
  baixar a meta nem publicar alteração arriscada sem prova.
- Docs actualizam-se na mesma mudança que os torna falsos.
- Publicar só com testes verdes; dizer rodapé exacto `vX.Y.Z (JS)` a
  confirmar na segunda abertura, sem apagar dados do Safari. CI remoto
  só se declara aplicado com workflow no GitHub a correr.
