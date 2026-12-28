# Vídeo avançado arquivado — 28 Dec 2026

Decisão de André: para já, a parte de vídeo dos jogos fica só com YouTube.
Há coisas mais importantes agora; o acesso avançado fica arquivado para
tentar mais para a frente, sem apagar dados nem metadados existentes.

## Saiu do acesso da app

- Aba **Avançado** de Vídeo.
- Selecção e leitura de **MP4 local**, playlist local e exportação de
  ficheiros MP4 individuais/lista de treino.
- **API Nvidia** em Definições, download do ajudante, comando do Terminal,
  ponte local, código de emparelhamento e teste.
- POC de análise local, POC Nvidia e POC tracking.
- Tracking posicional Fase 5 na leitura do jogo terminado, incluindo
  importar/exportar anexo e porta POC.

## Ficou activo

- Link YouTube não listado, offsets por parte e calibração.
- Cortes automáticos, Rever, Exportar timestamps JSON/CSV, consulta,
  Minha selecção, listas guardadas e playlists YouTube.
- Normalização, fusão e sincronização dos metadados antigos
  (`localMp4`, `exports`, `localAnalysis`, `nvidiaPoc`, `trackingPoc`),
  para uma retoma futura não perder histórico nem partir bases antigas.

## Código arquivado aqui

Cópias tal como estavam em v8.132.0:

- `app-js/07d-video-exportacao.mjs` — UI/motor de exportação MP4
  (a app activa mantém só timestamps no módulo com o mesmo nome).
- `app-js/07e-video-analise-local.mjs`
- `app-js/07f-video-nvidia.mjs`
- `app-js/07g-video-tracking.mjs`
- `app-js/09c-nvidia-definicoes.mjs`
- `app-js/15-fase5-core.mjs` e `app-js/15b-fase5-ui.mjs` — tracking
  posicional/importação/anexo.
- `app-js/26-exportacao-cortes.mjs` — plano/fila/capacidades/verificação
  da exportação MP4 (a app activa mantém só timestamps no módulo com o
  mesmo nome).
- `app-js/28-analise-local-mp4.mjs`
- `app-js/29-poc-nvidia.mjs`
- `app-js/30-tracking-poc.mjs`
- `nvidia-local.py` — ajudante/ponte local Nvidia.

Estes ficheiros não são importados, não entram no precache e não têm
entrada em Vídeo, Definições ou Mais. Continuam no repositório apenas
como arquivo histórico.

## Retomar no futuro

Não reactivar por defeito. Retomar exige decisão nova de André e prova
com vídeo real completo: repor módulos/imports/precache numa versão nova,
rever Safari/MediaRecorder, privacidade de frames/menores, termos Nvidia
e precisão contra cortes confirmados antes de voltar a expor qualquer
botão.
