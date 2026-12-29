import { semAcentos } from "./01a-nucleo-estatistico.mjs?v=v8.135.0";
import { normalizeEscalao, officialKeyForEscalao } from "./00f-ecra-escalao.mjs?v=v8.135.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.135.0";
export const GESTAO_VERSION = 1;
export const GESTAO_TYPES = Object.freeze([
{key:"treino",label:"Treino"},{key:"jogo",label:"Jogo"},
{key:"reuniao",label:"Reunião"},{key:"viagem",label:"Viagem"},
{key:"teste",label:"Teste"},{key:"outro",label:"Outro"}]);
export const GESTAO_INTENTIONS = Object.freeze([
{key:"nao-respondeu",label:"Não respondeu"},
{key:"confirmou",label:"Confirmou"},{key:"nao-vem",label:"Não vem"}]);
export const GESTAO_PRESENCES = Object.freeze([
{key:"por-registar",label:"Por registar"},{key:"presente",label:"Presente"},
{key:"atrasada",label:"Atrasada"},{key:"ausente",label:"Ausente"},
{key:"dispensada",label:"Dispensada"}]);
const isObj=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
const clone=x=>x==null?x:JSON.parse(JSON.stringify(x));
const text=(v,max=160)=>String(v??"").replace(/\s+/g," ").trim().slice(0,max);
const longText=(v,max=2000)=>String(v??"").trim().slice(0,max);
const stamp=v=>/^\d{4}-\d{2}-\d{2}T/.test(String(v||""))?String(v):"";
const dateOnly=v=>{const s=text(v,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return "";
const d=new Date(s+"T12:00:00");return Number.isNaN(d.getTime())?"":s;};
const timeOnly=v=>{const m=String(v||"").match(/^(\d{1,2})[:h](\d{2})/);
return m&&+m[1]<24&&+m[2]<60?m[1].padStart(2,"0")+":"+m[2]:"";};
const keyText=v=>semAcentos(text(v)).toLowerCase();
export const gestaoAddDays=(date,n)=>{const d=new Date(date+"T12:00:00");
d.setDate(d.getDate()+n);const x=new Date(d);
x.setMinutes(x.getMinutes()-x.getTimezoneOffset());return x.toISOString().slice(0,10);};
export const gestaoWeekMonday=date=>{const d=new Date(date+"T12:00:00");
return gestaoAddDays(date,-((d.getDay()+6)%7));};
const fixtureDate=v=>{const s=String(v||"").trim();
let m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return m[0];
m=s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
return m?`${m[3]}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`:"";};
const seasonOfDate=date=>{if(!date)return "";const y=+date.slice(0,4),m=+date.slice(5,7);
const start=m>=7?y:y-1;return `${start}-${String(start+1).slice(2)}`;};
const safeUrl=v=>{try{const u=new URL(String(v||""));
return ["https:","http:"].includes(u.protocol)?u.href:"";}catch{return "";}};
export function emptyGestao(){return {version:GESTAO_VERSION,events:[],deletedEvents:{},sessions:[],templates:[],availability:[],development:[],library:[],boards:[],operation:[],communications:[],audit:[],deletedRecords:{}};}
export function gestaoAthleteKey(p){return p?.cipa?"cipa:"+p.cipa:
"num:"+(p?.numero??"")+":"+keyText(p?.nome);}
export function normalizeGestaoParticipant(input){
if(!isObj(input)||!text(input.nome,80))return null;
return {cipa:text(input.cipa,40),
  numero:input.numero==null||input.numero===""?null:
    Math.max(0,Math.min(999,Math.round(Number(input.numero)||0))),
  nome:semAcentos(text(input.nome,80)).trim(),
  convocada:input.convocada!==false,
  intencao:GESTAO_INTENTIONS.some(x=>x.key===input.intencao)?input.intencao:"nao-respondeu",
  presenca:GESTAO_PRESENCES.some(x=>x.key===input.presenca)?input.presenca:"por-registar",
  motivo:text(input.motivo,160),
  sourceTeamEntityId:text(input.sourceTeamEntityId,160),
  sourceTeamName:text(input.sourceTeamName,100),
  sourceEscalao:normalizeEscalao(input.sourceEscalao,input.sourceEscalao)||text(input.sourceEscalao,60),
  updatedAt:stamp(input.updatedAt)};
}
function normalizeParticipants(rows){
const byKey=new Map();
(Array.isArray(rows)?rows:[]).forEach(raw=>{const p=normalizeGestaoParticipant(raw);
  if(!p)return;const k=gestaoAthleteKey(p),prev=byKey.get(k);
  if(!prev||p.updatedAt>=prev.updatedAt)byKey.set(k,p);});
return [...byKey.values()].sort((a,b)=>(a.numero??999)-(b.numero??999)||a.nome.localeCompare(b.nome,"pt"));
}
function normalizeAttachments(rows){
const seen=new Set(),out=[];
(Array.isArray(rows)?rows:[]).forEach(raw=>{if(!isObj(raw))return;
  const url=safeGestaoUrl(raw.url),name=text(raw.name,120)||url;
  if(!name&&!url)return;const k=name+"|"+url;if(seen.has(k))return;seen.add(k);
  out.push({id:text(raw.id,80)||"anexo-"+(out.length+1),name,url,
    kind:text(raw.kind,40),note:text(raw.note,200)});});
return out.slice(0,30);
}
function normalizeException(raw){
if(!isObj(raw))return null;
const o=isObj(raw.overrides)?raw.overrides:{};
return {cancelled:raw.cancelled===true,updatedAt:stamp(raw.updatedAt),
  overrides:{title:text(o.title,120),date:dateOnly(o.date),
    startTime:timeOnly(o.startTime),endTime:timeOnly(o.endTime),
    arrivalTime:timeOnly(o.arrivalTime),location:text(o.location,160),
    transport:text(o.transport,200),notes:longText(o.notes,2000),
    status:["planeado","cancelado","realizado"].includes(o.status)?o.status:""},
  participants:Array.isArray(raw.participants)?normalizeParticipants(raw.participants):null};
}
export function normalizeGestaoEvent(input){
if(!isObj(input))return null;
const type=GESTAO_TYPES.some(x=>x.key===input.type)?input.type:"outro";
const date=dateOnly(input.date),escalao=normalizeEscalao(input.escalao,input.escalao)||text(input.escalao,60);
const ent=HandballOrganization.teamEntityFor(input.teamName,escalao,input);
const recurrence=isObj(input.recurrence)&&input.recurrence.freq==="semanal"?{
  freq:"semanal",interval:Math.max(1,Math.min(4,Math.round(Number(input.recurrence.interval)||1))),
  weekdays:[...new Set((Array.isArray(input.recurrence.weekdays)?input.recurrence.weekdays:[])
    .map(Number).filter(n=>Number.isInteger(n)&&n>=0&&n<=6))].sort(),
  until:dateOnly(input.recurrence.until)}:null;
if(recurrence&&!recurrence.weekdays.length&&date)
  recurrence.weekdays=[new Date(date+"T12:00:00").getDay()];
const exceptions={};
Object.entries(isObj(input.exceptions)?input.exceptions:{}).forEach(([d,raw])=>{
  const day=dateOnly(d),ex=normalizeException(raw);if(day&&ex)exceptions[day]=ex;});
return {id:text(input.id,100),type,
  title:text(input.title,120)||GESTAO_TYPES.find(x=>x.key===type).label,
  season:text(input.season,20).replace("/","-")||seasonOfDate(date),escalao,
  teamName:text(input.teamName,100),clubId:ent.clubId,clubName:ent.clubName,
  teamEntityId:ent.teamEntityId,teamEntityName:ent.teamEntityName,
  countryId:text(input.countryId,80)||"pais:pt",
  countryName:text(input.countryName,80)||"Portugal",
  date,startTime:timeOnly(input.startTime),endTime:timeOnly(input.endTime),
  arrivalTime:timeOnly(input.arrivalTime),location:text(input.location,160),
  transport:text(input.transport,200),notes:longText(input.notes,2000),
  tags:[...new Set((Array.isArray(input.tags)?input.tags:String(input.tags||"").split(","))
    .map(x=>text(x,40)).filter(Boolean))].slice(0,12),
  attachments:normalizeAttachments(input.attachments),
  participants:normalizeParticipants(input.participants),
  recurrence,exceptions,
  status:["planeado","cancelado","realizado"].includes(input.status)?input.status:"planeado",
  fapRef:text(input.fapRef,240),trainingId:text(input.trainingId,100),
  createdAt:stamp(input.createdAt),updatedAt:stamp(input.updatedAt)};
}
/** @returns {any} */
export function normalizeGestao(input){
const src=isObj(input)?input:{},deletedEvents={};
Object.entries(isObj(src.deletedEvents)?src.deletedEvents:{}).forEach(([id,when])=>{
  if(text(id,100)&&stamp(when))deletedEvents[text(id,100)]=stamp(when);});
const byId=new Map();
(Array.isArray(src.events)?src.events:[]).forEach(raw=>{
  const e=normalizeGestaoEvent(raw);if(!e||!e.id||!e.date)return;
  const deletedAt=deletedEvents[e.id];
  if(deletedAt&&!(e.updatedAt>deletedAt))return;
  const prev=byId.get(e.id);
  if(!prev||e.updatedAt>=prev.updatedAt)byId.set(e.id,e);});
byId.forEach((e,id)=>delete deletedEvents[id]);
return {version:GESTAO_VERSION,events:[...byId.values()].sort((a,b)=>
  (a.date+a.startTime).localeCompare(b.date+b.startTime)||a.title.localeCompare(b.title,"pt")),
  deletedEvents,...normalizeGestaoCollections(src)};
}
export function gestaoValidationErrors(event){
const e=normalizeGestaoEvent(event),errors=[];
if(!e)return ["Evento de gestão inválido."];
if(!e.title)errors.push("Título em falta.");
if(!e.date)errors.push("Data em falta ou inválida.");
if(!e.escalao)errors.push("Escalão em falta.");
if(!e.teamName)errors.push("Equipa em falta.");
if(e.endTime&&e.startTime&&e.endTime<=e.startTime&&!e.recurrence)
  errors.push("Hora de fim tem de ser depois do início.");
if(e.recurrence&&e.recurrence.until&&e.recurrence.until<e.date)
  errors.push("Fim da recorrência anterior ao início.");
if(e.type==="jogo"&&!e.fapRef)errors.push("Jogo de gestão tem de ligar a um jogo FAP existente.");
return errors;
}
export function upsertGestaoEvent(gestao,event,now){
const book=normalizeGestao(gestao),at=stamp(now)||new Date().toISOString();
const next=normalizeGestaoEvent(event);
if(!next||!next.id)throw new Error("Gestão: evento sem id.");
const errors=gestaoValidationErrors(next);if(errors.length)throw new Error(errors.join(" "));
const prev=book.events.find(e=>e.id===next.id);
next.createdAt=prev?.createdAt||next.createdAt||at;next.updatedAt=at;
book.events=book.events.filter(e=>e.id!==next.id).concat(next);
delete book.deletedEvents[next.id];return normalizeGestao(book);
}
export function removeGestaoEvent(gestao,id,now){
const book=normalizeGestao(gestao),key=text(id,100);if(!key)return book;
book.events=book.events.filter(e=>e.id!==key);
book.deletedEvents[key]=stamp(now)||new Date().toISOString();
return normalizeGestao(book);
}
function mergeParticipants(a,b){
const byKey=new Map();
[...(a||[]),...(b||[])].forEach(p=>{const k=gestaoAthleteKey(p),prev=byKey.get(k);
  if(!prev||String(p.updatedAt||"")>=String(prev.updatedAt||""))byKey.set(k,clone(p));});
return normalizeParticipants([...byKey.values()]);
}
function mergeEvent(a,b){
if(!a)return clone(b);if(!b)return clone(a);
const newer=String(b.updatedAt||"")>=String(a.updatedAt||"")?b:a;
const older=newer===b?a:b,out={...clone(older),...clone(newer)};
out.participants=mergeParticipants(a.participants,b.participants);
out.exceptions={...clone(a.exceptions||{})};
Object.entries(b.exceptions||{}).forEach(([date,ex])=>{
  const prev=out.exceptions[date];
  if(!prev||String(ex.updatedAt||"")>=String(prev.updatedAt||""))
    out.exceptions[date]={...clone(ex),participants:ex.participants?
      mergeParticipants(prev?.participants,ex.participants):prev?.participants||null};
  else if(prev.participants&&ex.participants)
    prev.participants=mergeParticipants(prev.participants,ex.participants);});
out.createdAt=[a.createdAt,b.createdAt].filter(Boolean).sort()[0]||newer.createdAt;
return normalizeGestaoEvent(out);
}
export function mergeGestao(local,remote){
const a=normalizeGestao(local),b=normalizeGestao(remote),deletedEvents={...a.deletedEvents};
Object.entries(b.deletedEvents).forEach(([id,when])=>{
  if(!deletedEvents[id]||when>deletedEvents[id])deletedEvents[id]=when;});
const byId=new Map();
[...a.events,...b.events].forEach(e=>byId.set(e.id,mergeEvent(byId.get(e.id),e)));
const merged={version:GESTAO_VERSION,events:[...byId.values()],deletedEvents,
deletedRecords:{...a.deletedRecords}};
Object.entries(b.deletedRecords||{}).forEach(([k,when])=>{
  if(!merged.deletedRecords[k]||when>merged.deletedRecords[k])merged.deletedRecords[k]=when;});
GESTAO_COLLECTIONS.forEach(name=>{
  const map=new Map();
  [...(a[name]||[]),...(b[name]||[])].forEach(r=>{
    const prev=map.get(r.id);
    if(!prev||String(r.updatedAt||"")>=String(prev.updatedAt||""))map.set(r.id,clone(r));});
  merged[name]=[...map.values()];});
return normalizeGestao(merged);
}
export function removeAthleteFromGestao(gestao,cipa){
const book=normalizeGestao(gestao),key=String(cipa||"");let touched=0;
book.events.forEach(e=>{
  const before=e.participants.length;
  e.participants=e.participants.filter(p=>String(p.cipa||"")!==key);
  Object.values(e.exceptions||{}).forEach(ex=>{if(ex.participants)
    ex.participants=ex.participants.filter(p=>String(p.cipa||"")!==key);});
  if(e.participants.length!==before)touched++;});
GESTAO_COLLECTIONS.forEach(name=>{
  const before=book[name].length;
  book[name]=book[name].filter(r=>String(r.cipa||"")!==key);
  if(book[name].length!==before)touched++;});
return {gestao:normalizeGestao(book),touched};
}
export function gestaoCounts(participants){
const rows=(participants||[]).filter(p=>p.convocada!==false);
const count=(field,key)=>rows.filter(p=>p[field]===key).length;
return {convocadas:rows.length,
  intencao:Object.fromEntries(GESTAO_INTENTIONS.map(x=>[x.key,count("intencao",x.key)])),
  presenca:Object.fromEntries(GESTAO_PRESENCES.map(x=>[x.key,count("presenca",x.key)])),
  presentes:count("presenca","presente")+count("presenca","atrasada")};
}
function occurrenceFromEvent(e,date,exception){
const o=exception?.overrides||{};
const participants=exception?.participants?clone(exception.participants):clone(e.participants);
return {...clone(e),occurrenceId:e.id+"@"+date,eventId:e.id,seriesDate:date,
  date:o.date||date,title:o.title||e.title,startTime:o.startTime||e.startTime,
  endTime:o.endTime||e.endTime,arrivalTime:o.arrivalTime||e.arrivalTime,
  location:o.location||e.location,transport:o.transport||e.transport,
  notes:o.notes||e.notes,status:exception?.cancelled?"cancelado":o.status||e.status,
  participants,counts:gestaoCounts(participants),source:"gestao",
  isException:!!exception,isRecurring:!!e.recurrence};
}
export function expandGestaoEvent(event,from,to){
const e=normalizeGestaoEvent(event);if(!e||!e.date)return [];
const start=dateOnly(from)||e.date,end=dateOnly(to)||start,out=[];
if(!e.recurrence){const ex=e.exceptions[e.date];
  const occ=occurrenceFromEvent(e,e.date,ex);
  if(occ.date>=start&&occ.date<=end)out.push(occ);return out;}
const until=e.recurrence.until||end;
let cursor=e.date>start?e.date:start;
const anchor=gestaoWeekMonday(e.date);let guard=0;
while(cursor<=end&&cursor<=until&&guard++<800){
  const weekday=new Date(cursor+"T12:00:00").getDay();
  const weeks=Math.floor((Date.parse(gestaoWeekMonday(cursor))-Date.parse(anchor))/(7*86400000));
  if(cursor>=e.date&&e.recurrence.weekdays.includes(weekday)&&weeks%e.recurrence.interval===0){
    const occ=occurrenceFromEvent(e,cursor,e.exceptions[cursor]);
    if(occ.status!=="cancelado"&&occ.date>=start&&occ.date<=end)out.push(occ);}
  cursor=gestaoAddDays(cursor,1);}
return out;
}
export function gestaoOfficialRef(escalao,row){
const date=fixtureDate(row?.data||row?.date);
return [normalizeEscalao(escalao,escalao),row?.id||row?.jogoNum||"",date,
  keyText(row?.casa),keyText(row?.fora)].join("|");
}
function trainingOccurrences(store,from,to,overlays){
return (store?.treinos||[]).filter(s=>s?.id&&!(store.deletedTreinos||{})[s.id])
  .map(s=>{const date=fixtureDate(s.date);if(!date||date<from||date>to)return null;
    const overlay=overlays.get("training:"+s.id);
    const baseParticipants=(s.presencas||[]).map(p=>normalizeGestaoParticipant({
      cipa:p.cipa,numero:p.numero,nome:p.nome,convocada:true,
      intencao:"nao-respondeu",presenca:p.presente?"presente":"ausente",
      updatedAt:s.updatedAt})).filter(Boolean);
    const participants=mergeParticipants(baseParticipants,overlay?.participants||[]);
    participants.forEach(p=>{const base=baseParticipants.find(x=>gestaoAthleteKey(x)===gestaoAthleteKey(p));
      if(base&&String(s.updatedAt||"")>=String(p.updatedAt||""))p.presenca=base.presenca;});
    const ent=HandballOrganization.teamEntityFor(s.teamName,s.escalao,s);
    return {occurrenceId:"treino:"+s.id,eventId:overlay?.id||"",seriesDate:date,
      id:overlay?.id||"",type:"treino",title:overlay?.title||s.focus||"Treino",
      season:s.season||seasonOfDate(date),escalao:normalizeEscalao(s.escalao,s.escalao),
      teamName:s.teamName||"",clubId:ent.clubId,clubName:ent.clubName,
      teamEntityId:ent.teamEntityId,teamEntityName:ent.teamEntityName,
      countryId:overlay?.countryId||"pais:pt",countryName:overlay?.countryName||"Portugal",
      date,startTime:overlay?.startTime||"",endTime:overlay?.endTime||"",
      arrivalTime:overlay?.arrivalTime||"",location:overlay?.location||"",
      transport:overlay?.transport||"",notes:overlay?.notes||"",
      tags:overlay?.tags||[],attachments:overlay?.attachments||[],
      participants,counts:gestaoCounts(participants),recurrence:null,exceptions:{},
      status:date<=new Date().toISOString().slice(0,10)?"realizado":"planeado",
      fapRef:"",trainingId:s.id,source:"treino",isException:false,isRecurring:false,
      durationMin:s.durationMin,focus:s.focus||"",updatedAt:s.updatedAt||overlay?.updatedAt||""};})
  .filter(Boolean);
}
function officialOccurrences(store,from,to,overlays){
const out=[],seen=new Set();
Object.entries(store?.fap?.escaloes||{}).forEach(([key,esc])=>{
  const escalao=normalizeEscalao(esc?.label||esc?.escalao,key);
  [...(esc?.calendario||[]),...(esc?.jogos||[])].forEach(row=>{
    const date=fixtureDate(row?.data||row?.date);if(!date||date<from||date>to)return;
    const ref=gestaoOfficialRef(escalao,row);if(seen.has(ref))return;seen.add(ref);
    const overlay=overlays.get("fap:"+ref);
    const mine=overlay?.teamName||row.casa||"";
    const ent=HandballOrganization.teamEntityFor(mine,escalao,overlay||{});
    const participants=overlay?.participants||[];
    out.push({occurrenceId:"fap:"+ref,eventId:overlay?.id||"",seriesDate:date,
      id:overlay?.id||"",type:"jogo",
      title:(row.casa||"?")+" x "+(row.fora||"?"),
      season:row.epoca||row.season||esc.epoca||esc.season||seasonOfDate(date),
      escalao,teamName:mine,clubId:ent.clubId,clubName:ent.clubName,
      teamEntityId:ent.teamEntityId,teamEntityName:ent.teamEntityName,
      countryId:overlay?.countryId||"pais:pt",countryName:overlay?.countryName||"Portugal",
      date,startTime:timeOnly(row.hora),endTime:"",arrivalTime:overlay?.arrivalTime||"",
      location:overlay?.location||row.recinto||"",transport:overlay?.transport||"",
      notes:overlay?.notes||"",tags:overlay?.tags||[],
      attachments:overlay?.attachments||[],participants,
      counts:gestaoCounts(participants),recurrence:null,exceptions:{},
      status:row.golosCasa!=null&&row.golosFora!=null?"realizado":"planeado",
      fapRef:ref,trainingId:"",source:"fap",isException:false,isRecurring:false,
      fapRow:clone(row),updatedAt:overlay?.updatedAt||""});});});
return out;
}
export function gestaoOccurrences(store,from,to,options={}){
const start=dateOnly(from),end=dateOnly(to)||start;if(!start)return [];
const book=normalizeGestao(store?.gestao),overlays=new Map(),standalone=[];
book.events.forEach(e=>{
  if(e.trainingId)overlays.set("training:"+e.trainingId,e);
  else if(e.fapRef)overlays.set("fap:"+e.fapRef,e);
  else standalone.push(e);});
let rows=standalone.flatMap(e=>expandGestaoEvent(e,start,end));
if(options.includeTrainings!==false)rows=rows.concat(trainingOccurrences(store,start,end,overlays));
if(options.includeFap)rows=rows.concat(officialOccurrences(store,start,end,overlays));
const represented=new Set(rows.map(r=>r.eventId).filter(Boolean));
book.events.filter(e=>(e.trainingId||e.fapRef)&&!represented.has(e.id))
  .forEach(e=>{rows=rows.concat(expandGestaoEvent(e,start,end));});
return rows.sort((a,b)=>(a.date+a.startTime+a.escalao+a.title)
  .localeCompare(b.date+b.startTime+b.escalao+b.title,"pt"));
}
export function gestaoWeekSummary(store,escalao,today){
const monday=gestaoWeekMonday(today),sunday=gestaoAddDays(monday,6);
const label=normalizeEscalao(escalao,escalao);
const week=gestaoOccurrences(store,monday,sunday,{includeFap:true})
  .filter(o=>normalizeEscalao(o.escalao,o.escalao)===label&&o.status!=="cancelado");
const since=gestaoAddDays(today,-13);
const recent=gestaoOccurrences(store,since,today,{includeFap:true})
  .filter(o=>normalizeEscalao(o.escalao,o.escalao)===label&&o.status!=="cancelado");
const sum=(rows,field,key)=>rows.reduce((n,o)=>n+(o.counts?.[field]?.[key]||0),0);
return {monday,sunday,events:week,
  next:week.filter(o=>o.date>=today).slice(0,4),
  convocadas:week.reduce((n,o)=>n+o.counts.convocadas,0),
  naoRespondidas:sum(week,"intencao","nao-respondeu"),
  confirmadas:sum(week,"intencao","confirmou"),
  naoVem:sum(week,"intencao","nao-vem"),
  presentes:week.reduce((n,o)=>n+o.counts.presentes,0),
  faltasRecentes:sum(recent,"presenca","ausente"),
  presencasRecentes:recent.reduce((n,o)=>n+o.counts.presentes,0),
  denominadorRecente:recent.reduce((n,o)=>n+o.counts.convocadas,0)};
}
const labelOf=(list,key)=>list.find(x=>x.key===key)?.label||key;
export function gestaoConvocatoriaText(occ){
const c=occ.counts||gestaoCounts(occ.participants);
const lines=[`CONVOCATÓRIA — ${occ.teamEntityName||occ.teamName} · ${occ.escalao}`,
  `${labelOf(GESTAO_TYPES,occ.type)}: ${occ.title}`,
  `Data: ${occ.date}${occ.startTime?" · "+occ.startTime:""}${occ.endTime?"–"+occ.endTime:""}`];
if(occ.arrivalTime)lines.push("Chegada: "+occ.arrivalTime);
if(occ.location)lines.push("Local: "+occ.location);
if(occ.transport)lines.push("Transporte: "+occ.transport);
if(occ.notes)lines.push("Notas: "+occ.notes);
lines.push("",`Convocadas (${c.convocadas}) — confirmaram ${c.intencao.confirmou}/${c.convocadas} · não responderam ${c.intencao["nao-respondeu"]}/${c.convocadas} · não vêm ${c.intencao["nao-vem"]}/${c.convocadas}`);
(occ.participants||[]).filter(p=>p.convocada!==false).forEach(p=>
  lines.push(`${p.numero??"—"} ${p.nome} — ${labelOf(GESTAO_INTENTIONS,p.intencao)} · ${labelOf(GESTAO_PRESENCES,p.presenca)}${p.motivo?" · "+p.motivo:""}`));
const fora=(occ.participants||[]).filter(p=>p.convocada===false);
if(fora.length){lines.push("",`Não convocadas (${fora.length}):`);
  fora.forEach(p=>lines.push(`${p.numero??"—"} ${p.nome}${p.motivo?" · "+p.motivo:""}`));}
if((occ.attachments||[]).length){lines.push("","Anexos:");
  occ.attachments.forEach(a=>lines.push(`- ${a.name}${a.url?" — "+a.url:""}`));}
return lines.join("\n");
}

export const GESTAO_COLLECTIONS=Object.freeze(["sessions","templates","availability","development","library","boards","operation","communications","audit"]);
const RECORD_FIELDS=["id","kind","title","season","escalao","teamName","teamEntityId","date","dueDate","status","cipa","numero","nome","objective","phase","durationMin","intensity","blocks","notes","restriction","zone","returnDate","indicator","value","unit","protocol","attempts","category","positions","athletes","space","material","description","url","tags","favourite","archived","attachTo","frames","responsible","quantity","size","message","channel","sentAt","group","review","createdAt","updatedAt"];
export function normalizeGestaoRecord(input){
if(!isObj(input)||!text(input.id,100))return null;
const out={};
RECORD_FIELDS.forEach(k=>{if(input[k]!==undefined)out[k]=clone(input[k]);});
out.id=text(input.id,100);out.kind=text(input.kind,40)||"registo";
out.title=text(input.title,160)||out.kind;out.season=text(input.season,20).replace("/","-");
out.escalao=normalizeEscalao(input.escalao,input.escalao)||text(input.escalao,60);
out.teamName=text(input.teamName,100);out.date=dateOnly(input.date);
out.dueDate=dateOnly(input.dueDate);out.returnDate=dateOnly(input.returnDate);
out.status=text(input.status,40)||"activo";out.cipa=text(input.cipa,40);
out.numero=input.numero==null||input.numero===""?null:Number(input.numero);
out.nome=semAcentos(text(input.nome,100));
["objective","phase","restriction","zone","indicator","unit","protocol","category","positions","space","material","attachTo","responsible","size","channel","group"].forEach(k=>out[k]=text(input[k],200));
["notes","description","message","review","blocks","frames","attempts"].forEach(k=>out[k]=longText(input[k],12000));
out.durationMin=Math.max(0,Number(input.durationMin)||0);
out.intensity=Math.max(0,Math.min(10,Number(input.intensity)||0));
out.value=input.value===""||input.value==null?null:Number(input.value);
out.quantity=Math.max(0,Number(input.quantity)||0);
out.athletes=Math.max(0,Number(input.athletes)||0);
out.url=safeGestaoUrl(input.url);out.favourite=!!input.favourite;out.archived=!!input.archived;
out.tags=[...new Set((Array.isArray(input.tags)?input.tags:String(input.tags||"").split(",")).map(x=>text(x,40)).filter(Boolean))].slice(0,16);
out.sentAt=stamp(input.sentAt);out.createdAt=stamp(input.createdAt);out.updatedAt=stamp(input.updatedAt);
return out;}
function safeGestaoUrl(v){const s=text(v,600);return /^https:\/\//i.test(s)?s:"";}
export function normalizeGestaoCollections(src){
const deletedRecords={};
Object.entries(isObj(src?.deletedRecords)?src.deletedRecords:{}).forEach(([k,when])=>{
  if(text(k,160)&&stamp(when))deletedRecords[text(k,160)]=stamp(when);});
const out={deletedRecords};
GESTAO_COLLECTIONS.forEach(name=>{
  const byId=new Map();
  (Array.isArray(src?.[name])?src[name]:[]).forEach(raw=>{
    const r=normalizeGestaoRecord(raw);if(!r)return;
    const tomb=deletedRecords[name+":"+r.id];
    if(tomb&&!(r.updatedAt>tomb))return;
    const prev=byId.get(r.id);
    if(!prev||r.updatedAt>=prev.updatedAt)byId.set(r.id,r);});
  byId.forEach((r,id)=>delete deletedRecords[name+":"+id]);
  out[name]=[...byId.values()].sort((a,b)=>
    String(a.date||a.dueDate||"").localeCompare(String(b.date||b.dueDate||""))||
    a.title.localeCompare(b.title,"pt"));});
return out;}
export function upsertGestaoRecord(gestao,collection,record,now,deviceId){
if(!GESTAO_COLLECTIONS.includes(collection))throw new Error("Colecção de gestão inválida.");
const book=normalizeGestao(gestao),at=stamp(now)||new Date().toISOString();
const next=normalizeGestaoRecord(record);
if(!next)throw new Error("Registo de gestão inválido.");
const prev=book[collection].find(r=>r.id===next.id);
next.createdAt=prev?.createdAt||next.createdAt||at;next.updatedAt=at;
book[collection]=book[collection].filter(r=>r.id!==next.id).concat(next);
delete book.deletedRecords[collection+":"+next.id];
book.audit=book.audit.concat(normalizeGestaoRecord({id:"audit-"+at+"-"+next.id,
  kind:"alteracao",title:collection+": "+next.title,date:at.slice(0,10),
  notes:(prev?"editar":"criar")+" · aparelho "+text(deviceId,40),createdAt:at,updatedAt:at})).slice(-300);
return normalizeGestao(book);}
export function removeGestaoRecord(gestao,collection,id,now){
const book=normalizeGestao(gestao),at=stamp(now)||new Date().toISOString();
book[collection]=(book[collection]||[]).filter(r=>r.id!==id);
book.deletedRecords[collection+":"+id]=at;return normalizeGestao(book);}
export function gestaoAlerts(store,today){
const g=normalizeGestao(store?.gestao),alerts=[];
const add=(escalao,kind,title,detail,ref)=>alerts.push({escalao,kind,title,detail,ref});
["Sénior Feminino","Sub18 Feminino"].forEach(escalao=>{
  const week=gestaoWeekSummary(store,escalao,today);
  if(week.naoRespondidas)add(escalao,"nao-respondidas","Não responderam",
    week.naoRespondidas+"/"+week.convocadas+" convocadas esta semana","semana");
  if(week.faltasRecentes)add(escalao,"faltas","Faltas recentes",
    week.faltasRecentes+"/"+week.denominadorRecente+" convocadas em 14 dias","semana");});
g.availability.filter(r=>r.status!=="fechado").forEach(r=>{
  if(r.returnDate&&r.returnDate<today)add(r.escalao,"retorno","Retorno vencido",
    r.nome+" · previsto "+r.returnDate,"disponibilidade");
  if(r.status==="limitada"&&!r.returnDate)add(r.escalao,"limitacao","Limitação sem data",
    r.nome+" · "+(r.restriction||"restrição por definir"),"disponibilidade");});
g.operation.filter(r=>r.status!=="fechado"&&r.status!=="devolvido").forEach(r=>{
  const due=r.dueDate||r.date;
  if(due&&due<today)add(r.escalao,"operacao","Prazo vencido",r.title+" · "+due,"operacao");
  else if(due&&due<=gestaoAddDays(today,30))add(r.escalao,"operacao","Prazo próximo",r.title+" · "+due,"operacao");});
g.development.filter(r=>r.kind==="teste").forEach(r=>{
  if(r.date&&r.date<gestaoAddDays(today,-90))add(r.escalao,"teste","Teste antigo",
    r.nome+" · "+r.title+" · "+r.date,"desenvolvimento");});
return alerts;}
export function gestaoCoverage(store,escalao,today){
const monday=gestaoWeekMonday(today),sunday=gestaoAddDays(monday,6);
const occ=gestaoOccurrences(store,monday,sunday).filter(o=>o.escalao===escalao);
const g=normalizeGestao(store?.gestao);
const sessions=g.sessions.filter(r=>r.escalao===escalao&&r.date>=monday&&r.date<=sunday);
const trainings=(store?.treinos||[]).filter(t=>normalizeEscalao(t.escalao,t.escalao)===escalao&&t.date>=monday&&t.date<=sunday);
const presences=occ.reduce((n,o)=>n+o.counts.presenca.presente+o.counts.presenca.atrasada+o.counts.presenca.ausente+o.counts.presenca.dispensada,0);
const convocadas=occ.reduce((n,o)=>n+o.counts.convocadas,0);
const rpe=trainings.flatMap(t=>t.presencas||[]).filter(p=>p.presente);
return {eventos:occ.length,sessoesPlaneadas:sessions.length,
  sessoesFechadas:sessions.filter(r=>r.status==="fechado").length,
  presencasRegistadas:presences,convocadas,
  presencasPct:convocadas?Math.round(100*presences/convocadas):null,
  treinos:trainings.length,rpeRegistados:rpe.filter(p=>Number(p.carga)>0).length,
  rpeDenominador:rpe.length};}
export function gestaoWeeklyReport(store,escalao,today){
const week=gestaoWeekSummary(store,escalao,today),cov=gestaoCoverage(store,escalao,today);
const alerts=gestaoAlerts(store,today).filter(a=>a.escalao===escalao);
return ["RELATÓRIO SEMANAL — "+escalao,"Semana "+week.monday+" a "+week.sunday,
"Eventos: "+week.events.length+" · convocadas "+week.convocadas,
"Confirmaram "+week.confirmadas+"/"+week.convocadas+" · não responderam "+week.naoRespondidas+"/"+week.convocadas+" · não vêm "+week.naoVem+"/"+week.convocadas,
"Presenças recentes "+week.presencasRecentes+"/"+week.denominadorRecente+" · ausentes "+week.faltasRecentes+"/"+week.denominadorRecente,
"Sessões planeadas "+cov.sessoesPlaneadas+" · fechadas "+cov.sessoesFechadas+"/"+cov.sessoesPlaneadas,
"Presenças registadas "+cov.presencasRegistadas+"/"+cov.convocadas+(cov.presencasPct==null?"":" ("+cov.presencasPct+"%)"),
"RPE registado "+cov.rpeRegistados+"/"+cov.rpeDenominador,
"Alertas: "+(alerts.length?alerts.map(a=>a.title+" — "+a.detail).join("; "):"sem alertas"),
"Próximos: "+(week.next.map(o=>o.date+" "+o.title).join("; ")||"sem eventos")].join("\n");}
export function gestaoCsv(records){
const cols=["id","kind","title","season","escalao","teamName","date","dueDate","status","cipa","nome","value","unit","notes"];
const esc=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
return [cols.join(";"),...(records||[]).map(r=>cols.map(c=>esc(r[c])).join(";"))].join("\n");}
export function parseGestaoCsv(textValue,collection){
const lines=String(textValue||"").trim().split(/\r?\n/).filter(Boolean);
if(lines.length<2)return [];
const split=line=>line.split(";").map(x=>x.trim().replace(/^"|"$/g,"").replace(/""/g,'"'));
const head=split(lines[0]);
return lines.slice(1).map((line,i)=>{const vals=split(line),row={};
  head.forEach((h,j)=>row[h]=vals[j]||"");
  row.id=row.id||collection+"-csv-"+Date.now().toString(36)+"-"+i;
  row.kind=row.kind||collection;return normalizeGestaoRecord(row);}).filter(Boolean);}
export const HandballGestao=Object.freeze({GESTAO_VERSION,GESTAO_TYPES,
GESTAO_INTENTIONS,GESTAO_PRESENCES,emptyGestao,normalizeGestaoParticipant,
normalizeGestaoEvent,normalizeGestao,gestaoValidationErrors,upsertGestaoEvent,
removeGestaoEvent,mergeGestao,removeAthleteFromGestao,gestaoCounts,
expandGestaoEvent,gestaoOfficialRef,gestaoOccurrences,gestaoWeekSummary,
gestaoConvocatoriaText,gestaoAthleteKey,gestaoAddDays,gestaoWeekMonday,GESTAO_COLLECTIONS,normalizeGestaoRecord,normalizeGestaoCollections,upsertGestaoRecord,removeGestaoRecord,gestaoAlerts,gestaoCoverage,gestaoWeeklyReport,gestaoCsv,parseGestaoCsv});
