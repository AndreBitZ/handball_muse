const fs = require("fs");
const { JSDOM } = require("/home/hatch/workspace/.testdeps/node_modules/jsdom");
const APP_DIR = process.env.HOME + "/workspace/handball_muse/app/";
const html = fs.readFileSync(APP_DIR + "index.html", "utf8")
  .replace(/<link rel="stylesheet"[^>]*>/, "")
  .replace(/<script src="js\/([^"]+)"><\/script>/g,
    (m, f) => "<script>" + fs.readFileSync(APP_DIR + "js/" + f, "utf8") + "</" + "script>");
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
  check("rodapé v5.1.0", d.body.textContent.includes("v5.1.0"));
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
    d.querySelector('[data-tab="equipas"]').disabled && d.querySelector('[data-tab="jogadoras"]').disabled);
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
  click(d.querySelector('[data-tab="equipas"]'));
  check("acumulado equipas visível", d.getElementById("panel-equipas").textContent.includes("Equipa A"));
  click(d.querySelector('[data-tab="jogadoras"]'));
  check("acumulado jogadoras visível", d.getElementById("panel-jogadoras").textContent.includes("Jogadora Um"));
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
    !!snap && !!snap.savedAt && snap.toVersion==="v5.1.0" &&
    JSON.parse(snap.raw).games[0].events[0].resultado==="Golo");
  check("posses estimadas com duração média de ataque",
    w.possessionText({teamName:"Equipa A",oppName:"Equipa B",events:[
      {t:0,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"Penetração",zona:"Centro"},
      {t:30,parte:1,equipa:"Adversário",resultado:"Time-out"},
      {t:40,parte:1,equipa:"Adversário",resultado:"Perda Bola"},
      {t:70,parte:1,equipa:"MinhaEquipa",resultado:"Defesa",tipo:"9m",zona:"Centro"}]})
      .includes("ataque médio 20s"));
  click(d.querySelector('[data-tab="definicoes"]'));
  const fmd=d.getElementById("fastModeDefault");
  check("modo rápido por defeito configurável nas Definições", !!fmd);
  fmd.checked=true; fmd.dispatchEvent(new w.Event("change",{bubbles:true}));
  check("preferência modo rápido guardada", JSON.parse(w.localStorage.getItem("muse_andebol_v2")).fastModeDefault===true);
  check("jogo novo nasce em modo rápido se defeito ligado", w.newGame("Teste rápido").fastMode===true);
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
console.log("OK:", ok.length); ok.forEach(x => console.log("  ✓", x));
console.log("FALHAS:", fail.length); fail.forEach(x => console.log("  ✗", x));
console.log("ERROS JS:", errors.length); errors.forEach(x => console.log("  !", x));
process.exit(fail.length || errors.length ? 1 : 0);
