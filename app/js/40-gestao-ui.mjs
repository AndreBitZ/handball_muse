import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.136.0";
import { escHtml, semAcentos, seasonOf, mostrarMensagem, confirmarNaApp } from "./01-utils-xg.mjs?v=v8.136.0";
import { normalizeEscalao } from "./00f-ecra-escalao.mjs?v=v8.136.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.136.0";
import { HandballGestao, GESTAO_TYPES, GESTAO_INTENTIONS, GESTAO_PRESENCES,
gestaoOccurrences, gestaoWeekSummary, gestaoConvocatoriaText,
gestaoAddDays, gestaoWeekMonday, gestaoAthleteKey } from "./39-gestao.mjs?v=v8.136.0";
// Helpers novos do domínio (outro agente): import por namespace para a UI
// funcionar com fallback defensivo enquanto ainda não existirem.
import * as GestaoDomain from "./39-gestao.mjs?v=v8.136.0";
const domainFn=(name,...args)=>{try{const fn=GestaoDomain[name]||
  GestaoDomain.HandballGestao?.[name];
  return typeof fn==="function"?fn(...args):undefined;}catch{return undefined;}};
import { CloudFilesAdapter } from "./00e-adaptadores.mjs?v=v8.136.0";
import { GESTAO_MODULE_TABS, gestaoModuleHtml, bindGestaoModules } from "./41-gestao-modulos-ui.mjs?v=v8.136.0";
const $=(...a)=>callModule("$",...a);
const save=(...a)=>callModule("save",...a);
const rosterForTeam=(...a)=>callModule("rosterForTeam",...a);
const teamCatalog=(...a)=>callModule("teamCatalog",...a);
const setTab=(...a)=>callModule("setTab",...a);
const todayIso=()=>{const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());
return d.toISOString().slice(0,10);};
const fmtDate=d=>new Date(d+"T12:00:00").toLocaleDateString("pt-PT",
{weekday:"short",day:"numeric",month:"short"});
const typeLabel=k=>GESTAO_TYPES.find(x=>x.key===k)?.label||k;
let gestaoTab="semana",weekOffset=0,selectedOccurrenceId="",editing=null;
let agendaView="lista",agendaAnchor=todayIso();
let filters={from:gestaoAddDays(todayIso(),-14),to:gestaoAddDays(todayIso(),60),
escalao:"",team:"",type:"",q:""};
let formParticipants=[];
function teamOptions(){
const rows=[],seen=new Set();
const add=(name,season,escalao,extra={})=>{if(!name)return;
  escalao=normalizeEscalao(escalao,escalao);season=season||seasonOf(todayIso());
  const ent=HandballOrganization.teamEntityFor(name,escalao,extra);
  const key=[ent.teamEntityId,season,escalao].join("|");if(seen.has(key))return;seen.add(key);
  rows.push({name,season,escalao,...ent});};
(ctx.store.organizacao?.teams||[]).forEach(t=>add(t.name,t.season||seasonOf(todayIso()),t.escalao,t));
try{teamCatalog().forEach(t=>add(t.name,t.season,t.escalao,t));}catch{}
if(ctx.store.minhaEquipa){add(ctx.store.minhaEquipa,seasonOf(todayIso()),"Sénior Feminino");
  add(ctx.store.minhaEquipa,seasonOf(todayIso()),"Sub18 Feminino");}
(ctx.store.gestao?.events||[]).forEach(e=>add(e.teamName,e.season,e.escalao,e));
return rows.sort((a,b)=>a.escalao.localeCompare(b.escalao,"pt")||
  a.teamEntityName.localeCompare(b.teamEntityName,"pt"));
}
function rosterParticipants(team,season,escalao,existing=[]){
const byKey=new Map(existing.map(p=>[gestaoAthleteKey(p),{...p}]));
let roster=[];try{roster=rosterForTeam(team,season,escalao)||[];}catch{}
roster.forEach(p=>{const base={cipa:p[2]||"",numero:p[0],nome:p[1],
    convocada:true,intencao:"nao-respondeu",presenca:"por-registar",motivo:""};
  const key=gestaoAthleteKey(base);
  if(!byKey.has(key))byKey.set(key,base);});
return [...byKey.values()].sort((a,b)=>(a.numero??999)-(b.numero??999)||a.nome.localeCompare(b.nome,"pt"));
}
function allAthleteOptions(){
const byKey=new Map();
Object.values(ctx.store.atletas||{}).forEach(a=>{const p={cipa:a.cipa||"",
  numero:a.numero??null,nome:a.nomeCurto||a.nome||""};
  if(p.nome)byKey.set(gestaoAthleteKey(p),p);});
Object.entries(ctx.store.fap?.escaloes||{}).forEach(([key,esc])=>{
  const escalao=normalizeEscalao(esc?.label||esc?.escalao,key);
  (esc?.equipas||[]).forEach(t=>(t.plantel||[]).forEach(pl=>{
    const p={cipa:pl.cipa||"",numero:pl.numero,nome:pl.nomeCurto||pl.nome||"",
      sourceTeamName:t.nome,sourceEscalao:escalao};
    if(p.nome&&!byKey.has(gestaoAthleteKey(p)))byKey.set(gestaoAthleteKey(p),p);}));});
return [...byKey.values()].sort((a,b)=>a.nome.localeCompare(b.nome,"pt"));
}
function occurrences(from,to){return gestaoOccurrences(ctx.store,from,to,{includeFap:true});}
function findOccurrence(id){
const wide=occurrences(gestaoAddDays(todayIso(),-370),gestaoAddDays(todayIso(),370));
return wide.find(o=>o.occurrenceId===id)||null;
}
export function openGestaoOccurrence(id){
selectedOccurrenceId=id;gestaoTab="agenda";editing=null;
const occ=findOccurrence(id);
if(occ){filters.from=gestaoAddDays(occ.date,-7);filters.to=gestaoAddDays(occ.date,30);
  agendaAnchor=occ.date;if(agendaView==="lista")agendaView="dia";}
setTab("gestao");
}
function consumeOpenRequest(){
try{const hm=sessionStorage.getItem("hmGestaoOpen");
  if(hm){sessionStorage.removeItem("hmGestaoOpen");sessionStorage.setItem("hmGestaoLastOpen",hm);const req=JSON.parse(hm);
    if(req.tab)gestaoTab=req.tab;
    if(req.escalao)filters.escalao=req.escalao;
    if(req.teamEntityId)filters.team=req.teamEntityId;
    if(req.occurrence){selectedOccurrenceId=req.occurrence;gestaoTab="agenda";
      const occ=findOccurrence(req.occurrence);
      if(occ){agendaAnchor=occ.date;agendaView="dia";filters.from=gestaoAddDays(occ.date,-7);filters.to=gestaoAddDays(occ.date,30);}}
    if(req.record){const [collection,id]=String(req.record).includes(":")?String(req.record).split(/:(.+)/).filter(Boolean):["",req.record];
      try{sessionStorage.setItem("gestaoOpenRecord",JSON.stringify({collection,id}));}catch{}}
    if(req.tab||req.occurrence||req.record)return;}
  const raw=sessionStorage.getItem("gestaoOpenOccurrence");
  if(!raw)return;sessionStorage.removeItem("gestaoOpenOccurrence");
  const req=JSON.parse(raw),id=typeof req==="string"?req:req?.occurrenceId||req?.id;
  if(id){selectedOccurrenceId=id;gestaoTab="agenda";editing=null;
    const occ=findOccurrence(id);
    if(occ){agendaAnchor=occ.date;agendaView="dia";}}}catch{}}
