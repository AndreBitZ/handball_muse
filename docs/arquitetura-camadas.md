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
   época/escalão/jogo, sincronizar só entidades alteradas desde a última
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
