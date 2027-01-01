// Cartoes de analise etapa 3 design (arquitectura Kickoff Lens adaptada):
// comparacao frente a frente, heat map central com modos, fluxo em
// degraus, eventos-evidencia e zonas do campo. Pele slate/teal/sage/
// amber glass premium via tokens; sem paleta clara, sem donut, sem IA.
// So leitura: Ao vivo/Foco posse nao importam este modulo.
import { escHtml, fmtPt, xgOf, isAnnulledEvent, zoneRateStyle }
  from "./01-utils-xg.mjs?v=v8.178.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.178.0";

const SHOTS = ["Golo", "Defesa", "Fora / Poste"];
const modes = new Map();
const modeOf = (id, card, fallback) => modes.get(id + ":" + card) || fallback;
const pct = (a, b) => b ? Math.round(1000 * a / b) / 10 : null;
const pctTxt = (a, b) => { const p = pct(a, b);
  return p == null ? "—" : fmtPt(p, 1) + "%"; };
const num = (v, d = 0) => v == null || !Number.isFinite(Number(v)) ? "—"
  : fmtPt(Number(v), d);
const signed = v => (v > 0 ? "+" : "") + num(v, Number.isInteger(v) ? 0 : 2);
const clock = sec => sec == null || !Number.isFinite(Number(sec)) ? "sem tempo"
  : Math.floor(Number(sec) / 60) + "'" +
    String(Math.floor(Number(sec) % 60)).padStart(2, "0");

// Normaliza eventos dos jogos dados em dois lados (0/1). sideOf(g,e)
// devolve 0, 1 ou null (fora da leitura). TESTE nunca entra: quem chama
// filtra, e aqui teste/isTest sao excluidos outra vez por seguranca.
export function analysisSides(games, sideOf) {
  const sides = [0, 1].map(() => ({ events: [], shots: 0, goals: 0,
    mapped: 0, zones: {}, results: {}, xg: 0, xgShots: 0 }));
  const rows = [];
  for (const g of games || []) {
    if (!g || g.teste || g.isTest) continue;
    for (const e of g.events || []) {
      if (isAnnulledEvent(e)) continue;
      const side = sideOf(g, e);
      if (side !== 0 && side !== 1) continue;
      const s = sides[side];
      s.events.push(e); rows.push({ g, e, side });
      if (!SHOTS.includes(e.resultado)) continue;
      s.shots++;
      if (e.resultado === "Golo") s.goals++;
      s.results[e.resultado] = (s.results[e.resultado] || 0) + 1;
      const xg = xgOf(e);
      if (xg != null) { s.xg += xg; s.xgShots++; }
      const zone = HandballCourt.fieldZoneOf(e);
      if (!zone) continue;
      s.mapped++;
      const z = s.zones[zone] = s.zones[zone] ||
        { shots: 0, goals: 0, xg: 0, xgShots: 0 };
      z.shots++; if (e.resultado === "Golo") z.goals++;
      if (xg != null) { z.xg += xg; z.xgShots++; }
    }
  }
  return { sides, rows };
}

const toggle = (id, card, options, current) =>
  `<div class="kickToggle" role="group" aria-label="Modo do cartão">` +
  options.map(([key, label]) =>
    `<button type="button" class="hm-btn${key === current ? " kickSel" : ""}"
      data-kick-mode="${escHtml(id)}:${card}:${key}"
      aria-pressed="${key === current}">${label}</button>`).join("") + "</div>";

const cardShell = (title, note, controls, body) =>
  `<article class="hm-card kickCard"><div class="kickHead"><div>
    <h4>${escHtml(title)}</h4>${note ? `<p>${escHtml(note)}</p>` : ""}</div>
    ${controls || ""}</div>${body}</article>`;

