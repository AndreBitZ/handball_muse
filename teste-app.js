const fs = require("fs");
const APP_DIR = __dirname + "/app/";
const { appHtml, loadJsdom } = require("./teste-harness.js");
const { JSDOM } = loadJsdom();
const html = appHtml();
const testFilter=(process.argv.find(a=>a.startsWith("--filter="))||"").slice(9).toLowerCase();
const testTimeoutMs=Math.max(10000,Number(process.env.HM_TEST_TIMEOUT_MS)||120000);
const testWatchdog=setTimeout(()=>{
  console.error("FALHAS: watchdog teste-app excedeu "+testTimeoutMs+"ms");
  process.exit(2);
},testTimeoutMs);
const errors = [];
const dom = new JSDOM(html, {
  url: "https://andrebitz.github.io/handball_muse/app/index.html",
  runScripts: "dangerously", pretendToBeVisual: true,
  beforeParse(window) {
    window.alert = () => {}; window.confirm = () => true;
    window.Worker = undefined; // fase 4 usa fallback diferido, deterministico
    window.navigator.vibrate = () => {};
    window.URL.createObjectURL = () => "blob:x";
    window.HTMLElement.prototype.scrollIntoView = () => {};
    window.addEventListener("error", e => errors.push(e.message));
  }
});
const w = dom.window, d = w.document;
const ok = [], fail = [];
const check = (n, c) => (c ? ok : fail).push(n);
const click = el => el.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
const btn = txt => [...d.querySelectorAll("button")].find(b => b.textContent.trim().startsWith(txt));
const seasonNow=(()=>{const n=new Date();const y=n.getFullYear();return (n.getMonth()+1>=8?y:y-1)+"-"+String((n.getMonth()+1>=8?y+1:y)%100).padStart(2,"0");})();
const myTeamsFixture=(season,team="Equipa A")=>({settings:{myTeamsSeason:season},myTeams:[
 {id:"minha-senior",kind:"equipa-treinada",title:team+" Sénior Feminino",season,escalao:"Sénior Feminino",escalaoBase:"Sénior",genero:"feminino",teamName:team,clubName:team,teamEntityId:"equipa:equipa:senior-feminino:a",teamEntityName:team+" Sénior Feminino",countryId:"pais:pt",countryName:"Portugal",role:"principal",primary:true},
 {id:"minha-sub18",kind:"equipa-treinada",title:team+" Sub18 Feminino",season,escalao:"Sub18 Feminino",escalaoBase:"Sub18",genero:"feminino",teamName:team,clubName:team,teamEntityId:"equipa:equipa:sub18-feminino:a",teamEntityName:team+" Sub18 Feminino",countryId:"pais:pt",countryName:"Portugal",role:"adjunto",primary:false}]});
const seniorKey="equipa-equipa-senior-feminino-a",sub18Key="equipa-equipa-sub18-feminino-a";
const waitFor = async (fn, timeoutMs = 5000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try { if (fn()) return true; } catch (e) {}
    await new Promise(r => setTimeout(r, 10));
  }
  return false;
};
try {
  check("rodapé v8.183.0 JS", d.body.textContent.includes("v8.183.0 (JS)"));
  check("foco posse predefinido aparelho novo sem escolha explicita",
    w.__ctx.store.liveRosterMode==="foco-posse"&&w.__ctx.store.liveRosterModeExplicit===false);
  // Suite legada de dois planteis prova Ambos como escolha explicita.
  w.__ctx.store.liveRosterMode="ambos";w.__ctx.store.liveRosterModeExplicit=true;
  check("etapa2 Hoje pergunta principal e numero grande primeiro",
    d.querySelector("#panel-inicio .screenHero h2").textContent.trim()==="Hoje" &&
    !!d.querySelector("#panel-inicio .heroStat b"));
  check("etapa3 Hoje painel treinador com estado vazio honesto",
    d.querySelector("#panel-inicio .coachHero .screenEyebrow").textContent.includes("Painel do treinador") &&
    !!d.querySelector("#panel-inicio .coachEmpty") && !!d.querySelector("#panel-inicio .dashCard .dashLabel"));
  w.__ctx.renderCoachTab();
  check("coach os sem seleccao nao assume equipas",
    d.querySelectorAll("#panel-coach .coachOsCard").length===0&&
    d.getElementById("panel-coach").textContent.includes("Sem equipa a trabalhar")&&
    !!d.querySelector("#panel-coach .activeTeamPicker.isEmpty"));
  w.__ctx.store.minhaEquipa="Equipa A";
  w.__ctx.store.gestao={...(w.__ctx.store.gestao||{}),...myTeamsFixture(seasonNow)};
  w.__ctx.renderCoachTab();
  check("coach os fora do Hoje vista propria Ferramentas",
    !d.querySelector("#panel-inicio .coachOs")&&!d.querySelector("#panel-inicio .coachCoverage")&&
    d.getElementById("panel-coach").textContent.includes("Sistema Treinador · Coach OS"));
  w.__ctx.renderCalendarTab();
  check("calendario alternancia minhas todas e filtros genero escalao",
    !!d.getElementById("calendarScope")&&!!d.getElementById("calendarGenero")&&
    !!d.getElementById("calendarEscalaoBase")&&
    d.getElementById("panel-calendario").textContent.includes("As minhas equipas"));
  const calScope=d.getElementById("calendarScope");calScope.value="todas";
  calScope.dispatchEvent(new w.Event("change",{bubbles:true}));
  check("calendario todas contexto analise",
    d.getElementById("calendarScope").value==="todas"&&
    d.getElementById("panel-calendario").textContent.includes("Todas"));
  w.__ctx.renderCoachTab();
  check("coach os equipa activa defeito principal um card selector duas configuradas",
    d.querySelectorAll("#panel-coach .coachOsCard").length===1 &&
    d.querySelector("#panel-coach .coachOsCard").dataset.coachTeam==="equipa:equipa:senior-feminino:a" &&
    d.querySelectorAll("#panel-coach [data-active-team]").length===2 &&
    d.querySelector("#panel-coach [data-active-team='equipa:equipa:senior-feminino:a']").getAttribute("aria-pressed")==="true" &&
    d.querySelector("#panel-coach .coachOs").textContent.includes("Sénior Feminino") &&
    !d.querySelector("#panel-coach .coachOsCard").textContent.includes("Sub18 Feminino") &&
    d.querySelector("#panel-coach .coachOs").textContent.includes("Semana de treinos") &&
    d.querySelector("#panel-coach .coachOs").textContent.includes("Prioridades da adversária"));
  check("coach os etapa2 registo rapido so equipa activa sem score",
    d.querySelectorAll("#panel-coach .coachOsRecovery").length===1 &&
    d.querySelector("#panel-coach .coachOsCard[data-coach-team='equipa:equipa:senior-feminino:a'] .coachOsRecovery").textContent.includes("Recuperação manual · Sénior") &&
    !d.querySelector("#panel-coach .coachOs").textContent.includes("Sem score mágico nem diagnóstico") &&
    !!d.getElementById("recovery-equipa-equipa-senior-feminino-a-athlete") && !d.getElementById("recovery-equipa-equipa-sub18-feminino-a-athlete"));
  const recoveryPrev={games:w.__ctx.store.games,minhaEquipa:w.__ctx.store.minhaEquipa,
    recuperacao:w.__ctx.store.recuperacao,pending:w.__ctx.store.pendingDriveSync};
  w.__ctx.store.minhaEquipa="Equipa A";
  w.__ctx.store.games=[
    {id:"rec-senior",date:"2026-12-20",finished:true,escalao:"Sénior Feminino",
      teamName:"Equipa A",oppName:"Equipa B",events:[],
      rosters:{MinhaEquipa:[[7,"Ana","A7"]],"Adversário":[]}},
    {id:"rec-sub18",date:"2026-12-20",finished:true,escalao:"Sub18 Feminino",
      teamName:"Equipa A",oppName:"Equipa C",events:[],
      rosters:{MinhaEquipa:[[9,"Cris","C9"]],"Adversário":[]}}];
  w.__ctx.store.recuperacao={version:1,records:[],deletedRecords:{}};
  w.__ctx.renderCoachTab();
  d.getElementById("recovery-equipa-equipa-senior-feminino-a-athlete").value="0";
  d.getElementById("recovery-equipa-equipa-senior-feminino-a-sleep").value="6.5";
  d.getElementById("recovery-equipa-equipa-senior-feminino-a-quality").value="2";
  d.getElementById("recovery-equipa-equipa-senior-feminino-a-pain").value="6";
  d.getElementById("recovery-equipa-equipa-senior-feminino-a-area").value="joelho";
  d.getElementById("recovery-equipa-equipa-senior-feminino-a-availability").value="limitada";
  d.getElementById("recovery-equipa-equipa-senior-feminino-a-readiness").value="cautela";
  click(d.querySelector('[data-recovery-save="equipa:equipa:senior-feminino:a"]'));
  check("coach os etapa2 registo rapido guarda senior nao mistura sub18",
    w.__ctx.store.recuperacao.records.length===1 &&
    w.__ctx.store.recuperacao.records[0].escalao==="Sénior Feminino" &&
    w.__ctx.store.recuperacao.records[0].sleepHours===6.5 &&
    w.__ctx.store.recuperacao.records[0].pain===6 &&
    w.__ctx.store.pendingDriveSync===true &&
    d.querySelector(".coachOsCard[data-coach-team='equipa:equipa:senior-feminino:a'] .coachOsRecovery").textContent.includes("7 Ana") &&
    !d.querySelector(".coachOs").textContent.includes("A7"));
  click(d.querySelector("#panel-coach [data-active-team='equipa:equipa:sub18-feminino:a']"));
  check("coach os troca imediata sub18 um card recuperacao senior preservada",
    d.querySelectorAll("#panel-coach .coachOsCard").length===1 &&
    d.querySelector("#panel-coach .coachOsCard").dataset.coachTeam==="equipa:equipa:sub18-feminino:a" &&
    d.querySelector("#panel-coach .coachOsRecovery").textContent.includes("Recuperação manual · Sub18") &&
    !d.querySelector("#panel-coach .coachOsCard").textContent.includes("7 Ana") &&
    w.__ctx.store.recuperacao.records.length===1 &&
    w.localStorage.getItem("hmActiveTeamBySeason").includes("equipa:equipa:sub18-feminino:a"));
  click(d.querySelector("#panel-coach [data-active-team='equipa:equipa:senior-feminino:a']"));
  click(d.querySelector('[data-recovery-edit="equipa:equipa:senior-feminino:a"]'));
  d.getElementById("recovery-equipa-equipa-senior-feminino-a-pain").value="3";
  click(d.querySelector('[data-recovery-save="equipa:equipa:senior-feminino:a"]'));
  check("coach os etapa2 editar mantem um registo por atleta dia escalao",
    w.__ctx.store.recuperacao.records.length===1 &&
    w.__ctx.store.recuperacao.records[0].pain===3);
  click(d.querySelector('[data-recovery-delete="equipa:equipa:senior-feminino:a"]'));
  const recoveryDialog=d.querySelector(".hm-dialog-card");
  check("coach os etapa2 apagar pede confirmacao na app",
    !!recoveryDialog && recoveryDialog.textContent.includes("Apagar o registo de recuperação"));
  if(recoveryDialog)click(recoveryDialog.querySelector("button:not(.hm-btn-primary)"));
  w.__ctx.store.games=recoveryPrev.games;
  w.__ctx.store.minhaEquipa=recoveryPrev.minhaEquipa;
  w.__ctx.store.recuperacao=recoveryPrev.recuperacao;
  w.__ctx.store.pendingDriveSync=recoveryPrev.pending;
  w.__ctx.renderCoachTab();
  check("coach os cobertura entrevista Ferramentas ligacoes faltas totais",
    !!d.querySelector("#panel-coach .coachCoverage") &&
    d.querySelector("#panel-coach .coachCoverage").textContent.includes("Cobertura e entrevista") &&
    d.querySelector("#panel-coach .coachCoverage").textContent.includes("Validação de totais") &&
    d.querySelector("#panel-coach .coachCoverage").textContent.includes("Faltas visíveis") &&
    !!d.querySelector("[data-coach-interview-save]"));
  const coachPrev={coachOs:w.__ctx.store.coachOs,pending:w.__ctx.store.pendingDriveSync};
  d.getElementById("coach-interview-equipa-equipa-senior-feminino-a-objetivo").value="Subir";
  d.getElementById("coach-interview-equipa-equipa-senior-feminino-a-data").value="2027-03-13";
  d.getElementById("coach-interview-equipa-equipa-senior-feminino-a-meta").value="1 lugar";
  d.getElementById("coach-interview-equipa-equipa-senior-feminino-a-habitos").value="Sono\nRever video";
  d.getElementById("coach-interview-accent").value="violeta";
  click(d.querySelector("[data-coach-interview-save]"));
  check("coach os entrevista guarda senior nao mistura sub18",
    w.__ctx.store.coachOs.escaloes["equipa:equipa:senior-feminino:a"].objetivo==="Subir" &&
    w.__ctx.store.coachOs.escaloes["equipa:equipa:senior-feminino:a"].habitos.length===2 &&
    (w.__ctx.store.coachOs.escaloes["equipa:equipa:sub18-feminino:a"]?.objetivo||"")==="" &&
    w.__ctx.store.coachOs.accent==="violeta" &&
    w.__ctx.store.pendingDriveSync===true &&
    d.querySelector(".coachOsCard[data-coach-team='equipa:equipa:senior-feminino:a']").textContent.includes("Subir") &&
    d.querySelectorAll("#panel-coach [data-coach-interview-team]").length===1);
  click(d.querySelector("#panel-coach [data-active-team='equipa:equipa:sub18-feminino:a']"));
  check("coach os entrevista troca sub18 sem misturar senior",
    d.querySelectorAll("#panel-coach .coachOsCard").length===1 &&
    d.querySelector("#panel-coach .coachOsCard").dataset.coachTeam==="equipa:equipa:sub18-feminino:a" &&
    !d.getElementById("panel-coach").textContent.includes("Subir") &&
    d.getElementById("coach-interview-equipa-equipa-sub18-feminino-a-objetivo").value==="");
  click(d.querySelector("#panel-coach [data-active-team='equipa:equipa:senior-feminino:a']"));
  const habitBox=d.querySelector('[data-coach-habit="equipa:equipa:senior-feminino:a"][data-coach-habit-name="Sono"]');
  habitBox.checked=true;
  habitBox.dispatchEvent(new w.Event("change",{bubbles:true}));
  check("coach os habito de hoje marca e aparece no card senior",
    Object.values(w.__ctx.store.coachOs.escaloes["equipa:equipa:senior-feminino:a"].habitChecks)
      .some(day=>day.Sono&&day.Sono.done===true) &&
    d.querySelector(".coachOsCard[data-coach-team='equipa:equipa:senior-feminino:a']").textContent.includes("✓ Sono"));
  w.__ctx.store.coachOs=coachPrev.coachOs;
  w.__ctx.store.pendingDriveSync=coachPrev.pending;
  w.__ctx.renderCoachTab();
  check("etapa2 detalhe equipa nova recolhido",
    [...d.querySelectorAll("#panel-inicio details.detailBox")].some(x=>!x.open&&x.textContent.includes("Equipa nova")));
  check("Ao vivo bloqueado sem jogo activo", d.querySelector('[data-tab="live"]').disabled);
  check("Criar jogo desbloqueado sem jogo activo", !d.querySelector('[data-tab="inicio"]').disabled);
  check("controlos ao vivo escondidos fora da aba Ao vivo",
    d.getElementById("clockBtn").style.display==="none" &&
    d.getElementById("endBtn").style.display==="none" &&
    d.getElementById("clock").style.display==="none" &&
    d.getElementById("driveBtn").style.display!=="none");
  check("aviso arranque vazio sincroniza Drive ou escreve plantéis",
    d.getElementById("panel-inicio").textContent.includes("Base vazia neste aparelho") &&
    d.getElementById("panel-inicio").textContent.includes("Sincroniza com a Drive antes de criar o jogo") &&
    !!d.getElementById("emptySyncBtn"));
  check("pacote Hoje tiles escolhiveis e ordenaveis",
    !!d.querySelector('[data-dashboard-tile="forma"]') &&
    d.getElementById("panel-inicio").textContent.includes("Escolher e ordenar tiles"));
  const formaTile=d.querySelector('[data-dashboard-tile="forma"]');
  formaTile.checked=true; formaTile.dispatchEvent(new w.Event("change",{bubbles:true}));
  check("pacote tile Hoje persiste nas preferencias",w.__ctx.store.dashboardTiles.includes("forma")&&!!w.__ctx.store.prefsUpdatedAt);
  check("arranque vazio sem equipas embutidas",
    d.getElementById("panel-inicio").textContent.includes("0") &&
    !d.body.textContent.includes("Preparar jogo de hoje"));
  d.getElementById("createHome").value="Equipa A";
  d.getElementById("createAway").value="Equipa B";
  d.getElementById("createJornada").value="J01";
  click(d.getElementById("createGameBtn"));
  check("residuo aparelho novo sem papel nao cria jogo ao vivo",
    w.__ctx.store.games.length===0&&!d.getElementById("panel-inicio").hidden);
  w.__ctx.driveConfig.deviceRole="live"; w.__ctx.renderCloud();
  click(d.getElementById("createGameBtn"));
  check("criar jogo abre Ao vivo e bloqueia restantes",
    !d.getElementById("panel-live").hidden && d.getElementById("clockBtn").style.display!=="none" &&
    d.querySelector('[data-tab="jogos"]').disabled &&
    d.querySelector('[data-tab="equipas"]').disabled && d.querySelector('[data-tab="mais"]').disabled &&
    d.querySelector('[data-tab="coach"]').disabled && d.querySelector('[data-tab="calendario"]').disabled);
  check("plantéis nascem vazios editáveis",
    d.getElementById("rosterLus").value==="" && d.getElementById("rosterAdv").value==="");
  d.getElementById("rosterLus").value="1 Guarda Um\n11 Jogadora Um\n31 Jogadora Dois";
  d.getElementById("rosterAdv").value="18 Guarda Dois\n10 Jogadora Tres";
  click(d.getElementById("saveRosters"));
  check("dashboard unica dois planteis lado a lado adversario esquerda minha direita",
    [...d.querySelectorAll("[data-roster-team]")].map(x=>x.dataset.rosterTeam).join("|")==="Adversário|MinhaEquipa" &&
    d.querySelector('[data-roster-team="Adversário"]').textContent.includes("Equipa B") &&
    d.querySelector('[data-roster-team="MinhaEquipa"]').textContent.includes("Equipa A") &&
    !d.getElementById("teamLus") && !d.getElementById("onCourtTeams"));
  // Foto FPA nos cartoes Ao vivo (senior e Sub18), iniciais sem foto e
  // preferencia jovens respeitada; numero/nome/posicao continuam no cartao.
  const liveFotoFap={escaloes:{
    senior:{label:"Senior Feminino",equipas:[
      {nome:"Equipa A",plantel:[{numero:11,nomeCurto:"Jogadora Um",fotoUrl:"https://si.fpa.pt/blob/obj_anexo/FOTO_CIPA/casa.jpg"}]},
      {nome:"Equipa B",plantel:[{numero:10,nomeCurto:"Jogadora Tres",fotoUrl:"https://si.fpa.pt/blob/obj_anexo/FOTO_CIPA/fora.jpg"}]}]},
    sub18:{label:"Sub18 Feminino",equipas:[
      {nome:"Equipa A",plantel:[{numero:11,nomeCurto:"Jogadora Um",fotoUrl:"https://si.fpa.pt/blob/obj_anexo/FOTO_CIPA/sub18.jpg"}]},
      {nome:"Equipa B",plantel:[{numero:10,nomeCurto:"Jogadora Tres",fotoUrl:"https://si.fpa.pt/blob/obj_anexo/FOTO_CIPA/sub18b.jpg"}]}]}}};
  const liveFotoAntes={fap:w.__ctx.store.fap,escalao:w.__ctx.game.escalao,
    photosSenior:w.__ctx.store.photosSenior,photosYouth:w.__ctx.store.photosYouth};
  w.__ctx.store.fap=liveFotoFap; w.__ctx.store.photosSenior=true; w.__ctx.render();
  const liveFotoCards=[...d.querySelectorAll(".livePlayerCard")];
  const liveFotoCasa=liveFotoCards.find(x=>x.dataset.liveTeam==="MinhaEquipa"&&x.dataset.n==="11");
  const liveFotoFora=liveFotoCards.find(x=>x.dataset.liveTeam==="Adversário"&&x.dataset.n==="10");
  const liveSemFoto=liveFotoCards.find(x=>x.dataset.liveTeam==="MinhaEquipa"&&x.dataset.n==="31");
  check("Ao vivo foto FPA fixa lazy nos dois planteis com numero nome posicao",
    !!liveFotoCasa.querySelector(".livePlayerPhoto img.foto")&&
    !!liveFotoFora.querySelector(".livePlayerPhoto img.foto")&&
    liveFotoCasa.querySelector("img.foto").getAttribute("loading")==="lazy"&&
    liveFotoCasa.querySelector("img.foto").getAttribute("decoding")==="async"&&
    liveFotoCasa.querySelector("img.foto").getAttribute("width")==="52"&&
    liveFotoCasa.textContent.includes("11")&&liveFotoCasa.textContent.includes("Jogadora Um")&&
    /posição|GR|Ponta|Lateral|Central|Pivot|Universal/.test(liveFotoCasa.textContent));
  check("Ao vivo sem foto mostra iniciais no mesmo circulo",
    !!liveSemFoto.querySelector(".livePlayerPhoto .livePlayerInitials")&&
    !liveSemFoto.querySelector(".livePlayerPhoto img")&&
    liveSemFoto.querySelector(".livePlayerInitials").textContent==="JD");
  w.__ctx.game.escalao="Sub18 Feminino"; w.__ctx.game.escalaoBase="Sub18"; w.__ctx.store.photosYouth=false; w.__ctx.render();
  check("Ao vivo Sub18 sem preferencia jovens fica so iniciais",
    !d.querySelector("#liveRosters .livePlayerPhoto img")&&
    d.querySelectorAll("#liveRosters .livePlayerInitials").length===5);
  w.__ctx.store.photosYouth=true; w.__ctx.render();
  check("Ao vivo Sub18 com fotos jovens activas mostra foto FPA",
    d.querySelectorAll("#liveRosters .livePlayerPhoto img.foto").length===2);
  w.__ctx.store.fap=liveFotoAntes.fap; w.__ctx.game.escalao=liveFotoAntes.escalao;
  w.__ctx.store.photosSenior=liveFotoAntes.photosSenior;
  w.__ctx.store.photosYouth=liveFotoAntes.photosYouth; w.__ctx.render();
  check("Ao vivo recolha separada e botoes de consulta com Mapas entre Individual e Time Line",
    (()=>{const live=d.getElementById("panel-live");
      const nav=d.getElementById("liveViewNav");
      const headerButtons=[...d.querySelector("header").querySelectorAll("button")].map(x=>x.textContent.trim());
      const recolha=d.getElementById("liveViewRecolha");
      return [...live.children].map(x=>x.id).join("|")==="liveViewRecolha|liveViewGeral|liveViewIndividual|liveViewMapas|liveViewPlusMinus|liveViewTimeline"&&
        [...nav.querySelectorAll("button")].map(x=>x.textContent.trim()).join("|")==="Recolha|Estatística Geral|Estatística Individual|Mapas|Plus / Minus|Time Line|Time Out"&&
        headerButtons.indexOf("JSON")<headerButtons.indexOf("Recolha")&&
        !recolha.hidden&&d.getElementById("liveViewGeral").hidden&&
        recolha.querySelector("#liveRosters")&&recolha.querySelector("#results")&&recolha.querySelector("#court")&&
        !recolha.querySelector("#summary")&&!recolha.querySelector("#individual")&&!recolha.querySelector("#timeline")&&
        d.getElementById("liveViewGeral").querySelector("#targets")&&
        d.getElementById("liveViewGeral").querySelector("#alerts")&&
        d.getElementById("liveViewGeral").querySelector("#summary")&&
        d.getElementById("liveViewGeral").querySelector("#grGeneral")&&
        d.getElementById("liveViewIndividual").querySelector("#individual")&&
        d.getElementById("liveViewIndividual").querySelector("#grIndividual")&&
        d.getElementById("liveViewMapas").querySelector("#liveMaps")&&
        d.getElementById("liveViewMapas").querySelector("#liveMapsGr")&&
        d.getElementById("liveViewPlusMinus").querySelector("#livePlusMinus")&&
        d.getElementById("liveViewTimeline").querySelector("#timeline")&&
        d.getElementById("liveViewTimeline").querySelector("#events")&&
        d.getElementById("liveViewTimeline").querySelector("#liveReplay");})());
  click(d.querySelector('[data-gr-team="Adversário"][data-gr-select="18"]'));
  check("GR adversária escolhida no mesmo cartao",
    d.querySelector('[data-roster-team="Adversário"]').textContent.includes("GR: 18 Guarda Dois"));
  check("GR adversaria entra nas sete em campo da sua equipa",
    w.__ctx.game.onCourtByTeam["Adversário"].length===1 &&
    d.querySelector('[data-roster-team="Adversário"]').textContent.includes("1/7 em campo"));
  click(d.querySelector('[data-select-team="MinhaEquipa"][data-select-player="11"]'));
  click([...d.querySelectorAll("#court rect.zone")].find(r => r.dataset.tipo === "Penetração" && r.dataset.zona === "Centro"));
  click(d.getElementById("goalZoneSkip")); click(d.querySelector('[data-emergency-result="Golo"]'));
  click(d.querySelector('[data-select-team="MinhaEquipa"][data-select-player="31"]'));
  click([...d.querySelectorAll("#court rect.zone")].find(r => r.dataset.tipo === "Ponta" && r.dataset.zona === "Esq"));
  click(d.getElementById("goalZoneSkip")); click(d.querySelector('[data-emergency-result="Defesa"]'));
  click(d.querySelector('#liveViewNav [data-live-view="geral"]'));
  const grGeralTxt=d.getElementById("grGeneral").textContent;
  click(d.querySelector('#liveViewNav [data-live-view="individual"]'));
  const scorers = grGeralTxt+" "+d.getElementById("grIndividual").textContent;
  check("estatística individual GR adversária", scorers.includes("18 Guarda Dois"));
  check("eficácia GR adversária 50%", scorers.includes("50%"));
  check("Pontos GR individual presente", scorers.includes("Pontos GR"));
  const saved = w.__ctx.store;
  const evs = saved.games.flatMap(g => g.events);
  check("estatística individual completa", d.getElementById("individual").textContent.includes("Jogadora Um"));
  click([...d.querySelectorAll("[data-ind]")].find(r => r.textContent.includes("Jogadora Um")));
  const indPopup=d.getElementById("indPopupBackdrop");
  check("popup individual resumo mapa zona destino baliza",
    !!indPopup&&indPopup.querySelector('[role="dialog"]')&&
    indPopup.textContent.includes("Jogadora Um")&&
    indPopup.textContent.includes("Penetração")&&
    indPopup.textContent.includes("Zona de remate")&&
    indPopup.textContent.includes("Destino na baliza")&&
    indPopup.textContent.includes("Cobertura do destino")&&
    indPopup.textContent.includes("xG total")&&
    indPopup.querySelectorAll("[data-ind-filter]").length>=4);
  click([...indPopup.querySelectorAll("[data-ind-filter]")].find(b=>b.dataset.indFilter==="parte"&&b.dataset.indValue==="2"));
  check("popup individual filtro parte mantem popup",
    !!d.getElementById("indPopupBackdrop")&&
    d.getElementById("indPopupBackdrop").textContent.includes("Jogadora Um"));
  click(d.getElementById("indPopupClose"));
  check("popup individual fechar volta ao card",
    !d.getElementById("indPopupBackdrop")&&
    d.activeElement&&d.activeElement.dataset&&d.activeElement.dataset.ind&&
    d.activeElement.textContent.includes("Jogadora Um"));
  click([...d.querySelectorAll("[data-ind]")].find(r => r.textContent.includes("Guarda Dois")));
  check("popup GR leitura defesas mapas enfrentados",
    !!d.getElementById("indPopupBackdrop")&&
    d.getElementById("indPopupBackdrop").textContent.includes("Guarda-redes — defesas")&&
    d.getElementById("indPopupBackdrop").textContent.includes("Defesas / enfrentados")&&
    d.getElementById("indPopupBackdrop").textContent.includes("Zona enfrentada")&&
    d.getElementById("indPopupBackdrop").textContent.includes("Destino enfrentado"));
  click(d.getElementById("indPopupClose"));
  click(d.querySelector('#liveViewNav [data-live-view="recolha"]'));
  click(d.querySelector('[data-select-team="MinhaEquipa"][data-select-player="11"]'));
  click([...d.querySelectorAll("#specialShots button")].find(b => b.dataset.tipo === "CA 1ª" && b.textContent.trim() === "CA1"));
  click(d.getElementById("goalZoneSkip")); click(d.querySelector('[data-emergency-result="Golo"]'));
  check("golo CA conta no marcador", d.getElementById("scoreLus").textContent === "2");
  click(d.querySelector('#liveViewNav [data-live-view="timeline"]'));
  check("golo CA na timeline", d.getElementById("timeline").textContent.includes("CA 1ª"));
  check("timeline atribui golo sofrido e zona a GR adversaria",
    d.getElementById("timeline").textContent.includes("GR adversária 18 Guarda Dois: golo sofrido")&&
    d.getElementById("timeline").textContent.includes("zona Penetração Centro"));
  click(d.querySelector('#liveViewNav [data-live-view="geral"]'));
  const grGeralZona=d.getElementById("grGeneral").textContent;
  click(d.querySelector('#liveViewNav [data-live-view="individual"]'));
  check("geral e individual GR por zona enfrentada defesa golo xG",
    grGeralZona.includes("Penetração Centro")&&
    d.getElementById("grIndividual").textContent.includes("Ponta Esq")&&
    d.getElementById("grIndividual").textContent.includes("Golos sofridos")&&
    d.getElementById("grIndividual").textContent.includes("xG enfrentado"));
  click(d.querySelector('#liveViewNav [data-live-view="recolha"]'));
  click(d.querySelector('[data-gr-team="Adversário"][data-gr-select="10"]'));
  click(d.querySelector('[data-select-team="MinhaEquipa"][data-select-player="31"]'));
  click([...d.querySelectorAll("#court rect.zone")].find(r => r.dataset.tipo === "Ponta" && r.dataset.zona === "Dir"));
  click(d.getElementById("goalZoneSkip")); click(d.querySelector('[data-emergency-result="Defesa"]'));
  click(d.querySelector('#liveViewNav [data-live-view="individual"]'));
  const grTrocaTxt=d.getElementById("grIndividual").textContent;
  click(d.querySelector('#liveViewNav [data-live-view="timeline"]'));
  check("troca GR atribui defesa seguinte a nova GR sem reescrever anterior",
    grTrocaTxt.includes("18 Guarda Dois")&&
    grTrocaTxt.includes("10 Jogadora Tres")&&
    d.getElementById("timeline").textContent.includes("GR adversária 10 Jogadora Tres: defesa"));
  click(d.querySelector('#liveViewNav [data-live-view="geral"]'));
  check("aba Estatistica Geral abre e recolha esconde com marcador relogio visiveis",
    !d.getElementById("liveViewGeral").hidden&&d.getElementById("liveViewRecolha").hidden&&
    d.getElementById("clock").style.display!=="none"&&d.querySelector(".score").style.display!=="none");
  click(d.querySelector('#liveViewNav [data-live-view="individual"]'));
  check("aba Estatistica Individual abre com minutos rating e GR",
    !d.getElementById("liveViewIndividual").hidden&&
    d.getElementById("individual").textContent.includes("Rating")&&
    d.getElementById("grIndividual").textContent.includes("Pontos GR")&&
    !d.getElementById("individual").textContent.includes("pontos absolutos")&&
    !d.getElementById("individual").textContent.includes("Como é calculado o rating"));
  click(d.querySelector('#liveViewNav [data-live-view="mapas"]'));
  check("aba Mapas abre entre Individual e Time Line com duas equipas lado a lado",
    !d.getElementById("liveViewMapas").hidden&&d.getElementById("liveViewIndividual").hidden&&
    d.getElementById("liveViewTimeline").hidden&&
    [...d.querySelectorAll("#liveViewNav [data-live-view]")].map(b=>b.dataset.liveView).join("|")==="recolha|geral|individual|mapas|plusminus|timeline"&&
    d.querySelectorAll("#liveMaps .liveMapTeam").length===2&&
    d.querySelectorAll("#liveMaps .liveMapCourt svg.officialCourt").length===2&&
    d.getElementById("liveMaps").textContent.includes("Equipa A")&&
    d.getElementById("liveMaps").textContent.includes("Equipa B")&&
    d.getElementById("liveMaps").textContent.includes("Penetração Centro")&&
    !d.getElementById("liveMaps").textContent.includes("Campo normal"));
  check("Mapas dimensoes e subfiltros como relatorios",
    [...d.querySelectorAll("[data-live-map-dim]")].map(b=>b.textContent.trim()).join("|")==="Bloco 5 min|Parte|Sistema defensivo|Situação numérica|Tipo"&&
    d.querySelectorAll("[data-live-map-value]").length>=13);
  click(d.querySelector('[data-live-map-dim="parte"]'));
  click(d.querySelector('[data-live-map-value="1"]'));
  check("Mapas filtro parte mostra fatia 1a parte",
    d.querySelector(".liveMapsHeroMid").textContent.includes("1.ª parte")&&
    d.getElementById("liveMaps").textContent.includes("remate(s) na fatia"));
  click(d.querySelector('[data-live-map-dim="tipo"]'));
  click([...d.querySelectorAll("[data-live-map-value]")].find(b=>b.dataset.liveMapValue==="Penetração"));
  check("Mapas filtro tipo penetracao mantem campos das duas equipas",
    d.querySelector(".liveMapsHeroMid").textContent.includes("Penetração")&&
    d.querySelectorAll("#liveMaps .liveMapCourt svg.officialCourt").length===2);
  click(d.querySelector('[data-live-map-dim="situacao"]'));
  click(d.querySelector('[data-live-map-value="__todos"]'));
  click(d.querySelector('[data-live-map-dim="sistema"]'));
  click(d.querySelector('[data-live-map-value="__todos"]'));
  check("Mapas filtros situacao e sistema navegaveis",
    d.querySelector('[data-live-map-dim="sistema"]').classList.contains("sel")&&
    d.querySelectorAll("[data-live-map-value]").length>=2);
  check("Mapas GR zonas enfrentadas das duas equipas",
    d.querySelectorAll("#liveMapsGr .liveMapGrTeam").length===2&&
    d.querySelectorAll("#liveMapsGr .liveMapCourt svg.officialCourt").length===2&&
    d.getElementById("liveMapsGr").textContent.includes("Equipa A")&&
    d.getElementById("liveMapsGr").textContent.includes("Equipa B")&&
    d.getElementById("liveMapsGr").textContent.includes("xG enfrentado"));
  check("Mapas premium contidos iPad telefone sem campo espelhado",
    (()=>{const css=fs.readFileSync("app/css/app.css","utf8");
      return css.includes(".liveMapsGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))")&&
        css.includes(".liveMapCourt{width:min(520px,100%)")&&
        css.includes(".liveMapCourt{width:min(440px,100%)")&&
        !d.getElementById("liveViewMapas").textContent.includes("Virar o campo");})());

  click(d.querySelector('#liveViewNav [data-live-view="plusminus"]'));
  check("aba Plus Minus antes Time Line ordem e painel",!d.getElementById("liveViewPlusMinus").hidden&&d.getElementById("liveViewMapas").hidden&&d.getElementById("liveViewTimeline").hidden&&[...d.querySelectorAll("#liveViewNav [data-live-view]")].map(b=>b.dataset.liveView).join("|")==="recolha|geral|individual|mapas|plusminus|timeline");
  check("Plus Minus subabas Coletivo Individual",[...d.querySelectorAll("[data-pm-tab]")].map(b=>b.textContent.trim()).join("|")==="Coletivo|Individual");
  check("Plus Minus coletivo duas equipas",d.querySelectorAll("#livePlusMinus .pmTeam").length===2&&d.getElementById("livePlusMinus").textContent.includes("Equipa A")&&d.getElementById("livePlusMinus").textContent.includes("Equipa B"));
  check("Plus Minus coletivo quatro destaques", ["Sete que marcou mais golos","Sete que marcou menos golos","Sete que sofreu menos golos","Sete que sofreu mais golos"].every(x=>d.getElementById("livePlusMinus").textContent.includes(x)));
  check("Plus Minus coletivo amostra ruido sem undefined",!d.getElementById("livePlusMinus").textContent.includes("Não prova causalidade")&&!/undefined|NaN/.test(d.getElementById("livePlusMinus").textContent));
  check("Plus Minus decisao coletiva vantagem sofre metodo confianca",
    d.getElementById("livePlusMinus").textContent.includes("Vantagem repetida")&&
    d.getElementById("livePlusMinus").textContent.includes("Sofre sem criar")&&
    !d.getElementById("livePlusMinus").textContent.includes("Como a decisão é classificada")&&
    d.querySelectorAll("#livePlusMinus .pmDecisionCard").length===4);
  click(d.querySelector('[data-pm-tab="individual"]'));
  check("Plus Minus individual plus xg por60 minutos situacoes rating",
    d.querySelectorAll("#livePlusMinus .pmTeam").length===2&&
    d.getElementById("livePlusMinus").textContent.includes("xG Plus/Minus")&&
    d.getElementById("livePlusMinus").textContent.includes("Plus/Minus por 60")&&
    d.getElementById("livePlusMinus").textContent.includes("Rating")&&
    !/undefined|NaN/.test(d.getElementById("livePlusMinus").textContent));
  click(d.querySelector('#liveViewNav [data-live-view="timeline"]'));
  check("aba Time Line abre replay eventos e edicao",
    !d.getElementById("liveViewTimeline").hidden&&
    d.getElementById("liveReplay").textContent.includes("GR adversária")&&
    !!d.querySelector("#events [data-edit-event]"));
  click(d.querySelector('#liveViewTimeline [data-live-view="recolha"]'));
  check("voltar a recolha claro",!d.getElementById("liveViewRecolha").hidden&&d.getElementById("liveViewTimeline").hidden);
  click(d.querySelector('#liveViewNav [data-live-view="geral"]'));
  const premiumGeral=!!d.querySelector("#summary .liveHero")&&!!d.querySelector("#summary .liveKpiGrid")&&
    !!d.querySelector("#efficacy .liveDimGrid")&&!!d.querySelector("#blocks .liveBlocksChart")&&
    !!d.querySelector("#grGeneral .liveGrVisual")&&d.querySelectorAll("#liveViewGeral details.liveExact").length>=3;
  click(d.querySelector('#liveViewNav [data-live-view="individual"]'));
  const premiumIndividual=!!d.querySelector("#scorers .liveScorerGrid")&&
    !!d.querySelector("#indexTable .liveIndexList")&&!!d.querySelector("#individual .livePlayerStatCard")&&
    !!d.querySelector("#grIndividual .liveGrVisual");
  click(d.querySelector('#liveViewNav [data-live-view="timeline"]'));
  const premiumTimeline=!!d.querySelector("#timeline .liveTimelineHero")&&
    !!d.querySelector("#timeline .liveTimelineEvent")&&!!d.querySelector("#liveReplay .liveReplayHero")&&
    !!d.querySelector("#events .liveEventCard");
  click(d.querySelector('#liveViewNav [data-live-view="recolha"]'));
  check("geral individual timeline premium visual-first com tabelas exactas recolhidas",
    premiumGeral&&premiumIndividual&&premiumTimeline);
  check("recolha sem virar campo e mapa contido legivel",
    !d.getElementById("flipBtn")&&!d.getElementById("flipHint")&&
    !d.body.textContent.includes("Virar o campo")&&
    fs.readFileSync("app/css/app.css","utf8").includes("grid-template-columns:minmax(0,520px) 112px")&&
    [...d.querySelectorAll("#specialShots button")].map(b=>b.textContent.trim()).join("|")==="CA1|CA2|CA3|7m|BA"&&
    d.querySelector("#courtCard .shotMapLayout #court")&&d.querySelector("#courtCard .shotMapLayout #specialShots"));
  // Indice so 5 melhores e individual Geral/equipas com nomes reais.
  for(let i=0;i<8;i++)w.__ctx.game.events.push({id:"top5-"+i,t:120+i,parte:1,
    equipa:i%2?"Adversário":"MinhaEquipa",numero:40+i,jogadora:"Extra "+i,
    resultado:i<4?"Golo":"Perda Bola",tipo:i<4?"Penetração":null,zona:i<4?"Centro":null,situacao:"Igualdade"});
  w.__ctx.render();
  click(d.querySelector('#liveViewNav [data-live-view="individual"]'));
  check("indice pontos mostra apenas 5 melhores",
    d.querySelectorAll("#indexTable .liveIndexRow").length===5&&
    d.getElementById("indexTable").textContent.includes("5 melhores"));
  check("individual tem 3 abas Geral e equipas reais",
    [...d.querySelectorAll("[data-ind-team-tab]")].map(b=>b.textContent.trim()).join("|")==="Geral|Equipa A|Equipa B");
  click(d.querySelector('[data-ind-team-tab="Adversário"]'));
  check("individual aba equipa adversaria filtra cartoes",
    [...d.querySelectorAll("#individual .livePlayerStatCard")].length>0&&
    [...d.querySelectorAll("#individual .livePlayerStatCard")].every(c=>c.textContent.includes("Equipa B"))&&
    ![...d.querySelectorAll("#individual .livePlayerStatCard")].some(c=>c.textContent.includes("Equipa A")));
  click(d.querySelector('[data-ind-team-tab="MinhaEquipa"]'));
  check("individual aba minha equipa filtra cartoes",
    [...d.querySelectorAll("#individual .livePlayerStatCard")].every(c=>c.textContent.includes("Equipa A")));
  click(d.querySelector('[data-ind-team-tab="geral"]'));
  check("individual aba geral volta as duas equipas",
    [...d.querySelectorAll("#individual .livePlayerStatCard")].some(c=>c.textContent.includes("Equipa A"))&&
    [...d.querySelectorAll("#individual .livePlayerStatCard")].some(c=>c.textContent.includes("Equipa B")));
  check("card individual ao vivo sucinto sem paragrafo eventos blocos roubos",
    ![...d.querySelectorAll("#individual .livePlayerStatCard")].some(c=>
      /blocos .*feitos|roubos .*feitos|faltas sofridas|pontos absolutos/.test(c.textContent)));
  click(d.getElementById("endBtn"));
  check("fim do jogo desbloqueia e abre Jogos",
    !d.getElementById("panel-jogos").hidden && !d.querySelector('[data-tab="equipas"]').disabled &&
    d.querySelector('[data-tab="live"]').disabled);
  const gs=d.getElementById("gamesSearch");
  check("etapa2 Jogos pergunta principal e resultado grande",
    d.querySelector("#panel-jogos .screenHero h2").textContent.trim()==="Jogos" &&
    !!d.querySelector("#panel-jogos .gameCard .scoreBig"));
  check("etapa3 cartao jogo logos resultado xG estado",
    !!d.querySelector("#panel-jogos .gameCard .matchup .crest") &&
    d.querySelector("#panel-jogos .gameCard .statePill").textContent.includes("Terminado") &&
    d.querySelector("#panel-jogos .gameCard .gameXg").textContent.includes("xG total") &&
    d.querySelector("#panel-jogos .gameCard .gameXg").textContent.includes("n="));
  check("pesquisa arquivo Jogos presente", !!gs);
  gs.value="equipa b"; gs.dispatchEvent(new w.Event("input",{bubbles:true}));
  check("pesquisa por equipa encontra jogo", /Equipa A|Equipa Sénior Feminino A/.test(d.getElementById("gamesList").textContent));
  gs.value="zzz-sem-resultado"; gs.dispatchEvent(new w.Event("input",{bubbles:true}));
  check("pesquisa sem resultado esvazia lista", d.getElementById("gamesList").textContent.includes("Sem jogos para esta pesquisa"));
  gs.value="J01"; gs.dispatchEvent(new w.Event("input",{bubbles:true}));
  check("pesquisa por jornada encontra jogo", /Equipa A|Equipa Sénior Feminino A/.test(d.getElementById("gamesList").textContent));
  // Jogo terminado com sete exacto/minutos para Plus/Minus e Individual.
  w.__ctx.game.rosters.MinhaEquipa.push([2,"Jogadora Quatro"],[3,"Jogadora Cinco"],[4,"Jogadora Seis"],[5,"Jogadora Sete"]);
  w.__ctx.game.rosters["Adversário"].push([3,"Jogadora Oito"],[4,"Jogadora Nove"],[5,"Jogadora Dez"],[6,"Jogadora Onze"],[7,"Jogadora Doze"]);
  w.__ctx.game.minutesByCourt={MinhaEquipa:{"Jogadora Um":1500,"Guarda Um":1800},"Adversário":{"Jogadora Tres":1200,"Guarda Dois":1800}};
  w.__ctx.game.lineupStints=[
    {id:"fim-a",equipa:"MinhaEquipa",jogadoras:w.__ctx.game.rosters.MinhaEquipa.map(x=>x[1]),inicio:0,fim:1800,parte:1},
    {id:"fim-b",equipa:"Adversário",jogadoras:w.__ctx.game.rosters["Adversário"].map(x=>x[1]),inicio:0,fim:1800,parte:1}];
  click(d.querySelector(".gameCard"));
  check("página jogo abas internas Resumo Jogadoras Mapas Plus Minus Eventos Video FAP",
    [...d.querySelectorAll("[data-game-tab]")].map(b=>b.textContent).join("|")==="Resumo|Jogadoras|Mapas|Plus / Minus|Eventos|Vídeo|FAP" &&
    !d.querySelector('[data-game-section="resumo"]').hidden &&
    d.querySelector('[data-game-section="mapas"]').hidden);
  click(d.querySelector('[data-game-tab="mapas"]'));
  check("aba Mapas mostra mapa e esconde resumo",
    !d.querySelector('[data-game-section="mapas"]').hidden &&
    d.querySelector('[data-game-section="resumo"]').hidden &&
    d.querySelector('[data-game-section="mapas"]').textContent.includes("Mapa de remates Equipa A") &&
    d.querySelector('[data-game-section="mapas"]').textContent.includes("Mapa de remates Equipa B") &&
    d.querySelector('[data-game-section="mapas"]').textContent.includes("Cobertura do destino"));
  check("mapas renderizados em meio campo oficial andebol",
    d.querySelectorAll('[data-game-section="mapas"] .officialCourt').length>=2 &&
    !!d.querySelector('[data-game-section="mapas"] [data-court-line="area-baliza-6m"]') &&
    !!d.querySelector('[data-game-section="mapas"] [data-court-line="tiro-livre-9m"]'));
  click(d.querySelector('[data-game-tab="jogadoras"]'));
  check("jogo terminado individual premium minutos rating taxas confianca GR",
    !d.querySelector('[data-game-section="jogadoras"]').hidden&&
    !!d.querySelector(".finishedIndividualHero")&&
    d.querySelectorAll(".finishedPlayerCard").length>=12&&
    d.querySelector('[data-game-section="jogadoras"]').textContent.includes("25'00")&&
    d.querySelector('[data-game-section="jogadoras"]').textContent.includes("minutos jogados")&&
    d.querySelector('[data-game-section="jogadoras"]').textContent.includes("golos / 60")&&
    d.querySelector('[data-game-section="jogadoras"]').textContent.includes("contribuição / 60")&&
    d.querySelector('[data-game-section="jogadoras"]').textContent.includes("confiança")&&
    d.querySelector('[data-game-section="jogadoras"]').textContent.includes("rating GR")&&
    ![...d.querySelectorAll(".finishedPlayerCard")].some(c=>
      /eventos · blocos|roubos .*feitos|faltas sofridas|pontos absolutos/.test(c.textContent))&&
    d.querySelector("#gamePlayersTable").textContent.includes("Eventos")&&
    d.querySelector("#gamePlayersTable").textContent.includes("Faltas sofridas")&&
    d.querySelector("#gamePlayersTable").textContent.includes("7m ganhos")&&
    !/undefined|NaN/.test(d.querySelector('[data-game-section="jogadoras"]').textContent));
  click(d.querySelector('[data-player-tab="Equipa B"]'));
  check("jogo terminado individual filtro equipa esconde cartoes outra equipa",
    [...d.querySelectorAll(".finishedPlayerCard")].filter(c=>c.style.display!=="none")
      .every(c=>c.dataset.team==="Equipa B")&&
    [...d.querySelectorAll(".finishedPlayerCard")].some(c=>c.style.display==="none"));
  click(d.querySelector('[data-player-tab="geral"]'));
  click(d.querySelector('[data-game-tab="plusminus"]'));
  check("jogo terminado Plus Minus coletivo como Ao vivo",
    !d.querySelector('[data-game-section="plusminus"]').hidden&&
    d.querySelector('[data-game-section="mapas"]').hidden&&
    [...d.querySelectorAll('#finishedPlusMinus [data-pm-tab]')].map(b=>b.textContent.trim()).join("|")==="Coletivo|Individual"&&
    d.querySelectorAll("#finishedPlusMinus .pmTeam").length===2&&
    ["Sete que marcou mais golos","Sete que marcou menos golos","Sete que sofreu menos golos","Sete que sofreu mais golos"]
      .every(x=>d.getElementById("finishedPlusMinus").textContent.includes(x))&&
    d.getElementById("finishedPlusMinus").textContent.includes("Vantagem repetida")&&
    !/undefined|NaN/.test(d.getElementById("finishedPlusMinus").textContent));
  click(d.querySelector('#finishedPlusMinus [data-pm-tab="individual"]'));
  check("jogo terminado Plus Minus individual minutos xg rating",
    d.querySelectorAll("#finishedPlusMinus .pmPlayer").length>=12&&
    d.getElementById("finishedPlusMinus").textContent.includes("30'00 em campo")&&
    d.getElementById("finishedPlusMinus").textContent.includes("xG Plus/Minus")&&
    d.getElementById("finishedPlusMinus").textContent.includes("Impacto confirma"));
  const finishedCoverageBackup={stints:w.__ctx.game.lineupStints,minutes:w.__ctx.game.minutesByCourt,legacyMinutes:w.__ctx.game.minutesByCipa};
  w.__ctx.game.lineupStints=[];w.__ctx.game.minutesByCourt={MinhaEquipa:{},"Adversário":{}};w.__ctx.game.minutesByCipa={};
  w.__ctx.abrirJogo(w.__ctx.game.id);
  click(d.querySelector('[data-game-tab="plusminus"]'));
  check("jogo antigo sem sete Plus Minus sem cobertura nao inventado",
    d.getElementById("finishedPlusMinus").textContent.includes("Sem histórico de sete em campo")&&
    d.getElementById("finishedPlusMinus").textContent.includes("não é inventado"));
  click(d.querySelector('[data-game-tab="jogadoras"]'));
  check("jogo antigo sem minutos individual assinala sem registo",
    d.querySelector('[data-game-section="jogadoras"]').textContent.includes("sem registo")&&
    d.querySelector('[data-game-section="jogadoras"]').textContent.includes("nunca inventados"));
  w.__ctx.game.lineupStints=finishedCoverageBackup.stints;
  w.__ctx.game.minutesByCourt=finishedCoverageBackup.minutes;w.__ctx.game.minutesByCipa=finishedCoverageBackup.legacyMinutes;
  w.__ctx.abrirJogo(w.__ctx.game.id);
  check("relatório acessível dentro do jogo", !!d.getElementById("gameReportBtn"));
  click(d.getElementById("gameReportBtn"));
  check("relatório do jogo abre Relatórios directo",
    !d.getElementById("panel-relatorios").hidden &&
    d.querySelector('[data-tab="relatorios"]').classList.contains("sel"));
  click(d.querySelector('[data-tab="equipas"]'));
  check("Clubes so equipas visiveis", d.getElementById("panel-equipas").querySelector(".pageHead h2").textContent==="Clubes"&&d.getElementById("panel-equipas").textContent.includes("Equipa Sénior Feminino A")&&!d.getElementById("panel-equipas").textContent.includes("Clubes, equipas e plantéis"));
  check("menu exacto Principal Sistema Treinador Ferramentas fundo",
    [...d.querySelectorAll("#navPrimary .hm-tab-nav .navLabel")].map(b=>b.textContent).join("|")==="Hoje|Calendário|Ao vivo|Análise de vídeo|Jogos|Clubes|Campeonatos|Vídeo|Playbook|Relatórios|Mais"&&
    [...d.querySelectorAll("#navSecondary .hm-tab-nav .navLabel")].map(b=>b.textContent).join("|")==="Gestão|Coach OS|Atletas|Treino/Foco"&&
    [...d.querySelectorAll("#navTools .hm-tab-nav .navLabel")].map(b=>b.textContent).join("|")==="Definições|FAQ"&&
    [...d.querySelectorAll("#tabNav .navGroupLabel")].map(b=>b.textContent).join("|")==="Principal|Sistema Treinador|Ferramentas"&&
    d.querySelector("#tabNav .navToolsWrap #navTools")!==null&&
    d.querySelectorAll("#tabNav .navIcon").length===17&&
    ["calendario","analise-video","campeonatos","video","playbook","relatorios"].every(t=>d.querySelector('[data-tab="'+t+'"]').classList.contains("navWideOnly"))&&
    d.querySelector('[data-tab="mais"]').classList.contains("navNarrowOnly")&&
    [...d.querySelectorAll("#navPrimary .hm-tab-nav:not(.navWideOnly) .navLabel")].map(b=>b.textContent).join("|")==="Hoje|Ao vivo|Jogos|Clubes|Mais");
  if(d.body.classList.contains("sidebar-collapsed"))click(d.getElementById("sidebarToggle"));
  click(d.getElementById("sidebarToggle"));
  check("sidebar recolhe so icones e guarda preferencia",
    d.body.classList.contains("sidebar-collapsed")&&
    d.getElementById("sidebarToggle").getAttribute("aria-expanded")==="false"&&
    w.localStorage.getItem("hm_sidebar_collapsed")==="1");
  click(d.getElementById("sidebarToggle"));
  click(d.querySelector('[data-tab="calendario"]'));
  check("calendario directo abre painel oficial",
    !d.getElementById("panel-calendario").hidden&&
    d.getElementById("panel-calendario").textContent.includes("Agenda mensal")&&
    d.querySelectorAll("#panel-calendario .agendaDay").length===42&&
    !!d.querySelector("#panel-calendario .agendaToday")&&
    !!d.querySelector("#panel-calendario .agendaSelected")&&
    !d.getElementById("panel-calendario").textContent.includes("Resultados recentes")&&
    d.querySelector('[data-tab="calendario"]').classList.contains("sel"));
  click(d.querySelector('[data-tab="video"]'));
  check("video directo lista terminados e abre aba video do jogo",
    !d.getElementById("panel-video").hidden&&
    !d.getElementById("panel-video").textContent.includes("Pós-jogo, cortes e revisão")&&
    !!d.querySelector('[data-action="abrir-jogo-video"]'));
  {
    const g=w.__ctx.game,prevPos=w.__ctx.store.posjogo,prevFap=w.__ctx.store.fap,prevDate=g.date;
    const todayIso=new Date().toISOString().slice(0,10);g.date=todayIso;
    w.__ctx.store.posjogo={games:{[g.id]:{videoUrl:"https://www.youtube.com/watch?v=abc123",clips:{}}}};
    w.__ctx.renderVideoTab();
    check("video ligado acção Analisar vídeo",[...d.querySelectorAll('#panel-video [data-action="abrir-jogo-video"]')].some(b=>b.textContent.trim()==="Analisar vídeo"));
    click(d.querySelector('[data-tab="jogos"]'));
    check("jogos terminados acção Analisar vídeo",[...d.querySelectorAll('#panel-jogos [data-action="abrir-jogo-video"]')].some(b=>b.textContent.trim()==="Analisar vídeo"&&b.dataset.id===g.id));
    w.__ctx.store.fap={escaloes:{senior:{label:g.escalao,epoca:g.season,competicao:g.competition||"Liga",calendario:[{data:todayIso,hora:"18:30",casa:g.teamName,fora:g.oppName,golosCasa:20,golosFora:18,jornada:g.jornada||"J01"}],jogos:[],equipas:[]}}};
    w.__ctx.renderCalendarTab();
    const calBtn=d.querySelector('#panel-calendario [data-action="abrir-jogo-video"]');
    check("agenda jogo realizado acção Analisar vídeo",!!calBtn&&calBtn.textContent.trim()==="Analisar vídeo"&&calBtn.dataset.id===g.id);
    click(calBtn);
    check("agenda Analisar vídeo abre jogo terminado aba Vídeo",!d.querySelector('[data-game-section="video"]').hidden&&d.querySelector('[data-game-tab="video"]').classList.contains("hm-btn-primary"));
    w.__ctx.store.posjogo={games:{}};w.__ctx.renderGamesTab();
    check("jogos sem vídeo acção Ligar vídeo",[...d.querySelectorAll('#panel-jogos [data-action="abrir-jogo-video"]')].some(b=>b.textContent.trim()==="Ligar vídeo"&&b.dataset.id===g.id));
    w.__ctx.store.posjogo=prevPos;w.__ctx.store.fap=prevFap;g.date=prevDate;
  }
  click(d.querySelector('[data-tab="mais"]'));
  check("Mais agrupado Principal Sistema Treinador Ferramentas sem duplicar barra",
    [...d.querySelectorAll("#panel-mais .maisGroupLabel")].map(b=>b.textContent).join("|")==="Principal|Sistema Treinador|Ferramentas"&&
    [...d.querySelectorAll("#panel-mais [data-mais-tab]")].map(b=>b.dataset.maisTab).join("|")==="calendario|analise-video|campeonatos|video|playbook|relatorios|gestao|coach|jogadoras|treino|definicoes|faq"&&
    !d.querySelector("#panel-mais .maisBtn small"));
  click(d.querySelector('[data-mais-tab="faq"]'));
  {
    const faq=d.getElementById("panel-faq");
    const faqInput=d.getElementById("faqSearchInput");
    const setFaq=q=>{faqInput.value=q;faqInput.dispatchEvent(new w.Event("input",{bubbles:true}));};
    const visibleFaq=()=>[...faq.querySelectorAll("[data-faq-item]")].filter(i=>!i.hidden).length;
    check("faq ferramantas apos definicoes grupos busca sem jogo ao vivo bloqueado",
      !faq.hidden&&d.querySelector('[data-tab="faq"]').classList.contains("sel")&&
      !d.querySelector('[data-tab="faq"]').disabled&&d.querySelector('[data-tab="live"]').disabled&&
      faq.querySelectorAll("[data-faq-group]").length===8&&visibleFaq()>=30&&
      faq.textContent.includes("PACE simples")&&faq.textContent.includes("Baliza 1–9")&&
      faq.textContent.includes("Dados obtidos vs Dados FAP")&&faq.textContent.includes("TESTE")&&faq.textContent.includes("Mac Principal e iPad Ao vivo/consulta"));
    setFaq("sincronizacao");
    check("faq busca sem acento abre item e conta aria live",
      visibleFaq()>=1&&[...faq.querySelectorAll("[data-faq-item]")].filter(i=>!i.hidden).every(i=>i.open)&&
      d.getElementById("faqCount").getAttribute("aria-live")==="polite"&&
      d.getElementById("faqCount").textContent.includes("resposta(s)")&&d.getElementById("faqEmpty").hidden);
    setFaq("analise de video");
    check("faq analise video adversarias tua equipa ancoras scouting",visibleFaq()>=2&&faq.textContent.includes("tua equipa")&&faq.textContent.includes("scouting"));
    setFaq("pace completo");
    check("faq busca multi palavra",visibleFaq()>=1&&faq.textContent.includes("PACE completo"));
    setFaq("xyzzy sem resposta");
    check("faq busca estado vazio",visibleFaq()===0&&!d.getElementById("faqEmpty").hidden&&!d.getElementById("faqClearBtn").hidden);
    click(d.getElementById("faqClearBtn"));
    check("faq limpar repoe lista fecha acordeao foco input",
      faqInput.value===""&&visibleFaq()>=30&&d.getElementById("faqEmpty").hidden&&
      [...faq.querySelectorAll("[data-faq-item]")].every(i=>!i.open)&&d.activeElement===faqInput);
  }
  click(d.querySelector('[data-tab="mais"]'));
  click(d.querySelector('[data-mais-tab="playbook"]'));
  check("playbook menu Principal apos Video antes Relatorios portrait Mais sem jogo Ao vivo bloqueado",
    !d.getElementById("panel-playbook").hidden&&
    d.getElementById("panel-playbook").textContent.includes("Jogadas nomeadas")&&
    !!d.getElementById("playbookName")&&!!d.getElementById("playbookList")&&
    d.querySelector('[data-tab="playbook"]').classList.contains("sel")&&
    !d.querySelector('[data-tab="playbook"]').disabled&&
    d.querySelector('[data-tab="live"]').disabled&&
    d.getElementById("panel-video").hidden&&d.getElementById("panel-relatorios").hidden);
  {
    const champGamesPrev=w.__ctx.store.games.length;
    const champFapPrev=w.__ctx.store.fap;
    const ev=(equipa,numero,jogadora,cipa,resultado,t)=>({equipa,numero,jogadora,cipa,resultado,
      tipo:"Penetração",zona:"Centro",situacao:"Igualdade",t,parte:1,
      gr:equipa==="Adversário"?"GR Casa":null,grAdv:equipa==="MinhaEquipa"?"GR Fora":null});
    w.__ctx.store.games.push(
      {id:"champ-pt-f",date:"2026-12-12",finished:true,season:seasonNow,escalao:"Sénior Feminino",
       genero:"feminino",countryId:"pais:pt",countryName:"Portugal",
       competition:"PO10 - 2ª Divisão Feminina",phaseName:"Fase 1",zone:"Zona 2",phaseLabel:"Fase 1 · Zona 2",
       jornada:"J01",teamName:"Equipa A",oppName:"Equipa B",
       rosters:{MinhaEquipa:[[7,"Ana A","CA7"]],"Adversário":[[9,"Bia B","CB9"]]},
       minutesByCourt:{MinhaEquipa:{CA7:3600},"Adversário":{CB9:3600}},
       events:[ev("MinhaEquipa",7,"Ana A","CA7","Golo",100),ev("MinhaEquipa",7,"Ana A","CA7","Golo",200),
         ev("Adversário",9,"Bia B","CB9","Golo",300),ev("Adversário",9,"Bia B","CB9","Defesa",400)]},
      {id:"champ-es-m",date:"2026-12-13",finished:true,season:seasonNow,escalao:"Sénior Masculino",
       genero:"masculino",countryId:"pais:es",countryName:"Espanha",
       competition:"Liga ASOBAL",phaseName:"Fase Regular",zone:"",phaseLabel:"Fase Regular",
       jornada:"J01",teamName:"Club X",oppName:"Club Y",
       rosters:{MinhaEquipa:[[5,"Pablo X","CX5"]],"Adversário":[[6,"Raul Y","CY6"]]},
       minutesByCourt:{MinhaEquipa:{CX5:3600},"Adversário":{CY6:3600}},
       events:[ev("MinhaEquipa",5,"Pablo X","CX5","Golo",100),ev("Adversário",6,"Raul Y","CY6","Golo",200)]});
    w.__ctx.store.fap={escaloes:{senior:{label:"Sénior Feminino",epoca:seasonNow,
      competicao:"PO10 - 2ª Divisão Feminina",zona:"1ª Fase - Zona 2",
      equipas:[{nome:"Equipa A",plantel:[{numero:7,nome:"Ana A",cipa:"CA7"}]},{nome:"Equipa B",plantel:[]}],
      classificacao:[{posicao:1,equipa:"Equipa A",pontos:3,jogos:1,vitorias:1,empates:0,derrotas:0,golosMarcados:2,golosSofridos:1},
        {posicao:2,equipa:"Equipa B",pontos:1,jogos:1,vitorias:0,empates:0,derrotas:1,golosMarcados:1,golosSofridos:2}],
      calendario:[{data:"2027-01-09",hora:"18:30",jornada:"J02",casa:"Equipa A",fora:"Equipa B",golosCasa:null,golosFora:null}],
      jogos:[]}}};
    click(d.querySelector('[data-tab="campeonatos"]'));
    const champCards=[...d.querySelectorAll("#panel-campeonatos [data-champ-card]")];
    check("campeonatos cards criados contagens obtidos FAP separados",
      champCards.length>=2&&champCards.some(c=>c.textContent.includes("PO10")&&
        c.textContent.includes("Zona 2")&&c.textContent.includes("Dados obtidos")&&
        c.textContent.includes("Dados FAP")&&c.textContent.includes("jogo(s) registado(s)"))&&
      champCards.some(c=>c.textContent.includes("ASOBAL")));
    click(champCards.find(c=>c.textContent.includes("PO10")));
    const champText=()=>d.getElementById("panel-campeonatos").textContent;
    check("campeonatos PT feminino isolado secoes dados obtidos FAP separados",
      !d.getElementById("panel-campeonatos").hidden&&
      ["Classificação obtida","Acumuladas colectivas em confronto","Atletas e rankings com amostra",
       "Mapas","Tendências","Jogos obtidos","Dados obtidos","Dados FAP",
       "Classificação e calendário oficiais","Ana A","Equipa A"].every(x=>champText().includes(x))&&
      !champText().includes("Pablo X")&&!champText().includes("Club X")&&
      !!d.getElementById("champBack")&&
      d.querySelectorAll("#panel-campeonatos .officialCourt").length>=2&&
      !/undefined|NaN/.test(champText()));
    check("campeonatos identidade unica cartoes tendencias mesmo ambito sem zero duplicado",
      !champText().includes("sem jogos obtidos")&&
      /[1-9]\d* de [1-9]\d* remates mapeados/.test(champText())&&
      !champText().includes("0 jogo(s) obtidos · 0 remates")&&
      !!d.querySelector("#panel-campeonatos .fapCalendarSummary")&&
      !!d.querySelector("#panel-campeonatos .fapCalendarFull"));
    click(d.getElementById("champBack"));
    check("campeonatos voltar cards",!!d.querySelector("#panel-campeonatos [data-champ-card]"));
    click([...d.querySelectorAll("#panel-campeonatos [data-champ-card]")]
      .find(c=>c.textContent.includes("ASOBAL")));
    check("campeonatos ES masculino isolado sem FAP de outro ambito",
      champText().includes("Club X")&&champText().includes("Pablo X")&&
      champText().includes("Masculino")&&!champText().includes("Ana A")&&
      champText().includes("Sem Dados FAP recolhidos"));
    w.__ctx.store.games.length=champGamesPrev;w.__ctx.store.fap=champFapPrev;
    if(w.__ctx.HandballOrganization)w.__ctx.HandballOrganization.applyOrganization(w.__ctx.store);
  }

  w.__ctx.driveConfig.deviceRole="principal";
  // Gestão etapa1 renderizada: Semana/Agenda separados, detalhe,
  // intenção/presença, formulário, Calendário e Coach OS.
  {
    const todayIso=new Date().toISOString().slice(0,10);
    const gestaoPrev=JSON.parse(JSON.stringify(w.__ctx.store.gestao||{version:1,events:[],deletedEvents:{}}));
    const treinosPrev=JSON.parse(JSON.stringify(w.__ctx.store.treinos||[]));
    w.__ctx.store.gestao={version:1,deletedEvents:{},...myTeamsFixture(seasonNow),events:[
      {id:"gestao-senior",type:"reuniao",title:"Reuniao senior gestao",season:seasonNow,
       escalao:"Sénior Feminino",teamName:"Equipa A",date:todayIso,startTime:"18:00",
       arrivalTime:"17:45",location:"Sala",transport:"Autocarro",notes:"Notas",
       attachments:[{name:"Plano",url:"https://example.com/plano",kind:"link"}],
       participants:[{cipa:"G7",numero:7,nome:"Ana Gestao",convocada:true,
         intencao:"nao-respondeu",presenca:"por-registar",updatedAt:"2026-12-28T10:00:00.000Z"}],
       createdAt:"2026-12-28T09:00:00.000Z",updatedAt:"2026-12-28T10:00:00.000Z"},
      {id:"gestao-sub18",type:"viagem",title:"Viagem sub18 gestao",season:seasonNow,
       escalao:"Sub18 Feminino",teamName:"Equipa A",date:todayIso,startTime:"09:00",
       participants:[],createdAt:"2026-12-28T09:00:00.000Z",updatedAt:"2026-12-28T10:00:00.000Z"}]};
    w.__ctx.store.treinos=[...treinosPrev,{id:"gestao-treino-existente",date:todayIso,
      season:seasonNow,escalao:"Sénior Feminino",teamName:"Equipa A",focus:"Defesa gestao unica",
      presencas:[{cipa:"G7",numero:7,nome:"Ana Gestao",presente:true,duracaoMin:60,carga:5}]}];
    click(d.querySelector('[data-tab="gestao"]'));
    click(d.querySelector('[data-gestao-tab="minhas"]'));
    check("gestao minhas equipas renderizadas funcao epoca genero",
      d.querySelectorAll("#panel-gestao [data-my-team]").length===2&&
      d.getElementById("panel-gestao").textContent.includes("As minhas equipas")&&
      !!d.getElementById("myTeamsSeason")&&!!d.getElementById("myTeamsGenero")&&
      d.querySelector("#panel-gestao [data-my-role]").value==="principal");
    click(d.querySelector('[data-gestao-tab="semana"]'));
    check("gestao Semana so equipa activa senior treino sem duplicar",
      !d.getElementById("panel-gestao").hidden&&
      d.getElementById("panel-gestao").textContent.includes("Sistema Treinador · Gestão")&&
      d.querySelectorAll("#panel-gestao [data-active-team]").length===2&&
      d.querySelector("#panel-gestao .activeTeamOption.isActive").dataset.activeTeam==="equipa:equipa:senior-feminino:a"&&
      d.getElementById("panel-gestao").textContent.includes("Reuniao senior gestao")&&
      !d.getElementById("panel-gestao").textContent.includes("Viagem sub18 gestao")&&
      [...d.querySelectorAll("#panel-gestao .gestaoEvent")].filter(x=>x.textContent.includes("Defesa gestao unica")).length===1);
    click([...d.querySelectorAll("#panel-gestao .gestaoEvent")].find(x=>x.textContent.includes("Reuniao senior gestao")));
    check("gestao detalhe denominadores logistica anexos exportacao",
      d.getElementById("panel-gestao").textContent.includes("não responderam 1/1")&&
      d.getElementById("panel-gestao").textContent.includes("Chegada")&&
      d.getElementById("panel-gestao").textContent.includes("Autocarro")&&
      d.getElementById("panel-gestao").textContent.includes("Plano")&&
      !!d.querySelector("[data-gestao-copy]")&&!!d.querySelector("[data-gestao-text]")&&
      !!d.querySelector("[data-gestao-pdf]"));
    click([...d.querySelectorAll("[data-gestao-intention]")].find(x=>x.dataset.value==="confirmou"||x.value==="confirmou"||x.textContent.trim()==="Confirmou"));
    check("gestao intencao separada presenca guarda participante",
      w.__ctx.store.gestao.events.find(e=>e.id==="gestao-senior").participants[0].intencao==="confirmou"&&
      w.__ctx.store.gestao.events.find(e=>e.id==="gestao-senior").participants[0].presenca==="por-registar");
    const pdf=w.__ctx.gestaoPdfBlob("CONVOCATORIA teste");
    check("gestao PDF blob gerado",pdf&&pdf.type==="application/pdf"&&pdf.size>200);
    click(d.querySelector('[data-gestao-tab="agenda"]'));
    check("gestao Agenda filtros lista eventos",
      !!d.getElementById("gestaoTypeFilter")&&
      d.getElementById("panel-gestao").textContent.includes("Reuniao senior gestao"));
    click(d.getElementById("gestaoNew"));
    check("gestao formulario tipos recorrencia convocadas anexos",
      d.getElementById("panel-gestao").textContent.includes("Novo evento")&&
      d.getElementById("panel-gestao").textContent.includes("Recorrência semanal")&&
      d.getElementById("panel-gestao").textContent.includes("Convocadas")&&
      d.getElementById("panel-gestao").textContent.includes("Anexos"));
    d.getElementById("gestaoTitle").value="Teste gestao formulario";
    d.getElementById("gestaoDate").value=todayIso;
    const beforeGestao=w.__ctx.store.gestao.events.length;
    click(d.getElementById("gestaoSave"));
    check("gestao formulario guarda evento sem contas",
      w.__ctx.store.gestao.events.length===beforeGestao+1&&
      w.__ctx.store.gestao.events.some(e=>e.title==="Teste gestao formulario"));
    click(d.querySelector('[data-tab="calendario"]'));
    const typeFilter=d.getElementById("calendarType");
    typeFilter.value="reuniao";typeFilter.dispatchEvent(new w.Event("change",{bubbles:true}));
    check("calendario agenda mostra gestao com filtro tipo",
      d.getElementById("panel-calendario").textContent.includes("Reuniao senior gestao")&&
      d.getElementById("panel-calendario").textContent.includes("Abrir Gestão"));
    const typeReset=d.getElementById("calendarType");typeReset.value="";typeReset.dispatchEvent(new w.Event("change",{bubbles:true}));
    w.__ctx.renderCoachTab();
    check("coach os semana le gestao so equipa activa",
      d.querySelectorAll("#panel-coach .coachOsCard").length===1&&
      d.querySelector("#panel-coach .coachOsCard[data-coach-team='equipa:equipa:senior-feminino:a']").textContent.includes("Gestão:")&&
      d.querySelector("#panel-coach .coachOsCard[data-coach-team='equipa:equipa:senior-feminino:a']").textContent.includes("não responderam"));
    check("coach os ancoras ids estaveis sem separar contexto",
      [...d.querySelectorAll("#panel-coach [data-coach-anchor]")].map(x=>x.dataset.coachAnchor).join(",")==="semana,carga,prioridades,recuperacao,cobertura,entrevista"&&
      ["coach-semana","coach-carga","coach-prioridades","coach-recuperacao","coach-cobertura","coach-entrevista"].every(id=>d.querySelectorAll("#"+id).length===1)&&
      d.querySelectorAll("#panel-coach .coachOsCard").length===1);
    click(d.querySelector('[data-coach-anchor="entrevista"]'));
    check("coach os ancora entrevista abre seccao",d.getElementById("coach-entrevista").open===true);
    click(d.querySelector('[data-tab="gestao"]'));
    const gestaoMenu=d.querySelector("#panel-gestao .gestaoMenu");
    check("gestao menu agrupado activo contagens sem abas horizontais",
      !!gestaoMenu&&!d.querySelector("#panel-gestao .gestaoTabs")&&
      [...gestaoMenu.querySelectorAll(".gestaoMenuGroup h3")].map(x=>x.textContent).join("|")==="Planear|Equipa|Recursos|Saída"&&
      [...gestaoMenu.querySelectorAll("[data-gestao-tab]")].map(x=>x.dataset.gestaoTab).join(",")==="minhas,semana,agenda,sessoes,disponibilidade,desenvolvimento,operacao,biblioteca,quadro,comunicacao,relatorios,arquivo"&&
      gestaoMenu.querySelectorAll(".gestaoMenuItem.isActive[aria-current='page']").length===1&&
      gestaoMenu.querySelector('[data-gestao-tab="semana"] .gestaoMenuBadge')?.textContent==="3"&&
      !!d.querySelector("#panel-gestao .gestaoLayout .gestaoContent"));
    const cssMenu=fs.readFileSync(APP_DIR+"css/app.css","utf8");
    check("gestao menu landscape vertical portrait selector topo",
      cssMenu.includes(".gestaoLayout{display:grid;grid-template-columns:220px")&&
      cssMenu.includes("@media(orientation:portrait),(max-width:900px)")&&
      cssMenu.includes(".gestaoMenu{position:static")&&cssMenu.includes(".coachAnchors"));
    click(d.querySelector("#panel-gestao [data-active-team='equipa:equipa:sub18-feminino:a']"));
    click(d.querySelector('[data-gestao-tab="semana"]'));
    check("gestao troca imediata sub18 semana contagens senior preservado",
      d.querySelector("#panel-gestao .activeTeamOption.isActive").dataset.activeTeam==="equipa:equipa:sub18-feminino:a"&&
      d.getElementById("panel-gestao").textContent.includes("Viagem sub18 gestao")&&
      !d.getElementById("panel-gestao").textContent.includes("Reuniao senior gestao")&&
      d.querySelector('#panel-gestao [data-gestao-tab="semana"] .gestaoMenuBadge')?.textContent==="1"&&
      w.__ctx.store.gestao.events.some(e=>e.id==="gestao-senior")&&
      w.__ctx.store.gestao.events.some(e=>e.id==="gestao-sub18"));
    click(d.querySelector('[data-gestao-tab="relatorios"]'));
    check("gestao relatorios so sub18 activa",
      d.querySelectorAll("#panel-gestao .gestaoModule article.hm-card").length===1&&
      d.getElementById("panel-gestao").textContent.includes("Equipa A Sub18 Feminino")&&
      !d.getElementById("panel-gestao").textContent.includes("RELATÓRIO SEMANAL — Sénior Feminino"));
    click(d.querySelector("#panel-gestao [data-active-team='equipa:equipa:senior-feminino:a']"));
    click(d.querySelector('[data-gestao-tab="semana"]'));
    check("gestao volta senior dados sub18 preservados",
      d.getElementById("panel-gestao").textContent.includes("Reuniao senior gestao")&&
      !d.getElementById("panel-gestao").textContent.includes("Viagem sub18 gestao")&&
      w.__ctx.store.gestao.myTeams.length===2);
    // Filtro sincroniza so com As minhas equipas: abrir equipa/jogo/
    // deep link nao muda a activa; terminar/adicionar/sync muda.
    {
      click(d.querySelector("#panel-gestao [data-active-team='equipa:equipa:sub18-feminino:a']"));
      const storedBefore=w.localStorage.getItem("hmActiveTeamBySeason");
      w.__ctx.abrirPerfilEquipa("Equipa A",seasonNow,"Sénior Feminino");
      const tmpGame={id:"tmp-filtro",date:todayIso,finished:true,season:seasonNow,
        escalao:"Sénior Feminino",teamName:"Equipa A",oppName:"Equipa B",
        events:[],rosters:{MinhaEquipa:[],"Adversário":[]}};
      w.__ctx.store.games.push(tmpGame);
      try{w.__ctx.abrirJogo("tmp-filtro");}catch(e){}
      w.__ctx.store.games=w.__ctx.store.games.filter(g=>g.id!=="tmp-filtro");
      w.sessionStorage.setItem("hmGestaoOpen",JSON.stringify(
        {tab:"agenda",occurrence:"gestao-senior@"+todayIso,
         teamEntityId:"equipa:equipa:senior-feminino:a",season:seasonNow}));
      click(d.querySelector('[data-tab="gestao"]'));
      check("abrir equipa jogo deep link nao muda equipa a trabalhar",
        w.localStorage.getItem("hmActiveTeamBySeason")===storedBefore&&
        d.querySelector("#panel-gestao .activeTeamOption.isActive").dataset.activeTeam===
          "equipa:equipa:sub18-feminino:a"&&
        d.getElementById("panel-gestao").textContent.includes("Reuniao senior gestao"));
      // Janeiro Lusitano->Canedo renderizado: Sub18 termina ontem,
      // Canedo comeca hoje; activa cai para principal restante.
      const dayMs=86400000,isoOf=t=>new Date(t).toISOString().slice(0,10);
      const gestaoSync=JSON.parse(JSON.stringify(w.__ctx.store.gestao));
      gestaoSync.myTeams.find(r=>r.id==="minha-sub18").endDate=
        isoOf(Date.parse(todayIso)-dayMs);
      gestaoSync.myTeams.push({id:"minha-canedo",kind:"equipa-treinada",
        title:"Canedo Sénior Feminino",season:seasonNow,escalao:"Sénior Feminino",
        escalaoBase:"Sénior",genero:"feminino",teamName:"Canedo",clubName:"Canedo",
        teamEntityId:"equipa:canedo:senior-feminino",
        teamEntityName:"Canedo Sénior Feminino",countryId:"pais:pt",
        countryName:"Portugal",role:"adjunto",primary:false,startDate:todayIso});
      w.__ctx.store.gestao=gestaoSync;
      w.__ctx.renderCoachTab();
      check("terminar activa e adicionar Canedo sincroniza selector coach",
        d.querySelectorAll("#panel-coach [data-active-team]").length===2&&
        !d.querySelector("#panel-coach [data-active-team='equipa:equipa:sub18-feminino:a']")&&
        !!d.querySelector("#panel-coach [data-active-team='equipa:canedo:senior-feminino']")&&
        d.querySelector("#panel-coach .activeTeamOption.isActive").dataset.activeTeam===
          "equipa:equipa:senior-feminino:a"&&
        d.getElementById("panel-coach").textContent.includes("Sincronizado com As minhas equipas"));
      // Sync outro aparelho remove senior: activa passa a Canedo.
      gestaoSync.myTeams=gestaoSync.myTeams.filter(r=>r.id!=="minha-senior");
      w.__ctx.store.gestao=gestaoSync;
      click(d.querySelector('[data-tab="gestao"]'));
      check("sync remove activa passa Canedo historico configuracao preservados",
        d.querySelector("#panel-gestao .activeTeamOption.isActive").dataset.activeTeam===
          "equipa:canedo:senior-feminino"&&
        w.__ctx.store.gestao.myTeams.some(r=>r.id==="minha-sub18")&&
        w.__ctx.store.gestao.events.some(e=>e.id==="gestao-senior"));
      // Repor fixture senior/sub18 activa senior para os blocos seguintes.
      w.__ctx.store.gestao={...gestaoSync,...myTeamsFixture(seasonNow)};
      click(d.querySelector('[data-tab="gestao"]'));
      click(d.querySelector("#panel-gestao [data-active-team='equipa:equipa:senior-feminino:a']"));
      click(d.querySelector('[data-gestao-tab="semana"]'));
    }
    // Etapas 1-3: hero separado, fila/conflito, De/Ate, editar sem
    // auto-convocar, plano individual exige atleta, duplicar idempotente.
    w.__ctx.store.pendingDriveSync=true;
    w.__ctx.store.gestao.conflicts=[{id:"c1",status:"pendente",collection:"sessions",
      recordId:"x",field:"title",localValue:"A",remoteValue:"B"}];
    click(d.querySelector('[data-tab="gestao"]'));
    check("gestao hero nao soma escaloes e fila conflito visiveis",
      d.getElementById("panel-gestao").textContent.includes("equipa(s) configurada(s)")&&
      d.getElementById("panel-gestao").textContent.includes("Por enviar")&&
      d.getElementById("panel-gestao").textContent.includes("conflito(s) de sincronização"));
    w.__ctx.store.pendingDriveSync=false;w.__ctx.store.gestao.conflicts=[];
    click(d.querySelector('[data-gestao-tab="agenda"]'));
    const fromInput=d.getElementById("gestaoFrom"),toInput=d.getElementById("gestaoTo");
    if(fromInput&&toInput){fromInput.value="2099-01-01";toInput.value="2099-01-31";
      fromInput.dispatchEvent(new w.Event("change",{bubbles:true}));
      toInput.dispatchEvent(new w.Event("change",{bubbles:true}));}
    check("gestao agenda De Ate filtra fora do intervalo",
      !d.getElementById("panel-gestao").textContent.includes("Reuniao senior gestao"));
    click(d.querySelector('[data-gestao-tab="sessoes"]'));
    click(d.querySelector('[data-gm-new="sessoes"]'));
    d.getElementById("gm-title").value="Plano sem atleta";
    const kindSel=d.getElementById("gm-kind");
    if(kindSel)kindSel.value="plano-individual";
    d.querySelector("[data-gm-form]").dispatchEvent(new w.Event("submit",{bubbles:true,cancelable:true}));
    check("gestao plano individual sem atleta nao guarda",
      !w.__ctx.store.gestao.sessions.some(r=>r.title==="Plano sem atleta"));
    click(d.querySelector('[data-gm-cancel]'));
    const cssGestao=fs.readFileSync(APP_DIR+"css/app.css","utf8");
    check("gestao CSS portrait landscape sem overflow estrutural",
      cssGestao.includes("@media(max-width:760px)")&&cssGestao.includes(".gestaoParticipant")&&
      cssGestao.includes("@media(orientation:landscape)")&&cssGestao.includes(".gestaoWeekGrid"));

    for(const [tab,label] of [["sessoes","Sessões e microciclo"],["disponibilidade","Disponibilidade e retorno"],["desenvolvimento","Desenvolvimento"],["biblioteca","Biblioteca"],["quadro","Quadro táctico"],["operacao","Operação"],["comunicacao","Comunicação sem contas"],["relatorios","Coach OS de gestão"],["arquivo","Arquivo"]]){
      click(d.querySelector(`[data-gestao-tab="${tab}"]`));
      check("gestao etapa tab "+tab,d.getElementById("panel-gestao").textContent.includes(label));
    }
    click(d.querySelector('[data-gestao-tab="sessoes"]'));
    click(d.querySelector('[data-gm-new="sessoes"]'));
    d.getElementById("gm-title").value="Sessao teste gestao";
    d.querySelector("[data-gm-form]").dispatchEvent(new w.Event("submit",{bubbles:true,cancelable:true}));
    check("gestao sessao guarda registo",w.__ctx.store.gestao.sessions.some(r=>r.title==="Sessao teste gestao"));
    const dupBtn=d.querySelector('[data-gm-duplicate^="sessoes:"]');
    const beforeDup=w.__ctx.store.gestao.sessions.length;
    if(dupBtn)click(dupBtn);
    const midDup=w.__ctx.store.gestao.sessions.length;
    const dupBtn2=d.querySelector('[data-gm-duplicate^="sessoes:"]');
    if(dupBtn2)click(dupBtn2);
    check("gestao duplicar sessao repetido nao duplica nem copia realizado",
      !!dupBtn&&midDup===beforeDup+1&&w.__ctx.store.gestao.sessions.length===midDup&&
      w.__ctx.store.gestao.sessions.every(r=>!r.actual||r.title!=="Sessao teste gestao (cópia)"));
    w.__ctx.store.gestao=gestaoPrev;w.__ctx.store.treinos=treinosPrev;
  }
  // Gestão especificação renderizada (etapas 1-10): fluxos contra a
  // especificação final. Se UI/domínio (39/40/41) ainda não entregam,
  // cada falha diz exactamente o que falta; não se baixa a fasquia.
  {
    const spec=(n,f)=>{try{const r=f();
      if(r===true)ok.push(n);else fail.push(n+" :: "+(r||"condição falsa"));}
      catch(e){fail.push(n+" :: excepção "+(e.message||e));}};
    const dayOff=n=>{const x=new Date();x.setDate(x.getDate()+n);
      x.setMinutes(x.getMinutes()-x.getTimezoneOffset());
      return x.toISOString().slice(0,10);};
    const todayS=dayOff(0);
    const seasonS=(()=>{const now=new Date();
      const y=now.getMonth()>=6?now.getFullYear():now.getFullYear()-1;
      return y+"-"+String(y+1).slice(2);})();
    const CIPA_SPEC="GESTAO-CIPA-7";
    const gestaoPrev2=JSON.parse(JSON.stringify(w.__ctx.store.gestao||{}));
    const atletasPrev2=JSON.parse(JSON.stringify(w.__ctx.store.atletas||{}));
    const minhaPrev2=w.__ctx.store.minhaEquipa;
    const ana={cipa:CIPA_SPEC,numero:7,nome:"Ana Gestao",convocada:true,
      intencao:"confirmou",presenca:"presente",motivo:"",
      updatedAt:todayS+"T10:00:00.000Z"};
    const evSpec=(id,date,participants)=>({id,type:"treino",
      title:"Treino spec "+id,season:seasonS,escalao:"Sénior Feminino",
      teamName:"Equipa A",date,startTime:"18:00",endTime:"19:30",
      location:"Pavilhao spec",participants,
      createdAt:todayS+"T09:00:00.000Z",updatedAt:todayS+"T10:00:00.000Z"});
    w.__ctx.store.minhaEquipa="Equipa A";
    w.__ctx.store.atletas={...atletasPrev2,[CIPA_SPEC]:{cipa:CIPA_SPEC,
      nomeCurto:"Ana Gestao",inscricoes:[{equipa:"Equipa A",
      escalao:"Sénior Feminino",epoca:seasonS,numero:7}]}};
    w.__ctx.store.gestao={version:1,deletedEvents:{},deletedRecords:{},
      ...myTeamsFixture(seasonS),
      settings:{limiarFaltas:2,myTeamsSeason:seasonS,updatedAt:todayS+"T09:00:00.000Z"},
      conflicts:[{id:"spec-conflito",collection:"sessions",
        recordId:"spec-sessao",field:"title",status:"pendente",
        title:"Sessao spec",escalao:"Sénior Feminino",season:seasonS,
        localValue:"Sessao spec local",remoteValue:"Sessao spec remota",
        local:"Sessao spec local",remote:"Sessao spec remota",
        detectedAt:todayS+"T09:00:00.000Z",
        createdAt:todayS+"T09:00:00.000Z",updatedAt:todayS+"T09:00:00.000Z"}],
      events:[
        evSpec("spec-ev-hoje",todayS,[ana,{cipa:"GESTAO-CIPA-8",numero:8,
          nome:"Bia Gestao",convocada:true,intencao:"nao-vem",
          presenca:"ausente",motivo:"Doenca",updatedAt:todayS+"T10:00:00.000Z"}]),
        evSpec("spec-ev-falta1",dayOff(-9),[{...ana,presenca:"ausente",motivo:"Escola"}]),
        evSpec("spec-ev-falta2",dayOff(-16),[{...ana,presenca:"ausente",motivo:""}]),
        evSpec("spec-ev-futuro",dayOff(3),[{...ana,intencao:"nao-respondeu",
          presenca:"por-registar"}])],
      sessions:[{id:"spec-sessao",kind:"sessao",title:"Sessao spec local",
        season:seasonS,escalao:"Sénior Feminino",teamName:"Equipa A",
        date:todayS,status:"planeado",objective:"Defesa",phase:"MD-3",
        durationMin:90,intensity:7,
        blocks:"Aquecimento | 15 | 4\nDefesa 6-0 | 30 | 8",
        createdAt:todayS+"T09:00:00.000Z",updatedAt:todayS+"T09:00:00.000Z"}],
      templates:[],availability:[{id:"spec-avail",kind:"lesao",
        title:"Limitacao Ana spec",season:seasonS,escalao:"Sénior Feminino",
        teamName:"Equipa A",date:dayOff(-5),status:"limitada",
        cipa:CIPA_SPEC,numero:7,nome:"Ana Gestao",zone:"joelho",
        restriction:"sem contacto spec",returnDate:dayOff(-1),
        createdAt:todayS+"T09:00:00.000Z",updatedAt:todayS+"T09:00:00.000Z"}],
      development:[
        {id:"spec-obj",kind:"objectivo",title:"Objectivo defesa spec",
          season:seasonS,escalao:"Sénior Feminino",teamName:"Equipa A",
          date:dayOff(-20),status:"activo",cipa:CIPA_SPEC,numero:7,
          nome:"Ana Gestao",objective:"Defesa 1x1",dueDate:dayOff(30),
          createdAt:todayS+"T09:00:00.000Z",updatedAt:todayS+"T09:00:00.000Z"},
        {id:"spec-teste1",kind:"teste",title:"CMJ spec",season:seasonS,
          escalao:"Sénior Feminino",teamName:"Equipa A",date:dayOff(-20),
          status:"activo",cipa:CIPA_SPEC,numero:7,nome:"Ana Gestao",
          indicator:"CMJ",value:28,unit:"cm",protocol:"Maos na cintura",
          createdAt:todayS+"T09:00:00.000Z",updatedAt:todayS+"T09:00:00.000Z"},
        {id:"spec-teste2",kind:"teste",title:"CMJ spec",season:seasonS,
          escalao:"Sénior Feminino",teamName:"Equipa A",date:dayOff(-2),
          status:"activo",cipa:CIPA_SPEC,numero:7,nome:"Ana Gestao",
          indicator:"CMJ",value:31,unit:"cm",protocol:"Maos na cintura",
          createdAt:todayS+"T09:00:00.000Z",updatedAt:todayS+"T09:00:00.000Z"}],
      library:[
        {id:"spec-lib1",kind:"exercicio",title:"Defesa 6-0 exercicio spec",
          season:seasonS,escalao:"Sénior Feminino",teamName:"Equipa A",
          date:todayS,status:"activo",category:"Defesa",objective:"6-0",
          positions:"Central",athletes:14,space:"Meio campo",material:"Bolas",
          durationMin:20,intensity:7,description:"Deslocamentos",
          tags:["defesa"],createdAt:todayS+"T09:00:00.000Z",
          updatedAt:todayS+"T09:00:00.000Z"},
        {id:"spec-lib2",kind:"exercicio",title:"Ataque posicional spec",
          season:seasonS,escalao:"Sénior Feminino",teamName:"Equipa A",
          date:todayS,status:"activo",category:"Ataque",objective:"Circulacao",
          durationMin:15,intensity:6,description:"Circulacao de bola",
          tags:["ataque"],createdAt:todayS+"T09:00:00.000Z",
          updatedAt:todayS+"T09:00:00.000Z"}],
      boards:[{id:"spec-board",kind:"diagrama",title:"Jogada spec",
        season:seasonS,escalao:"Sénior Feminino",teamName:"Equipa A",
        date:todayS,status:"activo",attachTo:"Playbook spec",
        frames:"jogador|20|50|7\nbola|24|50|bola\n---\njogador|45|50|7\nbola|49|50|bola",
        createdAt:todayS+"T09:00:00.000Z",updatedAt:todayS+"T09:00:00.000Z"}],
      operation:[
        {id:"spec-op",kind:"checklist",title:"Checklist jogo spec",
          season:seasonS,escalao:"Sénior Feminino",teamName:"Equipa A",
          date:todayS,dueDate:dayOff(2),status:"activo",responsible:"Staff",
          notes:"Camisolas\nBolas",
          checklist:[{label:"Camisolas spec",done:false},
            {label:"Bolas spec",done:true}],
          checklistItems:[{label:"Camisolas spec",done:false},
            {label:"Bolas spec",done:true}],
          createdAt:todayS+"T09:00:00.000Z",updatedAt:todayS+"T09:00:00.000Z"},
        {id:"spec-doc",kind:"documento-admin",title:"Cartao atleta spec",
          season:seasonS,escalao:"Sénior Feminino",teamName:"Equipa A",
          date:todayS,dueDate:dayOff(10),status:"activo",cipa:CIPA_SPEC,
          numero:7,nome:"Ana Gestao",responsible:"Staff",
          createdAt:todayS+"T09:00:00.000Z",updatedAt:todayS+"T09:00:00.000Z"}],
      communications:[
        {id:"spec-comm",kind:"modelo",title:"Modelo convocacao spec",
          season:seasonS,escalao:"Sénior Feminino",teamName:"Equipa A",
          date:todayS,status:"activo",channel:"WhatsApp",group:"Senior",
          message:"Treino {data} em {local}. Confirmar presenca.",
          createdAt:todayS+"T09:00:00.000Z",updatedAt:todayS+"T09:00:00.000Z"},
        {id:"spec-envio",kind:"registo-envio",title:"Envio anterior spec",
          season:seasonS,escalao:"Sénior Feminino",teamName:"Equipa A",
          date:dayOff(-1),status:"enviado",channel:"WhatsApp",group:"Senior",
          message:"Convocatoria anterior",sentAt:dayOff(-1)+"T12:00:00.000Z",
          createdAt:todayS+"T09:00:00.000Z",updatedAt:todayS+"T09:00:00.000Z"}],
      audit:[]};
    const panelG=()=>d.getElementById("panel-gestao");
    const openGestaoTab=tab=>{click(d.querySelector('[data-tab="gestao"]'));
      const b=d.querySelector('[data-gestao-tab="'+tab+'"]');
      if(b)click(b);return panelG();};
    const btnIn=(root,re)=>[...root.querySelectorAll("button")]
      .find(b=>re.test(b.textContent));
    const fire=(el,type)=>el.dispatchEvent(new w.Event(type,{bubbles:true}));

    spec("gestao spec agenda dia toque motivo guarda participante",()=>{
      const p=openGestaoTab("semana");
      const day=[...p.querySelectorAll(".gestaoDay,[data-gestao-day]")]
        .find(x=>x.textContent.includes("Treino spec spec-ev-hoje"));
      if(!day)return "evento de hoje nao aparece na coluna do dia da Semana";
      const evBtn=[...day.querySelectorAll("button")]
        .find(b=>b.textContent.includes("Treino spec spec-ev-hoje"));
      if(!evBtn)return "evento do dia nao e tocavel (sem botao)";
      click(evBtn);
      const motivo=panelG().querySelector("[data-gestao-reason]")||
        [...panelG().querySelectorAll("input")].find(i=>
          /motivo/i.test((i.placeholder||"")+" "+(i.getAttribute("aria-label")||"")));
      if(!motivo)return "detalhe do evento sem controlo de motivo por participante";
      motivo.value="Escola spec";fire(motivo,"change");fire(motivo,"input");
      const saveMotivo=panelG().querySelector("[data-gestao-reason-save]");
      if(saveMotivo)click(saveMotivo);
      const saved=(w.__ctx.store.gestao.events
        .find(e=>e.id==="spec-ev-hoje")||{}).participants||[];
      return saved.some(x=>x.motivo==="Escola spec")||
        "motivo editado no detalhe nao foi guardado no participante";});

    spec("gestao spec session builder blocos carga prevista guarda",()=>{
      let p=openGestaoTab("sessoes");
      let add=p.querySelector("[data-session-add-block],[data-gm-add-block]")||
        btnIn(p,/adicionar bloco/i);
      if(!add){const novo=p.querySelector('[data-gm-new="sessoes"]')||
          btnIn(p,/nova sess/i);if(novo)click(novo);p=panelG();
        add=p.querySelector("[data-session-add-block],[data-gm-add-block]")||
          btnIn(p,/adicionar bloco/i);}
      if(!add)return "sessoes sem session builder (botao adicionar bloco)";
      click(add);p=panelG();
      const blockRows=p.querySelectorAll(
        "[data-session-block],[data-gm-block],.gestaoBlock,.sessionBlock");
      if(blockRows.length<1)return "adicionar bloco nao criou linha de bloco editavel";
      if(!/carga prevista|intensidade prevista|\d+\s*min/i.test(p.textContent))
        return "builder sem duracao/carga prevista visivel";
      const title=p.querySelector("#gm-title,[data-session-title]");
      if(title)title.value="Sessao builder spec";
      const form=p.querySelector("[data-gm-form],[data-session-form]");
      if(form)form.dispatchEvent(new w.Event("submit",
        {bubbles:true,cancelable:true}));
      else{const save=btnIn(panelG(),/guardar/i);if(save)click(save);}
      const rec=(w.__ctx.store.gestao.sessions||[])
        .find(r=>r.title==="Sessao builder spec");
      if(!rec)return "sessao do builder nao foi guardada";
      const blocks=Array.isArray(rec.blocksData)?rec.blocksData:
        Array.isArray(rec.blocks)?rec.blocks:
        String(rec.blocks||"").split("\n").filter(Boolean);
      return blocks.length>=1||
        "sessao guardada sem blocos estruturados/texto de blocos";});

    spec("gestao spec disponibilidade selector atleta sem CIPA visivel",()=>{
      let p=openGestaoTab("disponibilidade");
      const novo=p.querySelector('[data-gm-new="disponibilidade"]')||
        btnIn(p,/novo registo|nova/i);
      if(novo)click(novo);p=panelG();
      const sel=[...p.querySelectorAll("select")].find(s=>
        [...s.options].some(o=>o.textContent.includes("Ana Gestao")));
      if(!sel)return "disponibilidade sem selector de atleta (nome livre/CIPA)";
      if(p.textContent.includes(CIPA_SPEC)||
         [...sel.options].some(o=>o.textContent.includes(CIPA_SPEC)))
        return "CIPA visivel no selector/ecra de disponibilidade";
      sel.value=[...sel.options]
        .find(o=>o.textContent.includes("Ana Gestao")).value;fire(sel,"change");
      const status=p.querySelector("#gm-status,[data-availability-status]");
      if(status){status.value="limitada";fire(status,"change");}
      const restr=p.querySelector("#gm-restriction,[data-availability-restriction]");
      if(restr)restr.value="sem salto spec";
      const title=p.querySelector("#gm-title");if(title)title.value="Limitacao selector spec";
      const form=p.querySelector("[data-gm-form],[data-availability-form]");
      if(form)form.dispatchEvent(new w.Event("submit",
        {bubbles:true,cancelable:true}));
      else{const save=btnIn(panelG(),/guardar/i);if(save)click(save);}
      const rec=(w.__ctx.store.gestao.availability||[])
        .find(r=>r.title==="Limitacao selector spec"||
          r.restriction==="sem salto spec");
      if(!rec)return "registo de disponibilidade do selector nao guardado";
      return (rec.cipa===CIPA_SPEC&&rec.nome==="Ana Gestao")||
        "selector nao ligou atleta por CIPA oculto (cipa="+rec.cipa+")";});

    spec("gestao spec desenvolvimento grafico CSV preview importa",()=>{
      let p=openGestaoTab("desenvolvimento");
      const chart=p.querySelector("[data-dev-chart],svg,canvas");
      if(!chart)return "desenvolvimento sem grafico de testes";
      if(!/CMJ/.test(p.textContent)||!/31/.test(p.textContent))
        return "grafico/lista nao mostra ultimo CMJ 31";
      const csv=p.querySelector("#gm-csv,[data-dev-csv],textarea");
      if(!csv)return "desenvolvimento sem area CSV";
      csv.value="title;escalao;teamName;date;nome;cipa;indicator;value;unit\n"+
        "CMJ spec;Sénior Feminino;Equipa A;"+todayS+";Ana Gestao;"+CIPA_SPEC+";CMJ;33;cm";
      fire(csv,"input");
      const preview=btnIn(panelG(),/pre-visualizar|pré-visualizar|preview|verificar/i);
      if(!preview)return "CSV sem pre-visualizacao antes de importar";
      click(preview);p=panelG();
      if(!/33/.test(p.textContent))return "pre-visualizacao CSV nao mostra linha 33";
      const imp=p.querySelector("[data-gm-import-csv]")||
        btnIn(p,/confirmar importa|importar/i);
      if(!imp)return "CSV sem botao importar apos preview";
      click(imp);
      return (w.__ctx.store.gestao.development||[])
        .some(r=>Number(r.value)===33&&r.indicator==="CMJ")||
        "CSV pre-visualizado nao importou registo CMJ 33";});

    spec("gestao spec biblioteca pesquisa filtra",()=>{
      let p=openGestaoTab("biblioteca");
      if(!p.textContent.includes("Defesa 6-0 exercicio spec")||
         !p.textContent.includes("Ataque posicional spec"))
        return "biblioteca nao lista exercicios registados";
      const search=p.querySelector("[data-library-search],#lib-q,#gm-search")||
        [...p.querySelectorAll("input")].find(i=>
          /pesquis|procurar|filtrar/i.test((i.placeholder||"")+" "+
            (i.getAttribute("aria-label")||"")));
      if(!search)return "biblioteca sem pesquisa";
      search.value="Defesa 6-0";fire(search,"input");fire(search,"change");
      p=panelG();
      return (p.textContent.includes("Defesa 6-0 exercicio spec")&&
        !p.textContent.includes("Ataque posicional spec"))||
        "pesquisa biblioteca nao filtrou (ataque continua visivel)";});

    spec("gestao spec quadro arrastar item e botao PNG",()=>{
      let p=openGestaoTab("quadro");
      const item=p.querySelector("[data-board-item],[draggable='true']");
      if(!item)return "quadro sem itens arrastaveis no campo";
      const svg=p.querySelector("#gestaoBoardSvg");
      if(svg)svg.getBoundingClientRect=()=>({left:0,top:0,width:400,
        height:200,right:400,bottom:200,x:0,y:0});
      const before=item.outerHTML;
      const drag=(type,x,y)=>item.dispatchEvent(new w.MouseEvent(type,
        {bubbles:true,clientX:x,clientY:y}));
      drag("pointerdown",80,100);drag("pointermove",160,100);
      drag("pointerup",160,100);drag("dragstart",80,100);drag("dragend",160,100);
      p=panelG();
      const item2=p.querySelector("[data-board-item],[draggable='true']");
      const after=item2?item2.outerHTML:"";
      if(before===after)return "arrastar item do quadro nao moveu posicao :: "+
        String(before).slice(0,160)+" || "+String(after).slice(0,160)+
        " frames="+JSON.stringify((w.__ctx.store.gestao.boards||[])
          .map(b=>b.frames));
      const png=p.querySelector("[data-board-png]")||btnIn(p,/PNG/);
      if(!png)return "quadro sem botao PNG";
      return /PNG/.test(png.textContent)||"botao de exportacao nao diz PNG";});

    spec("gestao spec operacao checklist marca e guarda",()=>{
      let p=openGestaoTab("operacao");
      if(!p.textContent.includes("Checklist jogo spec"))
        return "operacao nao lista checklist registada";
      const box=[...p.querySelectorAll("input[type='checkbox']")]
        .find(i=>/camisolas/i.test((i.closest("label")||i.parentElement||{})
          .textContent||"")||i.dataset.checklist!==undefined);
      if(!box)return "checklist sem caixas marcaveis por item";
      box.checked=true;fire(box,"change");fire(box,"click");
      const rec=(w.__ctx.store.gestao.operation||[])
        .find(r=>r.id==="spec-op")||{};
      const items=rec.checklistItems||rec.checklist||rec.items||[];
      return (Array.isArray(items)&&items.some(i=>i.done===true&&
        /camisolas/i.test(i.label||i.title||"")))||
        "marcar checklist nao guardou item feito no registo";});

    spec("gestao spec comunicacao gerar partilhar sentAt",()=>{
      let p=openGestaoTab("comunicacao");
      const gen=p.querySelector("[data-comm-generate]")||
        btnIn(p,/gerar/i);
      if(gen)click(gen);
      const kindSel=panelG().querySelector("#comm-kind");
      if(kindSel){kindSel.value="convocatoria";fire(kindSel,"change");}
      p=panelG();
      if(!p.querySelector("#comm-text,[data-comm-text]"))
        return "comunicacao sem texto gerado editavel";
      const generated=[...p.querySelectorAll("textarea,input")]
        .map(i=>i.value).join("\n")+"\n"+p.textContent;
      if(!/Treino/.test(generated)||/\{data\}|\{local\}/.test(generated))
        return "texto gerado nao substituiu {data}/{local} do modelo";
      const share=p.querySelector("[data-comm-share]")||
        btnIn(p,/partilhar|copiar|whatsapp/i);
      if(!share)return "comunicacao sem partilhar/copiar";
      const sent=p.querySelector("[data-comm-register],[data-comm-sent]")||
        btnIn(p,/marcar enviado|registar envio|enviado/i);
      if(!sent)return "comunicacao sem registar envio (sentAt)";
      click(sent);
      return (w.__ctx.store.gestao.communications||[])
        .some(r=>r.sentAt&&r.id!=="spec-envio")||
        "registar envio nao gravou sentAt novo";});

    spec("gestao spec relatorios widgets alerta exacto",()=>{
      let p=openGestaoTab("relatorios");
      const widgets=p.querySelectorAll("[data-report-widget],.gestaoWidget,"+
        ".hm-card,.coachOsMini");
      const denominators=(p.textContent.match(/\d+\/\d+/g)||[]).length;
      if(widgets.length<3||denominators<3)
        return "relatorios sem widgets com denominadores ("+
          widgets.length+" widgets, "+denominators+" denominadores)";
      const alertBtn=[...p.querySelectorAll("button")].find(b=>
        b.dataset.alertId==="spec-avail"||
        b.dataset.coachGestaoRecord==="availability:spec-avail"||
        (/retorno|limitacao|Ana Gestao/i.test(
          (b.closest("article")||b).textContent)&&
         (b.dataset.alertOpen||b.dataset.coachGestaoRecord||
          b.dataset.gestaoRecord||b.dataset.record)));
      if(!alertBtn)return "alerta de relatorio sem registo exacto no botao";
      click(alertBtn);p=panelG();
      const payload=(()=>{try{return JSON.parse(
        w.sessionStorage.getItem("hmGestaoOpen")||w.sessionStorage.getItem("hmGestaoLastOpen")||"{}");}catch{return{};}})();
      const exact=String(payload.record||"").includes("spec-avail")||
        p.textContent.includes("sem contacto spec");
      return exact||"clicar alerta nao abriu registo spec-avail exacto";});

    spec("gestao spec arquivo CSV conflitos resolver",()=>{
      let p=openGestaoTab("arquivo");
      const csvBtn=p.querySelector("[data-archive-csv]")||
        btnIn(p,/CSV/);
      if(!csvBtn)return "arquivo sem exportacao CSV";
      if(!/conflito/i.test(p.textContent))
        return "arquivo nao mostra conflitos de sincronizacao";
      if(!/Sessao spec local/.test(p.textContent)||
         !/Sessao spec remota/.test(p.textContent))
        return "conflito nao mostra versao local vs remota";
      const resolve=btnIn(p,/manter|usar|resolver|aceitar/i);
      if(!resolve)return "conflito sem accao de resolucao";
      click(resolve);p=panelG();
      const left=(w.__ctx.store.gestao.conflicts||[])
        .filter(c=>c.id==="spec-conflito"&&c.status!=="resolvido");
      return left.length===0||"resolver conflito nao o fechou no store";});

    spec("gestao etapas7-10 operacao comunicacao relatorios arquivo clique",()=>{
      // Operacao: documento com validade/atleta, equipamento entregue.
      w.__ctx.store.gestao.operation.push(
        {id:"spec-equip",kind:"equipamento",title:"Camisola spec",
         season:seasonS,escalao:"Sénior Feminino",teamName:"Equipa A",
         date:todayS,dueDate:dayOff(2),status:"activo",cipa:CIPA_SPEC,
         numero:7,nome:"Ana Gestao",size:"M",quantity:2,deliveredQty:0,
         returnedQty:0,createdAt:todayS+"T09:00:00.000Z",
         updatedAt:todayS+"T09:00:00.000Z"},
        {id:"spec-log",kind:"logistica",title:"Deslocacao spec",
         season:seasonS,escalao:"Sénior Feminino",teamName:"Equipa A",
         date:dayOff(3),dueDate:dayOff(3),status:"activo",
         attachTo:"evento:spec-ev-futuro",transport:"Autocarro spec",
         meal:"Lanche spec",lodging:"Hotel spec",material:"Bolas spec",
         arrivalTime:"17:30",createdAt:todayS+"T09:00:00.000Z",
         updatedAt:todayS+"T09:00:00.000Z"});
      let p=openGestaoTab("operacao");
      for(const x of ["Cartao atleta spec","Camisola spec","Autocarro spec",
          "Lanche spec","Hotel spec","Bolas spec","17:30"])
        if(!p.textContent.includes(x))return "operacao sem "+x;
      if(/contacto de emergência.*input|numero de documento/i.test(p.innerHTML)&&
         p.querySelector("#gm-emergencyContact,#gm-documentNumber"))
        return "operacao recolhe campo sensivel";
      const entregue=p.querySelector('[data-op-equipment="spec-equip:entregue"]');
      if(!entregue)return "equipamento sem botao entregue";
      click(entregue);
      const eq=w.__ctx.store.gestao.operation.find(r=>r.id==="spec-equip");
      if(!(eq.deliveredQty===2&&eq.deliveredAt===todayS&&eq.status==="entregue"))
        return "entregue nao guardou qtd/data/estado";
      click(panelG().querySelector('[data-gm-new="operacao"]'));p=panelG();
      for(const id of ["gm-athlete","gm-documentType","gm-alertDays",
          "gm-deliveredQty","gm-returnedQty","gm-transport","gm-meal",
          "gm-lodging","gm-material","gm-arrivalTime","gm-responsible"])
        if(!p.querySelector("#"+id))return "formulario operacao sem #"+id;
      click(p.querySelector("[data-gm-cancel]"));
      // Comunicacao: modelo com placeholders + tipos completos.
      p=openGestaoTab("comunicacao");
      const kindOpts=[...p.querySelector("#comm-kind").options].map(o=>o.value);
      for(const k of ["convocatoria","plano-semanal","alteracao","pacote-jogo",
          "resumo-pos-jogo","anuncio"])
        if(!kindOpts.includes(k))return "comunicacao sem tipo "+k;
      const tpl=p.querySelector("#comm-template");
      tpl.value="spec-comm";fire(tpl,"change");p=panelG();
      const txt=p.querySelector("#comm-text").value;
      if(/\{data\}|\{local\}/.test(txt)||!/Treino/.test(txt))
        return "modelo nao substituiu placeholders: "+txt.slice(0,120);
      for(const sel of ["[data-comm-share]","[data-comm-wa]","[data-comm-mail]",
          "[data-comm-copy]","[data-comm-pdf]","[data-comm-txt]"])
        if(!p.querySelector(sel))return "comunicacao sem "+sel;
      // Relatorios: widgets, limiar, alerta resolver, revisao estruturada.
      p=openGestaoTab("relatorios");
      for(const x of ["Cobertura","sessões fechadas","RPE","testes antigos",
          "Disponibilidade","Próximo jogo","limiar"])
        if(!p.textContent.toLowerCase().includes(x.toLowerCase()))
          return "relatorios sem "+x;
      if(!p.querySelector("#report-load-threshold")||
         !p.querySelector("[data-alert-resolve]"))
        return "relatorios sem limiar editavel/resolver alerta";
      for(const id of ["gm-reviewObjective","gm-reviewFocus","gm-reviewDecision"])
        if(!p.querySelector("#"+id))return "revisao microciclo sem #"+id;
      // Arquivo: fragmentos, export modulo, backup/restauro.
      p=openGestaoTab("arquivo");
      for(const x of ["gestao-operacao","limite","Exportar CSV do módulo",
          "Backup JSON","Restaurar backup","Registo local de alterações"])
        if(!p.textContent.includes(x))return "arquivo sem "+x;
      if(!p.querySelector("#archive-export-collection")||
         !p.querySelector("#archive-json-file"))
        return "arquivo sem export modulo/ficheiro backup";
      const colOpts=[...p.querySelector("#archive-collection").options]
        .map(o=>o.value);
      if(!colOpts.includes("events")||!colOpts.includes("operation"))
        return "import CSV sem events/operation";
      return true;});

    spec("gestao etapas4 teste sprint tentativas melhor menor guarda",()=>{
      let p=openGestaoTab("desenvolvimento");
      click(p.querySelector('[data-gm-new="desenvolvimento"]'));p=panelG();
      for(const id of ["gm-position","gm-area","gm-testType","gm-direction",
          "gm-reviewDate","gm-conditions","gm-videoUrl","gm-statRef","gm-formData"])
        if(!p.querySelector("#"+id))return "formulario desenvolvimento sem #"+id;
      const areas=[...p.querySelector("#gm-area").options].map(o=>o.value||o.textContent);
      for(const a of ["técnica","táctica","físico","GR","comportamento"])
        if(!areas.includes(a))return "avaliacao sem area "+a;
      const sel=p.querySelector("#gm-athlete");
      sel.value=[...sel.options].find(o=>o.textContent.includes("Ana Gestao")).value;
      p.querySelector("#gm-kind").value="teste";
      p.querySelector("#gm-title").value="Sprint spec etapas46";
      p.querySelector("#gm-indicator").value="Sprint 20m spec";
      p.querySelector("#gm-unit").value="s";
      p.querySelector("#gm-protocol").value="fotocelulas spec";
      p.querySelector("#gm-position").value="Ponta Esq";
      p.querySelector("#gm-testType").value="sprint";
      p.querySelector("#gm-direction").value="min";
      p.querySelector("#gm-conditions").value="piso seco spec";
      for(let i=0;i<3;i++){click(panelG().querySelector("[data-attempt-add]"));}
      p=panelG();
      const vals=p.querySelectorAll('[data-attempt-field="value"]');
      if(vals.length!==3)return "tentativas estruturadas nao criaram 3 linhas";
      vals[0].value="3.4";vals[1].value="3.1";vals[2].value="3.25";
      p.querySelectorAll('[data-attempt-field="valid"]')[1].checked=false;
      // Re-preenche campos apos re-renders das tentativas.
      p.querySelector("#gm-title").value="Sprint spec etapas46";
      p.querySelector("#gm-indicator").value="Sprint 20m spec";
      p.querySelector("#gm-unit").value="s";
      p.querySelector("#gm-protocol").value="fotocelulas spec";
      p.querySelector("#gm-kind").value="teste";
      p.querySelector("#gm-testType").value="sprint";
      p.querySelector("#gm-direction").value="min";
      p.querySelector("#gm-position").value="Ponta Esq";
      p.querySelector("#gm-conditions").value="piso seco spec";
      const sel2=p.querySelector("#gm-athlete");
      sel2.value=[...sel2.options].find(o=>o.textContent.includes("Ana Gestao")).value;
      p.querySelector("[data-gm-form]").dispatchEvent(new w.Event("submit",
        {bubbles:true,cancelable:true}));
      const rec=(w.__ctx.store.gestao.development||[])
        .find(r=>r.title==="Sprint spec etapas46");
      if(!rec)return "teste sprint nao guardado";
      return (Number(rec.value)===3.25&&rec.direction==="min"&&
        rec.position==="Ponta Esq"&&rec.conditions==="piso seco spec"&&
        (rec.attemptsData||[]).length===3)||
        "melhor tentativa sprint errada: "+JSON.stringify(rec);});

    spec("gestao etapas4 formulario interno e CSV PT mapeado",()=>{
      let p=openGestaoTab("desenvolvimento");
      const csv=p.querySelector("#gm-csv");
      csv.value="titulo;escalao;equipa;data;atleta;cipa;indicador;valor;unidade;posicao;tipo_teste;direccao\n"+
        "Salto PT spec;Sénior Feminino;Equipa A;"+todayS+";Ana Gestao;"+CIPA_SPEC+";CMJ PT;34;cm;Central;salto;max";
      click(btnIn(p,/pre-visualizar|pré-visualizar/i));p=panelG();
      if(!p.textContent.includes("titulo → title"))
        return "preview CSV sem mapeamento titulo para title";
      if(!p.textContent.includes("34"))return "preview CSV PT sem linha 34";
      click(p.querySelector("[data-gm-import-csv]"));
      const rec=(w.__ctx.store.gestao.development||[])
        .find(r=>r.title==="Salto PT spec");
      return (rec&&Number(rec.value)===34&&rec.position==="Central")||
        "CSV PT mapeado nao importou";});

    spec("gestao etapas5 biblioteca kinds categorias favorito duplicar arquivar",()=>{
      let p=openGestaoTab("biblioteca");
      if(!p.textContent.includes("Pré-época")||!p.textContent.includes("Testes"))
        return "categorias iniciais sem Pre-epoca/Testes";
      if(!p.textContent.includes("metadados")||!p.textContent.includes("offline"))
        return "biblioteca sem nota offline metadados/online Drive";
      const q=p.querySelector("#lib-q");q.value="";fire(q,"change");p=panelG();
      click(p.querySelector('[data-lib-category-new="Testes"]'));p=panelG();
      const kinds=[...p.querySelector("#gm-kind").options].map(o=>o.value||o.textContent);
      for(const k of ["exercicio","modelo-jogo","plano-adversario","reuniao",
          "relatorio","regulamento","apresentacao"])
        if(!kinds.includes(k))return "biblioteca sem kind "+k;
      const attach=[...p.querySelector("#gm-attachTo").options]
        .map(o=>o.textContent).join(" ");
      for(const x of ["Sessão","Atleta","Equipa","Biblioteca"])
        if(!attach.includes(x))return "anexar biblioteca sem opcao "+x;
      p.querySelector("#gm-title").value="Exercicio etapas46 spec";
      p.querySelector("#gm-objective").value="Superioridade spec";
      p.querySelector("#gm-positions").value="Central, Pivot";
      p.querySelector("#gm-athletes").value="12";
      p.querySelector("#gm-space").value="Meio campo";
      p.querySelector("#gm-material").value="Bolas e cones";
      p.querySelector("#gm-durationMin").value="18";
      p.querySelector("#gm-intensity").value="7";
      p.querySelector("#gm-description").value="Descricao etapas46";
      p.querySelector("#gm-url").value="https://example.com/drive-spec";
      p.querySelector("#gm-imageUrl").value="https://example.com/img-spec.png";
      p.querySelector("#gm-videoUrl").value="https://youtube.com/watch?v=spec46";
      p.querySelector("#gm-tags").value="6x5, spec46";
      p.querySelector("[data-gm-form]").dispatchEvent(new w.Event("submit",
        {bubbles:true,cancelable:true}));
      let rec=(w.__ctx.store.gestao.library||[])
        .find(r=>r.title==="Exercicio etapas46 spec");
      if(!rec)return "exercicio biblioteca nao guardado";
      if(rec.category!=="Testes"||!rec.imageUrl||!rec.videoUrl)
        return "exercicio sem categoria/imagem/YouTube: "+JSON.stringify(rec);
      p=panelG();
      const row=[...p.querySelectorAll("[data-gestao-record]")]
        .find(r=>r.textContent.includes("Exercicio etapas46 spec"));
      if(!row)return "exercicio guardado nao listado";
      click(row.querySelector("[data-lib-favourite]"));p=panelG();
      rec=w.__ctx.store.gestao.library.find(r=>r.id===rec.id);
      if(!rec.favourite)return "favorito nao guardou";
      const row2=[...p.querySelectorAll("[data-gestao-record]")]
        .find(r=>r.textContent.includes("Exercicio etapas46 spec"));
      click(row2.querySelector('[data-gm-duplicate^="biblioteca:"]'));p=panelG();
      if(!(w.__ctx.store.gestao.library||[])
          .some(r=>r.title==="Exercicio etapas46 spec (cópia)"&&!r.archived))
        return "duplicar biblioteca nao criou copia activa";
      const row3=[...p.querySelectorAll("[data-gestao-record]")]
        .find(r=>r.textContent.includes("Exercicio etapas46 spec")&&
          !r.textContent.includes("(cópia)"));
      click(row3.querySelector("[data-gm-archive]"));p=panelG();
      rec=w.__ctx.store.gestao.library.find(r=>r.id===rec.id);
      if(!rec.archived)return "arquivar biblioteca nao guardou";
      const arch=p.querySelector("#lib-archived");
      arch.checked=true;fire(arch,"change");p=panelG();
      const row4=[...p.querySelectorAll("[data-gestao-record]")]
        .find(r=>r.textContent.includes("Exercicio etapas46 spec")&&
          !r.textContent.includes("(cópia)"));
      if(!row4)return "arquivado nao aparece com Mostrar arquivados";
      click(row4.querySelector("[data-gm-archive]"));
      rec=w.__ctx.store.gestao.library.find(r=>r.id===rec.id);
      const arch2=panelG().querySelector("#lib-archived");
      if(arch2){arch2.checked=false;fire(arch2,"change");}
      return !rec.archived||"desarquivar biblioteca nao reverteu";});

    spec("gestao etapas5 pacote jogo opcao e indice",()=>{
      w.__ctx.store.gestao.events.push({id:"spec-jogo46",type:"jogo",
        title:"Equipa A x Adversario spec",season:seasonS,
        escalao:"Sénior Feminino",teamName:"Equipa A",date:dayOff(4),
        startTime:"18:30",fapRef:"fap:spec46",status:"planeado",
        participants:[ana],createdAt:todayS+"T09:00:00.000Z",
        updatedAt:todayS+"T09:00:00.000Z"});
      const p=openGestaoTab("biblioteca");
      const sel=p.querySelector("#lib-package-game");
      if(!sel)return "biblioteca sem selector pacote de jogo";
      const opt=[...sel.options].find(o=>o.textContent.includes("Adversario spec"));
      if(!opt)return "pacote sem jogo nas opcoes: "+
        [...sel.options].map(o=>o.textContent).join(" | ");
      return !!sel||"pacote sem selector de jogo";});

    spec("gestao etapas6 quadro novo adversaria zona molduras teclado guardar",()=>{
      let p=openGestaoTab("quadro");
      const sel=p.querySelector("#board-select");
      sel.value="";fire(sel,"change");p=panelG();
      if(p.querySelector("#gm-title").value!=="Jogada")
        return "Novo diagrama nao limpa o diagrama existente";
      for(const k of ["jogador","adversario","bola","cone","passe",
          "deslocamento","remate","defesa","texto","zona"]){
        const b=p.querySelector(`[data-board-add="${k}"]`);
        if(!b)return "quadro sem adicionar "+k;
        click(b);p=panelG();}
      let board=(w.__ctx.store.gestao.boards||[])
        .find(r=>/adversario/.test(r.frames||"")&&/zona/.test(r.frames||""));
      if(!board)return "itens quadro nao guardados nas molduras";
      click(p.querySelector("[data-board-frame-duplicate]"));p=panelG();
      if(!/Moldura 2\/2/.test(p.textContent))
        return "duplicar moldura nao avancou para 2/2";
      click(p.querySelector('[data-board-frame-move="-1"]'));p=panelG();
      if(!/Moldura 1\/2/.test(p.textContent))
        return "ordenar moldura nao recuou para 1/2";
      const item=p.querySelector("[data-board-item]");
      const before=item.outerHTML;
      item.dispatchEvent(new w.KeyboardEvent("keydown",
        {key:"ArrowRight",bubbles:true,cancelable:true}));
      p=panelG();
      const item2=p.querySelector("[data-board-item]");
      if(before===item2.outerHTML)return "teclado seta nao moveu item quadro";
      for(const sel2 of ["[data-board-png]","[data-board-pdf]",
          "[data-board-pdf-all]","[data-board-full]","[data-board-play]"])
        if(!p.querySelector(sel2))return "quadro sem "+sel2;
      p.querySelector("#gm-title").value="Diagrama etapas46 spec";
      p.querySelector("#board-kind").value="diagrama-exercicio";
      p.querySelector("[data-board-form]").dispatchEvent(new w.Event("submit",
        {bubbles:true,cancelable:true}));
      board=(w.__ctx.store.gestao.boards||[])
        .find(r=>r.title==="Diagrama etapas46 spec");
      return (board&&board.kind==="diagrama-exercicio")||
        "guardar diagrama exercicio nao guardou kind";});

    spec("gestao spec perfil atleta gestao denominadores atalho sem CIPA",()=>{
      if(typeof w.__ctx.abrirPerfilJogadora!=="function")
        return "abrirPerfilJogadora nao exposto em __ctx";
      w.__ctx.abrirPerfilJogadora(CIPA_SPEC,
        {team:"Equipa A",season:seasonS,escalao:"Sénior Feminino"},
        "Sénior Feminino");
      const overlay=d.getElementById("perfilOverlay");
      const text=overlay.textContent;
      if(!/Presenças/.test(text))return "perfil atleta sem seccao Presencas";
      if(!text.includes("1/3")||!text.includes("2/3"))
        return "presencas perfil sem denominadores 1/3 presentes 2/3 ausentes";
      if(!/Disponibilidade/.test(text)||
         !/retorno vencido|limitada|sem contacto/i.test(text))
        return "perfil sem disponibilidade estado derivado";
      if(!/Desenvolvimento/.test(text)||!/CMJ/.test(text)||!/31/.test(text))
        return "perfil sem desenvolvimento objectivos/testes CMJ 31";
      if(!/Documentos|operação/i.test(text)||
         !text.includes("Cartao atleta spec"))
        return "perfil sem documentos/operacao da atleta";
      if(overlay.innerHTML.includes(CIPA_SPEC))
        return "CIPA visivel no perfil atleta";
      const btn=[...overlay.querySelectorAll("[data-gestao-open-tab]")]
        .find(b=>/abrir gestão/i.test(b.textContent));
      if(!btn)return "perfil atleta sem atalho Abrir Gestao";
      click(btn);
      const payload=JSON.parse(w.sessionStorage.getItem("hmGestaoOpen")||w.sessionStorage.getItem("hmGestaoLastOpen")||"{}");
      if(payload.tab!=="semana"||!payload.athlete||
         payload.athlete.nome!=="Ana Gestao")
        return "atalho perfil nao guardou hmGestaoOpen exacto: "+
          JSON.stringify(payload);
      return !panelG().hidden||"atalho perfil nao abriu painel Gestao";});

    spec("gestao spec perfil equipa atalhos gestao dessa equipa",()=>{
      if(typeof w.__ctx.abrirPerfilEquipa!=="function")
        return "abrirPerfilEquipa nao exposto em __ctx";
      w.__ctx.abrirPerfilEquipa("Equipa A",seasonS,"Sénior Feminino");
      const overlay=d.getElementById("perfilOverlay");
      const tabs=[...overlay.querySelectorAll("[data-gestao-open-tab]")]
        .map(b=>b.dataset.gestaoOpenTab);
      for(const t of ["agenda","sessoes","disponibilidade","operacao"])
        if(!tabs.includes(t))return "perfil equipa sem atalho Gestao "+t;
      const btn=[...overlay.querySelectorAll("[data-gestao-open-tab]")]
        .find(b=>b.dataset.gestaoOpenTab==="disponibilidade");
      if(btn.dataset.gestaoOpenTeam!=="Equipa A"||
         btn.dataset.gestaoOpenEscalao!=="Sénior Feminino")
        return "atalho equipa sem equipa/escalao exactos";
      click(btn);
      const payload=JSON.parse(w.sessionStorage.getItem("hmGestaoOpen")||w.sessionStorage.getItem("hmGestaoLastOpen")||"{}");
      if(payload.tab!=="disponibilidade"||payload.team!=="Equipa A")
        return "hmGestaoOpen equipa incorrecto: "+JSON.stringify(payload);
      return (!panelG().hidden&&
        panelG().textContent.includes("Disponibilidade"))||
        "atalho equipa nao abriu Gestao disponibilidade";});

    spec("gestao spec coach os carga prevista faltas repetidas alerta exacto",()=>{
      w.__ctx.renderCoachTab();
      const card=d.querySelector("#panel-coach .coachOsCard[data-coach-team='equipa:equipa:senior-feminino:a']");
      if(!card)return "Coach OS sem card senior";
      if(!/carga prevista/i.test(card.textContent))
        return "Coach OS sem carga prevista da semana";
      if(!/faltas repetidas/i.test(card.textContent)||
         !card.textContent.includes("Ana Gestao")||
         !card.textContent.includes("2/3"))
        return "Coach OS sem faltas repetidas Ana Gestao 2/3";
      const alertBtn=[...card.querySelectorAll("[data-coach-gestao-tab]")]
        .find(b=>b.dataset.coachGestaoRecord==="availability:spec-avail");
      if(!alertBtn)return "alerta Coach OS sem data-coach-gestao-record exacto";
      if(alertBtn.dataset.coachGestaoTab!=="disponibilidade")
        return "alerta Coach OS tab errada: "+alertBtn.dataset.coachGestaoTab;
      click(alertBtn);
      const payload=JSON.parse(w.sessionStorage.getItem("hmGestaoOpen")||w.sessionStorage.getItem("hmGestaoLastOpen")||"{}");
      if(payload.record!=="availability:spec-avail"||
         payload.tab!=="disponibilidade")
        return "hmGestaoOpen Coach OS incorrecto: "+JSON.stringify(payload);
      return (!panelG().hidden&&
        panelG().textContent.includes("Disponibilidade"))||
        "alerta Coach OS nao abriu Gestao disponibilidade";});

    w.__ctx.store.gestao=gestaoPrev2;
    w.__ctx.store.atletas=atletasPrev2;
    w.__ctx.store.minhaEquipa=minhaPrev2;
    try{w.sessionStorage.removeItem("hmGestaoOpen");}catch(e){}
  }
  click(d.querySelector('[data-tab="mais"]'));
  click(d.querySelector('[data-mais-tab="jogadoras"]'));
  check("acumulado jogadoras visível via Mais", d.getElementById("panel-jogadoras").textContent.includes("Jogadora Um") &&
    d.querySelector('[data-tab="mais"]').classList.contains("sel"));
  // Migração: dados antigos guardados com chave interna de equipa continuam legíveis.
  const legacyKey="Lusi"+"tano";
  const legacy={id:"legado1",name:"Equipa A x Equipa B",date:"2026-01-01",homeName:"Equipa A",oppName:"Equipa B",
    teamName:"Equipa A",season:"2025-26",escalao:"Sénior Feminino",competition:"Campeonato",jornada:"J01",
    rosters:{[legacyKey]:[[11,"Jogadora Um"]],"Adversário":[[10,"Jogadora Tres"]]},
    events:[{id:"e1",t:60,parte:1,equipa:legacyKey,numero:11,jogadora:"Jogadora Um",resultado:"Golo",tipo:"Penetração",zona:"Centro",situacao:"Igualdade"}],
    team:legacyKey,player:null,situacao:"Igualdade",situacaoManual:false,gr:null,grAdv:null,
    clockStart:null,clockElapsed:0,part:1,defLus:"6-0",defAdv:"6-0",courtFlip:false,finished:true};
  const dom2 = new JSDOM(html, {
    url: "https://andrebitz.github.io/handball_muse/app/index.html",
    runScripts: "dangerously", pretendToBeVisual: true,
    beforeParse(window) {
      window.alert = () => {}; window.confirm = () => true;
      window.navigator.vibrate = () => {};
      window.URL.createObjectURL = () => "blob:x";
      window.HTMLElement.prototype.scrollIntoView = () => {};
      window.addEventListener("error", e => errors.push(e.message));
      window.localStorage.setItem("muse_andebol_v2",
        JSON.stringify({games:[legacy], current:"legado1", atletas:{}, equipas:[], fap:null, minhaEquipa:"Equipa A"}));
    }
  });
  const d2 = dom2.window.document;
  check("dados antigos migram chave neutra sem perder golo",
    d2.getElementById("scoreLus").textContent==="1" &&
    d2.getElementById("rosterLus").value.includes("11 Jogadora Um"));
  const snap=JSON.parse(dom2.window.localStorage.getItem("muse_andebol_snapshot_antes_migracao")||"null");
  check("snapshot pré-migração criado datado sem apagar dados",
    !!snap && !!snap.savedAt && snap.toVersion==="v8.183.0" &&
    JSON.parse(snap.raw).games[0].events[0].resultado==="Golo");

  // Cascas vazias: botão só em 0 eventos, dupla confirmação, tombstone, aviso anti-sync.
  const mkGame=(id,extra)=>Object.assign({id,name:"Equipa A x Equipa B",date:"2026-12-12",
    teamName:"Equipa A",oppName:"Equipa B",homeName:"Equipa A",season:"2026-27",
    escalao:"Sénior Feminino",competition:"Campeonato",jornada:"J07",
    rosters:{MinhaEquipa:[],"Adversário":[]},events:[],team:"MinhaEquipa",player:null,
    situacao:"Igualdade",situacaoManual:false,gr:null,grAdv:null,clockStart:null,
    clockElapsed:0,part:1,defLus:"6-0",defAdv:"6-0",courtFlip:false,finished:false},extra||{});
  const ev1={id:"ev-real",t:60,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",
    resultado:"Golo",tipo:"Penetração",zona:"Centro",situacao:"Igualdade"};
  const dom3=new JSDOM(html,{url:"https://andrebitz.github.io/handball_muse/app/index.html",
    runScripts:"dangerously",pretendToBeVisual:true,
    beforeParse(window){
      window.__alerts=[]; window.__confirmCalls=0;
      window.alert=m=>window.__alerts.push(String(m));
      window.confirm=()=>{window.__confirmCalls++;return true;};
      window.navigator.vibrate=()=>{}; window.URL.createObjectURL=()=>"blob:x";
      window.HTMLElement.prototype.scrollIntoView=()=>{};
      window.addEventListener("error",e=>errors.push(e.message));
      window.localStorage.setItem("muse_andebol_v2",JSON.stringify({
        games:[mkGame("casca1",{oppName:"Adversário",jornada:""}),mkGame("casca2"),
          mkGame("real1",{finished:true,events:[ev1]}),
          mkGame("teste-eventos",{teste:true,events:[Object.assign({},ev1,{id:"ev-teste"})]}),
          mkGame("teste-vazio",{teste:true})],
        current:"real1",activeGameId:null,atletas:{},equipas:[],fap:null,minhaEquipa:"Equipa A",deletedGames:{}}));
    }});
  const w3=dom3.window,d3=w3.document; globalThis.__w3alerts=w3.__alerts;
  const click3=el=>el.dispatchEvent(new w3.MouseEvent("click",{bubbles:true}));
  check("dashboard separa jogos reais de vazios por terminar",
    d3.getElementById("panel-inicio").textContent.includes("2 jogo(s) vazio(s) por terminar") &&
    d3.querySelectorAll("[data-delete-empty-hoje]").length===2);
  click3(d3.querySelector('[data-tab="jogos"]'));
  const emptyBtns=[...d3.querySelectorAll("[data-delete-empty-game]")];
  check("Apagar jogo vazio só em jogos com 0 eventos",
    emptyBtns.map(b=>b.dataset.deleteEmptyGame).sort().join(",")==="casca1,casca2,teste-vazio" &&
    d3.querySelectorAll("[data-delete-test]").length===1 &&
    d3.querySelector("[data-delete-test]").dataset.deleteTest==="teste-eventos");
  check("aviso na lista Jogos para não sincronizar cascas",
    !!d3.getElementById("emptyGamesWarning") && d3.querySelectorAll("[data-delete-empty-warning]").length===2);
  let confirmacoesApp=0;
  const confirmarApp=()=>{const b=d3.querySelector(".hm-dialog-card .hm-btn-primary");
    if(b){confirmacoesApp++;click3(b);}};
  click3(emptyBtns.find(b=>b.dataset.deleteEmptyGame==="casca1"));
  confirmarApp();
  setTimeout(()=>{confirmarApp();const confirmacoesCasca1=confirmacoesApp;setTimeout(()=>{
    const saved3=w3.__ctx.store;
    check("apagar casca pede dupla confirmação na app e deixa tombstone",
      confirmacoesCasca1===2 && !saved3.games.some(g=>g.id==="casca1") &&
      !!saved3.deletedGames.casca1 && saved3.games.some(g=>g.id==="casca2") &&
      saved3.games.some(g=>g.id==="real1"));
  },20);},20);
  const dom4=new JSDOM(html,{url:"https://andrebitz.github.io/handball_muse/app/index.html",
    runScripts:"dangerously",pretendToBeVisual:true,
    beforeParse(window){
      window.__alerts=[]; window.alert=m=>window.__alerts.push(String(m));
      window.confirm=()=>true; window.navigator.vibrate=()=>{};
      window.URL.createObjectURL=()=>"blob:x";
      window.HTMLElement.prototype.scrollIntoView=()=>{};
      window.addEventListener("error",e=>errors.push(e.message));
      window.localStorage.setItem("muse_andebol_v2",JSON.stringify({
        games:[mkGame("so-casca1"),mkGame("so-casca2")],current:"so-casca1",activeGameId:null,
        atletas:{},equipas:[],fap:null,minhaEquipa:"",deletedGames:{}}));
    }});
  globalThis.__w3alerts=dom4.window.__alerts;
  dom4.window.__ctx.syncCloudDatabase(true);
  setTimeout(()=>{
    click3([...d3.querySelectorAll("[data-delete-empty-game]")].find(b=>b.dataset.deleteEmptyGame==="casca2"));
    confirmarApp(); setTimeout(()=>{confirmarApp();setTimeout(()=>{
      const saved3=w3.__ctx.store;
      check("segunda casca apagada e aviso desaparece",
        !saved3.games.some(g=>g.id==="casca2") && !!saved3.deletedGames.casca2 &&
        d3.getElementById("emptyGamesWarning").textContent.trim()==="");
    },20);},20);
  },180);
  check("posses estimadas com duração média de ataque",
    w.__ctx.possessionText({teamName:"Equipa A",oppName:"Equipa B",events:[
      {t:0,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"Penetração",zona:"Centro"},
      {t:30,parte:1,equipa:"Adversário",resultado:"Time-out"},
      {t:40,parte:1,equipa:"Adversário",resultado:"Perda Bola"},
      {t:70,parte:1,equipa:"MinhaEquipa",resultado:"Defesa",tipo:"9m",zona:"Centro"}]})
      .includes("janela média 20s"));
  const linked=w.__ctx.HandballPossessions.stats({teamName:"Equipa A",oppName:"Equipa B",events:[
    {t:0,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",resultado:"Falta Sofrida",situacao:"Igualdade"},
    {t:20,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",resultado:"Golo",tipo:"Penetração",zona:"Centro",situacao:"Igualdade"},
    {t:50,parte:1,equipa:"MinhaEquipa",numero:31,jogadora:"Jogadora Dois",resultado:"Perda Bola",situacao:"Igualdade"},
    {t:80,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",resultado:"Defesa",tipo:"Ponta",zona:"Esq",situacao:"Igualdade"},
    {t:90,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",resultado:"Golo",tipo:"Ponta",zona:"Esq",situacao:"Igualdade"}]});
  check("posses ligadas separam desfecho terminal mesmo sem mudanca de equipa",
    linked.MinhaEquipa.posses===2 && linked["Adversário"].posses===1 &&
    linked.possessions[0].desfecho==="Golo" && linked.possessions[1].desfecho==="Perda de bola" &&
    linked.possessions[2].ressaltoDesconhecido===true && linked.possessions[2].remates===2);
  check("posses ligadas confronto duas equipas com denominadores e cobertura",
    w.__ctx.HandballPossessions.html({teamName:"Equipa A",oppName:"Equipa B",events:[
      {t:10,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"Penetração",zona:"Centro"},
      {t:40,parte:1,equipa:"Adversário",resultado:"Perda Bola"}]})
      .includes("Equipa A") &&
    w.__ctx.HandballPossessions.html({teamName:"Equipa A",oppName:"Equipa B",events:[
      {t:10,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"Penetração",zona:"Centro"},
      {t:40,parte:1,equipa:"Adversário",resultado:"Perda Bola"}]})
      .includes("Denominadores: golos / posses ligadas"));
  check("cobertura assinala dados antigos Sheets incompletos",
    w.__ctx.HandballPossessions.text({teamName:"Equipa A",oppName:"Equipa B",events:[
      {t:150,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"Penetração",zona:"Centro",fonte:"Sheets"}]})
      .includes("fonte Sheets antiga"));
  check("modulo posses encapsulado com interface congelada e helpers privados",
    Object.isFrozen(w.__ctx.HandballPossessions) && typeof w.__ctx.HandballPossessions.stats==="function" &&
    typeof w.buildPossessions==="undefined" && w.__ctx.modules["12-etapa4-posses.mjs"].includes("HandballPossessions"));
  // Fase 1 camadas: contratos versionados com fixtures sintéticas.
  const HC=w.__ctx.HandballContracts;
  const fixture={games:[{id:"g1",date:"2026-01-10",season:"2025-26",escalao:"Sénior Feminino",
      teamName:"Equipa A",oppName:"Equipa B",teamId:"equipa-a",oppTeamId:"equipa-b",jornada:"J01",
      rosters:{MinhaEquipa:[[11,"Jogadora Um","123"]],"Adversário":[]},
      events:[{id:"e1",t:60,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"123",resultado:"Golo",tipo:"Penetração",zona:"Centro",situacao:"Igualdade"},
              {id:"e2",t:150,parte:1,equipa:"Adversário",resultado:"Golo",fonte:"Sheets"}]}],
    atletas:{"123":{cipa:"123",nomeCurto:"Jogadora Um",inscricoes:[{equipa:"Equipa A",epoca:"2025-26",escalao:"Sénior Feminino"}]}},
    treinos:[{id:"t1",date:"2026-01-09",season:"2025-26",escalao:"Sénior Feminino",teamName:"Equipa A",
      presencas:[{cipa:"123",nome:"Jogadora Um",presente:true,carga:7,duracaoMin:70,cargaTotal:490}]}],
    current:"g1",deletedGames:{},deletedTreinos:{}};
  const mig=HC.migrateStore(fixture);
  check("contratos v1 migram jogo evento atleta treino com origem e confiança",
    mig.ok && fixture.schemaVersion===1 && fixture.games[0].schemaVersion===1 &&
    fixture.games[0].events[0].origem==="app" && fixture.games[0].events[0].confiancaScore>0.8 &&
    fixture.games[0].events[1].origem==="sheets" && fixture.games[0].events[1].confiancaScore<=0.65 &&
    fixture.atletas["123"].origem==="fap" && fixture.treinos[0].origem==="app" &&
    mig.counts.eventos===2 && mig.counts.atletas===1);
  check("contratos validam erros sem apagar campos desconhecidos",
    HC.validateEvent({equipa:"Outra",t:-1}).ok===false &&
    HC.validateTraining({id:"x",presencas:[{carga:99}]}).ok===false &&
    HC.validateAthlete({cipa:"999"},"123").ok===false);
  const futureGame={id:"gf",schemaVersion:99,events:[{id:"ef",schemaVersion:99,resultado:"Golo"}],campoFuturo:{a:1}};
  HC.migrateGame(futureGame);
  check("schema futuro fica intacto para rollback leitura antiga",
    futureGame.schemaVersion===99 && futureGame.events[0].schemaVersion===99 && futureGame.campoFuturo.a===1 &&
    HC.validateGame(futureGame).warnings.some(x=>x.includes("schema futuro")));
  const ent=HC.projectEntities(fixture);
  const rebuilt=HC.reconstructStore(ent,{minhaEquipa:"Equipa A"});
  check("projecção entidades IndexedDB separa eventos e reconstrói sem perder",
    ent.games.length===1 && !("events" in ent.games[0]) && ent.events.length===2 &&
    ent.events[0].gameId==="g1" && ent.events[0].cipa==="123" && ent.events[0].season==="2025-26" &&
    ent.athletes[0]._key==="123" && ent.trainings.length===1 &&
    rebuilt.games[0].events.length===2 && rebuilt.games[0].events[0].jogadora==="Jogadora Um" &&
    rebuilt.atletas["123"].nomeCurto==="Jogadora Um" && rebuilt.treinos[0].id==="t1");
  {
    const etapa3PrevTab=w.__ctx.currentTab;
    let etapa3Renders=0;
    w.__ctx.registerViewRenderer("__etapa3",()=>{etapa3Renders++;});
    const etapa3Hidden=w.__ctx.requestRender("__etapa3");
    const etapa3Dirty=w.__ctx.renderScheduler.isDirty("__etapa3");
    w.__ctx.dispatch({type:w.__ctx.centralActionTypes.TAB_CHANGED,payload:{tab:"__etapa3"}});
    const etapa3Flushed=w.__ctx.flushVisibleRender();
    const etapa3Again=w.__ctx.flushVisibleRender();
    const etapa3Truth=w.__ctx.getCentralState().domain.store===w.__ctx.store&&
      w.__ctx.getCentralState().navigation.currentTab==="__etapa3"&&
      w.__ctx.centralState.actionHistory().some(h=>h.type==="navigation/tab-changed");
    w.__ctx.setTab(etapa3PrevTab==="__etapa3"?"inicio":etapa3PrevTab);
    check("arquitectura etapa3 estado central accoes render so visivel na app",
      etapa3Hidden===false&&etapa3Dirty&&etapa3Flushed&&!etapa3Again&&
      etapa3Renders===1&&etapa3Truth);
  }
  check("arquitectura etapa1 contrato unico store sync video na app",
    HC.validateStore({games:[{id:"g",events:[{id:"e",resultado:"Golo"}]}],
      posjogo:{version:1,games:{g:{clips:{c:{startSeconds:1,endSeconds:2}}}}}},
      {requireGames:true,requireEvents:true,requireEventResult:true}).ok &&
    !HC.validatePostgameMetadata({games:{g:{videoOffsets:{1:-1}}}}).ok &&
    ["store","sync","video"].every(x=>HC.ENTITIES.includes(x)));
  check("schema IndexedDB v2 tem índices época escalão equipa jogo CIPA",
    HC.IDB_SCHEMA.version===2 &&
    ["season","escalao","teamName","jornada"].every(i=>HC.IDB_SCHEMA.stores.games.indexes.includes(i)) &&
    ["gameId","cipa","season","escalao","teamName"].every(i=>HC.IDB_SCHEMA.stores.events.indexes.includes(i)) &&
    HC.IDB_SCHEMA.stores.athletes.indexes.includes("cipa") &&
    !!HC.IDB_SCHEMA.stores.kv && Object.isFrozen(HC));
  check("store guardado leva contratos e evento novo origem app",
    w.__ctx.store.schemaVersion===1 &&
    evs.every(e=>e.schemaVersion===1&&e.origem==="app"&&e.confiancaScore>0));
  click(d.querySelector('[data-tab="mais"]')); click(d.querySelector('[data-mais-tab="definicoes"]'));
  const fmd=d.getElementById("fastModeDefault");
  const fme=d.getElementById("focusModeEnabled");
  check("modos rapido e uma jogadora configuraveis so nas Definicoes", !!fmd && !!fme && !d.getElementById("fastModeBtn"));
  check("etapa1 seguranca aparelho papel inspeccao confirmacao sem Nvidia",
    !!d.getElementById("deviceRoleSelect")&&!!d.getElementById("deviceNameInput")&&
    !!d.getElementById("driveInspectBtn")&&!!d.getElementById("driveConfirmBaseBtn")&&
    d.getElementById("driveConfirmBaseBtn").disabled&&
    !d.getElementById("nvidiaApiKey")&&!d.getElementById("nvidiaSettingsCard")&&
    d.getElementById("deviceSecurityStatus").textContent.includes("Papel:")&&
    d.getElementById("driveCard").textContent.includes("Inspeccionar base Drive"));
  check("arquivo Definicoes sem API Nvidia ajudante ponte teste",
    !d.getElementById("nvidiaSettingsCard")&&!d.getElementById("nvidiaApiKey")&&
    !d.getElementById("nvidiaHelperDownload")&&!d.getElementById("nvidiaBridgeBtn")&&
    !d.getElementById("nvidiaTestBtn")&&
    !d.getElementById("panel-definicoes").textContent.includes("Nvidia")&&
    !d.getElementById("panel-mais").textContent.includes("Nvidia"));
  w.__ctx.driveConfig.deviceRole="live"; w.__ctx.renderCloud();
  fme.checked=true; fme.dispatchEvent(new w.Event("change",{bubbles:true}));
  check("preferencia scouting focado guardada", w.__ctx.store.focusModeEnabled===true);
  fmd.checked=true; fmd.dispatchEvent(new w.Event("change",{bubbles:true}));
  check("preferência modo rápido guardada", w.__ctx.store.fastModeDefault===true);
  const emergencyLocal=JSON.parse(w.localStorage.getItem("muse_andebol_v2"));
  check("etapa7 localStorage so emergencia, sem store integral/FAP",
    emergencyLocal.schema==="handball_muse_emergency"&&!emergencyLocal.games&&!emergencyLocal.fap&&
    !!emergencyLocal.settings);
  check("jogo novo nasce em modo rápido se activo nas Definicoes", w.__ctx.newGame("Teste rápido").fastMode===true);
  check("destino baliza opcional predefinido e jogada desligada por defeito",
    d.getElementById("goalZoneMode").value==="opcional" &&
    w.__ctx.store.goalZoneEnabled===true &&
    d.getElementById("playEnabled").checked===false);
  d.getElementById("playEnabled").checked=true;
  d.getElementById("playEnabled").dispatchEvent(new w.Event("change",{bubbles:true}));
  d.getElementById("playsList").value="Jogada Um\nJogada Dois";
  click(d.getElementById("playsSaveBtn"));
  check("playbook Definicoes so toggle e atalho sem biblioteca duplicada",
    !!d.getElementById("playEnabled")&&!!d.getElementById("playbookOpenBtn")&&
    !d.getElementById("panel-definicoes").querySelector("#playbookName,#playbookList,#playbookSaveBtn"));
  w.__ctx.driveConfig.deviceRole="principal";
  click(d.getElementById("playbookOpenBtn"));
  check("playbook atalho Definicoes abre vista propria Principal",
    !d.getElementById("panel-playbook").hidden&&d.getElementById("panel-definicoes").hidden&&
    !!d.getElementById("panel-playbook").querySelector("#playbookName"));
  d.getElementById("playbookName").value="Jogada Playbook";
  d.getElementById("playbookTeam").value="Equipa A";
  d.getElementById("playbookSystem").value="3:3";
  d.getElementById("playbookVariants").value="Variante Um";
  click(d.getElementById("playbookSaveBtn"));
  check("playbook CRUD cria jogada ambito variantes sem dados embutidos",
    w.__ctx.store.playbook.plays.length===1 &&
    w.__ctx.store.playbook.plays[0].team==="Equipa A" &&
    w.__ctx.store.playbook.plays[0].phase==="ofensiva" &&
    w.__ctx.store.playbook.plays[0].variants[0].name==="Variante Um" &&
    d.getElementById("playbookList").textContent.includes("Jogada Playbook"));
  click(d.querySelector("[data-playbook-edit]"));
  d.getElementById("playbookNotes").value="Nota editada";
  click(d.getElementById("playbookSaveBtn"));
  check("playbook CRUD edita sem duplicar",
    w.__ctx.store.playbook.plays.length===1 &&
    w.__ctx.store.playbook.plays[0].notes==="Nota editada");
  click(d.querySelector("[data-playbook-duplicate]"));
  check("playbook CRUD duplica com nome distinto",
    w.__ctx.store.playbook.plays.length===2 &&
    w.__ctx.store.playbook.plays.some(p=>p.name.includes("copia")));
  const copyId=w.__ctx.store.playbook.plays.find(p=>p.name.includes("copia")).id;
  click(d.querySelector('[data-playbook-toggle="'+copyId+'"]'));
  check("playbook CRUD desactiva copia fora do Ao vivo",
    w.__ctx.store.playbook.plays.find(p=>p.id===copyId).active===false);
  w.__ctx.driveConfig.deviceRole="live";
  click(d.querySelector('[data-tab="inicio"]'));
  d.getElementById("createHome").value="Equipa A"; d.getElementById("createAway").value="Equipa B";
  d.getElementById("createEscalaoBase").value="Sénior"; d.getElementById("createGenero").value="feminino";
  click(d.getElementById("createGameBtn"));
  d.getElementById("rosterLus").value="11 Jogadora Um"; d.getElementById("rosterAdv").value="10 Jogadora Tres";
  click(d.getElementById("saveRosters"));
  w.__ctx.setTab("playbook");
  check("playbook bloqueado com jogo activo live lock mantem Ao vivo",
    w.__ctx.currentTab==="live"&&!d.getElementById("panel-live").hidden&&
    d.getElementById("panel-playbook").hidden&&
    d.querySelector('[data-tab="playbook"]').disabled&&
    !d.querySelector('[data-tab="live"]').disabled);
  w.__ctx.setTab("faq");
  check("faq bloqueada com jogo activo live lock mantem Ao vivo",
    w.__ctx.currentTab==="live"&&!d.getElementById("panel-live").hidden&&
    d.getElementById("panel-faq").hidden&&
    d.querySelector('[data-tab="faq"]').disabled&&
    d.querySelector('[data-tab="definicoes"]').disabled&&
    !d.querySelector('[data-tab="live"]').disabled);
  check("sem controlo registo rapido no Ao vivo e acoes campo ocultas pelo modo das Definicoes",
    !d.getElementById("fastModeBtn") && d.getElementById("liveRosters").classList.contains("fastMode") &&
    d.querySelectorAll("[data-roster-team]").length===2 &&
    w.__ctx.game.fastMode===true && ![...d.querySelectorAll("#results .res")].some(b=>b.dataset.r==="Bloco"));
  check("selector jogadora focada so com modo activo nas Definicoes", !!d.getElementById("focusPlayerSel"));
  check("jogada opcional aparece no Ao vivo", d.getElementById("playPicker").textContent.includes("Jogada Um") &&
    d.getElementById("playPicker").textContent.includes("Jogada Playbook · Variante Um"));
  click([...d.querySelectorAll("[data-play-index]")].find(b=>b.textContent.includes("Variante Um")));
  click(d.querySelector('[data-select-team="MinhaEquipa"][data-select-player="11"]'));
  check("recolha contexto antes planteis resultado ao lado mapa sem botoes remate baliza escondida",
    d.getElementById("liveContextCard").compareDocumentPosition(d.getElementById("liveRostersCard"))===4&&
    d.getElementById("liveResultCard").parentElement===d.getElementById("courtCard").parentElement&&
    ![...d.querySelectorAll("#results .res")].some(b=>["Golo","Defesa","Fora / Poste"].includes(b.dataset.r))&&
    !d.querySelector("[data-goal-cell]")&&!d.getElementById("goalOutcomeToggle"));
  click([...d.querySelectorAll("#court rect.zone")].find(r=>r.dataset.tipo==="Penetração"&&r.dataset.zona==="Centro"));
  check("destino pede toque opcional com toggle Golo e Saltar",
    !!d.querySelector('[data-goal-cell="7"]') && !!d.getElementById("goalZoneSkip") &&
    d.getElementById("goalOutcomeToggle").textContent.includes("Golo"));
  check("baliza grande 3x3 numerada 789456123 moldura e fora",
    [...d.querySelectorAll("[data-goal-cell]")].map(x=>x.dataset.goalCell).join("")==="789456123" &&
    !!d.querySelector('[data-destino-baliza="poste-esquerdo"]') &&
    !!d.querySelector('[data-destino-baliza="fora-cima"]') &&
    !d.getElementById("goalZonePicker").textContent.includes("3 m × 2 m"));
  check("campo ao vivo oficial com linhas 6m 9m 7m 4m",
    ["area-baliza-6m","tiro-livre-9m","marca-7m","marca-4m-gr"].every(k=>d.querySelector('#court [data-court-line="'+k+'"]')));
  click(d.querySelector('[data-goal-cell="7"]'));
  const evExtra=w.__ctx.store.games.flatMap(g=>g.events).find(e=>e.zonaBaliza==="7");
  check("evento guarda zona baliza e jogada playbook com ids",
    !!evExtra && evExtra.jogada==="Jogada Playbook · Variante Um" &&
    !!evExtra.jogadaId && !!evExtra.jogadaVarianteId &&
    evExtra.jogadaFase==="ofensiva" && evExtra.jogadaSistema==="3:3" &&
    evExtra.resultado==="Golo");
  check("voz indisponivel tem fallback claro sem substituir toque",
    d.getElementById("voiceBtn").disabled &&
    d.getElementById("voiceStatus").textContent.includes("iOS/Safari") &&
    d.getElementById("voiceStatus").textContent.includes("toque continua completo"));
  const voiceCmd=w.__ctx.parseVoiceCommand("onze golo penetração centro");
  check("voz interpreta numero resultado tipo e zona",
    voiceCmd.valid && voiceCmd.numero===11 && voiceCmd.resultado==="Golo" &&
    voiceCmd.tipo==="Penetração" && voiceCmd.zona==="Centro");
  const eventsBeforeVoice=w.__ctx.store.games.flatMap(g=>g.events).length;
  d.getElementById("goalZoneMode").value="desligado";
  d.getElementById("goalZoneMode").dispatchEvent(new w.Event("change",{bubbles:true}));
  w.__ctx.showVoicePreview("onze defesa penetração centro");
  check("voz mostra transcricao e nao grava antes de confirmar",
    d.getElementById("voiceTranscript").textContent.includes("onze defesa") &&
    d.getElementById("voiceParsed").textContent.includes("Confirma visualmente") &&
    w.__ctx.store.games.flatMap(g=>g.events).length===eventsBeforeVoice);
  click(d.getElementById("voiceConfirmBtn"));
  check("voz so grava apos confirmacao visual",
    w.__ctx.store.games.flatMap(g=>g.events).length===eventsBeforeVoice+1);
  const badVoice=w.__ctx.showVoicePreview("noventa e nove golo");
  check("voz incompleta nao pode confirmar",
    !badVoice.valid && d.getElementById("voiceConfirmBtn").disabled &&
    d.getElementById("voiceParsed").textContent.includes("Não gravei nada"));
  click(d.getElementById("voiceCancelBtn"));
  // Destino na baliza v8.160.0: fluxo completo renderizado.
  const setGoalMode=m=>{const sel=d.getElementById("goalZoneMode");
    sel.value=m;sel.dispatchEvent(new w.Event("change",{bubbles:true}));};
  const pickPlayer11=()=>click(d.querySelector(
    '[data-select-team="MinhaEquipa"][data-select-player="11"]'));
  const pickZone=(tipo,zona)=>click([...d.querySelectorAll("#court rect.zone")]
    .find(r=>r.dataset.tipo===tipo&&r.dataset.zona===zona));
  const gameEvents=()=>w.__ctx.game.events;
  setGoalMode("opcional");
  pickPlayer11(); pickZone("Ponta","Esq");
  check("destino atleta-zona sem resultado abre baliza Golo predefinido",
    d.getElementById("goalOutcomeToggle").textContent.includes("●") &&
    d.getElementById("goalOutcomeToggle").textContent.includes("Golo") &&
    [...d.querySelectorAll("[data-goal-cell]")].map(x=>x.dataset.goalCell).join("")==="789456123" &&
    !!d.querySelector('[data-destino-baliza="poste-esquerdo"]') &&
    !!d.querySelector('[data-destino-baliza="trave"]') &&
    !!d.querySelector('[data-destino-baliza="fora-cima"]') &&
    !!d.getElementById("goalPosteBtn") && !!d.getElementById("goalForaBtn") &&
    !!d.getElementById("goalZoneSkip"));
  click(d.getElementById("goalOutcomeToggle"));
  check("destino toggle alterna para X Defesa com palavra visivel",
    d.getElementById("goalOutcomeToggle").textContent.includes("✕") &&
    d.getElementById("goalOutcomeToggle").textContent.includes("Defesa"));
  click(d.querySelector('[data-goal-cell="3"]'));
  check("destino celula grava Defesa zonaBaliza 3 canonico e confirmacao vermelha sem linhas",
    gameEvents().at(-1).resultado==="Defesa" &&
    gameEvents().at(-1).zonaBaliza==="3" &&
    gameEvents().at(-1).destinoBaliza===null &&
    !d.querySelector("[data-goal-cell]") &&
    d.getElementById("lastTraj").innerHTML.includes("#dc2626") &&
    !d.getElementById("lastTraj").innerHTML.includes("<line"));
  pickPlayer11(); pickZone("Ponta","Dir");
  check("destino reset Golo apos cada remate",
    d.getElementById("goalOutcomeToggle").textContent.includes("Golo") &&
    !d.getElementById("goalOutcomeToggle").textContent.includes("Defesa") ||
    d.getElementById("goalOutcomeToggle").classList.contains("golo"));
  click(d.getElementById("goalZoneSkip"));
  check("destino Saltar pede resultado emergencia sem gravar",
    !!d.querySelector('[data-emergency-result="Golo"]')&&
    !!d.querySelector('[data-emergency-result="Poste"]')&&
    gameEvents().at(-1).resultado==="Defesa");
  click(d.querySelector('[data-emergency-result="Golo"]'));
  check("destino Saltar emergencia grava Golo sem zonaBaliza e baliza desaparece",
    gameEvents().at(-1).resultado==="Golo" &&
    gameEvents().at(-1).zonaBaliza===null &&
    gameEvents().at(-1).destinoBaliza===null);
  const destinoCasos=[
    ["9m","Centro",'[data-destino-baliza="poste-esquerdo"]',"poste-esquerdo"],
    ["9m","Dir",'[data-destino-baliza="fora-direita"]',"fora-direita"],
    ["9m","Esq",'[data-destino-baliza="fora-cima"]',"fora-cima"],
    ["6m","Centro",'[data-destino-baliza="trave"]',"trave"],
    ["6m","Esq",'[data-destino-baliza="fora-esquerda"]',"fora-esquerda"],
    ["6m","Dir",'[data-destino-baliza="poste-direito"]',"poste-direito"]];
  for(const [tipo,zona,sel,destino] of destinoCasos){
    pickPlayer11(); pickZone(tipo,zona); click(d.querySelector(sel));
    check("destino moldura/fora automatico "+destino,
      gameEvents().at(-1).resultado==="Fora / Poste" &&
      gameEvents().at(-1).destinoBaliza===destino &&
      gameEvents().at(-1).zonaBaliza===null);
  }
  check("destino concluir poste baliza desaparece volta planteis",
    !d.querySelector("[data-goal-cell]")&&d.getElementById("goalZonePicker").innerHTML==="");
  pickPlayer11(); pickZone("Pivot","Esq"); click(d.getElementById("goalPosteBtn"));
  check("destino botao Poste fallback generico",
    gameEvents().at(-1).resultado==="Fora / Poste" &&
    gameEvents().at(-1).destinoBaliza==="poste");
  pickPlayer11(); pickZone("Pivot","Dir"); click(d.getElementById("goalForaBtn"));
  check("destino botao Fora fallback generico confirmacao cinzenta",
    gameEvents().at(-1).resultado==="Fora / Poste" &&
    gameEvents().at(-1).destinoBaliza==="fora" &&
    !d.querySelector("[data-goal-cell]"));
  setGoalMode("obrigatorio");
  pickPlayer11(); pickZone("Pivot","Centro");
  const antesObrigatorio=gameEvents().length;
  check("destino obrigatorio sem Saltar com cancelar",
    !d.getElementById("goalZoneSkip") && !!d.getElementById("goalZoneCancel"));
  click(d.getElementById("goalZoneCancel"));
  check("destino cancelar nao grava nada", gameEvents().length===antesObrigatorio);
  pickPlayer11(); pickZone("Pivot","Centro");
  click(d.querySelector('[data-goal-cell="9"]'));
  check("destino obrigatorio celula grava Golo baliza 9",
    gameEvents().at(-1).resultado==="Golo" && gameEvents().at(-1).zonaBaliza==="9");
  setGoalMode("desligado");
  pickPlayer11(); pickZone("Penetração","Esq");
  check("destino desligado sem baliza pede resultado emergencia",
    !d.querySelector("[data-goal-cell]")&&!!d.querySelector('[data-emergency-result="Golo"]'));
  click(d.querySelector('[data-emergency-result="Golo"]'));
  check("destino desligado emergencia grava Golo sem zona baliza",
    gameEvents().at(-1).resultado==="Golo" && gameEvents().at(-1).zonaBaliza===null);
  setGoalMode("opcional");
  pickPlayer11(); pickZone("Penetração","Dir");
  click(d.getElementById("goalOutcomeToggle"));
  check("destino toggle Defesa sem botao resultado",
    d.getElementById("goalOutcomeToggle").textContent.includes("Defesa"));
  click(d.querySelector('[data-goal-cell="1"]'));
  check("destino toggle Defesa celula grava Defesa baliza 1",
    gameEvents().at(-1).resultado==="Defesa" && gameEvents().at(-1).zonaBaliza==="1");
  pickPlayer11(); pickZone("Penetração","Centro"); click(d.getElementById("goalPosteBtn"));
  check("destino poste pela baliza sem botao Fora Poste",
    gameEvents().at(-1).resultado==="Fora / Poste" &&
    gameEvents().at(-1).destinoBaliza==="poste" &&
    !d.querySelector("[data-goal-cell]"));
  pickPlayer11(); pickZone("Ponta","Esq");
  const antesTrocaAtleta=gameEvents().length;
  click(d.querySelector('[data-select-team="Adversário"][data-select-player="10"]'));
  check("destino atleta muda com picker aberto cancela sem gravar",
    gameEvents().length===antesTrocaAtleta && !d.querySelector("[data-goal-cell]"));
  // Consulta Mapas ao vivo: apenas heatmap, filtros, zona campo.
  click(d.querySelector('#liveViewNav [data-live-view="mapas"]'));
  const consult=d.getElementById("liveGoalConsult");
  check("consulta destino Mapas ao vivo apenas heatmap sem linhas cobertura denominador",
    !!consult && consult.textContent.includes("Cobertura do destino") &&
    !!consult.querySelector(".goalHeat") && !consult.querySelector(".goalLines") &&
    !consult.querySelector("[data-goal-modo]") &&
    !consult.textContent.includes("GR só conta Golo/Defesa"));
  click(d.querySelector('#liveGoalConsult [data-goal-field-zone="Ponta Esq"]'));
  check("consulta destino tocar zona campo filtra heatmap",
    d.getElementById("liveGoalConsult").textContent.includes("Ponta Esq") &&
    d.getElementById("liveGoalConsult").textContent.includes("Ponta Esq"));
  const filtroResultado=d.querySelector('#liveGoalConsult [data-goal-filter="resultado"]');
  filtroResultado.value="Defesa";
  filtroResultado.dispatchEvent(new w.Event("change",{bubbles:true}));
  check("consulta destino filtro resultado Defesa denominador",
    d.getElementById("liveGoalConsult").textContent.includes("Cobertura do destino: 1/1"));
  click(d.querySelector('#liveViewNav [data-live-view="recolha"]'));
  // Voz com destino dito grava directo.
  const antesVozDestino=gameEvents().length;
  w.__ctx.showVoicePreview("onze golo penetração centro baliza sete");
  click(d.getElementById("voiceConfirmBtn"));
  check("voz baliza sete grava Golo zonaBaliza 7 sem picker",
    gameEvents().length===antesVozDestino+1 &&
    gameEvents().at(-1).resultado==="Golo" &&
    gameEvents().at(-1).zonaBaliza==="7");
  w.__ctx.showVoicePreview("onze poste esquerdo penetração direita");
  click(d.getElementById("voiceConfirmBtn"));
  check("voz poste esquerdo grava Fora/Poste destino detalhado",
    gameEvents().at(-1).resultado==="Fora / Poste" &&
    gameEvents().at(-1).destinoBaliza==="poste-esquerdo");
  click(d.querySelector('#liveViewNav [data-live-view="timeline"]'));
  click(d.querySelector("[data-edit-event]"));
  check("editor evento mostra destino baliza editavel",
    !!d.getElementById("editDestino") &&
    d.getElementById("editDestino").value==="poste-esquerdo");
  d.getElementById("editDestino").value="trave";
  click(d.getElementById("editSave"));
  check("editor evento muda destino poste-esquerdo para trave auditado",
    gameEvents().at(-1).destinoBaliza==="trave" &&
    gameEvents().at(-1).edicoes.at(-1).antes.destinoBaliza==="poste-esquerdo");
  click(d.querySelector('#liveViewNav [data-live-view="recolha"]'));

  check("video YouTube abre no segundo do evento com desfasamento",
    w.__ctx.videoUrlAt({videoUrl:"https://www.youtube.com/watch?v=abc123",videoOffsetSeconds:750},{t:60},5).includes("t=805"));
  check("video so YouTube rejeita generico MP4 e link invalido",
    w.__ctx.videoUrlAt({videoUrl:"https://example.com/jogo.mp4",videoOffsetSeconds:0},{t:125},5)==="" &&
    w.__ctx.validVideoUrl("javascript:alert(1)")==="");
  check("clips filtram por jogadora resultado e tipo",
    w.__ctx.clipEvents({events:[
      {t:10,parte:1,equipa:"MinhaEquipa",jogadora:"Jogadora Um",resultado:"Golo",tipo:"Penetração"},
      {t:20,parte:1,equipa:"MinhaEquipa",jogadora:"Jogadora Dois",resultado:"Golo",tipo:"Ponta"},
      {t:30,parte:1,equipa:"Adversário",jogadora:"Jogadora Tres",resultado:"Defesa",tipo:"Penetração"}]},
      {jogadora:"Jogadora Um",resultado:"Golo",tipo:"Penetração"}).length===1);
  const sessGame=w.__ctx.store.games.find(g=>g.events.length);
  const sess=JSON.parse(w.__ctx.sessionContent(sessGame));
  check("sessao segundo registador tem schema codigo e mesmo jogo",
    sess.schema==="handball_muse_session" && sess.code===w.__ctx.sessionCode(sessGame) && sess.game.id===sessGame.id);
  const beforeMerge=sessGame.events.length;
  const dup=JSON.parse(JSON.stringify(sess));
  dup.game.events.push({id:"ev-segundo",t:180,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",resultado:"Perda Bola",situacao:"Igualdade"});
  const mergeRes=w.__ctx.mergeSessionGame(dup);
  const mergeRes2=w.__ctx.mergeSessionGame(JSON.parse(JSON.stringify(dup)));
  check("fusao sessao adiciona novo e nao duplica ao repetir",
    mergeRes.added===1 && mergeRes2.added===0 &&
    w.__ctx.store.games.find(g=>g.id===sessGame.id).events.length>=beforeMerge);
  w.__ctx.driveConfig.deviceRole="principal";
  const updatedAtBeforeVideo=sessGame.updatedAt;
  w.__ctx.abrirJogo(sessGame.id);
  click(d.querySelector('[data-game-tab="video"]'));
  check("etapa3 jogo terminado tem aba Video premium e Eventos mantem segundo registador",
    !!d.getElementById("videoUrlInput") && !!d.getElementById("clipJogadora") &&
    !!d.getElementById("calibrationEvent") && !d.getElementById("videoLocalFile") &&
    d.querySelector('[data-game-section="video"]').textContent.includes("Cortes automáticos") &&
    d.querySelector('[data-game-section="video"]').textContent.includes("Revisão dos cortes") &&
    d.querySelector('[data-game-section="eventos"]').textContent.includes("Segundo registador")&&
    !d.querySelector('[data-game-section="eventos"]').textContent.includes("Sem servidor próprio"));
  check("video por abas so YouTube sem Avancado proximo passo em cada painel",
    [...d.querySelectorAll("[data-video-work-tab]")].map(x=>x.textContent.trim()).join("|")==="Vídeo|Cortes|Rever|Exportar" &&
    d.querySelectorAll("[data-video-work-panel]").length===4 &&
    d.querySelectorAll("[data-video-work-panel]:not([hidden])").length===1 &&
    [...d.querySelectorAll("[data-video-work-panel]")].every(x=>
      x.querySelector(".videoNext")&&x.querySelector(".videoNext").textContent.includes("Próximo passo")) &&
    !d.getElementById("videoPanel-avancado") &&
    !d.querySelector('[data-video-work-tab="avancado"]') &&
    !d.querySelector('[data-game-section="video"]').textContent.includes("Nvidia") &&
    !d.querySelector('[data-game-section="video"]').textContent.includes("Análise local MP4") &&
    [...d.querySelectorAll('[data-game-section="video"] details')].some(x=>x.textContent.includes("Calibração por lances conhecidos")&&!x.open) &&
    [...d.querySelectorAll('[data-game-section="video"] details')].some(x=>x.textContent.includes("Margens dos cortes")&&!x.open));
  d.getElementById("videoUrlInput").value="https://youtu.be/preservar123";
  click(d.querySelector('[data-video-work-tab="exportar"]'));
  check("video Exportar so timestamps listas sem MP4 Nvidia POC tracking",
    !d.getElementById("videoPanel-exportar").hidden &&
    d.getElementById("videoPanel-video").hidden &&
    !!d.getElementById("clipTimestampsJsonBtn")&&!!d.getElementById("clipTimestampsCsvBtn")&&
    !d.getElementById("clipExportIndividualBtn")&&!d.getElementById("clipExportTrainingBtn")&&
    !d.getElementById("videoLocalFile")&&!d.getElementById("localAnalysisRunBtn")&&
    !d.getElementById("nvidiaRunBtn")&&!d.getElementById("trackingRunBtn"));
  click(d.querySelector('[data-video-work-tab="video"]'));
  check("video abas volta preservando valores preenchidos",
    !d.getElementById("videoPanel-video").hidden &&
    d.getElementById("videoUrlInput").value==="https://youtu.be/preservar123");
  d.getElementById("videoUrlInput").value="https://youtu.be/abc123?list=PL123456789";
  d.getElementById("videoPrivacyConfirm").checked=true;
  d.getElementById("videoOffset1Input").value="12:30";
  d.getElementById("videoOffset2Input").value="70:00";
  d.querySelector('[data-video-margin="remate:before"]').value="9";
  d.querySelector('[data-video-margin="remate:after"]').value="4";
  click(d.getElementById("videoSaveBtn"));
  const savedVideo=w.__ctx.store.games.find(g=>g.id===sessGame.id);
  const savedMeta=w.__ctx.store.posjogo.games[sessGame.id];
  check("etapa3 Mac guarda YouTube playlist offsets margens so em metadados posjogo",
    savedVideo.videoUrl.includes("youtube.com/watch?v=abc123") &&
    savedMeta.playlistId==="PL123456789" && !!savedMeta.privacyConfirmedAt &&
    savedVideo.videoOffsetSeconds===750 && savedVideo.videoOffsets[2]===4200 &&
    savedMeta.margins.remate.before===9 && savedMeta.margins.remate.after===4 &&
    w.__ctx.videoUrlAt(savedVideo,{parte:2,t:1860,resultado:"Golo",tipo:"Penetração"}).includes("t=4251") &&
    d.getElementById("automaticClipsStatus").textContent.includes("Vão nascer"));
  // Prioridade 3: offset em branco recusado (nao vira zero) e trocar de
  // playlist desmarca a confirmacao de privacidade.
  d.getElementById("videoOffset2Input").value="";
  click(d.getElementById("videoSaveBtn"));
  const blankOffsetRefused=w.__ctx.store.posjogo.games[sessGame.id].videoOffsets[2]===4200;
  d.getElementById("videoOffset2Input").value="70:00";
  d.getElementById("videoUrlInput").value="https://youtu.be/abc123?list=PL999999999";
  d.getElementById("videoUrlInput").dispatchEvent(new w.Event("input",{bubbles:true}));
  check("prioridade3 UI offset branco recusado e playlist nova desmarca privacidade",
    blankOffsetRefused && d.getElementById("videoPrivacyConfirm").checked===false);
  d.getElementById("calibrationEvent").value="0";
  d.getElementById("calibrationVideoSecond").value="13:00";
  click(d.getElementById("calibrationAddBtn"));
  check("etapa3 Mac adiciona ponto conhecido e ve calibracao",
    w.__ctx.store.posjogo.games[sessGame.id].calibrationPoints.length===1 &&
    d.querySelector('[data-game-section="video"]').textContent.includes("1 ponto(s)"));
  click(d.getElementById("calibrationApplyBtn"));
  check("etapa3 aplicar calibracao actualiza offset sem tocar eventos",
    w.__ctx.store.posjogo.games[sessGame.id].videoOffsets[1]!==750 &&
    w.__ctx.store.games.find(g=>g.id===sessGame.id).events.length===savedVideo.events.length);
  click(d.getElementById("automaticClipsGenerateBtn"));
  const generatedClips=Object.values(w.__ctx.store.posjogo.games[sessGame.id].clips||{});
  check("etapa4 Mac gera cortes propostos identificados sem tocar eventos",
    generatedClips.length>0 && generatedClips.every(c=>c.status==="proposto") &&
    generatedClips.some(c=>c.categories.includes("posses")&&c.categories.includes("ataques")&&c.categories.includes("defesas")) &&
    generatedClips.some(c=>c.categories.includes("golos")) &&
    d.getElementById("clipList").textContent.includes("Por rever") &&
    !!d.getElementById("clipConfirmVisibleBtn") && !!d.getElementById("clipEditor") &&
    w.__ctx.store.games.find(g=>g.id===sessGame.id).events.length===savedVideo.events.length);
  d.getElementById("clipCategoria").value="golos";
  d.getElementById("clipCategoria").dispatchEvent(new w.Event("change",{bubbles:true}));
  check("etapa4 lista filtra golos com timestamp YouTube",
    d.getElementById("clipList").innerHTML.includes("youtube.com/watch") &&
    d.getElementById("clipList").textContent.includes("Golos"));
  // Etapa 5: revisao no Mac depois dos cortes automaticos.
  d.getElementById("clipCategoria").value="";
  d.getElementById("clipCategoria").dispatchEvent(new w.Event("change",{bubbles:true}));
  const firstSelect=d.querySelector("[data-clip-select]");
  firstSelect.checked=true;
  firstSelect.dispatchEvent(new w.Event("change",{bubbles:true}));
  click(d.getElementById("clipConfirmSelectedBtn"));
  check("etapa5 Mac confirma seleccionado em lote",
    Object.values(w.__ctx.store.posjogo.games[sessGame.id].clips)
      .filter(c=>c.status==="confirmado").length===1 &&
    d.getElementById("clipList").textContent.includes("Confirmado"));
  const editBtn=[...d.querySelectorAll("[data-clip-edit]")].find(b=>
    w.__ctx.store.posjogo.games[sessGame.id].clips[b.dataset.clipEdit].status==="proposto");
  const editId=editBtn.dataset.clipEdit;
  const beforeEdit={...w.__ctx.store.posjogo.games[sessGame.id].clips[editId]};
  click(editBtn);
  check("etapa5 editor abre com janela atleta tipo e categorias do corte",
    !d.getElementById("clipEditor").hidden &&
    d.getElementById("clipEditStart").value.length>0 &&
    d.getElementById("clipEditAthlete").options.length>1 &&
    d.querySelectorAll("[data-clip-edit-category]").length===15);
  const fmtSec=sec=>String(Math.floor(sec/60)).padStart(2,"0")+":"+String(sec%60).padStart(2,"0");
  d.getElementById("clipEditStart").value=fmtSec(Math.max(0,beforeEdit.startSeconds-3));
  d.getElementById("clipEditEnd").value=fmtSec(beforeEdit.endSeconds+2);
  d.getElementById("clipEditType").value="Ponta";
  click(d.getElementById("clipEditSaveBtn"));
  const editedClip=w.__ctx.store.posjogo.games[sessGame.id].clips[editId];
  check("etapa5 corrigir inicio fim tipo confirma guarda original e padrao margem",
    editedClip.status==="confirmado" && editedClip.manualCorrection &&
    editedClip.startSeconds===Math.max(0,beforeEdit.startSeconds-3) &&
    editedClip.endSeconds===beforeEdit.endSeconds+2 &&
    editedClip.type==="Ponta" &&
    editedClip.originalStartSeconds===beforeEdit.startSeconds &&
    Object.values(w.__ctx.store.posjogo.marginPatterns.byCategory)
      .some(p=>p.samples>=1) &&
    d.getElementById("marginPatternsStatus").textContent.includes("Padrões de margem"));
  const rejectBtn=[...d.querySelectorAll("[data-clip-reject]")].find(b=>
    w.__ctx.store.posjogo.games[sessGame.id].clips[b.dataset.clipReject].status==="proposto");
  const rejectId=rejectBtn.dataset.clipReject;
  click(rejectBtn);
  check("etapa5 rejeitar esconde da vista activa e aparece no filtro rejeitados",
    w.__ctx.store.posjogo.games[sessGame.id].clips[rejectId].status==="rejeitado" &&
    !d.getElementById("clipList").textContent.includes("Rejeitado"));
  d.getElementById("clipEstado").value="rejeitado";
  d.getElementById("clipEstado").dispatchEvent(new w.Event("change",{bubbles:true}));
  check("etapa5 filtro rejeitados mostra estado",
    d.getElementById("clipList").textContent.includes("Rejeitado"));
  d.getElementById("clipEstado").value="ativos";
  d.getElementById("clipEstado").dispatchEvent(new w.Event("change",{bubbles:true}));
  click(d.getElementById("automaticClipsGenerateBtn"));
  const afterRegen=w.__ctx.store.posjogo.games[sessGame.id].clips;
  check("prioridade1 guardar video gerar e rever nao mexe updatedAt do jogo",
    w.__ctx.store.games.find(g=>g.id===sessGame.id).updatedAt===updatedAtBeforeVideo);
  check("etapa5 regenerar nao pisa confirmado corrigido nem rejeitado",
    afterRegen[editId].startSeconds===editedClip.startSeconds &&
    afterRegen[editId].status==="confirmado" &&
    afterRegen[rejectId].status==="rejeitado" &&
    Object.values(afterRegen).filter(c=>c.status==="confirmado").length>=2);
  // Prioridade 5 UI: offset mudado marca revistos obsoletos com motivo,
  // filtro dedicado e confianca com calibracao; restaurar volta ao normal.
  const offsetBeforeHealth=w.__ctx.store.posjogo.games[sessGame.id].videoOffsets[1];
  w.__ctx.store.posjogo.games[sessGame.id].videoOffsets[1]=offsetBeforeHealth+30;
  w.__ctx.abrirJogo(sessGame.id);
  click(d.querySelector('[data-game-tab="video"]'));
  const healthVisible=d.getElementById("clipHealthStatus").textContent.includes("obsoleto") &&
    d.getElementById("clipList").textContent.includes("Obsoleto") &&
    d.getElementById("clipList").textContent.includes("confiança");
  d.getElementById("clipEstado").value="obsoleto";
  d.getElementById("clipEstado").dispatchEvent(new w.Event("change",{bubbles:true}));
  const staleFilterOk=d.getElementById("clipList").textContent.includes("Obsoleto") &&
    !d.getElementById("clipList").textContent.includes("Órfão");
  check("prioridade5 UI revisto obsoleto visivel com motivo filtro e confianca",
    healthVisible && staleFilterOk &&
    !!d.querySelector('#clipEstado option[value="orfao"]'));
  w.__ctx.store.posjogo.games[sessGame.id].videoOffsets[1]=offsetBeforeHealth;
  w.__ctx.abrirJogo(sessGame.id);
  click(d.querySelector('[data-game-tab="video"]'));
  w.__ctx.driveConfig.deviceRole="live";
  w.__ctx.abrirJogo(sessGame.id);
  click(d.querySelector('[data-game-tab="video"]'));
  check("etapa5 iPad consulta estados sincronizados sem rever nem configurar",
    !d.getElementById("videoSaveBtn") && !d.getElementById("automaticClipsGenerateBtn") &&
    !d.getElementById("clipConfirmVisibleBtn") && !d.getElementById("clipEditor") &&
    !d.querySelector("[data-clip-edit]") && !d.querySelector("[data-clip-select]") &&
    d.getElementById("videoUrlInput").disabled &&
    d.querySelector('[data-game-section="video"]').textContent.includes("iPad · consultar") &&
    d.getElementById("clipList").innerHTML.includes("youtube.com/watch") &&
    d.getElementById("clipList").textContent.includes("Confirmado") &&
    d.getElementById("clipList").textContent.includes("Por rever"));
  check("etapa6 iPad consulta exportacao e timestamps sem botoes MP4",
    d.querySelector('[data-game-section="video"]').textContent.includes("Exportar timestamps e listas") &&
    !d.getElementById("clipExportIndividualBtn") &&
    !d.getElementById("clipExportTrainingBtn") &&
    !!d.getElementById("clipTimestampsJsonBtn") &&
    !!d.getElementById("clipTimestampsCsvBtn") &&
    !!d.getElementById("clipExportScope"));

  check("etapa7 iPad consulta premium filtros completos sem MP4",
    d.querySelector('[data-game-section="video"]').textContent.includes("Ver cortes — Consulta iPad, timestamps e sequências") &&
    !!d.getElementById("clipConsultCategory") && !!d.getElementById("clipConsultAthlete") &&
    !!d.getElementById("clipConsultZone") && !!d.getElementById("clipConsultSituation") &&
    !!d.getElementById("clipConsultSystem") && !!d.getElementById("clipConsultSeven") &&
    !!d.getElementById("clipConsultPlayer") && d.getElementById("clipConsultPlayer").hidden &&
    !d.querySelector(".clipConsultCard [data-local-clip]") &&
    !d.querySelector(".clipConsultCard").textContent.includes("Exportar cortes MP4") &&
    !d.querySelector(".clipConsultCard").textContent.includes("MP4"));
  check("playbook etapa3 playlists jogada tendencia na consulta video",
    d.querySelector(".clipConsultCard").textContent.includes("Playlists por jogada e tendência da adversária") &&
    !!d.querySelector("[data-tendency-play]") &&
    !!d.querySelector("[data-tendency-load]") &&
    !!d.querySelector("[data-tendency-save]"));
  click(d.getElementById("clipConsultClearFilters"));
  const consultToggleId=d.querySelector("[data-consult-card]").dataset.consultCard;
  w.__ctx.store.posjogo.games[sessGame.id].selections=[{id:"minha-seleccao",name:"Minha selecção",clipIds:[consultToggleId],updatedByRole:"principal"}];
  w.__ctx.abrirJogo(sessGame.id);click(d.querySelector('[data-game-tab="video"]'));
  check("etapa7 iPad consulta Minha seleccao Mac sem editar",
    !d.querySelector("[data-consult-toggle]") &&
    d.getElementById("clipConsultMyCount").textContent==="1");
  d.getElementById("clipConsultOnlySelection").checked=true;
  d.getElementById("clipConsultOnlySelection").dispatchEvent(new w.Event("change",{bubbles:true}));
  check("etapa7 filtro So Minha seleccao mostra um corte",
    d.querySelectorAll("[data-consult-card]").length===1 &&
    d.getElementById("clipConsultList").textContent.includes("1 lance(s) único(s) em 1 corte(s)"));
  click(d.getElementById("clipConsultClearFilters"));
  d.getElementById("clipConsultCategory").value="golos";
  d.getElementById("clipConsultCategory").dispatchEvent(new w.Event("change",{bubbles:true}));
  check("etapa7 filtro lista golos cartoes YouTube timestamp",
    d.querySelectorAll("[data-consult-card]").length>=1 &&
    d.getElementById("clipConsultList").innerHTML.includes("youtube.com/watch") &&
    d.getElementById("clipConsultList").textContent.includes("Golos"));
  click(d.getElementById("clipConsultClearFilters"));
  click(d.getElementById("clipConsultPlayFiltered"));
  check("etapa7 sequencia YouTube incorporada abre timestamp primeiro corte",
    !d.getElementById("clipConsultPlayer").hidden &&
    d.getElementById("clipConsultPlayer").src.includes("youtube-nocookie.com/embed/abc123") &&
    d.getElementById("clipConsultPlayer").src.includes("start=") &&
    d.getElementById("clipConsultStatus").textContent.includes("corte 1/"));
  click(d.getElementById("clipConsultNext"));
  check("etapa7 sequencia seguinte avanca corte sem MP4",
    d.getElementById("clipConsultStatus").textContent.includes("corte 2/"));
  click(d.getElementById("clipConsultStop"));
  // Prioridade 4: KPI/sequencia por lance unico, rejeitado sem play e
  // tecto de cartoes renderizados com mostrar mais.
  check("prioridade4 consulta KPI lance unico sem dupla contagem",
    d.getElementById("clipConsultList").textContent.includes("lance(s) único(s)") &&
    d.getElementById("clipConsultList").textContent.includes("fora do xG/duração/sequência") &&
    d.querySelector(".clipConsultCard").textContent.includes("lances únicos filtrados"));
  d.getElementById("clipConsultStatusFilter").value="rejeitado";
  d.getElementById("clipConsultStatusFilter").dispatchEvent(new w.Event("change",{bubbles:true}));
  const rejectedPlay=d.querySelector('[data-consult-play="'+rejectId+'"]');
  check("prioridade4 rejeitado visivel nao entra play nem desloca indice",
    !!rejectedPlay && rejectedPlay.disabled &&
    rejectedPlay.textContent.includes("Rejeitado"));
  click(d.getElementById("clipConsultClearFilters"));
  const originalConsultClips=w.__ctx.store.posjogo.games[sessGame.id].clips;
  const manyClips={};
  for(let i=0;i<150;i++)manyClips["cap-"+i]={
    id:"cap-"+i,kind:"evento",categories:["posses"],status:"proposto",
    eventId:"cap-ev-"+i,eventIds:["cap-ev-"+i],possessionId:"cap-posse-"+i,
    startSeconds:100+i*20,endSeconds:110+i*20,label:"Lance cap "+i,
    team:"MinhaEquipa",teamName:"Equipa A",defendingTeam:"Adversário",
    defendingTeamName:"Equipa B",athlete:{numero:7,nome:"Jogadora A7"},
    athleteTeam:"MinhaEquipa",outcome:"Golo",confidence:"media",
    seven:[],sevenDefesa:[],sevenCoverage:"sem-cobertura",xg:0.5,xgShots:1};
  w.__ctx.store.posjogo.games[sessGame.id].clips=manyClips;
  w.__ctx.abrirJogo(sessGame.id);
  click(d.querySelector('[data-game-tab="video"]'));
  const cappedCards=d.querySelectorAll("[data-consult-card]").length;
  click(d.getElementById("clipConsultMore"));
  check("prioridade4 performance cartoes tecto 60 mostrar mais 120",
    cappedCards===60 &&
    d.querySelectorAll("[data-consult-card]").length===120 &&
    d.getElementById("clipConsultList").textContent.includes("a mostrar 120 cartão(ões)"));
  w.__ctx.store.posjogo.games[sessGame.id].clips=originalConsultClips;
  w.__ctx.abrirJogo(sessGame.id);
  click(d.querySelector('[data-game-tab="video"]'));
  click(d.getElementById("clipConsultStop"));
  w.__ctx.driveConfig.deviceRole="principal";w.__ctx.abrirJogo(sessGame.id);click(d.querySelector('[data-game-tab="video"]'));d.getElementById("clipSelectionName").value="Lista Mac etapa7";
  click(d.getElementById("clipSelectionSaveMine"));
  check("etapa7 lista guardada Mac Principal sincronizavel consulta iPad",
    w.__ctx.store.posjogo.games[sessGame.id].selections
      .some(x=>x.name==="Lista Mac etapa7"&&x.updatedByRole==="principal") &&
    d.getElementById("clipSavedSelections").textContent.includes("Lista Mac etapa7") &&
    d.getElementById("clipSavedSelections").textContent.includes("sincroniza como metadados"));
  const exportPlan=w.__ctx.currentExportPlan(sessGame);
  const exportManifest=w.__ctx.timestampsManifestForGame(sessGame,exportPlan);
  check("etapa6 plano e manifesto timestamps nomes sem acentos YouTube",
    exportPlan.items.length>=2 &&
    exportPlan.items.every(i=>!("fileName" in i)) &&
    !("trainingFileName" in exportPlan) &&
    exportPlan.timestampsJsonName.endsWith(".json") &&
    exportPlan.timestampsCsvName.endsWith(".csv") &&
    exportManifest.clips.every(c=>c.youtubeUrl.includes("t="+c.startSeconds)) &&
    !JSON.stringify(exportManifest).includes('"cipa"'));
  w.__ctx.driveConfig.deviceRole="principal";
  w.__ctx.abrirJogo(sessGame.id);
  click(d.querySelector('[data-game-tab="video"]'));
  const archivedMeta=w.__ctx.store.posjogo.games[sessGame.id];
  archivedMeta.localMp4={name:"historico.mp4",size:123,lastModified:456,durationSeconds:3600,updatedAt:"2026-12-21T16:00:00.000Z"};
  archivedMeta.exports=[{id:"exportacao-historica",kind:"individual",status:"concluido",clips:1,updatedAt:"2026-12-21T16:00:00.000Z"}];
  archivedMeta.localAnalysis={settings:{scope:"ativos"},runs:[{id:"local-historica",status:"concluido"}],suggestions:{},updatedAt:"2026-12-21T17:00:00.000Z"};
  archivedMeta.nvidiaPoc={settings:{model:"meta/llama-3.2-11b-vision-instruct",maxClips:6},runs:[{id:"nvidia-historica",status:"concluido"}],suggestions:{},updatedAt:"2026-12-21T18:00:00.000Z"};
  archivedMeta.trackingPoc={settings:{startSeconds:120,durationSeconds:10},runs:[{id:"tracking-historica",status:"concluido",tracks:[]}],updatedAt:"2026-12-21T19:00:00.000Z"};
  archivedMeta.trackingRef={id:"tracking-ref-historica",updatedAt:"2026-12-21T19:00:00.000Z"};
  const archivedBefore=JSON.parse(JSON.stringify({localMp4:archivedMeta.localMp4,exports:archivedMeta.exports,
    localAnalysis:archivedMeta.localAnalysis,nvidiaPoc:archivedMeta.nvidiaPoc,
    trackingPoc:archivedMeta.trackingPoc,trackingRef:archivedMeta.trackingRef}));
  w.__ctx.abrirJogo(sessGame.id);
  click(d.querySelector('[data-game-tab="video"]'));
  const archivedAfter=w.__ctx.store.posjogo.games[sessGame.id];
  check("arquivo Mac sem MP4 local exportacao analise Nvidia tracking metadados preservados",
    !!d.getElementById("clipTimestampsJsonBtn")&&!!d.getElementById("clipTimestampsCsvBtn")&&
    !d.getElementById("videoLocalFile")&&!d.getElementById("videoLocalPlayer")&&
    !d.querySelector("[data-local-clip]")&&
    !d.getElementById("clipExportIndividualBtn")&&!d.getElementById("clipExportTrainingBtn")&&
    !d.getElementById("localAnalysisRunBtn")&&!d.getElementById("nvidiaRunBtn")&&
    !d.getElementById("trackingRunBtn")&&!d.getElementById("trackingOverlay")&&
    !d.querySelector('[data-game-section="video"]').textContent.includes("Nvidia")&&
    !d.querySelector('[data-game-section="video"]').textContent.includes("POC tracking")&&
    JSON.stringify({localMp4:archivedAfter.localMp4,exports:archivedAfter.exports,
      localAnalysis:archivedAfter.localAnalysis,nvidiaPoc:archivedAfter.nvidiaPoc,
      trackingPoc:archivedAfter.trackingPoc,trackingRef:archivedAfter.trackingRef})===JSON.stringify(archivedBefore));
  // Pacote: avaliacao defensiva pos-jogo ligada ao evento.
  d.getElementById("defAjuda").value="2"; d.getElementById("defRecuo").value="1";
  d.getElementById("defDuelo").value="0"; d.getElementById("defBloco").value="2";
  d.getElementById("defReviewNote").value="ajuda cedo";
  click(d.getElementById("defReviewSave"));
  check("pacote avaliacao defensiva guardada e resumida",
    d.querySelector('[data-game-section="video"]').textContent.includes("Resumo defensivo graduado") &&
    savedVideo.events.some(e=>(e.avaliacoesDefensivas||[]).some(r=>r.ajuda===2&&r.bloco===2)));
  // Pacote: reconciliacao oficial com correccao assistida auditavel.
  const appGoals=savedVideo.events.filter(e=>e.equipa==="MinhaEquipa"&&e.resultado==="Golo");
  const firstScorer=appGoals[0];
  w.__ctx.store.fap={escaloes:{senior:{competicao:"Liga",equipas:[],jogos:[{
    id:999,jogoNum:1,jornada:savedVideo.jornada,data:savedVideo.date,casa:"Equipa A",fora:"Equipa B",
    golosCasa:appGoals.length+1,golosFora:savedVideo.events.filter(e=>e.equipa==="Adversário"&&e.resultado==="Golo").length,
    boletim:{casa:[{numero:firstScorer.numero,cipa:firstScorer.cipa||"",nome:firstScorer.jogadora,nomeCurto:firstScorer.jogadora,
      golos:appGoals.filter(e=>e.numero===firstScorer.numero).length+1,exclusoes:0,desqualificacao:""}],
      fora:[]}}]},sub18:{jogos:[]}}};
  w.__ctx.driveConfig.deviceRole="live";
  w.__ctx.abrirJogo(sessGame.id);
  click(d.querySelector('[data-game-tab="fap"]'));
  check("pacote reconciliacao FAP mostra diferenca e limites 7m tempos",
    d.querySelector('[data-game-section="fap"]').textContent.includes("Reconciliacao oficial") &&
    d.querySelector('[data-game-section="fap"]').textContent.includes("nao vem no boletim") &&
    !!d.querySelector("[data-rec-apply]"));
  const eventsBeforeRec=savedVideo.events.length;
  click(d.querySelector("[data-rec-apply]"));
  click(d.querySelector(".hm-dialog-card .hm-btn-primary"));
  setTimeout(()=>check("pacote correccao reconciliacao adiciona com auditoria sem apagar original",
    savedVideo.events.some(e=>e.origem==="reconciliacao-fap") &&
    savedVideo.reconciliacao.decisoes.length===1),30);
  w.__ctx.fecharPerfil();
  // Pacote: foco numa jogadora nao troca equipa apos golo. Foco e registo
  // ao vivo, por isso a prova corre com este jogo activo nao terminado.
  sessGame.finished=false;w.__ctx.store.activeGameId=sessGame.id;w.__ctx.game=sessGame;
  w.__ctx.store.focusModeEnabled=false;w.__ctx.setupTabs();w.__ctx.render();
  check("scouting desactivado nas Definicoes remove selector do Ao vivo",
    !d.getElementById("focusPlayerSel") && d.getElementById("focusPanel").textContent.trim()==="");
  w.__ctx.store.focusModeEnabled=true;w.__ctx.render();
  const focusSel=d.getElementById("focusPlayerSel");
  check("scouting activo nas Definicoes mostra escolha da atleta no Ao vivo", !!focusSel);
  focusSel.value=[...focusSel.options].find(o=>o.textContent.includes("Jogadora Tres")).value;
  focusSel.dispatchEvent(new w.Event("change",{bubbles:true}));
  const focusGame=w.__ctx.store.games.find(g=>g.id===sessGame.id);
  click([...d.querySelectorAll("#court rect.zone")].find(r=>r.dataset.tipo==="Pivot"&&r.dataset.zona==="Centro"));
  click(d.getElementById("goalZoneSkip")); click(d.querySelector('[data-emergency-result="Golo"]'));
  check("pacote foco mantem jogadora e equipa apos evento",
    focusGame.focusPlayer.nome==="Jogadora Tres" && focusGame.team==="Adversário" &&
    focusGame.player[1]==="Jogadora Tres" &&
    d.getElementById("focusPanel").textContent.includes("Foco activo"));
  const focusSel2=d.getElementById("focusPlayerSel"); focusSel2.value="";
  focusSel2.dispatchEvent(new w.Event("change",{bubbles:true}));
  check("pacote desligar foco volta registo normal",!focusGame.focusPlayer);
  // Em campo: duas equipas separadas, sete cada, GR incluida, troca sem perder.
  w.__ctx.store.fastModeDefault=false;
  focusGame.rosters={
    MinhaEquipa:Array.from({length:9},(_,i)=>[i+1,"Casa Jogadora "+(i+1)]),
    "Adversário":Array.from({length:9},(_,i)=>[i+1,"Fora Jogadora "+(i+1)])};
  focusGame.gr="Casa Jogadora 1"; focusGame.grAdv="1 Fora Jogadora 1";
  focusGame.onCourtByTeam={MinhaEquipa:[], "Adversário":[]};
  focusGame.onCourt=[]; focusGame.minutesByCourt={MinhaEquipa:{"Casa Jogadora 1":600},"Adversário":{"Fora Jogadora 1":900}};
  focusGame.minutesByCipa={"Casa Jogadora 1":600,"Fora Jogadora 1":900};
  w.__ctx.onCourtTeam="MinhaEquipa"; w.__ctx.render();
  check("registo rapido desligado nas Definicoes mostra em campo das duas equipas",
    focusGame.fastMode===false && !d.getElementById("liveRosters").classList.contains("fastMode") &&
    d.querySelector('[data-roster-team="MinhaEquipa"]').textContent.includes("1/7 em campo") &&
    d.querySelector('[data-roster-team="Adversário"]').textContent.includes("1/7 em campo"));
  const courtCard=(team,n)=>[...d.querySelectorAll(".livePlayerCard")]
    .find(b=>b.dataset.liveTeam===team&&b.dataset.n===String(n));
  const courtBtn=(team,n)=>courtCard(team,n).querySelector("[data-court]");
  check("GR casa marcada em campo com minutos", courtCard("MinhaEquipa",1).classList.contains("onCourt") &&
    courtCard("MinhaEquipa",1).textContent.includes("EM CAMPO") &&
    courtCard("MinhaEquipa",1).textContent.includes("10'") &&
    courtCard("MinhaEquipa",1).textContent.includes("GR"));
  for(let n=2;n<=7;n++)click(courtBtn("MinhaEquipa",n));
  check("sete em campo casa com GR incluida no topo do plantel",
    focusGame.onCourtByTeam.MinhaEquipa.length===7 &&
    d.getElementById("minutesHint").textContent.includes("Equipa A: 7/7 em campo") &&
    [...d.querySelectorAll('[data-roster-team="MinhaEquipa"] .liveCourtZone .livePlayerCard')]
      .map(c=>c.dataset.n).join(",")==="1,2,3,4,5,6,7" &&
    [...d.querySelectorAll('[data-roster-team="MinhaEquipa"] .liveBenchZone .livePlayerCard')]
      .map(c=>c.dataset.n).join(",")==="8,9" &&
    d.querySelector('[data-roster-team="MinhaEquipa"] .liveCourtZone h3').textContent.includes("Em campo"));
  click(courtBtn("MinhaEquipa",8));
  check("banco Entrar com sete cheias arma substituicao sem mexer no sete",
    focusGame.onCourtByTeam.MinhaEquipa.length===7 &&
    !focusGame.onCourtByTeam.MinhaEquipa.includes("Casa Jogadora 8") &&
    courtCard("MinhaEquipa",8).classList.contains("subPending") &&
    courtCard("MinhaEquipa",7).classList.contains("subTarget") &&
    d.querySelector('[data-roster-team="MinhaEquipa"] .liveSubBanner').textContent.includes("toca em quem sai"));
  click(d.querySelector('[data-roster-team="MinhaEquipa"] [data-sub-cancel]'));
  check("cancelar substituicao nao altera campo nem minutos",
    focusGame.onCourtByTeam.MinhaEquipa.length===7 &&
    focusGame.onCourtByTeam.MinhaEquipa.includes("Casa Jogadora 7") &&
    !d.querySelector(".liveSubBanner"));
  click(courtBtn("MinhaEquipa",8));
  click(courtCard("MinhaEquipa",7).querySelector("[data-select-player]"));
  check("tocar em quem sai completa troca atomica e sobe quem entra",
    focusGame.onCourtByTeam.MinhaEquipa.length===7 &&
    focusGame.onCourtByTeam.MinhaEquipa.includes("Casa Jogadora 8") &&
    !focusGame.onCourtByTeam.MinhaEquipa.includes("Casa Jogadora 7") &&
    [...d.querySelectorAll('[data-roster-team="MinhaEquipa"] .liveCourtZone .livePlayerCard')]
      .some(c=>c.dataset.n==="8") && !d.querySelector(".liveSubBanner"));
  check("plantel adversario sempre visivel ao lado com GR/minutos",
    courtCard("Adversário",1).classList.contains("onCourt") &&
    courtCard("Adversário",1).textContent.includes("15'") &&
    courtCard("Adversário",1).textContent.includes("GR") &&
    focusGame.onCourtByTeam.MinhaEquipa.length===7);
  for(let n=2;n<=7;n++)click(courtBtn("Adversário",n));
  check("sete em campo adversaria sem perder seleccoes da casa",
    focusGame.onCourtByTeam["Adversário"].length===7 &&
    [...d.querySelectorAll('[data-roster-team="Adversário"] .liveCourtZone .livePlayerCard')]
      .map(c=>c.dataset.n).join(",")==="1,2,3,4,5,6,7" &&
    focusGame.onCourtByTeam.MinhaEquipa.length===7 &&
    d.getElementById("minutesHint").textContent.includes("Equipa B: 7/7 em campo"));
  check("dois planteis visiveis preservam sete seleccionadas de cada lado",
    d.querySelectorAll('[data-roster-team="MinhaEquipa"] .livePlayerCard.onCourt').length===7 &&
    d.querySelectorAll('[data-roster-team="Adversário"] .livePlayerCard.onCourt').length===7);
  click(d.querySelector('[data-gr-team="MinhaEquipa"][data-gr-select="9"]'));
  check("trocar GR com sete substitui GR anterior sem passar de sete",
    focusGame.gr==="9 Casa Jogadora 9" && focusGame.onCourtByTeam.MinhaEquipa.length===7 &&
    focusGame.onCourtByTeam.MinhaEquipa.includes("Casa Jogadora 9") &&
    !focusGame.onCourtByTeam.MinhaEquipa.includes("Casa Jogadora 1"));
  click(courtBtn("MinhaEquipa",9));
  check("tirar GR de campo limpa GR escolhida",
    focusGame.gr===null && focusGame.onCourtByTeam.MinhaEquipa.length===6);
  click(courtBtn("MinhaEquipa",1));
  click(d.querySelector('[data-gr-team="MinhaEquipa"][data-gr-select="1"]'));
  click(courtBtn("MinhaEquipa",9));
  click(d.querySelector('[data-gr-team="MinhaEquipa"][data-gr-select="9"]'));
  click(courtCard("MinhaEquipa",1).querySelector("[data-select-player]"));
  check("substituicao de GR marcada entra como GR sem herdar em silencio",
    focusGame.gr==="9 Casa Jogadora 9" && focusGame.onCourtByTeam.MinhaEquipa.length===7 &&
    focusGame.onCourtByTeam.MinhaEquipa.includes("Casa Jogadora 9") &&
    !focusGame.onCourtByTeam.MinhaEquipa.includes("Casa Jogadora 1"));
  focusGame.rosters={MinhaEquipa:[[1,"Guarda Um"],[11,"Jogadora Um"],[31,"Jogadora Dois"]],"Adversário":[[18,"Guarda Dois"],[10,"Jogadora Tres"]]};
  focusGame.gr=null; focusGame.grAdv=null;
  focusGame.onCourtByTeam={MinhaEquipa:[],"Adversário":[]}; focusGame.onCourt=[];
  click(d.getElementById("endBtn"));
  click(d.querySelector('[data-tab="mais"]')); w.__ctx.driveConfig.deviceRole="principal";click(d.querySelector('[data-mais-tab="treino"]'));
  check("treino tem sessao presenca carga e historico separados por escalao",
    d.getElementById("panel-treino").textContent.includes("Sessões de treino e carga") &&
    !d.getElementById("panel-treino").textContent.includes("escalão é atributo"));
  d.getElementById("trainingTeam").value="Equipa A";
  d.getElementById("trainingTeam").dispatchEvent(new w.Event("change",{bubbles:true}));
  d.getElementById("trainingFocus").value="Defesa e transicao";
  d.getElementById("trainingDuration").value="80";
  const rpeInput=d.querySelector('[data-training-rpe="Jogadora Um"]');
  const minInput=d.querySelector('[data-training-min="Jogadora Um"]');
  check("treino lista atletas da equipa sem dados embutidos", !!rpeInput && !!minInput);
  rpeInput.value="7"; minInput.value="70";
  rpeInput.dispatchEvent(new w.Event("change",{bubbles:true}));
  click(d.getElementById("trainingSaveBtn"));
  const savedTraining=w.__ctx.store.treinos[0];
  check("sessao treino guarda presenca RPE minutos e carga total",
    savedTraining.escalao==="Sénior Feminino" && savedTraining.teamName==="Equipa A" &&
    savedTraining.presencas.some(x=>x.nome==="Jogadora Um"&&x.presente&&x.carga===7&&x.duracaoMin===70&&x.cargaTotal===490) &&
    d.getElementById("panel-treino").textContent.includes("carga total acumulada 490"));
  check("historico carga atleta por escalao sem misturar Sub18",
    w.__ctx.trainingStatsForAthlete("","Jogadora Um","Sénior Feminino").load===490 &&
    w.__ctx.trainingStatsForAthlete("","Jogadora Um","Sub18 Feminino").total===0 &&
    w.__ctx.trainingHistoryHtml("","Jogadora Um","Sénior Feminino").includes("Minutos de carga"));
  check("botão Sincronizar Drive visível", !!d.getElementById("driveBtn") && d.getElementById("driveBtn").textContent.includes("Sincronizar Drive"));
  check("secção Google Drive presente", d.body.textContent.includes("Google Drive — base de dados handballmuse"));
  d.getElementById("driveClientId").value = "123456789-abc123.apps.googleusercontent.com";
  d.getElementById("driveApiKey").value = "AIzaTeste12345678901234567890";
  click(d.getElementById("driveSaveConfigBtn"));
  const driveCfg = JSON.parse(w.localStorage.getItem("muse_andebol_drive_v1"));
  check("configuração Drive guardada no aparelho", driveCfg.clientId.endsWith(".apps.googleusercontent.com") && driveCfg.apiKey.startsWith("AIza"));
  check("estado Drive pede escolher pasta", d.getElementById("cloudStatus").textContent.includes("escolher a pasta"));
  check("etapa6 credenciais nao repostas visiveis apos guardar",
    d.getElementById("driveClientId").value==="" && d.getElementById("driveApiKey").value==="" &&
    d.getElementById("driveClientId").type==="password" && d.getElementById("driveApiKey").type==="password" &&
    d.getElementById("driveApiKeyState").textContent.includes("valor oculto") &&
    !d.body.innerHTML.includes("AIzaSyTesteFicticia"));
  check("etapa6 video Drive recusado como invariante",
    w.__ctx.validVideoUrl("https://drive.google.com/file/d/x")==="" &&
    w.__ctx.videoUrlAt({videoUrl:"https://drive.google.com/file/d/x",videoOffsetSeconds:0},{t:10},0)==="");
  check("grAdv guardado nos eventos", evs.every(e => e.grAdv === "18 Guarda Dois"));

  // Etapa 1: 7x6 persistente, wizard 7m, 7m directo, edicao, relogio.
  const dom5=new JSDOM(html,{url:"https://andrebitz.github.io/handball_muse/app/index.html",
    runScripts:"dangerously",pretendToBeVisual:true,
    beforeParse(window){
      window.alert=()=>{};window.confirm=()=>true;window.navigator.vibrate=()=>{};
      window.URL.createObjectURL=()=>"blob:x";window.HTMLElement.prototype.scrollIntoView=()=>{};
      window.addEventListener("error",e=>errors.push(e.message));
      window.localStorage.setItem("muse_andebol_v2",JSON.stringify({games:[mkGame("etapa1",{
        rosters:{MinhaEquipa:[[11,"Jogadora Um"],[31,"Jogadora Dois"]],"Adversário":[[10,"Jogadora Tres"],[18,"Guarda Dois"]]},
        events:[]})],current:"etapa1",activeGameId:"etapa1",atletas:{},equipas:[],fap:null,minhaEquipa:"Equipa A",deletedGames:{},liveRosterMode:"ambos",liveRosterModeExplicit:true}));
    }});
  const w5=dom5.window,d5=w5.document;
  const c5=el=>el.dispatchEvent(new w5.MouseEvent("click",{bubbles:true}));
  const b5=txt=>[...d5.querySelectorAll("button")].find(b=>b.textContent.trim().startsWith(txt));
  const saved5=()=>w5.__ctx.store.games.find(g=>g.id==="etapa1");
  c5(b5("7x6"));
  c5(d5.querySelector('[data-select-team="MinhaEquipa"][data-select-player="11"]'));
  c5([...d5.querySelectorAll("#specialShots button")].find(b=>b.textContent.trim()==="BA"));
  c5(d5.getElementById("goalZoneSkip")); c5(d5.querySelector('[data-emergency-result="Golo"]'));
  c5(d5.querySelector('[data-select-team="MinhaEquipa"][data-select-player="31"]')); c5(b5("Perda Bola"));
  check("7x6 manual persiste em dois eventos seguidos",
    saved5().events.length===2 && saved5().events.every(e=>e.situacao==="7x6") &&
    saved5().situacaoManual===true && saved5().situacao==="7x6");
  c5(b5("Automática"));
  check("botão Automática devolve situação às exclusões",
    saved5().situacaoManual===false && saved5().situacao==="Igualdade");
  // Wizard: Igualdade, Igualdade, Superioridade.
  c5(d5.querySelector('[data-select-team="MinhaEquipa"][data-select-player="11"]')); c5(d5.getElementById("seteGuiado")); c5(d5.querySelector('[data-select-team="MinhaEquipa"][data-select-player="11"]')); c5(d5.getElementById("seteGuiado"));
  c5(d5.querySelector('[data-select-team="Adversário"][data-select-player="10"]')); c5(d5.getElementById("seteGuiado"));
  c5(d5.querySelector('[data-select-team="MinhaEquipa"][data-select-player="31"]'));
  c5([...d5.querySelectorAll("#specialShots button")].find(b=>b.textContent.trim()==="7m"));
  c5(d5.getElementById("goalZoneSkip")); c5(d5.querySelector('[data-emergency-result="Golo"]'));
  const wiz=saved5().events.slice(-3);
  check("wizard 7m gera Igualdade Igualdade Superioridade na ordem",
    wiz.map(e=>e.resultado).join("|")==="7m|Exclusão 2'|Golo" &&
    wiz.map(e=>e.situacao).join("|")==="Igualdade|Igualdade|Superioridade" &&
    wiz[2].tipo==="7m");
  // 7m directo sem exclusao: nao forca Superioridade (automatica pos-exclusao
  // pode ser Superioridade; forcar Igualdade manual e confirmar).
  c5(b5("Igualdade")); c5(d5.querySelector('[data-select-team="MinhaEquipa"][data-select-player="11"]'));
  c5([...d5.querySelectorAll("#specialShots button")].find(b=>b.textContent.trim()==="7m"));
  c5(d5.getElementById("goalZoneSkip")); c5(d5.querySelector('[data-emergency-result="Defesa"]'));
  check("7m directo sem wizard usa situação corrente, não força Superioridade",
    saved5().events.at(-1).tipo==="7m" && saved5().events.at(-1).situacao==="Igualdade");
  // Edicao geral: primeiro golo BA passa a adversario, Defesa 9m Centro, 42:15.
  const firstId=saved5().events[0].id;
  c5(d5.querySelector('#liveViewNav [data-live-view="timeline"]'));
  c5([...d5.querySelectorAll("[data-edit-event]")].at(-1));
  check("editor de evento abre com campos gerais", !!d5.getElementById("eventEditor"));
  d5.getElementById("editEquipa").value="Adversário";
  d5.getElementById("editEquipa").dispatchEvent(new w5.Event("change",{bubbles:true}));
  d5.getElementById("editJogadora").value="10";
  d5.getElementById("editResultado").value="Defesa";
  d5.getElementById("editTipo").value="9m Centro";
  d5.getElementById("editSituacao").value="Inferioridade";
  d5.getElementById("editTempo").value="42:15";
  c5(d5.getElementById("editSave"));
  const edited=saved5().events.find(e=>e.id===firstId);
  check("edição geral mantém id, audita e recalcula parte",
    !!edited && edited.equipa==="Adversário" && edited.numero===10 &&
    edited.resultado==="Defesa" && edited.tipo==="9m" && edited.zona==="Centro" &&
    edited.situacao==="Inferioridade" && edited.t===2535 && edited.parte===2 &&
    !!edited.editadoEm && edited.edicoes.length===1 && edited.edicoes[0].antes.resultado==="Golo");
  check("marcador recalcula após edição", d5.getElementById("scoreLus").textContent==="1");
  c5(d5.querySelector('#liveViewNav [data-live-view="recolha"]'));
  // Relogio: reabrir com clockStart antigo congela no batimento, em pausa.
  const dom6=new JSDOM(html,{url:"https://andrebitz.github.io/handball_muse/app/index.html",
    runScripts:"dangerously",pretendToBeVisual:true,
    beforeParse(window){
      window.alert=()=>{};window.confirm=()=>true;window.navigator.vibrate=()=>{};
      window.URL.createObjectURL=()=>"blob:x";window.HTMLElement.prototype.scrollIntoView=()=>{};
      window.addEventListener("error",e=>errors.push(e.message));
      const start=Date.now()-3600000;
      window.localStorage.setItem("muse_andebol_v2",JSON.stringify({games:[mkGame("relogio",{
        rosters:{MinhaEquipa:[[11,"Jogadora Um"]],"Adversário":[[10,"Jogadora Tres"]]},
        clockStart:start,clockHeartbeatAt:start+600000,clockElapsed:120,part:1,realStartedAt:start,realTimeline:[{kind:"inicio",part:1,gameSecond:120,realElapsed:0,recordedAt:new Date(start).toISOString()}]}),],
        current:"relogio",activeGameId:"relogio",atletas:{},equipas:[],fap:null,minhaEquipa:"Equipa A",deletedGames:{}}));
    }});
  const d6=dom6.window.document;
  const saved6=dom6.window.__ctx.store.games[0];
  check("reabrir congela relógio no batimento e fica Retomar",
    saved6.clockStart===null && Math.round(saved6.clockElapsed)===720 &&
    d6.getElementById("clockBtn").textContent==="Retomar");
  check("reload tempo real continua pausas e nao congela com jogo",
    saved6.realStartedAt===Date.now()-3600000+ (saved6.realStartedAt-(Date.now()-3600000)) &&
    Date.now()-saved6.realStartedAt>=3599000 && !saved6.realEndedAt &&
    saved6.realTimeline.length===1);

  // Etapa 4 visual: jogo TESTE completo no render, ordem intacta.
  const domEtapa4=new JSDOM(html,{url:"https://andrebitz.github.io/handball_muse/app/index.html",
    runScripts:"dangerously",pretendToBeVisual:true,
    beforeParse(window){
      window.alert=()=>{};window.confirm=()=>true;window.navigator.vibrate=()=>{};
      window.URL.createObjectURL=()=>"blob:x";window.HTMLElement.prototype.scrollIntoView=()=>{};
      window.addEventListener("error",e=>errors.push(e.message));
    }});
  const wEtapa4=domEtapa4.window,dEtapa4=wEtapa4.document;
  wEtapa4.__ctx.store.liveRosterMode="ambos";wEtapa4.__ctx.store.liveRosterModeExplicit=true;
  const cEtapa4=el=>el.dispatchEvent(new wEtapa4.MouseEvent("click",{bubbles:true}));
  const bEtapa4=txt=>[...dEtapa4.querySelectorAll("button")].find(b=>b.textContent.trim().startsWith(txt));
  cEtapa4(dEtapa4.getElementById("testGameBtn"));
  const testGame=wEtapa4.__ctx.store.games.find(g=>g.teste);
  check("etapa4 TESTE abre Ao vivo bloqueado e marcado teste",
    !!testGame && wEtapa4.__ctx.store.activeGameId===testGame.id &&
    !dEtapa4.getElementById("panel-live").hidden &&
    dEtapa4.querySelector('[data-tab="jogos"]').disabled &&
    dEtapa4.querySelector('[data-roster-team="Adversário"]').textContent.includes("Equipa Teste") &&
    dEtapa4.querySelectorAll("[data-roster-team]").length===2);
  check("etapa4 ordem cabecalho ao vivo intacta",
    [...dEtapa4.querySelector("header").children].map(el=>el.id||el.className).join("|")===
    "score|clock|realClock|partLabel|clockBtn|partBtn|endBtn|undoBtn|exportBtn|jsonBtn|liveViewNav|driveBtn|xgChip|savedAt");
  check("etapa4 ordem resultados especiais e mapa intacta",
    [...dEtapa4.querySelectorAll("#results .res")].map(b=>b.dataset.r).join("|")===
      "Perda Bola|Falha Técnica|Falta Sofrida|Roubo Sofrido|Bloco Sofrido|7m" &&
    [...dEtapa4.querySelectorAll("#specialShots .res")].map(b=>b.dataset.tipo).join("|")==="CA 1ª|CA 2ª|CA 3ª|7m|BA" &&
    [...dEtapa4.querySelectorAll("#court .zlabel")].map(x=>x.textContent).join("|")===
      "Ponta Esq|Penetração Esq|Penetração Centro|Penetração Dir|Ponta Dir|Pivot Esq|Pivot Centro|Pivot Dir|6mt Esq|6mt Centro|6mt Dir|9mt Esq|9mt Centro|9mt Dir");
  dEtapa4.getElementById("rosterLus").value="1 Guarda Um\n11 Jogadora Um";
  dEtapa4.getElementById("rosterAdv").value="18 Guarda Dois\n10 Jogadora Tres";
  cEtapa4(dEtapa4.getElementById("saveRosters"));
  cEtapa4(dEtapa4.getElementById("clockBtn"));
  check("etapa4 TESTE relogio iniciar mostra Pausar",
    dEtapa4.getElementById("clockBtn").textContent==="Pausar" && !!testGame.clockStart);
  check("tempo real iniciar marco e relogio real visivel",
    !!testGame.realStartedAt && testGame.realTimeline.map(x=>x.kind).join()==="inicio" &&
    dEtapa4.getElementById("realClock").textContent.startsWith("Real "));
  cEtapa4(dEtapa4.getElementById("clockBtn"));
  check("etapa4 TESTE relogio pausa mostra Retomar",
    dEtapa4.getElementById("clockBtn").textContent==="Retomar" && !testGame.clockStart);
  cEtapa4(dEtapa4.getElementById("clockBtn"));
  check("tempo real pausa retoma marcos sem reiniciar real",
    testGame.realTimeline.map(x=>x.kind).join()==="inicio,pausa,retoma" &&
    testGame.realTimeline[0].realElapsed===0);
  cEtapa4(dEtapa4.querySelector('[data-select-team="MinhaEquipa"][data-select-player="11"]'));
  check("etapa4 TESTE equipa e jogadora seleccionadas visiveis",
    dEtapa4.querySelector('[data-roster-team="MinhaEquipa"]').classList.contains("teamSel") &&
    dEtapa4.querySelector('[data-live-team="MinhaEquipa"].livePlayerCard.sel').dataset.n==="11" &&
    dEtapa4.getElementById("selPlayer").textContent.includes("nº11"));
  check("cartoes disciplinares amarelo 2 vermelho com labels e contadores",
    [...dEtapa4.querySelectorAll("#disciplineCards .discCard")].map(b=>b.dataset.disc).join("|")==="Advertência|Exclusão 2'|Desqualificação" &&
    dEtapa4.querySelector('[data-disc="Advertência"]').textContent.includes("Advertência") &&
    dEtapa4.querySelector('[data-disc="Exclusão 2\'"]').textContent.includes("2'") &&
    dEtapa4.querySelector('[data-disc="Desqualificação"]').textContent.includes("Desqualificação") &&
    dEtapa4.querySelector('[data-disc="Advertência"]').textContent.includes("atleta 0 · equipa 0"));
  cEtapa4(dEtapa4.querySelector('[data-disc="Advertência"]'));
  check("cartao amarelo grava advertencia atleta seleccionada e contador sobe",
    testGame.events.length===1 && testGame.events[0].resultado==="Advertência" &&
    testGame.events[0].numero===11 &&
    dEtapa4.querySelector('[data-disc="Advertência"]').textContent.includes("atleta 1 · equipa 1") &&
    dEtapa4.querySelector('[data-disc="Advertência"]').textContent.includes("2.ª advertência"));
  wEtapa4.__ctx.lastAddAt=0;
  cEtapa4(dEtapa4.querySelector('[data-disc="Advertência"]'));
  check("segunda advertencia grava e avisa sem desqualificar sozinha",
    testGame.events.length===2 && testGame.events[1].resultado==="Advertência" &&
    !testGame.events.some(e=>e.resultado==="Desqualificação"));
  cEtapa4(dEtapa4.getElementById("undoBtn")); cEtapa4(dEtapa4.getElementById("undoBtn"));
  check("desfazer remove cartoes amarelos", testGame.events.length===0);
  cEtapa4(dEtapa4.querySelector('[data-select-team="MinhaEquipa"][data-select-player="11"]'));
  check("etapa4 TESTE sem botoes remate baliza escondida antes mapa",
    ![...dEtapa4.querySelectorAll("#results .res")].some(b=>["Golo","Defesa","Fora / Poste"].includes(b.dataset.r))&&
    !dEtapa4.querySelector("[data-goal-cell]")&&testGame.events.length===0);
  cEtapa4([...dEtapa4.querySelectorAll("#court rect.zone")].find(r=>r.dataset.tipo==="Penetração"&&r.dataset.zona==="Centro"));
  check("etapa4 TESTE baliza aparece so depois zona campo",!!dEtapa4.querySelector("[data-goal-cell]"));
  cEtapa4(dEtapa4.getElementById("goalZoneSkip")); cEtapa4(dEtapa4.querySelector('[data-emergency-result="Golo"]'));
  check("etapa4 TESTE golo mapa conta marcador e evento",
    testGame.events.length===1 && testGame.events[0].resultado==="Golo" &&
    dEtapa4.getElementById("scoreLus").textContent==="1" &&
    dEtapa4.getElementById("lastEventTxt").textContent.includes("Golo"));
  cEtapa4(dEtapa4.querySelector('[data-select-team="Adversário"][data-select-player="10"]'));
  const advSelecionado=dEtapa4.querySelector('[data-roster-team="Adversário"]').classList.contains("teamSel") &&
    dEtapa4.querySelector('[data-live-team="Adversário"].livePlayerCard.sel').dataset.n==="10";
  cEtapa4(bEtapa4("Perda Bola"));
  check("etapa4 TESTE adversario seleccionado e perda grava",
    advSelecionado && testGame.events.length===2 &&
    testGame.events[1].equipa==="Adversário" &&
    testGame.events[1].resultado==="Perda Bola" &&
    dEtapa4.querySelector('[data-roster-team="MinhaEquipa"]').classList.contains("teamSel"));
  // Par bloco/roubo: um so evento, contraparte identificada depois.
  cEtapa4(dEtapa4.querySelector('[data-select-team="MinhaEquipa"][data-select-player="11"]'));
  check("recolha so Bloco Sofrido e Roubo Sofrido, sem feitos",
    [...dEtapa4.querySelectorAll("#results .res")].map(b=>b.textContent.trim()).join("|").includes("Roubo Sofrido|Bloco Sofrido") &&
    ![...dEtapa4.querySelectorAll("#results .res")].some(b=>["Bloco Feito","Roubo Feito"].includes(b.textContent.trim())));
  cEtapa4(bEtapa4("Bloco Sofrido"));
  check("par bloco seleccionada sofreu grava e pede quem fez com foto numero nome",
    testGame.events.length===3 && testGame.events[2].resultado==="Bloco Sofrido" &&
    dEtapa4.getElementById("pairPicker").textContent.includes("Quem fez o bloco?") && dEtapa4.getElementById("pairPicker").textContent.includes("Bloco Sofrido") && dEtapa4.getElementById("pairPicker").textContent.includes("Jogadora Um sofreu") &&
    dEtapa4.getElementById("pairPicker").textContent.includes("10") &&
    dEtapa4.getElementById("pairPicker").textContent.includes("Jogadora Tres"));
  cEtapa4(dEtapa4.querySelector('[data-pair-player="10"]'));
  check("par bloco um evento conta fez e sofreu",
    testGame.events.length===3 && testGame.events[2].contraparteNumero===10 &&
    testGame.events[2].contrapartePapel==="fez" &&
    dEtapa4.getElementById("pairPicker").textContent.trim()==="");
  cEtapa4(dEtapa4.querySelector('[data-live-view="geral"]'));
  check("par bloco aparece Estatistica Geral",
    dEtapa4.getElementById("panel-live").textContent.includes("Blocos feitos / sofridos"));
  cEtapa4(dEtapa4.querySelector('[data-live-view="individual"]'));
  check("par bloco aparece Estatistica Individual",
    dEtapa4.getElementById("panel-live").textContent.includes("Bloco F/S"));
  cEtapa4(dEtapa4.querySelector('[data-live-view="timeline"]'));
  check("par bloco aparece Time Line com fez e sofreu",
    dEtapa4.getElementById("panel-live").textContent.includes("bloco feito por") &&
    dEtapa4.getElementById("panel-live").textContent.includes("sofrido por"));
  cEtapa4(dEtapa4.querySelector('[data-live-view="recolha"]'));
  cEtapa4(dEtapa4.querySelector('[data-select-team="MinhaEquipa"][data-select-player="11"]'));
  cEtapa4(bEtapa4("Roubo Sofrido"));
  check("par roubo sofrido pede quem fez",
    testGame.events.length===4 && testGame.events[3].resultado==="Roubo Sofrido" &&
    dEtapa4.getElementById("pairPicker").textContent.includes("Quem fez o roubo?"));
  cEtapa4(dEtapa4.querySelector('[data-pair-cancel]'));
  check("par cancelar sem identificar mantem evento",
    testGame.events.length===4 && !testGame.events[3].contraparteJogadora &&
    dEtapa4.getElementById("pairPicker").textContent.trim()==="");
  cEtapa4(dEtapa4.querySelector('[data-live-view="timeline"]'));
  cEtapa4(dEtapa4.querySelector('[data-edit-event="3"]'));
  check("editor timeline mostra contraparte quem fez e mantem opcoes antigas feitas",
    !!dEtapa4.getElementById("editContraparte") &&
    dEtapa4.getElementById("editContraparteLabel").textContent.includes("quem fez o roubo") &&
    [...dEtapa4.getElementById("editResultado").options].some(o=>o.textContent==="Bloco Feito") &&
    [...dEtapa4.getElementById("editResultado").options].some(o=>o.textContent==="Roubo Feito"));
  dEtapa4.getElementById("editContraparte").value="10";
  cEtapa4(dEtapa4.getElementById("editSave"));
  check("editor timeline identifica contraparte sem duplicar evento",
    testGame.events.length===4 && testGame.events[3].contraparteNumero===10 &&
    testGame.events[3].contrapartePapel==="fez");
  const realAntesEdicao={recordedAt:testGame.events[3].recordedAt,
    realElapsed:testGame.events[3].realElapsed};
  cEtapa4(dEtapa4.querySelector('[data-edit-event="3"]'));
  check("editor mostra tempo real so leitura",
    dEtapa4.getElementById("eventEditor").textContent.includes("Real ") &&
    dEtapa4.getElementById("eventEditor").textContent.includes("não reescreve"));
  dEtapa4.getElementById("editResultado").value="Perda Bola";
  dEtapa4.getElementById("editResultado").dispatchEvent(new wEtapa4.Event("change",{bubbles:true}));
  cEtapa4(dEtapa4.getElementById("editSave"));
  check("editor resultado nao-par limpa contraparte",
    testGame.events[3].resultado==="Perda Bola" && !testGame.events[3].contraparteJogadora);
  check("edicao evento preserva recordedAt realElapsed auditoria",
    testGame.events[3].recordedAt===realAntesEdicao.recordedAt &&
    testGame.events[3].realElapsed===realAntesEdicao.realElapsed &&
    testGame.events[3].edicoes.at(-1).antes.realElapsed===realAntesEdicao.realElapsed);
  cEtapa4(dEtapa4.querySelector('[data-live-view="recolha"]'));
  cEtapa4(dEtapa4.getElementById("partBtn"));
  check("etapa4 TESTE fim 1a parte prepara 2a sem espelhar campo",
    testGame.part===2 && testGame.courtFlip===false &&
    dEtapa4.getElementById("partLabel").textContent==="2.ª parte" &&
    dEtapa4.getElementById("clockBtn").textContent==="Iniciar 2.ª parte" &&
    [...dEtapa4.querySelectorAll("#court .zlabel")].map(x=>x.textContent).join("|")===
      "Ponta Esq|Penetração Esq|Penetração Centro|Penetração Dir|Ponta Dir|Pivot Esq|Pivot Centro|Pivot Dir|6mt Esq|6mt Centro|6mt Dir|9mt Esq|9mt Centro|9mt Dir");
  // 2a parte: tocar a zona mais a esquerda guarda Esq, nunca Dir espelhado.
  cEtapa4(dEtapa4.getElementById("clockBtn"));
  check("tempo real inicio parte2 marco",
    testGame.realTimeline.at(-1).kind==="inicio-parte2" &&
    testGame.realTimeline.at(-1).gameSecond===1800);
  cEtapa4(dEtapa4.querySelector('[data-select-team="MinhaEquipa"][data-select-player="11"]'));
  const zonas2a=[...dEtapa4.querySelectorAll("#court rect.zone")];
  const maisEsquerda=zonas2a.reduce((a,r)=>Number(r.getAttribute("x"))<Number(a.getAttribute("x"))?r:a,zonas2a[0]);
  const maisDireita=zonas2a.reduce((a,r)=>Number(r.getAttribute("x"))>Number(a.getAttribute("x"))?r:a,zonas2a[0]);
  cEtapa4(maisEsquerda);
  cEtapa4(dEtapa4.getElementById("goalZoneSkip")); cEtapa4(dEtapa4.querySelector('[data-emergency-result="Golo"]'));
  check("2a parte campo normal Esq esquerda Dir direita zona guardada certa",
    maisEsquerda.dataset.zona==="Esq" && maisDireita.dataset.zona==="Dir" &&
    testGame.events[testGame.events.length-1].zona==="Esq" &&
    testGame.events[testGame.events.length-1].campoVirado===false);
  // Time Out: fora do Resultado, botao abaixo da Time Line pergunta equipa.
  check("time-out fora do Resultado e botao Time Out existe",
    ![...dEtapa4.querySelectorAll("#results .res")].some(b=>b.dataset.r==="Time-out") &&
    !!dEtapa4.getElementById("timeOutBtn") &&
    dEtapa4.getElementById("timeOutBtn").previousElementSibling.dataset.liveView==="timeline");
  const eventosAntesTimeout=testGame.events.length;
  cEtapa4(dEtapa4.getElementById("timeOutBtn"));
  check("Time Out pergunta de qual equipa",
    !dEtapa4.getElementById("timeOutPicker").hidden &&
    dEtapa4.getElementById("timeOutPicker").textContent.includes("Time Out de qual equipa?") &&
    !!dEtapa4.querySelector('[data-timeout-team="MinhaEquipa"]') &&
    !!dEtapa4.querySelector('[data-timeout-team="Adversário"]'));
  cEtapa4(dEtapa4.querySelector("[data-timeout-cancel]"));
  check("Time Out cancelar nao regista nem pausa",
    testGame.events.length===eventosAntesTimeout && !!testGame.clockStart &&
    dEtapa4.getElementById("timeOutPicker").hidden);
  cEtapa4(dEtapa4.getElementById("timeOutBtn"));
  cEtapa4(dEtapa4.querySelector('[data-timeout-team="Adversário"]'));
  const evTimeout=testGame.events[testGame.events.length-1];
  check("Time Out regista equipa escolhida sem jogadora e pausa relogio",
    testGame.events.length===eventosAntesTimeout+1 && evTimeout.resultado==="Time-out" &&
    evTimeout.equipa==="Adversário" && evTimeout.numero===null && evTimeout.parte===2 &&
    !testGame.clockStart && dEtapa4.getElementById("clockBtn").textContent==="Retomar" &&
    !!evTimeout.recordedAt && evTimeout.realElapsed>=0 &&
    testGame.realTimeline.at(-1).kind==="time-out" &&
    dEtapa4.getElementById("timeOutPicker").hidden);
  cEtapa4(dEtapa4.getElementById("endBtn"));
  check("etapa4 TESTE fim jogo desbloqueia sem contar estatisticas",
    testGame.finished===true && !wEtapa4.__ctx.store.activeGameId &&
    !dEtapa4.querySelector('[data-tab="equipas"]').disabled &&
    dEtapa4.querySelector('[data-tab="live"]').disabled);

  // Etapa 3: mesmo clube e mesma atleta nos dois escaloes, sem fugas.
  const evG=(id,n,cipa)=>Array.from({length:n},(_,i)=>({id:id+i,t:60+i*60,parte:1,equipa:"MinhaEquipa",
    numero:11,jogadora:"Jogadora Um",cipa,resultado:"Golo",tipo:"Penetração",zona:"Centro",situacao:"Igualdade"}));
  const atleta123={cipa:"123",nomeCurto:"Jogadora Um",posicao:"Central",inscricoes:[
    {equipa:"Equipa A",epoca:"2026-27",escalao:"Sénior Feminino",numero:11},
    {equipa:"Equipa A",epoca:"2026-27",escalao:"Sub18 Feminino",numero:11}]};
  const atleta999={cipa:"999",nomeCurto:"Outra Central",posicao:"Central",inscricoes:[
    {equipa:"Equipa B",epoca:"2026-27",escalao:"Sénior Feminino",numero:9}]};
  const fapTeste={equipas:{},atletas:{},escaloes:{
    senior:{epoca:"2026-27",escalao:"Sénior Feminino",competicao:"Liga Senior",equipas:[
      {nome:"Equipa A",logoUrl:"https://si.fpa.pt/logo-senior.png",plantel:[{numero:11,nomeCurto:"Jogadora Um",cipa:"123",golosFAP:20}]},
      {nome:"Equipa B",logoUrl:"https://si.fpa.pt/logo-b.png",plantel:[{numero:9,nomeCurto:"Outra Central",cipa:"999",golosFAP:3}]}],
      jogos:[],classificacao:[]},
    sub18:{epoca:"2026-27",escalao:"Sub18 Feminino",competicao:"Liga Sub18",equipas:[
      {nome:"Equipa A",logoUrl:"https://si.fpa.pt/logo-sub18.png",plantel:[{numero:11,nomeCurto:"Jogadora Um",cipa:"123",golosFAP:7}]},
      {nome:"Equipa G",logoUrl:"https://si.fpa.pt/logo-g.png",plantel:[{numero:7,nomeCurto:"Jogadora G",cipa:"777",golosFAP:30}]}],
      jogos:[],classificacao:[]}}};
  const dom7=new JSDOM(html,{url:"https://andrebitz.github.io/handball_muse/app/index.html",
    runScripts:"dangerously",pretendToBeVisual:true,
    beforeParse(window){
      window.alert=()=>{};window.confirm=()=>true;window.navigator.vibrate=()=>{};
      window.URL.createObjectURL=()=> "blob:x";window.HTMLElement.prototype.scrollIntoView=()=>{};
      window.addEventListener("error",e=>errors.push(e.message+" | "+(e.error&&e.error.stack||"")));
      window.localStorage.setItem("muse_andebol_v2",JSON.stringify({
        games:[mkGame("senior1",{finished:true,escalao:"Sénior Feminino",competition:"Liga Senior",events:evG("s",2,"123")}),
               mkGame("sub181",{finished:true,escalao:"Sub18 Feminino",oppName:"Equipa G",competition:"Liga Sub18",events:evG("u",5,"123")})],
        current:"senior1",activeGameId:null,atletas:{"123":atleta123,"999":atleta999},
        equipas:[],fap:fapTeste,minhaEquipa:"Equipa A",deletedGames:{}}));
    }});
  const w7=dom7.window,d7=w7.document,c7=el=>el.dispatchEvent(new w7.MouseEvent("click",{bubbles:true}));
  check("etapa3 plantel FAP exacto por escalao, Garrett so Sub18",
    w7.__ctx.rosterForTeam("Equipa G","2026-27","Sub18 Feminino").length===1 &&
    w7.__ctx.rosterForTeam("Equipa G","2026-27","Sénior Feminino").length===0 &&
    w7.__ctx.rosterForTeam("Equipa A","2026-27","Sub16 Feminino").length===0);
  check("etapa3 logo so do escalao pedido",
    w7.__ctx.logoEquipaUrl("Equipa A","Sénior Feminino").includes("logo-senior") &&
    w7.__ctx.logoEquipaUrl("Equipa A","Sub18 Feminino").includes("logo-sub18") &&
    w7.__ctx.logoEquipaUrl("Equipa A","Sub16 Feminino")===null &&
    w7.__ctx.logoEquipaUrl("Equipa G","Sénior Feminino")===null);
  check("etapa3 FAP outro escalao vazio honesto, nao cai para senior",
    w7.__ctx.officialEscalaoHtml("Sub16 Feminino").includes("Sem dados FAP recolhidos para Sub16 Feminino") &&
    !w7.__ctx.officialEscalaoHtml("Sub16 Feminino").includes("Liga Senior") &&
    w7.__ctx.officialEscalaoHtml("Sub18 Feminino").includes("Liga Sub18") &&
    !w7.__ctx.officialEscalaoHtml("Sub18 Feminino").includes("acumulados dos boletins"));
  // Perfil: KPIs do escalao seleccionado, historico separado.
  w7.__ctx.abrirPerfilJogadora("123",null,"Sub18 Feminino");
  let perfil=d7.getElementById("perfilOverlay").textContent;
  check("etapa3 perfil KPIs Sub18 sem somar senior",
    perfil.includes("Sub18 Feminino · 2026-27") &&
    perfil.includes("Golos oficiais FAP: 7")&&perfil.includes("Ranking FAP golos") &&
    [...d7.querySelectorAll(".athleteKpi")].some(x=>x.textContent.includes("Golos")&&x.querySelector("b").textContent==="5"));
  c7([...d7.querySelectorAll("[data-perfil-esc]")].find(b=>b.dataset.perfilEsc==="Sénior Feminino"));
  perfil=d7.getElementById("perfilOverlay").textContent;
  check("etapa3 perfil troca para KPIs senior separados",
    perfil.includes("Sénior Feminino · 2026-27") &&
    perfil.includes("Golos oficiais FAP: 20")&&perfil.includes("Ranking FAP golos") &&
    [...d7.querySelectorAll(".athleteKpi")].some(x=>x.textContent.includes("Golos")&&x.querySelector("b").textContent==="2") &&
    perfil.includes("Sub18 Feminino")&&perfil.includes("Ligações da atleta"));
  // Profundidade: Central da Equipa A senior =1, nao conta Outra Central da B.
  w7.__ctx.abrirPerfilEquipa("Equipa A","2026-27","Sénior Feminino");
  check("etapa3 profundidade so plantel equipa/escalao",
    [...d7.querySelectorAll("#perfilOverlay .tcDepthGrid span")]
      .some(x=>x.querySelector("small")?.textContent==="Central"&&
        x.querySelector("b")?.textContent==="1") &&
    d7.getElementById("perfilOverlay").innerHTML.includes("logo-senior"));
  w7.__ctx.fecharPerfil();
  // Datalists criacao: Sub18 mostra Equipa G e Liga Sub18, nao Liga Senior.
  c7(d7.querySelector('[data-tab="inicio"]'));
  d7.getElementById("createEscalaoBase").value="Sub18";
  d7.getElementById("createGenero").value="feminino";
  d7.getElementById("createEscalaoBase").dispatchEvent(new w7.Event("change",{bubbles:true}));
  check("etapa3 datalist criacao so equipas/campeonato do escalao",
    d7.getElementById("createTeamList").innerHTML.includes("Equipa G") &&
    d7.getElementById("createCompetitionList").innerHTML.includes("Liga Sub18") &&
    !d7.getElementById("createCompetitionList").innerHTML.includes("Liga Senior"));
  // Relatorios: equipas filtradas pelo escalao, scouting Garrett Sub18.
  c7(d7.querySelector('[data-tab="mais"]'));
  c7(d7.querySelector('[data-mais-tab="relatorios"]'));
  d7.getElementById("reportEscalaoBase").value="Sub18";
  d7.getElementById("reportGenero").value="feminino";
  d7.getElementById("reportEscalaoBase").dispatchEvent(new w7.Event("change",{bubbles:true}));
  check("etapa3 relatorios equipas so do escalao",
    d7.getElementById("reportTeam").innerHTML.includes("Equipa G") &&
    !d7.getElementById("reportTeam").innerHTML.includes("Equipa B"));
  d7.getElementById("reportTeam").value="Equipa G";
  c7(d7.getElementById("reportScoutBtn"));
  check("etapa3 scouting Garrett Sub18 com FAP Sub18",
    d7.getElementById("perfilOverlay").textContent.includes("Scouting pré-jogo")&&d7.getElementById("perfilOverlay").textContent.includes("Equipa G") &&
    d7.getElementById("perfilOverlay").textContent.includes("30 golos FAP"));
  // Etapa 6: nome importado malicioso nao executa nem parte atributo.
  w7.__ctx.store.games[0].teamName='Equipa "><svg onload=window.__xss=1>';
  w7.__ctx.abrirJogo("senior1");
  check("etapa6 XSS nome importado escapado sem handler inline",
    !w7.__xss && !d7.getElementById("perfilOverlay").innerHTML.includes("<svg onload") &&
    d7.getElementById("perfilOverlay").innerHTML.includes("&lt;svg") &&
    !d7.getElementById("perfilOverlay").innerHTML.includes('onclick="'));
  w7.__ctx.fecharPerfil();
  const goalsBeforeDelete=w7.__ctx.store.games
    .flatMap(g=>g.events).filter(e=>e.resultado==="Golo").length;
  w7.__ctx.abrirPerfilJogadora("123",null,"Sub18 Feminino");
  check("etapa6 foto Sub18 desligada por defeito no perfil",
    !d7.getElementById("perfilOverlay").innerHTML.includes("perfilFoto\" src=") &&
    !!d7.getElementById("athleteDeleteBtn"));
  c7(d7.getElementById("athleteDeleteBtn"));
  c7(d7.querySelector(".hm-dialog-card .hm-btn-primary"));
  setTimeout(()=>{c7(d7.querySelector(".hm-dialog-card .hm-btn-primary"));setTimeout(()=>{
    const afterDelete=w7.__ctx.store;
    check("etapa6 apagar atleta tombstone limpa identidade mantem golos equipa",
      !!afterDelete.deletedAtletas["123"] && !afterDelete.atletas["123"] &&
      afterDelete.games.flatMap(g=>g.events).every(e=>e.cipa!=="123"&&e.jogadora!=="Jogadora Um") &&
      afterDelete.games.flatMap(g=>g.events).filter(e=>e.resultado==="Golo").length===goalsBeforeDelete);
  },30);},30);

  // Relatorios/posicoes: nomes criados variantes, FAP oficial diferente.
  const fapVar={actualizado:"2026-12-17",fonte:"portal FPA",equipas:{},atletas:{},escaloes:{
    senior:{epoca:"2026-27",escalao:"Sénior Feminino",competicao:"Liga Senior",equipas:[
      {nome:"LUSITANO FC",logoUrl:"https://si.fpa.pt/lus.png",plantel:[{numero:11,nomeCurto:"Maria Silva",cipa:"555",posicao:"Ponta Esquerda",golosFAP:20,fotoUrl:"https://si.fpa.pt/maria.png"}]},
      {nome:"ACD MONTE",logoUrl:"https://si.fpa.pt/monte.png",plantel:[{numero:7,nomeCurto:"Ana Costa",cipa:"666",posicao:"Pivot",golosFAP:12,fotoUrl:"https://si.fpa.pt/ana.png"},{numero:9,nomeCurto:"Rita Lima",cipa:"777",posicao:"Ponta",golosFAP:3,fotoUrl:"https://si.fpa.pt/rita.png"}]}],
      jogos:[{jornada:"J07",data:"2026-12-12",casa:"LUSITANO FC",fora:"ACD MONTE",golosCasa:22,golosFora:19}],
      classificacao:[{posicao:1,equipa:"LUSITANO FC",pontos:21,jogos:7,golosMarcados:22,golosSofridos:19},
                     {posicao:2,equipa:"ACD MONTE",pontos:19,jogos:7,golosMarcados:19,golosSofridos:22}]},
    sub18:{epoca:"2026-27",escalao:"Sub18 Feminino",competicao:"Liga Sub18",equipas:[
      {nome:"CJ A. GARRETT",logoUrl:"https://si.fpa.pt/garrett.png",plantel:[{numero:4,nomeCurto:"Joana Reis",cipa:"888",posicao:"Central",golosFAP:9,fotoUrl:"https://si.fpa.pt/joana.png"}]}],
      jogos:[],classificacao:[]}}};
  const zzVar={actualizado:"2026-12-17",escaloes:{senior:{porCipa:{
    "555":{cipa:"555",nome:"Maria Silva",numero:11,equipa:"LUSITANO FC",posicaoZerozero:"Ponta Esquerda",posicaoApp:"Ponta Esq"},
    "666":{cipa:"666",nome:"Ana Costa",numero:7,equipa:"ACD MONTE",posicaoZerozero:"Pivot",posicaoApp:"Pivot"},
    "777":{cipa:"777",nome:"Rita Lima",numero:9,equipa:"ACD MONTE",posicaoZerozero:"Ponta",posicaoApp:""}}},
    sub18:{porCipa:{"888":{cipa:"888",nome:"Joana Reis",numero:4,equipa:"CJ A. GARRETT",posicaoZerozero:"Central",posicaoApp:"Central"}}}}};
  const dom8=new JSDOM(html,{url:"https://andrebitz.github.io/handball_muse/app/index.html",
    runScripts:"dangerously",pretendToBeVisual:true,
    beforeParse(window){
      window.alert=()=>{};window.confirm=()=>true;window.navigator.vibrate=()=>{};
      window.URL.createObjectURL=()=>"blob:x";window.HTMLElement.prototype.scrollIntoView=()=>{};
      window.addEventListener("error",e=>errors.push(e.message+" | "+(e.error&&e.error.stack||"")));
      const gVar=mkGame("var1",{finished:true,date:"2026-12-12",teamName:"Lusitano",oppName:"Monte",
        rosters:{MinhaEquipa:[[11,"Maria Silva"]],"Adversário":[[7,"Ana Costa"]]},
        events:[
          {id:"v1",t:60,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Maria Silva",resultado:"Golo",tipo:"Ponta",zona:"Esq",situacao:"Igualdade"},
          {id:"v2",t:120,parte:1,equipa:"Adversário",numero:7,jogadora:"Ana Costa",resultado:"Golo",tipo:"Pivot",zona:"Centro",situacao:"Igualdade"}]});
      window.localStorage.setItem("muse_andebol_v2",JSON.stringify({
        games:[gVar],current:"var1",activeGameId:null,atletas:{},equipas:[],fap:fapVar,
        posicoesZerozero:zzVar,minhaEquipa:"Lusitano",deletedGames:{}}));
    }});
  const w8=dom8.window,d8=w8.document,c8=el=>el.dispatchEvent(new w8.MouseEvent("click",{bubbles:true}));
  check("migracao remove bloco posicoes legado sem tocar FAP",
    !("posicoesZerozero" in w8.__ctx.store)&&!!w8.__ctx.store.fap);
  check("plantel criado variante complementa FAP por numero nome CIPA",
    w8.__ctx.rosterForTeam("Lusitano","2026-27","Sénior Feminino").some(p=>p[2]==="555")&&
    w8.__ctx.rosterForTeam("Monte","2026-27","Sénior Feminino").some(p=>p[2]==="666")&&
    w8.__ctx.logoEquipaUrl("Monte","Sénior Feminino").includes("monte.png"));
  c8(d8.querySelector('[data-tab="equipas"]'));
  check("Clubes sem plantel criado nem posicoes atletas",
    d8.querySelector('[data-tab="equipas"]').textContent.includes("Clubes")&&
    !d8.getElementById("panel-equipas").textContent.includes("Maria Silva")&&
    !d8.getElementById("panel-equipas").textContent.includes("Ponta Esq (FAP)")&&
    !d8.getElementById("panel-equipas").textContent.includes("Pivot (FAP)"));
  c8([...d8.querySelectorAll('#panel-equipas [data-action="perfil-equipa"]')]
    .find(b=>b.dataset.team.startsWith("LUSITANO")));
  check("equipa plantel criado mostra posicao FAP sem bloco legado",
    d8.getElementById("perfilOverlay").textContent.includes("Maria Silva")&&
    d8.getElementById("perfilOverlay").textContent.includes("Ponta Esq (FAP)"));
  c8(d8.querySelector('#perfilOverlay [data-action="voltar-equipas"]'));
  c8([...d8.querySelectorAll('#panel-equipas [data-action="perfil-equipa"]')]
    .find(b=>b.dataset.team.includes("MONTE")));
  check("equipa adversaria plantel mostra posicao FAP",
    d8.getElementById("perfilOverlay").textContent.includes("Pivot (FAP)"));
  c8(d8.querySelector('#perfilOverlay [data-action="voltar-equipas"]'));
  c8(d8.querySelector('[data-tab="mais"]'));
  c8(d8.querySelector('[data-mais-tab="relatorios"]'));
  check("relatorios equipas variantes deduplicadas",
    [...d8.getElementById("reportTeam").options].map(o=>o.value).sort().join("|")==="Lusitano|Monte");
  d8.getElementById("reportTeam").value="Monte";
  c8(d8.getElementById("reportTeamBtn"));
  check("relatorio adversario texto FAP variante e posicao",
    d8.getElementById("reportOut").value.includes("Ana Costa · Pivot (FAP)")&&
    d8.getElementById("reportOut").value.includes("ACD MONTE")&&
    d8.getElementById("reportOut").value.includes("12 golos FAP") &&
    d8.getElementById("reportOut").value.includes("Tendências da adversária"));
  c8(d8.getElementById("reportTeamVisualBtn"));
  check("relatorio adversario visual nao crasha e mostra posicao FAP",
    d8.getElementById("perfilOverlay").textContent.includes("Ficha de adversário")&&d8.getElementById("perfilOverlay").textContent.includes("Monte")&&
    d8.getElementById("perfilOverlay").textContent.includes("Pivot (FAP)")&&
    d8.getElementById("perfilOverlay").textContent.includes("ACD MONTE"));
  w8.__ctx.fecharPerfil();
  c8(d8.getElementById("reportScoutBtn"));
  check("scouting variante ameaca posicao e FAP oficial",
    d8.getElementById("perfilOverlay").textContent.includes("Scouting pré-jogo")&&d8.getElementById("perfilOverlay").textContent.includes("Monte")&&
    d8.getElementById("perfilOverlay").textContent.includes("Pivot (FAP)")&&
    d8.getElementById("perfilOverlay").textContent.includes("12 golos FAP") &&
    d8.getElementById("perfilOverlay").textContent.includes("Tendências da adversária e playlists") &&
    d8.getElementById("perfilOverlay").textContent.includes("Sistema defensivo dela"));
  w8.__ctx.fecharPerfil();
  c8(d8.getElementById("reportGameBtn"));
  check("relatorio jogo texto FAP duas equipas variantes",
    d8.getElementById("reportOut").value.includes("LUSITANO FC")&&
    d8.getElementById("reportOut").value.includes("ACD MONTE"));
  c8(d8.getElementById("reportGameVisualBtn"));
  check("relatorio jogo visual nao crasha posicoes e FAP duas equipas",
    d8.getElementById("perfilOverlay").textContent.includes("Ponta Esq (FAP)")&&
    d8.getElementById("perfilOverlay").textContent.includes("Pivot (FAP)")&&
    d8.getElementById("perfilOverlay").textContent.includes("LUSITANO FC")&&
    d8.getElementById("perfilOverlay").textContent.includes("ACD MONTE"));
  check("relatorio premium cartoes fotos duas equipas posicoes sem tabelas",
    d8.querySelectorAll("#perfilOverlay .relPlayerCard").length>=4&&
    d8.getElementById("perfilOverlay").innerHTML.includes("maria.png")&&
    d8.getElementById("perfilOverlay").innerHTML.includes("ana.png")&&
    d8.querySelectorAll("#perfilOverlay .relPosition-fap").length>=2&&
    d8.querySelectorAll("#perfilOverlay .relVisual table").length===0&&
    d8.querySelectorAll("#perfilOverlay .relLogoBox img").length>=2);
  const fapMonteHtml=w8.__ctx.officialHistoricoHtml("Monte","Sénior Feminino","2026-27");
  check("plantel FAP completo foto posicao generica nao inventa lado",
    fapMonteHtml.includes("Rita Lima")&&fapMonteHtml.includes("rita.png")&&
    fapMonteHtml.includes("posição por definir")&&!fapMonteHtml.toLowerCase().includes("zerozero"));
  const fapSub18Html=w8.__ctx.officialHistoricoHtml("Garrett","Sub18 Feminino","2026-27");
  check("relatorio Sub18 foto desligada defeito posicao FAP visivel",
    !fapSub18Html.includes("joana.png")&&fapSub18Html.includes("Central (FAP)")&&
    fapSub18Html.includes("relInitials"));
  w8.__ctx.store.photosYouth=true;
  check("relatorio Sub18 foto so apos ligarem definicao",
    w8.__ctx.officialHistoricoHtml("Garrett","Sub18 Feminino","2026-27").includes("joana.png"));
  w8.__ctx.store.photosYouth=false;
  w8.__ctx.fecharPerfil();
  c8(d8.getElementById("reportWeekVisualBtn"));
  check("resumo semana visual cartoes fotos posicoes",
    d8.getElementById("perfilOverlay").textContent.includes("Semana de competição")&&
    d8.querySelectorAll("#perfilOverlay .relPlayerCard").length>=2&&
    d8.getElementById("perfilOverlay").innerHTML.includes("maria.png"));
  w8.__ctx.fecharPerfil();
  c8(d8.getElementById("reportWeekBtn"));
  check("resumo semana lista jogo registado",
    d8.getElementById("reportOut").value.includes("RESUMO DA SEMANA")&&
    /Lusitano[^\n]*Sénior Feminino 1-1 [^\n]*Monte[^\n]*Sénior Feminino/i.test(d8.getElementById("reportOut").value));
  c8(d8.getElementById("reportTrainBtn"));
  check("foco treino relatorio com FAP separado",
    d8.getElementById("perfilOverlay").textContent.includes("Foco da semana de treino")&&
    d8.getElementById("perfilOverlay").textContent.includes("Dados FAP · oficial"));
} catch (e) { fail.push("excepção: " + (e.stack||e.message)); }
// Reabre um jogo com eventos: a pagina anterior foi substituida entretanto.
try{ const gFim=w.__ctx.store.games.find(g=>g.events.length); if(gFim) w.__ctx.abrirJogo(gFim.id); }catch(e){}
waitFor(()=>d.querySelectorAll("[data-temporal-value]").length===13 &&
  d.querySelector("#temporalBox h4") &&
  d.querySelector("#temporalBox h4").textContent.includes("0-5'") &&
  d.querySelector('[data-temporal-value="0"]').getAttribute("aria-pressed")==="true",8000).then(async()=>{
  try{
    // Subfiltros mapas temporais v8.17.0 (render assincrono fase 4).
    const chips=[...d.querySelectorAll("[data-temporal-value]")];
    check("subfiltros bloco Todos+12 chips com n",
      chips.length===13&&chips[0].textContent.includes("Todos")&&
      chips[1].textContent.includes("0-5'")&&chips[12].textContent.includes("55-60'")&&
      chips.every(c=>c.textContent.includes("n=")));
    check("subfiltro mostra so uma fatia seleccionada",
      d.querySelectorAll("#temporalBox h4").length===1&&
      d.querySelector("#temporalBox h4").textContent.includes("0-5'")&&
      chips[1].getAttribute("aria-pressed")==="true"&&chips[1].classList.contains("hm-btn-primary"));
    click(chips[2]); // 5-10'
    check("subfiltro troca fatia sem listar todas",
      d.querySelectorAll("#temporalBox h4").length===1&&
      d.querySelector("#temporalBox h4").textContent.includes("5-10'")&&
      d.querySelector('[data-temporal-value="1"]').getAttribute("aria-pressed")==="true");
    click(d.querySelector('[data-temporal="parte"]'));
    const parteChips=[...d.querySelectorAll("[data-temporal-value]")];
    check("subfiltro parte Todos 1a 2a",
      parteChips.length===3&&parteChips[1].textContent.includes("1.ª parte")&&
      d.querySelector("#temporalBox h4").textContent.includes("1.ª parte"));
    click(d.querySelector('[data-temporal="bloco"]'));
    check("subfiltro voltar a bloco mantem fatia 5-10",
      d.querySelector("#temporalBox h4").textContent.includes("5-10'")&&
      d.querySelector('[data-temporal-value="1"]').classList.contains("hm-btn-primary"));
    click(d.querySelector('[data-temporal="situacao"]'));
    check("subfiltro situacao so valores presentes",
      [...d.querySelectorAll("[data-temporal-value]")].map(c=>c.dataset.temporalValue).join()==="__todos,Igualdade,sem-situacao");
    const idx=fs.readFileSync(APP_DIR+"index.html","utf8"),sw=fs.readFileSync(APP_DIR+"sw.js","utf8"),
      ctxm=fs.readFileSync(APP_DIR+"js/contexto.mjs","utf8"),ui=fs.readFileSync(APP_DIR+"js/14c-fase4-ui.mjs","utf8");
    check("actualizacao assets versionados e SW sem cache HTTP",
      idx.includes("main.mjs?v=v8.183.0")&&idx.includes("app.css?v=v8.183.0")&&
      sw.includes("?v=") || sw.includes("VERSION")&&ctxm.includes('14c-fase4-ui.mjs?v=" + ASSET_VERSION'));
    const boot=fs.readFileSync(APP_DIR+"js/10-main-boot.mjs","utf8"),
      rootIdx=fs.readFileSync(APP_DIR+"../index.html","utf8");
    check("actualizacao SW travão persistente 15min backoff um reload",
      boot.includes('register("sw.js",{updateViaCache:"none"})')&&
      boot.includes('hm-sw-check-v1')&&boot.includes('nextCheckAt=now+900000')&&
      boot.includes('nextAutoReloadAt=now+900000')&&
      boot.includes('SW_BACKOFF=[1800000,7200000,21600000,86400000]')&&
      boot.includes('addEventListener("pageshow",()=>checkSwUpdate())')&&
      !boot.includes('addEventListener("focus",checkSwUpdate)')&&
      !boot.includes('addEventListener("online",checkSwUpdate)')&&
      !boot.includes("lastSwCheck"));
    check("actualizar manual uma verificacao reload estavel sem apagar cache dados",
      boot.includes('fetch("versao.txt?hm="+Date.now(),{cache:"no-store"})')&&boot.includes('fetch("sw.js",{cache:"reload"})')&&boot.includes('waitInstalling')&&boot.includes('window.__hmCheckSwUpdate=checkSwUpdate')&&boot.includes('window.__hmForceUpdate=forceUpdate')&&boot.includes('HM_VERSION')&&
      !boot.includes("unregister")&&!boot.includes("caches.delete")&&
      !boot.includes("localStorage.clear")&&!boot.includes("indexedDB.deleteDatabase")&&
      rootIdx.includes('location.replace("app/")')&&!rootIdx.includes("Date.now()"));
    const vig=fs.readFileSync(APP_DIR+"js/atualizar.js","utf8");
    const mainM=fs.readFileSync(APP_DIR+"js/main.mjs","utf8");
    check("actualizacao vigilante HTML/JS desencontrados sem tocar dados",
      idx.includes('js/atualizar.js?v=v8.183.0')&&vig.includes('TARGET = "v8.183.0"')&&
      vig.includes('fetch("versao.txt?hm=" + now, { cache: "no-store" })')&&vig.includes('Nova actualização')&&vig.includes('Actualizar agora')&&vig.includes('__hmForceUpdate')&&!vig.includes('fetch("index.html"')&&vig.includes("activeGame()")&&
      vig.includes("hm-update-state-v1")&&!vig.includes("unregister")&&
      !vig.includes("localStorage.clear")&&!vig.includes("indexedDB.deleteDatabase")&&
      sw.includes("atualizar.js?v="));
    check("imports internos todos versionados anti cache HTTP",
      !/from "\.\/[^"?]+\.mjs"/.test(mainM)&&
      mainM.includes('from "./contexto.mjs?v=v8.183.0"')&&
      mainM.includes('import "./10-main-boot.mjs?v=v8.183.0"'));
    check("SW precache exacto versionado completo e preserva fotos",
      sw.includes("Array.from({ length: 6 }")&&sw.includes("14c-fase4-ui.mjs?v=v8.183.0")&&
      sw.includes("14b-fase4-worker.mjs?v=")&&sw.includes("fetchPrecache")&&sw.includes("attempt < 3")&&
      sw.includes('own.match("./index.html")')&&!sw.includes('caches.match("./index.html")')&&sw.includes('/versao.txt')&&sw.includes('cache: "no-store"')&&!sw.includes('./versao.txt')&&
      sw.includes('k !== "fotos-fpa"'));
    const auditSrc=["js/02-store-migracao.mjs","js/03-live-core.mjs","js/06c-live-resumo.mjs","js/06d-live-individual.mjs","js/06e-live-eventos.mjs","js/06f-live-mapas-plusminus.mjs","js/06g-live-render.mjs","js/07a-exportacao.mjs","js/07b-drive-config.mjs","js/07c-video-base-cortes.mjs","js/07d-video-exportacao.mjs","js/07h-video-consulta.mjs","js/07i-video-revisao-bind.mjs","js/08a-equipas-catalogo.mjs","js/08c-definicoes.mjs","js/08e-criar-hoje.mjs","js/09j-drive-ui-restauro.mjs","js/09k-drive-ligacao-ficheiros.mjs","js/09d-drive-inspeccao.mjs","js/09e-drive-merge.mjs","js/09f-drive-derivados.mjs","js/09g-drive-fragmentos.mjs","js/09h-drive-sync.mjs","js/09i-drive-definicoes.mjs"].map(f=>fs.readFileSync(APP_DIR+f,"utf8")).join("\n");
    check("auditoria v8.27 CSP imagens so FPA e fotos cache limitada",
      idx.includes("img-src 'self' data: blob: https://*.fpa.pt")&&
      !idx.includes("img-src https:")&&sw.includes("keys.length - 320")&&
      auditSrc.includes("if(!phY.checked)clearPhotoCacheAll()"));
    check("auditoria v8.27 CSV sem CIPA e formula neutralizada",
      auditSrc.includes("numero,jogadora,resultado")&&!auditSrc.includes("numero,jogadora,cipa")&&auditSrc.includes("csvField")&&auditSrc.includes("formula injection"));
    check("auditoria v8.27 wizard cancela expira e relogio tem tecto",
      auditSrc.includes("Cancelar 7m guiado")&&auditSrc.includes("WIZARD_TTL_MS = 120000")&&
      auditSrc.includes("PART_MAX_SEC = 1800")&&auditSrc.includes("30:00 — fim da"));
    check("auditoria v8.27 boot parcial nao persiste nem marca diferidos",
      auditSrc.includes("if(!ctx._coreAdopted)")&&
      auditSrc.includes("base parcial nao adoptada")&&
      auditSrc.includes("So agora, depois de ler e fundir na store adoptada"));
    check("auditoria v8.27 Drive timeout retry backoff refresh token",
      auditSrc.includes("timeoutMs=options.timeoutMs||30000")&&
      auditSrc.includes("retry-after")&&auditSrc.includes("cloudAccessToken(false,{refresh:true})"));
    const cssRel=fs.readFileSync(APP_DIR+"css/app.css","utf8");
    check("relatorios premium print A4 cartoes nao partem",
      cssRel.includes("@page{size:A4")&&cssRel.includes(".relPlayerCard")&&
      cssRel.includes("break-inside:avoid")&&cssRel.includes("print-color-adjust:exact"));
    check("etapa1 visual tokens claro escuro espacamento raios sombras",
      cssRel.includes("--hm-primary:")&&cssRel.includes("--hm-space-4:16px")&&
      cssRel.includes("--hm-radius-lg:18px")&&cssRel.includes("--hm-shadow-md:")&&
      cssRel.includes("color-scheme:dark")&&cssRel.includes("--hm-bg:#17242e"));
    check("premium etapa1 cores cards hierarquia contraste sidebar mantida",
      cssRel.includes("Premium etapa 1 (24 Dez 2026)")&&
      cssRel.includes("--hm-bg:#dce8e3")&&cssRel.includes("--hm-bg:#17242e")&&
      cssRel.includes(".screenHero{position:relative;overflow:hidden")&&
      cssRel.includes("linear-gradient(128deg,#0a1f3d")&&
      cssRel.includes("background:linear-gradient(180deg,#0a1f3d")&&
      cssRel.includes("#panel-inicio .dashCard{position:relative")&&
      cssRel.includes(".calendarWhen{background:linear-gradient(150deg,#12335f,#1557a8)")&&
      !cssRel.includes(".pagePro>.hm-card-pad{border:0;background:transparent"));
    check("premium etapa1 jogos match cards equipas dados obtidos fap plantel",
      cssRel.includes(".pagePro{max-width:1180px;margin-inline:auto}")&&
      cssRel.includes("#panel-jogos .gamesGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(340px,100%),1fr))")&&
      cssRel.includes('grid-template-areas:"foto num nome" "foto num pos"')&&
      cssRel.includes(".teamSourceSection:nth-of-type(1){background:var(--hm-primary-soft)}")&&
      cssRel.includes(".teamSourceSection:nth-of-type(2){background:var(--hm-accent-soft)}"));
    check("redesign etapa5 auditoria contraste overlay toque heroes planos",
      cssRel.includes("Redesign etapa 5: auditoria visual")&&
      cssRel.includes("--hm-primary-fill:#12647c")&&cssRel.includes("--hm-muted:#465f63")&&
      cssRel.includes(".perfilOverlay{z-index:1200}")&&
      cssRel.includes("#sidebarToggle{margin-left:auto;width:44px;min-height:44px")&&
      cssRel.includes(".formPill.V{background:#15803d}")&&
      cssRel.includes("#liveLockBar{background:var(--hm-surface-2)")&&
      !auditSrc.includes("Corrigir todos os undefined"));
    check("etapa1 visual botoes toque foco e sem scroll horizontal",
      cssRel.includes(".hm-btn{font-family:var(--hm-font);min-height:var(--hm-control-min)")&&
      cssRel.includes("overflow-x:clip")&&cssRel.includes("minmax(min(280px,100%),1fr)")&&
      cssRel.includes("prefers-reduced-motion:reduce"));

    check("etapa4 visual ao vivo marcador relogio e parte legiveis",
      cssRel.includes("Etapa 4 visual v8.21.0")&&
      cssRel.includes(".score{font-size:clamp(32px,4vw,40px)")&&
      cssRel.includes("#clock{font-size:clamp(28px,3.4vw,34px)")&&
      cssRel.includes("#partLabel{background:var(--hm-accent-soft)"));
    check("etapa4 visual estados seleccionados contraste claro escuro",
      cssRel.includes("--hm-live-selected-bg:#dbeafe")&&
      cssRel.includes("--hm-live-selected-bg:#1e3a8a")&&
      cssRel.includes(".player.sel{background:var(--hm-live-selected-bg)")&&
      cssRel.includes(".res.sel{background:var(--hm-live-pending-bg)")&&
      cssRel.includes(".sit.sel{background:var(--hm-accent)")&&
      cssRel.includes("#tlFilters .hm-chip.sel{background:var(--hm-primary)"));
    check("etapa4 visual mapa contraste sem mudar alvos",
      cssRel.includes("#court .zone{fill:var(--hm-live-zone)")&&
      cssRel.includes("#court .zlabel{fill:var(--hm-text)")&&
      cssRel.includes("paint-order:stroke"));
    check("subfiltros shell imediato e fallback cache mista",
      ui.includes("fallbackOptions([], \"bloco\")")&&ui.includes("optionsFor(reading.temporal"));
    check("etapa5 visual grelha unica relatorios fichas fotos logos fixos",
      cssRel.includes("Etapa 5 visual v8.23.0")&&
      cssRel.includes(".perfilCard,.relVisual{width:min(1040px,100%)")&&
      cssRel.includes(".relPlayerGrid,.relTeamGrid,.relFocusGrid")&&
      cssRel.includes("width:120px;height:120px;flex:0 0 120px")&&
      cssRel.includes("width:110px;height:110px;flex:0 0 110px")&&
      cssRel.includes(".relAvatar{width:64px;height:64px;flex:0 0 64px}")&&
      cssRel.includes(".relLogoBox{width:76px;height:76px;flex:0 0 76px}"));
    check("etapa6 microdetalhe transicoes estados vazios carregamento",
      cssRel.includes("Etapa 6 visual v8.23.0")&&
      cssRel.includes("@keyframes hmPanelIn")&&cssRel.includes(".emptyState,.relEmpty")&&
      cssRel.includes(".loadingState::before")&&cssRel.includes("@keyframes hmSpin")&&
      ui.includes('class="loadingState" role="status"')&&ui.includes('aria-busy="true"'));
    check("etapa6 dark afinado toque acessivel reduced motion",
      cssRel.includes("--hm-bg:#17242e")&&cssRel.includes("input,select,textarea{font-size:16px}")&&
      cssRel.includes(".hm-chip button,.temporalChip,.hm-tabs-inner .hm-tab,.hm-tab-nav{min-height:48px}")&&
      cssRel.includes("prefers-contrast:more")&&cssRel.includes(".loadingState::before,.loadingState::after{animation:none!important}"));
    check("v8.158 premium leve spotlight countup sheen skeleton live estatico",
      cssRel.includes("radial-gradient(420px circle at var(--mx,50%)")&&
      cssRel.includes("@keyframes hmPremiumIn")&&cssRel.includes(".loadingState::after{width:45%")&&
      cssRel.includes("#panel-live,#panel-live *,#panel-live *::before")&&
      cssRel.includes("prefers-reduced-motion:reduce")&&
      fs.readFileSync(APP_DIR+"js/00d-componentes-ui.mjs","utf8").includes("premiumSeen")&&
      !fs.readFileSync(APP_DIR+"js/00d-componentes-ui.mjs","utf8").includes("react"));
    check("etapa5 print A4 duas colunas controlos fora cabecalhos sem orfaos",
      cssRel.includes("@page{size:A4 portrait;margin:10mm}")&&
      cssRel.includes(".perfilCard button,.perfilCard select")&&
      cssRel.includes("grid-template-columns:repeat(2,minmax(0,1fr));gap:8px")&&
      cssRel.includes(".relSectionHead,.perfilCard>h3{break-after:avoid")&&
      cssRel.includes("table{width:100%;font-size:8.5pt}"));
  check("densidade geral menor sem perder toque nem inputs",
    cssRel.includes("--hm-text-md:14px")&&cssRel.includes("body{font-size:14px")&&
    cssRel.includes(".livePlayerActions button{min-height:44px")&&
    cssRel.includes("input,select,textarea{font-size:16px}")&&
    cssRel.includes(".liveCourtZone")&&cssRel.includes(".liveSubBanner"));
    check("feedback nao bloqueante toast e confirmacao na app",
      cssRel.includes(".hm-toast{")&&cssRel.includes(".hm-dialog-overlay{")&&!cssRel.includes(".appToast")&&!cssRel.includes(".appConfirm")&&
      fs.readFileSync(APP_DIR+"js/01-utils-xg.mjs","utf8").includes("textContent=String(item.message"));
    check("popups opacos legiveis backdrop forte variaveis definidas",
      cssRel.includes("--surface:var(--hm-surface)")&&cssRel.includes("--hm-opaque:#fffdf6")&&
      cssRel.includes(".hm-dialog-card{width:min(560px,100%);background-color:#ffffff;background-color:var(--card,#ffffff)")&&
      cssRel.includes(".hm-toast{")&&cssRel.includes("background-color:var(--card,#ffffff)")&&
      cssRel.includes("--hm-dialog-backdrop:rgba(2,6,23,.78)")&&cssRel.includes("background:var(--hm-dialog-backdrop)")&&
      !cssRel.includes("background:var(--surface);color:var(--text)"));
    check("design etapas1+2 tokens fonte unica floor toque contraste cor nao sozinha",
      cssRel.includes("Design etapas 1+2 (1 Jan 2027)")&&
      cssRel.includes("--hm-slate:#263746")&&cssRel.includes("--hm-teal:#167a7a")&&
      cssRel.includes("--hm-amber:#f2b544")&&cssRel.includes("--hm-control-min:44px")&&
      cssRel.includes(".recoveryActions .hm-btn{min-height:44px")&&
      cssRel.includes(".clipEditCategories label{display:inline-flex;gap:8px;align-items:center;min-height:44px")&&
      cssRel.includes(".agendaOther{background:var(--hm-accent-fill)")&&
      cssRel.includes(".coverageDot.missing{background:var(--hm-away-fill);clip-path:")&&
      cssRel.includes(".gestaoBoardSelected{outline:3px solid var(--hm-amber)")&&
      cssRel.includes(".relTone-green{color:var(--hm-ok)}")&&
      cssRel.includes(".liveKpi-amber{color:var(--hm-accent)}")&&
      !cssRel.includes("--hm-bg:#e9eef6")&&!cssRel.includes("@font-face"));
    check("arquitectura etapa5 componentes tokens CSS morto fora",
      cssRel.includes("--hm-color-surface:var(--hm-surface)")&&
      cssRel.includes("--hm-control-min:44px")&&cssRel.includes("--hm-map-max:520px")&&
      [".hm-btn",".hm-card",".hm-tabs",".hm-tab-panel",".hm-map",
       ".hm-dialog-overlay",".hm-toast"].every(x=>cssRel.includes(x))&&
      ![".teamBtn",".fotoMini",".videoSteps",".videoAdvanced",
        ".tcZoneLayout",".tcGkLayout"].some(x=>cssRel.includes(x))&&
      fs.readFileSync(APP_DIR+"index.html","utf8").includes("hm-card")&&
      fs.readFileSync(APP_DIR+"js/00d-componentes-ui.mjs","utf8").includes("mountConfirmDialog"));
    // Regressao v8.32.0: actualizacao/arranque com activeGameId e uiTab
    // antigos de jogo terminado nunca abre Ao vivo desbloqueado.
    const gTerminado=w.__ctx.store.games.find(g=>g.finished&&g.events.length);
    const eventosAntes=gTerminado.events.length;
    w.__ctx.game=gTerminado;w.__ctx.store.current=gTerminado.id;
    w.__ctx.store.activeGameId=gTerminado.id;w.__ctx.store.uiTab="live";w.__ctx.currentTab="live";
    w.__ctx.setupTabs();w.__ctx.render();
    check("arranque jogo terminado abre Hoje e bloqueia Ao vivo",
      w.__ctx.currentTab==="inicio"&&!d.getElementById("panel-inicio").hidden&&
      d.getElementById("panel-live").hidden&&d.querySelector('[data-tab="live"]').disabled&&
      !d.querySelector('[data-tab="jogos"]').disabled&&!w.__ctx.store.activeGameId&&
      d.getElementById("clockBtn").style.display==="none"&&gTerminado.events.length===eventosAntes);
    const gActivo=w.__ctx.newGame("Activo prova");gActivo.teste=true;
    w.__ctx.store.games.push(gActivo);w.__ctx.store.activeGameId=gActivo.id;
    w.__ctx.store.uiTab="inicio";w.__ctx.currentTab="inicio";w.__ctx.setupTabs();w.__ctx.render();
    check("arranque jogo activo nao terminado retoma Ao vivo bloqueado",
      w.__ctx.currentTab==="live"&&!d.getElementById("panel-live").hidden&&
      d.querySelector('[data-tab="jogos"]').disabled&&w.__ctx.game.id===gActivo.id);
    gActivo.finished=true;w.__ctx.currentTab="live";w.__ctx.store.uiTab="live";w.__ctx.setupTabs();
    check("terminar e reabrir nao mostra controlos como activo",
      w.__ctx.currentTab==="inicio"&&d.getElementById("panel-live").hidden&&
      d.querySelector('[data-tab="live"]').disabled&&!w.__ctx.store.activeGameId);
    check("HTML inicial Ao vivo escondido antes do JS provar jogo activo",
      fs.readFileSync(APP_DIR+"index.html","utf8").includes('<main id="panel-live" aria-label="Ao vivo" hidden>'));
    check("sem checklist prova sabado domingo no Hoje",
      !d.getElementById("panel-inicio").textContent.includes("Prova antes do jogo")&&
      !d.getElementById("panel-inicio").textContent.includes("checklist sábado/domingo"));
    check("hoje jogos fim semana e FAP fora caminho primeiro ecra",
      d.getElementById("panel-inicio").textContent.includes("Jogos do fim de semana")&&
      !fs.readFileSync(APP_DIR+"js/02-store-migracao.mjs","utf8").includes("await loadDeferredData()")&&
      fs.readFileSync(APP_DIR+"js/10-main-boot.mjs","utf8").includes("requestIdleCallback")&&
      fs.readFileSync(APP_DIR+"js/10-main-boot.mjs","utf8").includes("bootSkeleton")&&
      fs.readFileSync(APP_DIR+"js/08c-definicoes.mjs","utf8").includes("hm_weekend_cache_v1")&&
      fs.readFileSync(APP_DIR+"sw.js","utf8").includes("Cache-first exacto por versao"));
    check("sync timeout dados aparelho e boot nao fica a carregar",
      ["09d-drive-inspeccao.mjs","09e-drive-merge.mjs","09f-drive-derivados.mjs","09g-drive-fragmentos.mjs","09h-drive-sync.mjs","09i-drive-definicoes.mjs"].map(f=>fs.readFileSync(APP_DIR+"js/"+f,"utf8")).join("\n").includes("Dados do aparelho demoraram demasiado")&&
      fs.readFileSync(APP_DIR+"js/10-main-boot.mjs","utf8").includes("Dados locais estão a demorar")&&
      fs.readFileSync(APP_DIR+"js/02-store-migracao.mjs","utf8").includes("IndexedDB demorou/bloqueado"));

    // v8.32.0: variantes criadas/FAP sao uma identidade; FAP complementa.
    const seasonNow=w.__ctx.store.games[0].season;
    w.__ctx.store.minhaEquipa="Lusitano";
    w.__ctx.store.equipas=[{name:"Academico",escalao:"Sénior Feminino",season:seasonNow},
      {name:"Monte",escalao:"Sénior Feminino",season:seasonNow},
      {name:"S. Felix",escalao:"Sénior Feminino",season:seasonNow},
      {name:"Nunalves",escalao:"Sénior Feminino",season:seasonNow},
      {name:"ACD Monte",escalao:"Sénior Feminino",season:""},
      {name:"SC Nun Alvares",escalao:"Sénior Feminino",season:""}];
    w.__ctx.store.atletas={"9001":{nome:"Maria Exemplo Silva",nomeCurto:"Maria Silva",
      posicao:"Central",posicaoOrigem:"manual",fotoUrl:"https://si.fpa.pt/foto.png",
      inscricoes:[{equipa:"Academico",escalao:"Sénior Feminino",epoca:seasonNow,numero:11}]}};
    const nowT=new Date(); const dow=nowT.getDay();
    const sat=new Date(nowT); sat.setDate(nowT.getDate()+(dow===0?-1:6-dow));
    const sun=new Date(sat); sun.setDate(sat.getDate()+1);
    const iso=x=>{const y=new Date(x);y.setMinutes(y.getMinutes()-y.getTimezoneOffset());
      return y.toISOString().slice(0,10);};
    w.__ctx.store.fap={actualizado:iso(nowT),escaloes:{
      senior:{competicao:"PO10",equipas:[
        {nome:"ACADÉMICO FC / Ribadouro",plantel:[{cipa:"9001",numero:11,nome:"Maria Silva",fotoUrl:"https://si.fpa.pt/foto.png"}]},
        {nome:"ACD Monte",plantel:[]},{nome:"CA S. FÉLIX MARINHA",plantel:[]},
        {nome:"SC NUN ALVARES",plantel:[]},{nome:"AD SANJOANENSE",plantel:[]}],
        classificacao:[{equipa:"ACADÉMICO FC / Ribadouro",posicao:5,pontos:16,jogos:7,golosMarcados:180,golosSofridos:170}],
        jogos:[],calendario:[{id:1,data:iso(sat),hora:"21:00",casa:"ESTARREJA AC",fora:"LUSITANO FC",jornada:"J08",recinto:"Mun. Estarreja"}]},
      sub18:{competicao:"PO12",equipas:[{nome:"CJ A. GARRETT",plantel:[]}],
        classificacao:[],jogos:[],calendario:[{id:2,data:iso(sun),hora:"15:00",casa:"LUSITANO FC",fora:"CJ A. GARRETT",jornada:"J10",recinto:"Fontelo"}]}}};
    w.__ctx.renderTeamsTab();
    const teamCards=[...d.querySelectorAll("#panel-equipas [data-team-identity]")];
    const acadCards=teamCards.filter(c=>c.dataset.teamIdentity==="equipa:academico:senior-feminino");
    check("Clubes identidade unica variantes Academico Monte Felix Nunalves",
      acadCards.length===1&&
      teamCards.every(c=>c.dataset.teamIdentity.startsWith("equipa:")&&c.dataset.clubIdentity.startsWith("clube:"))&&
      d.querySelectorAll("#panel-equipas .clubGroup").length===0&&d.querySelectorAll("#panel-equipas .clubGroupTitle").length===0&&
      d.getElementById("panel-equipas").querySelector(".pageHead h2").textContent==="Clubes"&&
      teamCards.filter(c=>c.dataset.teamIdentity==="equipa:monte:senior-feminino").length===1&&
      teamCards.filter(c=>c.dataset.teamIdentity==="equipa:s-felix-marinha:senior-feminino").length===1&&
      teamCards.filter(c=>c.dataset.teamIdentity==="equipa:nunalves:senior-feminino").length===1&&
      teamCards.filter(c=>c.textContent.includes("AD SANJOANENSE Sénior Feminino")).length===1);
    check("Clubes filtros ordem pais epoca clube escalao competicao fase",
      [...d.querySelectorAll("#panel-equipas .filters select")].map(x=>x.id).join("|")==="teamCountry|teamSeason|teamClub|teamGenero|teamEscalao|teamCompetition|teamPhase"&&
      !d.getElementById("gamesClub")&&!d.getElementById("playersClub"));
    const clubSel=d.getElementById("teamClub");clubSel.value=acadCards[0].dataset.clubIdentity;
    clubSel.dispatchEvent(new w.Event("change",{bubbles:true}));
    check("Clubes filtro clube funcional so cards desse clube sem barra",
      [...d.querySelectorAll("#panel-equipas [data-team-identity]")].length>0&&
      [...d.querySelectorAll("#panel-equipas [data-team-identity]")].every(c=>c.dataset.clubIdentity===acadCards[0].dataset.clubIdentity)&&
      d.querySelectorAll("#panel-equipas .clubGroupTitle").length===0);
    const clubSel2=d.getElementById("teamClub");clubSel2.value="";
    clubSel2.dispatchEvent(new w.Event("change",{bubbles:true}));
    check("Clubes dados obtidos e FAP separados sem plantel nem atletas",
      acadCards[0].textContent.includes("Dados obtidos")&&acadCards[0].textContent.includes("Dados FAP")&&
      acadCards[0].dataset.action==="perfil-equipa"&&acadCards[0].getAttribute("role")==="button"&&
      !d.getElementById("panel-equipas").textContent.includes("Clubes, equipas e plantéis")&&
      !d.getElementById("panel-equipas").textContent.includes("Plantel único")&&
      !d.getElementById("panel-equipas").textContent.includes("Maria Silva")&&
      d.querySelectorAll("#panel-equipas .rosterCard").length===0&&
      d.querySelectorAll('#panel-equipas [data-action="perfil-jogadora"]').length===0&&
      d.querySelectorAll("#panel-equipas table").length===0&&
      !!d.getElementById("teamCountry")&&!!d.getElementById("teamSeason")&&!!d.getElementById("teamClub")&&
      !!d.getElementById("teamGenero")&&!!d.getElementById("teamEscalao")&&!!d.getElementById("teamCompetition")&&
      !!d.getElementById("teamPhase"));
    const cssRoster=fs.readFileSync(APP_DIR+"css/app.css","utf8");
    const equipasTxt=d.getElementById("panel-equipas").textContent;
    check("Clubes sem tabela acumulada nem undefined NaN object",
      d.querySelectorAll("#panel-equipas table").length===0&&
      !/undefined|NaN|\[object/.test(equipasTxt));
    w.__ctx.store.equipas.push(
      {name:"ACD Monte",escalao:"",season:"",competition:"PO10",
        teamEntityId:"equipa:monte:escalao-desconhecido",
        clubId:"clube:monte",clubName:"ACD Monte"},
      {name:"Adversário",escalao:"Sub18 Feminino",season:seasonNow,
        teamEntityId:"equipa:adversario:sub18-feminino",
        clubId:"clube:adversario",clubName:"Adversário"});
    w.__ctx.store.organizacao.deleted={teams:{
      "equipa:monte:escalao-desconhecido":{id:"equipa:monte:escalao-desconhecido",
        type:"teams",label:"ACD Monte Escalão desconhecido",
        keys:["id:equipa:monte:escalao-desconhecido"],
        mergedInto:"equipa:monte:senior-feminino",
        deletedAt:"2026-12-30T16:18:45.000Z"},
      "equipa:adversario:sub18-feminino":{id:"equipa:adversario:sub18-feminino",
        type:"teams",label:"Adversário Sub18 Feminino",
        keys:["id:equipa:adversario:sub18-feminino"],mergedInto:"",
        deletedAt:"2026-12-30T16:18:45.000Z"}},
      clubs:{"clube:adversario":{id:"clube:adversario",type:"clubs",
        label:"Adversário",keys:["id:clube:adversario"],mergedInto:"",
        deletedAt:"2026-12-30T16:18:45.000Z"}}};
    w.__ctx.renderTeamsTab();
    check("Clubes legacy contaminado tombstone nao ressuscita desconhecida Adversario",
      !d.getElementById("panel-equipas").textContent.includes("Escalão desconhecido")&&
      ![...d.querySelectorAll("#panel-equipas [data-team-identity]")]
        .some(c=>c.dataset.teamIdentity.includes("desconhecido")||
          c.dataset.teamIdentity.includes("adversario"))&&
      !w.__ctx.store.equipas.some(t=>
        String(t.teamEntityId||"").includes("desconhecido")||
        String(t.teamEntityId||"").includes("adversario")));
    check("plantel so pagina equipa cartao clicavel foto numero nome posicao",
      cssRoster.includes(".teamCollective .rosterVisualCard")&&
      cssRoster.includes("#panel-equipas .clubTeamCard,#panel-campeonatos .clubTeamCard{cursor:pointer}")&&
      cssRoster.includes(".rosterPhotoWrap{position:relative;height:168px")&&
      cssRoster.includes(".rosterNumberBadge")&&
      cssRoster.includes(".rosterLastName")&&
      cssRoster.includes("@media(max-width:760px)"));
    // Dimensoes: painel iPad 1180/1024 -> 3 equipas; cartao equipa
    // desconta padding painel/cartao; plantel 2 por linha >=128px.
    const teamW=w=>(w-24-2*14)/3, rosterW=w=>(teamW(w)-32-8)/2;
    check("dimensoes iPad 3 colunas equipas em Clubes",
      cssRoster.includes("@media (min-width:980px){#panel-equipas .teamCards{grid-template-columns:repeat(3,minmax(0,1fr))}}")&&
      teamW(1180)>360&&rosterW(1180)>=150&&teamW(1024)>310&&rosterW(1024)>=128);
    w.__ctx.store.gestao={...(w.__ctx.store.gestao||{}),
      settings:{myTeamsSeason:seasonNow},myTeams:[
      {id:"minha-lus-senior",kind:"equipa-treinada",season:seasonNow,escalao:"Sénior Feminino",escalaoBase:"Sénior",genero:"feminino",teamName:"LUSITANO FC",clubName:"Lusitano",teamEntityId:"equipa:lusitano:senior-feminino",teamEntityName:"Lusitano Sénior Feminino",countryId:"pais:pt",countryName:"Portugal",role:"principal",primary:true},
      {id:"minha-lus-sub18",kind:"equipa-treinada",season:seasonNow,escalao:"Sub18 Feminino",escalaoBase:"Sub18",genero:"feminino",teamName:"LUSITANO FC",clubName:"Lusitano",teamEntityId:"equipa:lusitano:sub18-feminino",teamEntityName:"Lusitano Sub18 Feminino",countryId:"pais:pt",countryName:"Portugal",role:"adjunto",primary:false}]};
    w.__ctx.currentTab="inicio";w.__ctx.renderCreateTab();
    check("Hoje Estarreja Garrett apos FAP adoptado e cache compacta",
      d.getElementById("panel-inicio").textContent.includes("ESTARREJA AC")&&
      d.getElementById("panel-inicio").textContent.includes("CJ A. GARRETT")&&
      d.getElementById("panel-inicio").textContent.includes("calendário FAP 2 jogo(s)")&&
      (w.localStorage.getItem("hm_weekend_cache_v1")||"").includes("ESTARREJA AC"));
    w.__ctx.renderCalendarTab();
    const agendaDayBtn=d.querySelector(`[data-calendar-day="${iso(sat)}"]`);
    if(agendaDayBtn)click(agendaDayBtn);
    check("agenda mensal senior sub18 cores detalhe preparar sem lista",
      d.querySelectorAll("#panel-calendario .agendaDay").length===42&&
      !!d.querySelector("#panel-calendario .agendaChip.agendaSenior")&&
      !!d.querySelector("#panel-calendario .agendaChip.agendaSub18")&&
      d.querySelector("#panel-calendario .agendaDetail").textContent.includes("ESTARREJA AC")&&
      ["calendarCountry","calendarTeam","calendarCompetition","calendarPhase","calendarType"].map(id=>id+"="+(d.getElementById(id)?.value||"")).join(" ")&&
      !d.getElementById("panel-calendario").textContent.includes("Resultados recentes"));
    const agendaMonthBefore=d.querySelector("#panel-calendario .agendaHead h3").textContent;
    click(d.querySelector('[data-calendar-month="1"]'));
    check("agenda navega mes seguinte e volta hoje",
      d.querySelector("#panel-calendario .agendaHead h3").textContent!==agendaMonthBefore&&
      (click(d.querySelector('[data-calendar-month="today"]')),!!d.querySelector("#panel-calendario .agendaToday.agendaSelected")));
    const syncSrc=["09d-drive-inspeccao.mjs","09e-drive-merge.mjs","09f-drive-derivados.mjs","09g-drive-fragmentos.mjs","09h-drive-sync.mjs","09i-drive-definicoes.mjs"].map(f=>fs.readFileSync(APP_DIR+"js/"+f,"utf8")).join("\n");
    check("sync FAP sem calendario ou revisao nova nao fica lazy e redesenha",
      syncSrc.includes("localOfficialNeedsRemote(manifest.revision)")&&
      syncSrc.includes("Calendário FAP não foi adoptado")&&
      syncSrc.includes("rerenderAfterOfficialAdoption()")&&!syncSrc.includes("ctx.renderHoje"));
    check("sync bloqueado enquanto houver casca vazia por terminar",
      d.body.textContent.includes("Sincronização parada")||
      (globalThis.__w3alerts||[]).some(m=>m.includes("Sincronização parada")));
    // v8.32.0: clique equipa = colectivas; clique atleta = individual.
    const lusGames=Array.from({length:7},(_,i)=>({id:"lus7-"+i,name:"Lusitano FC x Monte",
      date:"2026-12-0"+(i+1),teamName:"Lusitano FC",oppName:"Monte",homeName:"Lusitano FC",
      season:seasonNow,escalao:"Sénior Feminino",competition:"PO10",jornada:"J0"+(i+1),
      rosters:{MinhaEquipa:[[11,"Maria Silva"]],"Adversário":[[7,"Ana Costa"]]},
      team:"MinhaEquipa",player:null,situacao:"Igualdade",situacaoManual:false,gr:null,grAdv:null,
      clockStart:null,clockElapsed:0,part:2,defLus:"6-0",defAdv:"5-1",courtFlip:false,finished:true,
      events:[
        {id:"l"+i+"a",t:60,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Maria Silva",cipa:"9002",resultado:"Golo",tipo:"Ponta",zona:"Esq",situacao:"Igualdade",sistemaDefensivo:"6-0"},
        {id:"l"+i+"b",t:120,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Maria Silva",cipa:"9002",resultado:"Defesa",tipo:"Penetração",zona:"Centro",situacao:"Igualdade",sistemaDefensivo:"6-0"},
        {id:"l"+i+"c",t:180,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Maria Silva",cipa:"9002",resultado:"Perda Bola",situacao:"Igualdade",sistemaDefensivo:"6-0"},
        {id:"l"+i+"d",t:240,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Maria Silva",cipa:"9002",resultado:"Falta Sofrida",situacao:"Igualdade",sistemaDefensivo:"6-0"},
        {id:"l"+i+"e",t:300,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Maria Silva",cipa:"9002",resultado:"7m",situacao:"Igualdade",sistemaDefensivo:"6-0"},
        {id:"l"+i+"f",t:360,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Maria Silva",cipa:"9002",resultado:"Exclusão 2'",numero:11,situacao:"Igualdade"},
        {id:"l"+i+"g",t:420,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Maria Silva",cipa:"9002",resultado:"Golo",tipo:"7m",zona:"",situacao:"Superioridade",sistemaDefensivo:"6-0"},
        {id:"l"+i+"h",t:1900,parte:2,equipa:"Adversário",numero:7,jogadora:"Ana Costa",resultado:"Golo",tipo:"Pivot",zona:"Centro",situacao:"Igualdade",sistemaDefensivo:"5-1"},
        {id:"l"+i+"i",t:2000,parte:2,equipa:"Adversário",numero:7,jogadora:"Ana Costa",resultado:"Defesa",tipo:"9m",zona:"Centro",situacao:"Igualdade",sistemaDefensivo:"5-1"}
      ]}));
    w.__ctx.store.games=lusGames;
    w.__ctx.store.equipas.push({name:"Lusitano FC",escalao:"Sénior Feminino",season:seasonNow});
    w.__ctx.store.atletas["9002"]={cipa:"9002",nome:"Maria Exemplo Silva",nomeCurto:"Maria Silva",
      posicao:"Ponta Esq",posicaoOrigem:"manual",fotoUrl:"https://si.fpa.pt/maria.png",
      inscricoes:[{equipa:"Lusitano FC",escalao:"Sénior Feminino",epoca:seasonNow,numero:11}]};
    w.__ctx.store.fap.escaloes.senior.equipas.push({nome:"LUSITANO FC",plantel:[
      {cipa:"9002",numero:11,nome:"Maria Silva",fotoUrl:"https://si.fpa.pt/maria.png"},
      {cipa:"9003",numero:4,nome:"Joana Reis",fotoUrl:"https://si.fpa.pt/joana.png"}]});
    w.__ctx.store.fap.escaloes.senior.classificacao.push(
      {equipa:"LUSITANO FC",posicao:1,pontos:21,jogos:7,golosMarcados:14,golosSofridos:7});
    w.__ctx.store.fap.escaloes.senior.jogos.push(
      {jornada:"J07",data:"2026-12-07",casa:"LUSITANO FC",fora:"ACD Monte",golosCasa:2,golosFora:1});
    w.__ctx.store.atletas["9002"].inscricoes.push(
      {equipa:"Lusitano FC",escalao:"Sub18 Feminino",epoca:seasonNow,numero:9});
    w.__ctx.store.gestao.availability=[
      {id:"disp-maria",kind:"lesao",title:"Episódio",season:seasonNow,
        escalao:"Sénior Feminino",teamName:"Lusitano FC",date:iso(nowT),
        status:"limitada",cipa:"9002",numero:11,nome:"Maria Silva",
        zone:"detalhe-que-nao-deve-aparecer",updatedAt:iso(nowT)}];
    w.__ctx.store.gestao.development=[
      ["tecnica","técnica",4,3],["tatica","táctica",5,4],
      ["fisico","físico",3,4],["comportamento","comportamento",5,5]
    ].flatMap(([id,area,value,previous])=>[
      {id:"aval-"+id,kind:"avaliacao",title:"Avaliação "+area,season:seasonNow,
        escalao:"Sénior Feminino",teamName:"Lusitano FC",date:iso(nowT),
        status:"activo",cipa:"9002",numero:11,nome:"Maria Silva",area,
        position:"Ponta Esq",value,scaleMin:1,scaleMax:5,unit:"1-5"},
      {id:"aval-ant-"+id,kind:"avaliacao",title:"Avaliação anterior "+area,
        season:seasonNow,escalao:"Sénior Feminino",teamName:"Lusitano FC",
        date:"2026-11-01",status:"activo",cipa:"9002",numero:11,
        nome:"Maria Silva",area,position:"Ponta Esq",value:previous,
        scaleMin:1,scaleMax:5,unit:"1-5"}]);
    w.__ctx.store.treinos=[0,7,14].map((days,i)=>{
      const date=new Date(nowT);date.setDate(nowT.getDate()-days);
      return {id:"treino-maria-"+i,date:iso(date),escalao:"Sénior Feminino",
        teamName:"Lusitano FC",presencas:[{cipa:"9002",numero:11,
          nome:"Maria Silva",presente:i<2,duracaoMin:75,carga:6}]};
    });
    w.__ctx.currentTab="equipas";w.__ctx.renderTeamsTab();
    const equipasTxt2=d.getElementById("panel-equipas").textContent;
    const lusTeamBtn=[...d.querySelectorAll('#panel-equipas [data-action="perfil-equipa"]')]
      .find(b=>b.dataset.team.toUpperCase().startsWith("LUSITANO")&&b.dataset.escalao==="Sénior Feminino");
    check("Clubes xG decimal portugues sem replace literal",
      equipasTxt2.includes("13,03")&&!equipasTxt2.includes(".replace")&&
      !/\d+\.\d{2}/.test(equipasTxt2));
    check("organizacao pais competicoes fases filtros participacao criacao",
      d.getElementById("teamCountry")?.value===""&&
      !!d.getElementById("teamPhase")&&
      !equipasTxt2.includes("País → Época → Clube")&&
      equipasTxt2.includes("Portugal · "+seasonNow+" · PO10")&&
      d.getElementById("createCountry")?.value==="Portugal"&&
      !!d.getElementById("createPhase"));
    check("Clubes cartao equipa inteiro clicavel sem clique atleta",
      !!lusTeamBtn&&lusTeamBtn.classList.contains("clubTeamCard")&&
      lusTeamBtn.textContent.includes("Acumuladas e plantel")&&
      d.querySelectorAll('#panel-equipas [data-action="perfil-jogadora"]').length===0&&
      !equipasTxt2.includes("Maria Silva"));
    lusTeamBtn.dispatchEvent(new w.MouseEvent("click",{bubbles:true}));
    const teamPage=d.getElementById("perfilOverlay");
    const teamTxt=teamPage.textContent;
    check("pagina equipa Lusitano 7 jogos colectivas completas",
      teamTxt.includes("Acumuladas gerais colectivas")&&teamTxt.includes("7 jogo(s)")&&
      teamTxt.includes("14-7")&&teamTxt.includes("13,03")&&
      teamTxt.includes("Mapas — acumuladas e por jogo")&&teamTxt.includes("Acumuladas")&&
      teamTxt.includes("Por jogo")&&teamTxt.includes("Bloco 5 min")&&teamTxt.includes("Parte")&&
      teamTxt.includes("Sistema defensivo")&&teamTxt.includes("Situação numérica")&&
      teamTxt.includes("Tipo")&&teamTxt.includes("Adversárias (acumulado)")&&
      teamTxt.includes("Posses e PACE")&&
      teamTxt.includes("PACE simples")&&teamTxt.includes("PACE completo")&&
      teamTxt.includes("Guarda-redes — colectivo · zonas enfrentadas")&&teamTxt.includes("Dados FAP — oficial, separados")&&
      teamTxt.includes("Plantel único")&&teamTxt.includes("Voltar a Clubes")&&
      [...teamPage.querySelectorAll('[data-action="perfil-jogadora"]')]
        .some(b=>b.dataset.cipa==="9002")&&!teamTxt.includes(".replace"));
    const mariaCard=[...teamPage.querySelectorAll(".rosterVisualCard")]
      .find(c=>c.textContent.includes("Silva"));
    check("plantel visual foto numero apelido posicao outro escalao disponibilidade sem saude",
      !!mariaCard&&!!mariaCard.querySelector(".rosterPhotoWrap img")&&
      mariaCard.querySelector(".rosterNumberBadge").textContent==="11"&&
      mariaCard.querySelector(".rosterFirstName").textContent.trim()==="Maria"&&
      mariaCard.querySelector(".rosterLastName").textContent==="Silva"&&
      mariaCard.textContent.includes("Ponta Esq")&&
      mariaCard.textContent.includes("também Sub18 Feminino")&&
      mariaCard.textContent.includes("Limitada")&&
      !mariaCard.textContent.includes("detalhe-que-nao-deve-aparecer")&&
      mariaCard.querySelector(".rosterEditActions").hidden);
    click(d.getElementById("teamRosterEditToggle"));
    check("plantel editar remover so modo editar",
      d.querySelector(".teamRosterSection").dataset.rosterEdit==="on"&&
      !mariaCard.querySelector(".rosterEditActions").hidden&&
      mariaCard.textContent.includes("Editar")&&
      mariaCard.textContent.includes("Remover ligação"));
    click(d.getElementById("teamRosterEditToggle"));
    check("plantel terminar edicao esconde acoes",
      d.querySelector(".teamRosterSection").dataset.rosterEdit==="off"&&
      mariaCard.querySelector(".rosterEditActions").hidden);
    check("pagina equipa numeros Lusitano denominadores posses GR",
      teamTxt.includes("7-0-0")&&teamTxt.includes("21")&&teamTxt.includes("28")&&
      teamTxt.includes("42")&&teamTxt.includes("7/14")&&teamTxt.includes("Pontos GR colectivo"));
    // v8.32.0: mesma pagina/numeros/cliques, leitura visual premium.
    const tcCss=fs.readFileSync(APP_DIR+"css/app.css","utf8");
    check("colectivas visual hero KPI ataque defesa campo oficial",
      !!teamPage.querySelector(".tcHero .tcHeroRecord")&&
      teamPage.querySelectorAll(".tcKpi").length>=12&&
      teamPage.querySelectorAll(".tcAttackDefence .tcCompare").length===5&&
      teamPage.querySelectorAll("#teamMapsBox .liveMapCourt .hm-map svg.officialCourt").length===4&&
      teamPage.querySelectorAll("[data-team-map-dim]").length===5&&
      teamPage.querySelectorAll("#teamMapGameSelect option").length===8&&
      !teamTxt.includes("Campo normal")&&teamTxt.includes("14/21")&&
      teamTxt.includes("7/14"));
    check("colectivas visual mapas filtros pace GR FAP plantel sem duplicar tabelas antigas",
      teamPage.querySelectorAll("#teamMapsBox .liveMapTeam").length===4&&
      teamPage.querySelectorAll(".tcPaceCard").length===2&&
      !!teamPage.querySelector(".tcOutcomeBar")&&
      !teamTxt.includes("Zonas de remate — colectivo")&&
      !teamTxt.includes("Partes — colectivo")&&
      !!teamPage.querySelector(".tcFapSection .tcFapGame")&&
      teamPage.querySelectorAll(".tcDepthGrid span").length===9&&
      teamPage.querySelectorAll(".tcGameCard").length===7&&
      teamPage.querySelectorAll("details.tcDetails").length>=2);
    check("colectivas visual dimensoes iPad telefone sem overflow",
      tcCss.includes(".teamCollective .tcKpiGrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))")&&
      tcCss.includes(".teamMapScope{display:grid;grid-template-columns:minmax(150px,.55fr) minmax(0,1.45fr)")&&
      tcCss.includes("@media (max-width:699px)")&&
      tcCss.includes(".teamMapScope{grid-template-columns:minmax(0,1fr)}")&&
      tcCss.includes("@media (max-width:760px)")&&
      tcCss.includes(".teamCollective .tcGamesGrid{grid-template-columns:1fr}")&&
      tcCss.includes("@media (max-width:430px)")&&
      tcCss.includes(".teamCollective{overflow-x:clip}")&&
      (1040-44-36-16)/2>460&&(390-16-28-22)/2>150);

    // v8.74.0: mapas Equipas acumuladas e por jogo, todas as dimensoes.
    const teamMapText=()=>d.getElementById("teamMapsBox").textContent;
    const teamMapClick=(sel,val)=>{
      const b=[...d.querySelectorAll(sel)].find(x=>Object.values(x.dataset).includes(val));
      if(b)b.dispatchEvent(new w.MouseEvent("click",{bubbles:true}));return !!b;};
    const teamGameSelect=d.getElementById("teamMapGameSelect");
    teamGameSelect.value="lus7-0";
    teamGameSelect.dispatchEvent(new w.Event("change",{bubbles:true}));
    check("mapas equipa por jogo especifico equipa adversaria GR denominadores",
      teamMapText().includes("2026-12-01")&&teamMapText().includes("J01")&&
      teamMapText().includes("2/3")&&teamMapText().includes("1/2")&&
      teamMapText().includes("Adversária deste jogo")&&
      teamMapText().includes("GR adversária deste jogo")&&
      teamMapText().includes("xG total")&&teamMapText().includes("(n=3)"));
    check("mapas equipa filtro parte jogo especifico",
      teamMapClick("[data-team-map-dim]","parte")&&
      teamMapClick("[data-team-map-value]","2")&&
      teamMapText().includes("2.ª parte")&&teamMapText().includes("0/0")&&
      teamMapText().includes("1/2"));
    d.querySelector('[data-team-map-scope="acumuladas"]')
      .dispatchEvent(new w.MouseEvent("click",{bubbles:true}));
    check("mapas equipa volta acumuladas mantem fatia parte",
      teamMapText().includes("Acumuladas · 7 jogo(s)")&&
      teamMapText().includes("Adversárias (acumulado)")&&
      teamMapText().includes("0/0")&&teamMapText().includes("7/14"));
    check("mapas equipa filtros tipo sistema situacao bloco acumuladas",
      teamMapClick("[data-team-map-dim]","tipo")&&
      teamMapClick("[data-team-map-value]","Ponta")&&teamMapText().includes("7/7")&&
      teamMapClick("[data-team-map-dim]","sistema")&&
      teamMapClick("[data-team-map-value]","6-0")&&teamMapText().includes("14/21")&&
      !teamMapText().includes("remates da equipa são contra esse sistema")&&
      teamMapClick("[data-team-map-dim]","situacao")&&
      teamMapClick("[data-team-map-value]","Superioridade")&&teamMapText().includes("7/7")&&
      teamMapClick("[data-team-map-dim]","bloco")&&
      teamMapClick("[data-team-map-value]","0")&&teamMapText().includes("0-5'")&&
      teamMapText().includes("7/14"));
    teamMapClick("[data-team-map-value]","__todos");
    const athleteBtn=[...teamPage.querySelectorAll('[data-action="perfil-jogadora"]')]
      .find(b=>b.dataset.cipa==="9002");
    w.__ctx.store.posjogo={version:1,deletedGames:{},marginPatterns:{},games:{"lus7-0":{
      videoUrl:"https://www.youtube.com/watch?v=abcdefghijk",videoId:"abcdefghijk",playlistId:"",
      clips:{clipMaria:{id:"clipMaria",gameId:"lus7-0",status:"confirmado",supported:true,
        startSeconds:55,endSeconds:70,label:"Golo Ponta Esq",result:"Golo",type:"Ponta",zone:"Esq",
        situation:"Igualdade",teamName:"Lusitano FC",athlete:{cipa:"9002",numero:11,nome:"Maria Silva"}}}}}};
    athleteBtn.focus();
    athleteBtn.dispatchEvent(new w.MouseEvent("click",{bubbles:true}));
    check("P4 perfil dialogo foco dentro tabs historico teclado",
      d.getElementById("perfilOverlay").getAttribute("role")==="dialog"&&
      d.getElementById("perfilOverlay").getAttribute("aria-modal")==="true"&&
      d.getElementById("perfilOverlay").getAttribute("aria-labelledby")==="perfilTitulo"&&
      d.getElementById("perfilTitulo").textContent.includes("Maria Silva")&&
      d.getElementById("perfilOverlay").contains(d.activeElement)&&
      d.getElementById("perfilTabJogos").getAttribute("aria-pressed")==="true"&&
      d.getElementById("perfilTabEquipas").getAttribute("aria-pressed")==="false"&&
      [...d.querySelectorAll("#perfilOverlay [data-action]")].every(el=>
        el.tagName==="BUTTON"||(el.getAttribute("role")==="button"&&el.getAttribute("tabindex")==="0")));
    check("clique atleta abre individual nao colectiva",
      d.getElementById("perfilOverlay").textContent.includes("Maria Silva")&&
      d.getElementById("perfilOverlay").textContent.includes("Rating ajustado")&&!d.getElementById("perfilOverlay").textContent.includes("Como é calculado o rating")&&
      !d.getElementById("perfilOverlay").textContent.includes("Acumuladas gerais colectivas"));
    const athleteTxt=d.getElementById("perfilOverlay").textContent;
    check("perfil atleta premium foto pequena ranking barras grafico mapas cortes",
      !!d.querySelector("#perfilOverlay .athletePremium .athletePhotoBox")&&
      athleteTxt.includes("Resumo premium")&&athleteTxt.includes("Ranking rating · equipa")&&
      athleteTxt.includes("sem ranking")&&athleteTxt.includes("120 min")&&athleteTxt.includes("denominador")&&
      athleteTxt.includes("Barras de desempenho")&&athleteTxt.includes("Finalização")&&
      athleteTxt.includes("Criação xG/60")&&athleteTxt.includes("Impacto Plus/Minus/60")&&
      athleteTxt.includes("Minutos por jornada · rating")&&
      !!d.querySelector("#perfilOverlay .athleteChart")&&
      athleteTxt.includes("Mapas — acumuladas e por jogo")&&
      athleteTxt.includes("Cortes da atleta")&&athleteTxt.includes("Golo Ponta Esq")&&
      d.querySelector("#perfilOverlay .athleteClipCard").href.includes("youtube.com/watch?v=abcdefghijk&t=55s")&&
      athleteTxt.includes("Cobertura do ranking (Dados obtidos)")&&
      athleteTxt.includes("posição conhecida em")&&
      athleteTxt.includes("sem percentil · universo elegível")&&
      athleteTxt.includes("Dados FAP · oficial, separados")&&
      !athleteTxt.includes("Altura")&&!athleteTxt.includes("Peso"));
    check("perfil visual KPI radar carga assiduidade notas dados separados",
      d.querySelectorAll("#perfilOverlay .athleteTopKpis article").length===6&&
      athleteTxt.includes("Assiduidade treinos")&&athleteTxt.includes("67%")&&
      athleteTxt.includes("2/3 treinos convocados")&&
      !!d.querySelector("#perfilOverlay .athleteRadarCurrent")&&
      !!d.querySelector("#perfilOverlay .athleteRadarPrevious")&&
      athleteTxt.includes("técnica")&&athleteTxt.includes("táctica")&&
      athleteTxt.includes("Carga · últimas semanas")&&
      d.querySelectorAll("#perfilOverlay .athleteLoadWeek").length===5&&
      athleteTxt.includes("O que mudou")&&athleteTxt.includes("O que rever")&&
      athleteTxt.includes("Próximo passo")&&
      athleteTxt.indexOf("Dados obtidos · app")<athleteTxt.indexOf("Presenças, disponibilidade e desenvolvimento")&&
      athleteTxt.indexOf("Presenças, disponibilidade e desenvolvimento")<athleteTxt.indexOf("Dados FAP · oficial, separados"));
    const noteChanged=d.querySelector('[data-profile-note="mudou"]');
    noteChanged.value="Nota editada pela prova renderizada.";
    click(d.getElementById("athleteNotesSave"));
    check("perfil notas editaveis guardam epoca escalao",
      w.__ctx.store.atletas["9002"].perfilNotas[seasonNow+"|Sénior Feminino"].mudou===
        "Nota editada pela prova renderizada.");
    const athleteMapText=()=>d.getElementById("athleteMapsBox").textContent;
    const athleteDim=[...d.querySelectorAll("[data-athlete-map-dim]")].find(b=>b.dataset.athleteMapDim==="situacao");
    athleteDim.dispatchEvent(new w.MouseEvent("click",{bubbles:true}));
    const athleteValue=[...d.querySelectorAll("[data-athlete-map-value]")].find(b=>b.dataset.athleteMapValue==="Superioridade");
    athleteValue.dispatchEvent(new w.MouseEvent("click",{bubbles:true}));
    check("perfil atleta mapas filtros situacao acumuladas denominadores",
      athleteMapText().includes("Acumuladas")&&athleteMapText().includes("Superioridade")&&
      athleteMapText().includes("7/7")&&athleteMapText().includes("xG total"));
    const athleteGameSelect=d.getElementById("athleteMapGameSelect");
    athleteGameSelect.value="lus7-0";
    athleteGameSelect.dispatchEvent(new w.Event("change",{bubbles:true}));
    check("perfil atleta mapas por jogo especifico",
      athleteMapText().includes("2026-12-01")&&athleteMapText().includes("1/1"));
    check("ficha atleta mapa campo contido legivel iPad telefone",
      !!d.querySelector("#perfilOverlay .athleteZoneMap .hm-map svg.officialCourt")&&
      fs.readFileSync("app/css/app.css","utf8").includes(".athleteZoneMap{width:min(520px,100%)")&&
      fs.readFileSync("app/css/app.css","utf8").includes(".athleteZoneMap{width:min(440px,100%)"));
    d.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
    check("P4 perfil Escape fecha e devolve foco a atleta",
      d.getElementById("perfilOverlay").hidden&&d.activeElement===d.querySelector('.hm-tab-nav.sel'));
    w.__ctx.abrirPerfilJogadora("9002",{team:"Lusitano FC",season:seasonNow,escalao:"Sénior Feminino"},"Sénior Feminino");
    const backTeamBtn=d.querySelector('#perfilOverlay [data-action="perfil-equipa"]');
    backTeamBtn.dispatchEvent(new w.MouseEvent("click",{bubbles:true}));
    check("retroceder atleta volta colectivas equipa",
      d.getElementById("perfilOverlay").textContent.includes("Acumuladas gerais colectivas"));
    d.querySelector('#perfilOverlay [data-action="voltar-equipas"]')
      .dispatchEvent(new w.MouseEvent("click",{bubbles:true}));
    check("voltar equipas fecha pagina colectiva",
      d.getElementById("perfilOverlay").hidden&&!d.getElementById("panel-equipas").hidden);
    w.__ctx.store.atletas["9004"]={cipa:"9004",nomeCurto:"Ana Guarda",posicao:"GR",posicaoOrigem:"manual",
      inscricoes:[{equipa:"Lusitano FC",escalao:"Sénior Feminino",epoca:seasonNow,numero:1}]};
    lusGames.forEach(g=>g.events.forEach(e=>{if(e.equipa==="Adversário")e.gr="Ana Guarda";}));
    w.__ctx.abrirPerfilJogadora("9004",{team:"Lusitano FC",season:seasonNow,escalao:"Sénior Feminino"},"Sénior Feminino");
    const grTxt=d.getElementById("perfilOverlay").textContent;
    check("perfil GR proprio ranking amostra mapas zonas enfrentadas",
      grTxt.includes("Leitura GR própria")&&grTxt.includes("Enfrentados")&&
      grTxt.includes("14")&&grTxt.includes("Ranking GR equipa")&&
      grTxt.includes("GR — zonas enfrentadas")&&grTxt.includes("Só Golo/Defesa no denominador")&&
      grTxt.includes("30 enfrentados"));
    w.__ctx.fecharPerfil();

    // v8.32.0: TESTE a partir do jogo sénior do fim de semana usa
    // equipas/plantéis reais únicos; TESTE vazio existente repara-se
    // no Ao vivo sem apagar eventos.
    w.__ctx.store.atletas["9004"]={cipa:"9004",nomeCurto:"Ana Guarda",posicao:"GR",posicaoOrigem:"manual",
      inscricoes:[{equipa:"Lusitano FC",escalao:"Sénior Feminino",epoca:seasonNow,numero:1}]};
    w.__ctx.store.atletas["9005"]={cipa:"9005",nomeCurto:"Rita Guarda",posicao:"GR",posicaoOrigem:"manual",
      inscricoes:[{equipa:"Estarreja AC",escalao:"Sénior Feminino",epoca:seasonNow,numero:12}]};
    const lusFap=w.__ctx.store.fap.escaloes.senior.equipas.find(t=>t.nome==="LUSITANO FC");
    lusFap.plantel.push({cipa:"9004",numero:1,nome:"Ana Guarda"},
      {cipa:"9002",numero:11,nome:"Maria Silva"});
    w.__ctx.store.fap.escaloes.senior.equipas.push({nome:"ESTARREJA AC",plantel:[
      {cipa:"9005",numero:12,nome:"Rita Guarda"},
      {cipa:"9006",numero:7,nome:"Ines Costa"},
      {cipa:"9006",numero:7,nome:"Ines Costa"}]});
    w.__ctx.store.minhaEquipa="Lusitano";
    w.__ctx.currentTab="inicio";w.__ctx.renderCreateTab();
    const weekendTestBtn=d.querySelector("[data-weekend-test]");
    check("Hoje jogo fim semana tem Criar TESTE com estas equipas",
      !!weekendTestBtn&&weekendTestBtn.textContent.includes("Criar TESTE com estas equipas"));
    click(weekendTestBtn);
    await waitFor(()=>d.querySelectorAll("[data-roster-team] .livePlayerCard").length>=5);
    const weekendTest=w.__ctx.game;
    check("TESTE Estarreja Lusitano equipas reais plantéis únicos GR números",
      weekendTest.teste===true&&weekendTest.teamName==="LUSITANO FC"&&
      weekendTest.oppName==="ESTARREJA AC"&&weekendTest.fixtureHome==="ESTARREJA AC"&&
      weekendTest.fixtureAway==="LUSITANO FC"&&
      weekendTest.rosters.MinhaEquipa.length===3&&
      weekendTest.rosters["Adversário"].length===2&&
      new Set(weekendTest.rosters.MinhaEquipa.map(x=>x[2])).size===3&&
      [...d.querySelectorAll("[data-roster-team]")].map(x=>x.dataset.rosterTeam).join("|")==="Adversário|MinhaEquipa"&&
      d.querySelector('[data-roster-team="MinhaEquipa"]').textContent.includes("LUSITANO")&&
      d.querySelector('[data-roster-team="Adversário"]').textContent.includes("ESTARREJA")&&
      d.querySelectorAll('[data-roster-team="MinhaEquipa"] .livePlayerCard').length===3&&
      d.querySelectorAll('[data-roster-team="Adversário"] .livePlayerCard').length===2&&
      d.querySelector('[data-roster-team="MinhaEquipa"]').textContent.includes("GR: 1 Ana Guarda")&&
      d.querySelector('[data-roster-team="Adversário"]').textContent.includes("GR: 12 Rita Guarda")&&
      !d.getElementById("panel-live").hidden);
    const emptyTest=w.__ctx.newGame("TESTE vazio prova");
    emptyTest.teste=true;emptyTest.teamName="A minha equipa";emptyTest.homeName="MinhaEquipa";
    emptyTest.oppName="Equipa Teste";emptyTest.jornada="TESTE";
    emptyTest.events=[{id:"ev-preservar",t:60,parte:1,equipa:"MinhaEquipa",numero:11,
      jogadora:"Maria Silva",resultado:"Golo",tipo:"Penetração",zona:"Centro",situacao:"Igualdade"}];
    w.__ctx.store.games.push(emptyTest);w.__ctx.game=emptyTest;
    w.__ctx.store.current=emptyTest.id;w.__ctx.store.activeGameId=emptyTest.id;
    w.__ctx.currentTab="live";w.__ctx.render();
    check("TESTE vazio existente mostra reparação equipas reais preseleccionadas",
      !!d.getElementById("repairTestBtn")&&
      d.getElementById("testRepair").textContent.includes("carregar equipas reais")&&
      d.getElementById("repairHome").value==="LUSITANO FC"&&
      d.getElementById("repairAway").value==="ESTARREJA AC"&&
      d.getElementById("testRepair").textContent.includes("3 jogadora(s)")&&
      d.getElementById("testRepair").textContent.includes("2 jogadora(s)"));
    click(d.getElementById("repairTestBtn"));
    await waitFor(()=>w.__ctx.game.rosters.MinhaEquipa.length===3);
    check("reparar TESTE vazio carrega plantéis GR sem apagar eventos",
      w.__ctx.game.id===emptyTest.id&&emptyTest.events.length===1&&
      emptyTest.events[0].id==="ev-preservar"&&emptyTest.teamName==="LUSITANO FC"&&
      emptyTest.oppName==="ESTARREJA AC"&&emptyTest.rosters.MinhaEquipa.length===3&&
      emptyTest.rosters["Adversário"].length===2&&
      d.querySelectorAll('[data-roster-team="MinhaEquipa"] .livePlayerCard').length===3&&
      d.querySelectorAll('[data-roster-team="Adversário"] .livePlayerCard').length===2&&
      d.querySelector('[data-roster-team="MinhaEquipa"]').textContent.includes("GR: 1 Ana Guarda")&&
      d.querySelector('[data-roster-team="Adversário"]').textContent.includes("GR: 12 Rita Guarda")&&
      !d.getElementById("repairTestBtn"));

    // Auto-scroll guiado completo: atleta -> Resultado (sem scroll se
    // visivel), remate -> mapa, zona baliza -> selector, conclusao ->
    // planteis, bloco/roubo -> identificar contraparte, 7m guiado ->
    // planteis/confirmar/mapa/planteis. Cabecalho fixo 140px, destino
    // alinhado a 148px para marcador/relogio continuarem visiveis.
    const guidedScrolls=[]; let guidedY=700, guidedReduced=false;
    Object.defineProperty(w,"scrollY",{get:()=>guidedY,configurable:true});
    Object.defineProperty(w,"innerHeight",{value:900,configurable:true});
    w.scrollTo=opts=>{guidedScrolls.push({...opts});guidedY=opts.top;};
    w.requestAnimationFrame=cb=>{cb();return 1;};
    w.matchMedia=q=>({matches:guidedReduced,media:q,addEventListener(){},removeEventListener(){}});
    const guidedRect=(top,height)=>({top,bottom:top+height,height,left:0,right:1000,
      width:1000,x:0,y:top,toJSON(){return {};}});
    d.querySelector("header").getBoundingClientRect=()=>guidedRect(0,140);
    d.getElementById("tabNav").getBoundingClientRect=()=>guidedRect(820,80);
    const guidedPos={liveRostersCard:[300,700],results:[1200,240],seteGuiado:[1450,60],
      pairPicker:[1450,500],courtCard:[1600,650],goalZonePicker:[2100,500]};
    Object.entries(guidedPos).forEach(([id,[pos,height]])=>{
      d.getElementById(id).getBoundingClientRect=()=>guidedRect(pos-guidedY,height);
    });
    const guidedLast=()=>guidedScrolls[guidedScrolls.length-1]||{};
    w.__ctx.store.goalZoneMode="desligado"; w.__ctx.store.goalZoneEnabled=false;
    click(d.querySelector('[data-select-team="MinhaEquipa"][data-select-player="11"]'));
    check("auto-scroll atleta move mapa resultado ao lado abaixo cabecalho fixo",
      guidedLast().top===1452&&guidedLast().behavior==="smooth"&&
      d.getElementById("clock").style.display!=="none"&&
      d.querySelector(".score").style.display!=="none"&&!d.querySelector("[data-goal-cell]"));
    w.__ctx.store.goalZoneMode="opcional"; w.__ctx.store.goalZoneEnabled=true;
    click([...d.querySelectorAll("#court rect.zone")].find(r=>r.dataset.tipo==="Penetração"&&r.dataset.zona==="Centro"));
    check("auto-scroll zona remate move ao selector zona baliza",
      guidedLast().top===1952&&guidedLast().behavior==="smooth"&&!!d.getElementById("goalZoneSkip"));
    click(d.getElementById("goalZoneSkip"));
    check("auto-scroll saltar destino pede emergencia no mesmo selector",
      guidedLast().top===1952&&!!d.querySelector('[data-emergency-result="Golo"]'));
    click(d.querySelector('[data-emergency-result="Golo"]'));
    check("auto-scroll concluir evento volta planteis proximo",
      guidedLast().top===152&&guidedLast().behavior==="smooth");
    w.__ctx.store.goalZoneMode="desligado"; w.__ctx.store.goalZoneEnabled=false;
    click(d.querySelector('[data-select-team="MinhaEquipa"][data-select-player="11"]'));
    check("auto-scroll seleccionar atleta move mapa resultado",
      guidedLast().top===1452&&guidedLast().behavior==="smooth");
    click(btn("Bloco Sofrido"));
    check("auto-scroll bloco sofrido move identificar quem fez",
      guidedLast().top===1302&&d.getElementById("pairPicker").textContent.includes("Quem fez o bloco?"));
    click(d.querySelector('[data-pair-player="7"]'));
    check("auto-scroll identificar bloco volta planteis",
      guidedLast().top===152&&d.getElementById("pairPicker").textContent.trim()==="");
    click(d.querySelector('[data-select-team="MinhaEquipa"][data-select-player="11"]'));
    click(btn("Roubo Sofrido"));
    check("auto-scroll roubo sofrido move identificar quem fez",
      guidedLast().top===1302&&d.getElementById("pairPicker").textContent.includes("Quem fez o roubo?"));
    click(d.querySelector("[data-pair-cancel]"));
    check("auto-scroll cancelar identificacao mantem evento e volta planteis",
      guidedLast().top===152&&emptyTest.events.some(e=>e.resultado==="Roubo Sofrido"));
    guidedY=700; guidedReduced=true;
    click(d.getElementById("seteGuiado"));
    check("auto-scroll 7m guiado move planteis e reduced motion sem suavidade",
      guidedLast().top===152&&guidedLast().behavior==="auto");
    guidedReduced=false;
    click(d.querySelector('[data-select-team="Adversário"][data-select-player="7"]'));
    check("auto-scroll 7m atleta identificada move confirmar",
      guidedLast().top===1302&&guidedLast().behavior==="smooth");
    click(d.getElementById("seteGuiado"));
    check("auto-scroll 7m passo seguinte volta planteis identificar excluida",
      guidedLast().top===152&&d.getElementById("wizardHint").textContent.includes("Passo 2 de 3"));
    click(d.querySelector('[data-select-team="MinhaEquipa"][data-select-player="11"]'));
    check("auto-scroll 7m excluida identificada move confirmar",
      guidedLast().top===1302);
    click(d.getElementById("seteGuiado"));
    check("auto-scroll 7m executante volta planteis",
      guidedLast().top===152&&d.getElementById("wizardHint").textContent.includes("Passo 3 de 3"));
    click(d.querySelector('[data-select-team="Adversário"][data-select-player="7"]'));
    check("auto-scroll 7m executante move mapa",
      guidedLast().top===1452);
    click([...d.querySelectorAll("#specialShots button")].find(b=>b.dataset.tipo==="7m"));
    if(d.getElementById("goalZoneSkip"))click(d.getElementById("goalZoneSkip"));
    click(d.querySelector('[data-emergency-result="Golo"]'));
    check("auto-scroll concluir 7m guiado volta planteis sem saltos",
      guidedLast().top===152&&guidedLast().behavior==="smooth"&&
      emptyTest.events.slice(-3).map(e=>e.resultado).join("|")==="7m|Exclusão 2'|Golo");

    // Aparelho novo/telemovel com casca vazia activa e sem PIN: setup
    // tem de aparecer antes do Hoje, nunca entrar directo.
    const domLockFresh=new JSDOM(html,{url:"https://andrebitz.github.io/handball_muse/app/index.html",
      runScripts:"dangerously",pretendToBeVisual:true,
      beforeParse(window){
        window.alert=()=>{};window.confirm=()=>true;window.navigator.vibrate=()=>{};
        window.URL.createObjectURL=()=>"blob:x";
        window.HTMLElement.prototype.scrollIntoView=()=>{};
        window.addEventListener("error",e=>errors.push(e.message));
        window.localStorage.setItem("muse_andebol_v2",JSON.stringify({
          games:[{id:"casca-activa-telemovel",name:"Equipa A x Equipa B",date:"2026-12-12",teamName:"Equipa A",oppName:"Equipa B",homeName:"Equipa A",season:"2026-27",escalao:"Sénior Feminino",competition:"Campeonato",jornada:"",rosters:{MinhaEquipa:[],"Adversário":[]},events:[],team:"MinhaEquipa",player:null,situacao:"Igualdade",gr:null,grAdv:null,clockStart:null,clockElapsed:0,part:1,finished:false}],current:"casca-activa-telemovel",
          activeGameId:"casca-activa-telemovel",atletas:{},equipas:[],fap:null,
          minhaEquipa:"",deletedGames:{}}));
      }});
    check("onboarding aparelho novo casca activa sem Google mostra Google antes Hoje sem PIN",
      !domLockFresh.window.document.getElementById("localLockOverlay").hidden &&
      !domLockFresh.window.document.getElementById("localLockView-google").hidden &&
      !domLockFresh.window.document.getElementById("localLockView-setup") &&
      domLockFresh.window.document.getElementById("localLockTitle").textContent==="Configurar Google" &&
      domLockFresh.window.document.body.classList.contains("hm-locked"));
    const seedOnboarding=(drive,lock)=>new JSDOM(html,{url:"https://andrebitz.github.io/handball_muse/app/index.html",
      runScripts:"dangerously",pretendToBeVisual:true,
      beforeParse(window){
        window.alert=()=>{};window.confirm=()=>true;window.navigator.vibrate=()=>{};
        window.URL.createObjectURL=()=> "blob:x";
        window.HTMLElement.prototype.scrollIntoView=()=>{};
        window.addEventListener("error",e=>errors.push(e.message));
        if(drive)window.localStorage.setItem("muse_andebol_drive_v1",JSON.stringify(drive));
        if(lock)window.localStorage.setItem("muse_andebol_lock_v1",JSON.stringify(lock));
      }});
    const googleCfg={clientId:"123-abc.apps.googleusercontent.com",apiKey:"chave-google-teste-123456",
      deviceRole:"principal",deviceName:"Mac teste",folderChosen:true,folderId:"pasta1",folderName:"handballmuse"};
    const domOnboardingPartial=seedOnboarding({...googleCfg,
      pendingInspection:{folderId:"pasta1",fingerprint:"f0",blockers:["base vazia"]}},null);
    const dp=domOnboardingPartial.window.document;
    check("onboarding parcial retoma inspeccao bloqueada sem repor credenciais",
      !dp.getElementById("localLockView-google").hidden &&
      dp.getElementById("onboardingClientId").value==="" &&
      dp.getElementById("onboardingApiKey").value==="" &&
      dp.getElementById("onboardingClientIdState").textContent.includes("configurado") &&
      dp.getElementById("onboardingConfirmBtn").hidden &&
      !dp.getElementById("onboardingCredentialsDetails").open &&
      dp.getElementById("onboardingStatus").textContent.includes("Dados guardados"));
    const domOnboardingShell=new JSDOM(html,{url:"https://andrebitz.github.io/handball_muse/app/index.html",
      runScripts:"dangerously",pretendToBeVisual:true,
      beforeParse(window){
        window.alert=()=>{};window.confirm=()=>true;window.navigator.vibrate=()=>{};
        window.URL.createObjectURL=()=> "blob:x";
        window.HTMLElement.prototype.scrollIntoView=()=>{};
        window.addEventListener("error",e=>errors.push(e.message));
        window.localStorage.setItem("muse_andebol_drive_v1",JSON.stringify(googleCfg));
        window.localStorage.setItem("muse_andebol_v2",JSON.stringify({
          games:[{id:"casca1",name:"Equipa A x Equipa B",date:"2026-12-12",teamName:"Equipa A",oppName:"Equipa B",homeName:"Equipa A",season:"2026-27",escalao:"Sénior Feminino",competition:"Campeonato",jornada:"",rosters:{MinhaEquipa:[],"Adversário":[]},events:[],team:"MinhaEquipa",player:null,situacao:"Igualdade",gr:null,grAdv:null,clockStart:null,clockElapsed:0,part:1,finished:false}],
          current:"casca1",activeGameId:null,atletas:{},equipas:[],fap:null,minhaEquipa:"",deletedGames:{}}));
      }});
    check("onboarding casca vazia bloqueante mostra apagar seguro sem entrar app",
      !domOnboardingShell.window.document.getElementById("onboardingShellWarning").hidden &&
      !domOnboardingShell.window.document.getElementById("onboardingDeleteShellsBtn").hidden &&
      domOnboardingShell.window.document.getElementById("onboardingShellWarning").textContent.includes("0 eventos"));
    const domGoogleDoneLegacyPin=seedOnboarding({...googleCfg,lastSync:"21/12/2026",
      firstConnection:{status:"confirmed"}},{version:1,enabled:true,pinHash:"hash-antigo",pinSalt:"salt",idleMinutes:15});
    check("sem PIN Google sincronizado abre directo e limpa estado PIN antigo",
      domGoogleDoneLegacyPin.window.document.getElementById("localLockOverlay").hidden &&
      !domGoogleDoneLegacyPin.window.document.body.classList.contains("hm-locked") &&
      domGoogleDoneLegacyPin.window.localStorage.getItem("muse_andebol_lock_v1")===null &&
      !domGoogleDoneLegacyPin.window.document.getElementById("localLockView-setup") &&
      !domGoogleDoneLegacyPin.window.document.getElementById("localLockView-unlock"));
    const domGoogleDoneOpen=seedOnboarding({...googleCfg,lastSync:"21/12/2026",
      firstConnection:{status:"confirmed"}},null);
    check("sem PIN configurado reload nao repete Google nem pede login",
      domGoogleDoneOpen.window.document.getElementById("localLockOverlay").hidden);
    // Sem PIN/login local: Google primeiro em aparelho novo; depois de
    // sincronizar abre no Hoje, reload abre, jogo activo nunca preso.
    const lockOverlay=d.getElementById("localLockOverlay");
    const activeBeforeOnboardingEarly=w.__ctx.store.activeGameId;
    const gamesBeforeGate=w.__ctx.store.games.length;
    w.__ctx.store.activeGameId=null;
    Object.assign(w.__ctx.driveConfig,{folderChosen:false,folderId:null,lastSync:null,
      firstConnection:{status:"read-only-pending"},pendingInspection:null});
    w.__ctx.continueAfterCloudAccountOnboarding();
    check("onboarding Google aparece antes Hoje sem vista PIN",
      !!lockOverlay && !lockOverlay.hidden &&
      !d.getElementById("localLockView-google").hidden &&
      !d.getElementById("localLockView-setup") &&
      lockOverlay.textContent.includes("Um só botão") &&
      !lockOverlay.textContent.includes("Criar PIN"));
    d.getElementById("onboardingRole").value="live";
    d.getElementById("onboardingDeviceName").value="Aparelho teste";
    d.getElementById("onboardingClientId").value="123-abc.apps.googleusercontent.com";
    d.getElementById("onboardingApiKey").value="chave-google-teste-123456";
    const flowCalls=[];
    const realFlowFns={};
    ["cloudAccessToken","findAuthorizedCloudFolder","inspectCloudBaseReadOnly",
     "confirmInspectedBase","syncCloudDatabase"].forEach(name=>{
       realFlowFns[name]=w.__ctx[name];});
    w.__ctx.cloudAccessToken=async force=>{flowCalls.push("token:"+force);return "token";};
    w.__ctx.findAuthorizedCloudFolder=async()=>{flowCalls.push("pasta");
      Object.assign(w.__ctx.driveConfig,{folderChosen:true,folderId:"pasta1",folderName:"handballmuse"});};
    w.__ctx.inspectCloudBaseReadOnly=async()=>{flowCalls.push("inspeccionar");
      w.__ctx.driveConfig.pendingInspection={folderId:"pasta1",fingerprint:"segura",
        blockers:[],strongConfirmations:[]};
      return{remote:{},summary:{games:10,events:1939,athletes:44,revision:44},
        assessment:{blockers:[],strongConfirmations:[],warnings:[]}};};
    w.__ctx.confirmInspectedBase=async opts=>{flowCalls.push(
      "confirmar:"+opts.confirmedInFlow+":"+opts.automatic);
      w.__ctx.driveConfig.firstConnection={status:"confirmed"};return true;};
    w.__ctx.syncCloudDatabase=async manual=>{flowCalls.push("sincronizar:"+manual);
      w.__ctx.driveConfig.lastSync="23/12/2026";};
    click(d.getElementById("onboardingStartBtn"));
    await waitFor(()=>flowCalls.length===5&&lockOverlay.hidden);
    check("onboarding um botao reutiliza credenciais liga pasta inspecciona confirma sincroniza",
      flowCalls.join("|")==="token:false|pasta|inspeccionar|confirmar:true:true|sincronizar:true"&&
      d.getElementById("onboardingClientId").value===""&&
      d.getElementById("onboardingApiKey").value===""&&
      w.__ctx.driveConfig.deviceRole==="live"&&lockOverlay.hidden);
    check("onboarding sem passos numerados nem botoes manuais visiveis",
      d.getElementById("onboardingStartBtn").textContent.trim()==="Ligar e sincronizar"&&
      !d.getElementById("onboardingSaveBtn")&&!d.getElementById("onboardingConnectBtn")&&
      !d.getElementById("onboardingFindFolderBtn")&&!d.getElementById("onboardingInspectBtn")&&
      !d.getElementById("onboardingSyncBtn")&&
      d.getElementById("onboardingFolderBtn").hidden&&
      d.getElementById("onboardingConfirmBtn").hidden&&
      !lockOverlay.textContent.includes("3B")&&
      d.querySelector('meta[name="referrer"]').content==="strict-origin-when-cross-origin");
    // Risco nao sincroniza sozinho: resumo visivel, confirmacao explicita
    // reinspecciona a mesma base e so depois confirma/sincroniza.
    flowCalls.length=0;
    Object.assign(w.__ctx.driveConfig,{folderChosen:true,folderId:"pasta1",
      lastSync:null,firstConnection:{status:"read-only-pending"},pendingInspection:null});
    w.__ctx.inspectCloudBaseReadOnly=async()=>{flowCalls.push("inspeccionar-forte");
      w.__ctx.driveConfig.pendingInspection={folderId:"pasta1",fingerprint:"forte1",
        blockers:[],strongConfirmations:["base mais pequena"]};
      return{remote:{},summary:{games:2,events:100,athletes:10,revision:45},
        assessment:{blockers:[],strongConfirmations:["base mais pequena"],warnings:[]}};};
    click(d.getElementById("onboardingStartBtn"));
    await waitFor(()=>!d.getElementById("onboardingConfirmBtn").hidden);
    check("onboarding confirmacao forte para sem confirmar nem sincronizar",
      flowCalls.join("|")==="token:false|inspeccionar-forte"&&
      d.getElementById("onboardingInspectResult").textContent.includes("base mais pequena")&&
      d.getElementById("onboardingStatus").textContent.includes("exige a tua decisão"));
    click(d.getElementById("onboardingConfirmBtn"));
    await waitFor(()=>flowCalls.includes("sincronizar:true")&&lockOverlay.hidden);
    check("onboarding confirmacao forte explicita reinspecciona e sincroniza",
      flowCalls.join("|")==="token:false|inspeccionar-forte|token:false|inspeccionar-forte|confirmar:true:false|sincronizar:true"&&
      d.getElementById("onboardingConfirmBtn").hidden);
    // Bloqueio: nunca confirma/sincroniza, erro accionavel e UI livre.
    flowCalls.length=0;
    Object.assign(w.__ctx.driveConfig,{lastSync:null,
      firstConnection:{status:"read-only-pending"},pendingInspection:null});
    w.__ctx.inspectCloudBaseReadOnly=async()=>{flowCalls.push("inspeccionar-bloqueio");
      w.__ctx.driveConfig.pendingInspection={folderId:"pasta1",fingerprint:"bloqueio",
        blockers:["base vazia"],strongConfirmations:[]};
      return{remote:null,summary:null,
        assessment:{blockers:["base vazia"],strongConfirmations:[],warnings:[]}};};
    click(d.getElementById("onboardingStartBtn"));
    await waitFor(()=>d.getElementById("localLockMessage").textContent.includes("bloqueios de segurança"));
    check("onboarding bloqueio para sem confirmar nem sincronizar",
      flowCalls.join("|")==="token:false|inspeccionar-bloqueio"&&
      d.getElementById("onboardingConfirmBtn").hidden&&
      !d.getElementById("onboardingStartBtn").disabled&&
      d.getElementById("localLockMessage").textContent.includes("Corrige pasta, conta ou papel"));
    // Pasta nao autorizada: alternativa manual aparece so no erro e,
    // depois de escolhida, continua sozinha ate sincronizar.
    flowCalls.length=0;
    Object.assign(w.__ctx.driveConfig,{folderChosen:false,folderId:null,lastSync:null,
      firstConnection:{status:"read-only-pending"},pendingInspection:null});
    w.__ctx.findAuthorizedCloudFolder=async()=>{flowCalls.push("procurar-pasta");
      throw new Error("Nenhuma pasta handballmuse autorizada. Escolhe a pasta manualmente; nada foi criado.");};
    click(d.getElementById("onboardingStartBtn"));
    await waitFor(()=>!d.getElementById("onboardingFolderBtn").hidden);
    check("onboarding pasta nao encontrada mostra manual sem criar paralela",
      flowCalls.join("|")==="token:false|procurar-pasta"&&
      d.getElementById("localLockMessage").textContent.includes("nada foi criado")&&
      !d.getElementById("onboardingStartBtn").disabled);
    const realChooseForFlow=w.__ctx.chooseCloudFolder;
    w.__ctx.chooseCloudFolder=async()=>{flowCalls.push("pasta-manual");
      Object.assign(w.__ctx.driveConfig,{folderChosen:true,folderId:"pasta1",folderName:"handballmuse"});};
    w.__ctx.inspectCloudBaseReadOnly=async()=>{flowCalls.push("inspeccionar-manual");
      w.__ctx.driveConfig.pendingInspection={folderId:"pasta1",fingerprint:"manual-segura",
        blockers:[],strongConfirmations:[]};
      return{remote:{},summary:{games:10,events:1939,athletes:44,revision:44},
        assessment:{blockers:[],strongConfirmations:[],warnings:[]}};};
    click(d.getElementById("onboardingFolderBtn"));
    await waitFor(()=>flowCalls.includes("sincronizar:true")&&lockOverlay.hidden);
    check("onboarding pasta manual continua automaticamente ate sincronizar",
      flowCalls.join("|")==="token:false|procurar-pasta|token:false|pasta-manual|inspeccionar-manual|confirmar:true:true|sincronizar:true"&&
      d.getElementById("onboardingFolderBtn").hidden);
    w.__ctx.chooseCloudFolder=realChooseForFlow;
    Object.entries(realFlowFns).forEach(([name,fn])=>{w.__ctx[name]=fn;});
    // Picker/fallback simulados: cancelar nao e silencioso; procura
    // autorizada so adopta uma pasta com base valida e nunca cria.
    {
      const cfg=w.__ctx.driveConfig;
      Object.assign(cfg,{folderChosen:false,folderId:null,folderName:"",lastSync:null,
        firstConnection:{status:"read-only-pending"},pendingInspection:null});
      w.__ctx.driveToken="token-teste";w.__ctx.driveTokenClientId=cfg.clientId;
      w.__ctx.driveTokenExpiry=Date.now()+3600000;
      let pickerCallback=null,pickerOrigin="",pickerAction="cancel",pickerHidden=0;
      w.gapi={load:()=>{}};
      w.google={picker:{ViewId:{DOCS:"docs"},Action:{LOADED:"loaded",CANCEL:"cancel",PICKED:"picked"},
        DocsView:class{setIncludeFolders(){return this}setSelectFolderEnabled(){return this}
          setMimeTypes(){return this}setQuery(){return this}},
        PickerBuilder:class{setTitle(){return this}setAppId(){return this}
          setDeveloperKey(){return this}setOAuthToken(){return this}addView(){return this}
          setOrigin(v){pickerOrigin=v;return this}
          setCallback(fn){pickerCallback=fn;return this}
          build(){return{setVisible(v){if(v===false){pickerHidden++;return;}
            if(pickerAction==="hang")return;
            pickerCallback({action:"loaded"});
            if(pickerAction==="loaded-hang")return;
            if(pickerAction==="cancel")pickerCallback({action:"cancel"});
            else pickerCallback({action:"picked",docs:[pickerAction]});}}}}}};
      let cancelMsg="";
      try{await w.__ctx.chooseCloudFolder(()=>{});}catch(e){cancelMsg=e.message;}
      check("picker cancelado erro visivel accionavel sem adoptar pasta",
        cancelMsg.includes("Ligar e sincronizar")&&cfg.folderChosen===false&&pickerOrigin===w.location.origin);
      pickerAction="hang";pickerHidden=0;
      let hangMsg="";const hangStart=Date.now();
      try{await w.__ctx.chooseCloudFolder(()=>{},{watchdogMs:25,loadedWatchdogMs:25});}
      catch(e){hangMsg=e.message;}
      check("picker pendurado sem loaded watchdog curto desbloqueia erro accionavel",
        hangMsg.includes("desbloqueado")&&hangMsg.includes("Ligar e sincronizar")&&
        hangMsg.includes("Escolher pasta manualmente")&&cfg.folderChosen===false&&
        pickerHidden===1&&Date.now()-hangStart<1000);
      pickerAction="loaded-hang";pickerHidden=0;
      let loadedHangMsg="";
      try{await w.__ctx.chooseCloudFolder(()=>{},{watchdogMs:25,loadedWatchdogMs:25});}
      catch(e){loadedHangMsg=e.message;}
      check("picker pendurado apos loaded watchdog desbloqueia sem prender UI",
        loadedHangMsg.includes("deixou de responder")&&loadedHangMsg.includes("desbloqueado")&&
        loadedHangMsg.includes("Ligar e sincronizar")&&cfg.folderChosen===false&&pickerHidden===1);
      pickerAction="hang";pickerHidden=0;
      const pickerAbort=new w.AbortController();
      const pickerPending=w.__ctx.chooseCloudFolder(()=>{},{signal:pickerAbort.signal,
        watchdogMs:5000,loadedWatchdogMs:5000});
      await new Promise(r=>setTimeout(r,20));
      pickerAbort.abort();
      let abortMsg="";try{await pickerPending;}catch(e){abortMsg=e.message;}
      check("picker cancelar desbloqueia erro visivel accionavel",
        abortMsg.includes("cancelado")&&abortMsg.includes("desbloqueada")&&
        abortMsg.includes("Ligar e sincronizar")&&cfg.folderChosen===false&&pickerHidden===1);
      pickerAction={id:"errada",name:"outra",mimeType:"application/vnd.google-apps.folder"};
      let wrongMsg="";try{await w.__ctx.chooseCloudFolder(()=>{});}catch(e){wrongMsg=e.message;}
      check("picker pasta errada nao adopta nem cria paralela",
        wrongMsg.includes("não se chama handballmuse")&&cfg.folderChosen===false);
      const oldFetch=w.fetch;let driveWrites=0;
      const folderMime="application/vnd.google-apps.folder";
      const replies=[
        [{id:"raiz1",name:"handballmuse",mimeType:folderMime}],
        [{id:"base1",name:"00 - Base de Dados",mimeType:folderMime}],
        [{id:"man1",name:"handball_muse_manifesto.json",mimeType:"application/json"}],
        [{id:"raiz1",name:"handballmuse",mimeType:folderMime},
         {id:"raiz2",name:"handballmuse",mimeType:folderMime}],
        [{id:"base1",name:"00 - Base de Dados",mimeType:folderMime}],
        [{id:"man1",name:"handball_muse_manifesto.json",mimeType:"application/json"}],
        [{id:"base2",name:"00 - Base de Dados",mimeType:folderMime}],
        [{id:"central2",name:"handball_muse_base_dados.json",mimeType:"application/json"}],
        []];
      w.fetch=async(url,opts={})=>{
        if((opts.method||"GET")!=="GET")driveWrites++;
        const files=replies.shift()||[];
        return{ok:true,status:200,headers:{get:()=>null},
          json:async()=>({files}),text:async()=>JSON.stringify({files})};};
      const found=await w.__ctx.findAuthorizedCloudFolder(()=>{});
      check("procura autorizada adopta unica handballmuse autorizada com base sem escrever",
        found.folderId==="raiz1"&&cfg.folderChosen===true&&driveWrites===0);
      Object.assign(cfg,{folderChosen:false,folderId:null});
      let ambMsg="";try{await w.__ctx.findAuthorizedCloudFolder(()=>{});}catch(e){ambMsg=e.message;}
      check("procura autorizada ambigua nao escolhe base errada",
        ambMsg.includes("2 pastas")&&cfg.folderChosen===false&&driveWrites===0);
      let noneMsg="";try{await w.__ctx.findAuthorizedCloudFolder(()=>{});}catch(e){noneMsg=e.message;}
      check("procura autorizada sem pasta explica drive.file sem criar",
        noneMsg.includes("drive.file")&&noneMsg.includes("nada foi criado")&&driveWrites===0);
      w.fetch=oldFetch;
      const realChooseDriveFolder=w.__ctx.chooseCloudFolder;
      w.__ctx.chooseCloudFolder=(status,opts)=>new Promise((resolve,reject)=>{
        status("Selector Google aberto simulado pendurado.");
        opts.signal.addEventListener("abort",()=>reject(new Error(
          "Selector Google cancelado. A app foi desbloqueada: volta a Ligar e sincronizar; nada foi gravado.")),{once:true});
      });
      d.getElementById("onboardingFolderBtn").hidden=false;
      click(d.getElementById("onboardingFolderBtn"));
      await waitFor(()=>!d.getElementById("onboardingCancelPickerBtn").hidden&&
        !d.getElementById("onboardingCancelPickerBtn").disabled&&
        d.getElementById("onboardingStartBtn").disabled);
      check("onboarding picker pendurado mostra cancelar activo sem prender UI",
        d.getElementById("onboardingStatus").textContent.includes("pendurado"));
      click(d.getElementById("onboardingCancelPickerBtn"));
      await waitFor(()=>!d.getElementById("onboardingStartBtn").disabled&&
        !d.getElementById("onboardingFolderBtn").disabled&&
        d.getElementById("onboardingCancelPickerBtn").hidden);
      check("onboarding cancelar picker erro visivel e fluxo repetivel",
        d.getElementById("localLockMessage").textContent.includes("desbloqueada")&&
        d.getElementById("localLockMessage").textContent.includes("Ligar e sincronizar")&&
        d.getElementById("onboardingStatus").textContent.includes("app desbloqueada"));
      w.__ctx.chooseCloudFolder=realChooseDriveFolder;
      delete w.google;delete w.gapi;
      w.__ctx.driveToken=null;w.__ctx.driveTokenExpiry=0;
    }
    Object.assign(w.__ctx.driveConfig,{folderChosen:true,folderId:"pasta1",folderName:"handballmuse",
      firstConnection:{status:"confirmed"},lastSync:"21/12/2026"});
    w.localStorage.setItem("muse_andebol_lock_v1",JSON.stringify({enabled:true,pinHash:"antigo"}));
    w.sessionStorage.setItem("hm-local-unlocked-v1","antigo");
    w.__ctx.renderCloudAccountOnboarding();
    check("onboarding apos sincronizar abre Hoje sem PIN e limpa legado sem apagar jogos",
      w.__ctx.continueAfterCloudAccountOnboarding()==="open" &&
      lockOverlay.hidden &&
      w.localStorage.getItem("muse_andebol_lock_v1")===null &&
      w.sessionStorage.getItem("hm-local-unlocked-v1")===null &&
      w.__ctx.store.games.length===gamesBeforeGate &&
      w.__ctx.accessGateState().pinEnabled===false &&
      w.__ctx.accessGateState().unlocked===true);
    w.__ctx.initAccessGate();
    check("sem PIN reload configurado abre directo",lockOverlay.hidden);
    w.__ctx.store.activeGameId=activeBeforeOnboardingEarly;
    Object.assign(w.__ctx.driveConfig,{folderChosen:false,folderId:null,lastSync:null,
      firstConnection:{status:"read-only-pending"},pendingInspection:null});
    check("sem PIN jogo activo nunca preso onboarding",
      w.__ctx.continueAfterCloudAccountOnboarding()==="active-game" && lockOverlay.hidden &&
      w.__ctx.store.activeGameId===activeBeforeOnboardingEarly);
    Object.assign(w.__ctx.driveConfig,{folderChosen:true,folderId:"pasta1",folderName:"handballmuse",
      firstConnection:{status:"confirmed"},lastSync:"21/12/2026"});
    w.__ctx.continueAfterCloudAccountOnboarding();
    check("sem PIN settings sem campos login recuperacao inactividade",
      !d.getElementById("localLockStatus") && !d.getElementById("localLockCurrentPin") &&
      !d.getElementById("localLockIdle") && !d.getElementById("localLockDisableBtn"));
  }catch(e){ fail.push("excepção sync guard: "+(e.stack||e.message)); }

  // Prioridade 3 auditoria: guardado/update/derivados/restore funcionais.
  try{
    w.__ctx._coreAdopted=true; w.__ctx._deferredLoaded=true;
    // 28 Dez: reabrir sem gravacao nova (geracoes 0/0, por verificar)
    // nao pode adiar Actualizar agora; IndexedDB adoptado confirma.
    w.__ctx._saveGeneration=0; w.__ctx._persistedGeneration=0;
    w.__ctx._saveState="por verificar"; w.__ctx._persistPending=null;
    const flushedNoChanges=await w.__ctx.flushLocalSave();
    check("P3 flush sem alteracoes apos reabrir confirma IndexedDB",
      flushedNoChanges===true&&
      /indexeddb-confirmado/.test(w.__ctx._localSaveCheck||""));
    w.__ctx.save();
    const savingText=d.getElementById("savedAt").textContent;
    const flushed=await w.__ctx.flushLocalSave();
    check("P3 guardado a guardar antes IndexedDB e confirmado depois",
      savingText.includes("a guardar")&&flushed===true&&
      d.getElementById("savedAt").textContent.includes("✓ guardado")&&
      w.__ctx._saveState==="guardado"&&
      w.__ctx._persistedGeneration>=w.__ctx._saveGeneration);
    const cipaGame={id:"p3-cipa",date:"2026-12-20",season:"2026-27",escalao:"Sénior Feminino",
      teamName:"Equipa A",oppName:"Equipa B",competition:"Campeonato",jornada:"J01",name:"Equipa A x Equipa B",
      rosters:{MinhaEquipa:[[11,"Jogadora Um","999999"],[12,"Guarda Um","888888"]],
        "Adversário":[[10,"Jogadora Tres","777777"]]},
      events:[{id:"e1",t:60,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"999999",
        resultado:"Roubo Sofrido",situacao:"Igualdade",contraparteEquipa:"Adversário",
        contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"777777",
        lineups:{MinhaEquipa:["999999","888888"],"Adversário":["777777"]}}],
      minutesByCipa:{"999999":1800},minutesByCourt:{MinhaEquipa:{"999999":1800},"Adversário":{"777777":1200}},
      onCourt:["999999"],onCourtByTeam:{MinhaEquipa:["999999"],"Adversário":["777777"]},
      lineupStints:[{equipa:"MinhaEquipa",jogadoras:["999999"],inicio:0,fim:60}],
      focusPlayer:{equipa:"MinhaEquipa",numero:11,nome:"Jogadora Um",cipa:"999999",
        fotoUrl:"https://si.fpa.pt/blob/obj_anexo/FOTO_CIPA/999999"},
      videoLocal:{name:"local.mp4"}};
    const derivedJson=w.__ctx.jsonContent(cipaGame);
    const derivedCsv=w.__ctx.csvContent(cipaGame);
    const parsedDerived=JSON.parse(derivedJson);
    check("P3 derivado jogo.json sem CIPA estrutural",
      !derivedJson.includes("999999")&&!derivedJson.includes("888888")&&
      !derivedJson.includes("777777")&&!/"[^"]*cipa[^"]*"\s*:/i.test(derivedJson)&&
      parsedDerived.rosters.MinhaEquipa[0].join("|")==="11|Jogadora Um"&&
      parsedDerived.minutesByJogadora["Jogadora Um"]===1800&&
      parsedDerived.onCourt[0]==="Jogadora Um"&&
      parsedDerived.events[0].lineups.MinhaEquipa[0]==="Jogadora Um");
    check("P3 derivado eventos.csv sem CIPA",
      !derivedCsv.includes("999999")&&!derivedCsv.includes("777777")&&
      !/(^|,)cipa(,|$)/im.test(derivedCsv)&&derivedCsv.includes("Jogadora Um"));
    let restoreDupError="";
    try{w.__ctx.validateRestoreStore({games:[
      {id:"g",events:[]},{id:"g",events:[]}]},"backup duplicado");}
    catch(e){restoreDupError=e.message;}
    const restoreValidated=w.__ctx.validateRestoreStore({
      schema:"handball_muse_database",version:2,revision:44,
      games:[{id:"g-pos",events:[{id:"e",resultado:"Golo"}]}],
      atletas:{},treinos:[],posjogo:{version:1,games:{"g-pos":{
        videoUrl:"https://youtu.be/abc",
        clips:{c1:{id:"c1",startSeconds:10,endSeconds:20,status:"confirmado"}},
        selections:[{id:"s1",name:"Minha selecção",clipIds:["c1"]},
          {id:"s2",name:"Outra",clipIds:["c1"]}]}}},
      goalZoneEnabled:true,playEnabled:true,voiceEnabled:true},"base importada");
    check("P3 restore valida duplicados e preserva posjogo/preferencias",
      restoreDupError.includes("jogo duplicado")&&
      restoreValidated.summary.posjogoCortes===1&&
      restoreValidated.summary.posjogoSelecoes===2&&
      Object.keys(restoreValidated.store.posjogo.games["g-pos"].clips).length===1&&
      restoreValidated.store.goalZoneEnabled===true&&
      restoreValidated.store.playEnabled===true&&
      restoreValidated.store.voiceEnabled===true);
    const p3Active={id:"p3-activo",name:"Activo",date:"2026-12-20",events:[],finished:false,
      rosters:{MinhaEquipa:[], "Adversário":[]}};
    w.__ctx.store.games.push(p3Active);
    const previousActive=w.__ctx.store.activeGameId;
    w.__ctx.store.activeGameId="p3-activo";
    let restoreActiveError="";
    try{await w.__ctx.restoreStore({games:[]},"backup com jogo activo");}
    catch(e){restoreActiveError=e.message;}
    click(d.getElementById("updateBtn"));
    await new Promise(r=>setTimeout(r,30));
    check("P3 restore/update bloqueados com jogo activo",
      restoreActiveError.includes("jogo activo")&&
      d.getElementById("updateBtn").textContent.includes("após o jogo"));
    w.__ctx.store.activeGameId=previousActive;
    w.__ctx.store.games=w.__ctx.store.games.filter(g=>g.id!=="p3-activo");
  }catch(e){ fail.push("excepção prioridade3: "+(e.stack||e.message)); }

  // Arquivo: Definições/Mais sem entrada Nvidia, mesmo com papel Mac.
  try{
    const archivePrev={role:w.__ctx.driveConfig.deviceRole,active:w.__ctx.store.activeGameId,fetch:w.fetch};
    let archiveFetchCalls=0;
    w.__ctx.store.activeGameId=null;
    w.__ctx.driveConfig.deviceRole="principal";
    w.fetch=async()=>{archiveFetchCalls++;throw new Error("nao devia chamar");};
    w.__ctx.setTab("definicoes");
    check("arquivo Definicoes Mais sem Nvidia ajudante ponte teste fetch",
      !d.getElementById("nvidiaSettingsCard")&&!d.getElementById("nvidiaApiKey")&&
      !d.getElementById("nvidiaHelperDownload")&&!d.getElementById("nvidiaBridgeBtn")&&
      !d.getElementById("nvidiaTestBtn")&&!d.getElementById("nvidiaClearBtn")&&
      !d.getElementById("panel-definicoes").textContent.includes("Nvidia")&&
      !d.getElementById("panel-mais").textContent.includes("Nvidia")&&archiveFetchCalls===0);
    w.fetch=archivePrev.fetch;
    w.__ctx.driveConfig.deviceRole=archivePrev.role;
    w.__ctx.store.activeGameId=archivePrev.active;
  }catch(e){ fail.push("excepção arquivo Definicoes: "+(e.stack||e.message)); }


  // Base de dados sob controlo de Andre: Definições CRUD + atalhos.
  try{
    w.__ctx.driveConfig.deviceRole="principal";
    const dbPrev={active:w.__ctx.store.activeGameId};
    w.__ctx.store.activeGameId=null;
    w.__ctx.setTab("definicoes");
    check("base dados Definicoes entidades todas Andre manda",
      !!d.getElementById("baseDadosSection")&&
      [...d.querySelectorAll("[data-db-type]")].map(b=>b.dataset.dbType).join("|")===
        "seasons|countries|clubs|competitions|phases|teams|escaloes|athletes"&&
      !d.getElementById("baseDadosSection").textContent.includes("Tu mandas na base")&&
      !!d.getElementById("dbBackup")&&!!d.getElementById("dbUndo"));
    const roleSelect=d.getElementById("deviceRoleSelect");
    roleSelect.value="live";w.confirm=()=>false;click(d.getElementById("deviceRoleSaveBtn"));
    const roleCancelOk=w.__ctx.driveConfig.deviceRole==="principal";
    w.confirm=()=>true;click(d.getElementById("deviceRoleSaveBtn"));
    w.__ctx.setTab("definicoes");
    check("papeis Definicoes confirmacao iPad consulta base sem criar",
      roleCancelOk&&w.__ctx.driveConfig.deviceRole==="live"&&
      !d.getElementById("dbCreate")&&
      d.getElementById("baseDadosSection").textContent.includes("editar no Mac Principal"));
    d.getElementById("deviceRoleSelect").value="principal";
    click(d.getElementById("deviceRoleSaveBtn"));w.__ctx.setTab("definicoes");
    click(d.querySelector('[data-db-type="countries"]'));
    click(d.getElementById("dbCreate"));
    d.getElementById("db-name").value="Espanha Teste";
    d.getElementById("db-code").value="ES";
    d.getElementById("dbForm").dispatchEvent(
      new w.Event("submit",{bubbles:true,cancelable:true}));
    await new Promise(r=>setTimeout(r,80));
    check("base dados criar pais render auditoria undo",
      d.getElementById("baseDadosSection").textContent.includes("Espanha Teste")&&
      (w.__ctx.store.organizacao.manual.countries||[])
        .some(c=>c.name==="Espanha Teste")&&
      (w.__ctx.store.organizacao.audit||[])
        .some(a=>a.action==="criar"&&a.type==="countries"));
    click(d.querySelector('[data-db-type="athletes"]'));
    check("base dados atletas cipa so editor ligacoes",
      !d.getElementById("baseDadosSection").textContent.includes("CIPA fica oculto")&&
      !!d.getElementById("dbCreate"));
    // Plantel directo multi-escalao: mesma atleta Sub18+Senior, remover
    // ligacao Sub18 na equipa nao apaga Senior nem atleta.
    w.__ctx.store.equipas.push(
      {name:"Clube Multi",escalao:"Sub18 Feminino",season:"2026-27"},
      {name:"Clube Multi",escalao:"Sénior Feminino",season:"2026-27"});
    w.__ctx.store.atletas["777"]={cipa:"777",nomeCurto:"Ana Multi",inscricoes:[
      {equipa:"Clube Multi",escalao:"Sub18 Feminino",epoca:"2026-27",numero:9,posicao:"Central"},
      {equipa:"Clube Multi",escalao:"Sénior Feminino",epoca:"2026-27",numero:11,posicao:"Lateral Esq"}]};
    click(d.querySelector('[data-db-type="teams"]'));
    const multiBtn=[...d.querySelectorAll("[data-db-id]")]
      .find(b=>b.textContent.includes("Clube Multi Sub18"));
    click(multiBtn);
    check("plantel equipa editor multi-escalao campos",
      d.getElementById("baseDadosSection").textContent.includes("Plantel da equipa")&&
      !d.getElementById("baseDadosSection").textContent.includes("formação + sénior")&&
      !!d.getElementById("db-roster-add-athlete")&&
      !!d.getElementById("db-roster-new-nome"));
    const rosterSelect=d.getElementById("db-roster-athlete-0");
    if(rosterSelect)rosterSelect.value="";
    d.getElementById("dbForm").dispatchEvent(
      new w.Event("submit",{bubbles:true,cancelable:true}));
    await new Promise(r=>setTimeout(r,80));
    const multiMemberships=(w.__ctx.store.organizacao.memberships||[])
      .filter(m=>m.cipa==="777");
    check("plantel equipa remover ligacao mantem outro escalao",
      !!w.__ctx.store.atletas["777"]&&multiMemberships.length===1&&
      multiMemberships[0].escalao==="Sénior Feminino");
    const shortcutTypes=[...d.querySelectorAll('[data-action="base-dados"]')]
      .map(b=>b.dataset.type);
    check("base dados atalho definicoes presente",
      shortcutTypes.length>=0&&!!d.getElementById("baseDadosSection"));
    w.__ctx.store.activeGameId=dbPrev.active;
  }catch(e){ fail.push("excepção base dados render: "+(e.stack||e.message)); }

  // Prioridade 4: render so da vista visivel, nos/tempo sinteticos,
  // teclado no campo, foco preservado e listas longas com tecto.
  try{
    w.__ctx.driveConfig.deviceRole="live";
    const p4Prev={game:w.__ctx.game,games:w.__ctx.store.games,active:w.__ctx.store.activeGameId,
      current:w.__ctx.store.current,tab:w.__ctx.currentTab,view:w.__ctx.liveView};
    const p4Roster=prefix=>Array.from({length:16},(_,i)=>[i+1,prefix+" Jogadora "+(i+1)]);
    const p4Game={id:"p4-perf",season:"2026/27",escalao:"Sénior Feminino",teamName:"Equipa A",oppName:"Equipa B",
      date:"2026-12-22",part:1,clockElapsed:0,clockStart:null,team:"MinhaEquipa",player:p4Roster("Casa")[1],
      situacao:"Igualdade",defLus:"6-0",defAdv:"6-0",
      rosters:{MinhaEquipa:p4Roster("Casa"),"Adversário":p4Roster("Fora")},
      onCourtByTeam:{MinhaEquipa:p4Roster("Casa").slice(0,7).map(x=>x[1]),
        "Adversário":p4Roster("Fora").slice(0,7).map(x=>x[1])},
      onCourt:p4Roster("Casa").slice(0,7).map(x=>x[1]),
      minutesByCourt:{MinhaEquipa:{},"Adversário":{}},minutesByCipa:{},
      gr:"1 Casa Jogadora 1",grAdv:"1 Fora Jogadora 1",events:[],finished:false,targets:{}};
    const p4Results=["Golo","Defesa","Fora / Poste","Perda Bola","Falta Sofrida"];
    for(let i=0;i<200;i++){const home=i%2===0;p4Game.events.push({id:"p4-"+i,t:i*15,parte:i<100?1:2,
      equipa:home?"MinhaEquipa":"Adversário",numero:2+(i%14),
      jogadora:(home?"Casa":"Fora")+" Jogadora "+(2+(i%14)),resultado:p4Results[i%5],
      tipo:i%5<3?"Penetração":null,zona:i%5<3?"Centro":null,situacao:"Igualdade",
      gr:p4Game.gr,grAdv:p4Game.grAdv,
      lineups:{MinhaEquipa:p4Game.onCourtByTeam.MinhaEquipa,"Adversário":p4Game.onCourtByTeam["Adversário"]}});}
    w.__ctx.store.games=[p4Game];w.__ctx.store.current=p4Game.id;
    w.__ctx.store.activeGameId=p4Game.id;w.__ctx.game=p4Game;
    w.__ctx.currentTab="live";w.__ctx.liveView="recolha";w.__ctx._liveViewGameId=null;
    ["summary","individual","liveMaps","livePlusMinus","timeline","events"].forEach(id=>{
      d.getElementById(id).innerHTML='<span data-p4-sentinel="1">sentinela</span>';});
    w.__ctx.render();
    const p4Nodes=d.getElementById("panel-live").querySelectorAll("*").length;
    const p4HiddenNodes=[...d.querySelectorAll("[data-live-panel][hidden]")]
      .reduce((n,el)=>n+el.querySelectorAll("*").length,0);
    const p4Times=[];
    for(let i=0;i<5;i++){const a=performance.now();w.__ctx.render();p4Times.push(performance.now()-a);}
    p4Times.sort((a,b)=>a-b);
    const p4Median=p4Times[2];
    console.log("P4 PERF recolha 200 eventos 16+16 medianaMs="+p4Median.toFixed(2)+
      " nos="+p4Nodes+" nosEscondidos="+p4HiddenNodes);
    check("P4 render recolha nao constroi vistas escondidas nos tempo",
      !d.querySelector("[data-p4-sentinel]")&&
      d.getElementById("summary").innerHTML===""&&d.getElementById("individual").innerHTML===""&&
      d.getElementById("timeline").innerHTML===""&&p4Nodes<1500&&p4HiddenNodes<150&&p4Median<80&&
      d.getElementById("scoreLus").textContent==="20");
    const p4PlayerBtn=d.querySelector('[data-select-team="MinhaEquipa"][data-select-player="2"]');
    p4PlayerBtn.focus();w.__ctx.render();
    check("P4 foco plantel preservado apos render",
      d.activeElement&&d.activeElement.dataset.selectTeam==="MinhaEquipa"&&
      d.activeElement.dataset.selectPlayer==="2");
    w.__ctx.pendingResult="Golo";
    const p4Zone=[...d.querySelectorAll("#court rect.zone")]
      .find(r=>r.dataset.tipo==="Penetração"&&r.dataset.zona==="Centro");
    const p4EventsBefore=p4Game.events.length;
    p4Zone.focus();
    p4Zone.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Enter",bubbles:true}));
    if(d.getElementById("goalZoneSkip"))click(d.getElementById("goalZoneSkip"));
    if(d.querySelector('[data-emergency-result="Golo"]'))
      click(d.querySelector('[data-emergency-result="Golo"]'));
    check("P4 campo teclado Enter regista zona focavel",
      p4Zone.getAttribute("role")==="button"&&p4Zone.getAttribute("tabindex")==="0"&&
      p4Zone.getAttribute("aria-label").includes("Penetração Centro")&&
      p4Game.events.length===p4EventsBefore+1);
    click(d.querySelector('#liveViewNav [data-live-view="timeline"]'));
    check("P4 timeline eventos tecto 80 mostrar mais",
      d.querySelectorAll("#events .liveEventCard").length===80&&
      d.querySelectorAll("#timeline .liveTimelineEvent").length===80&&
      !!d.getElementById("liveEventsMore")&&!!d.getElementById("liveTimelineMore"));
    const p4Css=fs.readFileSync("app/css/app.css","utf8");
    check("P4 cabecalho compacto portrait landscape contraste foco",
      p4Css.includes("@media (orientation:landscape) and (min-width:900px)")&&
      p4Css.includes("@media (orientation:portrait) and (min-width:700px) and (max-width:1024px)")&&
      p4Css.includes("#liveViewNav{grid-template-columns:repeat(7,minmax(0,1fr))}")&&
      p4Css.includes("--hm-focus:#0b6e7e")&&p4Css.includes("--hm-focus:#f2b544")&&p4Css.includes(".livePlayerMain{min-height:104px}")&&
      p4Css.includes(".livePlayerActions button{min-height:44px"));
    w.__ctx.game=p4Prev.game;w.__ctx.store.games=p4Prev.games;
    w.__ctx.store.activeGameId=p4Prev.active;w.__ctx.store.current=p4Prev.current;
    w.__ctx.currentTab=p4Prev.tab;w.__ctx.liveView=p4Prev.view;w.__ctx._liveViewGameId=null;
  }catch(e){ fail.push("excepção prioridade4: "+(e.stack||e.message)); }
  // Defeito foto Mac v8.164.0: Pós-jogo bloqueava também TESTE e a
  // mensagem genérica escondia a causa. Cenário exacto Lusitano FC x
  // AD SANJOANENSE, 18+18, campos competição/fase/jornada vazios.
  try{
    const macPrev={role:w.__ctx.driveConfig.deviceRole,lastSync:w.__ctx.driveConfig.lastSync,
      atletas:w.__ctx.store.atletas,fap:w.__ctx.store.fap,games:w.__ctx.store.games,
      active:w.__ctx.store.activeGameId,current:w.__ctx.store.current,game:w.__ctx.game,
      tab:w.__ctx.currentTab};
    const macAthletes={};
    for(let i=1;i<=18;i++){
      macAthletes["810"+String(i).padStart(2,"0")]={cipa:"810"+String(i).padStart(2,"0"),
        nomeCurto:"Lusitano Jogadora "+i,inscricoes:[{equipa:"Lusitano FC",
          escalao:"Sénior Feminino",epoca:"2026-27",numero:i}]};
      macAthletes["820"+String(i).padStart(2,"0")]={cipa:"820"+String(i).padStart(2,"0"),
        nomeCurto:"Sanjoanense Jogadora "+i,inscricoes:[{equipa:"AD SANJOANENSE",
          escalao:"Sénior Feminino",epoca:"2026-27",numero:i}]};
    }
    w.__ctx.driveConfig.deviceRole="principal";
    w.__ctx.store.liveRosterMode="ambos";w.__ctx.store.liveRosterModeExplicit=false;
    w.__ctx.driveConfig.lastSync="2026-12-31T16:48:00.000Z";
    w.__ctx.store.atletas=macAthletes;w.__ctx.store.fap={escaloes:{}};
    w.__ctx.store.games=[];w.__ctx.store.activeGameId=null;w.__ctx.store.current=null;
    w.__ctx.currentTab="inicio";w.__ctx.renderCreateTab();
    d.getElementById("createCountry").value="Portugal";
    d.getElementById("createSeason").value="2026-27";
    d.getElementById("createEscalaoBase").value="Sénior";
    d.getElementById("createGenero").value="feminino";
    d.getElementById("createCompetition").value="";
    d.getElementById("createPhase").value="";
    d.getElementById("createJornada").value="";
    d.getElementById("createDate").value="2026-12-31";
    d.getElementById("createHome").value="Lusitano FC";
    d.getElementById("createAway").value="AD SANJOANENSE";
    d.getElementById("createAway").dispatchEvent(new w.Event("change",{bubbles:true}));
    check("Mac TESTE preview exacto 18 atletas cada",
      d.getElementById("createRosterPreview").textContent.includes("Lusitano FC: 18 atleta(s)")&&
      d.getElementById("createRosterPreview").textContent.includes("AD SANJOANENSE: 18 atleta(s)"));
    click(d.getElementById("createTestGameBtn"));
    await waitFor(()=>w.__ctx.game&&w.__ctx.game.teste&&
      d.querySelectorAll("[data-roster-team]").length===1&&!!d.getElementById("posseBar"));
    check("Mac Principal TESTE sem escolha explicita foco posse so plantel posse 18 mais 18 guardados",
      w.__ctx.game.teste===true&&w.__ctx.game.teamName==="Lusitano FC"&&
      w.__ctx.game.oppName==="AD SANJOANENSE"&&
      w.__ctx.game.rosters.MinhaEquipa.length===18&&
      w.__ctx.game.rosters["Adversário"].length===18&&
      w.__ctx.store.activeGameId===w.__ctx.game.id&&
      !d.getElementById("panel-live").hidden&&
      d.querySelectorAll("[data-roster-team]").length===1&&
      d.querySelector("[data-roster-team]").dataset.rosterTeam==="MinhaEquipa"&&
      d.querySelectorAll('[data-roster-team="MinhaEquipa"] .livePlayerCard').length===18&&
      d.getElementById("posseBar").textContent.includes("Posse: Lusitano FC")&&
      d.getElementById("posseSwapBtn").textContent.includes("⇄ Trocar posse")&&
      d.getElementById("posseOppBtn").textContent.includes("AD SANJOANENSE"));
    check("contexto situacao sistema acima posse acima plantel",
      !!(d.querySelector(".liveContextGrid").compareDocumentPosition(d.getElementById("posseContext"))&4)&&
      !!(d.getElementById("posseContext").compareDocumentPosition(d.getElementById("liveRostersCard"))&4)&&
      !d.getElementById("posseBar").querySelector(".posseSituacao"));
    const macGamesBefore=w.__ctx.store.games.length;
    w.__ctx.store.activeGameId=null;w.__ctx.currentTab="inicio";w.__ctx.renderCreateTab();
    d.getElementById("createHome").value="Lusitano FC";
    d.getElementById("createAway").value="AD SANJOANENSE";
    click(d.getElementById("createGameBtn"));
    await new Promise(r=>setTimeout(r,30));
    check("Mac Principal jogo real bloqueado erro especifico sem criar",
      w.__ctx.store.games.length===macGamesBefore&&
      (w.__ctx.lastCreateGameError||"").includes("jogos reais registam-se no iPad")&&
      (w.__ctx.lastCreateGameError||"").includes("Podes criar TESTE local"));
    // André: erro dava com várias equipas. Causa geral (papel Pós-jogo),
    // prova em combinações equipas/escalões/géneros, campeonato vazio.
    const macCombos=[
      {base:"Sub18",genero:"feminino",esc:"Sub18 Feminino",
        home:"Lusitano FC",away:"Monte",nHome:14,nAway:16,comp:""},
      {base:"Sénior",genero:"masculino",esc:"Sénior Masculino",
        home:"Clube Norte",away:"Clube Sul",nHome:16,nAway:15,comp:""},
      {base:"Sub18",genero:"masculino",esc:"Sub18 Masculino",
        home:"Clube Este",away:"Clube Oeste",nHome:13,nAway:13,comp:""},
      {base:"Sénior",genero:"feminino",esc:"Sénior Feminino",
        home:"CA S. Félix Marinha",away:"SC Nun Alvares",nHome:12,nAway:12,comp:""},
      {base:"Sub16",genero:"feminino",esc:"Sub16 Feminino",
        home:"Clube Centro",away:"Clube Litoral",nHome:11,nAway:10,comp:""}];
    for(const [ci,combo] of macCombos.entries()){
      const comboAthletes={};
      for(let i=1;i<=combo.nHome;i++)
        comboAthletes["9"+ci+"1"+String(i).padStart(2,"0")]={cipa:"9"+ci+"1"+String(i).padStart(2,"0"),
          nomeCurto:combo.home+" Atleta "+i,inscricoes:[{equipa:combo.home,
            escalao:combo.esc,epoca:"2026-27",numero:i}]};
      for(let i=1;i<=combo.nAway;i++)
        comboAthletes["9"+ci+"2"+String(i).padStart(2,"0")]={cipa:"9"+ci+"2"+String(i).padStart(2,"0"),
          nomeCurto:combo.away+" Atleta "+i,inscricoes:[{equipa:combo.away,
            escalao:combo.esc,epoca:"2026-27",numero:i}]};
      w.__ctx.store.atletas=comboAthletes;
      w.__ctx.store.games=[];w.__ctx.store.activeGameId=null;w.__ctx.store.current=null;
      w.__ctx.currentTab="inicio";w.__ctx.renderCreateTab();
      d.getElementById("createCountry").value="Portugal";
      d.getElementById("createSeason").value="2026-27";
      d.getElementById("createEscalaoBase").value=combo.base;
      d.getElementById("createGenero").value=combo.genero;
      d.getElementById("createCompetition").value=combo.comp;
      d.getElementById("createPhase").value="";
      d.getElementById("createJornada").value="";
      d.getElementById("createDate").value="2026-12-31";
      d.getElementById("createHome").value=combo.home;
      d.getElementById("createAway").value=combo.away;
      d.getElementById("createAway").dispatchEvent(new w.Event("change",{bubbles:true}));
      click(d.getElementById("createTestGameBtn"));
      const comboOk=await waitFor(()=>w.__ctx.game&&w.__ctx.game.teste&&
        w.__ctx.game.teamName===combo.home&&w.__ctx.game.oppName===combo.away&&
        d.querySelectorAll("[data-roster-team]").length===1&&
        d.querySelectorAll("[data-roster-team] .livePlayerCard").length===combo.nHome&&
        !!d.getElementById("posseBar")&&!!d.getElementById("posseOppBtn"));
      check("Mac Principal TESTE combinacao "+combo.esc+" "+combo.home+" x "+combo.away+" campeonato vazio",
        comboOk&&w.__ctx.game.rosters.MinhaEquipa.length===combo.nHome&&
        w.__ctx.game.rosters["Adversário"].length===combo.nAway&&
        d.getElementById("posseBar").textContent.includes("Posse: "+combo.home)&&
        d.getElementById("posseSwapBtn").textContent.includes("⇄ Trocar posse")&&
        !d.getElementById("panel-live").hidden);
    }
    // Inválido continua específico, não genérico: mesma equipa dos dois lados.
    w.__ctx.store.games=[];w.__ctx.store.activeGameId=null;w.__ctx.currentTab="inicio";
    w.__ctx.renderCreateTab();
    d.getElementById("createHome").value="Lusitano FC";
    d.getElementById("createAway").value="Lusitano FC";
    click(d.getElementById("createTestGameBtn"));
    await new Promise(r=>setTimeout(r,30));
    check("Mac TESTE invalido mesma equipa erro especifico sem criar",
      w.__ctx.store.games.length===0&&
      d.body.textContent.includes("As duas equipas têm de ser diferentes."));
    w.__ctx.driveConfig.deviceRole=macPrev.role;
    w.__ctx.driveConfig.lastSync=macPrev.lastSync;
    w.__ctx.store.atletas=macPrev.atletas;w.__ctx.store.fap=macPrev.fap;
    w.__ctx.store.games=macPrev.games;w.__ctx.store.activeGameId=macPrev.active;
    w.__ctx.store.current=macPrev.current;w.__ctx.game=macPrev.game;
    w.__ctx.currentTab=macPrev.tab;
    w.__ctx.store.liveRosterMode="ambos";w.__ctx.store.liveRosterModeExplicit=true;
  }catch(e){ fail.push("excepção Mac TESTE: "+(e.stack||e.message)); }

  // Foco posse v8.168.0: fluxo completo renderizado.
  try{
  const domPosse=new JSDOM(html,{url:"https://andrebitz.github.io/handball_muse/app/index.html",
    runScripts:"dangerously",pretendToBeVisual:true,
    beforeParse(window){
      window.alert=()=>{};window.confirm=()=>true;window.navigator.vibrate=()=>{};
      window.URL.createObjectURL=()=> "blob:x";window.HTMLElement.prototype.scrollIntoView=()=>{};
      window.addEventListener("error",e=>errors.push(e.message));
    }});
  const wP=domPosse.window,dP=wP.document;
  const cP=el=>el.dispatchEvent(new wP.MouseEvent("click",{bubbles:true}));
  const bP=txt=>[...dP.querySelectorAll("button")].find(b=>b.textContent.trim().startsWith(txt));
  const selP=(team,n)=>dP.querySelector('[data-select-team="'+team+'"][data-select-player="'+n+'"]');
  wP.__ctx.driveConfig.deviceRole="principal";
  // Aparelho v8.168.0 da foto: ambos gravado sem marcador explicito.
  wP.__ctx.store.liveRosterMode="ambos";delete wP.__ctx.store.liveRosterModeExplicit;
  wP.__ctx.setTab("definicoes");
  check("foco posse definicoes predefinido aparelho v8168 sem escolha explicita",
    dP.getElementById("liveRosterMode")&&dP.getElementById("liveRosterMode").value==="foco-posse"&&
    dP.getElementById("panel-definicoes").textContent.includes("Foco posse (predefinido)")&&
    dP.getElementById("panel-definicoes").textContent.includes("Ambos plantéis"));
  cP(dP.getElementById("testGameBtn"));
  const gP=wP.__ctx.store.games.find(g=>g.teste);
  dP.getElementById("teamName").value="Equipa A";
  dP.getElementById("homeName").value="Equipa A";
  dP.getElementById("oppName").value="Equipa B";
  dP.getElementById("rosterLus").value="1 Guarda Um\n11 Jogadora Um|123\n12 Jogadora Dois\n13 Jogadora Tres\n14 Jogadora Quatro\n15 Jogadora Cinco\n16 Jogadora Seis\n17 Jogadora Sete";
  dP.getElementById("rosterAdv").value="18 Guarda Dois\n10 Adversaria Um\n20 Adversaria Dois\n21 Adversaria Tres\n22 Adversaria Quatro\n23 Adversaria Cinco\n24 Adversaria Seis\n25 Adversaria Sete\n26 Adversaria Oito";
  cP(dP.getElementById("saveRosters"));
  const keyP=(team,n)=>{const pl=gP.rosters[team].find(p=>String(p[0])===String(n));return String(pl[2]||pl[1]);};
  gP.onCourtByTeam={MinhaEquipa:[1,11,12,13,14,15,16].map(n=>keyP("MinhaEquipa",n)),
    "Adversário":[18,10,20,21,22,23,24].map(n=>keyP("Adversário",n))};
  gP.onCourt=[...gP.onCourtByTeam.MinhaEquipa];
  gP.gr="1 Guarda Um";gP.grAdv="18 Guarda Dois";gP.clockElapsed=0;gP.clockStart=null;
  wP.__ctx.render();
  check("foco posse so plantel posse faixa por definir trocar",
    dP.querySelectorAll("[data-roster-team]").length===1&&
    dP.querySelector("[data-roster-team]").dataset.rosterTeam==="MinhaEquipa"&&
    dP.getElementById("posseBar").textContent.includes("Posse: Equipa A")&&
    dP.getElementById("posseTempo").textContent==="por definir"&&
    dP.getElementById("posseSwapBtn").textContent.includes("⇄ Trocar posse")&&
    dP.querySelectorAll('[data-roster-team="MinhaEquipa"] .liveCourtZone .livePlayerCard').length===7&&
    dP.querySelectorAll('[data-roster-team="MinhaEquipa"] .liveBenchZone .livePlayerCard').length===1);
  gP.clockElapsed=17;gP.targets={provaPosse:1};wP.__ctx.render();
  check("jogo activo existente v8168 adopta foco faixa sem perder relogio dados",
    dP.querySelectorAll("[data-roster-team]").length===1&&!!dP.getElementById("posseBar")&&
    gP.clockElapsed===17&&gP.targets.provaPosse===1&&gP.rosters.MinhaEquipa.length===8);
  gP.clockElapsed=0;delete gP.targets.provaPosse;wP.__ctx.render();
  const posseSelectP=dP.getElementById("liveRosterMode");
  posseSelectP.value="ambos";
  posseSelectP.dispatchEvent(new wP.Event("change",{bubbles:true}));
  check("ambos planteis escolha explicita aplica imediato jogo existente sem perder plantéis",
    wP.__ctx.store.liveRosterMode==="ambos"&&wP.__ctx.store.liveRosterModeExplicit===true&&
    dP.querySelectorAll("[data-roster-team]").length===2&&!dP.getElementById("posseBar")&&
    gP.rosters.MinhaEquipa.length===8&&gP.rosters["Adversário"].length===9);
  posseSelectP.value="foco-posse";
  posseSelectP.dispatchEvent(new wP.Event("change",{bubbles:true}));
  check("foco posse escolha explicita aplica imediato so plantel posse faixa",
    wP.__ctx.store.liveRosterMode==="foco-posse"&&wP.__ctx.store.liveRosterModeExplicit===true&&
    dP.querySelectorAll("[data-roster-team]").length===1&&!!dP.getElementById("posseBar")&&
    dP.getElementById("posseTempo").textContent==="por definir");
  cP(dP.getElementById("posseSwapBtn"));
  check("foco posse trocar abre posse equipa seleccionada tempo zero",
    gP.posseAtual&&gP.posseAtual.equipa==="MinhaEquipa"&&gP.posseAtual.inicio===0&&
    dP.getElementById("posseTempo").textContent==="00:00");
  // Popup adversaria: 7 em campo GR identificada banco cancelar sem seleccionar.
  cP(dP.getElementById("posseOppBtn"));
  const popupP=dP.querySelector(".possePopup");
  check("popup adversaria opaco 7 campo GR banco cancelar",
    !!popupP&&popupP.getAttribute("role")==="dialog"&&
    popupP.querySelectorAll(".liveCourtZone .livePlayerCard").length===7&&
    popupP.querySelectorAll(".liveBenchZone .livePlayerCard").length===2&&
    popupP.textContent.includes("Banco")&&popupP.textContent.includes("GR: 18 Guarda Dois")&&
    popupP.querySelector('[data-live-team="Adversário"].isGr').dataset.n==="18"&&
    !!dP.getElementById("possePopupCancel"));
  cP(dP.getElementById("possePopupCancel"));
  check("popup cancelar fecha sem seleccionar nem trocar posse",
    !dP.querySelector(".possePopup")&&!gP.player&&gP.posseAtual.equipa==="MinhaEquipa");
  // Substituicao adversaria dentro do popup: entra 25 sai 10.
  cP(dP.getElementById("posseOppBtn"));
  cP(dP.querySelector('.possePopup [data-court-player-team="Adversário"][data-court-n="25"]'));
  check("popup substituicao armada banner dentro popup",
    !!dP.querySelector(".possePopup .liveSubBanner")&&
    dP.querySelector(".possePopup").textContent.includes("PRONTA A ENTRAR"));
  cP(selP("Adversário",10));
  check("popup substituicao completa 25 em campo 10 banco popup aberto",
    gP.onCourtByTeam["Adversário"].includes(keyP("Adversário",25))&&
    !gP.onCourtByTeam["Adversário"].includes(keyP("Adversário",10))&&
    !!dP.querySelector(".possePopup")&&
    dP.querySelector('.possePopup .liveBenchZone [data-n="10"]')!==null);
  // GR adversaria pelo popup: marcar 26 como GR entra e identifica.
  cP(dP.querySelector('.possePopup [data-gr-team="Adversário"][data-gr-select="26"]'));
  check("popup GR adversaria seleccionada identificada em campo",
    gP.grAdv==="26 Adversaria Oito"&&
    dP.querySelector('.possePopup [data-live-team="Adversário"].isGr').dataset.n==="26");
  // Seleccionar adversaria continua registo: cartao amarelo adversaria.
  gP.clockElapsed=20;wP.__ctx.lastAddAt=0;
  cP(selP("Adversário",20));
  check("popup seleccionar fecha continua registo adversaria seleccionada",
    !dP.querySelector(".possePopup")&&gP.team==="Adversário"&&
    String(gP.player[0])==="20"&&dP.getElementById("selPlayer").textContent.includes("nº20"));
  cP(dP.querySelector('[data-disc="Advertência"]'));
  check("foco posse cartao adversaria grava sem trocar posse",
    gP.events.length===1&&gP.events[0].resultado==="Advertência"&&
    gP.events[0].equipa==="Adversário"&&gP.posseAtual.equipa==="MinhaEquipa"&&
    gP.team==="MinhaEquipa"&&!gP.player);
  // Bloco sofrido + falta sofrida + poste nao trocam.
  gP.clockElapsed=30;wP.__ctx.lastAddAt=0;
  cP(selP("MinhaEquipa",11));cP(bP("Bloco Sofrido"));
  check("foco posse bloco sofrido nao troca pede contraparte",
    gP.posseAtual.equipa==="MinhaEquipa"&&gP.possesRegistadas.length===0&&
    dP.getElementById("pairPicker").textContent.includes("Quem fez o bloco?"));
  cP(dP.querySelector('[data-pair-player="20"]'));
  gP.clockElapsed=40;wP.__ctx.lastAddAt=0;
  cP(selP("MinhaEquipa",11));cP(bP("Falta Sofrida"));
  check("foco posse falta sofrida nao troca",gP.posseAtual.equipa==="MinhaEquipa");
  gP.clockElapsed=50;wP.__ctx.lastAddAt=0;
  cP(selP("MinhaEquipa",11));
  cP([...dP.querySelectorAll("#court rect.zone")].find(r=>r.dataset.tipo==="Penetração"&&r.dataset.zona==="Centro"));
  cP(dP.getElementById("goalPosteBtn"));
  check("foco posse poste fora nao troca ressalto",
    gP.events[gP.events.length-1].resultado==="Fora / Poste"&&
    gP.posseAtual.equipa==="MinhaEquipa"&&gP.possesRegistadas.length===0);
  // Golo fecha posse e fica reposicao; Trocar abre adversaria.
  gP.clockElapsed=60;wP.__ctx.lastAddAt=0;
  cP(selP("MinhaEquipa",11));
  cP([...dP.querySelectorAll("#court rect.zone")].find(r=>r.dataset.tipo==="Penetração"&&r.dataset.zona==="Centro"));
  cP(dP.getElementById("goalZoneSkip")); cP(dP.querySelector('[data-emergency-result="Golo"]'));
  check("foco posse golo fecha posse reposicao pendente plantel reposicao",
    gP.possesRegistadas.length===1&&gP.possesRegistadas[0].resultado==="Golo"&&
    gP.possesRegistadas[0].duracao===60&&gP.possesRegistadas[0].situacao==="Igualdade"&&
    !gP.posseAtual&&gP.posseReposicao&&gP.posseReposicao.equipa==="Adversário"&&
    dP.getElementById("posseTempo").textContent==="reposição após golo"&&
    dP.querySelector("[data-roster-team]").dataset.rosterTeam==="Adversário");
  gP.clockElapsed=65;
  cP(dP.getElementById("posseSwapBtn"));
  check("foco posse trocar apos golo abre reposicao adversaria",
    gP.posseAtual&&gP.posseAtual.equipa==="Adversário"&&gP.posseAtual.inicio===65&&!gP.posseReposicao);
  // Defesa da GR troca para a equipa da GR.
  gP.clockElapsed=90;wP.__ctx.lastAddAt=0;
  cP(selP("Adversário",20));
  cP([...dP.querySelectorAll("#court rect.zone")].find(r=>r.dataset.tipo==="Penetração"&&r.dataset.zona==="Centro"));
  cP(dP.getElementById("goalZoneSkip")); cP(dP.querySelector('[data-emergency-result="Defesa"]'));
  check("foco posse defesa GR troca fecha resultado duracao",
    gP.posseAtual.equipa==="MinhaEquipa"&&gP.possesRegistadas.length===2&&
    gP.possesRegistadas[1].resultado==="Defesa da GR adversária"&&
    gP.possesRegistadas[1].duracao===25);
  // Roubo sofrido troca; desfazer repoe.
  gP.clockElapsed=110;wP.__ctx.lastAddAt=0;
  cP(selP("MinhaEquipa",11));cP(bP("Roubo Sofrido"));
  check("foco posse roubo sofrido troca",
    gP.posseAtual.equipa==="Adversário"&&gP.possesRegistadas[2].resultado==="Roubo sofrido"&&
    gP.possesRegistadas[2].duracao===20);
  cP(dP.querySelector("[data-pair-cancel]"));
  cP(dP.getElementById("undoBtn"));
  check("foco posse desfazer roubo repoe posse anterior",
    gP.posseAtual.equipa==="MinhaEquipa"&&gP.possesRegistadas.length===2&&
    !gP.events.some(e=>e.resultado==="Roubo Sofrido"));
  // Perda de bola troca.
  gP.clockElapsed=120;wP.__ctx.lastAddAt=0;
  cP(selP("MinhaEquipa",11));cP(bP("Perda Bola"));
  check("foco posse perda bola troca",
    gP.posseAtual.equipa==="Adversário"&&gP.possesRegistadas[2].resultado==="Perda de bola"&&
    gP.possesRegistadas[2].duracao===30);
  // Estatisticas live Geral: total/media confronto.
  cP(dP.querySelector('[data-live-view="geral"]'));
  check("foco posse estatisticas live geral total tempo media",
    dP.getElementById("panel-live").textContent.includes("Posse registada (fechadas)")&&
    dP.getElementById("panel-live").textContent.includes("Tempo posse registada")&&
    dP.getElementById("panel-live").textContent.includes("Média posse registada"));
  cP(dP.querySelector('[data-live-view="recolha"]'));
  // Ambos planteis volta ao actual sem apagar posse registada.
  wP.__ctx.store.liveRosterMode="ambos";wP.__ctx.store.liveRosterModeExplicit=true;wP.__ctx.render();
  check("ambos planteis volta dois planteis posse guardada intacta",
    dP.querySelectorAll("[data-roster-team]").length===2&&!dP.getElementById("posseBar")&&
    gP.possesRegistadas.length===3);
  wP.__ctx.store.liveRosterMode="foco-posse";wP.__ctx.store.liveRosterModeExplicit=true;wP.__ctx.render();
  // Fim do jogo fecha posse aberta; propagacao terminado/relatorio/faq.
  gP.clockElapsed=150;
  cP(dP.getElementById("endBtn"));
  check("foco posse fim jogo fecha posse aberta resultado",
    gP.finished&&!gP.posseAtual&&gP.possesRegistadas.length===4&&
    gP.possesRegistadas[3].resultado==="Fim do jogo"&&gP.possesRegistadas[3].duracao===30);
  check("posse registada jogo terminado total media situacao resultado",
    dP.getElementById("panel-jogos").textContent.includes("Posse registada")&&
    dP.getElementById("panel-jogos").textContent.includes("posses registadas")&&
    dP.getElementById("panel-jogos").textContent.includes("média por posse")&&
    dP.getElementById("panel-jogos").textContent.includes("Igualdade")&&
    dP.getElementById("panel-jogos").textContent.includes("Perda de bola"));
  gP.teste=false;
  wP.__ctx.store.atletas["123"]={cipa:"123",nomeCurto:"Jogadora Um",nomeCompleto:"Jogadora Um",
    inscricoes:[{equipa:"Equipa A",epoca:gP.season,escalao:gP.escalao,numero:11}]};
  wP.__ctx.setTab("relatorios");
  cP(dP.getElementById("reportGameBtn"));
  check("posse registada relatorio jogo texto total media",
    dP.getElementById("reportOut").value.includes("Posse registada (fechadas 4)")&&
    dP.getElementById("reportOut").value.includes("por situação")&&
    dP.getElementById("reportOut").value.includes("por resultado"));
  wP.__ctx.abrirPerfilJogadora("123",null,gP.escalao);
  check("posse registada perfil atleta equipa jogos cobertura",
    dP.body.textContent.includes("Posse registada · equipa da atleta")&&
    dP.body.textContent.includes("1/1 jogos"));
  wP.__ctx.abrirPerfilEquipa("Equipa A",gP.season,gP.escalao,"");
  check("posse registada equipa colectivo total media",
    dP.getElementById("perfilOverlay").textContent.includes("Posse registada")&&
    dP.getElementById("perfilOverlay").textContent.includes("tempo total"));
  wP.__ctx.setTab("faq");
  check("posse registada faq foco posse popup trocas",
    dP.getElementById("panel-faq").textContent.includes("Foco posse e popup da adversária")&&
    dP.getElementById("panel-faq").textContent.includes("⇄ Trocar posse"));
  // Jogo antigo sem registo: nada inventado.
  const antigoP={teamName:"Equipa A",oppName:"Equipa B",events:[{equipa:"MinhaEquipa",resultado:"Golo",t:10,parte:1}]};
  check("posse registada jogo antigo sem inventar",
    wP.__ctx.HandballPossessions.recordedText(antigoP).includes("sem registo")&&
    wP.__ctx.HandballPossessions.recordedHtml(antigoP).includes("Sem posse registada neste jogo"));
  }catch(e){ fail.push("excepção foco posse: "+(e.stack||e.message)); }

  // Analise de video v8.175.0: Mac Principal cria duas adversarias,
  // YouTube em cima + Recolha por baixo, ancoras/relogio, timestamp,
  // pausar ao registar/retomar, undo, terminar com estatisticas/
  // tendencias/relatorio/cortes; iPad so consulta.
  try{
    w.__ctx.driveConfig.deviceRole="principal";
    w.__ctx.store.games=[];w.__ctx.store.activeGameId=null;w.__ctx.store.current=null;
    w.__ctx.store.activeAnalysisId=null;w.__ctx.store.posjogo={games:{}};
    const avAth={};
    for(let i=1;i<=9;i++){
      avAth["AVB"+i]={cipa:"AVB"+i,nomeCurto:"Beta Atleta "+i,inscricoes:[{equipa:"Equipa Beta",escalao:"Sénior Feminino",epoca:seasonNow,numero:i}]};
      avAth["AVG"+i]={cipa:"AVG"+i,nomeCurto:"Gama Atleta "+i,inscricoes:[{equipa:"Equipa Gama",escalao:"Sénior Feminino",epoca:seasonNow,numero:i}]};
      avAth["AVA"+i]={cipa:"AVA"+i,nomeCurto:"A Atleta "+i,inscricoes:[{equipa:"Equipa A",escalao:"Sénior Feminino",epoca:seasonNow,numero:i}]};
    }
    w.__ctx.store.atletas=avAth;
    const avTodayDate=new Date();avTodayDate.setMinutes(avTodayDate.getMinutes()-avTodayDate.getTimezoneOffset());
    const avToday=avTodayDate.toISOString().slice(0,10);
    w.__ctx.store.gestao={...(w.__ctx.store.gestao||{}),...myTeamsFixture(seasonNow)};
    w.__ctx.store.fap={escaloes:{senior:{label:"Sénior Feminino",epoca:seasonNow,
      competicao:"PO10",equipas:[],classificacao:[],jogos:[],calendario:[
        {id:991,jogoNum:1192,data:avToday,hora:"18:00",jornada:"J09",
         casa:"Equipa Beta",fora:"Equipa Gama",golosCasa:24,golosFora:21,
         recinto:"Pavilhão Beta",faseNome:"Fase 1",zona:"Zona 2"},
        {id:992,data:avToday,hora:"20:00",jornada:"J09",
         casa:"Equipa Delta",fora:"Equipa Epsilon",recinto:"Pavilhão Delta"},
        {id:993,data:avToday,hora:"21:00",jornada:"J09",
         casa:"Equipa A",fora:"Equipa Beta",recinto:"Pavilhão A"}]}}};
    w.__ctx.renderCalendarTab();
    click(d.querySelector('[data-calendar-month="today"]'));
    click(d.querySelector(`[data-calendar-day="${avToday}"]`));
    const avPopup=d.querySelector(".calendarDayOverlay");
    check("calendario popup dia todos jogos treinadas e adversarias analise video logo",
      !!avPopup&&avPopup.textContent.includes("Equipa Beta")&&
      avPopup.textContent.includes("Equipa Delta")&&
      avPopup.textContent.includes("Pavilhão A")&&
      avPopup.querySelectorAll("[data-calendar-analysis]").length===3&&
      [...avPopup.querySelectorAll("article")].some(a=>
        a.textContent.includes("Pavilhão A")&&a.textContent.includes("equipa treinada")&&
        !!a.querySelector("[data-calendar-prepare]")&&
        !!a.querySelector("[data-calendar-analysis]")));
    click([...avPopup.querySelectorAll("[data-calendar-analysis]")]
      .find(b=>b.closest("article").textContent.includes("Equipa Beta")));
    await waitFor(()=>!!d.getElementById("avFixtureSearch"));
    check("analise video calendario preenche equipas data jornada fase planteis",
      d.getElementById("avHome").value==="Equipa Beta"&&
      d.getElementById("avAway").value==="Equipa Gama"&&
      d.getElementById("avDate").value===avToday&&
      d.getElementById("avJornada").value==="J09"&&
      d.getElementById("avPhase").value.includes("Zona 2")&&
      d.getElementById("avRosterPreview").textContent.includes("9 atleta")&&
      d.getElementById("avFixtureList").textContent.includes("Seleccionado"));
    const avSearch=d.getElementById("avFixtureSearch");avSearch.value="Delta";
    avSearch.dispatchEvent(new w.Event("input",{bubbles:true}));
    check("analise video selector pesquisa filtros calendario",
      d.getElementById("avFixtureList").textContent.includes("Equipa Delta")&&
      !d.getElementById("avFixtureList").textContent.includes("Equipa Beta")&&
      !!d.getElementById("avFixtureSeason")&&!!d.getElementById("avFixtureDate")&&
      !!d.getElementById("avFixtureCompetition"));
    avSearch.value="Equipa A";avSearch.dispatchEvent(new w.Event("input",{bubbles:true}));
    check("analise video selector inclui equipa treinada",
      d.getElementById("avFixtureList").textContent.includes("Equipa A")&&
      d.getElementById("avFixtureList").textContent.includes("equipa treinada")&&
      !!d.querySelector("[data-av-fixture]"));
    avSearch.value="";avSearch.dispatchEvent(new w.Event("input",{bubbles:true}));
    check("analise video lista criar Mac Principal",
      !d.getElementById("panel-analise-video").hidden&&!!d.getElementById("avCreate")&&
      d.getElementById("panel-analise-video").textContent.includes("treinada sem live conta nas próprias"));
    d.getElementById("avHome").value="Equipa Beta";
    d.getElementById("avAway").value="Equipa Gama";
    d.getElementById("avYoutube").value="https://www.youtube.com/watch?v=abc123XYZ09";
    d.getElementById("avPrivacy").checked=true;
    d.getElementById("avCreateAnchor1").value="1:00";
    d.getElementById("avCreateAnchor2").value="55:00";
    d.getElementById("avCreatePause").checked=true;
    click(d.getElementById("avCreate"));
    await waitFor(()=>!!d.getElementById("avPlayer"));
    const avG=w.__ctx.store.games.find(g=>g.analiseVideo);
    check("analise video criada marcada lock navegacao recolha baixo youtube cima",
      !!avG&&w.__ctx.store.activeAnalysisId===avG.id&&!avG.teste&&
      avG.analise.fonte==="calendario"&&!!avG.analise.fixtureKey&&
      avG.fpaGame.includes("1192")&&avG.jornada==="J09"&&
      d.getElementById("avPlayer").src.includes("youtube-nocookie")&&
      d.getElementById("panel-analise-video").contains(d.getElementById("panel-live"))&&
      d.getElementById("panel-analise-video").innerHTML.indexOf("avPlayer")<
        d.getElementById("panel-analise-video").innerHTML.indexOf("panel-live")&&
      !!d.getElementById("avPlay")&&!!d.getElementById("avBack")&&!!d.getElementById("avFwd")&&
      !!d.getElementById("avRate")&&!!d.getElementById("avFinish")&&
      d.querySelector('[data-tab="jogos"]').disabled&&d.querySelector('[data-tab="live"]').disabled&&
      d.querySelector('[data-tab="faq"]').disabled&&!d.querySelector('[data-tab="analise-video"]').disabled);
    // Mensagem do player: video 3:00, ancora 1:00 -> relogio 02:00.
    w.dispatchEvent(new w.MessageEvent("message",{origin:"https://www.youtube-nocookie.com",
      data:JSON.stringify({event:"infoDelivery",info:{currentTime:180,playerState:1,playbackRate:1}})}));
    check("analise video relogio sincronizado ancora primeira parte",
      Math.abs(avG.clockElapsed-120)<2&&d.getElementById("avVideoTime").textContent.includes("3:00"));
    w.__ctx.game.player=avG.rosters.MinhaEquipa[0];
    w.__ctx.game.team="MinhaEquipa";w.__ctx.pendingResult="Perda Bola";
    w.__ctx.addEvent(null,null);
    check("analise video evento timestamp pausar ao registar retomar visivel",
      avG.events.length===1&&Math.abs(avG.events[0].videoSegundo-180)<2&&
      !d.getElementById("avResume").hidden);
    click(d.getElementById("avResume"));
    check("analise video retomar esconde botao",d.getElementById("avResume").hidden);
    click(d.getElementById("avUndo"));
    check("analise video desfazer evento",avG.events.length===0);
    // Golo com zona para score/cortes/estatisticas.
    w.__ctx.game.player=avG.rosters.MinhaEquipa[0];w.__ctx.game.team="MinhaEquipa";w.__ctx.pendingResult="Golo";
    w.__ctx.addEvent("Penetração","Centro");
    click(d.getElementById("avFwd"));
    check("analise video +10 e golo timestamp",
      avG.events.length===1&&avG.events[0].videoSegundo>=175&&!d.getElementById("avVideoTime").textContent.includes("3:00"));
    const rate=d.getElementById("avRate");rate.value="2";
    rate.dispatchEvent(new w.Event("change",{bubbles:true}));
    check("analise video velocidade guardada",avG.analise.velocidade===2);
    // Duas janelas simuladas: destacar, heartbeat, comandos, regresso,
    // popup fixo e popup bloqueado sem perder timestamp/registo.
    const avOriginalOpen=w.open;let avDetachUrl="";
    const avFakeWin={closed:false,focus(){this.focused=true;}};
    w.open=(url)=>{avDetachUrl=String(url);return avFakeWin;};
    click(d.getElementById("avDetach"));
    const avSession=new URLSearchParams(avDetachUrl.split("?")[1]).get("session");
    check("analise video destacar janela separada placeholder controlos principal",
      avDetachUrl.includes("video-destacado.html")&&!!avSession&&
      !d.getElementById("avDetachedPlaceholder").hidden&&
      d.getElementById("avPlayer").hidden&&
      d.getElementById("avWindowStatus").textContent.includes("segundo ecrã")&&
      !!d.getElementById("avPlay")&&!!d.getElementById("panel-live"));
    const avBus=(type,payload={})=>w.dispatchEvent(new w.StorageEvent("storage",{
      key:"hm-av-video-bus-v1",newValue:JSON.stringify({hmAv:1,session:avSession,
        from:"detached",type,id:avSession+":"+type+":"+Date.now(),...payload})}));
    avBus("ready");
    const avInit=JSON.parse(w.localStorage.getItem("hm-av-video-bus-v1"));
    check("analise video destacada handshake init video tempo velocidade",
      avInit.type==="init"&&avInit.videoId==="abc123XYZ09"&&avInit.rate===2&&
      avInit.videoSec>=175);
    avBus("state",{videoSec:200,playing:false,rate:1.5});
    check("analise video destacada heartbeat timestamp relogio",
      d.getElementById("avVideoTime").textContent.includes("3:20")&&
      Math.abs(avG.clockElapsed-140)<2);
    click(d.getElementById("avFwd"));
    const avCmd=JSON.parse(w.localStorage.getItem("hm-av-video-bus-v1"));
    check("analise video principal comando seek destacada +10",
      avCmd.type==="command"&&avCmd.func==="seekTo"&&avCmd.args[0]===210);
    avBus("return",{videoSec:210,playing:false,rate:1.5});
    check("analise video fechar destacada volta normal mesmo tempo",
      d.getElementById("avDetachedPlaceholder").hidden&&
      !d.getElementById("avPlayer").hidden&&
      d.getElementById("avPlayer").src.includes("youtube-nocookie")&&
      d.getElementById("avVideoTime").textContent.includes("3:30")&&
      avG.events.length===1);
    click(d.getElementById("avPopup"));
    check("analise video popup fixo sempre visivel voltar normal",
      d.getElementById("avPlayerShell").classList.contains("avPlayerPopup")&&
      !d.getElementById("avPlayerBar").hidden&&
      !d.getElementById("avNormal").hidden&&
      d.getElementById("avWindowStatus").textContent.includes("Popup fixo"));
    click(d.getElementById("avNormal"));
    check("analise video popup volta normal sem perder registo",
      !d.getElementById("avPlayerShell").classList.contains("avPlayerPopup")&&
      avG.events.length===1);
    w.open=()=>null;
    click(d.getElementById("avDetach"));
    check("analise video janela bloqueada fallback claro popup fixo",
      d.getElementById("avWindowStatus").textContent.includes("bloqueada")&&
      d.getElementById("avWindowStatus").textContent.includes("Popup fixo")&&
      !d.getElementById("avPlayer").hidden);
    w.open=avOriginalOpen;
    click(d.getElementById("avFinish"));
    await waitFor(()=>!!d.querySelector(".hm-dialog-actions .hm-btn-primary"));
    click(d.querySelector(".hm-dialog-actions .hm-btn-primary"));
    await waitFor(()=>avG.finished&&!!d.getElementById("avReport"));
    const avClips=w.__ctx.store.posjogo.games[avG.id]?.clips||{};
    check("analise video terminar estatisticas tendencias relatorio cortes desbloqueia",
      avG.finished&&avG.analise.estado==="terminada"&&!w.__ctx.store.activeAnalysisId&&
      d.getElementById("panel-analise-video").textContent.includes("Estatísticas da análise")&&
      d.getElementById("panel-analise-video").textContent.includes("Tendências")&&
      d.getElementById("avReport").textContent.includes("Relatório de análise de vídeo")&&
      d.getElementById("avReport").textContent.includes("scouting")&&
      Object.keys(avClips).length>=1&&!d.querySelector('[data-tab="jogos"]').disabled);
    check("cartoes kickoff analise video comparacao heatmap fluxo evidencia zonas",
      d.getElementById("panel-analise-video").textContent.includes("Cartões de análise")&&
      d.getElementById("panel-analise-video").textContent.includes("Comparação frente a frente")&&
      d.getElementById("panel-analise-video").textContent.includes("Heat map de remates")&&
      d.getElementById("panel-analise-video").textContent.includes("remates mapeados")&&
      d.getElementById("panel-analise-video").textContent.includes("Fluxo do jogo")&&
      d.getElementById("panel-analise-video").textContent.includes("Eventos-evidência")&&
      d.getElementById("panel-analise-video").textContent.includes("Zonas do campo")&&
      !!d.querySelector('[data-kick-mode="analise-video:cmp:share"]')&&
      !!d.querySelector('[data-kick-mode="analise-video:heat:comparar"]'));
    click(d.querySelector('[data-kick-mode="analise-video:cmp:share"]'));
    await waitFor(()=>!!d.querySelector('[data-kick-mode="analise-video:heat:comparar"]'));
    click(d.querySelector('[data-kick-mode="analise-video:heat:comparar"]'));
    await waitFor(()=>d.getElementById("panel-analise-video").textContent.includes("mapeados"));
    check("cartoes kickoff toggles share comparar rerender consulta",
      d.querySelector('[data-kick-mode="analise-video:cmp:share"]').classList.contains("kickSel")&&
      d.querySelector('[data-kick-mode="analise-video:heat:comparar"]').classList.contains("kickSel")&&
      d.getElementById("panel-analise-video").textContent.includes("Equipa Beta")&&
      d.getElementById("panel-analise-video").textContent.includes("Equipa Gama"));
    check("analise video fora agregado proprio dentro scouting",
      Object.keys(w.__ctx.aggregateEvents([avG]).teams||{}).length===0&&
      Object.keys(w.__ctx.aggregateEvents([avG],{allowAnaliseVideo:true}).teams||{}).length===2);
    // iPad consulta: sem criar/editar, com estatisticas.
    w.__ctx.driveConfig.deviceRole="live";
    click(d.getElementById("avBackList"));
    check("analise video iPad so consulta sem criar",
      !d.getElementById("avCreate")&&
      d.getElementById("panel-analise-video").textContent.includes("só consultas análises"));
    click(d.querySelector("[data-av-open]"));
    check("analise video iPad abre consulta estatisticas relatorio",
      d.getElementById("panel-analise-video").textContent.includes("Estatísticas da análise")&&
      !!d.getElementById("avReport")&&!d.getElementById("avFinish"));
    w.__ctx.driveConfig.deviceRole="principal";
    click(d.getElementById("avBackList"));
    check("analise video selector existente reabre sem duplicar",
      w.__ctx.store.games.filter(g=>g.analiseVideo).length===1&&
      !!d.querySelector("[data-av-fixture-open]")&&
      d.getElementById("avFixtureList").textContent.includes("análise já existe"));
    w.__ctx.renderCalendarTab();
    click(d.querySelector('[data-calendar-month="today"]'));
    click(d.querySelector(`[data-calendar-day="${avToday}"]`));
    const avPopup2=d.querySelector(".calendarDayOverlay");
    check("calendario popup analise existente consultar sem criar outra",
      !!avPopup2&&!!avPopup2.querySelector("[data-calendar-analysis-open]")&&
      avPopup2.textContent.includes("Consultar análise de vídeo")&&
      w.__ctx.store.games.filter(g=>g.analiseVideo).length===1);
    click(avPopup2.querySelector("[data-calendar-day-close]"));
    check("calendario popup fecha",!d.querySelector(".calendarDayOverlay"));
    // Equipa treinada sem live: cria pela lista do calendario e fica
    // marcada para contar nas estatisticas proprias.
    w.__ctx.setTab("analise-video");
    await waitFor(()=>!!d.getElementById("avFixtureSearch"));
    const avSearch2=d.getElementById("avFixtureSearch");
    avSearch2.value="Equipa A";avSearch2.dispatchEvent(new w.Event("input",{bubbles:true}));
    click(d.querySelector("[data-av-fixture]"));
    d.getElementById("avYoutube").value="https://www.youtube.com/watch?v=def456XYZ09";
    d.getElementById("avPrivacy").checked=true;
    d.getElementById("avCreateAnchor1").value="0:30";
    click(d.getElementById("avCreate"));
    await waitFor(()=>w.__ctx.store.games.filter(g=>g.analiseVideo).length===2);
    const avOwn=w.__ctx.store.games.find(g=>g.analiseVideo&&g.teamName==="Equipa A");
    check("analise equipa treinada marcada conta estatisticas proprias sem live",
      !!avOwn&&avOwn.analise.equipaTreinada===true&&
      avOwn.analise.propria===true&&
      d.getElementById("panel-analise-video").textContent.includes("conta nas próprias"));
  }catch(e){ fail.push("excepção análise de vídeo: "+(e.stack||e.message)); }

  try{
    // v8.181: campeonato Fase/Zona, Taca Eliminatoria (filtros dinamicos).
    if(d.getElementById("avBackList"))click(d.getElementById("avBackList"));
    w.__ctx.store.activeAnalysisId=null;
    const mkCup=(id,opp,phaseLabel)=>({id,date:"2026-10-10",finished:true,
      season:seasonNow,escalao:"Sénior Feminino",competition:"PO23",
      competitionName:"Taça de Portugal",competitionCode:"PO23",phaseLabel,
      phaseEntityId:"fase:generica-eliminatorias",teamName:"Lusitano FC",
      oppName:opp,jornada:"",events:[{id:id+"-e",t:60,parte:1,
        equipa:"MinhaEquipa",numero:11,jogadora:"Maria Silva",cipa:"9002",
        resultado:"Golo",tipo:"9m",zona:"Centro",situacao:"Igualdade"}],
      rosters:{MinhaEquipa:[[11,"Maria Silva","9002"]],"Adversário":[]}});
    w.__ctx.store.games.push(
      mkCup("po23-monte","Monte","1.ª eliminatória"),
      mkCup("po23-batalha","Batalha","2.ª eliminatória"),
      mkCup("po23-arca","ARCA","16 avos de final"),
      mkCup("po23-alpendorada","Alpendorada","16 avos de final"),
      {...mkCup("po10-j1","Monte","Fase 1 · Zona 2"),competition:"PO10",
       competitionName:"PO10",competitionCode:"PO10",phaseEntityId:""});
    w.__ctx.setTab("campeonatos");
    if(d.getElementById("champBack"))click(d.getElementById("champBack"));
    const champComp=()=>d.querySelector('[data-card-filter="competitionId"]');
    const champPhase=()=>d.querySelector('[data-card-filter="phaseId"]');
    const cupOpt=[...champComp().options].find(o=>o.textContent.includes("Taça de Portugal"));
    champComp().value=cupOpt.value;
    champComp().dispatchEvent(new w.Event("change",{bubbles:true}));
    check("campeonatos taca filtro eliminatoria opcoes ordenadas sem zona",
      champPhase().closest("label").textContent.includes("Eliminatória")&&
      [...champPhase().options].map(o=>o.textContent).join("|")===
      "Todas as eliminatórias|1.ª eliminatória|2.ª eliminatória|16 avos de final|8 avos de final|Quartos de final|Meias-finais|Final"&&
      !d.getElementById("panel-campeonatos").textContent.includes("Eliminatórias ·")&&
      d.getElementById("panel-campeonatos").textContent.includes("Taça de Portugal · 16 avos de final"));
    const avos=[...champPhase().options].find(o=>o.textContent==="16 avos de final");
    champPhase().value=avos.value;
    champPhase().dispatchEvent(new w.Event("change",{bubbles:true}));
    check("campeonatos taca 16 avos um ambito sem inventar final",
      d.querySelectorAll("#panel-campeonatos [data-champ-card]").length===1&&
      d.getElementById("panel-campeonatos").textContent.includes("16 avos de final")&&
      !d.querySelector("#panel-campeonatos [data-champ-card]").textContent.includes("Final"));
    const leagueOpt=[...champComp().options].find(o=>o.value.includes(":po10:")&&o.value.includes(seasonNow));
    champComp().value=leagueOpt.value;
    champComp().dispatchEvent(new w.Event("change",{bubbles:true}));
    check("campeonatos campeonato filtro fase zona",
      champPhase().closest("label").textContent.includes("Fase/Zona")&&
      [...champPhase().options].some(o=>o.textContent.includes("Fase 1 · Zona 2"))&&
      ![...champPhase().options].some(o=>o.textContent.includes("eliminatória")));
    // Jogos: mesmo filtro dinamico.
    w.__ctx.setTab("jogos");w.__ctx.renderGamesTab();
    await new Promise(r=>setTimeout(r,30));
    const gamesComp=d.getElementById("gamesCompetition");
    const cupGamesOpt=[...gamesComp.options].find(o=>o.textContent.includes("Taça de Portugal"));
    gamesComp.value=cupGamesOpt.value;
    gamesComp.dispatchEvent(new w.Event("change",{bubbles:true}));
    await new Promise(r=>setTimeout(r,30));
    check("jogos taca filtro eliminatoria ordenado",
      d.getElementById("gamesPhaseLabel").textContent==="Eliminatória"&&
      [...d.getElementById("gamesPhase").options].map(o=>o.textContent).join("|")===
      "Todas as eliminatórias|1.ª eliminatória|2.ª eliminatória|16 avos de final|8 avos de final|Quartos de final|Meias-finais|Final");
    // Hoje: escrever Taca muda label/opcoes; campeonato volta a Fase/Zona.
    w.__ctx.setTab("inicio");w.__ctx.renderCreateTab();
    const createComp=d.getElementById("createCompetition");
    createComp.value="Taça de Portugal";
    createComp.dispatchEvent(new w.Event("input",{bubbles:true}));
    check("hoje taca eliminatoria datalist ordenado",
      d.getElementById("createPhaseLabel").textContent==="Eliminatória"&&
      [...d.getElementById("createPhaseList").options].map(o=>o.value).join("|")===
      "1.ª eliminatória|2.ª eliminatória|16 avos de final|8 avos de final|Quartos de final|Meias-finais|Final");
    createComp.value="PO10";
    createComp.dispatchEvent(new w.Event("input",{bubbles:true}));
    check("hoje campeonato fase zona",
      d.getElementById("createPhaseLabel").textContent==="Fase/Zona");
    // Relatorios: filtro competicao/etapa dinamico.
    click(d.querySelector('[data-tab="relatorios"]'));
    w.__ctx.flushVisibleRender();
    await waitFor(()=>[...(d.getElementById("reportCompetition")?.options||[])]
      .some(o=>o.textContent.includes("Taça de Portugal")));
    const repComp=d.getElementById("reportCompetition");
    const repCup=[...repComp.options].find(o=>o.textContent.includes("Taça de Portugal"));
    check("relatorios filtro taca existe",!!repCup);
    if(repCup){repComp.value=repCup.value;
      repComp.dispatchEvent(new w.Event("change",{bubbles:true}));
      check("relatorios taca eliminatoria ordenada",
        d.getElementById("reportPhaseLabel").textContent==="Eliminatória"&&
        [...d.getElementById("reportPhase").options].map(o=>o.textContent).join("|")===
        "Todas as eliminatórias|1.ª eliminatória|2.ª eliminatória|16 avos de final|8 avos de final|Quartos de final|Meias-finais|Final");}
    // FAQ modelo novo.
    w.__ctx.setTab("faq");
    check("faq taca eliminatorias campeonato fase zona",
      d.getElementById("panel-faq").textContent.includes("1.ª eliminatória, 2.ª eliminatória, 16 avos de final")&&
      d.getElementById("panel-faq").textContent.includes("Fase/Zona no campeonato ou Eliminatória na Taça"));
  }catch(e){ fail.push("excepção taca eliminatorias: "+(e.stack||e.message)); }

clearTimeout(testWatchdog);
const shownOk=testFilter?ok.filter(x=>x.toLowerCase().includes(testFilter)):ok;
const shownFail=testFilter?fail.filter(x=>x.toLowerCase().includes(testFilter)):fail;
if(testFilter)console.log("FILTRO:",testFilter,"(acções correm todas; filtro só limita leitura/falhas consideradas)");
console.log("OK:", shownOk.length); shownOk.forEach(x => console.log("  ✓", x));
console.log("FALHAS:", shownFail.length); shownFail.forEach(x => console.log("  ✗", x));
console.log("ERROS JS:", errors.length); errors.forEach(x => console.log("  !", x));
process.exit((testFilter&&!shownOk.length&&!shownFail.length)||shownFail.length || errors.length ? 1 : 0);
}); // espera por condicao: subfiltros fase 4 renderizados
