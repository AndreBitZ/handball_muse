// Vigilante de actualizacao (script classico, fora do grafo de modulos).
// Defeito que corrige: HTML novo com modulos JS antigos servidos da cache
// HTTP (imports sem versao) ou pagina retomada no iOS sem verificar o SW,
// deixando o rodape preso na versao anterior. Nunca toca em dados locais,
// SW ou caches: no maximo um reload controlado por alvo, com backoff
// persistente entre reloads (localStorage/IndexedDB/jogos intactos).
(function () {
  var TARGET = "v8.123.0";
  var STATE = "hm-update-state-v1";
  var BACKOFF = [600000, 1800000, 7200000, 21600000, 86400000];
  function state() { try { return JSON.parse(localStorage.getItem(STATE) || "{}") || {}; } catch (e) { return {}; } }
  function saveState(x) { try { localStorage.setItem(STATE, JSON.stringify(x)); } catch (e) {} }
  function parse(v) {
    var m = /v?(\d+)\.(\d+)\.(\d+)/.exec(v || "");
    return m ? [+m[1], +m[2], +m[3]] : null;
  }
  function newer(a, b) { // a > b ?
    var x = parse(a), y = parse(b);
    if (!x || !y) return false;
    for (var i = 0; i < 3; i++) { if (x[i] !== y[i]) return x[i] > y[i]; }
    return false;
  }
  function preparedGame(g) {
    if (!g || g.finished || !g.rosters) return false;
    var ready = function (roster) {
      return Array.isArray(roster) && roster.filter(function (p) {
        return Array.isArray(p)
          ? String(p[1] || "").trim() && Number(p[0]) > 0
          : p && String(p.nome || p.name || "").trim();
      }).length >= 7;
    };
    return ready(g.rosters.MinhaEquipa) && ready(g.rosters["Adversário"]);
  }
  function recordingGame(g) {
    // Registo iniciado ou jogo preparado (ambos planteis >=7, 0 eventos,
    // relogio a zero) dispensa onboarding. Para update, qualquer jogo
    // activo por terminar bloqueia, mesmo casca/preparacao incompleta.
    return !!(g && !g.finished &&
      ((Array.isArray(g.events) && g.events.length > 0) ||
       g.clockStart || Number(g.clockElapsed) > 0 || preparedGame(g)));
  }
  function unfinishedGame(g) { return !!(g && !g.finished); }
  function activeGameForOnboarding() {
    try {
      var raw = localStorage.getItem("muse_andebol_v2");
      if (!raw) return false;
      var em = JSON.parse(raw);
      if (em && em.activeGame) return recordingGame(em.activeGame);
      var activeId = em && ((em.settings && em.settings.activeGameId) || em.activeGameId);
      if (!activeId || !em || !Array.isArray(em.games)) return false;
      return recordingGame(em.games.find(function (x) { return x && x.id === activeId; }));
    } catch (e) { return false; }
  }
  function activeGame() {
    try {
      var raw = localStorage.getItem("muse_andebol_v2");
      if (!raw) return false;
      var em = JSON.parse(raw);
      if (em && em.activeGame) return unfinishedGame(em.activeGame);
      // Emergencia sem activeGame: no momento da gravacao nao havia jogo
      // activo por terminar; settings.activeGameId pode estar obsoleto.
      if (em && em.schema === "handball_muse_emergency") return false;
      var activeId = em && ((em.settings && em.settings.activeGameId) || em.activeGameId);
      if (!activeId || !em || !Array.isArray(em.games)) return false;
      var g = em.games.find(function (x) { return x && x.id === activeId; });
      return unfinishedGame(g);
    } catch (e) { return false; }
  }
  function footerVersion() {
    var el = document.getElementById("appVersion");
    var m = el && /v\d+\.\d+\.\d+/.exec(el.textContent || "");
    return m ? m[0] : "";
  }
  function footerIsJs() {
    var el = document.getElementById("appVersion");
    return !!(el && /\(JS\)/.test(el.textContent || ""));
  }
  // Onboarding exacto sem PIN/login local: aparelho novo pede Google e
  // sincroniza; configurado abre directamente. Limpar estado PIN antigo
  // sem tocar jogos, configuracao Google, papel ou Drive.
  function cloudComplete() {
    try {
      var c = JSON.parse(localStorage.getItem("muse_andebol_drive_v1") || "{}");
      return /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test(c.clientId || "") &&
        String(c.apiKey || "").length >= 20 &&
        (c.deviceRole === "live" || c.deviceRole === "postgame" || c.lastSync) &&
        !!(c.folderChosen && c.folderId && c.lastSync);
    } catch (e) { return false; }
  }
  (function earlyCloudGate() {
    try { localStorage.removeItem("muse_andebol_lock_v1"); } catch (e) {}
    try { sessionStorage.removeItem("hm-local-unlocked-v1"); } catch (e) {}
    try {
      var overlay = document.getElementById("localLockOverlay");
      var open = function () {
        if (overlay) overlay.hidden = true;
        if (document.body) document.body.classList.remove("hm-locked");
      };
      if (activeGameForOnboarding() || cloudComplete()) { open(); return; }
      if (overlay) overlay.hidden = false;
      var google = document.getElementById("localLockView-google");
      var title = document.getElementById("localLockTitle");
      var intro = document.getElementById("localLockIntro");
      if (google) google.hidden = false;
      if (title) title.textContent = "Configurar Google";
      if (intro) intro.textContent = "Um só botão: Ligar e sincronizar. A app encontra a pasta, inspecciona em só leitura e abre no Hoje depois de sincronizar.";
      if (document.body) document.body.classList.add("hm-locked");
    } catch (e) {
      var fallback = document.getElementById("localLockOverlay");
      if (fallback && !activeGameForOnboarding()) fallback.hidden = false;
    }
  })();
  var navigating = false;
  function deferForActiveGame(target) {
    var btn = document.getElementById("updateBtn");
    if (btn) btn.textContent = "Actualização " + target +
      " disponível após o jogo (mantém os jogos)";
  }
  function cleanNavigate(target) {
    if (activeGame()) { deferForActiveGame(target); return; }
    if (navigator && navigator.onLine === false) {
      var btn0 = document.getElementById("updateBtn");
      if (btn0) btn0.textContent = "Actualização " + target +
        " disponível quando voltar a ligação (cópia offline mantida)";
      return;
    }
    var now = Date.now(), st = state();
    if (st.target !== target) st = { target: target, attempts: 0,
      nextProbeAt: st.nextProbeAt || 0, failures: st.failures || 0 };
    if (now < (st.nextReloadAt || 0) || now < (st.cooldownUntil || 0)) {
      var btn1 = document.getElementById("updateBtn");
      if (btn1) btn1.textContent = "Actualização " + target +
        " detectada; nova tentativa automática adiada para não repetir pedidos";
      saveState(st); return;
    }
    st.attempts = (st.attempts || 0) + 1;
    st.lastReloadAt = now;
    st.nextReloadAt = now + BACKOFF[Math.min(st.attempts - 1, BACKOFF.length - 1)];
    saveState(st);
    if (navigating || activeGame()) { if (activeGame()) deferForActiveGame(target); return; }
    navigating = true;
    location.replace(location.pathname + "?atualizar=" + target + location.hash);
  }
  function maybeUpdate(target) {
    if (!target || target === TARGET && footerIsJs() && footerVersion() === TARGET) {
      var st = state();
      if (st.target === TARGET) { st.attempts = 0; st.nextReloadAt = 0; saveState(st); }
      return;
    }
    if (activeGame()) { deferForActiveGame(target); return; }
    cleanNavigate(target);
  }
  // 1) HTML/JS desencontrados nesta pagina: o JS carregado nao e o TARGET.
  function checkMismatch() {
    if (footerIsJs() && footerVersion() === TARGET) {
      var st = state();
      if (st.target === TARGET && st.attempts) {
        st.attempts = 0; st.nextReloadAt = 0; saveState(st);
      }
      return;
    }
    if (footerIsJs() && footerVersion() && footerVersion() !== TARGET)
      maybeUpdate(TARGET);
  }
  // 2) Sondagem persistente do marcador minusculo versao.txt: no maximo
  // uma de 15 em 15 minutos, mesmo com reload/focus/visibility/online.
  // NUNCA sondar index.html: o SW antigo serve-o cache-first e a sonda
  // lia a propria cache (defeito 25 Dez: aparelho preso em v8.119.0 com
  // v8.123.0 publicada). versao.txt nao entra no precache e o SW novo
  // serve-o so da rede. 429/403/503 ou falha de rede entra em cooldown
  // exponencial; nunca repetir pedidos em loop.
  var probing = false;
  function triggerSwUpdate(target, retry) {
    if (activeGame()) { deferForActiveGame(target); return; }
    if (typeof window.__hmCheckSwUpdate === "function") {
      // Forca uma verificacao SW (a sonda ja esta limitada a 15 min);
      // activar o SW em espera e o reload controlado vivem no boot,
      // que confirma a gravacao local e respeita jogo activo.
      window.__hmCheckSwUpdate(false, true);
      var btn = document.getElementById("updateBtn");
      if (btn) btn.textContent = "Actualização " + target +
        " detectada; a instalar (mantém os jogos)";
      return;
    }
    if (!retry) { setTimeout(function () { triggerSwUpdate(target, true); }, 8000); return; }
    maybeUpdate(target); // sem SW: reload controlado com backoff
  }
  function probe() {
    var now = Date.now(), st = state();
    if (probing || !window.fetch || navigator.onLine === false ||
        now < (st.nextProbeAt || 0) || now < (st.cooldownUntil || 0)) return;
    probing = true;
    st.lastProbeAt = now; st.nextProbeAt = now + 900000; saveState(st);
    fetch("versao.txt", { cache: "no-store" })
      .then(function (r) {
        if (!r.ok) {
          var retry = Number(r.headers && r.headers.get("retry-after")) || 0;
          var wait = retry > 0 ? retry * 1000 :
            BACKOFF[Math.min(st.failures || 0, BACKOFF.length - 1)];
          st.failures = (st.failures || 0) + 1;
          st.cooldownUntil = Date.now() + Math.max(wait, 1800000);
          st.nextProbeAt = st.cooldownUntil; saveState(st); return "";
        }
        st.failures = 0; saveState(st); return r.text();
      })
      .then(function (txt) {
        var m = /(v\d+\.\d+\.\d+)/.exec(txt || "");
        if (m && newer(m[1], TARGET)) triggerSwUpdate(m[1], false);
      }).catch(function () {
        st.failures = (st.failures || 0) + 1;
        st.cooldownUntil = Date.now() +
          BACKOFF[Math.min(st.failures - 1, BACKOFF.length - 1)];
        st.nextProbeAt = st.cooldownUntil; saveState(st);
      }).then(function () { probing = false; });
  }
  setTimeout(checkMismatch, 2500);
  setTimeout(probe, 4000);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") { checkMismatch(); probe(); }
  });
  window.addEventListener("pageshow", function () { checkMismatch(); probe(); });
})();
