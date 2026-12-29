// handball_muse gestao modulos: sessoes, disponibilidade e
// desenvolvimento + shell generica (lista/formulario) e API publica
// GESTAO_MODULE_TABS/gestaoModuleHtml/bindGestaoModules. Biblioteca/
// quadro em 41b, operacao/comunicacao/relatorios/arquivo em 41c,
// estado/helpers partilhados em 41a. Sem mudar comportamento/API.
import { domainFn, save, renderGestaoTab, gestaoPdfBlob, todayIso, uid, ESCALOES, CONFIG, book, persist, download, copyText, athleteKeyOf, athleteOptions, parseBlocks, serializeBlocks, sessionLoad, availabilityStatus, serializeAttempts, parseChecklist, serializeChecklist, fieldHtml, formExtrasHtml, versionOf, cipaOfAthleteKey, individualReportText, csvPreview, csvPreviewHtml, consumeOpenRecord, startEdit, syncBlocksFromDom, syncAttemptsFromDom, syncChecklistFromDom, ctx, registerModule, escHtml, semAcentos, seasonOf, mostrarMensagem, confirmarNaApp, HandballGestao, gestaoAddDays, gestaoWeekMonday, GESTAO_MODULE_TABS, S } from "./41a-gestao-modulos-base.mjs?v=v8.136.0";
import { libraryRows, libraryPanelHtml, boardHtml, bindBiblioteca,
bindQuadro } from "./41b-gestao-biblioteca-quadro.mjs?v=v8.136.0";
import { communicationPanelHtml, reportsHtml, archiveHtml,
bindOperacaoComunicacao, bindRelatoriosArquivo }
from "./41c-gestao-operacao-relatorios.mjs?v=v8.136.0";
export { GESTAO_MODULE_TABS };
function sessionsPanelHtml(){
const templates=book().templates.filter(r=>!r.archived);
return `<p class="hint">Session Builder: blocos estruturados, ligação a evento/treino, presenças/RPE do treino e previsto vs realizado por bloco. Guardar modelo a partir da sessão escolhida (botão em cada sessão).</p>
<div class="row"><button class="hm-btn" data-gm-duplicate-week>Duplicar semana +7 dias</button></div>
${templates.length?`<h4>Modelos de sessão</h4><div class="gestaoList">${templates.map(r=>`
<article class="gestaoAgendaRow"><div><b>Modelo</b><span>${escHtml(r.escalao)}</span></div>
<div class="gestaoEvent"><strong>${escHtml(r.title)}</strong><small>${escHtml(r.objective||"")} · ${parseBlocks(r.blocks).length} bloco(s)</small>
<span class="row"><button class="hm-btn" data-gm-use-template="${escHtml(r.id)}">Usar modelo hoje</button>
<button class="hm-btn" data-gm-delete="templates:${escHtml(r.id)}">Apagar modelo</button></span>
</div></article>`).join("")}</div>`:""}`;}
function developmentSeriesLocal(escalao,athlete,indicator){
return book().development.filter(r=>!r.archived&&r.escalao===escalao&&
  (!athlete||athleteKeyOf(r)===athlete)&&(!indicator||r.indicator===indicator)&&
  r.value!=null&&Number.isFinite(Number(r.value))&&r.date)
  .map(r=>({date:r.date,value:Number(r.value),unit:r.unit||"",title:r.title,
    nome:r.nome,indicator:r.indicator}))
  .sort((a,b)=>a.date.localeCompare(b.date));}
function developmentSeries(escalao,athlete,indicator){
const cipa=cipaOfAthleteKey(athlete);
const fromDomain=cipa||!athlete?domainFn("gestaoDevelopmentSeries",
  book().development,cipa,indicator):undefined;
const rows=Array.isArray(fromDomain)?fromDomain:
  Array.isArray(fromDomain?.points)?fromDomain.points:
  Array.isArray(fromDomain?.series)?fromDomain.series:null;
if(rows&&rows.length)return rows.map(r=>({date:r.date||r.data||"",
  value:Number(r.value??r.valor),unit:r.unit||r.unidade||"",title:r.title||"",
  nome:r.nome||"",indicator:r.indicator||indicator}))
  .filter(r=>r.date&&Number.isFinite(r.value)&&(!r.escalao||r.escalao===escalao))
  .sort((a,b)=>a.date.localeCompare(b.date));
return developmentSeriesLocal(escalao,athlete,indicator);}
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
    <title>${escHtml(p.date)} · ${escHtml(p.value)} ${escHtml(p.unit)}</title></circle>
    <text x="${x(i)}" y="${y(p.value)-10}" text-anchor="middle" class="gestaoChartText">${escHtml(p.value)}</text>
    <text x="${x(i)}" y="${h-pad+18}" text-anchor="middle" class="gestaoChartText">${escHtml(p.date.slice(5))}</text>`).join("")}
  <text x="${pad}" y="20" class="gestaoChartText">máx ${escHtml(max)} · mín ${escHtml(min)} · n=${points.length}</text>
  </svg>`;}
