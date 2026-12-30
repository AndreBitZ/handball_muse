// As minhas equipas por época: relação época x teamEntityId existente.
// Não cria nem copia equipa/plantel; sugestões nunca são assumidas.
import { normalizeEscalao } from "./00f-ecra-escalao.mjs?v=v8.152.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.152.0";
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
// Equipa activa: uma só no momento, partilhada Gestão/Coach OS e
// persistida neste aparelho por época; não altera As minhas equipas.
const ACTIVE_TEAM_KEY="hmActiveTeamBySeason";
const escActive=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function activeTeamChoices(){
try{const raw=globalThis.localStorage?.getItem(ACTIVE_TEAM_KEY);
const parsed=raw?JSON.parse(raw):{};return parsed&&typeof parsed==="object"&&!Array.isArray(parsed)?parsed:{};}
catch{return {};}}
function setActiveTeamForSeason(season,teamEntityId){
const epoca=text(season,20).replace("/","-"),id=text(teamEntityId,160);
if(!epoca||!id)return false;
try{const choices=activeTeamChoices();choices[epoca]=id;
globalThis.localStorage?.setItem(ACTIVE_TEAM_KEY,JSON.stringify(choices));return true;}
catch{return false;}}
function activeTeamForSeason(gestao,season){
const rows=myTeamsForSeason(gestao,season);if(!rows.length)return null;
const epoca=text(season,20).replace("/","-");
return rows.find(r=>r.teamEntityId===activeTeamChoices()[epoca])||rows[0];}
function activeTeamsForSeason(gestao,season){
const active=activeTeamForSeason(gestao,season);return active?[active]:[];}
function activeTeamSelectorHtml(gestao,season){
const rows=myTeamsForSeason(gestao,season),active=activeTeamForSeason(gestao,season);
if(!rows.length)return `<section class="activeTeamPicker isEmpty" aria-label="Equipa a trabalhar">
<div><span>Equipa a trabalhar</span><strong>Sem equipa seleccionada</strong>
<small>Configura primeiro As minhas equipas nesta época; nenhuma equipa é assumida.</small></div></section>`;
return `<section class="activeTeamPicker" aria-label="Equipa a trabalhar">
<div class="activeTeamIntro"><span>Equipa a trabalhar</span>
<strong>${escActive(active.teamEntityName||active.teamName)}</strong>
<small>Só esta equipa aparece aqui. As outras continuam configuradas e guardadas.</small></div>
<div class="hm-btn activeTeamOptions" role="group" aria-label="Escolher equipa a trabalhar">
${rows.map(r=>`<button type="button" class="hm-btn activeTeamOption${r.teamEntityId===active.teamEntityId?" isActive":""}"
 data-active-team="${escActive(r.teamEntityId)}" aria-pressed="${r.teamEntityId===active.teamEntityId}">
 <b>${escActive(r.teamEntityName||r.teamName)}</b><small>${escActive(r.escalao)}${r.primary?" · principal":""}</small></button>`).join("")}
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
myTeamIdsForSeason,activeTeamForSeason,activeTeamsForSeason,
setActiveTeamForSeason,activeTeamSelectorHtml,gestaoRecordInSelection,
gestaoOutsideSelection,suggestedMyTeams};
}
