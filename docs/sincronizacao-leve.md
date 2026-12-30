# Sincronização leve — estado e gates (v5.1.0)

Estado: base central única continua a ser reescrita inteira, bloco FAP incluído.
Separação do bloco FAP **não implementada**: sem prova em aparelho novo real +
sync interrompido + restore antigo, separar arrisca apagar FAP remoto. Não
publicar esse risco antes de jogo.

Implementado na fase segura:
- Integridade antes de gravar: payload validado (schema, jogos/eventos, IDs
  únicos) e checksum SHA-256 verificado antes do upload; base lida da Drive
  com checksum é verificada antes do merge. Bases antigas sem checksum
  continuam legíveis. Falha de integridade pára a sincronização sem sobrescrever.
- Merge preserva FAP remoto quando o aparelho local não tem FAP (testado).
- Backup datado antes de sobrescrever e snapshot local pré-migração mantêm-se.

Desenho futuro em duas fases:
1. Ficheiro FAP separado na Drive, só leitura para a app, versão própria;
   app lê os dois e escreve os dois, merge nunca apaga FAP ausente localmente.
2. Base de jogos sem `fap.escaloes`.
Testes obrigatórios antes da fase 2: aparelho novo vazio, aparelho antigo com
FAP, sync interrompido a meio, restore de backup antigo, checksum adulterado.

## v5.2.0 — separação FAP com gates
FAP completo grava primeiro em `handball_muse_fap.json`; só depois a base
central omite `fap.escaloes` e guarda referência. Leitura de referência sem
ficheiro pára sem sobrescrever se o aparelho não tiver FAP completo. Merge
prefere sempre FAP com escaloes (remoto ou local), restore antigo inline
continua legível. Interrupção antes da base central deixa base antiga intacta;
depois da base central, o ficheiro FAP já existe. Testado em simulação.

## v6.1.0 — fase 3: Drive fragmentada/delta (opt-in, espelho central)

Escrita fragmentada desligada por defeito (opção nas Definições Drive).
Ligada: fragmentos alterados primeiro (ficheiros imutáveis por checksum
SHA-256: atletas/FAP/treinos/meta-tombstones-prefs + um por jogo na pasta
País/Época/Clube/Equipa/Competição/Fase-zona/Jogos), manifesto pequeno por último,
base central completa a seguir como espelho/rollback. Nunca apaga Drive.

Leitura só aceita manifesto válido com todos os checksums a bater e
revisão ≥ central; falha cai para a base central antiga; manifesto
inválido sem central recusa sem sobrescrever. Interrupção antes do
manifesto deixa o manifesto antigo válido (fragmentos novos ficam órfãos
e são reutilizados na retoma). Falha de escrita fragmentada persiste a
fila em `driveConfig.pendingFragments`, mostra-a nas Definições e não
bloqueia a central. Aparelho novo monta a base do manifesto sem
descarregar a central; restore de base antiga continua.

Gates simulados (`teste-fragmentos.js`, 20/20): desligada por defeito,
ordem de escrita, delta só alterado, checksum adulterado com fallback +
reparação, interrompido antes do manifesto, aparelho novo via manifesto,
restore antigo, tombstones, cascas vazias bloqueiam primeira sync.
Falta a prova no aparelho real antes de confiar e antes de pensar em
retirar o espelho central. Ver `docs/arquitetura-camadas.md` (fase 3).

## v6.2.0 — fase 3 activa por defeito (espelho central mantido)

Por ordem do André (17 Dez 2026), a escrita fragmentada passa a ligada por
defeito em aparelhos novos e existentes sem escolha explícita registada.
O `fragmented=false` que a v6.1.0 gravava por defeito não era escolha do
utilizador e migra para ligada. Só mexer na checkbox em Definições Drive
marca `fragmentedExplicit=true`; a partir daí ligar/desligar é preferência
explícita desse aparelho e actualizações nunca a apagam.

A base central completa continua gravada depois do manifesto como
espelho/rollback nesta activação, por isso ainda não há poupança de
sincronização. A UI avisa para actualizar e sincronizar todos os aparelhos
e não misturar fragmentada ligada e desligada.