// Comparacao frente a frente: barras espelhadas, Count/Share,
// denominadores e diferenca sempre visiveis.
export function comparisonCard({ id, labelA, labelB, rows }) {
  const mode = modeOf(id, "cmp", "count");
  const body = (rows || []).map(r => {
    const a = Number(r.a) || 0, b = Number(r.b) || 0, total = a + b;
    const shareA = total ? 100 * a / total : 50;
    const val = (v, den) => mode === "share"
      ? pctTxt(v, total) + ` <small>${num(v, r.decimals || 0)}${den ? "/" + den : ""}</small>`
      : num(v, r.decimals || 0) + (den ? ` <small>/${den}</small>` : "") +
        ` <small>${pctTxt(v, total)}</small>`;
    return `<div class="kickCmpRow">
      <span class="kickCmpVal kickA">${val(a, r.denA)}</span>
      <span class="kickCmpMid"><b>${escHtml(r.label)}</b>
        <span class="kickCmpTrack" role="img"
          aria-label="${escHtml(labelA)} ${num(a, r.decimals || 0)} contra ${escHtml(labelB)} ${num(b, r.decimals || 0)}">
          <i class="kickBarA" style="width:${shareA}%"></i>
          <i class="kickBarB" style="width:${100 - shareA}%"></i></span>
        <small>diferença ${signed(a - b)}${r.note ? " · " + escHtml(r.note) : ""}</small></span>
      <span class="kickCmpVal kickB">${val(b, r.denB)}</span></div>`;
  }).join("");
  return cardShell("Comparação frente a frente",
    labelA + " × " + labelB + " · Count = valores, Share = quota do total das duas",
    toggle(id, "cmp", [["count", "Count"], ["share", "Share"]], mode),
    `<div class="kickCmpHead"><b class="kickA">${escHtml(labelA)}</b>
      <span></span><b class="kickB">${escHtml(labelB)}</b></div>` +
    (body || `<p class="emptyState">Sem dados registados para comparar.</p>`));
}

const zoneCells = side => Object.fromEntries(
  HandballCourt.FIELD_ZONES.map(z => {
    const r = side.zones[z] || { shots: 0, goals: 0, xg: 0, xgShots: 0 };
    const st = zoneRateStyle(r.goals, r.shots, { priorRate: 0.5 });
    return [z, { value: r.goals + "/" + r.shots, bg: st.bg,
      title: z + ": " + r.goals + "/" + r.shots + " golos/remates · " +
        pctTxt(r.goals, r.shots) + " · " + st.sample +
        " · cor encolhida pela amostra · xG " + num(r.xg, 2) +
        " (n=" + r.xgShots + ")" }];
  }));

// Heat map central: modos Heatmap/Zonas/Comparar/Remates e cobertura
// mapeados/total sempre visivel (localizacoes aproximadas por zona).
export function heatmapCard({ id, labelA, labelB, sides }) {
  const mode = modeOf(id, "heat", "heatmap");
  const [A, B] = sides;
  const mapped = A.mapped + B.mapped, total = A.shots + B.shots;
  const coverage = "Localizações aproximadas por zona · " + mapped +
    " de " + total + " remates mapeados" +
    (total - mapped ? " · " + (total - mapped) + " sem tipo/zona fora do mapa" : "");
  let body = "";
  if (!total) body = `<p class="emptyState">Sem remates registados neste recorte.</p>`;
  else if (mode === "comparar") {
    body = `<div class="kickHeatCompare">` + [[labelA, A], [labelB, B]].map(([label, s]) =>
      `<div><h5>${escHtml(label)}</h5><p class="kickNote">${s.goals}/${s.shots} golos/remates · ${s.mapped}/${s.shots} mapeados</p>
       <div class="hm-map kickMap">${HandballCourt.shotZoneMapSvg(zoneCells(s))}</div></div>`).join("") + "</div>";
  } else if (mode === "zonas") {
    body = pitchZonesGrid(labelA, labelB, sides);
  } else if (mode === "remates") {
    body = `<div class="kickShotResults">` + [[labelA, A], [labelB, B]].map(([label, s]) =>
      `<div><h5>${escHtml(label)}</h5>` + SHOTS.map(r =>
        `<p><b>${s.results[r] || 0}/${s.shots}</b> ${r} · ${pctTxt(s.results[r] || 0, s.shots)}</p>`).join("") +
      `<p><b>${num(s.xg, 2)}</b> xG total (n=${s.xgShots} com xG)</p></div>`).join("") + "</div>";
  } else {
    const both = { zones: {} };
    for (const z of HandballCourt.FIELD_ZONES) {
      const a = A.zones[z] || {}, b = B.zones[z] || {};
      both.zones[z] = { shots: (a.shots || 0) + (b.shots || 0),
        goals: (a.goals || 0) + (b.goals || 0),
        xg: (a.xg || 0) + (b.xg || 0), xgShots: (a.xgShots || 0) + (b.xgShots || 0) };
    }
    body = `<div class="hm-map kickMap kickMapCentral">${HandballCourt.shotZoneMapSvg(zoneCells(both))}</div>
      <p class="kickNote">Heat map das duas equipas somadas: ${A.goals + B.goals}/${total} golos/remates. Comparar separa ${escHtml(labelA)} e ${escHtml(labelB)}.</p>`;
  }
  return cardShell("Heat map de remates", coverage,
    toggle(id, "heat", [["heatmap", "Heat map"], ["zonas", "Zonas"],
      ["comparar", "Comparar"], ["remates", "Remates"]], mode), body);
}

