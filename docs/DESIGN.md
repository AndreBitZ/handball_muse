# Design — handball_muse

Identidade própria da app, extraída do CSS real (não de tema copiado nem
de gerador). Complementa `docs/PRODUCT.md` e `docs/SECURITY.md`. O André
pediu «menos dados a ler, e mais visual e rápida de interpretação», com
fasquia premium: diagrama, gráfico e cor antes de tabela larga, sem
esconder denominadores. Auditoria e recibos das etapas 1+2 em
`docs/auditoria-design-etapas1-2.md`.

## 1. Tema e identidade

- **Glass premium (v8.121.0), identidade slate/teal/sage/amber.** Referência
  trazida pelo André a 25 Dez 2026: slate, teal, sage, mint, cream e amber
  sobre dashboard em cards. Fundo ardósia/verde-acinzentado com aurora
  subtil teal/sage/amber; heroes slate→teal→sage com fio amber; sidebar
  cápsula em landscape, barra inferior cápsula em portrait/telemóvel.
- **Vidro fumado legível, nunca transparente.** Cards quase opacos com
  brilho interior e sombra real; blur só em cabeçalho, navegação e KPI de
  hero (tecto verificado). Popups e toasts são opacos e legíveis nos dois
  temas, com foco visível, Escape e foco devolvido.
- **Hierarquia antes de densidade.** Resultado, diferença, tendência e
  alerta lêem-se num olhar; detalhe fica a um toque. Letra pode encolher
  para caber, alvos de toque não: mínimo 44 px, inputs a 16 px para o
  Safari não fazer zoom.
- **Nomes exactos.** Rótulos ditados pelo André aparecem como ditados:
  Iniciar, Pausar, Retomar, Fim da 1.ª parte, Fim do jogo; navegação Hoje,
  Calendário, Ao vivo, Jogos, Clubes, Vídeo, Playbook, Relatórios,
  Definições e FAQ, com Gestão, Coach OS, Atletas e Treino/Foco.
- **Uma só navegação.** Landscape largo (iPad/Mac): barra lateral
  recolhível para ícones. Portrait/telemóvel: barra inferior Hoje, Ao
  vivo, Jogos, Clubes e Mais. Bloqueio ao vivo em toda a navegação: sem
  jogo activo Ao vivo bloqueada; com jogo activo o resto bloqueado até
  Fim do jogo.
- **Sem duplicar leitura.** Recolha só regista; leitura vive nas abas
  abaixo (Estatística Geral, Individual, Mapas, Plus/Minus, Time Line,
  nesta ordem; Time Out abaixo da Time Line). Mover, não copiar.

## 2. Paleta semantica

Fonte única: bloco canónico de tokens no fim de `app/css/app.css`
(claro + escuro; overrides só por contexto — contraste, transparência
reduzida, print). Cor sempre semântica e acompanhada de texto/forma,
nunca decoração saturada nem estado lido só pela cor.

