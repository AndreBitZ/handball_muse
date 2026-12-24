// @ts-check
// Playbook etapa 3: tendencias da adversaria + playlists de video.
// Modulo puro: le jogos terminados reais (TESTE fora), eventos e cortes
// guardados. Nao inventa sistema/zona/atleta/momento/jogada sem registo:
// o que falta fica em bucket "sem registo" com denominador visivel.
// Amostra manda na linguagem: tendencia so e destacada com n suficiente.
import { escHtml, semAcentos, xgOf, isAnnulledEvent, isShotEvent,
  isLossEventForTeam, zoneOfEvent } from "./01a-nucleo-estatistico.mjs?v=v8.117.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.117.0";
import { playbookGameStats } from "./33-playbook-eficacia.mjs?v=v8.117.0";
import { HostedVideoAdapter } from "./00e-adaptadores.mjs?v=v8.117.0";

const fold = v => semAcentos(String(v || "")).toLowerCase().trim();
const f2 = v => v == null || !Number.isFinite(v) ? "—" : v.toFixed(2).replace(".", ",");
const pct = (n, d) => d ? Math.round(100 * n / d) + "%" : "—";
const clock = s => Math.floor(Math.max(0, s || 0) / 60) + ":" +
  String(Math.round(Math.max(0, s || 0) % 60)).padStart(2, "0");
export const TENDENCY_SAMPLE = Object.freeze({
  highlightShots: 20, highlightRowShots: 5, highlightPossessions: 5,
  usableShots: 20, smallShots: 10
});
const sampleOf = n => n >= TENDENCY_SAMPLE.usableShots ? "utilizável"
  : n >= TENDENCY_SAMPLE.smallShots ? "pequena" : "muito pequena";

function sidesOf(game, team, aliases) {
  const names = [team, ...(aliases || [])].map(fold).filter(Boolean);
  if (names.includes(fold(game?.teamName)))
    return { oppSide: "MinhaEquipa", ownSide: "Adversário",
      oppName: game.teamName, ownName: game.oppName };
  if (names.includes(fold(game?.oppName)))
    return { oppSide: "Adversário", ownSide: "MinhaEquipa",
      oppName: game.oppName, ownName: game.teamName };
  return null;
}
const usableGames = (games, team, aliases) =>
  (Array.isArray(games) ? games : [])
    .filter(g => g && g.finished && !g.teste && !g.isTest)
    .map(g => ({ game: g, sides: sidesOf(g, team, aliases) }))
    .filter(x => x.sides);

function emptyRow(key, label) {
  return { key, label, eventos: 0, remates: 0, golos: 0, xg: 0,
    xgShots: 0, perdas: 0, blocosSofridos: 0, seteGanhos: 0,
    seteGolos: 0, seteRemates: 0, posses: 0, jogos: 0, _jogos: new Set() };
}
function addEvent(row, e, gameId, side) {
  row.eventos++; row._jogos.add(gameId);
  if (isShotEvent(e)) {
    row.remates++; if (e.resultado === "Golo") row.golos++;
    const xg = xgOf(e);
    if (xg != null) { row.xg += xg; row.xgShots++; }
    if (e.tipo === "7m") {
      row.seteRemates++; if (e.resultado === "Golo") row.seteGolos++;
    }
  }
  if (isLossEventForTeam(e, side)) row.perdas++;
  if (e.resultado === "Bloco Sofrido" && e.equipa === side) row.blocosSofridos++;
  if (e.resultado === "7m" && e.equipa === side) row.seteGanhos++;
}
function finishDimension(map, denominator) {
  const rows = [...map.values()].map(r => {
    const { _jogos, ...rest } = r;
    return { ...rest, jogos: _jogos.size,
      quotaRemates: denominator ? r.remates / denominator : null,
      eficacia: r.remates ? r.golos / r.remates : null,
      xgPorRemate: r.xgShots ? r.xg / r.xgShots : null,
      amostra: sampleOf(r.remates) };
  }).sort((a, b) => b.remates - a.remates || b.golos - a.golos ||
    a.label.localeCompare(b.label, "pt"));
  const known = rows.filter(r => !r.key.startsWith("sem-"))
    .reduce((n, r) => n + r.remates, 0);
  return { rows, denominadorRemates: denominator,
    rematesConhecidos: known,
    cobertura: denominator ? known / denominator : null };
}
const bucket = (map, key, label) => {
  if (!map.has(key)) map.set(key, emptyRow(key, label));
  return map.get(key);
};
const athleteOf = e => {
  const nome = semAcentos(String(e.jogadora || "")).trim();
  const numero = e.numero == null || e.numero === "" ? null : Number(e.numero);
  if (!nome && numero == null) return { key: "sem-atleta", label: "Atleta sem registo" };
  return { key: (numero ?? "?") + "|" + fold(nome),
    label: ((numero ?? "") + " " + nome).trim() };
};
const momentOf = e => {
  const parte = Number(e.parte) === 1 || Number(e.parte) === 2
    ? { key: "parte-" + e.parte, label: e.parte + ".ª parte" }
    : { key: "sem-parte", label: "Parte sem registo" };
  const t = Number(e.t ?? e.tempoSec ?? e.segundos);
  const bloco = Number.isFinite(t) && t >= 0
    ? (() => { const b = Math.min(11, Math.floor(t / 300));
        return { key: "bloco-" + b, label: (b * 5) + "-" + (b * 5 + 5) + "'" }; })()
    : { key: "sem-tempo", label: "Tempo sem registo" };
  const situacao = ["Igualdade", "Superioridade", "Inferioridade", "7x6"]
    .includes(e.situacao)
    ? { key: fold(e.situacao), label: e.situacao }
    : { key: "sem-situacao", label: "Situação sem registo" };
  return { parte, bloco, situacao };
};