function comparisonHtml(escalao,indicator,athlete){
if(!indicator)return `<p class="hint">Escolhe indicador para comparar dentro do escalão, sempre com amostra.</p>`;
const fromDomain=domainFn("gestaoComparison",book().development,
  {escalao,title:indicator});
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
    Só dentro do escalão; sem amostra não há conclusão.</p>`;}
const rows=book().development.filter(r=>!r.archived&&r.escalao===escalao&&
  r.indicator===indicator&&r.value!=null&&Number.isFinite(Number(r.value)));
const latestByAthlete=new Map();
rows.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date)))
  .forEach(r=>latestByAthlete.set(athleteKeyOf(r),Number(r.value)));
const values=[...latestByAthlete.values()].sort((a,b)=>a-b);
if(!values.length)return `<p class="hint">Sem valores para ${escHtml(indicator)} em ${escHtml(escalao)} (amostra 0).</p>`;
const mean=values.reduce((n,v)=>n+v,0)/values.length;
const median=values.length%2?values[(values.length-1)/2]:
  (values[values.length/2-1]+values[values.length/2])/2;
const mine=athlete?latestByAthlete.get(athlete):null;
return `<p><b>Comparação ${escHtml(escalao)} · ${escHtml(indicator)}:</b>
  amostra n=${values.length} atleta(s) (último valor de cada uma) ·
  média ${mean.toFixed(2)} · mediana ${median.toFixed(2)} ·
  mín ${values[0]} · máx ${values[values.length-1]}${
  mine!=null?" · atleta escolhida "+mine:""}. Só dentro do escalão; sem amostra não há conclusão.</p>`;}
function developmentPanelHtml(){
const athletes=athleteOptions();
const indicators=[...new Set(book().development.map(r=>r.indicator).filter(Boolean))].sort();
if(!S.devView.indicator&&indicators.length)S.devView.indicator=indicators[0];
const points=developmentSeries(S.devView.escalao,S.devView.athlete,S.devView.indicator);
const warnings=athletes.map(a=>{const n=book().development.filter(r=>!r.archived&&
  r.kind==="objectivo"&&athleteKeyOf(r)===athleteKeyOf(a)&&r.status!=="fechado").length;
  return n&&(n<2||n>4)?a.nome+": "+n+" objectivo(s)":null;}).filter(Boolean);
return `<div class="filters">
<label>Escalão<select id="dev-escalao">${ESCALOES.map(e=>`<option ${S.devView.escalao===e?"selected":""}>${e}</option>`).join("")}</select></label>
<label>Atleta<select id="dev-athlete"><option value="">Todas (série do escalão)</option>
${athletes.map(a=>`<option value="${escHtml(athleteKeyOf(a))}" ${S.devView.athlete===athleteKeyOf(a)?"selected":""}>${a.numero??"—"} ${escHtml(a.nome)}</option>`).join("")}</select></label>
<label>Indicador<select id="dev-indicator"><option value="">Escolher indicador</option>
${indicators.map(i=>`<option ${S.devView.indicator===i?"selected":""}>${escHtml(i)}</option>`).join("")}</select></label>
</div>
${warnings.length?`<p class="gestaoWarning">⚠ Fora do intervalo 2–4 objectivos: ${warnings.map(escHtml).join("; ")}.</p>`:""}
<h4>Evolução ${S.devView.indicator?"· "+escHtml(S.devView.indicator):""} (n=${points.length})</h4>
${seriesChartHtml(points)}
${comparisonHtml(S.devView.escalao,S.devView.indicator,S.devView.athlete)}
<div class="row"><button class="hm-btn" data-dev-report ${S.devView.athlete?"":"disabled"}>Relatório individual (copiar)</button>
<button class="hm-btn" data-dev-report-pdf ${S.devView.athlete?"":"disabled"}>Relatório individual PDF</button></div>
<label>Importar CSV (separador ;)<textarea id="gm-csv" rows="3" placeholder="title;escalao;teamName;date;nome;indicator;value;unit"></textarea></label>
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
if(tab==="biblioteca")extra=`<small>${escHtml(r.category||"sem categoria")} · v${versionOf(r)} ·
  ${r.favourite?"★ favorito":""}${r.attachTo?" · anexado a "+escHtml(r.attachTo):""}</small>`;
if(tab==="operacao"){const items=Array.isArray(r.checklistItems)&&r.checklistItems.length?
  r.checklistItems.map(i=>({done:!!(i.done||i.checked),text:i.title||i.label||i.text||""})):
  parseChecklist(r.notes);
  const done=items.filter(i=>i.done).length;
  extra=`${items.length?`<small>Checklist ${done}/${items.length} feitos</small>
  <span class="gestaoChecklistInline">${items.map((item,i)=>`
    <label class="gestaoCalled"><input type="checkbox" data-op-check="${escHtml(r.id)}:${i}" ${item.done?"checked":""}>
    <span class="${item.done?"gestaoDone":""}">${escHtml(item.text)}</span></label>`).join("")}</span>`:""}
  ${r.attachTo?`<small>Evento: ${escHtml(r.attachTo)}</small>`:""}`;}
if(tab==="comunicacao")extra=`<small>${escHtml(r.channel||"")}${r.group?" · "+escHtml(r.group):""}
  ${r.sentAt?" · enviado em "+escHtml(String(r.sentAt).slice(0,10)):" · por enviar"}</small>`;
return `<article class="gestaoAgendaRow ${highlighted?"gestaoHighlight":""}"
  data-gestao-record="${escHtml(CONFIG[tab].collection)}:${escHtml(r.id)}">
<div><b>${escHtml(r.date||r.dueDate||"sem data")}</b><span>${escHtml(r.escalao)} · ${escHtml(r.status)}</span></div>
<div class="gestaoEvent"><strong>${escHtml(r.title)}</strong>
<small>${escHtml([r.kind,r.nome,r.objective,r.category,r.restriction,
  r.value!=null?r.value+" "+(r.unit||""):"",r.responsible].filter(Boolean).join(" · "))}</small>
${extra}
${r.url?`<a href="${escHtml(r.url)}" target="_blank" rel="noopener noreferrer">Abrir referência</a>`:""}
<span class="row">
<button class="hm-btn" data-gm-edit="${tab}:${escHtml(r.id)}">Editar</button>
<button class="hm-btn" data-gm-delete="${tab}:${escHtml(r.id)}">Apagar</button>
<button class="hm-btn" data-gm-export="${tab}:${escHtml(r.id)}">Exportar texto/PDF</button>
${tab==="sessoes"?`<button class="hm-btn" data-gm-template="${escHtml(r.id)}">Guardar esta sessão como modelo</button>
<button class="hm-btn" data-gm-duplicate="${tab}:${escHtml(r.id)}">Duplicar sessão</button>`:""}
${tab==="biblioteca"?`<button class="hm-btn" data-lib-favourite="${escHtml(r.id)}" aria-pressed="${!!r.favourite}">${r.favourite?"★ Favorito":"☆ Favorito"}</button>
<button class="hm-btn" data-gm-duplicate="${tab}:${escHtml(r.id)}">Duplicar</button>
<button class="hm-btn" data-lib-new-version="${escHtml(r.id)}">Versão nova</button>`:""}
${tab==="operacao"&&r.kind==="equipamento"?`<button class="hm-btn" data-op-equipment="${escHtml(r.id)}:entregue">Entregue</button>
<button class="hm-btn" data-op-equipment="${escHtml(r.id)}:devolvido">Devolvido</button>`:""}
</span></div></article>`;}
function moduleHtml(tab){
const cfg=CONFIG[tab];
let rows=book()[cfg.collection].filter(r=>!r.archived);
if(tab==="biblioteca")rows=libraryRows();
const e=S.editingModule?.tab===tab?S.editingModule.record:null;
return `<section class="gestaoModule"><div class="gestaoRosterHead"><h3>${cfg.title}</h3>
<button class="hm-btn" data-gm-new="${tab}">Novo registo</button></div>
${tab==="sessoes"?sessionsPanelHtml():""}
${tab==="disponibilidade"?`<p class="hint">Sem diagnóstico, tratamento, medicação ou documentos clínicos. Estado derivado de estado/restrição/retorno; convocatória e sessão avisam, incluir continua decisão tua.</p>`:""}
${tab==="desenvolvimento"?developmentPanelHtml():""}
${tab==="biblioteca"?libraryPanelHtml():""}
${tab==="comunicacao"?communicationPanelHtml():""}
${e?`<form class="gestaoForm" data-gm-form="${tab}"><h4>${e.id?"Editar":"Novo"} · ${cfg.title}</h4>
<div class="filters">
<label>Tipo<select id="gm-kind">${cfg.kinds.map(k=>`<option ${e.kind===k?"selected":""}>${k}</option>`).join("")}</select></label>
${fieldHtml("title","Título","text",e.title)}
<label>Escalão<select id="gm-escalao">${ESCALOES.map(x=>`<option ${e.escalao===x?"selected":""}>${x}</option>`).join("")}</select></label>
${fieldHtml("teamName","Equipa","text",e.teamName||ctx.store.minhaEquipa||"")}
${fieldHtml("date","Data","date",e.date||todayIso())}
<label>Estado<select id="gm-status">${["activo","planeado","fechado","limitada","indisponivel","em-retorno","disponivel","entregue","devolvido","arquivado"].map(x=>`<option ${e.status===x?"selected":""}>${x}</option>`).join("")}</select></label>
${cfg.fields.map(([n,l,t])=>fieldHtml(n,l,t,
  n==="sentAt"&&e.sentAt?String(e.sentAt).slice(0,10):e[n])).join("")}
${formExtrasHtml(tab,e)}
<label><input type="checkbox" id="gm-favourite" ${e.favourite?"checked":""}> Favorito</label>
<label><input type="checkbox" id="gm-archived" ${e.archived?"checked":""}> Arquivar</label></div>
<div class="row"><button class="hm-btn hm-btn-primary" type="submit">Guardar</button>
<button class="hm-btn" type="button" data-gm-cancel>Cancelar</button></div></form>`:""}
<div class="gestaoList">${rows.length?rows.map(r=>recordRowHtml(tab,r)).join("")
:'<p class="emptyState">Sem registos neste filtro. Cria o primeiro; sénior e Sub18 ficam separados pelo escalão.</p>'}</div></section>`;}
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
panel.querySelectorAll("[data-gm-duplicate]").forEach(b=>b.onclick=()=>{
  const[tab,id]=b.dataset.gmDuplicate.split(":");
  const collection=CONFIG[tab].collection;
  const source=book()[collection].find(r=>r.id===id);if(!source)return;
  persist(HandballGestao.upsertGestaoRecord(book(),collection,
    {...source,id:uid(tab),title:source.title+" (cópia)",date:todayIso(),
     status:tab==="sessoes"?"planeado":source.status},null,ctx.store.deviceId));
  mostrarMensagem("Registo duplicado.");});
