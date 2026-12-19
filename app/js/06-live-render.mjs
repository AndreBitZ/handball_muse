// handball_muse modulo 06-live-render.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.41.0";
import {RESULTS, SHOT_RESULTS, SISTEMAS, SITUACOES, SPECIAL, ZONES, xgOf, escHtml, semAcentos, pairInfo, resultLabel , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.41.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.41.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.41.0";
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const addEvent = (...args) => callModule("addEvent", ...args);
const autoSituacao = (...args) => callModule("autoSituacao", ...args);
const fotoHtml = (...args) => callModule("fotoHtml", ...args);
const homeLabel = (...args) => callModule("homeLabel", ...args);
const nomeCurto = (...args) => callModule("nomeCurto", ...args);
const oppLabel = (...args) => callModule("oppLabel", ...args);
const save = (...args) => callModule("save", ...args);
const render = (...args) => callModule("render", ...args);
const renderFocusPanel = (...args) => callModule("renderFocusPanel", ...args);
const wizardValido = (...args) => callModule("wizardValido", ...args);
const clockSec = (...args) => callModule("clockSec", ...args);
// handball_muse modulo 06-live-render.js - Jogadoras, resultados, mapa e sistemas do Ao vivo.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.

// Auto-scroll guiado da recolha: leva ao passo seguinte sem saltos e sem
// mexer se esse passo ja estiver visivel entre o cabecalho fixo (marcador/
// relogio sempre visiveis) e a navegacao inferior. Reduced-motion usa
// deslocacao imediata. So o ultimo pedido pendente corre, para toques
// rapidos nao criarem scrolls concorrentes.
let guidedScrollToken=0;
function guidedLiveScroll(target,options){
  if(typeof document==="undefined"||typeof window==="undefined")return false;
  const recolha=document.getElementById("liveViewRecolha");
  const panel=document.getElementById("panel-live");
  if(!recolha||recolha.hidden||!panel||panel.hidden)return false;
  const token=++guidedScrollToken;
  const run=()=>{
    if(token!==guidedScrollToken)return false;
    const el=typeof target==="string"?document.querySelector(target):target;
    if(!el||typeof el.getBoundingClientRect!=="function")return false;
    const rect=el.getBoundingClientRect();
    if(!rect||!Number.isFinite(rect.top)||!Number.isFinite(rect.bottom)||rect.height<=0)return false;
    const header=document.querySelector("header");
    const headerRect=header&&typeof header.getBoundingClientRect==="function"
      ?header.getBoundingClientRect():null;
    const topLimit=headerRect&&headerRect.bottom>0?Math.min(headerRect.bottom,window.innerHeight):0;
    const nav=document.getElementById("tabNav");
    const navRect=nav&&typeof nav.getBoundingClientRect==="function"
      ?nav.getBoundingClientRect():null;
    const bottomLimit=navRect&&navRect.top>topLimit&&navRect.top<window.innerHeight
      ?navRect.top:window.innerHeight;
    const desiredTop=topLimit+8+Math.max(0,Number(options&&options.offset)||0);
    const fullyVisible=rect.top>=topLimit+8&&rect.bottom<=bottomLimit-8;
    const alignedTop=Math.abs(rect.top-desiredTop)<=12&&rect.bottom>desiredTop;
    if(fullyVisible||alignedTop)return false;
    const destination=Math.max(0,Math.round((window.scrollY||0)+rect.top-desiredTop));
    if(Math.abs(destination-(window.scrollY||0))<8)return false;
    const reduced=typeof window.matchMedia==="function"&&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({top:destination,behavior:reduced?"auto":"smooth"});
    return true;
  };
  if(typeof window.requestAnimationFrame==="function")window.requestAnimationFrame(run);
  else run();
  return true;
}
const COURT_TEAMS=["MinhaEquipa","Adversário"];
const courtKey=pl=>String(pl&&pl[2]||pl&&pl[1]||"");
function normalizeCourtState(g){
  g=g||ctx.game; if(!g)return g;
  g.courtFlip=false; // campo sempre normal, sem espelho em nenhuma parte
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
  // Historico Plus/Minus: qualquer mudanca Entrar/Sair/GR fecha o sete
  // anterior e abre o novo no tempo actual do relogio do jogo.
  if(g===ctx.game){try{HandballPlusMinus.syncLineupStints(g,clockSec());}catch(e){}}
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
    const wiz=wizardValido();
    if(wiz&&(wiz.step===1||wiz.step===2))guidedLiveScroll("#seteGuiado");
    else if(SHOT_RESULTS.includes(ctx.pendingResult))guidedLiveScroll("#courtCard");
    else guidedLiveScroll("#results",{offset:48});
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
  // Contraparte bloco/roubo: passo rapido opcional depois de gravar.
  // Cancelar/sem identificar mantem o evento e as estatisticas de equipa.
  const pairEl=$("pairPicker");
  if(pairEl){
    const prompt=ctx.pairPrompt;
    const ev=prompt&&prompt.gameId===ctx.game.id
      ? ctx.game.events.find(e=>e.id===prompt.eventId) : null;
    const pair=ev?pairInfo(ev):null;
    if(!pair){ if(prompt)ctx.pairPrompt=null; pairEl.innerHTML=""; }
    else{
      const team=pair.counterpart.equipa;
      const onCourt=new Set(ctx.game.onCourtByTeam[team]||[]);
      const roster=[...(ctx.game.rosters[team]||[])].sort((a,b)=>
        (onCourt.has(courtKey(b))-onCourt.has(courtKey(a))) ||
        (Number(a[0])||0)-(Number(b[0])||0));
      const pergunta=pair.counterpartRole==="fez"
        ? (pair.kind==="bloco"?"Quem fez o bloco?":"Quem fez o roubo?")
        : (pair.kind==="bloco"?"Quem sofreu o bloco?":"Quem sofreu o roubo?");
      pairEl.innerHTML=`<section class="pairPickerCard" aria-label="Identificar contraparte">
        <div class="pairPickerHead"><div><h3>${pergunta}</h3>
        <p>Evento já gravado: ${escHtml(resultLabel(ev.resultado))} · ${escHtml(courtLabel(ev.equipa))} nº${escHtml(ev.numero??"")} ${escHtml(nomeCurto(ev.jogadora||""))} ${pair.primaryRole==="sofreu"?"sofreu":"fez"}. Toca na adversária de ${escHtml(courtLabel(team))} que ${pair.counterpartRole} para contar fez e sofreu.</p></div>
        <button type="button" data-pair-cancel>Sem identificar / cancelar</button></div>
        <div class="pairPickerGrid">${roster.map(pl=>`
          <button type="button" class="pairPlayer" data-pair-player="${escHtml(pl[0])}" aria-label="Identificar ${escHtml(courtLabel(team))} número ${escHtml(pl[0])} ${escHtml(nomeCurto(pl[1]))}">
            ${livePhotoHtml(team,pl)}<b>${escHtml(pl[0])}</b><span>${escHtml(nomeCurto(pl[1]))}</span>
            <small>${escHtml(positionOf(team,pl,false))}${onCourt.has(courtKey(pl))?" · em campo":""}</small>
          </button>`).join("")||'<p class="hint">Plantel adversário vazio: evento fica guardado sem contraparte identificada.</p>'}</div>
      </section>`;
      pairEl.querySelector("[data-pair-cancel]").onclick=()=>{
        ctx.pairPrompt=null; pairEl.innerHTML="";
        mostrarMensagem("Evento mantido sem contraparte identificada. Podes identificar depois em Time Line → Eventos → Editar.");
        guidedLiveScroll("#liveRostersCard");
      };
      pairEl.querySelectorAll("[data-pair-player]").forEach(b=>b.onclick=()=>{
        const pl=(ctx.game.rosters[team]||[]).find(x=>String(x[0])===String(b.dataset.pairPlayer));
        if(!pl)return;
        ev.contraparteNumero=pl[0];
        ev.contraparteJogadora=semAcentos(pl[1]);
        ev.contraparteCipa=pl[2]?String(pl[2]):null;
        ev.contraparteEquipa=team;
        ev.contrapartePapel=pair.counterpartRole;
        ev.editadoEm=new Date().toISOString();
        ctx.game.updatedAt=ev.editadoEm;
        ctx.pairPrompt=null;
        save(); render();
        const done=pairInfo(ev);
        mostrarMensagem((done.kind==="bloco"?"Bloco":"Roubo")+": fez "+done.maker.numero+" "+nomeCurto(done.maker.jogadora||"")+
          " · sofreu "+done.victim.numero+" "+nomeCurto(done.victim.jogadora||"")+".");
        guidedLiveScroll("#liveRostersCard");
      });
    }
  }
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
    guidedLiveScroll("#goalZonePicker");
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
    ["Perda Bola","Falha Técnica","Roubo Sofrido","Bloco Sofrido"].includes(r) ? "perda" :
    ["Exclusão 2'","Desqualificação"].includes(r) ? "raro" : "";
  // Recolha: so Bloco Sofrido/Roubo Sofrido e sem Time-out no Resultado
  // (botao Time Out proprio abaixo da Time Line). Bloco/Roubo Feito e
  // Time-out continuam em RESULTS para editor, eventos antigos e stats.
  $("results").innerHTML = RESULTS.filter(r=>r!=="Bloco"&&r!=="Roubo Feito"&&r!=="Time-out").map(r =>
    `<button class="res ${cls(r)} ${ctx.pendingResult===r?"sel":""}" data-r="${r}" title="${r==="Bloco Sofrido"||r==="Roubo Sofrido"?"A jogadora seleccionada sofreu; a adversária seguinte fez":""}">${resultLabel(r)}</button>`).join("");
  document.querySelectorAll("#results .res").forEach(b => b.onclick = () => {
    ctx.pendingResult = b.dataset.r;
    if(SHOT_RESULTS.includes(ctx.pendingResult)){ renderResults();
      $("flowHint").innerHTML = '<span class="warn">Agora toca no mapa onde foi o remate.</span>';
      guidedLiveScroll("#courtCard");
    } else addEvent(null,null);
  });
}
function renderCourt(){
  // Campo NUNCA espelhado (Andre, 19 dez 2026): Esq sempre a esquerda e
  // Dir sempre a direita, na 1a e na 2a parte. Sem inversao automatica
  // visual ao intervalo; o rotulo tocado e a zona guardada sao os mesmos.
  // Fundo: meio campo oficial proporcional (20x20m a 30px/m), baliza em
  // cima; as 4 linhas exactas do Andre ficam por cima.
  $("court").innerHTML = `<rect class="courtSurface" x="0" y="0" width="600" height="600"></rect>` + ZONES.map(z => {
    const zona = z[2];
    const label = z[0];
    return `<rect class="zone" x="${z[3]}" y="${z[4]}" width="${z[5]}" height="${z[6]}" rx="10" data-tipo="${z[1]}" data-zona="${zona}"></rect>
     <text class="zlabel" x="${z[3]+z[5]/2}" y="${z[4]+z[6]/2+5}">${label}</text>`; }).join("")
    + `<g transform="scale(30)">${HandballCourt.halfCourtLinesSvg()}</g>`;
  document.querySelectorAll(".zone").forEach(r => r.onclick = () => {
    if(!ctx.pendingResult){ mostrarMensagem("Escolhe primeiro o resultado do remate."); return; }
    finishShot(r.dataset.tipo, r.dataset.zona); });
  const specialLabel={"CA 1ª":"CA1","CA 2ª":"CA2","CA 3ª":"CA3","7m":"7m","BA":"BA"};
  $("specialShots").innerHTML = SPECIAL.map(s => `<button class="res" data-tipo="${s}" title="${s}" aria-label="${s}">${specialLabel[s]||s}</button>`).join("");
  document.querySelectorAll("#specialShots .res").forEach(b => b.onclick = () => {
    if(!ctx.pendingResult){ mostrarMensagem("Escolhe primeiro o resultado do remate."); return; }
    finishShot(b.dataset.tipo, null); });
}
function teamStats(team){
  const evs = ctx.game.events.filter(e => e.equipa===team);
  const pairs = ctx.game.events.map(pairInfo).filter(Boolean);
  const shots = evs.filter(e => SHOT_RESULTS.includes(e.resultado));
  const goals = evs.filter(e => e.resultado==="Golo").length;
  const xg = shots.reduce((a,e)=>a+(xgOf(e)||0),0);
  const perdas = evs.filter(e => ["Perda Bola","Falha Técnica"].includes(e.resultado)).length;
  const roubos = pairs.filter(p=>p.kind==="roubo"&&p.victimTeam===team).length;
  const blocosFeitos = pairs.filter(p=>p.kind==="bloco"&&p.makerTeam===team).length;
  const blocosSofridos = pairs.filter(p=>p.kind==="bloco"&&p.victimTeam===team).length;
  const roubosFeitos = pairs.filter(p=>p.kind==="roubo"&&p.makerTeam===team).length;
  const roubosSofridos = roubos;
  const faltas = evs.filter(e => e.resultado==="Falta Sofrida").length;
  const seteTent = shots.filter(e=>e.tipo==="7m").length;
  const seteGolos = shots.filter(e=>e.tipo==="7m"&&e.resultado==="Golo").length;
  const paceSimples = shots.length + evs.filter(e =>
    ["Perda Bola","Falha Técnica"].includes(e.resultado)).length +
    pairs.filter(p=>p.victimTeam===team).length;
  // PACE completo: todos os registos validos excepto Time-out/exclusoes/
  // desqualificacao. Evento anulado na reconciliacao nao conta em nenhum
  // PACE; evento sem tempo conta no volume (tempo desconhecido, nao zero).
  const paceCompleto = evs.filter(e =>
    !["Time-out","Exclusão 2'","Desqualificação"].includes(e.resultado) &&
    !String(e.resultado||"").includes("anulado")).length;
  return {goals, shots:shots.length, efic:shots.length?Math.round(100*goals/shots.length)+"%":"—",
          xg:+xg.toFixed(2), perdas, roubos, blocosFeitos, blocosSofridos, roubosFeitos, roubosSofridos, faltas, sete:seteTent+" / "+seteGolos,
          paceSimples, paceCompleto, paragens:paceCompleto-paceSimples};
}
function confrontoTable(rows, L, A){
  return `<table><tr><th></th><th>${escHtml(homeLabel())}</th><th>${escHtml(oppLabel())}</th><th>Diferença</th></tr>` +
    rows.map(([label,k]) => {
      const d = (typeof L[k]==="number" && typeof A[k]==="number") ? +(L[k]-A[k]).toFixed(2) : "—";
      return `<tr><td>${label}</td><td>${L[k]}</td><td>${A[k]}</td><td>${d}</td></tr>`; }).join("") + "</table>";
}
export const api = registerModule("06-live-render.mjs", { renderPlayers, renderSystems, renderPlayPicker, GOAL_ZONES, finishShot, renderResults, renderCourt, teamStats, confrontoTable, normalizeCourtState, seleccionarGR, courtKey, guidedLiveScroll });
export { renderPlayers, renderSystems, renderPlayPicker, GOAL_ZONES, finishShot, renderResults, renderCourt, teamStats, confrontoTable, normalizeCourtState, seleccionarGR, courtKey, guidedLiveScroll };
