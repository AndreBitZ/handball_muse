import { semAcentos } from "./01a-nucleo-estatistico.mjs?v=v8.137.0";
import { normalizeEscalao, officialKeyForEscalao } from "./00f-ecra-escalao.mjs?v=v8.137.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.137.0";
import { createGestaoRelatorios } from "./39b-gestao-relatorios.mjs?v=v8.137.0";
export const GESTAO_VERSION = 1;
export const GESTAO_TYPES = Object.freeze([
{key:"treino",label:"Treino"},{key:"jogo",label:"Jogo"},
{key:"reuniao",label:"Reunião"},{key:"viagem",label:"Viagem"},
{key:"teste",label:"Teste"},{key:"outro",label:"Outro"}]);
export const GESTAO_INTENTIONS = Object.freeze([
{key:"nao-respondeu",label:"Não respondeu"},
{key:"confirmou",label:"Confirmou"},{key:"nao-vem",label:"Não vem"},
{key:"sem-registo",label:"Sem registo"}]);
export const GESTAO_MOTIVO_TIPOS = Object.freeze([
{key:"",label:"Motivo por classificar"},
{key:"justificada",label:"Ausência justificada"},
{key:"injustificada",label:"Ausência injustificada"},
{key:"lesao",label:"Lesão"},{key:"doenca",label:"Doença"},
{key:"escola",label:"Escola"},{key:"trabalho",label:"Trabalho"},
{key:"outro",label:"Outro"}]);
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
const d=new Date(s+"T12:00:00");
return Number.isNaN(d.getTime())||d.getFullYear()!==+s.slice(0,4)||
  d.getMonth()+1!==+s.slice(5,7)||d.getDate()!==+s.slice(8,10)?"":s;};
const timeOnly=v=>{const m=String(v||"").match(/^(\d{1,2})[:h](\d{2})/);
return m&&+m[1]<24&&+m[2]<60?m[1].padStart(2,"0")+":"+m[2]:"";};
const keyText=v=>semAcentos(text(v)).toLowerCase();
const stampOrDate=v=>stamp(v)||dateOnly(v);
const numOrNull=v=>v==null||v===""||Number.isNaN(Number(v))?null:Number(v);
const intOrZero=v=>Math.max(0,Math.round(Number(v)||0));
// Sensivel fora da gestao por defeito: contacto de emergencia so com
// decisao expressa de Andre (campo nao existe na UI) e numero de
// documento nunca se guarda. Importacoes com estas chaves sao
// expurgadas na normalizacao, logo fora de relatorios/exportacoes.
const SENSITIVE_KEYS=new Set(["emergencycontact","contactoemergencia",
"emergencyphone","telefoneemergencia","documentnumber","numerodocumento",
"documentoNumero","cc","bi","nif","passport","passaporte"]);
const isSensitiveKey=k=>SENSITIVE_KEYS.has(keyText(k).replace(/[^a-z0-9]/g,""));
function stripSensitive(v){
if(Array.isArray(v))return v.map(stripSensitive);
if(isObj(v))return Object.fromEntries(Object.entries(v)
  .filter(([k])=>!isSensitiveKey(k)).map(([k,x])=>[k,stripSensitive(x)]));
return v;}
function structured(v){
if(v==null)return v===undefined?undefined:null;
if(typeof v==="string"){const s=v.trim();
  if((s.startsWith("[")&&s.endsWith("]"))||(s.startsWith("{")&&s.endsWith("}"))){
    try{return structured(JSON.parse(s));}catch{return longText(v,12000);}}
  return longText(v,12000);}
if(typeof v==="number"||typeof v==="boolean")return v;
try{const s=JSON.stringify(stripSensitive(v));
return s.length>60000?null:JSON.parse(s);}catch{return null;}}
function normalizeFieldUpdatedAt(v){
const out={};if(!isObj(v))return out;
Object.entries(v).slice(0,80).forEach(([k,when])=>{
  const key=text(k,80),at=stamp(when);if(key&&at)out[key]=at;});
return out;}
const sameValue=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
function shortHash(s){let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0;
return h.toString(36);}
const pctOf=(n,d)=>d?Math.round(1000*n/d)/10:null;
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
export function emptyGestao(){return {version:GESTAO_VERSION,events:[],deletedEvents:{},sessions:[],templates:[],availability:[],development:[],library:[],boards:[],operation:[],communications:[],audit:[],deletedRecords:{},conflicts:[],settings:{}};}
export function gestaoAthleteKey(p){return p?.cipa?"cipa:"+p.cipa:
"num:"+(p?.numero??"")+":"+keyText(p?.nome);}
export function normalizeGestaoParticipant(input){
if(!isObj(input)||!text(input.nome,80))return null;
const motivoTipo=GESTAO_MOTIVO_TIPOS.some(x=>x.key===input.motivoTipo)?
  input.motivoTipo:"";
const justificada=typeof input.justificada==="boolean"?input.justificada:
  ["justificada","lesao","doenca","escola","trabalho"].includes(motivoTipo)?true:
  motivoTipo==="injustificada"?false:null;
return {cipa:text(input.cipa,40),
  numero:input.numero==null||input.numero===""?null:
    Math.max(0,Math.min(999,Math.round(Number(input.numero)||0))),
  nome:semAcentos(text(input.nome,80)).trim(),
  convocada:input.convocada!==false,
  // Sem intencao registada nao se inventa "nao respondeu": treinos
  // antigos e participantes migrados ficam sem-registo e fora do
  // denominador de intencao ate alguem registar.
  intencao:GESTAO_INTENTIONS.some(x=>x.key===input.intencao)?input.intencao:"sem-registo",
  presenca:GESTAO_PRESENCES.some(x=>x.key===input.presenca)?input.presenca:"por-registar",
  motivo:text(input.motivo,160),motivoTipo,justificada,
  minutos:input.minutos==null||input.minutos===""?null:
    Math.max(0,Math.min(600,Number(input.minutos)||0)),
  rpe:input.rpe==null||input.rpe===""||!(Number(input.rpe)>0)?null:
    Math.max(1,Math.min(10,Number(input.rpe))),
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
  const url=safeUrl(raw.url),driveId=text(raw.driveId,200),
    name=text(raw.name,160)||url||driveId;
  if(!name&&!url&&!driveId)return;
  const id=text(raw.id,100)||"anexo-"+(out.length+1);
  const k=id+"|"+name+"|"+url+"|"+driveId;if(seen.has(k))return;seen.add(k);
  out.push({id,name,url,kind:text(raw.kind,60),note:longText(raw.note,1000),
    driveId,offline:raw.offline===true});});