export function opponentTendencies(games, team, options = {}) {
  const entries = usableGames(games, team, options.aliases);
  const dims = { sistemaAtaque: new Map(), sistemaDefesa: new Map(),
    zona: new Map(), atleta: new Map(), parte: new Map(),
    bloco: new Map(), situacao: new Map() };
  const totals = { jogos: entries.length, eventos: 0, remates: 0,
    golos: 0, xg: 0, xgShots: 0, perdas: 0, seteGanhos: 0,
    posses: 0, possesEnfrentadas: 0, rematesSofridos: 0,
    golosSofridos: 0, xgSofrido: 0, xgSofridoShots: 0 };
  const playRows = new Map();
  entries.forEach(({ game: g, sides }) => {
    const built = HandballPossessions.buildPossessions(g, {});
    totals.posses += built.possessions
      .filter(p => p.equipa === sides.oppSide).length;
    totals.possesEnfrentadas += built.possessions
      .filter(p => p.equipa === sides.ownSide).length;
    (g.events || []).forEach(e => {
      if (!e || isAnnulledEvent(e)) return;
      const isOpp = e.equipa === sides.oppSide;
      const isOwn = e.equipa === sides.ownSide;
      if (!isOpp && !isOwn) return;
      const system = String(e.sistemaDefensivo || "").trim();
      if (isOpp) {
        totals.eventos++;
        if (isShotEvent(e)) {
          totals.remates++; if (e.resultado === "Golo") totals.golos++;
          const xg = xgOf(e);
          if (xg != null) { totals.xg += xg; totals.xgShots++; }
          addEvent(bucket(dims.sistemaAtaque,
            system ? fold(system) : "sem-sistema",
            system ? "Contra " + system : "Sistema sem registo"), e, g.id, sides.oppSide);
          const zone = zoneOfEvent(e);
          addEvent(bucket(dims.zona, zone ? fold(zone) : "sem-zona",
            zone || "Zona sem registo"), e, g.id, sides.oppSide);
          const m = momentOf(e);
          addEvent(bucket(dims.parte, m.parte.key, m.parte.label), e, g.id, sides.oppSide);
          addEvent(bucket(dims.bloco, m.bloco.key, m.bloco.label), e, g.id, sides.oppSide);
          addEvent(bucket(dims.situacao, m.situacao.key, m.situacao.label), e, g.id, sides.oppSide);
        }
        const athlete = athleteOf(e);
        addEvent(bucket(dims.atleta, athlete.key, athlete.label), e, g.id, sides.oppSide);
        if (isLossEventForTeam(e, sides.oppSide)) totals.perdas++;
        if (e.resultado === "7m") totals.seteGanhos++;
      } else if (isShotEvent(e)) {
        totals.rematesSofridos++;
        if (e.resultado === "Golo") totals.golosSofridos++;
        const xg = xgOf(e);
        if (xg != null) { totals.xgSofrido += xg; totals.xgSofridoShots++; }
        // sistemaDefensivo no remate proprio = sistema defensivo dela.
        addEvent(bucket(dims.sistemaDefesa,
          system ? fold(system) : "sem-sistema",
          system || "Sistema sem registo"), e, g.id, sides.ownSide);
      }
    });
    const clips = clipsOf(options.clipsByGame, g.id).clips;
    playbookGameStats(g, clips).rows
      .filter(r => r.side === sides.oppSide)
      .forEach(r => {
        const key = r.playId ? r.playId + "|" + (r.variantId || "")
          : "legado|" + fold(r.label);
        if (!playRows.has(key)) playRows.set(key, { ...emptyRow(key, r.label),
          playId: r.playId, variantId: r.variantId, phase: r.phase,
          system: r.system, legacy: r.legacy, cortes: 0,
          cortesConfirmados: 0 });
        const o = playRows.get(key); o._jogos.add(g.id);
        ["posses", "eventos", "golos", "remates", "xg", "xgShots",
          "perdas", "blocosSofridos", "seteGanhos", "seteGolos",
          "seteRemates", "cortes", "cortesConfirmados"]
          .forEach(k => { o[k] += r[k] || 0; });
      });
  });
  const dimensions = {
    sistemaAtaque: finishDimension(dims.sistemaAtaque, totals.remates),
    sistemaDefesa: finishDimension(dims.sistemaDefesa, totals.rematesSofridos),
    zona: finishDimension(dims.zona, totals.remates),
    atleta: finishDimension(dims.atleta, totals.remates),
    parte: finishDimension(dims.parte, totals.remates),
    bloco: finishDimension(dims.bloco, totals.remates),
    situacao: finishDimension(dims.situacao, totals.remates)
  };
  const jogadas = [...playRows.values()].map(r => {
    const { _jogos, ...rest } = r;
    return { ...rest, jogos: _jogos.size,
      golosPorPosse: r.posses ? r.golos / r.posses : null,
      xgPorPosse: r.posses ? r.xg / r.posses : null,
      perdasPorPosse: r.posses ? r.perdas / r.posses : null,
      amostra: r.posses >= 10 ? "utilizável" : r.posses >= 5 ? "pequena" : "muito pequena" };
  }).sort((a, b) => b.posses - a.posses || a.label.localeCompare(b.label, "pt"));
  const highlights = [];
  const top = (dim, title, action) => {
    const d = dimensions[dim];
    const row = d.rows.find(r => !r.key.startsWith("sem-"));
    if (row && d.denominadorRemates >= TENDENCY_SAMPLE.highlightShots &&
        row.remates >= TENDENCY_SAMPLE.highlightRowShots)
      highlights.push({ dimension: dim, title,
        text: row.label + ": " + row.remates + "/" + d.denominadorRemates +
          " remates (" + pct(row.remates, d.denominadorRemates) + "), " +
          row.golos + "/" + row.remates + " golos, xG total " + f2(row.xg) +
          " (n=" + row.xgShots + "). " + action,
        n: row.remates, denominador: d.denominadorRemates });
  };
  top("zona", "Zona principal", "Preparar ajuda e GR para esta zona sem abandonar as restantes.");
  top("atleta", "Atleta principal", "Definir marcação/ajuda e forçar a segunda opção.");
  top("sistemaAtaque", "Ataque por sistema nosso", "Comparar com os outros sistemas antes de fixar o plano.");
  top("sistemaDefesa", "Sistema defensivo dela", "Preparar a jogada principal contra este sistema.");
  top("situacao", "Situação numérica", "Treinar a resposta nesta situação.");
  top("bloco", "Momento", "Gerir rotação e time-out antes deste bloco.");
  const play = jogadas[0];
  if (play && play.posses >= TENDENCY_SAMPLE.highlightPossessions)
    highlights.push({ dimension: "jogada", title: "Jogada mais usada",
      text: play.label + ": " + play.posses + " posses ligadas, " +
        play.golos + " golos (" + f2(play.golosPorPosse) + "/posse), xG total " +
        f2(play.xg) + " (n=" + play.xgShots + "), " + play.perdas +
        " perdas. Ver a playlist antes de decidir a resposta.",
      n: play.posses, denominador: totals.posses });
  return { team, totals, dimensions, jogadas, highlights,
    amostra: sampleOf(totals.remates),
    playlists: tendencyPlaylists(games, team, options) };
}

