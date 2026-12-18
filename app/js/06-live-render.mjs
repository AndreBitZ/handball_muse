// handball_muse modulo 06-live-render.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.30.1";
import {RESULTS, SHOT_RESULTS, SISTEMAS, SITUACOES, SPECIAL, ZONES, xgOf, escHtml , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.30.1";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.30.1";
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const addEvent = (...args) => callModule("addEvent", ...args);
const autoSituacao = (...args) => callModule("autoSituacao", ...args);
const fotoHtml = (...args) => callModule("fotoHtml", ...args);
const homeLabel = (...args) => callModule("homeLabel", ...args);
const nomeCurto = (...args) => callModule("nomeCurto", ...args);
const oppLabel = (...args) => callModule("oppLabel", ...args);
const save = (...args) => callModule("save", ...args);
const renderFocusPanel = (...args) => callModule("renderFocusPanel", ...args);
const wizardValido = (...args) => callModule("wizardValido", ...args);
// handball_muse modulo 06-live-render.js - Jogadoras, resultados, mapa e sistemas do Ao vivo.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
function renderPlayers(){
  $("teamLus").textContent=(ctx.game.homeName&&ctx.game.homeName!=="MinhaEquipa")?ctx.game.homeName:(ctx.game.teamName||ctx.store.minhaEquipa||"A minha equipa");
  $("teamAdv").textContent=ctx.game.oppName||"Adversário";
  autoSituacao();
  $("teamLus").className = "teamBtn" + (ctx.game.team==="MinhaEquipa"?" sel-lus":"");
  $("teamAdv").className = "teamBtn" + (ctx.game.team==="Adversário"?" sel-adv":"");
  $("teamAdv").textContent = oppLabel();
  $("teamLus").textContent = homeLabel();
  $("grHomeLabel").textContent = "GR "+homeLabel()+" em campo:";
  $("players").innerHTML = ctx.game.rosters[ctx.game.team].map(p =>
    `<button class="player ${ctx.game.player&&ctx.game.player[0]===p[0]?"sel":""}" data-n="${p[0]}">${fotoHtml(p[2],p[1],false,ctx.game.escalao)}<b>${p[0]}</b><span>${escHtml(nomeCurto(p[1]))}</span></button>`).join("");
  document.querySelectorAll("#players .player").forEach(b => b.onclick = () => {
    if(ctx.game.focusPlayer){ mostrarMensagem("Modo uma jogadora activo. Desliga o foco para voltar ao registo normal."); return; }
    ctx.game.player = ctx.game.rosters[ctx.game.team].find(p => p[0]==b.dataset.n); save(); renderPlayers(); });
  $("situacao").innerHTML = SITUACOES.map(s =>
    `<button class="sit ${ctx.game.situacaoManual&&ctx.game.situacao===s?"sel":""}" data-s="${s}">${s}</button>`).join("") +
    `<button class="sit ${!ctx.game.situacaoManual?"sel":""}" data-s-auto="1" title="Situação calculada pelas exclusões activas">Automática</button>` +
    (ctx.game.situacaoManual?`<span class="hint">manual: ${escHtml(ctx.game.situacao)} fica até mudares</span>`:`<span class="hint">automática: ${escHtml(ctx.game.situacao)}</span>`);
  document.querySelectorAll("#situacao [data-s]").forEach(b => b.onclick = () => {
    ctx.game.situacao=b.dataset.s; ctx.game.situacaoManual=true; save(); renderPlayers(); });
  document.querySelectorAll("#situacao [data-s-auto]").forEach(b => b.onclick = () => {
    ctx.game.situacaoManual=false; autoSituacao(); save(); renderPlayers(); });
  const grLabel=(roster,value)=>{
    const p=(roster||[]).find(x=>value===x[1]||value===x[0]+" "+x[1]);
    return p?p[0]+" "+nomeCurto(p[1]):(value||"— escolher —");
  };
  $("grBtn").textContent = grLabel(ctx.game.rosters.MinhaEquipa,ctx.game.gr);
  $("grAdvBtn").textContent = grLabel(ctx.game.rosters["Adversário"],ctx.game.grAdv);
  if(!ctx.game.onCourt)ctx.game.onCourt=[]; if(!ctx.game.minutesByCipa)ctx.game.minutesByCipa={};
  $("onCourt").innerHTML=ctx.game.rosters.MinhaEquipa.map(pl=>{
    const key=pl[2]||pl[1];const on=ctx.game.onCourt.includes(key);
    const mins=Math.floor((ctx.game.minutesByCipa[key]||0)/60);
    return `<button class="player ${on?"sel":""}" data-court="${key}"><b>${pl[0]}</b><span>${escHtml(nomeCurto(pl[1]))}</span><small>${on?"EM CAMPO":"banco"} · ${mins}'</small></button>`;}).join("");
  document.querySelectorAll("[data-court]").forEach(b=>b.onclick=()=>{
    const key=b.dataset.court;
    ctx.game.onCourt=ctx.game.onCourt.includes(key)?ctx.game.onCourt.filter(x=>x!==key):[...ctx.game.onCourt,key];
    save();renderPlayers();});
  $("fastModeBtn").textContent="Modo registo rápido: "+(ctx.game.fastMode?"LIGADO (sem minutos/defesa individual)":"desligado");
  $("fastModeBtn").onclick=()=>{ctx.game.fastMode=!ctx.game.fastMode;save();renderPlayers();renderResults();};
  $("onCourt").style.display=ctx.game.fastMode?"none":"";
  $("minutesHint").textContent=ctx.game.onCourt.length+" em campo ("+homeLabel()+"). Minutos por atleta no perfil e no jogo.";
  renderPlayPicker();
  renderFocusPanel();
  $("selPlayer").textContent = ctx.game.player
    ? "· " + (ctx.game.team==="MinhaEquipa"?homeLabel():oppLabel()) + " nº" + ctx.game.player[0] + " " + nomeCurto(ctx.game.player[1])
    : "· escolhe a jogadora";
}
function renderSystems(){
  const row = (elId, label, current, set) => {
    $(elId).innerHTML = `<span class="hint" style="align-self:center;min-width:110px">${label}</span>` +
      SISTEMAS.map(sy=>`<button class="sit ${current===sy?"sel":""}" data-sy="${sy}">${sy}</button>`).join("");
    $(elId).querySelectorAll(".sit").forEach(b=>b.onclick=()=>{ set(b.dataset.sy); save(); renderSystems(); });
  };
  row("defLusRow","Defesa "+homeLabel(),ctx.game.defLus,v=>ctx.game.defLus=v);
  row("defAdvRow","Defesa "+oppLabel(),ctx.game.defAdv,v=>ctx.game.defAdv=v);
}
function renderPlayPicker(){
  const el=$("playPicker"); if(!el)return;
  if(!ctx.store.playEnabled){el.innerHTML="";return;}
  const plays=(ctx.store.plays||[]).filter(Boolean);
  el.innerHTML=`<p class="hint" style="margin:12px 0 4px">Jogada ofensiva (opcional, fica registada nos eventos até mudares)</p>
    <div class="row"><button class="sit ${!ctx.game.currentPlay?"sel":""}" data-play="">Sem jogada</button>
    ${plays.map(pl=>`<button class="sit ${ctx.game.currentPlay===pl?"sel":""}" data-play="${pl}">${pl}</button>`).join("")}</div>
    ${plays.length?"":'<p class="hint">Sem jogadas definidas. Edita a lista em Mais → Definições.</p>'}`;
  el.querySelectorAll("[data-play]").forEach(b=>b.onclick=()=>{ctx.game.currentPlay=b.dataset.play||null;save();renderPlayPicker();});
}
const GOAL_ZONES=["Alto Esq","Alto Centro","Alto Dir","Meio Esq","Meio Centro","Meio Dir","Baixo Esq","Baixo Centro","Baixo Dir"];
function finishShot(tipo,zona){
  // Superioridade so no remate final de um wizard valido, da mesma equipa.
  // Wizard expirado/de outra equipa: remate directo, situacao corrente.
  const wiz=wizardValido();
  const wizardShot = !!(wiz&&wiz.step===3&&tipo==="7m"&&ctx.game.team===wiz.team);
  const shotExtra = wizardShot?{situacao:"Superioridade",wizardToken:wiz.id}:null;
  if(ctx.store.goalZoneEnabled && ["Golo","Defesa"].includes(ctx.pendingResult)){
    ctx.pendingShot={tipo,zona,extra:shotExtra};
    $("goalZonePicker").innerHTML=`<p class="hint" style="margin:12px 0 4px"><b>Zona da baliza (opcional)</b> — onde entrou / foi defendida. Podes saltar.</p>
      ${HandballCourt.goalSvg({}, {interactive:true})}
      <p class="hint">Baliza oficial de andebol: 3 m de largura por 2 m de altura, postes e trave de 8 cm às riscas vermelhas e brancas.</p>
      <p><button id="goalZoneSkip" style="width:100%;padding:12px;font-weight:800">Saltar zona da baliza</button></p>`;
    $("goalZonePicker").scrollIntoView({behavior:"smooth",block:"center"});
    $("goalZonePicker").querySelectorAll("[data-goal-zone]").forEach(b=>{
      const pick=()=>{const ps=ctx.pendingShot;if(!ps)return;
        // So fecha o selector se gravou: cancelar a confirmacao do relogio
        // parado mantem zona/resultado para repetir sem refazer o fluxo.
        if(addEvent(ps.tipo,ps.zona,Object.assign({},ps.extra||{},{zonaBaliza:b.dataset.goalZone}))){
          ctx.pendingShot=null;$("goalZonePicker").innerHTML="";}};
      b.onclick=pick; b.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();pick();}};});
    $("goalZoneSkip").onclick=()=>{const ps=ctx.pendingShot;if(!ps)return;
      if(addEvent(ps.tipo,ps.zona,ps.extra||undefined)){ctx.pendingShot=null;$("goalZonePicker").innerHTML="";}};
    return false;
  }
  return addEvent(tipo,zona,shotExtra||undefined);
}
function renderResults(){
  const cls = r => r==="Golo" ? "golo" : SHOT_RESULTS.includes(r) ? "remate" :
    ["Perda Bola","Falha Técnica","Roubo Sofrido"].includes(r) ? "perda" :
    ["Exclusão 2'","Desqualificação","Time-out"].includes(r) ? "raro" : "";
  $("results").innerHTML = RESULTS.filter(r=>!(ctx.game.fastMode&&(r==="Bloco"||r==="Roubo Feito"))).map(r =>
    `<button class="res ${cls(r)} ${ctx.pendingResult===r?"sel":""}" data-r="${r}">${r}</button>`).join("");
  document.querySelectorAll("#results .res").forEach(b => b.onclick = () => {
    ctx.pendingResult = b.dataset.r;
    if(SHOT_RESULTS.includes(ctx.pendingResult)){ renderResults();
      $("flowHint").innerHTML = '<span class="warn">Agora toca no mapa onde foi o remate.</span>';
      $("courtCard").scrollIntoView({behavior:"smooth",block:"center"});
    } else addEvent(null,null);
  });
}
function renderCourt(){
  const flipZona = z => !ctx.game.courtFlip ? z : z==="Esq" ? "Dir" : z==="Dir" ? "Esq" : z;
  $("flipHint").textContent = ctx.game.courtFlip
    ? "Campo virado (2.ª parte): esquerda e direita do ecrã estão trocadas, o registo fica correcto."
    : "Campo na orientação da 1.ª parte. Ao intervalo vira sozinho.";
  // Fundo: meio campo oficial proporcional (20x20m a 30px/m), baliza em
  // cima; as 4 linhas exactas do Andre ficam por cima, sem mudar toques/flip.
  $("court").innerHTML = `<rect class="courtSurface" x="0" y="0" width="600" height="600"></rect>` + ZONES.map(z => {
    const zona = flipZona(z[2]);
    const label = z[0].replace(/ (Esq|Centro|Dir)$/, " " + zona);
    return `<rect class="zone" x="${z[3]}" y="${z[4]}" width="${z[5]}" height="${z[6]}" rx="10" data-tipo="${z[1]}" data-zona="${zona}"></rect>
     <text class="zlabel" x="${z[3]+z[5]/2}" y="${z[4]+z[6]/2+5}">${label}</text>`; }).join("")
    + `<g transform="scale(30)">${HandballCourt.halfCourtLinesSvg()}</g>`;
  document.querySelectorAll(".zone").forEach(r => r.onclick = () => {
    if(!ctx.pendingResult){ mostrarMensagem("Escolhe primeiro o resultado do remate."); return; }
    finishShot(r.dataset.tipo, r.dataset.zona); });
  $("specialShots").innerHTML = SPECIAL.map(s => `<button class="res" data-tipo="${s}">${s}</button>`).join("");
  document.querySelectorAll("#specialShots .res").forEach(b => b.onclick = () => {
    if(!ctx.pendingResult){ mostrarMensagem("Escolhe primeiro o resultado do remate."); return; }
    finishShot(b.dataset.tipo, null); });
}
function teamStats(team){
  const evs = ctx.game.events.filter(e => e.equipa===team);
  const shots = evs.filter(e => SHOT_RESULTS.includes(e.resultado));
  const goals = evs.filter(e => e.resultado==="Golo").length;
  const xg = shots.reduce((a,e)=>a+(xgOf(e)||0),0);
  const perdas = evs.filter(e => ["Perda Bola","Falha Técnica"].includes(e.resultado)).length;
  const roubos = evs.filter(e => e.resultado==="Roubo Sofrido").length;
  const faltas = evs.filter(e => e.resultado==="Falta Sofrida").length;
  const seteTent = shots.filter(e=>e.tipo==="7m").length;
  const seteGolos = shots.filter(e=>e.tipo==="7m"&&e.resultado==="Golo").length;
  const paceSimples = shots.length + evs.filter(e =>
    ["Perda Bola","Falha Técnica","Roubo Sofrido"].includes(e.resultado)).length;
  // PACE completo: todos os registos validos excepto Time-out/exclusoes/
  // desqualificacao. Evento anulado na reconciliacao nao conta em nenhum
  // PACE; evento sem tempo conta no volume (tempo desconhecido, nao zero).
  const paceCompleto = evs.filter(e =>
    !["Time-out","Exclusão 2'","Desqualificação"].includes(e.resultado) &&
    !String(e.resultado||"").includes("anulado")).length;
  return {goals, shots:shots.length, efic:shots.length?Math.round(100*goals/shots.length)+"%":"—",
          xg:+xg.toFixed(2), perdas, roubos, faltas, sete:seteTent+" / "+seteGolos,
          paceSimples, paceCompleto, paragens:paceCompleto-paceSimples};
}
function confrontoTable(rows, L, A){
  return `<table><tr><th></th><th>${escHtml(homeLabel())}</th><th>${escHtml(oppLabel())}</th><th>Diferença</th></tr>` +
    rows.map(([label,k]) => {
      const d = (typeof L[k]==="number" && typeof A[k]==="number") ? +(L[k]-A[k]).toFixed(2) : "—";
      return `<tr><td>${label}</td><td>${L[k]}</td><td>${A[k]}</td><td>${d}</td></tr>`; }).join("") + "</table>";
}
export const api = registerModule("06-live-render.mjs", { renderPlayers, renderSystems, renderPlayPicker, GOAL_ZONES, finishShot, renderResults, renderCourt, teamStats, confrontoTable });
export { renderPlayers, renderSystems, renderPlayPicker, GOAL_ZONES, finishShot, renderResults, renderCourt, teamStats, confrontoTable };
