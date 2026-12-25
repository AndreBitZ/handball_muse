// @ts-check
// Playbook etapa 2: liga jogada nomeada -> posse -> eventos -> corte.
// Eficacia por POSSE ligada (nunca por evento solto a inflar amostra),
// confronto das duas equipas, amostras/denominadores sempre visiveis.
// Sem jogada registada nao se inventa atribuicao: fica cobertura.
import { escHtml, xgOf, isAnnulledEvent, semAcentos } from "./01a-nucleo-estatistico.mjs?v=v8.122.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.122.0";

const TEAMS = ["MinhaEquipa", "Adversário"];
const SHOTS = ["Golo", "Defesa", "Fora / Poste"];
const SITUATIONS = ["Igualdade", "Superioridade", "Inferioridade", "7x6"];
const other = t => t === "MinhaEquipa" ? "Adversário" : "MinhaEquipa";
const fold = v => semAcentos(String(v || "")).toLowerCase().trim();
const f2 = v => v == null || !Number.isFinite(v) ? "—" : v.toFixed(2).replace(".", ",");
const pct = (n, d) => d ? Math.round(100 * n / d) + "%" : "—";

export function playRefOfEvent(e) {
  if (!e || isAnnulledEvent(e)) return null;
  const label = String(e.jogada || "").trim();
  const playId = String(e.jogadaId || "").trim();
  if (!label && !playId) return null;
  return {
    playId, variantId: String(e.jogadaVarianteId || "").trim(),
    label: label || playId, phase: String(e.jogadaFase || "").trim(),
    system: String(e.jogadaSistema || "").trim(),
    team: String(e.jogadaEquipa || "").trim(),
    legacy: !playId
  };
}
export const playRefKey = r => r
  ? (r.playId ? "id:" + r.playId + "|" + (r.variantId || "")
    : "legado:" + fold(r.team) + "|" + fold(r.label)) : "";

function sideOfRef(game, ref, possession) {
  if (ref.team) {
    if (fold(ref.team) === fold(game?.teamName)) return "MinhaEquipa";
    if (fold(ref.team) === fold(game?.oppName)) return "Adversário";
  }
  // Defensiva: a posse e do adversario de quem defende com a jogada.
  return ref.phase === "defensiva" ? other(possession.equipa) : possession.equipa;
}

// Ref dominante da posse: mais eventos ligados; empate -> ultimo registado.
// Mista assinalada quando outra jogada tambem aparece na mesma posse.
export function possessionPlayRef(game, possession) {
  const events = [...(possession.events || []),
    ...(possession.adminEventObjects || []),
    ...(possession.transitionEvent ? [possession.transitionEvent] : [])];
  const byKey = new Map();
  events.forEach((e, i) => {
    const ref = playRefOfEvent(e);
    if (!ref) return;
    const key = playRefKey(ref);
    const prev = byKey.get(key) || { ref, count: 0, last: -1, eventIds: [] };
    prev.count++; prev.last = i;
    if (e.id) prev.eventIds.push(String(e.id));
    byKey.set(key, prev);
  });
  if (!byKey.size) return null;
  const ranked = [...byKey.values()].sort((a, b) =>
    b.count - a.count || b.last - a.last);
  const top = ranked[0];
  return { ...top.ref, key: playRefKey(top.ref), side: sideOfRef(game, top.ref, possession),
    linkedEvents: top.count, eventIds: top.eventIds,
    mixed: ranked.length > 1,
    mixedLabels: ranked.slice(1).map(x => x.ref.label) };
}

