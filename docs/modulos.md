# handball_muse — módulos (v5.1.0)

A app deixou de ser um único ficheiro. `app/index.html` guarda só a estrutura
HTML; o CSS vive em `app/css/app.css` e o JavaScript em `app/js/*.js`.

## Arquitectura etapa 4 — módulos de domínio pequenos

Os módulos gigantes de ecrã foram partidos sem mudar comportamento:
Ao vivo `06c`–`06g`, Equipas/Perfil `04a`–`04d` + `08a/08e/08f`,
Vídeo `07c`–`07i`, Drive `07a` + `09d`–`09h`, Definições
`07b`/`08c`/`08g`/`08h` (FAQ, partido de `08g` em v8.175.0)/`09i`/`09c`.
Análise de vídeo de adversárias ou equipa treinada (v8.175.0): `47-analise-video.mjs`
lazy — YouTube em cima + Recolha do Ao vivo movida por baixo, âncoras
das metades/relogio, timestamp por evento, pausar-ao-registar; jogo
marcado `analiseVideo` fora das estatísticas próprias, dentro do
scouting/tendências; Mac Principal cria/edita, iPad consulta; sync só
metadados (jogo+pós-jogo), vídeo nunca na Drive. Janela do vídeo
(v8.182.0): normal, Popup fixo arrastável/redimensionável e
Destacar vídeo em `video-destacado.html`/`video-destacado.mjs` para
segundo ecrã; BroadcastChannel com fallback storage sincroniza
play/pausa/seek/±10s/velocidade/timestamp/heartbeat, fechar volta ao
normal no mesmo tempo, popup bloqueado tem fallback claro. Cartões de análise
etapa 3 design (v8.176.0): `48-cartoes-analise.mjs` partilhado por
Relatórios/Campeonatos/Análise de vídeo — comparação frente a frente
Count/Share, heat map central Heat map/Zonas/Comparar/Remates com
cobertura mapeados/total, fluxo em degraus, eventos-evidência com
clip/timestamp e zonas do campo; Ao vivo não importa. Os ficheiros históricos
(`04-jogos-equipas-perfis.mjs`, `06b-live-leitura.mjs`,
`07-export-drive-config.mjs`, `08-tabs-consulta.mjs`,
`08b-consulta-abas.mjs`, `09b-drive-merge-sync.mjs`) são só entradas
pequenas que importam os submódulos na ordem original e registam a API
pública histórica. Submódulos importam directamente dos irmãos
(live bindings ESM); APIs registadas vivem congeladas em
`ctx.domains[dominio][modulo]` e `callModule` resolve pelo registo,
sem copiar funções para `ctx`. Tecto de 60 KB por módulo de
ecrã/domínio em `scripts/verificar.mjs`, sem excepções.

## Arquitectura bloco C — pós-jogo, Drive e contexto partidos

`22-posjogo-sync.mjs` deixou de ser o contrato puro único de 108 KB:
`22a-posjogo-base` (URL/margens/calibração/MP4/cortes/exportação/
selecções), `22b-posjogo-analise` (análise local/Nvidia/tracking),
`22c-posjogo-metadados` (janela de vídeo, fusão por campo, tombstones,
scrub, resumo) e `22d-posjogo-ambito` (escrita por papel). A entrada
`22-posjogo-sync.mjs` só reexporta os nomes públicos e monta
`HandballPostgameSync` na ordem histórica. `09-drive.mjs` partiu em
`09j-drive-ui-restauro` e `09k-drive-ligacao-ficheiros`, com entrada
histórica de registo. As entradas históricas registam o subconjunto
exacto com `registerEntry` em `contexto.mjs`, sem repetir listas de
import/export. `contexto.mjs` ficou só estado/registo/transacções:
escalão/formulário em `00f-ecra-escalao.mjs`, carregamento lazy em
`00g-carregamento-lazy.mjs`, imports mortos do contexto removidos.

