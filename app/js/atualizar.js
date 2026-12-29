// Vigilante de actualizacao (script classico, fora do grafo de modulos).
// Defeito que corrige: HTML novo com modulos JS antigos servidos da cache
// HTTP (imports sem versao) ou pagina retomada no iOS sem verificar o SW,
// deixando o rodape preso na versao anterior. Nunca toca em dados locais,
// SW ou caches: no maximo um reload controlado por alvo, com backoff
// persistente entre reloads (localStorage/IndexedDB/jogos intactos).
(function () {
  var TARGET = "v8.145.0";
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
      if (em && em.activeGame) {
        if (!unfinishedGame(em.activeGame)) return false;
        var settings = em.settings || {};
        if (settings.deletedGames && settings.deletedGames[em.activeGame.id]) return false;
        // Snapshot mais recente sem activo: stale nao bloqueia.
        if (em.schema === "handball_muse_emergency" &&
            Number(settings.localRevision || 0) > Number(em.localRevision || 0) &&
            settings.activeGameId !== em.activeGame.id) return false;
        return true;
      }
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
  function notifyUpdate(target) {
    var current = footerVersion() || TARGET;
    if (!target || !newer(target, current)) return;
    var active = activeGame();
    var box = document.getElementById("hmUpdateNotice");
    if (!box) {
      box = document.createElement("div"); box.id = "hmUpdateNotice";
      box.setAttribute("role", "alert"); box.setAttribute("aria-live", "polite");
      box.style.cssText = "position:sticky;top:8px;z-index:9999;margin:10px;" +
        "padding:14px;border:2px solid #f2b544;border-radius:16px;" +
        "background:#263746;color:#fff8e7;font-weight:700;box-shadow:0 8px 28px rgba(0,0,0,.35)";
      var anchor = document.getElementById("bootStatus");
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor.nextSibling);
      else if (document.body) document.body.insertBefore(box, document.body.firstChild);
    }
    box.hidden = false; box.textContent = "";
    var text = document.createElement("span");
    text.textContent = "Nova actualização " + target + " disponível. Estás em " +
      current + (active ? ". Actualiza após o jogo; nada será recarregado agora." :
      ". Carrega em Actualizar agora para instalar e abrir a nova versão.");
    var action = document.createElement("button");
    action.type = "button"; action.className = "hm-btn";
    action.classList.add("hm-btn-primary");
    action.style.marginLeft = "12px"; action.disabled = active;
    action.textContent = active ? "Actualizar após o jogo" : "Actualizar agora";
    action.onclick = function () {
      if (activeGame()) { notifyUpdate(target); return; }
      action.disabled = true; action.textContent = "A instalar " + target + "…";
      if (typeof window.__hmForceUpdate === "function") window.__hmForceUpdate(target);
      else location.assign("../atualizar.html?hm=" + Date.now() + "&alvo=" + encodeURIComponent(target));
    };
    box.appendChild(text); box.appendChild(action);
    var btn = document.getElementById("updateBtn");
    if (btn) { btn.dataset.updateTarget = target;
      btn.textContent = active ? "Actualização " + target + " após o jogo" :
        "Actualizar agora para " + target + " (mantém os jogos)"; }
  }
  window.__hmNotifyUpdate = notifyUpdate;
  function deferForActiveGame(target) { notifyUpdate(target); }
  function cleanNavigate(target) {
    if (activeGame()) { deferForActiveGame(target); return; }
    if (navigator && navigator.onLine === false) {
      notifyUpdate(target);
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
    if (footerIsJs() && footerVersion() && footerVersion() !== TARGET) {
      var manual = false;
      try { var sw = JSON.parse(localStorage.getItem("hm-sw-check-v1") || "{}");
        manual = Date.now() < (sw.manualUntil || 0) && sw.manualTarget === TARGET;
      } catch (e) {}
      if (manual) maybeUpdate(TARGET); else notifyUpdate(TARGET);
    }
  }
  // 2) Sondagem persistente do marcador minusculo versao.txt: no maximo
  // uma por minuto, mesmo com reload/focus/visibility/online.
  // NUNCA sondar index.html: o SW antigo serve-o cache-first e a sonda
  // lia a propria cache (defeito 25 Dez: aparelho preso em v8.119.0 com
  // v8.145.0 publicada). versao.txt nao entra no precache e o SW novo
  // serve-o so da rede. 429/403/503 ou falha de rede entra em cooldown
  // exponencial; nunca repetir pedidos em loop.
  var probing = false;
  function triggerSwUpdate(target) {
    // André, 28 Dez: detectar nao instala nem recarrega sozinho.
    // Mostra notificacao visivel; so o botao Actualizar agora forca.
    notifyUpdate(target);
  }
  function probe() {
    var now = Date.now(), st = state();
    if (probing || !window.fetch || navigator.onLine === false ||
        now < (st.nextProbeAt || 0) || now < (st.cooldownUntil || 0)) return;
    probing = true;
    st.lastProbeAt = now; st.nextProbeAt = now + 60000; saveState(st);
    fetch("versao.txt?hm=" + now, { cache: "no-store" })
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
        if (m && newer(m[1], TARGET)) triggerSwUpdate(m[1]);
      }).catch(function () {
        st.failures = (st.failures || 0) + 1;
        st.cooldownUntil = Date.now() +
          BACKOFF[Math.min(st.failures - 1, BACKOFF.length - 1)];
        st.nextProbeAt = st.cooldownUntil; saveState(st);
      }).then(function () { probing = false; });
  }
  setTimeout(checkMismatch, 2500);
  setTimeout(probe, 1200);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") { checkMismatch(); probe(); }
  });
  window.addEventListener("pageshow", function () { checkMismatch(); probe(); });
})();
