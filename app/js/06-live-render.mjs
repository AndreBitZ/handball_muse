// handball_muse modulo 06-live-render.mjs - ES module (fase 2 completa).
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.183.0";
import {RESULTS, SHOT_RESULTS, SISTEMAS, SITUACOES, SPECIAL, ZONES, xgOf, escHtml, semAcentos, pairInfo, resultLabel, isAnnulledEvent, isLossEventForTeam, paceTeamOfEvent, isPaceSimpleEvent, isPaceCompleteEvent , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.183.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.183.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.183.0";
import { HandballPlaybook } from "./32-playbook.mjs?v=v8.183.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.183.0";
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
const fmtClock = (...args) => callModule("fmtClock", ...args);
const trocarPosseManual = (...args) => callModule("trocarPosseManual", ...args);
// handball_muse modulo 06-live-render.js - Jogadoras, resultados, mapa e sistemas do Ao vivo.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.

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
function normalizeCourtStateRaw(g){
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
  if(g===ctx.game){try{HandballPlusMinus.syncLineupStints(g,clockSec());}catch(e){}}
  return g;
}
const courtSignature=g=>JSON.stringify({
  rosters:g.rosters,onCourt:g.onCourt,onCourtByTeam:g.onCourtByTeam,
  minutesByCipa:g.minutesByCipa,minutesByCourt:g.minutesByCourt,
  gr:g.gr||null,grAdv:g.grAdv||null,lineupStints:g.lineupStints||[],
  plusMinusCoverageStart:g.plusMinusCoverageStart??null,courtFlip:!!g.courtFlip});
function normalizeCourtState(g){
  g=g||ctx.game; if(!g)return g;
  if(g!==ctx.game)return normalizeCourtStateRaw(g);
  return ctx.mutateGame(ctx.domainActions.COURT_CHANGED,
    game=>normalizeCourtStateRaw(game),
    {validate:"court",signature:courtSignature});
}
function grPlayerOf(team,g){
  g=g||ctx.game; const value=team==="MinhaEquipa"?g.gr:g.grAdv;
  return (g.rosters[team]||[]).find(pl=>value===pl[1]||value===pl[0]+" "+pl[1])||null;
}
function seleccionarGR(team,pl){
  const g=normalizeCourtState(ctx.game); if(!pl)return false;
  const key=courtKey(pl),selected=g.onCourtByTeam[team];
  if(!selected.includes(key)&&selected.length>=7){
    const old=grPlayerOf(team,g),oldKey=old?courtKey(old):null;
    if(!(oldKey&&selected.includes(oldKey))){
      mostrarMensagem("Já estão 7 em campo em "+(team==="MinhaEquipa"?homeLabel():oppLabel())+
        ". Tira uma jogadora antes de pôr esta GR em campo. Nada foi alterado.");
      return false;
    }
  }
  return ctx.mutateGame(ctx.domainActions.COURT_CHANGED,game=>{
    const sel=game.onCourtByTeam[team];
    if(!sel.includes(key)){
      if(sel.length>=7){
        const old=grPlayerOf(team,game),oldKey=old?courtKey(old):null;
        game.onCourtByTeam[team]=sel.filter(k=>k!==oldKey);
      }
      game.onCourtByTeam[team].push(key);
    }
    if(team==="MinhaEquipa")game.gr=pl[0]+" "+pl[1];
    else game.grAdv=pl[0]+" "+pl[1];
    game.onCourt=[...game.onCourtByTeam.MinhaEquipa];
    return true;
  },{validate:"court",team});
}
function renderPlayers(){
  const _focusEl=document.activeElement;
  const _focusSel=_focusEl&&_focusEl.closest&&_focusEl.closest("#liveRosters,#situacao")
    ? ["data-select-team","data-select-player","data-court","data-gr-team","data-gr-select","data-s"]
      .filter(a=>_focusEl.getAttribute(a)!=null)
      .map(a=>`[${a}="${String(_focusEl.getAttribute(a)).replace(/"/g,'\\"')}"]`).join("")
    : "";
  if((!ctx.game.finished&&ctx.game.fastMode!==!!ctx.store.fastModeDefault)||
     (!ctx.store.focusModeEnabled&&ctx.game.focusPlayer!==null))
    ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
      if(!g.finished)g.fastMode=!!ctx.store.fastModeDefault;
      if(!ctx.store.focusModeEnabled)g.focusPlayer=null;
    },{validate:"lifecycle",snapshot:false});
  normalizeCourtState(ctx.game);
  autoSituacao();
  const courtLabel=team=>team==="MinhaEquipa"?homeLabel():oppLabel();
  const positionOf=(team,pl,isGr)=>{
    if(isGr)return "GR em campo";
    const athlete=pl[2]&&ctx.store.atletas?ctx.store.atletas[pl[2]]:null;
    if(ctx.HandballIdentity&&ctx.HandballIdentity.positionLabel)
      return ctx.HandballIdentity.positionLabel(athlete);
    return athlete&&athlete.posicao?athlete.posicao:"posição por definir";
  };

  // nome normalizados). Indice construido uma vez por render, nunca por
  const normFotoKey=v=>semAcentos(String(v||"")).toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const fapFotoPorCipa=new Map(),fapFotoPorEquipaNumeroNome=new Map();
  const youthGame=/sub\s*(12|14|16|18)|juvenil|junior/i.test(String(ctx.game.escalao||""));
  Object.entries((ctx.store.fap&&ctx.store.fap.escaloes)||{}).forEach(([key,esc])=>{
    const label=String((esc&&esc.label)||key||"");
    const youthEsc=/sub\s*(12|14|16|18)|juvenil|junior/i.test(label+" "+key);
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
  const pendingSub=()=>{
    const pend=ctx.pendingSubstitution;
    if(!pend||pend.gameId!==ctx.game.id||ctx.game.fastMode){ctx.pendingSubstitution=null;return null;}
    const roster=ctx.game.rosters[pend.team]||[];
    const incoming=roster.find(pl=>courtKey(pl)===pend.key);
    if(!incoming||ctx.game.onCourtByTeam[pend.team].includes(pend.key)||
       ctx.game.onCourtByTeam[pend.team].length<7){ctx.pendingSubstitution=null;return null;}
    return {...pend,player:incoming};
  };
  const completeSubstitution=(team,outgoing)=>{
    const pend=pendingSub();
    if(!pend||pend.team!==team||!outgoing)return false;
    const selected=ctx.game.onCourtByTeam[team]||[];
    const outKey=courtKey(outgoing);
    if(!selected.includes(outKey)||selected.includes(pend.key))return false;
    const grBefore=grPlayerOf(team,ctx.game);
    const outgoingWasGr=!!grBefore&&courtKey(grBefore)===outKey;
    ctx.mutateGame(ctx.domainActions.COURT_CHANGED,g=>{
      g.onCourtByTeam[team]=selected.map(k=>k===outKey?pend.key:k);
      if(pend.asGr){
        if(team==="MinhaEquipa")g.gr=pend.player[0]+" "+pend.player[1];
        else g.grAdv=pend.player[0]+" "+pend.player[1];
      }else if(outgoingWasGr){
        if(team==="MinhaEquipa")g.gr=null; else g.grAdv=null;
      }
      g.onCourt=[...g.onCourtByTeam.MinhaEquipa];
      g.updatedAt=new Date().toISOString();
    },{validate:"court",team});
    ctx.pendingSubstitution=null;
    save();renderPlayers();
    mostrarMensagem("Substituição "+courtLabel(team)+": entra nº"+pend.player[0]+" "+
      nomeCurto(pend.player[1])+(pend.asGr?" como GR":"")+", sai nº"+outgoing[0]+" "+
      nomeCurto(outgoing[1])+"."+(outgoingWasGr&&!pend.asGr?
      " GR por escolher: toca GR numa das sete em campo.":""));
    guidedLiveScroll('[data-roster-team="'+team+'"] .liveCourtZone');
    return true;
  };
  const rosterHtml=team=>{
    const roster=ctx.game.rosters[team]||[];
    const grAtual=grPlayerOf(team,ctx.game);
    const grTxt=grAtual?grAtual[0]+" "+nomeCurto(grAtual[1]):"por escolher";
    const pend=pendingSub();
    const pendHere=pend&&pend.team===team?pend:null;
    const onKeys=ctx.game.onCourtByTeam[team]||[];
    const onSet=new Set(onKeys);
    const byNumber=(a,b)=>(Number(a[0])||0)-(Number(b[0])||0)||
      String(a[1]).localeCompare(String(b[1]));
    const onCourtPlayers=onKeys.map(k=>roster.find(pl=>courtKey(pl)===k)).filter(Boolean);
    const benchPlayers=roster.filter(pl=>!onSet.has(courtKey(pl))).sort(byNumber);
    const cardHtml=pl=>{
      const key=courtKey(pl),on=onSet.has(key);
      const secs=(ctx.game.minutesByCourt[team]||{})[key] ??
        (team==="MinhaEquipa"?(ctx.game.minutesByCipa[key]||0):0);
      const mins=Math.floor((Number(secs)||0)/60);
      const isGr=!!grAtual&&courtKey(grAtual)===key;
      const isPending=!!pendHere&&pendHere.key===key;
      const isSubTarget=!!pendHere&&on;
      const selected=ctx.game.team===team&&ctx.game.player&&String(ctx.game.player[0])===String(pl[0])&&
        (!ctx.game.player[2]||!pl[2]||String(ctx.game.player[2])===String(pl[2]));
      const courtLabelBtn=isPending?"Cancelar entrada":isSubTarget?"Substituir":on?"Sair":"Entrar";
      const grMarked=isGr||(isPending&&pendHere.asGr);
      return `<article class="hm-card livePlayerCard ${on?"onCourt":"bench"} ${selected?"sel":""} ${isGr?"isGr":""} ${isPending?"subPending":""} ${isSubTarget?"subTarget":""}" data-live-team="${team}" data-n="${escHtml(pl[0])}">
        <button class="hm-btn livePlayerMain player ${selected?"sel":""}" data-select-player="${escHtml(pl[0])}" data-select-team="${team}" aria-pressed="${selected?"true":"false"}" aria-label="${isSubTarget?"Substituir por "+escHtml(nomeCurto(pendHere.player[1]))+", sai":"Seleccionar"} ${escHtml(courtLabel(team))} número ${escHtml(pl[0])} ${escHtml(nomeCurto(pl[1]))}${isSubTarget?"":" para o evento"}">
          ${livePhotoHtml(team,pl)}<b>${escHtml(pl[0])}</b><span>${escHtml(nomeCurto(pl[1]))}</span>
          <small>${escHtml(positionOf(team,pl,isGr))}</small>
          <small class="liveCourtState">${isPending?"PRONTA A ENTRAR":on?"EM CAMPO":"banco"} · ${mins}'${isGr?" · GR":isPending&&pendHere.asGr?" · entra como GR":""}</small>
        </button>
        <div class="livePlayerActions">
          <button class="hm-btn" data-court="${escHtml(key)}" data-court-player-team="${team}" data-court-n="${escHtml(pl[0])}" aria-label="${escHtml(courtLabelBtn)} ${escHtml(nomeCurto(pl[1]))}">${courtLabelBtn}</button>
          <button data-gr-select="${escHtml(pl[0])}" data-gr-team="${team}" class="hm-btn ${grMarked?"sel":""}" aria-pressed="${grMarked?"true":"false"}" aria-label="Escolher ${escHtml(nomeCurto(pl[1]))} como guarda-redes de ${escHtml(courtLabel(team))}">GR${grMarked?" ✓":""}</button>
        </div>
      </article>`;
    };
    const subBanner=pendHere?`<div class="liveSubBanner" role="status">
        <div><strong>Substituição ${escHtml(courtLabel(team))}</strong>
        <span>Entra nº${escHtml(pendHere.player[0])} ${escHtml(nomeCurto(pendHere.player[1]))}${pendHere.asGr?" como GR":""} — toca em quem sai das sete em campo.</span>
</div>
        <button class="hm-btn" type="button" data-sub-cancel="${team}">Cancelar</button>
      </div>`:"";
    return `<section class="liveRoster ${team==="MinhaEquipa"?"liveRosterHome":"liveRosterAway"} ${ctx.game.team===team?"teamSel":""}" data-roster-team="${team}">
      <header><strong>${escHtml(courtLabel(team))}</strong><span>${onKeys.length}/7 em campo</span><small>GR: ${escHtml(grTxt)}</small></header>
      ${subBanner}
      <div class="liveCourtZone" data-court-zone="${team}">
        <h3>Em campo · ${onKeys.length}/7</h3>
        <div class="liveRosterGrid">${onCourtPlayers.map(cardHtml).join("")||'<p class="hint">Ninguém em campo: toca Entrar no banco.</p>'}</div>
      </div>
      <div class="liveBenchZone">
        <h3>Banco · ${benchPlayers.length}</h3>
        <div class="liveRosterGrid">${benchPlayers.map(cardHtml).join("")||'<p class="hint">Banco vazio.</p>'}</div>
      </div>
    </section>`;
  };
  // Foco posse v8.169.0 predefinido: so o plantel da equipa com posse
  // (7+banco), faixa Posse+tempo+Trocar e popup opaco da outra equipa.
  // Ambos plantéis só com escolha explícita guardada em Definições.
  const focoPosse=(ctx.store.liveRosterModeExplicit!==true||
    ctx.store.liveRosterMode==="foco-posse")&&!ctx.game.finished;
  if(focoPosse){
    const cur=HandballPossessions.recordedCurrent(ctx.game);
    const repo=HandballPossessions.recordedReposicao(ctx.game);
    const posseTeam=cur?cur.equipa:(repo?repo.equipa:ctx.game.team);
    const otherTeam=posseTeam==="MinhaEquipa"?"Adversário":"MinhaEquipa";
    const tempo=cur?Math.max(0,Math.round(clockSec())-cur.inicio):0;
    const strip=`<div class="posseBar" id="posseBar" role="status">
      <strong>Posse: ${escHtml(courtLabel(posseTeam))}</strong>
      <span id="posseTempo">${cur?fmtClock(tempo):repo?"reposição após golo":"por definir"}</span>
      <button type="button" class="hm-btn posseSwapBtn" id="posseSwapBtn">⇄ Trocar posse</button>
      <button type="button" class="hm-btn posseOppBtn" id="posseOppBtn" aria-haspopup="dialog" aria-expanded="${ctx._possePopupOpen?"true":"false"}">Plantel ${escHtml(courtLabel(otherTeam))}</button>
    </div>`;
    const popup=ctx._possePopupOpen?`<div class="possePopupBackdrop" id="possePopupBackdrop">
      <div class="possePopup" role="dialog" aria-modal="true" aria-label="Plantel ${escHtml(courtLabel(otherTeam))}">
        <div class="possePopupHead"><strong>${escHtml(courtLabel(otherTeam))}</strong>
        <button type="button" class="hm-btn" id="possePopupCancel">Cancelar</button></div>
        ${rosterHtml(otherTeam)}
      </div></div>`:"";
    const posseContext=$("posseContext");
    if(posseContext)posseContext.innerHTML=strip;
    $("liveRosters").className="liveRosters focoPosse"+(ctx.game.fastMode?" fastMode":"");
    $("liveRosters").innerHTML=rosterHtml(posseTeam)+popup;
    $("posseSwapBtn").onclick=()=>{ctx._possePopupOpen=false;trocarPosseManual();};
    $("posseOppBtn").onclick=()=>{
      ctx._possePopupOpen=true;renderPlayers();
      const cancel=$("possePopupCancel");
      if(cancel&&typeof cancel.focus==="function")cancel.focus({preventScroll:true});
    };
    const backdrop=$("possePopupBackdrop");
    if(backdrop){
      const fecharPopup=()=>{
        ctx._possePopupOpen=false;renderPlayers();
        const btn=$("posseOppBtn");
        if(btn&&typeof btn.focus==="function")btn.focus({preventScroll:true});
      };
      $("possePopupCancel").onclick=fecharPopup;
      backdrop.onclick=e=>{if(e.target===backdrop)fecharPopup();};
      backdrop.onkeydown=e=>{
        if(e.key==="Escape"){e.preventDefault();fecharPopup();return;}
        if(e.key!=="Tab")return;
        const f=[...backdrop.querySelectorAll('button:not([disabled]),[tabindex]:not([tabindex="-1"])')];
        if(!f.length){e.preventDefault();return;}
        const first=f[0],last=f[f.length-1];
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
        else if(!backdrop.contains(document.activeElement)){e.preventDefault();first.focus();}
      };
    }
  }else{
    ctx._possePopupOpen=false;
    const posseContext=$("posseContext");
    if(posseContext)posseContext.innerHTML="";
    $("liveRosters").className="liveRosters"+(ctx.game.fastMode?" fastMode":"");
    $("liveRosters").innerHTML=rosterHtml("Adversário")+rosterHtml("MinhaEquipa");
  }
  document.querySelectorAll("[data-sub-cancel]").forEach(b=>b.onclick=()=>{
    ctx.pendingSubstitution=null;renderPlayers();
    mostrarMensagem("Substituição cancelada. Nada foi alterado em campo.");
  });
  document.querySelectorAll("[data-select-player]").forEach(b=>b.onclick=()=>{
    const team=b.dataset.selectTeam;
    const pl=(ctx.game.rosters[team]||[]).find(p=>String(p[0])===String(b.dataset.selectPlayer))||null;
    const pend=pendingSub();
    if(pend&&pend.team===team&&pl&&ctx.game.onCourtByTeam[team].includes(courtKey(pl))){
      completeSubstitution(team,pl);return;
    }
    if(ctx.game.focusPlayer){ mostrarMensagem("Modo uma jogadora activo. Escolhe Sem jogadora focada ou desactiva o modo nas Definições."); return; }
    ctx._possePopupOpen=false;
    ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
      g.team=team; g.player=pl;
    },{validate:"court",team});
    if(ctx.pendingShot&&(ctx.pendingShot.team!==team||
        String(ctx.pendingShot.numero)!==String(pl?pl[0]:""))){
      ctx.pendingShot=null;ctx.pendingResult=null;
      const picker=$("goalZonePicker"); if(picker)picker.innerHTML="";
      mostrarMensagem("Jogadora mudou com o destino aberto: remate cancelado, nada gravado. Repete atleta → zona de campo → destino.");
    }
    if(!ctx.pendingShot){const picker=$("goalZonePicker");if(picker)picker.innerHTML="";}
    save(); renderPlayers();
    const wiz=wizardValido();
    if(wiz&&(wiz.step===1||wiz.step===2))guidedLiveScroll("#seteGuiado");
    else guidedLiveScroll("#courtCard");
  });
  document.querySelectorAll("[data-court]").forEach(b=>b.onclick=()=>{
    const team=b.dataset.courtPlayerTeam,key=b.dataset.court;
    const pl=(ctx.game.rosters[team]||[]).find(p=>courtKey(p)===key);
    const selected=ctx.game.onCourtByTeam[team]||[];
    const pend=pendingSub();
    if(pend&&pend.team===team&&pend.key===key){
      ctx.pendingSubstitution=null;renderPlayers();
      mostrarMensagem("Substituição cancelada. Nada foi alterado em campo.");
      return;
    }
    if(pend&&pend.team===team&&selected.includes(key)){
      completeSubstitution(team,pl);return;
    }
    if(selected.includes(key)){
      ctx.mutateGame(ctx.domainActions.COURT_CHANGED,g=>{
        g.onCourtByTeam[team]=selected.filter(x=>x!==key);
        const gr=grPlayerOf(team,g);
        if(gr&&courtKey(gr)===key){ if(team==="MinhaEquipa")g.gr=null; else g.grAdv=null; }
        g.onCourt=[...g.onCourtByTeam.MinhaEquipa];
        g.updatedAt=new Date().toISOString();
      },{validate:"court",team});
      save();renderPlayers();return;
    }else{
      if(selected.length>=7){
        ctx.pendingSubstitution={gameId:ctx.game.id,team,key,asGr:false};
        renderPlayers();
        mostrarMensagem("Entra nº"+(pl?pl[0]:"")+" "+(pl?nomeCurto(pl[1]):"")+
          " em "+courtLabel(team)+": toca em quem sai das sete em campo.");
        guidedLiveScroll('[data-roster-team="'+team+'"] .liveCourtZone');
        return;
      }
      ctx.pendingSubstitution=null;
      ctx.mutateGame(ctx.domainActions.COURT_CHANGED,g=>{
        g.onCourtByTeam[team]=[...selected,key];
        g.onCourt=[...g.onCourtByTeam.MinhaEquipa];
        g.updatedAt=new Date().toISOString();
      },{validate:"court",team});
    }
    save();renderPlayers();});
  document.querySelectorAll("[data-gr-select]").forEach(b=>b.onclick=()=>{
    const team=b.dataset.grTeam;
    const pl=(ctx.game.rosters[team]||[]).find(p=>String(p[0])===String(b.dataset.grSelect));
    if(!pl)return;
    const pend=pendingSub();
    if(pend&&pend.team===team&&pend.key===courtKey(pl)){
      ctx.pendingSubstitution={...pend,asGr:!pend.asGr};
      renderPlayers();
      mostrarMensagem(pend.asGr?"Quem entra já não entra como GR.":
        "Quem entra fica marcada como GR da substituição.");
      guidedLiveScroll('[data-roster-team="'+team+'"] .liveCourtZone');
      return;
    }
    const atual=grPlayerOf(team,ctx.game);
    if(atual&&courtKey(atual)===courtKey(pl)){
      ctx.mutateGame(ctx.domainActions.COURT_CHANGED,g=>{
        if(team==="MinhaEquipa")g.gr=null; else g.grAdv=null;
        g.updatedAt=new Date().toISOString();
      },{validate:"court",team});
    }else{
      if(!seleccionarGR(team,pl))return;
      ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
        g.updatedAt=new Date().toISOString();
      },{validate:"court",team});
    }
    save();renderPlayers();});
  $("situacao").innerHTML = SITUACOES.map(s =>
    `<button class="hm-btn sit ${ctx.game.situacaoManual&&ctx.game.situacao===s?"sel":""}" data-s="${s}">${s}</button>`).join("") +
    `<button class="hm-btn sit ${!ctx.game.situacaoManual?"sel":""}" data-s-auto="1" title="Situação calculada pelas exclusões activas">Automática</button>` +
    (ctx.game.situacaoManual?`<span class="hint">manual: ${escHtml(ctx.game.situacao)} fica até mudares</span>`:`<span class="hint">automática: ${escHtml(ctx.game.situacao)}</span>`);
  document.querySelectorAll("#situacao [data-s]").forEach(b => b.onclick = () => {
    ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
      g.situacao=b.dataset.s; g.situacaoManual=true;
    },{validate:"court"}); save(); renderPlayers(); });
  document.querySelectorAll("#situacao [data-s-auto]").forEach(b => b.onclick = () => {
    ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
      g.situacaoManual=false;
    },{validate:"court"}); autoSituacao(); save(); renderPlayers(); });
  $("minutesHint").textContent=ctx.game.fastMode?"Registo rápido activo.":
    ["Adversário","MinhaEquipa"].map(team=>
      courtLabel(team)+": "+ctx.game.onCourtByTeam[team].length+"/7 em campo").join(" · ");
  renderPlayPicker();
  renderFocusPanel();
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
        (Number(onCourt.has(courtKey(b)))-Number(onCourt.has(courtKey(a)))) ||
        (Number(a[0])||0)-(Number(b[0])||0));
      const pergunta=pair.counterpartRole==="fez"
        ? (pair.kind==="bloco"?"Quem fez o bloco?":"Quem fez o roubo?")
        : (pair.kind==="bloco"?"Quem sofreu o bloco?":"Quem sofreu o roubo?");
      pairEl.innerHTML=`<section class="hm-card pairPickerCard" aria-label="Identificar contraparte">
        <div class="pairPickerHead"><div><h3>${pergunta}</h3>
        <p>Evento já gravado: ${escHtml(resultLabel(ev.resultado))} · ${escHtml(courtLabel(ev.equipa))} nº${escHtml(ev.numero??"")} ${escHtml(nomeCurto(ev.jogadora||""))} ${pair.primaryRole==="sofreu"?"sofreu":"fez"}. Toca na adversária de ${escHtml(courtLabel(team))} que ${pair.counterpartRole} para contar fez e sofreu.</p></div>
        <button class="hm-btn" type="button" data-pair-cancel>Sem identificar / cancelar</button></div>
        <div class="pairPickerGrid">${roster.map(pl=>`
          <button type="button" class="hm-btn pairPlayer" data-pair-player="${escHtml(pl[0])}" aria-label="Identificar ${escHtml(courtLabel(team))} número ${escHtml(pl[0])} ${escHtml(nomeCurto(pl[1]))}">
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
        ctx.mutateGame(ctx.domainActions.EVENT_UPDATED,g=>{
          const alvo=g.events.find(e=>e===ev||(ev.id&&String(e.id)===String(ev.id)));
          if(!alvo)return false;
          alvo.contraparteNumero=pl[0];
          alvo.contraparteJogadora=semAcentos(pl[1]);
          alvo.contraparteCipa=pl[2]?String(pl[2]):null;
          alvo.contraparteEquipa=team;
          alvo.contrapartePapel=pair.counterpartRole;
          alvo.editadoEm=new Date().toISOString();
          g.updatedAt=alvo.editadoEm;
        },{focus:ev.id?{eventId:ev.id}:{}});
        ctx.pairPrompt=null;
        save(); render();
        const done=pairInfo(ev);
        mostrarMensagem((done.kind==="bloco"?"Bloco":"Roubo")+": fez "+done.maker.numero+" "+nomeCurto(done.maker.jogadora||"")+
          " · sofreu "+done.victim.numero+" "+nomeCurto(done.victim.jogadora||"")+".");
        guidedLiveScroll("#liveRostersCard");
      });
    }
  }
  if(_focusSel&&_focusEl&&!_focusEl.isConnected){
    const next=document.querySelector(_focusSel);
    if(next&&typeof next.focus==="function")next.focus({preventScroll:true});
  }
  $("selPlayer").textContent = ctx.game.player
    ? "· " + (ctx.game.team==="MinhaEquipa"?homeLabel():oppLabel()) + " nº" + ctx.game.player[0] + " " + nomeCurto(ctx.game.player[1])
    : "· escolhe a jogadora";
  renderDisciplineCards();
}
function renderSystems(){
  const row = (elId, label, current, set) => {
    $(elId).innerHTML = `<span class="hint" style="align-self:center;min-width:110px">${escHtml(label)}</span>` +
      SISTEMAS.map(sy=>`<button class="hm-btn sit ${current===sy?"sel":""}" data-sy="${sy}">${sy}</button>`).join("");
    $(elId).querySelectorAll(".sit").forEach(b=>b.onclick=()=>{ set(b.dataset.sy); save(); renderSystems(); });
  };
  row("defLusRow","Defesa "+homeLabel(),ctx.game.defLus,v=>ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{g.defLus=v;},{validate:"court"}));
  row("defAdvRow","Defesa "+oppLabel(),ctx.game.defAdv,v=>ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{g.defAdv=v;},{validate:"court"}));
}
function renderPlayPicker(){
  const el=$("playPicker"); if(!el)return;
  if(!ctx.store.playEnabled){el.innerHTML="";return;}
  const options=HandballPlaybook.playOptionsForGame(ctx.store.playbook,ctx.game);
  const labels=new Set(options.map(o=>o.label));
  const legacy=(ctx.store.plays||[]).filter(Boolean).filter(pl=>!labels.has(pl))
    .map(pl=>({playId:"",variantId:"",label:pl,phase:"",system:"",team:""}));
  const all=[...options,...legacy];
  const current=ctx.game.currentPlayRef||null;
  const selected=o=>current
    ? current.playId===o.playId&&current.variantId===o.variantId&&current.label===o.label
    : ctx.game.currentPlay===o.label;
  el.innerHTML=`<p class="hint" style="margin:12px 0 4px">Jogada nomeada</p>
    <div class="row"><button class="hm-btn sit ${!ctx.game.currentPlay?"sel":""}" data-play="">Sem jogada</button>
    ${all.map((o,i)=>`<button class="hm-btn sit ${selected(o)?"sel":""}" data-play-index="${i}" title="${escHtml([o.team,o.phase,o.system].filter(Boolean).join(" · "))}">${escHtml(o.label)}${o.phase?` <small>${o.phase==="ofensiva"?"Of":"Def"} · ${escHtml(o.system)}</small>`:""}</button>`).join("")}</div>
    ${all.length?"":'<p class="hint">Sem jogadas do Playbook para este âmbito.</p>'}`;
  el.querySelector("[data-play]").onclick=()=>{
    ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{g.currentPlay=null;g.currentPlayRef=null;},{validate:"court"});
    save();renderPlayPicker();};
  el.querySelectorAll("[data-play-index]").forEach(b=>b.onclick=()=>{
    const option=all[Number(b.dataset.playIndex)];
    ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
      g.currentPlay=option.label;
      g.currentPlayRef=option.playId?{...option}:null;
    },{validate:"court"});
    save();renderPlayPicker();});
}
const GOAL_ZONES=["Alto Esq","Alto Centro","Alto Dir","Meio Esq","Meio Centro","Meio Dir","Baixo Esq","Baixo Centro","Baixo Dir"];
// Destino na baliza v8.160.0: atleta -> zona de campo -> destino.
// Bola verde Golo predefinida; tocar alterna X vermelho Defesa; apos
// cada remate volta a Golo. Celula 1-9 grava o interruptor, moldura
// grava Poste e a volta grava Fora, sempre resultado canonico
// Golo/Defesa/"Fora / Poste". Sem botoes de resultado de remate na
// Recolha: a baliza so aparece depois de tocar a zona de campo;
// Saltar destino (ou destino desligado) pede o resultado de emergencia.
function finishShot(tipo,zona,voiceDest){
  const wiz=wizardValido();
  const wizardShot = !!(wiz&&wiz.step===3&&tipo==="7m"&&ctx.game.team===wiz.team);
  const shotExtra = wizardShot?{situacao:"Superioridade",wizardToken:wiz.id}:null;
  const mode=HandballCourt.goalZoneModeOf(ctx.store);
  if(voiceDest&&(voiceDest.zonaBaliza||voiceDest.destinoBaliza))
    return addEvent(tipo,zona,Object.assign({},shotExtra||{},
      {zonaBaliza:voiceDest.zonaBaliza||null,destinoBaliza:voiceDest.destinoBaliza||null}));
  if(voiceDest&&voiceDest.voiceConfirmed&&
      (mode==="desligado"||ctx.pendingResult==="Fora / Poste"))
    return addEvent(tipo,zona,shotExtra||undefined);
  if(ctx.pendingResult&&!["Golo","Defesa","Fora / Poste"].includes(ctx.pendingResult)){
    mostrarMensagem("Acção sem remate já escolhida. Conclui essa acção ou toca na jogadora outra vez antes da zona de campo.");
    return false;
  }
  if(!ctx.game.player){mostrarMensagem("Escolhe primeiro a jogadora.");return false;}
  const ps={tipo,zona,extra:shotExtra,mode,
    outcome:ctx.pendingResult==="Defesa"?"Defesa":"Golo",
    team:ctx.game.team,
    numero:ctx.game.player[0],cipa:ctx.game.player[2]?String(ctx.game.player[2]):null,
    jogadora:ctx.game.player[1]};
  ctx.pendingShot=ps;
  const zonaLabel=tipo+(zona?" "+zona:"");
  const picker=$("goalZonePicker");
  const toggleHtml=()=>ps.outcome==="Golo"
    ?`<span class="goalToggleIcon" aria-hidden="true">●</span><span>Golo</span><small>toca para Defesa</small>`
    :`<span class="goalToggleIcon" aria-hidden="true">✕</span><span>Defesa</span><small>toca para Golo</small>`;
  picker.innerHTML=`<p class="hint" style="margin:12px 0 4px"><b>4 · Destino na baliza</b> —
      ${escHtml(ps.team==="MinhaEquipa"?homeLabel():oppLabel())} nº${escHtml(ps.numero)} ${escHtml(nomeCurto(ps.jogadora||""))}
      · ${escHtml(zonaLabel)}.</p>
    ${mode!=="desligado"&&ctx.pendingResult!=="Fora / Poste"?`<button type="button" id="goalOutcomeToggle" class="hm-btn goalToggle ${ps.outcome==="Golo"?"golo":"defesa"}"
      aria-pressed="${ps.outcome==="Defesa"}" aria-label="Resultado do remate enquadrado: ${ps.outcome}. Tocar alterna Golo e Defesa">${toggleHtml()}</button>
    ${HandballCourt.goalDestinoSvg()}
    <div class="goalFallbackRow">
      <button type="button" class="hm-btn goalPosteBtn" id="goalPosteBtn">Poste</button>
      <button type="button" class="hm-btn goalForaBtn" id="goalForaBtn">Fora</button>
    </div>`:""}
    <div class="goalSkipRow">
      ${mode==="opcional"?`<button type="button" class="hm-btn" id="goalZoneSkip">Saltar destino</button>`:""}
      <button type="button" class="hm-btn" id="goalZoneCancel">Cancelar remate</button>
    </div>`;
  guidedLiveScroll("#goalZonePicker");
  const record=(resultado,extraDest)=>{
    if(ctx.pendingShot!==ps)return false;
    if(ctx.game.team!==ps.team||!ctx.game.player||
        String(ctx.game.player[0])!==String(ps.numero)||
        (ps.cipa&&String(ctx.game.player[2]||"")!==ps.cipa)){
      ctx.pendingShot=null;ctx.pendingResult=null;picker.innerHTML="";
      mostrarMensagem("Jogadora mudou com o destino aberto: remate cancelado, nada gravado. Repete atleta → zona de campo → destino.");
      return false;
    }
    ctx.pendingResult=resultado;
    const ok=addEvent(ps.tipo,ps.zona,Object.assign({},ps.extra||{},extraDest));
    if(ok){
      ctx.pendingShot=null;
      picker.innerHTML="";
    }
    return ok;
  };
  const toggle=$("goalOutcomeToggle");
  if(toggle)toggle.onclick=()=>{
    ps.outcome=ps.outcome==="Golo"?"Defesa":"Golo";
    toggle.className="hm-btn goalToggle "+(ps.outcome==="Golo"?"golo":"defesa");
    toggle.innerHTML=toggleHtml();
    toggle.setAttribute("aria-pressed",String(ps.outcome==="Defesa"));
    toggle.setAttribute("aria-label","Resultado do remate enquadrado: "+ps.outcome+". Tocar alterna Golo e Defesa");
    const skip=$("goalZoneSkip");
    if(skip)skip.textContent="Saltar destino";
  };
  picker.querySelectorAll("[data-goal-cell]").forEach(b=>{
    const pick=()=>record(ps.outcome,{zonaBaliza:b.dataset.goalCell,destinoBaliza:null});
    b.onclick=pick;
    b.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();pick();}};
  });
  picker.querySelectorAll("[data-destino-baliza]").forEach(b=>{
    const pick=()=>record("Fora / Poste",{zonaBaliza:null,destinoBaliza:b.dataset.destinoBaliza});
    b.onclick=pick;
    b.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();pick();}};
  });
  if($("goalPosteBtn"))$("goalPosteBtn").onclick=()=>record("Fora / Poste",{zonaBaliza:null,destinoBaliza:"poste"});
  if($("goalForaBtn"))$("goalForaBtn").onclick=()=>record("Fora / Poste",{zonaBaliza:null,destinoBaliza:"fora"});
  const emergency=()=>{
    if(ctx.pendingShot!==ps)return;
    picker.innerHTML=`<p class="hint" style="margin:12px 0 4px"><b>Resultado do remate</b> —
        ${escHtml(ps.team==="MinhaEquipa"?homeLabel():oppLabel())} nº${escHtml(ps.numero)} ${escHtml(nomeCurto(ps.jogadora||""))}
        · ${escHtml(zonaLabel)}.</p>
      <div class="goalEmergencyRow" role="group" aria-label="Resultado do remate sem destino na baliza">
        <button type="button" class="hm-btn res golo ${ps.outcome==="Golo"?"sel":""}" data-emergency-result="Golo">● Golo</button>
        <button type="button" class="hm-btn res remate ${ps.outcome==="Defesa"?"sel":""}" data-emergency-result="Defesa">✕ Defesa</button>
        <button type="button" class="hm-btn res" data-emergency-result="Poste">Poste</button>
        <button type="button" class="hm-btn res" data-emergency-result="Fora">Fora</button>
      </div>
      <div class="goalSkipRow"><button type="button" class="hm-btn" id="goalZoneCancel">Cancelar remate</button></div>`;
    picker.querySelectorAll("[data-emergency-result]").forEach(b=>b.onclick=()=>{
      const r=b.dataset.emergencyResult;
      if(r==="Poste"||r==="Fora")record("Fora / Poste",{zonaBaliza:null,destinoBaliza:r.toLowerCase()});
      else record(r,{zonaBaliza:null,destinoBaliza:null});
    });
    $("goalZoneCancel").onclick=()=>{
      ctx.pendingShot=null;ctx.pendingResult=null;picker.innerHTML="";
      mostrarMensagem("Remate cancelado. Nada foi gravado.");
      guidedLiveScroll("#liveRostersCard");
    };
    guidedLiveScroll("#goalZonePicker");
  };
  const skip=$("goalZoneSkip");
  if(skip)skip.onclick=emergency;
  $("goalZoneCancel").onclick=()=>{
    ctx.pendingShot=null;ctx.pendingResult=null;picker.innerHTML="";
    mostrarMensagem("Remate cancelado. Nada foi gravado.");
    guidedLiveScroll("#liveRostersCard");
  };
  // Destino desligado ou resultado Fora/Poste vindo da voz sem detalhe:
  // a baliza nao aparece; pede-se so o resultado de emergencia.
  if(mode==="desligado"||ctx.pendingResult==="Fora / Poste")emergency();
  return false;
}
// Cartoes disciplinares v8.167.0, como a app antiga de Andre:
// amarelo = Advertencia, escuro 2' = Exclusao, vermelho =
// Desqualificacao. Atleta seleccionada + toque no cartao grava;
// contadores atleta/equipa e avisos segunda advertencia, terceira
// exclusao e desqualificacao. Aviso nunca grava nem desqualifica
// sozinho; vermelho pede confirmacao contra toque acidental.
const DISC_CARDS=[
  {resultado:"Advertência",face:"",label:"Advertência",cls:"amarelo"},
  {resultado:"Exclusão 2'",face:"2'",label:"Exclusão 2'",cls:"exclusao"},
  {resultado:"Desqualificação",face:"",label:"Desqualificação",cls:"vermelho"}];