Gates simulados (`teste-fragmentos.js`, 25/25): ligada por defeito,
segunda sincronização sem alterações com **0 fragmentos gravados** (prova
delta), desligar explícito preservado ao reabrir, ordem de escrita, delta
só alterado, checksum adulterado com fallback + reparação, interrompido
antes do manifesto, aparelho novo via manifesto, restore antigo,
tombstones e cascas vazias a bloquear a primeira sync. Prova no aparelho
real continua necessária: sincronizar duas vezes e confirmar
"0 fragmento(s) gravado(s)" na segunda.

## Etapa 4 (v8.7.0) — Drive leve a sério

- Fragmentos lidos em paralelo com limite 4 e cache local por checksum
  (~1,5 MB, despejo dos mais antigos); checksum continua verificado na
  montagem e cache adulterada é despejada. Existência verificada em
  paralelo (limite 4), uploads com limite 3, pastas criadas em série.
- FAP separado só reescrito quando o checksum do conteúdo muda
  (`hmFapChecksum` nos metadados + `checksum` no documento e na
  referência da base central); leitura verifica o checksum declarado.
- Backups: retenção de 14 mais recentes + 1 por mês nos últimos
  12 meses; excedente vai para o lixo recuperável da Drive, nunca
  delete permanente, nunca o único backup, só ficheiros com o padrão
  `handball_muse_base_dados_AAAA-MM-DD_HHMM_revN.json`.
- Cascas vazias não activas ficam só no aparelho, fora da base
  central, do manifesto e dos derivados. Jogo activo vazio e jogo
  terminado vazio sincronizam.
- Concorrência: revisões relidas dos metadados antes de gravar FAP,
  fragmentos/manifesto e central. Se outro aparelho gravou revisão
  nova entretanto, a tentativa aborta com mensagem clara e nada é
  gravado; sincronizar outra vez funde. A Drive não tem
  compare-and-swap, por isso a janela final é pequena mas não zero.
- Merge sem regressões detectáveis: FAP mais rico/recente vence
  (empate fica local), atletas unem inscrições e preenchem lacunas,
  preferências com `prefsUpdatedAt` vencem por recência e sem
  carimbo remoto nunca regredem a escolha local.
- Espelho central mantido até delta real provado no aparelho.
  Fragmentos órfãos não são apagados em massa.

## v8.27.0 — 8 medidas de velocidade (ordem do André, 18 Dez 2026)

1. Delta só do que mudou: fragmentos por jogo/meta/atletas/FAP/treinos;
   sem delta, manifesto e espelho não são reescritos e a revisão fica.
2. Espelho central só diário/manual/recuperação (fragmentada falhou ou
   desligada); flag reversível em Definições volta ao espelho em cada sync.
   Botão "Gravar espelho central agora" força espelho + backup.
3. FAP lazy: entrada FAP do manifesto reutilizada sem descarregar o bloco
   completo; calendário compacto local serve o Hoje e o bloco entra em
   segundo plano depois da sincronização.
4. Drive em lote/paralelo limitado: metadados central+manifesto+FAP num
   pedido, IDs de ficheiros/pastas reutilizados, pastas deduplicadas por
   prefixo, uploads de fragmentos com limite 3, leituras com limite 4.
5. Derivados (`jogo.json`, `eventos.csv`, índice adversário) em fila
   persistida em segundo plano, fora do tempo crítico da sincronização.
6. Backup completo diário/manual/recuperação, não em cada sincronização;
   retenção 14 recentes + 1/mês em lixo recuperável mantém-se.
7. Payload mínimo compacto: JSON sem indentação e sem índices derivados
   reconstruíveis no espelho. Sem gzip binário: ficheiros continuam legíveis
   e restauráveis directamente.
8. Tempos por fase visíveis (leitura, fusão, concorrência, FAP, fragmentos,
   espelho, total) com pedidos Drive e KB enviados/recebidos, guardados em
   `driveConfig.lastSyncTimings` e mostrados nas Definições.

Rollback: desmarcar "Espelho central só diário/manual" repõe o comportamento
antigo sem apagar nada; manifesto/fragmentos antigos continuam legíveis e a
base central antiga continua fallback. Prova pendente: duas sincronizações
no aparelho principal (primeira com delta, segunda 0 fragmentos sem
reescrever manifesto/espelho) antes do jogo de sábado.

## v8.144.0 — sincronizacao inteligente por ascendencia

