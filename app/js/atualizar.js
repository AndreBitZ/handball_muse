// Vigilante de actualizacao (script classico, fora do grafo de modulos).
// Defeito que corrige: HTML novo com modulos JS antigos servidos da cache
// HTTP (imports sem versao) ou pagina retomada no iOS sem verificar o SW,
// deixando o rodape preso na versao anterior. Nunca toca em dados locais:
// so desregista o SW, apaga caches "muse-andebol-*" e navega com query
// unica na mesma origem (localStorage/IndexedDB/jogos intactos).
(function () {
  var TARGET = "v8.67.0";
  var GUARD = "hm-update-guard";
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
    // relogio a zero) dispensa PIN/update. Casca vazia nunca abre sem login.
    return !!(g && !g.finished &&
      ((Array.isArray(g.events) && g.events.length > 0) ||
       g.clockStart || Number(g.clockElapsed) > 0 || preparedGame(g)));
  }
  function activeGame() {
    try {
      var raw = localStorage.getItem("muse_andebol_v2");
      if (!raw) return false;
      var em = JSON.parse(raw);
      if (em && em.activeGame) return recordingGame(em.activeGame);
      var activeId = em && ((em.settings && em.settings.activeGameId) || em.activeGameId);
      if (!activeId || !em || !Array.isArray(em.games)) return false;
      var g = em.games.find(function (x) { return x && x.id === activeId; });
      return recordingGame(g);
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
  // Onboarding exacto: aparelho novo pede Google, sincroniza e so depois
  // cria PIN; configurado pede apenas PIN. Mostrar a vista certa antes
  // dos modulos principais pintarem dados. Jogo activo nunca fica preso.
  function googleComplete() {
    try {
      var c = JSON.parse(localStorage.getItem("muse_andebol_drive_v1") || "{}");
      return /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test(c.clientId || "") &&
        String(c.apiKey || "").length >= 20 &&
        (c.deviceRole === "live" || c.deviceRole === "postgame" || c.lastSync) &&
        !!(c.folderChosen && c.folderId && c.lastSync);
    } catch (e) { return false; }
  }
  (function earlyLocalLock() {
    try {
      var raw = localStorage.getItem("muse_andebol_lock_v1");
      var lock = raw ? JSON.parse(raw) : null;
      var overlay0 = document.getElementById("localLockOverlay");
      var open = function () {
        if (overlay0) overlay0.hidden = true;
        if (document.body) document.body.classList.remove("hm-locked");
      };
      if (activeGame()) { open(); return; }
      var session = null;
      try { session = sessionStorage.getItem("hm-local-unlocked-v1"); } catch (e) {}
      var sessionOpen = !!(lock && lock.pinHash &&
        session === "hm-unlocked-v1:" + String(lock.pinHash).slice(0, 24));
      if (googleComplete() && ((lock && lock.enabled === false) || sessionOpen)) { open(); return; }
      var overlay = document.getElementById("localLockOverlay");
      if (overlay) overlay.hidden = false;
      var google = document.getElementById("localLockView-google");
      var setup = document.getElementById("localLockView-setup");
      var unlock = document.getElementById("localLockView-unlock");
      var title = document.getElementById("localLockTitle");
      var intro = document.getElementById("localLockIntro");
      var view = "google";
      if (googleComplete()) view = lock && lock.pinHash ? "unlock" : "setup";
      else if (lock && lock.pinHash && !sessionOpen && lock.enabled !== false) view = "unlock";
      if (google) google.hidden = view !== "google";
      if (setup) setup.hidden = view !== "setup";
      if (unlock) unlock.hidden = view !== "unlock";
      if (title) title.textContent = view === "google" ? "Configurar Google" :
        view === "setup" ? "Criar PIN deste aparelho" : "Entrar";
      if (intro) intro.textContent = view === "google"
        ? "Primeiro os dados Google para sincronização. Depois crias o PIN e, nas aberturas seguintes, só o PIN é pedido. Os dados carregam atrás deste ecrã."
        : view === "setup"
          ? "Google já configurado e sincronizado neste aparelho. Cria agora o PIN para não voltar a pedir os dados Google."
          : "Introduz o PIN deste aparelho. Os dados Google já estão guardados aqui e não são pedidos outra vez.";
      if (document.body) document.body.classList.add("hm-locked");
    } catch (e) {
      var fallback = document.getElementById("localLockOverlay");
      if (fallback && !activeGame()) fallback.hidden = false;
    }
  })();
  var navigating = false;
  function cleanNavigate(target) {
    // Offline nunca desregistar SW nem apagar cache: a copia guardada e a
    // unica forma de abrir a app e os jogos continuam locais.
    if (navigator && navigator.onLine === false) {
      var btn0 = document.getElementById("updateBtn");
      if (btn0) btn0.textContent = "Actualização " + target +
        " disponível quando voltar a ligação (cópia offline mantida)";
      return;
    }
    try {
      var guard = sessionStorage.getItem(GUARD) || "";
      var guardAt = Number(guard.split(":")[1] || 0);
      // Anti-loop com prazo: se a primeira navegacao ainda apanhar HTML
      // antigo da cache, uma nova tentativa 15 s depois continua possivel
      // na mesma sessao (era isto que prendia o telemovel na versao velha).
      if (guard.split(":")[0] === target && Date.now() - guardAt < 15000) return;
      sessionStorage.setItem(GUARD, target + ":" + Date.now());
    } catch (e) {}
    var go = function () {
      if (navigating) return;
      navigating = true;
      location.replace(location.pathname + "?atualizar=" + Date.now() + location.hash);
    };
    var jobs = [];
    try {
      if ("serviceWorker" in navigator)
        jobs.push(navigator.serviceWorker.getRegistrations()
          .then(function (regs) {
            return Promise.all(regs.map(function (r) { return r.unregister(); }));
          }).catch(function () {}));
    } catch (e) {}
    try {
      if (window.caches)
        jobs.push(caches.keys().then(function (keys) {
          return Promise.all(keys.filter(function (k) {
            return k.indexOf("muse-andebol-") === 0;
          }).map(function (k) { return caches.delete(k); }));
        }).catch(function () {}));
    } catch (e) {}
    Promise.all(jobs).then(go, go);
    setTimeout(go, 3000); // nunca ficar preso a espera do SW/cache
  }
  function maybeUpdate(target) {
    if (!target || target === TARGET && footerIsJs() && footerVersion() === TARGET) {
      try { sessionStorage.removeItem(GUARD); } catch (e) {}
      return;
    }
    if (activeGame()) {
      var btn = document.getElementById("updateBtn");
      if (btn) btn.textContent = "Actualização " + target + " disponível após o jogo (mantém os jogos)";
      return; // nunca recarregar a meio de jogo activo
    }
    cleanNavigate(target);
  }
  // 1) HTML/JS desencontrados nesta pagina: o JS carregado nao e o TARGET.
  function checkMismatch() {
    if (footerIsJs() && footerVersion() === TARGET) {
      try { sessionStorage.removeItem(GUARD); } catch (e) {}
      return;
    }
    if (footerIsJs() && footerVersion() && footerVersion() !== TARGET)
      maybeUpdate(TARGET);
  }
  // 2) Pagina retomada antiga: sondar o HTML publicado sem cache. Se houver
  //    versao mais nova que a deste script, actualizar sem depender do SW.
  var lastProbe = 0;
  function probe() {
    var now = Date.now();
    if (now - lastProbe < 60000 || !window.fetch) return;
    lastProbe = now;
    fetch("index.html?sonda=" + now, { cache: "no-store" })
      .then(function (r) { return r.ok ? r.text() : ""; })
      .then(function (html) {
        var m = /id="appVersion"[^<]*?(v\d+\.\d+\.\d+)/.exec(html || "");
        if (m && newer(m[1], TARGET)) maybeUpdate(m[1]);
      }).catch(function () {});
  }
  setTimeout(checkMismatch, 2500);
  setTimeout(checkMismatch, 7000);
  setTimeout(checkMismatch, 16000);
  setTimeout(probe, 4000);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") { checkMismatch(); probe(); }
  });
  window.addEventListener("pageshow", function () { checkMismatch(); probe(); });
  window.addEventListener("focus", probe);
  window.addEventListener("online", function () { lastProbe = 0; checkMismatch(); probe(); });
})();
