# Arquitectura por camadas — GitHub Pages + Drive

A app cresce por camadas, sem reescrita total. GitHub Pages serve só código
estático vazio de dados; a Drive continua a base canónica partilhada; o
aparelho guarda a cópia de trabalho offline.

## Fase 1 (v5.8.0) — contratos e base local por entidades

- `app/js/00-contratos-dados.js`: módulo encapsulado `HandballContracts`
  (interface congelada, sem dependências).
- Contratos versionados `schemaVersion: 1` para jogo, evento, atleta e
  treino, com `origem` (app/drive/fap/sheets/manual/teste/importado) e
  confiança (`confianca` + `confiancaScore` 0–1). Eventos Sheets antigos
  ficam com confiança limitada; eventos novos nascem `origem:"app"`.
- Validação devolve erros/avisos sem bloquear o registo e sem apagar campos
  desconhecidos. Schema futuro (>1) fica intacto: rollback e leitura antiga
  continuam possíveis.
- Migração aditiva e não destrutiva no arranque e em cada gravação
  (`migrateStore`), com relatório de contrato para diagnóstico.
- IndexedDB v2 por entidades: `games`, `events`, `athletes`, `trainings`,
  `meta`, com índices época/escalão/equipa/jornada, jogo (`gameId`) e CIPA.
  Eventos vivem separados do jogo, com chaves de índice desnormalizadas.
- A loja antiga `kv` mantém a cópia integral do store como rollback; o
  localStorage mantém definições/configuração e a cópia de compatibilidade
  de arranque síncrono. A escrita de entidades é uma transacção atómica;
  se falhar, a cópia local fica intacta.
- Restauro escolhe a fonte com mais eventos (local, `kv` antigo ou
  entidades reconstruídas); empate mantém o arranque local. Nada é apagado
  na migração.
- Testes com fixtures sintéticas: migração, validação, schema futuro,
  projecção/reconstrução de entidades e índices.

Limite frio da fase 1: o arranque continua síncrono a partir da cópia de
compatibilidade e só depois reconcilia com IndexedDB. Tornar o IndexedDB a
única fonte de arranque exige prova no aparelho real.

## Fases seguintes

2. **ES modules no núcleo**: converter módulos isolados um a um
   (contratos → posses → utilidades → consulta → Drive → registo ao vivo),
   com imports/exports explícitos e testes por módulo. Sem big-bang.
3. **Drive fragmentada com delta**: base central leve + ficheiros por
   época/clube/equipa/jogo, sincronizar só entidades alteradas desde a última
   revisão, com checksum por fragmento e rollback por revisão.
4. **Lazy loading e worker de cache**: carregar relatórios/scouting/FAP só
   quando abertos; service worker com cache por camada e actualização
   atómica do conjunto; cálculos pesados (posses, agregados) em Web Worker.
5. **Anexos e tracking**: vídeo pós-jogo por referência (nunca alojado),
   clips por evento, e tracking posicional anónimo importado como anexo
   ligado por tempo ao jogo, sem identidade automática de jogadoras.

Regras permanentes: app publicada sem dados de equipas; sénior e Sub18
nunca misturados; vídeo só pós-jogo; API key só troca por decisão do André.

## Fase 2 (v5.9.0) — ES modules no núcleo, parcial segura

- `app/js/main.mjs` é a entrada única. Importa contratos, utilidades/xG e
  posses como ES modules reais, com exports explícitos; posses importa
  `escHtml`/`xgOf` de `01-utils-xg.mjs`.
- Depois do núcleo, `main.mjs` carrega os clássicos restantes um a um na
  ordem exacta anterior. Comportamento, dados e sincronização intactos;
  globais de compatibilidade só para clássicos ainda não convertidos.
- Onde parou, frio: consulta, Drive, relatórios/FAP, treino/voz e registo
  ao vivo continuam clássicos com globais partilhados. Lazy de
  relatórios/FAP/treino não foi forçado porque arranque, perfis e voz ao
  vivo chamam essas funções; converter um a um com testes próprios.
- Offline: cache versionada inclui `main.mjs`, os três `.mjs` do núcleo e
  todos os clássicos; fallback offline de assets já não devolve HTML a um
  pedido JS/MJS/CSS.

## Fase 2 completa (v6.0.0) — todos os módulos ES

- Conversão módulo a módulo de todos os clássicos restantes: consulta/
  jogos/equipas/perfis, Drive/sincronização, relatórios/FAP/scouting,
  treino, voz e registo ao vivo por último. Zero scripts clássicos em
  `app/js/` (19 `.mjs`).
