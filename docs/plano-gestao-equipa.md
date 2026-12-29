# handball_muse — plano de gestão de equipa inspirado na XPS

Data: 28 Dec 2026. Estado de partida: v8.133.0 publicada, Pages a servir, prova no aparelho pendente. Sem contas, sem permissões, sem backend novo; Drive actual e funcionamento offline.

## Veredicto

A XPS é útil como mapa de módulos, não como interface para copiar. O valor está em ligar **agenda → sessão → presenças/disponibilidade → carga/recuperação → desenvolvimento → documentos/playbook/vídeo → relatório**. A handball_muse já tem estatística de jogo, calendário-agenda, Clubes, treino/presenças/RPE, recuperação manual, Coach OS, Playbook/tendências e YouTube. Falta sobretudo uma entidade única de evento/sessão, planeamento de treino reutilizável, disponibilidade/lesões, desenvolvimento/testes, biblioteca/documentos e operação.

Não construir mensagens internas, portal de atletas, contas ou permissões: sem backend, seriam falsos. Comunicação fica em pacotes exportáveis/partilháveis por WhatsApp/email/cópia/PDF.

## Fontes realmente inspeccionadas

### Drive XPS

Pasta `XPS`: 16 PNG, sem subpastas. Todos descarregados e vistos visualmente:

1. Login XPS.
2. Meu XPS: blog/primeiros passos; menu Equipas, Mensagens, Posts, Calendário, Monitorização, Avaliações, Estatística de Equipa, Gestão de Utilizadores, Arquivos, Relatórios, Modelos de Treino; topo Quadro Tático, Análises vídeo, Presenter.
3. Equipas: Sub18/Séniores, treinadores, atletas com ano, grupo.
4. Mensagens: conversa de equipa e documentos de plano de jogo.
5. Calendário mensal: filtros por grupo/atleta, eventos coloridos.
6. Monitorização/atleta: presenças treino/jogo, faltas por doença/lesão/outro, readiness, training load, estatísticas, testes físicos, actividade e assiduidade.
7. Avaliações: resultados/informação/formulários; pastas Body, Strength, Speed, Endurance, Jump, Hurdle, Throw, RPE, testes e handball; nenhum resultado seleccionado.
8. Estatística de Equipa: visão geral do treino, assiduidade, avançado; lista longa de exercícios/conteúdos por grupo/atleta/período.
9. Gestão de Utilizadores: treinadores/atletas, grupos e permissões por área. Excluído por decisão de André.
10. Arquivos/Exercícios: categorias aquecimento, alongamentos, técnica/táctica, condição física, GR, pré-época, testes, prevenção, recuperação, gestos técnicos; cartões visuais.
11. Arquivos/Documentos: épocas, anexos jogo/treino/prática, relatórios, notas, reuniões e documentos tácticos/modelo de jogo.
12. Quadro Tático: biblioteca de diagramas, criar diagrama/animação/modelo, tutoriais/FAQ.
13. Quadro Tático/editor: campo de andebol, molduras, descrição, etiquetas, setas/traços, acessórios e definições.
14. Sideline Video Analyzer: navegador de jogos por época/observação, propriedades/eventos/importar/Quick Tags.
15. Game Window: vídeo preto sem conteúdo, só controlos.
16. Calendário/evento de jogo: data/hora/duração/local/chegar antes/etiquetas/notas/anexos/formulários/assiduidade/membros/relatório; presente/fora/não respondido, minutos, nota e comentário; modelos de microciclo visíveis ao lado.

Limites: Posts, Relatórios e Modelos de Treino só foram vistos como entradas de menu; Avaliações não tinha actividade seleccionada; vídeo estava preto; prints não provam sincronização, permissões reais, qualidade dos dados nem fluxo completo. Valores pessoais visíveis nos prints não são reproduzidos neste plano.

### Site Sideline Sports

- Homepage PT: organização/planeamento, comunicação, monitorização de prontidão/bem-estar/carga, tácticas/análises, diagramas/animações Playbook e feedback.
- Página de funcionalidades: Calendar, Session Builder, Attendance, Session Templates; Reports, Test Results, Forms & Questionnaires; Messages/share; Playbook; Video Analyser/tagging/Presentation Builder; Drill Collections, Exercise Library, Documents; Injury Reporting, Training Status, Event Log.
- Artigo XPS Browser: Teams, Calendar com attendance, Messages, Session Templates, Collections, Reports/Monitoring e Training Status ligado a XPS Health.

