# Produto — handball_muse

Documento orientador criado no bloco 2 dos pontos úteis de Boris Cherny.
Lê-se com `docs/DESIGN.md`, `docs/SECURITY.md`, `docs/definicoes.md` e
`docs/verificacao-ponta-a-ponta.md`. Em conflito, as definições literais do
André e a segurança dos dados ganham a este resumo.

## Para quem e para quê

O André é treinador e analista. A app serve para decidir durante o jogo e
avaliar depois, com dados melhores do que memória ou folha solta:

1. registar ao vivo no iPad, só com toque, sem perder lances;
2. ler o confronto entre as duas equipas em tempo útil, incluindo intervalo;
3. avaliar jogo, equipa e atleta depois, com limites e amostras visíveis;
4. transformar conclusões em prioridades de treino implementáveis;
5. guardar histórico longo por época, clube, equipa e competição, com escalão como atributo da equipa e atleta global por CIPA.

Não é uma app só do Lusitano. O André pode mudar de clube sem perder a base
nem misturar contextos. Sénior feminino e Sub18 feminino analisam-se sempre
em separado: filtros, acumuladas, relatórios e conclusões não juntam escalões.

## Princípios de produto

- **Confronto sempre.** Nenhuma leitura ao vivo é só da equipa do André:
  cada variável mostra as duas equipas e a diferença, incluindo mapas de
  remate com os nomes reais do jogo.
- **Definições à letra.** Situação numérica (Igualdade, Superioridade,
  Inferioridade, 7x6), PACE simples/completo nomeado, sequência 7m com
  exclusão em três linhas e xG por remate de 0 a 1 sempre positivo seguem
  `docs/definicoes.md`. Não reinterpretar em silêncio.
- **Nada inventado.** Jogadoras, números, posições, minutos, setes, zonas e
  resultados só com fonte ou registo. Sem dados: «sem cobertura», «sem
  registo» ou amostra em falta, nunca valor plausível. Rankings, percentis e
  cores de mapa mostram denominador e exigem amostra séria.
- **Útil, não ter por ter.** Funcionalidade nova tem de melhorar decisão,
  avaliação ou treino. Antes de construir, dizer ganho, custo e o que fica
  por provar. Referências externas aproveitam-se só nos pontos úteis.
- **Offline e toque primeiro.** O registo ao vivo não depende de rede,
  teclado nem rato. Dados ficam no aparelho até o André apagar com
  confirmação; nenhuma actualização pode apagá-los. Versão nova detectada
  pelo marcador de rede mostra notificação visível; só **Actualizar
  agora** força instalação/activação e reload uma vez, adiando com jogo
  activo e sem fingir sucesso se o service worker activo continuar antigo.
- **Uma identidade, sem duplicar.** A FAP complementa equipas criadas pelo
  André, não cria equipas paralelas. Dados obtidos (app) e Dados FAP
  (oficial) ficam visivelmente separados. Informação muda de sítio, não se
  repete em duas vistas com valores que podem divergir.
- **TESTE não contamina.** Jogo de teste usa equipas/plantéis reais do fim de
  semana quando existem, serve para upgrades e fica fora de estatísticas,
  perfis, relatórios e acumuladas.
- **Playbook por âmbito.** Biblioteca de jogadas nomeadas criada pelo André
  na vista Playbook do menu Principal (após Vídeo, antes de Relatórios;
  em portrait, Mais → Principal; Definições só tem o interruptor do Ao vivo
  e um atalho), por equipa, época e escalão, com fase ofensiva/defensiva,
  sistema e variantes; nasce vazia, sincroniza na Drive em fragmento próprio
  e o Ao vivo só oferece jogadas activas do âmbito do jogo. Etapa 2 liga
  jogada a posse, eventos e corte de vídeo e mede eficácia por posse ligada
  (golos, xG total com n, remates, perdas, 7m e situação) nas duas equipas,
  com cobertura/amostra/denominadores; sem jogada registada não há
  atribuição inventada. Etapa 3 acrescenta tendências da adversária e
  playlists por jogada/tendência (bullet seguinte).
- **Tendências da adversária com amostra.** Scouting cruza sistema
  (ataque dela contra o nosso e defesa dela), zona, atleta, jogada Playbook
  e momento (parte, bloco de 5 min, situação) só de jogos terminados reais,
  com denominadores e cobertura; destaque só com amostra suficiente.
  Playlists de vídeo por jogada e tendência nascem dos cortes guardados,
  lances únicos e rejeitados fora, no scouting e na consulta de vídeo.