| Papel | Token | Claro | Escuro | Uso |
|---|---|---|---|---|
| Identidade | `--hm-slate` | `#263746` | idem | base ardósia, sidebar, blocos de data |
| Identidade | `--hm-teal` | `#167a7a` | idem | aurora, sénior na agenda, gradientes |
| Identidade | `--hm-sage` | `#8fb8a8` | idem | aurora, superfícies suaves |
| Identidade | `--hm-mint` / `--hm-cream` | `#dff3e4` / `#fff8e7` | idem | brilhos, texto sobre hero |
| Identidade/acento | `--hm-amber` | `#f2b544` | idem | fio de hero, selecção, foco no escuro |
| Fundo | `--hm-bg` | `#dce8e3` | `#17242e` | página (nunca preto chapado) |
| Superfície | `--hm-surface` | `rgba(255,252,243,.94)` | `rgba(39,58,70,.94)` | cards vidro fumado |
| Superfície 2/3 | `--hm-surface-2/3` | `rgba(231,242,235,.92)` / `#cfe0d8` | `rgba(48,72,84,.94)` / `#3d5a66` | células, tracks, chips |
| Opaco | `--hm-opaque` | `#fffdf6` | `#273a46` | popups, toasts, perfil |
| Texto | `--hm-text` | `#1d2b36` | `#f4f1e6` | texto principal |
| Secundário | `--hm-muted` | `#465f63` | `#c2d2ca` | etiquetas, hints (≥4,5:1) |
| Borda | `--hm-border` / `-strong` | `rgba(38,55,70,.20/.38)` | `rgba(223,243,228,.22/.42)` | separação sem peso |
| Primário (equipa/informação) | `--hm-primary` / `-strong` / `-soft` / `-fill` | `#12647c` / `#0b4c63` / `#d9edf0` / `#12647c` | `#8fd0dd` / `#bde7ef` / `#234b59` / `#12647c` | acção, equipa de referência |
| Adversária/perigo | `--hm-away` / `-strong` / `-soft` / `-fill` | `#a83232` / `#842626` / `#f7dfdc` / `#a83232` | `#ffb0a6` / `#ffd0c9` / `#56343a` / `#a83232` | adversária, perda, apagar |
| Atenção/selecção | `--hm-accent` / `-soft` / `-fill` / `--hm-on-accent` | `#9a5b08` / `#fbeccd` / `#8a5207` / `#3d2703` | `#f4bd55` / `#57431f` / `#8a5207` / `#ffe4ae` | alerta, FAP, pendente |
| Positivo | `--hm-ok` / `-strong` / `-soft` / `-fill` | `#1f7049` / `#175a3a` / `#dff3e4` / `#1f7049` | `#9fe0b2` / `#c4f2d2` / `#274a3a` / `#1f7049` | golo, sucesso, em campo |
| xG | `--hm-violet` / `-fill` | `#5f4b9b` / `#5f4b9b` | `#c9b8ff` / `#5f4b9b` | xG, Sub18 na agenda |
| Foco | `--hm-focus` | `#0b6e7e` | `#f2b544` | anel de foco 3 px |
| Aviso/erro/info | `--hm-warn-*`, `--hm-danger-*`, `--hm-info-*` | `#fef3c7/#92400e`, `#fee2e2/#991b1b`, `#dbeafe/#1e40af` | `#451a03/#fcd34d`, `#450a0a/#fca5a5`, `#1e3a8a/#bfdbfe` | pares fundo/texto fechados |
| Ao vivo | `--hm-live-selected-*`, `-pending-*`, `-zone*` | `#dbeafe/#1e3a8a`, `#fef3c7/#78350f`, `#bfdbfe/#2563eb` | `#1e3a8a/#dbeafe`, `#451a03/#fde68a`, `#1e40af/#93c5fd` | seleccionada, pendente, zona do campo |
| Hero | `--hm-hero-1/2/3` | `#223442 → #24565c → #3f7d72` | idem | gradiente de hero (branco ≥4,79:1) |

Regras: texto sobre `fill` é branco (≥5,1:1 em todos os fills); texto
sobre amber é `--hm-on-accent`/castanho escuro, nunca branco; pares
pastel fixos de mapa (heatmap HSL claro, Golo/Defesa) mantêm texto
escuro nos dois temas e estão documentados como excepção fechada.
Aliases legados (`--bg`, `--card`, `--text`, `--muted`, `--border`,
`--lus`, `--adv`, `--accent`, `--ok`, `--surface`) apontam para os
tokens `--hm-*` no mesmo bloco — não têm valores próprios.

## 3. Tipografia

- **Fonte honesta:** `--hm-font: Inter, system-ui, -apple-system,
  BlinkMacSystemFont, "Segoe UI", sans-serif`, **sem `@font-face`** e sem
  fonte descarregada. Inter só aparece se já estiver instalada no
  aparelho; no iPad/Mac o desenho real é a fonte do sistema. Não afirmar
  «Inter» como se fosse servida. Títulos de hero em
  `--hm-font-display: Georgia, "Times New Roman", serif` (serif do
  sistema, também sem descarga).
- **Escala:** `--hm-text-xs/sm/md/lg/xl/2xl` = 11/13/14/16/18/21 px;
  corpo 14 px/1,4. Marcador, relógio e KPI usam `clamp()` próprio
  (decisão lê-se maior), números sempre `tabular-nums`.