### Instagram @xpsnetwork

Perfil público inspeccionado: plataforma de performance, eixos Planning, Monitoring, Communication, Analysis; contas separadas de futebol e andebol. Amostra recente de publicações XPS mostrou: percurso juniores→sénior com planos/carga/recuperação/comunicação; microciclo MD-4 a MD+2; desenvolvimento individual/IDP; vídeo por posição/papel no andebol; XPS Health/histórico médico; relatórios personalizados/AI; integração de tracking externo. É material promocional, não prova funcional.

## Mapa XPS → handball_muse

| XPS | Estado handball_muse | Decisão |
|---|---|---|
| Equipas/grupos/atletas | Já existe melhor: País→Época→Clube→Equipa→Competições/Fases; atleta global CIPA, várias equipas | Reutilizar; grupos de treino temporários por sessão |
| Calendário | Já existe agenda mensal e jogos FAP; falta treinos/reuniões/eventos próprios e semana/dia | Expandir, não duplicar |
| Attendance/assiduidade | Treino tem presente/ausente; falta intenção, atraso, motivo, convocatória e jogo | Etapa 1 |
| Session Builder/templates/microciclos | Treino actual regista sessão realizada/foco/RPE; não planeia blocos/exercícios | Etapa 2 |
| Collections/exercícios/documentos | Playbook existe; biblioteca geral não | Etapa 5 |
| Monitorização/readiness/load | Coach OS + recuperação manual + carga RPE/minutos já existem | Ligar a eventos/disponibilidade; sem score mágico |
| Avaliações/testes/formulários | Objectivos simples existem; testes físicos/formulários não | Etapa 4 |
| Injury/Training Status | Dor/disponibilidade na recuperação; sem episódio/retorno/restrições | Etapa 3, versão leve e privada |
| Estatística de equipa | Já existe e é mais específica de andebol: xG, posses, situações, Plus/Minus, tendências | Integrar contexto, não copiar tabelas XPS |
| Playbook/diagramas/animações | Playbook de jogadas/eficácia existe; editor visual não | Etapa 6 |
| Vídeo/Presenter | YouTube/cortes/listas/playlists existem; MP4/Nvidia/tracking arquivados | Manter YouTube; apresentação como pacote de cortes/documentos |
| Mensagens/Posts | Não existe | Sem contas: anúncios e pacotes exportáveis, sem chat/read receipts |
| Gestão utilizadores/permissões | Não existe | Excluir por decisão de André |
| Relatórios personalizados/AI | Relatórios fixos e Coach OS existem | Widgets fixos auditáveis; sem AI generativa |
| GPS/tracking externo | Arquivado/não provado | Adiar; não é gestão essencial |
| Saúde/menstruação/diagnóstico | Recuperação manual limitada | Não copiar por defeito; dados sensíveis só com decisão expressa e finalidade clara |

## Princípios de dados

- Uma atleta global por CIPA; desempenho separado por equipa/escalão; carga física somada entre equipas com detalhe.
- Sénior e Sub18 nunca misturados em listas, denominadores ou relatórios. Vista clube só mostra duas colunas separadas.
- Evento é a unidade central: jogo FAP referenciado, treino, reunião, viagem, teste, outro. Não copiar jogo FAP para outra tabela.
- Planeado e realizado são estados do mesmo evento/sessão; alterações guardam histórico.
- Presença tem intenção e realidade separadas: convocada, confirmou, não respondeu, presente, atrasada, ausente justificada/injustificada, dispensada, lesionada/doente/outro.
- Denominadores sempre visíveis; ausência de registo nunca vira zero.
- Documentos binários ficam na Drive; base guarda metadados, ligação, etiquetas e relações. Vídeo continua YouTube.
- Sem contas: quem abrir aparelho/base vê tudo. Não prometer privacidade por atleta/staff.
- Fragmentos Drive próprios por domínio, merge por ID/updatedAt/tombstone, checksum, segunda sincronização com 0 fragmentos.
- Offline primeiro: criar/editar sem rede, fila pendente visível, conflito visível sem apagar silenciosamente.

## Navegação proposta

