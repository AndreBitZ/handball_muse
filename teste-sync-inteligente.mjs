// Testes puros da sincronizacao inteligente por ascendencia (v8.151.0).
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
  deviceId: "mac", deviceName: "Mac", role: "principal",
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
  { deviceId: "mac", deviceName: "Mac", role: "principal", appVersion: "v8.151.0" },
  childHead);
assert.equal(manifest.ancestry.revisionId, childHead.revisionId);
assert.deepEqual(manifest.ancestry.parents, [baseHead.revisionId]);
await HandballFragments.validateManifest(manifest);
const tampered = JSON.parse(JSON.stringify(manifest));
tampered.ancestry.counts.realGames = 99;
await assert.rejects(() => HandballFragments.validateManifest(tampered), /checksum/);
n++; console.log("  ✓ manifesto ascendencia validado e adulteracao detectada");

check("descendente externo legado conhecido classifica tras/divergente provado", () => {
  const remoteHead = { version: 1, revisionId: "r51-externo", parents: ["legado-r50-abc"],
    ancestors: ["legado-r50-abc"], revision: 51, deviceId: "migracao",
    deviceName: "Migracao", role: null, appVersion: null, at: null,
    contentChecksum: null, counts: {} };
  assert.equal(HandballSmartSync.externalLegacyParent(remoteHead), 50);
  for (const known of [0, 44, 49, 50])
    assert.equal(HandballSmartSync.isLegacyDescendantOfKnown(remoteHead, known),
      true, "known " + known);
  assert.equal(HandballSmartSync.isLegacyDescendantOfKnown(remoteHead, 51), false);
  for (const known of [0, 44, 50]) {
    const clean = HandballSmartSync.classifyAncestry({ localHead: null, remoteHead,
      localDirty: false, knownRevision: known, localHasData: true });
    assert.equal(clean.relation, "tras", "known " + known);
    assert.equal(clean.proven, true); assert.equal(clean.externalDescendant, true);
  }
  const oldHead = { ...remoteHead, revisionId: "r44-local", parents: [],
    ancestors: [], revision: 44 };
  const dirty = HandballSmartSync.classifyAncestry({ localHead: oldHead, remoteHead,
    localDirty: true, knownRevision: 44, localHasData: true });
  assert.equal(dirty.relation, "divergente"); assert.equal(dirty.proven, true);
  assert.equal(dirty.externalDescendant, true);
});

