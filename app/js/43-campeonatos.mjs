import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.183.0";
import { normalizeEscalao, escalaoBase, normalizeGenero, generoLabel } from "./00f-ecra-escalao.mjs?v=v8.183.0";
import { escHtml, fmtPt, semAcentos, officialCollectionSeason, compareRatingRows, compareGoalkeeperRows, zoneRateStyle, SAMPLE_RULES } from "./01-utils-xg.mjs?v=v8.183.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.183.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.183.0";
import { opponentTendencies } from "./34-playbook-tendencias.mjs?v=v8.183.0";
import { HandballAnalysisCards } from "./48-cartoes-analise.mjs?v=v8.183.0";
import { HostedVideoAdapter } from "./00e-adaptadores.mjs?v=v8.183.0";
const $ = id => document.getElementById(id);
const aggregateEvents = (...a) => callModule("aggregateEvents", ...a);
const scoreOf = (...a) => callModule("scoreOf", ...a);
const LEVELS = ["countryId", "season", "genero", "escalaoBase", "competitionId", "phaseId"];
const sel = { countryId: "", season: "", genero: "", escalaoBase: "",
  competitionId: "", phaseId: "", mapTeam: "", trendTeam: "" };
let view = "cards";
const cardFilter = { countryId: "", season: "", genero: "", escalaoBase: "",
  competitionId: "", phaseId: "" };
const pct = (a, b) => b ? Math.round(1000 * a / b) / 10 + "%" : "—";
const num = (v, d = 1) => v == null || !isFinite(v) ? "—" : fmtPt(v, d);
const keyOf = s => semAcentos(String(s || "")).toLowerCase().trim();
const teamKeyOf = s => keyOf(s)
  .replace(/\b(senior|sub\s?18|sub\s?16|sub\s?14|sub\s?12)\b/g, " ")
  .replace(/\b(feminino|masculino|misto)\b/g, " ")
  .replace(/[^a-z0-9]+/g, " ").trim();
