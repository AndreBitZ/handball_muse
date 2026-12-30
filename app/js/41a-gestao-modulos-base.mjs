// handball_muse gestao modulos: base partilhada (estado/helpers) dos
// dominios 41 (sessoes/disponibilidade/desenvolvimento), 41b
// (biblioteca/quadro) e 41c (operacao/comunicacao/relatorios/arquivo).
// Extraido de 41-gestao-modulos-ui.mjs sem mudar comportamento/API.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.152.0";
import { escHtml, semAcentos, seasonOf, mostrarMensagem, confirmarNaApp } from "./01-utils-xg.mjs?v=v8.152.0";
import { HandballGestao, gestaoAlerts, gestaoCoverage, gestaoWeeklyReport,
gestaoCsv, parseGestaoCsv, gestaoAddDays, gestaoOccurrences, gestaoWeekMonday,
gestaoWeekSummary, gestaoConvocatoriaText } from "./39-gestao.mjs?v=v8.152.0";
// Helpers novos do domínio (outro agente): namespace + fallback defensivo
// local enquanto não existirem; quando existirem, o resultado do domínio
// (validado por forma) manda.
import * as GestaoDomain from "./39-gestao.mjs?v=v8.152.0";
export const domainFn=(name,...args)=>{
try{const fn=GestaoDomain[name]||GestaoDomain.HandballGestao?.[name];
  if(typeof fn==="function")return fn(...args);}catch{}
try{const fn=HandballGestao?.[name];
  return typeof fn==="function"?fn(...args):undefined;}catch{return undefined;}};
export const save=(...a)=>callModule("save",...a);
export const renderGestaoTab=(...a)=>callModule("renderGestaoTab",...a);
export const gestaoPdfBlob=(...a)=>callModule("gestaoPdfBlob",...a);
export const winAnsiBytes=(...a)=>callModule("winAnsiBytes",...a);
export const openGestaoOccurrence=(...a)=>callModule("openGestaoOccurrence",...a);
export const rosterForTeam=(...a)=>callModule("rosterForTeam",...a);
export const todayIso=()=>{const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10);};
export const uid=p=>p+"-"+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
export const ESCALOES=["Sénior","Sub18","Sub16","Sub14","Sub12"]
.flatMap(b=>["Feminino","Masculino","Misto"].map(g=>b+" "+g));
export function selectedSeason(){
const saved=String(ctx.store.gestao?.settings?.myTeamsSeason||"");
return /^\d{4}-\d{2}$/.test(saved)?saved:seasonOf(todayIso());}
export function configuredTeams(){return HandballGestao.myTeamsForSeason(
  ctx.store.gestao,selectedSeason());}
export function selectedTeams(){const rows=HandballGestao.activeTeamsForSeason(
  ctx.store.gestao,selectedSeason());syncActiveState(rows[0]?.teamEntityId||"");return rows;}
function syncActiveState(id){
if(S.activeTeamId===id)return;const first=S.activeTeamId==null;S.activeTeamId=id;
if(first)return;
S.editingModule=null;S.sessionBlocks=null;S.devAttempts=null;
S.checklistItems=null;S.sessionParticipants=null;S.focusProvenance=null;
S.boardId=null;S.boardFrame=0;S.boardSelected=-1;
S.libraryFilters={...S.libraryFilters,escalao:"",season:""};
S.devView={athlete:"",indicator:"",escalao:"",position:""};
S.commView={kind:"plano-semanal",escalao:"",group:"",text:"",
  occurrenceId:"",templateId:"",recordId:"",channel:"WhatsApp"};
S.reportAthlete="";S.highlightRecord=null;S.moduleFilter=null;
S.duplicateWeekEscalao="";S.availabilityFilters={escalao:"",status:"",q:"",history:false};}
export function selectedEscaloes(){const teams=selectedTeams();
  const primary=teams.find(t=>t.primary)||teams[0];
  return [...new Set([primary?.escalao,...teams.map(t=>t.escalao)].filter(Boolean))];}
export function ensureSelectedEscalao(value){
  const list=selectedEscaloes();
  return list.includes(value)?value:(list[0]||"");}
export function inSelection(row){return HandballGestao
  .gestaoRecordInSelection(row,selectedTeams());}
export function visibleRows(rows){return (rows||[]).filter(r=>
  r.season===selectedSeason()&&inSelection(r));}
