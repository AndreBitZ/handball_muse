# Etapa 4 pós-jogo — cortes automáticos propostos (v8.52.0)

Sem revisão, confirmação, correcção manual, listas de treino ou
exportação ainda. Esta etapa gera os cortes primeiro, como o André
definiu; ele só revê e identifica manualmente depois, na etapa seguinte.

## Papéis

- **Mac Principal:** na aba **Vídeo** do jogo terminado, depois de ligar
  YouTube não listado/MP4 local, offsets/calibração e margens, toca
  **Gerar cortes automáticos**. Só o Mac gera e grava metadados.
- **iPad Ao vivo:** consulta os cortes sincronizados e abre cada um no
  timestamp YouTube. Não gera nem altera cortes.

## O que nasce dos eventos

Um corte pode pertencer a várias listas sem duplicar o registo:

- **Posses / Ataques / Defesas:** uma posse derivada por ataque, com
  equipa que ataca e equipa que defende. Início real da posse não foi
  registado; a janela nasce do primeiro evento conhecido e das margens.
- **Golos, Perdas, Contra-ataques:** corte do evento.
- **Roubos / Blocos:** um só corte canónico do par, com quem fez e quem
  sofreu identificados quando o registo os tem.
- **Defesas:** posses defensivas, roubos/blocos e remates defendidos
  pela GR.
- **7m:** sequência única 7m ganho + exclusão eventual + remate de 7m.
- **Exclusões:** dentro da sequência 7m ou corte próprio quando isoladas.
- **Situações:** posses/sequências fora de Igualdade
  (Superioridade, Inferioridade ou 7x6).

Cada corte guarda estado **proposto**, categorias, eventos ligados,
posse, parte, tempos de jogo, janela de vídeo, margens usadas, equipa,
equipa defensora, atleta e contraparte quando registadas, resultado,
desfecho, tipo, zona, zona da baliza, situação numérica, sistema
defensivo, xG total com `n` de remates, sete atacante e sete defensivo
quando há histórico `lineupStints`, cobertura do sete e confiança.
Sem atleta, situação ou sete registados, fica por identificar/sem
cobertura; nada é inventado. CIPA serve de chave interna e não aparece
no ecrã.

## Tempos e sincronização

- Janela = offset da parte (manual ou calibrado na etapa 3) + tempo do
  evento, com margem antes/depois por tipo. Posse usa primeiro e último
  evento conhecidos; sequência 7m usa ganho até ao remate.
- Eventos sem tempo e anulados ficam fora e são contados no aviso.
  Tempo por bloco de Sheets gera confiança baixa.
- IDs determinísticos por posse/evento/sequência. Regenerar actualiza
  propostos, remove propostos automáticos que deixaram de nascer dos
  eventos, não ressuscita apagados e não pisa confirmado/rejeitado
  futuro. Regenerar sem mudanças não altera timestamps internos.
- Tudo vive no fragmento `posjogo`. O Mac continua a devolver só
  metadados pós-jogo; jogos/eventos não mudam ao gerar cortes. Vídeo e
  MP4 nunca vão para a Drive.
- Se eventos, offsets, calibração ou margens mudarem depois da geração,
  a aba avisa que os cortes guardados estão desactualizados e pede
  regeneração no Mac.

## Limites honestos

- Precisão temporal depende do registo ao vivo, offsets e calibração;
  sem pontos conhecidos, vale só o offset manual.
- Posse derivada não prova início real nem recuperação da bola;
  ressalto desconhecido baixa a confiança.
- Sete exacto só com histórico de sete em campo; jogos antigos sem
  esse histórico ficam sem cobertura.
- YouTube abre no início da janela; não pára automaticamente no fim nem
  fornece frames/áudio. MP4 local no Mac salta para o início do corte.
- Ainda não há confirmar/corrigir/rejeitar, identificação manual,
  selecções de treino, exportação de clips nem análise visual.

## Prioridade 5 da auditoria (v8.63.0)

- IDs de corte estáveis e independentes do índice: com ID de evento usa-se
  esse ID; sem ID usa-se fingerprint do conteúdo do evento, com desempate
  só entre eventos idênticos. Posse ancora no evento de desfecho.
- Cada corte guarda `sourceKey`, `sourceEventKeys`, snapshot automático,
  categorias de margem por lado e calibração da parte.
- Confiança inclui calibração: sem pontos nunca é alta, 1 ponto não mede
  erro, erro máximo grande ou offset diferente da calibração baixa a
  confiança, sempre com motivos visíveis.
- Revisto obsoleto (evento, offset, calibração ou margem mudou) e órfão
  (evento apagado ou corte já não nasce dos eventos) ficam visíveis com
  motivo, contagens e filtros próprios; regenerar nunca os apaga nem pisa
  e casa revistos legados por eventos sem duplicar.
