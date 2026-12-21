# Etapa 7 pós-jogo — consulta no iPad (v8.55.0)

A app gera os cortes no Mac (etapa 4), o André revê (etapa 5) e exporta
(etapa 6). A etapa 7 é a consulta no pavilhão: timestamps YouTube e
sequências no iPad, sem MP4 nesse aparelho.

## Consulta

- Na aba **Vídeo** do jogo terminado, secção **8 · Consulta iPad —
  timestamps e sequências**, nos dois aparelhos.
- Player YouTube incorporado (`youtube-nocookie`) abre cada corte no
  início da janela guardada e avança sozinho no fim para o corte
  seguinte da lista. Anterior/Seguinte/Parar manuais; cada cartão também
  abre o timestamp no YouTube.
- Se o player não reportar o tempo (rede/embed bloqueado), a sequência
  não avança às cegas: usa Seguinte ou o link do timestamp. O YouTube
  continua sem dar frames/áudio à app.

## Filtros premium

Lista/categoria, atleta (principal ou contraparte), zona, situação
numérica, sistema defensivo, sete exacto/parcial (ataque ou defesa),
equipa, estado, pesquisa e **Só Minha selecção**. As opções nascem dos
cortes guardados, com contagens; zona/situação/sistema/sete sem registo
não são inventados. KPIs mostram cortes filtrados/total, duração da
sequência, xG total com `n` e cortes na Minha selecção. As chaves de
atleta/sete mostradas não levam CIPA.

## Minha selecção e listas guardadas

- **☆/★ Minha selecção** em cada cartão junta ou retira o corte.
- Guardar a Minha selecção ou os filtrados com nome cria uma lista com
  IDs, ordem e filtros. Carregar volta a pôr a lista na Minha selecção;
  Reproduzir usa a ordem guardada. Corte apagado ou rejeitado fica fora
  da sequência e é contado, nunca substituído.
- Tudo vive nos metadados `posjogo` (`selections`/`deletedSelections`),
  fusão por ID com tombstones: selecção criada no iPad chega ao Mac e
  vice-versa só por sincronização de metadados. Jogos/eventos não mudam;
  vídeo, MP4, caminho local e blob nunca sincronizam.

## Papéis e limites

- **iPad Ao vivo:** consulta, filtra, reproduz sequências YouTube e cria
  selecções. Sem botões MP4 nesta consulta; o ficheiro fica no Mac.
- **Mac Pós-jogo:** a mesma consulta para conferir listas sincronizadas;
  gerar/rever/exportar continua a ser só no Mac.
- YouTube não listado não é segredo: quem recebe o link pode
  reencaminhá-lo. Precisão do timestamp continua a depender dos
  offsets/calibração e do registo ao vivo.