function disciplineCounts(){
  const evs=(ctx.game.events||[]).filter(e=>!isAnnulledEvent(e));
  const pl=ctx.game.player;
  const sameAthlete=e=>!!pl&&e.equipa===ctx.game.team&&
    String(e.numero)===String(pl[0])&&
    (!pl[2]||!e.cipa||String(e.cipa)===String(pl[2]));
  const out={};
  DISC_CARDS.forEach(c=>{
    out[c.resultado]={
      atleta:evs.filter(e=>e.resultado===c.resultado&&sameAthlete(e)).length,
      equipa:evs.filter(e=>e.resultado===c.resultado&&e.equipa===ctx.game.team).length};
  });
  return out;
}
function disciplineWarning(resultado,counts){
  const n=counts[resultado]?counts[resultado].atleta:0;
  if(resultado==="Advertência"&&n>=2)return "Segunda advertência desta atleta.";
  if(resultado==="Exclusão 2'"&&n>=3)return "Terceira exclusão desta atleta.";
  if(resultado==="Desqualificação"&&n>=1)return "Atleta desqualificada.";
  return "";
}
function renderDisciplineCards(){
  const el=$("disciplineCards"); if(!el)return;
  const counts=disciplineCounts();
  const pl=ctx.game.player;
  el.innerHTML=DISC_CARDS.map(c=>{
    const n=counts[c.resultado];
    const warn=pl?(c.resultado==="Advertência"&&n.atleta===1?"2.ª advertência":
      c.resultado==="Exclusão 2'"&&n.atleta===2?"3.ª exclusão":
      c.resultado==="Desqualificação"&&n.atleta>=1?"já desqualificada":""):"";
    return `<button type="button" class="hm-card hm-btn discCard ${c.cls}" data-disc="${c.resultado}"
      aria-label="Registar ${c.label}${pl?" para a atleta seleccionada":""}">
      <span class="discFace" aria-hidden="true">${c.face}</span>
      <span class="discLabel">${c.label}</span>
      <small class="discCounts">atleta ${pl?n.atleta:"—"} · equipa ${n.equipa}</small>
      ${warn?`<small class="discWarn">⚠ ${warn}</small>`:""}</button>`;
  }).join("");
  el.querySelectorAll("[data-disc]").forEach(b=>b.onclick=async()=>{
    const resultado=b.dataset.disc;
    if(!ctx.game.player){mostrarMensagem("Escolhe primeiro a jogadora.");guidedLiveScroll("#liveRostersCard");return;}
    if(resultado==="Desqualificação"){
      const ok=await confirmarNaApp("Registar desqualificação (cartão vermelho) para a atleta seleccionada?","Registar desqualificação");
      if(!ok)return;
    }
    ctx.pendingResult=resultado;
    if(addEvent(null,null)){
      const warn=disciplineWarning(resultado,disciplineCounts());
      if(warn)mostrarMensagem("⚠ "+warn);
    }
  });
}
function renderResults(){
  const cls = r => r==="Golo" ? "golo" : SHOT_RESULTS.includes(r) ? "remate" :
    ["Perda Bola","Falha Técnica","Roubo Sofrido","Bloco Sofrido"].includes(r) ? "perda" : "";
  $("results").innerHTML = RESULTS.filter(r=>!SHOT_RESULTS.includes(r)&&r!=="Bloco"&&r!=="Roubo Feito"&&r!=="Time-out"&&
    !DISC_CARDS.some(c=>c.resultado===r)).map(r =>
    `<button class="hm-btn res ${cls(r)} ${ctx.pendingResult===r?"sel":""}" data-r="${r}" >${resultLabel(r)}</button>`).join("");
  document.querySelectorAll("#results .res").forEach(b => b.onclick = () => {
    ctx.pendingResult = b.dataset.r;
    addEvent(null,null);
  });
  renderDisciplineCards();
}
function renderCourt(){
  $("court").innerHTML = `<rect class="courtSurface" x="0" y="0" width="600" height="600"></rect>` + ZONES.map(z => {
    const zona = z[2];
    const label = z[0];
    return `<rect class="zone" x="${z[3]}" y="${z[4]}" width="${z[5]}" height="${z[6]}" rx="10" data-tipo="${z[1]}" data-zona="${zona}" role="button" tabindex="0" aria-label="Remate ${label}"></rect>
     <text class="zlabel" x="${Number(z[3])+Number(z[5])/2}" y="${Number(z[4])+Number(z[6])/2+5}" aria-hidden="true">${label}</text>`; }).join("")
    + `<g transform="scale(30)">${HandballCourt.halfCourtLinesSvg()}</g>`;
  document.querySelectorAll(".zone").forEach(r => {
    const pick=() => {
      if(!ctx.game.player){ mostrarMensagem("Escolhe primeiro a jogadora."); guidedLiveScroll("#liveRostersCard"); return; }
      finishShot(r.dataset.tipo, r.dataset.zona); };
    r.onclick=pick;
    r.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();pick();}};
  });
  const specialLabel={"CA 1ª":"CA1","CA 2ª":"CA2","CA 3ª":"CA3","7m":"7m","BA":"BA"};
  $("specialShots").innerHTML = SPECIAL.map(s => `<button class="hm-btn res" data-tipo="${s}" title="${s}" aria-label="${s}">${specialLabel[s]||s}</button>`).join("");
  document.querySelectorAll("#specialShots .res").forEach(b => b.onclick = () => {
    if(!ctx.game.player){ mostrarMensagem("Escolhe primeiro a jogadora."); guidedLiveScroll("#liveRostersCard"); return; }
    finishShot(b.dataset.tipo, null); });
}
function teamStats(team){
  const all=(ctx.game.events||[]).filter(e=>!isAnnulledEvent(e));
  const evs=all.filter(e=>e.equipa===team);
  const pairs=all.map(pairInfo).filter(Boolean);
  const shots=evs.filter(e=>SHOT_RESULTS.includes(e.resultado));
  const goals=shots.filter(e=>e.resultado==="Golo").length;
  const xgShots=shots.filter(e=>xgOf(e)!=null).length;
  const xg=shots.reduce((a,e)=>a+(xgOf(e)||0),0);
  const perdas=evs.filter(e=>["Perda Bola","Falha Técnica"].includes(e.resultado)).length;
  const roubos=pairs.filter(p=>p.kind==="roubo"&&p.victimTeam===team).length;
  const blocosFeitos=pairs.filter(p=>p.kind==="bloco"&&p.makerTeam===team).length;
  const blocosSofridos=pairs.filter(p=>p.kind==="bloco"&&p.victimTeam===team).length;
  const roubosFeitos=pairs.filter(p=>p.kind==="roubo"&&p.makerTeam===team).length;
  const roubosSofridos=roubos;
  const perdasSemRemate=all.filter(e=>isLossEventForTeam(e,team)).length;
  const faltas=evs.filter(e=>e.resultado==="Falta Sofrida").length;
  const seteTent=shots.filter(e=>e.tipo==="7m").length;
  const seteGolos=shots.filter(e=>e.tipo==="7m"&&e.resultado==="Golo").length;
  const paceSimples=all.filter(e=>isPaceSimpleEvent(e)&&paceTeamOfEvent(e)===team).length;
  const paceCompleto=all.filter(e=>isPaceCompleteEvent(e)&&paceTeamOfEvent(e)===team).length;
  return {goals,shots:shots.length,xgShots,xgUnknown:shots.length-xgShots,
    efic:shots.length?Math.round(100*goals/shots.length)+"%":"—",
    xg:+xg.toFixed(2),perdas,roubos,perdasSemRemate,blocosFeitos,blocosSofridos,
    roubosFeitos,roubosSofridos,faltas,sete:seteTent+" / "+seteGolos,
    paceSimples,paceCompleto,paragens:paceCompleto-paceSimples};
}
function confrontoTable(rows, L, A){
  return `<table><tr><th></th><th>${escHtml(homeLabel())}</th><th>${escHtml(oppLabel())}</th><th>Diferença</th></tr>` +
    rows.map(([label,k]) => {
      const d = (typeof L[k]==="number" && typeof A[k]==="number") ? +(L[k]-A[k]).toFixed(2) : "—";
      return `<tr><td>${label}</td><td>${L[k]}</td><td>${A[k]}</td><td>${d}</td></tr>`; }).join("") + "</table>";
}
export const api = registerModule("06-live-render.mjs", { renderPlayers, renderSystems, renderPlayPicker, GOAL_ZONES, finishShot, renderResults, renderDisciplineCards, disciplineCounts, disciplineWarning, renderCourt, teamStats, confrontoTable, normalizeCourtState, seleccionarGR, courtKey, guidedLiveScroll });
export { renderPlayers, renderSystems, renderPlayPicker, GOAL_ZONES, finishShot, renderResults, renderDisciplineCards, disciplineCounts, disciplineWarning, renderCourt, teamStats, confrontoTable, normalizeCourtState, seleccionarGR, courtKey, guidedLiveScroll };