function countsHtml(o){const c=o.counts;return `<span class="gestaoCounts">
<b>${c.convocadas}</b> convocadas · confirmaram <b>${c.intencao.confirmou}/${c.convocadas}</b> ·
não responderam <b>${c.intencao["nao-respondeu"]}/${c.convocadas}</b> ·
presentes/atrasadas <b>${c.presentes}/${c.convocadas}</b> ·
ausentes <b>${c.presenca.ausente}/${c.convocadas}</b></span>`;}
export function attachmentUrl(a){
if(a?.url)return a.url;
const id=a?.driveId||a?.driveID||String(a?.note||"").match(/DriveID:\s*([\w-]{8,})/)?.[1]||"";
return CloudFilesAdapter.viewUrl(id);
}
export function attachmentNote(a){
return String(a?.note||"").replace(/DriveID:\s*[\w-]{8,}\s*·?\s*/,"").trim();}
export function attachmentCloudId(a){
return a?.driveId||a?.driveID||
  CloudFilesAdapter.idFromViewUrl(a?.url)||
  String(a?.note||"").match(/DriveID:\s*([\w-]{8,})/)?.[1]||"";}
function recurrenceLabel(o){
if(!o.recurrence)return o.isRecurring?" · recorrente":"";
const n=Number(o.recurrence.interval)||1;
return " · repete "+(n>1?"de "+n+" em "+n+" semanas":"semanalmente")+
  (o.recurrence.until?" até "+o.recurrence.until:"");}
function eventButton(o){
const cancelled=o.status==="cancelado";
return `<button type="button" class="hm-btn gestaoEvent ${o.escalao.includes("Sub18")?"gestaoSub18":"gestaoSenior"} ${cancelled?"gestaoCancelled":""}"
  data-gestao-open="${escHtml(o.occurrenceId)}" aria-label="${escHtml(o.title)}${cancelled?" (cancelado)":""}">
  <span><b>${escHtml(o.startTime||"hora por definir")} · ${escHtml(typeLabel(o.type))}${cancelled?' <span class="gestaoCancelledBadge">CANCELADO</span>':""}</b>
  <strong>${escHtml(o.title)}</strong>
  <small>${escHtml(o.teamEntityName||o.teamName)} · ${escHtml(o.escalao)}${o.location?" · "+escHtml(o.location):""}${o.source==="fap"?" · FAP":o.source==="treino"?" · treino registado":""}${escHtml(recurrenceLabel(o))}</small></span>
  ${countsHtml(o)}</button>`;
}
function weekHtml(){
const monday=gestaoAddDays(gestaoWeekMonday(todayIso()),weekOffset*7);
const sunday=gestaoAddDays(monday,6),rows=occurrences(monday,sunday);
const section=escalao=>{
  const mine=rows.filter(o=>normalizeEscalao(o.escalao,o.escalao)===escalao);
  const summary=gestaoWeekSummary(ctx.store,escalao,
    weekOffset===0?todayIso():monday);
  return `<section class="gestaoWeekTeam"><header><h3>${escHtml(escalao)}</h3>
    <span>${mine.length} evento(s) · não responderam ${summary.naoRespondidas}/${summary.convocadas} · faltas recentes ${summary.faltasRecentes}/${summary.denominadorRecente}</span></header>
    <div class="gestaoWeekGrid">${Array.from({length:7},(_,i)=>{
      const date=gestaoAddDays(monday,i),day=mine.filter(o=>o.date===date);
      return `<div class="gestaoDay ${date===todayIso()?"gestaoToday":""}">
        <h4>${escHtml(fmtDate(date))}</h4>
        ${day.length?day.map(eventButton).join(""):'<p class="gestaoEmpty">Sem eventos</p>'}</div>`;}).join("")}</div></section>`;};
return `<div class="gestaoWeekHead"><button class="hm-btn" data-gestao-week="-1">‹ Semana anterior</button>
  <h3>${escHtml(fmtDate(monday))} – ${escHtml(fmtDate(sunday))}</h3>
  <button class="hm-btn" data-gestao-week="today">Esta semana</button>
  <button class="hm-btn" data-gestao-week="1">Semana seguinte ›</button></div>
  ${section("Sénior Feminino")}${section("Sub18 Feminino")}`;
}
function agendaRange(){
if(agendaView==="dia")return[agendaAnchor,agendaAnchor];
if(agendaView==="semana"){const m=gestaoWeekMonday(agendaAnchor);
  return[m,gestaoAddDays(m,6)];}
if(agendaView==="mes"){const first=agendaAnchor.slice(0,8)+"01";
  const start=gestaoWeekMonday(first);
  return[start,gestaoAddDays(start,41)];}
return[filters.from,filters.to];}
function agendaPeriodLabel(){
const[from,to]=agendaRange();
if(agendaView==="dia")return fmtDate(agendaAnchor);
if(agendaView==="mes")return new Date(agendaAnchor+"T12:00:00")
  .toLocaleDateString("pt-PT",{month:"long",year:"numeric"});
return fmtDate(from)+" – "+fmtDate(to);}
function agendaRowsHtml(rows){
if(agendaView==="dia"){
  return `<div class="gestaoAgenda">${rows.length?rows.map(o=>`<article class="gestaoAgendaRow">
    <div><b>${escHtml(fmtDate(o.date))}</b><span>${escHtml(o.startTime||"hora por definir")}</span></div>
    ${eventButton(o)}</article>`).join(""):'<p class="emptyState">Sem eventos neste dia.</p>'}</div>`;}
if(agendaView==="semana"){
  const[monday]=agendaRange();
  return `<div class="gestaoWeekGrid gestaoAgendaWeek">${Array.from({length:7},(_,i)=>{
    const date=gestaoAddDays(monday,i),day=rows.filter(o=>o.date===date);
    return `<div class="gestaoDay ${date===todayIso()?"gestaoToday":""}">
      <h4><button type="button" class="hm-btn gestaoDayLink" data-gestao-day="${date}">${escHtml(fmtDate(date))}</button></h4>
      ${day.length?day.map(eventButton).join(""):'<p class="gestaoEmpty">Sem eventos</p>'}</div>`;}).join("")}</div>`;}
if(agendaView==="mes"){
  const[start]=agendaRange(),month=agendaAnchor.slice(0,7);
  return `<div class="gestaoMonthGrid" role="grid" aria-label="Calendário mensal">
    ${["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"].map(d=>`<span class="gestaoMonthHead">${d}</span>`).join("")}
    ${Array.from({length:42},(_,i)=>{const date=gestaoAddDays(start,i);
      const day=rows.filter(o=>o.date===date);
      return `<div class="gestaoMonthDay ${date.slice(0,7)!==month?"gestaoOutside":""} ${date===todayIso()?"gestaoToday":""}">
        <button type="button" class="hm-btn gestaoDayLink" data-gestao-day="${date}"
          aria-label="Ver dia ${date}">${Number(date.slice(8,10))}</button>
        ${day.map(o=>`<button type="button" class="hm-btn gestaoMonthChip ${o.escalao.includes("Sub18")?"gestaoSub18":"gestaoSenior"} ${o.status==="cancelado"?"gestaoCancelled":""}"
          data-gestao-open="${escHtml(o.occurrenceId)}" title="${escHtml(o.title)}">
          ${escHtml((o.startTime?o.startTime+" ":"")+o.title)}${o.status==="cancelado"?" (cancelado)":""}</button>`).join("")}
      </div>`;}).join("")}</div>`;}
return `<div class="gestaoAgenda">${rows.length?rows.map(o=>`<article class="gestaoAgendaRow">
  <div><b>${escHtml(fmtDate(o.date))}</b><span>${escHtml(o.startTime||"hora por definir")}</span></div>
  ${eventButton(o)}</article>`).join(""):'<p class="emptyState">Sem eventos neste filtro.</p>'}</div>`;}