check("rev50 local + metadados vs rev51 migracao externa adopta sem conflitos", () => {
  const writable = ["posjogo", "meta", "playbook", "recuperacao", "coachos",
    "gestao", "gestao-eventos", "gestao-sessoes", "gestao-disponibilidade",
    "gestao-desenvolvimento", "gestao-biblioteca", "gestao-operacao",
    "gestao-meta", "organizacao"];
  for (const role of ["principal", "live"]) {
    const local = store();
    local.games[0].teamName = "Equipa A"; local.games[0].oppName = "Nunalves";
    local.gestao = { events: [{ id: "ge1", date: "2026-12-30", season: "2026-27",
      escalao: "Senior Feminino", teamName: "Equipa A", title: "Treino local",
      participants: [], exceptions: {}, updatedAt: "2026-12-29T10:00:00.000Z" }] };
    local.playbook = { plays: [{ id: "p1", name: "Jogada local", season: "2026-27",
      escalao: "Senior Feminino", team: "Equipa A", phase: "ataque",
      updatedAt: "2026-12-29T10:00:00.000Z" }], deletedPlays: {} };
    local.photosYouth = true;
    const remote = store();
    remote.games[0].oppName = "SC Nun Alvares";
    remote.games[0].events[0] = { ...remote.games[0].events[0],
      situacao: undefined, fonteFolha: "Nunalves x Lusi", tempoBloco: "0-5" };
    delete remote.games[0].events[0].situacao;
    remote.games.push({ id: "g-taca", season: "2026-27", escalao: "Senior Feminino",
      teamName: "Equipa A", oppName: "Batalha AC", date: "2026-11-07",
      finished: true, updatedAt: "2026-12-29T23:20:00.000Z", rosters: {},
      events: [{ id: "et1", t: 60, parte: 1, equipa: "MinhaEquipa",
        resultado: "Golo", tipo: "Ponta", zona: "Esq" }], deletedEventIds: [] });
    const a = HandballSmartSync.analyseRecordChanges({ base: null,
      local: HandballSmartSync.extractRecords(local),
      remote: HandballSmartSync.extractRecords(remote),
      adoptRemoteExternal: true, localWritableKinds: writable });
    assert.equal(a.conflicts.length, 0, role);
    const applied = HandballSmartSyncConflicts.applyRecordDecisions({
      localStore: local, remoteStore: remote, decisions: a.decisions, conflicts: [] });
    assert.equal(applied.localStore.games.length, 2, role);
    assert.equal(applied.localStore.games.find(g => g.id === "g1").oppName,
      "SC Nun Alvares", role);
    assert.equal(applied.localStore.games.find(g => g.id === "g1")
      .events[0].fonteFolha, "Nunalves x Lusi", role);
    assert.equal(applied.localStore.gestao.events[0].title, "Treino local", role);
    assert.equal(applied.localStore.playbook.plays[0].name, "Jogada local", role);
    assert.equal(applied.localStore.photosYouth, true, role);
    assert.equal(applied.remoteStore.gestao.events[0].title, "Treino local", role);
    // Segunda passagem sobre o resultado: 0 decisoes/conflitos.
    const again = HandballSmartSync.analyseRecordChanges({ base: null,
      local: HandballSmartSync.extractRecords(applied.localStore),
      remote: HandballSmartSync.extractRecords(applied.remoteStore),
      adoptRemoteExternal: true, localWritableKinds: writable });
    assert.equal(again.conflicts.length, 0, role);
    assert.equal(again.decisions.length, 0, role);
  }
  // So local preservado; tombstone local nao ressuscita pela migracao.
  const localOnly = store();
  localOnly.games.push({ ...JSON.parse(JSON.stringify(localOnly.games[0])),
    id: "g-local", oppName: "Local FC" });
  localOnly.deletedGames = { "g-taca": "2026-12-29T20:00:00.000Z" };
  const remoteOnly = store();
  remoteOnly.games.push({ ...JSON.parse(JSON.stringify(remoteOnly.games[0])),
    id: "g-taca", oppName: "Batalha AC" });
  const keep = HandballSmartSync.analyseRecordChanges({ base: null,
    local: HandballSmartSync.extractRecords(localOnly),
    remote: HandballSmartSync.extractRecords(remoteOnly),
    adoptRemoteExternal: true, localWritableKinds: writable });
  assert.equal(keep.conflicts.length, 0);
  const kept = HandballSmartSyncConflicts.applyRecordDecisions({
    localStore: localOnly, remoteStore: remoteOnly,
    decisions: keep.decisions, conflicts: [] });
  assert.ok(kept.localStore.games.some(g => g.id === "g-local"));
  assert.ok(!kept.localStore.games.some(g => g.id === "g-taca"));
  assert.ok(kept.localStore.deletedGames["g-taca"]);
  // Base valida (pai legado) prova edicao concorrente: conflito real.
  const base = store(), editedLocal = store(), migrated = store();
  editedLocal.games[0].events[0].resultado = "Defesa";
  migrated.games[0].events[0].resultado = "Fora/Poste";
  const proven = HandballSmartSync.analyseRecordChanges({
    base: HandballSmartSync.extractRecords(base),
    local: HandballSmartSync.extractRecords(editedLocal),
    remote: HandballSmartSync.extractRecords(migrated),
    adoptRemoteExternal: true, localWritableKinds: writable });
  assert.equal(proven.conflicts.length, 1);
  assert.equal(proven.conflicts[0].domain, "evento");
});