## Arquitectura etapa 5 + bloco D — componentes únicos

`00d-componentes-ui.mjs` é a fonte de apresentação para botões, cartões,
abas/painéis, chips, mapas e diálogo de confirmação (`hm-btn`,
`hm-btn-primary`, `hm-card`/`hm-card-pad`, `hm-tabs`/`hm-tab`/`hm-tab-nav`,
`hm-tab-panel`, `hm-chip`, `hm-map`, `hm-dialog-*`, `hm-toast`), com
`bodyHtml`, atributos genéricos escapados e tag segura para templates
ricos. Texto e atributos são escapados; diálogo/toast continuam por
DOM/`textContent`. Bloco D migrou todas as superfícies: todo o
`<button>` (templates, HTML estático e DOM) nasce `hm-btn`, abas
`hm-tab`, cartões `hm-card-pad`, chips/mapas/diálogo/toast nas classes
`hm-*`; aliases legados (`card`, `primary`, `chip`, `tabBtn`,
`tabPanel`, `innerTabs`, `shotZoneMap`, `appToast`, `appConfirm*`)
foram removidos de templates, lógica e CSS, sem nova linguagem visual.
Tokens semânticos de cor (`--hm-color-*`), espaçamento (`--hm-space-*`),
controlos, diálogo e mapa vivem em `app/css/app.css`, com claro/escuro
pelos mesmos aliases. `scripts/verificar.mjs` impõe tecto CSS,
tokens/componentes presentes, variáveis definidas, classes mortas fora
e o bloco D (botão sem `hm-btn` ou alias legado falha).

## Ordem de carregamento (determinística)

Scripts clássicos, carregados por esta ordem em `index.html`, partilhando o
âmbito global — comportamento idêntico ao ficheiro único, sem ES modules
nesta fase para não arriscar ordem de arranque nem globais:

1. `01-utils-xg.js` — constantes, utilidades, tabela xGolo
2. `02-store-migracao.js` — store local, migração, snapshot, IndexedDB, save
3. `03-live-core.js` — relógio, xG por remate, pontos, registo de eventos
12. `12-etapa4-posses.js` — posses ligadas derivadas e cobertura, módulo encapsulado com interface congelada
4. `04-jogos-equipas-perfis.js` — jogos, perfis de atleta/equipa, página do jogo
5. `05-relatorios-fap.js` — relatórios, dados FAP da Drive, scouting, treino
6. `06-live-render.js` — jogadoras, resultados, mapa e sistemas do Ao vivo
6b. `06b-live-leitura.js` — confronto, eficácia, blocos, timeline, alertas, intervalo
7. `07-export-drive-config.js` — exportação CSV/JSON, configuração Drive
8. `08-tabs-consulta.js` — catálogo, agregados, filtros, definições, criar jogo
8b. `08b-consulta-abas.js` — jogos, equipas, jogadoras, bloqueio de abas
9. `09-drive.js` — Google Drive: ligação, configuração, ficheiros
9b. `09b-drive-merge-sync.js` — merge, integridade/checksum, payload, sincronização
10. `10-main-boot.js` — arranque, relógio visual, service worker

Regras: nunca reordenar sem correr os testes; uma função nova entra no módulo
do seu tema; dados de equipas nunca entram no código — só do aparelho ou da
Drive ao sincronizar.

## Offline e versões

O service worker guarda todos os ficheiros na mesma cache versionada
(`muse-andebol-v5.1.0`). HTML, JS e CSS são rede-primeiro com cache como
recurso: com rede chega sempre o conjunto novo completo; sem rede abre o
conjunto guardado. Ao publicar, subir a versão no rodapé, em `APP_VERSION`
e na cache do service worker, e correr `node teste-app.js` e
`node teste-drive.js` (carregam os módulos pela ordem do `index.html`).

## v5.1.0 — gates de segurança

