// handball_muse modulo 06b-live-leitura.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule, tryCallModule, normalizeEscalao } from "./contexto.mjs?v=v8.33.0";
import {COMPETITIONS, RESULTS, SHOT_RESULTS, SITUACOES, seasonOf, semAcentos, xgOf, escHtml , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.33.0";
import { HandballDecision } from "./16-etapa8-decisao.mjs?v=v8.33.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.33.0";
import { HandballIdentity } from "./18-posicoes-zerozero.mjs?v=v8.33.0";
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
const seleccionarGR = (...args) => callModule("seleccionarGR", ...args);
const renderResults = (...args) => callModule("renderResults", ...args);
const renderSystems = (...args) => callModule("renderSystems", ...args);
const renderTabs = (...args) => callModule("renderTabs", ...args);
const renderTimers = (...args) => callModule("renderTimers", ...args);
const save = (...args) => callModule("save", ...args);
const setTab = (...args) => callModule("setTab", ...args);
const teamStats = (...args) => callModule("teamStats", ...args);
const wizardValido = (...args) => callModule("wizardValido", ...args);
const cancelarWizard = (...args) => callModule("cancelarWizard", ...args);
const teamCatalog = (...args) => callModule("teamCatalog", ...args);
const rosterForTeam = (...args) => callModule("rosterForTeam", ...args);
const aplicarEquipasAoJogo = (...args) => callModule("aplicarEquipasAoJogo", ...args);
const criarJogoComEquipas = (...args) => callModule("criarJogoComEquipas", ...args);
const garantirFapCompleto = (...args) => callModule("garantirFapCompleto", ...args);
const fapCompletoDisponivel = (...args) => callModule("fapCompletoDisponivel", ...args);
const limparWizard = (...args) => callModule("limparWizard", ...args);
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
    ${prow("Golos/posse",poss.MinhaEquipa.posses?poss.MinhaEquipa.golosPorPosse.toFixed(2).replace(".",","):"—",poss["Adversário"].posses?poss["Adversário"].golosPorPosse.toFixed(2).replace(".",","):"—")}
    ${prow("xG/posse",poss.MinhaEquipa.posses?poss.MinhaEquipa.xgPorPosse.toFixed(2).replace(".",","):"—",poss["Adversário"].posses?poss["Adversário"].xgPorPosse.toFixed(2).replace(".",","):"—")}
    ${prow("Remates/posse",poss.MinhaEquipa.posses?poss.MinhaEquipa.rematesPorPosse.toFixed(2).replace(".",","):"—",poss["Adversário"].posses?poss["Adversário"].rematesPorPosse.toFixed(2).replace(".",","):"—")}
    ${prow("Perdas/posse",poss.MinhaEquipa.posses?poss.MinhaEquipa.perdasPorPosse.toFixed(2).replace(".",","):"—",poss["Adversário"].posses?poss["Adversário"].perdasPorPosse.toFixed(2).replace(".",","):"—")}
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
  const shots=ctx.game.events.filter(e=>SHOT_RESULTS.includes(e.resultado));
  const dim=(titulo,keyFn,labels,unknownLabel)=>{
    const known=shots.filter(e=>labels.includes(keyFn(e))).length;
    const unknown=shots.length-known;
    const rows=efficacyRows(keyFn,labels)+
      (unknown?efficacyRows(e=>labels.includes(keyFn(e))?"__known":"__unknown",["__unknown"])
        .replace("<td>__unknown</td>","<td>"+unknownLabel+"</td>"):"");
    // Dimensao sem dados diz isso: celulas vazias nao sao zero de eficacia.
    const aviso=!shots.length?`<p class="warn">Sem dados de ${titulo.toLowerCase()} registados: ainda não há remates. Não ler como zero.</p>`
      :!known?`<p class="warn">Sem dados de ${titulo.toLowerCase()} nos ${shots.length} remate(s) registados (dimensão não registada). Não ler como zero.</p>`:"";
    return `<p class="hint" style="margin:10px 0 2px"><b>${titulo}</b> (n=${shots.length} remates)</p>`+aviso+head+rows+"</table>";
  };
  const perdas=ctx.game.events.filter(e=>["Perda Bola","Falha Técnica","Roubo Sofrido"].includes(e.resultado)).length;
  $("efficacy").innerHTML =
    dim("Tipo de remate",e=>e.tipo,["Penetração","Ponta","Pivot","6m","9m","7m","CA 1ª","CA 2ª","CA 3ª","BA"],"Tipo não registado") +
    dim("Zona do remate",e=>e.zona,["Esq","Centro","Dir"],"Sem zona registada (CA/7m/BA ou não registado)") +
    dim("Situação numérica",e=>e.situacao,SITUACOES,"Situação desconhecida") +
    `<p class="hint">Perdas sem remate (${perdas}) têm tipo nulo e não entram neste mapa de remates: ausência aqui não é zero perdas; perdas estão no confronto e no PACE simples.</p>`;
}
function renderBlocks(){
  const blocks = {};
  let semTempo=0, anulados=0;
  ctx.game.events.forEach(e => {
    if(String(e.resultado||"").includes("anulado")){ anulados++; return; }
    if(e.t==null||!isFinite(Number(e.t))){ semTempo++; return; }
    const b = Math.floor(e.t/300)*5;
    blocks[b] = blocks[b] || {gL:0,gA:0,pL:0,pA:0};
    const paceSimples = SHOT_RESULTS.includes(e.resultado) ||
      ["Perda Bola","Falha Técnica","Roubo Sofrido"].includes(e.resultado);
    if(e.resultado==="Golo") blocks[b][e.equipa==="MinhaEquipa"?"gL":"gA"]++;
    if(paceSimples) blocks[b][e.equipa==="MinhaEquipa"?"pL":"pA"]++;
  });
  const keys = Object.keys(blocks).map(Number).sort((a,b)=>a-b);
  const nota=(semTempo||anulados)?`<p class="hint">${semTempo?semTempo+" evento(s) sem tempo fora dos blocos (contam no marcador, posses assinaladas e PACE simples/PACE completo; tempo desconhecido, não 00:00). ":""}${anulados?anulados+" evento(s) anulado(s) fora dos blocos, das posses e de PACE simples/PACE completo.":""}</p>`:"";
  $("blocks").innerHTML = (keys.length ?
    `<table><tr><th>Bloco</th><th>Golos ${escHtml(homeLabel())}</th><th>Golos ${escHtml(oppLabel())}</th><th>PACE simples ${escHtml(homeLabel())}</th><th>PACE simples ${escHtml(oppLabel())}</th></tr>` +
    keys.map(b=>`<tr><td>${b}–${b+5}</td><td>${blocks[b].gL}</td><td>${blocks[b].gA}</td><td>${blocks[b].pL}</td><td>${blocks[b].pA}</td></tr>`).join("") +
    "</table>" + keys.map(b => {
      const tot = blocks[b].gL + blocks[b].gA || 1;
      return `<div class="bar"><span>${b}–${b+5}</span><div class="track">` +
        `<div class="fillL" style="width:${100*blocks[b].gL/tot}%"></div>` +
        `<div class="fillA" style="width:${100*blocks[b].gA/tot}%"></div></div>` +
        `<span>${blocks[b].gL}–${blocks[b].gA}</span></div>`; }).join("")
    : '<p class="hint">Sem eventos com tempo registado ainda.</p>') + nota;
}
const fmt2=v=>Number(v||0).toFixed(2).replace(".",",");
const fmt1=v=>Number(v||0).toFixed(1).replace(".",",");
function grField(team){return team==="MinhaEquipa"?"gr":"grAdv";}
function grTeamLabel(team){return team==="MinhaEquipa"?homeLabel():oppLabel();}
function grDisplay(team,value){
  if(!value)return "GR por escolher";
  const pl=(ctx.game.rosters[team]||[]).find(x=>value===x[1]||value===x[0]+" "+x[1]);
  return pl?pl[0]+" "+pl[1]:String(value);
}
function grForShot(e){
  if(!["Golo","Defesa"].includes(e.resultado))return null;
  const team=e.equipa==="MinhaEquipa"?"Adversário":"MinhaEquipa";
  const value=e[grField(team)]||null;
  return {team,value,label:grDisplay(team,value),
    outcome:e.resultado==="Golo"?"golo sofrido":"defesa"};
}
function grZoneLabel(e){return e.tipo?(e.zona?e.tipo+" "+e.zona:e.tipo):"sem zona";}
function grShotEvents(team,value){
  const field=grField(team);
  return ctx.game.events.filter(e=>e.equipa!==team&&["Golo","Defesa"].includes(e.resultado)&&
    (value===undefined||(e[field]||null)===value));
}
function grAggregate(evs){
  const saves=evs.filter(e=>e.resultado==="Defesa").length;
  const conceded=evs.filter(e=>e.resultado==="Golo").length;
  const xg=evs.reduce((a,e)=>a+(xgOf(e)||0),0);
  return {faced:evs.length,saves,conceded,xg,
    eff:evs.length?Math.round(100*saves/evs.length)+"%":"—",
    pontos:evs.length?100+10*(xg-conceded):null};
}
function grZoneRows(evs){
  const zones={};
  evs.forEach(e=>{const z=grZoneLabel(e);(zones[z]=zones[z]||[]).push(e);});
  return Object.entries(zones).sort((a,b)=>b[1].length-a[1].length).map(([zone,list])=>{
    const a=grAggregate(list);
    return `<tr><td>${escHtml(zone)}</td><td>${a.faced}</td><td>${a.saves}</td><td>${a.conceded}</td><td>${a.eff}</td><td>${fmt2(a.xg)} (n=${a.faced})</td></tr>`;
  }).join("");
}
function grZoneTable(evs){
  const rows=grZoneRows(evs);
  return rows?`<div class="tableWrap"><table><tr><th>Zona enfrentada</th><th>Enfrentados</th><th>Defesas</th><th>Golos sofridos</th><th>Eficácia</th><th>xG enfrentado</th></tr>${rows}</table></div>`
    :'<p class="hint">Sem remates enquadrados enfrentados ainda.</p>';
}
function renderGrGeneral(){
  const rows=["MinhaEquipa","Adversário"].map(team=>{
    const evs=grShotEvents(team),a=grAggregate(evs);
    const current=ctx.game[grField(team)]||null;
    return `<tr><td><b>${escHtml(grTeamLabel(team))}</b><br><small>GR em campo: ${escHtml(grDisplay(team,current))}</small></td>`+
      `<td>${a.faced}</td><td>${a.saves}</td><td>${a.conceded}</td><td>${a.eff}</td>`+
      `<td>${fmt2(a.xg)} (n=${a.faced})</td><td>${a.pontos==null?"—":fmt1(a.pontos)}</td></tr>`;
  }).join("");
  const zones=["MinhaEquipa","Adversário"].map(team=>{
    const evs=grShotEvents(team);
    return `<p style="margin:12px 0 4px"><b>${escHtml(grTeamLabel(team))} — por zona enfrentada</b></p>${grZoneTable(evs)}`;
  }).join("");
  $("grGeneral").innerHTML=
    '<p class="hint">Golo do atacante conta como golo sofrido da GR adversária seleccionada; remate defendido conta como defesa dessa GR. Remates fora/poste não entram na eficácia da GR.</p>'+
    `<div class="tableWrap"><table><tr><th>Equipa / GR</th><th>Enfrentados</th><th>Defesas</th><th>Golos sofridos</th><th>Eficácia</th><th>xG enfrentado</th><th>Pontos GR</th></tr>${rows}</table></div>${zones}`;
}
function grIndividual(){
  const blocks=[];
  ["MinhaEquipa","Adversário"].forEach(team=>{
    const field=grField(team);
    const values=[...new Set([...ctx.game.events.map(e=>e[field]),ctx.game[field]].filter(Boolean))];
    if(!values.length){
      blocks.push(`<p><b>${escHtml(grTeamLabel(team))}</b> — GR por escolher. Selecciona a GR no plantel da recolha para os remates enquadrados lhe serem atribuídos.</p>`);
      return;
    }
    values.forEach(value=>{
      const evs=grShotEvents(team,value),a=grAggregate(evs);
      const current=(ctx.game[field]||null)===value;
      blocks.push(`<div class="grIndividualBlock"><p style="margin:12px 0 4px"><b>${escHtml(grTeamLabel(team))} · ${escHtml(grDisplay(team,value))}</b>${current?" · GR em campo":""}</p>`+
        `<div class="tableWrap"><table><tr><th>Enfrentados</th><th>Defesas</th><th>Golos sofridos</th><th>Eficácia</th><th>xG enfrentado</th><th>Pontos GR</th></tr>`+
        `<tr><td>${a.faced}</td><td>${a.saves}</td><td>${a.conceded}</td><td>${a.eff}</td><td>${fmt2(a.xg)} (n=${a.faced})</td><td>${a.pontos==null?"—":fmt1(a.pontos)}</td></tr></table></div>`+
        grZoneTable(evs)+`</div>`);
    });
  });
  $("grIndividual").innerHTML=blocks.join("");
  return blocks.join("");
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
  const dL=disc("MinhaEquipa"), dA=disc("Adversário");
  $("scorers").innerHTML =
    `<p><b>Marcadoras ${escHtml(homeLabel())}:</b> ${scorers("MinhaEquipa")}<br><b>Marcadoras ${escHtml(oppLabel())}:</b> ${scorers("Adversário")}</p>` +
    confrontoTable([["Exclusões + desqualificações","excl"],["7m concedidos","seteConc"],["Faltas cometidas","faltasComet"]], dL, dA);
  renderGrGeneral();
  grIndividual();
}
function renderIndex(){
  const idx = {};
  ctx.game.events.forEach(ev => {
    if(!ev.jogadora || String(ev.resultado||"").includes("anulado")) return;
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
      `<td>${v.pts.toFixed(1).replace(".",",")}</td><td>${v.eventos?((v.pts-100)/v.eventos*10).toFixed(1).replace(".",","):"—"}</td><td>${v.perdas}</td></tr>`).join("") +
    "</table>" : '<p class="hint">Sem eventos ainda.</p>';
}
ctx.indSel= null;
function playerStats(){
  const m = {};
  ["MinhaEquipa","Adversário"].forEach(team=>{
    (ctx.game.rosters[team]||[]).forEach(pl=>{
      const key=team+"|"+pl[0]+" "+semAcentos(pl[1]);
      m[key]={equipa:team,numero:pl[0],cipa:pl[2]?String(pl[2]):null,nome:pl[0]+" "+semAcentos(pl[1]),pts:100,excl:0,
        eventos:0,golos:0,remates:0,xg:0,perdas:0,faltas:0,sete:0,exclN:0,tipos:{},zonas:{},sits:{}};
    });
  });
  ctx.game.events.forEach(ev => {
    if(!ev.jogadora || String(ev.resultado||"").includes("anulado")) return;
    const key = ev.equipa+"|"+ev.numero+" "+ev.jogadora;
    const v = m[key] = m[key] || {equipa:ev.equipa, numero:ev.numero, cipa:ev.cipa||null, nome:ev.numero+" "+ev.jogadora, pts:100, excl:0,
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
  Object.values(m).forEach(v=>{
    const byCourt=(ctx.game.minutesByCourt&&ctx.game.minutesByCourt[v.equipa])||{};
    const keys=[v.cipa,v.nome.replace(/^\d+\s+/,""),v.nome].filter(Boolean);
    let secs=0;
    for(const k of keys){if(byCourt[k]!=null){secs=Number(byCourt[k])||0;break;}}
    if(!secs&&v.equipa==="MinhaEquipa"){
      for(const k of keys){if(ctx.game.minutesByCipa&&ctx.game.minutesByCipa[k]!=null){secs=Number(ctx.game.minutesByCipa[k])||0;break;}}
    }
    v.minutos=secs/60;
    v.rating=Math.max(4,Math.min(10,6.5+(v.pts-100)/18));
  });
  return m;
}
function renderIndividual(){
  const m = playerStats();
  const rows = Object.entries(m).sort((a,b)=>b[1].pts-a[1].pts);
  if(!rows.length){ $("individual").innerHTML='<p class="hint">Sem eventos ainda.</p>';
    $("individualDetail").innerHTML=""; return; }
  $("individual").innerHTML =
    "<table><tr><th>Jogadora</th><th>G</th><th>Rem.</th><th>Efic.</th><th>xG</th><th>Perd.</th><th>Faltas</th><th>7m</th><th>Excl.</th><th>Min.</th><th>Rating</th><th>Pontos</th><th>/10 ev.</th></tr>" +
    rows.map(([k,v])=>`<tr data-ind="${k}" style="cursor:pointer${ctx.indSel===k?";font-weight:700":""}">`+
      `<td>${v.equipa==="MinhaEquipa"?homeLabel():oppLabel()} · ${escHtml(v.nome)}</td><td>${v.golos}</td><td>${v.remates}</td>`+
      `<td>${v.remates?Math.round(100*v.golos/v.remates)+"%":"—"}</td><td>${v.xg.toFixed(2).replace(".",",")} (n=${v.remates})</td>`+
      `<td>${v.perdas}</td><td>${v.faltas}</td><td>${v.sete}</td><td>${v.exclN}</td><td>${Math.floor(v.minutos||0)}'</td><td>${fmt1(v.rating||6.5)}</td>`+
      `<td>${v.pts.toFixed(1).replace(".",",")}</td><td>${v.eventos?((v.pts-100)/v.eventos*10).toFixed(1).replace(".",","):"—"}</td></tr>`).join("") +
    "</table>";
  document.querySelectorAll("[data-ind]").forEach(r => r.onclick = () => {
    ctx.indSel = ctx.indSel===r.dataset.ind ? null : r.dataset.ind; renderIndividual(); });
  if(ctx.indSel && m[ctx.indSel]){
    const v = m[ctx.indSel];
    const tab = (title,obj) => `<p style="margin:8px 0 2px"><b>${title}</b></p><table>`+
      Object.entries(obj).map(([k,[g,t]])=>`<tr><td>${k}</td><td>${g}/${t}</td><td>${t?Math.round(100*g/t)+"%":"—"}</td></tr>`).join("")+"</table>";
    $("individualDetail").innerHTML =
      `<p style="margin:12px 0 2px"><b>Ficha: ${v.equipa==="MinhaEquipa"?homeLabel():oppLabel()} · ${escHtml(v.nome)}</b> — `+
      `${v.golos} golos em ${v.remates} remates, xG total ${v.xg.toFixed(2).replace(".",",")} (n=${v.remates} remates), ${v.perdas} perdas, `+
      `${v.faltas} faltas sofridas, ${v.sete} 7m ganhos, ${v.exclN} exclusões, ${Math.floor(v.minutos||0)} minutos, rating ${fmt1(v.rating||6.5)}, ${v.pts.toFixed(1).replace(".",",")} pontos.</p>`+
      tab("Por tipo de remate",v.tipos)+tab("Por zona",v.zonas)+tab("Por situação numérica",v.sits);
  } else $("individualDetail").innerHTML = "";
}

// Etapa 1: edicao geral de evento registado. Mesmo id (merge/tombstones
// intactos), confirmacao com resumo e auditoria antes/depois no evento.
const EDIT_SHOTS=["Ponta Esq","Ponta Centro","Ponta Dir","Penetração Esq","Penetração Centro","Penetração Dir",
  "Pivot Esq","Pivot Centro","Pivot Dir","6m Esq","6m Centro","6m Dir","9m Esq","9m Centro","9m Dir",
  "CA 1ª","CA 2ª","CA 3ª","7m","BA"];
const escEdit=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function nomeEquipaJogo(game,equipa){
  if(equipa==="MinhaEquipa")
    return (game.homeName&&game.homeName!=="MinhaEquipa")?game.homeName:(game.teamName||"A minha equipa");
  return game.oppName||"Adversário";
}
function eventSummary(e,game){const gr=grForShot(e);return `${e.t==null?"tempo desconhecido":fmtClock(e.t)} · ${escHtml(nomeEquipaJogo(game||ctx.game,e.equipa))} · ${e.numero??""} ${escHtml(e.jogadora??"")} · ${escHtml(e.resultado)}${e.tipo?" · "+escHtml(e.tipo)+(e.zona?" "+escHtml(e.zona):""):""}${gr?" · GR adversária "+escHtml(gr.label)+": "+gr.outcome:""}${e.situacao?" · "+escHtml(e.situacao):" · situação desconhecida"}`;}
function openEventEditor(index,opts={}){
  const game=opts.game||ctx.game, ev=game.events[index]; if(!ev)return;
  ctx.editingEventIndex=index;
  const semTempo=ev.t==null||!isFinite(Number(ev.t));
  const rosterOpts=team=>{
    const plantel=game.rosters[team]||[];
    const optsHtml=plantel.map(pl=>
      `<option value="${escEdit(pl[0])}" ${team===ev.equipa&&String(pl[0])===String(ev.numero)?"selected":""}>${escEdit(pl[0])} ${escEdit(pl[1])}</option>`).join("");
    // Jogadora do evento fora do plantel actual (ex.: reconciliacao):
    // manter opcao propria para nao trocar de atleta em silencio.
    const fora=team===ev.equipa&&ev.numero!=null&&!plantel.some(pl=>String(pl[0])===String(ev.numero));
    return (fora?`<option value="${escEdit(ev.numero)}" selected>${escEdit(ev.numero)} ${escEdit(ev.jogadora||"")} (fora do plantel actual)</option>`:"")+optsHtml;
  };
  const shotVal=ev.tipo?(ev.zona?ev.tipo+" "+ev.zona:ev.tipo):"";
  const resultadoOpts=(RESULTS.includes(ev.resultado)?RESULTS:[ev.resultado,...RESULTS])
    .map(r=>`<option ${r===ev.resultado?"selected":""}>${escEdit(r)}</option>`).join("");
  (opts.container||$("events")).innerHTML=`<div class="card" id="eventEditor" style="border:2px solid var(--lus)">
    <h3>Editar evento</h3><p class="hint">Antes: ${escEdit(eventSummary(ev,game))}${ev.editadoEm?" · já editado "+escEdit(ev.editadoEm.slice(0,16).replace("T"," ")):""}</p>
    <label>Equipa <select id="editEquipa">
      <option value="MinhaEquipa" ${ev.equipa==="MinhaEquipa"?"selected":""}>${escEdit(nomeEquipaJogo(game,"MinhaEquipa"))}</option>
      <option value="Adversário" ${ev.equipa==="Adversário"?"selected":""}>${escEdit(nomeEquipaJogo(game,"Adversário"))}</option></select></label>
    <label>Jogadora <select id="editJogadora">${rosterOpts(ev.equipa)}</select></label>
    <label>Resultado <select id="editResultado">${resultadoOpts}</select></label>
    <label>Tipo / zona <select id="editTipo"><option value="">Sem remate</option>
      ${EDIT_SHOTS.map(z=>`<option ${z===shotVal?"selected":""}>${z}</option>`).join("")}</select></label>
    <label>Situação <select id="editSituacao"><option value="" ${!ev.situacao?"selected":""}>Situação desconhecida</option>${SITUACOES.map(x=>`<option ${x===ev.situacao?"selected":""}>${x}</option>`).join("")}</select></label>
    <label>Tempo total mm:ss <input id="editTempo" value="${semTempo?"":fmtClock(ev.t)}" placeholder="${semTempo?"tempo desconhecido":""}" inputmode="numeric" style="width:150px"></label>
    <p class="hint">${semTempo
      ? "Este evento veio sem tempo (reconciliação): deixar vazio mantém tempo/parte desconhecidos, sem inventar. Só preencher se souberes o tempo real."
      : "A parte deriva do tempo total: antes de 30:00 é 1.ª parte, depois é 2.ª. Apagar o tempo marca-o como desconhecido."} Marcador e agregados recalculam ao gravar.</p>
    <p class="row"><button class="primary" id="editSave" style="flex:1;padding:14px">Gravar edição</button>
    <button id="editCancel" style="flex:1;padding:14px">Cancelar</button></p></div>`;
  $("editEquipa").onchange=()=>{$("editJogadora").innerHTML=rosterOpts($("editEquipa").value);};
  $("editCancel").onclick=()=>{ctx.editingEventIndex=null;if(opts.onDone)opts.onDone();else renderEvents();};
  $("editSave").onclick=()=>{
    const equipa=$("editEquipa").value;
    const pl=(game.rosters[equipa]||[]).find(x=>String(x[0])===$("editJogadora").value);
    const resultado=$("editResultado").value;
    const shot=$("editTipo").value;
    const situacao=$("editSituacao").value||null;
    const tempoTxt=String($("editTempo").value).trim();
    let t=null,parte=null;
    if(tempoTxt){
      const tm=tempoTxt.match(/^(\d{1,2}):([0-5]\d)$/);
      if(!tm){mostrarMensagem("Tempo inválido. Usa mm:ss, por exemplo 42:15, ou deixa vazio para tempo desconhecido.");return;}
      t=(+tm[1])*60+(+tm[2]);
      if(t>3599){mostrarMensagem("Tempo fora do jogo (máximo 59:59).");return;}
      parte=t<1800?1:2;
    }
    const anulado=String(resultado||"").includes("anulado");
    if(SHOT_RESULTS.includes(resultado)&&!shot){mostrarMensagem("Resultado de remate precisa de tipo/zona.");return;}
    if(resultado!=="Time-out"&&!pl&&!(equipa===ev.equipa&&String(ev.numero)===$("editJogadora").value)){
      mostrarMensagem("Escolhe a jogadora no plantel dessa equipa.");return;}
    let tipo=null,zona=null;
    if((SHOT_RESULTS.includes(resultado)||anulado)&&shot){
      const m=shot.match(/^(Ponta|Penetração|Pivot|6m|9m) (Esq|Centro|Dir)$/);
      if(m){tipo=m[1];zona=m[2];}else tipo=shot;
    }
    const depois={equipa,
      numero:pl?pl[0]:ev.numero,jogadora:pl?semAcentos(pl[1]):ev.jogadora,
      cipa:pl?(pl[2]?String(pl[2]):null):(ev.cipa||null),
      resultado,tipo,zona,situacao,t,parte,tempoDesconhecido:t==null};
    const antes={equipa:ev.equipa,numero:ev.numero,jogadora:ev.jogadora,cipa:ev.cipa||null,
      resultado:ev.resultado,tipo:ev.tipo||null,zona:ev.zona||null,situacao:ev.situacao||null,
      t:ev.t??null,parte:ev.parte??null,tempoDesconhecido:!!ev.tempoDesconhecido||ev.t==null};
    if(!confirm("Gravar edição?\n\nAntes: "+eventSummary(ev,game)+"\nDepois: "+eventSummary(Object.assign({},ev,depois),game)))return;
    Object.assign(ev,depois);
    if(!SHOT_RESULTS.includes(resultado)&&!anulado)ev.zonaBaliza=null;
    ev.editadoEm=new Date().toISOString();
    ev.edicoes=[...(ev.edicoes||[]),{em:ev.editadoEm,antes,depois}].slice(-10);
    // Sem tempo fica no fim, na ordem relativa: nunca ordenado como 00:00.
    const ordenados=game.events.map((e,i)=>({e,i})).sort((a,b)=>{
      const at=a.e.t!=null,bt=b.e.t!=null;
      if(at!==bt)return at?-1:1;
      if(!at)return a.i-b.i;
      return ((a.e.parte||1)-(b.e.parte||1))||(a.e.t-b.e.t)||(a.i-b.i);
    }).map(x=>x.e);
    game.events.splice(0,game.events.length,...ordenados);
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
      `<div class="ev"><span>${e.t==null?"tempo desconhecido":fmtClock(e.t)} · ${escHtml(e.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${e.numero??""} ${escHtml(e.jogadora??"")}</span></div>` +
      `<div class="row" style="flex-wrap:wrap;margin:4px 0 10px">` +
      ["Golo CA 1ª","Golo CA 2ª","Golo CA 3ª","Golo 7m","Golo BA","Defesa CA","Fora CA"].map(opt =>
        `<button class="chip" data-fix="${i}" data-opt="${opt}">${opt}</button>`).join("") + `</div>`).join("")
    : "";
  $("events").innerHTML = fixHtml + [...ctx.game.events].map((e,i) => ({e,i})).reverse().map(({e,i}) =>
    `<div class="ev"><span>${e.t==null?"tempo desconhecido":fmtClock(e.t)} · ${escHtml(e.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${e.numero??""} ${escHtml(e.jogadora??"")} · <b>${escHtml(e.resultado)}</b>` +
    `${e.tipo?" · "+escHtml(e.tipo)+(e.zona?" "+escHtml(e.zona):""):""}${(()=>{const gr=grForShot(e);return gr?" · GR adversária "+escHtml(gr.label)+": "+gr.outcome:"";})()} · ${escHtml(e.situacao||"situação desconhecida")}</span>` +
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
  const evs=ctx.game.events.map((e,i)=>({e,i})).sort((a,b)=>{
    const at=a.e.t!=null,bt=b.e.t!=null;
    if(at!==bt)return at?-1:1;
    return at?(a.e.t-b.e.t)||(a.i-b.i):a.i-b.i;
  }).map(x=>x.e);
  for(const e of evs){
    if(e.resultado==="Golo"){ if(e.equipa==="MinhaEquipa") gl++; else ga++; }
    const show = ctx.tlFilter==="Todos" ||
      (ctx.tlFilter==="Golos" && e.resultado==="Golo") ||
      (ctx.tlFilter==="Exclusões" && ["Exclusão 2'","Desqualificação"].includes(e.resultado)) ||
      (ctx.tlFilter==="Time-outs" && e.resultado==="Time-out");
    if(!show) continue;
    const block=e.t==null?-1:Math.floor(e.t/300);
    if(block!==lastBlock){ lastBlock=block;
      html+=block<0?`<p class="hint" style="margin:10px 0 4px"><b>Sem tempo registado</b></p>`
        :`<p class="hint" style="margin:10px 0 4px"><b>${block*5}–${block*5+5} min</b></p>`; }
    const cor = e.equipa==="MinhaEquipa" ? "var(--lus)" : "var(--adv)";
    const score = e.resultado==="Golo" ? ` <b>${gl}–${ga}</b>` : "";
    const xg = xgOf(e);
    html+=`<div class="ev"><span><span style="color:${cor}">●</span> ${e.t==null?"tempo desconhecido":fmtClock(e.t)} · `+
      `${escHtml(e.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${e.numero??""} ${escHtml(e.jogadora??"")} · <b>${escHtml(e.resultado)}</b>`+
      `${e.tipo?" · "+escHtml(e.tipo)+(e.zona?" "+escHtml(e.zona):""):""}${xg!==null?" · xG "+xg.toFixed(2).replace(".",","):""}${(()=>{const gr=grForShot(e);return gr?" · GR adversária "+escHtml(gr.label)+": "+gr.outcome+" · zona "+escHtml(grZoneLabel(e)):"";})()}${score}</span></div>`;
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
      return `<tr><td>${sy}</td><td>${shots.length}</td><td>${g}</td><td>${xg.toFixed(2).replace(".",",")}</td>` +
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
ctx.liveView="recolha";
function setLiveView(view,scroll){
  if(!["recolha","geral","individual","timeline"].includes(view))view="recolha";
  ctx.liveView=view;
  document.querySelectorAll("[data-live-panel]").forEach(el=>{el.hidden=el.dataset.livePanel!==view;});
  document.querySelectorAll("#liveViewNav [data-live-view]").forEach(b=>{
    const active=b.dataset.liveView===view;
    b.classList.toggle("sel",active);b.setAttribute("aria-pressed",active?"true":"false");
  });
  if(view!=="timeline"&&ctx._liveReplayTimer){clearInterval(ctx._liveReplayTimer);ctx._liveReplayTimer=null;}
  if(scroll)window.scrollTo({top:0,behavior:"smooth"});
}
function renderLiveReplay(){
  const el=$("liveReplay");if(!el)return;
  const evs=[...ctx.game.events].sort((a,b)=>{
    const at=a.t!=null,bt=b.t!=null;
    if(at!==bt)return at?-1:1;
    return at?(a.t-b.t):0;
  });
  if(!evs.length){el.innerHTML='<p class="hint">Sem eventos para replay ainda.</p>';return;}
  ctx.liveReplayIndex=Math.max(0,Math.min(evs.length-1,ctx.liveReplayIndex||0));
  let gl=0,ga=0,xgl=0,xga=0,current=null;
  evs.forEach((e,i)=>{
    if(e.resultado==="Golo"){if(e.equipa==="MinhaEquipa")gl++;else ga++;}
    const xg=xgOf(e);if(xg!=null){if(e.equipa==="MinhaEquipa")xgl+=xg;else xga+=xg;}
    if(i===ctx.liveReplayIndex)current={e,gl,ga,xgl,xga};
  });
  const e=current.e,gr=grForShot(e),xg=xgOf(e);
  el.innerHTML=`<div class="row">
    <button type="button" id="liveReplayPrev" style="flex:1">← Evento</button>
    <button type="button" id="liveReplayPlay" class="primary" style="flex:1">${ctx._liveReplayTimer?"⏸ Pausa":"▶ Play"}</button>
    <button type="button" id="liveReplayNext" style="flex:1">Evento →</button></div>
    <input id="liveReplayRange" type="range" min="0" max="${evs.length-1}" value="${ctx.liveReplayIndex}" style="width:100%;margin:12px 0" aria-label="Evento do replay">
    <p><b>${ctx.liveReplayIndex+1}/${evs.length}</b> · ${e.t==null?"tempo desconhecido":fmtClock(e.t)} · ${escHtml(e.equipa==="MinhaEquipa"?homeLabel():oppLabel())} · ${e.numero??""} ${escHtml(e.jogadora??"")} · <b>${escHtml(e.resultado)}</b>${e.tipo?" · "+escHtml(e.tipo)+(e.zona?" "+escHtml(e.zona):""):""}${xg!=null?" · xG "+fmt2(xg):""}</p>
    ${gr?`<p><b>GR adversária ${escHtml(gr.label)}:</b> ${gr.outcome} · zona ${escHtml(grZoneLabel(e))}</p>`:""}
    <p class="hint">Marcador ${current.gl}–${current.ga} · xG total ${fmt2(current.xgl)}–${fmt2(current.xga)}</p>`;
  $("liveReplayPrev").onclick=()=>{ctx.liveReplayIndex=Math.max(0,ctx.liveReplayIndex-1);renderLiveReplay();};
  $("liveReplayNext").onclick=()=>{ctx.liveReplayIndex=Math.min(evs.length-1,ctx.liveReplayIndex+1);renderLiveReplay();};
  $("liveReplayRange").oninput=ev=>{ctx.liveReplayIndex=Number(ev.target.value)||0;renderLiveReplay();};
  $("liveReplayPlay").onclick=()=>{
    if(ctx._liveReplayTimer){clearInterval(ctx._liveReplayTimer);ctx._liveReplayTimer=null;renderLiveReplay();return;}
    if(ctx.liveReplayIndex>=evs.length-1)ctx.liveReplayIndex=0;
    ctx._liveReplayTimer=setInterval(()=>{
      if(ctx.liveView!=="timeline"||ctx.liveReplayIndex>=evs.length-1){
        clearInterval(ctx._liveReplayTimer);ctx._liveReplayTimer=null;renderLiveReplay();return;
      }
      ctx.liveReplayIndex++;renderLiveReplay();
    },900);
    renderLiveReplay();
  };
}
document.querySelectorAll("[data-live-view]").forEach(b=>b.onclick=()=>setLiveView(b.dataset.liveView,true));
function render(){
  if(ctx._liveViewGameId!==ctx.game.id){ctx._liveViewGameId=ctx.game.id;ctx.liveView="recolha";ctx.liveReplayIndex=0;}
  setLiveView(ctx.liveView||"recolha");
  renderTabs(); renderGames(); renderTestRepair(); renderClockPartButtons(); renderWizardButton(); renderAlerts(); renderIntervalo(); renderDefSystems(); renderTimers(); renderPlayers(); renderSystems(); renderResults(); renderCourt();
  renderSummary(); renderEfficacy(); renderBlocks(); renderScorers(); renderIndex(); renderIndividual(); renderEvents(); renderTimeline(); renderLiveReplay();
  $("flowHint").textContent = "Evento sem remate grava logo. Remate: escolhe o resultado e toca no mapa."; }

function testePrecisaReparacao(g){
  if(!g||!g.teste||g.finished)return false;
  const generic=v=>["","MinhaEquipa","A minha equipa","Equipa Teste","Adversário"].includes(String(v||"").trim());
  return generic(g.teamName)||generic(g.oppName)||
    !(g.rosters&&g.rosters.MinhaEquipa&&g.rosters.MinhaEquipa.length)||
    !(g.rosters&&g.rosters["Adversário"]&&g.rosters["Adversário"].length);
}
function proximoJogoFimSemana(){
  const priority=ctx.HandballPriority;
  if(!priority||!ctx.store.fap)return null;
  const candidates=[ctx.store.minhaEquipa,...ctx.store.games.filter(g=>g.finished&&!g.teste).map(g=>g.teamName)].filter(Boolean);
  let jogos=priority.weekendFixtures(ctx.store.fap,candidates,new Date()).jogos.filter(j=>!j.realizado);
  if(!jogos.length)jogos=priority.weekendFixtures(ctx.store.fap,null,new Date()).jogos.filter(j=>!j.realizado);
  return jogos.find(j=>normalizeEscalao(j.escalao,j.escalaoKey)==="Sénior Feminino")||jogos[0]||null;
}
function renderTestRepair(){
  const el=$("testRepair");if(!el)return;
  const g=ctx.game;
  if(!testePrecisaReparacao(g)){el.innerHTML="";return;}
  const old={
    season:$("repairSeason")?.value,escalao:$("repairEscalao")?.value,
    home:$("repairHome")?.value,away:$("repairAway")?.value
  };
  const fixture=proximoJogoFimSemana();
  const fixtureEsc=fixture?normalizeEscalao(fixture.escalao,fixture.escalaoKey):normalizeEscalao(g.escalao);
  const season=old.season||(fixture?seasonOf(fixture.data):g.season||seasonOf(g.date));
  const escalao=normalizeEscalao(old.escalao||fixtureEsc||g.escalao);
  let defHome=g.teamName,defAway=g.oppName;
  if(fixture&&escalao===fixtureEsc){
    const mineAway=HandballIdentity.sameTeamIdentity(ctx.store.minhaEquipa,fixture.fora);
    defHome=mineAway?fixture.fora:fixture.casa;
    defAway=mineAway?fixture.casa:fixture.fora;
  }
  const home=old.home||defHome,away=old.away||defAway;
  const catalog=tryCallModule("teamCatalog",[])||[];
  const names=[...new Set(catalog.filter(t=>normalizeEscalao(t.escalao)===escalao&&(!t.season||t.season===season))
    .map(t=>t.name).concat([home,away,fixture&&fixture.casa,fixture&&fixture.fora].filter(Boolean)))].sort();
  const rh=tryCallModule("rosterForTeam",[],home,season,escalao)||[];
  const ra=tryCallModule("rosterForTeam",[],away,season,escalao)||[];
  const opts=sel=>names.map(n=>`<option value="${escHtml(n)}" ${n===sel?"selected":""}>${escHtml(n)}</option>`).join("");
  const escOpts=["Sénior Feminino","Sub18 Feminino","Sub16 Feminino","Sénior Masculino","Sub18 Masculino","Sub16 Masculino"]
    .map(x=>`<option ${x===escalao?"selected":""}>${x}</option>`).join("");
  el.innerHTML=`<section style="border:2px solid #b45309;border-radius:14px;padding:14px;margin:12px 0">
    <h3 style="margin:0 0 6px">TESTE sem plantéis — carregar equipas reais</h3>
    <p class="hint">Este TESTE nasceu genérico. Escolhe as equipas reais e carrega os plantéis únicos app + FAP neste mesmo jogo. <b>Os ${g.events.length} evento(s), relógio e marcador não são apagados.</b></p>
    <div class="filters">
      <input id="repairSeason" value="${escHtml(season)}" aria-label="Época">
      <select id="repairEscalao" aria-label="Escalão">${escOpts}</select>
    </div>
    <div class="filters" style="margin-top:8px">
      <select id="repairHome" aria-label="A minha equipa">${opts(home)}</select>
      <select id="repairAway" aria-label="Adversário">${opts(away)}</select>
    </div>
    <p class="hint"><b>${escHtml(home)}:</b> ${rh.length} jogadora(s) na base · <b>${escHtml(away)}:</b> ${ra.length} jogadora(s) na base.</p>
    <button id="repairTestBtn" class="primary" style="width:100%;padding:16px;font-weight:900">Carregar equipas e plantéis reais neste TESTE</button>
  </section>`;
  ["repairSeason","repairEscalao","repairHome","repairAway"].forEach(id=>{
    const input=$(id);if(input)input.onchange=()=>renderTestRepair();
  });
  $("repairTestBtn").onclick=async()=>{
    const btn=$("repairTestBtn");btn.disabled=true;btn.textContent="A carregar plantéis…";
    const selSeason=$("repairSeason").value.trim()||season;
    const selEsc=normalizeEscalao($("repairEscalao").value);
    const selHome=$("repairHome").value,selAway=$("repairAway").value;
    if(!fapCompletoDisponivel()&&(!rosterForTeam(selHome,selSeason,selEsc).length||
      !rosterForTeam(selAway,selSeason,selEsc).length))await garantirFapCompleto();
    const useFixture=fixture&&selEsc===fixtureEsc&&
      ((HandballIdentity.sameTeamIdentity(selHome,fixture.casa)&&HandballIdentity.sameTeamIdentity(selAway,fixture.fora))||
       (HandballIdentity.sameTeamIdentity(selHome,fixture.fora)&&HandballIdentity.sameTeamIdentity(selAway,fixture.casa)));
    const applied=aplicarEquipasAoJogo(g,{season:selSeason,escalao:selEsc,home:selHome,away:selAway,
      competition:useFixture?fixture.competicao:g.competition,
      jornada:useFixture?fixture.jornada:g.jornada,
      date:useFixture?fixture.data:g.date,
      fpaGame:useFixture?[fixture.jogoNum,fixture.id].filter(Boolean).join(" / "):g.fpaGame,
      fixtureHome:useFixture?fixture.casa:selHome,fixtureAway:useFixture?fixture.fora:selAway,
      fixtureHora:useFixture?fixture.hora:"",fixtureRecinto:useFixture?fixture.recinto:""});
    if(!applied){btn.disabled=false;btn.textContent="Carregar equipas e plantéis reais neste TESTE";
      return mostrarMensagem("Escolhe duas equipas reais diferentes para reparar este TESTE.");}
    if(!applied.rosterHome.length||!applied.rosterAway.length){
      save();render();
      return mostrarMensagem("Equipas assumidas, mas um plantel continua vazio na base. Sincroniza com a Drive e volta a carregar neste TESTE; os eventos ficaram guardados.");
    }
    save();render();
    mostrarMensagem("TESTE reparado: "+selHome+" ("+applied.rosterHome.length+" jogadoras) x "+selAway+
      " ("+applied.rosterAway.length+" jogadoras). Eventos preservados: "+g.events.length+".");
  };
}

function wizardHint(texto){
  $("wizardHint").innerHTML='<span class="warn">'+texto+'</span> '+
    '<button id="wizardCancel" style="padding:10px;font-weight:800">Cancelar 7m guiado</button>';
  $("wizardCancel").onclick=()=>{ cancelarWizard(); render(); };
}
function renderWizardButton(){
  const btn=$("seteGuiado"); if(!btn)return;
  const w=wizardValido();
  btn.textContent=!w?"7m + exclusão (guiado, 3 linhas)"
    :w.step===1?"Confirmar quem ganhou o 7m"
    :w.step===2?"Confirmar jogadora excluída"
    :"Cancelar 7m guiado (passo 3 de 3)";
}
function scheduleWizardExpiry(){
  clearTimeout(ctx._wizardTimer);
  const w=ctx.wizard; if(!w)return;
  ctx._wizardTimer=setTimeout(()=>{ if(wizardValido()===null) render(); },
    Math.max(0,Number(w.expiresAt)-Date.now())+50);
}
function novoWizard(step,team){
  const ttl=ctx.WIZARD_TTL_MS||120000;
  return {id:"wiz-"+Date.now().toString(36)+Math.random().toString(36).slice(2,7),
    step,team,gameId:ctx.game.id,part:ctx.game.part,expiresAt:Date.now()+ttl};
}
function wizardPlayerOk(equipaEsperada,quem){
  if(ctx.game.team!==equipaEsperada){
    mostrarMensagem("Equipa errada neste passo do 7m guiado: escolhe "+quem+" de "+
      (equipaEsperada==="MinhaEquipa"?homeLabel():oppLabel())+". Nada foi gravado."); return false;
  }
  if(!ctx.game.player){ mostrarMensagem("Escolhe primeiro a jogadora."); return false; }
  const plantel=ctx.game.rosters[equipaEsperada]||[];
  if(!plantel.some(pl=>String(pl[0])===String(ctx.game.player[0]) &&
      (!ctx.game.player[2]||!pl[2]||String(pl[2])===String(ctx.game.player[2])))){
    mostrarMensagem("A jogadora escolhida não está no plantel dessa equipa. Nada foi gravado."); return false;
  }
  return true;
}
$("seteGuiado").onclick = () => {
  const w=wizardValido();
  if(w&&(w.step===1||w.step===2)){ wizardAdvance(); return; }
  if(w&&w.step===3){ cancelarWizard(); render(); return; }
  if(ctx.game.finished){ mostrarMensagem("Jogo terminado: 7m guiado indisponível."); return; }
  if(ctx.game.focusPlayer){ mostrarMensagem("Modo uma jogadora activo: escolhe Sem jogadora focada ou desactiva o modo nas Definições antes do 7m guiado."); return; }
  ctx.wizard=novoWizard(1,ctx.game.team);
  scheduleWizardExpiry(); renderWizardButton();
  wizardHint("Passo 1 de 3: escolhe a jogadora que ganhou o 7m e toca outra vez no botão. Expira em 2 minutos sem confirmar.");
};
function wizardAdvance(){
  const w=wizardValido();
  if(!w){ render(); return false; }
  if(w.step===1){
    if(!wizardPlayerOk(w.team,"quem ganhou o 7m")) return false;
    ctx.pendingResult="7m";
    if(!addEvent(null,null,{situacao:"Igualdade",wizardToken:w.id,wizardStep:1})){
      ctx.pendingResult=null; wizardHint("Passo 1 de 3 por confirmar: registo não gravado. Confirma outra vez ou cancela."); return false;
    }
    ctx.wizard={...w,step:2,expiresAt:Date.now()+(ctx.WIZARD_TTL_MS||120000)};
    ctx.game.team=w.team==="MinhaEquipa"?"Adversário":"MinhaEquipa"; ctx.game.player=null;
    scheduleWizardExpiry(); save(); render();
    wizardHint("Passo 2 de 3: escolhe a jogadora excluída da outra equipa e confirma.");
  }else if(w.step===2){
    const outra=w.team==="MinhaEquipa"?"Adversário":"MinhaEquipa";
    if(!wizardPlayerOk(outra,"a jogadora excluída")) return false;
    ctx.pendingResult="Exclusão 2'";
    if(!addEvent(null,null,{situacao:"Igualdade",wizardToken:w.id,wizardStep:2})){
      ctx.pendingResult=null; wizardHint("Passo 2 de 3 por confirmar: registo não gravado. Confirma outra vez ou cancela."); return false;
    }
    ctx.wizard={...w,step:3,expiresAt:Date.now()+(ctx.WIZARD_TTL_MS||120000)};
    ctx.game.team=w.team; ctx.game.player=null;
    scheduleWizardExpiry(); save(); render();
    wizardHint("Passo 3 de 3: escolhe quem executa o 7m, depois Golo, Defesa ou Fora / Poste, e toca em 7m no mapa. Outro registo cancela a sequência.");
  }
  return true;
}
$("saveTargets").onclick=()=>{const targets={};
  document.querySelectorAll("[data-target]").forEach(inp=>{if(inp.value!=="")targets[inp.dataset.target]=Number(inp.value);});
  ctx.game.targets=targets;save();renderAlerts();mostrarMensagem("Alvos guardados neste jogo.");};
$("flipBtn").onclick = () => { ctx.game.courtFlip = !ctx.game.courtFlip; save(); renderCourt(); };
async function setWakeLock(on){
  try{ if(on && "wakeLock" in navigator) ctx.wakeLock = await navigator.wakeLock.request("screen");
       else if(ctx.wakeLock){ await ctx.wakeLock.release(); ctx.wakeLock=null; } }catch(e){}
}
function renderClockPartButtons(){
  const g=ctx.game; if(!g)return;
  // Tecto 30:00 tambem no estado guardado, sem mudar a ordem dos botoes.
  if(Number(g.clockElapsed)>1800)g.clockElapsed=1800;
  if(g.clockStart&&partSec()>=1800){
    g.clockElapsed=1800; g.clockStart=null; g.clockHeartbeatAt=null;
    setWakeLock(false); save();
  }
  const cap=partSec()>=1800;
  $("partLabel").textContent=g.finished?"Fim do jogo":(g.part===1?"1.ª parte":"2.ª parte");
  $("partBtn").textContent=g.part===1?"Fim da 1.ª parte":"Fim do jogo";
  $("partBtn").disabled=!!g.finished;
  $("clockBtn").disabled=!!g.finished||cap;
  $("clockBtn").textContent=g.finished?"Relógio parado"
    :cap?"30:00 — fim da parte"
    :g.clockStart?"Pausar"
     :(Number(g.clockElapsed)>0||g._clockStarted?"Retomar":(g.part===2?"Iniciar 2.ª parte":"Iniciar"));
}
function scheduleClockCap(){
  clearTimeout(ctx._clockCapTimer);
  if(!ctx.game.clockStart)return;
  const restaMs=Math.max(0,(1800-partSec())*1000);
  ctx._clockCapTimer=setTimeout(()=>{
    if(ctx.game.clockStart&&partSec()>=1800){
      ctx.game.clockElapsed=1800; ctx.game.clockStart=null; ctx.game.clockHeartbeatAt=null;
      setWakeLock(false); save(); render();
      mostrarMensagem("⏰ 30:00 — fim da "+ctx.game.part+".ª parte. Relógio parado no tecto; toca "+
        (ctx.game.part===1?"Fim da 1.ª parte.":"Fim do jogo."));
    }
  },restaMs+50);
}
$("clockBtn").onclick = () => {
  if(ctx.game.finished)return;
  if(ctx.game.clockStart){
    ctx.game.clockElapsed=partSec(); ctx.game.clockStart=null; ctx.game.clockHeartbeatAt=null;
    clearTimeout(ctx._clockCapTimer); setWakeLock(false);
  }else{
    if(partSec()>=1800){
      mostrarMensagem("30:00 — tecto da parte atingido. Toca "+(ctx.game.part===1?"Fim da 1.ª parte.":"Fim do jogo."));
      renderClockPartButtons(); return;
    }
    ctx.game._clockStarted=true; ctx.game.clockStart=Date.now(); ctx.game.clockHeartbeatAt=ctx.game.clockStart;
    ctx.game.clockRecoveredPaused=false; setWakeLock(true); scheduleClockCap();
  }
  save(); renderClockPartButtons();
};
$("partBtn").onclick = () => {
  if(ctx.game.finished)return;
  if(ctx.game.part===2){ $("endBtn").click(); return; }
  limparWizard("");
  ctx.pendingResult=null; ctx.pendingShot=null;
  if($("goalZonePicker"))$("goalZonePicker").innerHTML="";
  clearTimeout(ctx._clockCapTimer);
  ctx.game.part=2; ctx.game._clockStarted=false; ctx.game.clockElapsed=0; ctx.game.clockStart=null;
  ctx.game.clockHeartbeatAt=null; ctx.game.courtFlip=true; setWakeLock(false);
  save(); render();
};
$("endBtn").onclick = () => {
  const L=teamStats("MinhaEquipa"), A=teamStats("Adversário");
  if(!confirm(`Terminar o jogo?\n\n${homeLabel()} ${L.goals}–${A.goals} ${oppLabel()}\n${ctx.game.events.length} eventos registados.\n\nAs outras abas desbloqueiam e o jogo abre em Jogos.`)) return;
  limparWizard("");
  ctx.pendingResult=null; ctx.pendingShot=null;
  clearTimeout(ctx._clockCapTimer);
  ctx.game.clockElapsed=partSec(); ctx.game.clockStart=null; ctx.game.clockHeartbeatAt=null; ctx.game.finished=true;
  ctx.store.activeGameId=null; ctx.selectedGameId=ctx.game.id;
  setWakeLock(false); setLiveView("recolha"); setTab("jogos"); save(); render();
  mostrarMensagem(`Fim do jogo: ${homeLabel()} ${L.goals}–${A.goals} ${oppLabel()}.\n\nAbas desbloqueadas. Sincroniza com a Drive e não apagues o jogo até a sincronização estar confirmada.`);
};
$("undoBtn").onclick = () => { const ev=ctx.game.events.pop();
  if(ev && ev.id) ctx.game.deletedEventIds=[...new Set([...(ctx.game.deletedEventIds||[]),ev.id])]; save(); render(); };
$("lastUndo").onclick = () => { const ev=ctx.game.events.pop();
  if(ev && ev.id) ctx.game.deletedEventIds=[...new Set([...(ctx.game.deletedEventIds||[]),ev.id])]; $("lastEvent").style.display="none"; save(); render(); };
$("gameSel").onchange = e => { if(isLiveLocked()){renderGames();return;} limparWizard(""); ctx.pendingResult=null; ctx.pendingShot=null; ctx.store.current = e.target.value;
  ctx.game = ctx.store.games.find(g=>g.id===ctx.store.current); ctx.pendingResult=null; save(); render(); };
$("minhaEquipaInput").value=ctx.store.minhaEquipa||"";
$("minhaEquipaBtn").onclick=()=>{ctx.store.minhaEquipa=$("minhaEquipaInput").value.trim()||"";save();mostrarMensagem("A minha equipa: "+ctx.store.minhaEquipa+". Jogos novos nascem com esta equipa; dados antigos intactos.");render();};
$("testGameBtn").onclick=async()=>{
  const fixture=proximoJogoFimSemana();
  if(fixture){
    const mineAway=HandballIdentity.sameTeamIdentity(ctx.store.minhaEquipa,fixture.fora);
    const home=mineAway?fixture.fora:fixture.casa,away=mineAway?fixture.casa:fixture.fora;
    if(!fapCompletoDisponivel()&&(!rosterForTeam(home,seasonOf(fixture.data),normalizeEscalao(fixture.escalao,fixture.escalaoKey)).length||
      !rosterForTeam(away,seasonOf(fixture.data),normalizeEscalao(fixture.escalao,fixture.escalaoKey)).length))
      await garantirFapCompleto();
    const created=criarJogoComEquipas({season:seasonOf(fixture.data),
      escalao:normalizeEscalao(fixture.escalao,fixture.escalaoKey),home,away,
      competition:fixture.competicao||"Campeonato",jornada:fixture.jornada||"",date:fixture.data,
      fpaGame:[fixture.jogoNum,fixture.id].filter(Boolean).join(" / "),
      fixtureHome:fixture.casa,fixtureAway:fixture.fora,fixtureHora:fixture.hora||"",
      fixtureRecinto:fixture.recinto||""},true);
    if(created)return mostrarMensagem("TESTE criado com "+home+" ("+created.rosterHome.length+
      " jogadoras) x "+away+" ("+created.rosterAway.length+" jogadoras). Não conta para estatísticas.");
  }
  const formHome=$("createHome")?.value.trim(),formAway=$("createAway")?.value.trim();
  if(formHome&&formAway&&!HandballIdentity.sameTeamIdentity(formHome,formAway)){
    const created=criarJogoComEquipas({season:$("createSeason")?.value||seasonOf(new Date().toISOString().slice(0,10)),
      escalao:normalizeEscalao($("createEscalao")?.value||"Sénior Feminino"),home:formHome,away:formAway,
      competition:$("createCompetition")?.value||"Campeonato",jornada:$("createJornada")?.value||"",
      date:$("createDate")?.value||new Date().toISOString().slice(0,10),fpaGame:$("createFpa")?.value||""},true);
    if(created)return mostrarMensagem("TESTE criado com as equipas do formulário e plantéis da base. Não conta para estatísticas.");
  }
  const g=newGame("TESTE "+new Date().toISOString().slice(0,16).replace("T"," "));
  g.teste=true;g.oppName="Equipa Teste";g.jornada="TESTE";
  ctx.store.games.push(g);ctx.game=g;ctx.store.current=g.id;ctx.store.activeGameId=g.id;
  save();setTab("live");render();
  mostrarMensagem("Jogo TESTE genérico criado porque ainda não há jogo do fim de semana nem equipas no formulário. Usa o painel de reparação no Ao vivo para carregar equipas reais sem apagar eventos.");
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
export const api = registerModule("06b-live-leitura.mjs", { renderSummary, efficacyRows, renderEfficacy, renderBlocks, renderScorers, grIndividual, renderGrGeneral, grForShot, grAggregate, setLiveView, renderLiveReplay, renderIndex, playerStats, renderIndividual, renderEvents, openEventEditor, renderTimeline, renderAlerts, renderTargets, renderDefSystems, renderIntervalo, render, renderTestRepair, testePrecisaReparacao, proximoJogoFimSemana, wizardAdvance, setWakeLock, renderClockPartButtons, renderWizardButton });
export { renderSummary, efficacyRows, renderEfficacy, renderBlocks, renderScorers, grIndividual, renderGrGeneral, grForShot, grAggregate, setLiveView, renderLiveReplay, renderIndex, playerStats, renderIndividual, renderEvents, openEventEditor, renderTimeline, renderAlerts, renderTargets, renderDefSystems, renderIntervalo, render, renderTestRepair, testePrecisaReparacao, proximoJogoFimSemana, wizardAdvance, setWakeLock, renderClockPartButtons, renderWizardButton };
