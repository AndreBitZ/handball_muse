// Vigilante de actualizacao (script classico, fora do grafo de modulos).
// Defeito que corrige: HTML novo com modulos JS antigos servidos da cache
// HTTP (imports sem versao) ou pagina retomada no iOS sem verificar o SW,
// deixando o rodape preso na versao anterior. Nunca toca em dados locais:
// so desregista o SW, apaga caches "muse-andebol-*" e navega com query
// unica na mesma origem (localStorage/IndexedDB/jogos intactos).
(function () {
  var TARGET = "v8.74.0";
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
  function googleComplete() {
    try {
      var c = JSON.parse(localStorage.getItem("muse_andebol_drive_v1") || "{}");
      return /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test(c.clientId || "") &&
        String(c.apiKey || "").length >= 20 &&
        (c.deviceRole === "live" || c.deviceRole === "postgame" || c.lastSync) &&
        !!(c.folderChosen && c.folderId && c.lastSync);
    } catch (e) { return false; }
  }
  (function earlyGoogleGate() {
    try { localStorage.removeItem("muse_andebol_lock_v1"); } catch (e) {}
    try { sessionStorage.removeItem("hm-local-unlocked-v1"); } catch (e) {}
    try {
      var overlay = document.getElementById("localLockOverlay");
      var open = function () {
        if (overlay) overlay.hidden = true;
        if (document.body) document.body.classList.remove("hm-locked");
      };
      if (activeGameForOnboarding() || googleComplete()) { open(); return; }
      if (overlay) overlay.hidden = false;
      var google = document.getElementById("localLockView-google");
      var title = document.getElementById("localLockTitle");
      var intro = document.getElementById("localLockIntro");
      if (google) google.hidden = false;
      if (title) title.textContent = "Configurar Google";
      if (intro) intro.textContent = "Primeiro os dados Google para sincronização. Depois de sincronizar, a app abre directamente no Hoje. Os dados carregam atrás deste ecrã.";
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
    // Prioridade 3: verificar antes de tocar em SW/cache, outra vez
    // depois das operacoes assincronas e no instante de navegar. Se um
    // jogo ficar activo entretanto, a actualizacao fica adiada.
    if (activeGame()) { deferForActiveGame(target); return; }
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
      if (activeGame()) { deferForActiveGame(target); return; }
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
          // Manter a cache da versao JS carregada: se um jogo ficar
          // activo e a navegacao for cancelada, os modulos lazy da
          // pagina actual continuam disponiveis offline.
          var keep = "muse-andebol-" + footerVersion();
          return Promise.all(keys.filter(function (k) {
            return k.indexOf("muse-andebol-") === 0 && k !== keep;
          }).map(function (k) { return caches.delete(k); }));
        }).catch(function () {}));
    } catch (e) {}
    Promise.all(jobs).then(function () {
      if (activeGame()) { deferForActiveGame(target); return; }
      go();
    }, go);
    setTimeout(go, 3000); // nunca ficar preso a espera do SW/cache; go() reverifica jogo activo
  }
  function maybeUpdate(target) {
    if (!target || target === TARGET && footerIsJs() && footerVersion() === TARGET) {
      try { sessionStorage.removeItem(GUARD); } catch (e) {}
      return;
    }
    if (activeGame()) {
      deferForActiveGame(target);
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