Módulos acima de 30 KB partidos sem mudar ordem nem comportamento (scripts
clássicos, globais partilhados; encapsulamento total fica para depois do jogo
de sábado, com interface explícita e testes por módulo). Modo registo rápido
configurável por defeito nas Definições. Posses estimadas por segmentos com
duração média de ataque, sem toques novos. Integridade/checksum antes de
gravar na Drive. Recolha FAP: ver `docs/recolha-fap-automatica.md`.

## v5.2.0
Interface explícita `window.HandballModules` no arranque. Encapsulamento total
com globais mutáveis partilhados (store/game) não foi forçado antes de sábado:
seria reescrever o arranque sem prova no aparelho. Segundo registador por
exportação/importação do mesmo jogo com fusão de eventos sem duplicar.

## v5.2.1 — apagar jogos vazios na lista

Na aba Jogos, jogos com 0 eventos têm botão **Apagar jogo vazio** com dupla
confirmação e tombstone (`deletedGames`), para não voltarem na sincronização.
Jogos com eventos não têm esse botão; jogo TESTE com eventos mantém o caminho
próprio **Apagar jogo teste**, também com dupla confirmação e tombstone.
Início separa **jogos reais** de **vazios por terminar** e avisa para não
sincronizar cascas vazias antes de as apagar; a primeira sincronização de um
aparelho sem jogos reais e só com cascas fica bloqueada até serem apagadas.

## v5.7.0 — etapa 4

Posses ligadas derivadas sem toques novos, confronto das duas equipas, desfechos, denominadores e cobertura/confiança. Módulo de posses encapsulado; encapsulamento total dos módulos antigos continua parcial por segurança. Ver `docs/etapa4-posses-encapsulamento.md`.

## v5.8.0 — fase 1 arquitectura por camadas
Contratos de dados versionados (`00-contratos-dados.js`, interface congelada
`HandballContracts`): jogo/evento/atleta/treino com schemaVersion, origem e
confiança, validação e migração aditiva não destrutiva, schema futuro
preservado. IndexedDB v2 por entidades com índices época/escalão/equipa/
jogo/CIPA; loja kv antiga e localStorage ficam como rollback/compatibilidade.
Ver `docs/arquitetura-camadas.md` para as fases seguintes.

## v5.9.0 — fase 2 ES modules no núcleo

Entrada única `<script type="module" src="js/main.mjs">`. Núcleo isolado em
ES modules com imports/exports explícitos: `00-contratos-dados.mjs`,
`01-utils-xg.mjs` (inclui `xgOf` puro) e `12-etapa4-posses.mjs` (importa
`escHtml`/`xgOf` de utilidades). `main.mjs` importa o núcleo primeiro e só
depois carrega sequencialmente os módulos clássicos restantes na ordem
exacta anterior; globais de compatibilidade existem apenas para esses
clássicos ainda não convertidos. Relatórios/FAP e treino/voz não ficaram
lazy nesta fase: funções deles são chamadas no arranque, perfis e registo
ao vivo (voz), por isso carregar tarde arriscava partir render/boot.
Service worker guarda `.mjs` e clássicos na mesma cache versionada;
HTML/JS/MJS/CSS rede-primeiro com cache offline. Testes: `teste-core.mjs`
prova exports reais em Node; `teste-app.js`/`teste-drive.js` inline o núcleo
transformado porque JSDOM não executa ES modules.

## v6.0.0 — fase 2 completa: todos ES modules

Todos os scripts clássicos foram convertidos, módulo a módulo: consulta/
jogos/equipas/perfis, Drive/sincronização, relatórios/FAP/scouting,
treino, voz e registo ao vivo (por último). Não resta nenhum `.js`
clássico em `app/js/`; são 19 ficheiros `.mjs`.