function agendaHtml(){
const q=semAcentos(filters.q).toLowerCase();
const[rangeFrom,rangeTo]=agendaRange();
const rows=occurrences(rangeFrom,rangeTo).filter(o=>
  (!filters.escalao||normalizeEscalao(o.escalao,o.escalao)===filters.escalao)&&
  (!filters.team||o.teamEntityId===filters.team)&&
  (!filters.type||o.type===filters.type)&&
  (!q||semAcentos([o.title,o.teamName,o.location,o.notes].join(" ")).toLowerCase().includes(q)));
const teams=teamOptions();
return `<div class="row gestaoAgendaModes" role="group" aria-label="Vista da agenda">
  ${[["dia","Dia"],["semana","Semana"],["mes","Mês"],["lista","Lista"]].map(([k,l])=>
    `<button type="button" class="hm-btn ${agendaView===k?"hm-btn-primary":""}"
      data-gestao-agenda-view="${k}" aria-pressed="${agendaView===k}">${l}</button>`).join("")}
  ${agendaView!=="lista"?`<button type="button" class="hm-btn" data-gestao-agenda-nav="-1" aria-label="Período anterior">‹</button>
  <strong class="gestaoAgendaPeriod">${escHtml(agendaPeriodLabel())}</strong>
  <button type="button" class="hm-btn" data-gestao-agenda-nav="today">Hoje</button>
  <button type="button" class="hm-btn" data-gestao-agenda-nav="1" aria-label="Período seguinte">›</button>
  <label class="gestaoAgendaAnchor">Data<input type="date" id="gestaoAgendaAnchor" value="${escHtml(agendaAnchor)}"></label>`:""}
  </div>
  <div class="filters gestaoFilters">
  <label>De<input type="date" id="gestaoFrom" value="${escHtml(filters.from)}"></label>
  <label>Até<input type="date" id="gestaoTo" value="${escHtml(filters.to)}"></label>
  <label>Escalão<select id="gestaoEscalaoFilter"><option value="">Sénior e Sub18 separados</option>
    ${["Sénior Feminino","Sub18 Feminino"].map(x=>`<option ${filters.escalao===x?"selected":""}>${x}</option>`).join("")}</select></label>
  <label>Equipa<select id="gestaoTeamFilter"><option value="">Todas as equipas</option>
    ${teams.map(t=>`<option value="${escHtml(t.teamEntityId)}" ${filters.team===t.teamEntityId?"selected":""}>${escHtml(t.teamEntityName)} · ${escHtml(t.escalao)}</option>`).join("")}</select></label>
  <label>Tipo<select id="gestaoTypeFilter"><option value="">Todos os tipos</option>
    ${GESTAO_TYPES.map(t=>`<option value="${t.key}" ${filters.type===t.key?"selected":""}>${t.label}</option>`).join("")}</select></label>
  <label>Procurar<input id="gestaoSearch" value="${escHtml(filters.q)}" placeholder="Título, local ou nota"></label></div>
  <p class="hint">${rows.length} evento(s) no filtro. Jogos FAP e treinos existentes aparecem uma vez, ligados à convocatória. Eventos cancelados ficam visíveis como CANCELADO.</p>
  ${agendaRowsHtml(rows)}`;
}
function touchGroupHtml(label,options,current,attr,key){
return `<div class="gestaoTouchGroup" role="group" aria-label="${escHtml(label)}">
  <span class="gestaoTouchLabel">${escHtml(label)}</span>
  <span class="gestaoTouchBtns">${options.map(x=>
    `<button type="button" class="hm-btn gestaoTouchBtn ${current===x.key?"hm-btn-primary":""}"
      data-${attr}="${escHtml(key)}" data-value="${x.key}"
      aria-pressed="${current===x.key}">${x.label}</button>`).join("")}</span></div>`;}