function emptyRow(ref, side, teamName) {
  return { key: side + "|" + playRefKey(ref), side, teamName,
    playId: ref.playId, variantId: ref.variantId, label: ref.label,
    phase: ref.phase, system: ref.system, playTeam: ref.team,
    legacy: !!ref.legacy, posses: 0, possesMistas: 0, eventos: 0,
    golos: 0, remates: 0, rematesComXg: 0, xg: 0, perdas: 0,
    blocosSofridos: 0, seteGanhos: 0, seteGolos: 0, seteRemates: 0,
    situacoes: {}, possesComSituacao: 0, cortes: 0, cortesConfirmados: 0,
    possessionIds: [], eventIds: [], clipIds: [] };
}
function finishRow(r) {
  const d = r.posses;
  return { ...r,
    golosPorPosse: d ? r.golos / d : null,
    xgPorPosse: d ? r.xg / d : null,
    rematesPorPosse: d ? r.remates / d : null,
    perdasPorPosse: d ? r.perdas / d : null,
    setePorPosse: d ? r.seteGanhos / d : null,
    eficaciaRemate: r.remates ? r.golos / r.remates : null,
    amostra: d >= 10 ? "utilizável" : d >= 5 ? "pequena" : "muito pequena" };
}

// clips: cortes guardados do jogo (posjogo). Ligacao por eventIds do
// corte ou possessionId da posse ligada; corte conta 1x por jogada.
export function playbookGameStats(game, clips = []) {
  const g = game || {};
  const built = HandballPossessions.buildPossessions(g, { keepEvents: true });
  const rows = new Map();
  const linkedPossessions = [];
  const totals = {};
  TEAMS.forEach(side => {
    totals[side] = { side, teamName: side === "MinhaEquipa"
      ? (g.teamName || "A minha equipa") : (g.oppName || "Adversário"),
      posses: 0, possesLigadas: 0, eventos: 0, eventosLigados: 0,
      golos: 0, xg: 0, rematesComXg: 0, perdas: 0, seteGanhos: 0 };
  });
  built.possessions.forEach(p => {
    totals[p.equipa].posses++;
    const ref = possessionPlayRef(g, p);
    if (!ref) return;
    linkedPossessions.push({ possessionId: p.id, ref });
    // Cobertura da equipa dona da jogada (defensiva: posses enfrentadas).
    totals[ref.side].possesLigadas++;
    const key = ref.side + "|" + ref.key;
    if (!rows.has(key)) rows.set(key, emptyRow(ref, ref.side, totals[ref.side].teamName));
    const r = rows.get(key);
    r.posses++; if (ref.mixed) r.possesMistas++;
    r.eventos += ref.linkedEvents;
    r.possessionIds.push(p.id);
    ref.eventIds.forEach(id => { if (!r.eventIds.includes(id)) r.eventIds.push(id); });
    r.golos += p.golos || 0; r.remates += p.remates || 0;
    r.rematesComXg += p.rematesComXg || 0; r.xg += p.xg || 0;
    r.perdas += p.perdas || 0; r.blocosSofridos += p.blocosSofridos || 0;
    const evs = p.events || [];
    evs.forEach(e => {
      if (e.resultado === "7m") r.seteGanhos++;
      if (e.tipo === "7m" && SHOTS.includes(e.resultado)) {
        r.seteRemates++; if (e.resultado === "Golo") r.seteGolos++;
      }
    });
    // Situacao da posse: a do ultimo evento nao administrativo com
    // situacao; sem situacao fica fora do denominador, nunca Igualdade.
    const sit = [...evs].reverse().find(e => SITUATIONS.includes(e.situacao))?.situacao;
    if (sit) { r.situacoes[sit] = (r.situacoes[sit] || 0) + 1; r.possesComSituacao++; }
  });
  (g.events || []).forEach(e => {
    if (!e || isAnnulledEvent(e) || !TEAMS.includes(e.equipa)) return;
    totals[e.equipa].eventos++;
    if (playRefOfEvent(e)) totals[e.equipa].eventosLigados++;
  });
  // Cortes ligados a cada linha (1x por corte e jogada).
  const possToKey = new Map(linkedPossessions.map(x =>
    [String(x.possessionId), x.ref.side + "|" + x.ref.key]));
  const eventToKey = new Map();
  rows.forEach(r => r.eventIds.forEach(id => eventToKey.set(id, r.key)));
  (Array.isArray(clips) ? clips : []).forEach(clip => {
    if (!clip || clip.status === "rejeitado") return;
    const keys = new Set();
    if (clip.possessionId && possToKey.has(String(clip.possessionId)))
      keys.add(possToKey.get(String(clip.possessionId)));
    [...(clip.eventIds || []), clip.eventId].filter(Boolean)
      .forEach(id => { if (eventToKey.has(String(id))) keys.add(eventToKey.get(String(id))); });
    if (clip.playId) {
      const k = [...rows.keys()].find(x => rows.get(x).playId === clip.playId &&
        (rows.get(x).variantId || "") === (clip.playVariantId || ""));
      if (k) keys.add(k);
    }
    keys.forEach(k => {
      const r = rows.get(k); if (!r) return;
      r.cortes++; if (clip.status === "confirmado") r.cortesConfirmados++;
      if (clip.id && !r.clipIds.includes(String(clip.id))) r.clipIds.push(String(clip.id));
    });
  });
  const list = [...rows.values()].map(finishRow)
    .sort((a, b) => a.side.localeCompare(b.side) || b.posses - a.posses ||
      a.label.localeCompare(b.label, "pt"));
  list.forEach(r => {
    const t = totals[r.side];
    t.golos += r.golos; t.xg += r.xg; t.rematesComXg += r.rematesComXg;
    t.perdas += r.perdas; t.seteGanhos += r.seteGanhos;
  });
  TEAMS.forEach(side => {
    const t = totals[side];
    // Denominador honesto: posses da equipa; defensiva enfrenta posses
    // da outra, por isso cobertura usa posses enfrentadas quando ha
    // jogadas defensivas ligadas.
    const def = list.filter(r => r.side === side && r.phase === "defensiva")
      .reduce((n, r) => n + r.posses, 0);
    const ofe = list.filter(r => r.side === side && r.phase !== "defensiva")
      .reduce((n, r) => n + r.posses, 0);
    t.possesDenominador = ofe + def;
    t.possesEquipa = t.posses;
    t.possesEnfrentadas = totals[other(side)].posses;
    t.coberturaPosses = t.possesDenominador
      ? t.possesLigadas / Math.max(1,
          (ofe ? t.posses : 0) + (def ? t.possesEnfrentadas : 0)) : null;
    t.coberturaEventos = t.eventos ? t.eventosLigados / t.eventos : null;
  });
  const a = totals.MinhaEquipa, b = totals["Adversário"];
  return { rows: list, totals,
    confronto: { possesLigadas: a.possesLigadas - b.possesLigadas,
      golos: a.golos - b.golos, xg: a.xg - b.xg,
      perdas: a.perdas - b.perdas, seteGanhos: a.seteGanhos - b.seteGanhos },
    possesTotal: built.possessions.length,
    possesLigadas: linkedPossessions.length };
}

