// handball_muse gestao modulos: base partilhada (estado/helpers) dos
// dominios 41 (sessoes/disponibilidade/desenvolvimento), 41b
// (biblioteca/quadro) e 41c (operacao/comunicacao/relatorios/arquivo).
// Extraido de 41-gestao-modulos-ui.mjs sem mudar comportamento/API.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.136.0";
import { escHtml, semAcentos, seasonOf, mostrarMensagem, confirmarNaApp } from "./01-utils-xg.mjs?v=v8.136.0";
import { HandballGestao, gestaoAlerts, gestaoCoverage, gestaoWeeklyReport,
gestaoCsv, parseGestaoCsv, gestaoAddDays, gestaoOccurrences, gestaoWeekMonday,
gestaoWeekSummary, gestaoConvocatoriaText } from "./39-gestao.mjs?v=v8.136.0";
// Helpers novos do domínio (outro agente): namespace + fallback defensivo
// local enquanto não existirem; quando existirem, o resultado do domínio
// (validado por forma) manda.
import * as GestaoDomain from "./39-gestao.mjs?v=v8.136.0";
export const domainFn=(name,...args)=>{try{const fn=GestaoDomain[name]||
  GestaoDomain.HandballGestao?.[name];
  return typeof fn==="function"?fn(...args):undefined;}catch{return undefined;}};
export const save=(...a)=>callModule("save",...a);
export const renderGestaoTab=(...a)=>callModule("renderGestaoTab",...a);
export const gestaoPdfBlob=(...a)=>callModule("gestaoPdfBlob",...a);
export const winAnsiBytes=(...a)=>callModule("winAnsiBytes",...a);
export const openGestaoOccurrence=(...a)=>callModule("openGestaoOccurrence",...a);
export const rosterForTeam=(...a)=>callModule("rosterForTeam",...a);
export const todayIso=()=>{const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10);};
export const uid=p=>p+"-"+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
export const ESCALOES=["Sénior Feminino","Sub18 Feminino"];
export const GESTAO_MODULE_TABS=Object.freeze([
["sessoes","Sessões"],["disponibilidade","Disponibilidade"],["desenvolvimento","Desenvolvimento"],
["biblioteca","Biblioteca"],["quadro","Quadro táctico"],["operacao","Operação"],
["comunicacao","Comunicação"],["relatorios","Relatórios"],["arquivo","Arquivo"]]);
export const LIBRARY_CATEGORIES=["Aquecimento","Alongamentos/mobilidade","Técnica individual",
"Táctica colectiva","Guarda-redes","Condição física/força","Prevenção","Recuperação",
"Gestos técnicos","Modelo de jogo","Plano de adversário","Regulamento","Apresentação","Outro"];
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
 fields:[["objective","Objectivo / área"],["indicator","Indicador"],["value","Valor (melhor/registado)","number"],["unit","Unidade"],["protocol","Protocolo / condições"],["dueDate","Prazo / revisão","date"],["notes","Comentário / ligação exercício, Playbook, vídeo YouTube","textarea"]]},
biblioteca:{collection:"library",title:"Biblioteca de exercícios e documentos",kinds:["exercicio","documento","modelo-jogo","plano-adversario","regulamento","apresentacao"],
 fields:[["objective","Objectivo"],["positions","Posições"],["athletes","Nº atletas","number"],["space","Espaço"],["material","Material"],["durationMin","Duração min","number"],["intensity","Intensidade 0-10","number"],["description","Descrição","textarea"],["url","URL Drive/YouTube/HTTPS"],["tags","Etiquetas"]]},
operacao:{collection:"operation",title:"Operação do plantel",kinds:["documento-admin","equipamento","tarefa","checklist","logistica"],
 fields:[["dueDate","Validade / prazo","date"],["quantity","Quantidade","number"],["size","Tamanho"],["notes","Notas (checklist usa linhas [ ]/[x] abaixo)","textarea"]]},
