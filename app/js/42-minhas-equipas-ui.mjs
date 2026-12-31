// As minhas equipas por epoca: seccao Gestao (lazy). Escolhe equipas ja
// criadas; nao cria nem duplica equipa/plantel. Sugestoes nunca sao
// assumidas: so entram com toque explicito do Andre.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.160.0";
import { escHtml, semAcentos, seasonOf, mostrarMensagem, confirmarNaApp }
  from "./01-utils-xg.mjs?v=v8.160.0";
import { GENEROS, generoLabel, normalizeEscalao } from "./00f-ecra-escalao.mjs?v=v8.160.0";
import { HandballGestao, GESTAO_ROLES } from "./39-gestao.mjs?v=v8.160.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.160.0";

let filter = { q: "", country: "", genero: "", escalaoBase: "" };
const todayIso = () => { const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10); };
export function gestaoSeason(store = ctx.store) {
  const saved = String(store?.gestao?.settings?.myTeamsSeason || "");
  return /^\d{4}-\d{2}$/.test(saved) ? saved : seasonOf(todayIso());
}
function seasonOptions(selected) {
  const rows = new Set([selected, seasonOf(todayIso())]);
  (ctx.store.organizacao?.seasons || []).forEach(x => x.season && rows.add(x.season));
  (ctx.store.organizacao?.teams || []).forEach(t =>
    (t.seasons || []).forEach(x => rows.add(x)));
  (ctx.store.gestao?.myTeams || []).forEach(r => r.season && rows.add(r.season));
  (ctx.store.games || []).forEach(g => g.season && rows.add(g.season));
  return [...rows].filter(Boolean).sort().reverse();
}
function catalogOptions(season) {
  const rows = [], seen = new Set();
  const add = (name, rowSeason, escalao, extra = {}) => { if (!name) return;
    escalao = normalizeEscalao(escalao, escalao);
    rowSeason = rowSeason || seasonOf(todayIso());
    const ent = HandballOrganization.teamEntityFor(name, escalao, extra);
    const key = [ent.teamEntityId, rowSeason, escalao].join("|");
    if (seen.has(key)) return; seen.add(key);
    rows.push({ name, season: rowSeason, escalao, ...ent }); };
  try { callModule("teamCatalog").forEach(t => add(t.name, t.season, t.escalao, t)); } catch {}
  (ctx.store.gestao?.events || []).forEach(e => add(e.teamName, e.season, e.escalao, e));
  return rows.filter(t => t.season === season);
}
function allTeams(season, teamOptionsAll) {
  const byId = new Map();
  const add = t => { if (!t?.teamEntityId) return;
    if (!byId.has(t.teamEntityId)) byId.set(t.teamEntityId, t); };
  (ctx.store.organizacao?.teams || []).forEach(t => {
    if (t.seasons?.length && !t.seasons.includes(season)) return;
    add({ name: t.clubName, season, escalao: t.escalao,
      escalaoBase: t.escalaoBase, genero: t.genero, clubId: t.clubId,
      clubName: t.clubName, teamEntityId: t.id, teamEntityName: t.name,
      countryId: t.countryId, countryName: t.countryName, variant: t.variant });
  });
  catalogOptions(season).forEach(add);
  (teamOptionsAll || []).filter(t => !t.season || t.season === season).forEach(add);
  return [...byId.values()].sort((a, b) =>
    String(a.countryName || "").localeCompare(String(b.countryName || ""), "pt") ||
    String(a.clubName).localeCompare(String(b.clubName), "pt") ||
    String(a.escalao).localeCompare(String(b.escalao), "pt"));
}
const roleLabel = key => GESTAO_ROLES.find(r => r.key === key)?.label || key;
export function myTeamsHtml(season, teamOptionsAll) {
  const selected = HandballGestao.myTeamsForSeason(ctx.store.gestao, season);
  const currentIds = new Set(HandballGestao
    .currentMyTeamsForSeason(ctx.store.gestao, season).map(r => r.teamEntityId));
  const active = HandballGestao.syncActiveTeamForSeason(ctx.store.gestao, season);
  const selectedIds = new Set(selected.map(r => r.teamEntityId));
  const outside = HandballGestao.gestaoOutsideSelection(ctx.store.gestao, season);
  const suggestions = HandballGestao.suggestedMyTeams(ctx.store, season);
  const q = semAcentos(filter.q).toLowerCase();
  const teams = allTeams(season, teamOptionsAll).filter(t =>
    !selectedIds.has(t.teamEntityId) &&
    (!filter.country || t.countryId === filter.country ||
      t.countryName === filter.country) &&
    (!filter.genero || t.genero === filter.genero) &&
    (!filter.escalaoBase || t.escalaoBase === filter.escalaoBase) &&
    (!q || semAcentos([t.teamEntityName, t.clubName, t.countryName,
      t.escalao].join(" ")).toLowerCase().includes(q)));
  const countries = [...new Map(allTeams(season, teamOptionsAll)
    .map(t => [t.countryId || t.countryName, t.countryName || "Portugal"])).entries()];
  const bases = [...new Set(allTeams(season, teamOptionsAll)
    .map(t => t.escalaoBase).filter(Boolean))].sort();
  return `<section aria-label="As minhas equipas">
  <div class="gestaoWeekHead"><h3>As minhas equipas</h3>
    <label>Época <select id="myTeamsSeason" aria-label="Época das minhas equipas">
      ${seasonOptions(season).map(x => `<option value="${escHtml(x)}"
        ${x === season ? "selected" : ""}>${escHtml(x)}</option>`).join("")}
    </select></label></div>
  <p class="hint">Configura aqui várias equipas treinadas. Gestão e Coach OS trabalham só com a <b>Equipa a trabalhar</b>, sincronizada automaticamente com esta lista: só equipas actuais (início até hoje, fim hoje ou depois; vazio = aberto) entram no selector, escolhes manualmente entre elas, e se a activa sair passa à principal/primeira restante. Abrir jogo, equipa, atleta ou calendário não muda a activa; Hoje usa as equipas configuradas em ${escHtml(season)}.
    Análise continua com todas as equipas, países, épocas, clubes, géneros,
    escalões e campeonatos. Calendário alterna As minhas equipas / Todas.
    Escolher aqui não cria nem duplica equipa.</p>
  ${outside.total ? `<p class="gestaoWarning" role="status">⚠ ${outside.total}
    registo(s) de gestão de ${escHtml(season)} estão fora desta selecção
    (eventos ${outside.events}). Ficam preservados e ocultos na Gestão;
    voltam a aparecer se a equipa for seleccionada outra vez.</p>` : ""}
  ${selected.length ? `<div class="teamCards">${selected.map(r => `
    <article class="hm-card dashCard" data-my-team="${escHtml(r.id)}">
      <h3>${escHtml(r.teamEntityName || r.teamName)}${r.primary ?
        ' <span class="teamIdentityBadges"><span>Principal</span></span>' : ""}${active?.teamEntityId === r.teamEntityId ?
        ' <span class="teamIdentityBadges"><span>A trabalhar</span></span>' : ""}${currentIds.has(r.teamEntityId) ?
        ' <span class="teamIdentityBadges"><span>Actual</span></span>' :
        ' <span class="teamIdentityBadges"><span>' + (r.startDate && r.startDate > todayIso() ? "Por começar " + escHtml(r.startDate) : "Terminada " + escHtml(r.endDate || "")) + '</span></span>'}</h3>
      <p class="teamClubLine">${escHtml(r.countryName || "Portugal")} ·
        ${escHtml(r.clubName || "")} · ${escHtml(r.escalaoBase || "")} ·
        ${escHtml(generoLabel(r.genero, r.escalao))} · ${escHtml(r.season)} ·
        ${escHtml(roleLabel(r.role))}${r.startDate ? " · desde " + escHtml(r.startDate) : ""}${r.endDate ? " · até " + escHtml(r.endDate) : ""}</p>
      <div class="filters">
        <label>Função<select data-my-role>${GESTAO_ROLES.map(x =>
          `<option value="${x.key}" ${x.key === r.role ? "selected" : ""}>${x.label}</option>`).join("")}</select></label>
        <label>Início<input type="date" data-my-start value="${escHtml(r.startDate || "")}"></label>
        <label>Fim<input type="date" data-my-end value="${escHtml(r.endDate || "")}"></label>
        <label><input type="checkbox" data-my-primary ${r.primary ? "checked" : ""}>
          Equipa principal da época</label>
      </div>
      <div class="row gestaoActions">
        ${currentIds.has(r.teamEntityId) ? `<button type="button" class="hm-btn" data-active-team="${escHtml(r.teamEntityId)}" aria-pressed="${active?.teamEntityId === r.teamEntityId}">Trabalhar com esta</button>` : ""}
        <button type="button" class="hm-btn hm-btn-primary" data-my-save="${escHtml(r.id)}">Guardar</button>
        <button type="button" class="hm-btn" data-my-remove="${escHtml(r.id)}">Remover da selecção</button>
      </div>
    </article>`).join("")}</div>`
    : `<p class="emptyState">Ainda não escolheste equipas para ${escHtml(season)}.
       Nada foi assumido por ti. Escolhe abaixo; até lá Gestão/Coach OS/Hoje
       mostram este aviso em vez de inventar sénior/Sub18.</p>`}
  ${suggestions.length ? `<h4>Sugestões — não assumidas</h4>
    <p class="hint">Só entram se tocares em Adicionar.</p>
    <div class="teamCards">${suggestions.map(({ team, reasons }) => `
      <article class="hm-card dashCard">
        <h3>${escHtml(team.name)}</h3>
        <p>${escHtml(team.countryName || "Portugal")} · ${escHtml(team.escalao)} ·
          ${escHtml(reasons.join("; "))}</p>
        <button type="button" class="hm-btn" data-my-add="${escHtml(team.id)}">
          Adicionar a ${escHtml(season)}</button>
      </article>`).join("")}</div>` : ""}
  <h4>Equipas já criadas</h4>
  <div class="filters">
    <label>Procurar<input id="myTeamsSearch" value="${escHtml(filter.q)}"
      placeholder="Clube, equipa, país"></label>
    <label>País<select id="myTeamsCountry"><option value="">Todos</option>
      ${countries.map(([id, name]) => `<option value="${escHtml(id)}"
        ${filter.country === id ? "selected" : ""}>${escHtml(name)}</option>`).join("")}</select></label>
    <label>Género<select id="myTeamsGenero"><option value="">Todos</option>
      ${GENEROS.map(g => `<option value="${g.key}"
        ${filter.genero === g.key ? "selected" : ""}>${g.label}</option>`).join("")}</select></label>
    <label>Escalão<select id="myTeamsEscalao"><option value="">Todos</option>
      ${bases.map(b => `<option value="${escHtml(b)}"
        ${filter.escalaoBase === b ? "selected" : ""}>${escHtml(b)}</option>`).join("")}</select></label>
  </div>
  ${teams.length ? `<div class="teamCards">${teams.map(t => `
    <article class="hm-card dashCard">
      <h3>${escHtml(t.teamEntityName)}</h3>
      <p class="teamClubLine">${escHtml(t.countryName || "Portugal")} ·
        ${escHtml(t.clubName)} · ${escHtml(t.escalaoBase || "")} ·
        ${escHtml(generoLabel(t.genero, t.escalao))}</p>
      <button type="button" class="hm-btn" data-my-add="${escHtml(t.teamEntityId)}">
        Adicionar a ${escHtml(season)}</button>
    </article>`).join("")}</div>`
    : '<p class="hint">Sem equipas criadas neste filtro/época.</p>'}
  </section>`;
}
function recordForTeam(team, season, patch = {}) {
  return { id: HandballGestao.myTeamRecordId(season, team.teamEntityId || team.id),
    kind: "equipa-treinada", title: team.teamEntityName || team.name,
    season, escalao: team.escalao, escalaoBase: team.escalaoBase,
    genero: team.genero, teamName: team.clubName || team.name,
    teamEntityId: team.teamEntityId || team.id,
    teamEntityName: team.teamEntityName || team.name,
    clubId: team.clubId, clubName: team.clubName,
    countryId: team.countryId || "pais:pt",
    countryName: team.countryName || "Portugal",
    role: patch.role || "principal", startDate: patch.startDate || "",
    endDate: patch.endDate || "", primary: !!patch.primary,
    status: "activo", date: patch.startDate || "" };
}
export function bindMyTeams(panel, opts) {
  const { season, setSeason, saveGestao, render, teamOptionsAll } = opts;
  const seasonEl = panel.querySelector("#myTeamsSeason");
  if (seasonEl) seasonEl.onchange = () => setSeason(seasonEl.value);
  const bindFilter = (id, key) => { const el = panel.querySelector(id);
    if (el) el.onchange = () => { filter[key] = el.value; render(); }; };
  bindFilter("#myTeamsCountry", "country");
  bindFilter("#myTeamsGenero", "genero");
  bindFilter("#myTeamsEscalao", "escalaoBase");
  const search = panel.querySelector("#myTeamsSearch");
  if (search) search.onchange = () => { filter.q = search.value; render(); };
  panel.querySelectorAll("[data-my-add]").forEach(btn => btn.onclick = () => {
    const team = allTeams(season, teamOptionsAll)
      .find(t => t.teamEntityId === btn.dataset.myAdd) ||
      (ctx.store.organizacao?.teams || []).find(t => t.id === btn.dataset.myAdd);
    if (!team) return;
    const normalized = team.teamEntityId ? team :
      { ...team, teamEntityId: team.id, teamEntityName: team.name };
    const first = !HandballGestao.myTeamsForSeason(ctx.store.gestao, season).length;
    saveGestao(HandballGestao.upsertGestaoRecord(ctx.store.gestao, "myTeams",
      recordForTeam(normalized, season, { primary: first })));
    HandballGestao.syncActiveTeamForSeason(ctx.store.gestao, season);
    mostrarMensagem("Equipa adicionada a As minhas equipas " + season + ".");
    render();
  });
  panel.querySelectorAll("[data-my-save]").forEach(btn => btn.onclick = () => {
    const card = btn.closest("[data-my-team]");
    const prev = (ctx.store.gestao?.myTeams || [])
      .find(r => r.id === btn.dataset.mySave);
    if (!card || !prev) return;
    const patch = { role: card.querySelector("[data-my-role]")?.value,
      startDate: card.querySelector("[data-my-start]")?.value || "",
      endDate: card.querySelector("[data-my-end]")?.value || "",
      primary: card.querySelector("[data-my-primary]")?.checked === true };
    if (patch.endDate && patch.startDate && patch.endDate < patch.startDate) {
      mostrarMensagem("Fim anterior ao início: nada foi guardado."); return; }
    let book = HandballGestao.normalizeGestao(ctx.store.gestao);
    if (patch.primary) book.myTeams.filter(r =>
      r.season === season && r.id !== prev.id && r.primary)
      .forEach(r => { book = HandballGestao.upsertGestaoRecord(book, "myTeams",
        { ...r, primary: false }); });
    book = HandballGestao.upsertGestaoRecord(book, "myTeams",
      { ...prev, ...patch, date: patch.startDate || prev.date || "" });
    saveGestao(book);
    HandballGestao.syncActiveTeamForSeason(ctx.store.gestao, season);
    mostrarMensagem("As minhas equipas guardado: " +
      (prev.teamEntityName || prev.teamName) + " · " + roleLabel(patch.role) + ".");
    render();
  });
  panel.querySelectorAll("[data-my-remove]").forEach(btn => btn.onclick = async () => {
    const prev = (ctx.store.gestao?.myTeams || [])
      .find(r => r.id === btn.dataset.myRemove);
    if (!prev) return;
    if (!await confirmarNaApp("Remover " + (prev.teamEntityName || prev.teamName) +
      " de As minhas equipas " + season + "? A equipa e os registos de gestão " +
      "ficam preservados; só sai da selecção.")) return;
    saveGestao(HandballGestao.removeGestaoRecord(ctx.store.gestao,
      "myTeams", prev.id));
    HandballGestao.syncActiveTeamForSeason(ctx.store.gestao, season);
    mostrarMensagem("Removida da selecção. Equipa e registos preservados.");
    render();
  });
}
export const api = registerModule("42-minhas-equipas-ui.mjs",
  { gestaoSeason, myTeamsHtml, bindMyTeams }, "gestao");
