// handball_muse modulo 08-tabs-consulta.mjs - ES module (fase 2 completa).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs";
import { APP_VERSION, COMPETITIONS, SHOT_RESULTS, seasonOf, semAcentos, slugId, xgOf } from "./01-utils-xg.mjs";
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const classifyGame = (...args) => callModule("classifyGame", ...args);
const download = (...args) => callModule("download", ...args);
const emptyUnfinishedGames = (...args) => callModule("emptyUnfinishedGames", ...args);
const newGame = (...args) => callModule("newGame", ...args);
const nomeCurto = (...args) => callModule("nomeCurto", ...args);
const pointsOf = (...args) => callModule("pointsOf", ...args);
const realGames = (...args) => callModule("realGames", ...args);
const render = (...args) => callModule("render", ...args);
const renderDrive = (...args) => callModule("renderDrive", ...args);
const renderTabs = (...args) => callModule("renderTabs", ...args);
const renderVoicePanel = (...args) => callModule("renderVoicePanel", ...args);
const restoreStore = (...args) => callModule("restoreStore", ...args);
const save = (...args) => callModule("save", ...args);
const setTab = (...args) => callModule("setTab", ...args);
// handball_muse modulo 08-tabs-consulta.js - Catalogo, agregados, filtros, definicoes e criar jogo.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
// Navegacao principal: Hoje, Ao vivo, Jogos, Equipas, Mais. Bloqueio Ao vivo exacto.
ctx.currentTab= "inicio";
ctx.selectedGameId= null;
const TABS = ["inicio","live","jogos","equipas","mais","jogadoras","relatorios","treino","definicoes"];
function teamCatalog(){
  const map=new Map();
  const add=(name,season,escalao,competition)=>{
    if(!name) return;
    const key=[season||"",escalao||"",slugId(name)].join("|");
    if(!map.has(key)) map.set(key,{id:slugId(name),name,season:season||"",escalao:escalao||"",competition:competition||""});
  };
  (ctx.store.equipas||[]).forEach(t=>add(t.name,t.season,t.escalao,t.competition));
  ctx.store.games.forEach(g=>{ classifyGame(g);
    add(g.teamName,g.season,g.escalao,g.competition);
    add(g.oppName,g.season,g.escalao,g.competition);
  });
  Object.values(ctx.store.atletas||{}).forEach(a=>(a.inscricoes||[]).forEach(i=>add(i.equipa,i.epoca,i.escalao,i.campeonato)));
  Object.values((ctx.store.fap&&ctx.store.fap.escaloes)||{}).forEach(esc=>(esc.equipas||[]).forEach(t=>add(t.nome,"",esc.escalao||"",esc.competicao||"")));
  return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
function rosterForTeam(team,season,escalao){
  const byCipa=new Map();
  Object.values(ctx.store.atletas||{}).forEach(a=>{
    const ins=(a.inscricoes||[]).filter(i=>i.equipa===team&&i.epoca===season&&i.escalao===escalao)
      .sort((x,y)=>String(y.data||"").localeCompare(String(x.data||"")))[0];
    if(ins) byCipa.set(a.cipa,[ins.numero,a.nomeCurto,a.cipa]);
  });
  if(byCipa.size) return [...byCipa.values()].sort((a,b)=>a[0]-b[0]);
  for(const esc of Object.values((ctx.store.fap&&ctx.store.fap.escaloes)||{})){
    const t=(esc.equipas||[]).find(x=>x.nome===team);
    if(t&&(t.plantel||[]).length) return t.plantel.map(pl=>pl.cipa?[pl.numero,pl.nomeCurto||pl.nome,pl.cipa]:[pl.numero,pl.nomeCurto||pl.nome]).sort((a,b)=>a[0]-b[0]);
  }
  const last=[...ctx.store.games].filter(g=>g.season===season&&g.escalao===escalao&&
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
  return ctx.store.games.filter(g=>{ classifyGame(g);
    return (!finishedOnly||g.finished) &&
      (!f.season||g.season===f.season)&&(!f.escalao||g.escalao===f.escalao)&&
      (!f.competition||g.competition===f.competition);
  }).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
}
function filterHtml(prefix){
  const seasons=[...new Set(ctx.store.games.map(g=>g.season).concat("2026-27"))].sort().reverse();
  const escaloes=["Sénior Feminino","Sub18 Feminino","Sub16 Feminino","Sénior Masculino","Sub18 Masculino","Sub16 Masculino"];
  const defEsc=ctx.game&&ctx.game.escalao?ctx.game.escalao:"Sénior Feminino";
  const compsFor=esc=>[...new Set(ctx.store.games.filter(g=>g.escalao===esc).map(g=>g.competition)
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
    <h3>Registo ao vivo</h3>
    <p class="hint"><label><input type="checkbox" id="fastModeDefault" ${ctx.store.fastModeDefault?"checked":""}>
    Modo registo rápido ligado por defeito em jogos novos (sem minutos/substituições nem Bloco/Roubo Feito; pode desligar-se em cada jogo)</label></p>
    <p class="hint"><label><input type="checkbox" id="goalZoneEnabled" ${ctx.store.goalZoneEnabled?"checked":""}>
    Zona da baliza GR (opcional): toque extra só em remate enquadrado (golo/defesa), com botão Saltar. Desligado por defeito.</label></p>
    <p class="hint"><label><input type="checkbox" id="playEnabled" ${ctx.store.playEnabled?"checked":""}>
    Jogada ofensiva nomeada (opcional, desligada por defeito): escolher no Ao vivo, fica nos eventos até mudar. Nunca obrigatória.</label></p>
    <p class="hint">Jogadas editáveis (uma por linha, nomes teus):</p>
    <textarea id="playsList" rows="4" placeholder="Jogada 1&#10;Jogada 2">${(ctx.store.plays||[]).join("\n")}</textarea>
    <p class="row"><button id="playsSaveBtn">Guardar jogadas</button></p>
    <p class="hint"><label><input type="checkbox" id="voiceEnabled" ${ctx.store.voiceEnabled!==false?"checked":""}>
    Voz opcional no Ao vivo (pt-PT, só com confirmação visual; nunca substitui o toque). No iOS/Safari pode ficar indisponível.</label></p>
    <h3>Snapshot antes de migração</h3>
    <p class="hint" id="snapshotInfo"></p>
    <p class="row"><button id="snapshotDownloadBtn">Descarregar snapshot pré-migração</button>
    <button id="snapshotRestoreBtn">Restaurar snapshot pré-migração</button></p>
    <h3>Diagnóstico</h3>
    <p class="hint">Versão ${APP_VERSION} · ${realGames().length} jogo(s) real(is) · ${emptyUnfinishedGames().length} vazio(s) por terminar · ${ctx.store.games.length} no total · ${ctx.store.games.reduce((n,g)=>n+g.events.length,0)} eventos · ${Object.keys(ctx.store.atletas||{}).length} atletas · contratos de dados v1 (jogo/evento/atleta/treino, origem e confiança) · armazenamento: IndexedDB por entidades com índices época/escalão/equipa/jogo/CIPA + cópia integral antiga para rollback + localStorage (definições/compatibilidade) + Drive (base canónica).</p>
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
  const fmd=$("fastModeDefault");
  if(fmd)fmd.onchange=()=>{ctx.store.fastModeDefault=!!fmd.checked;save();};
  const gze=$("goalZoneEnabled");
  if(gze)gze.onchange=()=>{ctx.store.goalZoneEnabled=!!gze.checked;save();render();};
  const ple=$("playEnabled");
  if(ple)ple.onchange=()=>{ctx.store.playEnabled=!!ple.checked;save();render();};
  const ven=$("voiceEnabled");
  if(ven)ven.onchange=()=>{ctx.store.voiceEnabled=!!ven.checked;save();if(typeof ctx.renderVoicePanel==="function")renderVoicePanel();};
  const psb=$("playsSaveBtn");
  if(psb)psb.onclick=()=>{ctx.store.plays=$("playsList").value.split("\n").map(x=>semAcentos(x.trim())).filter(Boolean);save();render();alert("Jogadas guardadas: "+ctx.store.plays.length);};
  renderDrive();
}
function renderCreateTab(){
  const existingDriveCard=$("driveCard");
  if(existingDriveCard)existingDriveCard.remove();
  const teams=teamCatalog();
  const names=[...new Set(teams.map(t=>t.name))];
  const finished=ctx.store.games.filter(g=>g.finished&&!g.teste).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const last=finished[0];
  const jogosReais=realGames();
  const vaziosPorTerminar=emptyUnfinishedGames();
  const baseVazia=!ctx.store.games.length && !Object.keys(ctx.store.atletas||{}).length &&
    !(ctx.store.fap && ctx.store.fap.escaloes && Object.keys(ctx.store.fap.escaloes).length);
  $("panel-inicio").innerHTML=`
  ${vaziosPorTerminar.length?`<section class="card" style="border:2px solid #b45309"><h2>⚠ ${vaziosPorTerminar.length} jogo(s) vazio(s) por terminar</h2>
    <p><b>Não sincronizes com a Drive antes de apagar estas cascas vazias</b> (0 eventos), senão entram na base central.
    Vai a <b>Jogos</b> e carrega <b>Apagar jogo vazio</b> em cada uma. Jogos com eventos não são tocados.</p>
    <p class="row"><button class="primary" id="emptyGamesBtn" style="flex:1;padding:14px">Ir a Jogos apagar os vazios</button></p>
  </section>`:""}
  ${baseVazia?`<section class="card" style="border:2px solid #b45309"><h2>Base vazia neste aparelho</h2>
    <p><b>Sincroniza com a Drive antes de criar o jogo</b> para carregar equipas, plantéis e dados FAP,
    ou escreve as equipas e os plantéis à mão ao criar o jogo. A app não traz dados de equipa nenhuma embutidos:
    só tem o que estiver neste aparelho ou vier da Drive.</p>
    <p class="row"><button class="primary" id="emptySyncBtn" style="flex:1;padding:14px">Ir sincronizar com a Drive</button></p>
  </section>`:""}
  <section class="card"><h2>Hoje</h2>
    <div class="dashGrid">
      <div class="dashCard"><span class="hint">Jogos reais na base</span><b>${jogosReais.length}</b><span class="hint">${jogosReais.reduce((n,g)=>n+g.events.length,0)} eventos registados · ${vaziosPorTerminar.length} vazio(s) por terminar${vaziosPorTerminar.length?" — apagar antes de sincronizar":""} (teste excluído)</span></div>
      <div class="dashCard"><span class="hint">Atletas com CIPA</span><b>${Object.keys(ctx.store.atletas||{}).length}</b><span class="hint">${Object.values(ctx.store.atletas||{}).filter(a=>a.fotoUrl).length} com foto FPA</span></div>
      <div class="dashCard"><span class="hint">Último jogo</span><b>${last?scoreOf(last).join("–"):"—"}</b><span class="hint">${last?last.date+" · "+last.teamName+" x "+last.oppName:"Sem jogos terminados"}</span></div>
      <div class="dashCard"><span class="hint">Sincronização Drive</span><b>${ctx.driveConfig.lastSync?"✓":"○"}</b><span class="hint">${ctx.driveConfig.lastSync||"ainda não confirmada"}${ctx.store.pendingDriveSync?" · alterações por enviar":""}</span></div>
    </div>
  </section>
  <section class="card"><h2>Criar jogo</h2>
    <p class="hint">Equipas e plantéis vêm da base de dados sincronizada da Drive. Ao criar, abre logo o Ao vivo e bloqueia as outras abas.</p>
    <div class="filters">
      <input id="createSeason" value="${seasonOf(new Date().toISOString().slice(0,10))}" placeholder="Época">
      <select id="createEscalao"><option>Sénior Feminino</option><option>Sub18 Feminino</option><option>Sub16 Feminino</option><option>Sénior Masculino</option><option>Sub18 Masculino</option><option>Sub16 Masculino</option></select>
      <input id="createCompetition" list="createCompetitionList" placeholder="Campeonato"><datalist id="createCompetitionList">${[...new Set(ctx.store.games.map(g=>g.competition).filter(Boolean))].map(c=>`<option value="${c}">`).join("")}</datalist>
      <input id="createJornada" placeholder="Jornada">
      <input id="createDate" type="date" value="${new Date().toISOString().slice(0,10)}">
      <input id="createFpa" placeholder="Jogo FPA: número / ID">
    </div>
    <div class="filters" style="margin-top:8px">
      <input id="createHome" list="createTeamList" value="${ctx.store.minhaEquipa||""}" placeholder="A minha equipa"><datalist id="createTeamList">${names.map(n=>`<option value="${n}">`).join("")}</datalist>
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
  const egb=$("emptyGamesBtn"); if(egb)egb.onclick=()=>setTab("jogos");
  const esb=$("emptySyncBtn"); if(esb)esb.onclick=()=>{setTab("definicoes");
    const dd=$("driveDetails"); if(dd)dd.open=true; renderDrive();};
  $("createTeamBtn").onclick=()=>{
    const name=$("createNewTeam").value.trim(); if(!name)return alert("Escreve o nome da nova equipa.");
    ctx.store.equipas=ctx.store.equipas||[];
    const rec={id:slugId(name),name,season:$("createSeason").value,escalao:$("createEscalao").value,
      competition:$("createCompetition").value};
    if(!ctx.store.equipas.some(t=>t.id===rec.id&&t.season===rec.season&&t.escalao===rec.escalao))
      ctx.store.equipas.push(rec);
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
    const prior=ctx.store.games.filter(x=>x.season===season&&x.escalao===esc&&x.finished&&!x.teste);
    const agg=aggregateEvents(prior).teams[away];
    g.preGameSnapshot=agg?`Resumo ${away} antes do jogo: ${agg.games} jogo(s), ${agg.goals} golos marcados, ${agg.conceded} sofridos, xG ${agg.xg.toFixed(2)}, ${agg.perdas+agg.roubos} perdas/roubos sofridos.`:
      `Sem jogos terminados de ${away} nesta época/escalão na base.`;
    ctx.store.games.push(g); ctx.store.current=g.id; ctx.store.activeGameId=g.id; ctx.game=g;
    save(); setTab("live"); render();
  };
}
export const api = registerModule("08-tabs-consulta.mjs", { TABS, teamCatalog, rosterForTeam, aggregateEvents, filterValues, filteredGames, filterHtml, scoreOf, renderSettingsTab, renderCreateTab });
export { TABS, teamCatalog, rosterForTeam, aggregateEvents, filterValues, filteredGames, filterHtml, scoreOf, renderSettingsTab, renderCreateTab };
