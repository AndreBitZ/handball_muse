# Etapa 8 pós-jogo — análise local do MP4 no Mac (v8.57.0)

> **Arquivado a 28 Dec 2026:** sem acesso na app activa; vídeo ficou só YouTube. Ver `arquivo/video-avancado-2026-12-28/README.md`. Documento mantido como histórico para retoma futura.


A app gera os cortes no Mac (etapa 4), o André revê (etapa 5), exporta
(etapa 6) e consulta no iPad (etapa 7). A etapa 8 analisa o MP4 local
no Mac M3 Pro para afinar início/fim dos cortes, sem upload e sem API.

## Como funciona

- Na aba **Vídeo** do jogo terminado, secção **9 · Análise local MP4 —
  movimento, áudio e marcador**, só com controlos no Mac em Pós-jogo.
- Pré-requisitos: MP4 seleccionado nesta sessão no passo 4 e cortes
  gerados. O YouTube não dá frames nem áudio à app; a referência
  sincronizada do MP4 não chega, porque o browser não guarda o ficheiro
  entre sessões.
- Âmbito: activos (por rever + confirmados para medir), só por rever,
  só confirmados (medição) ou todos excepto rejeitados. Amostragem de
  frames a 0,5/1/2 s apenas nas janelas dos cortes mais o raio de
  procura (4–30 s), com progresso e cancelamento. Cancelar não guarda
  sugestões parciais nem altera cortes.
- Sinais locais:
  - **Movimento/paragens:** diferença de frames 96×54 por zonas 3×3;
    paragens são corridas de movimento baixo, fronteiras são retoma e
    paragem do movimento. Movimento global uniforme (pan/zoom da
    câmara a seguir a bola) reduz a força da fronteira.
  - **Áudio/buzina candidata:** captura WebAudio **só nas janelas fundidas
    dos cortes** (nunca descodificar o MP4 inteiro, por longo que seja);
    RMS, pico, razão tonal e frequência dominante por FFT própria. Som
    forte e tonal sustentado vira buzina **candidata** — apito e gritos
    podem imitar. Cancelar pausa o vídeo e desliga a captura de imediato.
  - **Marcador opcional:** zona percentual do enquadramento definida
    pelo André; detecta alteração nessa zona. Não lê dígitos nem o
    resultado.
- Cada sugestão mostra janela actual → sugerida, deltas, confiança,
  evidência e botões para ver actual/sugestão no MP4 local.

## Aplicar é explícito

- Analisar **nunca** altera cortes. Aplicar é botão por sugestão ou
  botão de confiança alta com confirmação; só cortes por rever com
  sugestão em estado proposta podem ser aplicados. Aplicar confirma o
  corte pela revisão da etapa 5 e guarda a janela automática original.
- Ignorar marca a sugestão como ignorada e não muda o corte; nova
  análise não ressuscita ignoradas nem aplicadas.
- Sugestão **obsoleta** (janela do corte mudou depois da análise) é
  recusada ao aplicar, também no lote de confiança alta, para não apagar
  a correcção mais recente.
- **Proveniência por lado:** aplicar sugestão marca início/fim como
  `analise-local` (Nvidia idem). Esses lados nunca alimentam padrões de
  margem nem servem de referência de medição; só correcção manual
  posterior desse lado o devolve. Legado aplicado ganha proveniência na
  normalização a partir da sugestão aplicada coincidente.
- Cortes confirmados recebem avaliação de **medição**, nunca aplicação.

## Medição contra confirmados

Referência é a janela confirmada pelo André; base é a janela automática
original. A secção mostra erro médio absoluto de início/fim/total antes
e com sugestão, melhoria média, quantos ficam dentro de ±1 s,
correcções evitadas (base fora da tolerância e sugestão dentro),
regressões, melhorou/piorou. Sem confirmados analisados, a precisão
fica por provar e a app diz isso.

## Sincronização e limites

- Sincronizam-se só definições, registos de execução, sugestões e
  medição nos metadados `posjogo`. Frames, amostras de áudio, caminho
  local, blob e vídeo nunca sincronizam nem vão para a Drive. O iPad
  vê resumo/medição/sugestões sem MP4.
- Se o limite de amostras apertar, a amostragem fica mais grossa para
  todos os cortes terem cobertura (intervalo efectivo avisado), em vez
  de truncar os cortes tardios. Corte sem amostras suficientes fica por
  analisar e fora da medição, declarado na execução.
- Se o Safari não permitir captura WebAudio das janelas, a buzina fica
  por avaliar e a análise continua por movimento, com aviso.
- Precisão real só se prova com vídeo completo do André, câmara a
  seguir a bola com pan/zoom, e cortes confirmados suficientes. Os
  testes sintéticos provam detecção/medição/aplicação explícita, não
  precisão no pavilhão.
