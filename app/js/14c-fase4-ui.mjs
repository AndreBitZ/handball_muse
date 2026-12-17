// handball_muse 14c-fase4-ui.mjs - Fase 4 UI (lazy): mapas temporais,
// replay por eventos e playlists de clips na pagina do jogo. Calculo em
// worker quando possivel; fallback diferido fora do Ao vivo. Video so
// pos-jogo, com o link/offset ja guardados no jogo.
import { ctx, registerModule, callModule } from "./contexto.mjs";
import { escHtml, ZONES } from "./01-utils-xg.mjs";
import { HandballFase4, ZONE_LABELS } from "./14-fase4-core.mjs";
const $ = (...a) => callModule("$", ...a);
const fmtClock = (...a) => callModule("fmtClock", ...a);
const videoUrlAt = (...a) => callModule("videoUrlAt", ...a);
const hasLocalVideo = g => { try { return callModule("hasLocalVideo", g); } catch(e) { return false; } };
const videoSecond = (...a) => callModule("videoSecond", ...a);

let worker = null, workerSeq = 0; const pending = new Map();
function runWorker(game) {
  return new Promise((resolve, reject) => {
    try {
      if (!worker) {
        worker = new Worker(new URL("js/14b-fase4-worker.mjs", document.baseURI), { type: "module" });
        worker.onmessage = e => { const p = pending.get(e.data.id); if (!p) return;
          pending.delete(e.data.id); e.data.ok ? p.resolve(e.data.result) : p.reject(new Error(e.data.error)); };
        worker.onerror = err => { pending.forEach(p => p.reject(err)); pending.clear(); worker = null; };
      }
      const id = ++workerSeq; pending.set(id, { resolve, reject });
      worker.postMessage({ id, kind: "game", game: JSON.parse(JSON.stringify(game)) });
      setTimeout(() => { if (pending.has(id)) { pending.delete(id); reject(new Error("worker timeout")); } }, 8000);
    } catch (e) { reject(e); }
  });
}
// Worker primeiro; sem worker (Safari antigo/file), calculo diferido com
// setTimeout para nunca bloquear o toque nem o registo ao vivo.
export async function gameReading(g) {
  try { return { reading: await runWorker(g), via: "worker" }; }
  catch (e) {
    return new Promise(resolve => setTimeout(() =>
      resolve({ reading: HandballFase4.computeGameReading(g), via: "diferido" }), 0));
  }
}
const fmt2 = v => (Math.round(v * 100) / 100).toFixed(2).replace(".", ",");
function zoneGrid(side) {
  return `<div class="zoneGrid">${ZONE_LABELS.map(z => { const zz = side.zones[z] || { shots: 0, goals: 0 };
    const bg = zz.shots ? `hsl(${Math.round(zz.goals / zz.shots * 120)} 70% 72%)` : "var(--border)";
    return `<div class="zoneCell" style="background:${bg}">${zz.goals}/${zz.shots}<small>${escHtml(z)}</small></div>`; }).join("")}</div>`;
}
function temporalHtml(g, temporal, dim) {
  const groups = temporal[dim] || [];
  if (!groups.length) return '<p class="hint">Sem dados registados para esta dimensão (não inventado).</p>';
  return groups.map(gr => `<h4>${escHtml(gr.label)} · n=${gr.n} remate(s)</h4>
    <div class="mapsGrid">
      <div><p class="hint"><b>${escHtml(g.teamName)}</b> · ${gr.MinhaEquipa.goals}/${gr.MinhaEquipa.shots} golos/remates · xG ${fmt2(gr.MinhaEquipa.xg)} · ${gr.MinhaEquipa.perdas} perdas</p>${zoneGrid(gr.MinhaEquipa)}</div>
      <div><p class="hint"><b>${escHtml(g.oppName)}</b> · ${gr["Adversário"].goals}/${gr["Adversário"].shots} golos/remates · xG ${fmt2(gr["Adversário"].xg)} · ${gr["Adversário"].perdas} perdas</p>${zoneGrid(gr["Adversário"])}</div>
    </div>`).join("");
}
function replayHtml(g, frames) {
  if (!frames.length) return '<p class="hint">Sem eventos para replay.</p>';
  return `<div id="replayBox">
    <div class="row" style="align-items:center">
      <button id="replayPlay" class="primary" style="flex:1;padding:12px;font-weight:900">▶ Play</button>
      <button id="replayPrev" style="flex:1;padding:12px">← Evento</button>
      <button id="replayNext" style="flex:1;padding:12px">Evento →</button>
      <select id="replaySpeed" style="flex:1;padding:12px"><option value="1600">Lento</option>
      <option value="800" selected>Normal</option><option value="350">Rápido</option></select>
    </div>
    <input id="replayRange" type="range" min="0" max="${frames.length - 1}" value="0" style="width:100%">
    <div id="replayFrame"></div>
    <p class="hint">Marcador na zona registada do remate, sem coordenada inventada. Momentum = diferença de golos e de xG acumulado até ao evento.</p>
  </div>`;
}
function frameHtml(g, f, total) {
  const zonePos = { "Ponta Esq": [10, 18], "Penetração Esq": [30, 18], "Penetração Centro": [50, 18],
    "Penetração Dir": [70, 18], "Ponta Dir": [90, 18], "Pivot Esq": [30, 38], "Pivot Centro": [50, 38],
    "Pivot Dir": [70, 38], "6m Esq": [30, 58], "6m Centro": [50, 58], "6m Dir": [70, 58],
    "9m Esq": [30, 78], "9m Centro": [50, 78], "9m Dir": [70, 78], "CA": [50, 92], "7m": [50, 48], "BA": [50, 8] };
  const pos = zonePos[f.zone];
  const mine = f.equipa === "MinhaEquipa";
  return `<p style="text-align:center;font-size:22px;font-weight:900;margin:8px 0">
    ${escHtml(g.teamName)} ${f.score[0]}–${f.score[1]} ${escHtml(g.oppName)}</p>
    <p class="hint" style="text-align:center">Evento ${f.i + 1}/${total} · ${f.parte}.ª parte · ${fmtClock(f.t)} ·
    xG ${fmt2(f.xgTotal[0])}–${fmt2(f.xgTotal[1])} · momentum golos ${f.goalDiff > 0 ? "+" : ""}${f.goalDiff} ·
    xG ${f.xgDiff > 0 ? "+" : ""}${fmt2(f.xgDiff)}</p>
    <div style="position:relative;height:180px;border:2px solid var(--border);border-radius:12px;background:var(--card)">
      <div style="position:absolute;left:35%;right:35%;top:0;height:26px;border:2px solid var(--border);border-top:none;border-radius:0 0 60px 60px"></div>
      ${pos ? `<div title="${escHtml(f.zone)}" style="position:absolute;left:${pos[0]}%;top:${pos[1]}%;transform:translate(-50%,-50%);width:22px;height:22px;border-radius:50%;background:${mine ? "var(--lus)" : "#b91c1c"};border:3px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.4)"></div>` : ""}
    </div>
    <p style="text-align:center"><b>${escHtml(mine ? g.teamName : g.oppName)}</b> · ${f.numero} ${escHtml(f.jogadora)} ·
    <b>${escHtml(f.resultado)}</b>${f.tipo ? " · " + escHtml(f.tipo + (f.zona ? " " + f.zona : "")) : ""}${f.xg != null ? " · xG " + fmt2(f.xg) : ""}${f.situacao ? " · " + escHtml(f.situacao) : ""}</p>`;
}
function playlistsHtml(g, lists) {
  if (!lists.length) return "";
  return `<h3>Playlists de clips por tema</h3>
    <p class="hint">${hasLocalVideo(g) ? "MP4 local seleccionado: cada clip salta no leitor da aba Eventos, 5 segundos antes do evento. O ficheiro nunca vai para a Drive."
      : g.videoUrl ? "Cada clip abre o vídeo ligado (YouTube) 5 segundos antes do evento. Toca nos clips pela ordem para ver a playlist."
      : "Guarda o link YouTube ou selecciona o MP4 local na aba Eventos para abrir os clips; as listas já estão contadas."}</p>
    ${lists.map(p => `<details style="margin:6px 0"><summary style="font-weight:800;padding:10px 0">${escHtml(p.label)} · ${p.events.length} clip(s)</summary>
      ${p.events.map(e => { const url = videoUrlAt(g, e, 5);
        return `<div class="gameRow"><span>${e.parte}.ª parte · ${fmtClock(e.t)} · ${escHtml(e.equipa === "MinhaEquipa" ? g.teamName : g.oppName)} · ${e.numero} ${escHtml(e.jogadora)} · <b>${escHtml(e.resultado)}</b>${e.tipo ? " · " + escHtml(e.tipo + (e.zona ? " " + e.zona : "")) : ""}</span>
        <span>${hasLocalVideo(g) ? `<button data-fase4-local-clip="${videoSecond(g, e, 5)}" style="padding:8px;font-weight:900">▶ clip MP4</button>`
        : url ? `<a href="${escHtml(url)}" target="_blank" rel="noopener noreferrer" style="font-weight:900">▶ clip</a>` : ""}</span></div>`; }).join("")}
    </details>`).join("")}`;
}
export function fase4MapasHtml() {
  return `<h3>Mapas temporais e replay (fase 4)</h3>
    <div id="fase4Box"><p class="hint">A calcular fora do ecrã de registo…</p></div>
    <div id="fase4Playlists"></div>`;
}
export async function bindFase4(g) {
  const box = $("fase4Box"); if (!box) return;
  const { reading, via } = await gameReading(g);
  if (!$("fase4Box")) return; // pagina fechada entretanto
  const dims = [["bloco", "Bloco 5 min"], ["parte", "Parte"], ["sistema", "Sistema defensivo"],
    ["situacao", "Situação numérica"], ["tipo", "Tipo"]];
  box.innerHTML = `<p class="hint">Cálculo ${via === "worker" ? "em worker (fora da thread principal)" : "diferido (worker indisponível neste aparelho)"} · hash ${escHtml(reading.hash)}</p>
    <div class="row">${dims.map(([d, l], i) => `<button data-temporal="${d}" class="${i ? "" : "primary"}" style="flex:1;padding:12px">${l}</button>`).join("")}</div>
    <div id="temporalBox">${temporalHtml(g, reading.temporal, "bloco")}</div>
    <h3>Replay por eventos</h3>${replayHtml(g, reading.replay)}`;
  box.querySelectorAll("[data-temporal]").forEach(btn => btn.onclick = () => {
    box.querySelectorAll("[data-temporal]").forEach(b => b.classList.toggle("primary", b === btn));
    $("temporalBox").innerHTML = temporalHtml(g, reading.temporal, btn.dataset.temporal);
  });
  const pl = $("fase4Playlists"); if (pl) { pl.innerHTML = playlistsHtml(g, reading.playlists);
    pl.querySelectorAll("[data-fase4-local-clip]").forEach(b => b.onclick = () => {
      const tab = document.querySelector('[data-game-tab="eventos"]'); if (tab) tab.click();
      try { callModule("seekLocalVideo", g, Number(b.dataset.fase4LocalClip)); } catch(e) {}
    }); }
  // Replay: play/pausa, salto por slider/botoes, velocidade.
  const frames = reading.replay; if (!frames.length) return;
  let idx = 0, timer = null;
  const draw = () => { $("replayFrame").innerHTML = frameHtml(g, frames[idx], frames.length);
    $("replayRange").value = idx; };
  const stop = () => { if (timer) clearInterval(timer); timer = null;
    const b = $("replayPlay"); if (b) b.textContent = "▶ Play"; };
  draw();
  $("replayRange").oninput = e => { stop(); idx = Number(e.target.value); draw(); };
  $("replayPrev").onclick = () => { stop(); idx = Math.max(0, idx - 1); draw(); };
  $("replayNext").onclick = () => { stop(); idx = Math.min(frames.length - 1, idx + 1); draw(); };
  $("replayPlay").onclick = () => {
    if (timer) { stop(); return; }
    if (idx >= frames.length - 1) idx = 0;
    $("replayPlay").textContent = "⏸ Pausa";
    timer = setInterval(() => { if (!$("replayFrame") || idx >= frames.length - 1) { stop(); return; }
      idx++; draw(); }, Number($("replaySpeed").value) || 800);
  };
  $("replaySpeed").onchange = () => { if (timer) { stop(); $("replayPlay").click(); } };
}
export const api = registerModule("14c-fase4-ui.mjs", { fase4MapasHtml, bindFase4, gameReading });
