// @ts-check
// Coach OS etapa 2: recuperacao manual declarada por atleta.
// Sono, dor, disponibilidade e prontidao sao registo do treinador/atleta,
// nunca score calculado nem diagnostico. Senior e Sub18 sempre separados
// pelo campo escalao; modulo puro, sem DOM/storage/rede e sem dados embutidos.
import { semAcentos } from "./01a-nucleo-estatistico.mjs?v=v8.144.0";
import { normalizeEscalao } from "./00f-ecra-escalao.mjs?v=v8.144.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.144.0";

export const RECOVERY_VERSION = 1;
export const RECOVERY_AVAILABILITY = Object.freeze([
  { key: "disponivel", label: "Disponível" },
  { key: "limitada", label: "Limitada" },
  { key: "indisponivel", label: "Indisponível" }
]);
export const RECOVERY_READINESS = Object.freeze([
  { key: "pronta", label: "Pronta" },
  { key: "cautela", label: "Cautela" },
  { key: "nao-pronta", label: "Não pronta" }
]);
export const RECOVERY_LIMITS = Object.freeze({ sleepHours: 7, sleepQuality: 2, pain: 5 });

const isObj = x => !!x && typeof x === "object" && !Array.isArray(x);
const clone = x => x == null ? x : JSON.parse(JSON.stringify(x));
const text = (v, max = 120) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const stamp = v => /^\d{4}-\d{2}-\d{2}T/.test(String(v || "")) ? String(v) : "";
const dateOnly = v => {
  const s = text(v, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return "";
  const d = new Date(s + "T12:00:00");
  return Number.isNaN(d.getTime()) ? "" : s;
};
const numOrNull = (v, min, max, integer = false) => {
  if (v === "" || v == null) return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return integer ? Math.round(n) : Math.round(n * 10) / 10;
};
const keyText = v => semAcentos(text(v)).toLowerCase();

export function emptyRecovery() {
  return { version: RECOVERY_VERSION, records: [], deletedRecords: {} };
}

export function normalizeRecoveryRecord(input) {
  if (!isObj(input)) return null;
  const availability = RECOVERY_AVAILABILITY.some(x => x.key === input.availability)
    ? input.availability : "";
  const readiness = RECOVERY_READINESS.some(x => x.key === input.readiness)
    ? input.readiness : "";
  const ent = HandballOrganization.teamEntityFor(input.team, input.escalao, input);
  return {
    id: text(input.id, 100),
    clubId: ent.clubId, clubName: ent.clubName,
    teamEntityId: ent.teamEntityId, teamEntityName: ent.teamEntityName,
    date: dateOnly(input.date),
    escalao: normalizeEscalao(input.escalao, input.escalao) || text(input.escalao, 60),
    team: text(input.team, 80),
    cipa: text(input.cipa, 40),
    numero: input.numero == null || input.numero === "" ? null
      : numOrNull(input.numero, 0, 999, true),
    nome: semAcentos(text(input.nome, 80)).trim(),
    sleepHours: numOrNull(input.sleepHours, 0, 16),
    sleepQuality: numOrNull(input.sleepQuality, 1, 5, true),
    pain: numOrNull(input.pain, 0, 10, true),
    painArea: text(input.painArea, 60),
    availability,
    readiness,
    notes: text(input.notes, 500),
    createdAt: stamp(input.createdAt),
    updatedAt: stamp(input.updatedAt)
  };
}

export function recoveryScopeKey(record) {
  /** @type {any} */ const r = normalizeRecoveryRecord(record) || {};
  const athlete = r.cipa ? "cipa:" + r.cipa
    : "num:" + (r.numero ?? "") + ":" + keyText(r.nome);
  return [r.date || "", r.teamEntityId || keyText(r.team), athlete].join("|");
}

export function normalizeRecovery(input) {
  const src = isObj(input) ? input : {};
  const deletedRecords = {};
  Object.entries(isObj(src.deletedRecords) ? src.deletedRecords : {}).forEach(([id, when]) => {
    if (text(id, 100) && stamp(when)) deletedRecords[text(id, 100)] = stamp(when);
  });
  const byId = new Map();
  (Array.isArray(src.records) ? src.records : []).forEach(raw => {
    const record = normalizeRecoveryRecord(raw);
    if (!record || !record.id || !record.nome) return;
    const deletedAt = deletedRecords[record.id];
    if (deletedAt && !(record.updatedAt > deletedAt)) return;
    const prev = byId.get(record.id);
    if (!prev || record.updatedAt >= prev.updatedAt) byId.set(record.id, record);
  });
  // Um registo por atleta/dia/escalao/equipa: em duplicado vence o mais recente.
  const byScope = new Map();
  [...byId.values()].forEach(record => {
    const key = recoveryScopeKey(record);
    const prev = byScope.get(key);
    if (!prev || record.updatedAt >= prev.updatedAt) byScope.set(key, record);
  });
  const records = [...byScope.values()].sort((a, b) =>
    String(b.date).localeCompare(String(a.date)) ||
    String(a.escalao).localeCompare(String(b.escalao), "pt") ||
    (a.numero ?? 999) - (b.numero ?? 999) ||
    a.nome.localeCompare(b.nome, "pt"));
  records.forEach(record => { delete deletedRecords[record.id]; });
  return { version: RECOVERY_VERSION, records, deletedRecords };
}

export function recoveryValidationErrors(record, recovery) {
  const r = normalizeRecoveryRecord(record);
  if (!r) return ["Registo de recuperação inválido."];
  const errors = [];
  if (!r.date) errors.push("Data em falta ou inválida.");
  if (!r.escalao) errors.push("Escalão em falta.");
  if (!r.team) errors.push("Equipa em falta.");
  if (!r.nome) errors.push("Atleta em falta.");
  if (r.sleepHours == null && r.sleepQuality == null && r.pain == null &&
      !r.availability && !r.readiness)
    errors.push("Regista pelo menos sono, dor, disponibilidade ou prontidão.");
  const book = normalizeRecovery(recovery);
  const duplicate = book.records.some(other =>
    other.id !== r.id && recoveryScopeKey(other) === recoveryScopeKey(r));
  if (duplicate) errors.push("Já existe registo desta atleta neste dia e escalão; edita o existente.");
  return errors;
}

export function upsertRecoveryRecord(recovery, record, now) {
  const book = normalizeRecovery(recovery);
  const at = stamp(now) || new Date().toISOString();
  const next = normalizeRecoveryRecord(record);
  if (!next || !next.id) throw new Error("Recuperação: registo sem id.");
  const prev = book.records.find(r => r.id === next.id);
  next.createdAt = prev?.createdAt || next.createdAt || at;
  next.updatedAt = at;
  const errors = recoveryValidationErrors(next, book);
  if (errors.length) throw new Error(errors.join(" "));
  book.records = book.records.filter(r => r.id !== next.id).concat(next);
  delete book.deletedRecords[next.id];
  return normalizeRecovery(book);
}

export function removeRecoveryRecord(recovery, id, now) {
  const book = normalizeRecovery(recovery);
  const key = text(id, 100);
  if (!key) return book;
  book.records = book.records.filter(r => r.id !== key);
  book.deletedRecords[key] = stamp(now) || new Date().toISOString();
  return normalizeRecovery(book);
}

export function mergeRecovery(local, remote) {
  const a = normalizeRecovery(local), b = normalizeRecovery(remote);
  const deletedRecords = { ...a.deletedRecords };
  Object.entries(b.deletedRecords).forEach(([id, when]) => {
    if (!deletedRecords[id] || when > deletedRecords[id]) deletedRecords[id] = when;
  });
  const byId = new Map();
  [...a.records, ...b.records].forEach(record => {
    const prev = byId.get(record.id);
    if (!prev || record.updatedAt >= prev.updatedAt) byId.set(record.id, clone(record));
  });
  return normalizeRecovery({ version: RECOVERY_VERSION,
    records: [...byId.values()], deletedRecords });
}

const addDays = (dateIso, n) => {
  const d = new Date(dateIso + "T12:00:00"); d.setDate(d.getDate() + n);
  const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 10);
};