// Grelha de zonas do campo: golos/remates e quota de remates por lado.
export function pitchZonesGrid(labelA, labelB, sides) {
  const [A, B] = sides;
  const rows = HandballCourt.FIELD_ZONES.map(z => {
    const a = A.zones[z] || { shots: 0, goals: 0 };
    const b = B.zones[z] || { shots: 0, goals: 0 };
    if (!a.shots && !b.shots) return "";
    return `<div class="kickZoneRow"><b>${escHtml(z)}</b>
      <span class="kickA">${a.goals}/${a.shots} · ${pctTxt(a.shots, A.shots)}</span>
      <span class="kickB">${b.goals}/${b.shots} · ${pctTxt(b.shots, B.shots)}</span>
      <small>${signed(a.goals - b.goals)} golos · ${signed(a.shots - b.shots)} rem.</small></div>`;
  }).join("");
  return rows ? `<div class="kickZoneGrid">
    <div class="kickZoneRow kickZoneHead"><b>Zona</b>
      <span class="kickA">${escHtml(labelA)} golos/rem. · quota</span>
      <span class="kickB">${escHtml(labelB)} golos/rem. · quota</span>
      <small>Diferença</small></div>${rows}</div>
    <p class="kickNote">Quota = remates da zona / remates da equipa (${A.shots} e ${B.shots}). Zonas sem remates das duas não aparecem.</p>`
    : `<p class="emptyState">Sem remates com zona registada.</p>`;
}

export function pitchZonesCard({ labelA, labelB, sides }) {
  return cardShell("Zonas do campo",
    "Golos/remates e quota por zona, sempre com denominador", "",
    pitchZonesGrid(labelA, labelB, sides));
}

