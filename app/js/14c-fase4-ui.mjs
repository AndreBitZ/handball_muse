// handball_muse 14c-fase4-ui.mjs - Fase 4 UI (lazy): mapas temporais,
// replay por eventos e playlists de clips na pagina do jogo. Calculo em
// worker quando possivel; fallback diferido fora do Ao vivo. Video so
// pos-jogo, com o link/offset ja guardados no jogo.
import { registerModule, callModule } from "./contexto.mjs?v=v8.118.0";
import { ASSET_VERSION } from "./00b-versao.mjs?v=v8.118.0";
import { escHtml, resultLabel, ZONES, zoneRateStyle } from "./01-utils-xg.mjs?v=v8.118.0";
import { HandballFase4, ZONE_LABELS } from "./14-fase4-core.mjs?v=v8.118.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.118.0";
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
        worker = new Worker(new URL("js/14b-fase4-worker.mjs?v="+ASSET_VERSION, document.baseURI), { type: "module" });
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
  return HandballCourt.shotZoneMapSvg(Object.fromEntries(ZONE_LABELS.map(z => {
    const zz = side.zones[z] || { shots: 0, goals: 0 };
    const style = zoneRateStyle(zz.goals, zz.shots);
    return [z, { value: zz.goals + "/" + zz.shots, bg: style.bg,
      title: z + ": " + zz.goals + " golos em " + zz.shots + " remates · " + style.sample + " · cor encolhida pela amostra" }];
  })));
}
// Subfiltros (v8.15.0): segunda linha de botoes com os valores da
// dimensao; mostra SO a fatia seleccionada, sem scroll por todas.
function temporalSliceHtml(g, gr) {
  if (!gr) return '<p class="hint">Sem dados registados para esta dimensão (não inventado).</p>';
  const side = (name, s) => `<div><p class="hint"><b>${escHtml(name)}</b> · ${s.goals}/${s.shots} golos/remates · xG total ${fmt2(s.xg)} (n=${s.xgShots}) · ${s.perdas} perdas</p>${zoneGrid(s)}</div>`;
  return `<h4>${escHtml(gr.label)} · n=${gr.n} remate(s)</h4><p class="hint">Cor encolhida pela amostra: cor pálida = amostra pequena; valor é golos/remates bruto.</p>
    ${gr.n ? "" : '<p class="hint">Sem remates registados nesta fatia (não inventado).</p>'}
    <div class="mapsGrid">${side(g.teamName, gr.MinhaEquipa)}${side(g.oppName, gr["Adversário"])}</div>`;
}
function fallbackOptions(groups, dim){
  groups=groups||[]; const blank=(key,label)=>({key,label,n:0,MinhaEquipa:{shots:0,goals:0,xg:0,xgShots:0,perdas:0,zones:{}},"Adversário":{shots:0,goals:0,xg:0,xgShots:0,perdas:0,zones:{}}});
  let slices=groups;
  if(dim==="bloco"){const m=new Map(groups.map(g=>[g.key,g]));slices=Array.from({length:12},(_,b)=>m.get(String(b))||blank(String(b),(b*5)+"-"+(b*5+5)+"'"));}
  if(dim==="parte"){const m=new Map(groups.map(g=>[g.key,g]));slices=[1,2].map(x=>m.get(String(x))||blank(String(x),x+".ª parte"));}
  const todos=blank("__todos","Todos");
  for(const gr of slices){todos.n+=gr.n||0;for(const side of ["MinhaEquipa","Adversário"]){const t=todos[side],x=gr[side]||{};t.shots+=x.shots||0;t.goals+=x.goals||0;t.xg+=x.xg||0;t.xgShots+=x.xgShots||0;t.perdas+=x.perdas||0;
    for(const [z,zz] of Object.entries(x.zones||{})){const q=t.zones[z]=t.zones[z]||{shots:0,goals:0};q.shots+=zz.shots||0;q.goals+=zz.goals||0;}}}
  return [todos,...slices];
}
function optionsFor(groups,dim){try{return HandballFase4.temporalFilterOptions(groups,dim);}catch(e){return fallbackOptions(groups,dim);}}
function pickFor(options,key){try{return HandballFase4.pickTemporalOption(options,key);}catch(e){return options.find(o=>o.key===key)||options.find(o=>o.key!=="__todos")||options[0]||null;}}
function temporalFiltersHtml(options, selected) {
  return `<div class="temporalFilters" role="group" aria-label="Filtrar valor">${options.map(o =>
    `<button data-temporal-value="${escHtml(o.key)}" aria-pressed="${o === selected}"
      class="hm-btn hm-chip temporalChip ${o === selected ? " hm-btn-primary" : ""} ${o.n ? "" : " empty"}">${escHtml(o.label)}<small>n=${o.n}</small></button>`).join("")}</div>`;
}
function replayHtml(g, frames) {
  if (!frames.length) return '<p class="hint">Sem eventos para replay.</p>';
  return `<div id="replayBox" class="replayBox">
    <div class="row" style="align-items:center">
      <button id="replayPlay" class="hm-btn hm-btn-primary" style="flex:1;padding:12px;font-weight:900">▶ Play</button>
      <button class="hm-btn" id="replayPrev" style="flex:1;padding:12px">← Evento</button>
      <button class="hm-btn" id="replayNext" style="flex:1;padding:12px">Evento →</button>
      <select id="replaySpeed" style="flex:1;padding:12px"><option value="1600">Lento</option>
      <option value="800" selected>Normal</option><option value="350">Rápido</option></select>
    </div>
    <input id="replayRange" type="range" min="0" max="${frames.length - 1}" value="0" style="width:100%">
    <div id="replayFrame"></div>
    <p class="hint">Marcador na zona registada do remate, sem coordenada inventada. Momentum = diferença de golos; xG mostrado como total acumulado das duas equipas, sem diferença com sinal.</p>
  </div>`;
}
function frameHtml(g, f, total) {
  // Posicoes esquematicas da zona registada, em metros no meio campo oficial.
  const zonePos = { "Ponta Esq": [2.3, 3.1], "Penetração Esq": [6.3, 3.1], "Penetração Centro": [10, 3.1],
    "Penetração Dir": [13.9, 3.1], "Ponta Dir": [17.7, 3.1], "Pivot Esq": [6.3, 7.3], "Pivot Centro": [10, 7.3],
    "Pivot Dir": [13.9, 7.3], "6m Esq": [6.3, 11.5], "6m Centro": [10, 11.5], "6m Dir": [13.9, 11.5],
    "9m Esq": [6.3, 15.7], "9m Centro": [10, 15.7], "9m Dir": [13.9, 15.7], "CA": [10, 19], "7m": [10, 7], "BA": [10, 1] };
  const pos = zonePos[f.zone];
  const mine = f.equipa === "MinhaEquipa";
  return `<p style="text-align:center;font-size:22px;font-weight:900;margin:8px 0">
    ${escHtml(g.teamName)} ${f.score[0]}–${f.score[1]} ${escHtml(g.oppName)}</p>
    <p class="hint" style="text-align:center">Evento ${f.i + 1}/${total} · ${f.parte}.ª parte · ${fmtClock(f.t)} ·
    xG total acumulado ${fmt2(f.xgTotal[0])}–${fmt2(f.xgTotal[1])} · momentum golos ${f.goalDiff > 0 ? "+" : ""}${f.goalDiff}</p>
    <div class="replayCourtWrap">${HandballCourt.halfCourtSvg(pos ? `<circle cx="${pos[0]}" cy="${pos[1]}" r="0.55"
      fill="${mine ? "var(--lus)" : "#b91c1c"}" stroke="#fff" stroke-width="0.16">
      <title>${escHtml(f.zone)}</title></circle>` : "", "Replay em meio campo oficial de andebol")}</div>
    <p style="text-align:center"><b>${escHtml(mine ? g.teamName : g.oppName)}</b> · ${f.numero} ${escHtml(f.jogadora)} ·
    <b>${escHtml(f.resultado)}</b>${f.tipo ? " · " + escHtml(f.tipo + (f.zona ? " " + f.zona : "")) : ""}${f.xg != null ? " · xG " + fmt2(f.xg) : ""}${f.situacao ? " · " + escHtml(f.situacao) : ""}</p>`;
}
function playlistsHtml(g, lists) {
  if (!lists.length) return "";
  return `<h3>Playlists de clips por tema</h3>
    <p class="hint">${hasLocalVideo(g) ? "MP4 local seleccionado: cada clip salta no leitor da aba Eventos, na janela da margem do tipo de evento. O ficheiro nunca vai para a Drive."
      : g.videoUrl ? "Cada clip abre o vídeo ligado (YouTube) na janela da margem do tipo de evento. Toca nos clips pela ordem para ver a playlist."
      : "Guarda o link YouTube ou selecciona o MP4 local na aba Eventos para abrir os clips; as listas já estão contadas."}</p>
    ${lists.map((p,pi) => `<details style="margin:6px 0"><summary style="font-weight:800;padding:10px 0">${escHtml(p.label)} · ${p.events.length} clip(s)</summary>
      ${hasLocalVideo(g)&&p.events.length?`<p class="row"><button class="hm-btn hm-btn-primary" data-fase4-playlist="${pi}" style="flex:1;padding:14px">▶ Ver playlist continua MP4</button></p>`:""}
      ${p.events.map(e => { const url = videoUrlAt(g, e);
        return `<div class="gameRow"><span>${e.parte}.ª parte · ${fmtClock(e.t)} · ${escHtml(e.equipa === "MinhaEquipa" ? g.teamName : g.oppName)} · ${e.numero} ${escHtml(e.jogadora)} · <b>${escHtml(resultLabel(e.resultado))}</b>${e.tipo ? " · " + escHtml(e.tipo + (e.zona ? " " + e.zona : "")) : ""}</span>
        <span>${hasLocalVideo(g) ? `<button class="hm-btn" data-fase4-local-clip="${videoSecond(g, e)}" style="padding:8px;font-weight:900">▶ clip MP4</button>`
        : url ? `<a href="${escHtml(url)}" target="_blank" rel="noopener noreferrer" style="font-weight:900">▶ clip</a>` : ""}</span></div>`; }).join("")}
    </details>`).join("")}`;
}
const TEMPORAL_DIMS = [["bloco", "Bloco 5 min"], ["parte", "Parte"], ["sistema", "Sistema defensivo"],
  ["situacao", "Situação numérica"], ["tipo", "Tipo"]];