// Resumo descritivo: conta o que foi declarado e assinala limiares visiveis.
// Nao combina campos num score e nao interpreta causa nem diagnostico.
export function recoverySummary(recovery, escalao, today, opts = {}) {
  const label = normalizeEscalao(escalao, escalao);
  const since = addDays(today, -6);
  const all = normalizeRecovery(recovery).records.filter(r =>
    normalizeEscalao(r.escalao, r.escalao) === label && r.date <= today &&
    (!opts.teamEntityId || r.teamEntityId === opts.teamEntityId ||
      (!r.teamEntityId && (opts.candidates || []).some(c =>
        keyText(c) === keyText(r.team)))));
  const latestByAthlete = new Map();
  all.forEach(r => {
    const key = r.cipa ? "cipa:" + r.cipa : "num:" + (r.numero ?? "") + ":" + keyText(r.nome);
    const prev = latestByAthlete.get(key);
    if (!prev || r.date > prev.date ||
        (r.date === prev.date && r.updatedAt >= prev.updatedAt))
      latestByAthlete.set(key, r);
  });
  const latest = [...latestByAthlete.values()]
    .sort((a, b) => (a.numero ?? 999) - (b.numero ?? 999) ||
      a.nome.localeCompare(b.nome, "pt"));
  const recent = latest.filter(r => r.date >= since);
  const flags = r => [
    r.sleepHours != null && r.sleepHours < RECOVERY_LIMITS.sleepHours
      ? "sono " + String(r.sleepHours).replace(".", ",") + " h" : "",
    r.sleepQuality != null && r.sleepQuality <= RECOVERY_LIMITS.sleepQuality
      ? "qualidade sono " + r.sleepQuality + "/5" : "",
    r.pain != null && r.pain >= RECOVERY_LIMITS.pain
      ? "dor " + r.pain + "/10" + (r.painArea ? " · " + r.painArea : "") : "",
    r.availability === "limitada" ? "disponibilidade limitada" : "",
    r.availability === "indisponivel" ? "indisponível" : "",
    r.readiness === "cautela" ? "prontidão: cautela" : "",
    r.readiness === "nao-pronta" ? "prontidão: não pronta" : ""
  ].filter(Boolean);
  const rows = recent.map(r => ({ ...r, flags: flags(r) }));
  const count = (field, key) => rows.filter(r => r[field] === key).length;
  const sleep = rows.map(r => r.sleepHours).filter(v => v != null);
  return {
    since, today, latest, recent: rows,
    totalRecords: all.length,
    athletes: rows.length,
    availability: Object.fromEntries(RECOVERY_AVAILABILITY.map(x =>
      [x.key, count("availability", x.key)])),
    readiness: Object.fromEntries(RECOVERY_READINESS.map(x =>
      [x.key, count("readiness", x.key)])),
    flagged: rows.filter(r => r.flags.length),
    sleepAverage: sleep.length
      ? Math.round(10 * sleep.reduce((n, v) => n + v, 0) / sleep.length) / 10 : null,
    sleepN: sleep.length
  };
}