Manter Hoje só com jogos do fim de semana. Em Ferramentas/Mais criar **Gestão** e manter Coach OS separado como painel de decisão.

Gestão, por abas:

1. Semana
2. Agenda
3. Sessões
4. Disponibilidade
5. Desenvolvimento
6. Biblioteca
7. Operação

Calendário continua agenda de jogos e passa a mostrar também eventos de gestão com filtro. Clubes continua só cards; tocar equipa abre acumuladas/plantel e atalhos de gestão dessa equipa. Perfil atleta ganha secções Presenças, Disponibilidade, Desenvolvimento e Documentos, sem duplicar estatística.

## Etapas dependentes

### Etapa 0 — Fechar base e vocabulário

Objectivo: não construir gestão sobre sincronização por provar.

- Confirmar v8.133.0 iPad/Mac, segunda abertura, Hoje/dados, Garrett corrigido, segunda sincronização 0 fragmentos.
- Congelar dicionário: evento, sessão, convocatória, intenção, presença, disponibilidade, episódio, teste, documento, tarefa.
- Inventariar treinos/recuperação/Coach OS existentes e contagens antes de migração.
- Prova: checklist aparelho assinada por André; contagens Drive antes/depois iguais.

### Etapa 1 — Agenda única, convocatórias e presenças

Objectivo: responder quem vem, quem falta e o que acontece esta semana.

Funcionalidades:

- Criar/editar/cancelar treino, reunião, viagem, teste e outro; recorrência semanal com excepções.
- Ligar jogo FAP existente; local, chegada, transporte, notas, etiquetas e anexos por referência.
- Convocadas a partir do plantel da equipa; adicionar atleta de outra equipa sem duplicar identidade.
- Intenção manual registada por André: confirmou/não respondeu/não vem; realidade: presente/atrasada/ausente/dispensada + motivo.
- Vista Semana sénior/Sub18 separadas, Agenda dia/semana/mês, detalhe do evento e fecho rápido de presenças por toque.
- Exportar convocatória/resumo em texto/PDF para WhatsApp/email.
- Coach OS passa a mostrar próximos eventos, não respondidas e faltas recentes.

Dados: `gestaoEventos` com teamEntityId, tipo, início/fim, local, recorrência, participantes por CIPA, intenção/presença/motivo, logística e tombstones. Treinos antigos migram como eventos realizados ligados à sessão existente, sem apagar origem.

Prova: semana real sénior e Sub18, recorrência/excepção, atleta nos dois escalões sem mistura, offline→sync→segunda sync 0.

### Etapa 2 — Planeamento de sessões e microciclo

Objectivo: transformar Treino/Foco em plano executável e reutilizável.

Funcionalidades:

- Sessão com objectivo, fase do microciclo, duração, intensidade prevista e notas.
- Blocos ordenados: diálogo, aquecimento, técnica, táctica, GR, força/condição, jogo reduzido, retorno à calma.
- Cada bloco: exercício, minutos, séries/repetições, grupos/posições, material, intensidade, critérios de sucesso e ligação Playbook.
- Modelos de sessão/microciclo, duplicar semana, arrastar blocos, plano individual complementar.
- Durante/depois: marcar bloco feito/alterado/omitido, presenças, minutos reais e RPE; previsto vs realizado.
- Foco sugerido a partir de fraquezas do último jogo/tendências, sempre editável e com amostra.

Dados: `sessoes` e `modelosSessao`; exercício pode começar como texto estruturado antes da biblioteca completa.

Prova: planear uma semana completa das duas equipas em menos tempo que no papel/XPS; fechar sessão no pavilhão só por toque.

### Etapa 3 — Disponibilidade, lesões/doença e retorno

Objectivo: saber quem pode treinar/jogar e com que restrições, sem virar prontuário médico.

Funcionalidades:

- Estado actual por atleta/equipa: disponível, limitada, indisponível, em retorno.
- Episódio: início, tipo lesão/doença/outro, zona, restrição prática, data prevista de retorno, estado e notas curtas.
- Ligar recuperação existente, presenças, minutos e carga; alertas de retorno vencido e limitação sem data.
- Convocatória e sessão avisam atleta limitada/indisponível; André pode incluir com nota, nunca bloqueio cego.
- Histórico por atleta e lista da equipa separada por escalão.

