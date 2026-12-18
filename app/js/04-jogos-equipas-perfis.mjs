// handball_muse modulo 04-jogos-equipas-perfis.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.28.3";
import { SHOT_RESULTS, escHtml, fapCollectionSeason, fapEscalaoKey, isYouthEscalao, prunePhotoCache, safeImageUrl, schedulePhotoCacheClear, clearPhotoCacheUrls, seasonOf, semAcentos, xgOf , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.28.3";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.28.3";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.28.3";
import { HandballIdentity } from "./18-posicoes-zerozero.mjs?v=v8.28.3";
const possessionHtml = HandballPossessions.html;
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const abrirRelatorios = (...args) => callModule("abrirRelatorios", ...args);
const activeExclusions = (...args) => callModule("activeExclusions", ...args);
const aggregateEvents = (...args) => callModule("aggregateEvents", ...args);
const bindVideoSection = (...args) => callModule("bindVideoSection", ...args);
const fase4MapasHtml = () => ctx.fase4MapasHtml ? ctx.fase4MapasHtml() : "";
const bindFase4 = g => { if(ctx.bindFase4) ctx.bindFase4(g); };
const fase5Html = g => ctx.fase5Html ? ctx.fase5Html(g) : "";
const bindFase5 = g => { if(ctx.bindFase5) ctx.bindFase5(g); };
const classifyGame = (...args) => callModule("classifyGame", ...args);
const fapData = (...args) => callModule("fapData", ...args);
const fapHistoricoHtml = (...args) => callModule("fapHistoricoHtml", ...args);
const fmtClock = (...args) => callModule("fmtClock", ...args);
const homeLabel = (...args) => callModule("homeLabel", ...args);
const logoEquipaUrl = (...args) => callModule("logoEquipaUrl", ...args);
const oppLabel = (...args) => callModule("oppLabel", ...args);
const save = (...args) => callModule("save", ...args);
const scoreOf = (...args) => callModule("scoreOf", ...args);
const trainingHistoryHtml = (...args) => callModule("trainingHistoryHtml", ...args);
const validateGame = (...args) => callModule("validateGame", ...args);
const deleteAthleteWithTombstone = (...args) => callModule("deleteAthleteWithTombstone", ...args);
const videoLinkHtml = (...args) => callModule("videoLinkHtml", ...args);
const videoSectionHtml = (...args) => callModule("videoSectionHtml", ...args);
const reconciliationHtml = (...args) => callModule("reconciliationHtml", ...args);
const bindReconciliation = (...args) => callModule("bindReconciliation", ...args);
const defensiveReviewHtml = (...args) => callModule("defensiveReviewHtml", ...args);
const bindDefensiveReview = (...args) => callModule("bindDefensiveReview", ...args);
// handball_muse modulo 04-jogos-equipas-perfis.js - Lista de jogos, perfis de atleta/equipa e pagina do jogo.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
function renderGames(){
  $("partLabel").textContent = ctx.game.finished ? "Fim do jogo" : (ctx.game.part===1 ? "1.ª parte" : "2.ª parte");
  $("clockBtn").textContent = ctx.game.clockStart ? "Pausar" :
    (ctx.game.clockElapsed>0 ? "Retomar" : (ctx.game.part===2 ? "Iniciar 2.ª parte" : "Iniciar"));
  $("gameSel").innerHTML = ctx.store.games.map(g =>
    `<option value="${escHtml(g.id)}" ${g.id===ctx.game.id?"selected":""}>${escHtml(g.date)} · ${escHtml(g.name)}</option>`).join("");
  classifyGame(ctx.game);
  const issues=validateGame(ctx.game);
  $("gameInfo").textContent = `${ctx.game.season} · ${ctx.game.escalao} · ${ctx.game.teamName} · ${ctx.game.competition}${ctx.game.jornada?" · "+ctx.game.jornada:""} · ${ctx.game.events.length} eventos`+
    (issues.length ? ` · ⚠ validar: ${issues.slice(0,3).join("; ")}${issues.length>3?" (+"+(issues.length-3)+")":""}` : " · ✓ classificação e CIPA validados");
  $("preGame").innerHTML = ctx.game.events.length ? "" :
    `<p class="hint"><b>Antes do apito:</b> 1) confirmar plantéis e números do ${escHtml(oppLabel())} no boletim, ` +
    `2) escolher as GR em campo das duas equipas, 3) confirmar os sistemas defensivos das duas equipas, ` +
    `4) iPad carregado e app aberta, 5) carregar <b>Iniciar</b> no apito inicial.</p>`;
  $("season").value = ctx.game.season; $("escalao").value = ctx.game.escalao;
  $("teamName").value = ctx.game.teamName; $("competition").value = ctx.game.competition;
  $("jornada").value = ctx.game.jornada; $("gameDate").value = ctx.game.date; $("fpaGame").value = ctx.game.fpaGame;
  $("oppName").value = ctx.game.oppName;
  $("homeName").value = ctx.game.homeName || "MinhaEquipa";
  $("rosterLus").value = ctx.game.rosters.MinhaEquipa.map(p=>p[0]+" "+p[1]).join("\n");
  $("rosterAdv").value = ctx.game.rosters["Adversário"].map(p=>p[0]+" "+p[1]).join("\n");
}
function renderTimers(){
  const act = activeExclusions();
  $("timers").innerHTML = act.map(e =>
    `<span class="timer ${e.equipa==="MinhaEquipa"?"lus":"adv"} ${e.resta<10?"done":""}">` +
    `${escHtml(e.equipa==="MinhaEquipa"?homeLabel():oppLabel())} nº${e.numero} — ${fmtClock(Math.max(0,e.resta))}</span>`).join("");
}
const nomeCurto = n => { const w=semAcentos(n).split(" ");
  return w.length>1 ? w[0]+" "+w[w.length-1] : w[0]; };
function fotoHtml(cipa,name,grande,escalao,fallbackUrl){
  const a=cipa&&ctx.store.atletas?ctx.store.atletas[cipa]:null;
  if((cipa&&(ctx.store.deletedAtletas||{})[cipa])||(!a&&!fallbackUrl))return "";
  // Etapa 6: foto jovem desligada por defeito; sem escalao conhecido,
  // atleta so jovem tambem fica sem foto ate ligarem em Definicoes.
  const youth=escalao?isYouthEscalao(escalao):
    !!a&&(a.inscricoes||[]).length>0&&(a.inscricoes||[]).every(i=>isYouthEscalao(i.escalao));
  if(youth&&ctx.store.photosYouth!==true){
    // Jovens desligadas: nao mostrar e retirar da cache local do browser.
    schedulePhotoCacheClear((a&&a.fotoUrl)||fallbackUrl); return ""; }
  if(!youth&&ctx.store.photosSenior===false)return "";
  const url=safeImageUrl((a&&a.fotoUrl)||fallbackUrl);
  if(url)prunePhotoCache().catch(()=>{});
  if(url)return `<img class="foto${grande?" fotoGrande":""}" src="${escHtml(url)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-img-fallback>`;
  return "";
}
function fecharPerfil(){$("perfilOverlay").hidden=true;$("perfilOverlay").innerHTML="";}
function abrirPerfilJogadora(cipa,backTeam,selectedEsc){
  const a=ctx.store.atletas&&ctx.store.atletas[cipa]; if(!a)return;
  const insc=a.inscricoes||[];
  const escSet=[...new Set(insc.map(i=>i.escalao)
    .concat(ctx.store.games.filter(g=>g.events.some(e=>e.cipa===cipa)).map(g=>g.escalao)))];
  // Etapa 3: KPIs/objectivos/forma/zonas so do escalao seleccionado.
  const escSel=escSet.includes(selectedEsc)?selectedEsc:
    (backTeam&&escSet.includes(backTeam.escalao)?backTeam.escalao:escSet[0]||"");
  // Epoca certa do perfil: a da equipa de onde se veio, senao a inscricao
  // mais recente neste escalao, senao o jogo mais recente, senao a actual.
  // KPIs/objectivo/FAP sao desta epoca, nunca soma de todas as epocas.
  const inscEsc=insc.filter(i=>i.escalao===escSel)
    .sort((x,y)=>String(y.epoca||"").localeCompare(String(x.epoca||"")));
  const seasonSel=(backTeam&&backTeam.escalao===escSel&&backTeam.season)||
    (inscEsc[0]&&inscEsc[0].epoca)||
    ctx.store.games.filter(g=>g.escalao===escSel&&g.events.some(e=>e.cipa===cipa))
      .map(g=>g.season).filter(Boolean).sort().pop()||seasonOf();
  const inscSel=inscEsc.find(i=>i.epoca===seasonSel&&
      (!backTeam||!backTeam.team||HandballIdentity.sameTeamIdentity(i.equipa,backTeam.team)))||
    inscEsc.find(i=>i.epoca===seasonSel)||inscEsc[0]||null;
  // Objectivo por epoca+escalao. O campo antigo sem epoca so vale na
  // epoca corrente (onde foi criado); nao e apresentado como de outra.
  const objKey=seasonSel+"|"+escSel;
  const objStored=(a.objectivos&&a.objectivos[objKey])||null;
  const objLegacy=seasonSel===seasonOf()
    ? {golos:a.objectivoGolos||null,rating:a.objectivoRating||null} : {golos:null,rating:null};
  const objectivo={golos:(objStored&&objStored.golos)??objLegacy.golos,
    rating:(objStored&&objStored.rating)??objLegacy.rating};
  const saveObjectivo=(field,value)=>{
    a.objectivos=a.objectivos||{};
    a.objectivos[objKey]=Object.assign({},a.objectivos[objKey]||objectivo,{[field]:value});
    if(seasonSel===seasonOf()){ delete a.objectivoGolos; delete a.objectivoRating; }
    a.updatedAt=new Date().toISOString(); save();
    abrirPerfilJogadora(cipa,backTeam,escSel);
  };
  const sections=escSet.map(esc=>{
    const games=ctx.store.games.filter(g=>g.finished&&!g.teste&&g.escalao===esc&&g.events.some(e=>e.cipa===cipa));
    const agg=aggregateEvents(games); const p=agg.players[cipa];
    const hist=games.sort((x,y)=>String(y.date).localeCompare(String(x.date))).map(g=>{
      const ev=g.events.filter(e=>e.cipa===cipa);
      const golos=ev.filter(e=>e.resultado==="Golo").length;
      const rem=ev.filter(e=>SHOT_RESULTS.includes(e.resultado)).length;
      const mins=Math.floor(((g.minutesByCipa||{})[cipa]||(g.minutesByCipa||{})[a.nomeCurto]||0)/60);
      return `<div class="gameRow nomeClicavel" data-action="abrir-jogo" data-id="${escHtml(g.id)}" data-back="${escHtml(cipa)}"><span>${escHtml(g.date)} · ${escHtml(g.jornada||"")} · ${escHtml(g.teamName)} ${scoreOf(g).join("–")} ${escHtml(g.oppName)}</span><span><b>${golos} G</b> · ${rem} rem.${mins?" · "+mins+"'":""} ›</span></div>`;
    }).join("");
    return (typeof ctx.trainingHistoryHtml==="function"?trainingHistoryHtml(cipa,a.nomeCurto,esc):"")+
      `<h3>${escHtml(esc)} — acumulado (todas as épocas)</h3>`+(p?`<details class="detailBox"><summary>Tabela acumulada completa</summary><div class="tableWrap"><table>
      <tr><th>Jogos</th><th>Golos</th><th>Remates</th><th>Efic.</th><th>xG/rem.</th><th>Perdas</th><th>Faltas sofr.</th><th>7m ganhos</th><th>Excl.</th><th>Rating</th></tr>
      <tr><td>${p.games.size}</td><td>${p.goals}</td><td>${p.shots}</td><td>${p.shots?Math.round(100*p.goals/p.shots)+"%":"—"}</td>
      <td>${p.shots?(p.xg/p.shots).toFixed(3):"—"}</td><td>${p.perdas}</td><td>${p.faltas}</td><td>${p.sete}</td><td>${p.excl}</td><td>${ratingHtml(p.pts)}</td></tr></table></div></details>
      <h3>Histórico de jogos</h3>${hist||'<p class="hint">Sem jogos registados.</p>'}`:'<p class="hint">Sem eventos registados neste escalão.</p>');
  }).join("");
  const equipasHist=[...new Map(insc.map(i=>[i.epoca+"|"+i.escalao+"|"+i.equipa,i])).values()]
    .sort((x,y)=>String(y.epoca).localeCompare(String(x.epoca)))
    .map(i=>`<div class="gameRow"><span><b>${escHtml(i.equipa)}</b></span><span class="hint">${escHtml(i.escalao)} · ${escHtml(i.epoca)} · nº ${escHtml(i.numero)}</span></div>`).join("");
  $("perfilOverlay").innerHTML=`<div class="perfilCard">
    ${backTeam?`<p><button data-action="perfil-equipa" data-team="${escHtml(backTeam.team)}" data-season="${escHtml(backTeam.season)}" data-escalao="${escHtml(backTeam.escalao)}" style="font-weight:800">← Retroceder para a equipa</button></p>`:""}
    <div class="perfilTopo">${fotoHtml(cipa,a.nomeCurto,true,escSel)||`<div class="perfilFoto" style="display:flex;align-items:center;justify-content:center;font-size:34px;font-weight:800">${escHtml(a.nomeCurto.split(" ").map(w=>w[0]).join(""))}</div>`}
      <div style="flex:1"><h2 style="margin:0">${escHtml(a.nomeCurto)}</h2>
      <p class="hint">${insc.map(i=>escHtml(i.equipa)+" · "+escHtml(i.escalao)+" · nº "+escHtml(i.numero)+" · "+escHtml(i.epoca)).join("<br>")}
      ${a.anoNascimento?"<br>Ano de nascimento: "+escHtml(a.anoNascimento):""}</p>
      <label>Posição principal <select id="perfilPosicao" style="font-size:16px;padding:8px">
      ${(()=>{const ef=ctx.HandballZerozero?ctx.HandballZerozero.effectivePosition(a,ctx.store.posicoesZerozero,cipa,escSel,{nome:a.nomeCurto,numero:inscSel&&inscSel.numero,equipa:inscSel&&inscSel.equipa}):{posicao:a.posicao||""};return ["","GR","Ponta Esq","Ponta Dir","Lateral Esq","Lateral Dir","Central","Pivot","Universal"].map(x=>`<option ${ef.posicao===x?"selected":""}>${x}</option>`).join("");})()}
      </select></label>${(()=>{const ef=ctx.HandballZerozero?ctx.HandballZerozero.effectivePosition(a,ctx.store.posicoesZerozero,cipa,escSel,{nome:a.nomeCurto,numero:inscSel&&inscSel.numero,equipa:inscSel&&inscSel.equipa}):null;return ef&&ef.origem==="zerozero"?'<p class="hint">Posição sugerida zerozero (fonte externa, não oficial): '+escHtml(ef.sugestao.posicaoZerozero||ef.posicao)+' · recolhida '+escHtml(String(ef.sugestao.recolhidoEm||ctx.store.posicoesZerozero.actualizado||"").slice(0,10))+'. Editar acima passa a manual e nunca é sobrescrito.</p>':ef&&ef.sugestao?'<p class="hint">Sugestão zerozero sem lado definido: '+escHtml(ef.sugestao.posicaoZerozero||"")+' (não preenche posição principal).</p>':"";})()}
      <div style="margin-top:10px"><label>Objectivo golos ${escHtml(seasonSel)} <input id="perfilObjGolos" type="number" min="0" value="${escHtml(objectivo.golos||"")}" style="width:80px;font-size:16px;padding:8px"></label>
      <label>Objectivo rating ${escHtml(seasonSel)} <input id="perfilObjRating" type="number" min="4" max="10" step="0.1" value="${escHtml(objectivo.rating||"")}" style="width:80px;font-size:16px;padding:8px"></label></div></div>
      <button data-action="fechar-perfil" style="font-weight:800">Fechar</button></div>
    <p class="row"><button id="athleteReportBtn" style="flex:1;padding:14px;font-weight:800">Relatórios</button>
    <button id="athleteDeleteBtn" style="flex:1;padding:14px;font-weight:800;color:var(--adv)">Apagar atleta</button></p>
    <details class="detailBox"><summary>Apagar atleta — o que acontece</summary><p class="hint">Apagar atleta remove identidade, foto e objectivos e limpa nome/CIPA de eventos, plantéis e treinos. Resultados e totais de equipa ficam. Tombstone sincroniza para não regressar; backups antigos e fonte oficial FAP fora da app não são apagados por este botão.</p></details>
    ${escSet.length>1?`<div class="row" style="margin:8px 0">${escSet.map(esc=>`<button data-perfil-esc="${escHtml(esc)}" class="${esc===escSel?"primary":""}" style="flex:1;padding:12px">${escHtml(esc)}</button>`).join("")}</div>`:""}
    <p class="hint">KPIs, objectivos, forma e zonas: <b>${escHtml(escSel||"sem escalão")} · ${escHtml(seasonSel)}</b> (histórico abaixo separado por escalão, todas as épocas).</p>
    ${(()=>{const games=ctx.store.games.filter(g=>g.finished&&!g.teste&&g.escalao===escSel&&g.season===seasonSel&&(g.events.some(e=>e.cipa===cipa)||(g.minutesByCipa||{})[cipa]||(g.minutesByCipa||{})[a.nomeCurto]));
      const agg=aggregateEvents(games);const pl=agg.players[cipa];if(!pl)return "";
      const eff=pl.shots?Math.round(100*pl.goals/pl.shots):0;
      const form=games.sort((x,y)=>String(x.date).localeCompare(String(y.date))).slice(-5).map(g=>{
        const ev=g.events.filter(e=>e.cipa===cipa);const gl=ev.filter(e=>e.resultado==="Golo").length;
        const col=gl>=5?"#15803d":gl>=3?"#65a30d":gl>=1?"#f59e0b":"#b91c1c";
        return `<div class="formDot" style="background:${col}" title="${escHtml(g.date)}">${gl}</div>`;}).join("");
      const zones=["Ponta Esq","Penetração Centro","Ponta Dir","Pivot Centro","6m Centro","9m Centro","CA","7m","BA"];
      const zc=z=>games.flatMap(g=>g.events).filter(e=>e.cipa===cipa&&SHOT_RESULTS.includes(e.resultado)&&((e.tipo+" "+e.zona)===z||e.tipo===z||(z==="CA"&&(e.tipo||"").startsWith("CA")))).length;
      const zg=z=>games.flatMap(g=>g.events).filter(e=>e.cipa===cipa&&e.resultado==="Golo"&&((e.tipo+" "+e.zona)===z||e.tipo===z||(z==="CA"&&(e.tipo||"").startsWith("CA")))).length;
      return `<div class="kpiGrid">
        <div class="kpi" style="background:var(--lus)"><b>${pl.goals}</b><span>Golos</span></div>
        <div class="kpi" style="background:#15803d"><b>${eff}%</b><span>Eficácia</span></div>
        <div class="kpi" style="background:#7c3aed"><b>${pl.shots?(pl.xg/pl.shots).toFixed(2):"—"}</b><span>xG/remate</span></div>
        <div class="kpi" style="background:#b45309"><b>${ratingOf(pl.pts).toFixed(1).replace(".",",")}</b><span>Rating/jogo</span></div>
        <div class="kpi" style="background:var(--adv)"><b>${pl.perdas}</b><span>Perdas</span></div>
      </div>
      ${objectivo.golos?`<p class="hint">Objectivo golos ${escHtml(seasonSel)}: ${pl.goals}/${escHtml(objectivo.golos)}</p><div style="background:var(--border);border-radius:999px;height:18px;overflow:hidden"><div style="width:${Math.min(100,Math.round(100*pl.goals/objectivo.golos))}%;height:100%;background:#15803d"></div></div>`:""}
      ${objectivo.rating?`<p class="hint">Objectivo rating ${escHtml(seasonSel)}: ${ratingOf(pl.pts).toFixed(1).replace(".",",")} / ${escHtml(String(objectivo.rating).replace(".",","))}</p><div style="background:var(--border);border-radius:999px;height:18px;overflow:hidden"><div style="width:${Math.min(100,Math.round(100*ratingOf(pl.pts)/objectivo.rating))}%;height:100%;background:#b45309"></div></div>`:""}
      <p class="hint">Rating por 10 min: ${pl.ratingPer10!=null?pl.ratingPer10.toFixed(1).replace(".",",")+" ("+Math.round(pl.minutes)+" min)":"sem minutos suficientes (min. 5 min registados)"} · Pontos/jogo ${pl.ptsPerGame.toFixed(1)} em ${pl.gamesCount} jogo(s)</p>
      <p class="hint">Minutos registados: ${Math.floor(games.reduce((n,g)=>n+((g.minutesByCipa||{})[cipa]||(g.minutesByCipa||{})[a.nomeCurto]||0),0)/60)}' ${games.some(g=>(g.minutesByCipa||{})[cipa]||(g.minutesByCipa||{})[a.nomeCurto])?"":"(sem registo de minutos ainda)"}</p>
      <p class="hint">Forma recente (golos por jogo)</p><div class="formDots">${form}</div>
      ${vsBarHtml("Golos / Remates",pl.goals,Math.max(0,pl.shots-pl.goals))}
      ${vsBarHtml("xG / Perdas",Math.round(pl.xg*10)/10,pl.perdas)}
      <p class="hint">Rating por jogo</p><div class="formDots">${games.sort((x,y)=>String(x.date).localeCompare(String(y.date))).map(g=>{
        const ga=aggregateEvents([g]);const gp=ga.players[cipa];const r=gp?ratingOf(gp.pts):6.5;
        const col=r>=8?"#15803d":r>=7?"#65a30d":r>=6?"#f59e0b":"#b91c1c";
        return `<div class="formDot" style="background:${col};width:auto;padding:0 10px" title="${escHtml(g.date)} ${escHtml(g.oppName)}">${r.toFixed(1).replace(".",",")}</div>`;}).join("")}</div>
      <p class="hint">Onde remata e marca (golos/remates)</p>
      ${HandballCourt.shotZoneMapSvg(Object.fromEntries(zones.map(z=>{const n=zc(z),gl=zg(z);const e2=n?gl/n:0;
        return [z,{value:gl+"/"+n,bg:n?`hsl(${Math.round(e2*120)} 70% 72%)`:"var(--border)",title:z+": "+gl+" golos em "+n+" remates"}];})))}`;
    })()}
    <div class="row" style="margin:12px 0">
      <button id="perfilTabJogos" class="primary" style="flex:1;padding:14px">Histórico de jogos</button>
      <button id="perfilTabEquipas" style="flex:1;padding:14px">Histórico de equipas</button>
    </div>
    <div id="perfilHistJogos">${sections}</div>
    <h3>Dados FAP (oficial) — ${escHtml(escSel)} · ${escHtml(seasonSel)}</h3><p class="hint">${(()=>{const key=fapEscalaoKey(escSel);
      const escF=key&&fapData().escaloes?fapData().escaloes[key]:null;
      const fapSeason=escF?fapCollectionSeason(fapData(),escF):"";
      if(!escF||fapSeason!==seasonSel)
        return "Sem dados FAP recolhidos para "+escHtml(seasonSel)+
          (fapSeason?" (a coleccao FAP guardada e de "+escHtml(fapSeason)+", nao e apresentada como desta epoca). ":". ");
      const pl=(escF.equipas||[]).flatMap(t=>(t.plantel||[]).map(x=>({...x,equipa:t.nome}))).find(x=>String(x.cipa)===String(cipa));
      return pl?`Golos oficiais FAP em ${escHtml(seasonSel)}: <b>${escHtml(pl.golosFAP??0)}</b> (${escHtml(pl.equipa)} nº ${escHtml(pl.numero)}). `:
        "Sem registo FAP desta atleta neste escalão/época. ";})()}Os números acima são dados obtidos na app, só de ${escHtml(escSel)} · ${escHtml(seasonSel)}.</p>
    <div id="perfilHistEquipas" hidden><h3>Equipas onde jogou</h3>${equipasHist||'<p class="hint">Sem inscrições registadas.</p>'}</div>
  </div>`;
  const arb=$("athleteReportBtn"); if(arb)arb.onclick=()=>abrirRelatorios("",(inscSel&&inscSel.equipa)||(backTeam&&backTeam.team)||"",escSel,(inscSel&&inscSel.epoca)||seasonSel);
  const adb=$("athleteDeleteBtn"); if(adb)adb.onclick=async()=>{
    if(!await confirmarNaApp("Apagar esta atleta da app?\n\nRemove identidade, foto e objectivos e limpa nome/CIPA de eventos, planteis e treinos. Resultados e totais de equipa ficam."))return;
    if(!await confirmarNaApp("Confirmar outra vez: apagar atleta com tombstone sincronizado?"))return;
    const fotoApagar=a.fotoUrl;
    deleteAthleteWithTombstone(cipa);
    clearPhotoCacheUrls([fotoApagar]).catch(()=>{});
    fecharPerfil(); mostrarMensagem("Atleta apagada. Sincroniza com a Drive para propagar o tombstone."); };
  const posSel=$("perfilPosicao"); if(posSel)posSel.onchange=()=>{a.posicao=posSel.value;a.posicaoOrigem="manual";a.posicaoEditadaEm=new Date().toISOString();a.updatedAt=a.posicaoEditadaEm;save();};
  const og=$("perfilObjGolos"),or=$("perfilObjRating");
  if(og)og.onchange=()=>saveObjectivo("golos",Number(og.value)||null);
  if(or)or.onchange=()=>saveObjectivo("rating",Number(or.value)||null);
  document.querySelectorAll("[data-perfil-esc]").forEach(btn=>btn.onclick=()=>abrirPerfilJogadora(cipa,backTeam,btn.dataset.perfilEsc));
  const tabJogos=$("perfilTabJogos"),tabEquipas=$("perfilTabEquipas");
  tabJogos.onclick=()=>{$("perfilHistJogos").hidden=false;$("perfilHistEquipas").hidden=true;tabJogos.classList.add("primary");tabEquipas.classList.remove("primary");};
  tabEquipas.onclick=()=>{$("perfilHistJogos").hidden=true;$("perfilHistEquipas").hidden=false;tabEquipas.classList.add("primary");tabJogos.classList.remove("primary");};
  $("perfilOverlay").hidden=false;
}
function abrirPerfilEquipa(teamName,season,escalao){
  const games=ctx.store.games.filter(g=>g.finished&&!g.teste&&g.season===season&&g.escalao===escalao&&
    (HandballIdentity.sameTeamIdentity(g.teamName,teamName)||HandballIdentity.sameTeamIdentity(g.oppName,teamName)));
  const agg=aggregateEvents(games);
  const tHits=Object.values(agg.teams).filter(x=>HandballIdentity.sameTeamIdentity(x.name,teamName));
  const t=tHits.length?{...tHits[0],name:teamName}:null;
  if(t)for(const x of tHits.slice(1))for(const [k,v] of Object.entries(x))if(typeof v==="number")t[k]=(t[k]||0)+v;
  const rosterMap=new Map();
  Object.values(ctx.store.atletas||{}).flatMap(a=>(a.inscricoes||[]).map(i=>({...i,a})))
    .filter(i=>HandballIdentity.sameTeamIdentity(i.equipa,teamName)&&i.epoca===season&&i.escalao===escalao)
    .forEach(i=>{if(!rosterMap.has(i.a.cipa))rosterMap.set(i.a.cipa,i);});
  const fapKey2=fapEscalaoKey(escalao);
  const fapEscRaw=fapKey2&&fapData().escaloes?fapData().escaloes[fapKey2]:null;
  // Plantel FAP so da epoca pedida: coleccao corrente nao entra num
  // perfil de epoca antiga.
  const fapEsc2=fapEscRaw&&(!season||fapCollectionSeason(fapData(),fapEscRaw)===season)
    ? fapEscRaw : null;
  const fapTeam2=fapEsc2&&HandballIdentity.matchTeamIdentity(teamName,fapEsc2.equipas||[]).match;
  (fapTeam2&&fapTeam2.plantel||[]).forEach(pl=>{
    const exists=[...rosterMap.values()].some(i=>(pl.cipa&&String(i.a.cipa)===String(pl.cipa))||
      (Number(i.numero)===Number(pl.numero)&&HandballIdentity.athleteNameKey(i.a.nomeCurto)===HandballIdentity.athleteNameKey(pl.nomeCurto||pl.nome)));
    if(!exists)rosterMap.set(pl.cipa||(pl.numero+"|"+pl.nome),
      {equipa:fapTeam2.nome,epoca:season,escalao,numero:pl.numero,
       a:(pl.cipa&&ctx.store.atletas[pl.cipa])||{cipa:pl.cipa||"",nomeCurto:pl.nomeCurto||pl.nome,posicao:pl.posicao||""}});
  });
  const roster=[...rosterMap.values()].sort((x,y)=>x.numero-y.numero);
  const logoUrl=safeImageUrl(logoEquipaUrl(teamName,escalao,season)); const logo=logoUrl?`<img class="perfilLogo" src="${escHtml(logoUrl)}" alt="" referrerpolicy="no-referrer" data-img-fallback>`:"";
  $("perfilOverlay").innerHTML=`<div class="perfilCard">
    <div class="perfilTopo">${logo}<div style="flex:1"><h2 style="margin:0">${escHtml(teamName)}</h2>
    <p class="hint">${escHtml(escalao)} · ${escHtml(season)} · ${roster.length} atleta(s) no plantel</p></div>
    <button data-action="fechar-perfil" style="font-weight:800">Fechar</button></div>
    <p class="row"><button id="teamReportBtn" style="flex:1;padding:14px;font-weight:800">Relatórios / scouting desta equipa</button></p>
    <h3>Estatísticas acumuladas</h3>
    ${t?`<details class="detailBox"><summary>Acumulado — tabela completa</summary><div class="tableWrap"><table><tr><th>Jogos</th><th>V-E-D</th><th>GM</th><th>GS</th><th>Rem.</th><th>Efic.</th><th>xG total (n rem.)</th><th>Perdas</th><th>7m</th><th>Excl.</th><th>PACE s./jogo</th><th>PACE c./jogo</th></tr>
    <tr><td>${t.games}</td><td>${t.wins}-${t.draws}-${t.losses}</td><td>${t.goals}</td><td>${t.conceded}</td><td>${t.shots}</td>
    <td>${t.shots?Math.round(100*t.goals/t.shots)+"%":"—"}</td><td>${t.xg.toFixed(2)} (n=${t.shots})</td><td>${t.perdas+t.roubos}</td>
    <td>${t.seteGoals}/${t.seteShots}</td><td>${t.excl}</td><td>${t.games?(t.paceSimples/t.games).toFixed(1):"—"}</td>
    <td>${t.games?(t.paceCompleto/t.games).toFixed(1):"—"}</td></tr></table></div></details>`:'<p class="hint">Sem jogos terminados registados.</p>'}
    <h3>Profundidade por posição — ${escHtml(teamName)} ${escHtml(escalao)}</h3>
    <p class="hint">${["GR","Ponta Esq","Ponta Dir","Lateral Esq","Lateral Dir","Central","Pivot","Universal"].map(pos=>{
      const n=roster.filter(i=>ctx.HandballZerozero.effectivePosition(i.a,ctx.store.posicoesZerozero,i.a.cipa,escalao,
        {nome:i.a.nomeCurto,numero:i.numero,equipa:teamName}).posicao===pos).length;
      return pos+": "+n;}).join(" · ")} · Sem posição: ${roster.filter(i=>!ctx.HandballZerozero.effectivePosition(i.a,ctx.store.posicoesZerozero,i.a.cipa,escalao,{nome:i.a.nomeCurto,numero:i.numero,equipa:teamName}).posicao).length}</p>
    <h3>Plantel</h3>
    ${roster.map(i=>`<div class="gameRow"><span class="${i.a.cipa&&ctx.store.atletas[i.a.cipa]?"nomeClicavel":""}" ${i.a.cipa&&ctx.store.atletas[i.a.cipa]?`data-action="perfil-jogadora" data-cipa="${escHtml(i.a.cipa)}" data-team="${escHtml(teamName)}" data-season="${escHtml(season)}" data-escalao="${escHtml(escalao)}"`:""}>${fotoHtml(i.a.cipa,i.a.nomeCurto,false,escalao)}<b>${escHtml(i.numero)}</b> ${escHtml(i.a.nomeCurto)} · <span class="hint">${escHtml(ctx.HandballZerozero.positionLabel(i.a,ctx.store.posicoesZerozero,i.a.cipa,escalao,{nome:i.a.nomeCurto,numero:i.numero,equipa:teamName}))}</span></span></div>`).join("")||'<p class="hint">Plantel por carregar na base.</p>'}
    <h3>Jogos</h3>
    ${games.sort((x,y)=>String(y.date).localeCompare(String(x.date))).map(g=>`<div class="gameRow nomeClicavel" data-action="abrir-jogo" data-id="${escHtml(g.id)}"><span>${escHtml(g.date)} · ${escHtml(g.jornada||"")} · ${escHtml(g.teamName)} ${scoreOf(g).join("–")} ${escHtml(g.oppName)}</span><span class="hint">${g.events.length} eventos ›</span></div>`).join("")||'<p class="hint">Sem jogos.</p>'}
  </div>`;
  const trb=$("teamReportBtn"); if(trb)trb.onclick=()=>abrirRelatorios("",teamName,escalao,season);
  $("perfilOverlay").hidden=false;
}
function ratingOf(pts){return Math.max(4,Math.min(10,6.5+(pts-100)/18));}
function ratingHtml(pts){const r=ratingOf(pts);const col=r>=8?"#15803d":r>=7?"#65a30d":r>=6?"#f59e0b":"#b91c1c";
  return `<span style="background:${col};color:#fff;font-weight:900;border-radius:8px;padding:3px 8px">${r.toFixed(1).replace(".",",")}</span>`;}
function vsBarHtml(label,a,b){
  const total=a+b||1,pa=Math.round(100*a/total);
  const fmt=v=>Number.isInteger(v)?v:String(v.toFixed(2)).replace(".",",");
  return `<div class="vsBar"><div class="labels"><span>${fmt(a)}</span><span>${escHtml(label)}</span><span>${fmt(b)}</span></div>
  <div class="vsTrack"><div class="vsL" style="width:${pa}%">${pa}%</div><div class="vsA" style="width:${100-pa}%">${100-pa}%</div></div></div>`;
}
function abrirJogo(id,backCipa){
  const g=ctx.store.games.find(x=>x.id===id); if(!g)return;
  const agg=aggregateEvents([g]);
  const rows=Object.values(agg.teams).map(t=>`<tr><td>${escHtml(t.name)}</td><td>${t.goals}</td><td>${t.shots}</td>
    <td>${t.shots?Math.round(100*t.goals/t.shots)+"%":"—"}</td><td>${t.xg.toFixed(2)} (n=${t.shots})</td>
    <td>${t.perdas+t.roubos}</td><td>${t.seteGoals}/${t.seteShots}</td><td>${t.excl}</td>
    <td>${t.paceSimples}</td><td>${t.paceCompleto}</td></tr>`).join("");
  const players=Object.values(agg.players).sort((a,b)=>b.pts-a.pts).map(pl=>
    `<tr data-team="${escHtml(pl.team)}"><td><span class="nomeClicavel" data-action="perfil-jogadora" data-cipa="${escHtml(pl.cipa)}" data-escalao="${escHtml(g.escalao)}">${fotoHtml(pl.cipa,pl.name,false,g.escalao)}${escHtml(pl.team)} · ${escHtml(pl.numero)} ${escHtml(pl.name)}</span></td>
     <td>${escHtml(ctx.HandballZerozero.positionLabel(pl.cipa&&ctx.store.atletas[pl.cipa],ctx.store.posicoesZerozero,pl.cipa,g.escalao,{nome:pl.name,numero:pl.numero,equipa:pl.team}))}</td><td>${ratingHtml(pl.pts)}</td><td>${pl.goals}</td><td>${pl.shots}</td><td>${pl.xg.toFixed(2)} (n=${pl.shots})</td><td>${pl.perdas}</td><td>${pl.pts.toFixed(1)}</td></tr>`).join("");
  const timeline=[...g.events].map((e,i)=>({e,i})).sort((a,b)=>(a.e.parte||1)-(b.e.parte||1)||a.e.t-b.e.t).map(({e,i})=>
    `<div class="gameRow"><span>${e.parte||1}.ª parte · ${fmtClock(e.t)} · ${escHtml(e.equipa==="MinhaEquipa"?g.teamName:g.oppName)} · ${escHtml(e.numero??"")} ${escHtml(e.jogadora??"")} · <b>${escHtml(e.resultado)}</b>${e.tipo?" · "+escHtml(e.tipo)+(e.zona?" "+escHtml(e.zona):""):""}${e.zonaBaliza?" · baliza "+escHtml(e.zonaBaliza):""}${e.jogada?" · jogada "+escHtml(e.jogada):""}${e.situacao?" · "+escHtml(e.situacao):""}${videoLinkHtml(g,e)}</span><button class="chip" data-finished-edit="${i}">Editar</button></div>`).join("");
  $("perfilOverlay").innerHTML=`<div class="perfilCard">
    ${backCipa?`<p><button data-action="perfil-jogadora" data-cipa="${escHtml(backCipa)}" style="font-weight:800">← Retroceder para a jogadora</button></p>`:""}
    <div class="perfilTopo"><div style="flex:1"><span class="screenEyebrow" style="color:var(--hm-muted)">Jogo terminado</span><h2 style="margin:0">Porque acabou assim?</h2></div>
    <button data-action="fechar-perfil" style="font-weight:800">Fechar</button></div>
    <div class="gameScoreHero"><div class="teams">${escHtml(g.teamName)} <span class="hint">x</span> ${escHtml(g.oppName)}</div>
    <div class="scoreBig"><span style="color:var(--lus)">${scoreOf(g)[0]}</span>–<span style="color:var(--adv)">${scoreOf(g)[1]}</span></div>
    <div class="metaChips"><span>${escHtml(g.date)}</span><span>${escHtml(g.jornada||"sem jornada")}</span><span>${escHtml(g.escalao)}</span><span>${escHtml(g.competition)}</span><span>${g.events.length} eventos</span></div></div>
    <p class="row"><button id="gameReportBtn" style="flex:1;padding:14px;font-weight:800">Relatório deste jogo</button></p>
    <div class="innerTabs" role="tablist" aria-label="Secções do jogo">
      <button class="primary" data-game-tab="resumo">Resumo</button>
      <button data-game-tab="jogadoras">Jogadoras</button>
      <button data-game-tab="mapas">Mapas</button>
      <button data-game-tab="eventos">Eventos</button>
      <button data-game-tab="fap">FAP</button>
    </div>
    <section data-game-section="resumo"><h3>Confronto visual</h3>
    ${(()=>{const ts=Object.values(agg.teams);const A=ts[0]||{},B=ts[1]||{};
      const zones=["Ponta Esq","Penetração Esq","Penetração Centro","Penetração Dir","Ponta Dir","Pivot Esq","Pivot Centro","Pivot Dir","6m Esq","6m Centro","6m Dir","9m Esq","9m Centro","9m Dir","CA","7m","BA"];
      const shotMapHtml=(teamKey,teamName)=>{
        const zc=z=>g.events.filter(e=>e.equipa===teamKey&&SHOT_RESULTS.includes(e.resultado)&&((e.tipo+" "+e.zona)===z||e.tipo===z||(z==="CA"&&(e.tipo||"").startsWith("CA")))).length;
        const zg=z=>g.events.filter(e=>e.equipa===teamKey&&e.resultado==="Golo"&&((e.tipo+" "+e.zona)===z||e.tipo===z||(z==="CA"&&(e.tipo||"").startsWith("CA")))).length;
        return `<div><h3>Mapa de remates ${escHtml(teamName)} (golos/remates)</h3>${HandballCourt.shotZoneMapSvg(Object.fromEntries(zones.map(z=>{const n=zc(z),gl=zg(z);const eff=n?gl/n:0;
          return [z,{value:gl+"/"+n,bg:n?`hsl(${Math.round(eff*120)} 70% 72%)`:"var(--border)",title:z+": "+gl+" golos em "+n+" remates"}];})))}</div>`;};
      const goalHeatHtml=(teamKey,teamName)=>{
        const oppKey=teamKey==="MinhaEquipa"?"Adversário":"MinhaEquipa";
        const faced=g.events.filter(e=>e.equipa===oppKey&&["Golo","Defesa"].includes(e.resultado));
        const withZone=faced.filter(e=>e.zonaBaliza);
        const gz=["Alto Esq","Alto Centro","Alto Dir","Meio Esq","Meio Centro","Meio Dir","Baixo Esq","Baixo Centro","Baixo Dir"];
        return `<div><h3>Baliza ${escHtml(teamName)} — golos sofridos / defesas por zona</h3>
          ${withZone.length?HandballCourt.goalSvg(Object.fromEntries(gz.map(z=>{const gl=withZone.filter(e=>e.zonaBaliza===z&&e.resultado==="Golo").length;
            const df=withZone.filter(e=>e.zonaBaliza===z&&e.resultado==="Defesa").length;
            const bg=(gl+df)?`hsl(${Math.round((df/(gl+df))*120)} 70% 72%)`:"var(--border)";
            return [z,{value:gl+"/"+df,bg,title:z+": "+gl+" golos sofridos / "+df+" defesas"}];})))
          :'<p class="hint">Sem zona da baliza registada neste jogo.</p>'}
          <p class="hint">Zona da baliza em ${withZone.length} de ${faced.length} remates enquadrados sofridos${faced.length-withZone.length?" · "+(faced.length-withZone.length)+" sem zona registada (dados antigos ou saltado, não inventado)":""}.</p></div>`;};
      const playSummaryHtml=()=>{
        const rows={};
        g.events.filter(e=>e.jogada).forEach(e=>{rows[e.jogada]=rows[e.jogada]||{ev:0,g:0,rem:0,perd:0};
          rows[e.jogada].ev++; if(e.resultado==="Golo")rows[e.jogada].g++;
          if(SHOT_RESULTS.includes(e.resultado))rows[e.jogada].rem++;
          if(["Perda Bola","Falha Técnica","Roubo Sofrido"].includes(e.resultado))rows[e.jogada].perd++;});
        const ks=Object.keys(rows);
        return ks.length?`<h3>Jogadas ofensivas registadas</h3>${ks.map(k=>`<div class="gameRow"><span><b>${escHtml(k)}</b></span><span>${rows[k].g} golos · ${rows[k].rem} remates · ${rows[k].perd} perdas · ${rows[k].ev} eventos</span></div>`).join("")}`:"";};
      const blocks=Array.from({length:12},(_,i)=>{const lo=i*300,hi=lo+300;
        return [g.events.filter(e=>e.equipa==="MinhaEquipa"&&e.resultado==="Golo"&&e.t>=lo&&e.t<hi).length,
                g.events.filter(e=>e.equipa==="Adversário"&&e.resultado==="Golo"&&e.t>=lo&&e.t<hi).length];});
      const maxB=Math.max(1,...blocks.flat());
      return vsBarHtml("Golos",A.goals||0,B.goals||0)+vsBarHtml("Remates",A.shots||0,B.shots||0)
        +vsBarHtml("xG",A.xg||0,B.xg||0)
        +vsBarHtml("Perdas (menos é melhor)",A.perdas+A.roubos||0,B.perdas+B.roubos||0)
        +`</section><section data-game-section="mapas" hidden><h3>Golos por bloco de 5 minutos</h3><div class="blocksChart">${blocks.map((bl,i)=>`<div class="blockCol"><span class="hint">${bl[0]}-${bl[1]}</span><div class="blockBarL" style="height:${Math.round(70*bl[0]/maxB)}px"></div><div class="blockBarA" style="height:${Math.round(70*bl[1]/maxB)}px"></div><span class="hint">${i*5}'</span></div>`).join("")}</div>`
        +(()=>{let gd=0,xd=0;const pts=blocks.map((bl,i)=>{gd+=bl[0]-bl[1];
        const lo=i*300,hi=lo+300;
        xd+=g.events.filter(e=>e.t>=lo&&e.t<hi&&SHOT_RESULTS.includes(e.resultado))
          .reduce((n,e)=>n+(e.equipa==="MinhaEquipa"?1:-1)*(xgOf(e)||0),0);
        return {gd,xd};});
      const max=Math.max(3,...pts.map(x=>Math.abs(x.gd)),...pts.map(x=>Math.abs(x.xd)));
      const X=i=>30+i*(540/11),Y=v=>80-(v/max)*65;
      const line=key=>pts.map((x,i)=>`${X(i)},${Y(x[key])}`).join(" ");
      return `<h3>Momentum — diferença de golos e xG acumulado</h3>
      <svg viewBox="0 0 600 170" style="background:var(--card);border:1px solid var(--border);border-radius:12px">
      <line x1="30" y1="80" x2="570" y2="80" stroke="var(--border)" stroke-width="2"/>
      <line x1="300" y1="10" x2="300" y2="150" stroke="var(--border)" stroke-dasharray="4"/>
      <polyline points="${line("gd")}" fill="none" stroke="var(--lus)" stroke-width="4"/>
      <polyline points="${line("xd")}" fill="none" stroke="#7c3aed" stroke-width="3" stroke-dasharray="7 4"/>
      ${pts.map((x,i)=>`<circle cx="${X(i)}" cy="${Y(x.gd)}" r="5" fill="var(--lus)"><title>${i*5}' dif. golos ${x.gd}</title></circle>`).join("")}
      <text x="34" y="164" fill="var(--muted)" font-size="13">0'</text>
      <text x="288" y="164" fill="var(--muted)" font-size="13">intervalo</text>
      <text x="545" y="164" fill="var(--muted)" font-size="13">60'</text></svg>
      <p class="hint"><span style="color:var(--lus);font-weight:900">—</span> diferença de golos · <span style="color:#7c3aed;font-weight:900">- -</span> diferença de xG acumulado. Acima da linha, ${escHtml(g.teamName)} por cima.</p>`;})()
      +`<div class="mapsGrid">${shotMapHtml("MinhaEquipa",g.teamName)}${shotMapHtml("Adversário",g.oppName)}</div>`
      +`<div class="mapsGrid">${goalHeatHtml("MinhaEquipa",g.teamName)}${goalHeatHtml("Adversário",g.oppName)}</div>`
      +playSummaryHtml()+fase4MapasHtml()+fase5Html(g);
    })()}</section>
    <section data-game-section="resumo"><details class="detailBox"><summary>Confronto — tabela completa</summary><div class="tableWrap"><table><tr><th>Equipa</th><th>Golos</th><th>Rem.</th><th>Efic.</th><th>xG total (n rem.)</th><th>Perdas</th><th>7m</th><th>Excl.</th><th>PACE s.</th><th>PACE c.</th></tr>${rows}</table></div></details>
    ${possessionHtml(g)}</section>
    <section data-game-section="jogadoras" hidden><h3>Jogadoras</h3>
    <div class="row" style="margin:8px 0">
      <button class="primary" data-player-tab="geral" style="flex:1;padding:12px">Geral</button>
      <button data-player-tab="${escHtml(g.teamName)}" style="flex:1;padding:12px">${escHtml(g.teamName)}</button>
      <button data-player-tab="${escHtml(g.oppName)}" style="flex:1;padding:12px">${escHtml(g.oppName)}</button>
    </div>
    <details class="detailBox"><summary>Tabela completa das jogadoras</summary><div class="tableWrap"><table id="gamePlayersTable"><tr><th>Jogadora</th><th>Posição</th><th>Rating</th><th>G</th><th>Rem.</th><th>xG total (n rem.)</th><th>Perd.</th><th>Pontos/jogo</th></tr>${players}</table></div></details></section>
    <section data-game-section="eventos" hidden>${videoSectionHtml(g)}${defensiveReviewHtml(g)}<h3>Timeline</h3>${timeline||'<p class="hint">Sem eventos.</p>'}</section>
    <section data-game-section="fap" hidden>${reconciliationHtml(g)}${fapHistoricoHtml(g.teamName,g.escalao,g.season)}${fapHistoricoHtml(g.oppName,g.escalao,g.season)}</section>
  </div>`;
  $("perfilOverlay").hidden=false;$("perfilOverlay").scrollTop=0;
  const grb=$("gameReportBtn"); if(grb)grb.onclick=()=>abrirRelatorios(g.id,g.oppName,g.escalao,g.season);
  bindFase4(g); bindFase5(g);
  document.querySelectorAll("[data-finished-edit]").forEach(btn=>btn.onclick=()=>{
    const sec=document.querySelector('[data-game-section="eventos"]');
    callModule("openEventEditor",+btn.dataset.finishedEdit,{game:g,container:sec,
      onDone:()=>{abrirJogo(g.id,backCipa);const b=document.querySelector('[data-game-tab="eventos"]');if(b)b.click();}});});
  bindVideoSection(g,()=>{abrirJogo(g.id,backCipa);const b=document.querySelector('[data-game-tab="eventos"]');if(b)b.click();});
  bindDefensiveReview(g,()=>{abrirJogo(g.id,backCipa);const b=document.querySelector('[data-game-tab="eventos"]');if(b)b.click();});
  bindReconciliation(g,()=>{abrirJogo(g.id,backCipa);const b=document.querySelector('[data-game-tab="fap"]');if(b)b.click();});
  document.querySelectorAll("[data-game-tab]").forEach(btn=>btn.onclick=()=>{
    document.querySelectorAll("[data-game-tab]").forEach(b=>b.classList.toggle("primary",b===btn));
    document.querySelectorAll("[data-game-section]").forEach(sec=>sec.hidden=sec.dataset.gameSection!==btn.dataset.gameTab);
  });
  document.querySelectorAll("[data-player-tab]").forEach(btn=>btn.onclick=()=>{
    document.querySelectorAll("[data-player-tab]").forEach(b=>b.classList.toggle("primary",b===btn));
    document.querySelectorAll("#gamePlayersTable tr[data-team]").forEach(tr=>{
      tr.style.display=(btn.dataset.playerTab==="geral"||tr.dataset.team===btn.dataset.playerTab)?"":"none";});
  });
}
export const api = registerModule("04-jogos-equipas-perfis.mjs", { renderGames, renderTimers, nomeCurto, fotoHtml, fecharPerfil, abrirPerfilJogadora, abrirPerfilEquipa, ratingOf, ratingHtml, vsBarHtml, abrirJogo });
export { renderGames, renderTimers, nomeCurto, fotoHtml, fecharPerfil, abrirPerfilJogadora, abrirPerfilEquipa, ratingOf, ratingHtml, vsBarHtml, abrirJogo };