export const GESTAO_MODULE_TABS=Object.freeze([
["sessoes","Sessões"],["disponibilidade","Disponibilidade"],["desenvolvimento","Desenvolvimento"],
["biblioteca","Biblioteca"],["quadro","Quadro táctico"],["operacao","Operação"],
["comunicacao","Comunicação"],["relatorios","Relatórios"],["arquivo","Arquivo"]]);
export const LIBRARY_CATEGORIES=["Aquecimento","Alongamentos/mobilidade","Técnica individual",
"Táctica colectiva","Guarda-redes","Condição física/força","Pré-época","Testes","Prevenção","Recuperação",
"Gestos técnicos","Modelo de jogo","Plano de adversário","Reunião","Relatório","Regulamento","Apresentação","Outro"];
export const DEV_AREAS=["técnica","táctica","físico","GR","comportamento"];
export const TEST_TYPES=["salto","sprint","direccao","forca","resistencia","remate","outro"];
export const POSITIONS=["GR","Ponta Esq","Ponta Dir","Lateral Esq","Lateral Dir","Central","Pivot","Universal"];
export const BLOCK_TYPES=["diálogo","aquecimento","técnica","táctica","GR","força/condição",
"jogo reduzido","retorno à calma","outro"];
export const BLOCK_STATES=["planeado","feito","alterado","omitido"];
export const SCALES=["1-5","1-10","%","segundos","metros","kg","repetições","cm","outra"];
export const CONFIG={
sessoes:{collection:"sessions",title:"Sessões e microciclo (Session Builder)",kinds:["sessao","microciclo","plano-individual"],
 fields:[["objective","Objectivo / foco"],["phase","Fase microciclo (MD-4…MD+2)"],["durationMin","Duração prevista min","number"],["intensity","Intensidade prevista 0-10","number"],["notes","Notas / previsto vs realizado","textarea"]]},
disponibilidade:{collection:"availability",title:"Disponibilidade e retorno",kinds:["lesao","doenca","outro"],
 fields:[["zone","Zona"],["restriction","Restrição prática"],["returnDate","Retorno previsto","date"],["notes","Nota curta, sem diagnóstico","textarea"]]},
desenvolvimento:{collection:"development",title:"Desenvolvimento, avaliações e testes",kinds:["objectivo","avaliacao","teste","formulario"],
 fields:[["objective","Objectivo"],["indicator","Indicador"],["value","Valor registado (melhor tentativa recalcula)","number"],["unit","Unidade"],["protocol","Protocolo"],["dueDate","Prazo (objectivo)","date"],["notes","Comentário","textarea"]]},
biblioteca:{collection:"library",title:"Biblioteca de exercícios e documentos",kinds:["exercicio","documento","modelo-jogo","plano-adversario","reuniao","relatorio","regulamento","apresentacao"],
 fields:[["objective","Objectivo"],["positions","Posições"],["athletes","Nº atletas","number"],["space","Espaço"],["material","Material"],["durationMin","Duração min","number"],["intensity","Intensidade 0-10","number"],["description","Descrição","textarea"],["url","URL Drive/documento HTTPS"],["tags","Etiquetas (separadas por vírgula)"]]},
operacao:{collection:"operation",title:"Operação do plantel",kinds:["documento-admin","equipamento","tarefa","checklist","logistica"],
 fields:[["documentType","Tipo de documento (sem número)"],["dueDate","Validade / prazo","date"],["alertDays","Alerta validade (dias antes)","number"],["quantity","Quantidade total","number"],["size","Tamanho"],["deliveredQty","Entregue (qtd)","number"],["deliveredAt","Data entrega","date"],["returnedQty","Devolvido (qtd)","number"],["returnedAt","Data devolução","date"],["transport","Transporte (logística)"],["meal","Refeição (logística)"],["lodging","Alojamento (logística)"],["material","Material (logística)"],["arrivalTime","Hora de chegada","time"],["notes","Notas (checklist usa linhas [ ]/[x] abaixo)","textarea"]]},
comunicacao:{collection:"communications",title:"Comunicação sem contas",kinds:["anuncio","modelo","registo-envio"],
 fields:[["channel","Canal: WhatsApp/email/cópia/PDF/partilha"],["group","Grupo"],["sentAt","Enviado em","date"],["message","Texto / modelo","textarea"],["notes","Nota; sem confirmação de leitura","textarea"]]}
};
// Estado partilhado dos modulos de gestao (antes lets no ficheiro unico).
// S.<nome> substitui as variaveis soltas; identidade/objectos iguais.
export const S={editingModule:null,sessionBlocks:null,devAttempts:null,checklistItems:null,
boardId:null,boardFrame:0,boardPlaying:null,boardSelected:-1,boardCourt:"inteiro",
libraryFilters:{q:"",category:"",kind:"",escalao:"",favourite:false,archived:false,season:""},
devView:{athlete:"",indicator:"",escalao:"",position:""},
showArchived:{desenvolvimento:false,biblioteca:false,quadro:false},
commView:{kind:"plano-semanal",escalao:"",group:"",text:"",occurrenceId:"",templateId:"",recordId:"",channel:"WhatsApp"},
reportAthlete:"",archiveView:{collection:"development",season:"",preview:null,csvText:""},
devCsvPreview:null,highlightRecord:null,moduleFilter:null,
sessionParticipants:null,focusProvenance:null,duplicateWeekEscalao:"",activeTeamId:null,
availabilityFilters:{escalao:"",status:"",q:"",history:false}};
export { ctx, registerModule, escHtml, semAcentos, seasonOf, mostrarMensagem, confirmarNaApp, HandballGestao, gestaoAlerts, gestaoCoverage, gestaoWeeklyReport, gestaoCsv, parseGestaoCsv, gestaoAddDays, gestaoOccurrences, gestaoWeekMonday, gestaoWeekSummary, gestaoConvocatoriaText };
export function book(){return /** @type {any} */ (HandballGestao.normalizeGestao(ctx.store.gestao));}
export function persist(next){
ctx.mutateStore(ctx.domainActions.GESTAO_UPDATED,store=>{
store.gestao=HandballGestao.normalizeGestao(next);store.pendingDriveSync=true;
},{snapshotKeys:["gestao"],validate:"gestao"});save({touchGame:false});renderGestaoTab();}
export function persistSettings(settings){
const next=book();next.settings={...(next.settings||{}),...settings};
try{localStorage.setItem("gestaoSettings",JSON.stringify(next.settings));}catch{}
persist(next);}
export function readSettings(){
let local={};try{local=JSON.parse(localStorage.getItem("gestaoSettings")||"{}");}catch{}
const fromBook=book().settings;
return {...(local&&typeof local==="object"?local:{}),
  ...(fromBook&&typeof fromBook==="object"?fromBook:{})};}
export function download(name,content,type="text/plain"){
const blob=content instanceof Blob?content:new Blob([content],{type});
const url=URL.createObjectURL(blob),a=document.createElement("a");
a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
setTimeout(()=>URL.revokeObjectURL(url),1000);}
export async function copyText(textValue){
try{await navigator.clipboard.writeText(textValue);mostrarMensagem("Texto copiado.");}
catch{download("gestao.txt",textValue);mostrarMensagem("Cópia bloqueada; descarreguei texto.");}}
export const athleteKeyOf=p=>p?.cipa?"cipa:"+p.cipa:
  "num:"+(p?.numero??"")+":"+semAcentos(p?.nome||"").toLowerCase();
export function athleteOptions(){
const byKey=new Map();
const add=p=>{if(!p?.nome)return;const k=athleteKeyOf(p);
  const prev=byKey.get(k);
  if(!prev)byKey.set(k,{cipa:p.cipa||"",numero:p.numero??null,
    nome:semAcentos(p.nome),posicao:p.posicao||p.position||"",
    escalao:p.escalao||"",teamName:p.teamName||"",
    teamEntityId:p.teamEntityId||"",escaloes:p.escalao?[p.escalao]:[]});
  else if(p.escalao&&!prev.escaloes.includes(p.escalao))prev.escaloes.push(p.escalao);};
Object.values(ctx.store.atletas||{}).forEach(a=>{
  const insc=(a.inscricoes||[]).find(i=>inSelection({season:i.epoca||i.season,
    teamEntityId:i.teamEntityId,teamName:i.equipa||i.teamName,escalao:i.escalao}));
  const legacy=!(a.inscricoes||[]).length&&inSelection({season:selectedSeason(),
    teamName:a.teamName,escalao:a.escalao});
  if(!insc&&!legacy)return;
  add({cipa:a.cipa,numero:insc?.numero??a.numero,nome:a.nomeCurto||a.nome,
    posicao:insc?.posicao||a.posicao,escalao:selectedTeams()[0]?.escalao||a.escalao,
    teamName:selectedTeams()[0]?.clubName||a.teamName,
    teamEntityId:selectedTeams()[0]?.teamEntityId||""});});
selectedTeams().forEach(team=>{
  try{(rosterForTeam(team.clubName||team.teamName,selectedSeason(),team.escalao)||[])
    .forEach(p=>add({cipa:p[2],numero:p[0],nome:p[1],escalao:team.escalao,
      teamName:team.clubName||team.teamName,teamEntityId:team.teamEntityId}));}catch{}});
visibleRows(book().events||[]).forEach(e=>(e.participants||[]).forEach(p=>add({...p,
  escalao:e.escalao,teamName:e.teamName,teamEntityId:e.teamEntityId})));
return [...byKey.values()].sort((a,b)=>a.nome.localeCompare(b.nome,"pt"));}
export function playbookPlays(){return (ctx.store.playbook?.plays||[])
  .filter(p=>p&&p.name&&inSelection({...p,season:p.season||selectedSeason()}))
  .slice().sort((a,b)=>a.name.localeCompare(b.name,"pt"));}