const sameTeamName = (a, b) => !!teamKeyOf(a) && teamKeyOf(a) === teamKeyOf(b);
const table = (head, rows) => `<div class="tableWrap"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
const section = (title, sub, body, fap) => `<section class="relSection${fap ? " relSectionFap" : ""}"><div class="relSectionHead"><span>${fap ? "Dados FAP · oficial" : "Dados obtidos · app"}</span><h3>${title}</h3><p>${sub}</p></div>${body}</section>`;

function scopes() {
  HandballOrganization.applyOrganization(ctx.store);
  const org = ctx.store.organizacao || {};
  const map = new Map();
  const add = f => {
    if (!f.phaseId) return;
    const cur = map.get(f.phaseId) || {};
    for (const [k, v] of Object.entries(f)) if (v && !cur[k]) cur[k] = v;
    cur.genero = cur.genero || normalizeGenero("", cur.escalao);
    cur.escalaoBase = cur.escalaoBase || escalaoBase(cur.escalao || "");
    map.set(f.phaseId, cur);
  };
  const comps = new Map((org.competitions || []).map(c => [c.id, c]));
  (org.phases || []).forEach(ph => {
    const c = comps.get(ph.competitionId) || {};
    add({ countryId: ph.countryId || c.countryId, countryName: ph.countryName || c.countryName,
      season: ph.season || c.season, genero: ph.genero || c.genero,
      escalao: ph.escalao || c.escalao, escalaoBase: ph.escalaoBase || c.escalaoBase,
      competitionId: ph.competitionId, competitionName: c.name || "",
      competitionCode: c.code || "", kind: ph.kind || c.kind || "",
      stageKind: ph.stageKind || c.stageKind || "",
      eliminatoria: ph.eliminatoria || "",
      eliminatoriaOrder: ph.eliminatoriaOrder ?? null,
      phaseId: ph.id, phaseLabel: ph.label || "" });
  });
  const livePhaseIds = new Set((org.phases || []).map(ph => ph.id));
  (ctx.store.games || []).filter(g => !g.teste&&(!g.analiseVideo||g.analise?.propria)).forEach(g => {
    const p = HandballOrganization.parseCompetition(g.competition,
      { season: g.season, escalao: g.escalao, countryId: g.countryId,
        countryName: g.countryName, phaseName: g.phaseName, zone: g.zone,
        phaseLabel: g.phaseLabel, eliminatoria: g.eliminatoria,
        competitionCode: g.competitionCode,
        competitionName: g.competitionName,
        competitionEntityId: g.competitionEntityId,
        phaseEntityId: g.phaseEntityId });
    if (!livePhaseIds.has(p.phaseId)) return;
    add({ countryId: g.countryId || p.country.id, countryName: g.countryName || p.country.name,
      season: g.season || p.season, genero: normalizeGenero(g.genero, g.escalao),
      escalao: g.escalao, competitionId: p.competitionId,
      competitionName: g.competitionName || p.name, competitionCode: p.code,
      kind: p.kind, stageKind: p.stageKind, eliminatoria: p.eliminatoria,
      eliminatoriaOrder: p.eliminatoriaOrder,
      phaseId: p.phaseId, phaseLabel: p.phaseLabel });
  });
  Object.entries(ctx.store.fap?.escaloes || {}).forEach(([key, esc]) => {
    const escalao = normalizeEscalao(esc.label || esc.escalao, key);
    const season = officialCollectionSeason(ctx.store.fap, esc) || esc.epoca || "";
    const p = HandballOrganization.parseCompetition(esc.competicao || "",
      { season, escalao, countryId: esc.countryId, countryName: esc.countryName || esc.pais,
        phaseName: esc.faseNome, zone: esc.zona, phaseLabel: esc.phaseLabel,
        eliminatoria: esc.eliminatoria });
    if (!livePhaseIds.has(p.phaseId)) return;
    add({ countryId: p.country.id, countryName: p.country.name, season,
      genero: normalizeGenero(esc.genero, escalao), escalao,
      competitionId: p.competitionId, competitionName: p.name,
      competitionCode: p.code, kind: p.kind, stageKind: p.stageKind,
      eliminatoria: p.eliminatoria, eliminatoriaOrder: p.eliminatoriaOrder,
      phaseId: p.phaseId, phaseLabel: p.phaseLabel, fapKey: key });
  });
  const escOrder = ["Sénior", "Sub18", "Sub16", "Sub14", "Sub12"];
  return [...map.values()].sort((a, b) =>
    String(b.season).localeCompare(String(a.season)) ||
    String(a.countryName).localeCompare(String(b.countryName), "pt") ||
    String(a.genero).localeCompare(String(b.genero)) ||
    escOrder.indexOf(a.escalaoBase) - escOrder.indexOf(b.escalaoBase) ||
    String(a.competitionName).localeCompare(String(b.competitionName), "pt") ||
    HandballOrganization.compareStageLabels(a.phaseLabel, b.phaseLabel));
}
function normalizeSel(list, changed) {
  const upto = changed ? LEVELS.indexOf(changed) : LEVELS.length - 1;
  let pool = list.filter(s => LEVELS.slice(0, upto + 1)
    .every(k => !sel[k] || s[k] === sel[k]));
  if (!pool.length) pool = list;
  const first = pool[0];
  if (first) LEVELS.forEach((k, i) => { if (i > upto || !sel[k]) sel[k] = first[k] || ""; });
  return list.find(s => LEVELS.every(k => s[k] === sel[k])) || first || null;
}
const labelFor = (level, s) => level === "countryId" ? s.countryName
  : level === "genero" ? generoLabel(s.genero, s.escalao)
  : level === "competitionId" ? s.competitionName
  : level === "phaseId" ? (s.phaseLabel ||
      HandballOrganization.stageUnknownLabel(s.kind)) : s[level];

function gameScopeId(g) {
  const p = HandballOrganization.parseCompetition(g.competition,
    { season: g.season, escalao: g.escalao, countryId: g.countryId,
      countryName: g.countryName, phaseName: g.phaseName, zone: g.zone,
      phaseLabel: g.phaseLabel, eliminatoria: g.eliminatoria,
      competitionCode: g.competitionCode,
      competitionName: g.competitionName,
      competitionEntityId: g.competitionEntityId,
      phaseEntityId: g.phaseEntityId });
  return p.phaseId;
}

export function renderCampeonatosTab() {
  const panel = $("panel-campeonatos"); if (!panel) return;
  const list = scopes();
  if (!list.length) {
    panel.innerHTML = `<section class="hm-card hm-card-pad"><div class="screenHero">
      <span class="screenEyebrow">Campeonatos</span><h2>Sem competições neste aparelho</h2>
      <p>Sincroniza com a Drive em Definições, regista um jogo ou cria a competição na Base de dados.</p>
      <p class="row"><button type="button" class="hm-btn hm-btn-primary" data-action="base-dados" data-type="competitions">Gerir competições</button></p></div></section>`;
    return;
  }
  if (view === "cards") {
    const org0 = ctx.store.organizacao || {};
    const shown = list.filter(s => Object.entries(cardFilter)
      .every(([k, v]) => !v || s[k] === v ||
        (k === "phaseId" && v === "eliminatoria:" + s.phaseLabel)));
    const opts = (level, label) => `<label>${label} <select data-card-filter="${level}">
      <option value="">Todos</option>${[...new Map(list.map(s => [s[level], s])).values()]
        .map(s => `<option value="${escHtml(s[level])}"${s[level] === cardFilter[level] ? " selected" : ""}>${escHtml(labelFor(level, s))}</option>`).join("")}</select></label>`;
    const card = s => {
      const games0 = (ctx.store.games || []).filter(g => !g.teste&&(!g.analiseVideo||g.analise?.propria) && gameScopeId(g) === s.phaseId);
      const teams0 = new Set((org0.participations || [])
        .filter(r => r.phaseId === s.phaseId).map(r => r.teamEntityId));
      const fap0 = s.fapKey && ctx.store.fap?.escaloes?.[s.fapKey];
      const fapGames0 = fap0 ? new Set([...(fap0.calendario || []), ...(fap0.jogos || [])]
        .map(j => [j.data, j.casa, j.fora].join("|"))).size : 0;
      return `<article class="hm-card dashCard clubTeamCard" data-champ-card="${escHtml(s.phaseId)}"
        role="button" tabindex="0" aria-label="Abrir ${escHtml(s.competitionName)} ${escHtml(s.phaseLabel || "")}">
        <h3>${escHtml(s.competitionName || "Campeonato")}${s.phaseLabel ? " · " + escHtml(s.phaseLabel) : ""}</h3>
        <p class="teamClubLine">${escHtml(s.countryName)} · ${escHtml(s.season)} · ${escHtml(generoLabel(s.genero, s.escalao))} · ${escHtml(s.escalaoBase)}</p>
        <section class="teamSourceSection"><h4>Dados obtidos</h4>
        <p>${teams0.size} equipa(s) · ${games0.filter(g => g.finished).length}/${games0.length} jogo(s) registado(s) terminado(s)</p></section>
        <section class="teamSourceSection"><h4>Dados FAP</h4>
        <p>${fap0 ? `${(fap0.equipas || []).length} equipa(s) · ${(fap0.classificacao || []).length} na classificação · ${fapGames0} jogo(s) oficiais` : "Sem Dados FAP neste âmbito."}</p></section>
        <p class="hint">Classificação e acumuladas ›</p></article>`;
    };
    const compScope = list.find(s => s.competitionId === cardFilter.competitionId);
    const stageLabel = compScope
      ? HandballOrganization.stageFieldLabel(compScope.kind)
      : "Fase/Zona · Eliminatória";
    const stageAll = compScope && compScope.kind === "taca"
      ? "Todas as eliminatórias" : compScope
        ? "Todas as fases/zonas" : "Todas as fases/zonas e eliminatórias";
    const stageOptions = compScope && compScope.kind === "taca"
      ? HandballOrganization.TACA_ELIMINATORIAS.map(r => {
          const hit = list.find(s => s.competitionId === compScope.competitionId &&
            s.phaseLabel === r.label);
          return { id: hit ? hit.phaseId : "eliminatoria:" + r.label,
            label: r.label }; })
      : [...new Map(list.filter(s => !cardFilter.competitionId ||
          s.competitionId === cardFilter.competitionId)
          .map(s => [s.phaseId, s])).values()]
          .sort((a, b) => HandballOrganization.compareStageLabels(
            a.phaseLabel, b.phaseLabel))
          .map(s => ({ id: s.phaseId, label: labelFor("phaseId", s) }));
    const filterContext = [["countryId","País"],["season","Época"],["genero","Género"],["escalaoBase","Escalão"],["competitionId","Competição"]]
      .map(([k,label]) => label+": "+(cardFilter[k] ? labelFor(k, list.find(s => s[k] === cardFilter[k]) || {}) : "Todos")).join(" · ") +
      " · " + stageLabel + ": " + (cardFilter.phaseId
        ? (stageOptions.find(o => o.id === cardFilter.phaseId)?.label || "Todos")
        : "Todos");
    panel.innerHTML = `<section class="hm-card hm-card-pad"><div class="screenHero">
      <span class="screenEyebrow">Campeonatos</span><h2>Campeonatos e Taça</h2>
      <p class="printContext">Âmbito actual · ${escHtml(filterContext)} · ${shown.length} âmbito(s) de competição</p>
      <p class="row"><button type="button" class="hm-btn" data-action="base-dados" data-type="competitions">Gerir na Base de dados</button>
    <button type="button" class="hm-btn hm-btn-primary" data-action="print">Imprimir / guardar PDF</button></p></div>
      <div class="filters">${opts("countryId", "País")}${opts("season", "Época")}
      ${opts("genero", "Género")}${opts("escalaoBase", "Escalão")}
      ${opts("competitionId", "Competição")}
      <label>${escHtml(stageLabel)} <select data-card-filter="phaseId">
      <option value="">${escHtml(stageAll)}</option>${stageOptions.map(o =>
        `<option value="${escHtml(o.id)}"${o.id === cardFilter.phaseId ? " selected" : ""}>${escHtml(o.label)}</option>`).join("")}</select></label></div>
      ${shown.length ? `<div class="teamCards">${shown.map(card).join("")}</div>`
        : `<p class="emptyState">Sem competições neste filtro.</p>`}</section>`;
    panel.querySelectorAll("[data-card-filter]").forEach(el => el.onchange = () => {
      cardFilter[el.dataset.cardFilter] = el.value;
      if (el.dataset.cardFilter === "competitionId") cardFilter.phaseId = "";
      renderCampeonatosTab(); });
    panel.querySelectorAll("[data-champ-card]").forEach(el => {
      const open = () => { const s = list.find(x => x.phaseId === el.dataset.champCard);
        if (!s) return; LEVELS.forEach(k => sel[k] = s[k] || "");
        sel.mapTeam = ""; sel.trendTeam = ""; view = "detail"; renderCampeonatosTab(); };
      el.onclick = open;
      el.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } };
    });
    return;
  }
  const scope = normalizeSel(list);
  const games = (ctx.store.games || []).filter(g => !g.teste&&(!g.analiseVideo||g.analise?.propria) && gameScopeId(g) === scope.phaseId)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const finished = games.filter(g => g.finished);
  const testeCount = (ctx.store.games || []).filter(g => g.teste && gameScopeId(g) === scope.phaseId).length;
  const agg = aggregateEvents(finished,
    { season: scope.season, escalaoBase: scope.escalaoBase, genero: scope.genero });
  const org = ctx.store.organizacao || {};
  const fapEsc = scope.fapKey && ctx.store.fap?.escaloes?.[scope.fapKey];
  const fapOk = fapEsc && (officialCollectionSeason(ctx.store.fap, fapEsc) || fapEsc.epoca) === scope.season
    ? fapEsc : null;
  const teams = new Map();
  const ensureTeam = (name, id) => {
    const k = teamKeyOf(name); if (!k) return null;
    if (!teams.has(k)) teams.set(k, { name, id: id || "", agg: null, fap: null, clas: null });
    const e = teams.get(k);
    if (id && !e.id) e.id = id;
    if (String(name || "").length > String(e.name || "").length) e.name = name;
    return e;
  };
  (org.participations || []).filter(r => r.phaseId === scope.phaseId)
    .forEach(r => ensureTeam(r.teamEntityName, r.teamEntityId));
  Object.values(agg.teams).forEach(t => { const e = ensureTeam(t.name, t.teamEntityId); if (e) e.agg = t; });
  if (fapOk) {
    (fapOk.equipas || []).forEach(ft => {
      const ent = HandballOrganization.teamEntityFor(ft.nome, scope.escalao);
      const e = ensureTeam(ft.nome, ent.teamEntityId);
      if (e) e.fap = ft;
    });
    (fapOk.classificacao || []).forEach(c => {
      const e = ensureTeam(c.equipa || c.nome);
      if (e) e.clas = c;
    });
  }
  const teamRows = [...teams.values()].map(e => {
    const a = e.agg;
    return { ...e, jogos: a?.games || 0, v: a?.wins || 0, e: a?.draws || 0, d: a?.losses || 0,
      gm: a?.goals || 0, gs: a?.conceded || 0,
      pts: a ? 3 * a.wins + 2 * a.draws + a.losses : null };
  }).sort((x, y) => (y.pts ?? -1) - (x.pts ?? -1) || (y.gm - y.gs) - (x.gm - x.gs) ||
    y.gm - x.gm || x.name.localeCompare(y.name, "pt"));
  const players = Object.values(agg.players).filter(p => p.name);
  const gks = Object.values(agg.goalkeepers).filter(g => g.identified !== false);
  const events = finished.reduce((n, g) => n + (g.events || []).length, 0);
  const fapGames = fapOk ? [...new Map([...(fapOk.calendario || []), ...(fapOk.jogos || [])]
    .map(j => [[j.data, j.casa, j.fora].join("|"), j])).values()]
    .sort((a, b) => String(a.data).localeCompare(String(b.data))) : [];

  const obtainedStandings = teamRows.length ? `<div class="tableWrap"><table>
    <thead><tr><th>#</th><th>Equipa</th><th>J</th><th>V-E-D</th><th>GM</th><th>GS</th><th>Dif</th>${scope.kind === "taca" ? "" : "<th>Pts obtidos</th>"}</tr></thead>
    <tbody>${teamRows.map((t, i) => `<tr><td>${t.jogos ? i + 1 : "—"}</td><td><b>${escHtml(t.name)}</b>${t.jogos ? "" : " <small>sem jogos obtidos</small>"}</td>
      <td>${t.jogos}</td><td>${t.v}-${t.e}-${t.d}</td><td>${t.gm}</td><td>${t.gs}</td><td>${t.gm - t.gs}</td>
      ${scope.kind === "taca" ? "" : `<td>${t.pts ?? "—"}</td>`}</tr>`).join("")}</tbody></table></div>
    <p class="hint">${scope.kind === "taca" ? "Eliminatória sem pontos de campeonato: só os " + finished.length + " jogo(s) terminados registados na app nesta eliminatória." : "Pontos obtidos 3/2/1 só dos " + finished.length + " jogo(s) terminados registados na app nesta competição. Não é a classificação oficial."}</p>`
    : `<p class="emptyState">Sem equipas nesta competição.</p>`;
  const collective = `<div class="tableWrap"><table>
    <thead><tr><th>Equipa</th><th>J</th><th>GM/j</th><th>GS/j</th><th>Rem/j</th><th>Ef. remate</th>
    <th>xG/j (n)</th><th>xG sofr./j</th><th>Perdas/j</th><th>PACE simples/j</th><th>7m G/C</th><th>Excl.</th><th>GR ef. (def/enf)</th></tr></thead>
    <tbody>${teamRows.map(t => { const a = t.agg; if (!a) return `<tr><td><b>${escHtml(t.name)}</b></td><td>0</td><td colspan="11">sem jogos obtidos — sem leitura inventada</td></tr>`;
      const enf = a.saves + a.conceded;
      return `<tr><td><b>${escHtml(t.name)}</b></td><td>${a.games}</td><td>${num(a.perGame.goals)}</td>
      <td>${num(a.perGame.conceded)}</td><td>${num(a.perGame.shots)}</td>
      <td>${a.goals}/${a.shots} · ${pct(a.goals, a.shots)}</td>
      <td>${num(a.perGame.xg, 2)} (n=${a.xgShots})</td><td>${num(a.perGame.xgAgainst, 2)} (n=${a.xgShotsAgainst})</td>
      <td>${num(a.perGame.perdasSemRemate)}</td><td>${num(a.perGame.paceSimples)}</td>
      <td>${a.seteWon}/${a.seteConceded}</td><td>${a.excl}</td>
      <td>${pct(a.saves, enf)} (${a.saves}/${enf})</td></tr>`; }).join("")}</tbody></table></div>