- Interface explícita: `contexto.mjs` exporta `ctx` (estado mutável),
  `registerModule` e `callModule`; cada módulo declara dependências no
  topo, importa o núcleo explicitamente e regista a sua API. Sem globais
  partilhados entre módulos.
- Ponte global mínima só em `main.mjs` para `onclick` inline:
  `abrirJogo`, `abrirPerfilJogadora`, `abrirPerfilEquipa`, `fecharPerfil`,
  `filterValues`, `HandballModules`.
- Lazy de execução: relatórios/FAP/scouting e treino só executam quando
  abertos (`ensureLazy`); voz eager para o registo ao vivo. O service
  worker pré-guarda os ficheiros lazy para offline, por isso o download
  inicial não é lazy — limite assumido e documentado.
- Testes 0 falhas: core 18/18, app 76/76, drive 31/31. Fase 3 (Drive
  fragmentada/delta) só depois de prova no aparelho.

## Fase 3 (v6.1.0) — Drive fragmentada/delta, opt-in com espelho central

Segurança máxima nesta fase de prova: a escrita fragmentada **não** está
activa por defeito. Só liga pela opção "Drive fragmentada" nas Definições
Drive (`driveConfig.fragmented`, desligada por defeito). A base central
`handball_muse_base_dados.json` continua a ser escrita em todas as
sincronizações, como espelho/rollback, mesmo com a fragmentada ligada.
Nada é apagado na Drive, nunca.

- Módulo puro `app/js/13-fragmentos-drive.mjs` (`HandballFragments`, eager:
  a sincronização precisa dele; pequeno e sem DOM/rede). API:
  `buildFragments(store, revision)`, `buildManifest`, `validateManifest`,
  `diffFragments`, `assembleFragments`, `pendingEntries`, checksums
  SHA-256 sobre JSON canónico.
- Fragmentos: `atletas`, `fap`, `treinos`, `meta` (current/deviceId/
  minhaEquipa/equipas/tombstones/prefs) em
  `00 - Base de Dados/fragmentos/`, e um fragmento por jogo na pasta
  canónica País/Época/Clube/Equipa/Competição/Fase-zona/Jogos/jogo. Cada fragmento leva
  revisão + checksum; o checksum cobre `{kind,key,data}`, nunca a revisão,
  senão o delta desaparecia.
- Fragmentos imutáveis: o nome do ficheiro leva o checksum
  (`fragmento_jogo_<sha256>.json`). Conteúdo novo é ficheiro novo; o antigo
  fica órfão na Drive. É isto que torna o manifesto antigo válido se a
  sincronização for interrompida antes de o manifesto novo ser escrito.
- Manifesto pequeno `handball_muse_manifesto.json` em
  `00 - Base de Dados/`: só entradas key/kind/path/checksum/bytes/revisão,
  com checksum próprio. Escrito por último, depois dos fragmentos
  alterados e antes da base central espelho.
- Leitura: manifesto válido + checksums de todos os fragmentos a bater +
  revisão do manifesto ≥ revisão da central (metadado `appProperties.
  hmRevision` da central; central antiga sem metadado é descarregada uma
  vez para comparar) → base montada dos fragmentos, compatível com
  `mergeCloudDatabase`. Qualquer falha → fallback para a base central
  antiga. Manifesto inválido sem central → recusa sem sobrescrever.
  Aparelho novo descarrega manifesto + fragmentos, sem descarregar a
  central. Restore/import de base central antiga continua igual.
- Delta: `diffFragments` contra o manifesto anterior; só fragmentos
  alterados (ou em falta na Drive) são gravados. Fragmento que falhou a
  validação na leitura fica registado para reparação e é regravado na
  próxima escrita fragmentada mesmo que o diff o desse como inalterado.
- Falha de escrita fragmentada não bloqueia a central: a fila fica
  persistida em `driveConfig.pendingFragments`, visível nas Definições
  Drive, e a sincronização seguinte retoma pelo diff recalculado (a fila
  é registo/aviso; a correcção não depende dela). O manifesto antigo
  continua válido até um novo ser escrito por completo.
- UI: checkbox desligada por defeito + estado da fila/revisão fragmentada
  nas Definições Drive. Ligar/desligar não sincroniza nada por si só.

Limites frios da fase 3:

- Com o espelho central obrigatório, ainda não há poupança de tráfego:
  escreve-se delta + manifesto + central completa, e a leitura fragmentada
  faz um pedido por fragmento. A fase prova correcção; retirar o espelho
  é decisão futura, depois de prova no aparelho e sincronizações reais.
- Fragmentos órfãos acumulam-se na Drive (cada alteração de um jogo deixa
  o ficheiro anterior). Nunca apagar é a regra; limpeza futura teria de
  ser opt-in e separada.
- Misturar aparelhos com fragmentada ligada e desligada ao mesmo tempo
  não é suportado: o aparelho desligado avança só a central e o manifesto
  fica para trás (a leitura prefere então a central mais nova, sem perda,
  mas o delta recomeça do manifesto antigo). Ligar em todos ou em nenhum.
- Sem `crypto.subtle` (contexto não seguro) a escrita fragmentada recusa
  e fica pendente; a central continua. No GitHub Pages (HTTPS) existe.
- Testes simulados 0 falhas: core 35/35 (fragmentos puros incluídos),
  app 76/76, drive 31/31, fragmentos integração 20/20
  (`teste-fragmentos.js`, Drive falsa em memória). Prova no aparelho real
  continua em falta: v6.1.0 por confirmar, fragmentada por ligar.

## Fase 3 activa por defeito (v6.2.0)

André ordenou activar já, apesar do jogo de sábado. A escrita fragmentada
fica ligada por defeito em aparelhos novos e existentes sem escolha
explícita registada; o false por defeito da v6.1.0 migra para ligada.
Desligar/ligar na checkbox grava `fragmentedExplicit=true` e essa
preferência explícita é preservada em actualizações futuras.

Mantém-se o espelho central completo como rollback nesta activação: sem
poupança de sincronização ainda, fragmentos órfãos continuam a acumular e
misturar aparelhos ligada/desligada continua não suportado (sem perda
esperada, delta recomeça). A UI avisa para actualizar e sincronizar todos
os aparelhos. Retirar o espelho continua decisão futura, só depois da
prova real: sincronizar, sincronizar outra vez sem alterações e confirmar
0 fragmentos gravados na segunda.

## Fase 4 (v7.0.0) — desempenho e leitura

André ordenou avançar para a fase 4 a 17 Dez 2026. Não mexe no formato
Drive, não remove o espelho central, não embute dados.

- **Agregados em cache** (`14-fase4-core.mjs`, puro): hash FNV dos campos
  dos eventos que afectam agregados; mudou evento, muda hash, cache
  invalida. Cache derivada em memória + `localStorage`
  (`muse_andebol_agg_cache_v1`, máx. 24 entradas), fora do store e nunca
  sincronizada para a Drive: apagar a cache não perde dados. Agregado
  serializável (`players.games` array); a consulta revive o `Set`.
- **Cálculos fora do registo**: módulo UI lazy (`14c-fase4-ui.mjs`, só
  carrega ao abrir um jogo) pede a leitura do jogo a um worker
  (`14b-fase4-worker.mjs`, module worker); sem worker ou com timeout de
  8s, cálculo diferido com `setTimeout`. O Ao vivo não carrega nem
  executa nada disto.
- **Mapas temporais** das duas equipas lado a lado, por bloco de
  5 minutos, parte, sistema defensivo, situação numérica e tipo, com
  `n` de remates visível em cada grupo e golos/remates/xG/perdas por
  equipa. Dimensão sem dados registados diz isso, não inventa.
- **Replay por eventos**: play/pausa, velocidade, slider e salto
  evento a evento; marcador, xG acumulado e momentum (diferença de
  golos e de xG) sincronizados por frame; marcador na zona registada
  do remate, sem coordenada fingida.
- **Playlists de clips pós-jogo** por tema (golos de pivot
  marcados/sofridos, perdas em superioridade, remates de 9m sofridos,
  contra-ataques, 7m, defesas GR, exclusões, golos marcados/sofridos),
  usando o link/offset de vídeo já guardados no jogo; cada clip abre
  5 segundos antes do evento. Vídeo continua só pós-jogo.

Limites frios da fase 4:

- A cache acelera leitura repetida; a primeira leitura de cada
  combinação de jogos continua a custar o cálculo completo.
- Worker em Safari/iOS antigo pode falhar: o fallback diferido mantém
  a função, sem o ganho de thread separada. A UI diz qual foi usado.
- Mapas temporais com `n` pequeno são ruído visual: o `n` está lá
  para não se ler 2 remates como padrão.