export function eventOptions(){
try{return visibleRows(gestaoOccurrences(ctx.store,gestaoAddDays(todayIso(),-60),
  gestaoAddDays(todayIso(),240),{includeFap:true}));}catch{return[];}}
export function trainingOptions(){return (ctx.store.treinos||[])
  .filter(t=>t&&t.id&&!(ctx.store.deletedTreinos||{})[t.id]&&inSelection(t))
  .slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));}
export function attachOptions(){
const g=book(),out=[];
visibleRows(g.sessions).filter(r=>!r.archived).forEach(r=>out.push(
  {value:"sessao:"+r.id,label:"Sessão · "+r.date+" · "+r.title+" · "+r.escalao}));
eventOptions().forEach(o=>out.push({value:"evento:"+o.occurrenceId,
  label:(o.type==="jogo"?"Jogo/pacote · ":"Evento · ")+o.date+" · "+o.title+" · "+o.escalao}));
visibleRows(g.library).filter(r=>!r.archived).forEach(r=>out.push(
  {value:"biblioteca:"+r.id,label:"Biblioteca · "+r.title+" · "+(r.category||r.kind)+" · "+r.escalao}));
trainingOptions().forEach(t=>out.push({value:"treino:"+t.id,
  label:"Treino registado · "+t.date+" · "+(t.focus||"treino")+" · "+t.escalao}));
athleteOptions().forEach(a=>out.push({value:"atleta:"+athleteKeyOf(a),
  label:"Atleta · "+(a.numero??"—")+" "+a.nome+(a.escalao?" · "+a.escalao:"")}));
selectedTeams().forEach(t=>out.push({value:"equipa:"+t.teamEntityId,label:"Equipa · "+(t.teamEntityName||t.teamName)}));
playbookPlays().forEach(p=>out.push({value:"playbook:"+p.id,
  label:"Playbook · "+p.name+" · "+(p.escalao||"")}));
visibleRows(g.boards).filter(r=>!r.archived).forEach(r=>out.push(
  {value:"quadro:"+r.id,label:"Quadro · "+r.title+" · "+r.escalao}));
return out;}
export function attachSelectHtml(id,current,label){
const options=attachOptions();
const known=options.some(o=>o.value===current);
return `<label>${escHtml(label)}<select id="${id}">
  <option value="">Sem ligação</option>
  ${current&&!known?`<option value="${escHtml(current)}" selected>${escHtml(current)}</option>`:""}
  ${options.map(o=>`<option value="${escHtml(o.value)}" ${o.value===current?"selected":""}>${escHtml(o.label)}</option>`).join("")}
  </select></label>`;}
export function athleteSelectHtml(id,current,escalao){
const all=athleteOptions();
const options=escalao?[...all.filter(a=>!a.escaloes?.length||a.escaloes.includes(escalao)),
  ...all.filter(a=>a.escaloes?.length&&!a.escaloes.includes(escalao))]:all;
return `<label>Atleta (plantel / FAP)<select id="${id}">
  <option value="">Escolher atleta do plantel</option>
  ${options.map(a=>`<option value="${escHtml(athleteKeyOf(a))}" ${athleteKeyOf(a)===current?"selected":""}>
    ${a.numero??"—"} ${escHtml(a.nome)}${a.escalao?" · "+escHtml(a.escalao):""}${a.teamName?" · "+escHtml(a.teamName):""}</option>`).join("")}
  </select></label>
  <p class="hint">Selector a partir de atletas guardadas, plantéis FAP e plantel da equipa${escalao?" ("+escHtml(escalao)+")":""}. CIPA fica oculto.</p>`;}
// ---- blocos de sessão estruturados (texto pipe, compatível com o domínio) ----
// tipo|exercicio|min|series|grupos|material|intensidade|criterio|playbook|estado|minReal|intensidadeReal|ref
export function parseBlocks(textValue){
return String(textValue||"").split("\n").map(l=>l.trim()).filter(Boolean)
  .map(line=>{const p=line.split("|").map(x=>x.trim());
    return {type:p[0]||"outro",exercise:p[1]||"",minutes:Number(p[2])||0,
      series:p[3]||"",groups:p[4]||"",material:p[5]||"",
      intensity:Number(p[6])||0,criteria:p[7]||"",playbook:p[8]||"",
      state:BLOCK_STATES.includes(p[9])?p[9]:"planeado",
      actualMinutes:p[10]===""||p[10]==null?null:Number(p[10])||0,
      actualIntensity:p[11]===""||p[11]==null?null:Number(p[11])||0,
      ref:p[12]||""};});}
export function serializeBlocks(blocks){
return (blocks||[]).map(b=>[b.type,b.exercise,b.minutes||"",b.series,b.groups,
  b.material,b.intensity||"",b.criteria,b.playbook,b.state,
  b.actualMinutes??"",b.actualIntensity??"",b.ref].join(" | ")).join("\n");}
export function sessionLoadLocal(session){
const blocks=Array.isArray(session?.blocks)?session.blocks:parseBlocks(session?.blocks);
const plannedMin=blocks.reduce((n,b)=>n+(Number(b.minutes)||0),0)||
  Number(session?.durationMin)||0;
const planned=blocks.length?blocks.reduce((n,b)=>
  n+(b.intensity!=null&&b.intensity!==""?(Number(b.minutes)||0)*Number(b.intensity):0),0):
  plannedMin*(Number(session?.intensity)||0);
const done=blocks.filter(b=>["feito","alterado"].includes(b.state));
const actualMin=done.reduce((n,b)=>n+(b.actualMinutes??0),0);
const actual=done.reduce((n,b)=>n+(b.actualMinutes!=null&&b.actualIntensity!=null?
  b.actualMinutes*b.actualIntensity:0),0);
return {plannedMin,actualMin,planned:Math.round(planned),actual:Math.round(actual),
  blocks:blocks.length,done:done.length,
  omitted:blocks.filter(b=>b.state==="omitido").length};}
