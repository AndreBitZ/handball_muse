# Etapa 10 — POC de tracking anónimo parcial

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
  facial, leitura de números nem identidade automática.

## Zonas observadas e não observadas

- O André declara manualmente as zonas do campo visíveis no troço
  (Z1–Z8). As restantes ficam **não observadas** no resumo sincronizado.
- Sectores da imagem com/sem movimento são mostrados à parte. Sector sem
  movimento não significa zona do campo vazia; zona não observada nunca
  vira zero nem posição inventada.
- Sem zonas declaradas, Z1–Z8 ficam todas não observadas e só há leitura
  de sectores da imagem.

## Métricas de qualidade

Cada execução guarda e mostra:

- cobertura de detecção (frames com detecções / frames) e
  detecções/frame;
- número de trilhos, duração média e continuidade média
  (pontos observados / pontos esperados no intervalo do trilho);
- fragmentação: trilhos novos perto de trilhos terminados há pouco,
  total e por minuto;
- trocas de identidade **suspeitas**: cruzamentos/proximidade com custos
  de associação quase empatados, total e extrapolação por 10 minutos do
  troço curto. Suspeita não é prova de troca real;
- movimento global médio da câmara e cobertura das zonas declaradas;
- veredicto frio: amostra insuficiente, frágil ou promissor apenas como
  investigação anónima parcial.

## Sincronização

Metadados `trackingPoc` no fragmento `posjogo`: definições, execuções
curtas, trilhos anónimos com pontos da imagem, métricas, zonas
observadas/não observadas, sectores e identidade manual. Fundem por ID de
execução; identidade manual mais recente vence uma vez.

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
