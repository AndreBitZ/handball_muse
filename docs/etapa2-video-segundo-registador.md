# Etapa 2 — vídeo e segundo registador (v5.5.0)

## Vídeo ligado a eventos
- Na página do jogo, aba **Eventos**: colar link do vídeo e desfasamento
  (segundo do vídeo quando o relógio do jogo estava a 00:00, em segundos ou mm:ss).
- A app não aloja vídeo nem traz links embutidos: guarda só `videoUrl` e
  `videoOffsetSeconds` no jogo, sincronizados na Drive com a base.

Correcção fase 5 (17 Dez 2026): o vídeo nunca fica na Drive. Fonte é
YouTube com desfasamento ou MP4 local seleccionado no aparelho/PC sem
upload nem sincronização do ficheiro (só metadados de referência em
`videoLocal`); MP4 local não viaja pela Drive para outro aparelho.
Links drive.google.com são recusados ao guardar.
- Clips filtráveis por equipa, jogadora, resultado e tipo. Cada clip abre
  5 segundos antes do evento. YouTube usa `t=segundos`, Vimeo `#t=segundos`,
  outros alojamentos recebem fragmento `#t=segundos` e podem ignorá-lo
  (nesse caso saltar manualmente para o minuto indicado no clip).

## Segundo registador
- Sem servidor próprio não há tempo real seguro: cada aparelho tem a sua
  autorização Drive (`drive.file`) e sincronizar a base inteira durante o
  jogo, com o Ao vivo bloqueado, arrisca conflitos e sobrescritas.
  Por isso **não** se finge tempo real nem se faz polling à Drive.
- Caminho seguro por ficheiro de sessão (`handball_muse_session`, com código
  HM-…): exportar sessão na página do jogo → segundo registador importa em
  **Importar JSON / sessão 2.º registador** e regista no mesmo jogo →
  no fim exporta a sessão dele → importar aqui funde eventos por identidade
  (id ou chave do evento), respeita eventos apagados e não duplica ao repetir.
