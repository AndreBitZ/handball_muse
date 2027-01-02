// Analise de video: YouTube cima/popup/destacado, Recolha baixo.
import { ctx, registerModule, callModule, tryCallModule } from "./contexto.mjs?v=v8.183.0";
import { escHtml, semAcentos, seasonOf, mostrarMensagem, confirmarNaApp } from "./01-utils-xg.mjs?v=v8.183.0";
import { HostedVideoAdapter } from "./00e-adaptadores.mjs?v=v8.183.0";
import { escalaoComGenero, escalaoBase, normalizeEscalao, GENEROS } from "./00f-ecra-escalao.mjs?v=v8.183.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.183.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.183.0";
import { HandballGestao } from "./39-gestao.mjs?v=v8.183.0";
import { ensureLazy } from "./00g-carregamento-lazy.mjs?v=v8.183.0";
import { HandballPlaybookTendencies } from "./34-playbook-tendencias.mjs?v=v8.183.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.183.0";
import { HandballAnalysisCards } from "./48-cartoes-analise.mjs?v=v8.183.0";
import { createAvWindowController, AV_VIDEO_MODES,
  clampAvPopupGeometry, avVideoBusMessage, isAvVideoBusMessage }
  from "./47a-video-janela.mjs?v=v8.183.0";
export { AV_VIDEO_MODES, clampAvPopupGeometry, avVideoBusMessage,
  isAvVideoBusMessage };
const $ = (...a) => callModule("$", ...a);
const save = (...a) => callModule("save", ...a);
const render = (...a) => callModule("render", ...a);
const setTab = (...a) => callModule("setTab", ...a);
const fmtClock = (...a) => callModule("fmtClock", ...a);
const deviceRole = (...a) => callModule("deviceRole", ...a);
const postgameMeta = (...a) => callModule("postgameMeta", ...a);
const writePostgameVideo = (...a) => callModule("writePostgameVideo", ...a);
const teamCatalog = (...a) => callModule("teamCatalog", ...a);
const rosterForTeam = (...a) => callModule("rosterForTeam", ...a);
const criarJogoComEquipas = (...a) => callModule("criarJogoComEquipas", ...a);
const aggregateEvents = (...a) => callModule("aggregateEvents", ...a);
const scoreOf = (...a) => callModule("scoreOf", ...a);
const deleteGameWithTombstone = (...a) => callModule("deleteGameWithTombstone", ...a);
const parseVideoOffset = (...a) => callModule("parseVideoOffset", ...a);

// --- nucleo puro (testado em teste-core) ---
export const analiseClockPartSec = (videoSec, anchor) =>
  anchor == null || !Number.isFinite(Number(videoSec)) ? null
    : Math.max(0, Math.min(1800, Number(videoSec) - Number(anchor)));
export const analiseEventVideoSecond = (anchor, part, t) =>
  anchor == null || t == null ? null
    : Math.max(0, Math.round(Number(anchor) + (Number(t) - (Number(part) === 2 ? 1800 : 0))));
export const isAnaliseVideo = g => !!(g && g.analiseVideo);
export const analisesVideo = store =>
  ((store && store.games) || []).filter(isAnaliseVideo)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) ||
      String(b.createdAt || "").localeCompare(String(a.createdAt || "")));

export const analysisForCalendarFixture = (store, row) => {
  if (!row) return null;
  const refs = [row.jogoNum, row.id].filter(Boolean).map(String);
  const same = (a, b) => HandballIdentity.sameTeamIdentity(a || "", b || "");
  return ((store && store.games) || []).find(g => g.analiseVideo &&
    ((row.fixtureKey && g.analise?.fixtureKey === row.fixtureKey) ||
     (refs.length && refs.some(r =>
       String(g.fpaGame || "").split(/\D+/).includes(r))) ||
     (g.date === row.data &&
      normalizeEscalao(g.escalao) === normalizeEscalao(row.escalao) &&
      (!g.season || !row.season || g.season === row.season) &&
      ((same(g.teamName, row.casa) && same(g.oppName, row.fora)) ||
       (same(g.teamName, row.fora) && same(g.oppName, row.casa)))))) || null;
};
export const filterCalendarFixtures = (rows, filters = {}) => {
  const q = semAcentos(filters.search || "").toLowerCase().trim();
  return (rows || []).filter(row =>
    (!filters.season || row.season === filters.season) &&
    (!filters.escalaoBase || row.escalaoBase === filters.escalaoBase) &&
    (!filters.genero || row.genero === filters.genero) &&
    (!filters.date || row.data === filters.date) &&
    (!filters.competition || row.competitionEntityId === filters.competition) &&
    (!filters.phase || row.phaseEntityId === filters.phase ||
      filters.phase === "eliminatoria:" + row.phaseLabel) &&
    (!q || semAcentos([row.casa, row.fora, row.casaTeamEntityName,
      row.foraTeamEntityName, row.competitionName, row.phaseLabel,
      row.jornada, row.recinto, row.data].join(" ")).toLowerCase().includes(q)));
};
let avFixtureFilters = { search: "", season: "", escalaoBase: "",
  genero: "", date: "", competition: "", phase: "" };
let avSelectedFixture = null;
const fixtureSnapshot = row => row ? {
  fixtureKey: row.fixtureKey || HandballOrganization.calendarFixtureKey(row),
  data: row.data, hora: row.hora || "", casa: row.casa, fora: row.fora,
  season: row.season, escalao: row.escalao, genero: row.genero,
  competitionName: row.competitionName || row.competicao || "",
  competitionCode: row.competitionCode || "",
  competitionKind: row.competitionKind || "", stageKind: row.stageKind || "",
  phaseLabel: row.phaseLabel || "", eliminatoria: row.eliminatoria || "",
  jornada: row.jornada || "",
  recinto: row.recinto || "", jogoNum: row.jogoNum || "", id: row.id || ""
} : null;

const principal = () => deviceRole() === "principal";
const metaOf = g => postgameMeta(g);
const anchorsOf = g => {
  const m = metaOf(g), def = m.videoOffsetDefined || {};
  return { 1: def[1] ? Number(m.videoOffsets[1]) || 0 : null,
           2: def[2] ? Number(m.videoOffsets[2]) || 0 : null };
};
const analiseOf = g => (g && g.analise) || {};
const ambitoLabel = g => analiseOf(g).propria
  ? "treinada · conta nas próprias"
  : analiseOf(g).equipaTreinada
    ? "equipa treinada · live manda"
    : "scouting · fora das estatísticas próprias, alimenta tendências";
let S = null; // sessao do player
let liveHome = null; // pai original do #panel-live para repor sem duplicar
const AVW = createAvWindowController({ $,
  metaOf, analiseOf, getS: () => S,
  getGameById: id => (ctx.store.games || []).find(g => g.id === id) || null,
  syncClock: g => syncClock(g), playerLabels: g => playerLabels(g),
  mostrarMensagem, bindPlayerLoad: g => bindPlayerLoad(g) });
