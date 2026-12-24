// handball_muse 15b-fase5-ui.mjs - Fase 5 UI (lazy, so ao abrir um jogo).
// Anexo Drive = SO dados leves de tracking/indices, nunca video. O tracking
// completo vive em ficheiro separado por jogo na Drive e so e descarregado
// ao abrir esse jogo; na base normal sincroniza apenas a referencia pequena
// (g.trackingRef). Sem tracking: estado vazio honesto, nada inventado.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.120.0";
import { escHtml, isYouthEscalao , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.120.0";
import { HandballFase5 } from "./15-fase5-core.mjs?v=v8.120.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.120.0";
import { CloudFilesAdapter } from "./00e-adaptadores.mjs?v=v8.120.0";
const $ = (...a) => callModule("$", ...a);
const fmtClock = (...a) => callModule("fmtClock", ...a);
const save = (...a) => callModule("save", ...a);
const F5 = HandballFase5;
const localKey = g => "muse_andebol_tracking_" + g.id;
const pct = v => v == null ? "sem dado" : Math.round(v * 100) + "%";
const m2 = v => v == null ? "sem dado" : (Math.round(v * 100) / 100).toFixed(2).replace(".", ",") + " m";

function loadLocal(g) {
  try { const raw = localStorage.getItem(localKey(g));
    if (!raw) return null;
    const v = F5.validateTracking(JSON.parse(raw), g);
    return v.ok ? v.tracking : null;
  } catch (e) { return null; }
}
function storeLocal(g, tracking) {
  try { localStorage.setItem(localKey(g), JSON.stringify(tracking)); return true; }
  catch (e) { return false; } // quota: fica em memoria nesta sessao
}
let memoryTracking = null; // {gameId, tracking} quando localStorage nao chega

export function fase5Html(g) {
  return `<h3>Tracking posicional (fase 5)</h3>
  <div id="fase5Box"><p class="hint">A verificar anexo deste jogo…</p></div>`;
}

function emptyHtml(g) {
  return `${isYouthEscalao(g.escalao)?'<p class="warn">Escalão jovem/Sub18: tracking só anónimo por equipa, sem partilha nova e sem identidade nomeada sem prova e autorização.</p>':""}<p class="hint"><b>Sem tracking neste jogo.</b> Nada é inventado: sem posições
  medidas não há replay posicional, heatmap nem forma defensiva.</p>
  <p class="hint">O anexo na Drive guarda só dados leves de tracking/índices, <b>nunca vídeo</b>.
  Vídeo é YouTube com desfasamento ou MP4 local no aparelho/PC (aba Eventos), sem upload.</p>
  ${g.trackingRef ? `<p class="hint">Há referência de anexo na Drive (${escHtml(g.trackingRef.fileName || "")},
    ${g.trackingRef.frames || 0} frames). <button class="hm-btn" id="fase5Download" style="padding:10px;font-weight:800">Descarregar anexo deste jogo</button></p>` : ""}
  <p class="row"><label style="flex:1;padding:12px;font-weight:800;text-align:center;border:1px solid var(--border);border-radius:10px">
    Importar tracking externo (JSON)<input id="fase5File" type="file" accept="application/json,.json" hidden></label>
    <button class="hm-btn" id="fase5Template" style="flex:1;padding:12px">Modelo do contrato</button></p>
  <details><summary style="font-weight:800;padding:8px 0">Porta POC — tracking automático só com prova</summary>
  <p class="hint">A câmara segue a bola (pan/zoom, normalmente lado de quem defende): tracking é só da
  <b>zona visível</b>, campo inteiro não é exigido nem fingido. Pipeline externa em scripts/tracking produz
  tracking anónimo por cor com calibração por keyframes; identidade automática continua proibida sem POC.
  Critérios: ≥${F5.POC_CRITERIA.minSampleFrames} frames manuais dentro da zona visível,
  cobertura temporal ≥${pct(F5.POC_CRITERIA.minTemporalCoverage)}, detecção na zona visível ≥${pct(F5.POC_CRITERIA.minVisibleDetectionRate)},
  frames calibrados ≥${pct(F5.POC_CRITERIA.minCalibratedFrameRate)},
  erro mediano ≤${m2(F5.POC_CRITERIA.maxMedianErrorM)}, erro p90 ≤${m2(F5.POC_CRITERIA.maxP90ErrorM)};
  identidade nomeada só com ≥${pct(F5.POC_CRITERIA.minIdentityRate)} e ≤${F5.POC_CRITERIA.maxIdentitySwapsPer10Min} troca/10 min.</p></details>
  <p class="hint" id="fase5Msg"></p>`;
}

function heatHtml(g, tracking, team, name) {
  const h = F5.heatmap(tracking, team);
  const max = Math.max(1, ...h.grid.flat());
  const cw = 40 / h.cols, ch = 20 / h.rows;
  const cells = h.grid.flatMap((row,r) => row.map((v,c) => {
    const obs = h.observedShare[r][c], x = c*cw, y = r*ch;
    return obs < 0.05
      ? `<g><title>não observado</title><rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="url(#naoObservado)"/>
         <text x="${x+cw/2}" y="${y+ch/2+0.35}" font-size="1" text-anchor="middle" fill="var(--muted)">n/o</text></g>`
      : `<g><title>${v} posições · observado em ${pct(obs)} dos frames</title>
         <rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill-opacity="0.82"
           fill="hsl(${Math.round(120 - 120 * v / max)} 75% ${88 - Math.round(38 * v / max)}%)"/>
         ${v ? `<text x="${x+cw/2}" y="${y+ch/2+0.45}" font-size="1.25" font-weight="800" text-anchor="middle" fill="#111">${v}</text>` : ""}</g>`;
  })).join("");
  return `<div><p class="hint"><b>${escHtml(name)}</b> · n=${h.total} posições</p>
  ${HandballCourt.courtSvg(`<defs><pattern id="naoObservado" width="1.4" height="1.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="1.4" height="1.4" fill="#9ca3af22"/><line x1="0" y1="0" x2="0" y2="1.4" stroke="#9ca3af88" stroke-width="0.45"/></pattern></defs>${cells}`,
    "Heatmap em campo oficial de andebol 40 por 20 metros")}
  <p class="hint">Cinzento n/o = não observado, não é zero. Heatmap só da zona visível, sobre campo oficial 40x20.</p></div>`;
}

function trackingHtml(g, tracking, warnings) {
  const s = F5.summarizeTracking(tracking, g);
  const shapeA = F5.teamShape(tracking, "MinhaEquipa"), shapeB = F5.teamShape(tracking, "Adversário");
  const trA = F5.transition(tracking, "MinhaEquipa"), trB = F5.transition(tracking, "Adversário");
  const shots = F5.shotContext(tracking, g);
  const q = s.quality || {};
  const shapeRow = (name, sh, tr) => `<tr><td>${escHtml(name)}</td><td>${sh.frames || 0}</td>
    <td>${sh.centroid ? m2(sh.centroid.x) + " / " + m2(sh.centroid.y) : "sem dado"}</td>
    <td>${m2(sh.widthM)}</td><td>${m2(sh.depthM)}</td><td>${m2(sh.compactnessM)}</td>
    <td>${tr.meanCentroidSpeedMs == null ? "sem dado" : m2(tr.meanCentroidSpeedMs) + "/s"}</td>
    <td>${tr.fastShare == null ? "sem dado" : pct(tr.fastShare)}</td></tr>`;
  return `<p class="hint">Fonte: ${escHtml(s.source || "externo")} · ${s.frames} frames ·
    ${fmtClock(s.firstT)}–${fmtClock(s.lastT)} · cobertura temporal ${pct(s.temporalCoverage)} ·
    campo visível médio ${pct(s.meanVisibleCourtCoverage)} (esq. ${s.visibleSides?.esquerdo||0} · centro ${s.visibleSides?.centro||0} · dir. ${s.visibleSides?.direito||0} frames) ·
    confiança média ${pct(s.meanConfidence)} (em ${pct(s.confidenceCoverage)} das posições) ·
    identidade verificada ${pct(s.identityCoverage)} ·
    erro de posição declarado ${m2(q.positionErrorM)} · detecção zona visível ${pct(q.visibleDetectionRate ?? q.detectionRate)}</p>
  ${(warnings || []).map(w => `<p class="hint">⚠ ${escHtml(w)}</p>`).join("")}
  <div class="mapsGrid">${heatHtml(g, tracking, "MinhaEquipa", g.teamName)}${heatHtml(g, tracking, "Adversário", g.oppName)}</div>
  <h4>Forma e transição na zona visível (confronto, amostra indicada)</h4>
  <div class="tableWrap"><table><tr><th>Equipa</th><th>Frames</th><th>Centroide x/y</th><th>Largura</th><th>Profundidade</th><th>Compacidade</th><th>Veloc. centroide</th><th>Transição rápida</th></tr>
  ${shapeRow(g.teamName, shapeA, trA)}${shapeRow(g.oppName, shapeB, trB)}</table></div>
  <p class="hint">Forma/transição são parciais: jogadoras fora do enquadramento não entram. Sem direcção de ataque declarada, não se inventa altura da linha.</p>
  <h4>Contexto do remate</h4>
  <p class="hint">${shots.matched}/${shots.shots} remates com frame observado a ≤2 s (cobertura ${pct(shots.observedCoverage)}) ·
    rematadora identificada em ${shots.identified} · defensora mais próxima média ${m2(shots.meanNearestDefenderM)}.
    Sem identidade verificada ou com defensora fora do enquadramento, a distância não é calculada.</p>
  ${shots.rows.filter(r => r.matched).slice(0, 30).map(r =>
    `<div class="gameRow"><span>${r.parte}.ª parte · ${fmtClock(r.t)} · ${escHtml(r.team === "MinhaEquipa" ? g.teamName : g.oppName)} · ${r.numero ?? ""} ${escHtml(r.jogadora)} · <b>${escHtml(r.resultado)}</b></span>
     <span>${r.nearestDefenderM == null ? "sem identidade" : "defensora a " + m2(r.nearestDefenderM)}</span></div>`).join("")}
  <h4>Replay posicional</h4>
  <div class="row" style="align-items:center">
    <button id="fase5Play" class="hm-btn hm-btn-primary" style="flex:1;padding:12px;font-weight:900">▶ Play</button>
    <select id="fase5Speed" style="flex:1;padding:12px"><option value="500">Lento</option>
    <option value="200" selected>Normal</option><option value="80">Rápido</option></select></div>
  <input id="fase5Range" type="range" min="0" value="0" style="width:100%">
  <div id="fase5Frame"></div>
  <p class="row"><button class="hm-btn" id="fase5Upload" style="flex:1;padding:12px;font-weight:800">Enviar anexo leve para a Drive</button>
  <button class="hm-btn" id="fase5RemoveLocal" style="flex:1;padding:12px">Remover tracking deste aparelho</button></p>
  <p class="hint" id="fase5Msg">Anexo = só tracking/índices. Vídeo nunca vai para a Drive.</p>`;
}

function bindReplay(g, tracking) {
  const frames = F5.positionalReplay(tracking);
  const range = $("fase5Range"); if (!range || !frames.length) return;
  range.max = frames.length - 1;
  let idx = 0, timer = null;
  const draw = () => {
    const f = frames[idx]; range.value = idx;
    const dots = f.players.map(p => {
      const mine = p.team === "MinhaEquipa";
      return `<g><title>${escHtml(mine ? g.teamName : g.oppName)}${p.identityVerified && p.numero != null ? " nº" + p.numero : " (anónima)"} · conf. ${pct(p.confidence)}</title>
        <circle class="courtPlayer" cx="${p.x}" cy="${p.y}" r="0.62" fill="${mine ? "var(--lus)" : "#b91c1c"}"/>
        ${p.identityVerified && p.numero != null ? `<text class="courtPlayerText" x="${p.x}" y="${p.y + 0.26}">${p.numero}</text>` : ""}</g>`;
    }).join("");
    const poly = f.visibleArea ? f.visibleArea.polygon.map(q => q.x + "," + q.y).join(" ") : "";
    const shade = poly ? `<path fill-rule="evenodd" fill="#6b728055"
      d="M0 0 H40 V20 H0 Z M${f.visibleArea.polygon.map(q => q.x + " " + q.y).join(" L")} Z"/>
      <polygon points="${poly}" fill="none" stroke="var(--accent)" stroke-width="0.14" stroke-dasharray="0.5 0.35"/>` : "";
    $("fase5Frame").innerHTML = `<p class="hint" style="text-align:center">Frame ${idx + 1}/${frames.length} ·
      ${f.parte}.ª parte · ${fmtClock(f.t)} · ${f.players.length} posições na zona visível
      (${f.visibleArea ? f.visibleArea.side + ", " + pct(f.visibleArea.coverageCourt) + " do campo" : "sem área"}) ·
      <span style="color:var(--lus);font-weight:900">●</span> ${escHtml(g.teamName)}
      <span style="color:#b91c1c;font-weight:900">●</span> ${escHtml(g.oppName)}</p>
      ${HandballCourt.courtSvg(shade + dots, "Replay posicional em campo oficial de andebol 40 por 20 metros")}
      <p class="hint">Sombreado = fora do enquadramento, não observado. Campo oficial 40x20, zona visível a tracejado.</p>`;
  };
  const stop = () => { if (timer) clearInterval(timer); timer = null;
    const b = $("fase5Play"); if (b) b.textContent = "▶ Play"; };
  draw();
  range.oninput = e => { stop(); idx = Number(e.target.value); draw(); };
  $("fase5Play").onclick = () => {
    if (timer) { stop(); return; }
    if (idx >= frames.length - 1) idx = 0;
    $("fase5Play").textContent = "⏸ Pausa";
    timer = setInterval(() => { if (!$("fase5Frame") || idx >= frames.length - 1) { stop(); return; }
      idx++; draw(); }, Number($("fase5Speed").value) || 200);
  };
}

async function uploadAttachment(g, tracking) {
  const msg = t => { const el = $("fase5Msg"); if (el) el.textContent = t; };
  const role = typeof ctx.deviceRole === "function" ? ctx.deviceRole() : null;
  const confirmed = typeof ctx.firstConnectionConfirmed === "function" &&
    ctx.firstConnectionConfirmed();
  if (!ctx.driveConfig || !ctx.driveConfig.folderChosen || !role || !confirmed ||
      !ctx.driveConfig.clientId || !ctx.driveConfig.apiKey) {
    msg("Drive/papel/primeira ligação por confirmar neste aparelho: tracking fica local, sem upload e sem criar pastas."); return;
  }
  try {
    msg("A enviar anexo leve (só tracking) para a Drive…");
    const provisional = F5.buildAttachment(g, tracking, null);
    const checksum = ctx.sha256Hex ? await ctx.sha256Hex(provisional.content) : null;
    const att = F5.buildAttachment(g, tracking, checksum);
    const folderId = await callModule("ensureCloudPath",
      [...callModule("cloudGamePath", g), "Anexos"]);
    if (typeof ctx.assertNoLocalCredentialsInText === "function")
      ctx.assertNoLocalCredentialsInText(att.content, "anexo tracking");
    const existing = await callModule("findCloudFile", att.fileName, folderId).catch(() => null);
    const saved = await callModule("uploadCloudFile", att.fileName, att.content, "application/json",
      existing || null, folderId, { appProperties: { hmKind: "tracking", hmGameId: String(g.id) } });
    const back = await callModule("cloudFetch",
      CloudFilesAdapter.mediaUrl(saved.id),
      { rawText: true });
    if (String(back) !== att.content)
      throw new Error("Leitura de volta do anexo tracking não bate; referência não guardada.");
    g.trackingRef = F5.attachmentRef(g, tracking, checksum, att.sizeBytes);
    save({ touchGame: false });
    msg("Anexo leve na Drive: " + att.fileName + " (" + Math.round(att.sizeBytes / 1024) +
      " KB, só tracking). Na base sincroniza apenas a referência.");
  } catch (e) { msg("Falha no anexo Drive: " + e.message + " Tracking continua local."); }
}

async function downloadAttachment(g) {
  const msg = t => { const el = $("fase5Msg"); if (el) el.textContent = t; };
  if (!g.trackingRef || !g.trackingRef.fileName) return null;
  if (!ctx.driveConfig || !ctx.driveConfig.folderChosen) return null;
  try {
    const file = await callModule("findCloudPathFile",
      [...callModule("cloudGamePath", g), "Anexos", g.trackingRef.fileName]);
    if (!file) { msg("Anexo referenciado não encontrado na Drive."); return null; }
    const data = await callModule("cloudFetch",
      CloudFilesAdapter.mediaUrl(file.id));
    const v = F5.validateTracking(data, g);
    if (!v.ok) { msg("Anexo inválido: " + v.errors.join("; ")); return null; }
    storeLocal(g, v.tracking);
    return { tracking: v.tracking, warnings: v.warnings };
  } catch (e) { msg("Não deu para descarregar o anexo: " + e.message); return null; }
}

function templateDownload(g) {
  const tpl = { schema: F5.TRACKING_SCHEMA, schemaVersion: 2, gameId: g.id,
    source: "pipeline-externo", createdAt: new Date().toISOString(),
    coordinateSystem: { origin: "canto do campo junto a uma baliza; x comprimento 0-40m, y largura 0-20m" },
    clock: { offsetSeconds: 0 },
    camera: { mode: "segue-bola-pan-zoom", scope: "zona visivel apenas" },
    quality: { visibleDetectionRate: null, temporalCoverage: null, meanVisibleCourtCoverage: null, calibratedFrameRate: null, positionErrorM: null, identityRate: null },
    frames: [{ t: 0, parte: 1, coverage: 0.55, confidence: 0.9, calibration: "keyframe-0",
      visibleArea: { polygon: [{x:9,y:0},{x:31,y:0},{x:31,y:20},{x:9,y:20}], coverageCourt: 0.55, side: "centro", confidence: 0.9 },
      players: [
      { team: "MinhaEquipa", x: 20, y: 10, confidence: 0.9, trackId: "a1" },
      { team: "Adversário", x: 22, y: 10, confidence: 0.9, trackId: "b1" }] }] };
  callModule("download", "modelo_tracking_sem_acentos.json",
    JSON.stringify(tpl, null, 2), "application/json");
}

export async function bindFase5(g) {
  const box = $("fase5Box"); if (!box) return;
  let found = memoryTracking && memoryTracking.gameId === g.id
    ? { tracking: memoryTracking.tracking, warnings: [] } : null;
  if (!found) { const local = loadLocal(g); if (local) found = { tracking: local, warnings: [] }; }
  // So ao abrir este jogo: descarrega o anexo leve se houver referencia.
  if (!found && g.trackingRef) found = await downloadAttachment(g);
  if (!$("fase5Box")) return;
  if (!found) {
    box.innerHTML = emptyHtml(g);
    const file = $("fase5File");
    if (file) file.onchange = async () => {
      const f = file.files && file.files[0]; if (!f) return;
      try {
        const v = F5.validateTracking(JSON.parse(await f.text()), g);
        if (!v.ok) { $("fase5Msg").textContent = "Tracking recusado: " + v.errors.join("; "); return; }
        const persisted = storeLocal(g, v.tracking);
        if (!persisted) memoryTracking = { gameId: g.id, tracking: v.tracking };
        g.trackingRef = F5.attachmentRef(g, v.tracking, null, f.size);
        save({ touchGame: false });
        box.innerHTML = trackingHtml(g, v.tracking, [...v.warnings,
          ...(persisted ? [] : ["Tracking grande demais para guardar local: fica só nesta sessão até enviares o anexo para a Drive."])]);
        bindReplay(g, v.tracking); bindTrackingButtons(g, v.tracking);
      } catch (e) { $("fase5Msg").textContent = "Ficheiro inválido: " + e.message; }
    };
    const tpl = $("fase5Template"); if (tpl) tpl.onclick = () => templateDownload(g);
    const dl = $("fase5Download"); if (dl) dl.onclick = async () => {
      const got = await downloadAttachment(g);
      if (got && $("fase5Box")) { box.innerHTML = trackingHtml(g, got.tracking, got.warnings);
        bindReplay(g, got.tracking); bindTrackingButtons(g, got.tracking); }
    };
    return;
  }
  box.innerHTML = trackingHtml(g, found.tracking, found.warnings);
  bindReplay(g, found.tracking); bindTrackingButtons(g, found.tracking);
}
function bindTrackingButtons(g, tracking) {
  const up = $("fase5Upload"); if (up) up.onclick = () => uploadAttachment(g, tracking);
  const rm = $("fase5RemoveLocal");
  if (rm) rm.onclick = async () => {
    if (!await confirmarNaApp("Remover tracking deste aparelho? O anexo na Drive e a referência ficam.")) return;
    try { localStorage.removeItem(localKey(g)); } catch (e) {}
    if (memoryTracking && memoryTracking.gameId === g.id) memoryTracking = null;
    bindFase5(g);
  };
}
export const api = registerModule("15b-fase5-ui.mjs", { fase5Html, bindFase5 });