function participantRowsHtml(occ){
if(!occ.participants.length)return `<p class="emptyState">Sem convocadas registadas. Edita o evento para carregar o plantel da equipa.</p>`;
return `<div class="gestaoParticipants">${occ.participants.map(p=>{
  const key=gestaoAthleteKey(p);
  return `<article class="gestaoParticipant gestaoParticipantTouch ${p.convocada?"":"gestaoNotCalled"}">
    <div><b>${p.numero??"—"} ${escHtml(p.nome)}</b>
    <small>${p.convocada?"Convocada":"Não convocada"}${p.sourceTeamName?" · origem "+escHtml(p.sourceTeamName):""}</small></div>
    ${touchGroupHtml("Intenção",GESTAO_INTENTIONS,p.intencao,"gestao-intention",key)}
    ${touchGroupHtml("Presença",GESTAO_PRESENCES,p.presenca,"gestao-presence",key)}
    <label class="gestaoReasonInline">Motivo
      <span class="gestaoReasonRow"><input data-gestao-reason="${escHtml(key)}"
        value="${escHtml(p.motivo||"")}" placeholder="Doença, lesão, escola, outro"
        aria-label="Motivo de ${escHtml(p.nome)}">
      <button type="button" class="hm-btn" data-gestao-reason-save="${escHtml(key)}">Guardar motivo</button></span>
    </label>
  </article>`;}).join("")}</div>`;
}
function availabilityWarningsHtml(occ){
const fromDomain=domainFn("gestaoAvailabilityForOccurrence",ctx.store,occ);
const rows=Array.isArray(fromDomain)?fromDomain:
  Array.isArray(fromDomain?.warnings)?fromDomain.warnings:
  Array.isArray(fromDomain?.rows)?fromDomain.rows:null;
const warnings=rows?rows.map(r=>typeof r==="string"?r:r.detail||
    [r.nome||r.name,r.label||r.status,r.restriction,
     r.returnDate?"retorno "+r.returnDate:""].filter(Boolean).join(" · ")).filter(Boolean):
  (ctx.store.gestao?.availability||[]).filter(r=>r.status!=="fechado"&&
    occ.participants.some(p=>(p.cipa&&p.cipa===r.cipa)||
      semAcentos(p.nome||"").toLowerCase()===semAcentos(r.nome||"").toLowerCase()))
    .map(r=>{const derived=r.cipa?domainFn("gestaoAvailabilityStatus",
        ctx.store.gestao,r.cipa,occ.escalao,occ.teamEntityId,occ.date):undefined;
      const status=typeof derived==="string"?derived:derived?.label||derived?.status||r.status;
      return r.nome+" "+status+(r.restriction?" · "+r.restriction:"")+
        (r.returnDate?" · retorno "+r.returnDate:"");});
return warnings.length?`<p class="gestaoWarning">⚠ Disponibilidade: ${warnings.map(escHtml).join("; ")}. Incluir continua decisão tua.</p>`:"";
}
function detailHtml(){
const occ=selectedOccurrenceId?findOccurrence(selectedOccurrenceId):null;
if(!occ)return "";
return `<section class="hm-card hm-card-pad gestaoDetail" aria-label="Detalhe do evento">
  <div class="gestaoDetailHead"><div><span class="sectionLead">${escHtml(typeLabel(occ.type))} · ${escHtml(occ.escalao)}</span>
  <h3>${escHtml(occ.title)}</h3><p>${escHtml(fmtDate(occ.date))}${occ.startTime?" · "+escHtml(occ.startTime):""}${occ.endTime?"–"+escHtml(occ.endTime):""}
  · ${escHtml(occ.teamEntityName||occ.teamName)}${occ.location?" · "+escHtml(occ.location):""}</p></div>
  <button class="hm-btn" data-gestao-close>Fechar</button></div>
  ${countsHtml(occ)}
  ${occ.arrivalTime?`<p><b>Chegada:</b> ${escHtml(occ.arrivalTime)}</p>`:""}
  ${occ.transport?`<p><b>Transporte:</b> ${escHtml(occ.transport)}</p>`:""}
  ${occ.notes?`<p><b>Notas:</b> ${escHtml(occ.notes)}</p>`:""}
  ${occ.status==="cancelado"?'<p class="gestaoWarning"><b>CANCELADO</b> — ocorrência visível, não conta como evento activo.</p>':""}
  ${occ.recurrence?`<p><b>Recorrência:</b> ${escHtml(recurrenceLabel(occ).replace(/^ · /,""))}</p>`:""}
  ${occ.attachments?.length?`<div class="gestaoAttachments"><b>Anexos</b>
    ${occ.attachments.map(a=>{const url=attachmentUrl(a),driveId=attachmentCloudId(a),
      note=attachmentNote(a);
      return `<span class="gestaoAttachment">${url?
        `<a class="hm-btn" href="${escHtml(url)}" target="_blank" rel="noopener noreferrer">Abrir ${escHtml(a.name||url)}</a>`:
        `<b>${escHtml(a.name||"Anexo")}</b>`}
        <small>${escHtml([a.kind,driveId?"DriveID "+driveId:"",note].filter(Boolean).join(" · "))}</small></span>`;}).join("")}
    </div>`:""}
  <div class="row gestaoActions">
    <button class="hm-btn hm-btn-primary" data-gestao-edit="${escHtml(occ.occurrenceId)}">Editar / convocatória</button>
    <button class="hm-btn" data-gestao-copy="${escHtml(occ.occurrenceId)}">Copiar convocatória</button>
    <button class="hm-btn" data-gestao-text="${escHtml(occ.occurrenceId)}">Exportar texto</button>
    <button class="hm-btn" data-gestao-pdf="${escHtml(occ.occurrenceId)}">Exportar PDF</button>
    ${occ.source==="gestao"?`<button class="hm-btn" data-gestao-cancel="${escHtml(occ.occurrenceId)}">${occ.isRecurring?"Cancelar ocorrência":"Cancelar evento"}</button>
    <button class="hm-btn" data-gestao-delete="${escHtml(occ.occurrenceId)}">Apagar${occ.isRecurring?" série":""}</button>`:""}
  </div>
  ${availabilityWarningsHtml(occ)}
  <h4>Convocadas, intenção e presença</h4>${participantRowsHtml(occ)}
</section>`;
}
function officialOptions(selectedRef,teamName,escalao){
const rows=occurrences(gestaoAddDays(todayIso(),-180),gestaoAddDays(todayIso(),370))
  .filter(o=>o.source==="fap");
return rows.map(o=>`<option value="${escHtml(o.fapRef)}" data-team="${escHtml(teamName||o.teamName)}"
  data-escalao="${escHtml(o.escalao)}" data-date="${escHtml(o.date)}"
  ${o.fapRef===selectedRef?"selected":""}>${escHtml(o.date)} · ${escHtml(o.title)} · ${escHtml(o.escalao)}</option>`).join("");
}
function formHtml(){
if(!editing)return "";
const e=editing.event,teams=teamOptions();
const teamIndex=Math.max(0,teams.findIndex(t=>t.teamEntityId===e.teamEntityId&&
  t.season===e.season&&t.escalao===e.escalao));
const athletes=allAthleteOptions();
return `<section class="hm-card hm-card-pad gestaoForm" aria-label="Editar evento de gestão">
  <h3>${editing.isNew?"Novo evento":"Editar evento"}${editing.scope==="occurrence"?" · só esta ocorrência":""}</h3>
  <div class="filters">
    <label>Tipo<select id="gestaoType">${GESTAO_TYPES.map(t=>
      `<option value="${t.key}" ${e.type===t.key?"selected":""}>${t.label}</option>`).join("")}</select></label>
    <label>Título<input id="gestaoTitle" value="${escHtml(e.title)}"></label>
    <label>Equipa / escalão<select id="gestaoTeam">${teams.map((t,i)=>
      `<option value="${i}" ${i===teamIndex?"selected":""}>${escHtml(t.teamEntityName)} · ${escHtml(t.escalao)} · ${escHtml(t.season)}</option>`).join("")}</select></label>
    <label>Data<input type="date" id="gestaoDate" value="${escHtml(e.date)}"></label>
    <label>Início<input type="time" id="gestaoStart" value="${escHtml(e.startTime)}"></label>
    <label>Fim<input type="time" id="gestaoEnd" value="${escHtml(e.endTime)}"></label>
    <label>Chegada<input type="time" id="gestaoArrival" value="${escHtml(e.arrivalTime)}"></label>
    <label>Local<input id="gestaoLocation" value="${escHtml(e.location)}"></label>
    <label>Transporte<input id="gestaoTransport" value="${escHtml(e.transport)}"></label>
    <label>Estado<select id="gestaoStatus">${["planeado","realizado","cancelado"].map(x=>
      `<option value="${x}" ${e.status===x?"selected":""}>${x}</option>`).join("")}</select></label>
  </div>
  <div id="gestaoFapWrap" ${e.type==="jogo"?"":"hidden"}>
    <label>Jogo FAP existente<select id="gestaoOfficialRef">
      <option value="">Escolher jogo FAP</option>${officialOptions(e.fapRef,e.teamName,e.escalao)}</select></label>
    <p class="hint">O jogo continua a ser o da FAP; aqui guardas só convocatória, chegada, transporte, notas e anexos.</p></div>
  <label>Notas<textarea id="gestaoNotes" rows="3">${escHtml(e.notes)}</textarea></label>
  <label>Etiquetas (separadas por vírgula)<input id="gestaoTags" value="${escHtml((e.tags||[]).join(", "))}"></label>
  <label>Anexos — uma linha por anexo: nome | URL Drive/HTTPS | tipo | DriveID | nota
    <textarea id="gestaoAttachments" rows="3" placeholder="Plano de jogo | URL HTTPS | documento | DriveID | nota curta">${escHtml((e.attachments||[]).map(a=>[a.name,a.url||"",a.kind||"",attachmentCloudId(a),attachmentNote(a)].join(" | ")).join("\n"))}</textarea></label>
  <p class="hint">Com DriveID e sem URL, o botão Abrir constrói a ligação Drive. A nota fica visível no detalhe.</p>
  ${editing.scope!=="occurrence"&&!e.trainingId&&!e.fapRef?`<fieldset class="gestaoRecurrence">
    <legend>Recorrência semanal</legend>
    <label><input type="checkbox" id="gestaoRepeat" ${e.recurrence?"checked":""}> Repetir semanalmente</label>
    <div class="gestaoWeekdays">${["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"].map((d,i)=>
      `<label><input type="checkbox" data-gestao-weekday="${i}" ${e.recurrence?.weekdays?.includes(i)?"checked":""}> ${d}</label>`).join("")}</div>
    <label>Intervalo (semanas)<input type="number" id="gestaoRepeatInterval" min="1" max="4" step="1"
      value="${escHtml(e.recurrence?.interval||1)}"></label>
    <label>Até<input type="date" id="gestaoRepeatUntil" value="${escHtml(e.recurrence?.until||"")}"></label>
    <p class="hint">Intervalo 2 = de 2 em 2 semanas. Ocorrência cancelada fica visível como CANCELADO.</p>
  </fieldset>`:""}
  <div class="gestaoRosterHead"><h4>Convocadas</h4>
    <button type="button" class="hm-btn" id="gestaoLoadRoster">Carregar plantel da equipa</button></div>
  <div class="gestaoFormParticipants">${formParticipants.map((p,i)=>`
    <article class="gestaoParticipant gestaoParticipantTouch ${p.convocada?"":"gestaoNotCalled"}">
      <label class="gestaoCalled"><input type="checkbox" data-gestao-called="${i}" ${p.convocada?"checked":""}>
        <b>${p.numero??"—"} ${escHtml(p.nome)}</b></label>
      ${touchGroupHtml("Intenção",GESTAO_INTENTIONS,p.intencao,"gestao-form-intention",String(i))}
      ${touchGroupHtml("Presença",GESTAO_PRESENCES,p.presenca,"gestao-form-presence",String(i))}
      <label class="gestaoReasonInline">Motivo<input data-gestao-form-reason="${i}" value="${escHtml(p.motivo)}" placeholder="Doença, lesão, escola, outro"></label>
    </article>`).join("")||'<p class="emptyState">Sem plantel carregado.</p>'}</div>
  <div class="row"><select id="gestaoOtherAthlete" aria-label="Adicionar atleta de outra equipa">
    <option value="">Adicionar atleta de outra equipa/escalão</option>
    ${athletes.map((a,i)=>`<option value="${i}">${a.numero??"—"} ${escHtml(a.nome)}${a.sourceTeamName?" · "+escHtml(a.sourceTeamName):""}${a.sourceEscalao?" · "+escHtml(a.sourceEscalao):""}</option>`).join("")}</select>
    <button type="button" class="hm-btn" id="gestaoAddAthlete">Adicionar</button></div>
  <div class="row gestaoActions"><button class="hm-btn hm-btn-primary" id="gestaoSave">Guardar evento</button>
    <button class="hm-btn" id="gestaoCancelEdit">Cancelar</button></div>
</section>`;
}
export function renderGestaoTab(){
const panel=$("panel-gestao");if(!panel)return;
consumeOpenRequest();
const week=gestaoWeekSummary(ctx.store,"Sénior Feminino",todayIso());
const week18=gestaoWeekSummary(ctx.store,"Sub18 Feminino",todayIso());
panel.innerHTML=`<section class="hm-card hm-card-pad"><div class="screenHero">
  <span class="screenEyebrow">Ferramentas · Gestão</span><h2>Agenda, convocatórias e presenças</h2>
  <p>Quem vem, quem falta e o que acontece esta semana. Sénior e Sub18 separados; intenção registada manualmente, sem contas.</p>
  <div class="heroStats"><div class="heroStat"><b>${week.events.length}</b><span>eventos sénior esta semana</span></div>
  <div class="heroStat"><b>${week18.events.length}</b><span>eventos Sub18 esta semana</span></div>
  <div class="heroStat"><b>${week.naoRespondidas+week18.naoRespondidas}</b><span>não responderam / ${week.convocadas+week18.convocadas} convocadas</span></div></div></div>
  <div class="row gestaoTabs" role="tablist" aria-label="Gestão">
    <button class="hm-btn ${gestaoTab==="semana"?"hm-btn-primary":""}" data-gestao-tab="semana">Semana</button>
    <button class="hm-btn ${gestaoTab==="agenda"?"hm-btn-primary":""}" data-gestao-tab="agenda">Agenda</button>
    ${GESTAO_MODULE_TABS.map(([k,l])=>`<button class="hm-btn ${gestaoTab===k?"hm-btn-primary":""}" data-gestao-tab="${k}">${l}</button>`).join("")}
    <button class="hm-btn" id="gestaoNew">Novo evento</button></div>
  ${formHtml()}${detailHtml()}
  ${gestaoTab==="semana"?weekHtml():gestaoTab==="agenda"?agendaHtml():gestaoModuleHtml(gestaoTab)}
</section>`;
bindGestao(panel);bindGestaoModules(panel,t=>{gestaoTab=t;renderGestaoTab();});
}
function syncFormParticipants(panel){
const pressed=(attr,i)=>panel.querySelector(
  `[data-${attr}="${i}"][aria-pressed="true"]`)?.dataset.value;
formParticipants=formParticipants.map((p,i)=>({...p,
  convocada:panel.querySelector(`[data-gestao-called="${i}"]`)?.checked!==false,
  intencao:pressed("gestao-form-intention",i)||p.intencao,
  presenca:pressed("gestao-form-presence",i)||p.presenca,
  motivo:panel.querySelector(`[data-gestao-form-reason="${i}"]`)?.value||"",
  updatedAt:new Date().toISOString()}));
}
function startEdit(occ,scope="series"){
const teams=teamOptions();
const team=teams.find(t=>t.teamEntityId===occ.teamEntityId&&t.escalao===occ.escalao)||
  {name:occ.teamName,season:occ.season,escalao:occ.escalao,...occ};
const existing=(ctx.store.gestao?.events||[]).find(e=>e.id===occ.eventId);
const base=existing&&scope==="series"?{...existing}:
  {...occ,id:existing?.id||occ.id||("gestao-"+Date.now().toString(36)+Math.random().toString(36).slice(2,7)),
    teamName:team.name,season:team.season,escalao:team.escalao};
editing={event:HandballGestao.normalizeGestaoEvent(base),scope,
  occurrenceDate:occ.seriesDate||occ.date,isNew:false,source:occ.source};
formParticipants=rosterParticipants(base.teamName,base.season,base.escalao,occ.participants||[]);
gestaoTab="agenda";renderGestaoTab();
document.querySelector(".gestaoForm")?.scrollIntoView({behavior:"smooth",block:"start"});
}
function newEvent(){
const teams=teamOptions(),team=teams.find(t=>t.escalao==="Sénior Feminino")||teams[0]||
  {name:ctx.store.minhaEquipa||"",season:seasonOf(todayIso()),escalao:"Sénior Feminino"};
editing={event:HandballGestao.normalizeGestaoEvent({
  id:"gestao-"+Date.now().toString(36)+Math.random().toString(36).slice(2,7),
  type:"treino",title:"Treino",teamName:team.name,season:team.season,
  escalao:team.escalao,date:todayIso(),startTime:"19:00",endTime:"20:30",
  participants:[]}),scope:"series",occurrenceDate:todayIso(),isNew:true,source:"gestao"};
formParticipants=rosterParticipants(team.name,team.season,team.escalao,[]);
renderGestaoTab();
}
function saveGestao(nextGestao,trainingPatch=null){
ctx.mutateStore(ctx.domainActions.GESTAO_UPDATED,store=>{
  store.gestao=HandballGestao.normalizeGestao(nextGestao);store.pendingDriveSync=true;
  if(trainingPatch){
    const i=(store.treinos||[]).findIndex(t=>t.id===trainingPatch.id);
    if(i>=0){const t=store.treinos[i];
      t.date=trainingPatch.date;t.focus=semAcentos(trainingPatch.title||t.focus||"");
      t.updatedAt=new Date().toISOString();
      const byKey=new Map(trainingPatch.participants.map(p=>[gestaoAthleteKey(p),p]));
      t.presencas=(t.presencas||[]).map(p=>{const g=byKey.get(gestaoAthleteKey(p));
        return g?{...p,presente:["presente","atrasada"].includes(g.presenca),
          duracaoMin:["presente","atrasada"].includes(g.presenca)?
            (Number(p.duracaoMin)||Number(t.durationMin)||0):0}:p;});
      trainingPatch.participants.forEach(g=>{
        if(!t.presencas.some(p=>gestaoAthleteKey(p)===gestaoAthleteKey(g)))
          t.presencas.push({cipa:g.cipa||null,numero:g.numero,nome:g.nome,
            presente:["presente","atrasada"].includes(g.presenca),carga:5,
            duracaoMin:["presente","atrasada"].includes(g.presenca)?Number(t.durationMin)||0:0,
            cargaTotal:0});});
      t.presencas.forEach(p=>p.cargaTotal=p.presente?Math.round((Number(p.carga)||0)*(Number(p.duracaoMin)||0)):0);
    }
  }
  HandballOrganization.applyOrganization(store);
},{snapshotKeys:["gestao","treinos","organizacao"],validate:"gestao"});
save({touchGame:false});
}
function updateParticipant(occ,key,field,value){
const now=new Date().toISOString();
const participants=(occ.participants||[]).map(p=>gestaoAthleteKey(p)===key?
  {...p,[field]:value,updatedAt:now}:p);
let book=HandballGestao.normalizeGestao(ctx.store.gestao);
const existing=book.events.find(e=>e.id===occ.eventId);
if(existing&&occ.isRecurring){
  const ex=existing.exceptions[occ.seriesDate]||{cancelled:false,overrides:{},participants:null};
  ex.participants=participants;ex.updatedAt=now;
  existing.exceptions[occ.seriesDate]=ex;
  book=HandballGestao.upsertGestaoEvent(book,existing,now);
}else{
  const event={...occ,id:existing?.id||occ.id||
    ("gestao-"+Date.now().toString(36)+Math.random().toString(36).slice(2,7)),
    participants};
  book=HandballGestao.upsertGestaoEvent(book,event,now);
}
saveGestao(book,occ.trainingId?{id:occ.trainingId,date:occ.date,
  title:occ.title,participants}:null);
renderGestaoTab();
}
function downloadFile(name,content,type){
const blob=content instanceof Blob?content:new Blob([content],{type});
const url=URL.createObjectURL(blob),a=document.createElement("a");
a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
setTimeout(()=>URL.revokeObjectURL(url),1000);
}
// PDF texto com acentos: WinAnsiEncoding (Latin-1 + extras), sem remover
// acentos e sem truncar linhas/páginas. Offsets e Length em bytes.
const WINANSI_EXTRA={"\u20ac":0x80,"\u201a":0x82,"\u0192":0x83,"\u201e":0x84,
"\u2026":0x85,"\u2020":0x86,"\u2021":0x87,"\u02c6":0x88,"\u2030":0x89,
"\u0160":0x8a,"\u2039":0x8b,"\u0152":0x8c,"\u017d":0x8e,"\u2018":0x91,
"\u2019":0x92,"\u201c":0x93,"\u201d":0x94,"\u2022":0x95,"\u2013":0x96,
"\u2014":0x97,"\u02dc":0x98,"\u2122":0x99,"\u0161":0x9a,"\u203a":0x9b,
"\u0153":0x9c,"\u017e":0x9e,"\u0178":0x9f};
export function winAnsiBytes(str){
const out=[];
for(const ch of String(str??"")){
  const code=ch.codePointAt(0);
  if(code===0x0a||code===0x0d){out.push(0x0a);continue;}
  if(code===0x09){out.push(0x20,0x20);continue;}
  if(code>=0x20&&code<=0x7e){out.push(code);continue;}
  if(code>=0xa0&&code<=0xff){out.push(code);continue;}
  out.push(WINANSI_EXTRA[ch]??0x3f);}
return Uint8Array.from(out);}
function wrapPdfLine(line,max=92){
const words=String(line).split(/\s+/).filter(Boolean);
if(!words.length)return [""];
const out=[];let cur="";
const pushLong=word=>{let rest=word;
  while(rest.length>max){out.push(rest.slice(0,max));rest=rest.slice(max);}
  cur=rest;};
words.forEach(word=>{
  if(word.length>max){if(cur)out.push(cur);cur="";pushLong(word);return;}
  if(!cur)cur=word;
  else if((cur+" "+word).length<=max)cur+=" "+word;
  else{out.push(cur);cur=word;}});
if(cur||!out.length)out.push(cur);
return out;}
export function gestaoPdfBlob(text){
const lines=String(text??"").replace(/\r\n?/g,"\n").split("\n")
  .flatMap(line=>wrapPdfLine(line,92));
const escBytes=line=>{const bytes=winAnsiBytes(line),out=[];
  bytes.forEach(b=>{if(b===0x5c||b===0x28||b===0x29)out.push(0x5c);
    out.push(b);});
  return Uint8Array.from(out);};
const pages=[];for(let i=0;i<lines.length;i+=44)pages.push(lines.slice(i,i+44));
if(!pages.length)pages.push([""]);
const chunks=[];let length=0;
const push=part=>{const bytes=typeof part==="string"?
  Uint8Array.from([...part].map(c=>c.charCodeAt(0)&0xff)):part;
  chunks.push(bytes);length+=bytes.length;};
/** @type {any[]} */ const objects=[];
objects.push("<< /Type /Catalog /Pages 2 0 R >>");
const pageIds=pages.map((_,i)=>3+i*2),contentIds=pages.map((_,i)=>4+i*2);
objects.push(`<< /Type /Pages /Kids [${pageIds.map(id=>id+" 0 R").join(" ")}] /Count ${pages.length} >>`);
pages.forEach((page,i)=>{
  objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >> >> >> /Contents ${contentIds[i]} 0 R >>`);
  const streamParts=[winAnsiBytes("BT /F1 11 Tf 42 800 Td 15 TL ")];
  page.forEach(line=>{streamParts.push(winAnsiBytes("("),escBytes(line),
    winAnsiBytes(") Tj T* "));});
  streamParts.push(winAnsiBytes("ET"));
  const streamLength=streamParts.reduce((n,b)=>n+b.length,0);
  objects.push({header:`<< /Length ${streamLength} >>\nstream\n`,
    parts:streamParts,footer:"\nendstream"});});
push("%PDF-1.4\n");
const offsets=[0];
objects.forEach((obj,i)=>{offsets.push(length);push(`${i+1} 0 obj\n`);
  if(typeof obj==="string")push(obj);
  else{push(obj.header);obj.parts.forEach(push);push(obj.footer);}
  push("\nendobj\n");});
const xref=length;
push(`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`+
  offsets.slice(1).map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+
  `trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
return new Blob(chunks,{type:"application/pdf"});
}
function bindGestao(panel){
panel.querySelectorAll("[data-gestao-tab]").forEach(b=>b.onclick=()=>{
  gestaoTab=b.dataset.gestaoTab;renderGestaoTab();});
panel.querySelectorAll("[data-gestao-week]").forEach(b=>b.onclick=()=>{
  weekOffset=b.dataset.gestaoWeek==="today"?0:weekOffset+Number(b.dataset.gestaoWeek);
  renderGestaoTab();});
panel.querySelectorAll("[data-gestao-open]").forEach(b=>b.onclick=()=>{
  selectedOccurrenceId=b.dataset.gestaoOpen;gestaoTab="agenda";editing=null;renderGestaoTab();
  document.querySelector(".gestaoDetail")?.scrollIntoView({behavior:"smooth",block:"start"});});
const close=panel.querySelector("[data-gestao-close]");
if(close)close.onclick=()=>{selectedOccurrenceId="";renderGestaoTab();};
const novo=panel.querySelector("#gestaoNew");if(novo)novo.onclick=newEvent;
["gestaoFrom","gestaoTo","gestaoEscalaoFilter","gestaoTeamFilter","gestaoTypeFilter","gestaoSearch"]
  .forEach(id=>{const el=panel.querySelector("#"+id);if(!el)return;
    el.onchange=()=>{filters={from:panel.querySelector("#gestaoFrom").value||filters.from,
      to:panel.querySelector("#gestaoTo").value||filters.to,
      escalao:panel.querySelector("#gestaoEscalaoFilter").value,
      team:panel.querySelector("#gestaoTeamFilter").value,
      type:panel.querySelector("#gestaoTypeFilter").value,
      q:panel.querySelector("#gestaoSearch").value};renderGestaoTab();};});
panel.querySelectorAll("[data-gestao-edit]").forEach(b=>b.onclick=async()=>{
  const occ=findOccurrence(b.dataset.gestaoEdit);if(!occ)return;
  let scope="series";
  if(occ.isRecurring)scope=await confirmarNaApp(
    "Editar só esta ocorrência?\n\nOK = só "+occ.date+". Cancelar = série inteira.")?"occurrence":"series";
  startEdit(occ,scope);});
panel.querySelectorAll("[data-gestao-agenda-view]").forEach(b=>b.onclick=()=>{
  agendaView=b.dataset.gestaoAgendaView;renderGestaoTab();});
panel.querySelectorAll("[data-gestao-agenda-nav]").forEach(b=>b.onclick=()=>{
  const nav=b.dataset.gestaoAgendaNav;
  if(nav==="today")agendaAnchor=todayIso();
  else if(agendaView==="dia")agendaAnchor=gestaoAddDays(agendaAnchor,Number(nav));
  else if(agendaView==="semana")agendaAnchor=gestaoAddDays(agendaAnchor,Number(nav)*7);
  else if(agendaView==="mes"){const d=new Date(agendaAnchor+"T12:00:00");
    d.setMonth(d.getMonth()+Number(nav));
    agendaAnchor=d.toISOString().slice(0,10);}
  renderGestaoTab();});
const anchorInput=panel.querySelector("#gestaoAgendaAnchor");
if(anchorInput)anchorInput.onchange=()=>{agendaAnchor=anchorInput.value||todayIso();
  renderGestaoTab();};
panel.querySelectorAll("[data-gestao-day]").forEach(b=>b.onclick=()=>{
  agendaAnchor=b.dataset.gestaoDay;agendaView="dia";renderGestaoTab();});
panel.querySelectorAll("[data-gestao-intention]").forEach(btn=>btn.onclick=()=>{
  const occ=findOccurrence(selectedOccurrenceId);
  if(occ)updateParticipant(occ,btn.dataset.gestaoIntention,"intencao",btn.dataset.value);});
panel.querySelectorAll("[data-gestao-presence]").forEach(btn=>btn.onclick=()=>{
  const occ=findOccurrence(selectedOccurrenceId);
  if(occ)updateParticipant(occ,btn.dataset.gestaoPresence,"presenca",btn.dataset.value);});
panel.querySelectorAll("[data-gestao-reason-save]").forEach(btn=>btn.onclick=()=>{
  const occ=findOccurrence(selectedOccurrenceId);if(!occ)return;
  const key=btn.dataset.gestaoReasonSave;
  const input=panel.querySelector(`[data-gestao-reason="${CSS.escape(key)}"]`);
  updateParticipant(occ,key,"motivo",input?.value||"");});
panel.querySelectorAll("[data-gestao-reason]").forEach(input=>{
  input.onkeydown=ev=>{if(ev.key==="Enter"){ev.preventDefault();
    panel.querySelector(`[data-gestao-reason-save="${CSS.escape(input.dataset.gestaoReason)}"]`)?.click();}};});
const exportOcc=id=>findOccurrence(id);
panel.querySelectorAll("[data-gestao-copy]").forEach(b=>b.onclick=async()=>{
  const occ=exportOcc(b.dataset.gestaoCopy);if(!occ)return;
  const text=gestaoConvocatoriaText(occ);
  try{await navigator.clipboard.writeText(text);mostrarMensagem("Convocatória copiada.");}
  catch{downloadFile("convocatoria.txt",text,"text/plain;charset=utf-8");
    mostrarMensagem("Cópia bloqueada; descarreguei texto.");}});
panel.querySelectorAll("[data-gestao-text]").forEach(b=>b.onclick=()=>{
  const occ=exportOcc(b.dataset.gestaoText);if(occ)
    downloadFile(`convocatoria-${occ.date}.txt`,gestaoConvocatoriaText(occ),"text/plain;charset=utf-8");});
panel.querySelectorAll("[data-gestao-pdf]").forEach(b=>b.onclick=()=>{
  const occ=exportOcc(b.dataset.gestaoPdf);if(occ)
    downloadFile(`convocatoria-${occ.date}.pdf`,gestaoPdfBlob(gestaoConvocatoriaText(occ)),"application/pdf");});
panel.querySelectorAll("[data-gestao-cancel]").forEach(b=>b.onclick=async()=>{
  const occ=findOccurrence(b.dataset.gestaoCancel);if(!occ)return;
  if(!await confirmarNaApp("Cancelar "+(occ.isRecurring?"esta ocorrência":"este evento")+"? Fica visível como cancelado."))return;
  let book=HandballGestao.normalizeGestao(ctx.store.gestao);
  const e=book.events.find(x=>x.id===occ.eventId);if(!e)return;
  if(occ.isRecurring)e.exceptions[occ.seriesDate]={cancelled:true,overrides:{},
    participants:occ.participants,updatedAt:new Date().toISOString()};
  else e.status="cancelado";
  book=HandballGestao.upsertGestaoEvent(book,e);
  saveGestao(book);renderGestaoTab();});
panel.querySelectorAll("[data-gestao-delete]").forEach(b=>b.onclick=async()=>{
  const occ=findOccurrence(b.dataset.gestaoDelete);if(!occ)return;
  if(!await confirmarNaApp("Apagar "+(occ.isRecurring?"a série inteira":"este evento")+"? Fica tombstone para não voltar na sincronização."))return;
  saveGestao(HandballGestao.removeGestaoEvent(ctx.store.gestao,occ.eventId));
  selectedOccurrenceId="";renderGestaoTab();});
if(!editing)return;
["gestao-form-intention","gestao-form-presence"].forEach(attr=>{
  panel.querySelectorAll(`[data-${attr}]`).forEach(btn=>btn.onclick=()=>{
    panel.querySelectorAll(`[data-${attr}="${btn.dataset[attr.replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]}"]`)
      .forEach(other=>{const active=other===btn;
        other.setAttribute("aria-pressed",String(active));
        other.classList.toggle("hm-btn-primary",active);});});});
const typeSel=panel.querySelector("#gestaoType");
if(typeSel)typeSel.onchange=()=>{syncFormParticipants(panel);
  editing.event.type=typeSel.value;renderGestaoTab();};
const loadRoster=panel.querySelector("#gestaoLoadRoster");
if(loadRoster)loadRoster.onclick=()=>{syncFormParticipants(panel);
  const team=teamOptions()[Number(panel.querySelector("#gestaoTeam").value)];
  if(team)formParticipants=rosterParticipants(team.name,team.season,team.escalao,formParticipants);
  renderGestaoTab();};
const addAthlete=panel.querySelector("#gestaoAddAthlete");
if(addAthlete)addAthlete.onclick=()=>{syncFormParticipants(panel);
  const a=allAthleteOptions()[Number(panel.querySelector("#gestaoOtherAthlete").value)];
  if(a&&!formParticipants.some(p=>gestaoAthleteKey(p)===gestaoAthleteKey(a)))
    formParticipants.push({...a,convocada:true,intencao:"nao-respondeu",
      presenca:"por-registar",motivo:"",updatedAt:new Date().toISOString()});
  renderGestaoTab();};
const cancel=panel.querySelector("#gestaoCancelEdit");
if(cancel)cancel.onclick=()=>{editing=null;renderGestaoTab();};
const saveBtn=panel.querySelector("#gestaoSave");
if(saveBtn)saveBtn.onclick=()=>{
  syncFormParticipants(panel);
  const team=teamOptions()[Number(panel.querySelector("#gestaoTeam").value)]||{};
  const attachments=panel.querySelector("#gestaoAttachments").value.split("\n")
    .map(line=>{const parts=line.split("|").map(x=>(x||"").trim());
      const[name,url,kind,driveId,...rest]=parts;
      const note=rest.join(" | ").trim();
      if(!name&&!url&&!driveId)return null;
      const finalUrl=url||CloudFilesAdapter.viewUrl(driveId);
      // driveId/nota também codificados na nota para sobreviverem a
      // normalizações que ainda não preservem os campos novos.
      return {name:name||finalUrl,url:finalUrl,kind:kind||"",driveId:driveId||"",
        note:[driveId?"DriveID: "+driveId:"",note].filter(Boolean).join(" · ")};})
    .filter(Boolean);
  const repeat=panel.querySelector("#gestaoRepeat")?.checked;
  const event={...editing.event,
    type:panel.querySelector("#gestaoType").value,
    title:panel.querySelector("#gestaoTitle").value,
    teamName:team.name||editing.event.teamName,season:team.season||editing.event.season,
    escalao:team.escalao||editing.event.escalao,
    clubId:team.clubId,clubName:team.clubName,teamEntityId:team.teamEntityId,
    teamEntityName:team.teamEntityName,
    date:panel.querySelector("#gestaoDate").value,
    startTime:panel.querySelector("#gestaoStart").value,
    endTime:panel.querySelector("#gestaoEnd").value,
    arrivalTime:panel.querySelector("#gestaoArrival").value,
    location:panel.querySelector("#gestaoLocation").value,
    transport:panel.querySelector("#gestaoTransport").value,
    status:panel.querySelector("#gestaoStatus").value,
    notes:panel.querySelector("#gestaoNotes").value,
    tags:panel.querySelector("#gestaoTags").value,
    attachments,participants:formParticipants,
    fapRef:panel.querySelector("#gestaoOfficialRef")?.value||editing.event.fapRef||"",
    recurrence:repeat?{freq:"semanal",
      interval:Math.max(1,Math.min(4,Number(panel.querySelector("#gestaoRepeatInterval")?.value)||1)),
      weekdays:[...panel.querySelectorAll("[data-gestao-weekday]:checked")]
        .map(x=>Number(x.dataset.gestaoWeekday)),
      until:panel.querySelector("#gestaoRepeatUntil").value}:null};
  try{
    let book=HandballGestao.normalizeGestao(ctx.store.gestao);
    if(editing.scope==="occurrence"){
      const series=book.events.find(e=>e.id===event.id)||editing.event;
      series.exceptions[editing.occurrenceDate]={cancelled:event.status==="cancelado",
        overrides:{title:event.title,date:event.date,startTime:event.startTime,
          endTime:event.endTime,arrivalTime:event.arrivalTime,location:event.location,
          transport:event.transport,notes:event.notes,status:event.status},
        participants:formParticipants,updatedAt:new Date().toISOString()};
      book=HandballGestao.upsertGestaoEvent(book,series);
      selectedOccurrenceId=event.id+"@"+editing.occurrenceDate;
    }else{
      book=HandballGestao.upsertGestaoEvent(book,event);
      selectedOccurrenceId=event.trainingId?"treino:"+event.trainingId:
        event.fapRef?"fap:"+event.fapRef:event.id+"@"+event.date;
    }
    saveGestao(book,event.trainingId?{id:event.trainingId,date:event.date,
      title:event.title,participants:formParticipants}:null);
    editing=null;gestaoTab="agenda";renderGestaoTab();
    mostrarMensagem("Evento de gestão guardado neste aparelho. Sincroniza na Drive quando puderes.");
  }catch(e){mostrarMensagem(e.message||String(e));}
};
}
export const api=registerModule("40-gestao-ui.mjs",
{renderGestaoTab,openGestaoOccurrence,gestaoPdfBlob,winAnsiBytes,
attachmentUrl,attachmentCloudId,attachmentNote},"gestao");
