// handball_muse gestao modulos: sessoes, disponibilidade e
// desenvolvimento + shell generica (lista/formulario) e API publica
// GESTAO_MODULE_TABS/gestaoModuleHtml/bindGestaoModules. Biblioteca/
// quadro em 41b, operacao/comunicacao/relatorios/arquivo em 41c,
// estado/helpers partilhados em 41a. Sem mudar comportamento/API.
import { domainFn, save, renderGestaoTab, gestaoPdfBlob, todayIso, uid, ESCALOES, CONFIG, book, persist, download, copyText, athleteKeyOf, athleteOptions, parseBlocks, serializeBlocks, sessionLoad, availabilityStatus, serializeAttempts, parseChecklist, serializeChecklist, fieldHtml, formExtrasHtml, versionOf, cipaOfAthleteKey, individualReportText, csvPreview, csvPreviewHtml, consumeOpenRecord, startEdit, syncBlocksFromDom, syncAttemptsFromDom, syncChecklistFromDom, syncSessionParticipantsFromDom, ctx, registerModule, escHtml, semAcentos, seasonOf, mostrarMensagem, confirmarNaApp, HandballGestao, gestaoAddDays, gestaoWeekMonday, GESTAO_MODULE_TABS, S, selectedTeams, selectedEscaloes, selectedSeason, ensureSelectedEscalao, inSelection, visibleRows } from "./41a-gestao-modulos-base.mjs?v=v8.139.0";
import { libraryRows, libraryPanelHtml, boardHtml, bindBiblioteca,
bindQuadro } from "./41b-gestao-biblioteca-quadro.mjs?v=v8.139.0";
import { communicationPanelHtml, reportsHtml, archiveHtml,
bindOperacaoComunicacao, bindRelatoriosArquivo }
from "./41c-gestao-operacao-relatorios.mjs?v=v8.139.0";
export { GESTAO_MODULE_TABS };
function sessionsPanelHtml(){S.duplicateWeekEscalao=ensureSelectedEscalao(S.duplicateWeekEscalao);
const templates=visibleRows(book().templates).filter(r=>!r.archived);
const byEsc=esc=>templates.filter(r=>r.escalao===esc);
const templateRows=rows=>rows.map(r=>`
<article class="gestaoAgendaRow"><div><b>${r.kind==="modelo-microciclo"?"Modelo microciclo":"Modelo"}</b><span>${escHtml(r.escalao)}</span></div>
<div class="gestaoEvent"><strong>${escHtml(r.title)}</strong><small>${escHtml(r.objective||"")} · ${r.kind==="modelo-microciclo"?(r.packageItems||[]).length+" sessão(ões) na semana":parseBlocks(r.blocks).length+" bloco(s)"}</small>
<span class="row"><button class="hm-btn" data-gm-use-template="${escHtml(r.id)}">Usar modelo ${r.kind==="modelo-microciclo"?"esta semana":"hoje"}</button>
<button class="hm-btn" data-gm-delete="templates:${escHtml(r.id)}">Apagar modelo</button></span>
</div></article>`).join("");
return `<p class="hint">Session Builder: blocos estruturados (arrastar ⠿), ligação a evento/treino, presenças/minutos/RPE e previsto vs realizado por bloco. Modelo/duplicar nunca copia realizado e repetir o clique não duplica.</p>
<div class="row"><label>Escalão duplicar semana<select id="gm-dup-week-escalao">
${selectedEscaloes().map(e=>`<option ${S.duplicateWeekEscalao===e?"selected":""}>${e}</option>`).join("")}</select></label>
<button class="hm-btn" data-gm-duplicate-week>Duplicar semana +7 dias (só este escalão)</button>
<button class="hm-btn" data-gm-microcycle-template>Guardar semana como modelo microciclo</button></div>
${templates.length?selectedEscaloes().map(esc=>byEsc(esc).length?
  `<section data-gestao-escalao-group="${escHtml(esc)}"><h4>Modelos · ${escHtml(esc)}</h4>
   <div class="gestaoList">${templateRows(byEsc(esc))}</div></section>`:"").join(""):""}`;}
function developmentSeries(escalao,athlete,indicator){
const cipa=cipaOfAthleteKey(athlete);
const fromDomain=cipa||!athlete?domainFn("gestaoDevelopmentSeries",
  visibleRows(book().development),cipa,indicator):undefined;
const rows=Array.isArray(fromDomain)?fromDomain:
  Array.isArray(fromDomain?.points)?fromDomain.points:
  Array.isArray(fromDomain?.series)?fromDomain.series:null;
if(rows&&rows.length)return rows.map(r=>({date:r.date||r.data||"",
  value:Number(r.value??r.valor),unit:r.unit||r.unidade||"",title:r.title||"",
  nome:r.nome||"",indicator:r.indicator||indicator,kind:r.kind,
  escalao:r.escalao,protocol:r.protocol||"",conditions:r.conditions||"",
  position:r.position||"",direction:r.direction||""}))
  .filter(r=>r.date&&Number.isFinite(r.value)&&
    ["teste","avaliacao"].includes(r.kind||"teste")&&
    (!r.escalao||r.escalao===escalao)&&
    (!S.devView.position||r.position===S.devView.position))
  .sort((a,b)=>a.date.localeCompare(b.date));
return [];}
function seriesChartHtml(points){
if(points.length<2)return `<p class="hint">Gráfico de evolução precisa de pelo menos 2 pontos (amostra actual: ${points.length}).</p>`;
const w=640,h=220,pad=44;
const values=points.map(p=>p.value);
let min=Math.min(...values),max=Math.max(...values);
if(min===max){min-=1;max+=1;}
const x=i=>pad+i*(w-pad*2)/(points.length-1);
const y=v=>h-pad-(v-min)*(h-pad*2)/(max-min);
const line=points.map((p,i)=>x(i).toFixed(1)+","+y(p.value).toFixed(1)).join(" ");
return `<svg class="gestaoChart" viewBox="0 0 ${w} ${h}" role="img"
  aria-label="Gráfico de evolução, ${points.length} pontos">
  <line x1="${pad}" y1="${h-pad}" x2="${w-pad}" y2="${h-pad}" class="gestaoChartAxis"/>
  <line x1="${pad}" y1="${pad}" x2="${pad}" y2="${h-pad}" class="gestaoChartAxis"/>
  <polyline points="${line}" class="gestaoChartLine"/>
  ${points.map((p,i)=>`<circle cx="${x(i)}" cy="${y(p.value)}" r="5" class="gestaoChartDot">
    <title>${escHtml(p.date)} · ${escHtml(p.value)} ${escHtml(p.unit)}${p.protocol?" · "+escHtml(p.protocol):""}${p.conditions?" · "+escHtml(p.conditions):""}</title></circle>
    <text x="${x(i)}" y="${y(p.value)-10}" text-anchor="middle" class="gestaoChartText">${escHtml(p.value)}</text>
    <text x="${x(i)}" y="${h-pad+18}" text-anchor="middle" class="gestaoChartText">${escHtml(p.date.slice(5))}</text>`).join("")}
  <text x="${pad}" y="20" class="gestaoChartText">máx ${escHtml(max)} · mín ${escHtml(min)} · n=${points.length}</text>
  </svg>`;}
