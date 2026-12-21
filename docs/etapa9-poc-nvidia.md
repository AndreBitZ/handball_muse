# Etapa 9 — POC Nvidia opcional (frames seleccionados)

Pós-jogo no Mac M3 Pro, por cima das etapas 3–8. O núcleo continua a
funcionar sem API: cortes por eventos, revisão, exportação, consulta
iPad e análise local MP4 não precisam de chave nem de rede.

## Desenho

- Cartão **10 · POC Nvidia opcional** na vista de vídeo do jogo
  terminado. No iPad (Ao vivo) só se vê resumo/sugestões sincronizadas;
  correr o POC e aplicar sugestões é só no Mac (Pós-jogo).
- Chave Nvidia guardada em Mais → Definições → Google Drive, campo
  mascarado, **só neste Mac**: nunca sincroniza, nunca entra em
  fragmentos Drive, espelho, backups ou exports (barreira de
  credenciais da etapa 1) e nunca é pedida na conversa.
- Consentimento explícito **por execução**: checkbox de consentimento
  + confirmação final com contagens exactas (frames, KB, cortes,
  modelo) depois de extrair os frames e antes de qualquer envio.
  Cancelar aí significa zero frames fora do Mac.
- Frames: JPEG de 640 px extraídos do MP4 local, 4 por corte (antes
  do início, início, evento, fim), sem nomes de atletas/equipas, sem
  CIPA, sem vídeo inteiro. Limites duros: 12 cortes, 48 frames,
  350 KB/frame, 8 MB e 60 s por pedido.
- Pedido OpenAI-compatível para
  `https://integrate.api.nvidia.com/v1/chat/completions`
  (único destino novo na CSP), modelo de visão configurável
  (predefinição `meta/llama-3.2-11b-vision-instruct`). A resposta tem
  de ser JSON com janela dentro do raio de procura; fora disso ou sem
  JSON, o corte fica como está — nunca janela inventada.
- Erros: 401/403 (chave), 429 (limite) e 404 (modelo) param a
  execução sem repetir; rede/CORS/timeout e 5xx ficam registados e o
  núcleo local continua. Cancelamento pára entre pedidos.
- Sugestões com a mesma regra da etapa 8: confirmados são medição,
  propostos só mudam com **Aplicar sugestão Nvidia** explícito
  (confirma o corte) ou **Ignorar**. Nada aplica sozinho.

## Comparação obrigatória com o método local

Cada execução guarda e mostra, contra os mesmos cortes confirmados:

- **Precisão:** erro médio total, dentro de ±1 s, correcções evitadas
  e regressões — Nvidia e análise local lado a lado, com veredicto
  frio (ganho ≥1 s sem mais regressões = promissor nesta amostra;
  diferença pequena ou pior = não compensa enviar frames).
- **Tempo:** segundos de processamento Nvidia vs local.
- **Custo:** pedidos, frames, KB e tokens sempre; € só se o
  utilizador definir preço por milhão de tokens — sem preço, nenhum
  valor em euros é inventado. A conta/limites são os do utilizador.
- **Privacidade:** local envia 0 frames; Nvidia recebe frames com
  atletas visíveis. Em escalões jovens, ponderar ainda mais antes de
  consentir.

Metadados sincronizados (`nvidiaPoc` no fragmento posjogo): definições
(modelo, limite de cortes, preço opcional), execuções e sugestões.
Chave, frames e MP4 nunca sincronizam.

## Limites honestos

- Precisão real por provar: precisa do vídeo completo do André com
  cortes confirmados; testes usam mock da API, sem chave real.
- CORS do endpoint a partir do browser só se prova no Mac real; se
  bloquear, o erro aparece como rede/CORS e o núcleo local fica.
- Modelo predefinido pode não estar activo na conta; o nome é
  editável e 404 pára com mensagem clara.
- Só fica por rotina se ganhar claramente ao local em precisão,
  tempo, custo e privacidade, medido em cortes confirmados.
