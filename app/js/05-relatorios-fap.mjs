// handball_muse modulo 05-relatorios-fap.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs";
import { ESCALOES, SHOT_RESULTS, escHtml, fapEscalaoKey, safeHttpUrl } from "./01-utils-xg.mjs";
import { HandballCourt } from "./01b-campo-oficial.mjs";
import { HandballPossessions } from "./12-etapa4-posses.mjs";
const possessionHtml = HandballPossessions.html;
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const aggregateEvents = (...args) => callModule("aggregateEvents", ...args);
const download = (...args) => callModule("download", ...args);
const fotoHtml = (...args) => callModule("fotoHtml", ...args);
const nomeCurto = (...args) => callModule("nomeCurto", ...args);
const ratingHtml = (...args) => callModule("ratingHtml", ...args);
const scoreOf = (...args) => callModule("scoreOf", ...args);
const vsBarHtml = (...args) => callModule("vsBarHtml", ...args);
// handball_muse modulo 05-relatorios-fap.js - Relatorios, dados FAP vindos da Drive, scouting e foco de treino.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
function relatorioTexto(tipo){
  const games=ctx.store.games.filter(g=>g.finished&&!g.teste).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  if(tipo==="jogo"){
    const g=games.find(x=>x.id===$("reportGame").value)||games[0]; if(!g)return "Sem jogos terminados.";
    const agg=aggregateEvents([g]);
    const lines=[`FICHA DE JOGO — ${g.teamName} ${scoreOf(g).join("-")} ${g.oppName}`,
      `${g.date} · ${g.jornada||""} · ${g.escalao} · ${g.competition}`,""];
    Object.values(agg.teams).forEach(t=>lines.push(`${t.name}: ${t.goals} golos, ${t.shots} remates (${t.shots?Math.round(100*t.goals/t.shots):0}%), xG total ${t.xg.toFixed(2)} (n=${t.shots} remates), ${t.perdas+t.roubos} perdas/roubos, 7m ${t.seteGoals}/${t.seteShots}, ${t.excl} exclusoes, PACE simples ${t.paceSimples}, PACE completo ${t.paceCompleto}`));
    lines.push("","Jogadoras (pontos):");
    Object.values(agg.players).sort((a,b)=>b.pts-a.pts).forEach(pl=>lines.push(`- ${pl.team} ${pl.numero} ${pl.name}: ${pl.goals}G/${pl.shots} rem., xG total ${pl.xg.toFixed(2)} (n=${pl.shots} remates), ${pl.perdas} perdas, ${pl.pts.toFixed(1)} pts/jogo, rating ${pl.rating.toFixed(1)}`));
    const zones=["Ponta Esq","Penetração Esq","Penetração Centro","Penetração Dir","Ponta Dir","Pivot Esq","Pivot Centro","Pivot Dir","6m Esq","6m Centro","6m Dir","9m Esq","9m Centro","9m Dir","CA","7m","BA"];
    [["MinhaEquipa",g.teamName],["Adversário",g.oppName]].forEach(([k,name])=>{
      lines.push("",`Zonas de remate ${name} (golos/remates): `+zones.map(z=>{
        const n=g.events.filter(e=>e.equipa===k&&SHOT_RESULTS.includes(e.resultado)&&((e.tipo+" "+e.zona)===z||e.tipo===z||(z==="CA"&&(e.tipo||"").startsWith("CA")))).length;
        const gl=g.events.filter(e=>e.equipa===k&&e.resultado==="Golo"&&((e.tipo+" "+e.zona)===z||e.tipo===z||(z==="CA"&&(e.tipo||"").startsWith("CA")))).length;
        return z+" "+gl+"/"+n;}).join(" · "));
      const faced=g.events.filter(e=>e.equipa!==k&&["Golo","Defesa"].includes(e.resultado));
      lines.push(`Baliza ${name}: zona registada em ${faced.filter(e=>e.zonaBaliza).length} de ${faced.length} remates enquadrados sofridos (sem zona = não registado, não inventado).`);});
    const plays=[...new Set(g.events.map(e=>e.jogada).filter(Boolean))];
    if(plays.length)lines.push("","Jogadas: "+plays.map(pl=>pl+" "+g.events.filter(e=>e.jogada===pl&&e.resultado==="Golo").length+" golos/"+g.events.filter(e=>e.jogada===pl).length+" eventos").join(" · "));
    return lines.join("\n");
  }
  if(tipo==="adversario"){
    const team=$("reportTeam").value,esc=$("reportEscalao").value;
    const gs=games.filter(g=>g.escalao===esc&&(g.teamName===team||g.oppName===team));
    const agg=aggregateEvents(gs);const t=agg.teams[team];
    const lines=[`FICHA DE ADVERSARIO — ${team} (${esc})`,""];
    if(t)lines.push(`${t.games} jogo(s), ${t.wins}-${t.draws}-${t.losses}, ${t.goals} GM, ${t.conceded} GS, ${t.shots} remates, xG total ${t.xg.toFixed(2)} (n=${t.shots} remates), ${t.perdas+t.roubos} perdas/roubos, PACE simples/jogo ${t.games?(t.paceSimples/t.games).toFixed(1):"-"}`);
    lines.push("","Principais jogadoras:");
    Object.values(agg.players).filter(pl=>pl.team===team).sort((a,b)=>b.goals-a.goals)
      .forEach(pl=>lines.push(`- ${pl.numero} ${pl.name}: ${pl.goals} golos em ${pl.games.size} jogo(s), ${pl.shots} remates, xG total ${pl.xg.toFixed(2)} (n=${pl.shots} remates)`));
    return lines.join("\n");
  }
  const lines=["RESUMO DA SEMANA",""];
  [...new Set(games.map(g=>g.escalao))].forEach(esc=>{
    const g=games.find(x=>x.escalao===esc);
    lines.push(esc+": "+(g?`${g.date} ${g.teamName} ${scoreOf(g).join("-")} ${g.oppName} (${g.events.length} eventos)`:"sem jogo registado"));
  });
  return lines.join("\n");
}
function renderReportsTab(){
  const games=ctx.store.games.filter(g=>g.finished&&!g.teste).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const teamsForEsc=esc=>[...new Set(ctx.store.games.filter(g=>!g.teste&&g.escalao===esc).flatMap(g=>[g.teamName,g.oppName])
    .concat(((fapData().escaloes||{})[fapEscalaoKey(esc)]?.equipas||[]).map(t=>t.nome)))].sort();
  const teams=teamsForEsc("Sénior Feminino");
  $("panel-relatorios").innerHTML=`<section class="card"><h2>Relatórios</h2>
    <p class="hint">Gerados a partir da base sincronizada. Sénior e Sub18 sempre separados.</p>
    <h3>Ficha de jogo</h3>
    <div class="filters"><select id="reportGame">${games.map(g=>`<option value="${escHtml(g.id)}">${escHtml(g.date)} · ${escHtml(g.escalao)} · ${escHtml(g.teamName)} ${scoreOf(g).join("–")} ${escHtml(g.oppName)}</option>`).join("")}</select>
    <button id="reportGameBtn" class="primary">Gerar ficha de jogo</button><button id="reportGameVisualBtn">Visual com fotos e logo</button></div>
    <h3>Ficha de adversário</h3>
    <div class="filters"><select id="reportTeam">${teams.map(t=>`<option ${t!==(ctx.store.minhaEquipa||"")?"selected":""}>${t}</option>`).join("")}</select>
    <select id="reportEscalao">${ESCALOES.map(x=>`<option>${x}</option>`).join("")}</select>
    <button id="reportTeamBtn" class="primary">Gerar ficha de adversário</button><button id="reportTeamVisualBtn">Visual com fotos e logo</button><button id="reportScoutBtn" class="primary">Scouting pré-jogo</button></div>
    <h3>Resumo da semana</h3>
    <button id="reportWeekBtn" class="primary" style="width:100%;padding:14px">Gerar resumo da semana</button>
    <h3>Foco da semana de treino</h3>
    <button id="reportTrainBtn" class="primary" style="width:100%;padding:14px">Gerar foco de treino do último jogo</button>
    <h3>Resultado</h3>
    <textarea id="reportOut" rows="16" readonly placeholder="O relatório aparece aqui, pronto a copiar ou descarregar."></textarea>
    <p class="row"><button id="reportCopyBtn">Copiar</button><button id="reportDownloadBtn">Descarregar .txt</button></p>
  </section>`;
  $("reportEscalao").onchange=()=>{const esc=$("reportEscalao").value,cur=$("reportTeam").value;
    const list=teamsForEsc(esc);
    $("reportTeam").innerHTML=list.map(t=>`<option ${t===cur?"selected":""}>${t}</option>`).join("")||
      '<option value="">Sem equipas neste escalão</option>';};
  const show=tipo=>{$("reportOut").value=relatorioTexto(tipo);};
  $("reportGameBtn").onclick=()=>show("jogo");
  $("reportTeamBtn").onclick=()=>show("adversario");
  $("reportWeekBtn").onclick=()=>show("semana");
  $("reportTrainBtn").onclick=()=>treinoVisual();
  $("reportGameVisualBtn").onclick=()=>relatorioVisual("jogo");
  $("reportTeamVisualBtn").onclick=()=>relatorioVisual("adversario");
  $("reportScoutBtn").onclick=()=>scoutingVisual();
  $("reportCopyBtn").onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText($("reportOut").value);alert("Relatório copiado.");};
  $("reportDownloadBtn").onclick=()=>download("relatorio_handball_muse.txt",$("reportOut").value,"text/plain");
}
function fapData(){return ctx.store.fap||{equipas:{},atletas:{},escaloes:{}};}
function logoEquipaUrl(nome,escalao){
  // Etapa 3: logo so do escalao pedido; sem escalao ou outro escalao, sem logo.
  const key=fapEscalaoKey(escalao); if(!nome||!key)return null;
  const esc=(fapData().escaloes||{})[key]; if(!esc)return null;
  const t=(esc.equipas||[]).find(x=>x.nome===nome);
  return t&&t.logoUrl?t.logoUrl:null;
}
function logoMinhaEquipaHtml(escalao){
  const nome=ctx.store.minhaEquipa||"";
  const url=nome?logoEquipaUrl(nome,escalao):null;
  const safe=safeHttpUrl(url); return safe?`<img class="perfilLogo" src="${escHtml(safe)}" alt="${escHtml(nome)}" referrerpolicy="no-referrer" data-img-fallback>`:"";
}
function fapEscalaoHtml(escalao){
  const key=fapEscalaoKey(escalao);
  const esc=key&&fapData().escaloes&&fapData().escaloes[key];
  if(!esc)return `<h3>Dados FAP (oficial) — ${escHtml(escalao)}</h3><p class="hint">Sem dados FAP recolhidos para ${escHtml(escalao)}. Não se usa FAP de outro escalão.</p>`;
  const teams=(esc.equipas||[]).map(t=>`<div class="dashCard"><h3>${safeHttpUrl(t.logoUrl)?`<img class="fotoMini" src="${escHtml(safeHttpUrl(t.logoUrl))}" alt="" referrerpolicy="no-referrer" data-img-fallback>`:""}${escHtml(t.nome)}</h3>
    ${(t.plantel||[]).slice().sort((a,b)=>a.numero-b.numero).map(pl=>`<div class="gameRow"><span><b>${pl.numero}</b> ${escHtml(pl.nomeCurto||pl.nome)}</span><span>${pl.golosFAP!=null?pl.golosFAP+" golos FAP":""}</span></div>`).join("")}</div>`).join("");
  const jogos=(esc.jogos||[]).map(j=>`<div class="gameRow"><span>${escHtml(j.jornada)} · ${escHtml(j.data||"")} · ${escHtml(j.casa)} x ${escHtml(j.fora)}</span><b>${j.golosCasa}-${j.golosFora}</b></div>`).join("");
  const clas=(esc.classificacao||[]).map(c=>`<div class="gameRow"><span>${escHtml(c.posicao||"")}. ${escHtml(c.equipa||c.nome||"")}</span><b>${c.pontos!=null?c.pontos+" pts":""}</b></div>`).join("");
  return `<h3>Dados FAP (oficial) — ${escHtml(esc.competicao||escalao)}</h3>
    ${clas?`<h4>Classificação FAP</h4>${clas}`:""}
    <h4>Equipas e plantéis FAP (acumulados dos boletins)</h4><p class="hint">Plantéis acumulados dos boletins de jogos realizados: convocadas pelo menos uma vez, não plantéis inscritos completos. Actualizado ${escHtml(fapData().actualizado||esc.actualizado||"—")}${(fapData().validacao&&fapData().validacao.divergenciasBoletimResultado&&fapData().validacao.divergenciasBoletimResultado.length)?" · "+fapData().validacao.divergenciasBoletimResultado.length+" divergência(s) interna(s) FPA guardada(s) como estão":""}.</p><div class="teamCards">${teams}</div>
    <h4>Jogos e resultados FAP</h4>${jogos}
    <p class="hint">Fonte: portal FPA, boletins oficiais na Drive handballmuse/00 - Base de Dados/FAP. Separado dos dados obtidos na app.</p>`;
}
function fapHistoricoHtml(team,escalao){
  const f=(fapData().equipas||{})[team+"|"+escalao];
  if(!f)return `<h3>Dados FAP (oficial)</h3><p class="hint">Sem historial FAP carregado para ${escHtml(team)} ${escHtml(escalao)}. Entra por boletim/portal, separado dos dados registados.</p>`;
  return `<h3>Dados FAP (oficial) — ${escHtml(f.competicao)}</h3>
    <p><b>${escHtml(f.classificacao)}</b></p>
    ${f.jogos.map(j=>`<div class="gameRow"><span>${escHtml(j.jornada)} · ${escHtml(j.casa)} x ${escHtml(j.fora)}</span><b>${escHtml(j.resultado)}</b></div>`).join("")}
    <p class="hint">Fonte: ${escHtml(fapData().fonte)}, actualizado ${escHtml(fapData().actualizado)}. Separado dos dados obtidos na app.</p>`;
}
function treinoVisual(){
  const escSel=$("reportEscalao")?$("reportEscalao").value:"";
  const games=ctx.store.games.filter(g=>g.finished&&!g.teste&&(!escSel||g.escalao===escSel)).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const g=games[0]; if(!g)return alert("Sem jogos terminados neste escalão.");
  const agg=aggregateEvents([g]);const A=Object.values(agg.teams).find(t=>t.name===g.teamName)||{};
  const B=Object.values(agg.teams).find(t=>t.name===g.oppName)||{};
  const focus=[];
  if((A.perdas||0)>(B.perdas||0))focus.push(["Perdas de bola","Perdeste "+A.perdas+" contra "+B.perdas+". Treino: saída de pressão, passe sob contacto, decisão 2x1."]);
  if(A.shots&&A.goals/A.shots<0.55)focus.push(["Eficácia de remate","Eficácia "+Math.round(100*A.goals/A.shots)+"%. Treino: finalização 6m/ponta sob pressão, escolha de remate."]);
  if((A.xg||0)<(B.xg||0))focus.push(["Criação xG","xG "+(A.xg||0).toFixed(2)+" contra "+(B.xg||0).toFixed(2)+". Treino: penetração, pivot, contra-ataque 1ª/2ª vaga."]);
  if((A.conceded||0)>25)focus.push(["Defesa","Sofreste "+A.conceded+". Treino: bloco central, ajuda ao pivot, transição defensiva."]);
  if(!focus.length)focus.push(["Manter nível","Último jogo controlado nos indicadores principais. Treino: ritmo, contra-ataque e finalização."]);
  $("perfilOverlay").innerHTML=`<div class="relVisual">
    <div class="relTopo">${logoMinhaEquipaHtml(g.escalao)}
    <div style="flex:1"><h2 style="margin:0">Foco da semana de treino</h2>
    <p class="hint">A partir do último jogo: ${escHtml(g.date)} · ${escHtml(g.teamName)} ${scoreOf(g).join("–")} ${escHtml(g.oppName)} · ${escHtml(g.escalao)}</p></div></div>
    ${vsBarHtml("Golos",A.goals||0,B.goals||0)}${vsBarHtml("xG",A.xg||0,B.xg||0)}${vsBarHtml("Perdas",A.perdas||0,B.perdas||0)}
    ${focus.map((f,i)=>`<div class="dashCard"><h3>${i+1}. ${f[0]}</h3><p>${f[1]}</p></div>`).join("")}
    <p class="row noPrint"><button class="primary" data-action="print" style="flex:1;padding:14px">Imprimir / guardar PDF</button>
    <button data-action="fechar-perfil" style="flex:1;padding:14px;font-weight:800">Fechar</button></p></div>`;
  $("perfilOverlay").hidden=false;$("perfilOverlay").scrollTop=0;
}
function scoutingVisual(){
  const team=$("reportTeam").value,esc=$("reportEscalao").value;
  const games=ctx.store.games.filter(g=>g.finished&&!g.teste&&g.escalao===esc&&(g.teamName===team||g.oppName===team));
  const agg=aggregateEvents(games);const t=agg.teams[team];
  const threats=Object.values(agg.players).filter(pl=>pl.team===team).sort((a,b)=>b.goals-a.goals).slice(0,5);
  const totalGoals=threats.reduce((n,pl)=>n+pl.goals,0);
  const zones=["Ponta Esq","Penetração Esq","Penetração Centro","Penetração Dir","Ponta Dir","Pivot Esq","Pivot Centro","Pivot Dir","6m Esq","6m Centro","6m Dir","9m Esq","9m Centro","9m Dir","CA","7m","BA"];
  const conceded=z=>games.flatMap(g=>g.events).filter(e=>e.resultado==="Golo"&&e.equipa!=="MinhaEquipa"&&false).length;
  const oppGoalsByZone=z=>games.flatMap(g=>g.events.map(e=>({g,e}))).filter(({g,e})=>{
    const isTeam=(g.teamName===team&&e.equipa==="MinhaEquipa")||(g.oppName===team&&e.equipa==="Adversário");
    return isTeam&&e.resultado==="Golo"&&((e.tipo+" "+e.zona)===z||e.tipo===z||(z==="CA"&&(e.tipo||"").startsWith("CA")));}).length;
  const fapKey=fapEscalaoKey(esc);
  const fapEsc=fapKey&&fapData().escaloes&&fapData().escaloes[fapKey];
  const fapTeam=fapEsc&&(fapEsc.equipas||[]).find(x=>x.nome===team);
  const fapThreats=fapTeam?(fapTeam.plantel||[]).slice().sort((a,b)=>(b.golosFAP||0)-(a.golosFAP||0)).slice(0,5):[];
  $("perfilOverlay").innerHTML=`<div class="relVisual">
    <div class="relTopo">${logoMinhaEquipaHtml(esc)}
    <div style="flex:1"><h2 style="margin:0">Scouting pré-jogo — ${team}</h2><p class="hint">${esc} · dados obtidos: ${games.length} jogo(s) registado(s)</p></div></div>
    ${t?`<div class="kpiGrid">
      <div class="kpi" style="background:var(--lus)"><b>${t.games}</b><span>Jogos</span></div>
      <div class="kpi" style="background:#15803d"><b>${(t.goals/t.games).toFixed(1)}</b><span>Golos/jogo</span></div>
      <div class="kpi" style="background:var(--adv)"><b>${(t.conceded/t.games).toFixed(1)}</b><span>Sofridos/jogo</span></div>
      <div class="kpi" style="background:#7c3aed"><b>${t.shots?Math.round(100*t.goals/t.shots):0}%</b><span>Eficácia</span></div>
      <div class="kpi" style="background:#b45309"><b>${(t.paceSimples/t.games).toFixed(1)}</b><span>PACE simples</span></div></div>`:'<p class="hint">Sem jogos registados contra esta equipa nos dados obtidos. Usa os dados FAP abaixo.</p>'}
    <h3>Principais ameaças (dados obtidos)</h3>
    ${threats.map(pl=>`<div class="gameRow"><span>${fotoHtml(pl.cipa,pl.name)}<b>${pl.numero}</b> ${escHtml(pl.name)}</span><span>${ratingHtml(pl.pts)} <span class="hint">rating/jogo, ${pl.gamesCount} jogo(s)</span> <b>${pl.goals} golos</b> · ${pl.shots} rem.</span></div>`).join("")||'<p class="hint">Sem ameaças registadas.</p>'}
    ${t&&t.goals?`<p class="hint">Top 5 = ${Math.round(100*totalGoals/t.goals)}% dos golos registados da equipa.</p>`:""}
    <h3>De onde marca (golos por zona)</h3>
    ${HandballCourt.shotZoneMapSvg(Object.fromEntries(zones.map(z=>{const n=oppGoalsByZone(z);return [z,{value:String(n),bg:n?"hsl("+Math.max(0,120-n*12)+" 70% 72%)":"var(--border)",title:z+": "+n+" golos"}];})))}
    <h3>Dados FAP (oficial)</h3>
    ${fapThreats.length?fapThreats.map(pl=>`<div class="gameRow"><span><b>${pl.numero}</b> ${escHtml(pl.nomeCurto||pl.nome)}</span><b>${pl.golosFAP||0} golos FAP</b></div>`).join(""):'<p class="hint">Plantel FAP desta equipa entra com a recolha completa dos boletins.</p>'}
    ${fapHistoricoHtml(team,esc)}
    <p class="row noPrint"><button class="primary" data-action="print" style="flex:1;padding:14px">Imprimir / guardar PDF</button>
    <button data-action="fechar-perfil" style="flex:1;padding:14px;font-weight:800">Fechar</button></p></div>`;
  $("perfilOverlay").hidden=false;$("perfilOverlay").scrollTop=0;
}
function relatorioVisual(tipo){
  const games=ctx.store.games.filter(g=>g.finished&&!g.teste).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  let titulo="",sub="",body="";
  if(tipo==="jogo"){
    const g=games.find(x=>x.id===$("reportGame").value)||games[0]; if(!g)return alert("Sem jogos terminados.");
    const agg=aggregateEvents([g]);const ts=Object.values(agg.teams);
    titulo=g.teamName+" x "+g.oppName; sub=g.date+" · "+(g.jornada||"")+" · "+g.escalao+" · "+g.competition;
    const A=ts.find(t=>t.name===g.teamName)||ts[0]||{},B=ts.find(t=>t.name===g.oppName)||ts[1]||{};
    body=`<h3>Dados obtidos (app)</h3><div class="relScore">${scoreOf(g).join(" – ")}</div>
    ${vsBarHtml("Golos",A.goals||0,B.goals||0)}
    ${vsBarHtml("Remates",A.shots||0,B.shots||0)}
    ${vsBarHtml("xG",A.xg||0,B.xg||0)}
    ${vsBarHtml("Perdas",A.perdas||0,B.perdas||0)}
    <div class="tableWrap"><table><tr><th>Equipa</th><th>Golos</th><th>Rem.</th><th>Efic.</th><th>xG total (n rem.)</th><th>Perdas</th><th>7m</th><th>Excl.</th><th>PACE s.</th><th>PACE c.</th></tr>
    ${ts.map(t=>`<tr><td>${escHtml(t.name)}</td><td>${t.goals}</td><td>${t.shots}</td><td>${t.shots?Math.round(100*t.goals/t.shots)+"%":"—"}</td><td>${t.xg.toFixed(2)} (n=${t.shots})</td><td>${t.perdas+t.roubos}</td><td>${t.seteGoals}/${t.seteShots}</td><td>${t.excl}</td><td>${t.paceSimples}</td><td>${t.paceCompleto}</td></tr>`).join("")}</table></div>
    ${possessionHtml(g)}
    <h3>Jogadoras</h3><div class="tableWrap"><table><tr><th>Jogadora</th><th>Rating</th><th>G</th><th>Rem.</th><th>xG total (n rem.)</th><th>Perd.</th><th>Pontos/jogo</th></tr>
    ${Object.values(agg.players).sort((a,b)=>b.pts-a.pts).map(pl=>`<tr><td>${fotoHtml(pl.cipa,pl.name,false,relEsc)}${escHtml(pl.team)} · ${pl.numero} ${escHtml(pl.name)}</td><td>${ratingHtml(pl.pts)}</td><td>${pl.goals}</td><td>${pl.shots}</td><td>${pl.xg.toFixed(2)} (n=${pl.shots})</td><td>${pl.perdas}</td><td>${pl.pts.toFixed(1)}</td></tr>`).join("")}</table></div>`;
  }else{
    const team=$("reportTeam").value,esc=$("reportEscalao").value;
    const gs=games.filter(g=>g.escalao===esc&&(g.teamName===team||g.oppName===team));
    const agg=aggregateEvents(gs);const t=agg.teams[team];
    titulo="Ficha de adversário — "+team;sub=esc+" · "+gs.length+" jogo(s) registado(s)";
    body=(t?`<div class="kpiGrid">
      <div class="kpi" style="background:var(--lus)"><b>${t.games}</b><span>Jogos</span></div>
      <div class="kpi" style="background:#15803d"><b>${t.games?(t.goals/t.games).toFixed(1):0}</b><span>Golos/jogo</span></div>
      <div class="kpi" style="background:var(--adv)"><b>${t.games?(t.conceded/t.games).toFixed(1):0}</b><span>Sofridos/jogo</span></div>
      <div class="kpi" style="background:#7c3aed"><b>${t.xg.toFixed(2)}</b><span>xG total (n=${t.shots} rem.)</span></div>
      <div class="kpi" style="background:#b45309"><b>${t.games?(t.paceSimples/t.games).toFixed(1):0}</b><span>PACE simples</span></div>
    </div><div class="tableWrap"><table><tr><th>Jogos</th><th>V-E-D</th><th>GM</th><th>GS</th><th>Rem.</th><th>xG total (n rem.)</th><th>Perdas</th><th>PACE s./jogo</th></tr>
    <tr><td>${t.games}</td><td>${t.wins}-${t.draws}-${t.losses}</td><td>${t.goals}</td><td>${t.conceded}</td><td>${t.shots}</td><td>${t.xg.toFixed(2)} (n=${t.shots})</td><td>${t.perdas+t.roubos}</td><td>${t.games?(t.paceSimples/t.games).toFixed(1):"—"}</td></tr></table></div>`:"")
    +`<h3>Principais jogadoras</h3><div class="tableWrap"><table><tr><th>Jogadora</th><th>Golos</th><th>Jogos</th><th>Rem.</th><th>xG total (n rem.)</th></tr>
    ${Object.values(agg.players).filter(pl=>pl.team===team).sort((a,b)=>b.goals-a.goals).map(pl=>`<tr><td>${fotoHtml(pl.cipa,pl.name,false,relEsc)}${pl.numero} ${escHtml(pl.name)}</td><td>${pl.goals}</td><td>${pl.games.size}</td><td>${pl.shots}</td><td>${pl.xg.toFixed(2)} (n=${pl.shots})</td></tr>`).join("")}</table></div>`;
  }
  const relEsc=tipo==="jogo"?(games.find(x=>x.id===$("reportGame").value)?.escalao||""):$("reportEscalao").value;
  $("perfilOverlay").innerHTML=`<div class="relVisual">
    <div class="relTopo">${logoMinhaEquipaHtml(relEsc)}
    <div style="flex:1"><h2 style="margin:0">${titulo}</h2><p class="hint">${sub}</p></div></div>
    ${body}
    ${tipo==="jogo"?fapHistoricoHtml(games.find(x=>x.id===$("reportGame").value)?.teamName||"",games.find(x=>x.id===$("reportGame").value)?.escalao||""):fapHistoricoHtml($("reportTeam").value,$("reportEscalao").value)}
    <p class="hint">Gerado pela handball_muse a partir da base sincronizada · ${new Date().toLocaleString("pt-PT")}</p>
    <p class="row noPrint"><button class="primary" data-action="print" style="flex:1;padding:14px">Imprimir / guardar PDF</button>
    <button data-action="fechar-perfil" style="flex:1;padding:14px;font-weight:800">Fechar</button></p></div>`;
  $("perfilOverlay").hidden=false;$("perfilOverlay").scrollTop=0;
}
export const api = registerModule("05-relatorios-fap.mjs", { relatorioTexto, renderReportsTab, fapData, logoEquipaUrl, logoMinhaEquipaHtml, fapEscalaoHtml, fapHistoricoHtml, treinoVisual, scoutingVisual, relatorioVisual });
export { relatorioTexto, renderReportsTab, fapData, logoEquipaUrl, logoMinhaEquipaHtml, fapEscalaoHtml, fapHistoricoHtml, treinoVisual, scoutingVisual, relatorioVisual };