return out.slice(0,30);
}
function normalizeException(raw){
if(!isObj(raw))return null;
const o=isObj(raw.overrides)?raw.overrides:{};
// Excepcao guarda TODOS os campos do evento que foram alterados nesta
// ocorrencia (tipo/equipa/escalao/epoca/etiquetas/anexos/ligacoes
// incluidos); descartar campos aqui fazia a ocorrencia voltar ao valor
// da serie sem aviso.
const overrides={};
if(o.title!==undefined)overrides.title=text(o.title,120);
if(o.date!==undefined)overrides.date=dateOnly(o.date);
["startTime","endTime","arrivalTime"].forEach(k=>{
  if(o[k]!==undefined)overrides[k]=timeOnly(o[k]);});
if(o.location!==undefined)overrides.location=text(o.location,160);
["transport","meal","lodging","material"].forEach(k=>{
  if(o[k]!==undefined)overrides[k]=text(o[k],200);});
if(o.notes!==undefined)overrides.notes=longText(o.notes,2000);
if(o.status!==undefined)overrides.status=
  ["planeado","cancelado","realizado"].includes(o.status)?o.status:"";
if(o.type!==undefined)overrides.type=
  GESTAO_TYPES.some(x=>x.key===o.type)?o.type:"";
if(o.teamName!==undefined)overrides.teamName=text(o.teamName,100);
if(o.escalao!==undefined)overrides.escalao=
  normalizeEscalao(o.escalao,o.escalao)||text(o.escalao,60);
if(o.season!==undefined)overrides.season=text(o.season,20).replace("/","-");
["clubId","clubName","teamEntityId","teamEntityName","countryId",
 "countryName","fapRef","trainingId"].forEach(k=>{
  if(o[k]!==undefined)overrides[k]=text(o[k],240);});
if(o.tags!==undefined)overrides.tags=[...new Set(
  (Array.isArray(o.tags)?o.tags:String(o.tags||"").split(","))
    .map(x=>text(x,40)).filter(Boolean))].slice(0,12);
if(o.attachments!==undefined)
  overrides.attachments=normalizeAttachments(o.attachments);
if(o.archived!==undefined)overrides.archived=o.archived===true;
return {cancelled:raw.cancelled===true,updatedAt:stamp(raw.updatedAt),
  overrides,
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
  transport:text(input.transport,200),meal:text(input.meal,200),
  lodging:text(input.lodging,200),material:text(input.material,300),
  notes:longText(input.notes,2000),
  tags:[...new Set((Array.isArray(input.tags)?input.tags:String(input.tags||"").split(","))
    .map(x=>text(x,40)).filter(Boolean))].slice(0,12),
  attachments:normalizeAttachments(input.attachments),
  participants:normalizeParticipants(input.participants),
  recurrence,exceptions,
  status:["planeado","cancelado","realizado"].includes(input.status)?input.status:"planeado",
  archived:input.archived===true,
  fapRef:text(input.fapRef,240),trainingId:text(input.trainingId,100),
  revision:intOrZero(input.revision),versionNo:intOrZero(input.versionNo),
  parentUpdatedAt:stamp(input.parentUpdatedAt),
  fieldUpdatedAt:normalizeFieldUpdatedAt(input.fieldUpdatedAt),
  createdAt:stamp(input.createdAt),updatedAt:stamp(input.updatedAt)};
}
export function normalizeGestaoConflicts(rows){
const byId=new Map();
(Array.isArray(rows)?rows:[]).forEach(raw=>{if(!isObj(raw))return;
  const collection=text(raw.collection,60),recordId=text(raw.recordId||raw.eventId,100),
    field=text(raw.field,120);if(!collection||!recordId||!field)return;
  const id=text(raw.id,160)||("conflito-"+shortHash([collection,recordId,field,
    JSON.stringify(raw.localValue??null),JSON.stringify(raw.remoteValue??null),
    raw.parentUpdatedAt||""].join("|")));
  const conflict={id,collection,recordId,eventId:collection==="events"?recordId:text(raw.eventId,100),
    field,title:text(raw.title,200),escalao:normalizeEscalao(raw.escalao,raw.escalao)||text(raw.escalao,60),
    season:text(raw.season,20).replace("/","-"),
    localValue:structured(raw.localValue),remoteValue:structured(raw.remoteValue),
    chosenValue:structured(raw.chosenValue),
    parentUpdatedAt:stamp(raw.parentUpdatedAt),
    localUpdatedAt:stamp(raw.localUpdatedAt),remoteUpdatedAt:stamp(raw.remoteUpdatedAt),
    detectedAt:stamp(raw.detectedAt),status:text(raw.status,40)||"pendente"};
  const prev=byId.get(id);
  if(!prev||conflict.detectedAt>=prev.detectedAt)byId.set(id,conflict);});
return [...byId.values()].sort((a,b)=>
  String(b.detectedAt).localeCompare(String(a.detectedAt))||a.id.localeCompare(b.id)).slice(0,200);}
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
  deletedEvents,...normalizeGestaoCollections(src),
  conflicts:normalizeGestaoConflicts(src.conflicts),
  settings:isObj(src.settings)?stripSensitive(clone(src.settings)):{}};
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
const MERGE_META=new Set(["id","createdAt","updatedAt","parentUpdatedAt","fieldUpdatedAt","revision"]);
function stampLocalEdit(prev,next,at){
const fields={...(prev?.fieldUpdatedAt||{})};
fields.__base=prev?.fieldUpdatedAt?.__base||prev?.parentUpdatedAt||
  prev?.createdAt||prev?.updatedAt||at;
Object.keys(next).forEach(k=>{if(MERGE_META.has(k))return;
  const declared=next.fieldUpdatedAt?.[k];
  if(!prev){if(declared)fields[k]=declared;return;}
  if(!sameValue(prev[k],next[k]))fields[k]=declared&&declared>at?declared:at;
  else if(declared&&declared>(fields[k]||""))fields[k]=declared;});
next.fieldUpdatedAt=normalizeFieldUpdatedAt(fields);
next.parentUpdatedAt=prev?.updatedAt||next.parentUpdatedAt||"";
next.revision=prev?Math.max(intOrZero(prev.revision),intOrZero(next.revision))+1:
  Math.max(1,intOrZero(next.revision));
if(!next.versionNo&&prev?.versionNo)next.versionNo=prev.versionNo;
return next;}
function appendGestaoAudit(book,entry){
if(!entry)return book;
book.audit=[...(book.audit||[]).filter(r=>r.id!==entry.id),entry]
  .sort((a,b)=>String(a.updatedAt).localeCompare(String(b.updatedAt))).slice(-500);
return book;}
function mergeFieldLevel(a,b,collection,conflicts){
if(!a)return clone(b);if(!b)return clone(a);
const out={id:a.id},fieldUpdatedAt={};
const parentA=a.parentUpdatedAt||"",parentB=b.parentUpdatedAt||"",
  sameParent=parentA===parentB;
const keys=new Set([...Object.keys(a),...Object.keys(b)]);
keys.forEach(field=>{
  if(MERGE_META.has(field))return;
  const va=a[field],vb=b[field];
  const ta=a.fieldUpdatedAt?.[field]||a.fieldUpdatedAt?.__base||
      a.parentUpdatedAt||a.createdAt||a.updatedAt||"",
    tb=b.fieldUpdatedAt?.[field]||b.fieldUpdatedAt?.__base||
      b.parentUpdatedAt||b.createdAt||b.updatedAt||"";
  if(sameValue(va,vb)){out[field]=clone(va);
    const t=ta>tb?ta:tb;if(t)fieldUpdatedAt[field]=t;return;}
  const bothFromParent=sameParent&&parentA&&ta>parentA&&tb>parentB;
  const legacyTie=sameParent&&!parentA&&a.updatedAt&&a.updatedAt===b.updatedAt;
  let winner;
  if(ta!==tb)winner=ta>tb?a:b;
  else winner=String(b.updatedAt||"")>=String(a.updatedAt||"")?b:a;
  out[field]=clone(winner[field]);
  const wt=winner===a?ta:tb;if(wt)fieldUpdatedAt[field]=wt;
  if(collection!=="audit"&&(bothFromParent||legacyTie)){
    const localValue=structured(va),remoteValue=structured(vb);
    conflicts.push({id:"conflito-"+shortHash([collection,a.id,field,
      JSON.stringify(localValue??null),JSON.stringify(remoteValue??null),
      parentA].join("|")),collection,recordId:a.id,
      eventId:collection==="events"?a.id:"",field,
      title:text((winner.title||a.title||b.title||a.id),200),
      escalao:winner.escalao||a.escalao||b.escalao||"",
      season:winner.season||a.season||b.season||"",
      localValue,remoteValue,chosenValue:structured(out[field]),
      parentUpdatedAt:parentA,localUpdatedAt:a.updatedAt||"",
      remoteUpdatedAt:b.updatedAt||"",
      detectedAt:[a.updatedAt,b.updatedAt].filter(Boolean).sort().at(-1)||"",
      status:"pendente"});}});
out.createdAt=[a.createdAt,b.createdAt].filter(Boolean).sort()[0]||"";
out.updatedAt=[a.updatedAt,b.updatedAt].filter(Boolean).sort().at(-1)||"";
out.parentUpdatedAt=sameParent?parentA:
  (parentA===b.updatedAt?parentA:parentB===a.updatedAt?parentB:
   [parentA,parentB].filter(Boolean).sort().at(-1)||"");
out.revision=Math.max(intOrZero(a.revision),intOrZero(b.revision),
  sameValue(a,b)?0:1);
if(a.versionNo||b.versionNo)out.versionNo=Math.max(intOrZero(a.versionNo),intOrZero(b.versionNo));
const baseTimes=[a.fieldUpdatedAt?.__base,b.fieldUpdatedAt?.__base,
  a.parentUpdatedAt,b.parentUpdatedAt,a.createdAt,b.createdAt].filter(Boolean).sort();
if(baseTimes.length)fieldUpdatedAt.__base=baseTimes[0];
out.fieldUpdatedAt=fieldUpdatedAt;
return out;}
export function upsertGestaoEvent(gestao,event,now,deviceId){
const book=normalizeGestao(gestao),at=stamp(now)||new Date().toISOString();
const next=normalizeGestaoEvent(event);
if(!next||!next.id)throw new Error("Gestão: evento sem id.");
const errors=gestaoValidationErrors(next);if(errors.length)throw new Error(errors.join(" "));
const prev=book.events.find(e=>e.id===next.id);
next.createdAt=prev?.createdAt||next.createdAt||at;next.updatedAt=at;
stampLocalEdit(prev,next,at);
book.events=book.events.filter(e=>e.id!==next.id).concat(next);
delete book.deletedEvents[next.id];
appendGestaoAudit(book,gestaoAuditEntry(prev?"editar":"criar","events",next,at,deviceId));
return normalizeGestao(book);
}
export function removeGestaoEvent(gestao,id,now,deviceId){
const book=normalizeGestao(gestao),key=text(id,100);if(!key)return book;
const prev=book.events.find(e=>e.id===key),at=stamp(now)||new Date().toISOString();
book.events=book.events.filter(e=>e.id!==key);
book.deletedEvents[key]=at;
if(prev)appendGestaoAudit(book,gestaoAuditEntry("apagar","events",prev,at,deviceId));
return normalizeGestao(book);
}
function mergeParticipants(a,b,eventA,eventB,conflicts){
const byKey=new Map();
(a||[]).forEach(p=>byKey.set(gestaoAthleteKey(p),clone(p)));
(b||[]).forEach(p=>{const k=gestaoAthleteKey(p),prev=byKey.get(k);
  if(!prev){byKey.set(k,clone(p));return;}
  const baseWinner=String(p.updatedAt||"")>=String(prev.updatedAt||"")?p:prev;
  const winner={...clone(baseWinner)};
  // "sem-registo"/vazio nunca apaga intencao/motivo/minutos/RPE registados
  // no outro lado (treino antigo nao inventa nem destroi registo).
  const loser=baseWinner===p?prev:p;
  if(winner.intencao==="sem-registo"&&loser.intencao!=="sem-registo")
    winner.intencao=loser.intencao;
  ["motivo","motivoTipo"].forEach(f=>{if(!winner[f]&&loser[f])winner[f]=loser[f];});
  if(winner.justificada==null&&loser.justificada!=null)
    winner.justificada=loser.justificada;
  ["minutos","rpe"].forEach(f=>{if(winner[f]==null&&loser[f]!=null)winner[f]=loser[f];});
  const parent=eventA?.parentUpdatedAt||"";
  const concurrent=conflicts&&eventA&&eventB&&
    (eventA.parentUpdatedAt||"")===(eventB.parentUpdatedAt||"")&&
    ((parent&&prev.updatedAt>parent&&p.updatedAt>parent)||
     (!parent&&prev.updatedAt&&prev.updatedAt===p.updatedAt));
  if(concurrent)["convocada","intencao","presenca","motivo","motivoTipo",
    "justificada","minutos","rpe"].forEach(field=>{
    if(sameValue(prev[field],p[field]))return;
    conflicts.push({id:"conflito-"+shortHash(["events",eventA.id,
      "participants."+k+"."+field,JSON.stringify(prev[field]??null),
      JSON.stringify(p[field]??null),parent].join("|")),
      collection:"events",recordId:eventA.id,eventId:eventA.id,
      field:"participants."+k+"."+field,title:eventA.title||eventB.title||eventA.id,
      escalao:eventA.escalao,season:eventA.season,
      localValue:structured(prev[field]),remoteValue:structured(p[field]),
      chosenValue:structured(winner[field]),parentUpdatedAt:parent,
      localUpdatedAt:prev.updatedAt||"",remoteUpdatedAt:p.updatedAt||"",
      detectedAt:[prev.updatedAt,p.updatedAt].filter(Boolean).sort().at(-1)||"",
      status:"pendente"});});
  byKey.set(k,clone(winner));});
return normalizeParticipants([...byKey.values()]);
}
function mergeEvent(a,b,conflicts=[]){
if(!a)return clone(b);if(!b)return clone(a);
const {participants:pa,exceptions:xa,...restA}=a;
const {participants:pb,exceptions:xb,...restB}=b;
const out=mergeFieldLevel(restA,restB,"events",conflicts);
out.participants=mergeParticipants(pa,pb,a,b,conflicts);
out.exceptions={...clone(xa||{})};
Object.entries(xb||{}).forEach(([date,ex])=>{
  const prev=out.exceptions[date];
  if(!prev){out.exceptions[date]=clone(ex);return;}
  const winner=String(ex.updatedAt||"")>=String(prev.updatedAt||"")?ex:prev;
  const loser=winner===ex?prev:ex;
  // Merge campo a campo: o vencedor nao descarta overrides que so o
  // outro lado tinha (ex.: local mudou local, remoto mudou transporte).
  out.exceptions[date]={cancelled:winner.cancelled,
    updatedAt:winner.updatedAt||loser.updatedAt||"",
    overrides:{...clone(loser.overrides||{}),...clone(winner.overrides||{})},
    participants:(prev.participants||ex.participants)?
      mergeParticipants(prev.participants||[],ex.participants||[],a,b,conflicts):null};});
return normalizeGestaoEvent(out);
}
export function mergeGestao(local,remote,options={}){
const a=normalizeGestao(local),b=normalizeGestao(remote),deletedEvents={...a.deletedEvents};
const conflicts=[...a.conflicts,...b.conflicts];
Object.entries(b.deletedEvents).forEach(([id,when])=>{
  if(!deletedEvents[id]||when>deletedEvents[id])deletedEvents[id]=when;});
const byId=new Map();
a.events.forEach(e=>byId.set(e.id,e));
b.events.forEach(e=>byId.set(e.id,byId.has(e.id)?
  mergeEvent(byId.get(e.id),e,conflicts):e));
const merged={version:GESTAO_VERSION,events:[...byId.values()],deletedEvents,
deletedRecords:{...a.deletedRecords},conflicts,settings:String(b.settings?.updatedAt||"")>=String(a.settings?.updatedAt||"")?{...(a.settings||{}),...(b.settings||{})}:{...(b.settings||{}),...(a.settings||{})}};
Object.entries(b.deletedRecords||{}).forEach(([k,when])=>{
  if(!merged.deletedRecords[k]||when>merged.deletedRecords[k])merged.deletedRecords[k]=when;});
GESTAO_COLLECTIONS.forEach(name=>{
  const map=new Map();
  (a[name]||[]).forEach(r=>map.set(r.id,r));
  (b[name]||[]).forEach(r=>map.set(r.id,map.has(r.id)?
    normalizeGestaoRecord(mergeFieldLevel(map.get(r.id),r,name,conflicts)):r));
  merged[name]=[...map.values()];});
let out=normalizeGestao(merged);
if(options?.auditImport){
  const at=stamp(options.now)||new Date().toISOString();
  appendGestaoAudit(out,gestaoAuditEntry("importar","gestao",
    {id:"merge",title:"Importação de gestão",season:options.season||"",
     escalao:options.escalao||""},at,options.deviceId,
    options.detail||"fundir dados importados"));
  out=normalizeGestao(out);}
return out;
}
const ACCENT_CLASSES={a:"aáàâãä",e:"eéèêë",i:"iíìîï",o:"oóòôõö",u:"uúùûü",c:"cç",n:"nñ"};
function namePattern(name){
const clean=semAcentos(name).trim();if(!clean)return null;
const body=clean.split(/\s+/).map(word=>[...word].map(ch=>{
  const low=ch.toLowerCase(),cls=ACCENT_CLASSES[low];
  return cls?"["+cls+cls.toUpperCase()+"]":
    ch.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");}).join(""))
  .join("[\\s\\-]+");
return new RegExp("(?<![\\p{L}\\p{N}])"+body+"(?![\\p{L}\\p{N}])","giu");}
export function removeAthleteFromGestao(gestao,cipa){
const book=normalizeGestao(gestao),key=String(cipa||"").trim();
if(!key)return {gestao:book,touched:0,removed:0,anonymized:0,namesKnown:0};
const names=new Set();
const learn=name=>{const clean=semAcentos(text(name,100)).trim();
  if(!clean)return;names.add(clean);
  const parts=clean.split(/\s+/);
  if(parts.length>2)names.add(parts[0]+" "+parts.at(-1));};
book.events.forEach(e=>{e.participants.forEach(p=>{
    if(String(p.cipa||"")===key)learn(p.nome);});
  Object.values(e.exceptions||{}).forEach(ex=>(ex.participants||[]).forEach(p=>{
    if(String(p.cipa||"")===key)learn(p.nome);}));});
GESTAO_COLLECTIONS.forEach(name=>book[name].forEach(r=>{
  if(String(r.cipa||"")===key)learn(r.nome);}));
const patterns=[...names].sort((a,b)=>b.length-a.length).map(namePattern).filter(Boolean);
const nameKeys=new Set([...names].map(keyText));
const scrubText=v=>{let out=String(v??"");
  patterns.forEach(re=>{out=out.replace(re,"Atleta removida");});
  if(key.length>=3)out=out.split(key).join("[removido]");
  return out;};
const scrubValue=v=>{
  if(typeof v==="string")return scrubText(v);
  if(Array.isArray(v))return v.map(scrubValue);
  if(isObj(v))return Object.fromEntries(Object.entries(v)
    .map(([k,val])=>[k,scrubValue(val)]));
  return v;};
let touched=0,removed=0,anonymized=0;
const isAthlete=p=>String(p?.cipa||"")===key||
  (!p?.cipa&&nameKeys.has(keyText(p?.nome)));
book.events.forEach(e=>{
  const before=JSON.stringify(e);
  e.participants=e.participants.filter(p=>!isAthlete(p));
  Object.values(e.exceptions||{}).forEach(ex=>{
    if(ex.participants)ex.participants=ex.participants.filter(p=>!isAthlete(p));
    if(ex.overrides){ex.overrides.title=scrubText(ex.overrides.title);
      ex.overrides.notes=scrubText(ex.overrides.notes);}});
  e.title=scrubText(e.title);e.notes=scrubText(e.notes);
  e.attachments=(e.attachments||[]).map(a=>({...a,
    name:scrubText(a.name),note:scrubText(a.note)}));
  e.participants.forEach(p=>{p.motivo=scrubText(p.motivo);});
  if(JSON.stringify(e)!==before){touched++;anonymized++;}});
GESTAO_COLLECTIONS.forEach(name=>{
  const keep=[];
  book[name].forEach(r=>{
    const own=String(r.cipa||"")===key||
      (!r.cipa&&r.nome&&nameKeys.has(keyText(r.nome)));
    const personal=["sessions","availability","development","operation"].includes(name);
    if(own&&personal){removed++;touched++;return;}
    const before=JSON.stringify(r),next=scrubValue(clone(r));
    if(own){next.cipa="";next.nome="";}
    if(JSON.stringify(next)!==before){touched++;anonymized++;}
    keep.push(next);});
  book[name]=keep;});
book.conflicts=book.conflicts.map(c=>{
  const before=JSON.stringify(c),next=scrubValue(clone(c));
  if(JSON.stringify(next)!==before){touched++;anonymized++;}
  return next;});
return {gestao:normalizeGestao(book),touched,removed,anonymized,
  namesKnown:names.size};}
export function gestaoCounts(participants){
const rows=(participants||[]).filter(p=>p.convocada!==false);
const count=(field,key)=>rows.filter(p=>p[field]===key).length;
const ausentes=rows.filter(p=>p.presenca==="ausente");
return {convocadas:rows.length,
  intencao:Object.fromEntries(GESTAO_INTENTIONS.map(x=>[x.key,count("intencao",x.key)])),
  // Denominador de intencao exclui sem-registo (treino antigo/migrado):
  // ausencia de registo nunca vira "nao respondeu".
  intencaoDenominador:rows.filter(p=>p.intencao&&p.intencao!=="sem-registo").length,
  presenca:Object.fromEntries(GESTAO_PRESENCES.map(x=>[x.key,count("presenca",x.key)])),
  presencaDenominador:rows.filter(p=>p.presenca&&p.presenca!=="por-registar").length,
  presentes:count("presenca","presente")+count("presenca","atrasada"),
  ausenteJustificada:ausentes.filter(p=>p.justificada===true).length,
  ausenteInjustificada:ausentes.filter(p=>p.justificada===false).length,
  ausenteLesao:ausentes.filter(p=>p.motivoTipo==="lesao").length,
  ausenteDoenca:ausentes.filter(p=>p.motivoTipo==="doenca").length,
  ausenteSemClassificar:ausentes.filter(p=>p.justificada==null).length};
}
function occurrenceFromEvent(e,date,exception){
const o=exception?.overrides||{};
const participants=exception?.participants?clone(exception.participants):clone(e.participants);
const out={...clone(e),occurrenceId:e.id+"@"+date,eventId:e.id,seriesDate:date,
  participants,counts:gestaoCounts(participants),source:"gestao",
  isException:!!exception,isRecurring:!!e.recurrence};
// Override presente manda mesmo quando limpa o campo (""); so data/tipo/
// estado vazios caem para a serie, porque nao sao valores validos.
Object.entries(o).forEach(([k,v])=>{if(v!==undefined)out[k]=clone(v);});
out.date=o.date||date;out.title=o.title||e.title;
out.type=o.type||e.type;
out.status=exception?.cancelled?"cancelado":o.status||e.status;
if(o.teamName!==undefined||o.escalao!==undefined){
  const ent=HandballOrganization.teamEntityFor(out.teamName,out.escalao,out);
  out.clubId=o.clubId||ent.clubId;out.clubName=o.clubName||ent.clubName;
  out.teamEntityId=o.teamEntityId||ent.teamEntityId;
  out.teamEntityName=o.teamEntityName||ent.teamEntityName;}
return out;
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
    if(occ.date>=start&&occ.date<=end)out.push(occ);}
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
      // Treino registado nao tem intencao: sem-registo, fora do
      // denominador. Minutos/RPE vem do registo, nunca inventados.
      intencao:p.intencao||"sem-registo",
      presenca:p.presenca||(p.presente?"presente":"ausente"),
      motivo:p.motivo||"",motivoTipo:p.motivoTipo||"",
      justificada:typeof p.justificada==="boolean"?p.justificada:undefined,
      minutos:p.presente?(p.duracaoMin??null):null,
      rpe:p.presente&&Number(p.carga)>0?Number(p.carga):null,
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
      transport:overlay?.transport||"",meal:overlay?.meal||"",
      lodging:overlay?.lodging||"",material:overlay?.material||"",
      notes:overlay?.notes||"",tags:overlay?.tags||[],
      attachments:overlay?.attachments||[],participants,
      counts:gestaoCounts(participants),recurrence:null,exceptions:{},
      status:date<=new Date().toISOString().slice(0,10)?"realizado":"planeado",
      fapRef:"",trainingId:s.id,source:"treino",isException:false,isRecurring:false,
      durationMin:s.durationMin,focus:s.focus||"",updatedAt:s.updatedAt||overlay?.updatedAt||""};})
  .filter(Boolean);
}
function officialOccurrences(store,from,to,overlays){
const out=[],seen=new Map();
Object.entries(store?.fap?.escaloes||{}).forEach(([key,esc])=>{
  const escalao=normalizeEscalao(esc?.label||esc?.escalao,key);
  [...(esc?.calendario||[]),...(esc?.jogos||[])].forEach(row=>{
    const date=fixtureDate(row?.data||row?.date);if(!date||date<from||date>to)return;
    const ref=gestaoOfficialRef(escalao,row);
    // Calendario e jogos podem trazer o mesmo jogo com id/jogoNum
    // diferentes: identidade canonica e escalao+data+equipas.
    const canon=[escalao,date,keyText(row.casa),keyText(row.fora)].join("|");
    const prevIndex=seen.get(canon);
    const score=(row.golosCasa!=null&&row.golosFora!=null?2:0)+
      (row.id||row.jogoNum?1:0)+(row.hora?1:0);
    if(prevIndex!==undefined){
      if(score<=(out[prevIndex]._fapScore||0))return;
      out.splice(prevIndex,1);
      seen.forEach((v,k)=>{if(v>prevIndex)seen.set(k,v-1);});
    }
    seen.set(canon,out.length);
    // Overlay pode ter ref antiga (id mudou na recolha): casar tambem
    // pelo sufixo data|equipas.
    let overlay=overlays.get("fap:"+ref);
    if(!overlay)for(const [k,e] of overlays){
      if(k.startsWith("fap:")&&k.endsWith("|"+date+"|"+keyText(row.casa)+"|"+keyText(row.fora))){overlay=e;break;}}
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
      meal:overlay?.meal||"",lodging:overlay?.lodging||"",
      material:overlay?.material||"",notes:overlay?.notes||"",tags:overlay?.tags||[],
      attachments:overlay?.attachments||[],participants,
      counts:gestaoCounts(participants),recurrence:null,exceptions:{},
      status:row.golosCasa!=null&&row.golosFora!=null?"realizado":"planeado",
      fapRef:ref,trainingId:"",source:"fap",isException:false,isRecurring:false,
      fapRow:clone(row),updatedAt:overlay?.updatedAt||"",_fapScore:score});});});
