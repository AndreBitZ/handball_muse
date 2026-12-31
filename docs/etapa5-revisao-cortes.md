# Etapa 5 pós-jogo — revisão dos cortes no Mac (v8.53.0)

A app faz os cortes automáticos primeiro (etapa 4); a identificação e
correcção manual só acontecem depois, na revisão. Nada disto corre ao vivo
no iPad.

## Papéis

- **Mac Principal:** na aba **Vídeo** do jogo terminado, secção
  **6 · Revisão dos cortes**. É o único aparelho que confirma, corrige ou
  rejeita, e só escreve o fragmento `posjogo`.
- **iPad Ao vivo:** consulta os estados sincronizados (por rever,
  confirmado, rejeitado) e abre cada corte no timestamp YouTube. Sem
  botões de revisão, sem editor, sem lote.

## Revisão

- Filtros por estado (activos = por rever + confirmados, por rever,
  confirmados, rejeitados, todos), lista/categoria, equipa e jogadora.
  Rejeitados ficam escondidos na vista activa.
- **Confirmar em lote:** seleccionar visíveis por rever, confirmar
  seleccionados, confirmar todos os visíveis por rever, ou rejeitar
  seleccionados. O lote só toca em propostos; já revistos não são
  reescritos pelo lote.
- **Por corte:** Confirmar, Rejeitar, Voltar a por rever e **Corrigir**
  (início e fim no vídeo em mm:ss, atleta dos plantéis ou por identificar,
  tipo e tipo de corte/listas). Guardar a correcção confirma o corte.
  Corrigir o tipo não altera eventos nem estatísticas do jogo: é metadado
  do corte.
- Cada corte revisto guarda estado, `reviewedAt`, papel revisor, campos
  corrigidos e o snapshot automático original (janela, margens, atleta,
  tipo e categorias).

## Padrões de margem

- Das correcções confirmadas de início/fim, a app aprende por categoria
  de margem (remate, contra-ataque, 7m, perda, defesa, disciplina, outro):
  amostras, mediana absoluta sugerida antes/depois e mediana do ajuste
  face à janela automática. Aprende de todos os jogos e guarda em
  `marginPatterns` no fragmento `posjogo`.
- **Aplicar padrões às margens deste jogo** é explícito e idempotente:
  categorias sem amostras mantêm as margens do jogo. Depois de aplicar,
  regenerar actualiza os propostos com as novas margens.

## Regeneração e sincronização

- Regenerar nunca pisa confirmado, rejeitado ou corrigido à mão — mesmo
  que um corrigido tenha voltado a por rever — nem ressuscita apagados.
  Só propostos automáticos são actualizados/removidos.
- Estados, correcções e padrões sincronizam no fragmento `posjogo`
  (fusão por ID, vence o `updatedAt` mais recente; tombstone manda sobre
  cópia antiga). Jogos e eventos não mudam ao rever. Vídeo e MP4 nunca
  vão para a Drive.

## Limites honestos

- Padrões com poucas amostras são fracos: a app mostra sempre o número de
  amostras e nunca aplica sozinha.
- Corrigir atleta/tipo não prova identidade por imagem; é a leitura manual
  do André depois dos cortes automáticos, como combinado.
- Ainda não há listas de treino, exportação de clips, análise visual nem
  tracking: são as etapas seguintes.

## Prioridade 5 da auditoria (v8.63.0)

- Padrões de margem aprendem só o lado realmente corrigido: início alimenta
  a margem antes na categoria do primeiro evento; fim alimenta a margem
  depois na categoria do último evento. Lado sem amostras fica `null` e
  aplicar padrões nunca sobrescreve esse lado.
- Guardar correcção sem mudança num corte já confirmado não reescreve
  `reviewedAt`/`updatedAt`; reaprender padrões sem mudança preserva
  `updatedAt` por categoria e global.
- A revisão mostra obsoletos/órfãos com motivos e filtros dedicados.
