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
