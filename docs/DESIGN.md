# Design — handball_muse

Documento orientador criado no bloco 2 dos pontos úteis de Boris Cherny.
Complementa `docs/PRODUCT.md` e `docs/SECURITY.md`. O André pediu «menos
dados a ler, e mais visual e rápida de interpretação», com fasquia premium:
diagrama, gráfico e cor antes de tabela larga, sem esconder denominadores.

## Regras gerais

- **Hierarquia antes de densidade.** Resultado, diferença, tendência e alerta
  lêem-se num olhar; detalhe fica a um toque, não compete com o essencial.
  Letra pode encolher para caber, alvos de toque não: mínimo 44 px nos
  controlos ao vivo, inputs a 16 px para o Safari não fazer zoom.
- **Nomes exactos.** Rótulos ditados pelo André aparecem como ditados:
  Iniciar, Pausar, Retomar, Fim da 1.ª parte, Fim do jogo; navegação Hoje,
  Calendário, Ao vivo, Jogos, Equipas, Vídeo, Relatórios e Definições, com
  Atletas e Treino / Foco como ferramentas; Vídeo por Vídeo, Cortes, Rever, Exportar,
  Avançado, com cartão «Próximo passo» em cada painel.
- **Sem duplicar leitura.** Recolha só regista; leitura vive nas abas abaixo
  dos controlos (Estatística Geral, Estatística Individual, Mapas, Plus /
  Minus, Time Line, nesta ordem; Time Out abaixo da Time Line). Mover, não
  copiar.
- **Componentes únicos.** Botões, cartões, abas, chips, mapas e diálogos
  nascem dos componentes `hm-*` e tokens de cor/espaço. Variante nova de
  cartão assenta no componente comum; CSS legado ou alias morto sai.
- **Cor com significado e texto.** Azul é positivo/equipa de referência,
  laranja é alerta, vermelho é perigo; nenhum estado se lê só pela cor.
  Popups e toasts são opacos e legíveis nos dois temas, com foco visível,
  Escape e foco devolvido. Variável CSS indefinida é defeito, não detalhe.
- **Tamanhos fixos contidos.** Logos e fotos têm caixa fixa igual para todas
  as equipas e atletas, com iniciais quando falta imagem. Perfil de atleta
  usa só a foto pequena fixa, sem foto gigante, e histórico aberto por
  defeito.
- **Amostra visível.** Percentagens, rankings, percentis e cores de mapa
  mostram sempre numerador/denominador ou `n`. Amostra curta não pode parecer
  certeza: cor encolhe com a amostra e o texto diz o que falta.

## Shell e navegação (redesign etapa 1, v8.109.0)

- **Uma só navegação.** Em landscape largo (iPad/Mac) é barra lateral
  recolhível para só ícones, com preferência guardada neste aparelho; em
  portrait e telemóvel é barra inferior Hoje, Ao vivo, Jogos, Equipas e
  Mais. Calendário, Vídeo, Relatórios e Definições são entradas directas na
  lateral e vivem em Mais na barra inferior, sem duplicar ecrãs.
- **Minimalista profissional.** Superfícies planas, uma fronteira, ícones SVG
  de traço consistentes, activo por tinta suave e indicador, sem sombras nem
  botões cheios na navegação. Recolher nunca esconde o bloqueio Ao vivo:
  sem jogo activo Ao vivo fica bloqueada; com jogo activo todo o resto fica
  bloqueado até Fim do jogo.
- **Calendário e Vídeo são portas, não cópias.** Calendário lê o calendário
  oficial guardado, sénior/Sub18 separados, e Preparar preenche o Hoje sem
  inventar plantel. Vídeo lista jogos terminados e abre directamente a aba
  Vídeo desse jogo; cortes/revisão/exportação continuam no pós-jogo.

## Sistema visual profissional (redesign etapa 2)

- **Planos e contidos.** Cartões brancos/ardósia sobre fundo neutro, borda
  fina de 1px, raio máximo 16px e sem sombra em repouso; sombra só em
  diálogo, toast, perfil e outras sobreposições. Sem gradientes nem
  ornamentos circulares decorativos.
