# Auditoria design etapas 1+2 — recibos (1 Jan 2027)

Método: jakub (auditoria com valores exactos e achados ordenados) +
Hallmark (gates anti-slop, inventário manter-conteúdo-e-ligação), sem
instalar repositório nenhum, sem copiar tema/paleta, sem mudar dados,
sync ou Ao vivo. Etapa 1 consolida tokens sem mudar aspecto; etapa 2
corrige **só Floor**: contraste, foco, toque 44 px, overflow, cor nunca
sozinha. Versão não mexida (v8.166.0), nada publicado.

## Âmbito auditado

- **Ecrãs (16 painéis):** Hoje, Calendário, Vídeo, Playbook, Relatórios,
  Definições, FAQ, Jogos, Clubes, Campeonatos, Atletas, Mais, Coach OS,
  Gestão, Treino/Foco, Ao vivo — mais perfil/equipa/terminado (overlay),
  diálogo/toast e print A4.
- **Viewports pelos breakpoints reais do CSS:** Mac/iPad landscape
  ≥900 px (sidebar 232/72 px), iPad portrait 700–1024 px, telemóvel
  ≤699/760 px (barra inferior), compacto ≤560/480/430 px, landscape
  baixo (altura ≤600 px). Claro e escuro (`prefers-color-scheme`),
  `prefers-contrast`, `prefers-reduced-transparency`,
  `prefers-reduced-motion`, `forced-colors`, print.
- **Estados:** vazio (`.emptyState` em 10 módulos), erro/alerta
  (`.alert`, toast, `role=alert` no arranque), carregamento
  (`.loadingState`), nomes longos (`overflow-wrap:anywhere` em
  jogadora/equipa/calendário; chip de agenda trunca com detalhe ao
  tocar), dados reais de tamanho real nas suites de render existentes
  (plantéis 18+18, 200 eventos) — sem dados novos inventados.
- **Baseline de screenshots: não obtida.** Este subagente não opera
  browser; screenshot simulado não prova Safari. Baseline substituída
  por medidas reproduzíveis (abaixo) + verificador. Para fechar:
  capturas claro/escuro × portrait/landscape em Hoje, Calendário, Ao
  vivo (TESTE), Jogos, Clubes, Gestão e FAQ no Mac e no iPad, guardadas
  como last-good antes de qualquer etapa 3 visual.

## Etapa 1 — recibo de fidelidade

Valores efectivos extraídos resolvendo a cascata do CSS v8.166.0
(243 558 B): a identidade final já era o glass slate/teal/sage/amber
(bloco tardio), mas 290 definições de token em ~20 blocos `:root`
escondiam isso — camadas premium/redesign/foco/contraste estavam mortas
sob o glass e os testes afirmavam valores mortos (`--hm-bg:#e9eef6`,
`--hm-primary-fill:#2456c8`, `--hm-radius-lg:16px`).

| Medida | Antes | Depois |
|---|---|---|
| `app/css/app.css` | 243 558 B | 241 120 B (−2 438) |
| Blocos `:root` | ~20 | 6 (canónico claro/escuro + contraste ×2 + transparência + print) |
| Definições de token | 290 | 173 |
| Hex únicos total | 204 | 154 |
| Hex fora de token | 561 ocorrências / 121 únicos | 505 / 110 |
| Tecto CSS | 245 000 B | 242 000 B (`verificar` + `qualidade`) |

Consolidado no bloco canónico, com os valores efectivos exactos:
identidade, superfícies, papéis semânticos claro/escuro, warn/danger/
info, live selected/pending/zone, empty/loading, espaço 4–24, raio
9/12/18/24/999, sombras, fonte (Inter nomeada **sem `@font-face`** —
só se instalada; desenho real é fonte do sistema) e display Georgia,
escala de texto 11/13/14/16/18/21, controlo 44/52, diálogo, sidebar
232/72, movimento 120/220 ms + ease, aliases legados a apontar para
`--hm-*`. Tokens novos só com valor já existente: `--hm-violet-fill`
(`#5f4b9b`, para branco sobre Sub18 nos dois temas), `--hm-hero-1/2/3`
e `--hm-primary-fill-2` (paragens de gradiente já usadas),
`--hm-font-display` (Georgia já usada), `--hm-ok-bg` claro como alias
do fill (escuro mantém `#15803d`).

Orçamento decrescente no verificador (ratchet, só baixa): hex únicos
≤154, hardcoded ≤505 ocorrências/≤110 únicos, definições ≤173, blocos
`:root` ≤6, valores mortos proibidos, `@font-face` proibido.

## Etapa 2 — recibos Floor (regra / sítio / medida / correcção)

Contraste WCAG calculado sobre a superfície efectiva (composta sobre o
fundo), não sobre o token isolado. Texto normal exige ≥4,5:1.