function clipsOf(clipsByGame, gameId) {
  const raw = clipsByGame && clipsByGame[gameId];
  if (Array.isArray(raw)) return { clips: raw, videoUrl: "" };
  if (raw && typeof raw === "object")
    return { clips: Array.isArray(raw.clips) ? raw.clips
      : Object.values(raw.clips || {}), videoUrl: raw.videoUrl || "" };
  return { clips: [], videoUrl: "" };
}
const clipEventIds = c => [...new Set([...(c.eventIds || []), c.eventId]
  .map(v => String(v || "")).filter(Boolean))];
function uniqueClips(clips) {
  const groups = [];
  clips.filter(c => c && c.id && c.status !== "rejeitado" &&
      Number(c.endSeconds) > Number(c.startSeconds))
    .sort((a, b) => (a.startSeconds || 0) - (b.startSeconds || 0))
    .forEach(clip => {
      const ids = clipEventIds(clip);
      const group = groups.find(gr => {
        const other = clipEventIds(gr[0]);
        return ids.length && other.length &&
          (ids.every(id => other.includes(id)) ||
           other.every(id => ids.includes(id))) ||
          (clip.possessionId && clip.possessionId === gr[0].possessionId &&
           (clip.kind === "posse" || gr[0].kind === "posse"));
      });
      if (group) group.push(clip); else groups.push([clip]);
    });
  const rank = c => (c.status === "confirmado" ? 2 : 1) * 10 +
    (c.kind === "posse" ? 3 : c.kind === "sequencia" ? 2 : 1);
  return groups.map(gr => gr.slice().sort((a, b) => rank(b) - rank(a))[0]);
}
const clipAthleteKey = c => {
  const p = c.athlete || {};
  const nome = semAcentos(String(p.nome || p.jogadora || "")).trim();
  return ((p.numero ?? "?") + "|" + fold(nome));
};
const clipZone = c => {
  const type = String(c.type || "").trim(), zone = String(c.zone || "").trim();
  if (type.startsWith("CA")) return "CA";
  if (type === "7m" || type === "BA") return type;
  return (type + " " + zone).trim();
};

