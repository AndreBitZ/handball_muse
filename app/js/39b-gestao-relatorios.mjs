// handball_muse dominio gestao: 39b-gestao-relatorios.mjs (extraido de
// 39-gestao.mjs sem mudar comportamento/API; modulo acima de 60 KB).
// Disponibilidade, carga, desenvolvimento, biblioteca, comunicacao,
// relatorios, CSV, alertas e coverage. Fabrica com dependencias do
// nucleo (39) para nao criar ciclo de imports nem exportar helpers
// privados; 39 instancia uma vez e re-exporta tudo.
import { normalizeEscalao } from "./00f-ecra-escalao.mjs?v=v8.136.0";
export function createGestaoRelatorios(deps){
const {isObj, clone, text, stamp, dateOnly, keyText, stampOrDate, numOrNull, pctOf, seasonOfDate, gestaoAddDays, gestaoWeekMonday, gestaoAthleteKey,
normalizeGestao, normalizeGestaoEvent, normalizeGestaoRecord, gestaoOccurrences, gestaoWeekSummary, gestaoCounts, gestaoConvocatoriaText, GESTAO_COLLECTIONS, GESTAO_RECORD_STRUCTURED_FIELDS, STRUCTURED_VALUE_FIELDS, appendGestaoAudit, gestaoAuditEntry, stampLocalEdit}=deps;
const gestaoOf=x=>normalizeGestao(x?.gestao||x);
const escalaoEq=(a,b)=>!b||normalizeEscalao(a,a)===normalizeEscalao(b,b)||
  keyText(a)===keyText(b);
const recordDate=r=>dateOnly(r?.date)||dateOnly(r?.start)||dateOnly(r?.dueDate)||"";
const AVAILABILITY_LABELS={disponivel:"Disponível",limitada:"Limitada",
indisponivel:"Indisponível","em-retorno":"Em retorno",fechado:"Fechado"};
function availabilityStatusOf(r){
const s=keyText(r?.status).replace(/\s+/g,"-");
if(["limitada","limitado"].includes(s))return "limitada";
if(["indisponivel","ausente"].includes(s))return "indisponivel";
if(["em-retorno","retorno"].includes(s))return "em-retorno";
if(["disponivel","disponivel-total"].includes(s))return "disponivel";
if(["fechado","fechada","arquivado"].includes(s))return "fechado";
return "limitada";}
function gestaoAvailabilityStatus(gestao,cipa,escalao,teamEntityId,date){
if(isObj(gestao)&&gestao.cipa&&!gestao.availability&&!gestao.gestao&&
   typeof cipa==="string"&&dateOnly(cipa)){
  const rec=normalizeGestaoRecord(gestao);
  return gestaoAvailabilityStatus({availability:[rec]},rec.cipa,rec.escalao,
    rec.teamEntityId||"",cipa);}
const g=gestaoOf(gestao),when=dateOnly(date)||new Date().toISOString().slice(0,10),
  key=text(cipa,40);
const rows=g.availability.filter(r=>key&&String(r.cipa||"")===key&&
  escalaoEq(r.escalao,escalao)&&
  (!teamEntityId||!r.teamEntityId||r.teamEntityId===teamEntityId)&&!r.archived)
  .map(r=>({record:r,start:dateOnly(r.start)||r.date||"",
    end:dateOnly(r.end)||"",status:availabilityStatusOf(r),
    exactTeam:!!teamEntityId&&r.teamEntityId===teamEntityId}))
  .sort((a,b)=>String(a.start).localeCompare(String(b.start))||
    String(a.record.updatedAt).localeCompare(String(b.record.updatedAt)));
const activeRows=rows.filter(x=>x.status!=="fechado"&&
  (!x.start||x.start<=when)&&(!x.end||when<=x.end));
const priority={indisponivel:4,limitada:3,"em-retorno":2,disponivel:1,fechado:0};
const chosen=activeRows.sort((a,b)=>
  Number(b.exactTeam)-Number(a.exactTeam)||
  priority[b.status]-priority[a.status]||
  String(b.start).localeCompare(String(a.start))||
  String(b.record.updatedAt).localeCompare(String(a.record.updatedAt)))[0]||null;
const status=chosen?chosen.status:"disponivel",r=chosen?.record||null;
return {cipa:key,escalao:normalizeEscalao(escalao,escalao)||text(escalao,60),
  teamEntityId:text(teamEntityId,200),date:when,status,
  label:AVAILABILITY_LABELS[status],active:!!chosen&&status!=="disponivel",
  record:r,recordId:r?.id||"",restriction:r?.restriction||"",
  zone:r?.zone||"",episodeType:r?.episodeType||r?.kind||"",
  start:chosen?.start||"",end:chosen?.end||"",
  returnDate:r?.returnDate||"",
  overdue:!!r?.returnDate&&r.returnDate<when&&status!=="disponivel",
  records:rows.map(x=>x.record)};}
function gestaoAvailabilityForOccurrence(store,occ){
const g=gestaoOf(store),participants=occ?.participants||[];
const rows=participants.map(p=>{
  const st=p.cipa?gestaoAvailabilityStatus(g,p.cipa,occ.escalao,
    occ.teamEntityId,occ.date):
    {status:"disponivel",label:"Disponível",active:false,recordId:"",
     restriction:"",returnDate:"",overdue:false};
  return {cipa:p.cipa||"",numero:p.numero??null,nome:p.nome||"",
    convocada:p.convocada!==false,intencao:p.intencao,presenca:p.presenca,
    status:st.status,label:st.label,active:st.active,recordId:st.recordId,
    restriction:st.restriction,zone:st.zone||"",returnDate:st.returnDate,
    overdue:st.overdue};});
const counted=rows.filter(r=>r.convocada);
const counts={total:counted.length,disponivel:0,limitada:0,indisponivel:0,
  "em-retorno":0,alertas:0};
counted.forEach(r=>{counts[r.status]=(counts[r.status]||0)+1;
  if(r.active)counts.alertas++;});
const warnings=counted.filter(r=>r.active).map(r=>({
  cipa:r.cipa,nome:r.nome,status:r.status,restriction:r.restriction,
  returnDate:r.returnDate,recordId:r.recordId,
  occurrenceId:occ?.occurrenceId||"",refTab:"disponibilidade",refId:r.recordId,
  detail:r.nome+" · "+r.label+(r.restriction?" · "+r.restriction:"")+
    (r.returnDate?" · retorno "+r.returnDate:"")}));
return {occurrenceId:occ?.occurrenceId||"",eventId:occ?.eventId||"",
  date:occ?.date||"",escalao:occ?.escalao||"",
  teamEntityId:occ?.teamEntityId||"",rows,counts,warnings,alerts:warnings};}
function loadPart(part,fallbackDuration,fallbackIntensity){
if(part==null)return null;
if(typeof part==="number")return {durationMin:fallbackDuration||0,
  intensity:fallbackIntensity||0,load:part};
if(!isObj(part))return null;
const durationMin=Math.max(0,Number(part.durationMin??part.duration??
  part.minutes??part.min??part.tempoMin??fallbackDuration)||0);
const intensity=Math.max(0,Math.min(10,Number(part.intensity??
  part.intensidade??part.rpe??part.srpe??fallbackIntensity)||0));
const declared=numOrNull(part.load??part.carga??part.au);
return {durationMin,intensity,
  load:declared!=null?declared:(durationMin&&intensity?durationMin*intensity:null)};}
function blocksOf(session){
const raw=Array.isArray(session?.blocksData)?session.blocksData:
  Array.isArray(session?.blocks)?session.blocks:[];
if(raw.length)return raw;
return String(session?.blocks||"").split("\n").filter(Boolean).map(line=>{
  const p=line.split("|").map(x=>x.trim());
  return {kind:p[0]||"",title:p[1]||"",durationMin:Number(p[2])||0,
    sets:Number(p[3])||0,intensity:Number(p[6])||0,status:p[9]||""};});}
function gestaoSessionLoad(session){
const s=isObj(session)?session:{};
const blocks=blocksOf(s).map(b=>{
  const durationMin=Math.max(0,Number(b?.durationMin??b?.duration??
    b?.minutes??b?.min)||0);
  const intensity=Math.max(0,Math.min(10,Number(b?.intensity??
    b?.intensidade??b?.rpe??s.intensity)||0));
  const sets=Math.max(0,Number(b?.sets??b?.series??b?.séries)||0);
  return {...(isObj(b)?clone(b):{title:text(b,120)}),durationMin,intensity,sets,
    load:durationMin&&intensity?durationMin*intensity:null};});
const blockDuration=blocks.reduce((n,b)=>n+b.durationMin,0);
const blockLoads=blocks.map(b=>b.load).filter(v=>v!=null);
const blockLoad=blockLoads.length?blockLoads.reduce((n,v)=>n+v,0):null;
const baseDuration=Math.max(0,Number(s.durationMin)||0)||blockDuration;
const baseIntensity=Math.max(0,Math.min(10,Number(s.intensity)||0));
const planned=loadPart(s.planned,baseDuration,baseIntensity)||
  {durationMin:baseDuration,intensity:baseIntensity,
   load:blockLoad??(baseDuration&&baseIntensity?baseDuration*baseIntensity:null)};
const actual=loadPart(s.actual,
  s.status==="fechado"||s.status==="realizado"?baseDuration:0,
  s.status==="fechado"||s.status==="realizado"?baseIntensity:0);
const actualLoad=actual?.load??null,plannedLoad=planned.load??null;
return {id:s.id||"",date:recordDate(s),escalao:s.escalao||"",
  durationMin:actual?.durationMin||planned.durationMin||baseDuration,
  plannedDurationMin:planned.durationMin||0,
  actualDurationMin:actual?.durationMin||0,
  intensity:actual?.intensity||planned.intensity||baseIntensity,
  plannedIntensity:planned.intensity||0,actualIntensity:actual?.intensity||0,
  plannedLoad,actualLoad,load:actualLoad??plannedLoad,
  planned:plannedLoad,actual:actualLoad,
  plannedMin:planned.durationMin||0,actualMin:actual?.durationMin||0,
  blockLoad,blocks,blockCount:blocks.length,
  completionPct:plannedLoad&&actualLoad!=null?pctOf(actualLoad,plannedLoad):null,
  deviation:plannedLoad!=null&&actualLoad!=null?actualLoad-plannedLoad:null,
  deviationPct:plannedLoad&&actualLoad!=null?
    Math.round(1000*(actualLoad-plannedLoad)/plannedLoad)/10:null};}
function attemptValue(r){
if(numOrNull(r?.value)!=null)return Number(r.value);
const attempts=Array.isArray(r?.attemptsData)?r.attemptsData:[];
const values=attempts.map(a=>numOrNull(isObj(a)?(a.value??a.valor??a.result):a))
  .filter(v=>v!=null);
return values.length?Math.max(...values):null;}
const titleMatch=(r,title)=>!title||keyText(r.title)===keyText(title)||
  keyText(r.indicator)===keyText(title)||
  keyText(r.title).includes(keyText(title))||
  keyText(r.indicator).includes(keyText(title));
function gestaoDevelopmentSeries(records,cipa,title,indicator){
let escalaoFilter="";
if(records&&!Array.isArray(records)&&(records.gestao||records.development)&&
   indicator!==undefined){
  escalaoFilter=cipa;const athlete=title;
  records=records.gestao?.development||records.development||[];
  title=indicator;cipa=athlete;}
const rows=(Array.isArray(records)?records:records?.development||[])
  .map(r=>normalizeGestaoRecord(r)).filter(Boolean)
  .filter(r=>(!escalaoFilter||escalaoEq(r.escalao,escalaoFilter))&&
    (!cipa||String(r.cipa||"")===String(cipa)||
     keyText(r.nome)===keyText(cipa))&&titleMatch(r,title))
  .map(r=>({id:r.id,date:recordDate(r),value:attemptValue(r),unit:r.unit||"",
    title:r.title,indicator:r.indicator||"",kind:r.kind,escalao:r.escalao,
    teamEntityId:r.teamEntityId||"",position:r.position||"",
    scaleMin:r.scaleMin??null,scaleMax:r.scaleMax??null,
    attemptsData:r.attemptsData??null,protocol:r.protocol||"",
    record:r}))
  .filter(r=>r.value!=null)
  .sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
const values=rows.map(r=>r.value),first=rows[0]||null,last=rows.at(-1)||null;
const delta=first&&last&&rows.length>1?last.value-first.value:null;
return {cipa:text(cipa,40),title:text(title,160)||last?.title||"",
  unit:last?.unit||"",rows,points:rows,series:rows,n:rows.length,first,last,
  min:values.length?Math.min(...values):null,
  max:values.length?Math.max(...values):null,
  mean:values.length?values.reduce((a,b)=>a+b,0)/values.length:null,
  delta,deltaPct:delta!=null&&first.value?
    Math.round(1000*delta/Math.abs(first.value))/10:null,
  trend:delta==null||delta===0?"estável":delta>0?"subida":"descida"};}
function positionMatch(r,position){
if(!position)return true;
const wanted=keyText(position);
const values=[r.position,r.positions].flatMap(v=>
  Array.isArray(v)?v:String(v||"").split(/[,/;|]/)).map(keyText).filter(Boolean);
return values.some(v=>v===wanted||v.includes(wanted)||wanted.includes(v));}
function gestaoComparison(records,options={},indicator,athlete){
if(typeof options==="string"){
  const escalaoArg=options;
  records=records?.gestao?.development||records?.development||records;
  options={escalao:escalaoArg,title:indicator||"",athlete:athlete||""};}
const {escalao="",position="",title=""}=options||{};
const source=Array.isArray(records)?records:
  records?.gestao?.development||records?.development||[];
const latest=new Map();
source.map(r=>normalizeGestaoRecord(r)).filter(Boolean)
  .filter(r=>escalaoEq(r.escalao,escalao)&&positionMatch(r,position)&&
    titleMatch(r,title)&&attemptValue(r)!=null)
  .forEach(r=>{const k=r.cipa||keyText(r.nome)||r.id,prev=latest.get(k);
    if(!prev||recordDate(r)>=recordDate(prev))latest.set(k,r);});
const base=[...latest.values()].map(r=>({id:r.id,cipa:r.cipa||"",
  numero:r.numero,nome:r.nome||"",escalao:r.escalao,
  position:Array.isArray(r.position)?r.position.join(", "):(r.position||r.positions||""),
  title:r.title,date:recordDate(r),value:attemptValue(r),unit:r.unit||"",
  record:r})).sort((a,b)=>b.value-a.value||a.nome.localeCompare(b.nome,"pt"));
const values=base.map(r=>r.value),n=values.length;
const mean=n?values.reduce((a,b)=>a+b,0)/n:null;
const sorted=[...values].sort((a,b)=>a-b);
const median=n?(n%2?sorted[(n-1)/2]:(sorted[n/2-1]+sorted[n/2])/2):null;
const sd=n&&mean!=null?Math.sqrt(values.reduce((s,v)=>s+(v-mean)**2,0)/n):null;
const rows=base.map((r,i)=>({...r,rank:i+1,
  percentile:n>1?Math.round(1000*(n-1-i)/(n-1))/10:100,
  deltaMean:mean==null?null:r.value-mean,
  zScore:sd?Math.round(100*(r.value-mean)/sd)/100:null}));
return {escalao:normalizeEscalao(escalao,escalao)||text(escalao,60),
  position:text(position,120),title:text(title,160),
  unit:rows[0]?.unit||"",n,mean,median,sd,
  min:n?Math.min(...values):null,max:n?Math.max(...values):null,rows};}
function gestaoLibrarySearch(records,query,filters={}){
const source=Array.isArray(records)?records:
  records?.gestao?.library||records?.library||[];
const tokens=keyText(query||filters.q||"").split(/\s+/).filter(Boolean);
return source.map(r=>normalizeGestaoRecord(r)).filter(Boolean)
  .filter(r=>{
    if(filters.archived===true&&!r.archived)return false;
    if(filters.archived!==true&&!filters.includeArchived&&r.archived)return false;
    if(filters.escalao&&!escalaoEq(r.escalao,filters.escalao))return false;
    if(filters.category&&keyText(r.category)!==keyText(filters.category))return false;
    if(filters.kind&&keyText(r.kind)!==keyText(filters.kind))return false;
    if(filters.teamEntityId&&r.teamEntityId!==filters.teamEntityId)return false;
    if(filters.favourite&&!r.favourite)return false;
    if(filters.position&&!positionMatch(r,filters.position))return false;
    if(filters.tag&&!(r.tags||[]).some(t=>keyText(t)===keyText(filters.tag)))return false;
    return true;})
  .map(r=>{
    const fields={title:keyText(r.title),category:keyText(r.category),
      objective:keyText(r.objective),tags:keyText((r.tags||[]).join(" ")),
      positions:keyText([r.position,r.positions].flat().join(" ")),
      description:keyText(r.description),notes:keyText(r.notes),
      material:keyText(r.material),space:keyText(r.space),
      attachTo:keyText(r.attachTo),kind:keyText(r.kind)};
    const haystack=Object.values(fields).join(" ");
    if(tokens.some(t=>!haystack.includes(t)))return null;
    let score=r.favourite?5:0;
    tokens.forEach(t=>{if(fields.title.includes(t))score+=10;
      if(fields.tags.includes(t)||fields.category.includes(t))score+=6;
      if(fields.objective.includes(t)||fields.positions.includes(t))score+=4;
      if(fields.description.includes(t)||fields.notes.includes(t))score+=2;});
    return {...r,score,searchScore:score};})
  .filter(Boolean)
  .sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title,"pt"));}