out.forEach(o=>delete o._fapScore);
return out;
}
export function gestaoOccurrences(store,from,to,options={}){
const start=dateOnly(from),end=dateOnly(to)||start;if(!start)return [];
const book=normalizeGestao(store?.gestao),overlays=new Map(),standalone=[];
book.events.forEach(e=>{if(e.archived&&!options.includeArchived)return;
  if(e.trainingId)overlays.set("training:"+e.trainingId,e);
  else if(e.fapRef)overlays.set("fap:"+e.fapRef,e);
  else standalone.push(e);});
let rows=standalone.flatMap(e=>expandGestaoEvent(e,start,end));
if(options.includeTrainings!==false)rows=rows.concat(trainingOccurrences(store,start,end,overlays));
if(options.includeFap!==false)rows=rows.concat(officialOccurrences(store,start,end,overlays));
const represented=new Set(rows.map(r=>r.eventId).filter(Boolean));
// Overlay cuja fonte nao foi incluida (ex.: Calendario includeFap:false,
// FAP ja la esta como linha oficial) NAO vira evento standalone: era a
// duplicacao FAP no Calendario. So aparece standalone se a fonte foi
// pedida e desapareceu dos dados (convocatoria orfa continua visivel).
const officialCanon=new Set(rows.filter(r=>r.source==="fap")
  .map(r=>[r.escalao,r.date,keyText(r.title)].join("|")));
book.events.filter(e=>(e.trainingId||e.fapRef)&&!represented.has(e.id)&&
  !(e.fapRef&&officialCanon.has([e.escalao,e.date,keyText(e.title)].join("|")))&&
  (!e.archived||options.includeArchived)&&
  (e.fapRef?options.includeFap!==false:options.includeTrainings!==false))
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
// Proximo nao fica preso a esta semana: Coach OS tem de mostrar o
// proximo evento real (ate 90 dias), nao "sem proximo" a domingo.
const upcoming=gestaoOccurrences(store,today,gestaoAddDays(today,90),
  {includeFap:true})
  .filter(o=>normalizeEscalao(o.escalao,o.escalao)===label&&o.status!=="cancelado");
return {monday,sunday,events:week,
  next:upcoming.slice(0,4),nextWeek:week.filter(o=>o.date>=today).slice(0,4),
  convocadas:week.reduce((n,o)=>n+o.counts.convocadas,0),
  intencaoDenominador:week.reduce((n,o)=>n+(o.counts.intencaoDenominador||0),0),
  naoRespondidas:sum(week,"intencao","nao-respondeu"),
  confirmadas:sum(week,"intencao","confirmou"),
  naoVem:sum(week,"intencao","nao-vem"),
  presentes:week.reduce((n,o)=>n+o.counts.presentes,0),
  faltasRecentes:sum(recent,"presenca","ausente"),
  faltasJustificadasRecentes:recent.reduce((n,o)=>n+(o.counts.ausenteJustificada||0),0),
  faltasInjustificadasRecentes:recent.reduce((n,o)=>n+(o.counts.ausenteInjustificada||0),0),
  presencasRecentes:recent.reduce((n,o)=>n+o.counts.presentes,0),
  denominadorRecente:recent.reduce((n,o)=>n+o.counts.convocadas,0),
  presencaDenominadorRecente:recent.reduce((n,o)=>n+(o.counts.presencaDenominador||0),0)};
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
if(occ.meal)lines.push("Refeição: "+occ.meal);
if(occ.lodging)lines.push("Alojamento: "+occ.lodging);
if(occ.material)lines.push("Material: "+occ.material);
if(occ.notes)lines.push("Notas: "+occ.notes);
const denInt=c.intencaoDenominador??c.convocadas;
lines.push("",`Convocadas (${c.convocadas}) — confirmaram ${c.intencao.confirmou}/${denInt} · não responderam ${c.intencao["nao-respondeu"]}/${denInt} · não vêm ${c.intencao["nao-vem"]}/${denInt}${c.intencao["sem-registo"]?` · sem registo de intenção ${c.intencao["sem-registo"]}/${c.convocadas}`:""}`);
(occ.participants||[]).filter(p=>p.convocada!==false).forEach(p=>{
  // Exportacao omite detalhe de saude: lesao/doenca saem so como
  // ausencia justificada, sem motivo livre.
  const saude=["lesao","doenca"].includes(p.motivoTipo);
  const motivo=saude?"ausência justificada":
    [p.motivoTipo?labelOf(GESTAO_MOTIVO_TIPOS,p.motivoTipo):"",p.motivo]
      .filter(Boolean).join(" · ");
  lines.push(`${p.numero??"—"} ${p.nome} — ${labelOf(GESTAO_INTENTIONS,p.intencao)} · ${labelOf(GESTAO_PRESENCES,p.presenca)}${motivo?" · "+motivo:""}`);});
const fora=(occ.participants||[]).filter(p=>p.convocada===false);
if(fora.length){lines.push("",`Não convocadas (${fora.length}):`);
  fora.forEach(p=>lines.push(`${p.numero??"—"} ${p.nome}${p.motivo?" · "+p.motivo:""}`));}
if((occ.attachments||[]).length){lines.push("","Anexos:");
  occ.attachments.forEach(a=>lines.push(`- ${a.name}${a.url?" — "+a.url:""}`));}
return lines.join("\n");
}