export function tendencyPlaylists(games, team, options = {}) {
  const entries = usableGames(games, team, options.aliases);
  const byKey = new Map();
  const add = (kind, key, label, entry, clip, videoUrl) => {
    const id = kind + "|" + key;
    if (!byKey.has(id)) byKey.set(id, { id, kind, key, label, clips: [] });
    byKey.get(id).clips.push({ gameId: entry.game.id,
      date: entry.game.date || "", clipId: String(clip.id),
      startSeconds: Number(clip.startSeconds) || 0,
      endSeconds: Number(clip.endSeconds) || 0,
      status: clip.status || "proposto", label: clip.label || "",
      youtubeUrl: videoUrl
        ? HostedVideoAdapter.timestampUrl(videoUrl, clip.startSeconds) : "" });
  };
  entries.forEach(entry => {
    const { game: g, sides } = entry;
    const { clips, videoUrl } = clipsOf(options.clipsByGame, g.id);
    uniqueClips(clips).forEach(clip => {
      const isOppAttack = clip.team === sides.oppSide;
      const isOppDefence = clip.defendingTeam === sides.oppSide;
      if (clip.playLabel || clip.playId) {
        const playTeamOk = !clip.playTeam ||
          [team, ...(options.aliases || [])].map(fold).includes(fold(clip.playTeam));
        if (playTeamOk) add("jogada",
          clip.playId ? clip.playId + "|" + (clip.playVariantId || "")
            : "legado|" + fold(clip.playLabel),
          "Jogada · " + (clip.playLabel || clip.playId), entry, clip, videoUrl);
      }
      if (isOppAttack && clip.system)
        add("sistemaAtaque", fold(clip.system),
          "Ataque dela contra " + clip.system, entry, clip, videoUrl);
      if (isOppDefence && clip.system)
        add("sistemaDefesa", fold(clip.system),
          "Defesa dela · " + clip.system, entry, clip, videoUrl);
      if (isOppAttack && clipZone(clip))
        add("zona", fold(clipZone(clip)), "Zona · " + clipZone(clip),
          entry, clip, videoUrl);
      if ((clip.athleteTeam === sides.oppSide ||
           (!clip.athleteTeam && isOppAttack)) && clip.athlete)
        add("atleta", clipAthleteKey(clip),
          "Atleta · " + ((clip.athlete.numero ?? "") + " " +
            semAcentos(clip.athlete.nome || "")).trim(),
          entry, clip, videoUrl);
      if (isOppAttack && clip.situation)
        add("situacao", fold(clip.situation),
          "Situação · " + clip.situation, entry, clip, videoUrl);
      if (isOppAttack && (clip.part === 1 || clip.part === 2))
        add("parte", "parte-" + clip.part,
          "Momento · " + clip.part + ".ª parte", entry, clip, videoUrl);
      const t = Number(clip.eventGameSecond);
      if (isOppAttack && Number.isFinite(t)) {
        const b = Math.min(11, Math.floor(t / 300));
        add("bloco", "bloco-" + b,
          "Momento · " + (b * 5) + "-" + (b * 5 + 5) + "'",
          entry, clip, videoUrl);
      }
    });
  });
  return [...byKey.values()].map(p => {
    p.clips.sort((a, b) => String(a.date).localeCompare(String(b.date)) ||
      a.startSeconds - b.startSeconds);
    const seen = new Set();
    p.clips = p.clips.filter(c => {
      const k = c.gameId + "|" + c.clipId;
      if (seen.has(k)) return false; seen.add(k); return true;
    });
    return { ...p, total: p.clips.length,
      confirmados: p.clips.filter(c => c.status === "confirmado").length,
      propostos: p.clips.filter(c => c.status !== "confirmado").length,
      jogos: new Set(p.clips.map(c => c.gameId)).size,
      duracaoSegundos: p.clips.reduce((n, c) =>
        n + Math.max(0, c.endSeconds - c.startSeconds), 0) };
  }).sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, "pt"));
}