- Replay é por eventos registados, não é tracking: entre eventos não
  há posições, e a zona é a registada, não coordenada exacta.
- Playlists abrem clips um a um no alojamento do vídeo; não há
  reprodução contínua dentro da app nem controlo do vídeo externo.
- Testes 0 falhas: core 51/51 (16 novos da fase 4), app 76/76,
  drive 31/31, fragmentos 25/25. Prova no aparelho em falta.

## Fase 5 estrutural (v8.0.0) — anexos leves e tracking pós-jogo

André ordenou avançar para a fase 5 a 17 Dez 2026, com correcção
explícita: **o vídeo do jogo nunca fica na Drive**. Ou MP4 directo no
PC/aparelho, ou online por YouTube.

- **Anexo Drive só de dados leves**: tracking/índices em ficheiro
  separado por jogo (`.../Jogos/<jogo>/Anexos/anexo_tracking_*.json`,
  envelope `handball_muse_anexo_jogo`, checksum SHA-256 no nome),
  descarregado só ao abrir esse jogo. Na base normal sincroniza apenas
  `trackingRef` pequeno; o tracking completo não pesa a base nem o
  sync normal. Espelho central intacto, API key intacta.
- **Contrato versionado** (`15-fase5-core.mjs`, puro):
  `handball_muse_tracking` v1 — instante do relógio do jogo, equipa,
  x 0–40 m / y 0–20 m, confiança 0–1, qualidade declarada
  (detecção/erro/identidade), identidade opcional só com
  `identityConfidence >= 0.8`; abaixo disso, posição anónima.
  Validação recusa schema/gameId errados e descarta posições inválidas
  com avisos visíveis. Identidade nunca inventada.
- **Leitura quando há tracking** (aba Mapas do jogo, UI lazy
  `15b-fase5-ui.mjs`): cobertura/confiança/erro sempre visíveis,
  heatmaps das duas equipas com n, forma (centroide/largura/
  profundidade/compacidade) e transição em confronto, contexto do
  remate com cobertura de frames e distância à defensora só com
  rematadora identificada, replay posicional play/pausa. Sem tracking:
  estado vazio honesto, importação JSON e modelo do contrato.
- **Vídeo**: YouTube com desfasamento como antes (link/offset
  existentes intactos; links drive.google.com recusados ao guardar) e
  MP4 local seleccionado no aparelho/PC, reproduzido em memória sem
  upload nem sincronização do ficheiro; guarda-se só metadados de
  referência (`videoLocal`). Clips por timestamp nas duas fontes,
  incluindo playlists da fase 4. Limite: MP4 local não viaja pela
  Drive; noutro aparelho selecciona-se outra vez.
- **Porta POC** (`docs/fase5-poc-tracking.md`, `evaluatePoc`):
  tracking automático e identidade automática não entram sem vídeo
  real de câmara a seguir a bola com pan/zoom e marcação manual ≥300 frames:
  cobertura ≥90%, detecção ≥90%, erro mediano ≤0,50 m, p90 ≤1,00 m;
  identidade nomeada ≥95% e ≤1 troca/10 min.

Limites frios da fase 5:

- Estrutura sem dados novos: até importar tracking real, a secção diz
  "sem tracking" e não mostra métrica posicional nenhuma.
- Tracking grande pode exceder o localStorage do aparelho: fica em
  memória na sessão e o anexo Drive é o caminho de persistência leve.
- Qualidade declarada pela pipeline é mostrada, não verificada pela
  app; quem verifica é o POC contra marcação manual.
- Sem direcção de ataque no contrato, não há altura de linha
  defensiva inventada.
- Testes 0 falhas: core 69/69 (18 novos da fase 5), app 76/76,
  drive 31/31, fragmentos 25/25. Prova no aparelho em falta.


### Fase 5 completa (v8.1.0)

Pipeline externa em `scripts/tracking/`: calibração homográfica 40x20, detecção anónima por cor, tracking temporal, exportação no contrato v1, ferramenta POC e teste sintético ponta a ponta. Vídeo MP4 local ou ficheiro descarregado do YouTube, nunca Drive. Identidade nomeada e qualidade em jogo real continuam atrás do POC com vídeo real.

### Fase 5 zona visível (v8.2.0)