function gestaoRepeatedAbsences(store,escalao,today,options={}){
const end=dateOnly(today)||new Date().toISOString().slice(0,10);
const days=Math.max(7,Math.min(90,Number(options.days)||28));
const from=gestaoAddDays(end,-(days-1));
const threshold=Math.max(2,Number(options.threshold)||2);
const occ=gestaoOccurrences(store,from,end,{includeFap:true})
  .filter(o=>escalaoEq(o.escalao,escalao)&&o.status!=="cancelado");
const byAthlete=new Map();
occ.forEach(o=>(o.participants||[]).filter(p=>p.convocada!==false).forEach(p=>{
  const k=p.cipa||gestaoAthleteKey(p);
  if(!byAthlete.has(k))byAthlete.set(k,{cipa:p.cipa||"",numero:p.numero??null,
    nome:p.nome||"",escalao:o.escalao,teamEntityId:o.teamEntityId||"",
    convocadas:0,total:0,faltas:0,absences:0,presentes:0,dispensadas:0,
    dates:[],occurrenceIds:[],sequence:[]});
  const row=byAthlete.get(k);row.convocadas++;row.total++;
  row.sequence.push(p.presenca);
  if(p.presenca==="ausente"){row.faltas++;row.absences++;
    row.dates.push(o.date);row.occurrenceIds.push(o.occurrenceId);}
  if(p.presenca==="presente"||p.presenca==="atrasada")row.presentes++;
  if(p.presenca==="dispensada")row.dispensadas++;}));
return [...byAthlete.values()].filter(r=>r.faltas>=threshold).map(r=>{
  let streak=0;for(let i=r.sequence.length-1;i>=0;i--){
    if(r.sequence[i]==="ausente")streak++;else break;}
  const {sequence,...rest}=r;
  return {...rest,ausentes:r.faltas,ausencias:r.faltas,
    occurrence:r.occurrenceIds.at(-1)||"",pct:pctOf(r.faltas,r.convocadas),
    lastDate:r.dates.at(-1)||"",lastOccurrenceId:r.occurrenceIds.at(-1)||"",
    consecutive:streak,streak,from,to:end,days};})
  .sort((a,b)=>b.faltas-a.faltas||b.pct-a.pct||
    a.nome.localeCompare(b.nome,"pt"));}