- `contexto.mjs` é a interface explícita partilhada: `ctx` guarda o estado
  mutável (store, game, driveConfig, …), `registerModule(nome, api)`
  regista os exports de cada módulo em `ctx.modules` (diagnóstico
  `HandballModules`) e `callModule(nome, …)` resolve dependências entre
  módulos pelo registo. Cada módulo declara as dependências no topo,
  importa o núcleo (`00-contratos-dados.mjs`, `01-utils-xg.mjs`,
  `12-etapa4-posses.mjs`) com imports explícitos e exporta a sua API.
  Sem globais partilhados entre módulos.
- Ponte global mínima e documentada, só em `main.mjs`, para os `onclick`
  inline do HTML gerado: `abrirJogo`, `abrirPerfilJogadora`,
  `abrirPerfilEquipa`, `fecharPerfil`, `filterValues` e o diagnóstico
  `HandballModules`. Nada mais é exposto em `window`.
- Lazy: `05-relatorios-fap.mjs` (relatórios/FAP/scouting) e
  `11-etapa3-treino.mjs` (treino) só executam quando abertos
  (Equipas/Relatórios/Treino, relatório ou perfil), via `ensureLazy` em
  `contexto.mjs`. Voz (`11b-etapa3-voz.mjs`) fica eager porque o registo
  ao vivo a usa. Limite frio: o service worker pré-guarda os ficheiros
  lazy na cache versionada para offline — a execução é lazy, o download
  na instalação do service worker não é.
- Comportamento, dados, sincronização, navegação, bloqueio ao vivo,
  mapas das duas equipas, posses, treino, voz e vídeo pós-jogo
  preservados. App publicada continua vazia de dados de equipas.
- Testes: `teste-core.mjs` 18/18 (inclui carregamento lazy real em Node,
  ponte mínima exacta e ausência de clássicos), `teste-app.js` 76/76,
  `teste-drive.js` 31/31, 0 falhas. JSDOM não executa ES modules, por
  isso `teste-harness.js` inline os módulos em IIFE espelhando o âmbito
  de módulo. Publicação verificada não é prova no aparelho do André.

## v6.1.0 — fase 3 Drive fragmentada

`13-fragmentos-drive.mjs` — módulo puro `HandballFragments` (sem DOM/rede):
buildFragments/buildManifest/validateManifest/diffFragments/
assembleFragments/pendingEntries, checksums SHA-256. Eager em `main.mjs`
(a sincronização em `09b` importa-o directamente), registado em
`ctx.modules`, na cache do service worker. Escrita fragmentada opt-in
desligada por defeito; central continua espelho. Testes:
`teste-fragmentos.js` (integração simulada) + fragmentos no
`teste-core.mjs`. Ver `docs/arquitetura-camadas.md` fase 3.

## v6.2.0 — fase 3 ligada por defeito

Sem módulos novos. `07-export-drive-config.mjs` migra aparelhos sem
`fragmentedExplicit` para `fragmented=true` (o false por defeito da
v6.1.0 não era escolha); a checkbox em `09b-drive-merge-sync.mjs` marca
`fragmentedExplicit=true`, e essa preferência explícita nunca é apagada
por actualizações. `09-drive.mjs` mostra o estado e o aviso para
actualizar/sincronizar todos os aparelhos sem misturar ligada/desligada.
Espelho central mantido. Testes fragmentos 25/25, incluindo segunda sync
sem alterações com 0 fragmentos.

## v8.16.0 — identidade equipa/atleta e relatórios

Nome exacto da federação não é obrigatório. `18-posicoes-zerozero.mjs`
passa a ser também o núcleo de identidade: CIPA primeiro; depois
época/escalão, equipa normalizada (acentos, maiúsculas, siglas e
abreviaturas) e número+nome da atleta. Correspondência ambígua fica em
revisão e não é inventada. Relatórios de jogo/adversário/scouting/
semana/foco, plantéis, logos e histórico FAP usam a mesma identidade,
mantendo Dados obtidos separados de Dados FAP. Posição manual manda;
sem manual, posição FAP se existir, senão sugestão zerozero com origem
visível, só preenchendo vazio. Atleta criada sem CIPA pode receber
posição por equipa+número+nome únicos no mesmo escalão.