// Acumulado: so jogos terminados reais (TESTE fora), ambito do chamador.
export function playbookAggregateStats(games, clipsByGame = {}) {
  const rows = new Map(); let jogos = 0, posses = 0, ligadas = 0;
  (Array.isArray(games) ? games : [])
    .filter(g => g && g.finished && !g.teste && !g.isTest)
    .forEach(g => {
      jogos++;
      const st = playbookGameStats(g, clipsByGame[g.id] || []);
      posses += st.possesTotal; ligadas += st.possesLigadas;
      st.rows.forEach(r => {
        const key = fold(r.playTeam || r.teamName) + "|" +
          (r.playId ? r.playId + "|" + r.variantId : "legado|" + fold(r.label));
        if (!rows.has(key)) rows.set(key, { ...emptyRow(r, r.side, r.teamName),
          key, jogos: 0, possessionIds: [], eventIds: [], clipIds: [] });
        const o = rows.get(key); o.jogos++;
        ["posses", "possesMistas", "eventos", "golos", "remates",
          "rematesComXg", "xg", "perdas", "blocosSofridos", "seteGanhos",
          "seteGolos", "seteRemates", "possesComSituacao", "cortes",
          "cortesConfirmados"].forEach(k => { o[k] += r[k] || 0; });
        Object.entries(r.situacoes).forEach(([k, v]) =>
          { o.situacoes[k] = (o.situacoes[k] || 0) + v; });
      });
    });
  return { rows: [...rows.values()].map(finishRow)
      .sort((x, y) => y.posses - x.posses || x.label.localeCompare(y.label, "pt")),
    jogos, possesTotal: posses, possesLigadas: ligadas };
}