check("Mac descendente provado sem base adopta organizacao Drive e mantem Gestao", () => {
  const writable = ["posjogo", "playbook", "recuperacao", "coachos", "meta",
    "gestao-eventos", "gestao-sessoes", "gestao-disponibilidade",
    "gestao-desenvolvimento", "gestao-biblioteca", "gestao-operacao",
    "gestao-meta"];
  const local = store();
  local.games[0].phaseLabel = "Zona 2";
  local.gestao = { events: [{ id: "ge-mac", date: "2026-12-30",
    season: "2026-27", escalao: "Senior Feminino", teamName: "Equipa A",
    title: "Gestao Mac", participants: [], exceptions: {},
    updatedAt: "2026-12-30T19:00:00.000Z" }] };
  local.organizacao = { manual: { teams: [{ id: "equipa:b:desconhecido",
    name: "Equipa B Escalao desconhecido",
    updatedAt: "2026-12-30T15:00:00.000Z" }] }, deleted: {}, audit: [] };
  const remote = store();
  remote.games[0].phaseLabel = "Fase 1 · Zona 2";
  remote.organizacao = { manual: {}, audit: [], deleted: { teams: {
    "equipa:b:desconhecido": { id: "equipa:b:desconhecido", type: "teams",
      label: "Equipa B Escalao desconhecido",
      keys: ["id:equipa:b:desconhecido"],
      mergedInto: "equipa:b:senior-feminino",
      deletedAt: "2026-12-30T16:18:45.000Z" } } } };
  const a = HandballSmartSync.analyseRecordChanges({ base: null,
    local: HandballSmartSync.extractRecords(local),
    remote: HandballSmartSync.extractRecords(remote),
    adoptRemoteExternal: true, localWritableKinds: writable });
  assert.equal(a.conflicts.length, 0);
  const applied = HandballSmartSyncConflicts.applyRecordDecisions({
    localStore: local, remoteStore: remote, decisions: a.decisions,
    conflicts: [] });
  assert.equal(applied.localStore.games[0].phaseLabel, "Fase 1 · Zona 2");
  assert.equal(applied.localStore.gestao.events[0].title, "Gestao Mac");
  assert.ok(applied.localStore.organizacao.deleted.teams[
    "equipa:b:desconhecido"]);
  assert.equal((applied.localStore.organizacao.manual.teams || []).length, 0);
});

check("conflitos reais agrupam por jogo com resumo curto", () => {
  const conflicts = Array.from({ length: 184 }, (_, i) => ({
    id: "c" + i, key: "evento:g6|e" + i, domain: "evento",
    label: "2026-27 · Senior Feminino · Equipa A · x · Nunalves · 2026-12-08 · evento 2.a parte 57' Golo",
    descriptor: { gameId: "g6", eventId: "e" + i } }));
  const groups = HandballSmartSync.groupConflicts(conflicts);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].conflicts.length, 184);
  const summary = HandballSmartSync.conflictSummaryText(conflicts);
  assert.ok(summary.includes("184 registo(s) em 1 grupo(s)"));
  assert.ok(summary.length < 220, summary);
});


check("tempo real jogo evento sobrevive extractRecords sync", () => {
  const s = store();
  s.games[0].realStartedAt = 1700000000000;
  s.games[0].realEndedAt = 1700005400000;
  s.games[0].realTimeline = [{ kind: "inicio", part: 1, gameSecond: 0,
    realElapsed: 0, recordedAt: "2026-12-30T10:00:00.000Z" }];
  s.games[0].events[0].recordedAt = "2026-12-30T10:10:00.000Z";
  s.games[0].events[0].realElapsed = 600;
  const recs = HandballSmartSync.extractRecords(s);
  const text = JSON.stringify(recs instanceof Map ? [...recs.values()] : recs);
  assert.ok(text.includes("realStartedAt") && text.includes("realTimeline") &&
    text.includes('"realElapsed":600') && text.includes("2026-12-30T10:10"));
});

console.log(n + "/" + n + " testes sync inteligente OK");