export function sessionLoad(session){
const fromDomain=domainFn("gestaoSessionLoad",session);
if(typeof fromDomain==="number"&&Number.isFinite(fromDomain))
  return {...sessionLoadLocal(session),planned:Math.round(fromDomain)};
if(fromDomain&&typeof fromDomain==="object"){
  const local=sessionLoadLocal(session);
  return {plannedMin:Number(fromDomain.plannedDurationMin??fromDomain.plannedMin??local.plannedMin),
    actualMin:Number(fromDomain.actualDurationMin??fromDomain.actualMin??0)||local.actualMin,
    planned:Math.round(Number(fromDomain.plannedLoad??fromDomain.planned??local.planned)),
    actual:Math.round(Number(fromDomain.actualLoad??fromDomain.actual??0)||local.actual),
    blocks:local.blocks,done:local.done,omitted:local.omitted};}
return sessionLoadLocal(session);}
export function availabilityStatusLocal(record,date){
if(!record)return "disponivel";
if(record.status==="fechado")return "disponivel";
if(record.returnDate&&date&&record.returnDate<=date)return "em-retorno";
return record.status||"limitada";}
export function availabilityStatus(record,date){
const fromDomain=record?.cipa?domainFn("gestaoAvailabilityStatus",book(),
  record.cipa,record.escalao,record.teamEntityId||"",date||todayIso()):undefined;
if(typeof fromDomain==="string"&&fromDomain)return fromDomain;
if(fromDomain&&typeof fromDomain==="object")
  return fromDomain.label||fromDomain.status||availabilityStatusLocal(record,date);
return availabilityStatusLocal(record,date);}
export function parseAttempts(textValue){
return String(textValue||"").split("\n").map(l=>l.trim()).filter(Boolean)
  .map(line=>{const p=line.split("|").map(x=>x.trim());
    return {value:p[0]||"",unit:p[1]||"",valid:p[2]!=="inválida"&&p[2]!=="invalida",
      note:p.slice(3).join(" | ")||""};});}
export function serializeAttempts(rows){
return (rows||[]).filter(r=>r.value!==""||r.note)
  .map(r=>[r.value,r.unit,r.valid?"válida":"inválida",r.note].join(" | ")).join("\n");}
export function parseChecklist(notes){
return String(notes||"").split("\n").map(l=>l.trim()).filter(Boolean)
  .map(line=>{const m=line.match(/^\[(x| )\]\s*(.*)$/i);
    return m?{done:m[1].toLowerCase()==="x",text:m[2]}:{done:false,text:line};});}
export function serializeChecklist(items){
return (items||[]).filter(i=>i.text.trim())
  .map(i=>(i.done?"[x] ":"[ ] ")+i.text.trim()).join("\n");}
export function fieldHtml(name,label,type,value){
if(type==="textarea")return `<label>${label}<textarea id="gm-${name}" rows="4">${escHtml(value||"")}</textarea></label>`;
return `<label>${label}<input id="gm-${name}" type="${type||"text"}" value="${escHtml(value??"")}"></label>`;}
export function blocksEditorHtml(){
const blocks=S.sessionBlocks||[];
const library=visibleRows(book().library).filter(r=>!r.archived);
const plays=playbookPlays();
return `<fieldset class="gestaoBlocks"><legend>Blocos da sessão (Session Builder)</legend>
<p class="hint">Adicionar, remover, arrastar (⠿) ou reordenar com ↑ ↓. Cada bloco liga a Biblioteca ou Playbook e regista previsto vs realizado.</p>
<div class="gestaoBlockList">${blocks.map((b,i)=>`
<article class="gestaoBlock" data-block-row="${i}" draggable="true">
  <header><b><span class="gestaoDragHandle" data-block-drag="${i}" title="Arrastar bloco" aria-label="Arrastar bloco ${i+1}">⠿</span> Bloco ${i+1}</b><span class="row">
    <button type="button" class="hm-btn" data-block-move="${i}:-1" aria-label="Mover bloco ${i+1} para cima" ${i===0?"disabled":""}>↑</button>
    <button type="button" class="hm-btn" data-block-move="${i}:1" aria-label="Mover bloco ${i+1} para baixo" ${i===blocks.length-1?"disabled":""}>↓</button>
    <button type="button" class="hm-btn" data-block-remove="${i}">Remover</button></span></header>
  <div class="filters">
  <label>Tipo<select data-block-field="type" data-block-index="${i}">
    ${BLOCK_TYPES.map(t=>`<option ${b.type===t?"selected":""}>${t}</option>`).join("")}</select></label>
  <label>Exercício<input data-block-field="exercise" data-block-index="${i}" value="${escHtml(b.exercise)}"></label>
  <label>Biblioteca / Playbook<select data-block-ref="${i}">
    <option value="">Sem ligação</option>
    <optgroup label="Biblioteca">${library.map(r=>`<option value="biblioteca:${escHtml(r.id)}" ${b.ref==="biblioteca:"+r.id?"selected":""}>${escHtml(r.title)} · ${escHtml(r.category||r.kind)}</option>`).join("")}</optgroup>
    <optgroup label="Playbook">${plays.map(p=>`<option value="playbook:${escHtml(p.id)}" ${b.ref==="playbook:"+p.id?"selected":""}>${escHtml(p.name)} · ${escHtml(p.escalao||"")}</option>`).join("")}</optgroup>
    </select></label>
  <label>Min previstos<input type="number" min="0" data-block-field="minutes" data-block-index="${i}" value="${escHtml(b.minutes||"")}"></label>
  <label>Séries/repetições<input data-block-field="series" data-block-index="${i}" value="${escHtml(b.series)}"></label>
  <label>Grupos/posições<input data-block-field="groups" data-block-index="${i}" value="${escHtml(b.groups)}"></label>
  <label>Material<input data-block-field="material" data-block-index="${i}" value="${escHtml(b.material)}"></label>
  <label>Intensidade prevista 0-10<input type="number" min="0" max="10" step="0.5" data-block-field="intensity" data-block-index="${i}" value="${escHtml(b.intensity||"")}"></label>
  <label>Critério de sucesso<input data-block-field="criteria" data-block-index="${i}" value="${escHtml(b.criteria)}"></label>
  <label>Estado<select data-block-field="state" data-block-index="${i}">
    ${BLOCK_STATES.map(s=>`<option ${b.state===s?"selected":""}>${s}</option>`).join("")}</select></label>
  <label>Min reais<input type="number" min="0" data-block-field="actualMinutes" data-block-index="${i}" value="${escHtml(b.actualMinutes??"")}"></label>
  <label>Intensidade real 0-10<input type="number" min="0" max="10" step="0.5" data-block-field="actualIntensity" data-block-index="${i}" value="${escHtml(b.actualIntensity??"")}"></label>
  </div></article>`).join("")||'<p class="emptyState">Sem blocos. Adiciona o primeiro.</p>'}</div>
<button type="button" class="hm-btn" data-block-add>Adicionar bloco</button>
</fieldset>`;}
export function focusSuggestionHtml(escalao){
const games=(ctx.store.games||[]).filter(g=>g&&g.finished&&!g.teste&&
  inSelection(g)&&(!escalao||g.escalao===escalao)).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
const last=games[0];
let textValue="",provenance=null;
if(last){
  const ev=(last.events||[]).filter(e=>e&&e.resultado!=="Anulado");
  const mine=ev.filter(e=>e.equipa==="MinhaEquipa");
  const opp=ev.filter(e=>e.equipa!=="MinhaEquipa");
  const goals=mine.filter(e=>e.resultado==="Golo").length;
  const conceded=opp.filter(e=>e.resultado==="Golo").length;
  const shots=mine.filter(e=>["Golo","Defesa","Fora","Poste","Bloco Sofrido"].includes(e.resultado)).length;
  const perdas=mine.filter(e=>["Perda Bola","Falha Técnica","Roubo Sofrido"].includes(e.resultado)).length;
  const oppShots=opp.filter(e=>["Golo","Defesa","Fora","Poste","Bloco Sofrido"].includes(e.resultado)).length;
  const weak=[];
  if(perdas>=8)weak.push("saída de pressão e perdas ("+perdas+" no último jogo)");
  if(shots&&goals/shots<0.55)weak.push("eficácia de remate ("+goals+"/"+shots+" no último jogo)");
  if(conceded>=25)weak.push("bloco central/transição defensiva ("+conceded+" sofridos)");
  if(oppShots&&conceded/oppShots>0.6)weak.push("defesa de remate adversário ("+conceded+"/"+oppShots+")");
  if(!weak.length)weak.push("manter ritmo e finalização ("+goals+"-"+conceded+" no último jogo)");
  textValue=weak.join("; ")+` — amostra: 1 jogo (${last.date}, ${last.teamName||""} x ${last.oppName||""}, ${goals}-${conceded}, remates ${shots}, perdas ${perdas}) de ${games.length} terminado(s) no escalão; sem causalidade.`;
  provenance={source:"ultimo-jogo",gameId:last.id||"",sample:1,text:textValue};
}else{
  textValue="Sem jogos terminados neste escalão (amostra 0); definir foco manualmente.";
  provenance={source:"manual-sem-amostra",gameId:"",sample:0,text:textValue};}
return `<div class="gestaoFocusHint"><p class="hint"><b>Foco sugerido do último jogo:</b> ${escHtml(textValue)}</p>
<button type="button" class="hm-btn" data-focus-use="${escHtml(textValue)}"
  data-focus-game="${escHtml(provenance.gameId)}" data-focus-sample="${provenance.sample}">Usar como objectivo (editável)</button></div>`;}
