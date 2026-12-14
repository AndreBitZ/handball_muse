const fs = require("fs");
const { JSDOM } = require("/home/hatch/workspace/.testdeps/node_modules/jsdom");
const html = fs.readFileSync(process.env.HOME + "/workspace/handball_muse/app/index.html", "utf8");
const errors = [], calls = [];
const baseGame = (id, name, updatedAt, events = []) => ({
  id, name, date: "2026-12-14", createdAt: updatedAt, updatedAt,
  homeName: "Lusitano", oppName: "ACD Monte",
  rosters: { Lusitano: [[11, "Mafalda Mota"]], "Adversário": [[10, "Ana Afonso"]] },
  events, team: "Lusitano", player: null, situacao: "Igualdade", situacaoManual: false,
  gr: null, grAdv: null, clockStart: null, clockElapsed: 0, part: 1,
  defLus: "6-0", defAdv: "6-0", courtFlip: false
});
const localGame = baseGame("local1", "Jogo local antigo", "2026-12-14T10:00:00.000Z");
const deletedGame = baseGame("deleted1", "Jogo apagado", "2026-12-14T09:00:00.000Z");
const remoteGame = baseGame("remote1", "Jogo de outro aparelho", "2026-12-14T11:00:00.000Z");
const remoteLocalNewer = baseGame("local1", "Jogo local mais recente na Drive", "2026-12-14T12:00:00.000Z",
  [{ t: 60, parte: 1, equipa: "Lusitano", numero: 11, jogadora: "Mafalda Mota", resultado: "Golo", tipo: "Penetração", zona: "Centro", situacao: "Igualdade" }]);
const remoteDb = {
  schema: "handball_muse_database", version: 1, revision: 7,
  updatedAt: "2026-12-14T12:00:00.000Z", deviceId: "outro", current: "remote1",
  games: [remoteLocalNewer, remoteGame, deletedGame],
  deletedGames: { deleted1: "2026-12-14T12:30:00.000Z" }
};
const dom = new JSDOM(html, {
  url: "https://andrebitz.github.io/handball_muse/app/index.html",
  runScripts: "dangerously", pretendToBeVisual: true,
  beforeParse(window) {
    window.alert = () => {}; window.confirm = () => true;
    window.navigator.vibrate = () => {};
    window.URL.createObjectURL = () => "blob:x";
    window.HTMLElement.prototype.scrollIntoView = () => {};
    window.addEventListener("error", e => errors.push(e.message));
    window.localStorage.setItem("muse_andebol_v2", JSON.stringify({
      games: [localGame, deletedGame], current: "local1",
      deletedGames: {}, pendingDriveSync: true, deviceId: "teste"
    }));
    window.localStorage.setItem("muse_andebol_drive_v1", JSON.stringify({
      clientId: "123456789-abc123.apps.googleusercontent.com",
      apiKey: "AIzaTeste12345678901234567890",
      folderId: "1VRbJQdQqAeK5qTX-OCmB2WTNXtJkdqA7",
      folderName: "handballmuse/jogos", folderChosen: true, database: true
    }));
  }
});
const w = dom.window, d = w.document;
const fake = d.createElement("script");
fake.src = "https://accounts.google.com/gsi/client";
d.head.appendChild(fake);
w.google = { accounts: { oauth2: { initTokenClient: cfg => ({
  requestAccessToken: () => cfg.callback({ access_token: "token-teste", expires_in: 3600 })
}) } } };
w.fetch = async (url, options = {}) => {
  const u = String(url), body = String(options.body || "");
  calls.push({ url: u, method: options.method || "GET", body });
  let data;
  if (u.includes("/drive/v3/files?q=")) {
    const q = decodeURIComponent(u);
    data = q.includes("handball_muse_base_dados.json")
      ? { files: [{ id: "db1", name: "handball_muse_base_dados.json" }] }
      : { files: [] };
  } else if (u.includes("/drive/v3/files/db1?alt=media")) {
    data = remoteDb;
  } else {
    const name = body.includes("handball_muse_base_dados.json") ? "handball_muse_base_dados.json"
      : body.includes(".csv") ? "jogo.csv" : "jogo.json";
    data = { id: "id-" + name, name, webViewLink: "https://drive.google.com/file/d/id-" + name };
  }
  return { ok: true, status: 200, text: async () => JSON.stringify(data) };
};
(async () => {
  d.getElementById("driveSyncBtn").dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  await new Promise(r => setTimeout(r, 150));
  const saved = JSON.parse(w.localStorage.getItem("muse_andebol_v2"));
  const dbUpload = calls.find(c => c.url.includes("/upload/drive/v3/files/db1"));
  const checks = [
    ["fusão mantém jogo local e jogo remoto", saved.games.some(g => g.id === "local1") && saved.games.some(g => g.id === "remote1")],
    ["conflito fica com versão mais recente", saved.games.find(g => g.id === "local1").name.includes("mais recente")],
    ["jogo apagado não regressa", !saved.games.some(g => g.id === "deleted1") && !!saved.deletedGames.deleted1],
    ["base de dados gravada na Drive com revisão seguinte", !!dbUpload && dbUpload.body.includes('"revision": 8') && dbUpload.body.includes("remote1")],
    ["sincronização deixa de estar pendente", saved.pendingDriveSync === false],
    ["estado mostra base sincronizada", d.getElementById("driveStatus").textContent.includes("Base de dados sincronizada")]
  ];
  d.getElementById("driveUploadBtn").dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  await new Promise(r => setTimeout(r, 200));
  const uploads = calls.filter(c => c.url.includes("/upload/drive/v3/files"));
  checks.push(
    ["CSV do jogo guardado", uploads.some(c => c.body.includes(".csv"))],
    ["JSON do jogo guardado", uploads.some(c => c.body.includes("muse_andebol_") && c.body.includes(".json"))],
    ["sem erros JS", errors.length === 0]
  );
  let fail = 0;
  checks.forEach(([name, ok]) => { console.log((ok ? "  ✓ " : "  ✗ ") + name); if (!ok) fail++; });
  if (fail) console.log("CALLS", calls, "SAVED", saved, "ERRORS", errors);
  process.exit(fail ? 1 : 0);
})();
