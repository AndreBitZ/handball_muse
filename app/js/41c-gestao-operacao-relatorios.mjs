// handball_muse gestao modulos: operacao, comunicacao, relatorios
// e arquivo. Extraido de 41-gestao-modulos-ui.mjs sem mudar
// comportamento/API; estado/helpers em 41a, pacote de jogo em 41b.
import { domainFn, renderGestaoTab, gestaoPdfBlob, openGestaoOccurrence, todayIso, uid, ESCALOES, CONFIG, book, persist, persistSettings, readSettings, download, copyText, athleteKeyOf, athleteOptions, eventOptions, sessionLoad, parseChecklist, serializeChecklist, fieldHtml, individualReportText, csvPreview, csvPreviewHtml, startEdit, syncChecklistFromDom, ctx, escHtml, seasonOf, mostrarMensagem, confirmarNaApp, HandballGestao, gestaoAlerts, gestaoCoverage, gestaoWeeklyReport, gestaoCsv, gestaoAddDays, gestaoOccurrences, gestaoWeekMonday, gestaoWeekSummary, gestaoConvocatoriaText, S, selectedTeams, selectedEscaloes, selectedSeason, ensureSelectedEscalao, visibleRows, inSelection } from "./41a-gestao-modulos-base.mjs?v=v8.158.0";
import { gamePackageText } from "./41b-gestao-biblioteca-quadro.mjs?v=v8.158.0";
function communicationText(kind,escalao){
const domainKind=kind==="alteracao"?"alteracao-horario":kind;
const template=visibleRows(book().communications).find(r=>r.id===S.commView.templateId);
return domainFn("gestaoCommunicationText",ctx.store,domainKind,
  {escalao,today:todayIso(),occurrenceId:S.commView.occurrenceId||"",
   recordId:S.commView.recordId||"",
   template:template?.message||""})||"";}
export function communicationPanelHtml(){S.commView.escalao=ensureSelectedEscalao(S.commView.escalao);
const textValue=S.commView.text||communicationText(S.commView.kind,S.commView.escalao);
const encoded=encodeURIComponent(textValue);
const subject=encodeURIComponent("Gestão "+S.commView.escalao+" — "+S.commView.kind);
const events=eventOptions().filter(o=>o.escalao===S.commView.escalao);
const templates=visibleRows(book().communications).filter(r=>!r.archived&&r.kind==="modelo"&&
  (!r.escalao||r.escalao===S.commView.escalao));
const drafts=visibleRows(book().communications).filter(r=>!r.archived&&r.kind==="anuncio"&&
  r.escalao===S.commView.escalao);
return `<fieldset class="gestaoCommunication"><legend>Gerar comunicação</legend>
<div class="filters">
<label>Tipo<select id="comm-kind">
${[["convocatoria","Convocatória"],["plano-semanal","Plano semanal"],
["alteracao","Alteração de horário/local"],["pacote-jogo","Pacote de jogo"],
["resumo-pos-jogo","Resumo pós-jogo"],["resumo","Resumo semanal"],
["anuncio","Anúncio (rascunho da equipa)"]]
.map(([k,l])=>`<option value="${k}" ${S.commView.kind===k?"selected":""}>${l}</option>`).join("")}</select></label>
<label>Escalão<select id="comm-escalao">${selectedEscaloes().map(e=>`<option ${S.commView.escalao===e?"selected":""}>${e}</option>`).join("")}</select></label>
<label>Evento<select id="comm-event"><option value="">Automático (próximo/último)</option>
${events.slice(-40).map(o=>`<option value="${escHtml(o.occurrenceId)}" ${S.commView.occurrenceId===o.occurrenceId?"selected":""}>${escHtml(o.date)} · ${escHtml(o.title)}</option>`).join("")}</select></label>
<label>Modelo editável<select id="comm-template"><option value="">Sem modelo</option>
${templates.map(r=>`<option value="${escHtml(r.id)}" ${S.commView.templateId===r.id?"selected":""}>${escHtml(r.title)}</option>`).join("")}</select></label>
<label>Rascunho anúncio<select id="comm-draft"><option value="">Último rascunho</option>
${drafts.map(r=>`<option value="${escHtml(r.id)}" ${S.commView.recordId===r.id?"selected":""}>${escHtml(r.title)}</option>`).join("")}</select></label>
<label>Canal<select id="comm-channel">${["WhatsApp","Email","Cópia","PDF","Partilha sistema"]
.map(c=>`<option ${S.commView.channel===c?"selected":""}>${c}</option>`).join("")}</select></label>
<label>Grupo<input id="comm-group" value="${escHtml(S.commView.group)}" placeholder="Grupo WhatsApp / equipa / staff"></label>
<label>Data de envio<input type="date" id="comm-sent-date" value="${todayIso()}"></label>
</div>
<p class="hint">Modelos editáveis em Comunicação → Novo registo (tipo modelo); marcadores entre chavetas: data, hora, local, titulo, equipa, escalao, chegada, transporte, texto.</p>
<label>Texto gerado (editável)<textarea id="comm-text" rows="10">${escHtml(textValue)}</textarea></label>
<div class="row gestaoActions">
<button class="hm-btn hm-btn-primary" data-comm-share>Partilhar (sistema)</button>
<a class="hm-btn" data-comm-wa href="https://wa.me/?text=${encoded}" target="_blank" rel="noopener noreferrer">WhatsApp</a>
<a class="hm-btn" data-comm-mail href="mailto:?subject=${subject}&body=${encoded}">Email</a>
<button class="hm-btn" data-comm-copy>Copiar</button>
<button class="hm-btn" data-comm-pdf>PDF</button>
<button class="hm-btn" data-comm-txt>Descarregar texto</button>
<button class="hm-btn" data-comm-register>Registar envio</button>
</div>
<p class="hint">Sem contas nem chat interno: partilha externa e registo manual de envio (quando/grupo/canal), sem confirmação de leitura.</p>
</fieldset>`;}
// ---- relatórios / Coach OS de gestão ----
const REPORT_WIDGETS=[["semana","Relatório semanal por escalão"],
["cobertura","Cobertura de dados"],["carga-prevista","Carga prevista/realizada"],
["disponibilidade","Disponibilidade"],["proximo-jogo","Próximo jogo"],
["individual","Relatório individual"],["faltas","Faltas repetidas"],
["alertas","Alertas accionáveis"],["revisao","Revisão microciclo"]];
function reportWidgets(){
const saved=readSettings().reportWidgets;
return Array.isArray(saved)&&saved.length?saved:REPORT_WIDGETS.map(([k])=>k);}
function plannedLoad(escalao){
const from=todayIso(),to=gestaoAddDays(from,6);
const r=domainFn("gestaoPlannedLoad",ctx.store,escalao,from,to)||{};
return {sessions:r.sessions||0,minutes:r.plannedDurationMin||0,
  load:Math.round(r.plannedLoad||0),actual:Math.round(r.actualLoad||0),
  actualMinutes:r.actualDurationMin||0,known:r.knownLoadSessions||0,from,to};}
