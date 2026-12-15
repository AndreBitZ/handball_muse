const fs = require("fs");
const { JSDOM } = require("/home/hatch/workspace/.testdeps/node_modules/jsdom");
const html = fs.readFileSync(process.env.HOME + "/workspace/handball_muse/app/index.html", "utf8");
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
  check("rodapé v1.4.1", d.body.textContent.includes("v1.4.1"));
  check("Ao vivo bloqueado sem jogo activo", d.querySelector('[data-tab="live"]').disabled);
  check("Criar jogo desbloqueado sem jogo activo", !d.querySelector('[data-tab="inicio"]').disabled);
  check("controlos ao vivo escondidos fora da aba Ao vivo",
    d.getElementById("clockBtn").style.display==="none" &&
    d.getElementById("endBtn").style.display==="none" &&
    d.getElementById("clock").style.display==="none" &&
    d.getElementById("driveBtn").style.display!=="none");
  click(d.getElementById("prepareTodayBtn"));
  check("criar/preparar abre Ao vivo e bloqueia restantes",
    !d.getElementById("panel-live").hidden && d.getElementById("clockBtn").style.display!=="none" &&
    d.querySelector('[data-tab="jogos"]').disabled &&
    d.querySelector('[data-tab="equipas"]').disabled && d.querySelector('[data-tab="jogadoras"]').disabled);
  // Escolher GR adversária: percorrer plantel até 18 Mariana Oliveira
  click(d.getElementById("grAdvBtn"));
  click([...d.querySelectorAll("#grAdvGrid button")].find(b => b.textContent.includes("Mariana")));
  check("GR adversária escolhida manualmente", d.getElementById("grAdvBtn").textContent.includes("18 Mariana Oliveira"));
  click(d.getElementById("grBtn")); // Gabriella
  // Golo Lusitano contra essa GR
  click(btn("11")); click(btn("Golo"));
  click([...d.querySelectorAll("#court rect.zone")].find(r => r.dataset.tipo === "Penetração" && r.dataset.zona === "Centro"));
  // Defesa da GR adversária a remate do Lusitano
  click(btn("Lusitano")); click(btn("31")); click(btn("Defesa"));
  click([...d.querySelectorAll("#court rect.zone")].find(r => r.dataset.tipo === "Ponta" && r.dataset.zona === "Esq"));
  const scorers = d.getElementById("scorers").textContent;
  check("estatística individual GR adversária", scorers.includes("18 Mariana Oliveira"));
  check("eficácia GR adversária 50%", scorers.includes("50%"));
  check("Pontos GR individual presente", scorers.includes("Pontos GR"));
  const saved = JSON.parse(w.localStorage.getItem(Object.keys(w.localStorage)[0]));
  const evs = saved.games.flatMap(g => g.events);
  check("estatística individual completa", d.getElementById("individual").textContent.includes("Mafalda"));
  click([...d.querySelectorAll("[data-ind]")].find(r => r.textContent.includes("Mafalda")));
  check("ficha individual por tipo", d.getElementById("individualDetail").textContent.includes("Penetração"));
  click(btn("Lusitano")); click(btn("11")); click(btn("Golo"));
  click([...d.querySelectorAll("#specialShots button")].find(b => b.textContent.trim() === "CA 1ª"));
  console.log("DEBUG score", d.getElementById("scoreLus").textContent, d.getElementById("scoreAdv").textContent);
  console.log("DEBUG timeline", d.getElementById("timeline").textContent.slice(0,300));
  check("golo CA conta no marcador", d.getElementById("scoreLus").textContent === "2");
  check("golo CA na timeline", d.getElementById("timeline").textContent.includes("CA 1ª"));
  click(d.getElementById("endBtn"));
  check("fim do jogo desbloqueia e abre Jogos",
    !d.getElementById("panel-jogos").hidden && !d.querySelector('[data-tab="equipas"]').disabled &&
    d.querySelector('[data-tab="live"]').disabled);
  click(d.querySelector('[data-tab="equipas"]'));
  check("acumulado equipas visível", d.getElementById("panel-equipas").textContent.includes("Lusitano FC"));
  click(d.querySelector('[data-tab="jogadoras"]'));
  check("acumulado jogadoras visível", d.getElementById("panel-jogadoras").textContent.includes("Mafalda Mota"));
  click(d.querySelector('[data-tab="inicio"]'));
  check("aba criar jogo com catálogo", d.getElementById("panel-inicio").textContent.includes("Criar jogo e abrir Ao vivo"));
  d.getElementById("createJornada").value="J08";
  click(d.getElementById("createGameBtn"));
  check("criar jogo do catálogo abre Ao vivo bloqueado",
    !d.getElementById("panel-live").hidden && d.querySelector('[data-tab="inicio"]').disabled);
  click(d.getElementById("exitLiveBtn"));
  check("saída de emergência desbloqueia sem terminar",
    !d.getElementById("panel-inicio").hidden && !d.querySelector('[data-tab="jogos"]').disabled);
  click(d.querySelector('[data-tab="jogos"]'));
  click(d.querySelector("[data-resume-game]"));
  check("retomar jogo por terminar volta ao Ao vivo bloqueado",
    !d.getElementById("panel-live").hidden && d.querySelector('[data-tab="jogadoras"]').disabled);
  click(d.getElementById("endBtn"));
  click(d.getElementById("prepareSub18Btn"));
  check("jogo Sub18 criado", d.body.textContent.includes("Lusitano Sub18"));
  check("botão equipa Sub18", d.getElementById("teamLus").textContent === "Lusitano Sub18");
  check("plantel Sub18 Lusitano oficial", d.getElementById("rosterLus").value.includes("53 Carlota Goncalves")
    && d.getElementById("rosterLus").value.includes("88 Lia Veiros")
    && d.getElementById("rosterLus").value.trim().split("\n").length === 11);
  check("plantel Sub18 Monte oficial", d.getElementById("rosterAdv").value.includes("77 Maria Tavares")
    && d.getElementById("rosterAdv").value.includes("99 Ana Rocha")
    && d.getElementById("rosterAdv").value.trim().split("\n").length === 11);
  // Caso jogo Sub18 de hoje já existente, sem eventos e com plantéis vazios:
  // carregar outra vez em Preparar tem de preencher os plantéis oficiais.
  const today = new Date().toISOString().slice(0,10);
  const emptySub18 = {id:"sub18vazio", name:"ACD Monte x Lusitano Sub18 — J9", date:today,
    homeName:"Lusitano Sub18", oppName:"ACD Monte",
    rosters:{Lusitano:[], "Adversário":[]}, events:[], team:"Lusitano", player:null,
    situacao:"Igualdade", situacaoManual:false, gr:null, grAdv:null,
    clockStart:null, clockElapsed:0, part:1, defLus:"6-0", defAdv:"6-0", courtFlip:false};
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
        JSON.stringify({games:[emptySub18], current:"sub18vazio"}));
    }
  });
  const d2 = dom2.window.document;
  d2.getElementById("prepareSub18Btn").dispatchEvent(
    new dom2.window.MouseEvent("click", { bubbles: true }));
  check("jogo Sub18 vazio existente recebe plantéis",
    d2.getElementById("rosterLus").value.includes("6 Maria Leao")
    && d2.getElementById("rosterAdv").value.includes("1 Joana Tavares"));
  const saved2 = JSON.parse(dom2.window.localStorage.getItem("muse_andebol_v2"));
  check("sem duplicar jogo Sub18 vazio", saved2.games.length === 1
    && saved2.games[0].rosters.Lusitano.length === 11
    && saved2.games[0].rosters["Adversário"].length === 11);
  check("botão Sincronizar Drive visível", !!d.getElementById("driveBtn") && d.getElementById("driveBtn").textContent.includes("Sincronizar Drive"));
  check("secção Google Drive presente", d.body.textContent.includes("Google Drive — base de dados handballmuse"));
  d.getElementById("driveClientId").value = "123456789-abc123.apps.googleusercontent.com";
  d.getElementById("driveApiKey").value = "AIzaTeste12345678901234567890";
  click(d.getElementById("driveSaveConfigBtn"));
  const driveCfg = JSON.parse(w.localStorage.getItem("muse_andebol_drive_v1"));
  check("configuração Drive guardada no aparelho", driveCfg.clientId.endsWith(".apps.googleusercontent.com") && driveCfg.apiKey.startsWith("AIza"));
  check("estado Drive pede escolher pasta", d.getElementById("driveStatus").textContent.includes("escolher a pasta raiz handballmuse"));
  check("grAdv guardado nos eventos", evs.every(e => e.grAdv === "18 Mariana Oliveira"));
} catch (e) { fail.push("excepção: " + e.message); }
console.log("OK:", ok.length); ok.forEach(x => console.log("  ✓", x));
console.log("FALHAS:", fail.length); fail.forEach(x => console.log("  ✗", x));
console.log("ERROS JS:", errors.length); errors.forEach(x => console.log("  !", x));
process.exit(fail.length || errors.length ? 1 : 0);
