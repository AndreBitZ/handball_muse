// Janela do video da Analise de video: normal, popup fixo e
// destacada para segundo ecra. BroadcastChannel + fallback storage.
import { HostedVideoAdapter } from "./00e-adaptadores.mjs?v=v8.183.0";

export const AV_VIDEO_MODES = ["normal", "popup", "detached"];
export const clampAvPopupGeometry = (g = {}, view = {}) => {
  const vw = Math.max(320, Number(view.width) || 1280);
  const vh = Math.max(320, Number(view.height) || 800);
  const width = Math.round(Math.max(320, Math.min(Number(g.width) || 560,
    Math.min(960, vw - 24))));
  const height = Math.round(width * 9 / 16) + 48;
  return { width,
    left: Math.round(Math.max(8, Math.min(Number(g.left) || vw - width - 24,
      Math.max(8, vw - width - 8)))),
    top: Math.round(Math.max(8, Math.min(Number(g.top) || 88,
      Math.max(8, vh - Math.min(height, vh - 16) - 8)))) };
};
export const avVideoBusMessage = (session, from, type, payload = {}, seq = 0) => ({
  hmAv: 1, session: String(session || ""), from, type,
  id: String(session || "") + ":" + (from === "main" ? "m" : "d") + ":" + seq,
  at: Date.now(), ...payload });
export const isAvVideoBusMessage = (msg, session, from) => !!(
  msg && msg.hmAv === 1 && msg.session === session && msg.from === from && msg.id);


