// @ts-check
// handball_muse modulo 32-playbook.mjs - Playbook etapa 1.
// Biblioteca de jogadas nomeadas criada pelo utilizador: equipa, epoca,
// escalao, fase ofensiva/defensiva, sistema e variantes. Modulo puro
// (sem DOM/storage/rede): normaliza, valida duplicados no ambito, funde
// dois aparelhos por ID com tombstones e filtra para o jogo. Nenhum dado
// de equipa/jogada vem embutido: a biblioteca nasce vazia e so tem o que
// o utilizador criar no aparelho ou descarregar da Drive.
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.127.0";

export const PLAYBOOK_VERSION = 1;
export const PLAYBOOK_PHASES = Object.freeze(["ofensiva", "defensiva"]);

const isObj = x => !!x && typeof x === "object" && !Array.isArray(x);
const clone = x => x == null ? x : JSON.parse(JSON.stringify(x));
const text = (v, max = 120) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const keyText = v => text(v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const stamp = v => {
  const s = String(v || "");
  return /^\d{4}-\d{2}-\d{2}T/.test(s) ? s : "";
};

export function emptyPlaybook() {
  return { version: PLAYBOOK_VERSION, plays: [], deletedPlays: {} };
}

export function normalizePlayVariant(input, fallbackId) {
  if (typeof input === "string") input = { name: input };
  if (!isObj(input)) return null;
  const name = text(input.name, 80);
  if (!name) return null;
  return {
    id: text(input.id, 80) || fallbackId || "",
    name,
    notes: text(input.notes, 500),
    updatedAt: stamp(input.updatedAt)
  };
}

export function normalizePlay(input) {
  if (!isObj(input)) return null;
  const seen = new Set();
  const variants = (Array.isArray(input.variants) ? input.variants : [])
    .map((v, i) => normalizePlayVariant(v, "v" + (i + 1)))
    .filter(v => {
      if (!v) return false;
      const k = keyText(v.name);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  const phase = PLAYBOOK_PHASES.includes(input.phase) ? input.phase : "";
  const ent = HandballOrganization.teamEntityFor(input.team, input.escalao, input);
  return {
    clubId: ent.clubId, clubName: ent.clubName,
    teamEntityId: ent.teamEntityId, teamEntityName: ent.teamEntityName,
    id: text(input.id, 80),
    name: text(input.name, 80),
    team: text(input.team, 80),
    season: text(input.season, 20).replace("/", "-"),
    escalao: text(input.escalao, 60),
    phase,
    system: text(input.system, 40),
    variants,
    notes: text(input.notes, 1000),
    active: input.active !== false,
    createdAt: stamp(input.createdAt),
    updatedAt: stamp(input.updatedAt)
  };
}

// Normaliza sem inventar ambito: entradas incompletas ficam visiveis para
// correccao na biblioteca, mas nao entram no Ao vivo (filterPlaybook).
export function normalizePlaybook(input) {
  const src = isObj(input) ? input : {};
  const deletedPlays = {};
  Object.entries(isObj(src.deletedPlays) ? src.deletedPlays : {}).forEach(([id, when]) => {
    if (text(id, 80) && stamp(when)) deletedPlays[text(id, 80)] = stamp(when);
  });
  const byId = new Map();
  (Array.isArray(src.plays) ? src.plays : []).forEach(raw => {
    const play = normalizePlay(raw);
    if (!play || !play.id || !play.name) return;
    const deletedAt = deletedPlays[play.id];
    if (deletedAt && !(play.updatedAt > deletedAt)) return;
    const prev = byId.get(play.id);
    if (!prev || play.updatedAt >= prev.updatedAt) byId.set(play.id, play);
  });
  byId.forEach((play, id) => { delete deletedPlays[id]; });
  return {
    version: PLAYBOOK_VERSION,
    plays: [...byId.values()].sort((a, b) =>
      [a.team, a.season, a.escalao, a.phase, a.name].join("|")
        .localeCompare([b.team, b.season, b.escalao, b.phase, b.name].join("|"), "pt")),
    deletedPlays
  };
}

export function playScopeKey(play) {
  const p = /** @type {any} */ (normalizePlay(play) || {});
  return [p.teamEntityId || keyText(p.team), keyText(p.season), keyText(p.escalao),
    p.phase || "", keyText(p.system), keyText(p.name)].join("|");
}

// Erros em linguagem do utilizador; lista vazia = pode guardar.
export function playValidationErrors(play, playbook) {
  const p = normalizePlay(play);
  if (!p) return ["Jogada inválida."];
  const errors = [];
  if (!p.name) errors.push("Nome da jogada em falta.");
  if (!p.team) errors.push("Equipa em falta.");
  if (!/^\d{4}-\d{2}$/.test(p.season)) errors.push("Época no formato AAAA-AA (ex.: 2026-27).");
  if (!p.escalao) errors.push("Escalão em falta.");
  if (!p.phase) errors.push("Fase ofensiva ou defensiva em falta.");
  if (!p.system) errors.push("Sistema em falta.");
  const book = normalizePlaybook(playbook);
  const duplicate = book.plays.some(other =>
    other.id !== p.id && playScopeKey(other) === playScopeKey(p));
  if (duplicate)
    errors.push("Já existe uma jogada com esse nome neste âmbito (equipa, época, escalão, fase e sistema).");
  return errors;
}

export function upsertPlay(playbook, play, now) {
  const book = normalizePlaybook(playbook);
  const at = stamp(now) || new Date().toISOString();
  const next = normalizePlay(play);
  if (!next || !next.id) throw new Error("Playbook: jogada sem id.");
  const prev = book.plays.find(p => p.id === next.id);
  next.createdAt = prev?.createdAt || next.createdAt || at;
  next.updatedAt = at;
  const errors = playValidationErrors(next, book);
  if (errors.length) throw new Error(errors.join(" "));
  book.plays = book.plays.filter(p => p.id !== next.id).concat(next);
  delete book.deletedPlays[next.id];
  return normalizePlaybook(book);
}

export function removePlay(playbook, id, now) {
  const book = normalizePlaybook(playbook);
  const key = text(id, 80);
  if (!key) return book;
  book.plays = book.plays.filter(p => p.id !== key);
  book.deletedPlays[key] = stamp(now) || new Date().toISOString();
  return normalizePlaybook(book);
}

// Fusao dois aparelhos: por ID vence updatedAt mais recente; tombstone
// mais recente que a entrada apaga, entrada editada depois ressuscita.
export function mergePlaybook(local, remote) {
  const a = normalizePlaybook(local), b = normalizePlaybook(remote);
  const deletedPlays = { ...a.deletedPlays };
  Object.entries(b.deletedPlays).forEach(([id, when]) => {
    if (!deletedPlays[id] || when > deletedPlays[id]) deletedPlays[id] = when;
  });
  const byId = new Map();
  [...a.plays, ...b.plays].forEach(play => {
    const prev = byId.get(play.id);
    if (!prev || play.updatedAt >= prev.updatedAt) byId.set(play.id, clone(play));
  });
  return normalizePlaybook({
    version: PLAYBOOK_VERSION,
    plays: [...byId.values()],
    deletedPlays
  });
}

export function playMatchesGame(play, game) {
  const p = normalizePlay(play);
  if (!p || !p.active || !isObj(game)) return false;
  if (playValidationErrors(p, emptyPlaybook()).length) return false;
  const teams = [game.teamName, game.oppName, game.homeName].map(keyText).filter(Boolean);
  const teamIds = [game.teamEntityId, game.oppTeamEntityId].filter(Boolean);
  return (teamIds.includes(p.teamEntityId) || teams.includes(keyText(p.team))) &&
    keyText(p.season) === keyText(String(game.season || "").replace("/", "-")) &&
    keyText(p.escalao) === keyText(game.escalao);
}

// Opcoes do Ao vivo: jogada base + cada variante, com IDs estaveis para
// a etapa 2 ligar posse/evento/corte sem depender so do nome.
export function playOptionsForGame(playbook, game) {
  return normalizePlaybook(playbook).plays
    .filter(p => playMatchesGame(p, game))
    .flatMap(p => [
      { playId: p.id, variantId: "", label: p.name, phase: p.phase, system: p.system, team: p.team,
        clubId: p.clubId, teamEntityId: p.teamEntityId, teamEntityName: p.teamEntityName },
      ...p.variants.map(v => ({
        playId: p.id, variantId: v.id,
        label: p.name + " · " + v.name,
        phase: p.phase, system: p.system, team: p.team,
        clubId: p.clubId, teamEntityId: p.teamEntityId, teamEntityName: p.teamEntityName
      }))
    ]);
}

export const HandballPlaybook = Object.freeze({
  PLAYBOOK_VERSION, PLAYBOOK_PHASES, emptyPlaybook, normalizePlayVariant,
  normalizePlay, normalizePlaybook, playScopeKey, playValidationErrors,
  upsertPlay, removePlay, mergePlaybook, playMatchesGame, playOptionsForGame
});
