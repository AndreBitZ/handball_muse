# Etapa 6 pós-jogo — exportação dos cortes no Mac (v8.54.0)

> **Arquivado a 28 Dec 2026:** sem acesso na app activa; vídeo ficou só YouTube. Ver `arquivo/video-avancado-2026-12-28/README.md`. Documento mantido como histórico para retoma futura.


A app gera os cortes automáticos (etapa 4), o André confirma/corrige
(etapa 5) e só depois exporta. Nada disto corre ao vivo no iPad.

## Papéis

- **Mac Principal:** na aba **Vídeo** do jogo terminado, secção
  **7 · Exportação dos cortes**. Exporta a partir do MP4 local
  seleccionado nessa sessão (passo 4). É o único aparelho que exporta
  MP4 e só escreve o fragmento `posjogo`.
- **iPad Ao vivo:** consulta a mesma secção em leitura: última
  exportação registada, lista de timestamps descarregável (JSON/CSV) e
  cada corte a abrir no timestamp YouTube não listado. Sem botões de
  exportação MP4.

## O que exporta

- **Cortes MP4 individuais:** um ficheiro por corte, fila sequencial,
  um de cada vez. Âmbito: só confirmados (predefinido), activos
  (por rever + confirmados) ou todos excepto rejeitados; filtro por
  lista/categoria. Rejeitados nunca exportam.
- **Lista completa de treino:** um só MP4 com os cortes do âmbito em
  sequência (a gravação pausa nos saltos entre cortes).
- **Timestamps JSON/CSV:** manifesto com ordem, nome de ficheiro,
  janela no vídeo, link YouTube por corte, equipa, atleta (número e
  nome sem acentos, sem CIPA), resultado, tipo, zona, situação,
  sistema, xG e confiança. Descarregável nos dois aparelhos.
- Nomes de ficheiro sem acentos nem letras especiais, ex.
  `001_2026-12-19_equipa-a-vs-equipa-b_golos_07-nome_12m30s-12m43s.mp4`,
  `lista-treino_2026-12-19_equipa-a-vs-equipa-b_confirmados.mp4`,
  `timestamps_2026-12-19_equipa-a-vs-equipa-b.json`.

## Motor e limites honestos

- Gravação no browser do Mac (MediaRecorder sobre o MP4 local), **em
  tempo real**: exportar 20 min de cortes demora cerca de 20 min.
  Progresso com percentagem e tempo restante; **Cancelar** pára a fila
  e os ficheiros já prontos ficam para descarregar. Erro isolado num
  corte não mata os seguintes; **falha sistemática** (capacidade, codec,
  captura, verificação, memória) ou três falhas idênticas seguidas
  **param a fila** em vez de repetir corte a corte. O resumo diz
  concluído/parcial/cancelado/falhou e quantos ficaram por tentar.
- **Rota Safari sem `captureStream`:** o Safari não implementa
  `HTMLMediaElement.captureStream`. A rota principal desenha os frames
  num canvas capturado a 30 fps (máx. 1920×1080, dimensões pares) e
  captura o áudio por WebAudio (`MediaElementSource` →
  `MediaStreamDestination`, volume cheio sem som nas colunas, contexto
  libertado no clique de exportar). `captureStream` nativo fica como
  alternativa. A secção mostra o motor detectado neste browser; manter
  a aba visível durante a gravação.
- Só MP4 a sério: se o browser não oferecer gravação MP4, a app dá erro
  claro e **não** entrega WebM disfarçado de `.mp4`. Nesse caso os
  timestamps e o YouTube continuam a servir os cortes.
- **Verificação do blob antes de pronto:** reler o ficheiro gravado e
  confirmar tamanho, tipo MP4, duração (com seek ao fim se vier
  `Infinity`), resolução, seek interno e frame desenhado; faixa de
  áudio obrigatória na rota canvas+WebAudio e pico de sinal medido
  (sem sinal avisa, o corte pode ser silencioso). Ficheiro que falha
  não é dado como pronto. Rota e verificados ficam no registo.
- Memória Safari/Mac: cada ficheiro nasce de chunks em memória.
  Estimativa pelo perfil real de gravação (+15%), não só pela fonte.
  Bloqueia corte individual com mais de 15 min, lista com mais de 2 h
  e estimativa acima de 1,5 GB (e pára a gravação se os chunks
  passarem esse tecto); avisa acima de 500 MB ou 30 min de gravação.
  Descarregar cada ficheiro logo que fica pronto; os links vivem só na
  sessão do browser.
- Corte com janela inválida ou a começar depois do fim do MP4 fica
  fora com aviso (offsets/calibração por confirmar); fim além do vídeo
  é cortado para o fim do MP4 com aviso. Nada de tempo inventado.
- O browser não guarda o ficheiro entre sessões: a referência MP4
  sincronizada não chega para exportar, é preciso seleccionar o MP4
  outra vez no Mac. O ficheiro, o caminho e o object URL nunca vão
  para a Drive.

## Sincronização

- Cada exportação grava um **registo** nos metadados `posjogo` do jogo:
  modo, âmbito, categoria, estado, IDs dos cortes, nomes dos ficheiros
  prontos, falhas, duração total e momento. Histórico das últimas 20
  exportações por jogo, fusão por ID sem duplicar.
- O iPad recebe o registo e os timestamps dos cortes por
  sincronização de metadados; jogos e eventos não mudam ao exportar.
  O vídeo e os MP4 exportados nunca vão para a Drive.

## Ainda não é

- Sem listas de treino guardadas/seleccionadas à mão, partilha de links
  de cortes, análise visual, Nvidia nem tracking: são as etapas
  seguintes.