Limites: sem diagnóstico, tratamento, medicação, menstruação ou documentos clínicos por defeito. Se André quiser algum destes, decisão separada, finalidade e retenção explícitas, sobretudo Sub18.

Prova: episódio criado/editado/fechado, atleta em duas equipas com estado coerente e carga somada, sem expor detalhe desnecessário em relatórios.

### Etapa 4 — Desenvolvimento, avaliações e testes

Objectivo: ligar evolução individual a treino e jogo.

Funcionalidades:

- Plano individual: 2–4 objectivos, prazo, indicador, estado e revisão.
- Avaliações periódicas por posição: técnica, táctica, físico, GR e comportamento, escala definida por André e comentário.
- Testes físicos configuráveis: salto, sprint, mudança direcção, força, resistência, remate; unidade, protocolo, melhor/todas tentativas e condições.
- Formulários internos simples para André registar respostas recolhidas fora da app; sem portal atleta.
- Gráficos de evolução com n, data e contexto; comparação só dentro do escalão/posição e com amostra.
- Ligar objectivo a exercícios, Playbook, cortes YouTube e estatísticas sem afirmar causalidade.

Dados: `desenvolvimento` por CIPA+teamEntityId; teste global da atleta com contexto de equipa quando relevante.

Prova: bateria real sénior/Sub18, importação CSV simples, relatório individual de uma página.

### Etapa 5 — Biblioteca: exercícios, documentos e modelo de jogo

Objectivo: conhecimento reutilizável sem pastas mortas.

Funcionalidades:

- Exercícios com categoria, objectivo, escalão, posições, nº atletas, espaço/material, duração/intensidade, descrição, imagem/YouTube/Drive e etiquetas.
- Documentos: modelo de jogo, plano adversário, reunião, relatório, regulamento, apresentação; versão/data/equipa/época.
- Favoritos, pesquisa, duplicar, arquivar e anexar a sessão/evento/atleta/equipa/jogo.
- Importar índice inicial manualmente a partir das categorias XPS; não copiar conteúdo protegido nem imagens da XPS.
- Pacote de jogo: convocatória, plano, documentos, Playbook e playlist YouTube num índice exportável.

Dados: `biblioteca` só metadados/referências; binários na Drive, vídeo YouTube.

Prova: encontrar exercício/documento em segundos, anexar a sessão e abrir offline metadados; ficheiro Drive abre quando online.

### Etapa 6 — Quadro táctico e apresentação

Objectivo: desenhar andebol sem sair da app, ligado ao Playbook existente.

Funcionalidades:

- Campo inteiro/meio campo sempre normal, jogadores numerados, bola, cones, setas passe/deslocamento/remate/defesa, texto e zonas.
- Molduras/frames, duplicar, ordenar e animação simples por transição.
- Guardar como diagrama de exercício/jogada; ligar a Playbook, sessão e pacote de jogo.
- Exportar PNG/PDF; modo apresentação em ecrã inteiro.
- Sem editor genérico de todos os desportos e sem copiar biblioteca visual XPS.

Prova: criar jogada defensiva e exercício no iPad por toque, reutilizar em sessão e exportar legível.

### Etapa 7 — Operação do plantel

Objectivo: prazos e material deixam de viver na cabeça/mensagens.

Funcionalidades:

- Documentos administrativos por atleta: tipo, validade, estado e alerta; sem guardar número de documento por defeito.
- Equipamentos: artigo, tamanho, quantidade, entregue/devolvido e estado.
- Tarefas/checklists de jogo/viagem: responsável escrito manualmente, prazo, estado e notas.
- Logística no evento: transporte, refeição, alojamento, material e hora de chegada.
- Contactos de emergência só se André decidir; campo sensível, fora de relatórios/exportações por defeito.

Dados: `operacao` por equipa/atleta/evento.

Prova: alerta de validade, checklist de deslocação e equipamento entregue/devolvido sem duplicar atleta.

### Etapa 8 — Comunicação sem contas

Objectivo: preparar e partilhar, sem fingir chat interno.

Funcionalidades:

- Anúncios/Posts internos como rascunho por equipa.
- Gerar texto/PDF de convocatória, plano semanal, alteração de horário, pacote de jogo e resumo pós-jogo.
- Partilha por folha do sistema, WhatsApp/email quando disponível, copiar texto e descarregar PDF.
- Registo manual do que foi enviado, quando e para que grupo; sem confirmação de leitura.
- Modelos de mensagem editáveis.