function gestaoPlannedLoad(store,escalao,from,to){
const g=gestaoOf(store),start=dateOnly(from),
  end=dateOnly(to)||(start?gestaoAddDays(start,6):"");
if(!start)return {escalao:escalao||"",from:"",to:"",rows:[],sessions:0,
  plannedLoad:0,actualLoad:0,totalLoad:0,plannedDurationMin:0,
  actualDurationMin:0,durationMin:0,knownLoadSessions:0,byDate:{},byWeek:{}};
const sessions=g.sessions.filter(r=>!r.archived&&escalaoEq(r.escalao,escalao)&&
  recordDate(r)>=start&&recordDate(r)<=end&&r.kind!=="microciclo");
const rows=sessions.map(r=>{const load=gestaoSessionLoad(r);
  return {id:r.id,date:recordDate(r),title:r.title,escalao:r.escalao,
    teamEntityId:r.teamEntityId||"",eventId:r.eventId||"",
    trainingId:r.trainingId||"",status:r.status,...load};})
  .sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title,"pt"));
const sum=(field)=>rows.reduce((n,r)=>n+(r[field]||0),0);
const byDate={},byWeek={};
rows.forEach(r=>{
  byDate[r.date]=(byDate[r.date]||0)+(r.plannedLoad||0);
  const monday=gestaoWeekMonday(r.date);
  byWeek[monday]=(byWeek[monday]||0)+(r.plannedLoad||0);});