const avSend = (...a) => AVW.send(...a);
const avCloseDetached = (...a) => AVW.closeDetached(...a);
const avResetWindow = () => AVW.reset();
const avApplyModeDom = g => AVW.applyModeDom(g);
const setVideoMode = (mode, g, options) => AVW.setMode(mode, g, options);
const bindPopupDrag = g => AVW.bindDrag(g);
function moveLiveInto(slot) {
  const live = $("panel-live"); if (!live || !slot) return;
  if (!liveHome) liveHome = { parent: live.parentNode, next: live.nextSibling };
  if (live.parentNode !== slot) slot.appendChild(live);
  live.hidden = false;
}
function restoreLive() {
  const live = $("panel-live"); if (!live || !liveHome) return;
  if (live.parentNode !== liveHome.parent)
    liveHome.parent.insertBefore(live, liveHome.next);
  live.hidden = ctx.currentTab !== "live";
}
function command(func, args) {
  if (AVW.isDetached())
    return avSend("command", { func, args: args || [] });
  const p = $("avPlayer");
  if (!p || !p.contentWindow) return false;
  p.contentWindow.postMessage(HostedVideoAdapter.playerCommand(func, args || []),
    HostedVideoAdapter.playerOrigin);
  return true;
}
function bindPlayerLoad(g) {
  const player = $("avPlayer"); if (!player) return;
  player.onload = () => {
    if (AVW.isDetached()) return;
    if (player.contentWindow)
      player.contentWindow.postMessage(
        HostedVideoAdapter.playerListening("avPlayer"),
        HostedVideoAdapter.playerOrigin);
    if (S && S.rate !== 1) command("setPlaybackRate", [S.rate]);
    if (S) command("seekTo", [S.videoSec, true]);
    if (S && S.playing) command("playVideo");
  };
}
function stopPlayer() {
  if (S && S.timer) clearInterval(S.timer);
  S = null; ctx._avVideoSegundo = null; ctx._avAfterEvent = null;
}
function persistPosition(g) {
  if (!g || !S || S.consult) return;
  const videoSec = Math.round(S.videoSec), parte = g.part;
  ctx.mutateGame(ctx.domainActions.GAME_PATCHED, x => {
    x.analise = { ...(x.analise || {}), ultimoVideoSec: videoSec,
      velocidade: S.rate, pausarAoRegistar: !!analiseOf(x).pausarAoRegistar };
  }, { validate: "lifecycle", snapshot: false });
  void parte;
}
function accrueMinutes(g, delta) {
  if (!(delta > 0) || delta > 2 || g.fastMode) return;
  const court = g.onCourtByTeam || {};
  if (!["MinhaEquipa", "Adversário"].some(t => (court[t] || []).length)) return;
  ctx.mutateGame(ctx.domainActions.MINUTES_TICKED, x => {
    if (!x.minutesByCourt) x.minutesByCourt = { MinhaEquipa: {}, "Adversário": {} };
    if (!x.minutesByCipa) x.minutesByCipa = {};
    ["MinhaEquipa", "Adversário"].forEach(team => {
      (court[team] || []).map(String).forEach(k => {
        const next = Math.min(3600, (Number(x.minutesByCourt[team][k]) || 0) + delta);
        x.minutesByCourt[team][k] = next;
        const pl = (x.rosters[team] || []).find(p => String(p[2] || p[1]) === k);
        if (team === "MinhaEquipa" || (pl && String(pl[2]) === k))
          x.minutesByCipa[k] = Math.max(Number(x.minutesByCipa[k]) || 0, next);
      });
    });
  }, { validate: "court", snapshot: false });
}
function syncClock(g) {
  if (!g || !S || S.consult || g.finished) return;
  const anchors = anchorsOf(g);
  // A atravessar a ancora da 2.a parte a reproduzir: muda de parte uma
  // vez, fecha os setes aos 30:00 e o relogio passa a derivar dela.
  if (g.part === 1 && anchors[2] != null && S.playing &&
      S.videoSec >= anchors[2] && !S.parte2Auto) {
    S.parte2Auto = true;
    ctx.mutateGame(ctx.domainActions.GAME_LIFECYCLE_CHANGED, x => {
      HandballPlusMinus.closeLineupStints(x, 1800);
      x.part = 2; x.clockElapsed = analiseClockPartSec(S.videoSec, anchors[2]) || 0;
      x.clockStart = null; x.clockHeartbeatAt = null; x.courtFlip = false;
    }, { validate: "lifecycle", snapshot: false });
    S.prevPartSec = g.clockElapsed; save(); render(); return;
  }
  const target = analiseClockPartSec(S.videoSec, anchors[g.part]);
  if (target == null) return;
  const delta = S.prevPartSec == null ? 0 : target - S.prevPartSec;
  if (S.playing) accrueMinutes(g, delta);
  S.prevPartSec = target;
  if (Math.abs(target - (Number(g.clockElapsed) || 0)) > 0.4 || g.clockStart)
    ctx.mutateGame(ctx.domainActions.CLOCK_CHANGED, x => {
      x.clockElapsed = target; x.clockStart = null; x.clockHeartbeatAt = null;
    }, { validate: "lifecycle", snapshot: false });
  const clock = $("clock"); if (clock) clock.textContent = fmtClock(target);
}
function playerLabels(g) {
  if (!S) return;
  const v = $("avVideoTime"), c = $("avGameClock"), play = $("avPlay"),
    resume = $("avResume");
  if (v) v.textContent = "Vídeo " + fmtClock(S.videoSec);
  if (c && g) c.textContent = g.part + ".ª parte · jogo " +
    fmtClock(Number(g.clockElapsed) || 0) + " · " + scoreOf(g).join("–");
  if (play) play.textContent = S.playing ? "⏸ Pausa" : "▶ Play";
  if (resume) resume.hidden = !S.pausedByRegister;
}
function startPlayer(g, consult) {
  if (AVW.gameId() && AVW.gameId() !== g.id) avResetWindow();
  AVW.setGameId(g.id);
  stopPlayer();
  const a = analiseOf(g);
  S = { gameId: g.id, videoSec: Number(a.ultimoVideoSec) || 0, playing: false,
    rate: [0.5, 0.75, 1, 1.25, 1.5, 2].includes(Number(a.velocidade))
      ? Number(a.velocidade) : 1,
    lastAt: Date.now(), consult: !!consult, pausedByRegister: false,
    timer: null, prevPartSec: null, parte2Auto: g.part === 2 };
  ctx._avVideoSegundo = () =>
    S && ctx.game && S.gameId === ctx.game.id ? Math.round(S.videoSec) : null;
  ctx._avAfterEvent = () => {
    if (!S || S.consult || !ctx.game || S.gameId !== ctx.game.id) return;
    persistPosition(ctx.game);
    if (analiseOf(ctx.game).pausarAoRegistar && S.playing) {
      S.playing = false; S.pausedByRegister = true;
      command("pauseVideo"); playerLabels(ctx.game); save();
      mostrarMensagem("Vídeo em pausa ao registar. Toca Retomar vídeo para continuar.");
    }
  };
  S.timer = setInterval(() => {
    if (!S || S.gameId !== g.id) return;
    const now = Date.now(), dt = (now - S.lastAt) / 1000; S.lastAt = now;
    if (S.playing) S.videoSec = Math.max(0, S.videoSec + dt * S.rate);
    if (AVW.isDetached() && AVW.winClosed()) {
      setVideoMode("normal", g, { fromDetached: true });
      mostrarMensagem("Janela destacada fechada: vídeo voltou ao normal no mesmo tempo.");
    } else if (AVW.isDetached() && Date.now() - AVW.heartbeatAt() > 5000) {
      const status = $("avWindowStatus");
      if (status) status.textContent =
        "Sem heartbeat da janela destacada há mais de 5s. Se a fechaste, toca Voltar ao normal.";
      avSend("ping");
    }
    syncClock(g); playerLabels(g);
  }, 250);
  bindPlayerLoad(g);
  avApplyModeDom(g); bindPopupDrag(g);
  playerLabels(g);
}
let messageBound = false;
function bindPlayerMessages() {
  if (messageBound) return; messageBound = true;
  window.addEventListener("message", event => {
    if (!S || AVW.isDetached() ||
        !HostedVideoAdapter.isPlayerOrigin(event.origin)) return;
    if (!$("avPlayer")) return;
    let data = event.data;
    if (typeof data === "string") { try { data = JSON.parse(data); } catch (e) { return; } }
    const info = data && data.info; if (!info) return;
    const g = (ctx.store.games || []).find(x => x.id === S.gameId);
    if (Number.isFinite(Number(info.currentTime))) {
      S.videoSec = Math.max(0, Number(info.currentTime)); S.lastAt = Date.now();
    }
    if (info.playerState === 1) S.playing = true;
    if (info.playerState === 2 || info.playerState === 0) S.playing = false;
    if (Number(info.playbackRate) > 0) S.rate = Number(info.playbackRate);
    if (g) { syncClock(g); playerLabels(g); }
  });
}
function videoCardHtml(g, consult) {
  const m = metaOf(g), a = analiseOf(g), anchors = anchorsOf(g);
  const start = Math.round(Number(a.ultimoVideoSec) || 0);
  const src = m.videoId ? HostedVideoAdapter.embedUrl(m.videoId, start,
    { origin: window.location.origin }) : "";
  const rate = [0.5, 0.75, 1, 1.25, 1.5, 2].includes(Number(a.velocidade))
    ? Number(a.velocidade) : 1;
  return `<section class="hm-card hm-card-pad"><h2>${escHtml(g.teamName)} x ${escHtml(g.oppName)}
    <span class="statePill ${g.finished ? "stateDone" : "stateOpen"}">Análise de vídeo${g.finished ? " terminada" : ""}</span></h2>
    <p class="hint">${escHtml(g.date)} · ${escHtml(g.escalao)} · ${escHtml(g.competition || "")}${g.jornada ? " · " + escHtml(g.jornada) : ""}
    · plantéis ${g.rosters.MinhaEquipa.length}+${g.rosters["Adversário"].length} · ${g.events.length} evento(s)
    · ${escHtml(ambitoLabel(g))}</p>
    <div class="avPlayerDock" id="avPlayerDock"><div class="avPlayerShell" id="avPlayerShell" data-mode="${AVW.gameId() === g.id ? AVW.mode() : "normal"}">
      <div class="avPlayerBar" id="avPlayerBar" hidden><span>⠿ Vídeo popup — arrasta</span>
        <button type="button" class="hm-btn" data-av-window="normal">Voltar ao normal</button></div>
      <div class="clipConsultPlayerWrap">${src
        ? `<iframe id="avPlayer" title="Vídeo da análise" src="${AVW.gameId() === g.id && AVW.isDetached() ? "about:blank" : escHtml(src)}" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen${AVW.gameId() === g.id && AVW.isDetached() ? " hidden" : ""}></iframe>`
        : `<div class="clipConsultPlayerEmpty"><b>YouTube por ligar</b><span>Liga o link no Mac Principal.</span></div>`}
        <div class="clipConsultPlayerEmpty" id="avDetachedPlaceholder" ${AVW.gameId() === g.id && AVW.isDetached() ? "" : "hidden"}>
          <b>Vídeo destacado</b><span>Player na janela separada para o segundo ecrã. Controlos, timestamp e registo continuam aqui; fechar essa janela volta ao normal.</span></div>
      </div>
      <button type="button" class="hm-btn avPopupResize" id="avPopupResize" aria-label="Redimensionar popup do vídeo" title="Redimensionar popup"></button>
    </div></div>
    <div class="row avWindowControls" style="flex-wrap:wrap;margin-top:10px" role="group" aria-label="Janela do vídeo">
      <button type="button" class="hm-btn" id="avDetach" data-av-window="detached" aria-pressed="false" style="flex:1;padding:12px" ${src ? "" : "disabled"}>Destacar vídeo · 2 ecrãs</button>
      <button type="button" class="hm-btn" id="avPopup" data-av-window="popup" aria-pressed="false" style="flex:1;padding:12px" ${src ? "" : "disabled"}>Popup fixo</button>
      <button type="button" class="hm-btn" id="avNormal" data-av-window="normal" aria-pressed="true" style="flex:1;padding:12px" hidden>Voltar ao normal</button>
    </div>
    <p class="hint" id="avWindowStatus" role="status" aria-live="polite">Vídeo normal, por cima da Recolha.</p>
    <div class="row" style="flex-wrap:wrap;margin-top:10px" role="group" aria-label="Controlos do vídeo">
      <button type="button" class="hm-btn hm-btn-primary" id="avPlay" style="flex:1;padding:14px">▶ Play</button>
      <button type="button" class="hm-btn" id="avBack" style="flex:1;padding:14px">−10s</button>
      <button type="button" class="hm-btn" id="avFwd" style="flex:1;padding:14px">+10s</button>
      <label style="flex:1">Velocidade <select id="avRate" style="width:100%;padding:12px">
        ${[0.5, 0.75, 1, 1.25, 1.5, 2].map(r =>
          `<option value="${r}"${r === rate ? " selected" : ""}>${String(r).replace(".", ",")}×</option>`).join("")}
      </select></label>
      <button type="button" class="hm-btn hm-btn-primary" id="avResume" style="flex:1;padding:14px" hidden>Retomar vídeo</button>
    </div>
    <p class="hint" role="status" aria-live="polite"><b id="avVideoTime">Vídeo ${fmtClock(start)}</b>
      · <b id="avGameClock">${g.part}.ª parte · jogo ${fmtClock(Number(g.clockElapsed) || 0)}</b>
      · âncoras 1.ª ${anchors[1] == null ? "por definir" : fmtClock(anchors[1])}
      / 2.ª ${anchors[2] == null ? "por definir" : fmtClock(anchors[2])}</p>
    ${consult ? "" : `<div class="row" style="flex-wrap:wrap">
      <button type="button" class="hm-btn" id="avPart1" style="flex:1;padding:12px">1.ª parte</button>
      <button type="button" class="hm-btn" id="avPart2" style="flex:1;padding:12px">2.ª parte</button>
      <label style="flex:1">Âncora 1.ª parte (vídeo mm:ss)<input id="avAnchor1" value="${anchors[1] == null ? "" : fmtClock(anchors[1])}" placeholder="0:00" style="width:100%;padding:12px"></label>
      <label style="flex:1">Âncora 2.ª parte (vídeo mm:ss)<input id="avAnchor2" value="${anchors[2] == null ? "" : fmtClock(anchors[2])}" placeholder="mm:ss" style="width:100%;padding:12px"></label>
      <button type="button" class="hm-btn" id="avAnchorNow" style="flex:1;padding:12px">Âncora da parte actual = vídeo agora</button>
      <button type="button" class="hm-btn" id="avAnchorSave" style="flex:1;padding:12px">Guardar âncoras</button>
    </div>
    <div class="row" style="flex-wrap:wrap;margin-top:8px">
      <label style="flex:2"><input type="checkbox" id="avPauseRegister" ${a.pausarAoRegistar ? "checked" : ""} style="width:auto">
        Pausar vídeo ao registar (Retomar continua)</label>
      <button type="button" class="hm-btn" id="avUndo" style="flex:1;padding:12px">Desfazer evento</button>
      <button type="button" class="hm-btn" id="avExit" style="flex:1;padding:12px">Sair sem terminar</button>
      <button type="button" class="hm-btn hm-btn-primary" id="avFinish" style="flex:1;padding:12px">Terminar análise</button>
    </div>`}
  </section>`;
}
function bindVideoControls(g, consult) {
  bindPlayerMessages(); startPlayer(g, consult);
  document.querySelectorAll("[data-av-window]").forEach(b =>
    b.onclick = () => setVideoMode(b.dataset.avWindow, g));
  const seek = sec => {
    if (!S) return;
    S.videoSec = Math.max(0, sec); S.lastAt = Date.now();
    command("seekTo", [S.videoSec, true]); syncClock(g); playerLabels(g);
    persistPosition(g);
  };
  $("avPlay").onclick = () => {
    if (!S) return;
    S.playing = !S.playing; S.pausedByRegister = false; S.lastAt = Date.now();
    command(S.playing ? "playVideo" : "pauseVideo");
    if (!S.playing) persistPosition(g);
    playerLabels(g);
  };
  $("avBack").onclick = () => seek((S ? S.videoSec : 0) - 10);
  $("avFwd").onclick = () => seek((S ? S.videoSec : 0) + 10);
  $("avRate").onchange = e => {
    if (!S) return;
    S.rate = Number(e.target.value) || 1;
    command("setPlaybackRate", [S.rate]); persistPosition(g);
  };
  $("avResume").onclick = () => {
    if (!S) return;
    S.playing = true; S.pausedByRegister = false; S.lastAt = Date.now();
    command("playVideo"); playerLabels(g);
  };
  if (consult) return;
  const setPart = part => {
    const anchors = anchorsOf(g);
    if (anchors[part] == null)
      return mostrarMensagem("Define primeiro a âncora da " + part +
        ".ª parte (segundo do vídeo onde a parte começa).");
    if (g.part !== part)
      ctx.mutateGame(ctx.domainActions.GAME_LIFECYCLE_CHANGED, x => {
        if (part === 2) HandballPlusMinus.closeLineupStints(x, 1800);
        x.part = part; x.clockStart = null; x.clockHeartbeatAt = null;
        x.courtFlip = false;
      }, { validate: "lifecycle", snapshot: false });
    if (S) S.parte2Auto = part === 2;
    seek(anchors[part]); save(); render();
  };
  $("avPart1").onclick = () => setPart(1);
  $("avPart2").onclick = () => setPart(2);
  const saveAnchors = (a1, a2) => {
    if (a1 == null) return mostrarMensagem("Âncora da 1.ª parte inválida: usa mm:ss ou segundos.");
    if (a2 != null && a2 <= a1)
      return mostrarMensagem("A âncora da 2.ª parte tem de ser depois da da 1.ª.");
    writePostgameVideo(g, { videoOffsets: { 1: a1, 2: a2 == null ? 0 : a2 },
      videoOffsetDefined: { 1: true, 2: a2 != null } });
    persistPosition(g); save(); syncClock(g); playerLabels(g);
    if ($("avAnchor1")) $("avAnchor1").value = fmtClock(a1);
    if ($("avAnchor2")) $("avAnchor2").value = a2 == null ? "" : fmtClock(a2);
    mostrarMensagem("Âncoras guardadas: 1.ª " + fmtClock(a1) +
      (a2 == null ? " · 2.ª por definir." : " · 2.ª " + fmtClock(a2) + "."));
  };
  $("avAnchorSave").onclick = () => saveAnchors(
    parseVideoOffset($("avAnchor1").value),
    String($("avAnchor2").value).trim() ? parseVideoOffset($("avAnchor2").value) : null);
  $("avAnchorNow").onclick = () => {
    const anchors = anchorsOf(g), now = Math.round(S ? S.videoSec : 0);
    saveAnchors(g.part === 1 ? now : anchors[1], g.part === 2 ? now : anchors[2]);
  };
  $("avPauseRegister").onchange = e => {
    ctx.mutateGame(ctx.domainActions.GAME_PATCHED, x => {
      x.analise = { ...(x.analise || {}), pausarAoRegistar: !!e.target.checked };
    }, { validate: "lifecycle", snapshot: false });
    save();
  };
  $("avUndo").onclick = () => { const b = $("undoBtn"); if (b) b.click(); };
  $("avExit").onclick = async () => {
    if (!await confirmarNaApp("Sair da análise sem terminar?\n\nFica guardada por terminar e retoma-se nesta aba. As outras abas desbloqueiam."))
      return;
    closeAnalysis(g, "inicio");
  };
  $("avFinish").onclick = () => finishAnalysis(g);
}
function closeAnalysis(g, tab) {
  if (S) { command("pauseVideo"); persistPosition(g); }
  avResetWindow(); stopPlayer(); restoreLive(); ctx._avConsultId = null;
  ctx.mutateStore(ctx.domainActions.GAME_LIFECYCLE_CHANGED, store => {
    store.activeAnalysisId = null;
    const current = (store.games || []).find(x => x.id === store.current &&
      !x.analiseVideo && !x.teste) ||
      (store.games || []).find(x => !x.analiseVideo);
    if (current) store.current = current.id;
  }, { snapshotKeys: ["activeAnalysisId", "current"] });
  const current = (ctx.store.games || []).find(x => x.id === ctx.store.current);
  if (current) ctx.game = current;
  ctx.pendingResult = null; ctx.pendingShot = null;
  save(); setTab(tab || "analise-video"); render();
}
async function finishAnalysis(g) {
  const score = scoreOf(g);
  if (!await confirmarNaApp("Terminar a análise?\n\n" + g.teamName + " " +
      score.join("–") + " " + g.oppName + "\n" + g.events.length +
      " eventos. Geram-se os cortes automáticos e abre estatísticas/tendências/relatório. Podes reabrir para editar."))
    return;
  if (S) { command("pauseVideo"); persistPosition(g); }
  avResetWindow(); stopPlayer(); restoreLive();
  ctx.mutateGame(ctx.domainActions.GAME_LIFECYCLE_CHANGED, x => {
    HandballPlusMinus.closeLineupStints(x,
      (x.part - 1) * 1800 + (Number(x.clockElapsed) || 0));
    x.clockStart = null; x.clockHeartbeatAt = null; x.finished = true;
    x.analise = { ...(x.analise || {}), estado: "terminada",
      terminadaEm: new Date().toISOString() };
  }, { validate: "lifecycle" });
  ctx.mutateStore(ctx.domainActions.GAME_LIFECYCLE_CHANGED, store => {
    store.activeAnalysisId = null;
  }, { snapshotKeys: ["activeAnalysisId"] });
  save();
  let clipsMsg = "";
  try {
    const pending = ensureLazy(["posjogo"]); if (pending) await pending;
    const result = tryCallModule("generateAutomaticClipsForGame", null, g);
    clipsMsg = result ? " " + result.clips.length + " corte(s) automático(s) gerado(s)."
      : " Cortes por gerar na aba Vídeo.";
  } catch (e) {
    clipsMsg = " Cortes não gerados agora (" + (e.message || e) +
      "); gera-os na aba Vídeo, nada foi apagado.";
  }
  save(); ctx._avConsultId = g.id; setTab("analise-video");
  mostrarMensagem("Análise terminada: " + g.teamName + " " + score.join("–") +
    " " + g.oppName + "." + clipsMsg +
    " Sincroniza com a Drive (só metadados; o vídeo nunca vai para a Drive).");
}
export function abrirAnaliseVideo(id) {
  const g = (ctx.store.games || []).find(x => x.id === id && x.analiseVideo);
  if (!g) return false;
  if (g.finished || !principal()) { ctx._avConsultId = g.id; setTab("analise-video"); return true; }
  ctx.game = g; ctx.pendingResult = null; ctx.pendingShot = null;
  ctx.mutateStore(ctx.domainActions.GAME_LIFECYCLE_CHANGED, store => {
    store.activeAnalysisId = g.id; store.uiTab = "analise-video";
  }, { snapshotKeys: ["activeAnalysisId", "uiTab"] });
  save(); setTab("analise-video"); render();
  return true;
}
function reportText(g) {
  const agg = aggregateEvents([g], { allowAnaliseVideo: true });
  const teams = Object.values(agg.teams || {});
  const byName = n => teams.find(t => t.name === n) || {};
  const line = (label, a, b) => label + ": " + a + " – " + b;
  const fmt = (v, d) => v == null || !Number.isFinite(Number(v)) ? "—"
    : Number(v).toFixed(d == null ? 0 : d).replace(".", ",");
  const A = byName(g.teamName), B = byName(g.oppName);
  const clips = Object.values(metaOf(g).clips || {});
  const withVideo = g.events.filter(e => e.videoSegundo != null).length;
  const anchors = anchorsOf(g);
  const top = Object.values(agg.players || {})
    .sort((x, y) => y.goals - x.goals || y.shots - x.shots).slice(0, 6)
    .map(p => "- " + semAcentos(p.team) + " · " + p.numero + " " +
      semAcentos(p.name) + ": " + p.goals + "/" + p.shots +
      " golos/remates, xG " + fmt(p.xg, 2) + " (n=" + p.xgShots + ")")
    .join("\n");
  return ["Relatório de análise de vídeo — " + g.teamName + " " +
      scoreOf(g).join("–") + " " + g.oppName,
    g.date + " · " + g.escalao + " · " + (g.competition || "") +
      " · âncoras 1.ª " + (anchors[1] == null ? "por definir" : fmtClock(anchors[1])) +
      " / 2.ª " + (anchors[2] == null ? "por definir" : fmtClock(anchors[2])),
    ambitoLabel(g) + ".",
    line("Golos", A.goals || 0, B.goals || 0),
    line("Remates", A.shots || 0, B.shots || 0),
    line("Eficácia", (A.shots ? Math.round(100 * A.goals / A.shots) + "%" : "—"),
      (B.shots ? Math.round(100 * B.goals / B.shots) + "%" : "—")),
    line("xG total (n remates com xG)",
      fmt(A.xg, 2) + " (n=" + (A.xgShots || 0) + ")",
      fmt(B.xg, 2) + " (n=" + (B.xgShots || 0) + ")"),
    line("Perdas sem remate", (A.perdas || 0) + (A.roubos || 0),
      (B.perdas || 0) + (B.roubos || 0)),
    line("PACE simples/completo",
      (A.paceSimples || 0) + "/" + (A.paceCompleto || 0),
      (B.paceSimples || 0) + "/" + (B.paceCompleto || 0)),
    line("7m golos/remates", (A.seteGoals || 0) + "/" + (A.seteShots || 0),
      (B.seteGoals || 0) + "/" + (B.seteShots || 0)),
    line("Exclusões/desqualificações", A.excl || 0, B.excl || 0),
    "Eventos: " + g.events.length + " · com timestamp de vídeo: " +
      withVideo + "/" + g.events.length + " · cortes automáticos: " + clips.length,
    "Principais marcadoras:\n" + (top || "- sem remates registados"),
    HandballPlaybookTendencies.opponentTendenciesText([g], g.teamName),
    HandballPlaybookTendencies.opponentTendenciesText([g], g.oppName)
  ].join("\n");
}
function consultHtml(g) {
  const agg = aggregateEvents([g], { allowAnaliseVideo: true });
  const rows = Object.values(agg.teams || {}).map(t =>
    `<tr><td>${escHtml(t.name)}</td><td>${t.goals}</td><td>${t.shots}</td>
     <td>${t.shots ? Math.round(100 * t.goals / t.shots) + "%" : "—"}</td>
     <td>${Number(t.xg || 0).toFixed(2).replace(".", ",")} (n=${t.xgShots || 0})</td>
     <td>${(t.perdas || 0) + (t.roubos || 0)}</td><td>${t.paceSimples}/${t.paceCompleto}</td>
     <td>${t.seteGoals}/${t.seteShots}</td><td>${t.excl}</td></tr>`).join("");
  const m = metaOf(g), clips = Object.values(m.clips || {})
    .sort((a, b) => a.startSeconds - b.startSeconds);
  const clipRows = clips.slice(0, 80).map(c => {
    const url = m.videoUrl
      ? HostedVideoAdapter.timestampUrl(m.videoUrl, c.startSeconds) : "";
    return `<div class="gameRow"><span><b>${escHtml(c.label)}</b>
      <small>vídeo ${fmtClock(c.startSeconds)}–${fmtClock(c.endSeconds)} · ${escHtml(c.status || "proposto")}</small></span>
      ${url ? `<a href="${escHtml(url)}" target="_blank" rel="noopener noreferrer">▶ YouTube ${fmtClock(c.startSeconds)}</a>` : ""}</div>`;
  }).join("");
  const aggByName = n => Object.values(agg.teams || {})
    .find(t => t.name === n) || {};
  const kickCards = HandballAnalysisCards.analysisCardsHtml({
    id: "analise-video", labelA: g.teamName, labelB: g.oppName,
    games: [g], aggA: aggByName(g.teamName), aggB: aggByName(g.oppName),
    clipsByGame: { [g.id]: clips },
    sideOf: (game, e) => e.equipa === "MinhaEquipa" ? 0
      : e.equipa === "Adversário" ? 1 : null,
    urlFor: (game, sec) => sec != null && m.videoUrl
      ? HostedVideoAdapter.timestampUrl(m.videoUrl, sec) : ""
  });
  return videoCardHtml(g, true) + `
  <section class="hm-card hm-card-pad"><h2>Cartões de análise</h2>${kickCards}</section>
  <section class="hm-card hm-card-pad"><h2>Estatísticas da análise</h2>
    <div class="tableWrap"><table><tr><th>Equipa</th><th>Golos</th><th>Rem.</th><th>Efic.</th>
    <th>xG total (n)</th><th>Perdas</th><th>PACE s./c.</th><th>7m</th><th>Excl.</th></tr>${rows}</table></div>
    ${g.finished ? `<h3>Tendências — ${escHtml(g.teamName)}</h3>
      ${HandballPlaybookTendencies.opponentTendenciesHtml([g], g.teamName, {})}
      <h3>Tendências — ${escHtml(g.oppName)}</h3>
      ${HandballPlaybookTendencies.opponentTendenciesHtml([g], g.oppName, {})}`
      : `<p class="hint">Análise por terminar no Mac Principal: tendências fecham ao terminar.</p>`}
  </section>
  <section class="hm-card hm-card-pad"><h2>Cortes automáticos (${clips.length})</h2>
    ${clipRows || `<p class="hint">Sem cortes gerados ainda${g.finished ? " — gera-os na aba Vídeo." : " — nascem ao terminar a análise."}</p>`}
    ${clips.length > 80 ? `<p class="hint">A mostrar 80 de ${clips.length}; lista completa e sequências na aba Vídeo.</p>` : ""}
    <p class="row"><button type="button" class="hm-btn" id="avOpenCortes" style="flex:1;padding:12px">Abrir cortes na aba Vídeo</button>
    ${principal() && g.finished ? `<button type="button" class="hm-btn" id="avReopen" style="flex:1;padding:12px">Reabrir análise para editar</button>` : ""}
    <button type="button" class="hm-btn" id="avBackList" style="flex:1;padding:12px">Voltar às análises</button></p>
  </section>
  <section class="hm-card hm-card-pad"><h2>Relatório</h2>
    <pre id="avReport" style="white-space:pre-wrap">${escHtml(reportText(g))}</pre>
    <p class="row"><button type="button" class="hm-btn hm-btn-primary" id="avCopyReport" style="flex:1;padding:12px">Copiar relatório</button>
    <button type="button" class="hm-btn" data-action="print" style="flex:1;padding:12px">Imprimir / guardar PDF</button></p>
  </section>`;
}
function bindConsult(g) {
  bindVideoControls(g, true);
  HandballAnalysisCards.bindAnalysisCards($("panel-analise-video"), () => {
    ctx._avConsultId = g.id; renderAnaliseVideoTab(true);
  });
  $("avBackList").onclick = () => {
    avResetWindow(); stopPlayer(); ctx._avConsultId = null; renderAnaliseVideoTab(true);
  };
  $("avOpenCortes").onclick = async () => {
    persistPosition(g); avResetWindow(); stopPlayer();
    try { const p = ensureLazy(["leitura", "posjogo"]); if (p) await p; }
    catch (e) { /* fallback abaixo */ }
    if (!tryCallModule("abrirJogo", undefined, g.id, undefined, "video"))
      setTab("video");
  };
  const reopen = $("avReopen");
  if (reopen) reopen.onclick = async () => {
    if (!await confirmarNaApp("Reabrir a análise para editar?\n\nVolta a ficar aberta (fora das estatísticas próprias) e os cortes regeneram ao terminar outra vez."))
      return;
    avResetWindow(); stopPlayer(); ctx._avConsultId = null;
    ctx.mutateGame(ctx.domainActions.GAME_LIFECYCLE_CHANGED, x => {
      x.finished = false;
      x.analise = { ...(x.analise || {}), estado: "aberta", terminadaEm: null };
    }, { game: g, validate: "lifecycle" });
    abrirAnaliseVideo(g.id);
  };
  $("avCopyReport").onclick = async () => {
    const text = $("avReport").textContent;
    try { await navigator.clipboard.writeText(text); mostrarMensagem("Relatório copiado."); }
    catch (e) { mostrarMensagem("Não foi possível copiar automaticamente; selecciona o texto do relatório."); }
  };
}
function listHtml() {
  if (ctx._avFixture) {
    avSelectedFixture = ctx._avFixture; ctx._avFixture = null;
    avFixtureFilters = { ...avFixtureFilters,
      season: avSelectedFixture.season || avFixtureFilters.season,
      date: avSelectedFixture.data || avFixtureFilters.date };
  }
  const fixtures = HandballOrganization.calendarFixtureRows(ctx.store);
  const fixtureSeasons = [...new Set(fixtures.map(r => r.season).filter(Boolean))].sort().reverse();
  const fixtureCompetitions = [...new Map(fixtures
    .filter(r => r.competitionEntityId)
    .map(r => [r.competitionEntityId,
      { id: r.competitionEntityId, kind: r.competitionKind || "",
        label: (r.competitionName || r.competicao) + " · " + r.season }]))
    .values()].sort((a, b) => a.label.localeCompare(b.label, "pt"));
  const fixtureComp = fixtureCompetitions
    .find(c => c.id === avFixtureFilters.competition);
  const fixtureStageLabel = fixtureComp
    ? HandballOrganization.stageFieldLabel(fixtureComp.kind)
    : "Fase/Zona · Eliminatória";
  const fixtureStageAll = fixtureComp && fixtureComp.kind === "taca"
    ? "Todas as eliminatórias" : fixtureComp
      ? "Todas as fases/zonas" : "Todas as fases/zonas e eliminatórias";
  const fixtureStages = fixtureComp && fixtureComp.kind === "taca"
    ? HandballOrganization.TACA_ELIMINATORIAS.map(r => {
        const hit = fixtures.find(x =>
          x.competitionEntityId === fixtureComp.id &&
          x.phaseLabel === r.label);
        return { id: hit ? hit.phaseEntityId : "eliminatoria:" + r.label,
          label: r.label }; })
    : [...new Map(fixtures.filter(r => r.phaseLabel &&
        (!avFixtureFilters.competition ||
          r.competitionEntityId === avFixtureFilters.competition))
        .map(r => [r.phaseEntityId,
          { id: r.phaseEntityId, label: r.phaseLabel }])).values()]
        .sort((a, b) => HandballOrganization.compareStageLabels(
          a.label, b.label));
  const sel = avSelectedFixture;
  const list = analisesVideo(ctx.store);
  const open = list.filter(g => !g.finished), done = list.filter(g => g.finished);
  const today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  const names = [...new Set((teamCatalog() || []).map(t => t.name).filter(Boolean))].sort();
  const rows = list.map(g => {
    const clips = Object.keys(metaOf(g).clips || {}).length;
    return `<article class="calendarRow"><div class="calendarWhen"><b>${escHtml(g.date)}</b>
      <span>${escHtml(g.escalao)}</span></div>
      <div class="calendarMatch"><b>${escHtml(g.teamName)} ${scoreOf(g).join("–")} ${escHtml(g.oppName)}</b>
      <small>Análise de vídeo ${g.finished ? "terminada" : "por terminar"} · ${escHtml(ambitoLabel(g))} · ${g.events.length} evento(s) · ${clips} corte(s)</small></div>
      <button type="button" class="hm-btn hm-btn-primary" data-av-open="${escHtml(g.id)}">
        ${!g.finished && principal() ? "Continuar análise" : "Consultar"}</button>
      ${principal() ? `<button type="button" class="hm-btn" data-av-delete="${escHtml(g.id)}" style="color:var(--adv);font-weight:800">Apagar</button>` : ""}
    </article>`;
  }).join("");
  return `<section class="hm-card hm-card-pad"><div class="screenHero">
    <span class="screenEyebrow">Principal · Análise de vídeo</span><h2>Análise de vídeo</h2>
    <div class="heroStats"><div class="heroStat"><b>${open.length}</b><span>por terminar</span></div>
    <div class="heroStat"><b>${done.length}</b><span>terminadas</span></div></div>
    <p class="hint">Scouting fora das próprias; treinada sem live conta nas próprias, com live não duplica.</p></div>
    ${principal() ? `<div class="avFixtureBox">
      <h3>Jogos do calendário</h3>
      <div class="filters">
        <input id="avFixtureSearch" type="search" value="${escHtml(avFixtureFilters.search)}" placeholder="Pesquisar equipas, competição, jornada ou recinto" aria-label="Pesquisar jogos do calendário">
        <label>Época<select id="avFixtureSeason"><option value="">Todas as épocas</option>
          ${fixtureSeasons.map(x => `<option value="${escHtml(x)}"${x === avFixtureFilters.season ? " selected" : ""}>${escHtml(x)}</option>`).join("")}</select></label>
        <label>Escalão<select id="avFixtureEscalaoBase"><option value="">Todos os escalões</option>
          ${["Sénior", "Sub18", "Sub16", "Sub14", "Sub12"].map(x =>
            `<option value="${x}"${x === avFixtureFilters.escalaoBase ? " selected" : ""}>${x}</option>`).join("")}</select></label>
        <label>Género<select id="avFixtureGenero"><option value="">Todos os géneros</option>
          ${GENEROS.map(x => `<option value="${x.key}"${x.key === avFixtureFilters.genero ? " selected" : ""}>${x.label}</option>`).join("")}</select></label>
        <label>Data<input id="avFixtureDate" type="date" value="${escHtml(avFixtureFilters.date)}"></label>
        <label>Competição<select id="avFixtureCompetition"><option value="">Todas as competições</option>
          ${fixtureCompetitions.map(x => `<option value="${escHtml(x.id)}"${x.id === avFixtureFilters.competition ? " selected" : ""}>${escHtml(x.label)}</option>`).join("")}</select></label>
        <label>${escHtml(fixtureStageLabel)}<select id="avFixturePhase" aria-label="${escHtml(fixtureStageLabel)}"><option value="">${escHtml(fixtureStageAll)}</option>
          ${fixtureStages.map(x => `<option value="${escHtml(x.id)}"${x.id === avFixtureFilters.phase ? " selected" : ""}>${escHtml(x.label)}</option>`).join("")}</select></label>
      </div>
      <p class="hint" id="avFixtureCount"></p>
      <div class="avFixtureList" id="avFixtureList"></div>
      ${fixtures.length ? "" : `<p class="emptyState">Calendário oficial ainda não está neste aparelho. Sincroniza com a Drive ou cria manualmente abaixo.</p>`}
    </div>
    <div class="filters">
      <input id="avSeason" value="${escHtml(sel?.season || seasonOf(today.toISOString().slice(0, 10)))}" placeholder="Época" aria-label="Época">
      <label>Escalão<select id="avEscalaoBase">${["Sénior", "Sub18", "Sub16", "Sub14", "Sub12"]
        .map(x => `<option${x === (sel?.escalaoBase || escalaoBase(sel?.escalao || "Sénior")) ? " selected" : ""}>${x}</option>`).join("")}</select></label>
      <label>Género<select id="avGenero">${GENEROS.map(x =>
        `<option value="${x.key}"${x.key === (sel?.genero || "feminino") ? " selected" : ""}>${x.label}</option>`).join("")}</select></label>
      <input id="avDate" type="date" value="${escHtml(sel?.data || today.toISOString().slice(0, 10))}" aria-label="Data do jogo">
      <label>Competição<input id="avCompetition" value="${escHtml(sel?.competitionName || sel?.competicao || "Campeonato")}" placeholder="Campeonato ou Taça de Portugal" aria-label="Competição"></label>
      <label><span id="avPhaseLabel">${escHtml(HandballOrganization.stageFieldLabel(sel?.competitionKind || HandballOrganization.competitionKindFor(sel?.competitionName || sel?.competicao || "", sel?.competitionCode || "")))}</span><input id="avPhase" list="avPhaseList" value="${escHtml(sel?.phaseLabel || "")}" placeholder="${escHtml(HandballOrganization.stageFieldLabel(sel?.competitionKind || HandballOrganization.competitionKindFor(sel?.competitionName || sel?.competicao || "", sel?.competitionCode || "")))}" aria-label="Etapa da competição"><datalist id="avPhaseList"></datalist></label>
      <input id="avJornada" value="${escHtml(sel?.jornada || "")}" placeholder="Jornada" aria-label="Jornada">
    </div>
    <div class="filters" style="margin-top:8px">
      <input id="avHome" list="avTeamList" value="${escHtml(sel?.casa || "")}" placeholder="Equipa A" aria-label="Equipa A">
      <input id="avAway" list="avTeamList" value="${escHtml(sel?.fora || "")}" placeholder="Equipa B" aria-label="Equipa B">
      <datalist id="avTeamList">${names.map(n => `<option value="${escHtml(n)}">`).join("")}</datalist>
    </div>
    <div class="filters" style="margin-top:8px">
      <input id="avYoutube" type="url" inputmode="url" placeholder="${HostedVideoAdapter.placeholder}" aria-label="Link YouTube">
      <label>Âncora 1.ª parte (vídeo mm:ss)<input id="avCreateAnchor1" value="0:00"></label>
      <label>Âncora 2.ª parte (vídeo mm:ss)<input id="avCreateAnchor2" placeholder="opcional"></label>
    </div>
    <p><label><input type="checkbox" id="avPrivacy" style="width:auto">
      Confirmo que o vídeo está <b>não listado</b> (não público nem privado).</label></p>
    <p><label><input type="checkbox" id="avCreatePause" checked style="width:auto">
      Pausar vídeo ao registar (Retomar continua)</label></p>
    <p class="hint" id="avRosterPreview"></p>
    <button type="button" class="hm-btn hm-btn-primary" id="avCreate" style="width:100%;padding:16px">
      Criar análise e abrir</button>`
    : `<p class="hint">iPad Ao vivo/consulta: aqui só consultas análises sincronizadas do Mac Principal (vídeo, estatísticas, tendências, cortes e relatório). Criar/editar é no Mac.</p>`}
    <div class="calendarList" style="margin-top:14px">${rows ||
      `<p class="emptyState">Sem análises de vídeo ainda.</p>`}</div>
  </section>`;
}
function bindList() {
  document.querySelectorAll("[data-av-open]").forEach(b =>
    b.onclick = () => abrirAnaliseVideo(b.dataset.avOpen));
  document.querySelectorAll("[data-av-delete]").forEach(b =>
    b.onclick = async () => {
      const g = (ctx.store.games || []).find(x => x.id === b.dataset.avDelete);
      if (!g) return;
      if (!await confirmarNaApp("Apagar a análise " + g.teamName + " x " +
          g.oppName + " e os " + g.events.length + " eventos?")) return;
      if (!await confirmarNaApp("Confirmas apagar definitivamente? Fica tombstone para não voltar na sincronização."))
        return;
      deleteGameWithTombstone(g.id); renderAnaliseVideoTab(true);
    });
  if (!principal()) return;
  const fixtures = HandballOrganization.calendarFixtureRows(ctx.store);
  const preview = () => {
    const esc = escalaoComGenero($("avEscalaoBase").value, $("avGenero").value);
    const home = $("avHome").value.trim(), away = $("avAway").value.trim();
    const rh = home ? rosterForTeam(home, $("avSeason").value, esc).length : 0;
    const ra = away ? rosterForTeam(away, $("avSeason").value, esc).length : 0;
    $("avRosterPreview").textContent = home || away
      ? (avSelectedFixture ? "Jogo do calendário seleccionado · " : "") +
        home + ": " + rh + " atleta(s) na base · " + away + ": " + ra +
        " atleta(s) na base. Plantel em falta edita-se na Recolha, sem inventar atletas."
      : "";
  };
  const trainedFixture = row => {
    const teams = HandballGestao.myTeamsForSeason(ctx.store.gestao, row.season);
    const ids = new Set(teams.map(t => t.teamEntityId));
    return ids.has(row.casaTeamEntityId) || ids.has(row.foraTeamEntityId) ||
      teams.some(t => normalizeEscalao(t.escalao) === normalizeEscalao(row.escalao) &&
        [t.teamName, t.clubName, t.teamEntityName].some(n =>
          HandballIdentity.sameTeamIdentity(n || "", row.casa) ||
          HandballIdentity.sameTeamIdentity(n || "", row.fora)));
  };
  const applyFixture = row => {
    avSelectedFixture = row;
    $("avSeason").value = row.season || "";
    $("avEscalaoBase").value = row.escalaoBase || escalaoBase(row.escalao);
    $("avGenero").value = row.genero || "feminino";
    $("avDate").value = row.data || "";
    $("avCompetition").value = row.competitionName || row.competicao || "Campeonato";
    $("avPhase").value = row.phaseLabel || "";
    $("avJornada").value = row.jornada || "";
    $("avHome").value = row.casa || "";
    $("avAway").value = row.fora || "";
    $("avCompetition").dispatchEvent(new Event("change", { bubbles: true }));
    preview(); renderFixtureRows();
    mostrarMensagem("Jogo do calendário preenchido: " + row.casa + " x " +
      row.fora + ". Cola o YouTube e confirma as âncoras.");
  };
  function renderFixtureRows() {
    const listEl = $("avFixtureList"), countEl = $("avFixtureCount");
    if (!listEl || !countEl) return;
    const filtered = filterCalendarFixtures(fixtures, avFixtureFilters);
    countEl.textContent = filtered.length + " de " + fixtures.length +
      " jogo(s) do calendário" + (filtered.length > 80
        ? " · a mostrar 80, refina a pesquisa/filtros" : "");
    listEl.innerHTML = filtered.slice(0, 80).map(row => {
      const existing = analysisForCalendarFixture(ctx.store, row);
      const trained = trainedFixture(row);
      const esc = row.escalao;
      const rh = rosterForTeam(row.casa, row.season, esc).length;
      const ra = rosterForTeam(row.fora, row.season, esc).length;
      const selected = avSelectedFixture?.fixtureKey === row.fixtureKey;
      return `<article class="avFixtureRow${selected ? " avFixtureSelected" : ""}">
        <div><b>${escHtml(row.data)}${row.hora ? " · " + escHtml(row.hora) : ""} · ${escHtml(row.casa)} x ${escHtml(row.fora)}</b>
        <small>${escHtml(row.season)} · ${escHtml(row.escalao)}${row.jornada ? " · " + escHtml(row.jornada) : ""} · ${escHtml(row.competitionName || row.competicao || "")}${row.phaseLabel ? " · " + escHtml(row.phaseLabel) : ""}${row.recinto ? " · " + escHtml(row.recinto) : ""}${row.golosCasa != null && row.golosFora != null ? " · " + escHtml(row.golosCasa) + "–" + escHtml(row.golosFora) : ""} · plantéis ${rh}+${ra}${trained ? " · equipa treinada" : ""}${existing ? " · análise já existe" : ""}</small></div>
        ${existing
          ? `<button type="button" class="hm-btn hm-btn-primary" data-av-fixture-open="${escHtml(existing.id)}">${existing.finished ? "Consultar análise" : "Continuar análise"}</button>`
          : `<button type="button" class="hm-btn${selected ? " hm-btn-primary" : ""}" data-av-fixture="${escHtml(row.fixtureKey)}" aria-pressed="${selected}">${selected ? "Seleccionado" : "Usar este jogo"}</button>`}
      </article>`;
    }).join("") || `<p class="emptyState">Sem jogos do calendário com estes filtros.</p>`;
    listEl.querySelectorAll("[data-av-fixture]").forEach(b => b.onclick = () => {
      const row = fixtures.find(r => r.fixtureKey === b.dataset.avFixture);
      if (row) applyFixture(row);
    });
    listEl.querySelectorAll("[data-av-fixture-open]").forEach(b =>
      b.onclick = () => abrirAnaliseVideo(b.dataset.avFixtureOpen));
  }
  const bindFixtureFilter = (id, key, event) => {
    const el = $(id); if (!el) return;
    el.addEventListener(event, () => {
      avFixtureFilters = { ...avFixtureFilters, [key]: el.value };
      renderFixtureRows();
    });
  };
  bindFixtureFilter("avFixtureSearch", "search", "input");
  bindFixtureFilter("avFixtureSeason", "season", "change");
  bindFixtureFilter("avFixtureEscalaoBase", "escalaoBase", "change");
  bindFixtureFilter("avFixtureGenero", "genero", "change");
  bindFixtureFilter("avFixtureDate", "date", "change");
  const refreshAvStage = () => {
    const comp = $("avCompetition")?.value || "";
    const parsed = HandballOrganization.parseCompetition(comp || "Campeonato",
      { season: $("avSeason")?.value,
        escalao: escalaoComGenero($("avEscalaoBase").value, $("avGenero").value),
        phaseLabel: $("avPhase")?.value || "" });
    const label = HandballOrganization.stageFieldLabel(parsed.kind);
    const lab = $("avPhaseLabel"); if (lab) lab.textContent = label;
    const input = $("avPhase");
    if (input) { input.placeholder = label;
      input.setAttribute("aria-label", label);
      if (parsed.kind === "taca" && parsed.phaseLabel)
        input.value = parsed.phaseLabel;
      if (parsed.kind !== "taca" &&
          HandballOrganization.normalizeCupRound(input.value))
        input.value = ""; }
    const list = $("avPhaseList");
    if (list) list.innerHTML = (parsed.kind === "taca"
      ? HandballOrganization.TACA_ELIMINATORIAS.map(r => r.label)
      : [...new Set(fixtures.map(r => r.phaseLabel).filter(Boolean)
          .filter(x => !HandballOrganization.normalizeCupRound(x)))].sort())
      .map(x => `<option value="${escHtml(x)}">`).join("");
  };
  bindFixtureFilter("avFixturePhase", "phase", "change");
  const fixtureCompEl = $("avFixtureCompetition");
  if (fixtureCompEl) fixtureCompEl.addEventListener("change", () => {
    avFixtureFilters = { ...avFixtureFilters,
      competition: fixtureCompEl.value, phase: "" };
    renderAnaliseVideoTab(true);
  });
  $("avCompetition").addEventListener("change", refreshAvStage);
  $("avCompetition").addEventListener("input", refreshAvStage);
  refreshAvStage();
  const clearFixtureIfEdited = () => {
    if (!avSelectedFixture) { preview(); return; }
    const row = avSelectedFixture;
    const same = $("avSeason").value === row.season &&
      $("avEscalaoBase").value === (row.escalaoBase || escalaoBase(row.escalao)) &&
      $("avGenero").value === (row.genero || "feminino") &&
      $("avDate").value === row.data &&
      $("avCompetition").value === (row.competitionName || row.competicao || "Campeonato") &&
      $("avPhase").value === (row.phaseLabel || "") &&
      $("avJornada").value === (row.jornada || "") &&
      $("avHome").value.trim() === row.casa &&
      $("avAway").value.trim() === row.fora;
    if (!same) { avSelectedFixture = null; renderFixtureRows(); }
    preview();
  };
  ["avSeason", "avEscalaoBase", "avGenero", "avDate", "avCompetition",
   "avPhase", "avJornada", "avHome", "avAway"]
    .forEach(id => $(id).onchange = clearFixtureIfEdited);
  renderFixtureRows(); preview();
  $("avCreate").onclick = async () => {
    const home = $("avHome").value.trim(), away = $("avAway").value.trim();
    const esc = escalaoComGenero($("avEscalaoBase").value, $("avGenero").value);
    const season = $("avSeason").value.trim() || seasonOf($("avDate").value);
    if (!home || !away) return mostrarMensagem("Escolhe as duas equipas.");
    if (semAcentos(home).toLowerCase() === semAcentos(away).toLowerCase())
      return mostrarMensagem("As duas equipas têm de ser diferentes.");
    const fixture = avSelectedFixture || fixtures.find(row =>
      row.data === $("avDate").value && row.season === season &&
      normalizeEscalao(row.escalao) === normalizeEscalao(esc) &&
      ((HandballIdentity.sameTeamIdentity(row.casa, home) &&
        HandballIdentity.sameTeamIdentity(row.fora, away)) ||
       (HandballIdentity.sameTeamIdentity(row.casa, away) &&
        HandballIdentity.sameTeamIdentity(row.fora, home)))) || null;
    const existing = fixture
      ? analysisForCalendarFixture(ctx.store, fixture) : null;
    if (existing) {
      mostrarMensagem("Este jogo do calendário já tem análise de vídeo; abri a existente sem duplicar.");
      abrirAnaliseVideo(existing.id); return;
    }
    const parsed = HostedVideoAdapter.parse($("avYoutube").value);
    const a1 = parseVideoOffset($("avCreateAnchor1").value);
    const a2 = String($("avCreateAnchor2").value).trim()
      ? parseVideoOffset($("avCreateAnchor2").value) : null;
    if (!parsed) return mostrarMensagem("Link YouTube inválido: cola o link não listado do jogo.");
    if (!$("avPrivacy").checked)
      return mostrarMensagem("Confirma que o vídeo está não listado antes de criar.");
    if (a1 == null) return mostrarMensagem("Âncora da 1.ª parte inválida: usa mm:ss ou segundos.");
    if (a2 != null && a2 <= a1)
      return mostrarMensagem("A âncora da 2.ª parte tem de ser depois da da 1.ª.");
    const rh = rosterForTeam(home, season, esc), ra = rosterForTeam(away, season, esc);
    if ((!rh.length || !ra.length) && !await confirmarNaApp(
        "Plantel em falta na base (" + home + ": " + rh.length + " · " +
        away + ": " + ra.length + ").\n\nCriar mesmo assim e editar plantéis na Recolha? Nenhum atleta é inventado."))
      return;
    const equipaTreinada = fixture
      ? trainedFixture(fixture)
      : HandballGestao.myTeamsForSeason(ctx.store.gestao, season).some(t =>
          normalizeEscalao(t.escalao) === normalizeEscalao(esc) &&
          [t.teamName, t.clubName, t.teamEntityName].some(n =>
            HandballIdentity.sameTeamIdentity(n || "", home) ||
            HandballIdentity.sameTeamIdentity(n || "", away)));
    const registoAoVivo = fixture ? (ctx.store.games || []).find(g =>
      !g.analiseVideo && !g.teste &&
      ((g.fpaGame && [fixture.jogoNum, fixture.id].filter(Boolean)
        .some(r => String(g.fpaGame).split(/\D+/).includes(String(r)))) ||
       (g.date === fixture.data &&
        normalizeEscalao(g.escalao) === normalizeEscalao(fixture.escalao) &&
        ((HandballIdentity.sameTeamIdentity(g.teamName, fixture.casa) &&
          HandballIdentity.sameTeamIdentity(g.oppName, fixture.fora)) ||
         (HandballIdentity.sameTeamIdentity(g.teamName, fixture.fora) &&
          HandballIdentity.sameTeamIdentity(g.oppName, fixture.casa)))))) : null;
    const propria = equipaTreinada && !registoAoVivo;
    const created = criarJogoComEquipas({
      season, escalao: esc, escalaoBase: $("avEscalaoBase").value,
      genero: $("avGenero").value, home, away,
      countryName: fixture?.countryName || "Portugal",
      countryId: fixture?.countryId || "",
      competition: $("avCompetition").value.trim() || "Campeonato",
      phaseName: fixture?.phaseName || "", zone: fixture?.zone || "",
      phaseLabel: $("avPhase").value.trim(),
      eliminatoria: HandballOrganization.normalizeCupRound(
        $("avPhase").value.trim())?.label || fixture?.eliminatoria || "",
      jornada: $("avJornada").value.trim(),
      date: $("avDate").value, analiseVideo: true,
      fpaGame: fixture ? [fixture.jogoNum, fixture.id].filter(Boolean).join(" / ") : "",
      fixtureHome: fixture?.casa || home, fixtureAway: fixture?.fora || away,
      fixtureHora: fixture?.hora || "", fixtureRecinto: fixture?.recinto || "",
      analise: { estado: "aberta", criadaEm: new Date().toISOString(),
        equipaTreinada, propria,
        duplicadoComRegistoAoVivo: !!registoAoVivo,
        pausarAoRegistar: !!$("avCreatePause").checked,
        velocidade: 1, ultimoVideoSec: a1,
        ...(fixture ? { fixtureKey: fixture.fixtureKey,
          fonte: "calendario", fixture: fixtureSnapshot(fixture) } : {}) }
    }, false);
    if (!created) return mostrarMensagem(ctx.lastCreateGameError ||
      "Não foi possível criar a análise.");
    const g = created.game;
    writePostgameVideo(g, { videoUrl: parsed.url,
      privacyConfirmedAt: new Date().toISOString(),
      videoOffsets: { 1: a1, 2: a2 == null ? 0 : a2 },
      videoOffsetDefined: { 1: true, 2: a2 != null } });
    avSelectedFixture = null;
    save(); renderAnaliseVideoTab(true); render();
    mostrarMensagem("Análise criada: " + home + " (" + rh.length +
      ") x " + away + " (" + ra.length + "). " +
      (propria
        ? "Conta nas próprias. "
        : equipaTreinada
          ? "Live manda. "
          : "Scouting. ") +
      "YouTube em cima, Recolha completa por baixo.");
  };
}
export function renderAnaliseVideoTab(force) {
  const panel = $("panel-analise-video"); if (!panel) return;
  const openId = principal() ? ctx.store.activeAnalysisId : null;
  const open = openId && (ctx.store.games || [])
    .find(g => g.id === openId && g.analiseVideo && !g.finished);
  if (open) {
    if (!force && S && S.gameId === open.id && $("avPlayer")) return;
    stopPlayer(); restoreLive(); ctx.game = open;
    panel.innerHTML = videoCardHtml(open, false) +
      `<div id="avRecolhaSlot"></div>`;
    moveLiveInto($("avRecolhaSlot"));
    bindVideoControls(open, false);
    render();
    return;
  }
  restoreLive();
  const consultId = ctx._avConsultId || ctx._avOpenId;
  ctx._avOpenId = null;
  const consult = consultId && (ctx.store.games || [])
    .find(g => g.id === consultId && g.analiseVideo);
  if (consult && (consult.finished || !principal())) {
    if (!force && S && S.gameId === consult.id && S.consult && $("avPlayer")) return;
    stopPlayer(); panel.innerHTML = consultHtml(consult); bindConsult(consult);
    return;
  }
  if (consult && principal() && !consult.finished) { abrirAnaliseVideo(consult.id); return; }
  avResetWindow(); stopPlayer(); panel.innerHTML = listHtml(); bindList();
}
ctx.registerViewRenderer("analise-video", () => renderAnaliseVideoTab(false));
export const api = registerModule("47-analise-video.mjs",
  { renderAnaliseVideoTab, abrirAnaliseVideo, analisesVideo, isAnaliseVideo,
    analiseClockPartSec, analiseEventVideoSecond,
    analysisForCalendarFixture, filterCalendarFixtures,
    clampAvPopupGeometry, avVideoBusMessage, isAvVideoBusMessage,
    AV_VIDEO_MODES }, "video");
