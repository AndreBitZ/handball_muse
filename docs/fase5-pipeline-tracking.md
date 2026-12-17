# Fase 5 completa — pipeline externa de tracking pós-jogo

A pipeline vive fora da web app, em `scripts/tracking/`. Entrada: MP4 local
no PC ou ficheiro descarregado do YouTube pelo utilizador. O vídeo nunca é
enviado para a Drive. Saída: JSON `handball_muse_tracking` v1 para importar
na app (jogo terminado → Mapas → Tracking → Importar tracking externo).

## O que faz

- Calibração do campo 40x20 m por homografia com 4+ pontos imagem/campo,
  erro de reprojecção mediano/p90 declarado.
- Detecção anónima por cor dos equipamentos (duas cores RGB + tolerância),
  componentes ligados, posição pelos pés da mancha.
- Tracking temporal simples por vizinho mais próximo com atribuição óptima
  por equipa; `trackId` anónimo, sem número/CIPA/nome.
- Confiança por posição, detecção e cobertura medidas; erro de posição
  fica `null` até ao POC manual. Nada de identidade nomeada.
- Ferramenta POC: modelo CSV de marcação manual e avaliação contra o
  tracking com os mesmos critérios de `evaluatePoc` na app.

Limites frios: cores parecidas entre equipas/GR/árbitros, oclusões,
sombras, câmara a mexer ou campo cortado degradam ou partem a detecção.
Qualidade em jogo real não está provada. Só o POC decide.

## Instalação no PC (Windows, PowerShell)

Instalar Python 3 e ffmpeg, depois:

```powershell
py -m pip install -r scripts\tracking\requirements.txt
ffmpeg -version
```

macOS/Linux: `python3 -m pip install -r scripts/tracking/requirements.txt`
e ffmpeg pelo gestor de pacotes do sistema.

## Comandos

1. Extrair frame para calibrar e amostrar cores:

```powershell
py scripts\tracking\pipeline.py frame jogo.mp4 --at 60 --out frame_calibracao.png
```

2. Copiar `scripts/tracking/config_exemplo.json`, preencher pontos de
calibração (pixels do frame ↔ metros do campo), cores RGB dos equipamentos,
`videoStartSeconds` e `gameClockAtVideoStart` para alinhar vídeo e relógio.

3. Correr:

```powershell
py scripts\tracking\pipeline.py run jogo.mp4 --config config_jogo.json --out tracking_jogo.json
```

YouTube: descarregar o ficheiro pelo utilizador e correr igual sobre o MP4;
na app o vídeo continua por link YouTube com desvio, ou MP4 local.

4. POC manual (≥300 frames, 2 períodos):

```powershell
py scripts\tracking\pipeline.py poc-template --out marcacao_manual.csv --frames 300 --step 10
py scripts\tracking\pipeline.py poc tracking_jogo.json marcacao_manual.csv --game-duration 3600
```

Critérios: cobertura ≥90%, detecção ≥90%, erro mediano ≤0,50 m, p90 ≤1,00 m.
Identidade nomeada continua proibida sem prova própria (≥95%, ≤1 troca/10 min),
e esta pipeline nem a produz.

## Prova sintética

`py scripts/tracking/teste_pipeline.py` gera MP4 sintético em perspectiva
fixa (14 jogadores por cor), corre a pipeline ponta a ponta e avalia contra
a verdade terreno. Prova software e contrato; não prova jogo real.
