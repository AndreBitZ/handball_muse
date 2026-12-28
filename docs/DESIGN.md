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
  Calendário, Ao vivo, Jogos, Clubes, Vídeo, Relatórios e Definições, com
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
  portrait e telemóvel é barra inferior Hoje, Ao vivo, Jogos, Clubes e
  Mais. Calendário, Vídeo, Relatórios e Definições são entradas directas na
  lateral e vivem em Mais na barra inferior, sem duplicar ecrãs.
- **Barra lateral aprovada, visual premium.** O André adorou a barra lateral
  (24 Dez 2026) e rejeitou a perda visual do minimalismo plano: «Quero a
  nível tudo a nível visual mais premium. Mais fácil de ver, por cards, por
  cores». A estrutura de navegação fica; a superfície passa a azul-marinho
  com gradiente, activo azul cheio com indicador laranja e ícones SVG de
  traço consistentes. Recolher nunca esconde o bloqueio Ao vivo:
  sem jogo activo Ao vivo fica bloqueada; com jogo activo todo o resto fica
  bloqueado até Fim do jogo.
- **Calendário e Vídeo são portas, não cópias.** Calendário lê o calendário
  oficial guardado, sénior/Sub18 separados, e Preparar preenche o Hoje sem
  inventar plantel. Vídeo lista jogos terminados e abre directamente a aba
  Vídeo desse jogo; cortes/revisão/exportação continuam no pós-jogo.

## Sistema visual premium (premium etapa 1, v8.117.0)

Substitui o sistema plano das etapas 2–3 do redesign minimalista, que o
André rejeitou visualmente a 24 Dez 2026 mantendo a barra lateral.

- **Cores com hierarquia.** Fundo azul-acinzentado claro ou azul-marinho
  escuro (nunca preto chapado), com profundidade radial discreta; cartões
  brancos/azul-ardósia elevados com sombra real, raio 16–20px e borda
  legível. Azul é acção/equipa de referência, vermelho adversária/perigo,
  verde sucesso, laranja alerta/acento, violeta xG. Cor sempre semântica e
  acompanhada de texto, nunca decoração saturada em todo o lado.
- **Hero de treinador.** Hoje, Calendário, Jogos e Clubes abrem com hero
  azul-marinho em gradiente, fio laranja, eyebrow em pill, título grande
  (27–38px) e KPI em vidro com fio de cor por métrica. Título de ecrã nunca
  é esmagado pela regra genérica de `h2` em cartão.
- **Hoje por cards.** Último jogo em vidro dentro do hero (crests fixos,
  marcador dominante, forma V/E/D e estado Drive em pill); tiles do
  dashboard em cards elevados com fio de cor; fim de semana em match cards
  com Preparar/TESTE claros; diagnóstico da base recolhido.
- **Calendário por cards.** Cada jogo é um card com bloco de data/hora
  azul-marinho, confronto legível, marcador em caixa azul suave ou botão
  Preparar azul cheio. Sénior e Sub18 separados, como sempre.
- **Jogos por match cards.** Grelha de cards (duas colunas em landscape
  largo, uma em portrait) com fio azul/vermelho das duas equipas, crests
  fixos, marcador grande azul/vermelho, caixa violeta de xG total com `n`,
  barras de confronto grossas e estado em pill de cor. Barra de remates
  confronta remates das duas equipas, nunca remates contra remates-com-xG.
- **Clubes só com equipas.** Só cards de equipas, sem barra/cabeçalho de clube; filtro Clube entre Época e Escalão, com
  Dados obtidos (azul suave) e Dados FAP (laranja suave) como secções
  distintas, sem tabela acumulada, sem secção de plantéis e sem atletas
  visíveis. Tocar em qualquer parte do card da equipa abre acumuladas
  colectivas e plantel; dentro da equipa, tocar numa atleta abre o perfil
  individual com foto pequena fixa.
- **Tipografia forte onde decide.** Pesos 800–900 só em título de ecrã,
  marcador e KPI; etiquetas com tracking contido; alvos de toque nunca
  abaixo de 44px por estética. Gradiente só em hero, barra lateral,
  cabeçalho, bloco de data e estado — com tecto verificado no CSS.

## Superfícies de trabalho (premium etapa 2, v8.117.0)

- **Ao vivo em cards com cor.** Cartões elevados com fio de cor por
  função (Jogo laranja, Plantéis azul, Contexto violeta, Resultado
  verde, Mapa vermelho), marcador/relógio em vidro no cabeçalho
  azul-marinho, plantéis adversária vermelha e equipa azul em fundo
  suave, em campo verde suave, seleccionada laranja. Resultado lê-se
  por cor: Golo verde cheio, remate azul suave, perda vermelha suave.
  Layout exacto, ordem, botões e alvos de toque não mudam por estética.
- **Terminado com hero de marcador.** Marcador final em hero
  azul-marinho com fio laranja e número dominante; cartões de
  jogadora/GR elevados, banda de minutos azul (verde na GR).