panel.querySelectorAll("[data-gm-export]").forEach(b=>b.onclick=()=>{
  const[tab,id]=b.dataset.gmExport.split(":");
  const r=book()[CONFIG[tab].collection].find(x=>x.id===id);if(!r)return;
  const textValue=[r.title,r.escalao,r.date,r.objective||r.message||r.description||r.notes||"",
    r.blocks?"Blocos:\n"+r.blocks:"",r.attempts?"Tentativas:\n"+r.attempts:""]
    .filter(Boolean).join("\n");
  copyText(textValue);
  download("gestao-"+semAcentos(r.title)+".pdf",gestaoPdfBlob(textValue),"application/pdf");});
panel.querySelectorAll("[data-gm-form]").forEach(form=>form.onsubmit=ev=>{
  ev.preventDefault();const tab=form.dataset.gmForm,cfg=CONFIG[tab],e=S.editingModule.record;
  const get=id=>panel.querySelector("#gm-"+id)?.value??e[id]??"";
  syncBlocksFromDom(panel);syncAttemptsFromDom(panel);syncChecklistFromDom(panel);
  const record={...e,id:e.id||uid(tab),kind:get("kind"),title:get("title"),
    escalao:get("escalao"),teamName:get("teamName"),
    season:seasonOf(get("date")||todayIso()),date:get("date"),status:get("status"),
    favourite:panel.querySelector("#gm-favourite")?.checked,
    archived:panel.querySelector("#gm-archived")?.checked};
  cfg.fields.forEach(([name])=>record[name]=get(name));
  const attach=panel.querySelector("#gm-attachTo");
  if(attach)record.attachTo=attach.value;
  const athleteSelect=panel.querySelector("#gm-athlete");
  if(athleteSelect&&athleteSelect.value!==""){
    const athlete=athleteOptions()[Number(athleteSelect.value)];
    if(athlete){record.nome=athlete.nome;record.cipa=athlete.cipa;
      record.numero=athlete.numero;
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
    record.actual=load.done?{durationMin:load.actualMin,load:load.actual}:record.actual||null;
    record.focusSource="ultimo-jogo-tendencias";}
  if(tab==="desenvolvimento"){
    record.attempts=serializeAttempts(S.devAttempts||[]);
    const scale=panel.querySelector("#gm-scale")?.value;
    if(scale){record.unit=record.unit||scale;
      if(!String(record.protocol||"").includes("escala"))
        record.protocol=[record.protocol,"escala "+scale].filter(Boolean).join(" · ");}
    record.attemptsData=(S.devAttempts||[]).map(a=>({value:a.value===""?null:Number(a.value),
      unit:a.unit,valid:a.valid,note:a.note}));
    if(scale==="1-5"){record.scaleMin=1;record.scaleMax=5;}
    if(scale==="1-10"){record.scaleMin=1;record.scaleMax=10;}
    record.links=record.attachTo?[record.attachTo]:record.links||[];
    record.libraryId=String(record.attachTo||"").startsWith("biblioteca:")?
      record.attachTo.slice(11):record.libraryId||"";
    record.playbookId=String(record.attachTo||"").startsWith("playbook:")?
      record.attachTo.slice(9):record.playbookId||"";
    const valid=(S.devAttempts||[]).filter(a=>a.valid&&a.value!==""&&
      Number.isFinite(Number(a.value)));
    if(valid.length&&record.value==="")record.value=Math.max(...valid.map(a=>Number(a.value)));}
  if(tab==="biblioteca"){
    record.category=panel.querySelector("#gm-category")?.value||record.category||"Outro";
    record.version=Math.max(1,Number(panel.querySelector("#gm-version")?.value)||1);
    record.versionNo=record.version;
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
    if(record.kind==="equipamento")
      record.equipmentState={state:record.status,date:todayIso()};
    record.eventId=String(record.attachTo||"").startsWith("evento:")?
      record.attachTo.slice(7):record.eventId||"";}
  if(tab==="comunicacao"&&record.sentAt&&/^\d{4}-\d{2}-\d{2}$/.test(record.sentAt))
    record.sentAt=record.sentAt+"T12:00:00.000Z";
  if(["disponibilidade","desenvolvimento"].includes(tab)&&!record.nome){
    mostrarMensagem("Escolhe a atleta no selector do plantel/FAP antes de guardar.");return;}
  S.editingModule=null;S.sessionBlocks=S.devAttempts=S.checklistItems=null;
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
  if(objective){objective.value=b.dataset.focusUse;objective.focus();}});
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
  persist(HandballGestao.upsertGestaoRecord(book(),"templates",
    {...session,id:uid("modelo"),kind:"modelo-sessao",status:"activo"},
    null,ctx.store.deviceId));
  mostrarMensagem("Modelo guardado a partir de: "+session.title);});
