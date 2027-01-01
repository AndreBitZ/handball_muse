# Definições fixadas pelo André

Aplicam-se à letra na folha muse_andebol, na web app e em todos os relatórios. Não reinterpretar.

## Leitura dos eventos

- **Falta** e **Roubo de Bola** lêem-se como **sofridos** pela equipa nomeada: "Lusitano — Roubo" significa que o adversário roubou a bola ao Lusitano.
- **BA** = Baliza Aberta.
- **Situação numérica**: Igualdade, Superioridade, Inferioridade, 7x6. Depois de uma exclusão, a equipa excluída joga em Inferioridade e a outra em Superioridade até ao regresso da jogadora.

## Destino do remate na baliza (v8.160.0)

- Fluxo: **atleta → zona de campo → destino na baliza grande 3×3**, numerada
  visualmente **7 8 9 / 4 5 6 / 1 2 3**. Zonas de campo mantêm-se
  (Ponta/Penetração/Pivot/6m/9m Esq-Centro-Dir, CA, 7m, BA).
- **● verde Golo predefinido**; tocar alterna para **✕ vermelho Defesa**; a
  palavra Golo/Defesa está sempre visível e volta a Golo após cada remate.
  Tocar 1–9 grava o interruptor; tocar na **moldura** (faixa alargada)
  grava **Poste** automático; tocar **fora esquerda/direita/cima** grava
  **Fora** automático. Botões explícitos Poste/Fora são o recurso.
- Definição **desligado / opcional (predefinido) / obrigatório**. No opcional,
  **Saltar destino** pede o resultado de emergência (Golo/Defesa/Poste/Fora) sem zona da baliza. A baliza só aparece depois de tocar a zona de campo; contexto compacto fica antes dos plantéis e resultado/acção ao lado do mapa, sem botões Golo/Defesa/Fora-Poste na Recolha.
  Migração: sem modo guardado fica opcional (o desligado antigo era
  indistinguível do defeito); desligar passa a ser explícito e preservado.
- Guarda-se `zonaBaliza` "1"–"9" em Golo/Defesa e `destinoBaliza`
  (poste-esquerdo/direito, trave, poste, fora-esquerda/direita/cima, fora)
  em Fora/Poste. O **resultado canónico não muda** (Golo/Defesa/Fora-Poste):
  GR só conta Golo/Defesa, xG/rating/histórico intactos. Zonas antigas
  ("Alto Esq"…) lêem-se como 7… sem reescrever eventos.
- Consulta em Mapas (ao vivo, terminado, equipa, atleta/GR, relatórios,
  Campeonatos): tocar zona de campo filtra; heatmap células
  golos/defesas/eficácia com denominador, postes na moldura, foras à volta,
  linhas zona→destino (espessura = quantidade; verde golo, vermelho defesa,
  âmbar poste, cinzento fora), modos Heatmap/Linhas/Ambos e filtros
  equipa/atleta/GR/tipo/situação/bloco. Cobertura sempre com denominador;
  remate antigo/saltado sem destino não é inventado nem repartido.

## PACE