const plannedLoad=sum("plannedLoad"),actualLoad=sum("actualLoad");
return {escalao:normalizeEscalao(escalao,escalao)||text(escalao,60),
  from:start,to:end,rows,sessions:rows.length,
  knownLoadSessions:rows.filter(r=>r.plannedLoad!=null).length,
  plannedLoad,actualLoad,totalLoad:plannedLoad,load:plannedLoad,
  minutes:sum("plannedDurationMin"),events:rows.length,
  plannedDurationMin:sum("plannedDurationMin"),
  actualDurationMin:sum("actualDurationMin"),
  durationMin:sum("plannedDurationMin"),
  completionPct:plannedLoad?pctOf(actualLoad,plannedLoad):null,
  byDate,byWeek};}
function athleteNameFromGestao(g,cipa,escalao){
for(const e of g.events)for(const p of e.participants||[])
  if(String(p.cipa||"")===String(cipa)&&escalaoEq(e.escalao,escalao))return p;
for(const name of GESTAO_COLLECTIONS)for(const r of g[name])
  if(String(r.cipa||"")===String(cipa)&&r.nome&&escalaoEq(r.escalao,escalao))
    return {cipa,nome:r.nome,numero:r.numero??null};
return {cipa,nome:"",numero:null};}
function gestaoIndividualReport(store,cipa,escalao,today){
const g=gestaoOf(store),when=dateOnly(today)||new Date().toISOString().slice(0,10);
if(cipa&&!athleteNameFromGestao(g,cipa,escalao).nome){
  const wanted=keyText(cipa);
  outer:for(const e of g.events)for(const p of e.participants||[])
    if(escalaoEq(e.escalao,escalao)&&(keyText(p.nome)===wanted||
       gestaoAthleteKey(p)===cipa)){cipa=p.cipa||cipa;break outer;}}
const athlete=athleteNameFromGestao(g,cipa,escalao);
const from=gestaoAddDays(when,-90),to=gestaoAddDays(when,30);
const occ=gestaoOccurrences(store,from,to,{includeFap:true})
  .filter(o=>escalaoEq(o.escalao,escalao)&&o.status!=="cancelado");
const mine=occ.map(o=>({occ:o,p:(o.participants||[])
  .find(p=>String(p.cipa||"")===String(cipa)&&p.convocada!==false)}))
  .filter(x=>x.p);
const past=mine.filter(x=>x.occ.date<=when);
const count=(field,key)=>past.filter(x=>x.p[field]===key).length;
const presencas={convocadas:past.length,presente:count("presenca","presente"),
  atrasada:count("presenca","atrasada"),ausente:count("presenca","ausente"),
  dispensada:count("presenca","dispensada"),
  porRegistar:count("presenca","por-registar")};
presencas.presentes=presencas.presente+presencas.atrasada;
presencas.pct=pctOf(presencas.presentes,presencas.convocadas);
presencas.faltasPct=pctOf(presencas.ausente,presencas.convocadas);
const intencoes={confirmou:count("intencao","confirmou"),
  naoVem:count("intencao","nao-vem"),
  naoRespondeu:count("intencao","nao-respondeu")};
const disponibilidade=gestaoAvailabilityStatus(g,cipa,escalao,
  mine.at(-1)?.occ.teamEntityId||"",when);
const development=g.development.filter(r=>String(r.cipa||"")===String(cipa)&&
  escalaoEq(r.escalao,escalao)&&!r.archived)
  .sort((a,b)=>recordDate(b).localeCompare(recordDate(a)));
const latestByTitle=new Map();
development.forEach(r=>{const k=keyText(r.indicator||r.title);
  if(!latestByTitle.has(k))latestByTitle.set(k,r);});
const operation=g.operation.filter(r=>String(r.cipa||"")===String(cipa)&&
  escalaoEq(r.escalao,escalao)&&!r.archived&&
  !["fechado","devolvido"].includes(r.status));
const repeated=gestaoRepeatedAbsences(store,escalao,when)
  .find(r=>String(r.cipa)===String(cipa))||null;
const next=mine.find(x=>x.occ.date>=when)?.occ||null;
const lines=[`RELATÓRIO INDIVIDUAL — ${athlete.numero??"—"} ${athlete.nome||"Atleta"} · ${escalao}`,
  `Presenças (90 dias): ${presencas.presentes}/${presencas.convocadas}`+
    (presencas.pct==null?"":` (${presencas.pct}%)`)+
    ` · ausente ${presencas.ausente}/${presencas.convocadas}`+
    (presencas.faltasPct==null?"":` (${presencas.faltasPct}%)`)+
    ` · dispensada ${presencas.dispensada}/${presencas.convocadas}`,
  `Intenções: confirmou ${intencoes.confirmou}/${presencas.convocadas} · não vem ${intencoes.naoVem}/${presencas.convocadas} · não respondeu ${intencoes.naoRespondeu}/${presencas.convocadas}`,
  `Disponibilidade: ${disponibilidade.label}`+
    (disponibilidade.restriction?" · "+disponibilidade.restriction:"")+
    (disponibilidade.returnDate?" · retorno "+disponibilidade.returnDate:"")];
if(repeated)lines.push(`Faltas repetidas (28 dias): ${repeated.faltas}/${repeated.convocadas} (${repeated.pct}%) · ${repeated.dates.join(", ")}`);
if(latestByTitle.size)lines.push("Desenvolvimento: "+[...latestByTitle.values()]
  .map(r=>`${r.title} ${attemptValue(r)??"—"}${r.unit?" "+r.unit:""} (${recordDate(r)||"sem data"})`).join("; "));
if(operation.length)lines.push("Operação pendente: "+operation
  .map(r=>r.title+(r.dueDate?" · "+r.dueDate:"")).join("; "));
if(next)lines.push(`Próximo: ${next.date}${next.startTime?" "+next.startTime:""} · ${next.title}`);
return {cipa:text(cipa,40),nome:athlete.nome,numero:athlete.numero,
  escalao:normalizeEscalao(escalao,escalao)||text(escalao,60),today:when,
  presencas,intencoes,disponibilidade,availability:disponibilidade,
  desenvolvimento:[...latestByTitle.values()],development,
  operacao:operation,operation,faltasRepetidas:repeated,
  repeatedAbsences:repeated,next,proximo:next,
  eventos:past.map(x=>({occurrenceId:x.occ.occurrenceId,date:x.occ.date,
    title:x.occ.title,presenca:x.p.presenca,intencao:x.p.intencao})),
  text:lines.join("\n")};}
