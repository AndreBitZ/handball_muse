// handball_muse gestao modulos: operacao, comunicacao, relatorios
// e arquivo. Extraido de 41-gestao-modulos-ui.mjs sem mudar
// comportamento/API; estado/helpers em 41a, pacote de jogo em 41b.
import { domainFn, renderGestaoTab, gestaoPdfBlob, openGestaoOccurrence, todayIso, uid, ESCALOES, CONFIG, book, persist, persistSettings, readSettings, download, copyText, athleteKeyOf, athleteOptions, eventOptions, sessionLoad, parseChecklist, serializeChecklist, fieldHtml, individualReportText, csvPreview, csvPreviewHtml, startEdit, syncChecklistFromDom, ctx, escHtml, seasonOf, mostrarMensagem, confirmarNaApp, HandballGestao, gestaoAlerts, gestaoCoverage, gestaoWeeklyReport, gestaoCsv, gestaoAddDays, gestaoOccurrences, gestaoWeekMonday, gestaoWeekSummary, gestaoConvocatoriaText, S } from "./41a-gestao-modulos-base.mjs?v=v8.136.0";
import { gamePackageText } from "./41b-gestao-biblioteca-quadro.mjs?v=v8.136.0";
function communicationTextLocal(kind,escalao){
const today=todayIso(),monday=gestaoWeekMonday(today),sunday=gestaoAddDays(monday,6);
const week=gestaoWeekSummary(ctx.store,escalao,today);
const occ=eventOptions().filter(o=>o.escalao===escalao&&o.date>=monday&&o.date<=sunday);
if(kind==="plano-semanal")return [`PLANO SEMANAL — ${escalao}`,
  `Semana ${monday} a ${sunday}`,"",
  ...occ.map(o=>`${o.date} ${o.startTime||""} · ${o.title}${o.location?" · "+o.location:""}${o.status==="cancelado"?" · CANCELADO":""}`),
  "",`Confirmaram ${week.confirmadas}/${week.convocadas} · não responderam ${week.naoRespondidas}/${week.convocadas}`].join("\n");
if(kind==="alteracao"){const next=occ.find(o=>o.date>=today)||occ[0];
  return next?[`ALTERAÇÃO — ${escalao}`,`${next.title}`,
    `Data: ${next.date}${next.startTime?" · "+next.startTime:""}${next.endTime?"–"+next.endTime:""}`,
    next.location?"Local: "+next.location:"",next.arrivalTime?"Chegada: "+next.arrivalTime:"",
    next.transport?"Transporte: "+next.transport:"",next.notes||""].filter(Boolean).join("\n"):
    "Sem eventos esta semana para anunciar alteração.";}
if(kind==="pacote-jogo"){const game=occ.find(o=>o.type==="jogo")||
    eventOptions().find(o=>o.escalao===escalao&&o.type==="jogo"&&o.date>=today);
  return game?gamePackageText(game.occurrenceId):"Sem jogo próximo para pacote.";}
if(kind==="resumo")return gestaoWeeklyReport(ctx.store,escalao,today);
const next=occ.find(o=>o.date>=today);
return next?gestaoConvocatoriaText(next):"Sem evento próximo para convocatória.";}
function communicationText(kind,escalao){
const domainKind=kind==="alteracao"?"alteracao-horario":kind;
const fromDomain=domainFn("gestaoCommunicationText",ctx.store,domainKind,
  {escalao,today:todayIso()});
if(typeof fromDomain==="string"&&fromDomain.trim())return fromDomain;
return communicationTextLocal(kind,escalao);}
export function communicationPanelHtml(){
const textValue=S.commView.text||communicationText(S.commView.kind,S.commView.escalao);
const encoded=encodeURIComponent(textValue);
const subject=encodeURIComponent("Gestão "+S.commView.escalao+" — "+S.commView.kind);
return `<fieldset class="gestaoCommunication"><legend>Gerar comunicação</legend>
<div class="filters">
<label>Tipo<select id="comm-kind">
${[["plano-semanal","Plano semanal"],["alteracao","Alteração de horário/local"],
["pacote-jogo","Pacote de jogo"],["resumo","Resumo semanal"],["convocatoria","Convocatória próximo evento"]]
.map(([k,l])=>`<option value="${k}" ${S.commView.kind===k?"selected":""}>${l}</option>`).join("")}</select></label>
<label>Escalão<select id="comm-escalao">${ESCALOES.map(e=>`<option ${S.commView.escalao===e?"selected":""}>${e}</option>`).join("")}</select></label>
<label>Grupo<input id="comm-group" value="${escHtml(S.commView.group)}" placeholder="Grupo WhatsApp / equipa / staff"></label>
<label>Data de envio<input type="date" id="comm-sent-date" value="${todayIso()}"></label>
</div>
<label>Texto gerado (editável)<textarea id="comm-text" rows="10">${escHtml(textValue)}</textarea></label>
<div class="row gestaoActions">
<button class="hm-btn hm-btn-primary" data-comm-share>Partilhar (sistema)</button>
<a class="hm-btn" data-comm-wa href="https://wa.me/?text=${encoded}" target="_blank" rel="noopener noreferrer">WhatsApp</a>
<a class="hm-btn" data-comm-mail href="mailto:?subject=${subject}&body=${encoded}">Email</a>
<button class="hm-btn" data-comm-copy>Copiar</button>
<button class="hm-btn" data-comm-pdf>PDF</button>
<button class="hm-btn" data-comm-register>Registar envio</button>
</div>
<p class="hint">Sem contas nem chat interno: partilha externa e registo manual de envio, sem confirmação de leitura.</p>
</fieldset>`;}
// ---- relatórios / Coach OS de gestão ----
const REPORT_WIDGETS=[["semana","Relatório semanal por escalão"],
["cobertura","Cobertura de dados"],["carga-prevista","Carga prevista"],
["individual","Relatório individual"],["faltas","Faltas repetidas"],
["alertas","Alertas accionáveis"]];
function reportWidgets(){
const saved=readSettings().reportWidgets;
return Array.isArray(saved)&&saved.length?saved:REPORT_WIDGETS.map(([k])=>k);}
function plannedLoadLocal(escalao){
const from=todayIso(),to=gestaoAddDays(from,6);
const sessions=book().sessions.filter(r=>!r.archived&&r.escalao===escalao&&
  r.date>=from&&r.date<=to);
const load=sessions.reduce((n,r)=>n+sessionLoad(r).planned,0);
const minutes=sessions.reduce((n,r)=>n+sessionLoad(r).plannedMin,0);
return {sessions:sessions.length,minutes,load,from,to};}
function plannedLoad(escalao){
const fromDomain=domainFn("gestaoPlannedLoad",ctx.store,escalao,
  todayIso(),gestaoAddDays(todayIso(),6));
if(typeof fromDomain==="number"&&Number.isFinite(fromDomain))
  return {...plannedLoadLocal(escalao),load:Math.round(fromDomain)};
if(fromDomain&&typeof fromDomain==="object"){
  const local=plannedLoadLocal(escalao);
  return {sessions:Number(fromDomain.sessions??local.sessions),
    minutes:Number(fromDomain.plannedDurationMin??fromDomain.minutes??local.minutes),
    load:Math.round(Number(fromDomain.plannedLoad??fromDomain.load??local.load)),
    from:local.from,to:local.to};}
return plannedLoadLocal(escalao);}
function repeatedAbsencesLocal(escalao){
const from=gestaoAddDays(todayIso(),-27);
let occ=[];try{occ=gestaoOccurrences(ctx.store,from,todayIso(),{includeFap:true});}catch{}
const byAthlete=new Map();
occ.filter(o=>o.escalao===escalao&&o.status!=="cancelado").forEach(o=>{
  (o.participants||[]).filter(p=>p.convocada!==false).forEach(p=>{
    const key=athleteKeyOf(p);
    const row=byAthlete.get(key)||{nome:p.nome,numero:p.numero,absences:0,total:0,escalao};
    row.total++;if(p.presenca==="ausente")row.absences++;
    byAthlete.set(key,row);});});
return [...byAthlete.values()].filter(r=>r.absences>=2)
  .sort((a,b)=>b.absences-a.absences||a.nome.localeCompare(b.nome,"pt"));}