### v8.16.1 — auditoria de relatórios fechada
- Época explícita nos relatórios (selector de época, defeito época mais recente); adversário/scouting/foco já não somam épocas.
- Jogadoras de adversário/scouting agregadas por jogo e lado: a mesma atleta nos dois lados não soma os dois lados; variantes do nome da equipa fundem-se.
- Selecção sincronizada jogo→época/escalão/adversário; perfil de atleta/equipa/jogo abre relatórios com o contexto certo (equipa, escalão, época).
- Perdas nas barras e no foco = perdas + roubos sofridos, igual às tabelas; copiar com falha avisa e selecciona o texto; golos FAP desconhecidos não aparecem como zero.

### v8.17.0 — relatórios premium, fotos e posições

- Ficha de jogo, adversário, scouting, semana visual e foco de treino com
  cabeçalho visual, logos das equipas em caixa fixa, KPI, barras de
  confronto e cartões de jogadora; tabelas largas retiradas dos relatórios
  visuais.
- Avatar fixo 64x64 com foto FPA resolvida por CIPA a partir da atleta local
  ou do plantel FAP sincronizado, número sobreposto e fallback de iniciais
  quando não há foto ou a imagem falha. Sénior respeita a definição de
  fotos; Sub18 continua desligado por defeito e só mostra foto se André
  ligar em Definições.
- Plantel FAP completo nos relatórios, com posição em chip e origem
  visível: manual manda, FAP se existir, zerozero só preenche vazio;
  posição genérica sem lado fica sugestão e não inventa lado.
- Impressão/PDF A4 com cores preservadas e cartões sem partir entre
  páginas. Dados obtidos e Dados FAP continuam separados.

### v8.18.0 — Etapa 1 visual: sistema único

- Tokens únicos de cor, superfície, texto, estados, espaçamento, raios,
  sombras e tipografia, com claro/escuro coerentes em iPad e telemóvel.
- Botões, cartões, navegação, formulários, chips, tabelas, alertas,
  perfis, posses e relatórios usam a mesma linguagem; foco visível,
  toque mínimo de 44px e protecção contra scroll horizontal.
- Só apresentação: sem alterar lógica, dados, sincronização nem a ordem
  ou os alvos dos botões de registo ao vivo. Etapa 2 aguarda confirmação
  no aparelho de André.

### v8.19.0 — Etapa 2 visual: hierarquia por ecrã

Cada ecrã de consulta abre com pergunta principal e número grande
(Hoje, Jogos, Equipas, Atletas, Mais, Treino, Relatórios e Definições);
detalhe do jogo abre com resultado grande e metadados em chips.
Texto explicativo secundário e tabelas completas restantes ficam
recolhidos em detalhes tocáveis. Só apresentação: lógica, dados,
sincronização e ordem/alvos dos botões ao vivo intactos.

### v8.20.0 — Etapa 3 visual: Hoje e Jogos premium

Hoje passa a painel do treinador: último jogo em confronto com logos
fixos das duas equipas (iniciais sem logo, nunca imagem partida),
resultado grande, xG total com n, forma recente V/E/D do mesmo
escalão/equipa e estado Drive; tiles configuráveis ganham hierarquia
e acento por tipo. Jogos passa a grelha de cartões com meta em chips,
estado visível (Terminado/Por terminar/TESTE/Vazio), logos fixos,
resultado grande com vencedor destacado, xG total com n e barras de
remates/xG. Só apresentação: lógica, dados, sincronização e ordem ou
alvos dos botões ao vivo intactos. Etapa 4 aguarda confirmação no
aparelho de André.

### v8.21.1 — Entrega de actualização fiável