comunicacao:{collection:"communications",title:"Comunicação sem contas",kinds:["anuncio","modelo","registo-envio"],
 fields:[["channel","Canal: WhatsApp/email/cópia/PDF/partilha"],["group","Grupo"],["sentAt","Enviado em","date"],["message","Texto / modelo","textarea"],["notes","Nota; sem confirmação de leitura","textarea"]]}
};
// Estado partilhado dos modulos de gestao (antes lets no ficheiro unico).
// S.<nome> substitui as variaveis soltas; identidade/objectos iguais.
export const S={editingModule:null,sessionBlocks:null,devAttempts:null,checklistItems:null,
boardId:"",boardFrame:0,boardPlaying:null,boardSelected:-1,boardCourt:"inteiro",
libraryFilters:{q:"",category:"",kind:"",escalao:"",favourite:false},
devView:{athlete:"",indicator:"",escalao:"Sénior Feminino"},
commView:{kind:"plano-semanal",escalao:"Sénior Feminino",group:"",text:""},
reportAthlete:"",archiveView:{collection:"development",season:"",preview:null,csvText:""},
devCsvPreview:null,highlightRecord:null};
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
  if(!byKey.has(k))byKey.set(k,{cipa:p.cipa||"",numero:p.numero??null,
    nome:semAcentos(p.nome),escalao:p.escalao||"",teamName:p.teamName||""});};
Object.values(ctx.store.atletas||{}).forEach(a=>add({cipa:a.cipa,numero:a.numero,
  nome:a.nomeCurto||a.nome,escalao:a.escalao,teamName:a.teamName}));
Object.entries(ctx.store.fap?.escaloes||{}).forEach(([key,esc])=>{
  const escalao=esc?.label||esc?.escalao||key;
  (esc?.equipas||[]).forEach(t=>(t.plantel||[]).forEach(pl=>add({cipa:pl.cipa,
    numero:pl.numero,nome:pl.nomeCurto||pl.nome,escalao,teamName:t.nome})));});
if(ctx.store.minhaEquipa)ESCALOES.forEach(escalao=>{
  try{(rosterForTeam(ctx.store.minhaEquipa,seasonOf(todayIso()),escalao)||[])
    .forEach(p=>add({cipa:p[2],numero:p[0],nome:p[1],escalao,
      teamName:ctx.store.minhaEquipa}));}catch{}});
(book().events||[]).forEach(e=>(e.participants||[]).forEach(p=>add({...p,
  escalao:e.escalao,teamName:e.teamName})));
return [...byKey.values()].sort((a,b)=>a.nome.localeCompare(b.nome,"pt"));}
export function playbookPlays(){return (ctx.store.playbook?.plays||[])
  .filter(p=>p&&p.name).slice().sort((a,b)=>a.name.localeCompare(b.name,"pt"));}
export function eventOptions(){
try{return gestaoOccurrences(ctx.store,gestaoAddDays(todayIso(),-60),
  gestaoAddDays(todayIso(),240),{includeFap:true});}catch{return[];}}
export function trainingOptions(){return (ctx.store.treinos||[])
  .filter(t=>t&&t.id&&!(ctx.store.deletedTreinos||{})[t.id])
  .slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));}