export function playbookStatsHtml(game, clips = []) {
  const st = playbookGameStats(game, clips);
  const a = st.totals.MinhaEquipa, b = st.totals["Adversário"];
  const head = `<h3>Playbook — eficácia por jogada</h3>
    <p class="hint">Posse ligada à jogada registada nos eventos; sem jogada não há atribuição inventada.
    Cobertura: ${escHtml(a.teamName)} ${a.possesLigadas} posses ligadas (${pct(a.possesLigadas,
      (st.rows.some(r => r.side === "MinhaEquipa" && r.phase !== "defensiva") ? a.possesEquipa : 0) +
      (st.rows.some(r => r.side === "MinhaEquipa" && r.phase === "defensiva") ? a.possesEnfrentadas : 0))} do âmbito) ·
    ${escHtml(b.teamName)} ${b.possesLigadas} (${pct(b.possesLigadas,
      (st.rows.some(r => r.side === "Adversário" && r.phase !== "defensiva") ? b.possesEquipa : 0) +
      (st.rows.some(r => r.side === "Adversário" && r.phase === "defensiva") ? b.possesEnfrentadas : 0))}) ·
    eventos com jogada ${a.eventosLigados}/${a.eventos} vs ${b.eventosLigados}/${b.eventos}.
    Diferença (1.ª − 2.ª): posses ligadas ${st.confronto.possesLigadas >= 0 ? "+" : ""}${st.confronto.possesLigadas},
    golos ${st.confronto.golos >= 0 ? "+" : ""}${st.confronto.golos},
    xG total ${f2(st.confronto.xg)}, perdas ${st.confronto.perdas >= 0 ? "+" : ""}${st.confronto.perdas},
    7m ganhos ${st.confronto.seteGanhos >= 0 ? "+" : ""}${st.confronto.seteGanhos}.</p>`;
  if (!st.rows.length)
    return head + `<p class="hint">Sem posses ligadas a jogadas neste jogo (${st.possesTotal} posses derivadas).
      Activa a jogada nomeada em Definições e escolhe-a no Ao vivo; jogos antigos sem jogada ficam sem leitura, não estimados.</p>`;
  const sitText = r => SITUATIONS.filter(s => r.situacoes[s])
    .map(s => s + " " + r.situacoes[s] + "/" + r.possesComSituacao).join(" · ") ||
    "situação sem registo 0/" + r.posses;
  return head + st.rows.map(r => `<div class="gameRow"><span>
    <b>${escHtml(r.label)}</b> · ${escHtml(r.teamName)}${r.phase ? " · " + escHtml(r.phase) : ""}${r.system ? " · " + escHtml(r.system) : ""}${r.legacy ? " · legado sem ID" : ""}
    <br><small>${r.phase === "defensiva" ? "posses enfrentadas" : "posses"} <b>${r.posses}</b> (amostra ${r.amostra}) ·
    ${r.phase === "defensiva" ? "golos sofridos" : "golos"} ${r.golos} (${f2(r.golosPorPosse)}/posse) ·
    xG total ${f2(r.xg)} (n=${r.rematesComXg} remates; ${f2(r.xgPorPosse)}/posse) ·
    remates ${r.remates} (${f2(r.rematesPorPosse)}/posse; eficácia ${r.golos}/${r.remates}) ·
    perdas ${r.perdas} (${f2(r.perdasPorPosse)}/posse) · blocos sofridos ${r.blocosSofridos} ·
    7m ganhos ${r.seteGanhos} (${f2(r.setePorPosse)}/posse), marcados ${r.seteGolos}/${r.seteRemates} ·
    ${escHtml(sitText(r))} · eventos ligados ${r.eventos} ·
    cortes vídeo ${r.cortes} (${r.cortesConfirmados} confirmados)${r.possesMistas ? " · " + r.possesMistas + " posse(s) mista(s)" : ""}</small></span></div>`).join("");
}

export const HandballPlaybookEfficacy = Object.freeze({
  playRefOfEvent, playRefKey, possessionPlayRef,
  playbookGameStats, playbookAggregateStats, playbookStatsHtml
});