export const GESTAO_COLLECTIONS=Object.freeze(["sessions","templates","availability","development","library","boards","operation","communications","audit"]);
export const GESTAO_RECORD_STRUCTURED_FIELDS=Object.freeze([
"blocksData","eventId","trainingId","templateId","planned","actual","focusSource",
"focusGameId","focusSample","copyKey","sourceId","weekdayOffset",
"episodeType","start","end","teamEntityId","teamEntityName","clubId","clubName",
"countryId","countryName","scaleMin","scaleMax","attemptsData",
"position","libraryId","playbookId","videoUrl","statRef","versionNo","parentId",
"links","packageItems","boardData","court","checklistItems","equipmentState",
"area","testType","direction","reviewDate","conditions","formData","imageUrl",
"generatedKind","shareStatus","revision","parentUpdatedAt","fieldUpdatedAt",
"attachments","participants","documentType","alertDays","deliveredQty",
"returnedQty","deliveredAt","returnedAt","transport","meal","lodging",
"arrivalTime","reviewObjective","reviewDecision","reviewFocus"]);
const RECORD_FIELDS=["id","kind","title","season","escalao","teamName","teamEntityId","date","dueDate","status","cipa","numero","nome","objective","phase","durationMin","intensity","blocks","notes","restriction","zone","returnDate","indicator","value","unit","protocol","attempts","category","positions","athletes","space","material","description","url","tags","favourite","archived","attachTo","frames","responsible","quantity","size","message","channel","sentAt","group","review","createdAt","updatedAt",
...GESTAO_RECORD_STRUCTURED_FIELDS];
const STRUCTURED_VALUE_FIELDS=["blocksData","planned","actual","attemptsData",
"links","packageItems","boardData","checklistItems","equipmentState","formData"];
const RECORD_TEXT_FIELDS=["eventId","trainingId","templateId","focusSource",
"focusGameId","copyKey","sourceId",
"episodeType","libraryId","playbookId","statRef","parentId","generatedKind","area","testType","direction","conditions",
"shareStatus"];
export function normalizeGestaoRecord(input){
if(!isObj(input)||!text(input.id,100))return null;
const out={};
out.id=text(input.id,100);out.kind=text(input.kind,60)||"registo";
out.title=text(input.title,200)||out.kind;
out.escalao=normalizeEscalao(input.escalao,input.escalao)||text(input.escalao,60);
out.teamName=text(input.teamName,100);
out.date=dateOnly(input.date);
out.season=text(input.season,20).replace("/","-")||seasonOfDate(out.date);
// Registo nunca fica sem teamEntityId quando tem equipa/escalao:
// deriva da organizacao (Pais->Clube->Equipa do escalao), preservando
// entidade explicita quando ja existe.
const ent=(out.teamName||input.teamEntityId)?
  HandballOrganization.teamEntityFor(out.teamName,out.escalao,input):{};
out.teamEntityId=text(input.teamEntityId,200)||ent.teamEntityId||"";
out.teamEntityName=text(input.teamEntityName,160)||ent.teamEntityName||out.teamName;
out.clubId=text(input.clubId,160)||ent.clubId||"";
out.clubName=text(input.clubName,160)||ent.clubName||"";
out.countryId=text(input.countryId,80)||"pais:pt";
out.countryName=text(input.countryName,80)||"Portugal";
out.dueDate=dateOnly(input.dueDate);out.returnDate=dateOnly(input.returnDate);
out.status=text(input.status,60)||"activo";out.cipa=text(input.cipa,40);
out.numero=numOrNull(input.numero);
out.nome=semAcentos(text(input.nome,100));
["objective","phase","restriction","zone","indicator","unit","protocol","category","positions","space","material","attachTo","responsible","size","channel","group","documentType","transport","meal","lodging","reviewObjective","reviewDecision","reviewFocus"].forEach(k=>out[k]=text(input[k],300));
["notes","description","message","review","blocks","frames","attempts"].forEach(k=>out[k]=longText(input[k],12000));
out.durationMin=Math.max(0,Number(input.durationMin)||0);
out.intensity=Math.max(0,Math.min(10,Number(input.intensity)||0));
out.value=numOrNull(input.value);
out.quantity=Math.max(0,Number(input.quantity)||0);
out.alertDays=input.alertDays==null||input.alertDays===""?null:
  Math.max(0,Math.min(365,Math.round(Number(input.alertDays)||0)));
out.deliveredQty=Math.max(0,Number(input.deliveredQty)||0);
out.returnedQty=Math.min(out.deliveredQty||Number(input.returnedQty)||0,
  Math.max(0,Number(input.returnedQty)||0));
out.deliveredAt=dateOnly(input.deliveredAt);
out.returnedAt=dateOnly(input.returnedAt);
out.arrivalTime=timeOnly(input.arrivalTime);
out.athletes=Math.max(0,Number(input.athletes)||0);
out.url=safeGestaoUrl(input.url);out.favourite=!!input.favourite;out.archived=!!input.archived;
out.tags=[...new Set((Array.isArray(input.tags)?input.tags:String(input.tags||"").split(",")).map(x=>text(x,60)).filter(Boolean))].slice(0,24);
out.sentAt=stampOrDate(input.sentAt);
out.createdAt=stamp(input.createdAt);out.updatedAt=stamp(input.updatedAt);
STRUCTURED_VALUE_FIELDS.forEach(k=>{
  if(input[k]!==undefined)out[k]=structured(input[k]);});
RECORD_TEXT_FIELDS.forEach(k=>{
  if(input[k]!==undefined)out[k]=text(input[k],300);});
["start","end"].forEach(k=>{if(input[k]===undefined)return;
  out[k]=typeof input[k]==="number"?input[k]:
    stampOrDate(input[k])||timeOnly(input[k])||text(input[k],80);});
if(input.scaleMin!==undefined)out.scaleMin=numOrNull(input.scaleMin);
if(input.scaleMax!==undefined)out.scaleMax=numOrNull(input.scaleMax);
if(input.position!==undefined)out.position=Array.isArray(input.position)?
  input.position.map(x=>text(x,80)).filter(Boolean).slice(0,12):text(input.position,120);
if(input.court!==undefined)out.court=isObj(input.court)||Array.isArray(input.court)?
  structured(input.court):text(input.court,120);
if(input.videoUrl!==undefined)out.videoUrl=safeGestaoUrl(input.videoUrl);
if(input.imageUrl!==undefined)out.imageUrl=safeGestaoUrl(input.imageUrl);
if(input.reviewDate!==undefined)out.reviewDate=dateOnly(input.reviewDate);
if(input.versionNo!==undefined)out.versionNo=intOrZero(input.versionNo);
if(input.attachments!==undefined)out.attachments=normalizeAttachments(input.attachments);
if(input.participants!==undefined)
  out.participants=normalizeParticipants(input.participants);
if(input.focusSample!==undefined)out.focusSample=numOrNull(input.focusSample);
if(input.weekdayOffset!==undefined)
  out.weekdayOffset=input.weekdayOffset==null?null:
    Math.max(0,Math.min(6,Math.round(Number(input.weekdayOffset)||0)));
out.revision=intOrZero(input.revision);
out.parentUpdatedAt=stamp(input.parentUpdatedAt);
out.fieldUpdatedAt=normalizeFieldUpdatedAt(input.fieldUpdatedAt);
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
  let rows=[...byId.values()];
  if(name==="audit")rows=rows.sort((a,b)=>
    String(a.updatedAt).localeCompare(String(b.updatedAt))).slice(-500);
  out[name]=rows.sort((a,b)=>
    String(a.date||a.dueDate||"").localeCompare(String(b.date||b.dueDate||""))||
    a.title.localeCompare(b.title,"pt"));});