function repeatedAbsences(escalao){
return (domainFn("gestaoRepeatedAbsences",ctx.store,escalao,todayIso())||[])
  .map(r=>({nome:r.nome,numero:r.numero,absences:r.faltas,
    total:r.presencaDenominador||r.convocadas,escalao}));}
function alertTarget(a){
const collection=a.collection||a.colecao||
  ({disponibilidade:"availability",operacao:"operation",desenvolvimento:"development",
    sessoes:"sessions",biblioteca:"library",comunicacao:"communications",
    quadro:"boards"}[a.refTab||a.ref]||"");
return {tab:a.refTab||a.tab||a.ref||"relatorios",collection,
  id:a.refId||a.id||a.recordId||"",
  occurrenceId:a.occurrenceId||""};}
export function reportsHtml(){
const today=todayIso(),alerts=gestaoAlerts(ctx.store,today);
const widgets=reportWidgets();
const show=k=>widgets.includes(k);
const athletes=athleteOptions();
return `<section class="gestaoModule"><h3>Coach OS de gestão e relatórios</h3>
<fieldset class="gestaoWidgets"><legend>Widgets visíveis (guardados em gestao.settings)</legend>
<div class="row">${REPORT_WIDGETS.map(([k,l])=>`<label class="gestaoCalled">
<input type="checkbox" data-report-widget="${k}" ${show(k)?"checked":""}> ${l}</label>`).join("")}</div>
</fieldset>
<fieldset class="gestaoWidgets"><legend>Limiares visíveis</legend>
<div class="filters">
<label>Carga prevista semanal máxima (min×intensidade)
<input type="number" id="report-load-threshold" min="0" step="100"
 value="${escHtml(readSettings().cargaLimiarSemanal??2500)}"></label>
<label>Alerta documento (dias antes da validade)
<input type="number" id="report-doc-days" min="0" max="365"
 value="${escHtml(readSettings().documentoAlertaDias??30)}"></label>
</div><button class="hm-btn" data-report-thresholds>Guardar limiares</button>
</fieldset>
${selectedTeams().map(team=>{const escalao=team.escalao;const cov=gestaoCoverage(ctx.store,escalao,today);
const planned=plannedLoad(escalao),absences=repeatedAbsences(escalao);
return `<article class="hm-card hm-card-pad"><h4>${escHtml(team.teamEntityName||team.teamName)} · ${escalao}</h4>
${show("cobertura")?`<p>Cobertura: eventos ${cov.eventos} · sessões fechadas ${cov.sessoesFechadas}/${cov.sessoesPlaneadas}${cov.sessoesFechadasPct==null?"":" ("+cov.sessoesFechadasPct+"%)"} · presenças ${cov.presencasRegistadas}/${cov.convocadas} · RPE ${cov.rpeRegistados}/${cov.rpeDenominador} (em falta ${cov.rpeEmFalta}) · testes antigos ${cov.testesAntigos}/${cov.testesActuais}</p>`:""}
${show("disponibilidade")?`<p>Disponibilidade registada: limitada ${cov.disponibilidade.limitada} · indisponível ${cov.disponibilidade.indisponivel} · em retorno ${cov.disponibilidade["em-retorno"]} (sem detalhe de saúde)</p>`:""}
${show("proximo-jogo")?`<p>Próximo jogo: ${cov.proximoJogo?escHtml(cov.proximoJogo.date+" "+(cov.proximoJogo.startTime||"")+" · "+cov.proximoJogo.title):"sem jogo registado nos próximos 90 dias"}</p>`:""}
${show("carga-prevista")?`<p><b>Carga prevista 7 dias</b> (${planned.from} a ${planned.to}):
  ${planned.sessions} sessão(ões) · ${planned.minutes} min · carga prevista ${planned.load} (${planned.known}/${planned.sessions} com carga conhecida) · realizada ${planned.actual} (${planned.actualMinutes} min) · limiar ${escHtml(readSettings().cargaLimiarSemanal??2500)}.
  Sem sessões planeadas, carga prevista é 0 por ausência de plano, não por descanso.</p>`:""}
${show("faltas")?`<p><b>Faltas repetidas (28 dias, ≥2):</b> ${absences.length?
  absences.map(r=>escHtml((r.numero??"—")+" "+r.nome+" "+r.absences+"/"+r.total)).join("; "):
  "nenhuma atleta com 2+ ausências registadas"}.</p>`:""}
${show("semana")?`<pre class="gestaoReport">${escHtml(gestaoWeeklyReport(ctx.store,escalao,today))}</pre>
<div class="row"><button class="hm-btn" data-report-copy="${escHtml(escalao)}">Copiar relatório semanal</button>
<button class="hm-btn" data-report-pdf="${escHtml(escalao)}">PDF semanal</button></div>`:""}
</article>`;}).join("")}
${show("individual")?`<fieldset class="gestaoIndividualReport"><legend>Relatório individual</legend>
<div class="filters"><label>Atleta<select id="report-athlete"><option value="">Escolher atleta</option>
${athletes.map(a=>`<option value="${escHtml(athleteKeyOf(a))}" ${S.reportAthlete===athleteKeyOf(a)?"selected":""}>${a.numero??"—"} ${escHtml(a.nome)}${a.escalao?" · "+escHtml(a.escalao):""}</option>`).join("")}
</select></label></div>
${S.reportAthlete?selectedEscaloes().map(escalao=>`<pre class="gestaoReport">${escHtml(individualReportText(S.reportAthlete,escalao))}</pre>`).join(""):""}
<div class="row"><button class="hm-btn" data-report-individual="copy" ${S.reportAthlete?"":"disabled"}>Copiar individual</button>
<button class="hm-btn" data-report-individual="pdf" ${S.reportAthlete?"":"disabled"}>PDF individual</button></div>
</fieldset>`:""}
${show("alertas")?`<h4>Alertas accionáveis</h4><div class="gestaoList">${alerts.length?alerts.map(a=>{
const target=alertTarget(a);
return `<article class="gestaoAgendaRow"><div><b>${escHtml(a.escalao)}</b><span>${escHtml(a.kind)}</span></div>
<div class="gestaoEvent"><strong>${escHtml(a.title)}</strong><small>${escHtml(a.detail)}</small>
<button class="hm-btn" data-alert-open="${escHtml(target.tab)}"
 data-alert-collection="${escHtml(target.collection)}" data-alert-id="${escHtml(target.id)}"
 data-alert-occurrence="${escHtml(target.occurrenceId)}">Abrir origem</button>
<button class="hm-btn" data-alert-resolve="${escHtml(a.kind)}"
 data-alert-escalao="${escHtml(a.escalao)}" data-alert-ref="${escHtml(a.refTab)}"
 data-alert-collection="${escHtml(target.collection)}"
 data-alert-id="${escHtml(target.id)}" data-alert-date="${escHtml(a.date||"")}"
 data-alert-title="${escHtml(a.title)}" data-alert-detail="${escHtml(a.detail)}"
 data-alert-occurrence="${escHtml(target.occurrenceId)}">Resolver</button>
</div></article>`;}).join("")
:'<p class="emptyState">Sem alertas de gestão.</p>'}</div>`:""}
${show("revisao")?`<form class="gestaoForm" data-review-form><h4>Revisão de microciclo</h4>
<div class="filters">${fieldHtml("title","Título revisão","text","Revisão "+today)}
<label>Equipa a trabalhar<select id="gm-teamEntity">${selectedTeams().map(t=>`<option value="${escHtml(t.teamEntityId)}">${escHtml(t.teamEntityName||t.teamName)} · ${escHtml(t.escalao)}</option>`).join("")}</select></label>
${fieldHtml("reviewObjective","Objectivo do microciclo","text","")}
${fieldHtml("phase","Fase (MD-4…MD+2)","text","")}
${fieldHtml("reviewFocus","Foco do jogo","text","")}
${fieldHtml("reviewDecision","Decisão seguinte","text","")}
${fieldHtml("review","Sessões feitas, presenças, carga, disponibilidade e notas (denominadores)","textarea","")}
</div><p class="hint">Resumo automático da semana entra no relatório semanal; aqui fica a decisão. Widgets fixos escolhíveis, sem AI.</p>
<button class="hm-btn hm-btn-primary" type="submit">Guardar revisão</button></form>
<div class="gestaoList">${visibleRows(book().communications).filter(r=>!r.archived&&r.kind==="revisao-microciclo")
  .sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,6)
  .map(r=>`<p><b>${escHtml(r.date)} · ${escHtml(r.escalao)}</b> ${escHtml(r.title)}${r.reviewObjective?" · objectivo "+escHtml(r.reviewObjective):""}${r.reviewFocus?" · foco "+escHtml(r.reviewFocus):""}${r.reviewDecision?" · decisão "+escHtml(r.reviewDecision):""}</p>`).join("")||'<p class="emptyState">Sem revisões de microciclo.</p>'}</div>`:""}
</section>`;}
// ---- arquivo ----
function csvAll(){return domainFn("gestaoCsvAll",book())||"";}
function conflictsHtml(){
const raw=ctx.store.gestao||{},g=book(),rows=[];
(g.conflicts||[]).filter(c=>{if(c.status==="resolvido")return false;
  const rec=c.collection?(g[c.collection]||[]).find(r=>r.id===c.recordId):null;
  return !rec||inSelection(rec);}).forEach(c=>
  rows.push(`<span>Conflito ${escHtml(c.collection)} · ${escHtml(c.title||c.recordId||"")} · campo ${escHtml(c.field||"")} · local ${escHtml(JSON.stringify(c.localValue??null))} · remoto ${escHtml(JSON.stringify(c.remoteValue??null))} · escolhido ${escHtml(JSON.stringify(c.chosenValue??null))}</span>
    <span class="row"><button class="hm-btn" data-conflict-resolve="${escHtml(c.id)}:local">Manter local</button>
    <button class="hm-btn" data-conflict-resolve="${escHtml(c.id)}:remote">Usar remoto</button>
    <button class="hm-btn" data-conflict-resolve="${escHtml(c.id)}:chosen">Resolver escolhido</button></span>`));
Object.entries(g.deletedEvents||{}).forEach(([id,when])=>
  rows.push("Evento apagado (tombstone): "+id+" · "+when));
Object.entries(g.deletedRecords||{}).forEach(([key,when])=>
  rows.push("Registo apagado (tombstone): "+key+" · "+when));
const rawCounts={events:(raw.events||[]).length};
HandballGestao.GESTAO_COLLECTIONS.forEach(name=>rawCounts[name]=(raw[name]||[]).length);
Object.entries(rawCounts).forEach(([name,count])=>{
  const kept=name==="events"?g.events.length:(g[name]||[]).length;
  if(count!==kept)rows.push("Conflito/duplicado resolvido em "+name+
    ": "+count+" bruto(s) → "+kept+" após normalização (merge por id/updatedAt).");});
visibleRows(g.events||[]).forEach(e=>Object.entries(e.exceptions||{}).forEach(([date,ex])=>{
  if(ex.cancelled)rows.push("Ocorrência cancelada visível: "+e.title+" · "+date);}));
return rows.length?`<ul class="gestaoWarning">${rows.slice(0,60).map(r=>`<li>${r.startsWith("<")?r:escHtml(r)}</li>`).join("")}</ul>
${rows.length>60?`<p class="hint">A mostrar 60 de ${rows.length} conflitos/tombstones.</p>`:""}`:
'<p class="hint">Sem conflitos, tombstones nem ocorrências canceladas registados.</p>';}
export function archiveHtml(){
const g=book(),bytes=new Blob([JSON.stringify(g)]).size;
const seasons=[...new Set([...(g.events||[]).map(e=>e.season),
  ...HandballGestao.GESTAO_COLLECTIONS.flatMap(n=>(g[n]||[]).map(r=>r.season))]
  .filter(Boolean))].sort();
if(!S.archiveView.season)S.archiveView.season=seasonOf(todayIso());
return `<section class="gestaoModule"><h3>Arquivo, importação e endurecimento</h3>
<p>Backup/arquivo completo (todas as equipas preservadas): ${bytes} bytes · eventos ${g.events.length} · sessões ${g.sessions.length} · biblioteca ${g.library.length} · operação ${g.operation.length}. Listas, contagens e relatórios acima usam só a Equipa a trabalhar; backup completo não apaga nem esconde dados da outra equipa.</p>
<ul class="gestaoContextList">${HandballGestao.gestaoFragmentSizes(g).map(f=>
`<li>${escHtml(f.kind)}: ${f.bytes} bytes (${f.pct}% do limite ${f.limit})${f.over?" — ACIMA DO LIMITE, arquivar época/exportar":""}</li>`).join("")}</ul>
<p>Apagar atleta remove participantes e registos de gestão com esse CIPA; histórico estatístico agregado fica. Sem contas, auditoria é por aparelho/data, não por pessoa.</p>
<div class="row"><button class="hm-btn" data-archive-json>Backup JSON gestão</button>
<button class="hm-btn" data-archive-csv>Exportar CSV completo (backup, todas as equipas)</button></div>
<fieldset class="gestaoArchiveImport"><legend>Exportar CSV por módulo · só Equipa a trabalhar</legend>
<div class="filters"><label>Módulo<select id="archive-export-collection">
${["events",...HandballGestao.GESTAO_COLLECTIONS].map(n=>`<option>${n}</option>`).join("")}
</select></label></div>
<button class="hm-btn" data-archive-csv-module>Exportar CSV do módulo</button>
</fieldset>
<fieldset class="gestaoArchiveSeason"><legend>Arquivar época</legend>
<div class="filters"><label>Época<select id="archive-season">
${[...new Set([seasonOf(todayIso()),...seasons])].map(s=>`<option ${S.archiveView.season===s?"selected":""}>${escHtml(s)}</option>`).join("")}
</select></label></div>
<button class="hm-btn" data-archive-season>Arquivar época escolhida (eventos e registos)</button>
<p class="hint">Arquivar não apaga: registos ficam archived e eventos da época ficam marcados; tombstones continuam a proteger a sincronização.</p>
</fieldset>
<fieldset class="gestaoArchiveImport"><legend>Importar CSV com pré-visualização</legend>
<div class="filters"><label>Colecção<select id="archive-collection">
${["events",...HandballGestao.GESTAO_COLLECTIONS.filter(n=>n!=="audit")].map(n=>`<option ${S.archiveView.collection===n?"selected":""}>${n}</option>`).join("")}
</select></label>
<label>Ficheiro CSV<input type="file" id="archive-csv-file" accept=".csv,text/csv,text/plain"></label></div>
<label>CSV (separador ;)<textarea id="archive-csv" rows="5" placeholder="title;escalao;teamName;date;nome;value;unit">${escHtml(S.archiveView.csvText)}</textarea></label>
<button class="hm-btn" data-archive-preview>Pré-visualizar e validar</button>
${csvPreviewHtml(S.archiveView.preview,'data-archive-import-csv="1"')}
</fieldset>
<fieldset class="gestaoArchiveImport"><legend>Backup / restauro JSON</legend>
<label>Ficheiro backup JSON<input type="file" id="archive-json-file" accept=".json,application/json,text/plain"></label>
<label>Ou colar JSON<textarea id="gm-import-json" rows="5"></textarea></label>
<div class="row"><button class="hm-btn" data-import-json>Importar e fundir (merge)</button>
<button class="hm-btn" data-restore-json>Restaurar backup (substituir gestão)</button></div>
<p class="hint">Fundir usa merge por id/updatedAt/tombstones. Restaurar substitui só a gestão após confirmação e fica auditado; estatística de jogo não é tocada.</p>
</fieldset>
<h4>Conflitos e tombstones visíveis</h4>${conflictsHtml()}
<h4>Registo local de alterações · Equipa a trabalhar</h4><div class="gestaoList">${g.audit.filter(r=>!r.teamEntityId||inSelection(r)).slice(-30).reverse().map(r=>
`<p><b>${escHtml(String(r.updatedAt||r.date).slice(0,16).replace("T"," "))}</b> ${escHtml(r.title)} · ${escHtml(r.notes||"")}</p>`).join("")||'<p class="emptyState">Sem alterações registadas.</p>'}</div></section>`;}
export function bindOperacaoComunicacao(panel){
// operação
panel.querySelectorAll("[data-check-add]").forEach(b=>b.onclick=()=>{
  syncChecklistFromDom(panel);S.checklistItems=S.checklistItems||[];
  const textValue=panel.querySelector("#gm-check-new")?.value.trim();
  if(textValue)S.checklistItems.push({done:false,text:textValue});
  renderGestaoTab();});
panel.querySelectorAll("[data-check-remove]").forEach(b=>b.onclick=()=>{
  syncChecklistFromDom(panel);S.checklistItems.splice(Number(b.dataset.checkRemove),1);
  renderGestaoTab();});
panel.querySelectorAll("[data-op-check]").forEach(input=>input.onchange=()=>{
  const[id,index]=input.dataset.opCheck.split(":");
  const record=book().operation.find(r=>r.id===id);if(!record)return;
  const items=Array.isArray(record.checklistItems)&&record.checklistItems.length?
    record.checklistItems.map(i=>({done:!!(i.done||i.checked),text:i.title||i.label||i.text||""})):
    parseChecklist(record.notes);
  if(items[Number(index)])items[Number(index)].done=input.checked;
  persist(HandballGestao.upsertGestaoRecord(book(),"operation",
    {...record,notes:serializeChecklist(items),
     checklistItems:items.map(i=>({title:i.text,done:i.done})),
     status:items.length&&items.every(i=>i.done)?"fechado":record.status},
    null,ctx.store.deviceId));});
panel.querySelectorAll("[data-op-equipment]").forEach(b=>b.onclick=()=>{
  const[id,status]=b.dataset.opEquipment.split(":");
  const record=book().operation.find(r=>r.id===id);if(!record)return;
  const total=record.quantity||record.deliveredQty||1;
  const next={...record,status};
  if(status==="entregue"){next.deliveredQty=total;next.deliveredAt=todayIso();}
  if(status==="devolvido"){next.returnedQty=next.deliveredQty||total;
    next.returnedAt=todayIso();}
  next.equipmentState={state:status,date:todayIso(),
    deliveredQty:next.deliveredQty||0,returnedQty:next.returnedQty||0};
  persist(HandballGestao.upsertGestaoRecord(book(),"operation",next,
    null,ctx.store.deviceId));});
const kindSelect=panel.querySelector("#gm-kind");
if(kindSelect&&S.editingModule?.tab==="operacao")kindSelect.onchange=()=>{
  syncChecklistFromDom(panel);
  const get=id=>panel.querySelector("#gm-"+id)?.value;
  Object.assign(S.editingModule.record,{kind:kindSelect.value,title:get("title"),
    escalao:get("escalao"),teamName:get("teamName"),date:get("date"),
    status:get("status"),dueDate:get("dueDate"),quantity:get("quantity"),
    size:get("size"),notes:kindSelect.value==="checklist"?(serializeChecklist(S.checklistItems||[])||get("notes")):get("notes"),
    attachTo:get("attachTo"),responsible:get("responsible")});
  S.checklistItems=parseChecklist(S.editingModule.record.notes);
  renderGestaoTab();};
const responsibleAthlete=panel.querySelector("#gm-responsible-athlete");
if(responsibleAthlete)responsibleAthlete.onchange=()=>{
  const input=panel.querySelector("#gm-responsible");
  if(input&&responsibleAthlete.value)input.value=responsibleAthlete.value;};
// comunicação
panel.querySelectorAll("[data-comm-wa]").forEach(a=>a.onclick=()=>{
  a.href="https://wa.me/?text="+encodeURIComponent(
    panel.querySelector("#comm-text")?.value||"");});
panel.querySelectorAll("[data-comm-mail]").forEach(a=>a.onclick=()=>{
  a.href="mailto:?subject="+encodeURIComponent("Gestão "+S.commView.escalao+" — "+S.commView.kind)+
    "&body="+encodeURIComponent(panel.querySelector("#comm-text")?.value||"");});
const commKind=panel.querySelector("#comm-kind");
if(commKind)commKind.onchange=()=>{S.commView.kind=commKind.value;S.commView.text="";
  S.commView.group=panel.querySelector("#comm-group")?.value||S.commView.group;renderGestaoTab();};
const commEscalao=panel.querySelector("#comm-escalao");
if(commEscalao)commEscalao.onchange=()=>{S.commView.escalao=commEscalao.value;S.commView.text="";
  S.commView.occurrenceId="";S.commView.recordId="";renderGestaoTab();};
[["comm-event","occurrenceId"],["comm-template","templateId"],
 ["comm-draft","recordId"],["comm-channel","channel"]].forEach(([id,key])=>{
  const el=panel.querySelector("#"+id);
  if(el)el.onchange=()=>{S.commView[key]=el.value;S.commView.text="";
    S.commView.group=panel.querySelector("#comm-group")?.value||S.commView.group;
    renderGestaoTab();};});
const commTextValue=()=>panel.querySelector("#comm-text")?.value||
  communicationText(S.commView.kind,S.commView.escalao);
panel.querySelectorAll("[data-comm-share]").forEach(b=>b.onclick=async()=>{
  const textValue=commTextValue();S.commView.text=textValue;
  if(navigator.share){try{
    const file=new File([gestaoPdfBlob(textValue)],
      "comunicacao-"+S.commView.kind+".pdf",{type:"application/pdf"});
    if(navigator.canShare?.({files:[file]}))
      await navigator.share({title:"Gestão "+S.commView.escalao,
        text:textValue,files:[file]});
    else await navigator.share({title:"Gestão "+S.commView.escalao,text:textValue});
    return;}catch{}}
  copyText(textValue);});
panel.querySelectorAll("[data-comm-copy]").forEach(b=>b.onclick=()=>copyText(commTextValue()));
panel.querySelectorAll("[data-comm-pdf]").forEach(b=>b.onclick=()=>
  download("comunicacao-"+S.commView.kind+".pdf",gestaoPdfBlob(commTextValue()),"application/pdf"));
panel.querySelectorAll("[data-comm-txt]").forEach(b=>b.onclick=()=>
  download("comunicacao-"+S.commView.kind+".txt",commTextValue()));
panel.querySelectorAll("[data-comm-register]").forEach(b=>b.onclick=()=>{
  const sentDate=panel.querySelector("#comm-sent-date")?.value||todayIso();
  const group=panel.querySelector("#comm-group")?.value||S.commView.group;
  S.commView.group=group;S.commView.text=commTextValue();
  const team=selectedTeams().find(t=>t.escalao===S.commView.escalao)||selectedTeams()[0];
  if(!team)return mostrarMensagem("Escolhe primeiro uma equipa em As minhas equipas "+selectedSeason()+".");
  persist(HandballGestao.upsertGestaoRecord(book(),"communications",
    {id:uid("comunicacao"),kind:"registo-envio",
     title:"Envio "+S.commView.kind+" · "+team.escalao,escalao:team.escalao,
     escalaoBase:team.escalaoBase,genero:team.genero,
     teamName:team.clubName||team.teamName,teamEntityId:team.teamEntityId,
     teamEntityName:team.teamEntityName,clubId:team.clubId,clubName:team.clubName,
     countryId:team.countryId,countryName:team.countryName,
     date:sentDate,season:selectedSeason(),
     status:"fechado",channel:panel.querySelector("#comm-channel")?.value||S.commView.channel,group,
     sentAt:sentDate+"T12:00:00.000Z",message:S.commView.text,
     generatedKind:S.commView.kind,shareStatus:"registado",
     notes:"Registo manual; sem confirmação de leitura."},null,ctx.store.deviceId));
  mostrarMensagem("Envio registado em "+sentDate+".");});
}
export function bindRelatoriosArquivo(panel,openTab){
// relatórios
panel.querySelectorAll("[data-report-widget]").forEach(input=>input.onchange=()=>{
  const widgets=REPORT_WIDGETS.map(([k])=>k).filter(k=>
    panel.querySelector(`[data-report-widget="${k}"]`)?.checked);
  persistSettings({reportWidgets:widgets});});
panel.querySelectorAll("[data-report-copy]").forEach(b=>b.onclick=()=>
  copyText(gestaoWeeklyReport(ctx.store,b.dataset.reportCopy,todayIso())));
panel.querySelectorAll("[data-report-pdf]").forEach(b=>b.onclick=()=>
  download("relatorio-semanal.pdf",
    gestaoPdfBlob(gestaoWeeklyReport(ctx.store,b.dataset.reportPdf,todayIso())),"application/pdf"));
const reportAthleteSelect=panel.querySelector("#report-athlete");
if(reportAthleteSelect)reportAthleteSelect.onchange=()=>{
  S.reportAthlete=reportAthleteSelect.value;renderGestaoTab();};
panel.querySelectorAll("[data-report-individual]").forEach(b=>b.onclick=()=>{
  const textValue=selectedEscaloes().map(escalao=>individualReportText(S.reportAthlete,escalao)).join("\n\n");
  if(b.dataset.reportIndividual==="pdf")
    download("relatorio-individual.pdf",gestaoPdfBlob(textValue),"application/pdf");
  else copyText(textValue);});
panel.querySelectorAll("[data-alert-open]").forEach(b=>b.onclick=()=>{
  const tab=b.dataset.alertOpen,collection=b.dataset.alertCollection,
    id=b.dataset.alertId,occurrenceId=b.dataset.alertOccurrence;
  if(occurrenceId){try{sessionStorage.setItem("gestaoOpenOccurrence",
    JSON.stringify({occurrenceId}));}catch{}
    openGestaoOccurrence(occurrenceId);return;}
  if(collection&&id){try{sessionStorage.setItem("gestaoOpenRecord",
    JSON.stringify({collection,id}));}catch{}
    S.highlightRecord={collection,id};
    const targetTab=Object.entries(CONFIG).find(([,c])=>c.collection===collection)?.[0];
    if(targetTab){const record=book()[collection].find(r=>r.id===id);
      if(record)startEdit(targetTab,record);
      openTab(targetTab);return;}}
  openTab(tab);});
panel.querySelectorAll("[data-report-thresholds]").forEach(b=>b.onclick=()=>{
  persistSettings({cargaLimiarSemanal:Number(panel.querySelector("#report-load-threshold")?.value)||0,
    documentoAlertaDias:Number(panel.querySelector("#report-doc-days")?.value)||0,
    updatedAt:new Date().toISOString()});
  mostrarMensagem("Limiares guardados.");});
panel.querySelectorAll("[data-alert-resolve]").forEach(b=>b.onclick=async()=>{
  if(!await confirmarNaApp("Resolver alerta \""+b.dataset.alertTitle+"\"? Fecha a origem quando fechável e fica registado (auditoria aparelho/data)."))return;
  persist(HandballGestao.gestaoResolveAlert(book(),
    {kind:b.dataset.alertResolve,escalao:b.dataset.alertEscalao,
     refTab:b.dataset.alertRef,collection:b.dataset.alertCollection,
     refId:b.dataset.alertId,date:b.dataset.alertDate,
     title:b.dataset.alertTitle,detail:b.dataset.alertDetail,
     occurrenceId:b.dataset.alertOccurrence},
    new Date().toISOString(),ctx.store.deviceId));
  mostrarMensagem("Alerta resolvido e registado.");});
const review=panel.querySelector("[data-review-form]");
if(review)review.onsubmit=ev=>{ev.preventDefault();
  const get=id=>panel.querySelector("#gm-"+id)?.value||"";
  const team=selectedTeams().find(t=>t.teamEntityId===get("teamEntity"));
  if(!team)return mostrarMensagem("Escolhe primeiro uma equipa em As minhas equipas "+selectedSeason()+".");
  persist(HandballGestao.upsertGestaoRecord(book(),"communications",
    {id:uid("revisao"),kind:"revisao-microciclo",title:get("title"),
     escalao:team.escalao,escalaoBase:team.escalaoBase,genero:team.genero,
     teamName:team.clubName||team.teamName,teamEntityId:team.teamEntityId,
     teamEntityName:team.teamEntityName,clubId:team.clubId,clubName:team.clubName,
     countryId:team.countryId,countryName:team.countryName,
     season:selectedSeason(),date:todayIso(),review:get("review"),
     reviewObjective:get("reviewObjective"),phase:get("phase"),
     reviewFocus:get("reviewFocus"),reviewDecision:get("reviewDecision"),
     objective:get("reviewObjective"),status:"fechado"},
    null,ctx.store.deviceId));};
// arquivo
panel.querySelectorAll("[data-archive-json]").forEach(b=>b.onclick=()=>
  download("gestao-backup.json",JSON.stringify(
    HandballGestao.gestaoBackup(book(),new Date().toISOString(),
      ctx.store.deviceId),null,2),"application/json"));
panel.querySelectorAll("[data-archive-csv-module]").forEach(b=>b.onclick=()=>{
  const col=panel.querySelector("#archive-export-collection")?.value||"events";
  const g=book();
  const rows=col==="events"?visibleRows(g.events).map(e=>({collection:"events",...e,kind:e.type})):
    visibleRows(g[col]).map(r=>({collection:col,...r}));
  download("gestao-"+col+".csv",gestaoCsv(rows),"text/csv;charset=utf-8");});
panel.querySelectorAll("[data-archive-csv]").forEach(b=>b.onclick=()=>
  download("gestao-todas-coleccoes.csv",csvAll(),"text/csv;charset=utf-8"));
panel.querySelectorAll("[data-archive-season]").forEach(b=>b.onclick=async()=>{
  const season=panel.querySelector("#archive-season")?.value||S.archiveView.season;
  S.archiveView.season=season;
  if(!await confirmarNaApp("Arquivar a época "+season+"? Eventos e registos ficam marcados, nada é apagado."))return;
  persist(HandballGestao.gestaoArchiveSeason(book(),season,
    new Date().toISOString(),ctx.store.deviceId));
  mostrarMensagem("Época "+season+" arquivada.");});
const archiveCollection=panel.querySelector("#archive-collection");
if(archiveCollection)archiveCollection.onchange=()=>{
  S.archiveView.collection=archiveCollection.value;S.archiveView.preview=null;renderGestaoTab();};
const archiveFile=panel.querySelector("#archive-csv-file");
if(archiveFile)archiveFile.onchange=async()=>{
  const file=archiveFile.files?.[0];if(!file)return;
  S.archiveView.csvText=await file.text();
  S.archiveView.preview=csvPreview(S.archiveView.csvText,S.archiveView.collection);
  renderGestaoTab();};
panel.querySelectorAll("[data-archive-preview]").forEach(b=>b.onclick=()=>{
  S.archiveView.csvText=panel.querySelector("#archive-csv")?.value||"";
  S.archiveView.collection=panel.querySelector("#archive-collection")?.value||S.archiveView.collection;
  S.archiveView.preview=csvPreview(S.archiveView.csvText,S.archiveView.collection);
  renderGestaoTab();});
panel.querySelectorAll("[data-archive-import-csv]").forEach(b=>b.onclick=async()=>{
  if(!S.archiveView.preview?.rows.length)return;
  if(S.archiveView.preview.errors.length&&!await confirmarNaApp(
    "CSV com erros de validação. Importar só as linhas válidas ("+S.archiveView.preview.rows.length+") para "+S.archiveView.collection+"?"))return;
  let next=book();
  if(S.archiveView.collection==="events")
    S.archiveView.preview.rows.forEach(r=>{
      next=HandballGestao.upsertGestaoEvent(next,
        {...r,type:r.type||r.kind},null,ctx.store.deviceId);});
  else next=HandballGestao.gestaoImportRecords(next,S.archiveView.collection,
    S.archiveView.preview.rows,null,ctx.store.deviceId);
  S.archiveView.preview=null;S.archiveView.csvText="";persist(next);
  mostrarMensagem("CSV importado para "+S.archiveView.collection+".");});
panel.querySelectorAll("[data-conflict-resolve]").forEach(b=>b.onclick=()=>{
  const [id,choice]=b.dataset.conflictResolve.split(/:(local|remote|chosen)$/).filter(Boolean);
  const g=book(),c=(g.conflicts||[]).find(x=>x.id===id);if(!c)return;
  const value=choice==="local"?c.localValue:choice==="remote"?c.remoteValue:c.chosenValue;
  const at=new Date().toISOString();
  if(c.collection==="events"){const e=g.events.find(x=>x.id===(c.recordId||c.id));if(e&&c.field)e[c.field]=value;}
  else if(g[c.collection]){const r=g[c.collection].find(x=>x.id===(c.recordId||c.id));if(r&&c.field)r[c.field]=value;}
  c.status="resolvido";c.resolvedAt=at;c.resolution=choice;
  if(HandballGestao.gestaoAuditEntry)g.audit.push(HandballGestao.gestaoAuditEntry("editar",c.collection,{id:c.recordId||c.id,title:"Conflito resolvido "+(c.field||"")},at,ctx.store.deviceId,"resolução "+choice));
  persist(g);mostrarMensagem("Conflito resolvido: "+choice+".");});
const jsonFile=panel.querySelector("#archive-json-file");
if(jsonFile)jsonFile.onchange=async()=>{const f=jsonFile.files?.[0];if(!f)return;
  panel.querySelector("#gm-import-json").value=await f.text();
  mostrarMensagem("Backup carregado; escolhe fundir ou restaurar.");};
panel.querySelectorAll("[data-import-json]").forEach(b=>b.onclick=()=>{
  try{const imported=JSON.parse(panel.querySelector("#gm-import-json").value);
    const gestao=HandballGestao.gestaoRestoreBackup(imported);
    persist(HandballGestao.mergeGestao(book(),gestao,
      {auditImport:true,deviceId:ctx.store.deviceId}));
    mostrarMensagem("JSON fundido (merge/tombstones).");}
  catch(e){mostrarMensagem("JSON inválido: "+e.message);}});
panel.querySelectorAll("[data-restore-json]").forEach(b=>b.onclick=async()=>{
  try{const imported=JSON.parse(panel.querySelector("#gm-import-json").value);
    const gestao=HandballGestao.gestaoRestoreBackup(imported);
    if(!await confirmarNaApp("Restaurar backup e SUBSTITUIR a gestão actual? Estatística de jogo fica intacta."))return;
    const at=new Date().toISOString();
    gestao.audit=[...(gestao.audit||[]),
      HandballGestao.gestaoAuditEntry("restaurar","gestao",
        {id:"backup",title:"Restauro backup gestão"},at,ctx.store.deviceId,
        "substituição confirmada")];
    persist(gestao);mostrarMensagem("Backup de gestão restaurado.");}
  catch(e){mostrarMensagem("Restauro inválido: "+e.message);}});
}
