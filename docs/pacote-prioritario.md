# Pacote prioritário (v8.12.0)

- **Reconciliação oficial** (página do jogo > FAP): compara registo da app
  com o boletim FAP já sincronizado na base, só no escalão exacto
  (sénior/Sub18 nunca misturados): golos por equipa e jogadora (CIPA
  primeiro), exclusões e desqualificações. O boletim recolhido não traz
  7m oficiais nem tempos oficiais dos golos; a app mostra os valores da
  app e diz que não vêm no boletim, sem inventar. Se esses campos
  entrarem na base no futuro, passam a ser comparados.
- **Correcção assistida com auditoria**: falta oficial adiciona evento
  de correcção sem tempo/parte/tipo/zona inventados; excesso anula o
  resultado escolhido preservando o original. Decisões ficam em
  `reconciliacao.decisoes`, com fotografia do marcador original, e cada
  decisão pode ser desfeita. Nada é apagado.
- **Modo uma jogadora** (Ao vivo): fixa uma jogadora de qualquer das
  equipas; equipa/jogadora não trocam sozinhas após evento e o painel
  mostra eventos/golos/remates/xG total/perdas/exclusões/blocos/roubos.
  Desligar volta ao registo normal sem perder o jogo.
- **Dashboard Hoje**: tiles escolhidos e ordenados pelo utilizador
  (base, atletas, último jogo, sincronização, forma, ataque/defesa,
  FAP, reconciliação, treino, alvos), persistidos no aparelho e
  sincronizados na Drive (central e fragmento meta).
- **Avaliação defensiva pós-jogo** (página do jogo > Eventos, fora do
  registo ao vivo): ajuda/recuo/duelo/bloco graduados -2..+2 por evento
  e defensora das duas equipas, nota sem acentos, ligação ao clip,
  resumo médio por jogadora/equipa. Apagar avaliação não toca no evento.
- **Vídeo**: offset por parte (segundo do início da 1.ª e da 2.ª parte;
  o intervalo não desloca clips), playlists contínuas por tema no MP4
  local com anterior/seguinte/parar, YouTube mantém timestamp por clip.
  Vídeo nunca vai para a Drive. Eventos de correcção sem tempo ficam
  fora de blocos temporais, posses e clips.