return out;}
let gestaoAuditSeq=0;
export function gestaoAuditEntry(action,collection,record,now,deviceId,detail){
const opts=isObj(action)?action:{action,collection,record,now,deviceId,detail};
const act=text(opts.action,40)||"editar",
  col=text(opts.collection,60)||"gestao",
  rec=isObj(opts.record)?opts.record:{id:opts.record||opts.id||"",
    title:opts.title||""},
  at=stamp(opts.now)||new Date().toISOString(),
  device=text(isObj(opts.deviceId)?opts.deviceId.deviceId:opts.deviceId,60),
  recordId=text(rec.id||opts.id,100);
gestaoAuditSeq=(gestaoAuditSeq+1)%1000000;
return normalizeGestaoRecord({
  id:"audit-"+at.replace(/[^0-9]/g,"")+"-"+col+"-"+recordId+"-"+act+"-"+
    gestaoAuditSeq.toString(36)+shortHash(at+col+recordId+act+gestaoAuditSeq),
  kind:"alteracao",generatedKind:act,
  title:col+": "+(text(rec.title,160)||recordId||act),
  season:rec.season||opts.season||"",escalao:rec.escalao||opts.escalao||"",
  teamName:rec.teamName||"",teamEntityId:rec.teamEntityId||"",
  date:at.slice(0,10),status:act,
  cipa:rec.cipa||"",numero:rec.numero??null,nome:rec.nome||"",
  eventId:col==="events"?recordId:(rec.eventId||""),
  statRef:col+":"+recordId,
  notes:[act,opts.detail||detail||"",device?"aparelho "+device:""]
    .filter(Boolean).join(" · "),
  createdAt:at,updatedAt:at,revision:1});}