const dupWeek=panel.querySelector("[data-gm-duplicate-week]");
if(dupWeek)dupWeek.onclick=()=>{let next=book();
  const monday=gestaoWeekMonday(todayIso());
  next.sessions.filter(r=>r.date>=monday&&r.date<=gestaoAddDays(monday,6)).forEach(r=>{
    next=HandballGestao.upsertGestaoRecord(next,"sessions",
      {...r,id:uid("sessao"),date:gestaoAddDays(r.date,7),status:"planeado",
       blocks:serializeBlocks(parseBlocks(r.blocks).map(b=>({...b,state:"planeado",
         actualMinutes:null,actualIntensity:null})))},null,ctx.store.deviceId);});
  persist(next);};
panel.querySelectorAll("[data-gm-use-template]").forEach(b=>b.onclick=()=>{
  const t=book().templates.find(r=>r.id===b.dataset.gmUseTemplate);if(!t)return;
  persist(HandballGestao.upsertGestaoRecord(book(),"sessions",
    {...t,id:uid("sessao"),kind:"sessao",date:todayIso(),status:"planeado"},
    null,ctx.store.deviceId));});
// desenvolvimento
const devEscalao=panel.querySelector("#dev-escalao");
if(devEscalao)devEscalao.onchange=()=>{S.devView.escalao=devEscalao.value;renderGestaoTab();};
const devAthlete=panel.querySelector("#dev-athlete");
if(devAthlete)devAthlete.onchange=()=>{S.devView.athlete=devAthlete.value;renderGestaoTab();};
const devIndicator=panel.querySelector("#dev-indicator");
if(devIndicator)devIndicator.onchange=()=>{S.devView.indicator=devIndicator.value;renderGestaoTab();};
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
