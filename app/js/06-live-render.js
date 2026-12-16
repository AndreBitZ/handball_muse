// handball_muse modulo 06-live-render.js - Desenho do Ao vivo: jogadoras, mapa, confronto, timeline e alertas.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
"use strict";
function renderPlayers(){
  $("teamLus").textContent=(game.homeName&&game.homeName!=="MinhaEquipa")?game.homeName:(game.teamName||store.minhaEquipa||"A minha equipa");
  $("teamAdv").textContent=game.oppName||"Adversário";
  autoSituacao();
  $("teamLus").className = "teamBtn" + (game.team==="MinhaEquipa"?" sel-lus":"");
  $("teamAdv").className = "teamBtn" + (game.team==="Adversário"?" sel-adv":"");
  $("teamAdv").textContent = oppLabel();
  $("teamLus").textContent = homeLabel();
  $("grHomeLabel").textContent = "GR "+homeLabel()+" em campo:";
  $("players").innerHTML = game.rosters[game.team].map(p =>
    `<button class="player ${game.player&&game.player[0]===p[0]?"sel":""}" data-n="${p[0]}">${fotoHtml(p[2],p[1])}<b>${p[0]}</b><span>${nomeCurto(p[1])}</span></button>`).join("");
  document.querySelectorAll(".player").forEach(b => b.onclick = () => {
    game.player = game.rosters[game.team].find(p => p[0]==b.dataset.n); save(); renderPlayers(); });
  $("situacao").innerHTML = SITUACOES.map(s =>
    `<button class="sit ${game.situacao===s?"sel":""}" data-s="${s}">${s}</button>`).join("");
  document.querySelectorAll(".sit").forEach(b => b.onclick = () => {
    game.situacao=b.dataset.s; game.situacaoManual=true; save(); renderPlayers(); });
  $("grBtn").textContent = game.gr || "— escolher —";
  $("grAdvBtn").textContent = game.grAdv || "— escolher —";
  if(!game.onCourt)game.onCourt=[]; if(!game.minutesByCipa)game.minutesByCipa={};
  $("onCourt").innerHTML=game.rosters.MinhaEquipa.map(pl=>{
    const key=pl[2]||pl[1];const on=game.onCourt.includes(key);
    const mins=Math.floor((game.minutesByCipa[key]||0)/60);
    return `<button class="player ${on?"sel":""}" data-court="${key}"><b>${pl[0]}</b><span>${nomeCurto(pl[1])}</span><small>${on?"EM CAMPO":"banco"} · ${mins}'</small></button>`;}).join("");
  document.querySelectorAll("[data-court]").forEach(b=>b.onclick=()=>{
    const key=b.dataset.court;
    game.onCourt=game.onCourt.includes(key)?game.onCourt.filter(x=>x!==key):[...game.onCourt,key];
    save();renderPlayers();});
  $("fastModeBtn").textContent="Modo registo rápido: "+(game.fastMode?"LIGADO (sem minutos/defesa individual)":"desligado");
  $("fastModeBtn").onclick=()=>{game.fastMode=!game.fastMode;save();renderPlayers();renderResults();};
  $("onCourt").style.display=game.fastMode?"none":"";
  $("minutesHint").textContent=game.onCourt.length+" em campo ("+homeLabel()+"). Minutos por atleta no perfil e no jogo.";
  $("selPlayer").textContent = game.player
    ? "· " + (game.team==="MinhaEquipa"?homeLabel():oppLabel()) + " nº" + game.player[0] + " " + nomeCurto(game.player[1])
    : "· escolhe a jogadora";
}
function renderSystems(){
  const row = (elId, label, current, set) => {
    $(elId).innerHTML = `<span class="hint" style="align-self:center;min-width:110px">${label}</span>` +
      SISTEMAS.map(sy=>`<button class="sit ${current===sy?"sel":""}" data-sy="${sy}">${sy}</button>`).join("");
    $(elId).querySelectorAll(".sit").forEach(b=>b.onclick=()=>{ set(b.dataset.sy); save(); renderSystems(); });
  };
  row("defLusRow","Defesa "+homeLabel(),game.defLus,v=>game.defLus=v);
  row("defAdvRow","Defesa "+oppLabel(),game.defAdv,v=>game.defAdv=v);
}
function renderResults(){
  const cls = r => r==="Golo" ? "golo" : SHOT_RESULTS.includes(r) ? "remate" :
    ["Perda Bola","Falha Técnica","Roubo Sofrido"].includes(r) ? "perda" :
    ["Exclusão 2'","Desqualificação","Time-out"].includes(r) ? "raro" : "";
  $("results").innerHTML = RESULTS.filter(r=>!(game.fastMode&&(r==="Bloco"||r==="Roubo Feito"))).map(r =>
    `<button class="res ${cls(r)} ${pendingResult===r?"sel":""}" data-r="${r}">${r}</button>`).join("");
  document.querySelectorAll("#results .res").forEach(b => b.onclick = () => {
    pendingResult = b.dataset.r;
    if(SHOT_RESULTS.includes(pendingResult)){ renderResults();
      $("flowHint").innerHTML = '<span class="warn">Agora toca no mapa onde foi o remate.</span>';
      $("courtCard").scrollIntoView({behavior:"smooth",block:"center"});
    } else addEvent(null,null);
  });
}
function renderCourt(){
  const flipZona = z => !game.courtFlip ? z : z==="Esq" ? "Dir" : z==="Dir" ? "Esq" : z;
  $("flipHint").textContent = game.courtFlip
    ? "Campo virado (2.ª parte): esquerda e direita do ecrã estão trocadas, o registo fica correcto."
    : "Campo na orientação da 1.ª parte. Ao intervalo vira sozinho.";
  $("court").innerHTML = `<rect x="255" y="372" width="90" height="8" fill="var(--adv)"></rect>` + ZONES.map(z => {
    const zona = flipZona(z[2]);
    const label = z[0].replace(/ (Esq|Centro|Dir)$/, " " + zona);
    return `<rect class="zone" x="${z[3]}" y="${z[4]}" width="${z[5]}" height="${z[6]}" rx="10" data-tipo="${z[1]}" data-zona="${zona}"></rect>
     <text class="zlabel" x="${z[3]+z[5]/2}" y="${z[4]+z[6]/2+5}">${label}</text>`; }).join("");
  document.querySelectorAll(".zone").forEach(r => r.onclick = () => {
    if(!pendingResult){ alert("Escolhe primeiro o resultado do remate."); return; }
    addEvent(r.dataset.tipo, r.dataset.zona); });
  $("specialShots").innerHTML = SPECIAL.map(s => `<button class="res" data-tipo="${s}">${s}</button>`).join("");
  document.querySelectorAll("#specialShots .res").forEach(b => b.onclick = () => {
    if(!pendingResult){ alert("Escolhe primeiro o resultado do remate."); return; }
    addEvent(b.dataset.tipo, null); });
}
function teamStats(team){
  const evs = game.events.filter(e => e.equipa===team);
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
  const paceCompleto = evs.filter(e =>
    !["Time-out","Exclusão 2'","Desqualificação"].includes(e.resultado)).length;
  return {goals, shots:shots.length, efic:shots.length?Math.round(100*goals/shots.length)+"%":"—",
          xg:+xg.toFixed(2), perdas, roubos, faltas, sete:seteTent+" / "+seteGolos,
          paceSimples, paceCompleto, paragens:paceCompleto-paceSimples};
}
function confrontoTable(rows, L, A){
  return `<table><tr><th></th><th>${homeLabel()}</th><th>${oppLabel()}</th><th>Diferença</th></tr>` +
    rows.map(([label,k]) => {
      const d = (typeof L[k]==="number" && typeof A[k]==="number") ? +(L[k]-A[k]).toFixed(2) : "—";
      return `<tr><td>${label}</td><td>${L[k]}</td><td>${A[k]}</td><td>${d}</td></tr>`; }).join("") + "</table>";
}
function renderSummary(){
  const L = teamStats("MinhaEquipa"), A = teamStats("Adversário");
  $("scoreLus").textContent = L.goals; $("scoreAdv").textContent = A.goals;
  $("xgChip").textContent = `xG ${L.xg} – ${A.xg} (${L.xg-A.xg>=0?"+":""}${(L.xg-A.xg).toFixed(2)})`;
  $("summary").innerHTML = !game.events.length ? '<p class="hint">Sem dados ainda. Regista o primeiro evento.</p>' : confrontoTable(
    [["Golos","goals"],["Remates","shots"],["Eficácia","efic"],["xG total","xg"],
     ["Perdas (PB+FT)","perdas"],["Roubos sofridos","roubos"],["Faltas sofridas","faltas"],
     ["7m (tent. / golos)","sete"],["PACE simples","paceSimples"],["PACE completo","paceCompleto"],
     ["Faltas e paragens","paragens"]], L, A);
}
function efficacyRows(keyFn, labels){
  const cell = (team,label) => {
    const shots = game.events.filter(e=>e.equipa===team && SHOT_RESULTS.includes(e.resultado) && keyFn(e)===label);
    const g = shots.filter(e=>e.resultado==="Golo").length;
    return shots.length ? `${g}/${shots.length} · ${Math.round(100*g/shots.length)}%` : "—";
  };
  return labels.map(l=>`<tr><td>${l}</td><td>${cell("MinhaEquipa",l)}</td><td>${cell("Adversário",l)}</td></tr>`).join("");
}
function renderEfficacy(){
  const head = `<table><tr><th></th><th>${homeLabel()}</th><th>${oppLabel()}</th></tr>`;
  $("efficacy").innerHTML =
    head + efficacyRows(e=>e.tipo, ["Penetração","Ponta","Pivot","6m","9m","7m","CA 1ª","CA 2ª","CA 3ª","BA"]) + "</table>" +
    head + efficacyRows(e=>e.zona, ["Esq","Centro","Dir"]) + "</table>" +
    head + efficacyRows(e=>e.situacao, SITUACOES) + "</table>";
}
function renderBlocks(){
  const blocks = {};
  game.events.forEach(e => {
    const b = Math.floor(e.t/300)*5;
    blocks[b] = blocks[b] || {gL:0,gA:0,pL:0,pA:0};
    const pace = SHOT_RESULTS.includes(e.resultado) ||
      ["Perda Bola","Falha Técnica","Roubo Sofrido"].includes(e.resultado);
    if(e.resultado==="Golo") blocks[b][e.equipa==="MinhaEquipa"?"gL":"gA"]++;
    if(pace) blocks[b][e.equipa==="MinhaEquipa"?"pL":"pA"]++;
  });
  const keys = Object.keys(blocks).map(Number).sort((a,b)=>a-b);
  $("blocks").innerHTML = keys.length ?
    `<table><tr><th>Bloco</th><th>Golos Lus.</th><th>Golos ${oppLabel()}</th><th>PACE Lus.</th><th>PACE ${oppLabel()}</th></tr>` +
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
    game.events.filter(e=>e.equipa===team && e.resultado==="Golo" && e.jogadora)
      .forEach(e => m[e.numero+" "+e.jogadora] = (m[e.numero+" "+e.jogadora]||0)+1);
    return Object.entries(m).sort((a,b)=>b[1]-a[1]).map(([n,g])=>`${n}: ${g}`).join(" · ") || "—";
  };
  const disc = team => {
    const evs = game.events.filter(e=>e.equipa===team);
    const excl = evs.filter(e=>["Exclusão 2'","Desqualificação"].includes(e.resultado)).length;
    const seteConc = game.events.filter(e=>e.equipa!==team && e.resultado==="7m").length;
    const faltasComet = game.events.filter(e=>e.equipa!==team && e.resultado==="Falta Sofrida").length;
    return {excl, seteConc, faltasComet};
  };
  const grStats = team => { // remates enquadrados sofridos por esta equipa
    const faced = game.events.filter(e=>e.equipa!==team && ["Golo","Defesa"].includes(e.resultado));
    const saves = faced.filter(e=>e.resultado==="Defesa").length;
    const conceded = faced.filter(e=>e.resultado==="Golo").length;
    const xgFaced = faced.reduce((a,e)=>a+(xgOf(e)||0),0);
    return {defesas:saves, sofridos:faced.length,
      efic:faced.length?Math.round(100*saves/faced.length)+"%":"—",
      pontosGR:faced.length?+(100+10*(xgFaced-conceded)).toFixed(1):"—"};
  };
  const dL=disc("MinhaEquipa"), dA=disc("Adversário"), gL=grStats("MinhaEquipa"), gA=grStats("Adversário");
  $("scorers").innerHTML =
    `<p><b>Marcadoras ${homeLabel()}:</b> ${scorers("MinhaEquipa")}<br><b>Marcadoras ${oppLabel()}:</b> ${scorers("Adversário")}</p>` +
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
    const names = [...new Set(game.events.map(e=>e[field]).filter(Boolean))];
    names.forEach(n => add((team==="MinhaEquipa"?homeLabel()+" · ":"")+n,
      game.events.filter(e=>e.equipa!==team && e[field]===n && ["Golo","Defesa"].includes(e.resultado))));
  };
  facedBy("MinhaEquipa","gr"); facedBy("Adversário","grAdv");
  if(!rows.length) return "";
  return `<p style="margin:10px 0 4px"><b>Guarda-redes, individual</b></p>`+
    `<table><tr><th>GR</th><th>Defesas</th><th>Sofridos</th><th>Eficácia</th><th>Pontos GR</th></tr>${rows.join("")}</table>`;
}
function renderIndex(){
  const idx = {};
  game.events.forEach(ev => {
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
let indSel = null;
function playerStats(){
  const m = {};
  game.events.forEach(ev => {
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
    rows.map(([k,v])=>`<tr data-ind="${k}" style="cursor:pointer${indSel===k?";font-weight:700":""}">`+
      `<td>${v.equipa==="MinhaEquipa"?homeLabel():oppLabel()} · ${v.nome}</td><td>${v.golos}</td><td>${v.remates}</td>`+
      `<td>${v.remates?Math.round(100*v.golos/v.remates)+"%":"—"}</td><td>${v.xg.toFixed(2)}</td>`+
      `<td>${v.perdas}</td><td>${v.faltas}</td><td>${v.sete}</td><td>${v.exclN}</td>`+
      `<td>${v.pts.toFixed(1)}</td><td>${v.eventos?((v.pts-100)/v.eventos*10).toFixed(1):"—"}</td></tr>`).join("") +
    "</table>";
  document.querySelectorAll("[data-ind]").forEach(r => r.onclick = () => {
    indSel = indSel===r.dataset.ind ? null : r.dataset.ind; renderIndividual(); });
  if(indSel && m[indSel]){
    const v = m[indSel];
    const tab = (title,obj) => `<p style="margin:8px 0 2px"><b>${title}</b></p><table>`+
      Object.entries(obj).map(([k,[g,t]])=>`<tr><td>${k}</td><td>${g}/${t}</td><td>${t?Math.round(100*g/t)+"%":"—"}</td></tr>`).join("")+"</table>";
    $("individualDetail").innerHTML =
      `<p style="margin:12px 0 2px"><b>Ficha: ${v.equipa==="MinhaEquipa"?homeLabel():oppLabel()} · ${v.nome}</b> — `+
      `${v.golos} golos em ${v.remates} remates, xG ${v.xg.toFixed(2)}, ${v.perdas} perdas, `+
      `${v.faltas} faltas sofridas, ${v.sete} 7m ganhos, ${v.exclN} exclusões, ${v.pts.toFixed(1)} pontos.</p>`+
      tab("Por tipo de remate",v.tipos)+tab("Por zona",v.zonas)+tab("Por situação numérica",v.sits);
  } else $("individualDetail").innerHTML = "";
}
function renderEvents(){
  const broken = game.events.map((e,i)=>({e,i})).filter(({e})=>!RESULTS.includes(e.resultado));
  const fixHtml = broken.length ?
    `<p class="warn">${broken.length} evento(s) sem resultado por causa do erro dos CA/7m. Corrige cada um, ou todos de uma vez:</p>` +
    `<p><button class="primary" id="fixAllGoals" style="width:100%;padding:14px">Corrigir todos os undefined como Golo CA 1ª</button></p>` +
    broken.map(({e,i}) =>
      `<div class="ev"><span>${fmtClock(e.t)} · ${e.equipa==="MinhaEquipa"?homeLabel():oppLabel()} · ${e.numero??""} ${e.jogadora??""}</span></div>` +
      `<div class="row" style="flex-wrap:wrap;margin:4px 0 10px">` +
      ["Golo CA 1ª","Golo CA 2ª","Golo CA 3ª","Golo 7m","Golo BA","Defesa CA","Fora CA"].map(opt =>
        `<button class="chip" data-fix="${i}" data-opt="${opt}">${opt}</button>`).join("") + `</div>`).join("")
    : "";
  $("events").innerHTML = fixHtml + [...game.events].map((e,i) => ({e,i})).reverse().map(({e,i}) =>
    `<div class="ev"><span>${fmtClock(e.t)} · ${e.equipa==="MinhaEquipa"?homeLabel():oppLabel()} · ${e.numero??""} ${e.jogadora??""} · <b>${e.resultado}</b>` +
    `${e.tipo?" · "+e.tipo+(e.zona?" "+e.zona:""):""} · ${e.situacao}</span>` +
    (e.resultado==="Golo" ?
      ["CA 1ª","CA 2ª","CA 3ª","7m","BA"].filter(t=>t!==e.tipo).map(t =>
        `<button class="chip" data-edittipo="${i}" data-t="${t}">é ${t}</button>`).join("") : "") +
    `<button class="del" data-i="${i}">✕</button></div>`).join("");
  const fixAll = $("fixAllGoals");
  if(fixAll) fixAll.onclick = () => {
    game.events.forEach(ev => { if(!RESULTS.includes(ev.resultado)){
      ev.resultado="Golo"; ev.tipo="CA 1ª"; ev.zona=null; } });
    save(); render(); };
  document.querySelectorAll("[data-fix]").forEach(b => b.onclick = () => {
    const ev = game.events[+b.dataset.fix], opt = b.dataset.opt;
    if(opt.startsWith("Golo ")){ ev.resultado="Golo"; ev.tipo=opt.slice(5); }
    else if(opt==="Defesa CA"){ ev.resultado="Defesa"; ev.tipo="CA 1ª"; }
    else { ev.resultado="Fora / Poste"; ev.tipo="CA 1ª"; }
    if(ev.tipo==="7m") ev.situacao="Superioridade";
    save(); render(); });
  document.querySelectorAll("[data-edittipo]").forEach(b => b.onclick = () => {
    const ev = game.events[+b.dataset.edittipo];
    ev.tipo = b.dataset.t; ev.zona = null;
    if(ev.tipo==="7m") ev.situacao="Superioridade";
    save(); render(); });
  document.querySelectorAll(".del").forEach(b => b.onclick = () => {
    if(confirm("Apagar este evento?")){ const ev=game.events.splice(+b.dataset.i,1)[0];
      if(ev && ev.id) game.deletedEventIds=[...new Set([...(game.deletedEventIds||[]),ev.id])];
      save(); render(); } });
}
let tlFilter = "Todos";
function renderTimeline(){
  const filters = ["Todos","Golos","Exclusões","Time-outs"];
  $("tlFilters").innerHTML = filters.map(f =>
    `<button class="chip ${tlFilter===f?"sel":""}" data-tl="${f}">${f}</button>`).join("");
  document.querySelectorAll("[data-tl]").forEach(b => b.onclick = () => { tlFilter=b.dataset.tl; renderTimeline(); });
  let gl=0, ga=0, lastBlock=-1, html="";
  const evs=[...game.events].sort((a,b)=>a.t-b.t);
  for(const e of evs){
    if(e.resultado==="Golo"){ if(e.equipa==="MinhaEquipa") gl++; else ga++; }
    const show = tlFilter==="Todos" ||
      (tlFilter==="Golos" && e.resultado==="Golo") ||
      (tlFilter==="Exclusões" && ["Exclusão 2'","Desqualificação"].includes(e.resultado)) ||
      (tlFilter==="Time-outs" && e.resultado==="Time-out");
    if(!show) continue;
    const block=Math.floor(e.t/300);
    if(block!==lastBlock){ lastBlock=block;
      html+=`<p class="hint" style="margin:10px 0 4px"><b>${block*5}–${block*5+5} min</b></p>`; }
    const cor = e.equipa==="MinhaEquipa" ? "var(--lus)" : "var(--adv)";
    const score = e.resultado==="Golo" ? ` <b>${gl}–${ga}</b>` : "";
    const xg = xgOf(e);
    html+=`<div class="ev"><span><span style="color:${cor}">●</span> ${fmtClock(e.t)} · `+
      `${e.equipa==="MinhaEquipa"?homeLabel():oppLabel()} · ${e.numero??""} ${e.jogadora??""} · <b>${e.resultado}</b>`+
      `${e.tipo?" · "+e.tipo+(e.zona?" "+e.zona:""):""}${xg!==null?" · xG "+xg.toFixed(2):""}${score}</span></div>`;
  }
  $("timeline").innerHTML = html || '<p class="hint">Sem eventos ainda. A timeline constrói-se à medida que registas.</p>';
}
function renderAlerts(){
  const L=teamStats("MinhaEquipa"), A=teamStats("Adversário");
  const out=[];
  const xgDiff=+(L.xg-A.xg).toFixed(2);
  if(L.shots+A.shots>=20 && xgDiff<=-1.5)
    out.push(["red",`Diferença xG ${xgDiff}: problema estrutural, não é finalização. Muda o sistema.`]);
  const parteAtual = game.events.filter(e=>(e.parte||(e.t<1800?1:2))===game.part);
  const perdasParte = parteAtual.filter(e=>e.equipa==="MinhaEquipa" &&
    ["Perda Bola","Falha Técnica","Roubo Sofrido"].includes(e.resultado)).length;
  if(perdasParte>=10) out.push(["red",`${perdasParte} perdas sem remate nesta parte (limiar 10; média 7,5). Proteger a bola.`]);
  else if(perdasParte>=8) out.push(["amber",`${perdasParte} perdas sem remate nesta parte, a caminho do limiar de 10.`]);
  const exclL=game.events.filter(e=>e.equipa==="MinhaEquipa"&&["Exclusão 2'","Desqualificação"].includes(e.resultado)).length;
  if(exclL>=3) out.push(["red",`${exclL} exclusões: a disciplina está a custar o jogo.`]);
  else if(exclL===2) out.push(["amber","2 exclusões: a próxima jogadora excluída fica perto da desqualificação."]);
  const scorers={}; game.events.filter(e=>e.equipa==="Adversário"&&e.resultado==="Golo"&&e.jogadora)
    .forEach(e=>scorers[e.jogadora]=(scorers[e.jogadora]||0)+1);
  const trio=Object.values(scorers).sort((a,b)=>b-a).slice(0,3).reduce((a,b)=>a+b,0);
  if(A.goals>=8 && trio/A.goals>=0.6)
    out.push(["red",`Trio adversário com ${Math.round(100*trio/A.goals)}% dos golos: ajustar marcações nas referências.`]);
  const faced=game.events.filter(e=>e.equipa==="Adversário"&&["Golo","Defesa"].includes(e.resultado));
  if(faced.length>=10){
    const xgFaced=faced.reduce((a,e)=>a+(xgOf(e)||0),0);
    const pontosGR=+(100+10*(xgFaced-A.goals)).toFixed(1);
    if(pontosGR<92) out.push(["amber",`Pontos GR ${pontosGR}: quase 1 golo sofrido acima do xG.`]);
  }
  const seteConc=game.events.filter(e=>e.equipa==="Adversário"&&e.resultado==="7m").length;
  if(seteConc>=4) out.push(["amber",`${seteConc} 7m concedidos: defender sem oferecer 7m.`]);
  $("alerts").innerHTML = out.length
    ? out.map(([cls,txt])=>`<p class="alert ${cls}">${txt}</p>`).join("")
    : '<p class="hint">Nenhum limiar cruzado.</p>';
}
function renderDefSystems(){
  const table = (titulo, equipaQueRemata) => {
    const systems = [...new Set(game.events.filter(e=>e.sistemaDefensivo).map(e=>e.sistemaDefensivo))];
    if(!systems.length) return "";
    const rows = systems.map(sy=>{
      const shots=game.events.filter(e=>e.equipa===equipaQueRemata && e.sistemaDefensivo===sy &&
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
  const exclL=game.events.filter(e=>e.equipa==="MinhaEquipa"&&["Exclusão 2'","Desqualificação"].includes(e.resultado)).length;
  const scorers={}; game.events.filter(e=>e.equipa==="Adversário"&&e.resultado==="Golo"&&e.jogadora)
    .forEach(e=>scorers[e.jogadora]=(scorers[e.jogadora]||0)+1);
  const trio=Object.values(scorers).sort((a,b)=>b-a).slice(0,3).reduce((a,b)=>a+b,0);
  const trioPct=A.goals?Math.round(100*trio/A.goals):0;
  const faced=game.events.filter(e=>e.equipa==="Adversário"&&["Golo","Defesa"].includes(e.resultado));
  const xgFaced=faced.reduce((a,e)=>a+(xgOf(e)||0),0);
  const pontosGR=faced.length?+(100+10*(xgFaced-A.goals)).toFixed(1):null;
  const linha=(ok,txt)=>`<p>${ok?"🟢":"🔴"} ${txt}</p>`;
  $("intervalo").innerHTML =
    linha(xgDiff>=0, `Diferença xG <b>${xgDiff>=0?"+":""}${xgDiff}</b> — ${xgDiff>=0?"estrutura a criar mais que o adversário":"problema estrutural: muda o sistema"}`) +
    linha(scoreDiff>=xgDiff-2, `Resultado ${L.goals}–${A.goals} contra xG ${L.xg}–${A.xg} — ${scoreDiff<xgDiff-2?"finalização/GR adversária a custar: não desmontar o plano":"resultado alinhado com o criado"}`) +
    linha(L.perdas+L.roubos<10, `Perdas sem remate <b>${L.perdas+L.roubos}</b> — ${L.perdas+L.roubos>=10?"acima do limiar: proteger a bola":"dentro do normal"}`) +
    linha(exclL<3, `Exclusões <b>${exclL}</b> — ${exclL>=3?"disciplina a custar o jogo":"disciplina controlada"}`) +
    linha(trioPct<60, `Trio adversário <b>${trioPct}%</b> dos golos — ${trioPct>=60?"defesa a falhar nas referências: ajustar marcações":"golos adversários repartidos"}`) +
    (pontosGR===null?"":linha(pontosGR>=92, `Pontos GR <b>${pontosGR}</b> — ${pontosGR<92?"quase 1 golo sofrido acima do xG":"guarda-redes ao nível ou acima do esperado"}`));
}
function render(){ renderTabs(); renderGames(); renderAlerts(); renderIntervalo(); renderDefSystems(); renderTimers(); renderPlayers(); renderSystems(); renderResults(); renderCourt();
  renderSummary(); renderEfficacy(); renderBlocks(); renderScorers(); renderIndex(); renderIndividual(); renderEvents(); renderTimeline();
  $("flowHint").textContent = "Evento sem remate grava logo. Remate: escolhe o resultado e toca no mapa."; }

$("seteGuiado").onclick = () => {
  if(wizard && (wizard.step===1 || wizard.step===2)){ wizardAdvance(); return; }
  wizard = {step:1, team:game.team};
  $("wizardHint").innerHTML = '<span class="warn">Passo 1 de 3: escolhe a jogadora que ganhou o 7m e toca outra vez no botão.</span>';
  $("seteGuiado").textContent = "Confirmar quem ganhou o 7m"; };
function wizardAdvance(){
  if(!game.player){ alert("Escolhe primeiro a jogadora."); return true; }
  if(wizard.step===1){
    pendingResult="7m"; const t=game.team; addEvent(null,null);
    wizard={step:2, team:t};
    game.team = t==="MinhaEquipa" ? "Adversário" : "MinhaEquipa"; game.player=null; save(); render();
    $("wizardHint").innerHTML = '<span class="warn">Passo 2 de 3: escolhe a jogadora excluída e confirma.</span>';
    $("seteGuiado").textContent = "Confirmar jogadora excluída";
  } else if(wizard.step===2){
    pendingResult="Exclusão 2'"; addEvent(null,null);
    game.team = wizard.team; game.player=null; wizard={step:3, team:wizard.team}; save(); render();
    $("wizardHint").innerHTML = '<span class="warn">Passo 3 de 3: escolhe quem executa o 7m, depois Golo, Defesa ou Fora / Poste, e toca em 7m no mapa.</span>';
    $("seteGuiado").textContent = "7m + exclusão (guiado, 3 linhas)";
    wizard=null;
  }
  return true;
}
$("flipBtn").onclick = () => { game.courtFlip = !game.courtFlip; save(); renderCourt(); };
$("teamLus").onclick = () => { game.team="MinhaEquipa"; game.player=null; save(); renderPlayers(); };
$("teamAdv").onclick = () => { game.team="Adversário"; game.player=null; save(); renderPlayers(); };
$("grBtn").onclick = () => {
  const grid = $("grGrid");
  if(grid.style.display !== "none"){ grid.style.display = "none"; return; }
  grid.style.display = "grid";
  grid.innerHTML = game.rosters.MinhaEquipa.map(p =>
    `<button class="player ${game.gr===p[1]?"sel":""}" data-grhome="${p[0]}"><b>${p[0]}</b><span>${nomeCurto(p[1])}</span></button>`).join("");
  grid.querySelectorAll("[data-grhome]").forEach(b => b.onclick = () => {
    const p = game.rosters.MinhaEquipa.find(x => x[0]==b.dataset.grhome);
    game.gr = p[1]; grid.style.display = "none"; save(); renderPlayers(); }); };
$("grAdvBtn").onclick = () => {
  const grid = $("grAdvGrid");
  if(grid.style.display !== "none"){ grid.style.display = "none"; return; }
  grid.style.display = "grid";
  grid.innerHTML = game.rosters["Adversário"].map(p =>
    `<button class="player ${game.grAdv===p[0]+" "+p[1]?"sel":""}" data-gr="${p[0]}"><b>${p[0]}</b><span>${nomeCurto(p[1])}</span></button>`).join("");
  grid.querySelectorAll("[data-gr]").forEach(b => b.onclick = () => {
    const p = game.rosters["Adversário"].find(x => x[0]==b.dataset.gr);
    game.grAdv = p[0]+" "+p[1];
    grid.style.display = "none";
    save(); renderPlayers(); });
  grid.style.display = "grid"; };
async function setWakeLock(on){
  try{ if(on && "wakeLock" in navigator) wakeLock = await navigator.wakeLock.request("screen");
       else if(wakeLock){ await wakeLock.release(); wakeLock=null; } }catch(e){}
}
$("clockBtn").onclick = () => {
  if(game.clockStart){ game.clockElapsed = partSec(); game.clockStart=null;
    $("clockBtn").textContent="Retomar"; setWakeLock(false); }
  else { game.clockStart = Date.now(); $("clockBtn").textContent="Pausar"; setWakeLock(true); }
  save(); };
$("partBtn").onclick = () => {
  if(game.part===1){ game.part=2; game.clockElapsed=0; game.clockStart=null; game.courtFlip=true;
    $("clockBtn").textContent="Iniciar 2.ª parte"; $("partBtn").textContent="Fim do jogo"; setWakeLock(false); }
  else { game.clockElapsed = partSec(); game.clockStart=null;
    $("clockBtn").textContent="Retomar"; setWakeLock(false); }
  save(); render(); };
$("endBtn").onclick = () => {
  const L=teamStats("MinhaEquipa"), A=teamStats("Adversário");
  if(!confirm(`Terminar o jogo?\n\n${homeLabel()} ${L.goals}–${A.goals} ${oppLabel()}\n${game.events.length} eventos registados.\n\nAs outras abas desbloqueiam e o jogo abre em Jogos.`)) return;
  game.clockElapsed = partSec(); game.clockStart = null; game.finished = true;
  store.activeGameId=null; selectedGameId=game.id;
  setWakeLock(false); save(); render(); setTab("jogos");
  alert(`Fim do jogo: ${homeLabel()} ${L.goals}–${A.goals} ${oppLabel()}.\n\nAbas desbloqueadas. Sincroniza com a Drive e não apagues o jogo até a sincronização estar confirmada.`); };
$("undoBtn").onclick = () => { const ev=game.events.pop();
  if(ev && ev.id) game.deletedEventIds=[...new Set([...(game.deletedEventIds||[]),ev.id])]; save(); render(); };
$("lastUndo").onclick = () => { const ev=game.events.pop();
  if(ev && ev.id) game.deletedEventIds=[...new Set([...(game.deletedEventIds||[]),ev.id])]; $("lastEvent").style.display="none"; save(); render(); };
$("gameSel").onchange = e => { if(isLiveLocked()){renderGames();return;} store.current = e.target.value;
  game = store.games.find(g=>g.id===store.current); pendingResult=null; save(); render(); };
$("minhaEquipaInput").value=store.minhaEquipa||"";
$("minhaEquipaBtn").onclick=()=>{store.minhaEquipa=$("minhaEquipaInput").value.trim()||"";save();alert("A minha equipa: "+store.minhaEquipa+". Jogos novos nascem com esta equipa; dados antigos intactos.");render();};
$("testGameBtn").onclick=()=>{
  const g=newGame("TESTE "+new Date().toISOString().slice(0,16).replace("T"," "));
  g.teste=true;g.oppName="Equipa Teste";g.jornada="TESTE";
  store.games.push(g);game=g;store.current=g.id;store.activeGameId=g.id;
  save();setTab("live");render();
  alert("Jogo TESTE criado. Regista à vontade: não conta para estatísticas, relatórios nem perfis. Apaga no fim em Jogos, ou fica guardado marcado TESTE.");
};
$("newGameBtn").onclick = () => setTab("inicio");
$("deleteGameBtn").onclick = () => {
  if(!store.games.some(g=>g.id===game.id))return alert("Sem jogo guardado para apagar. Cria um jogo ou sincroniza com a Drive.");
  if(!confirm(`Apagar definitivamente "${game.name}" e os ${game.events.length} eventos registados?`)) return;
  if(!confirm("Tens a certeza? Exporta o JSON antes se quiseres guardar uma cópia.")) return;
  if(store.activeGameId===game.id)store.activeGameId=null;
  store.deletedGames[game.id] = new Date().toISOString();
  store.games = store.games.filter(g => g.id !== game.id);
  game = store.games[0] || newGame("Sem jogo"); store.current = store.games[0]?game.id:null; pendingResult=null; save(); render(); };
$("saveRosters").onclick = () => {
  const shortName = full => { const w=semAcentos(full).split(/\s+/).filter(Boolean);
    return w.length>1 ? w[0]+" "+w[w.length-1] : (w[0]||""); };
  const parse = (txt, oldRoster, teamLabel) => txt.split("\n").map(l=>l.trim()).filter(Boolean).map(l=>{
    const parts = l.split("|").map(x=>x.trim());
    const m = parts[0].match(/^(\d+)\s+(.+)$/); if(!m) return null;
    const numero=+m[1], nomeCurto=shortName(m[2]);
    const old=(oldRoster||[]).find(p=>p[0]===numero);
    const cipa=(parts[1]||(old&&old[2])||"").replace(/\D/g,"");
    const nomeCompleto=parts[2]||"";
    const dataNascimento=/^\d{4}-\d{2}-\d{2}$/.test(parts[3]||"")?parts[3]:"";
    if(cipa){
      const prev=store.atletas[cipa]||{};
      store.atletas[cipa]=Object.assign({},prev,{cipa,
        nomeCompleto:nomeCompleto||prev.nomeCompleto||"",
        nomeCurto, anoNascimento:(dataNascimento||"").slice(0,4)||prev.anoNascimento||"",
        updatedAt:new Date().toISOString()});
    }
    return cipa ? [numero,nomeCurto,cipa] : [numero,nomeCurto];
  }).filter(Boolean);
  game.season=$("season").value.trim()||seasonOf(game.date);
  game.escalao=$("escalao").value; game.teamName=$("teamName").value.trim()||store.minhaEquipa||"A minha equipa";
  game.competition=$("competition").value.trim()||COMPETITIONS[game.escalao]||"Campeonato";
  game.jornada=$("jornada").value.trim().toUpperCase(); game.date=$("gameDate").value||game.date;
  game.fpaGame=$("fpaGame").value.trim();
  game.oppName = $("oppName").value.trim() || "Adversário";
  game.homeName = semAcentos($("homeName").value.trim()) || "MinhaEquipa";
  const lus = parse($("rosterLus").value,game.rosters.MinhaEquipa,game.teamName);
  const adv = parse($("rosterAdv").value,game.rosters["Adversário"],game.oppName);
  if(lus.length) game.rosters.MinhaEquipa = lus;
  if(adv.length) game.rosters["Adversário"] = adv;
  game.player = null; save(); render(); alert("Classificação e plantéis guardados. Na app ficam só número, primeiro e último nome."); };