function resolveOccurrence(store,opts={}){
if(opts.occurrence)return opts.occurrence;
const today=dateOnly(opts.today||opts.date)||new Date().toISOString().slice(0,10);
const from=dateOnly(opts.from)||gestaoAddDays(today,-370);
const to=dateOnly(opts.to)||gestaoAddDays(today,370);
const rows=gestaoOccurrences(store,from,to,{includeFap:true,includeArchived:true});
if(opts.occurrenceId)return rows.find(o=>o.occurrenceId===opts.occurrenceId)||null;
if(opts.eventId)return rows.filter(o=>o.eventId===opts.eventId)
  .sort((a,b)=>Math.abs(Date.parse(a.date)-Date.parse(today))-
    Math.abs(Date.parse(b.date)-Date.parse(today)))[0]||null;
if(opts.date)return rows.find(o=>o.date===opts.date&&
  escalaoEq(o.escalao,opts.escalao))||null;
return rows.find(o=>o.date>=today&&escalaoEq(o.escalao,opts.escalao))||rows[0]||null;}
const occLine=o=>`${o.date}${o.startTime?" · "+o.startTime:""}${o.endTime?"–"+o.endTime:""} · ${o.title}`+
  (o.location?" · "+o.location:"")+(o.arrivalTime?" · chegada "+o.arrivalTime:"")+
  (o.status==="cancelado"?" · CANCELADO":"");