export function upsertGestaoRecord(gestao,collection,record,now,deviceId){
if(!GESTAO_COLLECTIONS.includes(collection))throw new Error("Colecção de gestão inválida.");
const book=normalizeGestao(gestao),at=stamp(now)||new Date().toISOString();
const next=normalizeGestaoRecord(record);
if(!next)throw new Error("Registo de gestão inválido.");
const prev=book[collection].find(r=>r.id===next.id);
next.createdAt=prev?.createdAt||next.createdAt||at;next.updatedAt=at;
stampLocalEdit(prev,next,at);
book[collection]=book[collection].filter(r=>r.id!==next.id).concat(next);
delete book.deletedRecords[collection+":"+next.id];
if(collection!=="audit"){
  const action=isObj(deviceId)&&deviceId.action?deviceId.action:
    (prev?"editar":"criar");
  appendGestaoAudit(book,gestaoAuditEntry(action,collection,next,at,
    isObj(deviceId)?deviceId.deviceId:deviceId,
    isObj(deviceId)?deviceId.detail:""));}
return normalizeGestao(book);}
export function removeGestaoRecord(gestao,collection,id,now,deviceId){
if(!GESTAO_COLLECTIONS.includes(collection))throw new Error("Colecção de gestão inválida.");
const book=normalizeGestao(gestao),at=stamp(now)||new Date().toISOString(),
  key=text(id,100);
const prev=book[collection].find(r=>r.id===key);
book[collection]=(book[collection]||[]).filter(r=>r.id!==key);
if(key)book.deletedRecords[collection+":"+key]=at;
if(prev&&collection!=="audit")
  appendGestaoAudit(book,gestaoAuditEntry("apagar",collection,prev,at,deviceId));
return normalizeGestao(book);}
export function gestaoImportRecords(gestao,collection,records,now,deviceId){
if(!GESTAO_COLLECTIONS.includes(collection))throw new Error("Colecção de gestão inválida.");
let book=normalizeGestao(gestao);
const at=stamp(now)||new Date().toISOString();let imported=0;
(Array.isArray(records)?records:[]).forEach(raw=>{
  const rec=normalizeGestaoRecord(raw);if(!rec)return;
  book=upsertGestaoRecord(book,collection,rec,at,
    {deviceId:isObj(deviceId)?deviceId.deviceId:deviceId,action:"importar",
     detail:"importação "+collection});imported++;});
if(imported)appendGestaoAudit(book,gestaoAuditEntry("importar",collection,
  {id:"lote-"+at,title:imported+" registo(s) importado(s)"},at,
  isObj(deviceId)?deviceId.deviceId:deviceId,"total "+imported));
return normalizeGestao(book);}