export function linkedTrainingHtml(record){
const ref=String(record?.attachTo||"");
const trainingId=ref.startsWith("treino:")?ref.slice(7):record?.trainingId||"";
const training=trainingOptions().find(t=>t.id===trainingId);
if(!training)return "";
const present=(training.presencas||[]).filter(p=>p.presente).length;
return `<fieldset class="gestaoLinkedTraining"><legend>Presenças e RPE do treino ligado</legend>
<p>${escHtml(training.date)} · ${escHtml(training.focus||"treino")} · presentes ${present}/${(training.presencas||[]).length} · duração ${escHtml(training.durationMin||"—")} min</p>
<div class="gestaoList">${(training.presencas||[]).map((p,i)=>`
<article class="gestaoAgendaRow"><div><b>${p.numero??"—"} ${escHtml(p.nome)}</b>
<span>${p.presente?"presente":"ausente"} · ${escHtml(p.duracaoMin||0)} min</span></div>
<label>RPE 1-10<input type="number" min="1" max="10" step="0.5" value="${escHtml(p.carga||"")}"
 data-training-rpe="${escHtml(training.id)}:${i}" aria-label="RPE de ${escHtml(p.nome)}"></label>
</article>`).join("")}</div>
<button type="button" class="hm-btn" data-training-rpe-save="${escHtml(training.id)}">Guardar RPE do treino</button>
</fieldset>`;}
export function sessionAvailabilityWarningHtml(record){
const warnings=[];
const ref=String(record?.attachTo||"");
let participants=record?.participants||[];
if(ref.startsWith("evento:")||record?.eventId){
  const occ=eventOptions().find(o=>o.occurrenceId===ref.slice(7)||
    o.eventId===record.eventId);
  if(occ){const avail=domainFn("gestaoAvailabilityForOccurrence",ctx.store,occ);
    (avail?.warnings||[]).forEach(w=>warnings.push(w.detail));}}
if(!warnings.length){
  const active=visibleRows(book().availability).filter(r=>!r.archived&&
    r.status!=="fechado"&&r.status!=="disponivel"&&
    (!record?.escalao||r.escalao===record.escalao));
  active.slice(0,6).forEach(r=>warnings.push(
    r.nome+" · "+r.status+(r.returnDate?" · retorno "+r.returnDate:" · sem data de retorno")));}
return warnings.length?`<p class="gestaoWarning" role="status">⚠ Disponibilidade nesta sessão: ${
  warnings.map(escHtml).join("; ")}. Incluir continua decisão tua.</p>`:"";}
export function linkedEventParticipantsHtml(record){
const ref=String(record?.attachTo||"");
const occ=ref.startsWith("evento:")?eventOptions().find(o=>o.occurrenceId===ref.slice(7)):
  record?.eventId?eventOptions().find(o=>o.eventId===record.eventId):null;
const rows=S.sessionParticipants||record?.participants||occ?.participants||[];
if(!occ&&!rows.length)return `<fieldset class="gestaoLinkedEvent"><legend>Presenças, minutos e RPE da sessão</legend>
<p class="hint">Liga a sessão a um evento para fechar presenças/minutos/RPE por toque aqui; sem ligação, guarda participantes na sessão ao editar evento ligado.</p></fieldset>`;
return `<fieldset class="gestaoLinkedEvent"><legend>Presenças, minutos e RPE ${occ?"do evento ligado":"da sessão"}</legend>
${occ?`<p>${escHtml(occ.date)} · ${escHtml(occ.title)} · ${escHtml(occ.escalao)}</p>`:""}
<div class="gestaoList">${rows.map((p,i)=>`<article class="gestaoAgendaRow">
<div><b>${p.numero??"—"} ${escHtml(p.nome)}</b><span>${p.convocada===false?"não convocada":"convocada"}</span></div>
<span class="row">${["presente","atrasada","ausente","dispensada","por-registar"].map(st=>
  `<button type="button" class="hm-btn ${p.presenca===st?"hm-btn-primary":""}"
    data-session-presence="${i}:${st}" aria-pressed="${p.presenca===st}">${st}</button>`).join("")}</span>
<label>Min<input type="number" min="0" data-session-minutos="${i}" value="${escHtml(p.minutos??"")}"></label>
<label>RPE<input type="number" min="1" max="10" step="0.5" data-session-rpe="${i}" value="${escHtml(p.rpe??"")}"></label>
<label>Motivo<select data-session-motivo-tipo="${i}">
  ${["","justificada","injustificada","lesao","doenca","escola","trabalho","outro"].map(k=>
    `<option value="${k}" ${(p.motivoTipo||"")===k?"selected":""}>${k||"por classificar"}</option>`).join("")}</select></label>
</article>`).join("")||'<p class="emptyState">Sem participantes registadas neste evento.</p>'}</div>
<button type="button" class="hm-btn" data-session-close>Fechar sessão (presenças + realizado)</button>
</fieldset>`;}
export function syncSessionParticipantsFromDom(panel){
if(!S.sessionParticipants)return;
panel.querySelectorAll("[data-session-minutos]").forEach(input=>{
  const i=Number(input.dataset.sessionMinutes);
  if(S.sessionParticipants[i])S.sessionParticipants[i].minutos=
    input.value===""?null:Number(input.value);});
panel.querySelectorAll("[data-session-rpe]").forEach(input=>{
  const i=Number(input.dataset.sessionRpe);
  if(S.sessionParticipants[i])S.sessionParticipants[i].rpe=
    input.value===""?null:Number(input.value);});
panel.querySelectorAll("[data-session-motivo-tipo]").forEach(input=>{
  const i=Number(input.dataset.sessionMotivoTipo);
  if(S.sessionParticipants[i])S.sessionParticipants[i].motivoTipo=input.value;});}