function dimensionHtml(title, dim, note) {
  if (!dim.rows.length)
    return `<h4>${escHtml(title)}</h4><p class="relEmpty">Sem remates registados nesta leitura.</p>`;
  const max = Math.max(...dim.rows.map(r => r.remates), 1);
  return `<h4>${escHtml(title)}</h4><p class="hint">${escHtml(note)}
    Cobertura ${dim.rematesConhecidos}/${dim.denominadorRemates} remates (${pct(dim.rematesConhecidos, dim.denominadorRemates)}).</p>` +
    dim.rows.slice(0, 8).map(r => `<div class="gameRow"><span>
      <b>${escHtml(r.label)}</b> · ${r.remates}/${dim.denominadorRemates} remates (${pct(r.remates, dim.denominadorRemates)})
      · amostra ${escHtml(r.amostra)} · ${r.jogos} jogo(s)
      <span class="vsBar" style="display:block;height:6px;background:var(--border);border-radius:3px;overflow:hidden;margin:4px 0">
      <span style="display:block;height:100%;width:${Math.round(100 * r.remates / max)}%;background:var(--accent,#2563eb)"></span></span>
      <small>${r.golos}/${r.remates} golos (${pct(r.golos, r.remates)}) · xG total ${f2(r.xg)} (n=${r.xgShots}; ${f2(r.xgPorRemate)}/remate com xG)
      · perdas ${r.perdas} · 7m ganhos ${r.seteGanhos}, marcados ${r.seteGolos}/${r.seteRemates}</small></span></div>`).join("");
}

