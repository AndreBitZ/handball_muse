// Testes puros da sincronizacao inteligente por ascendencia (v8.144.0).
import assert from "node:assert/strict";
import { HandballSmartSync } from "./app/js/46-sync-inteligente.mjs";
import { HandballSmartSyncConflicts } from "./app/js/46b-sync-conflitos.mjs";
import { HandballFragments } from "./app/js/13-fragmentos-drive.mjs";

let n = 0;
const check = (name, fn) => { fn(); n++; console.log("  ✓ " + name); };
const store = (patch = {}) => ({
  games: [{ id: "g1", season: "2026-27", escalao: "Senior Feminino",
    teamName: "Equipa A", oppName: "Equipa B", date: "2026-12-12",
    finished: true, updatedAt: "2026-12-12T10:00:00.000Z",
    rosters: {}, events: [{ id: "e1", t: 30, parte: 1, equipa: "MinhaEquipa",
      numero: 11, jogadora: "Jogadora Um", resultado: "Golo",
      editadoEm: "2026-12-12T10:00:00.000Z" }], deletedEventIds: [] }],
  current: "g1", minhaEquipa: "Equipa A", equipas: [],
  atletas: { "111111": { cipa: "111111", nomeCurto: "Jogadora Um",
    updatedAt: "2026-12-12T10:00:00.000Z", inscricoes: [] } },
  fap: null, treinos: [{ id: "t1", date: "2026-12-14", season: "2026-27",
    escalao: "Senior Feminino", teamName: "Equipa A", nota: "base",
    updatedAt: "2026-12-14T10:00:00.000Z",
    presencas: [{ cipa: "111111", numero: 11, nome: "Jogadora Um", estado: "presente" }] }],
  deletedGames: {}, deletedTreinos: {}, deletedAtletas: {}, ...patch
});
const analyse = (base, local, remote) => HandballSmartSync.analyseRecordChanges({
  base: HandballSmartSync.extractRecords(base),
  local: HandballSmartSync.extractRecords(local),
  remote: HandballSmartSync.extractRecords(remote) });

const baseHead = HandballSmartSync.makeAncestry({ revision: 10, parents: [],
  deviceId: "ipad", deviceName: "iPad", role: "live",
  contentChecksum: "a".repeat(64), counts: { realGames: 1, realEvents: 1, atletas: 1 } });
const childHead = HandballSmartSync.makeAncestry({ revision: 11, parents: [baseHead],
  deviceId: "mac", deviceName: "Mac", role: "postgame",
  contentChecksum: "b".repeat(64), counts: { realGames: 1, realEvents: 1, atletas: 1 } });

check("relacao igual/frente/tras/divergente por ascendencia", () => {
  assert.equal(HandballSmartSync.classifyAncestry(
    { localHead: baseHead, remoteHead: baseHead, localDirty: false }).relation, "igual");
  assert.equal(HandballSmartSync.classifyAncestry(
    { localHead: baseHead, remoteHead: baseHead, localDirty: true }).relation, "frente");
  assert.equal(HandballSmartSync.classifyAncestry(
    { localHead: baseHead, remoteHead: childHead, localDirty: false }).relation, "tras");
  assert.equal(HandballSmartSync.classifyAncestry(
    { localHead: baseHead, remoteHead: childHead, localDirty: true }).relation, "divergente");
  assert.equal(HandballSmartSync.classifyAncestry(
    { localHead: childHead, remoteHead: baseHead, localDirty: false }).relation, "frente");
  assert.equal(childHead.parents[0], baseHead.revisionId);
  assert.ok(childHead.ancestors.includes(baseHead.revisionId));
});

check("divergencia disjunta funde sem conflito", () => {
  const local = store(); local.treinos[0].nota = "local";
  const remote = store(); remote.games[0].events[0].resultado = "Defesa";
  const a = analyse(store(), local, remote);
  assert.equal(a.conflicts.length, 0);
  const applied = HandballSmartSyncConflicts.applyRecordDecisions({
    localStore: local, remoteStore: remote, decisions: a.decisions, conflicts: [] });
  assert.equal(applied.localStore.treinos[0].nota, "local");
  assert.equal(applied.localStore.games[0].events[0].resultado, "Defesa");
  assert.equal(applied.remoteStore.treinos[0].nota, "local");
});

check("mesmo registo relogio errado e conflito, escolha local vence", () => {
  const local = store(); local.treinos[0].nota = "escolha Andre";
  local.treinos[0].updatedAt = "2020-01-01T00:00:00.000Z"; // relogio atrasado
  const remote = store(); remote.treinos[0].nota = "Drive";
  remote.treinos[0].updatedAt = "2030-01-01T00:00:00.000Z"; // relogio adiantado
  const a = analyse(store(), local, remote);
  assert.equal(a.conflicts.length, 1);
  const applied = HandballSmartSyncConflicts.applyRecordDecisions({
    localStore: local, remoteStore: remote, decisions: a.decisions,
    conflicts: a.conflicts, choices: { [a.conflicts[0].id]: "local" } });
  assert.equal(applied.localStore.treinos[0].nota, "escolha Andre");
  assert.equal(applied.remoteStore.treinos[0].nota, "escolha Andre");
  assert.equal(applied.archive[0].remote.nota, "Drive");
});