Prova: convocatória e plano semanal partilhados a partir da app sem reescrever dados.

### Etapa 9 — Coach OS de gestão e relatórios

Objectivo: uma leitura semanal accionável, não mais dashboards decorativos.

Funcionalidades:

- Semana: eventos, presenças/intenções, disponibilidade, carga prevista/realizada, próximo jogo.
- Alertas: não respondidas, faltas repetidas, retorno vencido, documento a expirar, tarefa atrasada, carga alta com limiar visível.
- Relatório semanal por escalão e relatório individual; widgets fixos escolhíveis, sem AI.
- Revisão de microciclo: objectivo, sessões feitas, presenças, carga, disponibilidade, foco do jogo e decisão seguinte.
- Cobertura de dados: percentagem de sessões fechadas, presenças registadas, RPE em falta e testes antigos.

Prova: reunião semanal preparada só com Coach OS/relatório; cada alerta abre a origem e pode ser resolvido.

### Etapa 10 — Endurecimento e arquivo

Objectivo: gestão durar épocas sem degradar estatística/ao vivo.

- Import/export CSV/JSON por módulo, backup/restauro e arquivo por época.
- Registo local de alterações por aparelho/data; sem identidade de utilizador porque não há contas.
- Testes de migração, merge, tombstones, offline, portrait/landscape, acessibilidade e bundle.
- Limites de tamanho por fragmento e lazy loading; Ao vivo nunca carrega gestão pesada.
- Revisão de privacidade/retenção: apagar atleta remove/anonimiza gestão conforme regra definida, sem partir histórico estatístico necessário.

## Ordem prioritária real

0 → 1 → 2 → 3 → 5 → 4 → 7 → 8 → 6 → 9 → 10.

Biblioteca mínima entra cedo porque sessões precisam de exercícios; desenvolvimento/testes depois de presenças/disponibilidade estáveis. Quadro táctico é valioso, mas não bloqueia gestão diária. Coach OS final só depois de existirem dados reais dos módulos.

## Riscos e limites

- Sem contas, não há mensagens reais, respostas das atletas, leitura, permissões nem auditoria por pessoa.
- Drive fragmentada não é base transaccional; edições simultâneas no mesmo registo resolvem por updatedAt e histórico, não por bloqueio.
- Excesso de campos mata uso no pavilhão: cada etapa tem de reduzir tempo ou melhorar decisão mensurável.
- Saúde/Sub18 exige minimização; não recolher porque a XPS recolhe.
- Documentos e imagens podem inchar Drive/base; metadados e binários separados.
- Estatística de jogo não prova efeito de treino/disponibilidade; mostrar associação e amostra, nunca causalidade inventada.
- A app já é grande; gestão tem de ser lazy, modular e fora do caminho crítico do Ao vivo.

## Excluir ou adiar

Excluir agora: contas/permissões, chat, portal atleta/encarregado, finanças/contratos, diagnóstico/tratamento, AI generativa, GPS/wearables, tracking, MP4 local/Nvidia.

Adiar: quadro táctico completo, formulários complexos, importação automática XPS, notificações push, contactos/documentos sensíveis, relatórios totalmente livres.

## Estado 29 Dec 2026 madrugada

Etapas 1–10 implementadas localmente em v8.135.0: agenda/convocatórias/presenças, sessões/microciclo/modelos, disponibilidade/retorno, desenvolvimento/testes/CSV, biblioteca, quadro táctico, operação, comunicação exportável, Coach OS/relatórios/alertas e arquivo/import-export/auditoria. Sem contas/chat/AI/GPS/tracking/MP4/Nvidia. Publicação depende de aprovação GitHub; prova no aparelho pendente.


## Correcção pós-auditoria 29 Dec 2026

Auditoria v8.135.0 classificou aplicação ponta a ponta em 35–40%. v8.136.0 corrige gaps: agenda dia/semana/mês, toque/motivo, Session Builder estruturado, disponibilidade derivada, desenvolvimento/testes/gráficos, biblioteca pesquisável, quadro por toque/arrastar/PNG, operação estruturada, comunicação gerada/partilhável, Coach OS com carga prevista/alertas exactos, CSV/import/arquivo/conflitos/auditoria completos e testes específicos. Prova no aparelho e uso real continuam pendentes.