// Resolver alerta = fechar a origem quando e fechavel (tarefa/documento/
// equipamento/logistica, episodio) e registar resolucao auditada para os
// restantes (teste antigo/carga/faltas), sem apagar historico nem fingir
// que o dado mudou. Resolucao caduca se o alerta voltar com data nova.
export function gestaoAlertKey(a){return [a?.kind||"",a?.escalao||"",
  a?.refId||a?.occurrenceId||"",a?.date||""].join("|");}
export function gestaoResolveAlert(gestao,alert,now,deviceId){
const book=normalizeGestao(gestao),at=stamp(now)||new Date().toISOString();
const today=at.slice(0,10),key=gestaoAlertKey(alert);
book.settings={...(book.settings||{}),
  alertResolutions:{...(book.settings?.alertResolutions||{}),
    [key]:{at,deviceId:text(deviceId,60),title:text(alert?.title,160)}}};
const collection=alert?.collection||({operacao:"operation",
  disponibilidade:"availability",desenvolvimento:"development",
  sessoes:"sessions",arquivo:"conflicts"}[alert?.refTab]||"");
const id=alert?.refId||"";
if(collection==="conflicts"){const c=book.conflicts.find(x=>x.id===id);
  if(c){c.status="resolvido";c.resolvedAt=at;}}
else if(collection&&book[collection]){
  const r=book[collection].find(x=>x.id===id);
  if(r&&collection==="operation"){
    if(r.kind==="equipamento"){r.returnedQty=r.deliveredQty||r.quantity||r.returnedQty;
      r.returnedAt=today;r.status="devolvido";}
    else r.status="fechado";
    r.updatedAt=at;stampLocalEdit(null,r,at);}
  else if(r&&collection==="availability"&&r.status!=="fechado"){
    r.status="fechado";r.end=r.end||today;r.updatedAt=at;stampLocalEdit(null,r,at);}}
appendGestaoAudit(book,gestaoAuditEntry("resolver-alerta",
  collection||"gestao",{id:id||key,title:alert?.title||"Alerta",
  escalao:alert?.escalao||""},at,deviceId,
  "alerta resolvido: "+(alert?.detail||key)));
return normalizeGestao(book);}
// Tamanhos por fragmento Drive (mesma particao de 13-fragmentos) com
// limite visivel: fragmento acima do limite avisa, nao bloqueia sync.
export const GESTAO_FRAGMENT_LIMIT=524288;
export function gestaoFragmentSizes(gestao){
const g=normalizeGestao(gestao);
const parts=/** @type {[string,string[]][]} */ ([["gestao-eventos",["events","deletedEvents"]],
["gestao-sessoes",["sessions","templates"]],
["gestao-disponibilidade",["availability"]],
["gestao-desenvolvimento",["development"]],
["gestao-biblioteca",["library","boards"]],
["gestao-operacao",["operation","communications"]],
["gestao-meta",["audit","deletedRecords","conflicts","settings"]]]);
const enc=new TextEncoder();
return parts.map(([kind,fields])=>{
  const bytes=enc.encode(JSON.stringify({gestao:{version:g.version,
    ...Object.fromEntries(fields.map(f=>[f,g[f]]))}})).length;
  return {kind,fields,bytes,limit:GESTAO_FRAGMENT_LIMIT,
    over:bytes>GESTAO_FRAGMENT_LIMIT,
    pct:Math.round(1000*bytes/GESTAO_FRAGMENT_LIMIT)/10};});}