Cada revisao publicada leva ID unico, pai(s), ascendentes, aparelho/papel,
checksum de conteudo e contagens no manifesto e no espelho central. A relacao
aparelho/Drive e Igual, A frente, Atras, Divergente ou Conflito, decidida por
ascendencia e registos alterados desde a base comum local, nao pelo relogio.

- Aparelho descendente da Drive avanca/substitui a Drive como revisao filha.
- Drive descendente do aparelho e descarregada e substitui a copia local
  sincronizavel, preservando jogo activo/TESTE local.
- Divergencia funde por registos/tombstones; campos disjuntos fundem sozinhos.
- Mesmo registo editado dos dois lados, ou apagar contra editar, para a
  sincronizacao automatica e, na manual, pede escolha do Andre
  (Manter este aparelho / Usar Drive, ou por campo). A versao nao escolhida
  fica arquivada localmente e no backup completo anterior.
- Antes de substituir/fundir: backup completo da Drive relido, contagens,
  checksum e readback de fragmentos/manifesto/central. Segunda sincronizacao
  igual grava 0 fragmentos e nao reescreve manifesto/espelho.
- Papeis: iPad Ao vivo escreve tudo; Mac Pos-jogo so resolve/publica
  pos-jogo, Playbook, recuperacao, Coach OS, gestao e preferencias.
  Conflito fora desse ambito bloqueia no Mac e resolve-se no iPad.
- Bootstrap legado: sem base comum/ascendencia anterior, a primeira fusao
  usa o merge existente uma vez para estabelecer a revisao-pai; depois disso
  conflito do mesmo registo pede escolha. Sem base comum guardada, a
  comparacao por fragmentos pode pedir mais escolhas, sem perda silenciosa.

## v8.145.0 — descendente externo de revisao legada conhecida

Defeito rev51: migracao externa publicou filha de `legado-r50-...` e os
aparelhos, sem base comum local, trataram 1.157 eventos migrados J1-J6 e
9 jogos como conflitos, com parede de linhas no Mac. Correccao: pai/
ascendente `legado-r<revisao-conhecida>-...` prova descendencia externa.
Mac e iPad adoptam jogos/eventos/atletas/treinos/FAP/minhaEquipa da Drive e
fundem metadados locais (pos-jogo, Playbook, recuperacao, Coach OS, Gestao,
preferencias, organizacao manual) sem conflitos evento a evento; registo
presente so num lado nunca se apaga. Conflitos reais agrupam-se por jogo/
dominio no modal e nas mensagens, com resumo curto e uma escolha por grupo.

## v8.148.0 — descendente externo sem pressupor revisao local

A v8.145.0 ainda falhou no Mac (1.167 conflitos em 16 grupos, Garrett
incluido): so adoptava se a revisao conhecida fosse exactamente a do pai
legado e sem base comum. Correccao: o pai/ascendente `legado-r<N>-...` na
ascendencia remota, com N anterior a revisao remota, prova descendente
externo qualquer que seja a revisao conhecida local (44, ausente ou 50),
a cabeca local antiga ou a base comum antiga. Base anterior ao pai legado
nao prova edicao concorrente e e ignorada nesta adopcao; base do pai ou
posterior prova-a e o mesmo registo editado dos dois lados continua
conflito real agrupado. Jogos/eventos adoptam a Drive, metadados locais e
registos so locais preservam-se, tombstones nao ressuscitam, shell Garrett
republicado nao e conflito. Segunda sincronizacao igual: 0 fragmentos.

## v8.149.0 — relogio legado canonicalizado na fusao

A rev51 trazia `clockElapsed=3600` nos nove jogos Sheets terminados e
1883,215 no Sub18 Monte. `clockElapsed` e o relogio da parte (0-1800),
nunca o total: a migracao de contratos canonicaliza jogos terminados para
parte 2 / 1800 e a transaccao `store-sync-merged` migra o store fundido
antes de validar, incluindo quando o ambito do Mac repoe jogos da Drive.
Eventos, minutos e duracao total derivada de jogo terminado nao mudam.
Auditoria ao store real rev51 + local antigo: mutacao e store completos
com 0 erros, 13 jogos / 2486 eventos / 44 atletas; duplicados antigos de
plantel adversario ficam assinalados, sem correccao de identidade inventada.