function repeatedAbsences(escalao){
const fromDomain=domainFn("gestaoRepeatedAbsences",ctx.store,escalao,todayIso());
if(Array.isArray(fromDomain))return fromDomain.map(r=>({nome:r.nome||r.name||"",
  numero:r.numero,absences:Number(r.absences??r.ausencias??r.faltas??0),
  total:Number(r.total??r.convocadas??0),escalao:r.escalao||escalao}))
  .filter(r=>r.nome);
return repeatedAbsencesLocal(escalao);}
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
${ESCALOES.map(escalao=>{const cov=gestaoCoverage(ctx.store,escalao,today);
const planned=plannedLoad(escalao),absences=repeatedAbsences(escalao);
return `<article class="hm-card hm-card-pad"><h4>${escalao}</h4>
${show("cobertura")?`<p>Eventos ${cov.eventos} · sessões fechadas ${cov.sessoesFechadas}/${cov.sessoesPlaneadas} · presenças ${cov.presencasRegistadas}/${cov.convocadas} · RPE ${cov.rpeRegistados}/${cov.rpeDenominador}</p>`:""}
${show("carga-prevista")?`<p><b>Carga prevista 7 dias</b> (${planned.from} a ${planned.to}):
  ${planned.sessions} sessão(ões) · ${planned.minutes} min · carga ${planned.load} (min×intensidade prevista).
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
${S.reportAthlete?ESCALOES.map(escalao=>`<pre class="gestaoReport">${escHtml(individualReportText(S.reportAthlete,escalao))}</pre>`).join(""):""}
<div class="row"><button class="hm-btn" data-report-individual="copy" ${S.reportAthlete?"":"disabled"}>Copiar individual</button>
<button class="hm-btn" data-report-individual="pdf" ${S.reportAthlete?"":"disabled"}>PDF individual</button></div>
</fieldset>`:""}
${show("alertas")?`<h4>Alertas accionáveis</h4><div class="gestaoList">${alerts.length?alerts.map(a=>{
const target=alertTarget(a);
return `<article class="gestaoAgendaRow"><div><b>${escHtml(a.escalao)}</b><span>${escHtml(a.kind)}</span></div>
<div class="gestaoEvent"><strong>${escHtml(a.title)}</strong><small>${escHtml(a.detail)}</small>
<button class="hm-btn" data-alert-open="${escHtml(target.tab)}"
 data-alert-collection="${escHtml(target.collection)}" data-alert-id="${escHtml(target.id)}"
 data-alert-occurrence="${escHtml(target.occurrenceId)}">Abrir registo exacto</button></div></article>`;}).join("")
:'<p class="emptyState">Sem alertas de gestão.</p>'}</div>`:""}
<form class="gestaoForm" data-review-form><h4>Revisão de microciclo</h4>
<div class="filters">${fieldHtml("title","Título revisão","text","Revisão "+today)}
<label>Escalão<select id="gm-escalao"><option>Sénior Feminino</option><option>Sub18 Feminino</option></select></label>
${fieldHtml("review","Objectivo, sessões, presenças, carga, disponibilidade, foco do jogo e decisão seguinte","textarea","")}
</div><button class="hm-btn hm-btn-primary" type="submit">Guardar revisão</button></form></section>`;}
// ---- arquivo ----
function csvAllLocal(){
const g=book(),sections=[];
sections.push("# eventos");
sections.push(gestaoCsv((g.events||[]).map(e=>({...e,kind:e.type,
  nome:(e.participants||[]).map(p=>p.nome).join(", "),
  notes:e.notes}))));
HandballGestao.GESTAO_COLLECTIONS.forEach(name=>{
  sections.push("# "+name);
  sections.push(gestaoCsv(g[name]||[]));});
return sections.join("\n");}
function csvAll(){
const fromDomain=domainFn("gestaoCsvAll",ctx.store);
if(typeof fromDomain==="string"&&fromDomain.trim())return fromDomain;
if(fromDomain&&typeof fromDomain==="object"&&typeof (fromDomain.csv||fromDomain.text)==="string")
  return fromDomain.csv||fromDomain.text;
const fromBook=domainFn("gestaoCsvAll",book());
if(typeof fromBook==="string"&&fromBook.trim())return fromBook;
return csvAllLocal();}
function conflictsHtml(){
const raw=ctx.store.gestao||{},g=book(),rows=[];
(g.conflicts||[]).filter(c=>c.status!=="resolvido").forEach(c=>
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
(g.events||[]).forEach(e=>Object.entries(e.exceptions||{}).forEach(([date,ex])=>{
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
<p>Fragmento gestão: ${bytes} bytes · eventos ${g.events.length} · sessões ${g.sessions.length} · biblioteca ${g.library.length} · operação ${g.operation.length}. UI lazy; Ao vivo não carrega módulos de gestão.</p>
<p>Apagar atleta remove participantes e registos de gestão com esse CIPA; histórico estatístico agregado fica. Sem contas, auditoria é por aparelho/data, não por pessoa.</p>
<div class="row"><button class="hm-btn" data-archive-json>Exportar JSON gestão</button>
<button class="hm-btn" data-archive-csv>Exportar CSV todas as colecções e eventos</button></div>
<fieldset class="gestaoArchiveSeason"><legend>Arquivar época</legend>
<div class="filters"><label>Época<select id="archive-season">
${[...new Set([seasonOf(todayIso()),...seasons])].map(s=>`<option ${S.archiveView.season===s?"selected":""}>${escHtml(s)}</option>`).join("")}
</select></label></div>
<button class="hm-btn" data-archive-season>Arquivar época escolhida (eventos e registos)</button>
<p class="hint">Arquivar não apaga: registos ficam archived e eventos da época ficam marcados; tombstones continuam a proteger a sincronização.</p>
</fieldset>
<fieldset class="gestaoArchiveImport"><legend>Importar CSV com pré-visualização</legend>
<div class="filters"><label>Colecção<select id="archive-collection">
${HandballGestao.GESTAO_COLLECTIONS.filter(n=>n!=="audit").map(n=>`<option ${S.archiveView.collection===n?"selected":""}>${n}</option>`).join("")}
</select></label>
<label>Ficheiro CSV<input type="file" id="archive-csv-file" accept=".csv,text/csv,text/plain"></label></div>
<label>CSV (separador ;)<textarea id="archive-csv" rows="5" placeholder="title;escalao;teamName;date;nome;value;unit">${escHtml(S.archiveView.csvText)}</textarea></label>
<button class="hm-btn" data-archive-preview>Pré-visualizar e validar</button>
${csvPreviewHtml(S.archiveView.preview,'data-archive-import-csv="1"')}
</fieldset>
<label>Importar JSON gestão<textarea id="gm-import-json" rows="5"></textarea></label>
<button class="hm-btn" data-import-json>Importar e fundir JSON</button>
<h4>Conflitos e tombstones visíveis</h4>${conflictsHtml()}
<h4>Registo local de alterações</h4><div class="gestaoList">${g.audit.slice(-30).reverse().map(r=>
`<p><b>${escHtml(r.date)}</b> ${escHtml(r.title)} · ${escHtml(r.notes||"")}</p>`).join("")||'<p class="emptyState">Sem alterações registadas.</p>'}</div></section>`;}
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
  persist(HandballGestao.upsertGestaoRecord(book(),"operation",
    {...record,status,date:todayIso(),equipmentState:{state:status,date:todayIso()},
     notes:[record.notes,status+" em "+todayIso()].filter(Boolean).join("\n")},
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
  renderGestaoTab();};
const commTextValue=()=>panel.querySelector("#comm-text")?.value||
  communicationText(S.commView.kind,S.commView.escalao);
panel.querySelectorAll("[data-comm-share]").forEach(b=>b.onclick=async()=>{
  const textValue=commTextValue();S.commView.text=textValue;
  if(navigator.share){try{await navigator.share(
    {title:"Gestão "+S.commView.escalao,text:textValue});return;}catch{}}
  copyText(textValue);});
panel.querySelectorAll("[data-comm-copy]").forEach(b=>b.onclick=()=>copyText(commTextValue()));
panel.querySelectorAll("[data-comm-pdf]").forEach(b=>b.onclick=()=>
  download("comunicacao-"+S.commView.kind+".pdf",gestaoPdfBlob(commTextValue()),"application/pdf"));
panel.querySelectorAll("[data-comm-register]").forEach(b=>b.onclick=()=>{
  const sentDate=panel.querySelector("#comm-sent-date")?.value||todayIso();
  const group=panel.querySelector("#comm-group")?.value||S.commView.group;
  S.commView.group=group;S.commView.text=commTextValue();
  persist(HandballGestao.upsertGestaoRecord(book(),"communications",
    {id:uid("comunicacao"),kind:"registo-envio",
     title:"Envio "+S.commView.kind+" · "+S.commView.escalao,escalao:S.commView.escalao,
     teamName:ctx.store.minhaEquipa||"",date:sentDate,season:seasonOf(sentDate),
     status:"fechado",channel:"partilha/WhatsApp/email/cópia/PDF",group,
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
  const textValue=ESCALOES.map(escalao=>individualReportText(S.reportAthlete,escalao)).join("\n\n");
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
const review=panel.querySelector("[data-review-form]");
if(review)review.onsubmit=ev=>{ev.preventDefault();
  const get=id=>panel.querySelector("#gm-"+id)?.value||"";
  persist(HandballGestao.upsertGestaoRecord(book(),"communications",
    {id:uid("revisao"),kind:"revisao-microciclo",title:get("title"),
     escalao:get("escalao"),date:todayIso(),review:get("review"),status:"fechado"},
    null,ctx.store.deviceId));};
// arquivo
panel.querySelectorAll("[data-archive-json]").forEach(b=>b.onclick=()=>
  download("gestao.json",JSON.stringify(book(),null,2),"application/json"));
panel.querySelectorAll("[data-archive-csv]").forEach(b=>b.onclick=()=>
  download("gestao-todas-coleccoes.csv",csvAll(),"text/csv;charset=utf-8"));
panel.querySelectorAll("[data-archive-season]").forEach(b=>b.onclick=async()=>{
  const season=panel.querySelector("#archive-season")?.value||S.archiveView.season;
  S.archiveView.season=season;
  if(!await confirmarNaApp("Arquivar a época "+season+"? Eventos e registos ficam marcados, nada é apagado."))return;
  const fromDomain=domainFn("gestaoArchiveSeason",book(),season);
  let next=null;
  if(fromDomain&&typeof fromDomain==="object"){
    if(Array.isArray(fromDomain.events))next=fromDomain;
    else if(fromDomain.gestao&&Array.isArray(fromDomain.gestao.events))next=fromDomain.gestao;
    else if(fromDomain.book&&Array.isArray(fromDomain.book.events))next=fromDomain.book;}
  if(!next){next=book();
    HandballGestao.GESTAO_COLLECTIONS.forEach(name=>next[name].forEach(r=>{
      if(r.season===season)r.archived=true;}));
    next.events.forEach(e=>{if(e.season===season){
      e.tags=[...new Set([...(e.tags||[]),"arquivado:"+season])];
      if(e.status==="planeado"&&e.date<todayIso())e.status="realizado";}});
    next=HandballGestao.normalizeGestao(next);}
  persist(next);mostrarMensagem("Época "+season+" arquivada.");});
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
  if(HandballGestao.gestaoImportRecords)next=HandballGestao.gestaoImportRecords(next,S.archiveView.collection,S.archiveView.preview.rows,null,ctx.store.deviceId);
  else S.archiveView.preview.rows.forEach(r=>{next=HandballGestao.upsertGestaoRecord(next,S.archiveView.collection,r,null,ctx.store.deviceId);});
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
panel.querySelectorAll("[data-import-json]").forEach(b=>b.onclick=()=>{
  try{const imported=JSON.parse(panel.querySelector("#gm-import-json").value);
    persist(HandballGestao.mergeGestao(book(),imported,{auditImport:true,deviceId:ctx.store.deviceId}));}
  catch(e){mostrarMensagem("JSON inválido: "+e.message);}});
}