| # | Regra | Sítio | Medida antes | Correcção |
|---|---|---|---|---|
| F1 | Contraste | `.relTone-green/amber`, `.liveKpi-green/amber` (claro) | `#16a34a` 3,30 e `#d97706` 3,19 sobre superfície | `var(--hm-ok)` 5,83 / `var(--hm-accent)` 5,23; azul/vermelho/violeta/slate idem por token |
| F2 | Contraste | `.tcKpi-green/amber`, `.pmHighlight em.ok/warn` (claro) | `#15803d`/`#b45309` 4,33/4,34 sobre superfície-2 | tokens ok/accent; overrides escuros redundantes removidos |
| F3 | Contraste | `.discWarn`, `.goalPosteLabel`, `.goalPosteBtn` (escuro) | `#b45309` 2,38 e `#92400e` 1,69 sobre superfície escura | `var(--hm-accent)` (claro 5,23 / escuro 6,99) |
| F4 | Contraste | `.agendaOther` chip | branco sobre `#b7791f` = 3,64 (texto 10,5 px) | `var(--hm-accent-fill)` = 6,38; sénior `--hm-teal` 5,12, Sub18 `--hm-violet-fill` 7,08 |
| F5 | Contraste | `.res.golo`/`#lastEvent` gradiente | branco sobre `#2b8a5e` = 4,29 | gradiente `--hm-ok-fill → #175a3a`, branco ≥6,05 |
| F6 | Contraste/print | print em tema escuro | tokens de print mortos sob o glass: cream `#f4f1e6` sobre branco forçado | tokens claros de print depois do bloco canónico + `color:#172033` no body |
| F7 | Contraste | rótulos SVG de zona (`.shotZoneValue/Label`, `.goalZoneValue/Label`) | `#111` sobre célula vazia escura (`--hm-surface-3` escuro) ≈2,9 | halo `paint-order:stroke` cream 75% (heatmap claro mantém `#111`) |
| F8 | Toque 44 | `.recoveryActions .hm-btn` | `min-height:42px` | 44 px |
| F9 | Toque 44 | `.clipEditCategories label` | `min-height:36px` | 44 px (checkbox continua 20 px dentro da etiqueta) |
| F10 | Toque 44 | `.gestaoMonthChip` (botão) | `min-height:32px` | 44 px |
| F11 | Foco | `.gestaoBoardSelected` | `outline:none`, só drop-shadow amber | `outline:3px solid var(--hm-amber)` + offset, drop-shadow mantido |
| F12 | Cor nunca sozinha | `.coverageDot` Coach OS | círculo verde/âmbar/vermelho, estado só por cor | forma por estado: círculo ok, quadrado atenção, triângulo falta (+ detalhe em texto já existente) |
| F13 | Cor nunca sozinha | chips de agenda no telemóvel | `font-size:0`, barra de cor 8 px sem texto nem forma | forma distinta: sénior pill, Sub18 cantos 2 px, outro cantos assimétricos; detalhe do dia nomeia escalão |
| F14 | Fonte única | `.tcLogoFallback`, `.calendarWhen`, hero, display | hex/Georgia literais duplicados | tokens `--hm-primary`, `--hm-slate/teal`, `--hm-hero-*`, `--hm-font-display` |

Verificado sem correcção (já Floor): foco `:focus-visible` 3 px em
botões/inputs/summary/links/`[tabindex]`/zonas SVG (stroke `--accent`
= `--hm-focus`); `outline:none` só onde há stroke substituto; selecção
com contorno + `aria-pressed`; V/E/D com letra; cartões disciplinares
com rótulo; pares pastel Golo/Defesa fixos legíveis nos dois temas;
overflow com `minmax(min(N,100%),1fr)`, `min-width:0`, `overflow-x:clip`
e tabelas em `.tableWrap`; Ao vivo estático (`#panel-live` sem animação
nem transição); reduced-motion/transparency/contrast/forced-colors com
regras próprias; contraste dos tokens canónicos ≥4,5:1 nos dois temas
(tabela em `docs/DESIGN.md` §9, calculado no verificador).

## Residuais (não corrigidos — fora de Floor ou sem prova)

1. **Hex hardcoded restantes:** 505 ocorrências/110 únicos, mapeados por
   papel em `docs/DESIGN.md` §9 — maioria em regras históricas mortas
   sob o glass (hero/sidebar azuis antigos) e branco sobre fill.
   Mapeá-los é etapa 3 (sem mudar aspecto), com o ratchet a descer.
   JS tem ainda 64 ocorrências/25 hex únicos (gráficos/quadro/campo).
2. **Raio/espaço literais:** `border-radius:12px` ×156 e espaçamentos
   literais dominam; escala de tokens existe mas a migração regra a
   regra é trabalho visual, não Floor.
3. **Dia de agenda/gestão em telemóvel estreito:** 7 colunas a 360 px
   dão ~42 px de largura por dia (<44); altura ≥74 px. Fechar exigia
   redesenhar a grelha mensal — decisão do André, não Floor silencioso.
4. **Checkbox 24 px** dentro de etiquetas ≥44 px (alvo é a etiqueta);
   `agendaLegend` é CSS sem uso no JS (legenda não renderiza).
5. **Sem screenshot baseline nem prova Safari/iPad/Mac** — ver âmbito.
   Publicado ≠ visto continua a valer para a próxima versão.
6. Tokens definidos e não usados (`--hm-info-*`, `--hm-color-*`,
   `--hm-cream/mint/sage`, `--hm-map-max`, `--hm-space-6`,
   `--hm-text-2xl`): identidade/escala documentadas, mantidas de
   propósito; apagar é decisão de etapa 3.

## Ficheiros

- `app/css/app.css` — tokens consolidados + correcções F1–F14.
- `docs/DESIGN.md` — 9 secções da identidade própria + recibo.
- `docs/auditoria-design-etapas1-2.md` — este relatório.
- `scripts/verificar.mjs` — ratchet hex, fonte única, contraste
  calculado, Floor, DESIGN 9 secções; agulhas históricas actualizadas
  para valores efectivos.
- `scripts/qualidade.mjs` — tecto CSS 245 000 → 242 000 B.
- `teste-app.js` — agulhas de valor efectivo + check design etapas1+2.

Sem alteração a dados, sync, live, versão ou publicação.
