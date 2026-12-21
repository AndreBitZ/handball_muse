// Vigilante de actualizacao (script classico, fora do grafo de modulos).
// Defeito que corrige: HTML novo com modulos JS antigos servidos da cache
// HTTP (imports sem versao) ou pagina retomada no iOS sem verificar o SW,
// deixando o rodape preso na versao anterior. Nunca toca em dados locais:
// so desregista o SW, apaga caches "muse-andebol-*" e navega com query
// unica na mesma origem (localStorage/IndexedDB/jogos intactos).
(function () {
  var TARGET = "v8.49.0";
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
  function recordingGame(g) {
    // So um registo realmente iniciado dispensa o PIN no reload. Uma
    // casca vazia/por terminar (0 eventos, relogio parado) nao e prova
    // de jogo activo e nunca pode abrir a app sem login.
    return !!(g && !g.finished &&
      ((Array.isArray(g.events) && g.events.length > 0) ||
       g.clockStart || Number(g.clockElapsed) > 0));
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
  // Etapa 1.1: mostrar o bloqueio local antes dos modulos principais
  // pintarem dados. A app continua a carregar atras do ecra; jogo activo
  // nunca fica preso atras do PIN (reload a meio do registo).
  (function earlyLocalLock() {
    try {
      var raw = localStorage.getItem("muse_andebol_lock_v1");
      var lock = raw ? JSON.parse(raw) : null;
      var overlay0 = document.getElementById("localLockOverlay");
      var open = function () {
        if (overlay0) overlay0.hidden = true;
        if (document.body) document.body.classList.remove("hm-locked");
      };
      if (lock && lock.enabled === false) { open(); return; }
      if (activeGame()) { open(); return; }
      var session = null;
      try { session = sessionStorage.getItem("hm-local-unlocked-v1"); } catch (e) {}
      if (lock && lock.pinHash && session === "hm-unlocked-v1:" + String(lock.pinHash).slice(0, 24)) { open(); return; }
      var overlay = document.getElementById("localLockOverlay");
      if (overlay) overlay.hidden = false;
      var setup = document.getElementById("localLockView-setup");
      var unlock = document.getElementById("localLockView-unlock");
      var title = document.getElementById("localLockTitle");
      if (lock && lock.pinHash) {
        if (setup) setup.hidden = true;
        if (unlock) unlock.hidden = false;
        if (title) title.textContent = "Entrar";
      } else {
        if (setup) setup.hidden = false;
        if (unlock) unlock.hidden = true;
        if (title) title.textContent = "Criar PIN deste aparelho";
      }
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
