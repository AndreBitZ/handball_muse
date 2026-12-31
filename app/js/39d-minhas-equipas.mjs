// As minhas equipas por época: relação época x teamEntityId existente.
// Não cria nem copia equipa/plantel; sugestões nunca são assumidas.
import { normalizeEscalao } from "./00f-ecra-escalao.mjs?v=v8.162.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.162.0";
export function createMyTeams(deps){
const {text,keyText,seasonOfDate,shortHash,normalizeGestao,GESTAO_COLLECTIONS}=deps;
// As minhas equipas: relacao epoca x teamEntityId ja existente. Nao cria
// nem copia equipa/plantel; remover grava tombstone em deletedRecords.
function gestaoSeasonFor(store,today){
const saved=text(store?.gestao?.settings?.myTeamsSeason,20).replace("/","-");
if(/^\d{4}-\d{2}$/.test(saved))return saved;
const d=text(today,10)||new Date().toISOString().slice(0,10);
return seasonOfDate(d);}
function myTeamRecordId(season,teamEntityId){
return "minha-"+text(season,20).replace("/","-")+"-"+shortHash(String(teamEntityId||""));}
function myTeamsForSeason(gestao,season){
const book=normalizeGestao(gestao),epoca=text(season,20).replace("/","-");
return (book.myTeams||[]).filter(r=>r.season===epoca)
.sort((a,b)=>(b.primary?1:0)-(a.primary?1:0)||
 String(a.teamEntityName||a.teamName).localeCompare(String(b.teamEntityName||b.teamName),"pt"));}
function myTeamIdsForSeason(gestao,season){
return myTeamsForSeason(gestao,season).map(r=>r.teamEntityId).filter(Boolean);}
// Equipa activa: uma so, partilhada Gestao/Coach OS, persistida neste
// aparelho por epoca. Sincroniza SO com As minhas equipas (configuracao
// do treinador): abrir jogo/equipa/atleta/calendario/deep link nunca a
// muda. Actual = inicio<=referencia<=fim (vazio=aberto); referencia e
// hoje limitado a epoca escolhida. Futura/terminada sai das opcoes sem
// apagar configuracao nem historico.
const ACTIVE_TEAM_KEY="hmActiveTeamBySeason";
const escActive=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ROLE_LABELS={principal:"Treinador principal",adjunto:"Adjunto",
preparador:"Preparador físico",analista:"Analista",outra:"Outra função"};
function seasonRefDate(season,today){
const epoca=text(season,20).replace("/","-"),y=+epoca.slice(0,4);
const d=text(today,10)||new Date().toISOString().slice(0,10);
if(!y)return d;
const start=y+"-07-01",end=(y+1)+"-06-30";
return d<start?start:d>end?end:d;}
function currentMyTeamsForSeason(gestao,season,today){
const ref=seasonRefDate(season,today);
return myTeamsForSeason(gestao,season).filter(r=>
 (!r.startDate||r.startDate<=ref)&&(!r.endDate||r.endDate>=ref));}
function activeTeamChoices(){
try{const raw=globalThis.localStorage?.getItem(ACTIVE_TEAM_KEY);
const parsed=raw?JSON.parse(raw):{};return parsed&&typeof parsed==="object"&&!Array.isArray(parsed)?parsed:{};}
catch{return {};}}
function setActiveTeamForSeason(season,teamEntityId){
const epoca=text(season,20).replace("/","-"),id=text(teamEntityId,160);
if(!epoca)return false;
try{const choices=activeTeamChoices();
if(id)choices[epoca]=id;else delete choices[epoca];
globalThis.localStorage?.setItem(ACTIVE_TEAM_KEY,JSON.stringify(choices));return true;}
catch{return false;}}
function activeTeamForSeason(gestao,season,today){
const rows=currentMyTeamsForSeason(gestao,season,today);if(!rows.length)return null;
const epoca=text(season,20).replace("/","-");
return rows.find(r=>r.teamEntityId===activeTeamChoices()[epoca])||rows[0];}
// Reconcilia a escolha guardada com a configuracao actual: manual
// valida fica intacta; invalida/ausente passa a principal/primeira
// actual (ou nenhuma). E o unico caminho automatico.
function syncActiveTeamForSeason(gestao,season,today){
const active=activeTeamForSeason(gestao,season,today);
const epoca=text(season,20).replace("/","-");
if(activeTeamChoices()[epoca]!==(active?.teamEntityId||""))
 setActiveTeamForSeason(epoca,active?.teamEntityId||"");
return active;}
function activeTeamsForSeason(gestao,season,today){
const active=activeTeamForSeason(gestao,season,today);return active?[active]:[];}
function activeTeamSelectorHtml(gestao,season,today){
const rows=currentMyTeamsForSeason(gestao,season,today);
const active=syncActiveTeamForSeason(gestao,season,today);
if(!rows.length)return `<section class="activeTeamPicker isEmpty" aria-label="Equipa a trabalhar">
<div><span>Equipa a trabalhar</span><strong>Sem equipa actual</strong>
<small>Sincronizado com As minhas equipas: nenhuma equipa de treinador actual nesta época (por começar, terminada ou por configurar). Configuração e histórico ficam preservados.</small></div></section>`;
return `<section class="activeTeamPicker" aria-label="Equipa a trabalhar">
<div class="activeTeamIntro"><span>Equipa a trabalhar</span>
<strong>${escActive(active.teamEntityName||active.teamName)}</strong>
<small>Sincronizado com As minhas equipas ${escActive(text(season,20))}: só equipas actuais de treinador; escolhe manualmente entre elas.</small></div>
<div class="hm-btn activeTeamOptions" role="group" aria-label="Escolher equipa a trabalhar">
${rows.map(r=>`<button type="button" class="hm-btn activeTeamOption${r.teamEntityId===active.teamEntityId?" isActive":""}"
 data-active-team="${escActive(r.teamEntityId)}" aria-pressed="${r.teamEntityId===active.teamEntityId}">
 <b>${escActive(r.teamEntityName||r.teamName)}</b><small>${escActive(r.escalao)} · ${escActive(ROLE_LABELS[r.role]||r.role||"")}${r.primary?" · principal":""}${r.startDate?" · desde "+escActive(r.startDate):""}${r.endDate?" · até "+escActive(r.endDate):""}</small></button>`).join("")}
</div></section>`;}
function gestaoRecordInSelection(record,selection){
const rows=Array.isArray(selection)?selection:[];
if(!rows.length)return false;
return rows.some(r=>r.season===record?.season&&
 ((r.teamEntityId&&record?.teamEntityId&&r.teamEntityId===record.teamEntityId)||
  (!record?.teamEntityId&&r.teamName&&record?.teamName&&
   keyText(r.teamName)===keyText(record.teamName)&&
   normalizeEscalao(r.escalao)===normalizeEscalao(record.escalao))));}
function gestaoOutsideSelection(gestao,season){
const book=normalizeGestao(gestao),selection=myTeamsForSeason(book,season);
const counts={events:0,total:0,byCollection:{}};
const count=(name,rows)=>{const n=(rows||[]).filter(r=>
  (!season||r.season===season)&&!gestaoRecordInSelection(r,selection)).length;
  counts.byCollection[name]=n;counts.total+=n;return n;};
counts.events=count("events",book.events);
GESTAO_COLLECTIONS.filter(n=>n!=="myTeams"&&n!=="audit")
.forEach(n=>count(n,book[n]));
return {...counts,selection};}
function suggestedMyTeams(store,season){
const epoca=text(season,20).replace("/","-");
const selected=new Set(myTeamIdsForSeason(store?.gestao,epoca));
const org=store?.organizacao?.teams?store.organizacao:
  HandballOrganization.deriveOrganization(store||{});
const reasons=new Map();
const add=(team,reason)=>{if(!team?.id||selected.has(team.id))return;
  if(epoca&&team.seasons?.length&&!team.seasons.includes(epoca))return;
  if(!reasons.has(team.id))reasons.set(team.id,{team,reasons:[]});
  const row=reasons.get(team.id);
  if(!row.reasons.includes(reason))row.reasons.push(reason);};
const mine=text(store?.minhaEquipa,100);
(org.teams||[]).forEach(t=>{if(mine&&(keyText(t.clubName)===keyText(mine)||
  (t.aliases||[]).some(a=>keyText(a)===keyText(mine))))
  add(t,"clube guardado em A minha equipa");});
const byId=new Map((org.teams||[]).map(t=>[t.id,t]));
(normalizeGestao(store?.gestao).events||[]).filter(e=>e.season===epoca)
.forEach(e=>add(byId.get(e.teamEntityId),"já tem eventos de gestão nesta época"));
(store?.treinos||[]).filter(t=>!epoca||t.season===epoca)
.forEach(t=>add(byId.get(t.teamEntityId),"já tem treinos registados"));
return [...reasons.values()].sort((a,b)=>
 String(a.team.name).localeCompare(String(b.team.name),"pt"));}
return {gestaoSeasonFor,myTeamRecordId,myTeamsForSeason,
myTeamIdsForSeason,currentMyTeamsForSeason,activeTeamForSeason,
activeTeamsForSeason,setActiveTeamForSeason,syncActiveTeamForSeason,
activeTeamSelectorHtml,gestaoRecordInSelection,
gestaoOutsideSelection,suggestedMyTeams};
}
