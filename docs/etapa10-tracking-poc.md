# Etapa 10 — POC de tracking anónimo parcial

> **Arquivado a 28 Dec 2026:** sem acesso na app activa; vídeo ficou só YouTube. Ver `arquivo/video-avancado-2026-12-28/README.md`. Documento mantido como histórico para retoma futura.


Prioridade 9 da auditoria aplicada em v8.67.0: mínimos de trilhos,
verdade manual com precisão/recall, sem CIPA sincronizado, aviso de
atleta duplicada e zonas início/fim com incerteza por pan.

Investigação pós-jogo no Mac M3 Pro, por cima das etapas 3–9. Não é
tracking posicional completo nem identificação automática.

## Desenho

- Cartão **11 · POC tracking anónimo parcial — investigação** na vista de
  vídeo do jogo terminado. Correr e identificar manualmente é só no Mac
  em Pós-jogo; no iPad vê-se o resumo sincronizado.
- POC curto e explícito: início no vídeo, duração de 5–60 segundos,
  amostragem de 0,25/0,5/1 s, sensibilidade e checkbox de confirmação por
  execução. Sem confirmação ou sem MP4 local seleccionado nesta sessão,
  não corre.
- MP4 local no Mac, sem upload e sem API. Frames são amostrados a
  160×90, convertidos a tons de cinzento e comparados entre frames
  consecutivos. Componentes ligados de movimento viram detecções;
  componentes próximos com sobreposição vertical fundem-se para não contar
  as duas arestas do mesmo corpo como duas atletas.
- Trilhos anónimos são associados por proximidade à posição prevista
  (velocidade anterior) e tamanho semelhante. Coordenadas são apenas da
  **imagem** (`x/y` 0–1 e sector A1–D3), nunca coordenadas completas do
  campo.
- Identidade só depois e manualmente: o André escolhe equipa ou atleta do
  plantel para cada trilho, ou volta a anónimo. Não há reconhecimento
  facial, leitura de números nem identidade automática. O CIPA nunca é
  guardado nem sincronizado no tracking (nem em campos desconhecidos de
  execuções antigas); identidade sincronizada é só equipa/número/nome.
  A mesma atleta em vários trilhos gera aviso de duplicação/fragmentação
  e não conta duas vezes para precisão/recall.

## Zonas observadas e não observadas

- O André declara manualmente as zonas do campo visíveis no início e no
  fim do troço (Z1–Z8). Observadas são a união início/fim; sempre
  observadas são a intersecção; as restantes ficam **não observadas**.
  Com pan/zoom detectado e declaração início/fim em falta ou diferente,
  as zonas ficam marcadas incertas.
- Sectores da imagem com/sem movimento são mostrados à parte. Sector sem
  movimento não significa zona do campo vazia; zona não observada nunca
  vira zero nem posição inventada.
- Sem zonas declaradas, Z1–Z8 ficam todas não observadas e só há leitura
  de sectores da imagem.

## Métricas de qualidade

Cada execução guarda e mostra:

- cobertura de detecção (frames com detecções / frames) e
  detecções/frame;
- número de trilhos, trilhos utilizáveis (mínimo 5 pontos, 2 s e
  continuidade 60%), trilhos curtos e de 1 ponto, duração média e
  continuidade média dos utilizáveis. Trilho de 1 ponto nunca conta como
  utilizável, por perfeita que pareça a continuidade;
- fragmentação: trilhos novos perto de trilhos terminados há pouco,
  total e por minuto;
- trocas de identidade **suspeitas**: cruzamentos/proximidade com custos
  de associação quase empatados, só total no troço, sem extrapolação
  para 10 minutos. Suspeita não é prova de troca real;
- movimento global médio da câmara e cobertura das zonas declaradas;
- verdade manual: revisão por trilho (correcto/falso/fragmentado) e
  número de trilhos reais esperados, com precisão, recall e F1. Sem
  verdade manual suficiente não há precisão/recall;
- veredicto frio com mínimos: 20 frames, 10 s, 4 trilhos utilizáveis,
  4 revistos, 4 esperados e metade dos utilizáveis revistos. Abaixo
  disso é “sem veredicto”; promissor exige ainda precisão ≥70% e
  recall ≥50% medidos manualmente.

## Sincronização

Metadados `trackingPoc` no fragmento `posjogo`: definições, execuções
curtas, trilhos anónimos com pontos da imagem, métricas, zonas
início/fim/observadas/não observadas, sectores, identidade manual sem
CIPA, revisão manual e verdade manual esperada. Fundem por ID de
execução; identidade/revisão manual mais recente vence uma vez.

Frames, MP4, caminho local, blob e coordenadas completas do campo nunca
sincronizam nem vão para a Drive. O iPad recebe só o resumo.

## Limites honestos

- A filmagem segue a bola, normalmente o lado de quem defende, com
  pan/zoom. Movimento global pode fundir atletas juntas, partir trilhos e
  criar trocas suspeitas.
- Detecção por diferença de frames marca movimento, não pessoas: bola,
  árbitro, banco, público e sombras podem entrar; atleta parada pode sair.
- Sem calibração do campo nem campo inteiro estável, não há posições
  completas, heatmap do campo nem distâncias fiáveis.
- Precisão real só se prova com vídeo completo do André e revisão manual
  dos trilhos. Testes sintéticos provam detecção/associação/métricas/
  identidade manual/sincronização, não qualidade no pavilhão.