- **Relatórios e Vídeo com hero e KPI em cards.** Hub, relatório e
  vídeo abrem em hero azul-marinho; KPI em cards com fio de cor por
  métrica; secções em cards, Dados FAP em fundo laranja suave,
  «Próximo passo» em card azul suave com fio azul. Abas
  Vídeo/Cortes/Rever/Exportar/Avançado e controlos intactos.
- **Definições em cards.** Cada secção é um card elevado com título
  legível; caixas de detalhe em superfície suave, campos com borda
  forte. Nada escondido em Avançado por estética.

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

- **Coach OS cobertura e entrevista.** Depois dos cards sénior/Sub18, a vista Coach OS em Ferramentas mostra ligações (Drive/FAP/calendário/vídeo), cobertura por época/escalão/equipa/jogos/eventos/atletas/treinos/recuperação/cortes, faltas visíveis e validação de totais por somas independentes. A entrevista guarda só o que os dados não sabem (objectivo/data/meta/referência/hábitos/jogo em destaque por escalão, cor e secções), em fragmento Drive próprio; hábitos marcam-se por dia. Sem fonte de saúde externa.
- **Coach OS em Ferramentas.** Um ecrã premium por cards/cores, sénior e Sub18
  separados: próximo jogo com contagem, semana de treinos, carga de
  minutos/atletas em risco por carga registada, recuperação manual
  (sono/dor/disponibilidade/prontidão declarados, registo rápido por atleta),
  prioridades da adversária com amostra e estado da equipa. Sinais
  descritivos com limiares visíveis; sem score mágico, diagnóstico ou carga
  muscular inventada.
- **Hoje é o fim de semana.** Mostra sempre os jogos do fim de semana, sénior
  e Sub18 em separado, e à segunda-feira passa ao seguinte. Sem checklist de
  sábado/domingo.
- **Clubes: uma identidade por equipa.** A página mostra só equipas
  só em cards, sem agrupamento visual por clube. Tocar na equipa abre acumuladas gerais colectivas e
  plantel; dentro da equipa, Dados obtidos e Dados FAP ficam separados e
  tocar na atleta abre só o individual.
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

## Glass premium (v8.121.0)

Referência trazida pelo André a 25 Dez 2026: «Adorei este design e
paleta de cores, e com aspeto glass» — slate, teal, sage, mint, cream
e amber sobre dashboard escuro em cards.

- **Paleta e aurora.** Fundo ardósia/verde-acinzentado com aurora subtil
  teal, sage e amber; heroes slate→teal→sage com fio amber; títulos de
  ecrã em serif elegante, números e controlos sempre em fonte limpa forte.
- **Vidro fumado legível.** Cards de Hoje/Coach OS, Calendário, Ao vivo,
  Jogos, Clubes, Relatórios, Vídeo e Definições são gradiente fumado
  quase opaco com brilho interior e sombra real — nunca vidro transparente
  a lavar texto ou alertas no pavilhão. Cor continua semântica: teal/azul
  informação e equipa de referência, mint/verde positivo, violeta xG,
  amber atenção/selecção, vermelho adversária/perigo.
- **Sidebar cápsula.** Em landscape largo a barra lateral flutua como
  cápsula arredondada e recolhe para ícones; em portrait/telemóvel a barra
  inferior é cápsula flutuante. Bloqueio ao vivo e ordem intactos.
- **Blur com tecto.** `backdrop-filter` só em cabeçalho, navegação e KPI
  de hero (verificado no CSS), para não pesar no iPad nem no registo ao
  vivo. Popups, toasts e perfil são opacos, sem blur.
- **Acessibilidade.** Claro/escuro, portrait/landscape, contraste
  reforçado e transparência reduzida têm regras próprias; alvos de toque,
  layout, ordem e controlos não mudam por estética.
- **Cards de atleta sucintos (foto André, 25 Dez 2026).** Minutos,
  confiança e contribuição/60 são células glass próprias com texto
  `--hm-text` explícito nos dois temas — nunca texto branco herdado sobre
  célula clara nem gradiente escondido atrás das células a aparecer só
  nos intervalos. O parágrafo longo eventos/blocos/roubos/faltas/7m/
  exclusões/pontos sai dos cards de atleta ao vivo e jogo terminado;
  esse detalhe fica na tabela completa/detalhe exacto, perfil e
  relatórios. GR mantém só linha curta xG/pontos/taxas.
- **Organização por equipas.** Hoje/Coach OS, Calendário, Jogos, Clubes, perfil e Relatórios mostram clube → equipa e escalão como atributo. Clubes mostra só cards de equipas, sem barra de clube e com filtro por clube; plantel só dentro da equipa. Perfil mostra memberships e carga física total sem juntar rendimento.
- **Calendário em agenda.** Grelha mensal navegável (anterior/seguinte/Hoje), hoje e dia seleccionado destacados, chips sénior/Sub18 em cores separadas, detalhe do dia tocado com Preparar; filtros país/equipa/competição/fase. Sem lista longa de próximos/resultados.
