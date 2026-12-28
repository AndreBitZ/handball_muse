# Verificação ponta a ponta

Rotina criada no bloco 1 dos pontos úteis de Boris Cherny: dar à app forma de verificar o próprio trabalho, sem transformar testes simulados em prova de aparelho.

## Automatizado

```bash
npm run verificar:ponta-a-ponta
npm run qualidade:completa
```

`scripts/verificacao-ponta-a-ponta.mjs` usa só fixture sintética genérica, sem rede nem dados reais. Valida contratos, TESTE fora de estatísticas/derivados, fragmentos/manifesto/reconstrução, segunda sincronização sintética com 0 fragmentos alterados, pós-jogo/vídeo com janela/patch/merge/tombstone, xG/pontos, rodapé JS, precache versionado, guardas anti-loop de actualização, abas de Vídeo e tectos de tamanho/tempo sintético. Está integrada em `scripts/qualidade.mjs` (rápido e completo).

Isto prova código e simulação. Não prova Safari, iPad/Mac, OAuth/Picker, Drive/YouTube/MP4 reais, Nvidia com chave real nem fluidez no aparelho.

## Aparelho

A skill reutilizável está em `.claude/skills/verificacao-ponta-a-ponta/SKILL.md`. Resumo da passagem acumulada, na segunda abertura e sem apagar dados do Safari:

1. iPad e Mac: rodapé exacto `vX.Y.Z (JS)`, Hoje/dados intactos, sem loop de refresh, Equipas → equipa → atleta/GR, popup opaco.
2. iPad em TESTE: portrait/landscape, dois plantéis, substituição, GR, golo/defesa/perda/Bloco Sofrido/Roubo Sofrido, relógio com nomes exactos e retoma após reabrir.
3. Sync: contagens/revisão coerentes, uma sincronização limpa e segunda sem alterações a escrever 0 fragmentos.
4. Mac → iPad vídeo YouTube: abas Vídeo/Cortes/Rever/Exportar, sem Avançado/MP4/Nvidia/POC/tracking, gerar/rever um corte, descarregar timestamps, sincronizar metadados e abrir corte/Minha selecção no iPad.

Segurança: nunca limpar dados do Safari para verificar; registo experimental só em TESTE; nunca sincronizar base vazia/paralela sobre a real; em rate limit parar refrescos, esperar e reabrir uma vez.

## Metas de performance

| Medida | Meta |
|---|---:|
| Segunda abertura até Hoje utilizável, dados locais | ≤ 3 s |
| Toque atleta/resultado até estado visível | ≤ 200 ms percebidos |
| Troca de aba/painel Vídeo | ≤ 500 ms percebidos |
| Render Recolha sintético 200 eventos, 16+16 (JSDOM) | mediana < 80 ms; nós < 1500; escondidos < 150 |
| Segunda sync sem alterações | 0 fragmentos |
| Sondagem automática de versão | no máximo 1 por 6 h, backoff em 429/403/503 |
| App / JS / CSS / precache / index | ≤ 2,10 MB / 1,87 MB / 161,5 KB / 2,09 MB / 32 KB |

Metas de aparelho medem-se em Safari e registam-se com aparelho, versão, rede e tempo. Falha de meta pede optimização medida antes/depois, não baixar a meta.