function comparisonHtml(escalao,indicator,athlete){
if(!indicator)return `<p class="hint">Escolhe indicador para comparar dentro do escalão, sempre com amostra.</p>`;
const fromDomain=domainFn("gestaoComparison",visibleRows(book().development),
  {escalao,title:indicator,position:S.devView.position||""});
if(fromDomain&&typeof fromDomain==="object"&&Number.isFinite(fromDomain.n)){
  if(!fromDomain.n)return `<p class="hint">Sem valores para ${escHtml(indicator)} em ${escHtml(escalao)} (amostra 0).</p>`;
  const cipa=cipaOfAthleteKey(athlete);
  const mine=(fromDomain.rows||[]).find(r=>cipa&&String(r.cipa)===cipa);
  const fmt=v=>v==null?"—":Math.round(v*100)/100;
  return `<p><b>Comparação ${escHtml(escalao)} · ${escHtml(indicator)}:</b>
    amostra n=${fromDomain.n} atleta(s) (último valor de cada uma) ·
    média ${fmt(fromDomain.mean)} · mediana ${fmt(fromDomain.median)} ·
    desvio ${fmt(fromDomain.sd)} · mín ${fmt(fromDomain.min)} · máx ${fmt(fromDomain.max)}${
    mine?` · atleta escolhida ${mine.value} (posição ${mine.rank}/${fromDomain.n}, percentil ${mine.percentile})`:""}.
    Só dentro do escalão${S.devView.position?" e da posição "+escHtml(S.devView.position):""}; ${fromDomain.sampleWarning?escHtml(fromDomain.sampleWarning)+"; ":""}sem amostra não há conclusão. Melhor: ${fromDomain.direction==="min"?"menor":"maior"} valor.</p>`;}
return `<p class="hint">Sem valores para ${escHtml(indicator)} em ${escHtml(escalao)} (amostra 0).</p>`;}
function developmentPanelHtml(){S.devView.escalao=ensureSelectedEscalao(S.devView.escalao);
const athletes=athleteOptions().filter(a=>!a.escaloes?.length||
  a.escaloes.includes(S.devView.escalao));
if(S.devView.athlete&&!athletes.some(a=>athleteKeyOf(a)===S.devView.athlete))
  S.devView.athlete="";
const devRows=visibleRows(book().development).filter(r=>!r.archived&&
  r.escalao===S.devView.escalao);
const indicators=[...new Set(devRows.map(r=>r.indicator||r.title)
  .filter(Boolean))].sort();
if(!indicators.includes(S.devView.indicator))
  S.devView.indicator=indicators[0]||"";
const positions=[...new Set(devRows.map(r=>r.position).filter(Boolean))].sort();
if(!S.devView.athlete&&S.devView.indicator){
  const latest=devRows.filter(r=>["teste","avaliacao"].includes(r.kind)&&
    (r.indicator===S.devView.indicator||r.title===S.devView.indicator))
    .sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
  if(latest)S.devView.athlete=athleteKeyOf(latest);}
// Grafico so da atleta escolhida: serie do escalao inteiro misturava
// atletas diferentes na mesma linha. Sem atleta, comparacao abaixo.
const points=S.devView.athlete?
  developmentSeries(S.devView.escalao,S.devView.athlete,S.devView.indicator):[];
const warnings=athletes.map(a=>{const n=devRows.filter(r=>
  r.kind==="objectivo"&&athleteKeyOf(r)===athleteKeyOf(a)&&
  !["fechado","arquivado","atingido"].includes(r.status)).length;
  return n&&(n<2||n>4)?a.nome+": "+n+" objectivo(s) em "+S.devView.escalao:null;})
  .filter(Boolean);
const athleteName=athletes.find(a=>athleteKeyOf(a)===S.devView.athlete)?.nome||"";
return `<div class="filters">
<label>Escalão<select id="dev-escalao">${selectedEscaloes().map(e=>`<option ${S.devView.escalao===e?"selected":""}>${e}</option>`).join("")}</select></label>
<label>Atleta<select id="dev-athlete"><option value="">Escolher atleta (gráfico individual)</option>
${athletes.map(a=>`<option value="${escHtml(athleteKeyOf(a))}" ${S.devView.athlete===athleteKeyOf(a)?"selected":""}>${a.numero??"—"} ${escHtml(a.nome)}${a.posicao?" · "+escHtml(a.posicao):""}</option>`).join("")}</select></label>
<label>Indicador<select id="dev-indicator"><option value="">Escolher indicador</option>
${indicators.map(i=>`<option ${S.devView.indicator===i?"selected":""}>${escHtml(i)}</option>`).join("")}</select></label>
<label>Posição (comparação)<select id="dev-position"><option value="">Todas as posições do escalão</option>
${positions.map(x=>`<option ${S.devView.position===x?"selected":""}>${escHtml(x)}</option>`).join("")}</select></label>
<label class="gestaoCalled"><input type="checkbox" id="dev-archived" ${S.showArchived.desenvolvimento?"checked":""}> Mostrar arquivados</label>
</div>
${warnings.length?`<p class="gestaoWarning">⚠ Fora do intervalo 2–4 objectivos neste escalão: ${warnings.map(escHtml).join("; ")}.</p>`:""}
<h4>Evolução ${S.devView.indicator?"· "+escHtml(S.devView.indicator):""}${athleteName?" · "+escHtml(athleteName):""} (n=${points.length})</h4>
${S.devView.athlete?seriesChartHtml(points):
  '<p class="hint">Escolhe uma atleta para o gráfico de evolução; sem atleta não se mistura a série de várias atletas numa linha.</p>'}
${points.length?`<ul class="gestaoContextList">${points.map(pt=>
  `<li>${escHtml(pt.date)} · <b>${escHtml(pt.value)} ${escHtml(pt.unit)}</b>${pt.position?" · "+escHtml(pt.position):""}${pt.protocol?" · protocolo: "+escHtml(pt.protocol):""}${pt.conditions?" · condições: "+escHtml(pt.conditions):""}</li>`).join("")}</ul>`:""}
${comparisonHtml(S.devView.escalao,S.devView.indicator,S.devView.athlete)}
<p class="hint">Comparação só dentro do escalão${S.devView.position?" e da posição":""}, último valor de cada atleta, sempre com amostra. Ligações a exercícios/Playbook/YouTube/estatística são contexto, sem causalidade.</p>
<div class="row"><button class="hm-btn" data-dev-report ${S.devView.athlete?"":"disabled"}>Relatório individual 1 página (copiar)</button>
<button class="hm-btn" data-dev-report-pdf ${S.devView.athlete?"":"disabled"}>Relatório individual PDF (1 página)</button></div>
<label>Importar CSV (separador ; ou ,; cabeçalhos PT mapeados: titulo;escalao;equipa;data;atleta;indicador;valor;unidade;protocolo;posicao;tipo_teste;direccao)
<textarea id="gm-csv" rows="3" placeholder="titulo;escalao;equipa;data;atleta;indicador;valor;unidade"></textarea></label>
<label>Ou ficheiro CSV<input type="file" id="gm-csv-file" accept=".csv,text/csv,text/plain"></label>
<button class="hm-btn" data-gm-preview-csv>Pré-visualizar e validar CSV</button>
${csvPreviewHtml(S.devCsvPreview,'data-gm-import-csv="1"')}`;}
function recordRowHtml(tab,r){
const highlighted=S.highlightRecord&&S.highlightRecord.collection===CONFIG[tab].collection&&
  S.highlightRecord.id===r.id;
let extra="";
if(tab==="sessoes"){const load=sessionLoad(r);
  extra=`<small>Blocos ${load.done}/${load.blocks} feitos · omitidos ${load.omitted} ·
  minutos previsto ${load.plannedMin} / realizado ${load.actualMin} ·
  carga prevista ${load.planned} / realizada ${load.actual} (min×intensidade)</small>
  ${r.attachTo?`<small>Ligação: ${escHtml(r.attachTo)}</small>`:""}`;}
if(tab==="disponibilidade")extra=`<small>Estado derivado: <b>${escHtml(availabilityStatus(r,todayIso()))}</b>
  ${r.returnDate?" · retorno "+escHtml(r.returnDate):""}${r.restriction?" · "+escHtml(r.restriction):""}</small>`;
if(tab==="desenvolvimento")extra=`<small>${escHtml([r.area,r.testType,r.position,
  r.dueDate?"prazo "+r.dueDate:"",r.reviewDate?"revisão "+r.reviewDate:"",
  r.protocol,r.conditions,r.attachTo?"ligação "+r.attachTo:"",
  r.statRef?"estatística "+r.statRef:""].filter(Boolean).join(" · "))}</small>
  ${r.attempts?`<small>Tentativas: ${escHtml(String(r.attempts).replace(/\n/g,"; "))} · melhor (${r.direction==="min"?"menor":"maior"}): ${escHtml(r.value??"—")} ${escHtml(r.unit||"")}</small>`:""}
  ${Array.isArray(r.formData)&&r.formData.length?`<small>Formulário: ${r.formData.map(q=>escHtml((q.question||"")+" = "+(q.answer||""))).join("; ")}</small>`:""}`;
if(tab==="biblioteca")extra=`<small>${escHtml(r.category||"sem categoria")} · v${versionOf(r)} · ${escHtml(r.season||"")} · ${escHtml(r.teamName||"")} · ${escHtml(r.date||"")}
  ${r.favourite?"★ favorito":""}${r.parentId?" · versão anterior guardada":""}${r.attachTo?" · anexado a "+escHtml(r.attachTo):""} · metadados offline, ficheiro online</small>
  ${r.imageUrl?`<img class="gestaoLibThumb" src="${escHtml(r.imageUrl)}" alt="Imagem de ${escHtml(r.title)}" loading="lazy">`:""}`;
if(tab==="operacao"){const items=Array.isArray(r.checklistItems)&&r.checklistItems.length?
  r.checklistItems.map(i=>({done:!!(i.done||i.checked),text:i.title||i.label||i.text||""})):
  parseChecklist(r.notes);
  const done=items.filter(i=>i.done).length;
  extra=`${items.length?`<small>Checklist ${done}/${items.length} feitos</small>
  <span class="gestaoChecklistInline">${items.map((item,i)=>`
    <label class="gestaoCalled"><input type="checkbox" data-op-check="${escHtml(r.id)}:${i}" ${item.done?"checked":""}>
    <span class="${item.done?"gestaoDone":""}">${escHtml(item.text)}</span></label>`).join("")}</span>`:""}
  ${r.attachTo?`<small>Evento: ${escHtml(r.attachTo)}</small>`:""}
  <small>${escHtml([r.documentType,r.dueDate?"validade/prazo "+r.dueDate:"",
    r.alertDays!=null?"alerta "+r.alertDays+"d":"",
    r.size?"tam. "+r.size:"",r.quantity?"qtd "+r.quantity:"",
    r.deliveredQty?"entregue "+r.deliveredQty+(r.deliveredAt?" "+r.deliveredAt:""):"",
    r.returnedQty?"devolvido "+r.returnedQty+(r.returnedAt?" "+r.returnedAt:""):"",
    r.transport?"transporte "+r.transport:"",r.meal?"refeição "+r.meal:"",
    r.lodging?"alojamento "+r.lodging:"",r.material?"material "+r.material:"",
    r.arrivalTime?"chegada "+r.arrivalTime:""].filter(Boolean).join(" · "))}</small>`;}
if(tab==="comunicacao")extra=`<small>${escHtml(r.channel||"")}${r.group?" · "+escHtml(r.group):""}
  ${r.sentAt?" · enviado em "+escHtml(String(r.sentAt).slice(0,10)):" · por enviar"}</small>`;
return `<article class="gestaoAgendaRow ${highlighted?"gestaoHighlight":""}"
  data-gestao-record="${escHtml(CONFIG[tab].collection)}:${escHtml(r.id)}">
<div><b>${escHtml(r.date||r.dueDate||"sem data")}</b><span>${escHtml(r.escalao)} · ${escHtml(r.status)}</span></div>
<div class="gestaoEvent"><strong>${escHtml(r.title)}</strong>
<small>${escHtml([r.kind,r.nome,r.objective,r.category,r.restriction,
  r.value!=null?r.value+" "+(r.unit||""):"",r.responsible].filter(Boolean).join(" · "))}</small>
${extra}
${r.url?`<a href="${escHtml(r.url)}" target="_blank" rel="noopener noreferrer">Abrir Drive/documento (online)</a>`:""}
${r.videoUrl?`<a href="${escHtml(r.videoUrl)}" target="_blank" rel="noopener noreferrer">Abrir YouTube (online)</a>`:""}
<span class="row">
<button class="hm-btn" data-gm-edit="${tab}:${escHtml(r.id)}">Editar</button>
<button class="hm-btn" data-gm-delete="${tab}:${escHtml(r.id)}">Apagar</button>
<button class="hm-btn" data-gm-export="${tab}:${escHtml(r.id)}">Exportar texto/PDF</button>
${tab==="sessoes"?`<button class="hm-btn" data-gm-template="${escHtml(r.id)}">Guardar esta sessão como modelo</button>
<button class="hm-btn" data-gm-duplicate="${tab}:${escHtml(r.id)}">Duplicar sessão</button>`:""}
${["desenvolvimento","biblioteca"].includes(tab)?`<button class="hm-btn" data-gm-archive="${tab}:${escHtml(r.id)}">${r.archived?"Desarquivar":"Arquivar"}</button>`:""}
${tab==="biblioteca"?`<button class="hm-btn" data-lib-favourite="${escHtml(r.id)}" aria-pressed="${!!r.favourite}">${r.favourite?"★ Favorito":"☆ Favorito"}</button>
<button class="hm-btn" data-gm-duplicate="${tab}:${escHtml(r.id)}">Duplicar</button>
<button class="hm-btn" data-lib-new-version="${escHtml(r.id)}">Versão nova</button>`:""}
${tab==="disponibilidade"&&r.status!=="fechado"?`<button class="hm-btn" data-disp-close="${escHtml(r.id)}">Fechar episódio hoje</button>`:""}
${tab==="disponibilidade"&&r.status==="fechado"?`<button class="hm-btn" data-disp-reopen="${escHtml(r.id)}">Reabrir episódio</button>`:""}
${tab==="operacao"&&r.kind==="equipamento"?`<button class="hm-btn" data-op-equipment="${escHtml(r.id)}:entregue">Entregue</button>
<button class="hm-btn" data-op-equipment="${escHtml(r.id)}:devolvido">Devolvido</button>`:""}
</span></div></article>`;}
function moduleHtml(tab){
const cfg=CONFIG[tab];
let rows=visibleRows(book()[cfg.collection]).filter(r=>!r.archived||
  S.showArchived[tab]);
if(tab==="biblioteca")rows=libraryRows();
const mf=S.moduleFilter;
if(mf&&(mf.escalao||mf.teamEntityId||mf.season)){
  rows=rows.filter(r=>(!mf.escalao||r.escalao===mf.escalao)&&
    (!mf.teamEntityId||!r.teamEntityId||r.teamEntityId===mf.teamEntityId)&&
    (!mf.season||!r.season||r.season===mf.season));}
if(tab==="disponibilidade"){
  const f=S.availabilityFilters;
  rows=visibleRows(book().availability).filter(r=>f.history?!r.archived:!r.archived&&r.status!=="fechado")
    .filter(r=>(!f.escalao||r.escalao===f.escalao)&&
      (!f.status||r.status===f.status)&&
      (!f.q||semAcentos([r.nome,r.title,r.escalao].join(" ")).toLowerCase()
        .includes(semAcentos(f.q).toLowerCase())));}
const e=S.editingModule?.tab===tab?S.editingModule.record:null;
return `<section class="gestaoModule"><div class="gestaoRosterHead"><h3>${cfg.title}</h3>
<button class="hm-btn" data-gm-new="${tab}">Novo registo</button></div>
${tab==="sessoes"?sessionsPanelHtml():""}
${mf&&(mf.escalao||mf.teamName)?`<p class="gestaoWarning">Filtro do atalho: ${escHtml(mf.teamName||"equipa")} · ${escHtml(mf.escalao||"")} ${escHtml(mf.season||"")} — ${rows.length} registo(s). <button type="button" class="hm-btn" data-gm-clear-filter>Limpar filtro</button></p>`:""}
${tab==="disponibilidade"?`<p class="hint">Sem diagnóstico, tratamento, medicação ou documentos clínicos. Episódio vale em todos os escalões; convocatória e sessão avisam, incluir continua decisão tua. Exportação omite zona/restrição/nota.</p>
<div class="filters"><label>Escalão<select id="disp-escalao"><option value="">Equipas seleccionadas separadas</option>
${selectedEscaloes().map(e=>`<option ${S.availabilityFilters.escalao===e?"selected":""}>${e}</option>`).join("")}</select></label>
<label>Estado<select id="disp-status"><option value="">Todos</option>
${["limitada","indisponivel","em-retorno","disponivel","fechado"].map(x=>`<option ${S.availabilityFilters.status===x?"selected":""}>${x}</option>`).join("")}</select></label>
<label>Procurar atleta<input id="disp-q" value="${escHtml(S.availabilityFilters.q)}"></label>
<label><input type="checkbox" id="disp-history" ${S.availabilityFilters.history?"checked":""}> Mostrar histórico (fechados)</label></div>`:""}
${tab==="desenvolvimento"?developmentPanelHtml():""}
${tab==="biblioteca"?libraryPanelHtml():""}
${tab==="comunicacao"?communicationPanelHtml():""}
${e?`<form class="gestaoForm" data-gm-form="${tab}"><h4>${e.id?"Editar":"Novo"} · ${cfg.title}</h4>
<div class="filters">
<label>Tipo<select id="gm-kind">${cfg.kinds.map(k=>`<option ${e.kind===k?"selected":""}>${k}</option>`).join("")}</select></label>
${fieldHtml("title","Título","text",e.title)}
<label>Equipa seleccionada<select id="gm-teamEntity">${selectedTeams().map(t=>
  `<option value="${escHtml(t.teamEntityId)}" ${e.teamEntityId===t.teamEntityId?"selected":""}>${escHtml(t.teamEntityName||t.teamName)} · ${escHtml(t.escalao)} · ${escHtml(selectedSeason())}</option>`).join("")}</select></label>
${fieldHtml("date","Data","date",e.date||todayIso())}
<label>Estado<select id="gm-status">${["activo","em-curso","atingido","planeado","fechado","limitada","indisponivel","em-retorno","disponivel","entregue","devolvido","arquivado"].map(x=>`<option ${e.status===x?"selected":""}>${x}</option>`).join("")}</select></label>
${cfg.fields.map(([n,l,t])=>fieldHtml(n,l,t,
  n==="sentAt"&&e.sentAt?String(e.sentAt).slice(0,10):e[n])).join("")}
${formExtrasHtml(tab,e)}
<label><input type="checkbox" id="gm-favourite" ${e.favourite?"checked":""}> Favorito</label>
<label><input type="checkbox" id="gm-archived" ${e.archived?"checked":""}> Arquivar</label></div>
<div class="row"><button class="hm-btn hm-btn-primary" type="submit">Guardar</button>
<button class="hm-btn" type="button" data-gm-cancel>Cancelar</button></div></form>`:""}
${rows.length?[...new Set(rows.map(r=>r.escalao||"sem escalão"))].sort()
  .map(esc=>`<section data-gestao-escalao-group="${escHtml(esc)}"><h4>${escHtml(esc)} · ${rows.filter(r=>(r.escalao||"sem escalão")===esc).length} registo(s)</h4>
  <div class="gestaoList">${rows.filter(r=>(r.escalao||"sem escalão")===esc).map(r=>recordRowHtml(tab,r)).join("")}</div></section>`).join("")
:'<p class="emptyState">Sem registos neste filtro. Cria o primeiro; sénior e Sub18 ficam separados pelo escalão.</p>'}</section>`;}
export function gestaoModuleHtml(tab){
consumeOpenRecord();
if(tab==="quadro")return boardHtml();
if(tab==="relatorios")return reportsHtml();
if(tab==="arquivo")return archiveHtml();
return CONFIG[tab]?moduleHtml(tab):"";}
export function bindGestaoModules(panel,openTab){
panel.querySelectorAll("[data-gm-new]").forEach(b=>b.onclick=()=>{
  startEdit(b.dataset.gmNew,null);renderGestaoTab();});
panel.querySelectorAll("[data-gm-cancel]").forEach(b=>b.onclick=()=>{
  S.editingModule=null;S.sessionBlocks=S.devAttempts=S.checklistItems=null;renderGestaoTab();});
panel.querySelectorAll("[data-gm-edit]").forEach(b=>b.onclick=()=>{
  const[tab,id]=b.dataset.gmEdit.split(":");
  const collection=CONFIG[tab]?.collection||tab;
  startEdit(tab,book()[collection].find(r=>r.id===id));renderGestaoTab();
  document.querySelector(".gestaoForm")?.scrollIntoView({behavior:"smooth",block:"start"});});
panel.querySelectorAll("[data-gm-delete]").forEach(b=>b.onclick=async()=>{
  const[tab,id]=b.dataset.gmDelete.split(":");
  const collection=CONFIG[tab]?.collection||tab;
  if(await confirmarNaApp("Apagar este registo de gestão? Fica tombstone para sincronização."))
    persist(HandballGestao.removeGestaoRecord(book(),collection,id));});
panel.querySelectorAll("[data-gm-archive]").forEach(b=>b.onclick=()=>{
  const[tab,id]=b.dataset.gmArchive.split(":");
  const collection=CONFIG[tab].collection;
  const r=book()[collection].find(x=>x.id===id);if(!r)return;
  persist(HandballGestao.upsertGestaoRecord(book(),collection,
    {...r,archived:!r.archived,
     status:!r.archived?"arquivado":(r.status==="arquivado"?"activo":r.status)},
    null,ctx.store.deviceId));
  mostrarMensagem(r.archived?"Registo desarquivado.":"Registo arquivado (reversível em Mostrar arquivados).");});
panel.querySelectorAll("[data-gm-duplicate]").forEach(b=>b.onclick=()=>{
  const[tab,id]=b.dataset.gmDuplicate.split(":");
  const collection=CONFIG[tab].collection;
  const source=book()[collection].find(r=>r.id===id);if(!source)return;
  if(tab==="sessoes"){
    const copy=HandballGestao.gestaoSessionCopy(source,{date:todayIso(),
      copyKey:"duplicar:"+source.id+":"+todayIso(),title:source.title+" (cópia)"});
    if(book().sessions.some(r=>r.id===copy.id))
      return mostrarMensagem("Cópia já existe hoje; não dupliquei.");
    persist(HandballGestao.upsertGestaoRecord(book(),collection,copy,null,ctx.store.deviceId));
    return mostrarMensagem("Sessão duplicada sem realizado.");}
  persist(HandballGestao.upsertGestaoRecord(book(),collection,
    {...source,id:uid(tab),title:source.title+" (cópia)",date:todayIso(),
     archived:false,status:source.status==="arquivado"?"activo":source.status,
     parentId:source.id},null,ctx.store.deviceId));
  mostrarMensagem("Registo duplicado.");});
panel.querySelectorAll("[data-gm-export]").forEach(b=>b.onclick=()=>{
  const[tab,id]=b.dataset.gmExport.split(":");
  const r=book()[CONFIG[tab].collection].find(x=>x.id===id);if(!r)return;
  const textValue=tab==="disponibilidade"?
    [r.nome,r.escalao,r.status,"início "+(r.start||r.date||""),
     r.returnDate?"retorno previsto "+r.returnDate:"sem data de retorno",
     r.end?"fecho "+r.end:""].filter(Boolean).join("\n"):
    [r.title,r.escalao,r.date,r.objective||r.message||r.description||r.notes||"",
    r.blocks?"Blocos:\n"+r.blocks:"",r.attempts?"Tentativas:\n"+r.attempts:""]
    .filter(Boolean).join("\n");
  copyText(textValue);
  download("gestao-"+semAcentos(r.title)+".pdf",gestaoPdfBlob(textValue),"application/pdf");});
panel.querySelectorAll("[data-gm-form]").forEach(form=>form.onsubmit=ev=>{
  ev.preventDefault();const tab=form.dataset.gmForm,cfg=CONFIG[tab],e=S.editingModule.record;
  const get=id=>panel.querySelector("#gm-"+id)?.value??e[id]??"";
  syncBlocksFromDom(panel);syncAttemptsFromDom(panel);syncChecklistFromDom(panel);syncSessionParticipantsFromDom(panel);
  const team=selectedTeams().find(t=>
    t.teamEntityId===panel.querySelector("#gm-teamEntity")?.value);
  if(!team){mostrarMensagem("Escolhe primeiro uma equipa em As minhas equipas "+selectedSeason()+".");return;}
  const record={...e,id:e.id||uid(tab),kind:get("kind"),title:get("title"),
    escalao:team.escalao,escalaoBase:team.escalaoBase,genero:team.genero,
    teamName:team.clubName||team.teamName,teamEntityId:team.teamEntityId,
    teamEntityName:team.teamEntityName,clubId:team.clubId,clubName:team.clubName,
    countryId:team.countryId,countryName:team.countryName,
    season:selectedSeason(),date:get("date"),status:get("status"),
    favourite:panel.querySelector("#gm-favourite")?.checked,
    archived:panel.querySelector("#gm-archived")?.checked};
  cfg.fields.forEach(([name])=>record[name]=get(name));
  const attach=panel.querySelector("#gm-attachTo");
  if(attach)record.attachTo=attach.value;
  const athleteSelect=panel.querySelector("#gm-athlete");
  if(athleteSelect&&athleteSelect.value!==""){
    const athlete=athleteOptions().find(a=>
      athleteKeyOf(a)===athleteSelect.value);
    if(athlete){record.nome=athlete.nome;record.cipa=athlete.cipa;
      record.numero=athlete.numero;
      if(athlete.posicao&&!record.position)record.position=athlete.posicao;
      if(athlete.teamName&&!record.teamName)record.teamName=athlete.teamName;}}
  if(tab==="sessoes"){
    record.blocks=serializeBlocks(S.sessionBlocks||[]);
    const load=sessionLoad(record);
    if(!Number(record.durationMin))record.durationMin=load.plannedMin;
    record.trainingId=String(record.attachTo||"").startsWith("treino:")?
      record.attachTo.slice(7):record.trainingId||"";
    record.eventId=String(record.attachTo||"").startsWith("evento:")?
      record.attachTo.slice(7):record.eventId||"";
    record.blocksData=(S.sessionBlocks||[]).map(b=>({kind:b.type,title:b.exercise,
      durationMin:Number(b.minutes)||0,sets:b.series,groups:b.groups,
      material:b.material,intensity:Number(b.intensity)||0,criteria:b.criteria,
      playbook:b.playbook,status:b.state,actualMinutes:b.actualMinutes,
      actualIntensity:b.actualIntensity,ref:b.ref,
      libraryId:b.ref.startsWith("biblioteca:")?b.ref.slice(11):"",
      playbookId:b.ref.startsWith("playbook:")?b.ref.slice(9):""}));
    record.planned={durationMin:load.plannedMin,load:load.planned};
    record.actual=load.done?{durationMin:load.actualMin,load:load.actual}:null;
    record.participants=(S.sessionParticipants||[]).map(p=>({...p}));
    if(record.kind==="plano-individual"&&!record.nome){
      mostrarMensagem("Plano individual exige atleta escolhida no selector.");return;}
    if(record.kind!=="plano-individual"&&athleteSelect?.value===""){
      record.nome="";record.cipa="";record.numero=null;}
    const prov=S.focusProvenance;
    if(prov&&record.objective===prov.text){
      record.focusSource=prov.source;record.focusGameId=prov.gameId||"";
      record.focusSample=prov.sample??null;}
    else{record.focusSource=record.objective?"manual":"";
      record.focusGameId="";record.focusSample=null;}}
  if(tab==="desenvolvimento"){
    record.attempts=serializeAttempts(S.devAttempts||[]);
    const gv=id=>panel.querySelector("#gm-"+id)?.value??"";
    record.position=gv("position")||record.position||"";
    record.area=gv("area");record.testType=gv("testType");
    record.direction=gv("direction")||"max";
    record.reviewDate=gv("reviewDate");record.conditions=gv("conditions");
    record.videoUrl=gv("videoUrl");record.statRef=gv("statRef");
    record.formData=gv("formData").split("\n").map(l=>l.trim()).filter(Boolean)
      .map(l=>{const i=l.indexOf("=");
        return i<0?{question:l,answer:""}:
          {question:l.slice(0,i).trim(),answer:l.slice(i+1).trim()};});
    const scale=panel.querySelector("#gm-scale")?.value;
    if(record.kind==="avaliacao"&&scale){
      if(!record.unit)record.unit=scale;
      if(!String(record.protocol||"").includes("escala"))
        record.protocol=[record.protocol,"escala "+scale].filter(Boolean).join(" · ");
      if(scale==="1-5"){record.scaleMin=1;record.scaleMax=5;}
      if(scale==="1-10"){record.scaleMin=1;record.scaleMax=10;}}
    record.attemptsData=(S.devAttempts||[]).map(a=>({value:a.value===""?null:Number(a.value),
      unit:a.unit||record.unit||"",valid:a.valid,note:a.note}));
    record.links=[record.attachTo,record.videoUrl,record.statRef]
      .filter(Boolean);
    record.libraryId=String(record.attachTo||"").startsWith("biblioteca:")?
      record.attachTo.slice(11):"";
    record.playbookId=String(record.attachTo||"").startsWith("playbook:")?
      record.attachTo.slice(9):"";
    const valid=(S.devAttempts||[]).filter(a=>a.valid&&a.value!==""&&
      Number.isFinite(Number(a.value))).map(a=>Number(a.value));
    if((S.devAttempts||[]).some(a=>a.value!==""))
      record.value=valid.length?(record.direction==="min"?
        Math.min(...valid):Math.max(...valid)):null;
    const missing=record.kind==="objectivo"&&
        (!record.indicator||!record.dueDate||!record.reviewDate)?
        "Objectivo exige indicador, prazo e data de revisão.":
      record.kind==="avaliacao"&&(!record.area||!record.position||
        record.value==null||record.value===""||!record.notes)?
        "Avaliação exige área, posição, valor na escala e comentário.":
      record.kind==="teste"&&(!record.testType||!record.unit||
        !record.protocol||!valid.length)?
        "Teste exige tipo, unidade, protocolo e pelo menos uma tentativa válida.":
      record.kind==="formulario"&&!record.formData.length?
        "Formulário exige pelo menos uma pergunta = resposta.":
      record.videoUrl&&!/^https:\/\//i.test(record.videoUrl)?
        "URL YouTube tem de ser HTTPS.":"";
    if(missing){mostrarMensagem(missing);return;}
    if(record.scaleMin!=null&&record.value!=null&&
       (Number(record.value)<record.scaleMin||
        Number(record.value)>record.scaleMax)){
      mostrarMensagem("Valor fora da escala "+record.scaleMin+"–"+record.scaleMax+".");return;}}
  if(tab==="biblioteca"){
    record.category=panel.querySelector("#gm-category")?.value||record.category||"Outro";
    record.version=Math.max(1,Number(panel.querySelector("#gm-version")?.value)||1);
    record.versionNo=record.version;
    record.season=selectedSeason();
    record.imageUrl=panel.querySelector("#gm-imageUrl")?.value||"";
    record.videoUrl=panel.querySelector("#gm-videoUrl")?.value||"";
    const badUrl=[record.url,record.imageUrl,record.videoUrl]
      .find(u=>u&&!/^https:\/\//i.test(u));
    if(badUrl){mostrarMensagem("URLs da biblioteca têm de ser HTTPS: "+badUrl);return;}
    if(record.kind==="exercicio"&&(!record.objective||!record.positions||
        !record.description)){
      mostrarMensagem("Exercício exige objectivo, posições e descrição.");return;}
    record.tags=[...new Set([...(Array.isArray(record.tags)?record.tags:
      String(record.tags||"").split(",").map(x=>x.trim()).filter(Boolean))
      .filter(t=>!/^v\d+$/i.test(t)),"v"+record.version])];}
  if(tab==="operacao"){
    const responsible=panel.querySelector("#gm-responsible")?.value||
      panel.querySelector("#gm-responsible-athlete")?.value||"";
    record.responsible=responsible;
    if(record.kind==="checklist"||/^\[[ x]\]/m.test(e.notes||"")){
      record.notes=serializeChecklist(S.checklistItems||[]);
      record.checklistItems=(S.checklistItems||[]).filter(i=>i.text.trim())
        .map(i=>({title:i.text.trim(),done:i.done}));}
    if(record.kind==="equipamento"){
      record.equipmentState={state:record.status,date:todayIso(),
        deliveredQty:Number(record.deliveredQty)||0,
        returnedQty:Number(record.returnedQty)||0};
      if(record.returnedQty>0&&record.returnedQty>=
          (record.deliveredQty||record.quantity||0))
        record.status="devolvido";
      else if(record.deliveredQty>0&&record.status==="activo")
        record.status="entregue";}
    record.eventId=String(record.attachTo||"").startsWith("evento:")?
      record.attachTo.slice(7):record.eventId||"";
    const missingOp=record.kind==="documento-admin"&&
        (!record.nome||!record.dueDate)?
        "Documento exige atleta e validade (sem número de documento).":
      record.kind==="equipamento"&&(!record.nome||
        !(Number(record.quantity)>0||Number(record.deliveredQty)>0))?
        "Equipamento exige atleta, artigo e quantidade.":
      Number(record.returnedQty)>Number(record.deliveredQty||0)&&
        Number(record.deliveredQty)>0?
        "Devolvido não pode exceder entregue.":
      ["tarefa","checklist"].includes(record.kind)&&
        (!record.responsible||!record.dueDate)?
        "Tarefa/checklist exige responsável e prazo.":
      record.kind==="logistica"&&!record.attachTo?
        "Logística exige evento ligado.":"";
    if(missingOp){mostrarMensagem(missingOp);return;}}
  if(tab==="comunicacao"&&record.sentAt&&/^\d{4}-\d{2}-\d{2}$/.test(record.sentAt))
    record.sentAt=record.sentAt+"T12:00:00.000Z";
  if(tab==="disponibilidade"){
    record.start=panel.querySelector("#gm-start")?.value||record.start||record.date;
    record.end=panel.querySelector("#gm-end")?.value||"";
    if(record.end&&record.status!=="fechado")record.status="fechado";
    if(record.status==="fechado"&&!record.end)record.end=todayIso();}
  if(["disponibilidade","desenvolvimento"].includes(tab)&&!record.nome){
    mostrarMensagem("Escolhe a atleta no selector do plantel/FAP antes de guardar.");return;}
  S.editingModule=null;S.sessionBlocks=S.devAttempts=S.checklistItems=S.sessionParticipants=S.focusProvenance=null;
  persist(HandballGestao.upsertGestaoRecord(book(),cfg.collection,record,null,ctx.store.deviceId));});
// sessões
panel.querySelectorAll("[data-block-add]").forEach(b=>b.onclick=()=>{
  syncBlocksFromDom(panel);S.sessionBlocks=S.sessionBlocks||[];
  S.sessionBlocks.push({type:"táctica",exercise:"",minutes:10,series:"",groups:"",
    material:"",intensity:6,criteria:"",playbook:"",state:"planeado",
    actualMinutes:null,actualIntensity:null,ref:""});renderGestaoTab();});
panel.querySelectorAll("[data-block-remove]").forEach(b=>b.onclick=()=>{
  syncBlocksFromDom(panel);S.sessionBlocks.splice(Number(b.dataset.blockRemove),1);
  renderGestaoTab();});
panel.querySelectorAll("[data-block-move]").forEach(b=>b.onclick=()=>{
  syncBlocksFromDom(panel);
  const[i,delta]=b.dataset.blockMove.split(":").map(Number);
  const j=i+delta;if(j<0||j>=S.sessionBlocks.length)return;
  [S.sessionBlocks[i],S.sessionBlocks[j]]=[S.sessionBlocks[j],S.sessionBlocks[i]];
  renderGestaoTab();});
panel.querySelectorAll("[data-focus-use]").forEach(b=>b.onclick=()=>{
  const objective=panel.querySelector("#gm-objective");
  S.focusProvenance={source:b.dataset.focusGame?"ultimo-jogo":"manual-sem-amostra",
    gameId:b.dataset.focusGame||"",sample:Number(b.dataset.focusSample||0),
    text:b.dataset.focusUse};
  if(objective){objective.value=b.dataset.focusUse;objective.focus();}});
panel.querySelectorAll("[data-session-presence]").forEach(b=>b.onclick=()=>{
  syncSessionParticipantsFromDom(panel);
  const[i,st]=b.dataset.sessionPresence.split(":");
  if(S.sessionParticipants?.[Number(i)])
    S.sessionParticipants[Number(i)].presenca=st;
  renderGestaoTab();});
const sessionClose=panel.querySelector("[data-session-close]");
if(sessionClose)sessionClose.onclick=()=>{
  syncBlocksFromDom(panel);syncSessionParticipantsFromDom(panel);
  const e=S.editingModule?.record;if(!e)return;
  e.status="fechado";
  const statusSel=panel.querySelector("#gm-status");if(statusSel)statusSel.value="fechado";
  mostrarMensagem("Sessão marcada fechada; guarda para gravar presenças/minutos/RPE e realizado registado.");
  renderGestaoTab();};
panel.querySelectorAll("[data-training-rpe-save]").forEach(b=>b.onclick=()=>{
  const trainingId=b.dataset.trainingRpeSave;
  const values={};
  panel.querySelectorAll("[data-training-rpe]").forEach(input=>{
    const[id,index]=input.dataset.trainingRpe.split(":");
    if(id===trainingId)values[Number(index)]=Number(input.value)||null;});
  ctx.mutateStore(ctx.domainActions.TRAINING_UPDATED,store=>{
    const training=(store.treinos||[]).find(t=>t.id===trainingId);if(!training)return;
    (training.presencas||[]).forEach((p,i)=>{if(values[i]!=null){
      p.carga=Math.max(1,Math.min(10,values[i]));
      p.cargaTotal=p.presente?Math.round(p.carga*(Number(p.duracaoMin)||0)):0;}});
    training.updatedAt=new Date().toISOString();
  },{snapshotKeys:["treinos"]});
  save({touchGame:false});mostrarMensagem("RPE do treino guardado.");renderGestaoTab();});
panel.querySelectorAll("[data-gm-template]").forEach(b=>b.onclick=()=>{
  const session=book().sessions.find(r=>r.id===b.dataset.gmTemplate);
  if(!session)return mostrarMensagem("Sessão não encontrada.");
  const model=HandballGestao.gestaoSessionCopy(session,
    {copyKey:"modelo:"+session.id,kind:"modelo-sessao",status:"activo",
     date:session.date,title:session.title+" (modelo)"});
  if(book().templates.some(r=>r.id===model.id))
    return mostrarMensagem("Modelo desta sessão já existe; não dupliquei.");
  persist(HandballGestao.upsertGestaoRecord(book(),"templates",model,
    null,ctx.store.deviceId));
  mostrarMensagem("Modelo guardado sem realizado: "+session.title);});
const dupWeek=panel.querySelector("[data-gm-duplicate-week]");
if(dupWeek)dupWeek.onclick=()=>{let next=book(),created=0,skipped=0;
  S.duplicateWeekEscalao=panel.querySelector("#gm-dup-week-escalao")?.value||S.duplicateWeekEscalao;
  const monday=gestaoWeekMonday(todayIso());
  next.sessions.filter(r=>!r.archived&&r.escalao===S.duplicateWeekEscalao&&
    r.date>=monday&&r.date<=gestaoAddDays(monday,6)).forEach(r=>{
    const copy=HandballGestao.gestaoSessionCopy(r,
      {date:gestaoAddDays(r.date,7),copyKey:"semana:"+r.id+":"+gestaoAddDays(r.date,7)});
    if(next.sessions.some(x=>x.id===copy.id)){skipped++;return;}
    next=HandballGestao.upsertGestaoRecord(next,"sessions",copy,null,ctx.store.deviceId);
    created++;});
  persist(next);
  mostrarMensagem("Semana "+S.duplicateWeekEscalao+": "+created+" sessão(ões) criadas, "+skipped+" já existiam.");};
const microBtn=panel.querySelector("[data-gm-microcycle-template]");
if(microBtn)microBtn.onclick=()=>{
  S.duplicateWeekEscalao=panel.querySelector("#gm-dup-week-escalao")?.value||S.duplicateWeekEscalao;
  const monday=gestaoWeekMonday(todayIso());
  const week=book().sessions.filter(r=>!r.archived&&
    r.escalao===S.duplicateWeekEscalao&&r.date>=monday&&r.date<=gestaoAddDays(monday,6));
  if(!week.length)return mostrarMensagem("Sem sessões desta semana neste escalão.");
  const copyKey="microciclo:"+S.duplicateWeekEscalao+":"+monday;
  const modelId="modelo-"+copyKey.replace(/[^a-z0-9]+/gi,"-");
  if(book().templates.some(r=>r.id===modelId))
    return mostrarMensagem("Modelo microciclo desta semana já existe.");
  const items=week.map(r=>{const c=HandballGestao.gestaoSessionCopy(r,{copyKey:"item:"+r.id});
    return {...c,weekdayOffset:Math.round((Date.parse(r.date)-Date.parse(monday))/86400000)};});
  persist(HandballGestao.upsertGestaoRecord(book(),"templates",
    {id:modelId,kind:"modelo-microciclo",escalao:S.duplicateWeekEscalao,
     teamName:week[0].teamName||"",teamEntityId:week[0].teamEntityId||"",
     date:monday,status:"activo",copyKey,sourceId:monday,
     title:"Microciclo "+S.duplicateWeekEscalao+" "+monday,
     objective:week.length+" sessão(ões) sem realizado",packageItems:items},
    null,ctx.store.deviceId));
  mostrarMensagem("Modelo microciclo guardado ("+week.length+" sessões, só "+S.duplicateWeekEscalao+").");};
panel.querySelectorAll("[data-gm-use-template]").forEach(b=>b.onclick=()=>{
  const t=book().templates.find(r=>r.id===b.dataset.gmUseTemplate);if(!t)return;
  let next=book(),created=0,skipped=0;
  if(t.kind==="modelo-microciclo"){
    const monday=gestaoWeekMonday(todayIso());
    (t.packageItems||[]).filter(item=>item.escalao===t.escalao).forEach(item=>{
      const date=gestaoAddDays(monday,item.weekdayOffset||0);
      const copy=HandballGestao.gestaoSessionCopy(item,
        {date,copyKey:"usar-micro:"+t.id+":"+item.id+":"+date,kind:"sessao"});
      if(next.sessions.some(x=>x.id===copy.id)){skipped++;return;}
      next=HandballGestao.upsertGestaoRecord(next,"sessions",copy,null,ctx.store.deviceId);
      created++;});
  }else{
    const copy=HandballGestao.gestaoSessionCopy(t,
      {date:todayIso(),copyKey:"usar-modelo:"+t.id+":"+todayIso(),kind:"sessao"});
    if(next.sessions.some(x=>x.id===copy.id))skipped++;
    else{next=HandballGestao.upsertGestaoRecord(next,"sessions",copy,null,ctx.store.deviceId);created++;}}
  persist(next);
  mostrarMensagem(created+" sessão(ões) criadas do modelo; "+skipped+" já existiam.");});
const clearFilter=panel.querySelector("[data-gm-clear-filter]");
if(clearFilter)clearFilter.onclick=()=>{S.moduleFilter=null;renderGestaoTab();};
[["disp-escalao","escalao"],["disp-status","status"]].forEach(([id,key])=>{
  const el=panel.querySelector("#"+id);
  if(el)el.onchange=()=>{S.availabilityFilters[key]=el.value;renderGestaoTab();};});
const dispQ=panel.querySelector("#disp-q");
if(dispQ)dispQ.onchange=()=>{S.availabilityFilters.q=dispQ.value;renderGestaoTab();};
const dispHist=panel.querySelector("#disp-history");
if(dispHist)dispHist.onchange=()=>{S.availabilityFilters.history=dispHist.checked;renderGestaoTab();};
panel.querySelectorAll("[data-disp-close],[data-disp-reopen]").forEach(b=>b.onclick=()=>{
  const id=b.dataset.dispClose||b.dataset.dispReopen;
  const r=book().availability.find(x=>x.id===id);if(!r)return;
  const closing=!!b.dataset.dispClose;
  persist(HandballGestao.upsertGestaoRecord(book(),"availability",
    {...r,status:closing?"fechado":"limitada",end:closing?todayIso():""},
    null,ctx.store.deviceId));});
let dragBlockIndex=null;
panel.querySelectorAll("[data-block-row]").forEach(row=>{
  row.addEventListener("dragstart",()=>{dragBlockIndex=Number(row.dataset.blockRow);});
  row.addEventListener("dragover",ev=>ev.preventDefault());
  row.addEventListener("drop",ev=>{ev.preventDefault();
    const target=Number(row.dataset.blockRow);
    if(dragBlockIndex==null||dragBlockIndex===target)return;
    syncBlocksFromDom(panel);
    const [moved]=S.sessionBlocks.splice(dragBlockIndex,1);
    S.sessionBlocks.splice(target,0,moved);dragBlockIndex=null;renderGestaoTab();});
  const handle=row.querySelector("[data-block-drag]");
  if(handle){let startY=null;
    handle.addEventListener("pointerdown",ev=>{startY=ev.clientY;});
    handle.addEventListener("pointerup",ev=>{
      if(startY==null)return;const delta=ev.clientY-startY;startY=null;
      if(Math.abs(delta)<24)return;
      syncBlocksFromDom(panel);
      const i=Number(handle.dataset.blockDrag),j=i+(delta>0?1:-1);
      if(j<0||j>=S.sessionBlocks.length)return;
      [S.sessionBlocks[i],S.sessionBlocks[j]]=[S.sessionBlocks[j],S.sessionBlocks[i]];
      renderGestaoTab();});}});
// desenvolvimento
const devEscalao=panel.querySelector("#dev-escalao");
if(devEscalao)devEscalao.onchange=()=>{S.devView.escalao=devEscalao.value;renderGestaoTab();};
const devAthlete=panel.querySelector("#dev-athlete");
if(devAthlete)devAthlete.onchange=()=>{S.devView.athlete=devAthlete.value;renderGestaoTab();};
const devIndicator=panel.querySelector("#dev-indicator");
if(devIndicator)devIndicator.onchange=()=>{S.devView.indicator=devIndicator.value;renderGestaoTab();};
const devPosition=panel.querySelector("#dev-position");
if(devPosition)devPosition.onchange=()=>{S.devView.position=devPosition.value;renderGestaoTab();};
const devArchived=panel.querySelector("#dev-archived");
if(devArchived)devArchived.onchange=()=>{S.showArchived.desenvolvimento=devArchived.checked;renderGestaoTab();};
const csvFile=panel.querySelector("#gm-csv-file");
if(csvFile)csvFile.onchange=async()=>{const f=csvFile.files?.[0];if(!f)return;
  const area=panel.querySelector("#gm-csv");
  if(area)area.value=await f.text();
  S.devCsvPreview=csvPreview(area?.value||"","development");renderGestaoTab();};
panel.querySelectorAll("[data-attempt-add]").forEach(b=>b.onclick=()=>{
  syncAttemptsFromDom(panel);S.devAttempts=S.devAttempts||[];
  S.devAttempts.push({value:"",unit:"",valid:true,note:""});renderGestaoTab();});
panel.querySelectorAll("[data-attempt-remove]").forEach(b=>b.onclick=()=>{
  syncAttemptsFromDom(panel);S.devAttempts.splice(Number(b.dataset.attemptRemove),1);
  renderGestaoTab();});
panel.querySelectorAll("[data-dev-report]").forEach(b=>b.onclick=()=>
  copyText(individualReportText(S.devView.athlete,S.devView.escalao)));
panel.querySelectorAll("[data-dev-report-pdf]").forEach(b=>b.onclick=()=>
  download("relatorio-individual.pdf",
    gestaoPdfBlob(individualReportText(S.devView.athlete,S.devView.escalao)),"application/pdf"));
const previewCsv=panel.querySelector("[data-gm-preview-csv]");
if(previewCsv)previewCsv.onclick=()=>{
  S.devCsvPreview=csvPreview(panel.querySelector("#gm-csv").value,"development");
  renderGestaoTab();};
panel.querySelectorAll("[data-gm-import-csv]").forEach(b=>b.onclick=async()=>{
  if(!S.devCsvPreview?.rows.length)return;
  if(S.devCsvPreview.errors.length&&!await confirmarNaApp(
    "CSV com erros de validação. Importar só as linhas válidas ("+S.devCsvPreview.rows.length+")?"))return;
  let next=book();
  S.devCsvPreview.rows.forEach(r=>{next=HandballGestao.upsertGestaoRecord(
    next,"development",r,null,ctx.store.deviceId);});
  S.devCsvPreview=null;persist(next);mostrarMensagem("CSV de desenvolvimento importado.");});
bindBiblioteca(panel);
bindOperacaoComunicacao(panel);
bindQuadro(panel);
bindRelatoriosArquivo(panel,openTab);
}
export const api=registerModule("41-gestao-modulos-ui.mjs",{GESTAO_MODULE_TABS,gestaoModuleHtml,bindGestaoModules},"gestao");