// Fluxo do jogo em degraus: diferenca de golos (A-B) ao longo do tempo.
// Varios jogos: media por bloco de 5 min, com n de jogos por bloco.
export function flowCard({ labelA, labelB, games, sideOf }) {
  const real = (games || []).filter(g => g && !g.teste && !g.isTest);
  const goals = [];
  real.forEach(g => (g.events || []).forEach(e => {
    if (isAnnulledEvent(e) || e.resultado !== "Golo" || e.t == null) return;
    const side = sideOf(g, e);
    if (side === 0 || side === 1) goals.push({ t: Number(e.t), side });
  }));
  goals.sort((a, b) => a.t - b.t);
  if (!goals.length)
    return cardShell("Fluxo do jogo", labelA + " × " + labelB, "",
      `<p class="emptyState">Sem golos com tempo registado neste recorte.</p>`);
  let points, note;
  if (real.length <= 1) {
    let diff = 0;
    points = [{ t: 0, diff: 0 }];
    goals.forEach(gl => { diff += gl.side === 0 ? 1 : -1;
      points.push({ t: gl.t, diff }); });
    points.push({ t: 3600, diff });
    note = "Diferença de golos " + labelA + " − " + labelB +
      " em degraus; cada degrau é um golo (" + goals.length + " golos com tempo).";
  } else {
    points = [{ t: 0, diff: 0 }];
    for (let block = 0; block < 12; block++) {
      const end = (block + 1) * 300;
      let sum = 0;
      real.forEach(g => {
        let diff = 0;
        (g.events || []).forEach(e => {
          if (isAnnulledEvent(e) || e.resultado !== "Golo" ||
              e.t == null || Number(e.t) > end) return;
          const side = sideOf(g, e);
          if (side === 0) diff++; else if (side === 1) diff--;
        });
        sum += diff;
      });
      points.push({ t: end, diff: Math.round(100 * sum / real.length) / 100 });
    }
    note = "Diferença média de golos " + labelA + " − " + labelB +
      " por bloco de 5 min, média de " + real.length + " jogo(s).";
  }
  const maxAbs = Math.max(1, ...points.map(p => Math.abs(p.diff)));
  const W = 640, H = 190, mid = H / 2, scale = (mid - 18) / maxAbs;
  const x = t => Math.round(8 + (W - 16) * Math.min(3600, Math.max(0, t)) / 3600);
  const y = d => Math.round(mid - d * scale);
  let path = "M" + x(points[0].t) + " " + y(points[0].diff);
  for (let i = 1; i < points.length; i++) {
    path += " H" + x(points[i].t) + " V" + y(points[i].diff);
  }
  const last = points[points.length - 1];
  const svg = `<svg class="kickFlow" viewBox="0 0 ${W} ${H}" role="img"
    aria-label="Fluxo em degraus: diferença final ${signed(last.diff)} para ${escHtml(labelA)}">
    <line x1="8" x2="${W - 8}" y1="${mid}" y2="${mid}" class="kickFlowZero"/>
    <line x1="${x(1800)}" x2="${x(1800)}" y1="10" y2="${H - 10}" class="kickFlowHalf"/>
    <path d="${path}" class="kickFlowPath"/>
    <text x="10" y="18" class="kickFlowLabel">${escHtml(labelA)} +${maxAbs}</text>
    <text x="10" y="${H - 8}" class="kickFlowLabel">${escHtml(labelB)} +${maxAbs}</text>
    <text x="${x(1800) + 4}" y="18" class="kickFlowLabel">intervalo</text></svg>`;
  return cardShell("Fluxo do jogo", note, "", svg +
    `<p class="kickNote">Diferença final ${signed(last.diff)} (${escHtml(labelA)} − ${escHtml(labelB)}).</p>`);
}

const eventLabel = (e, label) => {
  const who = [e.numero != null ? e.numero : "", e.jogadora || ""]
    .filter(Boolean).join(" ");
  const what = [e.resultado || "Evento", e.tipo || "", e.zona || ""]
    .filter(Boolean).join(" · ");
  return { who: who || label, what };
};