export function fase4MapasHtml() {
  const opts = fallbackOptions([], "bloco");
  return `<h3>Mapas temporais e replay (fase 4)</h3>
    <div id="fase4Box"><p class="hint">A calcular fora do ecrã de registo…</p>
    <div class="row">${TEMPORAL_DIMS.map(([d,l],i)=>`<button data-temporal="${d}" class="hm-btn ${i?"":"hm-btn-primary"}" style="flex:1;padding:12px">${l}</button>`).join("")}</div>
    <div id="temporalFilters">${temporalFiltersHtml(opts, opts[1])}</div>
    <div id="temporalBox" aria-live="polite" aria-busy="true"><p class="loadingState" role="status">A carregar a fatia seleccionada…</p></div></div>
    <div id="fase4Playlists"></div>`;
}
export async function bindFase4(g) {
  const box = $("fase4Box"); if (!box) return;
  const { reading, via } = await gameReading(g);
  if (!$("fase4Box") || !document.contains(box)) return; // pagina fechada entretanto
  const dims = TEMPORAL_DIMS;
  box.innerHTML = `<p class="hint">Cálculo ${via === "worker" ? "em worker (fora da thread principal)" : "diferido (worker indisponível neste aparelho)"} · hash ${escHtml(reading.hash)}</p>
    <div class="row">${dims.map(([d, l], i) => `<button data-temporal="${d}" class="hm-btn ${i ? "" : "hm-btn-primary"}" style="flex:1;padding:12px">${l}</button>`).join("")}</div>
    <div id="temporalFilters"></div>
    <div id="temporalBox"></div>
    <h3>Replay por eventos</h3>${replayHtml(g, reading.replay)}`;
  // Estado por dimensao: trocar de dimensao e voltar mantem a fatia;
  // valor invalido cai para a primeira fatia dessa dimensao.
  const selByDim = {};
  const drawTemporal = dim => {
    const options = optionsFor(reading.temporal[dim] || [], dim);
    const selected = pickFor(options, selByDim[dim]);
    if (selected) selByDim[dim] = selected.key;
    const fbox = $("temporalFilters"), tbox = $("temporalBox");
    if (!fbox || !tbox) return;
    fbox.innerHTML = temporalFiltersHtml(options, selected);
    tbox.innerHTML = temporalSliceHtml(g, selected);
    fbox.querySelectorAll("[data-temporal-value]").forEach(btn => btn.onclick = () => {
      selByDim[dim] = btn.dataset.temporalValue; drawTemporal(dim);
    });
  };
  drawTemporal("bloco");
  box.querySelectorAll("[data-temporal]").forEach(btn => btn.onclick = () => {
    box.querySelectorAll("[data-temporal]").forEach(b => b.classList.toggle("hm-btn-primary", b === btn));
    drawTemporal(btn.dataset.temporal);
  });
  const pl = $("fase4Playlists"); if (pl) { pl.innerHTML = playlistsHtml(g, reading.playlists);
    pl.querySelectorAll("[data-fase4-local-clip]").forEach(b => b.onclick = () => {
      const tab = document.querySelector('[data-game-tab="eventos"]'); if (tab) tab.click();
      try { callModule("seekLocalVideo", g, Number(b.dataset.fase4LocalClip)); } catch(e) {}
    });
    pl.querySelectorAll("[data-fase4-playlist]").forEach(b => b.onclick = () => {
      const list = reading.playlists[Number(b.dataset.fase4Playlist)]; if (!list) return;
      const tab = document.querySelector('[data-game-tab="eventos"]'); if (tab) tab.click();
      try { callModule("playLocalPlaylist", g, list.events, { label: list.label }); } catch(e) {}
    }); }
  // Replay: play/pausa, salto por slider/botoes, velocidade.
  const frames = reading.replay; if (!frames.length) return;
  let idx = 0, timer = null;
  const draw = () => { const rf=$("replayFrame"),rr=$("replayRange"); if(!rf||!rr)return;
    rf.innerHTML = frameHtml(g, frames[idx], frames.length); rr.value = idx; };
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