Correcção do André: a gravação segue a bola, normalmente o lado de quem
defende, com pan/zoom — não é campo inteiro. Contrato v2 com
`visibleArea`/cobertura/confiança por frame (v1 legado aceite com
aviso), calibração por keyframes com homografia interpolada na
pipeline, posições fora da zona recusadas sem extrapolação, heatmap com
células não observadas, forma/transição/contexto limitados à zona e à
amostra, POC separado em cobertura temporal, detecção na zona visível
e frames calibrados. Vídeo MP4 local/YouTube, nunca Drive.

### Desenhos oficiais de andebol (v8.3.0)

`01b-campo-oficial.mjs` é a fonte única dos desenhos: campo inteiro
40x20 m proporcional, meio campo 20x20 m, áreas de baliza de 6 m com
segmento de 3 m e quartos de círculo de raio 6 m a partir dos postes,
linha de tiro livre de 9 m tracejada, marcas de 7 m e 4 m, meio-campo,
marcas de substituição a 4,5 m do centro e balizas centradas de 3 m.
A baliza frontal é 3x2 m proporcional, com postes/trave quadrados de
8 cm às riscas vermelhas/brancas e a grelha 3x3 de registo existente.
Mapa ao vivo mantém as 4 linhas exactas de toque sobre o meio campo
oficial; mapas de remate, mapas temporais, replay por eventos, heatmap
e replay posicional usam o mesmo SVG, com zona visível sobreposta no
tracking. Linhas desenhadas com espessura mínima legível em ecrã pequeno;
as posições e proporções são as oficiais.

### Etapa 1 registo correcto (v8.4.0)

Situacao manual explicita persiste ate mudanca do utilizador ou botao
Automática; exclusoes so calculam situacao no modo automatico. Wizard
7m+exclusao grava Igualdade, Igualdade, Superioridade; 7m directo usa
a situacao corrente. Edicao geral de evento mantem id, pede confirmacao
com antes/depois, guarda auditoria `edicoes`/`editadoEm`, recalcula
marcador/agregados e merge prefere copia editada mais recente do mesmo
id sem ressuscitar tombstones. Relogio grava batimento de 5 em 5 s e ao
esconder/fechar; reabrir congela no batimento e fica em Retomar, sem
contar tempo com app fechada/crash. Limite: ate 5 s podem perder-se num
crash sem pagehide; refresh a meio do jogo pausa o relogio por desenho.


### Etapa 2 números honestos (v8.5.0)

Posses ligadas refeitas: Time-out, exclusão e desqualificação nunca
criam nem fecham posse; 7m ganho + exclusão + remate de 7m é uma só
posse ofensiva; Bloco e Roubo Feito são transição defensiva que fecha
a posse adversária sem abrir posse da defensora; Falta Sofrida continua
o ataque. PACE simples, PACE completo e posses reconciliados na UI com
explicação curta e colunas próprias. Cobertura passou a verificações
conhecidas/possíveis somando numeradores e denominadores reais
(jogadora, situação, tempo exacto contra tempo por bloco Sheets, xG
reconhecido, desfecho terminal), sem média de percentagens nem tecto
arbitrário para Sheets. Rating acumulado normalizado por jogo
(pontos/jogo) e por 10 minutos com minutos registados; tabelas
Pontos/Rating alinhadas e rotuladas. CA 1ª/2ª/3ª agrupados como CA em
mapas, relatórios, scouting, perfil, página de jogo e mapa temporal por
tipo. xG agregado chama-se xG total com n de remates visível, sem
diferença com sinal; Pivot Dir limitado de 0,950 (n=9, artefacto) a
0,833 até ao refit Jan/Mar, documentado em `XG_MODEL` e definições.
Cache de agregados mudou para v2 para não servir rating antigo.

### Etapa 3 escalões sem fugas (v8.6.0)

Plantel FAP, logo, KPIs/objectivos/forma/zonas do perfil, profundidade
por posição, FAP, campeonatos e equipas nos datalists de criação,
relatórios, scouting e comparação passam a ler só o escalão pedido.
Nunca se herda pelo nome da equipa entre sénior, Sub18 ou outros
escalões: `officialEscalaoKey` só mapeia Sénior Feminino e Sub18 Feminino
(FAP recolhido); outro escalão devolve estado vazio honesto, sem cair
para sénior em silêncio. Atleta com jogos em dois escalões mantém
histórico separado e KPIs do escalão seleccionado no perfil, com
botões para trocar. FAP da atleta é procurado por CIPA no plantel do
escalão seleccionado, não pelo nome. Testes com o mesmo clube e a
mesma atleta nos dois escalões e equipa só Sub18 contra sénior.
