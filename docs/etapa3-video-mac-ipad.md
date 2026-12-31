# Etapa 3 pós-jogo — vídeo Mac/iPad (v8.51.0)

Sem listas automáticas, revisão ou exportação ainda. Esta etapa liga o
vídeo ao jogo terminado e deixa a sincronização temporal preparada para
os cortes automáticos da etapa seguinte.

## Papéis

- **Mac Principal:** configura YouTube, offsets, calibração, margens e
  MP4 local na aba **Vídeo** do jogo terminado.
- **iPad Ao vivo:** consulta a mesma aba em modo de leitura e abre cada
  evento no timestamp YouTube calculado. Não altera a configuração.

## YouTube não listado

- Aceita `youtube.com/watch`, `youtu.be`, Shorts, Live e Embed, com ou
  sem playlist. Guarda forma canónica, ID do vídeo e ID da playlist.
- A app não consegue verificar a privacidade no YouTube. O Mac tem de
  confirmar explicitamente que o vídeo/playlist está **não listado**;
  essa confirmação fica nos metadados. Não listado não é segredo: quem
  recebe o link pode reencaminhá-lo.
- Links Drive e outros alojamentos são recusados nesta configuração.
  Metadados antigos continuam legíveis, mas guardar de novo exige
  YouTube.

## Offsets e calibração

- Offset manual por parte: segundo do vídeo onde começa a 1.ª e a 2.ª
  parte. O intervalo não desloca os timestamps da 2.ª parte.
- Calibração por lances conhecidos: escolher evento registado e indicar
  o segundo do vídeo onde acontece. Cada ponto guarda parte, segundo do
  evento dentro da parte, segundo do vídeo e offset implícito.
- Por parte, o offset calibrado é a mediana dos pontos; a app mostra
  número de pontos, erro máximo e desvio de cada ponto. Aplicar só muda
  partes com pontos; parte sem pontos mantém o offset manual.
- Recomendação operacional: 2–3 pontos reconhecíveis por parte. Um só
  ponto define o offset, mas não mede erro.

## Margens por tipo de evento

Janela de consulta por categoria, configurável no Mac entre 0 e 60
segundos antes/depois:

- Remate / golo: 8s antes, 5s depois.
- Contra-ataque: 12s antes, 5s depois.
- 7m: 10s antes, 8s depois.
- Perda / roubo / bloco: 8s antes, 6s depois.
- Defesa / falta sofrida: 8s antes, 6s depois.
- Exclusão / time-out: 6s antes, 8s depois.
- Outro evento: 6s antes, 6s depois.

A consulta básica por evento já usa parte + offset + margem. Timeline,
playlists existentes e avaliação defensiva usam a mesma janela.

## MP4 local

- O MP4 é seleccionado apenas no Mac e fica nesse aparelho. Serve já
  para consulta local por evento e fica preparado para análise e
  exportação futuras.
- Sincroniza-se apenas a referência: nome, tamanho, duração, data de
  modificação e momento da selecção. O ficheiro, caminho local e object
  URL nunca vão para a Drive nem para os metadados.
- No iPad, a referência sincronizada diz que o MP4 existe no Mac; a
  consulta faz-se pelo YouTube.

## Metadados e sincronização

Tudo vive no fragmento `posjogo`: link/IDs YouTube, confirmação de
privacidade, offsets, pontos de calibração, margens, referência MP4 e
timestamps futuros. Guardar vídeo no Mac não altera fragmento de jogo
nem eventos. Pontos de calibração fundem por ID; edição mais recente
vence em vídeo/offsets/margens/referência MP4, sem lacunas apagarem a
outra cópia. Segunda sincronização sem alterações continua a escrever
0 fragmentos.

## Limites honestos

- Privacidade YouTube não é verificável pela app; vale a confirmação do
  André no Mac.
- YouTube incorporado/ligado não fornece frames nem áudio à app. Análise
  visual futura precisa do MP4 local e de vídeo real para POC.
- Ainda não há cortes automáticos, listas Ataques/Defesas, revisão,
  exportação de clips nem timestamps guardados por corte. Isso começa
  na etapa 4.

## Correcção v8.61.0 — prioridade 3 da auditoria (fusão por campo)

- Configuração de vídeo funde **por campo** com versões
  (`fieldVersions`): vídeo/privacidade, offset de cada parte, margem de
  cada categoria e referência MP4 têm carimbo próprio, carimbado só
  quando o campo muda (`applyPostgamePatch`, ponto único de escrita).
- Apagar link ou MP4 grava tombstone versionado e propaga: cópia antiga
  do outro aparelho não ressuscita. Remover ponto de calibração grava
  tombstone por ID (`deletedCalibrationPoints`); re-adicionar limpa-o.
- Offset zero versionado vence offset antigo. Guardar selecções/cortes
  não carimba margens/offsets: selecção nova no iPad não pisa margens
  do Mac, e campos diferentes editados em concorrência coexistem.
  Sem versão (legado) usa-se o `updatedAt` do jogo, como antes.
- Confirmação de privacidade ligada a vídeo+playlist
  (`privacyConfirmedFor`): trocar de playlist ou de vídeo invalida a
  confirmação e desmarca a caixa na UI.
- Offset em branco já não vira zero em silêncio (0 tem de ser
  explícito) e valida-se 2.ª parte depois da 1.ª ao guardar e ao
  aplicar calibração.
- Prova: teste-core bloco prioridade3 (apagar sem ressuscitar nos dois
  sentidos, offset zero, concorrência por campo/categoria, privacidade
  por playlist, validação) e teste-app (offset branco recusado,
  playlist nova desmarca privacidade).