- Verificação do service worker ao retomar a app (visível/pageshow/focus/online), URL canónico `sw.js` com `updateViaCache:"none"`, install tolerante a falhas parciais durante a propagação do Pages, cache de fotos preservada e botão Actualizar com navegação cache-busting no mesmo caminho, sem tocar localStorage/IndexedDB. Sem Etapa 5.

### v8.21.0 — Etapa 4 visual: Ao vivo polido

Só polimento visual do Ao vivo: marcador, relógio e parte mais
legíveis; contraste reforçado em claro/escuro; estados seleccionados
de equipa, jogadora, resultado pendente, situação/sistema e filtros
inequívocos; mapa de remate com zonas e etiquetas de maior contraste.
Sem mudar botões, ordem, tamanhos/alvos, lógica, dados ou
sincronização. Teste renderizado de jogo TESTE completo guarda a ordem
do cabeçalho, resultados, especiais e das 14 zonas. Etapa 5 aguarda
confirmação no aparelho de André.


### v8.22.0 — Etapa 5 visual: relatórios e fichas premium

Relatórios, perfil de atleta, ficha de equipa e jogo terminado partilham
largura, ritmo, grelha de cartões e caixas fixas de foto/logo. PDF A4
em retrato com grelha de duas colunas, KPI em quatro, cabeçalhos sem
órfãos, cartões inteiros, tabelas ajustadas à folha e controlos de ecrã
fora da impressão. Só apresentação: lógica, dados, sincronização e
botões/ordem do Ao vivo intactos. Etapa 6 aguarda confirmação de André
no aparelho.

## Prioridade 6 da auditoria (v8.65.0)

Bundle lazy `posjogo` reúne os módulos 24–27 e 31 (YouTube) e só é importado ao abrir a
aba Vídeo de um jogo terminado. O módulo 22 permanece no núcleo porque
store, sincronização e apagamentos precisam de normalizar/limpar os
metadados pós-jogo sem carregar cortes/timestamps; análise/POCs arquivados fora do acesso.

## v8.83.0 — onboarding único e posições manual/FAP

Primeiro acesso sem pontos manuais 1–6: **Ligar e sincronizar** reutiliza
credenciais já guardadas (recolhidas e mascaradas), liga a conta, procura
só leitura a pasta `handballmuse` existente autorizada, inspecciona jogos/
eventos/revisão e sincroniza. Confirmação automática só sem bloqueios nem
confirmações fortes; risco pára com resumo e botão explícito de confirmação;
falha de pasta mostra **Escolher pasta manualmente** e continua o mesmo fluxo.
Nunca cria pasta paralela. Definições mantêm ferramentas avançadas de
recuperação sem numeração.

A obtenção e os dados sincronizados da fonte externa de posições foram
removidos. `18-identidade-posicoes.mjs` trata identidade e posição apenas
manual/FAP: manual manda (incluindo vazio manual), FAP conhecida só preenche
vazio e posição genérica sem lado não inventa lado. Migração, restore,
merge, fragmentos e espelho central apagam/ignoram o bloco legado e não o
voltam a gravar; fragmentos/backups antigos continuam legíveis, sem apagar
fisicamente cópias antigas da Drive.

## Arquitectura etapa A — mutações internas centrais

Eventos, plantéis, campo/GR/substituições, minutos e períodos Plus/Minus
mudam por acções nomeadas do estado central (`domain/event-*`,
`domain/roster-replaced`, `domain/court-changed`,
`domain/minutes-ticked`, `domain/lineup-stints-changed`).
`ctx.mutateGame` executa a mutação no objecto vivo, valida contratos em
tempo real (evento, plantel, campo e minutos) e, em erro, repõe o
snapshot no mesmo objecto sem despachar a acção. Avisos não bloqueiam o
registo ao vivo. O histórico central guarda só tipo/sequência e
metadados da última mutação, nunca payloads.

## Arquitectura bloco E — fornecedores e tipos

