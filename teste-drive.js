const fs = require("fs");
const { JSDOM } = require("/home/hatch/workspace/.testdeps/node_modules/jsdom");
const html = fs.readFileSync(process.env.HOME + "/workspace/handball_muse/app/index.html", "utf8");
const errors = [], calls = [];
const dom = new JSDOM(html, {
  url: "https://andrebitz.github.io/handball_muse/app/index.html",
  runScripts: "dangerously", pretendToBeVisual: true,
  beforeParse(window) {
    window.alert = () => {}; window.confirm = () => true;
    window.navigator.vibrate = () => {};
    window.URL.createObjectURL = () => "blob:x";
    window.HTMLElement.prototype.scrollIntoView = () => {};
    window.addEventListener("error", e => errors.push(e.message));
    window.localStorage.setItem("muse_andebol_drive_v1", JSON.stringify({
      clientId: "123456789-abc123.apps.googleusercontent.com",
      apiKey: "AIzaTeste12345678901234567890",
      folderId: "1VRbJQdQqAeK5qTX-OCmB2WTNXtJkdqA7",
      folderName: "handballmuse/jogos", folderChosen: true
    }));
  }
});
const w = dom.window, d = w.document;
// Evita carregar scripts externos no teste: marca GIS como já presente e simula OAuth + Drive API.
const fake = d.createElement("script");
fake.src = "https://accounts.google.com/gsi/client";
d.head.appendChild(fake);
w.google = { accounts: { oauth2: { initTokenClient: cfg => ({
  requestAccessToken: () => cfg.callback({ access_token: "token-teste", expires_in: 3600 })
}) } } };
w.fetch = async (url, options = {}) => {
  calls.push({ url: String(url), method: options.method || "GET", body: options.body || "" });
  const isSearch = String(url).includes("/drive/v3/files?q=");
  const name = String(options.body || "").includes(".json") ? "jogo.json" : "jogo.csv";
  return {
    ok: true, status: 200,
    text: async () => JSON.stringify(isSearch ? { files: [] } : { id: "id-" + name, name, webViewLink: "https://drive.google.com/file/d/id-" + name })
  };
};
(async () => {
  d.getElementById("driveUploadBtn").dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  await new Promise(r => setTimeout(r, 100));
  const uploads = calls.filter(c => c.url.includes("/upload/drive/v3/files"));
  const checks = [
    ["OAuth + pesquisa + 2 uploads", calls.length === 4 && uploads.length === 2],
    ["CSV enviado para jogos", uploads.some(c => c.body.includes(".csv") && c.body.includes("1VRbJQdQqAeK5qTX-OCmB2WTNXtJkdqA7"))],
    ["JSON enviado para jogos", uploads.some(c => c.body.includes(".json") && c.body.includes("1VRbJQdQqAeK5qTX-OCmB2WTNXtJkdqA7"))],
    ["estado regista último envio", d.getElementById("driveStatus").textContent.includes("Último envio")],
    ["sem erros JS", errors.length === 0]
  ];
  let fail = 0;
  checks.forEach(([name, ok]) => { console.log((ok ? "  ✓ " : "  ✗ ") + name); if (!ok) fail++; });
  if (fail) console.log("CALLS", calls, "ERRORS", errors);
  process.exit(fail ? 1 : 0);
})();