`;

  const ratingPool = players.filter(p => p.minutes >= SAMPLE_RULES.rankingMinutes);
  const rankCard = (title, rows, note) => `<article class="hm-card relFocusCard"><h4>${title}</h4>
    ${rows.length ? `<ol>${rows.map(r => `<li>${r}</li>`).join("")}</ol>` : ""}<p class="hint">${note}</p></article>`;
  const pLine = p => `<b>${escHtml(p.numero != null ? p.numero + " " : "")}${escHtml(p.name)}</b> · ${escHtml(p.team)}`;
  const rankings = `<div class="relFocusGrid">
    ${rankCard("Rating (sério)", ratingPool.length >= SAMPLE_RULES.rankingPoolMin
      ? [...ratingPool].sort(compareRatingRows).slice(0, 5).map(p =>
        `${pLine(p)} — ${num(p.rating, 1)} · ${Math.round(p.minutes)} min · confiança ${p.confidencePct}%`)
      : [], `Ranking sério exige ≥${SAMPLE_RULES.rankingMinutes} min e ≥${SAMPLE_RULES.rankingPoolMin} atletas elegíveis; elegíveis agora: ${ratingPool.length}. Sem minutos não há rating inventado.`)}
    ${rankCard("Marcadoras (bruto)", [...players].sort((a, b) => b.goals - a.goals || a.shots - b.shots)
      .slice(0, 5).map(p => `${pLine(p)} — ${p.goals}/${p.shots} remates · ${p.gamesCount} jogo(s) · xG total ${num(p.xg, 2)} (n=${p.xgShots})`),
      "")}
    ${rankCard("Finalização (≥20 remates)", players.filter(p => p.shots >= SAMPLE_RULES.finishingShots)
      .sort((a, b) => (b.efficacy || 0) - (a.efficacy || 0)).slice(0, 5)
      .map(p => `${pLine(p)} — ${p.goals}/${p.shots} · ${pct(p.goals, p.shots)} · xG/remate ${num(p.xgPerShot, 2)}`),
      `Só atletas com ≥${SAMPLE_RULES.finishingShots} remates nesta competição.`)}
    ${rankCard("Guarda-redes", [...gks].sort(compareGoalkeeperRows).slice(0, 5)
      .map(g => `<b>${escHtml(g.numero != null ? g.numero + " " : "")}${escHtml(g.name)}</b> · ${escHtml(g.team)} — ${g.saves}/${g.faced} defesas · ${pct(g.saves, g.faced)} · ${Math.round(g.minutes)} min`),
      `Ranking sério de GR exige ≥${SAMPLE_RULES.goalkeeperFaced} remates enquadrados, minutos registados e ≥5 GR elegíveis; elegíveis agora: ${gks.filter(g => g.faced >= SAMPLE_RULES.goalkeeperFaced && g.minutes > 0).length}.`)}
    </div>`;
  const athletes = players.length ? `<div class="tableWrap"><table>
    <thead><tr><th>Atleta</th><th>Equipa</th><th>J</th><th>Min</th><th>Golos/Rem</th><th>Ef.</th>
    <th>xG total (n)</th><th>Perdas</th><th>Rating</th><th>Confiança</th></tr></thead><tbody>
    ${[...players].sort(compareRatingRows).slice(0, 30).map(p => `<tr><td>${pLine(p)}</td>
      <td>${escHtml(p.team)}</td><td>${p.gamesCount}</td><td>${p.minutes ? Math.round(p.minutes) : "sem registo"}</td>
      <td>${p.goals}/${p.shots}</td><td>${pct(p.goals, p.shots)}</td>
      <td>${num(p.xg, 2)} (n=${p.xgShots})</td><td>${p.perdas}</td>
      <td>${p.minutes ? num(p.rating, 1) : "6,5 neutro"}</td><td>${p.confidencePct}%</td></tr>`).join("")}
    </tbody></table></div><p class="hint">${players.length} atleta(s); tabela mostra 30.</p>`
    : `<p class="emptyState">Sem atletas com eventos obtidos nesta competição.</p>`;

  const mapTeams = teamRows.filter(t => t.agg);
  if (sel.mapTeam && !mapTeams.some(t => t.name === sel.mapTeam)) sel.mapTeam = "";
  const zoneSum = side => {
    const out = {};
    mapTeams.filter(t => !sel.mapTeam || t.name === sel.mapTeam).forEach(t => {
      Object.entries(t.agg[side].zones || {}).forEach(([z, r]) => {
        const o = out[z] = out[z] || { shots: 0, goals: 0, saves: 0, xg: 0, xgShots: 0 };
        o.shots += r.shots; o.goals += r.goals; o.saves += r.saves; o.xg += r.xg; o.xgShots += r.xgN;
      });
    });
    return out;
  };
  const mapCells = (zones, gr) => Object.fromEntries(Object.entries(zones).map(([z, r]) => {
    const made = gr ? r.saves : r.goals, den = gr ? r.goals + r.saves : r.shots;
    const st = zoneRateStyle(made, den, { priorRate: gr ? 0.35 : 0.5 });
    return [z, { value: made + "/" + den, bg: st.bg,
      title: `${z}: ${made}/${den} · ${pct(made, den)} · ${st.sample} · cor encolhida pela amostra · xG ${num(r.xg, 2)} (n=${r.xgShots})` }];
  }));
  const atkZones = zoneSum("attack"), defZones = zoneSum("defence");
  const unknownShots = (atkZones["Tipo/zona não registado"]?.shots || 0);
  const maps = mapTeams.length ? `<label>Equipa do mapa <select id="champMapTeam">
      <option value="">Todas as equipas da competição</option>
      ${mapTeams.map(t => `<option${t.name === sel.mapTeam ? " selected" : ""}>${escHtml(t.name)}</option>`).join("")}</select></label>
    <div class="relFocusGrid"><article class="hm-card relFocusCard"><h4>Ataque — golos/remates por zona</h4>
      ${HandballCourt.shotZoneMapSvg(mapCells(atkZones, false),{interactive:true})}</article>
    <article class="hm-card relFocusCard"><h4>Defesa/GR — defesas/remates enquadrados por zona</h4>
      ${HandballCourt.shotZoneMapSvg(mapCells(defZones, true),{interactive:true})}</article></div>
    <div id="champGoalConsult"></div>
    ${unknownShots ? `<p class="hint">${unknownShots} remate(s) sem tipo/zona fora do mapa.</p>` : ""}`
    : `<p class="emptyState">Sem jogos obtidos para mapa nesta competição.</p>`;

  if (!sel.trendTeam || !mapTeams.some(t => t.name === sel.trendTeam))
    sel.trendTeam = mapTeams[0]?.name || "";
  let trends = `<p class="emptyState">Sem jogos obtidos para tendências nesta competição.</p>`;
  if (sel.trendTeam) {
    const trendAlias = finished.flatMap(g => [g.teamName, g.oppName])
      .find(n => sameTeamName(n, sel.trendTeam)) || sel.trendTeam;
    const st = opponentTendencies(finished, trendAlias);
    const dim = (title, rows) => rows?.length ? `<h4>${title}</h4><div class="calendarList">
      ${rows.slice(0, 6).map(r => `<div class="calendarRow"><div class="calendarMatch">
        <b>${escHtml(r.label)}</b><small>quota ${pct(r.remates, rows.reduce((n, x) => n + x.remates, 0))} (${r.remates} remates) · ${r.golos}/${r.remates} golos · xG total ${num(r.xg, 2)} (n=${r.xgShots}) · perdas ${r.perdas} · 7m ganhos ${r.seteGanhos} · ${r.jogos} jogo(s) · amostra ${escHtml(r.amostra)}</small></div></div>`).join("")}</div>` : "";
    trends = `<label>Equipa das tendências <select id="champTrendTeam">
        ${mapTeams.map(t => `<option${t.name === sel.trendTeam ? " selected" : ""}>${escHtml(t.name)}</option>`).join("")}</select></label>
      <p class="hint"><b>${escHtml(sel.trendTeam)}</b>: ${st.totals.jogos} jogo(s) obtidos · ${st.totals.remates} remates (${st.totals.golos} golos, xG total ${num(st.totals.xg, 2)} n=${st.totals.xgShots}) · ${st.totals.perdas} perdas · amostra ${escHtml(st.amostra)}.</p>
      ${st.highlights.length ? `<div class="relFocusGrid">${st.highlights.map(h =>
        `<article class="hm-card relFocusCard"><h4>${escHtml(h.title)}</h4><p>${escHtml(h.text)}</p></article>`).join("")}</div>` : ""}
      ${dim("Zona / tipo de remate", st.dimensions.zona)}
      ${dim("Situação numérica", st.dimensions.situacao)}
      ${dim("Sistema defensivo enfrentado", st.dimensions.sistemaAtaque)}
      ${dim("Atleta", st.dimensions.atleta)}`;
  }

  const kickTeam = sel.trendTeam || mapTeams[0]?.name || "";
  const kickAggA = mapTeams.find(t => t.name === kickTeam)?.agg || {};
  const kickAggB = {};
  mapTeams.filter(t => t.name !== kickTeam).forEach(t => {
    ["goals","shots","xg","xgShots","perdas","roubos","seteWon","blocosFeitos",
     "roubosFeitos","excl","paceSimples"].forEach(k =>
      kickAggB[k] = (kickAggB[k] || 0) + (t.agg[k] || 0));
  });
  const kickMeta = (ctx.store.posjogo && ctx.store.posjogo.games) || {};
  const kickClips = {};
  finished.forEach(g => kickClips[g.id] =
    Object.values((kickMeta[g.id] || {}).clips || {}));
  const kickCards = kickTeam && finished.length
    ? HandballAnalysisCards.analysisCardsHtml({
        id: "campeonato", labelA: kickTeam,
        labelB: scope.kind === "taca" ? "Resto da eliminatória (soma)" : "Resto da competição (soma)", games: finished,
        aggA: kickAggA, aggB: kickAggB, clipsByGame: kickClips,
        sideOf: (g, e) => {
          const aHome = sameTeamName(g.teamName, kickTeam);
          const aAway = sameTeamName(g.oppName, kickTeam);
          if (!aHome && !aAway) return null;
          if (e.equipa === "MinhaEquipa") return aHome ? 0 : 1;
          if (e.equipa === "Adversário") return aAway ? 0 : 1;
          return null;
        },
        urlFor: (g, sec) => sec != null && kickMeta[g.id]?.videoUrl
          ? HostedVideoAdapter.timestampUrl(kickMeta[g.id].videoUrl, sec) : ""
      })
    : `<p class="emptyState">Sem jogos obtidos terminados para cartões nesta competição.</p>`;

  const obtainedGames = games.length ? `<div class="calendarList">${games.map(g => {
    const [a, b] = scoreOf(g);
    return `<article class="calendarRow"><div class="calendarWhen"><b>${escHtml(g.date || "")}</b>
      <span>${escHtml(g.jornada || "")}</span></div>
      <div class="calendarMatch"><b>${escHtml(g.teamName)} x ${escHtml(g.oppName)}</b>
      <small>${g.finished ? "terminado" : "por terminar"} · ${(g.events || []).length} eventos obtidos</small></div>
      <span class="row"><strong class="calendarScore">${a}–${b}</strong>
      ${g.finished ? `<button class="hm-btn" data-action="abrir-jogo" data-id="${escHtml(g.id)}">Abrir</button>` : ""}</span></article>`;
  }).join("")}</div>` : `<p class="emptyState">Sem jogos obtidos nesta competição.</p>`;

  const fapRow = j => `<article class="calendarRow"><div class="calendarWhen"><b>${escHtml(j.data || "")}</b><span>${escHtml(j.hora || "")} ${escHtml(j.jornada || "")}</span></div><div class="calendarMatch"><b>${escHtml(j.casa || "?")} x ${escHtml(j.fora || "?")}</b><small>${escHtml(j.recinto || "")}</small></div><strong class="calendarScore">${j.golosCasa != null && j.golosFora != null ? escHtml(j.golosCasa) + "–" + escHtml(j.golosFora) : "por jogar"}</strong></article>`;
  const fapSection = fapOk ? `<div class="tableWrap"><table>
      <thead><tr><th>#</th><th>Equipa</th><th>J</th><th>V</th><th>E</th><th>D</th><th>GM</th><th>GS</th><th>Dif</th><th>Pts</th></tr></thead>
      <tbody>${[...(fapOk.classificacao || [])].sort((a, b) => (a.posicao || 99) - (b.posicao || 99))
        .map(c => `<tr><td>${escHtml(c.posicao ?? "—")}</td><td><b>${escHtml(c.equipa || c.nome || "")}</b></td>
        <td>${escHtml(c.jogos ?? "—")}</td><td>${escHtml(c.vitorias ?? "—")}</td><td>${escHtml(c.empates ?? "—")}</td>
        <td>${escHtml(c.derrotas ?? "—")}</td><td>${escHtml(c.golosMarcados ?? "—")}</td>
        <td>${escHtml(c.golosSofridos ?? "—")}</td>
        <td>${c.golosMarcados != null && c.golosSofridos != null ? c.golosMarcados - c.golosSofridos : "—"}</td>
        <td>${escHtml(c.pontos ?? "—")}</td></tr>`).join("")}</tbody></table></div>
      <p class="hint">${(fapOk.equipas || []).length} equipa(s) · ${(fapOk.equipas || []).reduce((n, t) => n + (t.plantel || []).length, 0)} atleta(s) · ${fapGames.length} jogo(s) no calendário oficial.</p>
      <h4>Jogos e calendário FAP</h4>
      ${(() => { const played = fapGames.filter(j => j.golosCasa != null && j.golosFora != null);
        const next = fapGames.filter(j => j.golosCasa == null || j.golosFora == null).slice(0, 10);
        const line = j => `<div class="calendarRow"><div class="calendarWhen"><b>${escHtml(j.data || "")}</b><span>${escHtml(j.hora || "")} ${escHtml(j.jornada || "")}</span></div><div class="calendarMatch"><b>${escHtml(j.casa || "?")} x ${escHtml(j.fora || "?")}</b><small>${escHtml(j.recinto || "")}</small></div><strong class="calendarScore">${j.golosCasa != null && j.golosFora != null ? escHtml(j.golosCasa) + "–" + escHtml(j.golosFora) : "por jogar"}</strong></div>`;
        return `<div class="printOnly fapCalendarSummary"><p class="hint">Resumo FAP para PDF: ${played.length} jogo(s) com resultado · ${fapGames.length - played.length} por jogar · últimos 5 resultados e próximos 10 jogos. Calendário completo continua no ecrã.</p><h4>Últimos resultados FAP</h4><div class="calendarList">${played.slice(-5).map(line).join("") || "<p class=\"hint\">Sem resultados FAP.</p>"}</div><h4>Próximos jogos FAP</h4><div class="calendarList">${next.map(line).join("") || "<p class=\"hint\">Sem próximos jogos FAP.</p>"}</div></div>`; })()}
      ${fapGames.length ? `<div class="calendarList fapCalendarFull">${fapGames.map(fapRow).join("")}</div>`
        : `<p class="emptyState">Sem calendário FAP recolhido para esta competição.</p>`}`
    : `<p class="emptyState">Sem Dados FAP recolhidos neste âmbito.</p>`;

  panel.innerHTML = `<section class="hm-card hm-card-pad">
    <div class="screenHero"><span class="screenEyebrow">Campeonatos · análise individual</span>
    <h2>${escHtml(scope.competitionName || "Campeonato")}${scope.phaseLabel ? " · " + escHtml(scope.phaseLabel) : ""}</h2>
    <p>${escHtml(scope.countryName)} → ${escHtml(scope.season)} → ${escHtml(generoLabel(scope.genero, scope.escalao))} → ${escHtml(scope.escalaoBase)} → ${escHtml(scope.competitionName)} → ${escHtml(HandballOrganization.stageFieldLabel(scope.kind))}: ${escHtml(scope.phaseLabel || HandballOrganization.stageUnknownLabel(scope.kind))}.</p>
    <p class="printContext">Âmbito actual · mapas: ${escHtml(sel.mapTeam || "todas as equipas")} · tendências/cartões: ${escHtml(sel.trendTeam || "equipa por definir")}</p>
    <div class="heroStats">
      <div class="heroStat"><b>${finished.length}</b><span>jogos obtidos terminados (${events} eventos)</span></div>
      <div class="heroStat"><b>${teamRows.length}</b><span>equipas no âmbito</span></div>
      <div class="heroStat"><b>${fapOk ? (fapOk.classificacao || []).length : 0}</b><span>equipas na classificação FAP</span></div>
    </div>
    <p class="row"><button type="button" class="hm-btn" id="champBack">← Campeonatos</button>
    <button type="button" class="hm-btn" data-action="base-dados" data-type="competitions">Gerir na Base de dados</button>
    <button type="button" class="hm-btn hm-btn-primary" data-action="print">Imprimir / guardar PDF</button></p></div>
    ${testeCount ? `<p class="hint">${testeCount} jogo(s) TESTE neste âmbito ficam fora de todas as estatísticas.</p>` : ""}
    <section class="relSection"><div class="relSectionHead"><span>Dados obtidos · app</span>
      <h3>${scope.kind === "taca" ? "Quadro obtido da eliminatória" : "Classificação obtida"}</h3></div>${obtainedStandings}</section>
    <section class="relSection"><div class="relSectionHead"><span>Dados obtidos · app</span>
      <h3>Acumuladas colectivas em confronto</h3></div>${collective}</section>
    <section class="relSection"><div class="relSectionHead"><span>Dados obtidos · app</span>
      <h3>Cartões de análise</h3></div>${kickCards}</section>
    <section class="relSection"><div class="relSectionHead"><span>Dados obtidos · app</span>
      <h3>Atletas e rankings com amostra</h3></div>
      ${rankings}${athletes}</section>
    <section class="relSection"><div class="relSectionHead"><span>Dados obtidos · app</span>
      <h3>Mapas</h3></div>${maps}</section>
    <section class="relSection"><div class="relSectionHead"><span>Dados obtidos · app</span>
      <h3>Tendências</h3></div>${trends}</section>
    <section class="relSection"><div class="relSectionHead"><span>Dados obtidos · app</span>
      <h3>Jogos obtidos</h3></div>${obtainedGames}</section>
    <section class="relSection relSectionFap"><div class="relSectionHead"><span>Dados FAP · oficial</span>
      <h3>Classificação e calendário oficiais</h3></div>
      ${fapSection}</section>
  </section>`;
  const back = $("champBack");
  if (back) back.onclick = () => { view = "cards"; renderCampeonatosTab(); };
  const mt = $("champMapTeam"); if (mt) mt.onchange = () => { sel.mapTeam = mt.value; renderCampeonatosTab(); };
  HandballCourt.mountGoalConsult($("champGoalConsult"),"campeonato",
    finished.flatMap(g=>(g.events||[]).map(e=>({...e,
      _equipaLabel:e.equipa==="MinhaEquipa"?g.teamName:g.oppName})))
      .filter(e=>!sel.mapTeam||sameTeamName(e._equipaLabel,sel.mapTeam)),
    {title:"Destino na baliza — "+(sel.mapTeam||"todas as equipas da competição")},panel);
  const tt = $("champTrendTeam"); if (tt) tt.onchange = () => { sel.trendTeam = tt.value; renderCampeonatosTab(); };
  HandballAnalysisCards.bindAnalysisCards(panel, renderCampeonatosTab);
}
export const api = registerModule("43-campeonatos.mjs", { renderCampeonatosTab }, "campeonatos");
