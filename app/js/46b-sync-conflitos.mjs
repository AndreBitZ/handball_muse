// @ts-check
// Aplicacao de decisoes e modal de conflitos da sincronizacao inteligente.
import { HandballPlaybook } from "./32-playbook.mjs?v=v8.144.0";
import { HandballRecovery } from "./36-recuperacao.mjs?v=v8.144.0";
import { HandballCoachCoverage } from "./37-coach-os-cobertura.mjs?v=v8.144.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.144.0";
import { HandballGestao } from "./39-gestao.mjs?v=v8.144.0";
import { syncableStore, extractRecords, mergedObject, valueText } from "./46-sync-inteligente.mjs?v=v8.144.0";
const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
const text = (v, max = 160) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
function ensureObj(parent, key, fallback) {
  if (!isObj(parent[key])) parent[key] = fallback || {};
  return parent[key];
}
function setArrayRecord(list, id, value, idOf = r => r?.id) {
  const ix = list.findIndex(r => String(idOf(r)) === String(id));
  if (value === null) { if (ix >= 0) list.splice(ix, 1); return; }
  if (ix >= 0) list[ix] = clone(value); else list.push(clone(value));
}
function stampAfter(...values) {
  const times = values.map(v => Date.parse(v || "")).filter(Number.isFinite);
  const at = Math.max(Date.now(), ...(times.length ? times.map(t => t + 1) : [0]));
  return new Date(at).toISOString();
}
function applyRecord(store, rec, chosen, other) {
  const d = rec.descriptor || {}, value = chosen?.value ?? null;
  const deletedAt = chosen?.deletedAt || stampAfter(other?.value?.updatedAt,
    other?.value?.editadoEm, chosen?.deletedAt);
  const bump = obj => {
    if (!isObj(obj)) return obj;
    const at = stampAfter(obj.updatedAt, obj.editadoEm, other?.deletedAt,
      other?.value?.updatedAt, other?.value?.editadoEm);
    if ("editadoEm" in obj || rec.domain === "evento") obj.editadoEm = at;
    if ("updatedAt" in obj || ["jogo", "atleta", "treino", "jogada",
      "recuperacao", "gestao-evento"].includes(rec.domain) ||
      rec.domain.startsWith("gestao-") || rec.domain.startsWith("organizacao-"))
      obj.updatedAt = at;
    if (isObj(obj.fieldUpdatedAt)) {
      Object.keys(obj.fieldUpdatedAt).forEach(k => {
        if (obj.fieldUpdatedAt[k] && obj.fieldUpdatedAt[k] < at)
          obj.fieldUpdatedAt[k] = at;
      });
    }
    return obj;
  };
  const val = value === null ? null : bump(clone(value));
  switch (rec.domain) {
    case "jogo": {
      store.deletedGames = store.deletedGames || {};
      if (val === null) {
        store.games = (store.games || []).filter(g => g.id !== rec.id);
        store.deletedGames[rec.id] = deletedAt;
        if (store.posjogo) {
          store.posjogo.deletedGames = store.posjogo.deletedGames || {};
          store.posjogo.deletedGames[rec.id] = deletedAt;
          delete store.posjogo.games?.[rec.id];
        }
      } else {
        delete store.deletedGames[rec.id];
        if (store.posjogo?.deletedGames) delete store.posjogo.deletedGames[rec.id];
        const prev = (store.games || []).find(g => g.id === rec.id) || {};
        setArrayRecord(store.games, rec.id, { ...prev, ...val,
          events: prev.events || [], lineupStints: prev.lineupStints || [],
          deletedEventIds: prev.deletedEventIds || [] });
      }
      return;
    }
    case "evento": {
      const game = (store.games || []).find(g => g.id === d.gameId);
      if (!game) return;
      game.events = game.events || []; game.deletedEventIds = game.deletedEventIds || [];
      if (val === null) {
        game.events = game.events.filter(e => e.id !== d.eventId);
        if (!game.deletedEventIds.includes(d.eventId)) game.deletedEventIds.push(d.eventId);
      } else {
        game.deletedEventIds = game.deletedEventIds.filter(id => id !== d.eventId);
        setArrayRecord(game.events, d.eventId, val);
      }
      return;
    }
    case "stint": {
      const game = (store.games || []).find(g => g.id === d.gameId);
      if (!game) return;
      game.lineupStints = game.lineupStints || [];
      const idOf = s => s.id || [s.equipa, s.inicio,
        [...(s.jogadoras || [])].sort().join(",")].join("|");
      setArrayRecord(game.lineupStints, d.stintId, val, idOf);
      return;
    }
    case "atleta": {
      store.atletas = store.atletas || {}; store.deletedAtletas = store.deletedAtletas || {};
      if (val === null) {
        delete store.atletas[rec.id]; store.deletedAtletas[rec.id] = deletedAt;
      } else {
        delete store.deletedAtletas[rec.id];
        store.atletas[rec.id] = { ...(store.atletas[rec.id] || {}), ...val,
          inscricoes: store.atletas[rec.id]?.inscricoes || val.inscricoes || [],
          inscricoesRemovidas: store.atletas[rec.id]?.inscricoesRemovidas || [],
          perfilNotas: store.atletas[rec.id]?.perfilNotas || val.perfilNotas,
          objectivos: store.atletas[rec.id]?.objectivos ?? val.objectivos };
      }
      return;
    }
    case "inscricao": {
      const a = store.atletas?.[d.cipa]; if (!a) return;
      a.inscricoes = a.inscricoes || []; a.inscricoesRemovidas = a.inscricoesRemovidas || [];
      const linkKey = i => [i.epoca || "", i.teamEntityId ||
        ((i.escalao || "") + "|" + (i.equipa || ""))].join("|");
      if (val === null) {
        const removed = d.removed || (a.inscricoes.find(i => linkKey(i) === d.linkKey) || {});
        a.inscricoes = a.inscricoes.filter(i => linkKey(i) !== d.linkKey);
        if (!a.inscricoesRemovidas.some(i => linkKey(i) === d.linkKey))
          a.inscricoesRemovidas.push({ ...clone(removed), removidaEm: deletedAt });
      } else {
        a.inscricoesRemovidas = a.inscricoesRemovidas.filter(i => linkKey(i) !== d.linkKey);
        setArrayRecord(a.inscricoes, d.linkKey,
          { ...val, atualizadaEm: stampAfter(val.atualizadaEm, deletedAt) }, linkKey);
      }
      return;
    }
    case "atleta-nota": {
      const a = store.atletas?.[d.cipa]; if (!a) return;
      a.perfilNotas = a.perfilNotas || {};
      if (val === null) delete a.perfilNotas[d.noteKey];
      else a.perfilNotas[d.noteKey] = val;
      return;
    }
    case "atleta-objectivos": {
      const a = store.atletas?.[d.cipa]; if (!a) return;
      if (val === null) delete a.objectivos; else a.objectivos = val;
      return;
    }
    case "treino": {
      store.deletedTreinos = store.deletedTreinos || {};
      if (val === null) {
        store.treinos = (store.treinos || []).filter(t => t.id !== rec.id);
        store.deletedTreinos[rec.id] = deletedAt;
      } else {
        delete store.deletedTreinos[rec.id];
        const prev = (store.treinos || []).find(t => t.id === rec.id) || {};
        setArrayRecord(store.treinos, rec.id,
          { ...prev, ...val, presencas: prev.presencas || [] });
      }
      return;
    }
    case "presenca": {
      const t = (store.treinos || []).find(x => x.id === d.trainingId);
      if (!t) return;
      t.presencas = t.presencas || [];
      const idOf = p => p.cipa ? "cipa:" + p.cipa :
        "num:" + (p.numero ?? "") + ":" + text(p.nome, 80).toLowerCase();
      setArrayRecord(t.presencas, d.presenceId, val, idOf);
      return;
    }
    case "posjogo": {
      store.posjogo = store.posjogo || { games: {}, deletedGames: {}, marginPatterns: {} };
      store.posjogo.games = store.posjogo.games || {};
      store.posjogo.deletedGames = store.posjogo.deletedGames || {};
      if (val === null) {
        delete store.posjogo.games[d.gameId];
        store.posjogo.deletedGames[d.gameId] = deletedAt;
      } else {
        delete store.posjogo.deletedGames[d.gameId];
        const prev = store.posjogo.games[d.gameId] || {};
        store.posjogo.games[d.gameId] = { ...prev, ...val,
          clips: prev.clips || {}, deletedClips: prev.deletedClips || {},
          selections: prev.selections || [], deletedSelections: prev.deletedSelections || {},
          exports: prev.exports || [], calibrationPoints: prev.calibrationPoints || [],
          deletedCalibrationPoints: prev.deletedCalibrationPoints || {},
          localAnalysis: prev.localAnalysis, nvidiaPoc: prev.nvidiaPoc,
          trackingPoc: prev.trackingPoc };
      }
      return;
    }
    case "corte": case "seleccao": case "exportacao": case "calibracao":
    case "posjogo-analise-local": case "posjogo-nvidia": case "posjogo-tracking": {
      const meta = store.posjogo?.games?.[d.gameId]; if (!meta) return;
      if (rec.domain === "corte") {
        meta.clips = meta.clips || {}; meta.deletedClips = meta.deletedClips || {};
        if (val === null) { delete meta.clips[d.clipId]; meta.deletedClips[d.clipId] = deletedAt; }
        else { delete meta.deletedClips[d.clipId]; meta.clips[d.clipId] = val; }
      } else if (rec.domain === "seleccao") {
        meta.selections = meta.selections || []; meta.deletedSelections = meta.deletedSelections || {};
        if (val === null) {
          meta.selections = meta.selections.filter(s => s.id !== d.selectionId);
          meta.deletedSelections[d.selectionId] = deletedAt;
        } else {
          delete meta.deletedSelections[d.selectionId];
          setArrayRecord(meta.selections, d.selectionId, val);
        }
      } else if (rec.domain === "exportacao") {
        meta.exports = meta.exports || [];
        setArrayRecord(meta.exports, d.exportId, val);
      } else if (rec.domain === "calibracao") {
        meta.calibrationPoints = meta.calibrationPoints || [];
        meta.deletedCalibrationPoints = meta.deletedCalibrationPoints || {};
        if (val === null) {
          meta.calibrationPoints = meta.calibrationPoints.filter(p => p.id !== d.pointId);
          meta.deletedCalibrationPoints[d.pointId] = deletedAt;
        } else {
          delete meta.deletedCalibrationPoints[d.pointId];
          setArrayRecord(meta.calibrationPoints, d.pointId, val);
        }
      } else {
        const field = d.kind === "analise-local" ? "localAnalysis" :
          d.kind === "nvidia" ? "nvidiaPoc" : "trackingPoc";
        if (val === null) delete meta[field]; else meta[field] = val;
      }
      return;
    }
    case "padrao-margem": {
      store.posjogo = store.posjogo || { games: {}, deletedGames: {}, marginPatterns: {} };
      store.posjogo.marginPatterns = store.posjogo.marginPatterns || { byCategory: {} };
      store.posjogo.marginPatterns.byCategory = store.posjogo.marginPatterns.byCategory || {};
      if (val === null) delete store.posjogo.marginPatterns.byCategory[d.category];
      else store.posjogo.marginPatterns.byCategory[d.category] = val;
      return;
    }
    case "jogada": {
      store.playbook = HandballPlaybook.normalizePlaybook(store.playbook);
      if (val === null) {
        store.playbook.plays = store.playbook.plays.filter(p => p.id !== rec.id);
        store.playbook.deletedPlays[rec.id] = deletedAt;
      } else {
        delete store.playbook.deletedPlays[rec.id];
        setArrayRecord(store.playbook.plays, rec.id, val);
      }
      return;
    }
    case "recuperacao": {
      store.recuperacao = HandballRecovery.normalizeRecovery(store.recuperacao);
      if (val === null) {
        store.recuperacao.records = store.recuperacao.records.filter(r => r.id !== rec.id);
        store.recuperacao.deletedRecords[rec.id] = deletedAt;
      } else {
        delete store.recuperacao.deletedRecords[rec.id];
        setArrayRecord(store.recuperacao.records, rec.id, val);
      }
      return;
    }
    case "coachos-global": {
      store.coachOs = HandballCoachCoverage.normalizeCoachOsPrefs(store.coachOs);
      if (val) { store.coachOs.accent = val.accent; store.coachOs.sections = val.sections;
        store.coachOs.updatedAt = stampAfter(val.updatedAt, other?.value?.updatedAt); }
      return;
    }
    case "coachos": {
      store.coachOs = HandballCoachCoverage.normalizeCoachOsPrefs(store.coachOs);
      const prev = store.coachOs.escaloes[d.escalaoKey] || {};
      if (val === null) delete store.coachOs.escaloes[d.escalaoKey];
      else store.coachOs.escaloes[d.escalaoKey] =
        { ...prev, ...val, habitChecks: prev.habitChecks || {} };
      return;
    }
    case "coachos-habito": {
      store.coachOs = HandballCoachCoverage.normalizeCoachOsPrefs(store.coachOs);
      const row = store.coachOs.escaloes[d.escalaoKey]; if (!row) return;
      row.habitChecks = row.habitChecks || {};
      if (val === null) {
        if (row.habitChecks[d.date]) delete row.habitChecks[d.date][d.habit];
      } else {
        row.habitChecks[d.date] = row.habitChecks[d.date] || {};
        row.habitChecks[d.date][d.habit] = val;
      }
      return;
    }
    case "gestao-evento": {
      store.gestao = HandballGestao.normalizeGestao(store.gestao);
      if (val === null) {
        store.gestao.events = store.gestao.events.filter(e => e.id !== rec.id);
        store.gestao.deletedEvents[rec.id] = deletedAt;
      } else {
        delete store.gestao.deletedEvents[rec.id];
        const prev = store.gestao.events.find(e => e.id === rec.id) || {};
        setArrayRecord(store.gestao.events, rec.id,
          { ...prev, ...val, participants: prev.participants || [],
            exceptions: prev.exceptions || {} });
      }
      return;
    }
    case "gestao-participante": {
      const e = store.gestao?.events?.find(x => x.id === d.eventId); if (!e) return;
      e.participants = e.participants || [];
      setArrayRecord(e.participants, d.participantId, val,
        p => HandballGestao.gestaoAthleteKey(p));
      return;
    }
    case "gestao-excepcao": {
      const e = store.gestao?.events?.find(x => x.id === d.eventId); if (!e) return;
      e.exceptions = e.exceptions || {};
      if (val === null) delete e.exceptions[d.date]; else e.exceptions[d.date] = val;
      return;
    }
    case "gestao-conflito": {
      store.gestao = HandballGestao.normalizeGestao(store.gestao);
      setArrayRecord(store.gestao.conflicts, rec.id, val);
      return;
    }
    case "gestao-setting": {
      store.gestao = HandballGestao.normalizeGestao(store.gestao);
      store.gestao.settings = store.gestao.settings || {};
      if (val === null) delete store.gestao.settings[d.settingKey];
      else store.gestao.settings[d.settingKey] = val;
      return;
    }
    case "minha-equipa":
      store.minhaEquipa = val?.value || ""; return;
    case "preferencia":
      store[d.prefKey] = clone(val?.value);
      store.prefsUpdatedAt = stampAfter(val?.prefsUpdatedAt,
        other?.value?.prefsUpdatedAt);
      return;
    default: {
      if (rec.domain.startsWith("gestao-")) {
        const collection = d.collection || rec.domain.slice(7);
        store.gestao = HandballGestao.normalizeGestao(store.gestao);
        store.gestao[collection] = store.gestao[collection] || [];
        store.gestao.deletedRecords = store.gestao.deletedRecords || {};
        if (val === null) {
          store.gestao[collection] = store.gestao[collection].filter(r => r.id !== rec.id);
          store.gestao.deletedRecords[collection + ":" + rec.id] = deletedAt;
        } else {
          delete store.gestao.deletedRecords[collection + ":" + rec.id];
          setArrayRecord(store.gestao[collection], rec.id, val);
        }
        return;
      }
      if (rec.domain.startsWith("organizacao-")) {
        const type = d.type || rec.domain.slice(12);
        store.organizacao = store.organizacao || {};
        store.organizacao.manual = store.organizacao.manual ||
          HandballOrganization.emptyManualOrganization();
        store.organizacao.deleted = store.organizacao.deleted || {};
        if (type === "audit") {
          store.organizacao.audit = store.organizacao.audit || [];
          setArrayRecord(store.organizacao.audit, rec.id, val);
          return;
        }
        store.organizacao.manual[type] = store.organizacao.manual[type] || [];
        store.organizacao.deleted[type] = store.organizacao.deleted[type] || {};
        if (val === null) {
          store.organizacao.manual[type] =
            store.organizacao.manual[type].filter(r => r.id !== rec.id);
          store.organizacao.deleted[type][rec.id] = d.tombstone ||
            { id: rec.id, type, label: rec.label, keys: ["id:" + rec.id],
              mergedInto: "", deletedAt, actor: "Andre" };
          store.organizacao.deleted[type][rec.id].deletedAt = deletedAt;
        } else {
          delete store.organizacao.deleted[type][rec.id];
          setArrayRecord(store.organizacao.manual[type], rec.id, val);
        }
      }
    }
  }
}
export function applyRecordDecisions(input) {
  const o = input || {}, localStore = syncableStore(o.localStore),
    remoteStore = syncableStore(o.remoteStore);
  const localMap = extractRecords(localStore), remoteMap = extractRecords(remoteStore);
  const archive = [];
  const applyBoth = (key, chosen, other) => {
    const ref = chosen || other || localMap.get(key) || remoteMap.get(key);
    if (!ref) return;
    applyRecord(localStore, ref, chosen, other);
    applyRecord(remoteStore, ref, chosen, other);
  };
  (o.decisions || []).forEach(decision => {
    const other = decision.side === "local" ? remoteMap.get(decision.key) :
      decision.side === "remote" ? localMap.get(decision.key) : null;
    applyBoth(decision.key, decision.chosen, other);
  });
  (o.conflicts || []).forEach(conflict => {
    const choice = (o.choices || {})[conflict.id];
    if (!choice) throw new Error("Conflito por resolver: " + conflict.label);
    const side = typeof choice === "string" ? choice : choice.side;
    if (conflict.groupKeys?.length > 1 || conflict.synthetic) {
      conflict.groupKeys.forEach(key => {
        const chosen = side === "local" ? localMap.get(key) : remoteMap.get(key);
        const other = side === "local" ? remoteMap.get(key) : localMap.get(key);
        // No grupo, ausencia do lado escolhido tambem e escolha: apagar.
        applyBoth(key, chosen || { ...(other || conflict.local || conflict.remote),
          value: null, deletedAt: stampAfter(other?.value?.updatedAt) }, other);
      });
    } else if (choice && typeof choice === "object" && choice.fields) {
      const merged = mergedObject(conflict.base?.value, conflict.local?.value,
        conflict.remote?.value);
      const value = merged?.value || { ...(conflict.base?.value || {}) };
      Object.entries(choice.fields).forEach(([field, fieldSide]) => {
        const source = fieldSide === "local" ? conflict.local?.value : conflict.remote?.value;
        if (source && source[field] !== undefined) value[field] = clone(source[field]);
        else delete value[field];
      });
      applyBoth(conflict.key, { ...(conflict.local || conflict.remote),
        value, deletedAt: null }, side === "local" ? conflict.remote : conflict.local);
    } else {
      const chosen = side === "local" ? conflict.local : conflict.remote;
      const other = side === "local" ? conflict.remote : conflict.local;
      applyBoth(conflict.key, chosen || { ...other, value: null,
        deletedAt: stampAfter(other?.value?.updatedAt) }, other);
    }
    archive.push({ id: conflict.id, key: conflict.key, label: conflict.label,
      scope: conflict.scope || "", reason: conflict.reason,
      chosenSide: side, at: new Date().toISOString(),
      base: clone(conflict.base?.value ?? null),
      local: clone(conflict.local?.value ?? null),
      remote: clone(conflict.remote?.value ?? null),
      localDeletedAt: conflict.local?.deletedAt || null,
      remoteDeletedAt: conflict.remote?.deletedAt || null });
  });
  return { localStore, remoteStore, archive };
}