export function gestaoBackup(gestao,now,deviceId){
return {schema:"handball_muse_gestao_backup",version:GESTAO_VERSION,
  exportedAt:stamp(now)||new Date().toISOString(),
  deviceId:text(deviceId,60),gestao:normalizeGestao(gestao)};}
export function gestaoRestoreBackup(input){
const src=isObj(input)&&input.schema==="handball_muse_gestao_backup"?
  input.gestao:input;
if(!isObj(src)||(!Array.isArray(src.events)&&
  !GESTAO_COLLECTIONS.some(n=>Array.isArray(src[n]))))
  throw new Error("Backup de gestão inválido: sem eventos nem colecções.");
return normalizeGestao(src);}
// Relatorios e helpers derivados vivem em 39b; re-exportados aqui para
// a API publica de 39-gestao ficar exactamente a mesma.
export const {gestaoAvailabilityStatus, gestaoAvailabilityForOccurrence, gestaoSessionLoad, gestaoAthleteLoad, gestaoSessionCopy, gestaoDevelopmentSeries, gestaoComparison, gestaoLibrarySearch, gestaoBestAttempt, gestaoDirection,
gestaoRepeatedAbsences, gestaoPlannedLoad, gestaoIndividualReport, gestaoCommunicationText, gestaoArchiveSeason, gestaoAlerts,
gestaoCoverage, gestaoWeeklyReport, gestaoCsv, gestaoCsvAll, parseGestaoCsvPreview, parseGestaoCsv} =
  createGestaoRelatorios({isObj, clone, text, stamp, dateOnly, keyText, stampOrDate, numOrNull,
    pctOf, seasonOfDate, gestaoAddDays, gestaoWeekMonday, gestaoAthleteKey, normalizeGestao, normalizeGestaoEvent, normalizeGestaoRecord,
    gestaoOccurrences, gestaoWeekSummary, gestaoCounts, gestaoConvocatoriaText, GESTAO_COLLECTIONS, GESTAO_RECORD_STRUCTURED_FIELDS, STRUCTURED_VALUE_FIELDS, appendGestaoAudit, gestaoAuditEntry, stampLocalEdit});
export const HandballGestao=Object.freeze({GESTAO_VERSION,GESTAO_TYPES,
GESTAO_INTENTIONS,GESTAO_PRESENCES,GESTAO_MOTIVO_TIPOS,emptyGestao,normalizeGestaoParticipant,
normalizeGestaoEvent,normalizeGestao,gestaoValidationErrors,upsertGestaoEvent,
removeGestaoEvent,mergeGestao,removeAthleteFromGestao,gestaoCounts,
expandGestaoEvent,gestaoOfficialRef,gestaoOccurrences,gestaoWeekSummary,
gestaoConvocatoriaText,gestaoAthleteKey,gestaoAddDays,gestaoWeekMonday,
GESTAO_COLLECTIONS,GESTAO_RECORD_STRUCTURED_FIELDS,normalizeGestaoRecord,
normalizeGestaoCollections,normalizeGestaoConflicts,upsertGestaoRecord,
removeGestaoRecord,gestaoImportRecords,gestaoAuditEntry,gestaoAlertKey,
gestaoResolveAlert,gestaoFragmentSizes,GESTAO_FRAGMENT_LIMIT,
gestaoBackup,gestaoRestoreBackup,gestaoAlerts,
gestaoCoverage,gestaoWeeklyReport,gestaoCsv,gestaoCsvAll,parseGestaoCsv,
parseGestaoCsvPreview,gestaoAvailabilityStatus,
gestaoAvailabilityForOccurrence,gestaoSessionLoad,gestaoAthleteLoad,gestaoSessionCopy,gestaoDevelopmentSeries,
gestaoComparison,gestaoLibrarySearch,gestaoBestAttempt,gestaoDirection,gestaoCommunicationText,
gestaoIndividualReport,gestaoRepeatedAbsences,gestaoPlannedLoad,
gestaoArchiveSeason});
