// @ts-check
// Definições · Base de dados: André cria/edita/apaga; Muse/FAP contribuem.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.183.0";
import { escHtml, mostrarMensagem, confirmarNaApp } from "./01-utils-xg.mjs?v=v8.183.0";
import { GENEROS } from "./00f-ecra-escalao.mjs?v=v8.183.0";
import { HandballDatabase as DB } from "./44-base-dados.mjs?v=v8.183.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.183.0";
const $ = id => document.getElementById(id);
const save = (...a) => callModule("save", ...a);
const download = (...a) => callModule("download", ...a);
const setTab = (...a) => callModule("setTab", ...a);
const renderSettingsTab = (...a) => callModule("renderSettingsTab", ...a);
const localBackupContent = (...a) => callModule("localBackupContent", ...a);
const idbOpen = (...a) => callModule("idbOpen", ...a);
const idbGet = (...a) => callModule("idbGet", ...a);
const idbTxDone = (...a) => callModule("idbTxDone", ...a);
let state = { type: "teams", id: "", q: "", creating: false, deleteMode: "block", undoAvailable: false };
let phaseDraft = null;
const UNDO_KEY = "hm_database_undo_v1";
const typeLabel = t => DB.DATABASE_TYPES[t] || t;
const rowsOf = t => DB.listDatabaseEntities(ctx.store, t);
const label = (t, r) => DB.databaseLabel(t, r);
const selected = () => state.id ? DB.getDatabaseEntity(ctx.store, state.type, state.id) : null;
const options = (type, value, empty) => `${empty ? `<option value="">${escHtml(empty)}</option>` : ""}` +
  rowsOf(type).map(r => `<option value="${escHtml(r.id)}"${String(r.id) === String(value || "") ? " selected" : ""}>${escHtml(label(type, r))}</option>`).join("");
const field = (name, text, value, attrs = "") =>
  `<label style="flex:1;min-width:150px">${text}<input id="db-${name}" value="${escHtml(value ?? "")}" ${attrs}></label>`;
const selectField = (name, text, inner) =>
  `<label style="flex:1;min-width:150px">${text}<select id="db-${name}">${inner}</select></label>`;
const generoOptions = value => GENEROS.map(g =>
  `<option value="${g.key}"${g.key === value ? " selected" : ""}>${g.label}</option>`).join("");

