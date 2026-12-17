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
época/escalão/equipa/campeonato/Jogos), manifesto pequeno por último,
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