function gestaoCommunicationText(store,kind,opts={},todayArg){
if(typeof opts==="string")opts={escalao:opts,today:todayArg};
const type=(text(kind,60)||"resumo")==="alteracao"?"alteracao-horario":
  text(kind,60)||"resumo";
const today=dateOnly(opts.today||opts.date)||new Date().toISOString().slice(0,10);
const escalao=opts.escalao||"";
if(type==="plano-semanal"){
  const monday=gestaoWeekMonday(today),sunday=gestaoAddDays(monday,6);
  const rows=gestaoOccurrences(store,monday,sunday,{includeFap:true})
    .filter(o=>escalaoEq(o.escalao,escalao));
  const groups=escalao?[escalao]:[...new Set(rows.map(o=>o.escalao))];
  const lines=[`PLANO SEMANAL — ${monday} a ${sunday}`];
  if(!groups.length)lines.push("Sem eventos nesta semana.");
  groups.forEach(esc=>{const mine=rows.filter(o=>o.escalao===esc);
    lines.push("",esc.toUpperCase());
    if(!mine.length)lines.push("Sem eventos.");
    mine.forEach(o=>{const c=o.counts||gestaoCounts(o.participants);
      lines.push("- "+occLine(o)+
        (c.convocadas?` · confirmaram ${c.intencao.confirmou}/${c.convocadas} · não responderam ${c.intencao["nao-respondeu"]}/${c.convocadas}`:""));});});
  if(opts.note)lines.push("",opts.note);
  return lines.join("\n");}
const occ=resolveOccurrence(store,{...opts,today,escalao});
if(type==="convocatoria")
  return occ?gestaoConvocatoriaText(occ):"CONVOCATÓRIA\nSem evento seleccionado.";
if(type==="alteracao-horario"){
  if(!occ)return "ALTERAÇÃO DE HORÁRIO\nSem evento seleccionado.";
  const prev=opts.previous||opts.before||{};
  const changes=opts.changes||{};
  const lines=[`ALTERAÇÃO DE HORÁRIO — ${occ.teamEntityName||occ.teamName} · ${occ.escalao}`,
    occ.title];
  const field=(label,before,after)=>{if(before||after)
    lines.push(`${label}: ${before||"—"} → ${after||"—"}`);};
  field("Data",prev.date||changes.dateFrom,changes.date||occ.date);
  field("Hora",prev.startTime||changes.startTimeFrom,
    changes.startTime||occ.startTime);
  field("Fim",prev.endTime,changes.endTime||occ.endTime);
  field("Chegada",prev.arrivalTime,changes.arrivalTime||occ.arrivalTime);
  field("Local",prev.location,changes.location||occ.location);
  field("Transporte",prev.transport,changes.transport||occ.transport);
  if(occ.status==="cancelado"||changes.status==="cancelado")
    lines.push("Estado: CANCELADO");
  if(opts.note||occ.notes)lines.push("Notas: "+(opts.note||occ.notes));
  return lines.join("\n");}
if(type==="pacote-jogo"){
  if(!occ)return "PACOTE DE JOGO\nSem jogo seleccionado.";
  const g=gestaoOf(store);
  const linked=[...g.library,...g.boards,...g.operation,...g.communications]
    .filter(r=>!r.archived&&(r.eventId===occ.eventId||
      r.eventId===occ.occurrenceId||r.attachTo===occ.occurrenceId||
      r.attachTo===occ.eventId));
  const lines=[`PACOTE DE JOGO — ${occ.teamEntityName||occ.teamName} · ${occ.escalao}`,
    occLine(occ)];
  if(occ.transport)lines.push("Transporte: "+occ.transport);
  if(occ.notes)lines.push("Notas: "+occ.notes);
  const avail=gestaoAvailabilityForOccurrence(store,occ);
  if(avail.warnings.length)lines.push("","Disponibilidade:",
    ...avail.warnings.map(w=>"- "+w.detail));
  lines.push("",gestaoConvocatoriaText(occ));
  const items=[...(occ.packageItems||[]),
    ...linked.flatMap(r=>Array.isArray(r.packageItems)?r.packageItems:[])];
  const checklist=[...(occ.checklistItems||[]),
    ...linked.flatMap(r=>Array.isArray(r.checklistItems)?r.checklistItems:[])];
  if(items.length){lines.push("","Pacote:");
    items.forEach(item=>lines.push("- "+(isObj(item)?
      [item.title||item.name||item.label,item.url||item.note].filter(Boolean).join(" — "):
      String(item))));}
  if(checklist.length){lines.push("","Checklist:");
    checklist.forEach(item=>lines.push("- "+(isObj(item)?
      `${item.done||item.checked?"[x]":"[ ]"} ${item.title||item.label||item.name||""}`:
      "[ ] "+String(item))));}
  if(linked.length){lines.push("","Ligações:");
    linked.forEach(r=>lines.push(`- ${r.title}${r.url?" — "+r.url:""}${r.videoUrl?" — "+r.videoUrl:""}`));}
  if(opts.note)lines.push("",opts.note);
  return lines.join("\n");}
if(type==="resumo"&&occ&&opts.occurrenceId)
  return [`RESUMO — ${occ.teamEntityName||occ.teamName} · ${occ.escalao}`,
    occLine(occ),gestaoConvocatoriaText(occ)].join("\n");
const target=escalao||occ?.escalao||"Sénior Feminino";
return gestaoWeeklyReport(store,target,today);}
function gestaoArchiveSeason(gestao,season,now,deviceId){
const book=gestaoOf(gestao);
const target=text(season,20).replace("/","-")||
  seasonOfDate(new Date().toISOString().slice(0,10));
const at=stamp(now)||new Date().toISOString();
let events=0,records=0;
book.events=book.events.map(e=>{
  if(e.archived||(e.season||seasonOfDate(e.date))!==target)return e;
  events++;const next={...clone(e),archived:true,updatedAt:at};
  stampLocalEdit(e,next,at);return normalizeGestaoEvent(next);});
GESTAO_COLLECTIONS.forEach(name=>{
  if(name==="audit")return;
  book[name]=book[name].map(r=>{
    const rSeason=r.season||seasonOfDate(recordDate(r));
    if(r.archived||rSeason!==target)return r;
    records++;const next={...clone(r),archived:true,updatedAt:at};
    stampLocalEdit(r,next,at);return normalizeGestaoRecord(next);});});
appendGestaoAudit(book,gestaoAuditEntry("arquivar","gestao",
  {id:"epoca-"+target,title:"Arquivar época "+target,season:target},at,deviceId,
  `eventos ${events} · registos ${records}`));
return normalizeGestao(book);}
function gestaoAlerts(store,today){
const when=dateOnly(today)||new Date().toISOString().slice(0,10);
const g=gestaoOf(store),alerts=[];
const COLLECTION_BY_TAB={disponibilidade:"availability",operacao:"operation",
  desenvolvimento:"development",sessoes:"sessions",biblioteca:"library",
  comunicacao:"communications",quadro:"boards",arquivo:"conflicts"};
const add=(alert)=>alerts.push({ref:alert.refTab,
  collection:COLLECTION_BY_TAB[alert.refTab]||"",
  date:"",cipa:"",nome:"",occurrenceId:"",refId:"",...alert,
  tab:alert.refTab,recordId:alert.refId||"",record:alert.refId||"",
  occurrence:alert.occurrenceId||""});
["Sénior Feminino","Sub18 Feminino"].forEach(escalao=>{
  const monday=gestaoWeekMonday(when),sunday=gestaoAddDays(monday,6);
  gestaoOccurrences(store,monday,sunday,{includeFap:true})
    .filter(o=>escalaoEq(o.escalao,escalao)&&o.status!=="cancelado")
    .forEach(o=>{const c=o.counts||gestaoCounts(o.participants);
      const n=c.intencao["nao-respondeu"]||0;
      if(n)add({escalao,kind:"nao-respondidas",title:"Não responderam",
        detail:`${o.date} · ${o.title} · ${n}/${c.convocadas} convocadas (${pctOf(n,c.convocadas)}%)`,
        refTab:"agenda",refId:o.eventId||o.occurrenceId,
        occurrenceId:o.occurrenceId,date:o.date,
        numerator:n,denominator:c.convocadas,pct:pctOf(n,c.convocadas)});});
  gestaoRepeatedAbsences(store,escalao,when).forEach(r=>{
    add({escalao,kind:"faltas-repetidas",title:"Faltas repetidas",
      detail:`${r.nome} · ${r.faltas}/${r.convocadas} convocadas (${r.pct}%) em 28 dias · ${r.dates.join(", ")}`,
      refTab:"agenda",refId:r.cipa||r.lastOccurrenceId,
      occurrenceId:r.lastOccurrenceId,date:r.lastDate,cipa:r.cipa,nome:r.nome,
      numerator:r.faltas,denominator:r.convocadas,pct:r.pct});});});
g.availability.filter(r=>!r.archived&&availabilityStatusOf(r)!=="fechado")
  .forEach(r=>{
  if(r.returnDate&&r.returnDate<when)add({escalao:r.escalao,kind:"retorno",
    title:"Retorno vencido",detail:r.nome+" · previsto "+r.returnDate,
    refTab:"disponibilidade",refId:r.id,date:r.returnDate,
    cipa:r.cipa,nome:r.nome});
  if(availabilityStatusOf(r)==="limitada"&&!r.returnDate)
    add({escalao:r.escalao,kind:"limitacao",title:"Limitação sem data",
      detail:r.nome+" · "+(r.restriction||"restrição por definir"),
      refTab:"disponibilidade",refId:r.id,date:recordDate(r),
      cipa:r.cipa,nome:r.nome});});
g.operation.filter(r=>!r.archived&&r.status!=="fechado"&&r.status!=="devolvido")
  .forEach(r=>{const due=r.dueDate||r.date;
  if(due&&due<when)add({escalao:r.escalao,kind:"operacao",title:"Prazo vencido",
    detail:r.title+" · "+due,refTab:"operacao",refId:r.id,date:due,
    cipa:r.cipa,nome:r.nome});
  else if(due&&due<=gestaoAddDays(when,30))
    add({escalao:r.escalao,kind:"operacao",title:"Prazo próximo",
      detail:r.title+" · "+due,refTab:"operacao",refId:r.id,date:due,
      cipa:r.cipa,nome:r.nome});});
["Sénior Feminino","Sub18 Feminino"].forEach(escalao=>{
  const latest=new Map();
  g.development.filter(r=>!r.archived&&r.kind==="teste"&&
    escalaoEq(r.escalao,escalao)&&recordDate(r)).forEach(r=>{
    const k=(r.cipa||keyText(r.nome))+"|"+keyText(r.indicator||r.title);
    const prev=latest.get(k);
    if(!prev||recordDate(r)>=recordDate(prev))latest.set(k,r);});
  const rows=[...latest.values()];
  const old=rows.filter(r=>recordDate(r)<gestaoAddDays(when,-90));
  const pct=pctOf(old.length,rows.length);
  old.forEach(r=>{const days=Math.round(
      (Date.parse(when)-Date.parse(recordDate(r)))/86400000);
    add({escalao,kind:"teste",title:"Teste antigo",
      detail:`${r.nome} · ${r.title} · ${recordDate(r)} · ${days} dias · ${old.length}/${rows.length} testes actuais antigos (${pct}%)`,
      refTab:"desenvolvimento",refId:r.id,date:recordDate(r),
      cipa:r.cipa,nome:r.nome,numerator:old.length,
      denominator:rows.length,pct,days});});});
g.conflicts.filter(c=>c.status!=="resolvido").forEach(c=>{
  add({escalao:c.escalao||"",kind:"conflito",title:"Conflito de sincronização",
    detail:`${c.collection} · ${c.title||c.recordId} · campo ${c.field}`,
    refTab:"arquivo",refId:c.id,occurrenceId:"",
    date:(c.detectedAt||"").slice(0,10)});});
return alerts.sort((a,b)=>String(a.date||"9999").localeCompare(String(b.date||"9999"))||
  a.escalao.localeCompare(b.escalao,"pt")||a.title.localeCompare(b.title,"pt"));}
