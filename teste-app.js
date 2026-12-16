const fs = require("fs");
const { JSDOM } = require("/home/hatch/workspace/.testdeps/node_modules/jsdom");
const APP_DIR = process.env.HOME + "/workspace/handball_muse/app/";
// Fase 2: JSDOM nao executa ES modules/imports. O harness inline o nucleo
// ES transformado (exports/imports removidos, contratos/posses em IIFE para
// espelhar o ambito de modulo) e depois os classicos na ordem de main.mjs.
// Os exports reais sao provados separadamente em teste-core.mjs (Node).
function inlineCore(){
  const read=f=>fs.readFileSync(APP_DIR+"js/"+f,"utf8");
  const strip=s=>s.replace(/^import[^;]+;\s*$/gm,"").replace(/^export\s+/gm,"");
  const main=read("main.mjs");
  const classic=[...main.matchAll(/"([0-9][^"]+\.js)"/g)].map(m=>m[1]);
  const parts=[
    "(()=>{\n"+strip(read("00-contratos-dados.mjs"))+"\n})();",
    strip(read("01-utils-xg.mjs")),
    "(()=>{\n"+strip(read("12-etapa4-posses.mjs"))+"\n})();",
    ...classic.map(read)
  ];
  return parts.map(c=>"<script>"+c+"</"+"script>").join("\n");
}
const html = fs.readFileSync(APP_DIR + "index.html", "utf8")
  .replace(/<link rel="stylesheet"[^>]*>/, "")
  .replace(/<script type="module" src="js\/main\.mjs"><\/script>/, inlineCore);