function formHtml(row) {
  const r = row || {};
  const t = state.type;
  let fields = "";
  if (t === "countries") fields = field("name", "Nome", r.name) + field("code", "Código", r.code, 'maxlength="3"');
  else if (t === "seasons") fields = field("season", "Época (AAAA-AA)", r.season) +
    selectField("countryId", "País", options("countries", r.countryId)) +
    field("label", "Rótulo", r.label);
  else if (t === "clubs") fields = field("name", "Nome do clube", r.name) +
    selectField("countryId", "País", options("countries", r.countryId));
  else if (t === "teams") {
    const roster = r.memberships || [];
    const athleteOptions = value => `<option value="">Remover ligação</option>` +
      rowsOf("athletes").map(a => `<option value="${escHtml(a.id)}"${String(a.id) === String(value || "") ? " selected" : ""}>${escHtml(label("athletes", a))}</option>`).join("");
    fields = selectField("clubId", "Clube", options("clubs", r.clubId, "Escolhe clube")) +
      field("escalaoBase", "Escalão base", r.escalaoBase || "", 'placeholder="Sénior, Sub18, Sub20…"') +
      selectField("genero", "Género", generoOptions(r.genero)) +
      field("variant", "Variante", r.variant || "", 'placeholder="A, B…"') +
      field("seasons", "Épocas", (r.seasons || []).join(", "), 'placeholder="2026-27, 2027-28"') +
      field("name", "Nome da equipa", r.name || "", 'placeholder="Vazio = clube + escalão"') +
      (row ? `<div style="flex:2;min-width:320px"><b>Plantel da equipa</b>
              ${roster.length ? roster.map((m, i) => `<div class="row" style="flex-wrap:wrap">
          <label style="flex:2;min-width:170px">Atleta<select id="db-roster-athlete-${i}">${athleteOptions(m.cipa)}</select></label>
          ${field("roster-season-" + i, "Época", m.season || "")}
          ${field("roster-numero-" + i, "Número", m.numero ?? "", 'inputmode="numeric"')}
          ${field("roster-posicao-" + i, "Posição nesta equipa", m.posicao || "")}
        </div>`).join("") : `<p class="hint">Plantel vazio nesta equipa.</p>`}
        <div class="row" style="flex-wrap:wrap">
          <label style="flex:2;min-width:170px">Adicionar atleta existente<select id="db-roster-add-athlete">${athleteOptions("")}</select></label>
          ${field("roster-add-season", "Época", (r.seasons || []).slice(-1)[0] || "")}
          ${field("roster-add-numero", "Número", "", 'inputmode="numeric"')}
          ${field("roster-add-posicao", "Posição nesta equipa", "")}
        </div>
        <div class="row" style="flex-wrap:wrap">
          ${field("roster-new-nome", "Criar atleta nova · nome", "")}
          ${field("roster-new-cipa", "CIPA (opcional, oculto)", "", 'inputmode="numeric"')}
          ${field("roster-new-ano", "Ano nascimento", "", 'maxlength="4" inputmode="numeric"')}
          ${field("roster-new-season", "Época", (r.seasons || []).slice(-1)[0] || "")}
          ${field("roster-new-numero", "Número", "", 'inputmode="numeric"')}
          ${field("roster-new-posicao", "Posição nesta equipa", "")}
        </div></div>`
        : `<p class="hint">Cria a equipa primeiro; depois edita-a para montar o plantel sem duplicar atletas.</p>`);
  }
  else if (t === "competitions") fields = field("name", "Nome da competição", r.name) +
    field("code", "Código", r.code || "") +
    selectField("countryId", "País", options("countries", r.countryId)) +
    field("season", "Época", r.season || "") +
    field("escalaoBase", "Escalão base", r.escalaoBase || "") +
    selectField("genero", "Género", generoOptions(r.genero)) +
    (row ? `<div style="flex:2;min-width:300px"><b>Participações</b>
      <p class="hint">${(r.participations || []).length} equipa(s) nesta competição · ${escHtml(HandballOrganization.stageFieldLabel(r.kind))}.</p>
      <ul>${(r.participations || []).map(part => `<li>${escHtml(part.teamEntityName || part.teamEntityId)} · ${escHtml(part.phaseLabel || HandballOrganization.stageUnknownLabel(r.kind))}</li>`).join("")}</ul>
      <div class="row" style="flex-wrap:wrap">
        <label style="flex:1;min-width:170px">Equipa participante<select id="db-participation-team">${options("teams", "", "Não acrescentar")}</select></label>
        <label style="flex:1;min-width:170px">${escHtml(HandballOrganization.stageFieldLabel(r.kind))}<select id="db-participation-phase">${rowsOf("phases").filter(ph => ph.competitionId === r.id).sort((a, b) => HandballOrganization.compareStageLabels(a.label, b.label)).map(ph => `<option value="${escHtml(ph.id)}">${escHtml(label("phases", ph))}</option>`).join("")}</select></label>
      </div></div>` : ``);
  else if (t === "phases") {
    const draft = phaseDraft || {};
    const compId = draft.competitionId || r.competitionId || "";
    const comp = rowsOf("competitions").find(c => c.id === compId);
    const kind = comp ? (comp.kind ||
      HandballOrganization.competitionKindFor(comp.name, comp.code)) : "";
    fields = selectField("competitionId", "Competição",
      options("competitions", compId, "Escolhe competição")) +
      (kind === "taca"
        ? selectField("eliminatoria", "Eliminatória",
            HandballOrganization.TACA_ELIMINATORIAS.map(x =>
              `<option value="${escHtml(x.label)}"${x.label === (draft.eliminatoria || r.eliminatoria || r.label) ? " selected" : ""}>${escHtml(x.label)}</option>`).join(""))
        : field("name", "Fase", draft.name ?? r.name ?? "", 'placeholder="Fase 1"') +
          field("zone", "Zona", draft.zone ?? r.zone ?? "", 'placeholder="Zona 2"') +
          field("label", "Rótulo Fase/Zona", draft.label ?? r.label ?? "",
            'placeholder="Fase 1 · Zona 2"'));
  }
  else if (t === "escaloes") fields = field("escalaoBase", "Escalão base", r.escalaoBase || "") +
    selectField("genero", "Género", generoOptions(r.genero));
  else if (t === "athletes") {
    const memberships = r.memberships || [];
    fields = field("nomeCurto", "Nome curto", r.nomeCurto || r.nome || "") +
      field("nome", "Nome completo", r.nome || "") +
      field("cipa", "CIPA (oculto no ecrã)", r.cipa || "", 'inputmode="numeric"') +
      field("anoNascimento", "Ano de nascimento", r.anoNascimento || "", 'maxlength="4" inputmode="numeric"') +
      selectField("genero", "Género", `<option value="">Por definir</option>` + generoOptions(r.genero)) +
      field("posicao", "Posição manual", r.posicao || "") +
      `<div style="flex:2;min-width:300px"><b>Ligações a equipas/épocas</b>
          ${memberships.map((m, i) => `<div class="row" style="flex-wrap:wrap">
        <label style="flex:2;min-width:170px">Equipa<select id="db-membership-team-${i}">${options("teams", m.teamEntityId, "Remover ligação")}</select></label>
        ${field("membership-season-" + i, "Época", m.season || "")}
        ${field("membership-numero-" + i, "Número", m.numero ?? "", 'inputmode="numeric"')}
        ${field("membership-posicao-" + i, "Posição", m.posicao || "")}
      </div>`).join("")}
      <div class="row" style="flex-wrap:wrap">
        <label style="flex:2;min-width:170px">Acrescentar equipa<select id="db-membership-team">${options("teams", "", "Não acrescentar")}</select></label>
        ${field("membership-season", "Época da ligação", "")}
        ${field("membership-numero", "Número", "", 'inputmode="numeric"')}
        ${field("membership-posicao", "Posição na equipa", "")}
      </div></div>`;
  }
  return `<form id="dbForm" class="hm-card" style="padding:14px;margin:12px 0">
    <h4>${row ? "Editar" : "Criar"} · ${escHtml(typeLabel(t))}</h4>
    <div class="row" style="align-items:end;flex-wrap:wrap">${fields}</div>
    <p class="row"><button type="submit" class="hm-btn hm-btn-primary" id="dbSave">${row ? "Guardar alterações" : "Criar"}</button>
    <button type="button" class="hm-btn" id="dbCancel">Cancelar</button></p>
    </form>`;
}
function impactHtml(row) {
  if (!row) return "";
  let impact;
  try { impact = DB.databaseImpact(ctx.store, state.type, row.id); }
  catch (e) { return `<p class="hint">${escHtml(e.message)}</p>`; }
  const parts = Object.entries(impact.counts).filter(([, n]) => n > 0)
    .map(([k, n]) => `${k}: ${n}`).join(" · ") || "sem dependências";
  const targets = rowsOf(state.type).filter(r => String(r.id) !== String(row.id));
  return `<section class="hm-card" style="padding:14px;margin:12px 0" aria-label="Apagar registo">
    <h4>Apagar ${escHtml(label(state.type, row))}</h4>
    <p class="hint"><b>Prévia de impacto:</b> ${escHtml(parts)}. Total ${impact.total}.</p>
    <div class="row" style="align-items:end;flex-wrap:wrap">
      <label style="flex:1;min-width:190px">Modo<select id="dbDeleteMode">
        <option value="block"${state.deleteMode === "block" ? " selected" : ""}>Bloquear se houver dependências</option>
        <option value="merge"${state.deleteMode === "merge" ? " selected" : ""}>Reatribuir/fundir noutro registo</option>
        <option value="cascade"${state.deleteMode === "cascade" ? " selected" : ""}>Cascata explícita (apaga dependências)</option>
      </select></label>
      <label style="flex:1;min-width:190px">Destino da fusão<select id="dbDeleteTarget">
        ${targets.map(r => `<option value="${escHtml(r.id)}">${escHtml(label(state.type, r))}</option>`).join("")}
      </select></label>
      <button type="button" class="hm-btn" id="dbDelete">Apagar</button>
    </div>
    <p class="hint">⚠ Fusão e cascata: dupla confirmação, backup/undo local.</p>
  </section>`;
}
export function baseDadosHtml() {
  const canManage = ["principal","postgame"].includes(ctx.driveConfig?.deviceRole);
  const all = rowsOf(state.type);
  const q = state.q.toLowerCase();
  const rows = all.filter(r => !q || label(state.type, r).toLowerCase().includes(q));
  const row = state.creating ? null : selected();
  const audit = [...(ctx.store.organizacao?.audit || [])].slice(-12).reverse();
  const undo = state.undoAvailable;
  return `<section id="baseDadosSection" aria-label="Base de dados">
    <h3>Base de dados</h3>
    <div class="row" role="tablist" aria-label="Entidades da base" style="flex-wrap:wrap">
      ${Object.entries(DB.DATABASE_TYPES).map(([k, v]) =>
        `<button type="button" class="hm-btn${state.type === k ? " hm-btn-primary" : ""}" data-db-type="${k}">${v}</button>`).join("")}
    </div>
    <div class="row" style="margin:10px 0;flex-wrap:wrap">
      <input id="dbSearch" value="${escHtml(state.q)}" placeholder="Procurar em ${escHtml(typeLabel(state.type))}" aria-label="Procurar na base" style="flex:2;min-width:180px">
      ${canManage?`<button type="button" class="hm-btn hm-btn-primary" id="dbCreate">Criar ${escHtml(typeLabel(state.type).toLowerCase())}</button>`:"<span class=\"hint\">Consulta no iPad · editar no Mac Principal</span>"}
      <button type="button" class="hm-btn" id="dbBackup">Descarregar backup</button>
      <button type="button" class="hm-btn" id="dbUndo" ${undo ? "" : "disabled"}>Desfazer última alteração</button>
    </div>
    <p class="hint">${all.length} registo(s) em ${escHtml(typeLabel(state.type))}.</p>
    <div class="row" style="align-items:start;flex-wrap:wrap">
      <div style="flex:1;min-width:240px;max-height:420px;overflow:auto">
        ${rows.length ? rows.map(r => `<p style="margin:4px 0"><button type="button" class="hm-btn${String(r.id) === String(state.id) ? " hm-btn-primary" : ""}" data-db-id="${escHtml(r.id)}" style="width:100%;text-align:left">${escHtml(label(state.type, r))}</button></p>`).join("")
          : `<p class="emptyState">Sem registos neste filtro.</p>`}
      </div>
      <div style="flex:2;min-width:280px">${canManage&&(state.creating || row) ? formHtml(row) : ""}
      ${canManage&&row ? impactHtml(row) : ""}</div>
    </div>
    <details class="detailBox"><summary>Auditoria da base (${audit.length} recentes)</summary>
      ${audit.length ? `<ul>${audit.map(a => `<li>${escHtml(String(a.at || "").slice(0, 16).replace("T", " "))} · ${escHtml(a.action)} · ${escHtml(typeLabel(a.type))} · ${escHtml(a.label)}${a.mode ? " · " + escHtml(a.mode) : ""}</li>`).join("")}</ul>` : `<p class="hint">Ainda sem alterações manuais registadas.</p>`}
    </details>
  </section>`;
}
function readForm(row) {
  const val = name => $("db-" + name)?.value?.trim() || "";
  const input = { id: row?.id || "" };
  ["name", "code", "season", "label", "countryId", "clubId", "escalaoBase",
    "genero", "variant", "seasons", "competitionId", "zone", "eliminatoria",
    "nomeCurto",
    "nome", "cipa", "anoNascimento", "posicao"].forEach(k => {
      if ($("db-" + k)) input[k] = val(k);
    });
  if (state.type === "competitions" && row) {
    input.participations = (row.participations || []).map(part =>
      ({ teamEntityId: part.teamEntityId, phaseId: part.phaseId }));
    const teamId = val("participation-team"), phaseId = val("participation-phase");
    if (teamId && phaseId && !input.participations.some(part =>
        part.teamEntityId === teamId && part.phaseId === phaseId))
      input.participations.push({ teamEntityId: teamId, phaseId });
  }
  if (state.type === "teams" && row) {
    const lines = [];
    for (let i = 0; $("db-roster-athlete-" + i); i++) {
      const athleteId = val("roster-athlete-" + i);
      if (athleteId) lines.push({ athleteId,
        season: val("roster-season-" + i),
        numero: val("roster-numero-" + i),
        posicao: val("roster-posicao-" + i) });
    }
    const addAthlete = val("roster-add-athlete");
    if (addAthlete) lines.push({ athleteId: addAthlete,
      season: val("roster-add-season"), numero: val("roster-add-numero"),
      posicao: val("roster-add-posicao") });
    const newName = val("roster-new-nome");
    if (newName) lines.push({ season: val("roster-new-season"),
      numero: val("roster-new-numero"), posicao: val("roster-new-posicao"),
      newAthlete: { nomeCurto: newName, cipa: val("roster-new-cipa"),
        anoNascimento: val("roster-new-ano") } });
    input.rosterRows = lines;
  }
  if (state.type === "athletes") {
    const lines = [];
    for (let i = 0; $("db-membership-team-" + i); i++) {
      const teamEntityId = val("membership-team-" + i);
      if (teamEntityId) lines.push({ teamEntityId,
        season: val("membership-season-" + i),
        numero: val("membership-numero-" + i),
        posicao: val("membership-posicao-" + i) });
    }
    const addTeam = val("membership-team");
    if (addTeam) lines.push({ teamEntityId: addTeam,
      season: val("membership-season"), numero: val("membership-numero"),
      posicao: val("membership-posicao") });
    input.memberships = lines;
  }
  return input;
}
async function persist(message, snapshot) {
  let undoOk = !snapshot;
  if (snapshot) {
    try {
      const db = await idbOpen();
      const tx = db.transaction("kv", "readwrite");
      tx.objectStore("kv").put(JSON.stringify(snapshot), UNDO_KEY);
      await idbTxDone(tx);
      undoOk = true;
    } catch (e) {
      try { localStorage.setItem(UNDO_KEY, JSON.stringify(snapshot)); undoOk = true; }
      catch (err) {}
    }
    state.undoAvailable = undoOk;
  }
  save({ touchGame: false });
  renderSettingsTab();
  if (message) mostrarMensagem(message + (snapshot && !undoOk
    ? " Aviso: undo local não coube neste aparelho; descarrega backup." : ""));
}
export function bindBaseDados() {
  const root = $("baseDadosSection"); if (!root) return;
  idbGet("kv", UNDO_KEY).then(raw => {
    const available = !!raw || !!localStorage.getItem(UNDO_KEY);
    if (available !== state.undoAvailable) {
      state.undoAvailable = available;
      const btn = $("dbUndo"); if (btn) btn.disabled = !available;
    }
  }).catch(() => {});
  root.querySelectorAll("[data-db-type]").forEach(b => b.onclick = () => {
    phaseDraft = null;
    state = { ...state, type: b.dataset.dbType, id: "", creating: false, q: "" };
    renderSettingsTab();
  });
  root.querySelectorAll("[data-db-id]").forEach(b => b.onclick = () => {
    phaseDraft = null;
    state = { ...state, id: b.dataset.dbId, creating: false };
    renderSettingsTab();
  });
  const phaseComp = $("db-competitionId");
  if (phaseComp && state.type === "phases") phaseComp.onchange = () => {
    phaseDraft = { competitionId: phaseComp.value,
      eliminatoria: $("db-eliminatoria")?.value || "",
      name: $("db-name")?.value || "", zone: $("db-zone")?.value || "",
      label: $("db-label")?.value || "" };
    renderSettingsTab();
  };
  const search = $("dbSearch");
  if (search) search.oninput = () => { state.q = search.value; renderSettingsTab();
    const next = $("dbSearch"); if (next) { next.focus(); /** @type {HTMLInputElement} */ (next).setSelectionRange(next.value.length, next.value.length); } };
  const create = $("dbCreate");
  if (create) create.onclick = () => { phaseDraft = null; state = { ...state, id: "", creating: true }; renderSettingsTab(); };
  const cancel = $("dbCancel");
  if (cancel) cancel.onclick = () => { phaseDraft = null; state = { ...state, creating: false }; renderSettingsTab(); };
  const form = $("dbForm");
  if (form) form.onsubmit = async ev => {
    ev.preventDefault();
    const row = state.creating ? null : selected();
    try {
      let result = /** @type {any} */ (null);
      ctx.mutateStore(ctx.domainActions.DATABASE_UPDATED, store => {
        result = DB.upsertDatabaseEntity(store, state.type, readForm(row));
      }, { snapshotKeys: ["organizacao", "atletas", "equipas", "games", "gestao"] });
      phaseDraft = null;
      state = { ...state, id: result.row.id, creating: false };
      await persist((result.created ? "Criado: " : "Guardado: ") + label(state.type, result.row),
        result.snapshot);
    } catch (e) { mostrarMensagem(e.message || String(e)); }
  };
  const mode = $("dbDeleteMode");
  if (mode) mode.onchange = () => { state.deleteMode = mode.value; };
  const del = $("dbDelete");
  if (del) del.onclick = async () => {
    const row = selected(); if (!row) return;
    const deleteMode = $("dbDeleteMode")?.value || "block";
    const targetId = $("dbDeleteTarget")?.value || "";
    let impact;
    try { impact = DB.databaseImpact(ctx.store, state.type, row.id); }
    catch (e) { mostrarMensagem(e.message); return; }
    const parts = Object.entries(impact.counts).filter(([, n]) => n > 0)
      .map(([k, n]) => `${k}: ${n}`).join(", ") || "sem dependências";
    if (deleteMode !== "block") {
      if (!await confirmarNaApp(`Apagar ${label(state.type, row)} em modo ${deleteMode}? Impacto: ${parts}.`, "Continuar")) return;
      if (!await confirmarNaApp("Segunda confirmação: gravar tombstone e propagar na sincronização? Backup/undo local fica guardado.", "Apagar")) return;
    } else if (!await confirmarNaApp(`Apagar ${label(state.type, row)}? Impacto: ${parts}.`, "Apagar")) return;
    try {
      let result = /** @type {any} */ (null);
      ctx.mutateStore(ctx.domainActions.DATABASE_UPDATED, store => {
        result = DB.deleteDatabaseEntity(store, state.type, row.id,
          { mode: deleteMode, targetId, confirmed: deleteMode === "cascade" });
      }, { snapshotKeys: ["organizacao", "atletas", "equipas", "games", "gestao"] });
      state = { ...state, id: "", creating: false };
      await persist("Apagado: " + label(state.type, row), result.snapshot);
    } catch (e) { mostrarMensagem(e.message || String(e)); }
  };
  const backup = $("dbBackup");
  if (backup) backup.onclick = () => {
    try {
      download(
        "handball_muse_base_dados_backup_" + new Date().toISOString().slice(0, 16).replace("T", "_").replace(":", "") + ".json",
        localBackupContent(), "application/json");
    } catch (e) { mostrarMensagem(e.message || String(e)); }
  };
  const undoBtn = $("dbUndo");
  if (undoBtn) undoBtn.onclick = async () => {
    let snapshot = null;
    try {
      const raw = await idbGet("kv", UNDO_KEY) || localStorage.getItem(UNDO_KEY);
      snapshot = JSON.parse(raw || "null");
    } catch (e) {}
    if (!snapshot) { mostrarMensagem("Sem undo guardado neste aparelho."); return; }
    if (!await confirmarNaApp("Desfazer a última alteração da base neste aparelho? Sincroniza depois para propagar.", "Desfazer")) return;
    try {
      ctx.mutateStore(ctx.domainActions.DATABASE_UPDATED, store => {
        DB.restoreDatabaseSnapshot(store, snapshot);
      }, { snapshotKeys: ["organizacao", "atletas", "equipas", "games", "gestao"] });
      try {
        const db = await idbOpen();
        const tx = db.transaction("kv", "readwrite");
        tx.objectStore("kv").delete(UNDO_KEY);
        await idbTxDone(tx);
      } catch (e) {}
      try { localStorage.removeItem(UNDO_KEY); } catch (e) {}
      state = { ...state, id: "", creating: false, undoAvailable: false };
      await persist("Última alteração da base desfeita.", null);
    } catch (e) { mostrarMensagem(e.message || String(e)); }
  };
}
export function openBaseDados(type, id) {
  if (DB.DATABASE_TYPES[type]) state.type = type;
  state.id = id || "";
  state.creating = false;
  if (typeof ctx.fecharPerfil === "function") ctx.fecharPerfil();
  setTab("definicoes");
  renderSettingsTab();
  const el = $("baseDadosSection");
  if (el) el.scrollIntoView({ block: "start" });
}
export const api = registerModule("45-base-dados-ui.mjs",
  { baseDadosHtml, bindBaseDados, openBaseDados }, "definicoes");