function gestaoCoverage(store,escalao,today){
const monday=gestaoWeekMonday(today),sunday=gestaoAddDays(monday,6);
const occ=gestaoOccurrences(store,monday,sunday)
  .filter(o=>escalaoEq(o.escalao,escalao)&&o.status!=="cancelado");
const g=normalizeGestao(store?.gestao);
const sessions=g.sessions.filter(r=>!r.archived&&escalaoEq(r.escalao,escalao)&&r.date>=monday&&r.date<=sunday);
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
function gestaoWeeklyReport(store,escalao,today){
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
const CSV_COLUMNS=[...new Set(["collection","id","kind","title","season","escalao","teamName",
"teamEntityId","date","dueDate","returnDate","status","cipa","numero","nome",
"objective","phase","durationMin","intensity","blocks","notes","restriction",
"zone","indicator","value","unit","protocol","attempts","category","positions",
"athletes","space","material","description","url","tags","favourite","archived",
"attachTo","frames","responsible","quantity","size","message","channel","sentAt",
"group","review",...GESTAO_RECORD_STRUCTURED_FIELDS,
"type","startTime","endTime","arrivalTime","location","transport","fapRef",
"participants","recurrence","exceptions","createdAt","updatedAt"])];
const csvCell=v=>'"'+String(v==null?"":(typeof v==="object"?JSON.stringify(v):v))
  .replace(/"/g,'""')+'"';
function gestaoCsv(records){
return [CSV_COLUMNS.join(";"),...(records||[]).map(r=>
  CSV_COLUMNS.map(c=>csvCell(r?.[c])).join(";"))].join("\n");}
function gestaoCsvAll(gestao){
const g=gestaoOf(gestao),rows=[];
g.events.forEach(e=>rows.push({collection:"events",...e,kind:e.type}));
GESTAO_COLLECTIONS.forEach(name=>g[name].forEach(r=>
  rows.push({collection:name,...r})));
g.conflicts.forEach(c=>rows.push({collection:"conflicts",id:c.id,
  kind:"conflito",title:c.title,season:c.season,escalao:c.escalao,
  status:c.status,eventId:c.eventId,parentUpdatedAt:c.parentUpdatedAt,
  notes:c.collection+" · "+c.recordId+" · "+c.field,
  links:{localValue:c.localValue,remoteValue:c.remoteValue,
    chosenValue:c.chosenValue}}));
return gestaoCsv(rows);}
function parseCsvRows(textValue){
const src=String(textValue||"").replace(/^\uFEFF/,"");
const firstLine=src.split(/\r?\n/,1)[0]||"";
const delimiter=(firstLine.match(/;/g)||[]).length>=
  (firstLine.match(/,/g)||[]).length?";":",";
const rows=[];let row=[],cell="",quoted=false,line=1,rowLine=1;
for(let i=0;i<src.length;i++){const ch=src[i],next=src[i+1];
  if(quoted){if(ch==='"'&&next==='"'){cell+='"';i++;}
    else if(ch==='"')quoted=false;
    else{if(ch==="\n")line++;cell+=ch;}continue;}
  if(ch==='"'&&cell==="")quoted=true;
  else if(ch===delimiter){row.push(cell);cell="";}
  else if(ch==="\n"||ch==="\r"){if(ch==="\r"&&next==="\n")i++;
    row.push(cell);cell="";
    if(row.some(v=>String(v).trim()!==""))rows.push({line:rowLine,cells:row});
    row=[];line++;rowLine=line;}
  else cell+=ch;}
row.push(cell);
if(row.some(v=>String(v).trim()!==""))rows.push({line:rowLine,cells:row});
return {rows,delimiter,unterminated:quoted};}
const csvError=(line,field,message)=>({line,field,message,
  toString(){return "Linha "+line+": "+message;}});
function parseGestaoCsvPreview(textValue,collection){
const errors=[],warnings=[],rows=[];
const parsed=parseCsvRows(textValue);
if(parsed.unterminated)errors.push(csvError(parsed.rows.length+1,"","Aspas por fechar no CSV."));
if(!parsed.rows.length)return {rows,errors:[csvError(1,"","CSV vazio.")],warnings,valid:false,validCount:0,invalidCount:0,
  total:0,collection:collection||"",headers:[]};
const headers=parsed.rows[0].cells.map(h=>text(h,80));
const known=new Set([...CSV_COLUMNS,"collection"]);
headers.forEach(h=>{if(h&&!known.has(h))warnings.push({line:1,field:h,
  message:"Coluna desconhecida ignorada: "+h});});
if(!headers.includes("title")&&!headers.includes("nome"))
  errors.push(csvError(1,"title","Cabeçalho sem title nem nome."));
const seenIds=new Set();let invalidCount=0;
parsed.rows.slice(1).forEach(({line,cells})=>{
  const raw={},rowErrors=[];
  headers.forEach((h,j)=>{if(h)raw[h]=cells[j]??"";});
  const rowCollection=text(raw.collection,60)||collection||"";
  if(collection&&rowCollection&&rowCollection!==collection)
    rowErrors.push(csvError(line,"collection","Colecção "+rowCollection+" diferente de "+collection+"."));
  if(rowCollection&&rowCollection!=="events"&&rowCollection!=="conflicts"&&
     !GESTAO_COLLECTIONS.includes(rowCollection))
    rowErrors.push(csvError(line,"collection","Colecção inválida: "+rowCollection+"."));
  if(!text(raw.title,200)&&!text(raw.nome,100))
    rowErrors.push(csvError(line,"title","Título em falta."));
  ["date","dueDate","returnDate"].forEach(field=>{
    if(raw[field]&&!dateOnly(raw[field]))rowErrors.push(csvError(line,field,"Data inválida em "+field+": "+raw[field]));});
  if(raw.sentAt&&!stampOrDate(raw.sentAt))rowErrors.push(csvError(line,"sentAt","Data de envio inválida: "+raw.sentAt));
  ["value","durationMin","intensity","quantity","athletes","numero",
   "scaleMin","scaleMax"].forEach(field=>{
    if(raw[field]!=null&&raw[field]!==""&&numOrNull(
      String(raw[field]).replace(",","."))==null)
      rowErrors.push(csvError(line,field,"Número inválido em "+field+"."));});
  STRUCTURED_VALUE_FIELDS.concat(["attachments","tags","position","court",
    "participants","recurrence","exceptions","fieldUpdatedAt"])
    .forEach(field=>{const v=raw[field];
      if(typeof v==="string"&&/^\s*[\[{]/.test(v)){
        try{raw[field]=JSON.parse(v);}catch{rowErrors.push(csvError(line,field,"JSON inválido em "+field+"."));}}});
  if(typeof raw.tags==="string")raw.tags=raw.tags.split(/[|,]/)
    .map(x=>x.trim()).filter(Boolean);
  ["favourite","archived"].forEach(field=>{
    if(raw[field]!=null&&raw[field]!=="")
      raw[field]=/^(true|sim|1|x)$/i.test(String(raw[field]).trim());});
  ["value","durationMin","intensity","quantity","athletes","numero",
   "scaleMin","scaleMax","versionNo","revision"].forEach(field=>{
    if(typeof raw[field]==="string"&&raw[field]!=="")
      raw[field]=Number(raw[field].replace(",","."));});
  raw.id=text(raw.id,100)||((rowCollection||"gestao")+"-csv-"+line);
  raw.kind=text(raw.kind,60)||rowCollection||"registo";
  if(seenIds.has(rowCollection+":"+raw.id))rowErrors.push(csvError(line,"id","Id duplicado: "+raw.id));
  seenIds.add(rowCollection+":"+raw.id);
  let record=null;
  if(rowCollection==="events"){
    const event=normalizeGestaoEvent({...raw,type:raw.type||raw.kind});
    if(!event||!event.date)rowErrors.push(csvError(line,"date","Evento sem data válida."));
    else record={...event,kind:event.type};
  }else if(rowCollection==="conflicts"){
    record=normalizeGestaoRecord(raw);
  }else record=normalizeGestaoRecord(raw);
  if(!record)rowErrors.push(csvError(line,"id","Registo inválido."));
  if(rowErrors.length){errors.push(...rowErrors);invalidCount++;return;}
  rows.push({...record,collection:rowCollection||collection||"",line});});
return {rows,errors,warnings,valid:errors.length===0,
  validCount:rows.length,invalidCount,total:parsed.rows.length-1,
  collection:collection||"",headers,delimiter:parsed.delimiter};}
function parseGestaoCsv(textValue,collection){
return parseGestaoCsvPreview(textValue,collection).rows
  .map(({collection:_c,line:_l,...r})=>r);}
return {gestaoAvailabilityStatus, gestaoAvailabilityForOccurrence, gestaoSessionLoad, gestaoDevelopmentSeries, gestaoComparison, gestaoLibrarySearch, gestaoRepeatedAbsences, gestaoPlannedLoad, gestaoIndividualReport,
gestaoCommunicationText, gestaoArchiveSeason, gestaoAlerts, gestaoCoverage, gestaoWeeklyReport, gestaoCsv, gestaoCsvAll, parseGestaoCsvPreview, parseGestaoCsv};
}