- **Cor com função.** Azul é acção/selecção, vermelho adversária/perigo,
  verde sucesso e laranja alerta. KPI nasce neutro; a cor vive no valor,
  não num bloco saturado. Hero mantém azul-marinho plano e único.
- **Tipografia calma.** Inter/system, base densa de 14px, etiquetas
  11–13px com tracking máximo .06em, pesos 500–700 e 800 só em
  marcador, relógio e números principais. Cabeçalhos de secção legíveis,
  sem gritar em maiúsculas pesadas.
- **Ritmo de 4px.** Padding/gap em múltiplos de 4, conteúdo com respiro
  em ecrã largo e densidade preservada no Ao vivo; alvos de toque nunca
  abaixo de 44px por estética.

## Ecrãs de consulta (redesign etapa 3, v8.110.0)

- **Sem hero saturado.** Hoje, Calendário, Jogos e Equipas abrem com
  cabeçalho plano: eyebrow discreto, título 24–30px, explicação muted e
  estatísticas em faixa com divisores, nunca blocos azul-marinho com
  números gigantes. Cartão dentro de cartão sai; secções dividem-se por
  linha fina.
- **Listas, não grelhas de cartões.** Jogos é lista de linhas divididas
  (meta discreta, equipas alinhadas aos lados, marcador 30px, xG e barras
  finas, estado em pill suave). Fim de semana e último jogo no Hoje são
  linhas; diagnóstico da base fica recolhido em «Diagnóstico da base e
  sincronização», sem competir com o essencial.
- **Equipas legível.** Cabeçalho próprio, tabela plana, cada equipa
  dividida por linha com Dados obtidos/FAP como secções etiquetadas e
  plantel em lista horizontal: foto fixa 36px, número, nome e posição.
  Tocar na equipa continua a abrir acumuladas colectivas; na atleta, o
  perfil individual.
- **Perfil calmo.** Foto pequena fixa, chips suaves, secções divididas e
  KPI sem caixas (divisor lateral, número 22px). Calendário mantém lista
  com filtro discreto e Preparar sem inventar plantel.

## Superfícies de trabalho (redesign etapa 4, v8.111.0)

- **Ao vivo calmo, controlos iguais.** Marcador e relógio sem caixa,
  cartões sem sombra nem barra lateral grossa, selecção por tinta e
  contorno fino. Layout exacto, ordem, botões e alvos de toque não
  mudam por estética; leitura do marcador/relógio continua dominante.
- **Terminado e Relatórios sem hero.** Marcador final em faixa plana
  com divisor, hub e relatório abrem em texto sobre fundo neutro,
  KPI sem caixa com divisor lateral e cor só no valor. Cartões de
  jogadora/equipa planos, sem sombra em repouso.
- **Vídeo e Definições em lista.** Cabeçalho de vídeo plano, «Próximo
  passo» com fio azul fino em vez de bloco saturado, cartões e
  filtros planos; Definições em secções divididas por linha, sem
  cartão dentro de cartão. Abas Vídeo/Cortes/Rever/Exportar/Avançado
  e controlos intactos.

## Auditoria visual (redesign etapa 5, v8.112.0)

- **Fixture sintética, quatro combinações.** Claro/escuro × portrait/
  landscape em Hoje, Calendário, Ao vivo, Jogos, Equipas, Vídeo,
  Relatórios, Definições, Atletas, Treino, Mais, jogo terminado,
  colectiva, perfil e leitura ao vivo. Overflow horizontal: zero nas
  100 capturas. Capturas simuladas não são prova Safari/iPad/Mac.
- **Contraste e toque.** Texto/fill primário separados no escuro,
  muted legível sobre superfícies/selecção, estados Plus/Minus, forma,
  ranks, FAP e KPI escuros corrigidos; toggle da sidebar e links de
  vídeo com alvo mínimo de 44px.
- **Sem restos amadores.** Barra de bloqueio ao vivo, alertas e heroes
  de Mapas/Time Line/terminado/colectiva planos; overlay de perfil/
  terminado acima da sidebar em landscape. Ordem, controlos, alvos de
  registo, definições estatísticas e dados intactos.