export function attemptsEditorHtml(){
const rows=S.devAttempts||[];
return `<fieldset class="gestaoAttempts"><legend>Tentativas estruturadas</legend>
<div class="gestaoList">${rows.map((r,i)=>`<article class="gestaoAttemptRow">
<label>Valor<input data-attempt-field="value" data-attempt-index="${i}" value="${escHtml(r.value)}"></label>
<label>Unidade<input data-attempt-field="unit" data-attempt-index="${i}" value="${escHtml(r.unit)}"></label>
<label class="gestaoCalled"><input type="checkbox" data-attempt-field="valid" data-attempt-index="${i}" ${r.valid?"checked":""}> Válida</label>
<label>Nota<input data-attempt-field="note" data-attempt-index="${i}" value="${escHtml(r.note)}"></label>
<button type="button" class="hm-btn" data-attempt-remove="${i}">Remover</button>
</article>`).join("")||'<p class="emptyState">Sem tentativas.</p>'}</div>
<button type="button" class="hm-btn" data-attempt-add>Adicionar tentativa</button></fieldset>`;}
export function checklistEditorHtml(){
const items=S.checklistItems||[];
return `<fieldset class="gestaoChecklist"><legend>Checklist (itens feitos)</legend>
<div class="gestaoList">${items.map((item,i)=>`<article class="gestaoChecklistRow">
<label class="gestaoCalled"><input type="checkbox" data-check-done="${i}" ${item.done?"checked":""}>
<span class="${item.done?"gestaoDone":""}">Feito</span></label>
<input data-check-text="${i}" value="${escHtml(item.text)}" aria-label="Item ${i+1} da checklist">
<button type="button" class="hm-btn" data-check-remove="${i}">Remover</button></article>`).join("")}
</div><div class="row"><input id="gm-check-new" placeholder="Novo item da checklist">
<button type="button" class="hm-btn" data-check-add>Adicionar item</button></div></fieldset>`;}
export function objectivesWarningHtml(record){
if(!record?.nome&&!record?.cipa)return "";
const key=athleteKeyOf(record);
const active=visibleRows(book().development).filter(r=>!r.archived&&r.kind==="objectivo"&&
  athleteKeyOf(r)===key&&(!record.escalao||r.escalao===record.escalao)&&
  !["fechado","arquivado","atingido"].includes(r.status));
const count=active.length+(record.kind==="objectivo"&&!active.some(r=>r.id===record.id)?1:0);
if(count>=2&&count<=4)return `<p class="hint">Objectivos activos desta atleta neste escalão: ${count}/4 (intervalo recomendado 2–4).</p>`;
return `<p class="gestaoWarning">⚠ Objectivos activos desta atleta neste escalão: ${count}. Recomendado 2–4 — ${count<2?"acrescentar foco":"reduzir dispersão"}.</p>`;}
export function formExtrasHtml(tab,e){
if(tab==="sessoes")return focusSuggestionHtml(e.escalao)+
  athleteSelectHtml("gm-athlete",athleteKeyOf(e),e.escalao)+
  `<p class="hint">Atleta obrigatória só em plano individual; nas outras sessões fica vazia.</p>`+
  attachSelectHtml("gm-attachTo",e.attachTo||"","Ligar a evento / treino registado / equipa")+
  sessionAvailabilityWarningHtml(e)+
  blocksEditorHtml()+linkedEventParticipantsHtml(e)+linkedTrainingHtml(e);
if(tab==="disponibilidade")return athleteSelectHtml("gm-athlete",athleteKeyOf(e),e.escalao)+
  `<label>Início do episódio<input type="date" id="gm-start" value="${escHtml(e.start||e.date||todayIso())}"></label>
  <label>Fecho / fim do episódio<input type="date" id="gm-end" value="${escHtml(e.end||"")}"></label>
  <p class="hint">Estado derivado hoje: <b>${escHtml(availabilityStatus(e,todayIso()))}</b>. Episódio vale em todos os escalões da atleta; fecho com data fica no histórico. Sem diagnóstico.</p>`;
if(tab==="desenvolvimento")return athleteSelectHtml("gm-athlete",athleteKeyOf(e),e.escalao)+
  objectivesWarningHtml(e)+
  `<label>Posição<select id="gm-position"><option value="">Por definir</option>
    ${POSITIONS.map(x=>`<option ${e.position===x?"selected":""}>${x}</option>`).join("")}
    ${e.position&&!POSITIONS.includes(e.position)?`<option selected>${escHtml(e.position)}</option>`:""}</select></label>
  <label>Área (avaliação)<select id="gm-area"><option value="">—</option>
    ${DEV_AREAS.map(x=>`<option ${e.area===x?"selected":""}>${x}</option>`).join("")}</select></label>
  <label>Tipo de teste<select id="gm-testType"><option value="">—</option>
    ${TEST_TYPES.map(x=>`<option ${e.testType===x?"selected":""}>${x}</option>`).join("")}</select></label>
  <label>Melhor tentativa<select id="gm-direction">
    <option value="max" ${e.direction!=="min"?"selected":""}>Maior é melhor (salto/força/remate)</option>
    <option value="min" ${e.direction==="min"?"selected":""}>Menor é melhor (sprint/direcção/resistência)</option></select></label>
  <label>Data de revisão (objectivo)<input type="date" id="gm-reviewDate" value="${escHtml(e.reviewDate||"")}"></label>
  <label>Condições do teste<input id="gm-conditions" value="${escHtml(e.conditions||"")}" placeholder="Piso, calçado, hora, aquecimento"></label>
  <label>Escala (avaliação)<select id="gm-scale">${SCALES.map(x=>`<option ${String(e.protocol||"").includes("escala "+x)||e.unit===x?"selected":""}>${x}</option>`).join("")}</select></label>
  <label>Vídeo YouTube (URL HTTPS)<input id="gm-videoUrl" value="${escHtml(e.videoUrl||"")}"></label>
  <label>Estatística ligada (referência, sem causalidade)<input id="gm-statRef" value="${escHtml(e.statRef||"")}" placeholder="ex.: jogo 2026-12-19 · eficácia remate 7/10"></label>
  <label>Formulário interno — perguntas/respostas recolhidas fora da app (uma por linha: pergunta = resposta)
    <textarea id="gm-formData" rows="4">${escHtml((Array.isArray(e.formData)?e.formData:[]).map(q=>typeof q==="object"?(q.question||q.pergunta||"")+" = "+(q.answer||q.resposta||""):String(q)).join("\n"))}</textarea></label>
  <p class="hint">Objectivo: prazo + indicador + revisão. Avaliação: área + posição + escala + comentário. Teste: tipo + unidade + protocolo + condições + todas as tentativas (inválidas marcadas). Ligações são contexto, sem causalidade.</p>`+
  attemptsEditorHtml()+
  attachSelectHtml("gm-attachTo",e.attachTo||"","Ligar a exercício (Biblioteca) / Playbook / sessão / jogo");
if(tab==="biblioteca")return `<label>Categoria<select id="gm-category">
  ${LIBRARY_CATEGORIES.map(c=>`<option ${e.category===c?"selected":""}>${c}</option>`).join("")}
  ${e.category&&!LIBRARY_CATEGORIES.includes(e.category)?`<option selected>${escHtml(e.category)}</option>`:""}
  </select></label>
  <label>Versão<input type="number" min="1" step="1" id="gm-version" value="${escHtml(e.version||versionOf(e))}"></label>
  <label>Época<input id="gm-season" value="${escHtml(e.season||seasonOf(e.date||todayIso()))}" placeholder="2026-27"></label>
  <label>Imagem (URL HTTPS)<input id="gm-imageUrl" value="${escHtml(e.imageUrl||"")}"></label>
  <label>Vídeo YouTube (URL HTTPS)<input id="gm-videoUrl" value="${escHtml(e.videoUrl||"")}"></label>
  <p class="hint">Metadados ficam na base e abrem offline; ficheiro Drive/YouTube/imagem só abre online. Categorias iniciais são só nomes, sem conteúdo XPS.</p>`+
  attachSelectHtml("gm-attachTo",e.attachTo||"","Anexar a sessão / evento / atleta / equipa / jogo");
if(tab==="operacao"){
  const athletes=athleteOptions();
  return athleteSelectHtml("gm-athlete",athleteKeyOf(e),e.escalao)+
  `<p class="hint">Documento/equipamento: atleta obrigatória, validade/estado/alerta sem guardar número de documento. Contacto de emergência não é recolhido sem decisão expressa. Logística liga a evento com transporte/refeição/alojamento/material/chegada.</p>`+
  attachSelectHtml("gm-attachTo",e.attachTo||"","Logística ligada a evento / jogo / sessão")+
  `<label>Responsável (plantel)<select id="gm-responsible-athlete">
    <option value="">Escolher do plantel</option>
    ${athletes.map(a=>`<option value="${escHtml(a.nome)}" ${e.responsible===a.nome?"selected":""}>${a.numero??"—"} ${escHtml(a.nome)}${a.escalao?" · "+escHtml(a.escalao):""}</option>`).join("")}
    </select></label>
  <label>Responsável (staff, texto livre)<input id="gm-responsible" value="${escHtml(e.responsible||"")}" placeholder="Nome do staff ou atleta escolhida"></label>`+
  (e.kind==="checklist"||/^\[[ x]\]/m.test(e.notes||"")?checklistEditorHtml():"");}
return "";}
export function versionOf(record){
const tag=(record?.tags||[]).find(t=>/^v\d+$/i.test(t));
return Number(record?.version)||Number(tag?.slice(1))||1;}
export const cipaOfAthleteKey=key=>String(key||"").startsWith("cipa:")?String(key).slice(5):"";
export function individualReportText(athlete,escalao){
const cipa=cipaOfAthleteKey(athlete);
const team=selectedTeams()[0];
const r=cipa?domainFn("gestaoIndividualReport",ctx.store,cipa,escalao,todayIso(),
  {season:selectedSeason(),teamEntityId:team?.teamEntityId||""}):null;
return r?.text||"RELATÓRIO INDIVIDUAL — sem CIPA ligado; escolhe atleta do plantel.";}
export function csvPreviewLocal(textValue,collection){
const rows=parseGestaoCsv(textValue,collection);
const lines=String(textValue||"").trim().split(/\r?\n/).filter(Boolean);
const errors=[];
if(lines.length<2)errors.push("CSV precisa de cabeçalho e pelo menos uma linha.");
const head=(lines[0]||"").split(";").map(x=>x.trim().replace(/^"|"$/g,""));
["title","escalao"].forEach(col=>{if(!head.includes(col))
  errors.push("Coluna obrigatória em falta: "+col);});
rows.forEach((r,i)=>{if(!r.title)errors.push("Linha "+(i+2)+": título em falta.");
  if(!ESCALOES.includes(r.escalao))errors.push("Linha "+(i+2)+": escalão inválido ("+(r.escalao||"vazio")+").");
  else if(!selectedTeams().some(t=>t.escalao===r.escalao&&
    (!r.teamName||semAcentos(t.clubName||t.teamName).toLowerCase()===
      semAcentos(r.teamName).toLowerCase())))
    errors.push("Linha "+(i+2)+": equipa/escalão fora da Equipa a trabalhar "+selectedSeason()+".");
  if(r.date&&!/^\d{4}-\d{2}-\d{2}$/.test(r.date))errors.push("Linha "+(i+2)+": data inválida.");});
if(lines.length>1&&!rows.length)errors.push("Nenhuma linha válida para importar.");
return {rows,errors,valid:!errors.length};}
export function csvPreview(textValue,collection){
const fromDomain=domainFn("parseGestaoCsvPreview",textValue,collection);
if(fromDomain&&typeof fromDomain==="object"){
  const rows=fromDomain.rows||fromDomain.records||fromDomain.validRows;
  const errors=fromDomain.errors||fromDomain.problems||[];
  if(Array.isArray(rows)){const messages=(Array.isArray(errors)?errors:[errors])
      .map(e=>typeof e==="string"?e:"Linha "+(e.line||"?")+": "+(e.message||e.field||"erro"));
    return {rows,errors:messages,mapping:fromDomain.mapping||[],
      warnings:(fromDomain.warnings||[]).map(w=>typeof w==="string"?w:w.message||""),
      valid:fromDomain.valid!==false&&!messages.length};}}
return csvPreviewLocal(textValue,collection);}
export function csvPreviewHtml(preview,confirmAttr){
if(!preview)return "";
return `<div class="gestaoCsvPreview" role="status">
<p><b>Pré-visualização:</b> ${preview.rows.length} linha(s) válida(s) para importar.</p>
${preview.mapping?.length?`<p class="hint">Mapeamento de colunas: ${preview.mapping.map(m=>escHtml(m.from)+" → "+escHtml(m.to)).join(" · ")}</p>`:""}
${preview.warnings?.length?`<ul class="gestaoWarning">${preview.warnings.map(w=>`<li>${escHtml(w)}</li>`).join("")}</ul>`:""}
${preview.errors.length?`<ul class="gestaoWarning">${preview.errors.map(e=>`<li>${escHtml(e)}</li>`).join("")}</ul>`:'<p class="hint">Validação sem erros.</p>'}
${preview.rows.length?`<div class="gestaoTableWrap"><table class="gestaoTable">
<thead><tr><th>Título</th><th>Escalão</th><th>Data</th><th>Atleta</th><th>Valor</th></tr></thead>
<tbody>${preview.rows.slice(0,20).map(r=>`<tr><td>${escHtml(r.title)}</td><td>${escHtml(r.escalao)}</td>
<td>${escHtml(r.date||"")}</td><td>${escHtml(r.nome||"")}</td><td>${escHtml(r.value??"")} ${escHtml(r.unit||"")}</td></tr>`).join("")}
</tbody></table></div>${preview.rows.length>20?`<p class="hint">A mostrar 20 de ${preview.rows.length} linhas.</p>`:""}`:""}
${preview.rows.length?`<button type="button" class="hm-btn hm-btn-primary" ${confirmAttr}>Confirmar importação (${preview.rows.length})</button>`:""}
</div>`;}
export function consumeOpenRecord(){
try{const mf=sessionStorage.getItem("gestaoModuleFilter");
  if(mf){sessionStorage.removeItem("gestaoModuleFilter");
    S.moduleFilter=JSON.parse(mf);
    if(S.moduleFilter?.teamEntityId&&configuredTeams()
      .some(t=>t.teamEntityId===S.moduleFilter.teamEntityId)){
      HandballGestao.setActiveTeamForSeason(selectedSeason(),
        S.moduleFilter.teamEntityId);S.activeTeamId=S.moduleFilter.teamEntityId;}}}catch{}
try{const raw=sessionStorage.getItem("gestaoOpenRecord");
  if(!raw)return;sessionStorage.removeItem("gestaoOpenRecord");
  const req=JSON.parse(raw);
  if(req?.collection&&req?.id){S.highlightRecord={collection:req.collection,id:req.id};
    const tab=Object.entries(CONFIG).find(([,c])=>c.collection===req.collection)?.[0];
    if(tab){const record=book()[req.collection].find(r=>r.id===req.id);
      if(record?.teamEntityId&&configuredTeams()
        .some(t=>t.teamEntityId===record.teamEntityId)){
        HandballGestao.setActiveTeamForSeason(selectedSeason(),record.teamEntityId);
        S.activeTeamId=record.teamEntityId;}
      if(record)startEdit(tab,record);}}
}catch{}}
export function startEdit(tab,record){
const team=selectedTeams().find(t=>
  t.teamEntityId===S.moduleFilter?.teamEntityId)||selectedTeams()[0]||null;
S.editingModule={tab,record:record?{...record}:
  {id:"",kind:CONFIG[tab].kinds[0],
   escalao:team?.escalao||"",escalaoBase:team?.escalaoBase||"",
   genero:team?.genero||"",teamName:team?.clubName||team?.teamName||"",
   teamEntityId:team?.teamEntityId||"",
   teamEntityName:team?.teamEntityName||"",clubId:team?.clubId||"",
   clubName:team?.clubName||"",countryId:team?.countryId||"pais:pt",
   countryName:team?.countryName||"Portugal",
   season:selectedSeason(),
   date:todayIso(),status:tab==="disponibilidade"?"limitada":"activo"}};
S.sessionParticipants=tab==="sessoes"?(S.editingModule.record.participants||[]).map(p=>({...p})):null;
S.focusProvenance=null;
S.sessionBlocks=tab==="sessoes"?parseBlocks(S.editingModule.record.blocks):null;
S.devAttempts=tab==="desenvolvimento"?parseAttempts(S.editingModule.record.attempts):null;
S.checklistItems=tab==="operacao"?(Array.isArray(S.editingModule.record.checklistItems)&&
  S.editingModule.record.checklistItems.length?
  S.editingModule.record.checklistItems.map(i=>({done:!!(i.done||i.checked),
    text:i.title||i.label||i.text||""})):
  parseChecklist(S.editingModule.record.notes)):null;
if(tab==="operacao"&&S.editingModule.record.kind!=="checklist"&&
  !(S.checklistItems||[]).some(i=>/^\[/.test(S.editingModule.record.notes||"")))
  S.checklistItems=parseChecklist(S.editingModule.record.notes||"");
}
export function syncBlocksFromDom(panel){
if(!S.sessionBlocks)return;
panel.querySelectorAll("[data-block-field]").forEach(input=>{
  const i=Number(input.dataset.blockIndex),field=input.dataset.blockField;
  if(!S.sessionBlocks[i])return;
  S.sessionBlocks[i][field]=["minutes","intensity","actualMinutes","actualIntensity"]
    .includes(field)?(input.value===""?null:Number(input.value)):input.value;});
panel.querySelectorAll("[data-block-ref]").forEach(select=>{
  const i=Number(select.dataset.blockRef);if(!S.sessionBlocks[i])return;
  S.sessionBlocks[i].ref=select.value;
  const label=select.selectedOptions?.[0]?.textContent?.split(" · ")[0]||"";
  if(select.value.startsWith("biblioteca:")&&label&&!S.sessionBlocks[i].exercise)
    S.sessionBlocks[i].exercise=label;
  if(select.value.startsWith("playbook:")&&label)S.sessionBlocks[i].playbook=label;});}
export function syncAttemptsFromDom(panel){
if(!S.devAttempts)return;
panel.querySelectorAll("[data-attempt-field]").forEach(input=>{
  const i=Number(input.dataset.attemptIndex),field=input.dataset.attemptField;
  if(!S.devAttempts[i])return;
  S.devAttempts[i][field]=field==="valid"?input.checked:input.value;});}
export function syncChecklistFromDom(panel){
if(!S.checklistItems)return;
panel.querySelectorAll("[data-check-text]").forEach(input=>{
  const i=Number(input.dataset.checkText);
  if(S.checklistItems[i])S.checklistItems[i].text=input.value;});
panel.querySelectorAll("[data-check-done]").forEach(input=>{
  const i=Number(input.dataset.checkDone);
  if(S.checklistItems[i])S.checklistItems[i].done=input.checked;});}
