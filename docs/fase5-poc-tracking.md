# Fase 5 — protocolo POC de tracking posicional

> **Arquivado a 28 Dec 2026:** sem acesso na app activa; vídeo ficou só YouTube. Ver `arquivo/video-avancado-2026-12-28/README.md`. Documento mantido como histórico para retoma futura.


Regra do André (17 Dez 2026): **o vídeo do jogo nunca fica na Drive.**
Ou MP4 directo no PC/aparelho, ou online por YouTube. O anexo Drive da
fase 5 guarda só dados leves de tracking/índices. Vídeo continua só
pós-jogo.

## Fontes de vídeo na app

1. **YouTube com desfasamento**: link guardado no jogo (`videoUrl` +
   `videoOffsetSeconds`, como antes); clips abrem no segundo do evento.
   Links `drive.google.com` são recusados ao guardar.
2. **MP4 local**: ficheiro seleccionado no aparelho/PC, reproduzido por
   object URL em memória, clips por timestamp no leitor da app. Sem
   upload e sem sincronização do ficheiro. Guarda-se só metadados de
   referência (nome, tamanho, data) em `videoLocal`.

Limite frio: o MP4 local **não viaja pela Drive**. Noutro aparelho, a
referência mostra o nome esperado e o ficheiro tem de ser seleccionado
outra vez nesse aparelho. Quem quiser o mesmo vídeo em todo o lado usa
YouTube.

## Contrato de tracking (v2; v1 aceite como legado)

Ficheiro JSON `handball_muse_tracking`, `schemaVersion: 2` (v1 aceite, área assumida legado com aviso):

- `gameId`, `source`, `createdAt`
- `coordinateSystem.origin` declarado; x = 0–40 m (comprimento),
  y = 0–20 m (largura)
- `clock.offsetSeconds`: desfasamento para o relógio do jogo;
  `frames[].t` em segundos do relógio do jogo, `parte` 1|2
- `camera.mode: segue-bola-pan-zoom`; cada frame traz `visibleArea` (polígono no campo, lado, `coverageCourt`, confiança, calibração), `coverage` e `confidence`. Posições fora da zona visível são descartadas, nunca extrapoladas
- `quality`: `temporalCoverage`, `visibleDetectionRate`, `meanVisibleCourtCoverage`, `calibratedFrameRate`, `positionErrorM`, `identityRate`
  (declarados pela pipeline; a app mostra-os, não os inventa)
- `frames[].players[]`: `team` (`MinhaEquipa`|`Adversário`), `x`, `y`,
  `confidence` 0–1, `trackId` opcional, identidade opcional
  (`numero`/`cipa`) **só** com `identityConfidence >= 0.8`; abaixo
  disso a posição é tratada como anónima

Anexo Drive: envelope `handball_muse_anexo_jogo` em
`País/Época/Clube/Equipa/Competição/Fase-zona/Jogos/<jogo>/Anexos/anexo_tracking_<jogo>_<checksum>.json`,
descarregado só ao abrir esse jogo. Na base normal sincroniza apenas
`trackingRef` (nome, checksum, tamanho, frames, cobertura, confiança,
erro declarado). Tracking completo nunca entra na base nem no sync
normal.

## Porta POC — critérios quantitativos

Tracking automático e identidade automática **não entram** sem POC com
vídeo real: câmara a seguir a bola (pan/zoom), normalmente lado de quem defende; zona visível declarada por frame, marcação
manual de referência em pelo menos 2 períodos do jogo.

| Critério | Limiar |
|---|---|
| Frames marcados manualmente | ≥ 300 |
| Cobertura temporal (frames calibrados no tempo) | ≥ 80% |
| Frames com calibração/visibleArea | ≥ 90% |
| Detecção dentro da zona visível (detectadas/marcadas manuais visíveis) | ≥ 90% |
| Erro mediano de posição vs manual | ≤ 0,50 m |
| Erro p90 de posição vs manual | ≤ 1,00 m |
| Identidade nomeada (só se for pedida) | ≥ 95% |
| Trocas de identidade | ≤ 1 por 10 min |

Decisão (`evaluatePoc` no core):

- Todos passam sem identidade → tracking **anónimo por equipa** pode
  entrar (pipeline fora da app, importação pelo contrato).
- Todos passam com identidade → identidade nomeada pode entrar.
- Qualquer falha → tracking automático não entra; fase 5 fica anexos,
  importação e leitura do que for importado.

## O que falta para o POC

1. Vídeo real de um jogo completo, câmara fixa e elevada com o campo
   inteiro no enquadramento (MP4 local ou YouTube; nunca Drive).
2. Marcação manual de referência (≥300 frames, 2 períodos) para medir
   detecção e erro de posição.
3. Pipeline externa em `scripts/tracking/` (ver `docs/fase5-pipeline-tracking.md`), provada em vídeo sintético; falta prová-la em vídeo real.
4. Medir, aplicar `evaluatePoc`, decidir com os números à frente.

## Realidade de filmagem (correcção André, 17 Dez 2026)

A gravação segue onde está a bola, normalmente o lado de quem defende.
Não se pede campo inteiro nem se muda o hábito: métricas valem só na
zona observada. Heatmap marca células não observadas (n/o), forma e
transição são parciais com amostra, contexto do remate só conta frame
observado e defensora dentro do enquadramento. Cobertura temporal e
fracção média do campo visível são números separados.
