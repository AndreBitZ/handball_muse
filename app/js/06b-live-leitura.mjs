// handball_muse modulo 06b-live-leitura.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.25.4";
import {COMPETITIONS, RESULTS, SHOT_RESULTS, SITUACOES, seasonOf, semAcentos, xgOf, escHtml , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.25.4";
import { HandballDecision } from "./16-etapa8-decisao.mjs?v=v8.25.4";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.25.4";
import { HandballIdentity } from "./18-posicoes-zerozero.mjs?v=v8.25.4";
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const addEvent = (...args) => callModule("addEvent", ...args);
const confrontoTable = (...args) => callModule("confrontoTable", ...args);
const fmtClock = (...args) => callModule("fmtClock", ...args);
const homeLabel = (...args) => callModule("homeLabel", ...args);
const isLiveLocked = (...args) => callModule("isLiveLocked", ...args);
const newGame = (...args) => callModule("newGame", ...args);
const nomeCurto = (...args) => callModule("nomeCurto", ...args);
const oppLabel = (...args) => callModule("oppLabel", ...args);
const partSec = (...args) => callModule("partSec", ...args);
const pointsOf = (...args) => callModule("pointsOf", ...args);
const renderCourt = (...args) => callModule("renderCourt", ...args);
const renderGames = (...args) => callModule("renderGames", ...args);
const renderPlayers = (...args) => callModule("renderPlayers", ...args);
const renderResults = (...args) => callModule("renderResults", ...args);
const renderSystems = (...args) => callModule("renderSystems", ...args);
const renderTabs = (...args) => callModule("renderTabs", ...args);
const renderTimers = (...args) => callModule("renderTimers", ...args);
const save = (...args) => callModule("save", ...args);
const setTab = (...args) => callModule("setTab", ...args);
const teamStats = (...args) => callModule("teamStats", ...args);
// handball_muse modulo 06b-live-leitura.js - Confronto, eficacia, blocos, timeline, alertas e intervalo.
function renderSummary(){
  const L = teamStats("MinhaEquipa"), A = teamStats("Adversário");
  $("scoreLus").textContent = L.goals; $("scoreAdv").textContent = A.goals;
  $("xgChip").textContent = `xG total ${L.xg} (n=${L.shots}) – ${A.xg} (n=${A.shots})`;
  $("summary").innerHTML = !ctx.game.events.length ? '<p class="hint">Sem dados ainda. Regista o primeiro evento.</p>' : confrontoTable(
    [["Golos","goals"],["Remates","shots"],["Eficácia","efic"],["xG total (n=remates na linha Remates)","xg"],
     ["Perdas (PB+FT)","perdas"],["Roubos sofridos","roubos"],["Faltas sofridas","faltas"],
     ["7m (tent. / golos)","sete"],["PACE simples","paceSimples"],["PACE completo","paceCompleto"],
     ["Faltas e paragens","paragens"]], L, A);
  const poss=HandballPossessions.stats(ctx.game);
  const prow=(label,a,b)=>`<tr><td>${label}</td><td>${a}</td><td>${b}</td></tr>`;
  $("summary").innerHTML+=`<h3>Posses e eficiência ao vivo</h3><div class="tableWrap"><table>
    <tr><th></th><th>${escHtml(homeLabel())}</th><th>${escHtml(oppLabel())}</th></tr>
    ${prow("Posses ligadas",poss.MinhaEquipa.posses,poss["Adversário"].posses)}
    ${prow("Golos/posse",poss.MinhaEquipa.golosPorPosse.toFixed(2),poss["Adversário"].golosPorPosse.toFixed(2))}
    ${prow("xG/posse",poss.MinhaEquipa.xgPorPosse.toFixed(2),poss["Adversário"].xgPorPosse.toFixed(2))}
    ${prow("Remates/posse",poss.MinhaEquipa.rematesPorPosse.toFixed(2),poss["Adversário"].rematesPorPosse.toFixed(2))}
    ${prow("Perdas/posse",poss.MinhaEquipa.perdasPorPosse.toFixed(2),poss["Adversário"].perdasPorPosse.toFixed(2))}
    </table></div><p class="hint">${escHtml(HandballPossessions.coverageText(poss.coverage))}</p>`;
}
function efficacyRows(keyFn, labels){
  const cell = (team,label) => {
    const shots = ctx.game.events.filter(e=>e.equipa===team && SHOT_RESULTS.includes(e.resultado) && keyFn(e)===label);
    const g = shots.filter(e=>e.resultado==="Golo").length;
    return shots.length ? `${g}/${shots.length} · ${Math.round(100*g/shots.length)}%` : "—";
  };
  return labels.map(l=>`<tr><td>${l}</td><td>${cell("MinhaEquipa",l)}</td><td>${cell("Adversário",l)}</td></tr>`).join("");
}
function renderEfficacy(){
  const head = `<table><tr><th></th><th>${escHtml(homeLabel())}</th><th>${escHtml(oppLabel())}</th></tr>`;
  $("efficacy").innerHTML =
    head + efficacyRows(e=>e.tipo, ["Penetração","Ponta","Pivot","6m","9m","7m","CA 1ª","CA 2ª","CA 3ª","BA"]) + "</table>" +
    head + efficacyRows(e=>e.zona, ["Esq","Centro","Dir"]) + "</table>" +
    head + efficacyRows(e=>e.situacao, SITUACOES) + "</table>";
}
function renderBlocks(){
  const blocks = {};
  ctx.game.events.forEach(e => {
    const b = Math.floor(e.t/300)*5;
    blocks[b] = blocks[b] || {gL:0,gA:0,pL:0,pA:0};
    const pace = SHOT_RESULTS.includes(e.resultado) ||
      ["Perda Bola","Falha Técnica","Roubo Sofrido"].includes(e.resultado);
    if(e.resultado==="Golo") blocks[b][e.equipa==="MinhaEquipa"?"gL":"gA"]++;
    if(pace) blocks[b][e.equipa==="MinhaEquipa"?"pL":"pA"]++;
  });
  const keys = Object.keys(blocks).map(Number).sort((a,b)=>a-b);
  $("blocks").innerHTML = keys.length ?
    `<table><tr><th>Bloco</th><th>Golos Lus.</th><th>Golos ${escHtml(oppLabel())}</th><th>PACE Lus.</th><th>PACE ${escHtml(oppLabel())}</th></tr>` +
    keys.map(b=>`<tr><td>${b}–${b+5}</td><td>${blocks[b].gL}</td><td>${blocks[b].gA}</td><td>${blocks[b].pL}</td><td>${blocks[b].pA}</td></tr>`).join("") +
    "</table>" + keys.map(b => {
      const tot = blocks[b].gL + blocks[b].gA || 1;
      return `<div class="bar"><span>${b}–${b+5}</span><div class="track">` +
        `<div class="fillL" style="width:${100*blocks[b].gL/tot}%"></div>` +
        `<div class="fillA" style="width:${100*blocks[b].gA/tot}%"></div></div>` +
        `<span>${blocks[b].gL}–${blocks[b].gA}</span></div>`; }).join("")
    : '<p class="hint">Sem eventos ainda.</p>';
}
function renderScorers(){
  const scorers = team => {
    const m = {};
    ctx.game.events.filter(e=>e.equipa===team && e.resultado==="Golo" && e.jogadora)
      .forEach(e => m[e.numero+" "+e.jogadora] = (m[e.numero+" "+e.jogadora]||0)+1);
    return Object.entries(m).sort((a,b)=>b[1]-a[1]).map(([n,g])=>`${n}: ${g}`).join(" · ") || "—";
  };
  const disc = team => {
    const evs = ctx.game.events.filter(e=>e.equipa===team);
    const excl = evs.filter(e=>["Exclusão 2'","Desqualificação"].includes(e.resultado)).length;
    const seteConc = ctx.game.events.filter(e=>e.equipa!==team && e.resultado==="7m").length;
    const faltasComet = ctx.game.events.filter(e=>e.equipa!==team && e.resultado==="Falta Sofrida").length;
    return {excl, seteConc, faltasComet};
  };
  const grStats = team => { // remates enquadrados sofridos por esta equipa
    const faced = ctx.game.events.filter(e=>e.equipa!==team && ["Golo","Defesa"].includes(e.resultado));
    const saves = faced.filter(e=>e.resultado==="Defesa").length;
    const conceded = faced.filter(e=>e.resultado==="Golo").length;
    const xgFaced = faced.reduce((a,e)=>a+(xgOf(e)||0),0);
    return {defesas:saves, sofridos:faced.length,
      efic:faced.length?Math.round(100*saves/faced.length)+"%":"—",
      pontosGR:faced.length?+(100+10*(xgFaced-conceded)).toFixed(1):"—"};
  };
  const dL=disc("MinhaEquipa"), dA=disc("Adversário"), gL=grStats("MinhaEquipa"), gA=grStats("Adversário");
  $("scorers").innerHTML =
    `<p><b>Marcadoras ${escHtml(homeLabel())}:</b> ${scorers("MinhaEquipa")}<br><b>Marcadoras ${escHtml(oppLabel())}:</b> ${scorers("Adversário")}</p>` +
    confrontoTable([["Exclusões + desqualificações","excl"],["7m concedidos","seteConc"],["Faltas cometidas","faltasComet"]], dL, dA) +
    confrontoTable([["GR defesas","defesas"],["GR remates sofridos","sofridos"],["GR eficácia","efic"],["Pontos GR (equipa)","pontosGR"]], gL, gA) +
    grIndividual();
}
function grIndividual(){
  const rows = [];
  const add = (label, evs) => {
    if(!evs.length) return;
    const saves = evs.filter(e=>e.resultado==="Defesa").length;
    const conceded = evs.filter(e=>e.resultado==="Golo").length;
    const xgFaced = evs.reduce((a,e)=>a+(xgOf(e)||0),0);
    rows.push(`<tr><td>${label}</td><td>${saves}</td><td>${evs.length}</td>`+
      `<td>${Math.round(100*saves/evs.length)}%</td><td>${(100+10*(xgFaced-conceded)).toFixed(1)}</td></tr>`);
  };
  const facedBy = (team, field) => {
    const names = [...new Set(ctx.game.events.map(e=>e[field]).filter(Boolean))];
    names.forEach(n => add((team==="MinhaEquipa"?homeLabel()+" · ":"")+n,
      ctx.game.events.filter(e=>e.equipa!==team && e[field]===n && ["Golo","Defesa"].includes(e.resultado))));
  };
  facedBy("MinhaEquipa","gr"); facedBy("Adversário","grAdv");
  if(!rows.length) return "";
  return `<p style="margin:10px 0 4px"><b>Guarda-redes, individual</b></p>`+
    `<table><tr><th>GR</th><th>Defesas</th><th>Sofridos</th><th>Eficácia</th><th>Pontos GR</th></tr>${rows.join("")}</table>`;
}
function renderIndex(){
  const idx = {};
  ctx.game.events.forEach(ev => {
    if(!ev.jogadora) return;
    const key = ev.equipa+"|"+ev.numero+" "+ev.jogadora;
    idx[key] = idx[key] || {pts:100, excl:0, eventos:0, perdas:0};
    idx[key].pts += pointsOf(ev, idx[key].excl);
    if(ev.resultado==="Exclusão 2'") idx[key].excl++;
    if(ev.resultado!=="Time-out") idx[key].eventos++;
    if(["Perda Bola","Falha Técnica","Roubo Sofrido"].includes(ev.resultado)) idx[key].perdas++;
  });
  const sorted = Object.entries(idx).sort((a,b)=>b[1].pts-a[1].pts);
  $("indexTable").innerHTML = sorted.length ?
    "<table><tr><th>Jogadora</th><th>Pontos</th><th>Pontos/10 ev.</th><th>Perdas</th></tr>" +
    sorted.map(([k,v])=>`<tr><td>${k.replace("Adversário",oppLabel()).replace("|"," · ")}</td>` +
      `<td>${v.pts.toFixed(1)}</td><td>${v.eventos?((v.pts-100)/v.eventos*10).toFixed(1):"—"}</td><td>${v.perdas}</td></tr>`).join("") +
    "</table>" : '<p class="hint">Sem eventos ainda.</p>';
}
ctx.indSel= null;
function playerStats(){
  const m = {};
  ctx.game.events.forEach(ev => {
    if(!ev.jogadora) return;
    const key = ev.equipa+"|"+ev.numero+" "+ev.jogadora;
    const v = m[key] = m[key] || {equipa:ev.equipa, nome:ev.numero+" "+ev.jogadora, pts:100, excl:0,
      eventos:0, golos:0, remates:0, xg:0, perdas:0, faltas:0, sete:0, exclN:0, tipos:{}, zonas:{}, sits:{}};
    v.pts += pointsOf(ev, v.excl);
    if(ev.resultado==="Exclusão 2'"){ v.excl++; v.exclN++; }
    if(ev.resultado==="Desqualificação") v.exclN++;
    if(ev.resultado!=="Time-out") v.eventos++;
    if(SHOT_RESULTS.includes(ev.resultado)){
      v.remates++; if(ev.resultado==="Golo") v.golos++;
      v.xg += xgOf(ev)||0;
      const t = ev.tipo||"—"; v.tipos[t]=v.tipos[t]||[0,0]; v.tipos[t][1]++;
      if(ev.resultado==="Golo") v.tipos[t][0]++;
      const z = ev.zona||"—"; v.zonas[z]=v.zonas[z]||[0,0]; v.zonas[z][1]++;
      if(ev.resultado==="Golo") v.zonas[z][0]++;
      const si = ev.situacao||"—"; v.sits[si]=v.sits[si]||[0,0]; v.sits[si][1]++;
      if(ev.resultado==="Golo") v.sits[si][0]++;
    }
    if(["Perda Bola","Falha Técnica","Roubo Sofrido"].includes(ev.resultado)) v.perdas++;
    if(ev.resultado==="Falta Sofrida") v.faltas++;
    if(ev.resultado==="7m") v.sete++;
  });
  return m;
}
function renderIndividual(){
  const m = playerStats();
  const rows = Object.entries(m).sort((a,b)=>b[1].pts-a[1].pts);
  if(!rows.length){ $("individual").innerHTML='<p class="hint">Sem eventos ainda.</p>';
    $("individualDetail").innerHTML=""; return; }
  $("individual").innerHTML =
    "<table><tr><th>Jogadora</th><th>G</th><th>Rem.</th><th>Efic.</th><th>xG</th><th>Perd.</th><th>Faltas</th><th>7m</th><th>Excl.</th><th>Pontos</th><th>/10 ev.</th></tr>" +
    rows.map(([k,v])=>`<tr data-ind="${k}" style="cursor:pointer${ctx.indSel===k?";font-weight:700":""}">`+
      `<td>${v.equipa==="MinhaEquipa"?homeLabel():oppLabel()} · ${escHtml(v.nome)}</td><td>${v.golos}</td><td>${v.remates}</td>`+
      `<td>${v.remates?Math.round(100*v.golos/v.remates)+"%":"—"}</td><td>${v.xg.toFixed(2)} (n=${v.remates})</td>`+
      `<td>${v.perdas}</td><td>${v.faltas}</td><td>${v.sete}</td><td>${v.exclN}</td>`+
      `<td>${v.pts.toFixed(1)}</td><td>${v.eventos?((v.pts-100)/v.eventos*10).toFixed(1):"—"}</td></tr>`).join("") +
    "</table>";
  document.querySelectorAll("[data-ind]").forEach(r => r.onclick = () => {
    ctx.indSel = ctx.indSel===r.dataset.ind ? null : r.dataset.ind; renderIndividual(); });
  if(ctx.indSel && m[ctx.indSel]){
    const v = m[ctx.indSel];
    const tab = (title,obj) => `<p style="margin:8px 0 2px"><b>${title}</b></p><table>`+
      Object.entries(obj).map(([k,[g,t]])=>`<tr><td>${k}</td><td>${g}/${t}</td><td>${t?Math.round(100*g/t)+"%":"—"}</td></tr>`).join("")+"</table>";
    $("individualDetail").innerHTML =
      `<p style="margin:12px 0 2px"><b>Ficha: ${v.equipa==="MinhaEquipa"?homeLabel():oppLabel()} · ${escHtml(v.nome)}</b> — `+
      `${v.golos} golos em ${v.remates} remates, xG total ${v.xg.toFixed(2)} (n=${v.remates} remates), ${v.perdas} perdas, `+
      `${v.faltas} faltas sofridas, ${v.sete} 7m ganhos, ${v.exclN} exclusões, ${v.pts.toFixed(1)} pontos.</p>`+
      tab("Por tipo de remate",v.tipos)+tab("Por zona",v.zonas)+tab("Por situação numérica",v.sits);
  } else $("individualDetail").innerHTML = "";
}

// Etapa 1: edicao geral de evento registado. Mesmo id (merge/tombstones
// intactos), confirmacao com resumo e auditoria antes/depois no evento.
const EDIT_SHOTS=["Ponta Esq","Ponta Centro","Ponta Dir","Penetração Esq","Penetração Centro","Penetração Dir",
  "Pivot Esq","Pivot Centro","Pivot Dir","6m Esq","6m Centro","6m Dir","9m Esq","9m Centro","9m Dir",
  "CA 1ª","CA 2ª","CA 3ª","7m","BA"];
const escEdit=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function eventSummary(e,game){return `${fmtClock(e.t)} · ${escHtml(e.equipa==="MinhaEquipa"?(game?game.teamName:homeLabel()):(game?game.oppName:oppLabel()))} · ${e.numero??""} ${escHtml(e.jogadora??"")} · ${escHtml(e.resultado)}${e.tipo?" · "+escHtml(e.tipo)+(e.zona?" "+escHtml(e.zona):""):""} · ${escHtml(e.situacao||"")}`;}
function openEventEditor(index,opts={}){
  const game=opts.game||ctx.game, ev=game.events[index]; if(!ev)return;
  ctx.editingEventIndex=index;
  const rosterOpts=team=>game.rosters[team].map(pl=>
    `<option value="${escEdit(pl[0])}" ${team===ev.equipa&&String(pl[0])===String(ev.numero)?"selected":""}>${escEdit(pl[0])} ${escEdit(pl[1])}</option>`).join("");
  const shotVal=ev.tipo?(ev.zona?ev.tipo+" "+ev.zona:ev.tipo):"";
  (opts.container||$("events")).innerHTML=`<div class="card" id="eventEditor" style="border:2px solid var(--lus)">
    <h3>Editar evento</h3><p class="hint">Antes: ${escEdit(eventSummary(ev,game))}${ev.editadoEm?" · já editado "+escEdit(ev.editadoEm.slice(0,16).replace("T"," ")):""}</p>
    <label>Equipa <select id="editEquipa">
      <option value="MinhaEquipa" ${ev.equipa==="MinhaEquipa"?"selected":""}>${escEdit(homeLabel())}</option>
      <option value="Adversário" ${ev.equipa==="Adversário"?"selected":""}>${escEdit(oppLabel())}</option></select></label>
    <label>Jogadora <select id="editJogadora">${rosterOpts(ev.equipa)}</select></label>
    <label>Resultado <select id="editResultado">${RESULTS.map(r=>`<option ${r===ev.resultado?"selected":""}>${r}</option>`).join("")}</select></label>
    <label>Tipo / zona <select id="editTipo"><option value="">Sem remate</option>
      ${EDIT_SHOTS.map(z=>`<option ${z===shotVal?"selected":""}>${z}</option>`).join("")}</select></label>
    <label>Situação <select id="editSituacao">${SITUACOES.map(x=>`<option ${x===ev.situacao?"selected":""}>${x}</option>`).join("")}</select></label>
    <label>Tempo total mm:ss <input id="editTempo" value="${fmtClock(ev.t)}" inputmode="numeric" style="width:90px"></label>
    <p class="hint">A parte deriva do tempo total: antes de 30:00 é 1.ª parte, depois é 2.ª. Marcador e agregados recalculam ao gravar.</p>
    <p class="row"><button class="primary" id="editSave" style="flex:1;padding:14px">Gravar edição</button>
    <button id="editCancel" style="flex:1;padding:14px">Cancelar</button></p></div>`;
  $("editEquipa").onchange=()=>{$("editJogadora").innerHTML=rosterOpts($("editEquipa").value);};
  $("editCancel").onclick=()=>{ctx.editingEventIndex=null;if(opts.onDone)opts.onDone();else renderEvents();};
  $("editSave").onclick=()=>{
    const equipa=$("editEquipa").value;
    const pl=game.rosters[equipa].find(x=>String(x[0])===$("editJogadora").value);
    const resultado=$("editResultado").value;
    const shot=$("editTipo").value;
    const situacao=$("editSituacao").value;
    const tm=String($("editTempo").value).trim().match(/^(\d{1,2}):([0-5]\d)$/);
    if(!tm){mostrarMensagem("Tempo inválido. Usa mm:ss, por exemplo 42:15.");return;}
    const t=(+tm[1])*60+(+tm[2]);
    if(t>3599){mostrarMensagem("Tempo fora do jogo (máximo 59:59).");return;}
    if(SHOT_RESULTS.includes(resultado)&&!shot){mostrarMensagem("Resultado de remate precisa de tipo/zona.");return;}
    if(resultado!=="Time-out"&&!pl){mostrarMensagem("Escolhe a jogadora no plantel dessa equipa.");return;}
    let tipo=null,zona=null;
    if(SHOT_RESULTS.includes(resultado)&&shot){
      const m=shot.match(/^(Ponta|Penetração|Pivot|6m|9m) (Esq|Centro|Dir)$/);
      if(m){tipo=m[1];zona=m[2];}else tipo=shot;
    }
    const depois={equipa,numero:pl?pl[0]:null,jogadora:pl?semAcentos(pl[1]):null,
      cipa:pl&&pl[2]?String(pl[2]):null,resultado,tipo,zona,situacao,t,parte:t<1800?1:2};
    const antes={equipa:ev.equipa,numero:ev.numero,jogadora:ev.jogadora,cipa:ev.cipa||null,
      resultado:ev.resultado,tipo:ev.tipo||null,zona:ev.zona||null,situacao:ev.situacao,t:ev.t,parte:ev.parte||(ev.t<1800?1:2)};
    if(!confirm("Gravar edição?\n\nAntes: "+eventSummary(ev,game)+"\nDepois: "+eventSummary(Object.assign({},ev,depois),game)))return;
    Object.assign(ev,depois);
    if(!SHOT_RESULTS.includes(resultado))ev.zonaBaliza=null;
    ev.editadoEm=new Date().toISOString();
    ev.edicoes=[...(ev.edicoes||[]),{em:ev.editadoEm,antes,depois}].slice(-10);
    game.events.sort((a,b)=>(a.parte||1)-(b.parte||1)||a.t-b.t);
    ctx.editingEventIndex=null; save(); if(opts.onDone)opts.onDone();else render();
  };
  $("eventEditor").scrollIntoView({behavior:"smooth",block:"center"});
}
function renderEvents(){
  const broken = ctx.game.events.map((e,i)=>({e,i})).filter(({e})=>!RESULTS.includes(e.resultado));
  const fixHtml = broken.length ?
    `<p class="warn">${broken.length} evento(s) sem resultado por causa do erro dos CA/7m. Corrige cada um, ou todos de uma vez:</p>` +
    `<p><button class="primary" id="fixAllGoals" style="width:100%;padding:14px">Corrigir todos os undefined como Golo CA 1ª</button></p>` +
    broken.map(({e,i}) =>
      `<div class="ev"><span>${fmtClock(e.t)} · ${escHtml(e.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${e.numero??""} ${escHtml(e.jogadora??"")}</span></div>` +
      `<div class="row" style="flex-wrap:wrap;margin:4px 0 10px">` +
      ["Golo CA 1ª","Golo CA 2ª","Golo CA 3ª","Golo 7m","Golo BA","Defesa CA","Fora CA"].map(opt =>
        `<button class="chip" data-fix="${i}" data-opt="${opt}">${opt}</button>`).join("") + `</div>`).join("")
    : "";
  $("events").innerHTML = fixHtml + [...ctx.game.events].map((e,i) => ({e,i})).reverse().map(({e,i}) =>
    `<div class="ev"><span>${fmtClock(e.t)} · ${escHtml(e.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${e.numero??""} ${escHtml(e.jogadora??"")} · <b>${escHtml(e.resultado)}</b>` +
    `${e.tipo?" · "+escHtml(e.tipo)+(e.zona?" "+escHtml(e.zona):""):""} · ${escHtml(e.situacao)}</span>` +
    (e.resultado==="Golo" ?
      ["CA 1ª","CA 2ª","CA 3ª","7m","BA"].filter(t=>t!==e.tipo).map(t =>
        `<button class="chip" data-edittipo="${i}" data-t="${t}">é ${t}</button>`).join("") : "") +
    `<button class="chip" data-edit-event="${i}">Editar</button>` +
    `<button class="del" data-i="${i}">✕</button></div>`).join("");
  const fixAll = $("fixAllGoals");
  if(fixAll) fixAll.onclick = () => {
    ctx.game.events.forEach(ev => { if(!RESULTS.includes(ev.resultado)){
      ev.resultado="Golo"; ev.tipo="CA 1ª"; ev.zona=null; } });
    save(); render(); };
  document.querySelectorAll("[data-fix]").forEach(b => b.onclick = () => {
    const ev = ctx.game.events[+b.dataset.fix], opt = b.dataset.opt;
    if(opt.startsWith("Golo ")){ ev.resultado="Golo"; ev.tipo=opt.slice(5); }
    else if(opt==="Defesa CA"){ ev.resultado="Defesa"; ev.tipo="CA 1ª"; }
    else { ev.resultado="Fora / Poste"; ev.tipo="CA 1ª"; }
    save(); render(); });
  document.querySelectorAll("[data-edittipo]").forEach(b => b.onclick = () => {
    const ev = ctx.game.events[+b.dataset.edittipo];
    ev.tipo = b.dataset.t; ev.zona = null;
    save(); render(); });
  document.querySelectorAll("[data-edit-event]").forEach(b => b.onclick = () => openEventEditor(+b.dataset.editEvent));
  document.querySelectorAll(".del").forEach(b => b.onclick = () => {
    if(confirm("Apagar este evento?")){ const ev=ctx.game.events.splice(+b.dataset.i,1)[0];
      if(ev && ev.id) ctx.game.deletedEventIds=[...new Set([...(ctx.game.deletedEventIds||[]),ev.id])];
      save(); render(); } });
}
ctx.tlFilter= "Todos";
function renderTimeline(){
  const filters = ["Todos","Golos","Exclusões","Time-outs"];
  $("tlFilters").innerHTML = filters.map(f =>
    `<button class="chip ${ctx.tlFilter===f?"sel":""}" data-tl="${f}">${f}</button>`).join("");
  document.querySelectorAll("[data-tl]").forEach(b => b.onclick = () => { ctx.tlFilter=b.dataset.tl; renderTimeline(); });
  let gl=0, ga=0, lastBlock=-1, html="";
  const evs=[...ctx.game.events].sort((a,b)=>a.t-b.t);
  for(const e of evs){
    if(e.resultado==="Golo"){ if(e.equipa==="MinhaEquipa") gl++; else ga++; }
    const show = ctx.tlFilter==="Todos" ||
      (ctx.tlFilter==="Golos" && e.resultado==="Golo") ||
      (ctx.tlFilter==="Exclusões" && ["Exclusão 2'","Desqualificação"].includes(e.resultado)) ||
      (ctx.tlFilter==="Time-outs" && e.resultado==="Time-out");
    if(!show) continue;
    const block=Math.floor(e.t/300);
    if(block!==lastBlock){ lastBlock=block;
      html+=`<p class="hint" style="margin:10px 0 4px"><b>${block*5}–${block*5+5} min</b></p>`; }
    const cor = e.equipa==="MinhaEquipa" ? "var(--lus)" : "var(--adv)";
    const score = e.resultado==="Golo" ? ` <b>${gl}–${ga}</b>` : "";
    const xg = xgOf(e);
    html+=`<div class="ev"><span><span style="color:${cor}">●</span> ${fmtClock(e.t)} · `+
      `${escHtml(e.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${e.numero??""} ${escHtml(e.jogadora??"")} · <b>${escHtml(e.resultado)}</b>`+
      `${e.tipo?" · "+escHtml(e.tipo)+(e.zona?" "+escHtml(e.zona):""):""}${xg!==null?" · xG "+xg.toFixed(2):""}${score}</span></div>`;
  }
  $("timeline").innerHTML = html || '<p class="hint">Sem eventos ainda. A timeline constrói-se à medida que registas.</p>';
}
function renderTargets(){
  const progress=HandballDecision.targets(ctx.game);
  $("targets").innerHTML=progress.length?progress.map(t=>
    `<p class="alert ${t.ok?"green":"red"}"><b>${escHtml(t.label)} ${t.target}${escHtml(t.unit)}</b> · agora ${t.value}${escHtml(t.unit)} · ${t.status}</p>`).join("")
    :'<p class="hint">Sem alvos definidos. Edita abaixo antes do jogo; ficam guardados neste jogo e sincronizam com ele.</p>';
  $("targetEditor").innerHTML=HandballDecision.targetDefs.map(d=>
    `<label style="display:block;margin:8px 0">${escHtml(d.label)} (${escHtml(d.unit)})
     <input data-target="${d.key}" type="number" step="any" min="0" inputmode="decimal"
      value="${ctx.game.targets&&ctx.game.targets[d.key]!=null?escHtml(ctx.game.targets[d.key]):""}" style="width:110px;font-size:16px;padding:10px"></label>`).join("");
}
function renderAlerts(){
  renderTargets();
  const out=HandballDecision.alerts(ctx.game);
  $("alerts").innerHTML=out.length?out.map(a=>
    `<p class="alert ${a.sev>=3?"red":a.sev===2?"amber":"green"}">${escHtml(a.text)}</p>`).join("")
    :'<p class="hint">Nenhum limiar cruzado com amostra suficiente.</p>';
}
function renderDefSystems(){
  const table = (titulo, equipaQueRemata) => {
    const systems = [...new Set(ctx.game.events.filter(e=>e.sistemaDefensivo).map(e=>e.sistemaDefensivo))];
    if(!systems.length) return "";
    const rows = systems.map(sy=>{
      const shots=ctx.game.events.filter(e=>e.equipa===equipaQueRemata && e.sistemaDefensivo===sy &&
        SHOT_RESULTS.includes(e.resultado));
      if(!shots.length) return "";
      const g=shots.filter(e=>e.resultado==="Golo").length;
      const xg=shots.reduce((a,e)=>a+(xgOf(e)||0),0);
      return `<tr><td>${sy}</td><td>${shots.length}</td><td>${g}</td><td>${xg.toFixed(2)}</td>` +
        `<td>${Math.round(100*g/shots.length)}%</td></tr>`;
    }).join("");
    return rows ? `<p class="hint">${titulo}</p><table><tr><th>Sistema</th><th>Remates</th><th>Golos</th><th>xG</th><th>Eficácia</th></tr>${rows}</table>` : "";
  };
  const html = table("Remates do "+oppLabel()+" contra cada sistema do "+homeLabel(),"Adversário") +
               table("Remates do "+homeLabel()+" contra cada sistema do "+oppLabel(),"MinhaEquipa");
  $("defSystems").innerHTML = html ||
    '<p class="hint">Sem remates registados com sistema defensivo ainda.</p>';
}
function renderIntervalo(){
  const L=teamStats("MinhaEquipa"), A=teamStats("Adversário");
  const xgDiff=+(L.xg-A.xg).toFixed(2), scoreDiff=L.goals-A.goals;
  const exclL=ctx.game.events.filter(e=>e.equipa==="MinhaEquipa"&&["Exclusão 2'","Desqualificação"].includes(e.resultado)).length;
  const scorers={}; ctx.game.events.filter(e=>e.equipa==="Adversário"&&e.resultado==="Golo"&&e.jogadora)
    .forEach(e=>scorers[e.jogadora]=(scorers[e.jogadora]||0)+1);
  const trio=Object.values(scorers).sort((a,b)=>b-a).slice(0,3).reduce((a,b)=>a+b,0);
  const trioPct=A.goals?Math.round(100*trio/A.goals):0;
  const faced=ctx.game.events.filter(e=>e.equipa==="Adversário"&&["Golo","Defesa"].includes(e.resultado));
  const xgFaced=faced.reduce((a,e)=>a+(xgOf(e)||0),0);
  const pontosGR=faced.length?+(100+10*(xgFaced-A.goals)).toFixed(1):null;
  const linha=(ok,txt)=>`<p>${ok?"🟢":"🔴"} ${txt}</p>`;
  $("intervalo").innerHTML =
    linha(xgDiff>=0, `xG total <b>${L.xg} contra ${A.xg}</b> — ${xgDiff>=0?"estrutura a criar mais que o adversário":"problema estrutural: muda o sistema"}`) +
    linha(scoreDiff>=xgDiff-2, `Resultado ${L.goals}–${A.goals} contra xG total ${L.xg}–${A.xg} (n=${L.shots}–${A.shots} remates) — ${scoreDiff<xgDiff-2?"finalização/GR adversária a custar: não desmontar o plano":"resultado alinhado com o criado"}`) +
    linha(L.perdas+L.roubos<10, `Perdas sem remate <b>${L.perdas+L.roubos}</b> — ${L.perdas+L.roubos>=10?"acima do limiar: proteger a bola":"dentro do normal"}`) +
    linha(exclL<3, `Exclusões <b>${exclL}</b> — ${exclL>=3?"disciplina a custar o jogo":"disciplina controlada"}`) +
    linha(trioPct<60, `Trio adversário <b>${trioPct}%</b> dos golos — ${trioPct>=60?"defesa a falhar nas referências: ajustar marcações":"golos adversários repartidos"}`) +
    (pontosGR===null?"":linha(pontosGR>=92, `Pontos GR <b>${pontosGR}</b> — ${pontosGR<92?"quase 1 golo sofrido acima do xG":"guarda-redes ao nível ou acima do esperado"}`));
}
function render(){ renderTabs(); renderGames(); renderAlerts(); renderIntervalo(); renderDefSystems(); renderTimers(); renderPlayers(); renderSystems(); renderResults(); renderCourt();
  renderSummary(); renderEfficacy(); renderBlocks(); renderScorers(); renderIndex(); renderIndividual(); renderEvents(); renderTimeline();
  $("flowHint").textContent = "Evento sem remate grava logo. Remate: escolhe o resultado e toca no mapa."; }

$("seteGuiado").onclick = () => {
  if(ctx.wizard && (ctx.wizard.step===1 || ctx.wizard.step===2)){ wizardAdvance(); return; }
  ctx.wizard = {step:1, team:ctx.game.team};
  $("wizardHint").innerHTML = '<span class="warn">Passo 1 de 3: escolhe a jogadora que ganhou o 7m e toca outra vez no botão.</span>';
  $("seteGuiado").textContent = "Confirmar quem ganhou o 7m"; };
function wizardAdvance(){
  if(!ctx.game.player){ mostrarMensagem("Escolhe primeiro a jogadora."); return true; }
  if(ctx.wizard.step===1){
    ctx.pendingResult="7m"; const t=ctx.game.team; addEvent(null,null,{situacao:"Igualdade"});
    ctx.wizard={step:2, team:t};
    ctx.game.team = t==="MinhaEquipa" ? "Adversário" : "MinhaEquipa"; ctx.game.player=null; save(); render();
    $("wizardHint").innerHTML = '<span class="warn">Passo 2 de 3: escolhe a jogadora excluída e confirma.</span>';
    $("seteGuiado").textContent = "Confirmar jogadora excluída";
  } else if(ctx.wizard.step===2){
    ctx.pendingResult="Exclusão 2'"; addEvent(null,null,{situacao:"Igualdade"});
    ctx.game.team = ctx.wizard.team; ctx.game.player=null; ctx.wizard={step:3, team:ctx.wizard.team}; save(); render();
    $("wizardHint").innerHTML = '<span class="warn">Passo 3 de 3: escolhe quem executa o 7m, depois Golo, Defesa ou Fora / Poste, e toca em 7m no mapa.</span>';
    $("seteGuiado").textContent = "7m + exclusão (guiado, 3 linhas)";
    // wizard step 3 fica activo: o remate 7m seguinte nasce Superioridade
    // em finishShot; 7m directo sem wizard usa a situacao corrente.
  }
  return true;
}
$("saveTargets").onclick=()=>{const targets={};
  document.querySelectorAll("[data-target]").forEach(inp=>{if(inp.value!=="")targets[inp.dataset.target]=Number(inp.value);});
  ctx.game.targets=targets;save();renderAlerts();mostrarMensagem("Alvos guardados neste jogo.");};
$("flipBtn").onclick = () => { ctx.game.courtFlip = !ctx.game.courtFlip; save(); renderCourt(); };
$("teamLus").onclick = () => { if(ctx.game.focusPlayer){mostrarMensagem("Modo uma jogadora activo. Desliga o foco para trocar de equipa.");return;} ctx.game.team="MinhaEquipa"; ctx.game.player=null; save(); renderPlayers(); };
$("teamAdv").onclick = () => { if(ctx.game.focusPlayer){mostrarMensagem("Modo uma jogadora activo. Desliga o foco para trocar de equipa.");return;} ctx.game.team="Adversário"; ctx.game.player=null; save(); renderPlayers(); };
$("grBtn").onclick = () => {
  const grid = $("grGrid");
  if(grid.style.display !== "none"){ grid.style.display = "none"; return; }
  grid.style.display = "grid";
  grid.innerHTML = ctx.game.rosters.MinhaEquipa.map(p =>
    `<button class="player ${ctx.game.gr===p[1]?"sel":""}" data-grhome="${p[0]}"><b>${p[0]}</b><span>${escHtml(nomeCurto(p[1]))}</span></button>`).join("");
  grid.querySelectorAll("[data-grhome]").forEach(b => b.onclick = () => {
    const p = ctx.game.rosters.MinhaEquipa.find(x => x[0]==b.dataset.grhome);
    ctx.game.gr = p[1]; grid.style.display = "none"; save(); renderPlayers(); }); };
$("grAdvBtn").onclick = () => {
  const grid = $("grAdvGrid");
  if(grid.style.display !== "none"){ grid.style.display = "none"; return; }
  grid.style.display = "grid";
  grid.innerHTML = ctx.game.rosters["Adversário"].map(p =>
    `<button class="player ${ctx.game.grAdv===p[0]+" "+p[1]?"sel":""}" data-gr="${p[0]}"><b>${p[0]}</b><span>${escHtml(nomeCurto(p[1]))}</span></button>`).join("");
  grid.querySelectorAll("[data-gr]").forEach(b => b.onclick = () => {
    const p = ctx.game.rosters["Adversário"].find(x => x[0]==b.dataset.gr);
    ctx.game.grAdv = p[0]+" "+p[1];
    grid.style.display = "none";
    save(); renderPlayers(); });
  grid.style.display = "grid"; };
async function setWakeLock(on){
  try{ if(on && "wakeLock" in navigator) ctx.wakeLock = await navigator.wakeLock.request("screen");
       else if(ctx.wakeLock){ await ctx.wakeLock.release(); ctx.wakeLock=null; } }catch(e){}
}
$("clockBtn").onclick = () => {
  if(ctx.game.clockStart){ ctx.game.clockElapsed = partSec(); ctx.game.clockStart=null; ctx.game.clockHeartbeatAt=null;
    $("clockBtn").textContent="Retomar"; setWakeLock(false); }
  else { ctx.game.clockStart = Date.now(); ctx.game.clockHeartbeatAt=ctx.game.clockStart; ctx.game.clockRecoveredPaused=false;
    $("clockBtn").textContent="Pausar"; setWakeLock(true); }
  save(); };
$("partBtn").onclick = () => {
  if(ctx.game.part===1){ ctx.game.part=2; ctx.game.clockElapsed=0; ctx.game.clockStart=null; ctx.game.clockHeartbeatAt=null; ctx.game.courtFlip=true;
    $("clockBtn").textContent="Iniciar 2.ª parte"; $("partBtn").textContent="Fim do jogo"; setWakeLock(false); }
  else { ctx.game.clockElapsed = partSec(); ctx.game.clockStart=null; ctx.game.clockHeartbeatAt=null;
    $("clockBtn").textContent="Retomar"; setWakeLock(false); }
  save(); render(); };
$("endBtn").onclick = () => {
  const L=teamStats("MinhaEquipa"), A=teamStats("Adversário");
  if(!confirm(`Terminar o jogo?\n\n${homeLabel()} ${L.goals}–${A.goals} ${oppLabel()}\n${ctx.game.events.length} eventos registados.\n\nAs outras abas desbloqueiam e o jogo abre em Jogos.`)) return;
  ctx.game.clockElapsed = partSec(); ctx.game.clockStart = null; ctx.game.clockHeartbeatAt=null; ctx.game.finished = true;
  ctx.store.activeGameId=null; ctx.selectedGameId=ctx.game.id;
  setWakeLock(false); setTab("jogos"); save(); render();
  mostrarMensagem(`Fim do jogo: ${escHtml(homeLabel())} ${L.goals}–${A.goals} ${escHtml(oppLabel())}.\n\nAbas desbloqueadas. Sincroniza com a Drive e não apagues o jogo até a sincronização estar confirmada.`); };
$("undoBtn").onclick = () => { const ev=ctx.game.events.pop();
  if(ev && ev.id) ctx.game.deletedEventIds=[...new Set([...(ctx.game.deletedEventIds||[]),ev.id])]; save(); render(); };
$("lastUndo").onclick = () => { const ev=ctx.game.events.pop();
  if(ev && ev.id) ctx.game.deletedEventIds=[...new Set([...(ctx.game.deletedEventIds||[]),ev.id])]; $("lastEvent").style.display="none"; save(); render(); };
$("gameSel").onchange = e => { if(isLiveLocked()){renderGames();return;} ctx.store.current = e.target.value;
  ctx.game = ctx.store.games.find(g=>g.id===ctx.store.current); ctx.pendingResult=null; save(); render(); };
$("minhaEquipaInput").value=ctx.store.minhaEquipa||"";
$("minhaEquipaBtn").onclick=()=>{ctx.store.minhaEquipa=$("minhaEquipaInput").value.trim()||"";save();mostrarMensagem("A minha equipa: "+ctx.store.minhaEquipa+". Jogos novos nascem com esta equipa; dados antigos intactos.");render();};
$("testGameBtn").onclick=()=>{
  const g=newGame("TESTE "+new Date().toISOString().slice(0,16).replace("T"," "));
  g.teste=true;g.oppName="Equipa Teste";g.jornada="TESTE";
  ctx.store.games.push(g);ctx.game=g;ctx.store.current=g.id;ctx.store.activeGameId=g.id;
  save();setTab("live");render();
  mostrarMensagem("Jogo TESTE criado. Regista à vontade: não conta para estatísticas, relatórios nem perfis. Apaga no fim em Jogos, ou fica guardado marcado TESTE.");
};
$("newGameBtn").onclick = () => setTab("inicio");
$("deleteGameBtn").onclick = () => {
  if(!ctx.store.games.some(g=>g.id===ctx.game.id))return mostrarMensagem("Sem jogo guardado para apagar. Cria um jogo ou sincroniza com a Drive.");
  if(!confirm(`Apagar definitivamente "${ctx.game.name}" e os ${ctx.game.events.length} eventos registados?`)) return;
  if(!confirm("Tens a certeza? Exporta o JSON antes se quiseres guardar uma cópia.")) return;
  if(ctx.store.activeGameId===ctx.game.id)ctx.store.activeGameId=null;
  ctx.store.deletedGames[ctx.game.id] = new Date().toISOString();
  ctx.store.games = ctx.store.games.filter(g => g.id !== ctx.game.id);
  ctx.game = ctx.store.games[0] || newGame("Sem jogo"); ctx.store.current = ctx.store.games[0]?ctx.game.id:null; ctx.pendingResult=null; save(); render(); };
$("saveRosters").onclick = () => {
  const shortName = full => { const w=semAcentos(full).split(/\s+/).filter(Boolean);
    return w.length>1 ? w[0]+" "+w[w.length-1] : (w[0]||""); };
  const parse = (txt, oldRoster, teamLabel) => txt.split("\n").map(l=>l.trim()).filter(Boolean).map(l=>{
    const parts = l.split("|").map(x=>x.trim());
    const m = parts[0].match(/^(\d+)\s+(.+)$/); if(!m) return null;
    const numero=+m[1], nomeCurto=shortName(m[2]);
    const old=(oldRoster||[]).find(p=>p[0]===numero&&
      HandballIdentity.athleteNameKey(p[1])===HandballIdentity.athleteNameKey(nomeCurto));
    let cipa=(parts[1]||(old&&old[2])||"").replace(/\D/g,"");
    const season=$("season").value.trim()||seasonOf(ctx.game.date),escalao=$("escalao").value;
    if(!cipa){
      // Atleta criada sem CIPA: complementar por identidade, sem nome exacto
      // de equipa. CIPA so entra com numero+nome unicos no mesmo escalao.
      const inscHits=Object.values(ctx.store.atletas||{}).filter(a=>(a.inscricoes||[]).some(i=>
        i.epoca===season&&i.escalao===escalao&&Number(i.numero)===numero&&
        HandballIdentity.sameTeamIdentity(i.equipa,teamLabel)&&
        HandballIdentity.athleteNameKey(a.nomeCurto)===HandballIdentity.athleteNameKey(nomeCurto)));
      if(inscHits.length===1)cipa=inscHits[0].cipa;
    }
    if(!cipa&&ctx.store.fap&&ctx.store.fap.escaloes){
      const key=escalao==="Sénior Feminino"?"senior":escalao==="Sub18 Feminino"?"sub18":null;
      const esc=key&&ctx.store.fap.escaloes[key];
      const tm=esc&&HandballIdentity.matchTeamIdentity(teamLabel,esc.equipas||[]);
      const hit=tm&&tm.match&&HandballIdentity.matchAthleteIdentity(
        {nome:nomeCurto,numero},tm.match.plantel||[]).match;
      if(hit&&hit.cipa)cipa=String(hit.cipa);
    }
    if(!cipa){
      const sug=HandballIdentity.zerozeroSuggestion(ctx.store.posicoesZerozero,null,escalao,
        {nome:nomeCurto,numero,equipa:teamLabel});
      if(sug&&sug.cipa)cipa=String(sug.cipa);
    }
    const nomeCompleto=parts[2]||"";
    const dataNascimento=/^\d{4}-\d{2}-\d{2}$/.test(parts[3]||"")?parts[3]:"";
    if(cipa){
      const prev=ctx.store.atletas[cipa]||{};
      const inscricoes=[...(prev.inscricoes||[])];
      const ins={equipa:teamLabel,epoca:season,escalao,numero,jornada:$("jornada").value.trim().toUpperCase()};
      if(!inscricoes.some(i=>i.epoca===season&&i.escalao===escalao&&Number(i.numero)===numero&&
        HandballIdentity.sameTeamIdentity(i.equipa,teamLabel)))inscricoes.push(ins);
      ctx.store.atletas[cipa]=Object.assign({},prev,{cipa,
        nomeCompleto:nomeCompleto||prev.nomeCompleto||"",
        nomeCurto:prev.nomeCurto||nomeCurto,inscricoes,
        anoNascimento:(dataNascimento||"").slice(0,4)||prev.anoNascimento||"",
        updatedAt:new Date().toISOString()});
    }
    return cipa ? [numero,nomeCurto,cipa] : [numero,nomeCurto];
  }).filter(Boolean);
  ctx.game.season=$("season").value.trim()||seasonOf(ctx.game.date);
  ctx.game.escalao=$("escalao").value; ctx.game.teamName=$("teamName").value.trim()||ctx.store.minhaEquipa||"A minha equipa";
  ctx.game.competition=$("competition").value.trim()||COMPETITIONS[ctx.game.escalao]||"Campeonato";
  ctx.game.jornada=$("jornada").value.trim().toUpperCase(); ctx.game.date=$("gameDate").value||ctx.game.date;
  ctx.game.fpaGame=$("fpaGame").value.trim();
  ctx.game.oppName = $("oppName").value.trim() || "Adversário";
  ctx.game.homeName = semAcentos($("homeName").value.trim()) || "MinhaEquipa";
  const lus = parse($("rosterLus").value,ctx.game.rosters.MinhaEquipa,ctx.game.teamName);
  const adv = parse($("rosterAdv").value,ctx.game.rosters["Adversário"],ctx.game.oppName);
  if(lus.length) ctx.game.rosters.MinhaEquipa = lus;
  if(adv.length) ctx.game.rosters["Adversário"] = adv;
  ctx.game.player = null; save(); render(); mostrarMensagem("Classificação e plantéis guardados. Na app ficam só número, primeiro e último nome."); };
export const api = registerModule("06b-live-leitura.mjs", { renderSummary, efficacyRows, renderEfficacy, renderBlocks, renderScorers, grIndividual, renderIndex, playerStats, renderIndividual, renderEvents, openEventEditor, renderTimeline, renderAlerts, renderTargets, renderDefSystems, renderIntervalo, render, wizardAdvance, setWakeLock });
export { renderSummary, efficacyRows, renderEfficacy, renderBlocks, renderScorers, grIndividual, renderIndex, playerStats, renderIndividual, renderEvents, openEventEditor, renderTimeline, renderAlerts, renderTargets, renderDefSystems, renderIntervalo, render, wizardAdvance, setWakeLock };