export function createAvWindowController(deps) {
  // Modo da janela do video, separado de S para sobreviver a rerenders
  // (toggles dos cartoes) sem fechar a janela destacada nem reiniciar.
  const AV = { gameId: null, mode: "normal", win: null, session: "",
    channel: null, seq: 0, seen: new Set(), heartbeatAt: 0,
    geometry: null, storageBound: false };
  const AV_BUS_KEY = "hm-av-video-bus-v1";
  const AV_POPUP_KEY = "hm_av_popup_geometry";
  const avGame = () => deps.getGameById(AV.gameId) ||
    (deps.getS() && deps.getGameById(deps.getS().gameId)) || null;
  function avSend(type, payload = {}) {
    if (!AV.session) return false;
    const msg = avVideoBusMessage(AV.session, "main", type, payload, ++AV.seq);
    try { AV.channel?.postMessage(msg); } catch (e) { /* fallback storage */ }
    try { localStorage.setItem(AV_BUS_KEY, JSON.stringify(msg)); } catch (e) { /* sem storage */ }
    return true;
  }
  function avInitPayload(g) {
    const m = deps.metaOf(g);
    return { videoId: m.videoId || "", title: g.teamName + " x " + g.oppName,
      videoSec: Math.round(deps.getS() ? deps.getS().videoSec : Number(deps.analiseOf(g).ultimoVideoSec) || 0),
      playing: !!(deps.getS() && deps.getS().playing), rate: deps.getS() ? deps.getS().rate : 1 };
  }
  function avHandleBus(msg) {
    if (!isAvVideoBusMessage(msg, AV.session, "detached") || AV.seen.has(msg.id)) return;
    AV.seen.add(msg.id); if (AV.seen.size > 200) AV.seen.clear();
    const g = avGame(); if (!g) return;
    if (msg.type === "ready") { AV.heartbeatAt = Date.now(); avSend("init", avInitPayload(g)); return; }
    if (msg.type === "state" || msg.type === "closed" || msg.type === "return") {
      AV.heartbeatAt = Date.now();
      if (deps.getS() && Number.isFinite(Number(msg.videoSec))) {
        deps.getS().videoSec = Math.max(0, Number(msg.videoSec)); deps.getS().lastAt = Date.now();
      }
      if (deps.getS() && typeof msg.playing === "boolean") deps.getS().playing = msg.playing;
      if (deps.getS() && Number(msg.rate) > 0) deps.getS().rate = Number(msg.rate);
      if (deps.getS()) { deps.syncClock(g); deps.playerLabels(g); }
    }
    if (msg.type === "return" || msg.type === "closed") {
      const wasDetached = AV.mode === "detached";
      AV.win = null;
      if (wasDetached) setVideoMode("normal", g, { fromDetached: true });
    }
  }
  function avBindBus() {
    if (!AV.storageBound) {
      AV.storageBound = true;
      window.addEventListener("storage", e => {
        if (e.key !== AV_BUS_KEY || !e.newValue) return;
        try { avHandleBus(JSON.parse(e.newValue)); } catch (err) { /* invalida */ }
      });
    }
    if (!AV.channel && AV.session) {
      try { AV.channel = typeof BroadcastChannel === "function"
        ? new BroadcastChannel("hm-av-video-" + AV.session) : null; }
      catch (e) { AV.channel = null; }
      if (AV.channel) AV.channel.onmessage = e => avHandleBus(e.data);
    }
  }
  function avCloseDetached(notify = true) {
    if (AV.mode === "detached" && notify) avSend("close");
    try { AV.win?.close(); } catch (e) { /* ja fechada */ }
    AV.win = null;
    try { AV.channel?.close(); } catch (e) { /* idem */ }
    AV.channel = null; AV.session = ""; AV.seen.clear();
    try {
      const raw = JSON.parse(localStorage.getItem(AV_BUS_KEY) || "null");
      if (raw?.hmAv === 1) localStorage.removeItem(AV_BUS_KEY);
    } catch (e) { /* nada guardado */ }
  }
  function avResetWindow() {
    avCloseDetached(); AV.mode = "normal"; AV.gameId = null;
  }
  function avPopupGeometry() {
    if (!AV.geometry) {
      try { AV.geometry = JSON.parse(localStorage.getItem(AV_POPUP_KEY) || "null"); }
      catch (e) { AV.geometry = null; }
    }
    AV.geometry = clampAvPopupGeometry(AV.geometry || {},
      { width: window.innerWidth, height: window.innerHeight });
    return AV.geometry;
  }
  function avApplyModeDom(g) {
    const shell = deps.$("avPlayerShell"), dock = deps.$("avPlayerDock"),
      bar = deps.$("avPlayerBar"), detached = deps.$("avDetachedPlaceholder"),
      player = deps.$("avPlayer"), status = deps.$("avWindowStatus");
    if (!shell) return;
    shell.dataset.mode = AV.mode;
    shell.classList.toggle("avPlayerPopup", AV.mode === "popup");
    if (bar) bar.hidden = AV.mode !== "popup";
    if (detached) detached.hidden = AV.mode !== "detached";
    if (AV.mode === "popup") {
      if (dock && !dock.style.minHeight)
        dock.style.minHeight = Math.max(180, shell.offsetHeight || 0) + "px";
      const geo = avPopupGeometry();
      shell.style.width = geo.width + "px";
      shell.style.left = geo.left + "px";
      shell.style.top = geo.top + "px";
    } else {
      shell.style.width = shell.style.left = shell.style.top = "";
      if (dock) dock.style.minHeight = "";
    }
    if (player && AV.mode === "detached") {
      player.hidden = true;
      if (!player.src.includes("about:blank")) player.src = "about:blank";
    }
    const labels = { normal: "Vídeo normal, por cima da Recolha.",
      popup: "Popup fixo: arrasta pela barra, redimensiona no canto; plantéis continuam acessíveis.",
      detached: "Vídeo destacado: arrasta a janela para o segundo ecrã; controlos e registo aqui." };
    if (status) status.textContent = labels[AV.mode] || labels.normal;
    [["avDetach", "detached"], ["avPopup", "popup"], ["avNormal", "normal"]]
      .forEach(([id, mode]) => { const b = deps.$(id); if (!b) return;
        b.setAttribute("aria-pressed", String(AV.mode === mode));
        b.classList.toggle("hm-btn-primary", AV.mode === mode);
        if (id === "avNormal") b.hidden = AV.mode === "normal"; });
    if (g) deps.playerLabels(g);
  }
  function avRestoreInlinePlayer(g) {
    const player = deps.$("avPlayer"); if (!player || !g) return;
    const m = deps.metaOf(g); if (!m.videoId) return;
    player.hidden = false;
    const start = Math.round(deps.getS() ? deps.getS().videoSec : Number(deps.analiseOf(g).ultimoVideoSec) || 0);
    player.src = HostedVideoAdapter.embedUrl(m.videoId, start,
      { autoplay: !!(deps.getS() && deps.getS().playing), origin: window.location.origin });
    deps.bindPlayerLoad(g);
  }
  function setVideoMode(mode, g, options = {}) {
    if (!AV_VIDEO_MODES.includes(mode) || !g) return false;
    AV.gameId = g.id;
    if (mode === "detached") return detachVideo(g);
    if (AV.mode === "detached") {
      avCloseDetached(!options.fromDetached);
      AV.mode = mode; avApplyModeDom(g); avRestoreInlinePlayer(g);
    } else {
      AV.mode = mode; avApplyModeDom(g);
    }
    if (!options.silent) deps.mostrarMensagem(mode === "popup"
      ? "Popup fixo activo: vídeo sempre visível, arrasta/redimensiona sem perder o registo."
      : "Vídeo de volta ao normal, sem perder tempo nem registo.");
    return true;
  }
  function detachVideo(g) {
    const m = deps.metaOf(g);
    if (!m.videoId) { deps.mostrarMensagem("Liga primeiro o YouTube para destacar o vídeo."); return false; }
    if (AV.mode === "detached" && AV.win && !AV.win.closed) {
      try { AV.win.focus(); } catch (e) { /* foco recusado */ }
      return true;
    }
    AV.session = "av" + Date.now().toString(36) +
      Math.random().toString(36).slice(2, 10);
    AV.seen.clear(); AV.channel = null; avBindBus();
    const url = "video-destacado.html?hm=v8.182.0&session=" +
      encodeURIComponent(AV.session);
    let win = null;
    try { win = window.open(url, "handballMuseVideoDestacado",
      "popup=yes,width=1100,height=720,menubar=no,toolbar=no,location=no,status=no"); }
    catch (e) { win = null; }
    if (!win) {
      AV.session = "";
      try { AV.channel?.close(); } catch (e) { /* nada aberto */ }
      AV.channel = null;
      const status = deps.$("avWindowStatus");
      if (status) status.textContent =
        "Janela destacada bloqueada pelo navegador. Permite popups para este site ou usa Popup fixo.";
      deps.mostrarMensagem("O navegador bloqueou a janela destacada. Permite popups para este site, ou usa Popup fixo num só ecrã. Nada se perdeu.");
      return false;
    }
    AV.win = win; AV.mode = "detached"; AV.heartbeatAt = Date.now();
    avApplyModeDom(g);
    try { win.focus(); } catch (e) { /* foco recusado */ }
    deps.mostrarMensagem("Vídeo destacado: arrasta a janela para o segundo ecrã. Controlos, timestamp e registo continuam aqui.");
    return true;
  }
  function bindPopupDrag(g) {
    const shell = deps.$("avPlayerShell"), bar = deps.$("avPlayerBar"),
      handle = deps.$("avPopupResize");
    if (!shell || shell.dataset.dragBound) return;
    shell.dataset.dragBound = "1";
    const startDrag = (e, resize) => {
      if (AV.mode !== "popup" || e.target.closest("button") || shell.dataset.dragging) return;
      e.preventDefault(); shell.dataset.dragging = String(e.pointerId ?? "mouse");
      try { shell.setPointerCapture?.(e.pointerId); } catch (err) { /* sem captura */ }
      const geo = { ...avPopupGeometry() }, x0 = e.clientX, y0 = e.clientY;
      const samePointer = ev => String(ev.pointerId ?? "mouse") === shell.dataset.dragging;
      const move = ev => { if (!samePointer(ev)) return;
        AV.geometry = clampAvPopupGeometry(resize
          ? { ...geo, width: geo.width + ev.clientX - x0 }
          : { ...geo, left: geo.left + ev.clientX - x0,
              top: geo.top + ev.clientY - y0 },
          { width: window.innerWidth, height: window.innerHeight });
        shell.style.width = AV.geometry.width + "px";
        shell.style.left = AV.geometry.left + "px";
        shell.style.top = AV.geometry.top + "px";
      };
      const finish = (ev, cancelled) => {
        if (!samePointer(ev)) return;
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", cancel);
        delete shell.dataset.dragging;
        if (cancelled) {
          AV.geometry = geo;
          shell.style.width = geo.width + "px";
          shell.style.left = geo.left + "px";
          shell.style.top = geo.top + "px";
          return;
        }
        try { localStorage.setItem(AV_POPUP_KEY, JSON.stringify(AV.geometry)); }
        catch (err) { /* geometria so nesta sessao */ }
      };
      const up = ev => finish(ev, false);
      const cancel = ev => finish(ev, true);
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", cancel);
    };
    bar?.addEventListener("pointerdown", e => startDrag(e, false));
    handle?.addEventListener("pointerdown", e => startDrag(e, true));
    void g;
  }
  return { mode: () => AV.mode, gameId: () => AV.gameId,
    setGameId: id => { AV.gameId = id; },
    isDetached: () => AV.mode === "detached",
    winClosed: () => !!(AV.win && AV.win.closed),
    heartbeatAt: () => AV.heartbeatAt,
    send: avSend, closeDetached: avCloseDetached, reset: avResetWindow,
    applyModeDom: avApplyModeDom, setMode: setVideoMode,
    bindDrag: bindPopupDrag };
}
