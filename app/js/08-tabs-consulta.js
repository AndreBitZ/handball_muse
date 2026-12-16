// handball_muse modulo 08-tabs-consulta.js - Abas, catalogo, agregados, filtros e ecras de consulta/criacao.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
"use strict";
// Cinco abas com bloqueio Ao vivo.
let currentTab = "inicio";
let selectedGameId = null;
const TABS = ["inicio","live","jogos","equipas","jogadoras","relatorios","definicoes"];
function teamCatalog(){
  const map=new Map();
  const add=(name,season,escalao,competition)=>{
    if(!name) return;
    const key=[season||"",escalao||"",slugId(name)].join("|");
    if(!map.has(key)) map.set(key,{id:slugId(name),name,season:season||"",escalao:escalao||"",competition:competition||""});
  };
  (store.equipas||[]).forEach(t=>add(t.name,t.season,t.escalao,t.competition));
  store.games.forEach(g=>{ classifyGame(g);
    add(g.teamName,g.season,g.escalao,g.competition);
    add(g.oppName,g.season,g.escalao,g.competition);
  });
  Object.values(store.atletas||{}).forEach(a=>(a.inscricoes||[]).forEach(i=>add(i.equipa,i.epoca,i.escalao,i.campeonato)));
  Object.values((store.fap&&store.fap.escaloes)||{}).forEach(esc=>(esc.equipas||[]).forEach(t=>add(t.nome,"",esc.escalao||"",esc.competicao||"")));
  return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
function rosterForTeam(team,season,escalao){
  const byCipa=new Map();
  Object.values(store.atletas||{}).forEach(a=>{
    const ins=(a.inscricoes||[]).filter(i=>i.equipa===team&&i.epoca===season&&i.escalao===escalao)
      .sort((x,y)=>String(y.data||"").localeCompare(String(x.data||"")))[0];
    if(ins) byCipa.set(a.cipa,[ins.numero,a.nomeCurto,a.cipa]);
  });
  if(byCipa.size) return [...byCipa.values()].sort((a,b)=>a[0]-b[0]);
  for(const esc of Object.values((store.fap&&store.fap.escaloes)||{})){
    const t=(esc.equipas||[]).find(x=>x.nome===team);
    if(t&&(t.plantel||[]).length) return t.plantel.map(pl=>pl.cipa?[pl.numero,pl.nomeCurto||pl.nome,pl.cipa]:[pl.numero,pl.nomeCurto||pl.nome]).sort((a,b)=>a[0]-b[0]);
  }
  const last=[...store.games].filter(g=>g.season===season&&g.escalao===escalao&&
    (g.teamName===team||g.oppName===team)).sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
  if(last) return JSON.parse(JSON.stringify(last.teamName===team?last.rosters.MinhaEquipa:last.rosters["Adversário"]));
  return [];
}
function aggregateEvents(games){games=games.filter(g=>!g.teste);
  const teams={}, players={}, goalkeepers={};
  const blankTeam=name=>({name,games:0,wins:0,draws:0,losses:0,goals:0,conceded:0,shots:0,xg:0,
    perdas:0,roubos:0,faltas:0,seteWon:0,seteShots:0,seteGoals:0,excl:0,paceSimples:0,paceCompleto:0});
  games.forEach(g=>{
    classifyGame(g);
    const sides=[["MinhaEquipa",g.teamName],["Adversário",g.oppName]];
    const score={MinhaEquipa:0,"Adversário":0};
    g.events.forEach(e=>{ if(e.resultado==="Golo") score[e.equipa]++; });
    sides.forEach(([side,name])=>{
      const t=teams[name]=teams[name]||blankTeam(name); t.games++;
      const other=side==="MinhaEquipa"?"Adversário":"MinhaEquipa";
      if(score[side]>score[other])t.wins++; else if(score[side]<score[other])t.losses++; else t.draws++;
      t.goals+=score[side]; t.conceded+=score[other];
    });
    const exclByPlayer={};
    g.events.forEach(e=>{
      const teamName=e.equipa==="MinhaEquipa"?g.teamName:g.oppName;
      const t=teams[teamName];
      if(SHOT_RESULTS.includes(e.resultado)){ t.shots++; t.xg+=xgOf(e)||0;
        if(e.tipo==="7m"){t.seteShots++; if(e.resultado==="Golo")t.seteGoals++;} }
      if(["Perda Bola","Falha Técnica"].includes(e.resultado))t.perdas++;
      if(e.resultado==="Roubo Sofrido")t.roubos++;
      if(e.resultado==="Falta Sofrida")t.faltas++;
      if(e.resultado==="7m")t.seteWon++;
      if(["Exclusão 2'","Desqualificação"].includes(e.resultado))t.excl++;
      if(SHOT_RESULTS.includes(e.resultado)||["Perda Bola","Falha Técnica","Roubo Sofrido"].includes(e.resultado))t.paceSimples++;
      if(!["Time-out","Exclusão 2'","Desqualificação"].includes(e.resultado))t.paceCompleto++;
      if(e.jogadora){
        const key=e.cipa||(teamName+"|"+e.numero+"|"+e.jogadora);
        const p=players[key]=players[key]||{key,cipa:e.cipa||"",name:e.jogadora,team:teamName,
          numero:e.numero,games:new Set(),events:0,goals:0,shots:0,xg:0,perdas:0,faltas:0,sete:0,excl:0,pts:100};
        p.games.add(g.id); p.team=teamName; p.numero=e.numero; p.name=e.jogadora;
        const exclKey=g.id+"|"+key; exclByPlayer[exclKey]=exclByPlayer[exclKey]||0;
        p.pts+=pointsOf(e,exclByPlayer[exclKey]);
        if(e.resultado==="Exclusão 2'"){exclByPlayer[exclKey]++;p.excl++;}
        if(e.resultado==="Desqualificação")p.excl++;
        if(e.resultado!=="Time-out")p.events++;
        if(SHOT_RESULTS.includes(e.resultado)){p.shots++;p.xg+=xgOf(e)||0;if(e.resultado==="Golo")p.goals++;}
        if(["Perda Bola","Falha Técnica","Roubo Sofrido"].includes(e.resultado))p.perdas++;
        if(e.resultado==="Falta Sofrida")p.faltas++;
        if(e.resultado==="7m")p.sete++;
      }
      if(["Golo","Defesa"].includes(e.resultado)){
        const grName=e.equipa==="MinhaEquipa"?e.grAdv:e.gr;
        const grTeam=e.equipa==="MinhaEquipa"?g.oppName:g.teamName;
        if(grName){
          const key=grTeam+"|"+grName;
          const gr=goalkeepers[key]=goalkeepers[key]||{name:grName,team:grTeam,faced:0,saves:0,conceded:0,xgFaced:0};
          gr.faced++; gr.xgFaced+=xgOf(e)||0;
          if(e.resultado==="Defesa")gr.saves++; else gr.conceded++;
        }
      }
    });
  });
  return {teams,players,goalkeepers};
}
function filterValues(prefix){
  return {season:$(prefix+"Season").value,escalao:$(prefix+"Escalao").value,
    competition:$(prefix+"Competition").value};
}
function filteredGames(prefix,finishedOnly){
  const f=filterValues(prefix);
  return store.games.filter(g=>{ classifyGame(g);
    return (!finishedOnly||g.finished) &&
      (!f.season||g.season===f.season)&&(!f.escalao||g.escalao===f.escalao)&&
      (!f.competition||g.competition===f.competition);
  }).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
}
function filterHtml(prefix){
  const seasons=[...new Set(store.games.map(g=>g.season).concat("2026-27"))].sort().reverse();
  const escaloes=["Sénior Feminino","Sub18 Feminino","Sub16 Feminino","Sénior Masculino","Sub18 Masculino","Sub16 Masculino"];
  const defEsc=game&&game.escalao?game.escalao:"Sénior Feminino";
  const compsFor=esc=>[...new Set(store.games.filter(g=>g.escalao===esc).map(g=>g.competition)
    .concat(COMPETITIONS[esc]?[COMPETITIONS[esc]]:[]))];
  const comps=compsFor(defEsc);
  setTimeout(()=>{const e=$(prefix+"Escalao"),c=$(prefix+"Competition");if(!e||!c)return;
    e.addEventListener("change",()=>{const cur=c.value;
      c.innerHTML=`<option value="">Todos os campeonatos</option>`+compsFor(e.value).map(x=>`<option ${x===cur?"selected":""}>${x}</option>`).join("");});
  },0);
  return `<div class="filters">
    <select id="${prefix}Season"><option value="">Todas as épocas</option>${seasons.map(x=>`<option ${x==="2026-27"?"selected":""}>${x}</option>`).join("")}</select>
    <select id="${prefix}Escalao">${escaloes.map(x=>`<option ${x===defEsc?"selected":""}>${x}</option>`).join("")}</select>
    <select id="${prefix}Competition"><option value="">Todos os campeonatos</option>${comps.map(x=>`<option>${x}</option>`).join("")}</select>
  </div>`;
}
function scoreOf(g){
  return [g.events.filter(e=>e.equipa==="MinhaEquipa"&&e.resultado==="Golo").length,
          g.events.filter(e=>e.equipa==="Adversário"&&e.resultado==="Golo").length];
}
function renderSettingsTab(){
  const card=$("driveCard");
  $("panel-definicoes").innerHTML=`<section class="card"><h2>Definições</h2>
    <p class="hint">Google Drive, backup, importação e diagnóstico ficam aqui, fora do fluxo de jogo.</p>
    <div id="settingsDriveSlot"></div>
    <h3>Snapshot antes de migração</h3>
    <p class="hint" id="snapshotInfo"></p>
    <p class="row"><button id="snapshotDownloadBtn">Descarregar snapshot pré-migração</button>
    <button id="snapshotRestoreBtn">Restaurar snapshot pré-migração</button></p>
    <h3>Diagnóstico</h3>
    <p class="hint">Versão v5.0.0 · ${store.games.length} jogo(s) · ${store.games.reduce((n,g)=>n+g.events.length,0)} eventos · ${Object.keys(store.atletas||{}).length} atletas · armazenamento: localStorage + IndexedDB (espelho) + Drive (base canónica).</p>
    </section>`;
  if(card)$("settingsDriveSlot").appendChild(card);
  const snapRaw=localStorage.getItem("muse_andebol_snapshot_antes_migracao");
  let snap=null; try{snap=snapRaw?JSON.parse(snapRaw):null;}catch(e){}
  $("snapshotInfo").textContent=snap?
    ("Snapshot guardado em "+new Date(snap.savedAt).toLocaleString("pt-PT")+
     " ("+snap.fromVersion+" → "+snap.toVersion+"). Descarregável e restaurável; restaurar não apaga a cópia actual, que fica guardada como backup antes do restauro."):
    "Ainda sem snapshot de migração neste aparelho. É criado automaticamente, datado, antes de qualquer mudança de formato/versão.";
  $("snapshotDownloadBtn").disabled=!snap;
  $("snapshotRestoreBtn").disabled=!snap;
  $("snapshotDownloadBtn").onclick=()=>{ if(!snap)return;
    download("handball_muse_snapshot_pre_migracao_"+snap.savedAt.slice(0,16).replace("T","_").replace(":","")+".json",
      JSON.stringify({schema:"handball_muse_local_backup",version:1,exportedAt:new Date().toISOString(),
        appVersion:APP_VERSION,snapshot:{savedAt:snap.savedAt,fromVersion:snap.fromVersion,toVersion:snap.toVersion},
        store:JSON.parse(snap.raw)},null,2),"application/json"); };
  $("snapshotRestoreBtn").onclick=()=>{ if(!snap)return;
    restoreStore(JSON.parse(snap.raw),"o snapshot pré-migração de "+new Date(snap.savedAt).toLocaleString("pt-PT")); };
  renderDrive();
}
function renderCreateTab(){
  const existingDriveCard=$("driveCard");
  if(existingDriveCard)existingDriveCard.remove();
  const teams=teamCatalog();
  const names=[...new Set(teams.map(t=>t.name))];
  const finished=store.games.filter(g=>g.finished&&!g.teste).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const last=finished[0];
  const baseVazia=!store.games.length && !Object.keys(store.atletas||{}).length &&
    !(store.fap && store.fap.escaloes && Object.keys(store.fap.escaloes).length);
  $("panel-inicio").innerHTML=`
  ${baseVazia?`<section class="card" style="border:2px solid #b45309"><h2>Base vazia neste aparelho</h2>
    <p><b>Sincroniza com a Drive antes de criar o jogo</b> para carregar equipas, plantéis e dados FAP,
    ou escreve as equipas e os plantéis à mão ao criar o jogo. A app não traz dados de equipa nenhuma embutidos:
    só tem o que estiver neste aparelho ou vier da Drive.</p>
    <p class="row"><button class="primary" id="emptySyncBtn" style="flex:1;padding:14px">Ir sincronizar com a Drive</button></p>
  </section>`:""}
  <section class="card"><h2>Início</h2>
    <div class="dashGrid">
      <div class="dashCard"><span class="hint">Jogos na base</span><b>${store.games.filter(g=>!g.teste).length}</b><span class="hint">${store.games.filter(g=>!g.teste).reduce((n,g)=>n+g.events.length,0)} eventos registados (teste excluído)</span></div>
      <div class="dashCard"><span class="hint">Atletas com CIPA</span><b>${Object.keys(store.atletas||{}).length}</b><span class="hint">${Object.values(store.atletas||{}).filter(a=>a.fotoUrl).length} com foto FPA</span></div>
      <div class="dashCard"><span class="hint">Último jogo</span><b>${last?scoreOf(last).join("–"):"—"}</b><span class="hint">${last?last.date+" · "+last.teamName+" x "+last.oppName:"Sem jogos terminados"}</span></div>
      <div class="dashCard"><span class="hint">Sincronização Drive</span><b>${driveConfig.lastSync?"✓":"○"}</b><span class="hint">${driveConfig.lastSync||"ainda não confirmada"}${store.pendingDriveSync?" · alterações por enviar":""}</span></div>
    </div>
  </section>
  <section class="card"><h2>Criar jogo</h2>
    <p class="hint">Equipas e plantéis vêm da base de dados sincronizada da Drive. Ao criar, abre logo o Ao vivo e bloqueia as outras abas.</p>
    <div class="filters">
      <input id="createSeason" value="${seasonOf(new Date().toISOString().slice(0,10))}" placeholder="Época">
      <select id="createEscalao"><option>Sénior Feminino</option><option>Sub18 Feminino</option><option>Sub16 Feminino</option><option>Sénior Masculino</option><option>Sub18 Masculino</option><option>Sub16 Masculino</option></select>
      <input id="createCompetition" list="createCompetitionList" placeholder="Campeonato"><datalist id="createCompetitionList">${[...new Set(store.games.map(g=>g.competition).filter(Boolean))].map(c=>`<option value="${c}">`).join("")}</datalist>
      <input id="createJornada" placeholder="Jornada">
      <input id="createDate" type="date" value="${new Date().toISOString().slice(0,10)}">
      <input id="createFpa" placeholder="Jogo FPA: número / ID">
    </div>
    <div class="filters" style="margin-top:8px">
      <input id="createHome" list="createTeamList" value="${store.minhaEquipa||""}" placeholder="A minha equipa"><datalist id="createTeamList">${names.map(n=>`<option value="${n}">`).join("")}</datalist>
      <input id="createAway" list="createTeamList" placeholder="Adversário">
      <input id="createNewTeam" placeholder="Nova equipa, se não existir">
      <button id="createTeamBtn">Criar equipa na base</button>
    </div>
    <div id="createRosterPreview" class="hint" style="margin:10px 0"></div>
    <button id="createGameBtn" class="primary" style="width:100%;padding:18px;font-size:18px">Criar jogo e abrir Ao vivo</button>
  </section>`;
  if(existingDriveCard){const slot=document.createElement("div");slot.style.display="none";slot.appendChild(existingDriveCard);document.body.appendChild(slot);}
  const preview=()=>{
    const season=$("createSeason").value,esc=$("createEscalao").value;
    const home=$("createHome").value.trim(),away=$("createAway").value.trim();
    const rh=rosterForTeam(home,season,esc),ra=rosterForTeam(away,season,esc);
    $("createRosterPreview").innerHTML=
      `<b>${home}:</b> ${rh.length} atleta(s) na base · <b>${away}:</b> ${ra.length} atleta(s) na base.`+
      (rh.length&&ra.length?" Plantéis serão carregados por CIPA.":" Plantel em falta será editável no Ao vivo antes do apito.");
  };
  ["createSeason","createEscalao","createHome","createAway"].forEach(id=>$(id).onchange=preview);
  preview();
  const esb=$("emptySyncBtn"); if(esb)esb.onclick=()=>{setTab("definicoes");
    const dd=$("driveDetails"); if(dd)dd.open=true; renderDrive();};
  $("createTeamBtn").onclick=()=>{
    const name=$("createNewTeam").value.trim(); if(!name)return alert("Escreve o nome da nova equipa.");
    store.equipas=store.equipas||[];
    const rec={id:slugId(name),name,season:$("createSeason").value,escalao:$("createEscalao").value,
      competition:$("createCompetition").value};
    if(!store.equipas.some(t=>t.id===rec.id&&t.season===rec.season&&t.escalao===rec.escalao))
      store.equipas.push(rec);
    save(); renderCreateTab(); renderTabs();
    alert("Equipa criada na base local e marcada para sincronizar com a Drive: "+name);
  };
  $("createGameBtn").onclick=()=>{
    const season=$("createSeason").value,esc=$("createEscalao").value;
    const home=$("createHome").value.trim(),away=$("createAway").value.trim();
    if(!home||!away)return alert("Escreve as duas equipas, ou sincroniza com a Drive para as carregar.");
    if(home===away)return alert("As duas equipas têm de ser diferentes.");
    const jornada=($("createJornada").value.match(/\d+/)||[""])[0];
    const g=newGame(home+" x "+away+(jornada?" — J"+String(+jornada).padStart(2,"0"):""));
    Object.assign(g,{season,escalao:esc,teamName:home,oppName:away,
      homeName:home,
      competition:$("createCompetition").value.trim()||"Campeonato",jornada:jornada?"J"+String(+jornada).padStart(2,"0"):"",
      date:$("createDate").value||g.date,fpaGame:$("createFpa").value.trim()});
    g.rosters.MinhaEquipa=rosterForTeam(home,season,esc);
    g.rosters["Adversário"]=rosterForTeam(away,season,esc);
    classifyGame(g);
    const prior=store.games.filter(x=>x.season===season&&x.escalao===esc&&x.finished&&!x.teste);
    const agg=aggregateEvents(prior).teams[away];
    g.preGameSnapshot=agg?`Resumo ${away} antes do jogo: ${agg.games} jogo(s), ${agg.goals} golos marcados, ${agg.conceded} sofridos, xG ${agg.xg.toFixed(2)}, ${agg.perdas+agg.roubos} perdas/roubos sofridos.`:
      `Sem jogos terminados de ${away} nesta época/escalão na base.`;
    store.games.push(g); store.current=g.id; store.activeGameId=g.id; game=g;
    save(); setTab("live"); render();
  };
}
function renderGamesTab(){
  $("panel-jogos").innerHTML=`<section class="card"><h2>Jogos realizados</h2>
    <p class="hint">Consulta da base sincronizada da Drive. Última sincronização: ${driveConfig.lastSync||"ainda não confirmada"}${store.pendingDriveSync?" · alterações por enviar":""}.</p>
    ${filterHtml("games")}
    <div class="filters"><input id="gamesSearch" type="search" placeholder="Pesquisar por equipa, jornada ou data (ex.: J07, 2026-12)" style="flex:1;font-size:16px;padding:12px"></div>
    <div id="gamesList"></div><div id="gameDetail"></div></section>`;
  const draw=()=>{
    const q=semAcentos(($("gamesSearch")&&$("gamesSearch").value)||"").toLowerCase();
    const games=filteredGames("games",false).filter(g=>!q ||
      semAcentos([g.teamName,g.oppName,g.jornada,g.date,g.name,g.competition,g.escalao].join(" ")).toLowerCase().includes(q));
    $("gamesList").innerHTML=games.length?games.map(g=>{
      const [a,b]=scoreOf(g);
      const agg=aggregateEvents([g]);const ts=Object.values(agg.teams);
      return `<div class="gameCard" ${g.finished?`onclick="abrirJogo('${g.id}')"`:''}>
        <div class="hint">${g.teste?'<b style="color:#fff;background:#b45309;padding:2px 8px;border-radius:999px">TESTE</b> ':""}${g.date} · ${g.jornada||""} · ${g.escalao}</div>
        <div class="teams"><span>${g.teamName}</span><span>${g.oppName}</span></div>
        <div class="scoreBig"><span style="color:var(--lus)">${a}</span> – <span style="color:var(--adv)">${b}</span></div>
        ${ts.length===2?vsBarHtml("Remates",ts[0].shots,ts[1].shots)+vsBarHtml("xG",ts[0].xg,ts[1].xg):""}
        <div class="hint">${g.events.length} eventos · ${g.finished?"toca para abrir o jogo":"por terminar"}</div>
        ${g.finished?"":`<button class="primary" data-resume-game="${g.id}">Retomar Ao vivo</button>`}
        ${g.teste?`<button data-delete-test="${g.id}" style="color:var(--adv);font-weight:800">Apagar jogo teste</button>`:""}
      </div>`;
    }).join(""):'<p class="hint">Sem jogos nestes filtros.</p>';
    document.querySelectorAll("[data-open-game]").forEach(btn=>btn.onclick=()=>{selectedGameId=btn.dataset.openGame;drawDetail();});
    document.querySelectorAll("[data-resume-game]").forEach(btn=>btn.onclick=()=>{
      game=store.games.find(g=>g.id===btn.dataset.resumeGame); store.current=game.id;
      store.activeGameId=game.id; save(); setTab("live"); render();
    });
    document.querySelectorAll("[data-delete-test]").forEach(btn=>btn.onclick=ev=>{
      ev.stopPropagation();
      if(!confirm("Apagar este jogo TESTE?"))return;
      store.games=store.games.filter(x=>x.id!==btn.dataset.deleteTest);
      if(store.current===btn.dataset.deleteTest)store.current=store.games[0]&&store.games[0].id;
      save();draw();});
    drawDetail();
  };
  const drawDetail=()=>{
    const g=store.games.find(x=>x.id===selectedGameId);
    if(!g){$("gameDetail").innerHTML="";return;}
    const agg=aggregateEvents([g]);
    const rows=Object.values(agg.teams).map(t=>`<tr><td>${t.name}</td><td>${t.goals}</td><td>${t.shots}</td>
      <td>${t.shots?Math.round(100*t.goals/t.shots)+"%":"—"}</td><td>${t.xg.toFixed(2)}</td>
      <td>${t.perdas+t.roubos}</td><td>${t.paceSimples}</td><td>${t.paceCompleto}</td></tr>`).join("");
    const players=Object.values(agg.players).sort((a,b)=>b.pts-a.pts).map(p=>
      `<tr><td><span class="nomeClicavel" onclick="abrirPerfilJogadora('${p.cipa}')">${fotoHtml(p.cipa,p.name)}${p.team} · ${p.numero} ${p.name}</span></td><td>${p.goals}</td><td>${p.shots}</td>
       <td>${p.xg.toFixed(2)}</td><td>${p.perdas}</td><td>${p.pts.toFixed(1)}</td></tr>`).join("");
    const timeline=g.events.map(e=>`<div class="gameRow"><span>${e.parte||1}.ª parte · ${fmtClock(e.t)} · ${
      e.equipa==="MinhaEquipa"?g.teamName:g.oppName} · ${e.numero??""} ${e.jogadora??""} · <b>${e.resultado}</b>${
      e.tipo?" · "+e.tipo+(e.zona?" "+e.zona:""):""}</span></div>`).join("");
    $("gameDetail").innerHTML=`<h3>${g.teamName} ${scoreOf(g)[0]}–${scoreOf(g)[1]} ${g.oppName}</h3>
      <div class="tableWrap"><table><tr><th>Equipa</th><th>Golos</th><th>Rem.</th><th>Efic.</th><th>xG</th><th>Perdas</th><th>PACE s.</th><th>PACE c.</th></tr>${rows}</table></div>
      <h3>Posses estimadas</h3>
    <p class="hint">${(()=>{let poss={MinhaEquipa:0,"Adversário":0},last=null;
      g.events.forEach(e=>{if(e.equipa!==last){poss[e.equipa]=(poss[e.equipa]||0)+1;last=e.equipa;}});
      const gl=g.events.filter(e=>e.equipa==="MinhaEquipa"&&e.resultado==="Golo").length;
      const ga=g.events.filter(e=>e.equipa==="Adversário"&&e.resultado==="Golo").length;
      const xl=g.events.filter(e=>e.equipa==="MinhaEquipa").reduce((n,e)=>n+(xgOf(e)||0),0);
      const xa=g.events.filter(e=>e.equipa==="Adversário").reduce((n,e)=>n+(xgOf(e)||0),0);
      return g.teamName+": "+poss.MinhaEquipa+" posses, "+(poss.MinhaEquipa?(gl/poss.MinhaEquipa).toFixed(2):"0")+" golos/posse, xG/posse "+(poss.MinhaEquipa?(xl/poss.MinhaEquipa).toFixed(2):"0")+" · "+g.oppName+": "+poss["Adversário"]+" posses, "+(poss["Adversário"]?(ga/poss["Adversário"]).toFixed(2):"0")+" golos/posse, xG/posse "+(poss["Adversário"]?(xa/poss["Adversário"]).toFixed(2):"0")+" (estimativa por mudança de equipa nos eventos, não posse oficial)";})()}</p>
    <h3>Jogadoras</h3>
    <div class="row" style="margin:8px 0">
      <button class="primary" data-player-tab="geral" style="flex:1;padding:12px">Geral</button>
      <button data-player-tab="${g.teamName}" style="flex:1;padding:12px">${g.teamName}</button>
      <button data-player-tab="${g.oppName}" style="flex:1;padding:12px">${g.oppName}</button>
    </div>
    <div class="tableWrap"><table id="gamePlayersTable"><tr><th>Jogadora</th><th>Rating</th><th>G</th><th>Rem.</th><th>xG</th><th>Perd.</th><th>Pontos</th></tr>${players}</table></div>
      <h3>Timeline</h3>${timeline||'<p class="hint">Sem eventos.</p>'}`;
  };
  ["gamesSeason","gamesEscalao","gamesCompetition"].forEach(id=>$(id).onchange=draw);
  $("gamesSearch").oninput=draw;
  draw();
}
function renderTeamsTab(){
  $("panel-equipas").innerHTML=`<section class="card"><h2>Equipas — estatísticas acumuladas</h2>
    <p class="hint">Só jogos terminados, por época/escalão/campeonato. Sénior e Sub18 não se misturam.</p>
    ${filterHtml("teams")}<div id="teamsAgg"></div></section>`;
  const draw=()=>{
    const games=filteredGames("teams",true);
    const agg=aggregateEvents(games);
    const rows=Object.values(agg.teams).sort((a,b)=>b.wins-a.wins||b.goals-a.goals).map(t=>
      `<tr><td class="nomeClicavel" onclick="abrirPerfilEquipa('${t.name}',filterValues('teams').season,filterValues('teams').escalao)">${t.name}</td><td>${t.games}</td><td>${t.wins}-${t.draws}-${t.losses}</td>
       <td>${t.goals}</td><td>${t.conceded}</td><td>${t.shots}</td>
       <td>${t.shots?Math.round(100*t.goals/t.shots)+"%":"—"}</td><td>${t.xg.toFixed(2)}</td>
       <td>${t.perdas+t.roubos}</td><td>${t.seteGoals}/${t.seteShots}</td><td>${t.excl}</td>
       <td>${t.games?(t.paceSimples/t.games).toFixed(1):"—"}</td>
       <td>${t.games?(t.paceCompleto/t.games).toFixed(1):"—"}</td></tr>`).join("");
    $("teamsAgg").innerHTML=games.length?`<p class="hint">${games.length} jogo(s) terminado(s) nestes filtros.</p>
      <div class="tableWrap"><table><tr><th>Equipa</th><th>J</th><th>V-E-D</th><th>GM</th><th>GS</th><th>Rem.</th>
      <th>Efic.</th><th>xG</th><th>Perdas</th><th>7m</th><th>Excl.</th><th>PACE s./jogo</th><th>PACE c./jogo</th></tr>${rows}</table></div>`
      :'<p class="hint">Sem jogos terminados nestes filtros.</p>';
    const f=filterValues("teams");
    const byTeam={};
    Object.values(store.atletas||{}).forEach(a=>(a.inscricoes||[]).forEach(i=>{
      if(i.epoca===f.season&&i.escalao===f.escalao){(byTeam[i.equipa]=byTeam[i.equipa]||[]).push({...i,a});}
    }));
    const cards=Object.entries(byTeam).sort().map(([team,list])=>`
      <div class="dashCard"><h3 class="nomeClicavel" onclick="abrirPerfilEquipa('${team}','${f.season}','${f.escalao}')">${team} ›</h3>
      <div class="rosterGrid">${list.sort((x,y)=>x.numero-y.numero).map(i=>`
        <div class="rosterCard" onclick="abrirPerfilJogadora('${i.a.cipa}',{team:'${team}',season:'${f.season}',escalao:'${f.escalao}'})">
        ${i.a.fotoUrl?`<img src="${i.a.fotoUrl}" alt="" loading="lazy">`:""}<b>${i.numero}</b><span>${i.a.nomeCurto}</span></div>`).join("")}
      </div></div>`).join("");
    if(cards)$("teamsAgg").innerHTML+=`<h3>Plantéis</h3><div class="teamCards">${cards}</div>`;
    $("teamsAgg").innerHTML+=fapEscalaoHtml(f.escalao)||fapHistoricoHtml("",f.escalao);
  };
  ["teamsSeason","teamsEscalao","teamsCompetition"].forEach(id=>$(id).onchange=draw);
  draw();
}
function renderPlayersTab(){
  $("panel-jogadoras").innerHTML=`<section class="card"><h2>Jogadoras — estatísticas acumuladas</h2>
    <p class="hint">Acumulado por CIPA quando existe. Sem minutos jogados: usa pontos/10 eventos com cuidado.</p>
    ${filterHtml("players")}<div id="playersAgg"></div></section>`;
  const draw=()=>{
    const games=filteredGames("players",true);
    const agg=aggregateEvents(games);
    const rows=Object.values(agg.players).sort((a,b)=>b.pts-a.pts).map(p=>
      `<tr><td><span class="nomeClicavel" onclick="abrirPerfilJogadora('${p.cipa}')">${fotoHtml(p.cipa,p.name)}${p.team} · ${p.numero} ${p.name}</span></td><td>${p.games.size}</td><td>${p.goals}</td>
       <td>${p.shots}</td><td>${p.shots?Math.round(100*p.goals/p.shots)+"%":"—"}</td>
       <td>${p.shots?(p.xg/p.shots).toFixed(3):"—"}</td><td>${p.perdas}</td><td>${p.faltas}</td>
       <td>${p.sete}</td><td>${p.excl}</td><td>${ratingHtml(p.pts)}</td>
       <td>${p.events?((p.pts-100)/p.events*10).toFixed(1):"—"}</td></tr>`).join("");
    const grs=Object.values(agg.goalkeepers).sort((a,b)=>b.saves-a.saves).map(gr=>
      `<tr><td>${gr.team} · ${gr.name}</td><td>${gr.saves}</td><td>${gr.faced}</td>
       <td>${gr.faced?Math.round(100*gr.saves/gr.faced)+"%":"—"}</td>
       <td>${(100+10*(gr.xgFaced-gr.conceded)).toFixed(1)}</td></tr>`).join("");
    const plist=Object.values(agg.players).sort((a,b)=>b.pts-a.pts);
    const teams=[...new Set(plist.map(pl=>pl.team))].sort();
    const teamOpts=sel=>teams.map(t=>`<option ${t===sel?"selected":""}>${t}</option>`).join("");
    const opts=(sel,team)=>plist.filter(pl=>!team||pl.team===team).map(pl=>`<option value="${pl.cipa}" ${pl.cipa===sel?"selected":""}>${pl.numero} ${pl.name}</option>`).join("");
    $("playersAgg").innerHTML=games.length?`<h3>Comparar atletas</h3>
      <div class="row"><select id="cmpTeamA" style="flex:1;font-size:16px;padding:12px">${teamOpts(plist[0]&&plist[0].team)}</select>
      <select id="cmpTeamB" style="flex:1;font-size:16px;padding:12px">${teamOpts(plist[1]&&plist[1].team)}</select></div>
      <div class="row"><select id="cmpA" style="flex:1;font-size:16px;padding:12px">${opts(plist[0]&&plist[0].cipa,plist[0]&&plist[0].team)}</select>
      <select id="cmpB" style="flex:1;font-size:16px;padding:12px">${opts(plist[1]&&plist[1].cipa,plist[1]&&plist[1].team)}</select></div>
      <div id="cmpResult"></div>
      <p class="hint">${games.length} jogo(s) terminado(s) nestes filtros.</p>
      <div class="tableWrap"><table><tr><th>Jogadora</th><th>J</th><th>G</th><th>Rem.</th><th>Efic.</th>
      <th>xG/rem.</th><th>Perd.</th><th>Faltas</th><th>7m</th><th>Excl.</th><th>Pontos</th><th>/10 ev.</th></tr>${rows}</table></div>
      ${grs?`<h3>Guarda-redes</h3><div class="tableWrap"><table><tr><th>GR</th><th>Defesas</th><th>Sofridos</th><th>Efic.</th><th>Pontos GR</th></tr>${grs}</table></div>`:""}`
      :'<p class="hint">Sem jogos terminados nestes filtros.</p>';
  };
  ["playersSeason","playersEscalao","playersCompetition"].forEach(id=>$(id).onchange=draw);
  draw();
  const cmpDraw=()=>{
    const A=agg0.players[$("cmpA")&&$("cmpA").value],B=agg0.players[$("cmpB")&&$("cmpB").value];
    if(!A||!B||!$("cmpResult"))return;
    const pos=c=>{const a=store.atletas&&store.atletas[c];return a&&a.posicao?a.posicao:"posição por definir";};
    $("cmpResult").innerHTML=`<div class="row" style="align-items:center;margin:10px 0">
      <div style="flex:1;text-align:center">${fotoHtml(A.cipa,A.name)}<b>${A.name}</b><br><span class="hint">${pos(A.cipa)}</span><br>${ratingHtml(A.pts)}</div>
      <b>VS</b>
      <div style="flex:1;text-align:center">${fotoHtml(B.cipa,B.name)}<b>${B.name}</b><br><span class="hint">${pos(B.cipa)}</span><br>${ratingHtml(B.pts)}</div></div>`
      +vsBarHtml("Golos",A.goals,B.goals)+vsBarHtml("Remates",A.shots,B.shots)
      +vsBarHtml("xG",Math.round(A.xg*100)/100,Math.round(B.xg*100)/100)
      +vsBarHtml("Perdas",A.perdas,B.perdas)+vsBarHtml("Faltas sofridas",A.faltas,B.faltas)
      +vsBarHtml("7m ganhos",A.sete,B.sete);
  };
  let agg0=aggregateEvents(filteredGames("players",true));
  if($("cmpA")){
    const refill=(teamId,selId)=>{const team=$(teamId).value;
      $(selId).innerHTML=Object.values(agg0.players).filter(pl=>pl.team===team)
        .sort((a,b)=>b.pts-a.pts).map(pl=>`<option value="${pl.cipa}">${pl.numero} ${pl.name}</option>`).join("");};
    $("cmpTeamA").onchange=()=>{refill("cmpTeamA","cmpA");cmpDraw();};
    $("cmpTeamB").onchange=()=>{refill("cmpTeamB","cmpB");cmpDraw();};
    $("cmpA").onchange=cmpDraw;$("cmpB").onchange=cmpDraw;cmpDraw();}
}
function isLiveLocked(){
  const active=store.games.find(g=>g.id===store.activeGameId);
  return !!(active&&!active.finished);
}
function setTab(tab){
  if(isLiveLocked()&&tab!=="live") tab="live";
  if(tab==="live"&&!isLiveLocked()) tab="inicio";
  currentTab=tab; store.uiTab=tab;
  renderTabs();
  if(tab==="inicio")renderCreateTab();
  if(tab==="relatorios")renderReportsTab();
  if(tab==="definicoes")renderSettingsTab();
  if(tab==="jogos")renderGamesTab();
  if(tab==="equipas")renderTeamsTab();
  if(tab==="jogadoras")renderPlayersTab();
  window.scrollTo({top:0,behavior:"smooth"});
}
function renderTabs(){
  const locked=isLiveLocked();
  if(locked)currentTab="live";
  if(currentTab==="live"&&!locked)currentTab="inicio";
  document.querySelectorAll(".tabBtn").forEach(btn=>{
    const tab=btn.dataset.tab;
    btn.classList.toggle("sel",tab===currentTab);
    btn.disabled=locked?tab!=="live":tab==="live";
    btn.textContent=({inicio:"Início",live:"Ao vivo",jogos:"Jogos",equipas:"Equipas",jogadoras:"Jogadoras",relatorios:"Relatórios",definicoes:"Definições"}[tab]||tab)+
      ((locked&&tab!=="live")||(!locked&&tab==="live")?" 🔒":"");
  });
  $("liveLockBar").style.display=locked?"block":"none";
  $("panel-live").hidden=currentTab!=="live";
  $("panel-inicio").hidden=currentTab!=="inicio";
  $("panel-relatorios").hidden=currentTab!=="relatorios";
  $("panel-definicoes").hidden=currentTab!=="definicoes";
  $("panel-jogos").hidden=currentTab!=="jogos";
  $("panel-equipas").hidden=currentTab!=="equipas";
  $("panel-jogadoras").hidden=currentTab!=="jogadoras";
  ["clockBtn","partBtn","endBtn","undoBtn","exportBtn","jsonBtn"].forEach(id=>{
    if($(id))$(id).disabled=currentTab!=="live";
  });
  // Controlos do jogo só existem visualmente na aba Ao vivo.
  const liveHeader=[document.querySelector(".score"),$("clock"),$("partLabel"),
    $("clockBtn"),$("partBtn"),$("endBtn"),$("undoBtn"),$("exportBtn"),$("jsonBtn"),$("xgChip")];
  liveHeader.forEach(el=>{ if(el)el.style.display=currentTab==="live"?"":"none"; });
  const snap=$("preGameSnapshot");
  if(snap)snap.innerHTML=game&&game.preGameSnapshot?`<p class="hint"><b>Antes do jogo:</b> ${game.preGameSnapshot}</p>`:"";
}
function setupTabs(){
  if(!store.equipas)store.equipas=[];
  const active=store.games.find(g=>g.id===store.activeGameId&&!g.finished);
  if(active){game=active;store.current=active.id;currentTab="live";}
  else{store.activeGameId=null;currentTab=TABS.includes(store.uiTab)&&store.uiTab!=="live"?store.uiTab :"inicio";}
  document.querySelectorAll(".tabBtn").forEach(btn=>btn.onclick=()=>setTab(btn.dataset.tab));
  $("exitLiveBtn").onclick=()=>{
    if(!confirm("Sair do Ao vivo sem terminar?\n\nO jogo fica guardado por terminar e pode ser retomado na aba Jogos. As outras abas desbloqueiam."))return;
    if(!confirm("Confirmas a saída de emergência? O relógio pára neste momento."))return;
    game.clockElapsed=partSec();game.clockStart=null;setWakeLock(false);
    store.activeGameId=null;save();setTab("inicio");render();
  };
  renderCreateTab();renderTabs();
}