export function opponentTendenciesHtml(games, team, options = {}) {
  const st = opponentTendencies(games, team, options);
  const t = st.totals;
  if (!t.jogos)
    return `<p class="relEmpty">Sem jogos terminados reais desta adversária no recorte. Tendências não são inventadas a partir da FAP.</p>`;
  const plays = st.jogadas.length ? st.jogadas.slice(0, 8).map(r =>
    `<div class="gameRow"><span><b>${escHtml(r.label)}</b>${r.phase ? " · " + escHtml(r.phase) : ""}${r.system ? " · " + escHtml(r.system) : ""}${r.legacy ? " · legado sem ID" : ""}
    <br><small>${r.posses} posses ligadas (amostra ${escHtml(r.amostra)}; ${r.jogos} jogo(s)) · ${r.golos} golos (${f2(r.golosPorPosse)}/posse)
    · xG total ${f2(r.xg)} (n=${r.xgShots}; ${f2(r.xgPorPosse)}/posse) · perdas ${r.perdas} (${f2(r.perdasPorPosse)}/posse)
    · 7m ganhos ${r.seteGanhos} · cortes ${r.cortes} (${r.cortesConfirmados} confirmados)</small></span></div>`).join("")
    : `<p class="relEmpty">Sem posses ligadas a jogadas dela. Activa a jogada nomeada e regista-a no Ao vivo; sem registo não há atribuição.</p>`;
  const playlists = st.playlists.length ? st.playlists.slice(0, 12).map(p =>
    `<div class="gameRow"><span><b>${escHtml(p.label)}</b>
    <br><small>${p.total} lance(s) único(s) · ${p.confirmados} confirmado(s), ${p.propostos} por rever · ${p.jogos} jogo(s) · ${clock(p.duracaoSegundos)}</small>
    <br><small>${p.clips.slice(0, 12).map(c => c.youtubeUrl
      ? `<a href="${escHtml(c.youtubeUrl)}" target="_blank" rel="noopener noreferrer">${escHtml(c.date || c.gameId)} ${clock(c.startSeconds)}</a>`
      : escHtml((c.date || c.gameId) + " " + clock(c.startSeconds) + " (sem YouTube ligado)"))
      .join(" · ")}${p.clips.length > 12 ? " · +" + (p.clips.length - 12) + " na consulta de vídeo" : ""}</small></span></div>`).join("")
    : `<p class="relEmpty">Sem cortes guardados para playlists. Gera cortes automáticos no pós-jogo; a playlist nasce dos cortes, não de vídeo inventado.</p>`;
  return `<p class="hint"><b>${t.jogos} jogo(s)</b> · ${t.remates} remates dela (${t.golos} golos, xG total ${f2(t.xg)} n=${t.xgShots})
    · ${t.posses} posses dela · ${t.perdas} perdas · amostra global ${escHtml(st.amostra)}.
    Contra ela: ${t.rematesSofridos} remates sofridos por ela (${t.golosSofridos} golos, xG total ${f2(t.xgSofrido)} n=${t.xgSofridoShots}).
    Destaque só com denominador ≥${TENDENCY_SAMPLE.highlightShots} remates e linha ≥${TENDENCY_SAMPLE.highlightRowShots}; abaixo disso é leitura, não sentença.</p>
    ${st.highlights.length ? `<div class="relFocusGrid">${st.highlights.map(h =>
      `<article class="hm-card relFocusCard"><h4>${escHtml(h.title)}</h4><p>${escHtml(h.text)}</p></article>`).join("")}</div>`
      : `<p class="relEmpty">Sem destaque com amostra suficiente. As tabelas abaixo mostram os denominadores para não transformar ruído em plano.</p>`}
    ${dimensionHtml("Sistema — ataque dela contra o nosso sistema", st.dimensions.sistemaAtaque,
      "Sistema defensivo registado no remate dela.")}
    ${dimensionHtml("Sistema defensivo dela", st.dimensions.sistemaDefesa,
      "Sistema registado nos nossos remates contra ela.")}
    ${dimensionHtml("Zona / tipo de remate dela", st.dimensions.zona,
      "Quota sobre todos os remates dela, incluindo zona sem registo no denominador.")}
    ${dimensionHtml("Atleta dela", st.dimensions.atleta,
      "Número e nome registados; CIPA nunca é mostrado.")}
    <h4>Jogadas dela (Playbook)</h4>${plays}
    ${dimensionHtml("Momento — parte", st.dimensions.parte, "Parte registada no remate.")}
    ${dimensionHtml("Momento — bloco de 5 minutos", st.dimensions.bloco, "Tempo de jogo registado; sem tempo fica fora do conhecido, dentro do denominador.")}
    ${dimensionHtml("Momento — situação numérica", st.dimensions.situacao, "Situação registada; nunca assumida Igualdade.")}
    <h4>Playlists de vídeo por jogada e tendência</h4>
    <p class="hint">Lances únicos; rejeitados fora. Confirmado e por rever separados. Sem YouTube ligado, fica o timestamp para abrir no Mac.</p>
    ${playlists}`;
}

export function opponentTendenciesText(games, team, options = {}) {
  const st = opponentTendencies(games, team, options);
  const t = st.totals;
  const lines = ["Tendências da adversária (dados obtidos):",
    t.jogos + " jogo(s), " + t.remates + " remates, " + t.golos +
    " golos, xG total " + f2(t.xg) + " (n=" + t.xgShots + "), amostra " +
    st.amostra + "."];
  st.highlights.forEach(h => lines.push("- " + h.title + ": " + h.text));
  if (!st.highlights.length)
    lines.push("- Sem destaque com amostra suficiente; ver denominadores no scouting visual.");
  st.playlists.slice(0, 8).forEach(p => lines.push(
    "- Playlist " + p.label + ": " + p.total + " lance(s), " +
    p.confirmados + " confirmado(s), " + clock(p.duracaoSegundos) + "."));
  return lines.join("\n");
}

export const HandballPlaybookTendencies = Object.freeze({
  TENDENCY_SAMPLE, opponentTendencies, tendencyPlaylists,
  opponentTendenciesHtml, opponentTendenciesText
});
