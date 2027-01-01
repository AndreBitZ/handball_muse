import{normalizeEscalao}from"./00f-ecra-escalao.mjs?v=v8.179.0";
import{createGestaoCsv,createGestaoCobertura}from "./39c-gestao-csv.mjs?v=v8.179.0";
export function createGestaoRelatorios(deps){
const{isObj,clone,text,stamp, dateOnly, keyText, stampOrDate, numOrNull, pctOf, seasonOfDate, gestaoAddDays, gestaoWeekMonday, gestaoAthleteKey,
normalizeGestao, normalizeGestaoEvent, normalizeGestaoRecord, gestaoOccurrences, gestaoWeekSummary, gestaoCounts, gestaoConvocatoriaText, GESTAO_COLLECTIONS, myTeamsForSeason, activeTeamsForSeason, gestaoRecordInSelection, GESTAO_RECORD_STRUCTURED_FIELDS, STRUCTURED_VALUE_FIELDS, appendGestaoAudit, gestaoAuditEntry, stampLocalEdit}=deps;
const gestaoOf=x=>normalizeGestao(x?.gestao||x);
const selectedSeasonOf=store=>{const saved=String(
gestaoOf(store)?.settings?.myTeamsSeason||"");
return /^\d{4}-\d{2}$/.test(saved)?saved:
seasonOfDate(new Date().toISOString().slice(0,10));};
const selectedTeamsOf=store=>activeTeamsForSeason(gestaoOf(store),
selectedSeasonOf(store));
const selectedEscaloesOf=store=>[...new Set(
selectedTeamsOf(store).map(t=>t.escalao).filter(Boolean))];
const inSel=(store,row)=>gestaoRecordInSelection(row,selectedTeamsOf(store));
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
const sameAthlete=(r,p)=>{
if(!r||!p)return false;
if(r.cipa&&p.cipa)return String(r.cipa)===String(p.cipa);
if(!r.nome||!p.nome||keyText(r.nome)!==keyText(p.nome))return false;
return r.numero==null||p.numero==null||Number(r.numero)===Number(p.numero);};
function recoverySignal(store,athlete,when){
const records=store?.recuperacao?.records||store?.gestao?.recuperacao?.records||[];
const mine=records.filter(r=>sameAthlete(r,athlete)&&dateOnly(r.date)&&
r.date<=when&&r.date>=gestaoAddDays(when,-3))
.sort((a,b)=>String(b.date).localeCompare(String(a.date))||
String(b.updatedAt||"").localeCompare(String(a.updatedAt||"")));
const r=mine[0];if(!r)return null;
const status=r.availability==="indisponivel"?"indisponivel":
r.availability==="limitada"||r.readiness==="nao-pronta"?"limitada":
r.readiness==="cautela"?"em-retorno":"disponivel";
return {record:r,status,date:r.date,
detail:"recuperação "+r.date+(r.pain!=null?" · dor "+r.pain+"/10":"")+
(r.sleepHours!=null?" · sono "+r.sleepHours+"h":"")};}
function gestaoAvailabilityStatus(gestao,cipa,escalao,teamEntityId,date,athleteHint){
if(isObj(gestao)&&gestao.cipa&&!gestao.availability&&!gestao.gestao&&
typeof cipa==="string"&&dateOnly(cipa)){
const rec=normalizeGestaoRecord(gestao);
return gestaoAvailabilityStatus({availability:[rec]},rec.cipa,rec.escalao,
rec.teamEntityId||"",cipa,rec);}
const store=isObj(gestao)&&gestao.gestao?gestao:null;
const g=gestaoOf(gestao),when=dateOnly(date)||new Date().toISOString().slice(0,10),
key=text(cipa,40);
const athlete=isObj(athleteHint)?athleteHint:{cipa:key,nome:"",numero:null};
if(key&&!athlete.cipa)athlete.cipa=key;
const rows=g.availability.filter(r=>!r.archived&&sameAthlete(r,athlete))
.map(r=>({record:r,start:dateOnly(r.start)||r.date||"",
end:dateOnly(r.end)||"",status:availabilityStatusOf(r),
exactTeam:!!teamEntityId&&r.teamEntityId===teamEntityId,
sameEscalao:escalaoEq(r.escalao,escalao)}))
.sort((a,b)=>String(a.start).localeCompare(String(b.start))||
String(a.record.updatedAt).localeCompare(String(b.record.updatedAt)));
const activeRows=rows.filter(x=>x.status!=="fechado"&&
(!x.start||x.start<=when)&&(!x.end||when<=x.end));
const priority={indisponivel:4,limitada:3,"em-retorno":2,disponivel:1,fechado:0};
const chosen=[...activeRows].sort((a,b)=>
priority[b.status]-priority[a.status]||
Number(b.exactTeam)-Number(a.exactTeam)||
Number(b.sameEscalao)-Number(a.sameEscalao)||
String(b.start).localeCompare(String(a.start))||
String(b.record.updatedAt).localeCompare(String(a.record.updatedAt)))[0]||null;
const recovery=store?recoverySignal(store,athlete,when):null;
let status=chosen?chosen.status:"disponivel";
if(recovery&&priority[recovery.status]>priority[status])status=recovery.status;
const r=chosen?.record||null;
const byEscalao={};
rows.forEach(x=>{const esc=x.record.escalao||"sem escalão";
if(!byEscalao[esc])byEscalao[esc]={escalao:esc,records:0,active:0,status:"disponivel"};
byEscalao[esc].records++;
if(activeRows.includes(x)){byEscalao[esc].active++;
if(priority[x.status]>priority[byEscalao[esc].status])
byEscalao[esc].status=x.status;}});
return {cipa:key,escalao:normalizeEscalao(escalao,escalao)||text(escalao,60),
teamEntityId:text(teamEntityId,200),date:when,status,
label:AVAILABILITY_LABELS[status],active:status!=="disponivel",
record:r,recordId:r?.id||"",restriction:r?.restriction||"",
zone:r?.zone||"",episodeType:r?.episodeType||r?.kind||"",
start:chosen?.start||"",end:chosen?.end||"",
returnDate:r?.returnDate||"",
overdue:!!r?.returnDate&&r.returnDate<when&&status!=="disponivel",
noReturnDate:!!chosen&&status!=="disponivel"&&!r?.returnDate&&!chosen.end,
recovery,recoveryDetail:recovery?.detail||"",
byEscalao:Object.values(byEscalao),
history:rows.map(x=>x.record),records:rows.map(x=>x.record)};}
function gestaoAvailabilityForOccurrence(store,occ){
const participants=occ?.participants||[];
const rows=participants.map(p=>{
const st=gestaoAvailabilityStatus(store,p.cipa||"",occ.escalao,
occ.teamEntityId,occ.date,p);
return {cipa:p.cipa||"",numero:p.numero??null,nome:p.nome||"",
convocada:p.convocada!==false,intencao:p.intencao,presenca:p.presenca,
status:st.status,label:st.label,active:st.active,recordId:st.recordId,
restriction:st.restriction,zone:st.zone||"",returnDate:st.returnDate,
overdue:st.overdue,recoveryDetail:st.recoveryDetail,
byEscalao:st.byEscalao};});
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
(r.returnDate?" · retorno "+r.returnDate:" · sem data de retorno")+
(r.recoveryDetail?" · "+r.recoveryDetail:"")}));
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
sets:Number(p[3])||0,groups:p[4]||"",material:p[5]||"",
intensity:p[6]===""||p[6]==null?null:Number(p[6])||0,
criteria:p[7]||"",playbook:p[8]||"",status:p[9]||"planeado",
actualMinutes:p[10]===""||p[10]==null?null:Number(p[10])||0,
actualIntensity:p[11]===""||p[11]==null?null:Number(p[11])||0,
ref:p[12]||""};});}
function gestaoSessionLoad(session){
const s=isObj(session)?session:{};
const blocks=blocksOf(s).map(b=>{
const durationMin=Math.max(0,Number(b?.durationMin??b?.duration??
b?.minutes??b?.min)||0);
const rawIntensity=b?.intensity??b?.intensidade??b?.rpe;
const intensity=rawIntensity==null||rawIntensity===""?null:
Math.max(0,Math.min(10,Number(rawIntensity)||0));
const sets=Math.max(0,Number(b?.sets??b?.series??b?.séries)||0);
const state=b?.status||b?.state||"planeado";
const actualMinutes=b?.actualMinutes==null||b?.actualMinutes===""?null:
Math.max(0,Number(b.actualMinutes)||0);
const actualIntensity=b?.actualIntensity==null||b?.actualIntensity===""?null:
Math.max(0,Math.min(10,Number(b.actualIntensity)||0));
const done=["feito","alterado"].includes(state);
return {...(isObj(b)?clone(b):{title:text(b,120)}),durationMin,intensity,sets,
status:state,state,actualMinutes,actualIntensity,
load:durationMin&&intensity?durationMin*intensity:null,
actualLoad:done&&actualMinutes!=null&&actualIntensity?
actualMinutes*actualIntensity:null};});
const blockDuration=blocks.reduce((n,b)=>n+b.durationMin,0);
const blockLoads=blocks.map(b=>b.load).filter(v=>v!=null);
const blockLoad=blockLoads.length?blockLoads.reduce((n,v)=>n+v,0):null;
const doneBlocks=blocks.filter(b=>["feito","alterado"].includes(b.state));
const blockActualLoads=doneBlocks.map(b=>b.actualLoad).filter(v=>v!=null);
const blockActualLoad=blockActualLoads.length?
blockActualLoads.reduce((n,v)=>n+v,0):null;
const blockActualMin=doneBlocks.reduce((n,b)=>n+(b.actualMinutes||0),0);
const baseDuration=Math.max(0,Number(s.durationMin)||0)||blockDuration;
const baseIntensity=Math.max(0,Math.min(10,Number(s.intensity)||0));
const planned=loadPart(s.planned,baseDuration,baseIntensity)||
{durationMin:baseDuration,intensity:baseIntensity,
load:blocks.length?blockLoad:
(baseDuration&&baseIntensity?baseDuration*baseIntensity:null)};
const actualDeclared=loadPart(s.actual,0,0);
const actual=actualDeclared&&actualDeclared.load!=null?actualDeclared:
blockActualLoad!=null?{durationMin:blockActualMin,intensity:0,
load:blockActualLoad}:actualDeclared;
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
knownBlockLoads:blockLoads.length,
doneBlocks:doneBlocks.length,
omittedBlocks:blocks.filter(b=>b.state==="omitido").length,
knownActualBlocks:blockActualLoads.length,
completionPct:plannedLoad&&actualLoad!=null?pctOf(actualLoad,plannedLoad):null,
deviation:plannedLoad!=null&&actualLoad!=null?actualLoad-plannedLoad:null,
deviationPct:plannedLoad&&actualLoad!=null?
Math.round(1000*(actualLoad-plannedLoad)/plannedLoad)/10:null};}
function gestaoDirection(r){
const d=keyText(r?.direction);
if(["min","menor","tempo"].includes(d))return "min";
if(["max","maior"].includes(d))return "max";
const t=keyText(r?.testType),u=keyText(r?.unit),
what=keyText([r?.title,r?.indicator].join(" "));
if(["sprint","direccao","resistencia"].includes(t))return "min";
if(["salto","forca","remate"].includes(t))return "max";
if(["s","seg","segundos"].includes(u)&&
/sprint|tempo|direccao|agilidade|resistencia/.test(what))return "min";
return "max";}
function attemptRows(r){
if(Array.isArray(r?.attemptsData)&&r.attemptsData.length)
return r.attemptsData.map(a=>isObj(a)?
{value:numOrNull(a.value??a.valor??a.result),
valid:a.valid!==false&&a.valida!==false,unit:a.unit||"",note:a.note||""}:
{value:numOrNull(a),valid:true,unit:"",note:""});
return String(r?.attempts||"").split("\n").map(l=>l.trim()).filter(Boolean)
.map(line=>{const q=line.split("|").map(x=>x.trim());
return {value:numOrNull(q[0]),unit:q[1]||"",
valid:!["invalida","inválida"].includes(keyText(q[2])),
note:q.slice(3).join(" | ")};});}
function attemptValue(r){
const rows=attemptRows(r);
if(rows.length){const values=rows.filter(a=>a.valid&&a.value!=null)
.map(a=>a.value);
return values.length?(gestaoDirection(r)==="min"?
Math.min(...values):Math.max(...values)):null;}
return numOrNull(r?.value);}
const gestaoBestAttempt=r=>({value:attemptValue(r),
direction:gestaoDirection(r),
attempts:attemptRows(r).length,
validAttempts:attemptRows(r).filter(a=>a.valid&&a.value!=null).length});
const titleMatch=(r,title)=>!title||keyText(r.title)===keyText(title)||
keyText(r.indicator)===keyText(title);
function gestaoDevelopmentSeries(records,cipa,title,indicator){
let escalaoFilter="";
if(records&&!Array.isArray(records)&&(records.gestao||records.development)&&
indicator!==undefined){
escalaoFilter=cipa;const athlete=title;
records=records.gestao?.development||records.development||[];
title=indicator;cipa=athlete;}
const rows=(Array.isArray(records)?records:records?.development||[])
.map(r=>normalizeGestaoRecord(r)).filter(Boolean)
.filter(r=>!r.archived&&r.status!=="arquivado"&&
["teste","avaliacao"].includes(r.kind)&&
(!escalaoFilter||escalaoEq(r.escalao,escalaoFilter))&&
(!cipa||String(r.cipa||"")===String(cipa)||
keyText(r.nome)===keyText(cipa))&&titleMatch(r,title))
.map(r=>({id:r.id,date:recordDate(r),value:attemptValue(r),unit:r.unit||"",
title:r.title,indicator:r.indicator||"",kind:r.kind,escalao:r.escalao,
nome:r.nome||"",numero:r.numero??null,area:r.area||"",
testType:r.testType||"",direction:gestaoDirection(r),
conditions:r.conditions||"",attempts:attemptRows(r).length,
validAttempts:attemptRows(r).filter(a=>a.valid&&a.value!=null).length,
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
direction:rows[0]?.direction||"max",
improved:delta==null||delta===0?null:
(rows[0]?.direction==="min"?delta<0:delta>0),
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
.filter(r=>!r.archived&&r.status!=="arquivado"&&
["teste","avaliacao"].includes(r.kind)&&
escalaoEq(r.escalao,escalao)&&positionMatch(r,position)&&
titleMatch(r,title)&&attemptValue(r)!=null)
.forEach(r=>{const k=r.cipa||keyText(r.nome)||r.id,prev=latest.get(k);
if(!prev||recordDate(r)>=recordDate(prev))latest.set(k,r);});
const direction=gestaoDirection([...latest.values()][0]||{});
const base=[...latest.values()].map(r=>({id:r.id,cipa:r.cipa||"",
numero:r.numero,nome:r.nome||"",escalao:r.escalao,
position:Array.isArray(r.position)?r.position.join(", "):(r.position||r.positions||""),
title:r.title,date:recordDate(r),value:attemptValue(r),unit:r.unit||"",
direction:gestaoDirection(r),record:r}))
.sort((a,b)=>(direction==="min"?a.value-b.value:b.value-a.value)||
a.nome.localeCompare(b.nome,"pt"));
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
position:text(position,120),title:text(title,160),direction,
sampleWarning:n<3?"amostra pequena (n="+n+"): sem conclusao":null,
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
if(filters.season&&r.season!==String(filters.season).replace("/","-"))return false;
if(filters.teamName&&keyText(r.teamName)!==keyText(filters.teamName))return false;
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
team:keyText([r.teamName,r.season,r.escalao].join(" ")),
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
function gestaoAthleteLoad(store,athlete,options={}){
const who=isObj(athlete)?athlete:{cipa:text(athlete,40),nome:"",numero:null};
const today=dateOnly(options.today)||new Date().toISOString().slice(0,10);
const days=Math.max(1,Math.min(365,Number(options.days)||28));
const from=dateOnly(options.from)||gestaoAddDays(today,-(days-1));
const to=dateOnly(options.to)||today;
const g=gestaoOf(store);
const buckets=new Map();
const bucket=(escalao,teamEntityId,teamName)=>{
const esc=normalizeEscalao(escalao,escalao)||text(escalao,60)||"sem escalão";
const derived=teamName?"equipa:"+keyText(teamName).replace(/[^a-z0-9]+/g,"-")+
":"+keyText(esc).replace(/[^a-z0-9]+/g,"-"):"";
const key=esc+"|"+(teamEntityId||derived||keyText(teamName));
if(!buckets.has(key))buckets.set(key,{escalao:esc,
teamEntityId:teamEntityId||"",teamName:teamName||"",
trainMinutes:0,gameMinutes:0,sessionMinutes:0,totalMinutes:0,
rpeLoad:0,rpeKnown:0,rpeDenominator:0,trainings:0,present:0,
absent:0,convocadas:0,games:0,sessions:0});
return buckets.get(key);};
const countedTrainings=new Set();
(store?.treinos||[]).filter(t=>!(store.deletedTreinos||{})[t.id])
.forEach(t=>{const date=recordDate(t)||dateOnly(t.date);
if(!date||date<from||date>to)return;
const p=(t.presencas||[]).find(x=>sameAthlete(x,who));
if(!p)return;countedTrainings.add(t.id);
    const b=bucket(t.escalao,t.teamEntityId,t.teamEntityName||t.teamName);
    b.trainings++;b.convocadas++;
    if(p.presente){b.present++;const min=Number(p.duracaoMin)||0;
      b.trainMinutes+=min;b.rpeDenominator++;
      if(Number(p.carga)>0){b.rpeKnown++;b.rpeLoad+=Math.round(Number(p.carga)*min);}}
    else b.absent++;});
(store?.games||[]).filter(game=>game?.finished&&!game.teste&&(!game.analiseVideo||game.analise?.propria)&&!game.isTest)
  .forEach(game=>{const date=dateOnly(game.date);
    if(!date||date<from||date>to)return;
    const roster=game.rosters?.MinhaEquipa||[];
    const pl=roster.find(x=>sameAthlete(
      {cipa:x[2],numero:x[0],nome:x[1]},who));
    const byCourt=game.minutesByCourt?.MinhaEquipa||{};
    let sec=null;
    Object.entries(byCourt).forEach(([k,v])=>{
      const hit=roster.find(x=>String(x[2]||x[1])===String(k)||
        String(x[1])===String(k));
      if(hit&&sameAthlete({cipa:hit[2],numero:hit[0],nome:hit[1]},who))sec=Number(v)||0;});
    if(sec==null&&who.cipa&&game.minutesByCipa?.[who.cipa]!=null)
      sec=Number(game.minutesByCipa[who.cipa])||0;
    if(sec==null||!pl&&!sec)return;
    const b=bucket(game.escalao,game.teamEntityId,
      game.teamEntityName||game.teamName);
    b.games++;b.gameMinutes+=Math.round(sec/60);});
const occById=new Map(gestaoOccurrences(store,from,to,{includeFap:true})
  .map(o=>[o.occurrenceId,o]));
g.sessions.filter(r=>!r.archived&&recordDate(r)>=from&&recordDate(r)<=to)
  .forEach(r=>{
    if(r.trainingId&&countedTrainings.has(r.trainingId))return;
    let p=(r.participants||[]).find(x=>sameAthlete(x,who));
    if(!p&&r.eventId){
      const occ=[...occById.values()].find(o=>o.eventId===r.eventId||
        o.occurrenceId===r.eventId);
      p=(occ?.participants||[]).find(x=>sameAthlete(x,who));}
    if(!p||p.convocada===false)return;
    const b=bucket(r.escalao,r.teamEntityId,r.teamEntityName||r.teamName);
    b.convocadas++;
    if(["presente","atrasada"].includes(p.presenca)){
      const load=gestaoSessionLoad(r);
      const min=p.minutos!=null?p.minutos:load.actualDurationMin||0;
      if(min>0){b.sessions++;b.present++;b.sessionMinutes+=min;
        b.rpeDenominator++;
        if(p.rpe){b.rpeKnown++;b.rpeLoad+=Math.round(p.rpe*min);}}}
    else if(p.presenca==="ausente")b.absent++;});
const sessionEventIds=new Set(g.sessions.map(r=>r.eventId).filter(Boolean));
[...occById.values()].forEach(o=>{
  if(o.trainingId||o.fapRef||sessionEventIds.has(o.eventId))return;
  if(o.status==="cancelado")return;
  const p=(o.participants||[]).find(x=>sameAthlete(x,who));
  if(!p||p.convocada===false)return;
  const b=bucket(o.escalao,o.teamEntityId,o.teamEntityName||o.teamName);
  b.convocadas++;
  if(["presente","atrasada"].includes(p.presenca)){
    const min=p.minutos!=null?p.minutos:0;
    b.present++;
    if(o.type==="treino"){b.trainings++;b.trainMinutes+=min;}
    else{b.sessions++;b.sessionMinutes+=min;}
    if(min>0){b.rpeDenominator++;
      if(p.rpe){b.rpeKnown++;b.rpeLoad+=Math.round(p.rpe*min);}}}
  else if(p.presenca==="ausente")b.absent++;});
const byEscalao=[...buckets.values()].map(b=>({...b,
  totalMinutes:b.trainMinutes+b.gameMinutes+b.sessionMinutes}))
  .sort((a,b)=>a.escalao.localeCompare(b.escalao,"pt")||
    a.teamName.localeCompare(b.teamName,"pt"));
const total=byEscalao.reduce((acc,b)=>{
  ["trainMinutes","gameMinutes","sessionMinutes","totalMinutes","rpeLoad",
   "rpeKnown","rpeDenominator","trainings","present","absent","convocadas",
   "games","sessions"].forEach(k=>acc[k]+=b[k]);return acc;},
  {trainMinutes:0,gameMinutes:0,sessionMinutes:0,totalMinutes:0,rpeLoad:0,
   rpeKnown:0,rpeDenominator:0,trainings:0,present:0,absent:0,convocadas:0,
   games:0,sessions:0});
return {cipa:who.cipa||"",nome:who.nome||"",numero:who.numero??null,
  from,to,days,total,byEscalao,
  detail:byEscalao.map(b=>b.escalao+" · "+(b.teamName||"equipa")+
    ": "+b.totalMinutes+"' (treino "+b.trainMinutes+"' + jogo "+
    b.gameMinutes+"' + sessão "+b.sessionMinutes+"') · RPE×min "+
    b.rpeLoad+" ("+b.rpeKnown+"/"+b.rpeDenominator+" RPE registados) · "+
    "presente "+b.present+"/"+b.convocadas).join("; ")};}
function stripSessionActual(blocks){
return (Array.isArray(blocks)?blocks:[]).map(b=>isObj(b)?{...clone(b),
  status:"planeado",state:"planeado",actualMinutes:null,
  actualIntensity:null,actualLoad:null}:b);}
function gestaoSessionCopy(source,options={}){
const src=normalizeGestaoRecord(source);if(!src)return null;
const date=dateOnly(options.date)||src.date;
const kind=text(options.kind,60)||src.kind;
const copyKey=text(options.copyKey,160)||
  [src.id,kind,date,src.escalao].join("|");
let hash=5381;for(let i=0;i<copyKey.length;i++)
  hash=((hash<<5)+hash+copyKey.charCodeAt(i))>>>0;
const id=text(options.id,100)||
  (kind.startsWith("modelo")?"modelo-":"sessao-copia-")+hash.toString(36);
const blocksData=stripSessionActual(src.blocksData||[]);
const blocksText=String(src.blocks||"").split("\n").filter(Boolean)
  .map(line=>{const p=line.split("|").map(x=>x.trim());
    while(p.length<13)p.push("");p[9]="planeado";p[10]="";p[11]="";
    return p.join(" | ");}).join("\n");
return normalizeGestaoRecord({...src,id,kind,date,
  title:text(options.title,200)||src.title,
  status:kind.startsWith("modelo")?"activo":"planeado",
  blocks:blocksText,blocksData,
  actual:null,participants:(src.participants||[]).map(p=>({...p,
    intencao:"sem-registo",presenca:"por-registar",motivo:"",motivoTipo:"",
    justificada:null,minutos:null,rpe:null,updatedAt:""})),
  eventId:"",trainingId:"",attachTo:"",
  templateId:options.templateId||src.templateId||"",
  sourceId:src.id,copyKey,
  createdAt:"",updatedAt:"",revision:0,parentUpdatedAt:"",
  fieldUpdatedAt:{}});}
function gestaoRepeatedAbsences(store,escalao,today,options={}){
const end=dateOnly(today)||new Date().toISOString().slice(0,10);
const days=Math.max(7,Math.min(90,Number(options.days)||28));
const from=gestaoAddDays(end,-(days-1));
const threshold=Math.max(2,Number(options.threshold)||2);
const occ=gestaoOccurrences(store,from,end,{includeFap:true})
  .filter(o=>escalaoEq(o.escalao,escalao)&&inSel(store,o)&&o.status!=="cancelado");
const byAthlete=new Map();
occ.forEach(o=>(o.participants||[]).filter(p=>p.convocada!==false).forEach(p=>{
  const k=p.cipa||gestaoAthleteKey(p);
  if(!byAthlete.has(k))byAthlete.set(k,{cipa:p.cipa||"",numero:p.numero??null,
    nome:p.nome||"",escalao:o.escalao,teamEntityId:o.teamEntityId||"",
    convocadas:0,total:0,faltas:0,absences:0,presentes:0,dispensadas:0,
    justificadas:0,injustificadas:0,lesao:0,doenca:0,semClassificar:0,
    presencaDenominador:0,
    dates:[],occurrenceIds:[],sequence:[]});
  const row=byAthlete.get(k);row.convocadas++;row.total++;
  if(p.presenca&&p.presenca!=="por-registar")row.presencaDenominador++;
  row.sequence.push(p.presenca);
  if(p.presenca==="ausente"){row.faltas++;row.absences++;
    if(p.justificada===true)row.justificadas++;
    else if(p.justificada===false)row.injustificadas++;
    else row.semClassificar++;
    if(p.motivoTipo==="lesao")row.lesao++;
    if(p.motivoTipo==="doenca")row.doenca++;
    row.dates.push(o.date);row.occurrenceIds.push(o.occurrenceId);}
  if(p.presenca==="presente"||p.presenca==="atrasada")row.presentes++;
  if(p.presenca==="dispensada")row.dispensadas++;}));
return [...byAthlete.values()].filter(r=>r.faltas>=threshold).map(r=>{
  let streak=0;for(let i=r.sequence.length-1;i>=0;i--){
    if(r.sequence[i]==="ausente")streak++;else break;}
  const {sequence,...rest}=r;
  return {...rest,ausentes:r.faltas,ausencias:r.faltas,
    occurrence:r.occurrenceIds.at(-1)||"",
    pct:pctOf(r.faltas,r.presencaDenominador||r.convocadas),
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
const sessions=g.sessions.filter(r=>!r.archived&&inSel(store,r)&&escalaoEq(r.escalao,escalao)&&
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
function gestaoIndividualReport(store,cipa,escalao,today,options={}){
const g=gestaoOf(store),when=dateOnly(today)||new Date().toISOString().slice(0,10);
if(cipa&&!athleteNameFromGestao(g,cipa,escalao).nome){
  const wanted=keyText(cipa);
  outer:for(const e of g.events)for(const p of e.participants||[])
    if(escalaoEq(e.escalao,escalao)&&(keyText(p.nome)===wanted||
       gestaoAthleteKey(p)===cipa)){cipa=p.cipa||cipa;break outer;}}
const athlete=athleteNameFromGestao(g,cipa,escalao);
const from=gestaoAddDays(when,-90),to=gestaoAddDays(when,30);
const season=text(options.season,20).replace("/","-");
const teamEntityId=text(options.teamEntityId,200);
const occ=gestaoOccurrences(store,from,to,{includeFap:true})
  .filter(o=>escalaoEq(o.escalao,escalao)&&o.status!=="cancelado"&&
    (!season||o.season===season)&&
    (!teamEntityId||o.teamEntityId===teamEntityId));
const mine=occ.map(o=>({occ:o,p:(o.participants||[])
  .find(p=>sameAthlete(p,{cipa,nome:athlete.nome,numero:athlete.numero})&&
    p.convocada!==false)}))
  .filter(x=>x.p);
const past=mine.filter(x=>x.occ.date<=when);
const count=(field,key)=>past.filter(x=>x.p[field]===key).length;
const presencas={convocadas:past.length,presente:count("presenca","presente"),
  atrasada:count("presenca","atrasada"),ausente:count("presenca","ausente"),
  dispensada:count("presenca","dispensada"),
  porRegistar:count("presenca","por-registar")};
presencas.presentes=presencas.presente+presencas.atrasada;
presencas.denominador=past.filter(x=>x.p.presenca!=="por-registar").length;
presencas.justificada=past.filter(x=>x.p.presenca==="ausente"&&x.p.justificada===true).length;
presencas.injustificada=past.filter(x=>x.p.presenca==="ausente"&&x.p.justificada===false).length;
presencas.pct=pctOf(presencas.presentes,presencas.denominador);
presencas.faltasPct=pctOf(presencas.ausente,presencas.denominador);
const intencoes={confirmou:count("intencao","confirmou"),
  naoVem:count("intencao","nao-vem"),
  naoRespondeu:count("intencao","nao-respondeu"),
  semRegisto:count("intencao","sem-registo")};
intencoes.denominador=intencoes.confirmou+intencoes.naoVem+intencoes.naoRespondeu;
const disponibilidade=gestaoAvailabilityStatus(store,cipa,escalao,
  teamEntityId||mine.at(-1)?.occ.teamEntityId||"",when,athlete);
const carga=gestaoAthleteLoad(store,{cipa,nome:athlete.nome,numero:athlete.numero},
  {today:when,days:28});
const development=g.development.filter(r=>sameAthlete(r,athlete)&&
  escalaoEq(r.escalao,escalao)&&(!season||r.season===season)&&
  (!teamEntityId||!r.teamEntityId||r.teamEntityId===teamEntityId)&&!r.archived)
  .sort((a,b)=>recordDate(b).localeCompare(recordDate(a)));
const latestByTitle=new Map();
development.forEach(r=>{const k=keyText(r.indicator||r.title);
  if(!latestByTitle.has(k))latestByTitle.set(k,r);});
const operation=g.operation.filter(r=>sameAthlete(r,athlete)&&
  escalaoEq(r.escalao,escalao)&&(!season||r.season===season)&&
  (!teamEntityId||!r.teamEntityId||r.teamEntityId===teamEntityId)&&!r.archived&&
  !["fechado","devolvido"].includes(r.status));
const repeated=gestaoRepeatedAbsences(store,escalao,when)
  .find(r=>String(r.cipa)===String(cipa))||null;
const next=mine.find(x=>x.occ.date>=when)?.occ||null;
const lines=[`RELATÓRIO INDIVIDUAL — ${athlete.numero??"—"} ${athlete.nome||"Atleta"} · ${escalao}`,
  `Presenças (90 dias): ${presencas.presentes}/${presencas.denominador}`+
    (presencas.pct==null?"":` (${presencas.pct}%)`)+
    ` · ausente ${presencas.ausente}/${presencas.denominador}`+
    ` (justificada ${presencas.justificada} · injustificada ${presencas.injustificada})`+
    ` · dispensada ${presencas.dispensada}/${presencas.denominador}`+
    ` · por registar ${presencas.porRegistar}/${presencas.convocadas}`,
  `Intenções: confirmou ${intencoes.confirmou}/${intencoes.denominador} · não vem ${intencoes.naoVem}/${intencoes.denominador} · não respondeu ${intencoes.naoRespondeu}/${intencoes.denominador}`+
    (intencoes.semRegisto?` · sem registo ${intencoes.semRegisto}/${presencas.convocadas}`:""),
  `Disponibilidade: ${disponibilidade.label}`+
    (disponibilidade.returnDate?" · retorno "+disponibilidade.returnDate:""),
  `Carga física 28 dias (somada entre escalões): ${carga.total.totalMinutes}' · RPE×min ${carga.total.rpeLoad} (${carga.total.rpeKnown}/${carga.total.rpeDenominator} RPE registados)`+
    (carga.detail?" · Detalhe: "+carga.detail:"")];
if(repeated)lines.push(`Faltas repetidas (28 dias): ${repeated.faltas}/${repeated.presencaDenominador||repeated.convocadas} presenças registadas (${repeated.pct}%) · ${repeated.dates.join(", ")}`);
const objectives=development.filter(r=>r.kind==="objectivo"&&
  !["fechado","arquivado","atingido"].includes(r.status));
lines.push(`Objectivos activos ${objectives.length}/4 (intervalo 2–4):`+
  (objectives.length?"":" sem objectivos registados"));
objectives.slice(0,4).forEach(r=>lines.push(
  `- ${r.title} · indicador ${r.indicator||"—"} · prazo ${r.dueDate||"—"}`+
  ` · revisão ${r.reviewDate||"—"} · estado ${r.status}`));
const avaliacoes=development.filter(r=>r.kind==="avaliacao");
if(avaliacoes.length)lines.push("Avaliações (última por área): "+
  [...new Map(avaliacoes.map(r=>[keyText(r.area||r.indicator||r.title),r])).values()]
  .slice(0,5).map(r=>`${r.area||r.indicator||r.title} ${attemptValue(r)??"—"}`+
    `${r.unit?" "+r.unit:""} (${recordDate(r)||"sem data"})`).join("; "));
const testes=development.filter(r=>r.kind==="teste");
if(testes.length){const byInd=new Map();
  testes.forEach(r=>{const k=keyText(r.indicator||r.title);
    if(!byInd.has(k))byInd.set(k,[]);byInd.get(k).push(r);});
  lines.push("Testes (último · n · contexto): "+[...byInd.values()].slice(0,6)
    .map(rows=>{const r=rows[0];return `${r.indicator||r.title} `+
      `${attemptValue(r)??"—"}${r.unit?" "+r.unit:""} · n=${rows.length}`+
      ` · ${recordDate(r)||"sem data"}`+
      `${r.protocol?" · "+r.protocol:""}${r.conditions?" · "+r.conditions:""}`;})
    .join("; "));}
const forms=development.filter(r=>r.kind==="formulario");
if(forms.length)lines.push(`Formulários internos: ${forms.length} registo(s), último ${recordDate(forms[0])||"sem data"}.`);
lines.push("Ligações exercício/Playbook/YouTube/estatística são contexto registado, sem causalidade.");
if(operation.length)lines.push("Operação pendente: "+operation.slice(0,3)
  .map(r=>r.title+(r.dueDate?" · "+r.dueDate:"")).join("; "));
if(next)lines.push(`Próximo: ${next.date}${next.startTime?" "+next.startTime:""} · ${next.title}`);
let wrapped=0;const onePage=[];
for(const line of lines){const n=Math.max(1,Math.ceil(line.length/92));
  if(wrapped+n>42)break;wrapped+=n;onePage.push(line);}
lines.splice(0,lines.length,...onePage);
return {cipa:text(cipa,40),nome:athlete.nome,numero:athlete.numero,
  escalao:normalizeEscalao(escalao,escalao)||text(escalao,60),today:when,
  presencas,intencoes,disponibilidade,availability:disponibilidade,
  carga,athleteLoad:carga,season,teamEntityId,
  desenvolvimento:[...latestByTitle.values()],development,objectives,
  avaliacoes,testes,formularios:forms,
  operacao:operation,operation,faltasRepetidas:repeated,
  repeatedAbsences:repeated,next,proximo:next,
  eventos:past.map(x=>({occurrenceId:x.occ.occurrenceId,date:x.occ.date,
    title:x.occ.title,presenca:x.p.presenca,intencao:x.p.intencao})),
  text:lines.join("\n")};}
function resolveOccurrence(store,opts={}){
if(opts.occurrence)return opts.occurrence;
const today=dateOnly(opts.today||opts.date)||new Date().toISOString().slice(0,10);
const idDate=String(opts.occurrenceId||"").match(/(\d{4}-\d{2}-\d{2})/)?.[1]||"";
const from=dateOnly(opts.from)||gestaoAddDays(idDate||today,-14);
const to=dateOnly(opts.to)||gestaoAddDays(idDate||today,90);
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
if(opts.template&&!opts._templateApplied){
  const occ0=resolveOccurrence(store,{...opts,today,escalao});
  const base=gestaoCommunicationText(store,type,
    {...opts,template:"",_templateApplied:true},todayArg);
  const vars={data:occ0?.date||today,hora:occ0?.startTime||"",
    local:occ0?.location||"",titulo:occ0?.title||"",
    equipa:occ0?.teamEntityName||occ0?.teamName||store?.minhaEquipa||"",
    escalao:occ0?.escalao||escalao,chegada:occ0?.arrivalTime||"",
    transporte:occ0?.transport||"",refeicao:occ0?.meal||"",
    alojamento:occ0?.lodging||"",material:occ0?.material||""};
  const filled=String(opts.template).replace(/\{(\w+)\}/g,
    (m,k)=>vars[k]??m);
  return filled.includes("{texto}")?filled.replace("{texto}",base):
    filled+"\n\n"+base;}
if(type==="plano-semanal"){
  const monday=gestaoWeekMonday(today),sunday=gestaoAddDays(monday,6);
  const rows=gestaoOccurrences(store,monday,sunday,{includeFap:true})
    .filter(o=>escalaoEq(o.escalao,escalao)&&inSel(store,o));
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
  const attachedToGame=r=>!r.archived&&(r.eventId===occ.eventId||
      r.eventId===occ.occurrenceId||
      ["evento:","jogo:","pacote:"].some(pre=>
        r.attachTo===pre+occ.occurrenceId||r.attachTo===pre+occ.eventId));
  const linked=[...g.library,...g.boards,...g.operation,...g.communications]
    .filter(attachedToGame);
  const lines=[`PACOTE DE JOGO — ${occ.teamEntityName||occ.teamName} · ${occ.escalao}`,
    occLine(occ)];
  [["Transporte",occ.transport],["Refeição",occ.meal],
    ["Alojamento",occ.lodging],["Material",occ.material],
    ["Chegada",occ.arrivalTime]].forEach(([k,v])=>{if(v)lines.push(k+": "+v);});
  if(occ.notes)lines.push("Notas: "+occ.notes);
  const avail=gestaoAvailabilityForOccurrence(store,occ);
  if(avail.warnings.length)lines.push("","Disponibilidade:",
    ...avail.warnings.map(w=>"- "+w.nome+" · "+
      (w.status==="indisponivel"?"indisponível":w.status==="limitada"?"limitada":"em retorno")+
      (w.returnDate?" · retorno "+w.returnDate:"")));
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
  const docs=g.library.filter(attachedToGame);
  const plano=docs.filter(r=>["plano-adversario","modelo-jogo"].includes(r.kind));
  const outrosDocs=docs.filter(r=>!plano.includes(r));
  const boards=g.boards.filter(attachedToGame);
  const playIds=new Set([...docs,...boards].map(r=>r.playbookId).filter(Boolean));
  [...docs,...boards].forEach(r=>{if(String(r.attachTo||"").startsWith("playbook:"))
    playIds.add(r.attachTo.slice(9));});
  const plays=(store?.playbook?.plays||[]).filter(pl=>pl&&
    (playIds.has(pl.id)||(opts.includePlaybook&&
      escalaoEq(pl.escalao,occ.escalao)&&pl.active!==false)));
  const playlist=[...new Set([...docs,...boards]
    .flatMap(r=>[r.videoUrl,r.url].filter(u=>u&&/youtu\.?be|youtube/i.test(u))))];
  const section=(title,rows,fmt)=>{lines.push("",`${title} (${rows.length})`);
    rows.forEach(r=>lines.push("- "+fmt(r)));};
  section("PLANO",plano,r=>`${r.title} · v${r.versionNo||1}${r.url?" · "+r.url:""}`);
  section("DOCUMENTOS/BIBLIOTECA",outrosDocs,
    r=>`${r.title} · ${r.category||r.kind} · v${r.versionNo||1}${r.url?" · "+r.url:""}`);
  section("QUADROS",boards,r=>`${r.title} · ${r.kind} · ${r.escalao}`);
  section("PLAYBOOK",plays,pl=>`${pl.name} · ${pl.phase||""} ${pl.system||""}`.trim());
  section("PLAYLIST YOUTUBE",playlist,u=>u);
  if(opts.note)lines.push("",opts.note);
  return lines.join("\n");}
if(type==="anuncio"){
  const g=gestaoOf(store);
  const draft=opts.recordId?g.communications.find(r=>r.id===opts.recordId):
    g.communications.filter(r=>!r.archived&&r.kind==="anuncio"&&
      escalaoEq(r.escalao,escalao))
      .sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)))[0];
  return draft?["ANÚNCIO — "+(draft.escalao||escalao),draft.title,
    draft.message||draft.notes||""].filter(Boolean).join("\n"):
    "ANÚNCIO\nSem rascunho de anúncio neste escalão.";}
if(type==="resumo-pos-jogo"){
  const games=(store?.games||[]).filter(gm=>gm.finished&&!gm.teste&&(!gm.analiseVideo||gm.analise?.propria)&&
    !gm.isTest&&escalaoEq(gm.escalao,escalao||gm.escalao))
    .sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const game=opts.gameId?games.find(gm=>String(gm.id)===String(opts.gameId)):
    occ?games.find(gm=>gm.date===occ.date)||games[0]:games[0];
  const fapRow=occ?.fapRow;
  if(!game&&!fapRow)return "RESUMO PÓS-JOGO\nSem jogo terminado neste escalão.";
  const lines=["RESUMO PÓS-JOGO — "+(escalao||game?.escalao||occ?.escalao||"")];
  if(game){
    const ev=(game.events||[]).filter(e=>e&&e.resultado!=="Anulado");
    const goals=team=>ev.filter(e=>e.equipa===team&&e.resultado==="Golo");
    const mine=goals("MinhaEquipa"),opp=goals("Adversário");
    lines.push((game.date||"")+" · "+(game.teamName||"Equipa")+" "+
      mine.length+"–"+opp.length+" "+(game.oppName||"Adversário"));
    const scorers=new Map();
    mine.forEach(e=>{const n=e.jogadoraNome||e.nome||e.jogadora||"";
      if(n)scorers.set(n,(scorers.get(n)||0)+1);});
    if(scorers.size)lines.push("Marcadoras: "+[...scorers.entries()]
      .sort((a,b)=>b[1]-a[1]).map(([n,g])=>n+" "+g).join(" · "));
    const shots=ev.filter(e=>e.equipa==="MinhaEquipa"&&
      ["Golo","Defesa","Fora","Poste","Bloco Sofrido"].includes(e.resultado)).length;
    const perdas=ev.filter(e=>e.equipa==="MinhaEquipa"&&
      ["Perda Bola","Falha Técnica","Roubo Sofrido"].includes(e.resultado)).length;
    lines.push("Remates "+shots+" · eficácia "+(shots?
      Math.round(100*mine.length/shots)+"% ("+mine.length+"/"+shots+")":"—")+
      " · perdas sem remate "+perdas);
  }else lines.push(occ.date+" · "+occ.title+" · "+
    (fapRow.golosCasa??"—")+"–"+(fapRow.golosFora??"—")+" (FAP)");
  if(occ?.counts?.convocadas)lines.push("Presenças: "+
    occ.counts.presentes+"/"+occ.counts.presencaDenominador+
    " · ausentes "+occ.counts.presenca.ausente+"/"+occ.counts.presencaDenominador);
  if(opts.note)lines.push(opts.note);
  return lines.join("\n");}
if(type==="resumo"&&occ&&opts.occurrenceId)
  return [`RESUMO — ${occ.teamEntityName||occ.teamName} · ${occ.escalao}`,
    occLine(occ),gestaoConvocatoriaText(occ)].join("\n");
const target=escalao||occ?.escalao||selectedEscaloesOf(store)[0]||"";
return gestaoWeeklyReport(store,target,today);}
function gestaoArchiveSeason(gestao,season,now,deviceId){
const book=gestaoOf(gestao),target=text(season,20).replace("/","-")||seasonOfDate(new Date().toISOString().slice(0,10)),at=stamp(now)||new Date().toISOString();let events=0,records=0;
book.events=book.events.map(e=>{if(e.archived||(e.season||seasonOfDate(e.date))!==target)return e;events++;const next={...clone(e),archived:true,updatedAt:at};stampLocalEdit(e,next,at);return normalizeGestaoEvent(next);});
GESTAO_COLLECTIONS.forEach(name=>{if(name==="audit"||name==="myTeams")return;book[name]=book[name].map(r=>{if(r.archived||(r.season||seasonOfDate(recordDate(r)))!==target)return r;records++;const next={...clone(r),archived:true,updatedAt:at};stampLocalEdit(r,next,at);return normalizeGestaoRecord(next);});});
appendGestaoAudit(book,gestaoAuditEntry("arquivar","gestao",{id:"epoca-"+target,title:"Arquivar época "+target,season:target},at,deviceId,`eventos ${events} · registos ${records}`));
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
selectedEscaloesOf(store).forEach(escalao=>{
  const monday=gestaoWeekMonday(when),sunday=gestaoAddDays(monday,6);
  gestaoOccurrences(store,monday,sunday,{includeFap:true})
    .filter(o=>escalaoEq(o.escalao,escalao)&&inSel(store,o)&&o.status!=="cancelado")
    .forEach(o=>{const c=o.counts||gestaoCounts(o.participants);
      const n=c.intencao["nao-respondeu"]||0;
      if(n)add({escalao,kind:"nao-respondidas",title:"Não responderam",
        detail:`${o.date} · ${o.title} · ${n}/${c.intencaoDenominador??c.convocadas} com intenção registada (${pctOf(n,c.intencaoDenominador??c.convocadas)}%)`,
        refTab:"agenda",refId:o.eventId||o.occurrenceId,
        occurrenceId:o.occurrenceId,date:o.date,
        numerator:n,denominator:c.intencaoDenominador??c.convocadas,
        pct:pctOf(n,c.intencaoDenominador??c.convocadas)});});
  gestaoRepeatedAbsences(store,escalao,when).forEach(r=>{
    add({escalao,kind:"faltas-repetidas",title:"Faltas repetidas",
      detail:`${r.nome} · ${r.faltas}/${r.presencaDenominador||r.convocadas} presenças registadas (${r.pct}%) em 28 dias · justificadas ${r.justificadas||0} · injustificadas ${r.injustificadas||0} · ${r.dates.join(", ")}`,
      refTab:"agenda",refId:r.cipa||r.lastOccurrenceId,
      occurrenceId:r.lastOccurrenceId,date:r.lastDate,cipa:r.cipa,nome:r.nome,
      numerator:r.faltas,denominator:r.presencaDenominador||r.convocadas,pct:r.pct});});});
g.availability.filter(r=>!r.archived&&inSel(store,r)).forEach(r=>{
  const st=availabilityStatusOf(r),start=dateOnly(r.start)||r.date||"",
    end=dateOnly(r.end)||"";
  if(st==="fechado"){
    if(!end&&!r.returnDate)add({escalao:r.escalao,kind:"episodio-fecho",
      title:"Episódio sem fecho",
      detail:r.nome+" · fechar com data",
      refTab:"disponibilidade",refId:r.id,date:recordDate(r),
      cipa:r.cipa,nome:r.nome});
    return;}
  if(start&&start>when)return; // episodio futuro ainda nao activo
  if(end&&end<when){add({escalao:r.escalao,kind:"episodio-fecho",
    title:"Episódio por fechar",detail:r.nome+" · fim "+end+" · confirmar fecho/estado",
    refTab:"disponibilidade",refId:r.id,date:end,cipa:r.cipa,nome:r.nome});return;}
  if(r.returnDate&&r.returnDate<when)add({escalao:r.escalao,kind:"retorno",
    title:"Retorno vencido",detail:r.nome+" · previsto "+r.returnDate+" · confirmar estado",
    refTab:"disponibilidade",refId:r.id,date:r.returnDate,
    cipa:r.cipa,nome:r.nome});
  else if(st!=="disponivel"&&!r.returnDate&&!end)
    add({escalao:r.escalao,kind:"limitacao",
      title:AVAILABILITY_LABELS[st]+" sem data de retorno",
      detail:r.nome+" · definir retorno",
      refTab:"disponibilidade",refId:r.id,date:recordDate(r),
      cipa:r.cipa,nome:r.nome});
  if(st!=="disponivel"&&!r.restriction)
    add({escalao:r.escalao,kind:"limitacao",
      title:"Restrição por definir",
      detail:r.nome+" · "+AVAILABILITY_LABELS[st]+" sem restrição",
      refTab:"disponibilidade",refId:r.id,date:recordDate(r),
      cipa:r.cipa,nome:r.nome});});
(store?.recuperacao?.records||[]).filter(r=>dateOnly(r.date)&&
  r.date<=when&&r.date>=gestaoAddDays(when,-3)&&
  inSel(store,r)&&(r.availability==="indisponivel"||r.availability==="limitada"||
   r.readiness==="nao-pronta"))
  .forEach(r=>add({escalao:r.escalao,kind:"recuperacao",
    title:"Recuperação sinaliza limitação",
    detail:r.nome+" · "+r.date+" · confirmar disponibilidade",
    refTab:"disponibilidade",refId:"",date:r.date,cipa:r.cipa,nome:r.nome}));
g.operation.filter(r=>!r.archived&&inSel(store,r)&&r.status!=="fechado"&&r.status!=="devolvido")
  .forEach(r=>{const due=r.dueDate||r.date;
  const who=r.nome?r.nome+" · ":"";
  if(r.kind==="documento-admin"){
    const days=r.alertDays??Number(g.settings?.documentoAlertaDias??30);
    if(due&&due<when)add({escalao:r.escalao,kind:"documento",
      title:"Documento expirado",detail:who+r.title+" · validade "+due,
      refTab:"operacao",refId:r.id,date:due,cipa:r.cipa,nome:r.nome});
    else if(due&&due<=gestaoAddDays(when,days))
      add({escalao:r.escalao,kind:"documento",title:"Documento a expirar",
        detail:who+r.title+" · validade "+due+" (alerta "+days+" dias)",
        refTab:"operacao",refId:r.id,date:due,cipa:r.cipa,nome:r.nome});
    else if(!due)add({escalao:r.escalao,kind:"documento",
      title:"Documento sem validade",detail:who+r.title+" · sem validade",
      refTab:"operacao",refId:r.id,date:recordDate(r),cipa:r.cipa,nome:r.nome});
    return;}
  if(r.kind==="equipamento"){
    const out=(r.deliveredQty||0)-(r.returnedQty||0);
    if(out>0&&due&&due<when)add({escalao:r.escalao,kind:"equipamento",
      title:"Equipamento por devolver",
      detail:who+r.title+" · "+out+" por devolver · prazo "+due,
      refTab:"operacao",refId:r.id,date:due,cipa:r.cipa,nome:r.nome});
    return;}
  if(r.kind==="logistica"){
    const missing=[["transporte",r.transport],["refeição",r.meal],
      ["alojamento",r.lodging],["material",r.material],
      ["chegada",r.arrivalTime]].filter(([,v])=>!v).map(([k])=>k);
    if(missing.length&&due&&due<=gestaoAddDays(when,7))
      add({escalao:r.escalao,kind:"logistica",title:"Logística incompleta",
        detail:r.title+" · "+due+" · falta "+missing.join(", "),
        refTab:"operacao",refId:r.id,date:due,cipa:r.cipa,nome:r.nome});
    return;}
  if(due&&due<when)add({escalao:r.escalao,kind:"tarefa",
    title:"Tarefa atrasada",
    detail:r.title+" · prazo "+due+(r.responsible?" · "+r.responsible:""),
    refTab:"operacao",refId:r.id,date:due,cipa:r.cipa,nome:r.nome});
  else if(due&&due<=gestaoAddDays(when,7))
    add({escalao:r.escalao,kind:"tarefa",title:"Tarefa com prazo próximo",
      detail:r.title+" · prazo "+due+(r.responsible?" · "+r.responsible:""),
      refTab:"operacao",refId:r.id,date:due,cipa:r.cipa,nome:r.nome});});
selectedEscaloesOf(store).forEach(escalao=>{
  const monday=gestaoWeekMonday(when);
  const planned=gestaoPlannedLoad(store,escalao,monday,gestaoAddDays(monday,6));
  const threshold=Number(g.settings?.cargaLimiarSemanal??
    g.settings?.loadThresholdWeekly??2500);
  if(threshold>0&&planned.plannedLoad>threshold)
    add({escalao,kind:"carga",title:"Carga prevista alta",
      detail:"semana "+monday+" · carga prevista "+planned.plannedLoad+
        " > limiar "+threshold+" (min×intensidade, "+planned.sessions+
        " sessão(ões), "+planned.knownLoadSessions+" com carga conhecida)",
      refTab:"sessoes",refId:"",date:monday,
      numerator:planned.plannedLoad,denominator:threshold});});
selectedEscaloesOf(store).forEach(escalao=>{
  const latest=new Map();
  g.development.filter(r=>!r.archived&&r.kind==="teste"&&inSel(store,r)&&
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
g.conflicts.filter(c=>c.status!=="resolvido"&&((!c.teamEntityId&&!c.escalao)||inSel(store,c))).forEach(c=>{
  add({escalao:c.escalao||"",kind:"conflito",title:"Conflito de sincronização",
    detail:`${c.collection} · ${c.title||c.recordId} · campo ${c.field}`,
    refTab:"arquivo",refId:c.id,occurrenceId:"",
    date:(c.detectedAt||"").slice(0,10)});});
const resolved=g.settings?.alertResolutions||{};
const keyOf=a=>[a.kind,a.escalao,a.refId||a.occurrenceId||"",a.date||""].join("|");
return alerts.filter(a=>!resolved[keyOf(a)])
  .sort((a,b)=>String(a.date||"9999").localeCompare(String(b.date||"9999"))||
  a.escalao.localeCompare(b.escalao,"pt")||a.title.localeCompare(b.title,"pt"));}
const {gestaoCoverage,gestaoWeeklyReport}=createGestaoCobertura({
normalizeGestao,normalizeEscalao,escalaoEq,recordDate,keyText,pctOf,
gestaoAddDays,gestaoWeekMonday,gestaoOccurrences,gestaoWeekSummary,
gestaoPlannedLoad,gestaoAlerts,availabilityStatusOf,inSel,selectedTeamsOf});
const {gestaoCsv,gestaoCsvAll,parseGestaoCsvPreview,parseGestaoCsv}=
  createGestaoCsv({text,keyText,dateOnly,stampOrDate,numOrNull,
    normalizeGestaoRecord,normalizeGestaoEvent,gestaoOf,GESTAO_COLLECTIONS,
    GESTAO_RECORD_STRUCTURED_FIELDS,STRUCTURED_VALUE_FIELDS});
return {gestaoAvailabilityStatus, gestaoAvailabilityForOccurrence, gestaoSessionLoad, gestaoAthleteLoad, gestaoSessionCopy, gestaoDevelopmentSeries, gestaoComparison, gestaoLibrarySearch, gestaoBestAttempt, gestaoDirection, gestaoRepeatedAbsences, gestaoPlannedLoad, gestaoIndividualReport,
gestaoCommunicationText, gestaoArchiveSeason, gestaoAlerts, gestaoCoverage, gestaoWeeklyReport, gestaoCsv, gestaoCsvAll, parseGestaoCsvPreview, parseGestaoCsv};
}
