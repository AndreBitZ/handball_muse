// handball_muse modulo 06-live-render.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.35.0";
import {RESULTS, SHOT_RESULTS, SISTEMAS, SITUACOES, SPECIAL, ZONES, xgOf, escHtml, semAcentos , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.35.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.35.0";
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
const COURT_TEAMS=["MinhaEquipa","Adversário"];
const courtKey=pl=>String(pl&&pl[2]||pl&&pl[1]||"");
function normalizeCourtState(g){
  g=g||ctx.game; if(!g)return g;
  if(!g.rosters)g.rosters={MinhaEquipa:[],"Adversário":[]};
  if(!Array.isArray(g.onCourt))g.onCourt=[];
  if(!g.onCourtByTeam||typeof g.onCourtByTeam!=="object"||Array.isArray(g.onCourtByTeam))
    g.onCourtByTeam={MinhaEquipa:[...g.onCourt],"Adversário":[]};
  if(!g.minutesByCipa||typeof g.minutesByCipa!=="object"||Array.isArray(g.minutesByCipa))g.minutesByCipa={};
  if(!g.minutesByCourt||typeof g.minutesByCourt!=="object"||Array.isArray(g.minutesByCourt))
    g.minutesByCourt={MinhaEquipa:{},"Adversário":{}};
  COURT_TEAMS.forEach(team=>{
    const valid=new Set((g.rosters[team]||[]).map(courtKey));
    g.onCourtByTeam[team]=[...new Set((Array.isArray(g.onCourtByTeam[team])?g.onCourtByTeam[team]:[]).map(String))]
      .filter(k=>valid.has(k));
    if(!g.minutesByCourt[team]||typeof g.minutesByCourt[team]!=="object"||Array.isArray(g.minutesByCourt[team]))
      g.minutesByCourt[team]={};
  });
  COURT_TEAMS.forEach(team=>{
    const value=team==="MinhaEquipa"?g.gr:g.grAdv;
    const pl=(g.rosters[team]||[]).find(x=>value===x[1]||value===x[0]+" "+x[1]);
    if(value&&!pl){ if(team==="MinhaEquipa")g.gr=null; else g.grAdv=null; }
    else if(pl&&!g.finished&&g.onCourtByTeam[team].length<7&&!g.onCourtByTeam[team].includes(courtKey(pl)))
      g.onCourtByTeam[team].push(courtKey(pl));
  });
  g.onCourt=[...g.onCourtByTeam.MinhaEquipa];
  return g;
}
function grPlayerOf(team,g){
  g=g||ctx.game; const value=team==="MinhaEquipa"?g.gr:g.grAdv;
  return (g.rosters[team]||[]).find(pl=>value===pl[1]||value===pl[0]+" "+pl[1])||null;
}
function seleccionarGR(team,pl){
  const g=normalizeCourtState(ctx.game); if(!pl)return false;
  const key=courtKey(pl),selected=g.onCourtByTeam[team];
  if(!selected.includes(key)){
    if(selected.length>=7){
      const old=grPlayerOf(team,g),oldKey=old?courtKey(old):null;
      if(oldKey&&selected.includes(oldKey))g.onCourtByTeam[team]=selected.filter(k=>k!==oldKey);
      else{
        mostrarMensagem("Já estão 7 em campo em "+(team==="MinhaEquipa"?homeLabel():oppLabel())+
          ". Tira uma jogadora antes de pôr esta GR em campo. Nada foi alterado.");
        return false;
      }
    }
    g.onCourtByTeam[team].push(key);
  }
  if(team==="MinhaEquipa")g.gr=pl[0]+" "+pl[1]; else g.grAdv=pl[0]+" "+pl[1];
  g.onCourt=[...g.onCourtByTeam.MinhaEquipa];
  return true;
}
function renderPlayers(){
  // Scouting focado e registo rapido so se activam/desactivam nas
  // Definicoes. O Ao vivo apenas respeita a preferencia guardada.
  if(!ctx.game.finished)ctx.game.fastMode=!!ctx.store.fastModeDefault;
  if(!ctx.store.focusModeEnabled)ctx.game.focusPlayer=null;
  normalizeCourtState(ctx.game);
  autoSituacao();
  const courtLabel=team=>team==="MinhaEquipa"?homeLabel():oppLabel();
  const positionOf=(team,pl,isGr)=>{
    if(isGr)return "GR em campo";
    const athlete=pl[2]&&ctx.store.atletas?ctx.store.atletas[pl[2]]:null;
    if(ctx.HandballZerozero&&ctx.HandballZerozero.positionLabel)
      return ctx.HandballZerozero.positionLabel(athlete,ctx.store.posicoesZerozero,pl[2],ctx.game.escalao,
        {nome:pl[1],numero:pl[0],equipa:courtLabel(team)});
    return athlete&&athlete.posicao?athlete.posicao:"posição por definir";
  };

  // Foto ao vivo para identificar depressa: atleta conhecida primeiro,
  // depois plantel FAP do escalao do jogo (CIPA; sem CIPA, equipa+numero+
  // nome normalizados). Indice construido uma vez por render, nunca por
  // cartao. fotoHtml aplica dominio FPA e a preferencia senior/Sub18;
  // sem foto (ou erro de rede) ficam as iniciais no mesmo tamanho fixo.
  const normFotoKey=v=>semAcentos(String(v||"")).toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const fapFotoPorCipa=new Map(),fapFotoPorEquipaNumeroNome=new Map();
  const youthGame=/sub\s*(16|18)|juvenil|junior/i.test(String(ctx.game.escalao||""));
  Object.entries((ctx.store.fap&&ctx.store.fap.escaloes)||{}).forEach(([key,esc])=>{
    const label=String((esc&&esc.label)||key||"");
    const youthEsc=/sub\s*(16|18)|juvenil|junior/i.test(label+" "+key);
    if(ctx.game.escalao&&youthEsc!==youthGame)return;
    ((esc&&esc.equipas)||[]).forEach(team=>{
      ((team&&team.plantel)||[]).forEach(pl=>{
        if(!pl||!pl.fotoUrl)return;
        if(pl.cipa&&!fapFotoPorCipa.has(String(pl.cipa)))
          fapFotoPorCipa.set(String(pl.cipa),pl.fotoUrl);
        const k=normFotoKey(team.nome)+"|"+String(pl.numero??"")+"|"+
          normFotoKey(nomeCurto(pl.nomeCurto||pl.nome||""));
        if(!fapFotoPorEquipaNumeroNome.has(k))fapFotoPorEquipaNumeroNome.set(k,pl.fotoUrl);
      });
    });
  });
  const livePhotoHtml=(team,pl)=>{
    const fallback=(pl[2]&&fapFotoPorCipa.get(String(pl[2])))||
      fapFotoPorEquipaNumeroNome.get(normFotoKey(courtLabel(team))+"|"+String(pl[0])+"|"+normFotoKey(nomeCurto(pl[1])))||"";
    const words=semAcentos(nomeCurto(pl[1])).split(/\s+/).filter(Boolean);
    const initials=((words[0]||"?")[0]+(words.length>1?words[words.length-1][0]:"")).toUpperCase();
    return `<span class="livePlayerPhoto" aria-hidden="true"><span class="livePlayerInitials">${escHtml(initials)}</span>${fotoHtml(pl[2]||"",pl[1],false,ctx.game.escalao,fallback)}</span>`;
  };
  // Uma so dashboard: adversario a esquerda, a minha equipa a direita.
  // O cartao selecciona para o evento; Entrar/Sair e GR sao botoes proprios.
  const rosterHtml=team=>{
    const roster=ctx.game.rosters[team]||[];
    const grAtual=grPlayerOf(team,ctx.game);
    const grTxt=grAtual?grAtual[0]+" "+nomeCurto(grAtual[1]):"por escolher";
    const cards=roster.map(pl=>{
      const key=courtKey(pl),on=ctx.game.onCourtByTeam[team].includes(key);
      const secs=(ctx.game.minutesByCourt[team]||{})[key] ??
        (team==="MinhaEquipa"?(ctx.game.minutesByCipa[key]||0):0);
      const mins=Math.floor((Number(secs)||0)/60);
      const isGr=!!grAtual&&courtKey(grAtual)===key;
      const selected=ctx.game.team===team&&ctx.game.player&&String(ctx.game.player[0])===String(pl[0])&&
        (!ctx.game.player[2]||!pl[2]||String(ctx.game.player[2])===String(pl[2]));
      return `<article class="livePlayerCard ${on?"onCourt":"bench"} ${selected?"sel":""} ${isGr?"isGr":""}" data-live-team="${team}" data-n="${escHtml(pl[0])}">
        <button class="livePlayerMain player ${selected?"sel":""}" data-select-player="${escHtml(pl[0])}" data-select-team="${team}" aria-pressed="${selected?"true":"false"}" aria-label="Seleccionar ${escHtml(courtLabel(team))} número ${escHtml(pl[0])} ${escHtml(nomeCurto(pl[1]))} para o evento">
          ${livePhotoHtml(team,pl)}<b>${escHtml(pl[0])}</b><span>${escHtml(nomeCurto(pl[1]))}</span>
          <small>${escHtml(positionOf(team,pl,isGr))}</small>
          <small class="liveCourtState">${on?"EM CAMPO":"banco"} · ${mins}'${isGr?" · GR":""}</small>
        </button>
        <div class="livePlayerActions">
          <button data-court="${escHtml(key)}" data-court-player-team="${team}" data-court-n="${escHtml(pl[0])}" aria-label="${on?"Tirar":"Pôr"} ${escHtml(nomeCurto(pl[1]))} ${on?"de":"em"} campo">${on?"Sair":"Entrar"}</button>
          <button data-gr-select="${escHtml(pl[0])}" data-gr-team="${team}" class="${isGr?"sel":""}" aria-pressed="${isGr?"true":"false"}" aria-label="Escolher ${escHtml(nomeCurto(pl[1]))} como guarda-redes de ${escHtml(courtLabel(team))}">GR${isGr?" ✓":""}</button>
        </div>
      </article>`;
    }).join("");
    return `<section class="liveRoster ${team==="MinhaEquipa"?"liveRosterHome":"liveRosterAway"} ${ctx.game.team===team?"teamSel":""}" data-roster-team="${team}">
      <header><strong>${escHtml(courtLabel(team))}</strong><span>${ctx.game.onCourtByTeam[team].length}/7 em campo</span><small>GR: ${escHtml(grTxt)}</small></header>
      <div class="liveRosterGrid">${cards||'<p class="hint">Plantel vazio — carrega as equipas reais ou edita os plantéis antes do jogo.</p>'}</div>
    </section>`;
  };
  $("liveRosters").className="liveRosters"+(ctx.game.fastMode?" fastMode":"");
  $("liveRosters").innerHTML=rosterHtml("Adversário")+rosterHtml("MinhaEquipa");
  document.querySelectorAll("[data-select-player]").forEach(b=>b.onclick=()=>{
    if(ctx.game.focusPlayer){ mostrarMensagem("Modo uma jogadora activo. Escolhe Sem jogadora focada ou desactiva o modo nas Definições."); return; }
    const team=b.dataset.selectTeam;
    ctx.game.team=team;
    ctx.game.player=(ctx.game.rosters[team]||[]).find(p=>String(p[0])===String(b.dataset.selectPlayer))||null;
    save(); renderPlayers();
  });
  document.querySelectorAll("[data-court]").forEach(b=>b.onclick=()=>{
    const team=b.dataset.courtPlayerTeam,key=b.dataset.court;
    const selected=ctx.game.onCourtByTeam[team]||[];
    if(selected.includes(key)){
      ctx.game.onCourtByTeam[team]=selected.filter(x=>x!==key);
      const gr=grPlayerOf(team,ctx.game);
      if(gr&&courtKey(gr)===key){ if(team==="MinhaEquipa")ctx.game.gr=null; else ctx.game.grAdv=null; }
    }else{
      if(selected.length>=7){
        mostrarMensagem("Já estão 7 em campo em "+courtLabel(team)+
          ". Tira uma jogadora antes de entrar outra. Nada foi alterado.");
        return;
      }
      ctx.game.onCourtByTeam[team]=[...selected,key];
    }
    ctx.game.onCourt=[...ctx.game.onCourtByTeam.MinhaEquipa];
    ctx.game.updatedAt=new Date().toISOString();
    save();renderPlayers();});
  document.querySelectorAll("[data-gr-select]").forEach(b=>b.onclick=()=>{
    const team=b.dataset.grTeam;
    const pl=(ctx.game.rosters[team]||[]).find(p=>String(p[0])===String(b.dataset.grSelect));
    if(!pl)return;
    const atual=grPlayerOf(team,ctx.game);
    if(atual&&courtKey(atual)===courtKey(pl)){
      if(team==="MinhaEquipa")ctx.game.gr=null; else ctx.game.grAdv=null;
    }else if(!seleccionarGR(team,pl))return;
    ctx.game.updatedAt=new Date().toISOString();
    save();renderPlayers();});
  $("situacao").innerHTML = SITUACOES.map(s =>
    `<button class="sit ${ctx.game.situacaoManual&&ctx.game.situacao===s?"sel":""}" data-s="${s}">${s}</button>`).join("") +
    `<button class="sit ${!ctx.game.situacaoManual?"sel":""}" data-s-auto="1" title="Situação calculada pelas exclusões activas">Automática</button>` +
    (ctx.game.situacaoManual?`<span class="hint">manual: ${escHtml(ctx.game.situacao)} fica até mudares</span>`:`<span class="hint">automática: ${escHtml(ctx.game.situacao)}</span>`);
  document.querySelectorAll("#situacao [data-s]").forEach(b => b.onclick = () => {
    ctx.game.situacao=b.dataset.s; ctx.game.situacaoManual=true; save(); renderPlayers(); });
  document.querySelectorAll("#situacao [data-s-auto]").forEach(b => b.onclick = () => {
    ctx.game.situacaoManual=false; autoSituacao(); save(); renderPlayers(); });
  $("minutesHint").textContent=ctx.game.fastMode
    ? "Registo rápido activo nas Definições: minutos/substituições escondidos; os dois plantéis continuam visíveis para seleccionar o evento."
    : ["Adversário","MinhaEquipa"].map(team=>
      courtLabel(team)+": "+ctx.game.onCourtByTeam[team].length+"/7 em campo").join(" · ")+
      ". Minutos por atleta no perfil e no jogo.";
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
  // Orientacao automatica por parte; sem controlo manual no ecra.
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
export const api = registerModule("06-live-render.mjs", { renderPlayers, renderSystems, renderPlayPicker, GOAL_ZONES, finishShot, renderResults, renderCourt, teamStats, confrontoTable, normalizeCourtState, seleccionarGR, courtKey });
export { renderPlayers, renderSystems, renderPlayPicker, GOAL_ZONES, finishShot, renderResults, renderCourt, teamStats, confrontoTable, normalizeCourtState, seleccionarGR, courtKey };