## Correcção etapas 4–6 (29 Dec 2026, sem bump/publicação)

Auditoria linha a linha contra o código e correcção de todos os gaps encontrados: desenvolvimento com objectivos 2–4 por escalão/prazo/indicador/estado/revisão, avaliações por posição/área/escala/comentário, testes configuráveis (salto/sprint/direcção/força/resistência/remate) com unidade/protocolo/condições/todas as tentativas e melhor tentativa por direcção (menor em sprint/direcção/resistência, inválidas fora), formulários internos pergunta=resposta, gráfico individual com n/data/contexto, comparação só escalão/posição com amostra, ligações exercício/Playbook/YouTube/estatística sem causalidade, CSV com preview/validação/mapeamento PT e relatório individual de 1 página. Biblioteca com exercícios/documentos completos (incl. reunião/relatório, imagem/YouTube/Drive, versão/data/equipa/época), categorias iniciais sem conteúdo XPS, favoritos/pesquisa/duplicar/arquivar reversível/anexar, pacote de jogo exacto (convocatória/plano/documentos/quadros/Playbook ligado/playlist) e metadados offline/ficheiro online. Quadro com campo inteiro/meio normal e marcações, jogadoras/adversárias numeradas, bola/cones/setas/texto/zonas, molduras duplicar/ordenar, animação por transição, guardar exercício/jogada ligado a Playbook/sessão/pacote/biblioteca, PNG/SVG/PDF (moldura e todas), apresentação fullscreen com navegação e toque/arrastar/teclado/acessibilidade portrait/landscape. Arquivados fora de séries/comparações e escalões nunca misturados. Testes específicos de domínio e clique; prova no aparelho/uso real continua pendente.

## Correcção etapas 7–10 (29 Dec 2026, sem bump/publicação)

Auditoria linha a linha contra o código e correcção de todos os gaps encontrados: operação com documento (tipo/validade/estado/alerta por dias, sem número), equipamento (artigo/tamanho/quantidade entregue/devolvido com datas/estado), tarefas/checklists (responsável/prazo/estado/notas), logística no evento e no registo (transporte/refeição/alojamento/material/chegada) e contacto de emergência não recolhido — campos sensíveis importados são expurgados na normalização/CSV e ficam fora de relatórios/exportações. Comunicação com anúncios-rascunho por equipa, geração de convocatória/plano semanal/alteração/pacote de jogo/resumo pós-jogo/resumo semanal em texto/PDF/texto descarregável, evento/modelo escolhíveis com marcadores, partilha do sistema (com PDF quando possível)/WhatsApp/email/copiar e registo de envio quando/grupo/canal sem leitura. Coach OS/relatórios com semana (eventos, intenções/presenças, disponibilidade, carga prevista/realizada, próximo jogo), alertas diferenciados (não respondidas, faltas repetidas, retorno, documento, tarefa, equipamento, logística, carga com limiar visível/editável, teste antigo, conflito) que abrem a origem e se resolvem com auditoria, relatório semanal/individual com widgets fixos escolhíveis sem AI, revisão de microciclo estruturada e cobertura (sessões fechadas, presenças, RPE em falta, testes antigos). Endurecimento com import/export CSV/JSON por módulo (incl. eventos), backup/restauro de gestão, arquivo por época, registo de alterações aparelho/data, tamanhos por fragmento com limite visível, lazy (Ao vivo sem gestão), portrait/landscape/acessibilidade e apagar atleta remove/anonimiza gestão sem partir estatística. Testes específicos de domínio e clique; prova no aparelho/uso real continua pendente.

## Fecho código/testes v8.137.0 — 29 Dec 2026

Checklist reauditoria contra este plano: princípios/navegação e etapas 1–10 implementados em código e testes sintéticos/renderizados, incluindo separação sénior/Sub18, agenda/convocatórias/presenças, sessões/microciclo, disponibilidade/retorno, desenvolvimento/testes, biblioteca, quadro táctico, operação, comunicação exportável/partilhável, Coach OS/relatórios e endurecimento/arquivo. Qualidade completa verde em v8.137.0. Isto não prova aparelho nem uso real: iPad/Mac/Safari, sincronização real Drive, Garrett corrigido e segunda sincronização real com 0 fragmentos continuam por confirmar por André.