- Um ataque é o registo de cada linha.
- **Bloco/Roubo ao vivo**: tocar na atleta e escolher **Bloco (sofreu)** ou **Roubo (sofreu)** significa que essa atleta sofreu; a adversária escolhida a seguir fez. A inversa é explícita: **Bloco Feito**/**Roubo Feito**, em que a seleccionada fez e a seguinte sofreu.
- **PACE simples** = remates (Golo, Defesa, Fora/Poste) + perdas sem remate (Perda Bola, Falha Técnica, Roubo Sofrido). É a contagem usada nas análises das primeiras jornadas.
- **PACE completo** = todas as linhas da equipa, **excepto** Time-out e linhas de Exclusão 2'/Desqualificação. Inclui faltas sofridas e 7m.
- A diferença (completo − simples) mede a influência das faltas e paragens.
- Nunca comparar PACE completo com contagens de ataques anteriores sem dizer qual se usa.
- **Posses ligadas** (etapa 2) são ataques derivados dos eventos: exclusão, desqualificação e Time-out não criam posse; 7m ganho + exclusão + remate de 7m é uma só posse; Bloco Feito e Roubo Feito fecham a posse adversária como transição defensiva; Falta Sofrida continua o ataque. Usar posses para eficiência e PACE para volume/ritmo. Não somar os três.
- **Posse registada** (v8.168.0, Foco posse predefinido; Ambos plantéis só com escolha explícita em Definições): posse observada ao vivo, guardada no jogo com início, fim, equipa, duração, resultado e situação. Troca automática só em roubo, perda de bola/falha técnica, defesa da GR e golo após a reposição (⇄ Trocar posse ou retomar o relógio abre a posse de quem repõe); ressalto, poste/fora, bloco, falta sofrida, 7m ganho e cartões não trocam. Estatísticas: total, tempo e média por situação e por resultado, no Ao vivo (Geral), jogo terminado, equipa, perfil da atleta e relatórios. Separada das posses ligadas; jogos antigos sem posse aberta ou em Ambos plantéis explícito ficam sem posse registada, nunca reconstruída.

## Sequência 7m com exclusão (3 linhas, por esta ordem)

1. A equipa que ganha o 7m: Resultado = 7m, Situação = Igualdade, Tipo/Zona vazios.
2. A exclusão: equipa e número da jogadora excluída, Resultado = Exclusão 2' (ou Desqualificação), Situação = Igualdade. **Não conta para o PACE.**
3. O 7m executado: marcadora, Resultado = Golo/Defesa/Fora-Poste, Tipo = 7m, Situação = Superioridade.

PACE completo conta as linhas 1 e 3; PACE simples só a linha 3.

## Índice de pontos por jogadora

Baseado no Handball Performance Index da HBL, mas com os remates pontuados pelo xGolo do André. Cada jogadora começa nos 100.

| Evento | Pontos |
|---|---|
| Golo | 10 × (1 − xG) + 1 |
| Remate falhado (Defesa, Fora/Poste) | 1 − 10 × xG |
| Falha Técnica | −6 |
| Perda Bola | −6 |
| Roubo Sofrido | −8 |
| Falta Sofrida | +1 |
| 7m conquistado | +4 |
| Exclusão 2' | −3 / −4 / −6 (1.ª / 2.ª / 3.ª) |
| Desqualificação | −12 |

- **Pontos GR** = 100 + 10 × (xG dos remates enquadrados sofridos − golos sofridos).
- Assistências, blocos e quem roubou a bola não contam, porque não são registados.
- A escala 50–100 por posição (como no HPI) fica para quando houver distribuição suficiente de jogadora-jogo para calibrar.
- Um jogo é ruído: o índice lê-se acumulado, nunca como ranking de um jogo só.
- **Rating acumulado normalizado** (etapa 2): pontos por jogo = 100 + delta total / jogos; rating deriva dos pontos por jogo. Rating por 10 minutos só com pelo menos 5 minutos registados. Volume fica no delta total, nunca disfarçado de média.

## Nomes de jogadoras

Nunca levam acentos nem letras especiais (Pascoa, Basilio, Ines, Barbara), para os ficheiros criados não terem erros nos nomes. A app remove acentos automaticamente ao guardar plantéis e ao registar eventos.

## xGolo

Ver `modelo/xgolo.md`. Apresentação: só xG por remate, 0 a 1, sempre positivo. Sem golos menos xG, sem β negativos nos relatórios. Agregados chamam-se **xG total** e mostram sempre **n = remates** desse recorte; sem diferença de xG com sinal.
- Modelo ajustado a 459 remates sénior J1-J5. Só Pivot Dir tem n documentado por categoria: bruto 0,950 de n=9 (9/9), artefacto. Até ao refit de Janeiro/Março fica limitado a **0,833**, tecto credível de pivot (Pivot Centro), sem inventar refit. Não inventar n das restantes categorias.