Fora de `00e-adaptadores.mjs` a app usa portas neutras:
`CloudFilesAdapter`, `OfficialDataAdapter`, `HostedVideoAdapter` e
`AiHelperAdapter` (`HandballAdapters.cloud/official/hostedVideo/ai`).
Funções/constantes exportadas já não levam nome de fornecedor; globais
Google/Picker, MIME de pasta, formato de Client ID, origem/comandos do
player de vídeo, modelo depreciado e padrões de credencial IA vivem no
adaptador. Texto visível (Drive, FAP, YouTube, Nvidia), IDs DOM e chaves
guardadas/sincronizadas mantêm-se para não mudar comportamento nem dados.

A recolha oficial continua externa à app por desenho: entra como bloco
sincronizado e a fronteira é `OfficialDataAdapter.validateCollection`
(forma, escalões sénior/Sub18, contagens e época), com
`score/calendarCount/collectionSeason/isComplete/isRefPlaceholder`
delegados pelos módulos de sync/leitura. A app não recolhe, não inventa
e não mistura Dados obtidos com Dados FAP.

Tipos JSDoc são verificados sem build: `npm run tipos`
(`scripts/tipos.mjs` + `tsconfig.json`, `tsc --noEmit`, TypeScript só
devDependency). Desde o bloco F cobre a app inteira — todos os módulos
de `app/js`, ecrãs/DOM incluídos, mais `app/sw.js` — numa cópia sombra
temporária com o `?v=<versão>` removido dos especificadores (o tsc não
resolve imports versionados; os ficheiros servidos não mudam).
`tipos/globais.d.ts` declara só plataforma que a lib DOM não cobre
(Safari, service worker, erros enriquecidos, propriedades dos controlos
consultados por id/selector). O runner de qualidade inclui
`tipos-jsdoc` no rápido e no completo; CI corre a mesma qualidade
completa depois de `npm install`. Não há ficheiros gerados nem runtime
novo na app.

## Arquitectura bloco F — tipos toda a app e cartões variantes

`hm-card` é o componente comum estrutural de todos os cartões: as
variantes nomeadas (`videoCard`, `rosterCard`, `perfilCard`, `dashCard`,
`gameCard`, `rel*Card`, `tc*Card`, `pmDecisionCard`, `live*Card`, …)
nascem `hm-card <variante>` nos templates e a variante só dá
layout/superfície própria; a superfície comum vive em `hm-card-pad`.
O verificador falha se um cartão variante nascer sem `hm-card`.

Template PDF premium A4 (v8.180.0): `49-pdf-premium.mjs` constrói no `beforeprint` documento próprio (capa, resumo executivo KPI/confronto, secções limpas, apêndice detalhe e apêndice FAP) a partir da vista actual — Clube, atleta, campeonato, jogo, Relatórios e Análise de vídeo. Sem dados novos nem controlos; tabelas/listas longas cortadas com nota de denominador.

Campeonato Fase/Zona, Taça Eliminatória (v8.181.0): `38-organizacao-equipas.mjs`
exporta `TACA_ELIMINATORIAS` (1.ª eliminatória, 2.ª eliminatória, 16 avos de
final, 8 avos de final, Quartos de final, Meias-finais, Final),
`normalizeCupRound`, `competitionKindFor`, `stageFieldLabel` e
`compareStageLabels`. PO23 e "Taça de Portugal" são a mesma competição;
eliminatória não tem zona nem fase genérica e opções futuras não criam jogos.
Filtros/formulários dinâmicos em Campeonatos e Taça, Clubes, Jogos,
Calendário, Hoje, Análise de vídeo, Base de dados e Relatórios/PDF; FAQ e
estrutura Drive com o mesmo modelo. Migração preserva IDs de jogos/eventos e
funde organização/participações/FAP genéricas antigas sem duplicar. Ao vivo
só muda label/contexto de etapa; registo de eventos intacto.