export function attachOptions(){
const g=book(),out=[];
g.sessions.filter(r=>!r.archived).forEach(r=>out.push(
  {value:"sessao:"+r.id,label:"Sessão · "+r.date+" · "+r.title+" · "+r.escalao}));
eventOptions().forEach(o=>out.push({value:"evento:"+o.occurrenceId,
  label:"Evento · "+o.date+" · "+o.title+" · "+o.escalao}));
trainingOptions().forEach(t=>out.push({value:"treino:"+t.id,
  label:"Treino registado · "+t.date+" · "+(t.focus||"treino")+" · "+t.escalao}));
athleteOptions().forEach(a=>out.push({value:"atleta:"+athleteKeyOf(a),
  label:"Atleta · "+(a.numero??"—")+" "+a.nome+(a.escalao?" · "+a.escalao:"")}));
ESCALOES.forEach(e=>out.push({value:"equipa:"+e,label:"Equipa · "+e}));
playbookPlays().forEach(p=>out.push({value:"playbook:"+p.id,
  label:"Playbook · "+p.name+" · "+(p.escalao||"")}));
g.boards.filter(r=>!r.archived).forEach(r=>out.push(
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
const options=athleteOptions();
return `<label>Atleta (plantel / FAP)<select id="${id}">
  <option value="">Escolher atleta do plantel</option>
  ${options.map((a,i)=>`<option value="${i}" ${athleteKeyOf(a)===current?"selected":""}>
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
  n+(Number(b.minutes)||0)*(Number(b.intensity)||0),0):
  plannedMin*(Number(session?.intensity)||0);
const done=blocks.filter(b=>["feito","alterado"].includes(b.state));
const actualMin=done.reduce((n,b)=>n+(b.actualMinutes??Number(b.minutes)??0),0);
const actual=done.reduce((n,b)=>n+(b.actualMinutes??Number(b.minutes)??0)*
  (b.actualIntensity??Number(b.intensity)??0),0);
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
const library=book().library.filter(r=>!r.archived);
const plays=playbookPlays();
return `<fieldset class="gestaoBlocks"><legend>Blocos da sessão (Session Builder)</legend>
<p class="hint">Adicionar, remover e reordenar com ↑ ↓. Cada bloco liga a Biblioteca ou Playbook e regista previsto vs realizado.</p>
<div class="gestaoBlockList">${blocks.map((b,i)=>`
<article class="gestaoBlock" data-block-row="${i}">
  <header><b>Bloco ${i+1}</b><span class="row">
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
  (!escalao||g.escalao===escalao)).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
const last=games[0];
const textValue=last?`Rever ${last.teamName||""} x ${last.oppName||""} (${last.date}) e tendências do escalão — amostra: ${games.length} jogo(s) terminado(s); foco editável, sem causalidade inventada.`:
  "Sem jogos terminados neste escalão (amostra 0); definir foco manualmente.";
return `<div class="gestaoFocusHint"><p class="hint"><b>Foco a partir do último jogo/tendências:</b> ${escHtml(textValue)}</p>
<button type="button" class="hm-btn" data-focus-use="${escHtml(textValue)}">Usar como objectivo (editável)</button></div>`;}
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
const active=book().development.filter(r=>!r.archived&&r.kind==="objectivo"&&
  athleteKeyOf(r)===key&&!["fechado","arquivado"].includes(r.status));
const count=active.length+(record.kind==="objectivo"&&!active.some(r=>r.id===record.id)?1:0);
if(count>=2&&count<=4)return `<p class="hint">Objectivos activos desta atleta: ${count}/4 (intervalo recomendado 2–4).</p>`;
return `<p class="gestaoWarning">⚠ Objectivos activos desta atleta: ${count}. Recomendado 2–4 — ${count<2?"acrescentar foco":"reduzir dispersão"}.</p>`;}
export function formExtrasHtml(tab,e){
if(tab==="sessoes")return focusSuggestionHtml(e.escalao)+
  attachSelectHtml("gm-attachTo",e.attachTo||"","Ligar a evento / treino registado / equipa")+
  blocksEditorHtml()+linkedTrainingHtml(e);
if(tab==="disponibilidade")return athleteSelectHtml("gm-athlete",athleteKeyOf(e),e.escalao)+
  `<p class="hint">Estado derivado hoje: <b>${escHtml(availabilityStatus(e,todayIso()))}</b> (a partir de estado, restrição e retorno previsto).</p>`;
if(tab==="desenvolvimento")return athleteSelectHtml("gm-athlete",athleteKeyOf(e),e.escalao)+
  objectivesWarningHtml(e)+
  `<label>Escala<select id="gm-scale">${SCALES.map(s=>`<option ${String(e.protocol||"").includes("escala "+s)||e.unit===s?"selected":""}>${s}</option>`).join("")}</select></label>`+
  attemptsEditorHtml()+
  attachSelectHtml("gm-attachTo",e.attachTo||"","Ligar a exercício / Playbook / sessão / vídeo (referência)");
if(tab==="biblioteca")return `<label>Categoria<select id="gm-category">
  ${LIBRARY_CATEGORIES.map(c=>`<option ${e.category===c?"selected":""}>${c}</option>`).join("")}
  ${e.category&&!LIBRARY_CATEGORIES.includes(e.category)?`<option selected>${escHtml(e.category)}</option>`:""}
  </select></label>
  <label>Versão<input type="number" min="1" step="1" id="gm-version" value="${escHtml(e.version||versionOf(e))}"></label>`+
  attachSelectHtml("gm-attachTo",e.attachTo||"","Anexar a sessão / evento / atleta / equipa / jogo");
if(tab==="operacao"){
  const athletes=athleteOptions();
  return attachSelectHtml("gm-attachTo",e.attachTo||"","Logística ligada a evento / jogo / sessão")+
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
const fromDomain=cipa?domainFn("gestaoIndividualReport",ctx.store,cipa,escalao,todayIso()):undefined;
if(typeof fromDomain==="string"&&fromDomain.trim())return fromDomain;
if(fromDomain&&typeof fromDomain.text==="string"&&fromDomain.text.trim())
  return fromDomain.text;
const person=athleteOptions().find(a=>athleteKeyOf(a)===athlete);
const rows=book().development.filter(r=>!r.archived&&athleteKeyOf(r)===athlete&&
  (!escalao||r.escalao===escalao)).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
const objectives=rows.filter(r=>r.kind==="objectivo"&&r.status!=="fechado");
const lines=[`RELATÓRIO INDIVIDUAL — ${person?person.numero??"—":""} ${person?.nome||athlete} · ${escalao}`,
  `Objectivos activos: ${objectives.length} (recomendado 2–4)`,
  ...objectives.map(r=>`- ${r.title} · ${r.objective||""} · prazo ${r.dueDate||"—"} · ${r.status}`),
  "",`Registos (${rows.length}):`,
  ...rows.map(r=>`${r.date||"sem data"} · ${r.kind} · ${r.title} · ${r.indicator||""} ${r.value??""} ${r.unit||""} · ${r.protocol||""}${r.notes?" · "+r.notes:""}`)];
return lines.join("\n");}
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
    return {rows,errors:messages,
      valid:fromDomain.valid!==false&&!messages.length};}}