## Ao vivo

- **Um só dashboard.** Linha 1: Jogo à esquerda, Alvos pré-jogo e Alertas ao
  vivo à direita. Linha 2: só os dois plantéis lado a lado a toda a largura,
  adversária à esquerda e equipa do André à direita. Linha 3: registo e
  leitura. Controlos ao vivo só existem na aba Ao vivo.
- **Plantel lê-se em campo primeiro.** «Em campo x/7» no topo e Banco abaixo,
  nas duas equipas, com foto circular, número, nome e posição. Tocar no
  cartão selecciona equipa e jogadora; Entrar, Sair e GR são botões próprios.
  Máximo 7 por equipa incluindo GR; minutos das duas equipas.
- **Substituição sem adivinhar.** Entrar no banco arma a troca e mostra quem
  está pronta a entrar; tocar em quem sai completa a troca no mesmo lugar.
  Cancelar não muda nada. GR só entra marcada como GR.
- **Recolha guiada.** Atleta → Resultado → mapa/selector → plantéis, com o
  ecrã a mover-se sozinho para o passo seguinte e marcador/relógio sempre
  visíveis. Na recolha só existem Bloco Sofrido e Roubo Sofrido: a tocada
  sofreu, depois escolhe-se quem fez, e conta para as duas.
- **Campo sempre normal.** Nunca espelhado: Esq à esquerda e Dir à direita
  nas duas partes. Mapa de remates nas quatro linhas do André, contido no
  ecrã, com CA1, CA2, CA3, 7m e BA em botões grandes ao lado. Desenhos de
  campo e baliza são de andebol oficial, não de futebol.
- **Bloqueio ao vivo.** Sem jogo activo, Ao vivo bloqueada e o resto aberto;
  criar/preparar/retomar abre Ao vivo e bloqueia o resto até Fim do jogo.
  Saída de emergência confirma forte e deixa o jogo retomável.
- **Modos só em Definições.** Scouting focado e registo rápido ligam e
  desligam só em Definições; extras opcionais (heatmap GR, jogada nomeada,
  voz) nascem desligados. Definição que o André procura não se esconde em
  Avançado: chave e controlos vivem em Definições.

## Consulta e relatórios

- **Hoje é o fim de semana.** Mostra sempre os jogos do fim de semana, sénior
  e Sub18 em separado, e à segunda-feira passa ao seguinte. Sem checklist de
  sábado/domingo.
- **Equipas: uma identidade.** Tocar na equipa abre acumuladas gerais
  colectivas; tocar na atleta abre só o individual. Dentro da equipa, Dados
  obtidos e Dados FAP separados e visíveis, atletas visíveis sem entrar.
- **Mapas comparáveis.** Mapas das duas equipas lado a lado com nomes reais,
  filtros Bloco 5 min, Parte, Sistema defensivo, Situação numérica e Tipo,
  um recorte de cada vez. Acumuladas e por jogo onde o assunto é lido.
- **Scouting com tendências e playlists.** Barras de quota com
  denominador, amostra nomeada e playlists tocáveis por jogada/tendência;
  sem destaque quando a amostra é ruído.
- **Relatório frio e visual.** Cartões premium, KPIs grandes, barras e
  gráficos, pontos fortes e fracos sem suavizar, prioridades implementáveis.
  Nas apresentações do Lusitano, o padrão aprovado é escuro com azul e
  laranja, capa fotográfica e logo pequeno; não regredir o visual sem ordem.

## Mudança e defeito

- Fotografia do André é relatório de defeito: acreditar primeiro no ecrã
  dele, verificar se o defeito é nosso e corrigir a causa na app, incluindo
  registos já feitos quando aplicável. Instrução de uso não substitui
  correcção.
- Mudança visual prova-se no aparelho em portrait e landscape, com dados
  reais de tamanho real. Render simulado não vê layout nem toque.
- Actualização nunca pede apagar dados do Safari, nunca entra em loop de
  refresh e nunca recarrega durante jogo activo. Rodapé mostra a versão JS
  realmente carregada; ver `docs/verificacao-ponta-a-ponta.md`.
