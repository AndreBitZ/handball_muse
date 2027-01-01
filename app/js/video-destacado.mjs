// Janela separada da Analise de video (segundo ecra). Sem dados da
// base: recebe so videoId/tempo/estado da janela principal e devolve
// heartbeat. BroadcastChannel primeiro, storage como fallback.
import { HostedVideoAdapter } from "./00e-adaptadores.mjs?v=v8.182.0";

const params = new URLSearchParams(window.location.search);
const session = String(params.get("session") || "");
const BUS_KEY = "hm-av-video-bus-v1";
const seen = new Set();
let channel = null;
try { channel = typeof BroadcastChannel === "function"
  ? new BroadcastChannel("hm-av-video-" + session) : null; } catch (e) { channel = null; }
let seq = 0, init = null, videoSec = 0, playing = false, rate = 1;

const send = (type, payload = {}) => {
  if (!session) return;
  const msg = { hmAv: 1, session, from: "detached", type,
    id: session + ":d:" + (++seq) + ":" + Date.now(), at: Date.now(), ...payload };
  try { channel?.postMessage(msg); } catch (e) { /* fallback abaixo */ }
  try { localStorage.setItem(BUS_KEY, JSON.stringify(msg)); } catch (e) { /* sem storage */ }
};
const player = () => /** @type {HTMLIFrameElement|null} */ (document.getElementById("detachedPlayer"));
const command = (func, args = []) => {
  const p = player();
  if (p?.contentWindow) p.contentWindow.postMessage(
    HostedVideoAdapter.playerCommand(func, args), HostedVideoAdapter.playerOrigin);
};
const status = text => { document.getElementById("status").textContent = text; };
const fmt = sec => {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
};
function heartbeat() {
  send("state", { videoSec, playing, rate });
  if (init) status((playing ? "A reproduzir" : "Em pausa") + " · vídeo " +
    fmt(videoSec) + " · controlos e registo na janela principal.");
}
function start(payload) {
  if (!payload?.videoId || (init && init.videoId === payload.videoId)) return;
  init = payload;
  videoSec = Math.max(0, Number(payload.videoSec) || 0);
  playing = !!payload.playing;
  rate = Number(payload.rate) || 1;
  document.title = "handball_muse — " + (payload.title || "vídeo destacado");
  document.getElementById("title").textContent = payload.title || "Vídeo destacado";
  const src = HostedVideoAdapter.embedUrl(payload.videoId, videoSec,
    { autoplay: playing, origin: window.location.origin });
  document.getElementById("stage").innerHTML =
    `<iframe id="detachedPlayer" title="Vídeo destacado da análise" src="${src}" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
  const p = player();
  p.onload = () => {
    p.contentWindow?.postMessage(HostedVideoAdapter.playerListening("detachedPlayer"),
      HostedVideoAdapter.playerOrigin);
    if (rate !== 1) command("setPlaybackRate", [rate]);
    command("seekTo", [videoSec, true]);
    if (playing) command("playVideo");
    heartbeat();
  };
  status("Ligado à janela principal · vídeo " + fmt(videoSec) + ".");
  try {
    const raw = JSON.parse(localStorage.getItem(BUS_KEY) || "null");
    if (raw?.session === session && raw.type === "init")
      localStorage.removeItem(BUS_KEY);
  } catch (e) { /* init nao fica guardado */ }
}
function handle(msg) {
  if (!msg || msg.hmAv !== 1 || msg.session !== session ||
      msg.from !== "main" || !msg.id || seen.has(msg.id)) return;
  seen.add(msg.id); if (seen.size > 200) seen.clear();
  if (msg.type === "init") start(msg);
  else if (msg.type === "command") {
    if (msg.func === "seekTo") videoSec = Math.max(0, Number(msg.args?.[0]) || 0);
    if (msg.func === "playVideo") playing = true;
    if (msg.func === "pauseVideo") playing = false;
    if (msg.func === "setPlaybackRate") rate = Number(msg.args?.[0]) || 1;
    command(msg.func, msg.args || []); heartbeat();
  } else if (msg.type === "return" || msg.type === "close") {
    send("closed", { videoSec, playing, rate }); window.close();
  } else if (msg.type === "ping") heartbeat();
}
if (channel) channel.onmessage = e => handle(e.data);
window.addEventListener("storage", e => {
  if (e.key !== BUS_KEY || !e.newValue) return;
  try { handle(JSON.parse(e.newValue)); } catch (err) { /* mensagem invalida */ }
});
window.addEventListener("message", e => {
  if (!HostedVideoAdapter.isPlayerOrigin(e.origin)) return;
  let data = e.data;
  if (typeof data === "string") { try { data = JSON.parse(data); } catch (err) { return; } }
  const info = data?.info; if (!info) return;
  if (Number.isFinite(Number(info.currentTime)))
    videoSec = Math.max(0, Number(info.currentTime));
  if (info.playerState === 1) playing = true;
  if (info.playerState === 2 || info.playerState === 0) playing = false;
  if (Number(info.playbackRate) > 0) rate = Number(info.playbackRate);
  heartbeat();
});
document.getElementById("returnBtn").onclick = () => {
  send("return", { videoSec, playing, rate });
  setTimeout(() => window.close(), 80);
};
window.addEventListener("beforeunload", () =>
  send("closed", { videoSec, playing, rate }));
if (!session) status("Sessão em falta: fecha esta janela e usa Destacar vídeo na app.");
else {
  send("ready");
  const readyTimer = setInterval(() => {
    if (init) { clearInterval(readyTimer); return; }
    send("ready");
  }, 700);
  setInterval(heartbeat, 500);
}