return csvPreviewLocal(textValue,collection);}
export function csvPreviewHtml(preview,confirmAttr){
if(!preview)return "";
return `<div class="gestaoCsvPreview" role="status">
<p><b>Pré-visualização:</b> ${preview.rows.length} linha(s) válida(s) para importar.</p>
${preview.errors.length?`<ul class="gestaoWarning">${preview.errors.map(e=>`<li>${escHtml(e)}</li>`).join("")}</ul>`:'<p class="hint">Validação sem erros.</p>'}
${preview.rows.length?`<div class="gestaoTableWrap"><table class="gestaoTable">
<thead><tr><th>Título</th><th>Escalão</th><th>Data</th><th>Atleta</th><th>Valor</th></tr></thead>
<tbody>${preview.rows.slice(0,20).map(r=>`<tr><td>${escHtml(r.title)}</td><td>${escHtml(r.escalao)}</td>
<td>${escHtml(r.date||"")}</td><td>${escHtml(r.nome||"")}</td><td>${escHtml(r.value??"")} ${escHtml(r.unit||"")}</td></tr>`).join("")}
</tbody></table></div>${preview.rows.length>20?`<p class="hint">A mostrar 20 de ${preview.rows.length} linhas.</p>`:""}`:""}
${preview.rows.length?`<button type="button" class="hm-btn hm-btn-primary" ${confirmAttr}>Confirmar importação (${preview.rows.length})</button>`:""}
</div>`;}
export function consumeOpenRecord(){
try{const raw=sessionStorage.getItem("gestaoOpenRecord");
  if(!raw)return;sessionStorage.removeItem("gestaoOpenRecord");
  const req=JSON.parse(raw);
  if(req?.collection&&req?.id){S.highlightRecord={collection:req.collection,id:req.id};
    const tab=Object.entries(CONFIG).find(([,c])=>c.collection===req.collection)?.[0];
    if(tab){const record=book()[req.collection].find(r=>r.id===req.id);
      if(record)startEdit(tab,record);}}
}catch{}}
export function startEdit(tab,record){
S.editingModule={tab,record:record?{...record}:
  {id:"",kind:CONFIG[tab].kinds[0],escalao:"Sénior Feminino",
   teamName:ctx.store.minhaEquipa||"",date:todayIso(),status:"activo"}};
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
