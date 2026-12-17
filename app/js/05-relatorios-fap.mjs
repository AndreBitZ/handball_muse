// handball_muse modulo 05-relatorios-fap.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs";
import { ESCALOES, SHOT_RESULTS, escHtml, fapEscalaoKey, safeHttpUrl } from "./01-utils-xg.mjs";
import { HandballCourt } from "./01b-campo-oficial.mjs";
import { HandballPossessions } from "./12-etapa4-posses.mjs";
import { HandballDecision } from "./16-etapa8-decisao.mjs";
import { HandballIdentity } from "./18-posicoes-zerozero.mjs";
const possessionHtml = HandballPossessions.html;
const sameTeam=(a,b)=>HandballIdentity.sameTeamIdentity(a,b);
function fapEscalaoData(escalao,season){
  const key=fapEscalaoKey(escalao); if(!key)return null;
  const esc=(fapData().escaloes||{})[key]; if(!esc)return null;
  if(season&&(esc.epoca||esc.season)&&(esc.epoca||esc.season)!==season)return null;
  return esc;
}
function fapTeamMatch(team,escalao,season){
  const esc=fapEscalaoData(escalao,season);
  if(!esc)return {esc:null,team:null,ambiguous:false,candidates:[]};
  const m=HandballIdentity.matchTeamIdentity(team,esc.equipas||[]);
  return {esc,team:m.match,ambiguous:m.ambiguous,candidates:m.candidates,score:m.score};
}
function legacyFapTeam(team,escalao){
  const entries=Object.entries(fapData().equipas||{});
  const hits=entries.filter(([k])=>{const [nome,esc]=k.split("|");return esc===escalao&&sameTeam(nome,team);});
  return hits.length===1?hits[0][1]:null;
}
function fapHistoryData(team,escalao,season){
  const {esc,team:fapTeam,ambiguous,candidates}=fapTeamMatch(team,escalao,season);
  const legacy=legacyFapTeam(team,escalao);
  if(!esc&&!legacy)return null;
  const official=fapTeam?fapTeam.nome:team;
  const clas=esc?(esc.classificacao||[]).find(c=>sameTeam(c.equipa||c.nome,official)):null;
  const jogos=esc?(esc.jogos||[]).filter(j=>sameTeam(j.casa,official)||sameTeam(j.fora,official))
    .map(j=>({jornada:j.jornada,data:j.data,casa:j.casa,fora:j.fora,
      resultado:j.resultado||((j.golosCasa??"")+"-"+(j.golosFora??""))})):[];
  return {competicao:(esc&&esc.competicao)||legacy&&legacy.competicao||"",
    classificacao:clas?`${clas.posicao}.º · ${clas.pontos} pts · ${clas.jogos??""} jogos · ${clas.golosMarcados??""}-${clas.golosSofridos??""}`:
      legacy&&legacy.classificacao||"",
    jogos:jogos.length?jogos:(legacy&&legacy.jogos||[]),equipaOficial:official,
    plantel:fapTeam&&fapTeam.plantel||[],ambiguous,candidates};
}
function gamesForTeam(games,team,escalao,season){
  return games.filter(g=>(!escalao||g.escalao===escalao)&&(!season||g.season===season)&&(sameTeam(g.teamName,team)||sameTeam(g.oppName,team)));
}
function reportSeasonValue(games){
  const el=document.getElementById("reportSeason");
  if(el&&el.value)return el.value;
  const seasons=[...new Set((games||[]).map(g=>g.season).filter(Boolean))].sort();
  return seasons[seasons.length-1]||"";
}
function mergedTeamAgg(agg,team){
  const hits=Object.values(agg.teams||{}).filter(t=>sameTeam(t.name,team));
  if(!hits.length)return null;
  const out={...hits[0],name:team};
  for(const t of hits.slice(1))for(const [k,v] of Object.entries(t))
    if(typeof v==="number")out[k]=(out[k]||0)+v;
  out.xgPerShot=out.shots?out.xg/out.shots:null;
  return out;
}
function playersForTeam(agg,team){
  return Object.values(agg.players||{}).filter(pl=>sameTeam(pl.team,team));
}
function playersForTeamGames(gs,team){
  // Agrega por jogo e lado: a mesma atleta nos dois lados nao soma os dois
  // lados; variantes do mesmo nome fundem-se pela identidade.
  const out=new Map();
  for(const g of gs){
    const agg=aggregateEvents([g]);
    for(const pl of playersForTeam(agg,team)){
      const key=pl.cipa||HandballIdentity.normalizeIdentityText(pl.name)+"|"+pl.numero;
      if(!out.has(key))out.set(key,{...pl,team,games:new Set(pl.games),ptsDelta:pl.ptsDelta||0});
      else{const o=out.get(key);
        for(const k of ["goals","shots","xg","perdas","roubos","excl","seteGoals","seteShots","blocos","roubosFeitos"])o[k]=(o[k]||0)+(pl[k]||0);
        o.ptsDelta=(o.ptsDelta||0)+(pl.ptsDelta||0);
        pl.games.forEach(x=>o.games.add(x));}
    }
  }
  return [...out.values()].map(pl=>({...pl,pts:100+(pl.games.size?pl.ptsDelta/pl.games.size:0)}));
}
function positionForPlayer(pl,team,escalao,season){
  const athlete=pl.cipa&&ctx.store.atletas?ctx.store.atletas[pl.cipa]:null;
  const fm=fapTeamMatch(team||pl.team,escalao,season);
  const fapAthlete=fm.team?HandballIdentity.matchAthleteIdentity(
    {cipa:pl.cipa,nome:pl.name||pl.nome,numero:pl.numero},fm.team.plantel||[]).match:null;
  return HandballIdentity.positionLabel(athlete,ctx.store.posicoesZerozero,pl.cipa,escalao,
    {nome:pl.name||pl.nome,numero:pl.numero,equipa:team||pl.team,
     posicaoFap:fapAthlete&&(fapAthlete.posicao||fapAthlete.posicaoFap)});
}
function reportTeamLabels(esc,games,season){
  const labels=[];
  const add=name=>{if(name&&!labels.some(x=>sameTeam(x,name)))labels.push(name);};
  games.filter(g=>g.escalao===esc&&(!season||g.season===season)).forEach(g=>{add(g.teamName);add(g.oppName);});
  (ctx.store.equipas||[]).filter(t=>t.escalao===esc).forEach(t=>add(t.name));
  const fapEsc=fapEscalaoData(esc,season);
  (fapEsc&&fapEsc.equipas||[]).forEach(t=>add(t.nome));
  return labels.sort((a,b)=>a.localeCompare(b));
}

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
    const fapLines=[];
    [g.teamName,g.oppName].forEach(team=>{
      const f=fapHistoryData(team,g.escalao,g.season);
      if(f){fapLines.push(`${team}${f.equipaOficial&&!sameTeam(f.equipaOficial,team)?" (= "+f.equipaOficial+" FAP)":""} — ${f.competicao||""}: ${f.classificacao||""}`);
        (f.jogos||[]).forEach(j=>fapLines.push(`- ${j.jornada||""} ${j.casa||""} x ${j.fora||""}: ${j.resultado||""}`));}
      else fapLines.push(`${team}: sem correspondência FAP única neste escalão/época (revisão, sem inventar).`);
    });
    if(fapData().actualizado)fapLines.push("FAP actualizado: "+fapData().actualizado+" (portal/boletins oficiais, separado dos dados obtidos).");
    const posLines=["","Posições (manual/FAP/zerozero, origem visível):",
      ...Object.values(agg.players).sort((a,b)=>b.goals-a.goals)
        .map(pl=>`- ${pl.team} · ${pl.numero} ${pl.name}: ${positionForPlayer(pl,pl.team,g.escalao,g.season)}`)];
    return HandballDecision.reportText(g,agg,fapLines)+posLines.join("\n");
  }
  if(tipo==="adversario"){
    const team=$("reportTeam").value,esc=$("reportEscalao").value,season=reportSeasonValue(games);
    const gs=gamesForTeam(games,team,esc,season);
    const agg=aggregateEvents(gs);const t=mergedTeamAgg(agg,team);
    const lines=[`FICHA DE ADVERSARIO — ${team} (${esc}${season?" · "+season:""})`,"","Dados obtidos (app):"];
    if(t)lines.push(`${t.games} jogo(s), ${t.wins}-${t.draws}-${t.losses}, ${t.goals} GM, ${t.conceded} GS, ${t.shots} remates, xG total ${t.xg.toFixed(2)} (n=${t.shots} remates), ${t.perdas+t.roubos} perdas/roubos, PACE simples/jogo ${t.games?(t.paceSimples/t.games).toFixed(1):"-"}`);
    else lines.push("Sem jogos registados desta equipa nos dados obtidos.");
    lines.push("","Principais jogadoras (dados obtidos; posição manual/FAP/zerozero):");
    playersForTeamGames(gs,team).sort((a,b)=>b.goals-a.goals)
      .forEach(pl=>lines.push(`- ${pl.numero} ${pl.name} · ${positionForPlayer(pl,team,esc)}: ${pl.goals} golos em ${pl.games.size} jogo(s), ${pl.shots} remates, xG total ${pl.xg.toFixed(2)} (n=${pl.shots} remates)`));
    const f=fapHistoryData(team,esc,season);
    lines.push("","Dados FAP (oficial, separados):");
    if(f){lines.push(`${f.equipaOficial} — ${f.competicao}: ${f.classificacao}`);
      (f.plantel||[]).slice().sort((a,b)=>(b.golosFAP||0)-(a.golosFAP||0)).slice(0,8)
        .forEach(pl=>lines.push(`- ${pl.numero} ${pl.nomeCurto||pl.nome} · ${positionForPlayer({cipa:pl.cipa,name:pl.nomeCurto||pl.nome,numero:pl.numero},f.equipaOficial,esc)}: ${pl.golosFAP!=null?pl.golosFAP+" golos FAP":"golos FAP por recolher"}`));
      (f.jogos||[]).forEach(j=>lines.push(`- ${j.jornada||""} ${j.casa} x ${j.fora}: ${j.resultado}`));
    }else lines.push("Sem correspondência FAP única neste escalão/época (revisão, sem inventar).");
    return lines.join("\n");
  }
  const lines=["RESUMO DA SEMANA",""];
  const latest=games[0]&&games[0].date;
  const from=latest?new Date(new Date(latest+"T12:00:00").getTime()-6*86400000).toISOString().slice(0,10):"";
  [...new Set(games.map(g=>g.escalao))].forEach(esc=>{
    const gs=games.filter(g=>g.escalao===esc&&(!from||g.date>=from));
    lines.push(esc+" ("+(from||"—")+" a "+(latest||"—")+"): "+(gs.length?gs.length+" jogo(s) registado(s)":"sem jogo registado"));
    gs.forEach(g=>lines.push(`- ${g.date} ${g.teamName} ${scoreOf(g).join("-")} ${g.oppName} (${g.events.length} eventos)`));
  });
  lines.push("","Dados FAP ficam separados nas fichas de jogo/adversário e no scouting.");
  return lines.join("\n");
}
function renderReportsTab(){
  const games=ctx.store.games.filter(g=>g.finished&&!g.teste).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const seasons=[...new Set(games.map(g=>g.season).filter(Boolean))].sort();
  const curSeason=seasons[seasons.length-1]||"";
  const teamsForEsc=(esc,season)=>reportTeamLabels(esc,games,season||curSeason);
  const teams=teamsForEsc("Sénior Feminino",curSeason);
  $("panel-relatorios").innerHTML=`<section class="card"><h2>Relatórios</h2>
    <p class="hint">Gerados a partir da base sincronizada. Sénior e Sub18 sempre separados.</p>
    <h3>Ficha de jogo</h3>
    <div class="filters"><select id="reportGame">${games.map(g=>`<option value="${escHtml(g.id)}">${escHtml(g.date)} · ${escHtml(g.escalao)} · ${escHtml(g.teamName)} ${scoreOf(g).join("–")} ${escHtml(g.oppName)}</option>`).join("")}</select>
    <button id="reportGameBtn" class="primary">Gerar ficha de jogo</button><button id="reportGameVisualBtn">Visual com fotos e logo</button></div>
    <h3>Ficha de adversário</h3>
    <div class="filters"><select id="reportSeason">${seasons.map(x=>`<option ${x===curSeason?"selected":""}>${escHtml(x)}</option>`).join("")}</select><select id="reportTeam">${teams.map((t,i)=>`<option value="${escHtml(t)}" ${i===Math.max(0,teams.findIndex(x=>!sameTeam(x,ctx.store.minhaEquipa||"")))?"selected":""}>${escHtml(t)}</option>`).join("")}</select>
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
  const refreshTeams=()=>{const esc=$("reportEscalao").value,cur=$("reportTeam").value;
    const list=teamsForEsc(esc,$("reportSeason").value);
    $("reportTeam").innerHTML=list.map(t=>`<option value="${escHtml(t)}" ${sameTeam(t,cur)?"selected":""}>${escHtml(t)}</option>`).join("")||
      '<option value="">Sem equipas neste escalão/época</option>';
    if(!$("reportTeam").value&&list.length)$("reportTeam").value=list[Math.max(0,list.findIndex(x=>!sameTeam(x,ctx.store.minhaEquipa||"")))]||list[0];};
  $("reportEscalao").onchange=refreshTeams;
  $("reportSeason").onchange=refreshTeams;
  $("reportGame").onchange=()=>{const g=games.find(x=>x.id===$("reportGame").value);if(!g)return;
    if(g.season&&[...$("reportSeason").options].some(o=>o.value===g.season))$("reportSeason").value=g.season;
    $("reportEscalao").value=g.escalao;refreshTeams();
    const opt=[...$("reportTeam").options].find(o=>sameTeam(o.value,g.oppName));
    if(opt)$("reportTeam").value=opt.value;};
  const show=tipo=>{$("reportOut").value=relatorioTexto(tipo);};
  $("reportGameBtn").onclick=()=>show("jogo");
  $("reportTeamBtn").onclick=()=>show("adversario");
  $("reportWeekBtn").onclick=()=>show("semana");
  $("reportTrainBtn").onclick=()=>treinoVisual($("reportEscalao").value,$("reportSeason").value);
  $("reportGameVisualBtn").onclick=()=>relatorioVisual("jogo");
  $("reportTeamVisualBtn").onclick=()=>relatorioVisual("adversario");
  $("reportScoutBtn").onclick=()=>scoutingVisual();
  $("reportCopyBtn").onclick=async()=>{try{if(!navigator.clipboard)throw new Error("sem clipboard");
      await navigator.clipboard.writeText($("reportOut").value);alert("Relatório copiado.");}
    catch(e){$("reportOut").select();alert("Não foi possível copiar automaticamente; o texto ficou seleccionado.");}};
  $("reportDownloadBtn").onclick=()=>download("relatorio_handball_muse.txt",$("reportOut").value,"text/plain");
}
function fapData(){return ctx.store.fap||{equipas:{},atletas:{},escaloes:{}};}
function logoEquipaUrl(nome,escalao){
  // Etapa 3: logo so do escalao pedido; sem escalao ou outro escalao, sem logo.
  const key=fapEscalaoKey(escalao); if(!nome||!key)return null;
  const esc=(fapData().escaloes||{})[key]; if(!esc)return null;
  const t=HandballIdentity.matchTeamIdentity(nome,esc.equipas||[]).match;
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
    ${(t.plantel||[]).slice().sort((a,b)=>a.numero-b.numero).map(pl=>`<div class="gameRow"><span><b>${pl.numero}</b> ${escHtml(pl.nomeCurto||pl.nome)} · <span class="hint">${escHtml(positionForPlayer({cipa:pl.cipa,name:pl.nomeCurto||pl.nome,numero:pl.numero},t.nome,escalao))}</span></span><span>${pl.golosFAP!=null?pl.golosFAP+" golos FAP":""}</span></div>`).join("")}</div>`).join("");
  const jogos=(esc.jogos||[]).map(j=>`<div class="gameRow"><span>${escHtml(j.jornada)} · ${escHtml(j.data||"")} · ${escHtml(j.casa)} x ${escHtml(j.fora)}</span><b>${j.golosCasa}-${j.golosFora}</b></div>`).join("");
  const clas=(esc.classificacao||[]).map(c=>`<div class="gameRow"><span>${escHtml(c.posicao||"")}. ${escHtml(c.equipa||c.nome||"")}</span><b>${c.pontos!=null?c.pontos+" pts":""}</b></div>`).join("");
  return `<h3>Dados FAP (oficial) — ${escHtml(esc.competicao||escalao)}</h3>
    ${clas?`<h4>Classificação FAP</h4>${clas}`:""}
    <h4>Equipas e plantéis FAP (acumulados dos boletins)</h4><p class="hint">Plantéis acumulados dos boletins de jogos realizados: convocadas pelo menos uma vez, não plantéis inscritos completos. Actualizado ${escHtml(fapData().actualizado||esc.actualizado||"—")}${(fapData().validacao&&fapData().validacao.divergenciasBoletimResultado&&fapData().validacao.divergenciasBoletimResultado.length)?" · "+fapData().validacao.divergenciasBoletimResultado.length+" divergência(s) interna(s) FPA guardada(s) como estão":""}.</p><div class="teamCards">${teams}</div>
    <h4>Jogos e resultados FAP</h4>${jogos}
    <p class="hint">Fonte: portal FPA, boletins oficiais na Drive handballmuse/00 - Base de Dados/FAP. Separado dos dados obtidos na app.</p>`;
}
function fapHistoricoHtml(team,escalao,season){
  const f=fapHistoryData(team,escalao,season);
  if(!f)return `<h3>Dados FAP (oficial)</h3><p class="hint">Sem correspondência FAP única para ${escHtml(team)} ${escHtml(escalao)} neste escalão/época. Fica em revisão, sem inventar nem usar outro escalão. Nome exacto da federação não é obrigatório.</p>`;
  return `<h3>Dados FAP (oficial) — ${escHtml(f.competicao)}</h3>
    <p><b>${escHtml(f.equipaOficial)}</b>${sameTeam(f.equipaOficial,team)&&f.equipaOficial!==team?` <span class="hint">(correspondência por identidade com “${escHtml(team)}”; nome exacto não obrigatório)</span>`:""} · <b>${escHtml(f.classificacao)}</b></p>
    ${(f.plantel||[]).length?`<h4>Plantel FAP e posições</h4>${(f.plantel||[]).slice().sort((a,b)=>(b.golosFAP||0)-(a.golosFAP||0)).slice(0,8).map(pl=>`<div class="gameRow"><span><b>${pl.numero}</b> ${escHtml(pl.nomeCurto||pl.nome)} · <span class="hint">${escHtml(positionForPlayer({cipa:pl.cipa,name:pl.nomeCurto||pl.nome,numero:pl.numero},f.equipaOficial,escalao,season))}</span></span><b>${pl.golosFAP!=null?pl.golosFAP+" golos FAP":"golos FAP por recolher"}</b></div>`).join("")}`:""}
    ${(f.jogos||[]).map(j=>`<div class="gameRow"><span>${escHtml(j.jornada)} · ${escHtml(j.casa)} x ${escHtml(j.fora)}</span><b>${escHtml(j.resultado)}</b></div>`).join("")}
    <p class="hint">Fonte: ${escHtml(fapData().fonte||"portal FPA")}, actualizado ${escHtml(fapData().actualizado||"—")}. Separado dos dados obtidos na app.</p>`;
}
function treinoVisual(escalaoArg,seasonArg){
  const escSel=escalaoArg||"";
  const games=ctx.store.games.filter(g=>g.finished&&!g.teste&&(!escSel||g.escalao===escSel)&&(!seasonArg||g.season===seasonArg)).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const g=games[0]; if(!g)return alert("Sem jogos terminados neste escalão.");
  const agg=aggregateEvents([g]);const A=Object.values(agg.teams).find(t=>t.name===g.teamName)||{};
  const B=Object.values(agg.teams).find(t=>t.name===g.oppName)||{};
  const focus=[];
  if(((A.perdas||0)+(A.roubos||0))>((B.perdas||0)+(B.roubos||0)))focus.push(["Perdas de bola","Perdeste "+((A.perdas||0)+(A.roubos||0))+" contra "+((B.perdas||0)+(B.roubos||0))+". Treino: saída de pressão, passe sob contacto, decisão 2x1."]);
  if(A.shots&&A.goals/A.shots<0.55)focus.push(["Eficácia de remate","Eficácia "+Math.round(100*A.goals/A.shots)+"%. Treino: finalização 6m/ponta sob pressão, escolha de remate."]);
  if((A.xg||0)<(B.xg||0))focus.push(["Criação xG","xG "+(A.xg||0).toFixed(2)+" contra "+(B.xg||0).toFixed(2)+". Treino: penetração, pivot, contra-ataque 1ª/2ª vaga."]);
  if((A.conceded||0)>25)focus.push(["Defesa","Sofreste "+A.conceded+". Treino: bloco central, ajuda ao pivot, transição defensiva."]);
  if(!focus.length)focus.push(["Manter nível","Último jogo controlado nos indicadores principais. Treino: ritmo, contra-ataque e finalização."]);
  $("perfilOverlay").innerHTML=`<div class="relVisual">
    <div class="relTopo">${(()=>{const u=safeHttpUrl(logoEquipaUrl(g.teamName,g.escalao));return u?`<img class="perfilLogo" src="${escHtml(u)}" alt="" referrerpolicy="no-referrer" data-img-fallback>`:"";})()}
    <div style="flex:1"><h2 style="margin:0">Foco da semana de treino</h2>
    <p class="hint">A partir do último jogo: ${escHtml(g.date)} · ${escHtml(g.teamName)} ${scoreOf(g).join("–")} ${escHtml(g.oppName)} · ${escHtml(g.escalao)}</p></div></div>
    ${vsBarHtml("Golos",A.goals||0,B.goals||0)}${vsBarHtml("xG",A.xg||0,B.xg||0)}${vsBarHtml("Perdas/roubos",(A.perdas||0)+(A.roubos||0),(B.perdas||0)+(B.roubos||0))}
    ${focus.map((f,i)=>`<div class="dashCard"><h3>${i+1}. ${f[0]}</h3><p>${f[1]}</p></div>`).join("")}
    ${fapHistoricoHtml(g.teamName,g.escalao,g.season)}${fapHistoricoHtml(g.oppName,g.escalao,g.season)}
    <p class="row noPrint"><button class="primary" data-action="print" style="flex:1;padding:14px">Imprimir / guardar PDF</button>
    <button data-action="fechar-perfil" style="flex:1;padding:14px;font-weight:800">Fechar</button></p></div>`;
  $("perfilOverlay").hidden=false;$("perfilOverlay").scrollTop=0;
}
function scoutingVisual(){
  const team=$("reportTeam").value,esc=$("reportEscalao").value,season=reportSeasonValue(ctx.store.games.filter(g=>g.finished&&!g.teste));
  const games=gamesForTeam(ctx.store.games.filter(g=>g.finished&&!g.teste),team,esc,season);
  const agg=aggregateEvents(games);const t=mergedTeamAgg(agg,team);
  const threats=playersForTeamGames(games,team).sort((a,b)=>b.goals-a.goals).slice(0,5);
  const totalGoals=threats.reduce((n,pl)=>n+pl.goals,0);
  const zones=["Ponta Esq","Penetração Esq","Penetração Centro","Penetração Dir","Ponta Dir","Pivot Esq","Pivot Centro","Pivot Dir","6m Esq","6m Centro","6m Dir","9m Esq","9m Centro","9m Dir","CA","7m","BA"];
  const conceded=z=>games.flatMap(g=>g.events).filter(e=>e.resultado==="Golo"&&e.equipa!=="MinhaEquipa"&&false).length;
  const oppGoalsByZone=z=>games.flatMap(g=>g.events.map(e=>({g,e}))).filter(({g,e})=>{
    const isTeam=(sameTeam(g.teamName,team)&&e.equipa==="MinhaEquipa")||(sameTeam(g.oppName,team)&&e.equipa==="Adversário");
    return isTeam&&e.resultado==="Golo"&&((e.tipo+" "+e.zona)===z||e.tipo===z||(z==="CA"&&(e.tipo||"").startsWith("CA")));}).length;
  const fapTeam=fapTeamMatch(team,esc,season).team;
  const fapThreats=fapTeam?(fapTeam.plantel||[]).slice().sort((a,b)=>(b.golosFAP||0)-(a.golosFAP||0)).slice(0,5):[];
  $("perfilOverlay").innerHTML=`<div class="relVisual">
    <div class="relTopo">${(()=>{const u=safeHttpUrl(logoEquipaUrl(team,esc));return u?`<img class="perfilLogo" src="${escHtml(u)}" alt="" referrerpolicy="no-referrer" data-img-fallback>`:"";})()}
    <div style="flex:1"><h2 style="margin:0">Scouting pré-jogo — ${escHtml(team)}</h2><p class="hint">${escHtml(esc)}${season?" · "+escHtml(season):""} · dados obtidos: ${games.length} jogo(s) registado(s)${fapTeam&&fapTeam.nome!==team?" · FAP: "+escHtml(fapTeam.nome):""}</p></div></div>
    ${t?`<div class="kpiGrid">
      <div class="kpi" style="background:var(--lus)"><b>${t.games}</b><span>Jogos</span></div>
      <div class="kpi" style="background:#15803d"><b>${(t.goals/t.games).toFixed(1)}</b><span>Golos/jogo</span></div>
      <div class="kpi" style="background:var(--adv)"><b>${(t.conceded/t.games).toFixed(1)}</b><span>Sofridos/jogo</span></div>
      <div class="kpi" style="background:#7c3aed"><b>${t.shots?Math.round(100*t.goals/t.shots):0}%</b><span>Eficácia</span></div>
      <div class="kpi" style="background:#b45309"><b>${(t.paceSimples/t.games).toFixed(1)}</b><span>PACE simples</span></div></div>`:'<p class="hint">Sem jogos registados contra esta equipa nos dados obtidos. Usa os dados FAP abaixo.</p>'}
    <h3>Principais ameaças (dados obtidos)</h3>
    ${threats.map(pl=>`<div class="gameRow"><span>${fotoHtml(pl.cipa,pl.name,false,esc)}<b>${pl.numero}</b> ${escHtml(pl.name)} · <span class="hint">${escHtml(positionForPlayer(pl,team,esc,season))}</span></span><span>${ratingHtml(pl.pts)} <span class="hint">rating/jogo, ${pl.games.size} jogo(s)</span> <b>${pl.goals} golos</b> · ${pl.shots} rem.</span></div>`).join("")||'<p class="hint">Sem ameaças registadas.</p>'}
    ${t&&t.goals?`<p class="hint">Top 5 = ${Math.round(100*totalGoals/t.goals)}% dos golos registados da equipa.</p>`:""}
    <h3>De onde marca (golos por zona)</h3>
    ${HandballCourt.shotZoneMapSvg(Object.fromEntries(zones.map(z=>{const n=oppGoalsByZone(z);return [z,{value:String(n),bg:n?"hsl("+Math.max(0,120-n*12)+" 70% 72%)":"var(--border)",title:z+": "+n+" golos"}];})))}
    <h3>Dados FAP (oficial)</h3>
    ${fapThreats.length?fapThreats.map(pl=>`<div class="gameRow"><span><b>${pl.numero}</b> ${escHtml(pl.nomeCurto||pl.nome)} · <span class="hint">${escHtml(positionForPlayer({cipa:pl.cipa,name:pl.nomeCurto||pl.nome,numero:pl.numero},fapTeam.nome,esc,season))}</span></span><b>${pl.golosFAP!=null?pl.golosFAP+" golos FAP":"golos FAP por recolher"}</b></div>`).join(""):'<p class="hint">Plantel FAP desta equipa entra com a recolha completa dos boletins.</p>'}
    ${fapHistoricoHtml(team,esc,season)}
    <p class="row noPrint"><button class="primary" data-action="print" style="flex:1;padding:14px">Imprimir / guardar PDF</button>
    <button data-action="fechar-perfil" style="flex:1;padding:14px;font-weight:800">Fechar</button></p></div>`;
  $("perfilOverlay").hidden=false;$("perfilOverlay").scrollTop=0;
}
function relatorioVisual(tipo){
  const games=ctx.store.games.filter(g=>g.finished&&!g.teste).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  let titulo="",sub="",body="",relGame=null;
  const relEsc=tipo==="jogo"?(games.find(x=>x.id===$("reportGame").value)?.escalao||games[0]?.escalao||""):$("reportEscalao").value;
  if(tipo==="jogo"){
    const g=games.find(x=>x.id===$("reportGame").value)||games[0]; relGame=g; if(!g)return alert("Sem jogos terminados.");
    const agg=aggregateEvents([g]);const ts=Object.values(agg.teams);
    titulo=g.teamName+" x "+g.oppName; sub=g.date+" · "+(g.jornada||"")+" · "+g.escalao+" · "+g.competition;
    const A=ts.find(t=>t.name===g.teamName)||ts[0]||{},B=ts.find(t=>t.name===g.oppName)||ts[1]||{};
    body=`<h3>Dados obtidos (app)</h3><div class="relScore">${scoreOf(g).join(" – ")}</div>
    ${vsBarHtml("Golos",A.goals||0,B.goals||0)}
    ${vsBarHtml("Remates",A.shots||0,B.shots||0)}
    ${vsBarHtml("xG",A.xg||0,B.xg||0)}
    ${vsBarHtml("Perdas/roubos",(A.perdas||0)+(A.roubos||0),(B.perdas||0)+(B.roubos||0))}
    <div class="tableWrap"><table><tr><th>Equipa</th><th>Golos</th><th>Rem.</th><th>Efic.</th><th>xG total (n rem.)</th><th>Perdas</th><th>7m</th><th>Excl.</th><th>PACE s.</th><th>PACE c.</th></tr>
    ${ts.map(t=>`<tr><td>${escHtml(t.name)}</td><td>${t.goals}</td><td>${t.shots}</td><td>${t.shots?Math.round(100*t.goals/t.shots)+"%":"—"}</td><td>${t.xg.toFixed(2)} (n=${t.shots})</td><td>${t.perdas+t.roubos}</td><td>${t.seteGoals}/${t.seteShots}</td><td>${t.excl}</td><td>${t.paceSimples}</td><td>${t.paceCompleto}</td></tr>`).join("")}</table></div>
    ${possessionHtml(g)}
    <h3>Jogadoras</h3><div class="tableWrap"><table><tr><th>Jogadora</th><th>Posição</th><th>Rating</th><th>G</th><th>Rem.</th><th>xG total (n rem.)</th><th>Perd.</th><th>Pontos/jogo</th></tr>
    ${Object.values(agg.players).sort((a,b)=>b.pts-a.pts).map(pl=>`<tr><td>${fotoHtml(pl.cipa,pl.name,false,relEsc)}${escHtml(pl.team)} · ${pl.numero} ${escHtml(pl.name)}</td><td>${escHtml(positionForPlayer(pl,pl.team,relEsc,g.season))}</td><td>${ratingHtml(pl.pts)}</td><td>${pl.goals}</td><td>${pl.shots}</td><td>${pl.xg.toFixed(2)} (n=${pl.shots})</td><td>${pl.perdas}</td><td>${pl.pts.toFixed(1)}</td></tr>`).join("")}</table></div>`;
  }else{
    const team=$("reportTeam").value,esc=$("reportEscalao").value,season=reportSeasonValue(games);
    const gs=gamesForTeam(games,team,esc,season);
    const agg=aggregateEvents(gs);const t=mergedTeamAgg(agg,team);
    titulo="Ficha de adversário — "+team;sub=esc+(season?" · "+season:"")+" · "+gs.length+" jogo(s) registado(s)";
    body=`<h3>Dados obtidos (app)</h3>`+(t?`<div class="kpiGrid">
      <div class="kpi" style="background:var(--lus)"><b>${t.games}</b><span>Jogos</span></div>
      <div class="kpi" style="background:#15803d"><b>${t.games?(t.goals/t.games).toFixed(1):0}</b><span>Golos/jogo</span></div>
      <div class="kpi" style="background:var(--adv)"><b>${t.games?(t.conceded/t.games).toFixed(1):0}</b><span>Sofridos/jogo</span></div>
      <div class="kpi" style="background:#7c3aed"><b>${t.xg.toFixed(2)}</b><span>xG total (n=${t.shots} rem.)</span></div>
      <div class="kpi" style="background:#b45309"><b>${t.games?(t.paceSimples/t.games).toFixed(1):0}</b><span>PACE simples</span></div>
    </div><div class="tableWrap"><table><tr><th>Jogos</th><th>V-E-D</th><th>GM</th><th>GS</th><th>Rem.</th><th>xG total (n rem.)</th><th>Perdas</th><th>PACE s./jogo</th></tr>
    <tr><td>${t.games}</td><td>${t.wins}-${t.draws}-${t.losses}</td><td>${t.goals}</td><td>${t.conceded}</td><td>${t.shots}</td><td>${t.xg.toFixed(2)} (n=${t.shots})</td><td>${t.perdas+t.roubos}</td><td>${t.games?(t.paceSimples/t.games).toFixed(1):"—"}</td></tr></table></div>`:"")
    +`<h3>Principais jogadoras (dados obtidos)</h3><div class="tableWrap"><table><tr><th>Jogadora</th><th>Posição</th><th>Golos</th><th>Jogos</th><th>Rem.</th><th>xG total (n rem.)</th></tr>
    ${playersForTeamGames(gs,team).sort((a,b)=>b.goals-a.goals).map(pl=>`<tr><td>${fotoHtml(pl.cipa,pl.name,false,relEsc)}${pl.numero} ${escHtml(pl.name)}</td><td>${escHtml(positionForPlayer(pl,team,relEsc,season))}</td><td>${pl.goals}</td><td>${pl.games.size}</td><td>${pl.shots}</td><td>${pl.xg.toFixed(2)} (n=${pl.shots})</td></tr>`).join("")}</table></div>`;
  }
  $("perfilOverlay").innerHTML=`<div class="relVisual">
    <div class="relTopo">${tipo==="jogo"?logoMinhaEquipaHtml(relEsc):(()=>{const u=safeHttpUrl(logoEquipaUrl($("reportTeam").value,relEsc));return u?`<img class="perfilLogo" src="${escHtml(u)}" alt="" referrerpolicy="no-referrer" data-img-fallback>`:"";})()}
    <div style="flex:1"><h2 style="margin:0">${escHtml(titulo)}</h2><p class="hint">${escHtml(sub)}</p></div></div>
    ${body}
    ${tipo==="jogo"&&relGame?fapHistoricoHtml(relGame.teamName,relGame.escalao,relGame.season)+fapHistoricoHtml(relGame.oppName,relGame.escalao,relGame.season):fapHistoricoHtml($("reportTeam").value,$("reportEscalao").value,reportSeasonValue(games))}
    <p class="hint">Gerado pela handball_muse a partir da base sincronizada · ${new Date().toLocaleString("pt-PT")}</p>
    <p class="row noPrint"><button class="primary" data-action="print" style="flex:1;padding:14px">Imprimir / guardar PDF</button>
    <button data-action="fechar-perfil" style="flex:1;padding:14px;font-weight:800">Fechar</button></p></div>`;
  $("perfilOverlay").hidden=false;$("perfilOverlay").scrollTop=0;
}
export const api = registerModule("05-relatorios-fap.mjs", { relatorioTexto, renderReportsTab, fapData, logoEquipaUrl, logoMinhaEquipaHtml, fapEscalaoHtml, fapHistoricoHtml, treinoVisual, scoutingVisual, relatorioVisual });
export { relatorioTexto, renderReportsTab, fapData, logoEquipaUrl, logoMinhaEquipaHtml, fapEscalaoHtml, fapHistoricoHtml, treinoVisual, scoutingVisual, relatorioVisual };