- **Pesos:** 650–700 corpo forte/etiquetas, 800–900 só título de ecrã,
  marcador e KPI. Etiquetas uppercase com tracking contido (≤0,1em).
  Distribuição real medida: 12 px (61 regras), 11 px (58), 13 px (57) —
  texto pequeno só em etiqueta/denominador, nunca em instrução.

## 4. Componentes e estados

- **Componentes únicos `hm-*`:** `.hm-btn` (+`-primary`), `.hm-card`/
  `.hm-card-pad`, `.hm-tabs`/`.hm-tab`, `.hm-chip`, `.hm-map`,
  `.hm-dialog-*`, `.hm-toast`. Todo o `<button>` nasce `hm-btn`
  (verificado); variante de cartão assenta no componente comum.
- **Estados sempre com texto/forma além da cor:** seleccionada com
  contorno + `aria-pressed`; forma V/E/D com letra; cartões disciplinares
  com rótulo (Advertência/2'/Desqualificação); cobertura Coach OS com
  forma (círculo=ok, quadrado=atenção, triângulo=falta) + detalhe;
  agenda sénior/Sub18/outro com forma de chip distinta no telemóvel,
  onde o texto do chip some, e detalhe do dia nomeia o escalão.
- **Vazio/erro/carregamento:** `.emptyState` (tracejado, texto do que
  falta e próximo passo), `.loadingState` (`role=status`, sem animação
  em reduced-motion), alertas `.alert`/toast com texto completo,
  `role=alert` no arranque. Amostra curta mostra numerador/denominador
  ou `n`; cor de mapa encolhe com a amostra.
- **Foco:** `:focus-visible` 3 px `--hm-focus` com offset em botões,
  inputs, selects, summary, links, `[tabindex]` e zonas SVG (stroke).
  Nenhum `outline:none` sem substituto visível.
- **Tamanhos fixos contidos:** logos/fotos com caixa fixa igual e
  iniciais quando falta imagem; perfil com foto pequena fixa e
  histórico aberto. Cards de atleta sucintos: minutos/confiança/
  contribuição em células próprias com cor de texto explícita nos dois
  temas, sem parágrafo de eventos.

## 5. Layout e espacamento

- **Escala de espaço:** `--hm-space-1..6` = 4/8/12/16/20/24 px. Uso real
  ainda maioritariamente literal (12 px ×344, 8 px ×292, 16 px ×158 em
  padding/margin/gap): migrar para tokens quando se tocar na regra, sem
  reescrever layout por estética.
- **Grelhas que não transbordam:** `minmax(min(Npx,100%),1fr)` (37 usos),
  `min-width:0` em cards/colunas, `overflow-x:clip` na página, tabelas
  largas dentro de `.tableWrap` com scroll próprio. Nomes longos com
  `overflow-wrap:anywhere` (jogadora, equipa, calendário); truncagem
  com reticências só em chip de agenda/gestão, com detalhe completo ao
  tocar.
- **Ao vivo — Um só dashboard.** Linha 1: Jogo à esquerda, Alvos/Alertas
  à direita. Linha 2: dois plantéis lado a lado, adversária à esquerda e
  equipa do André à direita, «Em campo x/7» primeiro e Banco abaixo,
  foto/número/nome/posição, Entrar/Sair/GR próprios, máximo 7 incluindo
  GR, minutos das duas. Linha 3: registo e leitura. **Campo sempre normal**, nunca espelhado; na recolha só Bloco Sofrido e Roubo Sofrido
  (a tocada sofreu, depois escolhe-se quem fez, conta para as duas).
  Modos (scouting focado, registo rápido, destino na baliza, cartões)
  só em Definições; explicações só na FAQ.
- **Consulta:** Hoje é o fim de semana (sénior/Sub18 separados, à
  segunda passa ao seguinte, sem checklist); Clubes só cards de equipas
  (plantel ao tocar), Dados obtidos e Dados FAP separados; Calendário
  em agenda mensal com detalhe do dia; Campeonatos em cards; Coach OS
  uma página de decisão com âncoras, sem score inventado; Gestão com
  menu agrupado e uma «Equipa a trabalhar».

## 6. Elevacao, raio e movimento

- **Raio:** `--hm-radius-sm/md/lg/xl/pill` = 9/12/18/24/999 px;
  `--hm-dialog-radius` 16 px. Uso real: 12 px ×156 regras, 16 px ×29,
  50% ×28 (fotos), 999 px ×28 (pills) — o raio de card efectivo é
  18–24 px via token; literais 10/14/18/20 px são dívida registada,
  não escala nova.
- **Sombra:** `--hm-shadow-sm/md/lg` (claro com brilho interior cream;
  escuro com brilho ténue). 111 usos via token de 174 declarações;
  sombras `inset` de fio de cor são função, não elevação.
- **Movimento D3motion (v8.183.0):** uma frase antes de animar
  (quando X, Y move-se de A para B porque Z, deixando W visível;
  registo em `MOTION_SENTENCES`). Orçamentos medidos em tokens:
  press 120 ms (90–150), feedback 200 ms (160–240), label/hover
  260 ms, painel/separador 420 ms (350–550), desdobrar 700 ms
  (480–780). Congelamento 0/35/70/100% modelado em
  `scripts/teste-movimento.mjs` (opacidade ≥0,72, deslocamento ≤8px,
  PDF/print estático); troca auditada Hoje/Clubes/Campeonatos/
  Relatórios/cartões com fios e hierarquias de domínio distintas.
  Interrupção parte do estado visível: timers/callbacks velhos são
  invalidados (flash, feedback, confirmação única, quadro, count-up,
  spotlight, drag de vídeo com pointercancel a repor geometria);
  popups têm Cancelar/Fechar, fora, Escape e Tab preso. Entrada de
  painel/card uma vez, sheen/spotlight leves fora do Ao vivo.
  **Ao vivo estático:**
  `#panel-live` sem animação nem transição. `prefers-reduced-motion`
  desliga entrada, sheen, count-up e press; `prefers-reduced-transparency`
  torna superfícies opacas e tira blur; `prefers-contrast: more` reforça
  muted/bordas; `forced-colors` usa `Highlight` em selecção/foco.
- **Gradiente com tecto:** 80 gradientes no CSS (verificado ≤80), só em
  hero, sidebar, cabeçalho, bloco de data, estado e superfície glass.

## 7. Fazer / nao fazer

**Fazer:** cor semântica com texto/forma; denominador/`n` em percentagem,
ranking e mapa; confronto das duas equipas em toda a leitura; token novo
só com papel semântico e par claro/escuro medido; corrigir defeito na
causa, na app, incluindo registos; provar no aparelho em portrait e
landscape com dados reais antes de dizer «feito».

**Não fazer:** paleta nova ou tema copiado sem ordem do André; hex novo
fora de token (orçamento abaixo só desce); estado só por cor; texto
branco sobre amber/pastel; vidro transparente sobre texto; animação no
Ao vivo; esconder definição em «Avançado»; duplicar leitura em dois
sítios; inventar jogadora, minuto, amostra ou destino; pedir apagar
dados do Safari para actualizar.

**Mudança e defeito:** fotografia do André é relatório de defeito —
acreditar primeiro no ecrã dele, verificar se é nosso e corrigir a
causa. Render simulado não vê layout nem toque; publicado não é visto
(rodapé mostra a versão JS realmente carregada).

## 8. Responsivo e toque

- **Breakpoints reais:** landscape ≥900 px (sidebar; Mac/iPad deitado),
  portrait 700–1024 px (iPad em pé), ≤699/760 px (telemóvel, barra
  inferior), ≤560/480/430 px (compacto), landscape baixo ≤600 px de
  altura (Ao vivo). Claro/escuro por `prefers-color-scheme`, sem
  interruptor próprio.
- **Toque ≥44 px:** `--hm-control-min` 44 px, `-lg` 52 px; navegação
  56 px, abas 48 px, plantéis e recolha grandes. Excepções medidas e
  registadas na auditoria: dia da agenda/gestão em telemóvel estreito
  (7 colunas não cabem a 44 px de largura a 360 px; altura ≥74 px e
  detalhe ao tocar) e checkbox de 24 px dentro de etiqueta ≥44 px.
- **Print:** A4, tokens claros forçados depois do bloco canónico (antes
  ficavam mortos sob o glass e o escuro imprimia cream sobre branco),
  controlos fora, cartões sem partir.

## 9. Recibo de fidelidade e orcamentos

Extração dos valores **efectivos** de `app/css/app.css` v8.166.0
(243 558 B, sha256 `b7156106…`), resolvendo a cascata camada a camada;
nenhum valor foi inventado nem a paleta mudou.

| Medida | Antes | Depois (etapas 1+2) |
|---|---|---|
| `app.css` | 243 558 B | 241 120 B (tecto 245 000 → 242 000) |
| Definições de token | 290 em ~20 blocos `:root` | 173 em 6 blocos (canónico claro/escuro + contraste/transparência/print) |
| Hex únicos (total) | 204 | 154 |
| Hex fora de token | 561 ocorrências / 121 únicos | 505 / 110 |
| Gradientes / blur | 80 / 13 | 80 / 13 (tectos mantidos) |

- **orcamento decrescente** (ratchet em `scripts/verificar.mjs`):
  hex únicos ≤154, hardcoded fora de token ≤505 ocorrências e ≤110
  únicos. Só pode baixar; cor nova entra por token semântico ou mapeia
  um hardcoded existente — nunca sobe o tecto para acomodar.
- **O que os hardcoded restantes são** (mapeados por papel): branco de
  texto sobre fill/hero (`#fff` ×115), azuis históricos de hero/sidebar
  já substituídos pelo glass mas ainda em regras mortas (`#0a1f3d`,
  `#12335f`, `#1557a8`, `#1b2a4a`), violetas xG antigos (`#6d28d9`),
  âmbares de aviso (`#92400e`, `#b45309`, `#ffb340`, `#ff7a1a`), pastéis
  de estado (`#dbeafe`, `#fef3c7`, `#fee2e2`, `#dcfce7`) e texto de mapa
  (`#111` sobre heatmap claro, com halo). Etapa 3 pode mapear os mortos
  sem mudar aspecto; não foi feito aqui para não misturar com Floor.
- **Contraste medido** (WCAG, superfície composta sobre fundo): claro
  texto 13,96, muted 6,58, primário 6,45, adversária 6,40, acento 5,23,
  ok 5,83, violeta 6,83, foco 5,71; escuro texto 10,59, muted 7,62,
  primário 6,98, adversária 6,85, acento 6,99, ok 7,86, violeta 6,72,
  foco 6,54 — todos ≥4,5:1, calculado no verificador a cada corrida.
- **Não provado aqui:** Safari/iPad/Mac reais, screenshot baseline e
  prova no aparelho. Ver `docs/auditoria-design-etapas1-2.md`.

## Etapa 3 — cartões de análise (v8.179.0)

Arquitectura de cartões do Kickoff Lens adaptada, sem copiar visual:
comparação frente a frente com barras espelhadas e alternância
Count/Share, heat map central com modos Heat map/Zonas/Comparar/
Remates e cobertura «mapeados de total», fluxo do jogo em degraus,
eventos-evidência clicáveis (clip/timestamp ou abrir jogo) e zonas do
campo em grelha. Superfícies: Relatórios (ficha de jogo, adversário e
scouting), Campeonatos (equipa das tendências contra resto somado) e
consulta da Análise de vídeo. Pele slate/teal/sage/amber glass premium
só por tokens (`48-cartoes-analise.mjs` + classes `kick*`); sem paleta
clara plana, sem donut, sem perguntas ao vídeo com IA. Ao vivo/Foco
posse intactos e estáticos — o módulo não é importado pelo Ao vivo.
Denominadores, diferença e amostra sempre visíveis; TESTE fora.
Não provado: Safari/Mac/iPad reais e leitura premium no aparelho.