export function resolveConflictsUi(conflicts, opts) {
  if (typeof document === "undefined") return Promise.resolve(null);
  const list = conflicts || [];
  if (!list.length) return Promise.resolve({});
  return new Promise(resolve => {
    const overlay = document.createElement("div");
    overlay.className = "hm-dialog-overlay"; overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Resolver conflitos de sincronizacao");
    const card = document.createElement("div");
    card.className = "hm-card hm-dialog-card";
    card.style.width = "min(860px,100%)"; card.style.maxHeight = "92vh";
    card.style.overflow = "auto"; card.style.textAlign = "left";
    const title = document.createElement("h2");
    title.textContent = "Conflito de sincronizacao — escolhe sem perder registos";
    const intro = document.createElement("p");
    intro.textContent = "Os dois aparelhos alteraram o mesmo registo desde a base comum. " +
      "A hora do relogio nao decide. Escolhe este aparelho ou a Drive em cada conflito; " +
      "a versao nao escolhida fica arquivada neste aparelho e no backup.";
    card.append(title, intro);
    const choices = {};
    const applyBtn = document.createElement("button");
    applyBtn.type = "button"; applyBtn.className = "hm-btn hm-btn-primary";
    applyBtn.textContent = "Aplicar escolhas e sincronizar"; applyBtn.disabled = true;
    const refresh = () => {
      applyBtn.disabled = !list.every(c => {
        const choice = choices[c.id];
        if (!choice) return false;
        if (choice.fields) return (c.conflictingFields || [])
          .every(f => choice.fields[f]);
        return true;
      });
    };
    list.forEach(conflict => {
      const section = document.createElement("section");
      section.style.borderTop = "1px solid var(--hm-border,#94a3b8)";
      section.style.padding = "14px 0";
      const h = document.createElement("h3"); h.textContent = conflict.label;
      const meta = document.createElement("p");
      meta.textContent = [conflict.scope, conflict.reason].filter(Boolean).join(" · ");
      section.append(h, meta);
      const fields = (conflict.fields || []).filter(f => f.field !== "cipa");
      if (fields.length) {
        const table = document.createElement("div");
        fields.slice(0, 12).forEach(f => {
          const row = document.createElement("div");
          row.textContent = f.field + " — base: " + valueText(f.base) +
            " · este aparelho: " + valueText(f.local) +
            " · Drive: " + valueText(f.remote);
          table.appendChild(row);
        });
        section.appendChild(table);
      } else {
        const row = document.createElement("div");
        row.textContent = "Este aparelho: " +
          (conflict.local?.value === null || !conflict.local ? "apagado" : valueText(conflict.local.value)) +
          " · Drive: " +
          (conflict.remote?.value === null || !conflict.remote ? "apagado" : valueText(conflict.remote.value));
        section.appendChild(row);
      }
      const useFields = conflict.conflictingFields?.length &&
        conflict.local?.value && conflict.remote?.value && !conflict.groupKeys?.length;
      if (useFields) {
        choices[conflict.id] = { side: "fundido", fields: {} };
        conflict.conflictingFields.forEach(field => {
          const row = document.createElement("div");
          const label = document.createElement("strong");
          label.textContent = field + ": "; row.appendChild(label);
          ["local", "remote"].forEach(side => {
            const lab = document.createElement("label");
            const radio = document.createElement("input");
            radio.type = "radio"; radio.name = conflict.id + "-" + field;
            radio.value = side; radio.dataset.conflictId = conflict.id;
            radio.dataset.field = field; radio.dataset.side = side;
            radio.addEventListener("change", () => {
              choices[conflict.id].fields[field] = side; refresh();
            });
            lab.append(radio, document.createTextNode(
              side === "local" ? " este aparelho " : " Drive "));
            row.appendChild(lab);
          });
          section.appendChild(row);
        });
      } else {
        const row = document.createElement("div"); row.className = "row hm-dialog-actions";
        [["local", "Manter este aparelho"], ["remote", "Usar Drive"]].forEach(([side, label]) => {
          const btn = document.createElement("button");
          btn.type = "button"; btn.className = "hm-btn";
          btn.textContent = label; btn.dataset.conflictId = conflict.id;
          btn.dataset.side = side;
          btn.addEventListener("click", () => {
            choices[conflict.id] = side;
            row.querySelectorAll("button").forEach(b => {
              b.classList.toggle("hm-btn-primary", b === btn);
              b.setAttribute("aria-pressed", b === btn ? "true" : "false");
            });
            refresh();
          });
          row.appendChild(btn);
        });
        section.appendChild(row);
      }
      card.appendChild(section);
    });
    const actions = document.createElement("div"); actions.className = "row hm-dialog-actions";
    const cancel = document.createElement("button");
    cancel.type = "button"; cancel.className = "hm-btn"; cancel.textContent = "Cancelar";
    const previousFocus = document.activeElement;
    const done = value => {
      document.removeEventListener("keydown", onKey); overlay.remove();
      if (previousFocus?.focus) previousFocus.focus(); resolve(value);
    };
    const onKey = e => { if (e.key === "Escape") done(null); };
    cancel.addEventListener("click", () => done(null));
    applyBtn.addEventListener("click", () => done(choices));
    overlay.addEventListener("click", e => { if (e.target === overlay) done(null); });
    document.addEventListener("keydown", onKey);
    actions.append(cancel, applyBtn); card.appendChild(actions);
    overlay.appendChild(card); document.body.appendChild(overlay);
    cancel.focus();
  });
}
export const HandballSmartSyncConflicts = Object.freeze({
  applyRecordDecisions, resolveConflictsUi
});