- **Coach OS cobertura e entrevista.** Verificar ligações e cobertura antes de decidir: estado Drive/FAP/calendário/vídeo, cobertura por escalão, faltas e totais conferidos; entrevista mínima (objectivo, hábitos, destaque, cor, secções) sincronizada em fragmento próprio, sénior e Sub18 separados.
- **Coach OS com recuperação manual.** Em Ferramentas (sidebar e Mais), fora do Hoje, sénior e Sub18 separados,
  registo rápido por atleta de sono, qualidade do sono, dor/zona,
  disponibilidade e prontidão declarada, com resumo descritivo de 7 dias e
  limiares visíveis. Sincroniza na Drive em fragmento próprio. Nunca combina
  campos num score, nunca diagnostica e nunca inventa plantel.
- **Vídeo só pós-jogo e só YouTube.** Sem gravação, stream, MP4 local,
  API Nvidia, POC ou tracking sem nova decisão do André (arquivo de
  28 Dec 2026). Cortes automáticos a partir dos eventos primeiro; ele
  revê e identifica depois, com timestamps/listas YouTube.
- **Propagar ou declarar.** Métrica nova aparece em Ao vivo, jogo terminado,
  acumuladas da equipa, perfil e relatórios onde o assunto é lido, e
  recalcula jogos antigos a partir dos eventos. Onde os dados antigos não
  chegam, declara-se o limite em vez de inventar.

## Não-objectivos actuais

- Dados de equipas, plantéis, fotos ou histórico oficial embutidos na app
  publicada. Sem Drive descarregada ou dados do aparelho, a app nasce vazia.
- Cópia para Sheets como rede de segurança: terminou por decisão do André.
- PIN/login local: removido por agora por decisão do André; não reintroduzir
  sem ele retomar o tema.
- Troca da Drive por outra base (ex.: Supabase) sem decisão nova; a Drive é a
  base canónica actual, com arquivo e rollback.
- Identificação automática de atletas, tracking nomeado ou métricas de campo
  inteiro a partir de vídeo parcial sem prova com vídeo real e verdade manual.
- Posições de fontes removidas pelo André: posição é manual ou FAP, manual
  ganha sempre, incluindo manual vazia.

## Autoridade e limites do André

- Especificações dele são literais: nomes exactos de controlos, ordem, linhas
  e layout cumprem-se como ditos. Ambiguidade resolve-se com pergunta curta
  ou opção tocável, não com interpretação silenciosa.
- Publicar correcções da app dentro do mandato dado é trabalho normal.
  Enviar mensagens em nome dele, gastar, inscrever, apagar, cancelar ou
  partilhar dados exige aprovação dele, salvo rotinas expressamente
  autorizadas (calendário, recolha FAP completa para a Drive, plantéis
  pré-jogo).
- A chave Google só roda quando o André disser. Segredos nunca passam por
  conversa nem fotografias. Ver `docs/SECURITY.md`.
- Fotos Sub18 ao vivo estão ligadas na base dele por decisão consciente para
  identificar atletas mais depressa; o defeito para bases novas continua
  desligado. Não desligar nem voltar a perguntar sem facto novo.
- Risco avisado uma vez com clareza e assumido por ele executa-se a sério,
  com backup e limites ditos. Não bloquear repetidamente nem executar a
  meio gás.

## Prova e sucesso

Publicado não é visto, e teste simulado não é aparelho. Cada publicação nomeia
o rodapé exacto `vX.Y.Z (JS)` a confirmar na segunda abertura, sem apagar
dados do Safari, com Hoje/dados intactos. Versões não confirmadas acumulam
numa única lista de prova, não em pedidos empilhados.

Sucesso mede-se em uso real repetido: registo sem lances perdidos nem defeito
a meio do jogo, leitura útil ao intervalo, sincronização limpa com segunda
sincronização a escrever 0 fragmentos, actualização que entra sem luta com a
cache e vídeo real de ponta a ponta Mac → iPad. Enquanto isso não estiver
provado, funcionalidade nova não compensa prova em falta.
- **Organização por equipas.** Clube contém equipas; cada equipa tem escalão como atributo. Atleta é pessoa global por CIPA e pode pertencer a várias equipas. Rendimento nunca mistura entre equipas; carga física total soma minutos/RPE entre equipas porque o corpo é um.
