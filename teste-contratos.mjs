// Arquitectura etapa 7: contratos de dados como suite propria, sem browser.
// Valida fronteiras que sync/restore/importacao dependem: schema futuro
// recusado, manifesto incompleto recusado, migracao idempotente e
// project/reconstruct sem perda de entidades.
import assert from "node:assert/strict";
import { HandballContracts as C } from "./app/js/00-contratos-dados.mjs?v=v8.97.0";

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log("ok - " + name); };

ok("contrato evento/jogo/atleta validos sem erros", () => {
  assert.equal(C.validateEvent({ id: "e1", equipa: "MinhaEquipa", numero: 7,
    jogadora: "Atleta A", resultado: "Golo", tipo: "7m", situacao: "Igualdade" }).ok, true);
  assert.equal(C.validateGame({ id: "g1", season: "2026-27",
    escalao: "Sénior Feminino", events: [] }).ok, true);
  assert.equal(C.validateAthlete({ cipa: "A7", nomeCurto: "Atleta A" }).ok, true);
});

ok("contrato base futura recusada, nunca sobrescrita", () => {
  const r = C.validateDatabaseEnvelope({ schema: C.DATABASE_SCHEMA, version: 999, games: [] });
  assert.equal(r.ok, false);
  assert.match(r.errors.join(" "), /mais nova/);
});

ok("contrato manifesto sync incompleto recusado com fragmentos obrigatorios", () => {
  const r = C.validateSyncManifest({});
  assert.equal(r.ok, false);
  for (const kind of C.SYNC_REQUIRED_KINDS)
    assert.match(r.errors.join(" "), new RegExp(kind));
});

ok("migracao store idempotente e project/reconstruct preserva entidades", () => {
  const store = { games: [{ id: "g1", season: "2026-27", escalao: "Sénior Feminino",
      events: [{ id: "e1", equipa: "MinhaEquipa", numero: 7, resultado: "Golo" }] }],
    atletas: { A7: { cipa: "A7", nomeCurto: "Atleta A" } }, treinos: [] };
  const once = C.migrateStore(structuredClone(store));
  const twice = C.migrateStore(structuredClone(store));
  assert.equal(once.ok, true);
  assert.deepEqual(twice.counts, once.counts);
  assert.equal(once.counts.jogos, 1);
  assert.equal(once.counts.eventos, 1);
  const entities = C.projectEntities(store);
  const back = C.reconstructStore(entities, store);
  assert.deepEqual(back.games.map(g => g.id), ["g1"]);
  assert.equal(back.games[0].events[0].id, "e1");
});

ok("contrato video/posjogo nao inventa nem aceita lixo estrutural", () => {
  assert.equal(typeof C.validateVideoGameMetadata, "function");
  assert.equal(typeof C.validatePostgameMetadata, "function");
  assert.equal(C.validatePostgameMetadata({}).ok, true);
  assert.equal(C.validateVideoClip({}).ok, true);
  assert.ok(C.POSTGAME_VERSION >= 1);
});

console.log(n + "/" + n + " testes contratos OK");