// Opcoes de atleta sem inventar plantel: jogos da equipa/escalao, presencas
// de treino e inscricoes guardadas. CIPA fica interno, nunca no rotulo.
export function recoveryAthleteOptions(store, escalao, candidates = [], opts = {}) {
  const label = normalizeEscalao(escalao, escalao);
  const map = new Map();
  const add = (cipa, numero, nome, team) => {
    const cleanName = semAcentos(text(nome, 80)).trim();
    if (!cleanName) return;
    const key = cipa ? "cipa:" + cipa
      : "num:" + (numero ?? "") + ":" + keyText(cleanName);
    const prev = map.get(key);
    map.set(key, { key, cipa: text(cipa, 40),
      numero: numero == null || numero === "" ? prev?.numero ?? null
        : numOrNull(numero, 0, 999, true),
      nome: cleanName, team: text(team, 80) || prev?.team || "" });
  };
  (store?.games || []).filter(g => normalizeEscalao(g.escalao, g.escalao) === label &&
    (!opts.season || !g.season || g.season === opts.season) &&
    (!opts.teamEntityId || g.teamEntityId === opts.teamEntityId ||
      (!g.teamEntityId && candidates.some(c => keyText(c) === keyText(g.teamName)))))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .forEach(g => (g.rosters?.MinhaEquipa || []).forEach(pl =>
      add(pl[2], pl[0], pl[1], g.teamName)));
  (store?.treinos || []).filter(s => normalizeEscalao(s.escalao, s.escalao) === label &&
    (!opts.season || !s.season || s.season === opts.season) &&
    (!opts.teamEntityId || s.teamEntityId === opts.teamEntityId ||
      (!s.teamEntityId && candidates.some(c => keyText(c) === keyText(s.teamName)))))
    .forEach(s => (s.presencas || []).forEach(p =>
      add(p.cipa, p.numero, p.nome, s.teamName)));
  Object.entries(store?.atletas || {}).forEach(([cipa, athlete]) => {
    (athlete?.inscricoes || []).filter(i =>
      normalizeEscalao(i.escalao, i.escalao) === label &&
      (!candidates.length || candidates.some(c => keyText(c) === keyText(i.equipa))))
      .forEach(i => add(cipa, i.numero ?? athlete.numero,
        athlete.nomeCurto || athlete.nome || athlete.nomeCompleto, i.equipa));
  });
  return [...map.values()].sort((a, b) =>
    (a.numero ?? 999) - (b.numero ?? 999) || a.nome.localeCompare(b.nome, "pt"));
}

export const HandballRecovery = Object.freeze({
  RECOVERY_VERSION, RECOVERY_AVAILABILITY, RECOVERY_READINESS, RECOVERY_LIMITS,
  emptyRecovery, normalizeRecoveryRecord, recoveryScopeKey, normalizeRecovery,
  recoveryValidationErrors, upsertRecoveryRecord, removeRecoveryRecord,
  mergeRecovery, recoverySummary, recoveryAthleteOptions
});