const errors = [];
const dom = new JSDOM(html, {
  url: "https://andrebitz.github.io/handball_muse/app/index.html",
  runScripts: "dangerously", pretendToBeVisual: true,
  beforeParse(window) {
    window.alert = () => {}; window.confirm = () => true;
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
try {
  check("rodapé v5.9.0", d.body.textContent.includes("v5.9.0"));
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
  check("arranque vazio sem equipas embutidas",
    d.getElementById("panel-inicio").textContent.includes("0") &&
    !d.body.textContent.includes("Preparar jogo de hoje"));
  d.getElementById("createHome").value="Equipa A";
  d.getElementById("createAway").value="Equipa B";
  d.getElementById("createJornada").value="J01";
  click(d.getElementById("createGameBtn"));
  check("criar jogo abre Ao vivo e bloqueia restantes",
    !d.getElementById("panel-live").hidden && d.getElementById("clockBtn").style.display!=="none" &&
    d.querySelector('[data-tab="jogos"]').disabled &&
    d.querySelector('[data-tab="equipas"]').disabled && d.querySelector('[data-tab="mais"]').disabled);
  check("plantéis nascem vazios editáveis",
    d.getElementById("rosterLus").value==="" && d.getElementById("rosterAdv").value==="");
  d.getElementById("rosterLus").value="1 Guarda Um\n11 Jogadora Um\n31 Jogadora Dois";
  d.getElementById("rosterAdv").value="18 Guarda Dois\n10 Jogadora Tres";
  click(d.getElementById("saveRosters"));
  click(d.getElementById("grAdvBtn"));
  click([...d.querySelectorAll("#grAdvGrid button")].find(b => b.textContent.includes("Guarda Dois")));
  check("GR adversária escolhida manualmente", d.getElementById("grAdvBtn").textContent.includes("18 Guarda Dois"));
  click(d.getElementById("grBtn"));
  click(btn("11")); click(btn("Golo"));
  click([...d.querySelectorAll("#court rect.zone")].find(r => r.dataset.tipo === "Penetração" && r.dataset.zona === "Centro"));
  click(btn("Equipa A")); click(btn("31")); click(btn("Defesa"));
  click([...d.querySelectorAll("#court rect.zone")].find(r => r.dataset.tipo === "Ponta" && r.dataset.zona === "Esq"));
  const scorers = d.getElementById("scorers").textContent;
  check("estatística individual GR adversária", scorers.includes("18 Guarda Dois"));
  check("eficácia GR adversária 50%", scorers.includes("50%"));
  check("Pontos GR individual presente", scorers.includes("Pontos GR"));
  const saved = JSON.parse(w.localStorage.getItem("muse_andebol_v2"));
  const evs = saved.games.flatMap(g => g.events);
  check("estatística individual completa", d.getElementById("individual").textContent.includes("Jogadora Um"));
  click([...d.querySelectorAll("[data-ind]")].find(r => r.textContent.includes("Jogadora Um")));
  check("ficha individual por tipo", d.getElementById("individualDetail").textContent.includes("Penetração"));
  click(btn("Equipa A")); click(btn("11")); click(btn("Golo"));
  click([...d.querySelectorAll("#specialShots button")].find(b => b.textContent.trim() === "CA 1ª"));
  check("golo CA conta no marcador", d.getElementById("scoreLus").textContent === "2");
  check("golo CA na timeline", d.getElementById("timeline").textContent.includes("CA 1ª"));
  click(d.getElementById("endBtn"));
  check("fim do jogo desbloqueia e abre Jogos",
    !d.getElementById("panel-jogos").hidden && !d.querySelector('[data-tab="equipas"]').disabled &&
    d.querySelector('[data-tab="live"]').disabled);
  const gs=d.getElementById("gamesSearch");
  check("pesquisa arquivo Jogos presente", !!gs);
  gs.value="equipa b"; gs.dispatchEvent(new w.Event("input",{bubbles:true}));
  check("pesquisa por equipa encontra jogo", d.getElementById("gamesList").textContent.includes("Equipa A"));
  gs.value="zzz-sem-resultado"; gs.dispatchEvent(new w.Event("input",{bubbles:true}));
  check("pesquisa sem resultado esvazia lista", d.getElementById("gamesList").textContent.includes("Sem jogos nestes filtros"));
  gs.value="J01"; gs.dispatchEvent(new w.Event("input",{bubbles:true}));
  check("pesquisa por jornada encontra jogo", d.getElementById("gamesList").textContent.includes("Equipa A"));
  click(d.querySelector(".gameCard"));
  check("página jogo abas internas Resumo Jogadoras Mapas Eventos FAP",
    [...d.querySelectorAll("[data-game-tab]")].map(b=>b.textContent).join("|")==="Resumo|Jogadoras|Mapas|Eventos|FAP" &&
    !d.querySelector('[data-game-section="resumo"]').hidden &&
    d.querySelector('[data-game-section="mapas"]').hidden);
  click(d.querySelector('[data-game-tab="mapas"]'));
  check("aba Mapas mostra mapa e esconde resumo",
    !d.querySelector('[data-game-section="mapas"]').hidden &&
    d.querySelector('[data-game-section="resumo"]').hidden &&
    d.querySelector('[data-game-section="mapas"]').textContent.includes("Mapa de remates Equipa A") &&
    d.querySelector('[data-game-section="mapas"]').textContent.includes("Mapa de remates Equipa B") &&
    d.querySelector('[data-game-section="mapas"]').textContent.includes("Sem zona da baliza registada"));
  check("relatório acessível dentro do jogo", !!d.getElementById("gameReportBtn"));
  click(d.getElementById("gameReportBtn"));
  check("relatório do jogo abre Relatórios via Mais",
    !d.getElementById("panel-relatorios").hidden &&
    d.querySelector('[data-tab="mais"]').classList.contains("sel"));
  click(d.querySelector('[data-tab="equipas"]'));
  check("acumulado equipas visível", d.getElementById("panel-equipas").textContent.includes("Equipa A"));
  check("navegação principal tem 5 entradas fixas",
    [...d.querySelectorAll("#tabNav .tabBtn")].map(b=>b.textContent.replace(" 🔒","")).join("|")==="Hoje|Ao vivo|Jogos|Equipas|Mais");
  click(d.querySelector('[data-tab="mais"]'));
  check("Mais contém Atletas Relatórios Treino Definições",
    ["Atletas","Relatórios","Treino / Foco","Definições"].every(x=>d.getElementById("panel-mais").textContent.includes(x)));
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
    !!snap && !!snap.savedAt && snap.toVersion==="v5.9.0" &&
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
    d3.getElementById("panel-inicio").textContent.includes("Jogos reais na base") &&
    d3.getElementById("panel-inicio").textContent.includes("2 vazio(s) por terminar") &&
    d3.getElementById("panel-inicio").textContent.includes("Não sincronizes com a Drive antes de apagar"));
  click3(d3.querySelector('[data-tab="jogos"]'));
  const emptyBtns=[...d3.querySelectorAll("[data-delete-empty-game]")];
  check("Apagar jogo vazio só em jogos com 0 eventos",
    emptyBtns.map(b=>b.dataset.deleteEmptyGame).sort().join(",")==="casca1,casca2,teste-vazio" &&
    d3.querySelectorAll("[data-delete-test]").length===1 &&
    d3.querySelector("[data-delete-test]").dataset.deleteTest==="teste-eventos");
  check("aviso na lista Jogos para não sincronizar cascas",
    d3.getElementById("emptyGamesWarning").textContent.includes("Não sincronizes com a Drive antes de os apagar"));
  w3.__confirmCalls=0;
  click3(emptyBtns.find(b=>b.dataset.deleteEmptyGame==="casca1"));
  let saved3=JSON.parse(w3.localStorage.getItem("muse_andebol_v2"));
  check("apagar casca pede dupla confirmação e deixa tombstone",
    w3.__confirmCalls===2 && !saved3.games.some(g=>g.id==="casca1") &&
    !!saved3.deletedGames.casca1 && saved3.games.some(g=>g.id==="casca2") &&
    saved3.games.some(g=>g.id==="real1"));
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
  dom4.window.syncDriveDatabase(true);
  click3([...d3.querySelectorAll("[data-delete-empty-game]")].find(b=>b.dataset.deleteEmptyGame==="casca2"));
  saved3=JSON.parse(w3.localStorage.getItem("muse_andebol_v2"));
  check("segunda casca apagada e aviso desaparece",
    !saved3.games.some(g=>g.id==="casca2") && !!saved3.deletedGames.casca2 &&
    d3.getElementById("emptyGamesWarning").textContent.trim()==="");
  check("posses estimadas com duração média de ataque",
    w.possessionText({teamName:"Equipa A",oppName:"Equipa B",events:[
      {t:0,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"Penetração",zona:"Centro"},
      {t:30,parte:1,equipa:"Adversário",resultado:"Time-out"},
      {t:40,parte:1,equipa:"Adversário",resultado:"Perda Bola"},
      {t:70,parte:1,equipa:"MinhaEquipa",resultado:"Defesa",tipo:"9m",zona:"Centro"}]})
      .includes("ataque médio 20s"));
  const linked=w.HandballPossessions.stats({teamName:"Equipa A",oppName:"Equipa B",events:[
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
    w.HandballPossessions.html({teamName:"Equipa A",oppName:"Equipa B",events:[
      {t:10,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"Penetração",zona:"Centro"},
      {t:40,parte:1,equipa:"Adversário",resultado:"Perda Bola"}]})
      .includes("Equipa A") &&
    w.HandballPossessions.html({teamName:"Equipa A",oppName:"Equipa B",events:[
      {t:10,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"Penetração",zona:"Centro"},
      {t:40,parte:1,equipa:"Adversário",resultado:"Perda Bola"}]})
      .includes("Denominadores: golos / posses ligadas"));
  check("cobertura assinala dados antigos Sheets incompletos",
    w.HandballPossessions.text({teamName:"Equipa A",oppName:"Equipa B",events:[
      {t:150,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"Penetração",zona:"Centro",fonte:"Sheets"}]})
      .includes("fonte Sheets antiga"));
  check("modulo posses encapsulado com interface congelada e helpers privados",
    Object.isFrozen(w.HandballPossessions) && typeof w.HandballPossessions.stats==="function" &&
    typeof w.buildPossessions==="undefined" && w.HandballModules["12-etapa4-posses.mjs"].includes("HandballPossessions"));
  // Fase 1 camadas: contratos versionados com fixtures sintéticas.
  const HC=w.HandballContracts;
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
  check("schema IndexedDB v2 tem índices época escalão equipa jogo CIPA",
    HC.IDB_SCHEMA.version===2 &&
    ["season","escalao","teamName","jornada"].every(i=>HC.IDB_SCHEMA.stores.games.indexes.includes(i)) &&
    ["gameId","cipa","season","escalao","teamName"].every(i=>HC.IDB_SCHEMA.stores.events.indexes.includes(i)) &&
    HC.IDB_SCHEMA.stores.athletes.indexes.includes("cipa") &&
    !!HC.IDB_SCHEMA.stores.kv && Object.isFrozen(HC));
  check("store guardado leva contratos e evento novo origem app",
    JSON.parse(w.localStorage.getItem("muse_andebol_v2")).schemaVersion===1 &&
    evs.every(e=>e.schemaVersion===1&&e.origem==="app"&&e.confiancaScore>0));
  click(d.querySelector('[data-tab="mais"]')); click(d.querySelector('[data-mais-tab="definicoes"]'));
  const fmd=d.getElementById("fastModeDefault");
  check("modo rápido por defeito configurável nas Definições", !!fmd);
  fmd.checked=true; fmd.dispatchEvent(new w.Event("change",{bubbles:true}));
  check("preferência modo rápido guardada", JSON.parse(w.localStorage.getItem("muse_andebol_v2")).fastModeDefault===true);
  check("jogo novo nasce em modo rápido se defeito ligado", w.newGame("Teste rápido").fastMode===true);
  check("zona baliza e jogada desligadas por defeito",
    d.getElementById("goalZoneEnabled").checked===false && d.getElementById("playEnabled").checked===false);
  d.getElementById("goalZoneEnabled").checked=true;
  d.getElementById("goalZoneEnabled").dispatchEvent(new w.Event("change",{bubbles:true}));
  d.getElementById("playEnabled").checked=true;
  d.getElementById("playEnabled").dispatchEvent(new w.Event("change",{bubbles:true}));
  d.getElementById("playsList").value="Jogada Um\nJogada Dois";
  click(d.getElementById("playsSaveBtn"));
  click(d.querySelector('[data-tab="inicio"]'));
  d.getElementById("createHome").value="Equipa A"; d.getElementById("createAway").value="Equipa B";
  click(d.getElementById("createGameBtn"));
  d.getElementById("rosterLus").value="11 Jogadora Um"; d.getElementById("rosterAdv").value="10 Jogadora Tres";
  click(d.getElementById("saveRosters"));
  check("jogada opcional aparece no Ao vivo", d.getElementById("playPicker").textContent.includes("Jogada Um"));
  click([...d.querySelectorAll("[data-play]")].find(b=>b.dataset.play==="Jogada Um"));
  click(btn("11")); click(btn("Golo"));
  click([...d.querySelectorAll("#court rect.zone")].find(r=>r.dataset.tipo==="Penetração"&&r.dataset.zona==="Centro"));
  check("zona baliza pede toque opcional só remate enquadrado", !!d.querySelector('[data-goal-zone="Alto Esq"]') && !!d.getElementById("goalZoneSkip"));
  click(d.querySelector('[data-goal-zone="Alto Esq"]'));
  const evExtra=JSON.parse(w.localStorage.getItem("muse_andebol_v2")).games.flatMap(g=>g.events).find(e=>e.zonaBaliza==="Alto Esq");
  check("evento guarda zona baliza e jogada", !!evExtra && evExtra.jogada==="Jogada Um" && evExtra.resultado==="Golo");
  check("voz indisponivel tem fallback claro sem substituir toque",
    d.getElementById("voiceBtn").disabled &&
    d.getElementById("voiceStatus").textContent.includes("iOS/Safari") &&
    d.getElementById("voiceStatus").textContent.includes("toque continua completo"));
  const voiceCmd=w.parseVoiceCommand("onze golo penetração centro");
  check("voz interpreta numero resultado tipo e zona",
    voiceCmd.valid && voiceCmd.numero===11 && voiceCmd.resultado==="Golo" &&
    voiceCmd.tipo==="Penetração" && voiceCmd.zona==="Centro");
  const eventsBeforeVoice=JSON.parse(w.localStorage.getItem("muse_andebol_v2")).games.flatMap(g=>g.events).length;
  d.getElementById("goalZoneEnabled").checked=false;
  d.getElementById("goalZoneEnabled").dispatchEvent(new w.Event("change",{bubbles:true}));
  w.showVoicePreview("onze defesa penetração centro");
  check("voz mostra transcricao e nao grava antes de confirmar",
    d.getElementById("voiceTranscript").textContent.includes("onze defesa") &&
    d.getElementById("voiceParsed").textContent.includes("Confirma visualmente") &&
    JSON.parse(w.localStorage.getItem("muse_andebol_v2")).games.flatMap(g=>g.events).length===eventsBeforeVoice);
  click(d.getElementById("voiceConfirmBtn"));
  check("voz so grava apos confirmacao visual",
    JSON.parse(w.localStorage.getItem("muse_andebol_v2")).games.flatMap(g=>g.events).length===eventsBeforeVoice+1);
  const badVoice=w.showVoicePreview("noventa e nove golo");
  check("voz incompleta nao pode confirmar",
    !badVoice.valid && d.getElementById("voiceConfirmBtn").disabled &&
    d.getElementById("voiceParsed").textContent.includes("Não gravei nada"));
  click(d.getElementById("voiceCancelBtn"));

  check("video YouTube abre no segundo do evento com desfasamento",
    w.videoUrlAt({videoUrl:"https://www.youtube.com/watch?v=abc123",videoOffsetSeconds:750},{t:60},5).includes("t=805"));
  check("video generico usa fragmento e rejeita link invalido",
    w.videoUrlAt({videoUrl:"https://example.com/jogo.mp4",videoOffsetSeconds:0},{t:125},5).endsWith("#t=120") &&
    w.validVideoUrl("javascript:alert(1)")==="");
  check("clips filtram por jogadora resultado e tipo",
    w.clipEvents({events:[
      {t:10,parte:1,equipa:"MinhaEquipa",jogadora:"Jogadora Um",resultado:"Golo",tipo:"Penetração"},
      {t:20,parte:1,equipa:"MinhaEquipa",jogadora:"Jogadora Dois",resultado:"Golo",tipo:"Ponta"},
      {t:30,parte:1,equipa:"Adversário",jogadora:"Jogadora Tres",resultado:"Defesa",tipo:"Penetração"}]},
      {jogadora:"Jogadora Um",resultado:"Golo",tipo:"Penetração"}).length===1);
  const sessGame=JSON.parse(w.localStorage.getItem("muse_andebol_v2")).games.find(g=>g.events.length);
  const sess=JSON.parse(w.sessionContent(sessGame));
  check("sessao segundo registador tem schema codigo e mesmo jogo",
    sess.schema==="handball_muse_session" && sess.code===w.sessionCode(sessGame) && sess.game.id===sessGame.id);
  const beforeMerge=sessGame.events.length;
  const dup=JSON.parse(JSON.stringify(sess));
  dup.game.events.push({id:"ev-segundo",t:180,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",resultado:"Perda Bola",situacao:"Igualdade"});
  const mergeRes=w.mergeSessionGame(dup);
  const mergeRes2=w.mergeSessionGame(JSON.parse(JSON.stringify(dup)));
  check("fusao sessao adiciona novo e nao duplica ao repetir",
    mergeRes.added===1 && mergeRes2.added===0 &&
    JSON.parse(w.localStorage.getItem("muse_andebol_v2")).games.find(g=>g.id===sessGame.id).events.length>=beforeMerge);
  w.abrirJogo(sessGame.id);
  click(d.querySelector('[data-game-tab="eventos"]'));
  check("pagina jogo Eventos tem video clips e segundo registador",
    !!d.getElementById("videoUrlInput") && !!d.getElementById("clipJogadora") &&
    !!d.getElementById("sessionExportBtn") &&
    d.querySelector('[data-game-section="eventos"]').textContent.includes("Sem servidor próprio não há tempo real seguro"));
  d.getElementById("videoUrlInput").value="https://youtu.be/abc123";
  d.getElementById("videoOffsetInput").value="12:30";
  click(d.getElementById("videoSaveBtn"));
  const savedVideo=JSON.parse(w.localStorage.getItem("muse_andebol_v2")).games.find(g=>g.id===sessGame.id);
  check("link video e desfasamento guardados no jogo para Drive",
    savedVideo.videoUrl.includes("youtu.be/abc123") && savedVideo.videoOffsetSeconds===750 &&
    d.getElementById("clipList").innerHTML.includes("t="));
  w.fecharPerfil();
  click(d.getElementById("endBtn"));
  click(d.querySelector('[data-tab="mais"]')); click(d.querySelector('[data-mais-tab="treino"]'));
  check("treino tem sessao presenca carga e historico separados por escalao",
    d.getElementById("panel-treino").textContent.includes("Sessões de treino e carga") &&
    d.getElementById("panel-treino").textContent.includes("Sénior e Sub18 sempre separados"));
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
  const savedTraining=JSON.parse(w.localStorage.getItem("muse_andebol_v2")).treinos[0];
  check("sessao treino guarda presenca RPE minutos e carga total",
    savedTraining.escalao==="Sénior Feminino" && savedTraining.teamName==="Equipa A" &&
    savedTraining.presencas.some(x=>x.nome==="Jogadora Um"&&x.presente&&x.carga===7&&x.duracaoMin===70&&x.cargaTotal===490) &&
    d.getElementById("panel-treino").textContent.includes("carga total acumulada 1240"));
  check("historico carga atleta por escalao sem misturar Sub18",
    w.trainingStatsForAthlete("","Jogadora Um","Sénior Feminino").load===490 &&
    w.trainingStatsForAthlete("","Jogadora Um","Sub18 Feminino").total===0 &&
    w.trainingHistoryHtml("","Jogadora Um","Sénior Feminino").includes("Minutos de carga"));
  check("botão Sincronizar Drive visível", !!d.getElementById("driveBtn") && d.getElementById("driveBtn").textContent.includes("Sincronizar Drive"));
  check("secção Google Drive presente", d.body.textContent.includes("Google Drive — base de dados handballmuse"));
  d.getElementById("driveClientId").value = "123456789-abc123.apps.googleusercontent.com";
  d.getElementById("driveApiKey").value = "AIzaTeste12345678901234567890";
  click(d.getElementById("driveSaveConfigBtn"));
  const driveCfg = JSON.parse(w.localStorage.getItem("muse_andebol_drive_v1"));
  check("configuração Drive guardada no aparelho", driveCfg.clientId.endsWith(".apps.googleusercontent.com") && driveCfg.apiKey.startsWith("AIza"));
  check("estado Drive pede escolher pasta", d.getElementById("driveStatus").textContent.includes("escolher a pasta"));
  check("grAdv guardado nos eventos", evs.every(e => e.grAdv === "18 Guarda Dois"));
} catch (e) { fail.push("excepção: " + e.message); }
setTimeout(()=>{
  try{
    const w3alerts=globalThis.__w3alerts||[];
    check("sync bloqueado enquanto houver casca vazia por terminar",
      w3alerts.some(m=>m.includes("Sincronização parada")));
  }catch(e){ fail.push("excepção sync guard: "+e.message); }
console.log("OK:", ok.length); ok.forEach(x => console.log("  ✓", x));
console.log("FALHAS:", fail.length); fail.forEach(x => console.log("  ✗", x));
console.log("ERROS JS:", errors.length); errors.forEach(x => console.log("  !", x));
process.exit(fail.length || errors.length ? 1 : 0);
},50);