check("campos disjuntos do mesmo registo fundem automaticamente", () => {
  const local = store(); local.treinos[0].nota = "local";
  const remote = store(); remote.treinos[0].local = "Pavilhao";
  const a = analyse(store(), local, remote);
  assert.equal(a.conflicts.length, 0);
  const applied = HandballSmartSyncConflicts.applyRecordDecisions({
    localStore: local, remoteStore: remote, decisions: a.decisions, conflicts: [] });
  assert.equal(applied.localStore.treinos[0].nota, "local");
  assert.equal(applied.localStore.treinos[0].local, "Pavilhao");
});

check("apagar contra editar treino e conflito; escolher editar restaura", () => {
  const local = store({ treinos: [], deletedTreinos: { t1: "2026-12-15T10:00:00.000Z" } });
  const remote = store(); remote.treinos[0].presencas[0].estado = "ausente";
  const a = analyse(store(), local, remote);
  assert.equal(a.conflicts.length, 1);
  const applied = HandballSmartSyncConflicts.applyRecordDecisions({
    localStore: local, remoteStore: remote, decisions: a.decisions,
    conflicts: a.conflicts, choices: { [a.conflicts[0].id]: "remote" } });
  assert.equal(applied.localStore.treinos.length, 1);
  assert.equal(applied.localStore.treinos[0].presencas[0].estado, "ausente");
  assert.deepEqual(applied.localStore.deletedTreinos, {});
});

check("apagar contra inalterado propaga tombstone", () => {
  const local = store({ treinos: [], deletedTreinos: { t1: "2026-12-15T10:00:00.000Z" } });
  const a = analyse(store(), local, store());
  assert.equal(a.conflicts.length, 0);
  const applied = HandballSmartSyncConflicts.applyRecordDecisions({
    localStore: local, remoteStore: store(), decisions: a.decisions, conflicts: [] });
  assert.equal(applied.remoteStore.treinos.length, 0);
  assert.ok(applied.remoteStore.deletedTreinos.t1);
});

check("atleta apagada contra evento editado agrupa dependentes sem CIPA no rotulo", () => {
  const local = store({ atletas: {}, deletedAtletas: { "111111": "2026-12-15T10:00:00.000Z" } });
  const remote = store(); remote.games[0].events[0].resultado = "Defesa";
  const a = analyse(store(), local, remote);
  assert.equal(a.conflicts.length, 1);
  assert.ok(!a.conflicts[0].label.includes("111111"));
  const applied = HandballSmartSyncConflicts.applyRecordDecisions({
    localStore: local, remoteStore: remote, decisions: a.decisions,
    conflicts: a.conflicts, choices: { [a.conflicts[0].id]: "remote" } });
  assert.ok(applied.localStore.atletas["111111"]);
  assert.equal(applied.localStore.games[0].events[0].resultado, "Defesa");
});

check("recuperacao mesmo ambito IDs diferentes e conflito", () => {
  const rec = (id, sono) => ({ id, date: "2026-12-14", escalao: "Senior Feminino",
    team: "Equipa A", cipa: "111111", numero: 11, nome: "Jogadora Um",
    sleepHours: sono, updatedAt: "2026-12-14T10:00:00.000Z" });
  const local = store({ recuperacao: { records: [rec("r-local", 8)], deletedRecords: {} } });
  const remote = store({ recuperacao: { records: [rec("r-drive", 6)], deletedRecords: {} } });
  const a = analyse(store(), local, remote);
  assert.equal(a.conflicts.length, 1);
  assert.equal(a.conflicts[0].domain, "recuperacao");
});

check("manifesto leva ascendencia e checksum cobre pai/contagens", async () => {});
const fragments = ["meta", "atletas", "treinos", "fap"].map(kind => ({
  key: kind, kind,
  path: ["00 - Base de Dados", "fragmentos", "fragmento_" + kind + "_x.json"],
  checksum: "c".repeat(64), bytes: 10 }));
const manifest = await HandballFragments.buildManifest(fragments, 11, null,
  "2026-12-16T10:00:00.000Z",
  { deviceId: "mac", deviceName: "Mac", role: "postgame", appVersion: "v8.144.0" },
  childHead);
assert.equal(manifest.ancestry.revisionId, childHead.revisionId);
assert.deepEqual(manifest.ancestry.parents, [baseHead.revisionId]);
await HandballFragments.validateManifest(manifest);
const tampered = JSON.parse(JSON.stringify(manifest));
tampered.ancestry.counts.realGames = 99;
await assert.rejects(() => HandballFragments.validateManifest(tampered), /checksum/);
n++; console.log("  ✓ manifesto ascendencia validado e adulteracao detectada");

console.log(n + "/" + n + " testes sync inteligente OK");