// Eventos como evidencia clicavel: clip/timestamp quando existe,
// senao abrir o jogo. Mostra quantos de quantos.
export function evidenceCard({ labelA, labelB, rows, clipsByGame,
  urlFor, limit = 12 }) {
  const sorted = [...(rows || [])].sort((a, b) =>
    String(a.g.date || "").localeCompare(String(b.g.date || "")) ||
    (Number(a.e.t) || 0) - (Number(b.e.t) || 0));
  const shown = sorted.slice(0, limit);
  const items = shown.map(({ g, e, side }) => {
    const label = side === 0 ? labelA : labelB;
    const { who, what } = eventLabel(e, label);
    const clips = (clipsByGame && clipsByGame[g.id]) || [];
    const clip = clips.find(c => c.eventId === e.id ||
      (c.eventIds || []).includes(e.id));
    const sec = clip ? clip.startSeconds : e.videoSegundo;
    const url = urlFor ? urlFor(g, sec, clip) : "";
    const action = url
      ? `<a class="hm-btn kickEvidenceBtn" href="${escHtml(url)}" target="_blank"
          rel="noopener noreferrer">▶ Clip ${clock(sec)}</a>`
      : sec != null
        ? `<span class="kickNote">vídeo ${clock(sec)} · sem link</span>`
        : `<button type="button" class="hm-btn kickEvidenceBtn"
            data-action="abrir-jogo" data-id="${escHtml(g.id)}">Abrir jogo</button>`;
    return `<div class="kickEvidenceRow kickSide${side}">
      <span class="kickEvidenceWhen"><b>${clock(e.t)}</b>
        <small>${escHtml(g.date || "")}</small></span>
      <span class="kickEvidenceWhat"><b>${escHtml(who)}</b>
        <small>${escHtml(label)} · ${escHtml(what)}${e.situacao ? " · " + escHtml(e.situacao) : ""}</small></span>
      ${action}</div>`;
  }).join("");
  return cardShell("Eventos-evidência",
    "A mostrar " + shown.length + " de " + sorted.length +
    " eventos registados; clip quando há corte/timestamp, senão abrir o jogo",
    "", items || `<p class="emptyState">Sem eventos registados neste recorte.</p>`);
}

// Linhas de comparacao a partir dos agregados das duas equipas.
export function comparisonRows(A = {}, B = {}) {
  const row = (label, a, b, extra = {}) => ({ label, a: a || 0, b: b || 0, ...extra });
  return [
    row("Golos", A.goals, B.goals, { denA: A.shots, denB: B.shots, note: "golos/remates" }),
    row("Remates", A.shots, B.shots),
    row("xG total", Math.round((A.xg || 0) * 100) / 100,
      Math.round((B.xg || 0) * 100) / 100,
      { decimals: 2, denA: A.xgShots, denB: B.xgShots, note: "n = remates com xG" }),
    row("Perdas sem remate", (A.perdas || 0) + (A.roubos || 0),
      (B.perdas || 0) + (B.roubos || 0), { note: "menos é melhor" }),
    row("7m ganhos", A.seteWon, B.seteWon),
    row("Blocos feitos", A.blocosFeitos, B.blocosFeitos),
    row("Roubos feitos", A.roubosFeitos, B.roubosFeitos),
    row("Exclusões/desqualificações", A.excl, B.excl, { note: "menos é melhor" }),
    row("PACE simples", A.paceSimples, B.paceSimples)
  ];
}

// Conjunto completo de cartoes para um recorte de jogos.
/** @param {any} opts */
export function analysisCardsHtml({ id, labelA, labelB, games, sideOf,
  aggA, aggB, clipsByGame, urlFor, evidenceLimit }) {
  const { sides, rows } = analysisSides(games, sideOf);
  return `<div class="kickGrid">
    ${comparisonCard({ id, labelA, labelB, rows: comparisonRows(aggA, aggB) })}
    ${heatmapCard({ id, labelA, labelB, sides })}
    ${flowCard({ labelA, labelB, games, sideOf })}
    ${evidenceCard({ labelA, labelB, rows, clipsByGame, urlFor, limit: evidenceLimit })}
    ${pitchZonesCard({ labelA, labelB, sides })}
  </div>`;
}

export function bindAnalysisCards(root, rerender) {
  if (!root) return;
  root.querySelectorAll("[data-kick-mode]").forEach(btn => {
    btn.onclick = () => {
      const [id, card, mode] = btn.dataset.kickMode.split(":");
      modes.set(id + ":" + card, mode);
      if (rerender) rerender();
    };
  });
}

export const HandballAnalysisCards = Object.freeze({
  analysisSides, comparisonCard, comparisonRows, heatmapCard,
  pitchZonesCard, pitchZonesGrid, flowCard, evidenceCard,
  analysisCardsHtml, bindAnalysisCards
});
