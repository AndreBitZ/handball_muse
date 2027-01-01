// Testes de propriedades deterministicos da sincronizacao (v8.160.0).
//
// Seed fixa, gerador proprio (mulberry32) e dados apenas sinteticos
// ("Clube Sintetico N", "Atleta Sintetica N", ids sint-*): nenhum dado real,
// nenhum nome de equipa/atleta real, nenhuma rede/DOM/storage. Em caso de
// falha, a mensagem traz propriedade + caso + seed; repetir o comando
// reproduz exactamente o mesmo caso (a geracao de cada propriedade comeca
// sempre da mesma seed derivada).
//
// Modulos exercitados (imports verificados em Node, sem contexto.mjs):
//   13-fragmentos-drive, 46-sync-inteligente, 38-organizacao-equipas,
//   32-playbook, 36-recuperacao, 37-coach-os-cobertura, 39-gestao.
// Nota de fronteira: transitivamente entram 00f-ecra-escalao e
// 39d-minhas-equipas, que contem helpers DOM/localStorage guardados
// (typeof/?.); importam e correm em Node sem DOM e esses helpers nao sao
// exercitados aqui. 46b-sync-conflitos NAO e usado (tem UI/DOM): o conflito
// apagar-vs-editar e verificado na deteccao pura de 46
// (analyseRecordChanges), nao na aplicacao de decisoes de 46b.
//
// Semantica documentada que limita o ambito (parcial, assinalado):
// - Tombstone nao ressuscita registo com updatedAt <= deletedAt. Edicao
//   POSTERIOR ao tombstone ressuscita por desenho (32-playbook: "entrada
//   editada depois ressuscita"; idem 36/39/38-manual e inscricoesRemovidas
//   em 13): e decisao nova, nao defeito. Os geradores incluem esse caso e
//   o esperado segue a regra updatedAt > deletedAt.
// - Comutatividade so sem empates de updatedAt com conteudo diferente:
//   nos empates o desempate e dependente do lado (remoto/ultimo a fundir
//   em 32/36/38/39, local em 37/mergeAthlete). Os geradores usam stamps
//   distintos por lado; empate nao e afirmado como comutativo.
// - Conflitos internos de gestao (39) registam localValue/remoteValue por
//   ordem dos lados: a comutatividade de gestao compara os dados sem o
//   array conflicts e exige o mesmo numero de conflitos trocando os lados.
// - mergeGestao nao e estritamente idempotente a primeira auto-fusao:
//   expande fieldUpdatedAt (metadado volatil, ignorado no hash de 46) dos
//   registos presentes num so lado. Dados e conflitos ficam iguais e a
//   segunda auto-fusao ja e canonica igual (estabiliza); o teste afirma
//   exactamente isso, em vez de fingir idempotencia estrita.
// - Coach OS (37) nao tem tombstones: habitChecks/objectivos fundem por
//   uniao/vencedor; apagar um habito nao e propagado como apagamento.
// - Organizacao (38) e mergeAthlete (13): comutatividade/idempotencia por
//   conjuntos de ids; a ordem das colecoes/inscricoes devolvidas depende
//   da ordem dos lados (canonicalOrganization nao ordena as colecoes).
// - Stores geradas sao coerentes (jogo/treino apagado ja fora da lista,
//   como sanitizeDeletedGames/contratos impoem antes dos fragmentos).
//   buildFragments/syncableStore nao filtram jogo presente+deletedGames;
//   esse input incoerente fica fora do ambito, nao mascarado como verde.
// - Grupos de conflito pai/dependentes em 46 podem sobrepor-se (ex.: jogo
//   editado com atleta apagada no plantel entra no grupo do jogo e no da
//   atleta): afirma-se cobertura sem perda, nao disjuncao dos grupos.
// - FAP oficial nao e gerado (fap:null); posjogo so o semeado dos jogos.
//   Aplicacao de decisoes/conflitos na UI (46b/09*) e Drive real ficam
//   fora: aqui prova-se a logica pura, nao o aparelho nem a rede.
import assert from "node:assert/strict";
import { HandballFragments } from "./app/js/13-fragmentos-drive.mjs?v=v8.174.0";
import { HandballSmartSync } from "./app/js/46-sync-inteligente.mjs?v=v8.174.0";
import { HandballOrganization } from "./app/js/38-organizacao-equipas.mjs?v=v8.174.0";
import { HandballPlaybook } from "./app/js/32-playbook.mjs?v=v8.174.0";
import { HandballRecovery } from "./app/js/36-recuperacao.mjs?v=v8.174.0";
import { HandballCoachCoverage } from "./app/js/37-coach-os-cobertura.mjs?v=v8.174.0";
import { HandballGestao } from "./app/js/39-gestao.mjs?v=v8.174.0";

const SEED = 0x5eed1580;
const BASE_MS = Date.UTC(2027, 0, 1, 10, 0, 0);
const stamp = minutes => new Date(BASE_MS + minutes * 60000).toISOString();
const dateDay = offset => new Date(Date.UTC(2027, 0, 1 + offset)).toISOString().slice(0, 10);
const clone = value => JSON.parse(JSON.stringify(value));
const canon = value => HandballFragments.canonicalJson(value ?? null);
const enc = value => encodeURIComponent(String(value));

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rngFor = salt => mulberry32((SEED ^ salt) >>> 0);
const int = (rng, maxExclusive) => Math.floor(rng() * maxExclusive);
const pick = (rng, rows) => rows[int(rng, rows.length)];
function shuffle(rng, rows) {
  const out = [...rows];
  for (let i = out.length - 1; i > 0; i--) {
    const j = int(rng, i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const stats = new Map();
async function property(name, salt, cases, fn) {
  const rng = rngFor(salt);
  for (let caso = 0; caso < cases; caso++) {
    try {
      await fn(rng, caso);
    } catch (error) {
      error.message = `[propriedade=${name} caso=${caso} seed=0x${SEED.toString(16)}] ` +
        error.message;
      throw error;
    }
    stats.set(name, (stats.get(name) || 0) + 1);
  }
  console.log(`  ok ${name}: ${cases} casos`);
}
function assertNoDup(values, message) {
  assert.equal(new Set(values).size, values.length,
    `${message}: duplicados em ${JSON.stringify(values)}`);
}
function assertSetEqual(actual, expected, message) {
  assertNoDup(actual, message);
  assert.deepEqual([...actual].sort(), [...expected].sort(), message);
}
function assertCanonEqual(actual, expected, message) {
  const a = canon(actual), b = canon(expected);
  if (a === b) return;
  let i = 0;
  while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++;
  assert.fail(`${message}: primeira diferenca canonica em ${i}: ` +
    `actual=...${a.slice(Math.max(0, i - 80), i + 120)}... ` +
    `esperado=...${b.slice(Math.max(0, i - 80), i + 120)}...`);
}
// Esperado generico registo+tombstone: vivo sse existe registo e o maior
// updatedAt e posterior ao maior tombstone (semantica documentada acima).
function expectedLive(books, rowsKey, tombKey) {
  const byId = new Map();
  for (const book of books) {
    for (const row of book[rowsKey] || []) {
      const hit = byId.get(row.id) || { best: null, tomb: "" };
      if (!hit.best || row.updatedAt > hit.best.updatedAt) hit.best = row;
      byId.set(row.id, hit);
    }
    for (const [id, when] of Object.entries(book[tombKey] || {})) {
      const hit = byId.get(id) || { best: null, tomb: "" };
      if (when > hit.tomb) hit.tomb = when;
      byId.set(id, hit);
    }
  }
  const live = new Map(), dead = new Map();
  for (const [id, hit] of byId) {
    if (hit.best && hit.best.updatedAt > hit.tomb) live.set(id, hit.best);
    else if (hit.tomb) dead.set(id, hit.tomb);
  }
  return { live, dead };
}
function assertTombstoneMerge(mergedRows, mergedTombs, expected, message) {
  assertSetEqual(mergedRows.map(r => r.id), [...expected.live.keys()],
    `${message}: ids vivos != uniao menos tombstones`);
  assertSetEqual(Object.keys(mergedTombs), [...expected.dead.keys()],
    `${message}: tombstones retidos != apagados`);
  for (const [id, when] of expected.dead)
    assert.equal(mergedTombs[id], when, `${message}: tombstone ${id} alterado`);
}

// ---------- Geradores por dominio (stamps distintos por lado) ----------
function genPlaybook(rng, side) {
  const plays = [], deletedPlays = {};
  for (let i = 0; i < 9; i++) {
    const id = `jogada-sint-${i}`, r = rng();
    if (r < 0.22) continue;
    if (r < 0.38) { deletedPlays[id] = stamp(1000 + i * 30 + 15); continue; }
    const late = rng() < 0.25;
    plays.push({
      id, name: `Jogada sintetica ${i}`, team: `Clube Sintetico ${1 + (i % 3)}`,
      season: "2026-27", escalao: i % 2 ? "Sub18 Feminino" : "Senior Feminino",
      phase: i % 2 ? "defensiva" : "ofensiva", system: i % 2 ? "5:1" : "3:3",
      variants: [{ id: "v1", name: `Variante sintetica ${i}`, notes: "",
        updatedAt: stamp(900 + i) }],
      notes: `nota-sintetica-lado${side}-${i}-${int(rng, 100000)}`, active: true,
      createdAt: stamp(800 + i),
      updatedAt: stamp(1000 + i * 30 + (late ? 20 + side * 2 : 2 + side * 2))
    });
  }
  return { version: 1, plays: shuffle(rng, plays), deletedPlays };
}
function genRecovery(rng, side) {
  const records = [], deletedRecords = {};
  for (let i = 0; i < 9; i++) {
    const id = `rec-sint-${i}`, r = rng();
    if (r < 0.22) continue;
    if (r < 0.38) { deletedRecords[id] = stamp(2000 + i * 30 + 15); continue; }
    const late = rng() < 0.25;
    records.push({
      id, date: dateDay(i % 5), escalao: i % 2 ? "Sub18 Feminino" : "Senior Feminino",
      team: `Clube Sintetico ${1 + (i % 2)}`, cipa: `sint-atleta-${i}`,
      numero: i + 1, nome: `Atleta Sintetica ${i}`,
      sleepHours: 5 + ((i + side * 2) % 5), sleepQuality: 1 + ((i + side) % 5),
      pain: (i + side) % 6, painArea: "",
      availability: pick(rng, ["disponivel", "limitada", "indisponivel"]),
      readiness: pick(rng, ["pronta", "cautela", "nao-pronta"]),
      notes: `nota-sintetica-lado${side}-${i}-${int(rng, 100000)}`,
      createdAt: stamp(1800 + i),
      updatedAt: stamp(2000 + i * 30 + (late ? 20 + side * 2 : 2 + side * 2))
    });
  }
  return { version: 1, records: shuffle(rng, records), deletedRecords };
}
function genCoach(rng, side) {
  const escaloes = {};
  ["senior", "sub18", "equipa-sintetica-1", "equipa-sintetica-2"].forEach((key, ki) => {
    if (rng() < 0.2) return;
    const habitChecks = {
      [dateDay(ki)]: { "Habito sintetico comum":
        { done: side === 1, updatedAt: stamp(3000 + ki * 40 + side * 3 + 1) } },
      [dateDay(10 + side * 5 + ki)]: { [`Habito sintetico lado${side}`]:
        { done: true, updatedAt: stamp(3000 + ki * 40 + side * 3 + 2) } }
    };
    escaloes[key] = {
      objetivo: `Objectivo sintetico ${key} lado${side}-${int(rng, 100000)}`,
      objetivoData: dateDay(30 + ki), meta: `Meta sintetica ${ki} lado${side}`,
      referencia: "", habitos: ["Habito sintetico comum", `Habito sintetico lado${side}`],
      jogoDestaqueId: "", habitChecks,
      updatedAt: stamp(3000 + ki * 40 + 10 + side * 7 + int(rng, 3))
    };
  });
  return {
    accent: side ? "verde" : "azul",
    sections: side ? ["semana", "carga"] : ["semana", "estado", "carga"],
    updatedAt: stamp(3200 + side * 10 + int(rng, 3)), escaloes
  };
}
function genAthleteSide(rng, side, newerSide) {
  const inscricoes = [], inscricoesRemovidas = [];
  for (let i = 0; i < 6; i++) {
    const link = {
      epoca: "2026-27", escalao: "Senior Feminino",
      equipa: `Clube Sintetico ${i + 1}`,
      teamEntityId: `equipa:sintetico-${i + 1}:senior-feminino`,
      numero: side * 10 + i + 1
    };
    const r = rng();
    if (r < 0.25) continue;
    if (r < 0.42) {
      inscricoesRemovidas.push({ ...link,
        removidaEm: stamp(4000 + i * 30 + 15 + side) });
      continue;
    }
    const late = rng() < 0.25;
    inscricoes.push({ ...link,
      atualizadaEm: stamp(4000 + i * 30 + (late ? 20 + side * 2 : 2 + side * 2)) });
  }
  const perfilNotas = {}, objectivos = {};
  for (let i = 0; i < 4; i++) {
    if (rng() < 0.65) perfilNotas[`nota-sint-${i}`] = {
      texto: `Nota sintetica ${i} lado${side}`, updatedAt: stamp(4300 + i * 20 + side * 3) };
    if (rng() < 0.65) objectivos[`objectivo-sint-${i}`] = `valor-sintetico-lado${side}-${i}`;
  }
  return {
    cipa: "sint-atleta-0", nomeCurto: `Atleta Sintetica lado${side}`,
    anoNascimento: "2001", numero: side + 7,
    posicao: side === 0 ? "Pivot" : "Central",
    posicaoOrigem: side === 0 ? "manual" : "fap",
    posicaoEditadaEm: stamp(4400 + side),
    inscricoes, inscricoesRemovidas, perfilNotas, objectivos,
    updatedAt: stamp(4500 + (side === newerSide ? 20 : 2))
  };
}

function genGestao(rng, side, collections) {
  const events = [], deletedEvents = {}, deletedRecords = {};
  for (let i = 0; i < 8; i++) {
    const id = `gestao-evento-sint-${i}`, r = rng();
    if (r < 0.2) continue;
    if (r < 0.36) { deletedEvents[id] = stamp(5000 + i * 40 + 18); continue; }
    const late = rng() < 0.25;
    const updatedAt = stamp(5000 + i * 40 + (late ? 26 + side * 3 : 3 + side * 3));
    const participants = [i % 4, (i + 1) % 4, ...(rng() < 0.5 ? [(i + 2) % 4] : [])]
      .map(a => ({ cipa: `sint-atleta-${a}`, numero: a + 1,
        nome: `Atleta Sintetica ${a}`, presenca: side ? "ausente" : "presente",
        intencao: "sem-registo", updatedAt }));
    events.push({
      id, type: "treino", title: `Evento sintetico ${i} lado${side}-${int(rng, 100000)}`,
      date: dateDay(i), season: "2026-27",
      escalao: i % 2 ? "Sub18 Feminino" : "Senior Feminino",
      teamName: `Clube Sintetico ${1 + (i % 3)}`,
      location: `Local sintetico ${i} lado${side}`, notes: "",
      participants, exceptions: {}, status: "planeado",
      createdAt: stamp(4900 + i), parentUpdatedAt: stamp(4950),
      fieldUpdatedAt: { title: updatedAt, location: updatedAt }, updatedAt
    });
  }
  const out = { version: 1, events: shuffle(rng, events), deletedEvents,
    deletedRecords, conflicts: [],
    settings: { updatedAt: stamp(5400 + side * 10 + int(rng, 3)),
      [`chaveSinteticaLado${side}`]: `valor-sintetico-${side}`,
      comum: `valor-comum-lado${side}` } };
  for (const collection of collections) {
    const rows = [];
    for (let i = 0; i < 6; i++) {
      const id = `registo-sint-${collection}-${i}`, r = rng();
      if (r < 0.2) continue;
      if (r < 0.36) {
        deletedRecords[`${collection}:${id}`] = stamp(5500 + i * 40 + 18);
        continue;
      }
      const late = rng() < 0.25;
      const updatedAt = stamp(5500 + i * 40 + (late ? 26 + side * 3 : 3 + side * 3));
      rows.push({
        id, kind: "registo", title: `Registo sintetico ${collection} ${i} lado${side}`,
        notes: `Nota sintetica ${collection} ${i} lado${side}`,
        date: dateDay(i), season: "2026-27", escalao: "Senior Feminino",
        teamName: "Clube Sintetico 1", status: "activo",
        createdAt: stamp(5450 + i), parentUpdatedAt: stamp(5480),
        fieldUpdatedAt: { title: updatedAt, notes: updatedAt }, updatedAt
      });
    }
    out[collection] = shuffle(rng, rows);
  }
  return out;
}
// Evento/registo partilhados com edicoes em campos disjuntos: a fusao tem
// de ficar com os dois campos (nem local nem remoto inteiros).
function addGestaoShared(book, side, collection) {
  const title = side === 0 ? "Titulo local sintetico" : "Titulo base sintetico";
  const location = side === 0 ? "Local base sintetico" : "Local remoto sintetico";
  const participant = a => ({ cipa: `sint-atleta-${a}`, numero: a + 1,
    nome: `Atleta Sintetica ${a}`, presenca: "presente",
    intencao: "sem-registo", updatedAt: stamp(6000) });
  book.events.push({
    id: "gestao-evento-sint-partilhado", type: "reuniao", title, location,
    date: dateDay(20), season: "2026-27", escalao: "Senior Feminino",
    teamName: "Clube Sintetico 1", notes: "",
    participants: side === 0 ? [participant(0), participant(1)]
      : [participant(1), participant(2)],
    exceptions: { [dateDay(21 + side)]: { cancelled: false,
      updatedAt: stamp(6010 + side * 10),
      overrides: { location: `Local excecao sintetico lado${side}` } } },
    status: "planeado", createdAt: stamp(5900), parentUpdatedAt: stamp(5950),
    fieldUpdatedAt: side === 0 ? { title: stamp(6010) } : { location: stamp(6020) },
    updatedAt: stamp(6010 + side * 10)
  });
  book[collection].push({
    id: "registo-sint-partilhado", kind: "registo",
    title: side === 0 ? "Titulo registo local sintetico" : "Titulo registo base sintetico",
    notes: side === 0 ? "Nota registo base sintetica" : "Nota registo remota sintetica",
    date: dateDay(20), season: "2026-27", escalao: "Senior Feminino",
    teamName: "Clube Sintetico 1", status: "activo",
    createdAt: stamp(5900), parentUpdatedAt: stamp(5950),
    fieldUpdatedAt: side === 0 ? { title: stamp(6010) } : { notes: stamp(6020) },
    updatedAt: stamp(6010 + side * 10)
  });
  return book;
}

function orgStore({ oppClubs, athleteIds, manualClubs, manualTeams, deleted, audit }) {
  const atletas = {};
  athleteIds.forEach((a, ix) => { atletas[`sint-atleta-${a}`] = {
    cipa: `sint-atleta-${a}`, nomeCurto: `Atleta Sintetica ${a}`,
    anoNascimento: "2001", updatedAt: stamp(7000 + ix),
    inscricoes: [{ epoca: "2026-27", escalao: "Senior Feminino",
      equipa: "Clube Sintetico 1", numero: ix + 1, atualizadaEm: stamp(7000 + ix) }]
  }; });
  return {
    minhaEquipa: "Clube Sintetico 1", equipas: [], atletas, treinos: [],
    deletedAtletas: {}, fap: null,
    games: oppClubs.map(c => ({
      id: `jogo-sint-org-${c}`, date: dateDay(c), season: "2026-27",
      escalao: "Senior Feminino", teamName: "Clube Sintetico 1",
      oppName: `Clube Sintetico ${c}`, competition: "Competicao Sintetica 1",
      phaseName: "Fase 1", zone: "Zona 1", finished: true,
      updatedAt: stamp(7100 + c), rosters: {}, deletedEventIds: [], events: []
    })),
    organizacao: {
      version: HandballOrganization.ORGANIZATION_VERSION,
      manual: { ...HandballOrganization.emptyManualOrganization(),
        clubs: manualClubs, teams: manualTeams },
      deleted, audit
    }
  };
}
function genOrganizationPair(rng) {
  const pool = shuffle(rng, [3, 4, 5, 6, 7, 8]);
  const localOpps = [2, ...pool.slice(0, 1 + int(rng, 3))];
  const remoteOpps = [2, ...pool.slice(3, 4 + int(rng, 3))];
  const manualClub = (side, n) => ({ id: `clube:manual-sint-${side}-${n}`,
    name: `Clube Manual Sintetico ${side} ${n}`, countryId: "pais:pt",
    updatedAt: stamp(7200 + side * 10 + n) });
  const manualTeam = (side, n) => ({
    id: `equipa:manual-sint-${side}-${n}:senior-feminino`,
    clubId: `clube:manual-sint-${side}-${n}`,
    clubName: `Clube Manual Sintetico ${side} ${n}`,
    name: `Clube Manual Sintetico ${side} ${n} Senior Feminino`,
    escalao: "Senior Feminino", variant: "", countryId: "pais:pt",
    updatedAt: stamp(7200 + side * 10 + n) });
  // Remoto ainda traz clube/equipa/membership apagados no local (stale):
  // os tombstones locais tem de os impedir de ressuscitar na fusao.
  const deadClub = { id: "clube:manual-sint-apagado",
    name: "Clube Manual Sintetico Apagado", countryId: "pais:pt",
    updatedAt: stamp(7210) };
  const deadTeam = { id: "equipa:manual-sint-apagado:senior-feminino",
    clubId: deadClub.id, clubName: deadClub.name,
    name: "Clube Manual Sintetico Apagado Senior Feminino",
    escalao: "Senior Feminino", variant: "", countryId: "pais:pt",
    updatedAt: stamp(7210) };
  const deadMembershipId =
    "membership:sint-atleta-apagada:equipa-sintetico-1-senior-feminino:2026-27";
  const tomb = (id, minutes) => ({ id, deletedAt: stamp(minutes),
    keys: [`id:${id}`] });
  const local = orgStore({
    oppClubs: localOpps, athleteIds: [0, 1],
    manualClubs: [manualClub(0, 1)], manualTeams: [manualTeam(0, 1)],
    deleted: {
      clubs: { [deadClub.id]: tomb(deadClub.id, 7300) },
      teams: { [deadTeam.id]: tomb(deadTeam.id, 7300) },
      memberships: { [deadMembershipId]: tomb(deadMembershipId, 7300) }
    },
    audit: [{ id: "audit-sint-partilhada", at: stamp(7250), action: "editar" },
      { id: "audit-sint-local", at: stamp(7260), action: "criar" }]
  });
  const remote = orgStore({
    oppClubs: remoteOpps, athleteIds: [0, 2, "apagada"],
    manualClubs: [manualClub(1, 1), deadClub],
    manualTeams: [manualTeam(1, 1), deadTeam],
    deleted: {},
    audit: [{ id: "audit-sint-partilhada", at: stamp(7250), action: "editar" },
      { id: "audit-sint-remota", at: stamp(7270), action: "criar" }]
  });
  return { local, remote, deadClub, deadTeam, deadMembershipId };
}

function genFragmentStore(rng) {
  const goalZoneMode=pick(rng,["desligado","opcional","obrigatorio"]);
  const athleteCount = 1 + int(rng, 6);
  const atletas = {};
  for (let a = 0; a < athleteCount; a++) atletas[`sint-atleta-${a}`] = {
    cipa: `sint-atleta-${a}`, nomeCurto: `Atleta Sintetica ${a}`,
    anoNascimento: String(2000 + a), updatedAt: stamp(8000 + a),
    inscricoes: [{ epoca: "2026-27", escalao: "Senior Feminino",
      equipa: "Clube Sintetico 1", numero: a + 1, atualizadaEm: stamp(8000 + a) }]
  };
  // Store coerente: atleta apagada ja fora de atletas (o caso presente+
  // tombstone e testado a parte, como variante de sanitizeAtletas).
  const games = [];
  const gameCount = 1 + int(rng, 4);
  for (let g = 0; g < gameCount; g++) {
    const events = [];
    const eventCount = int(rng, 13);
    for (let e = 0; e < eventCount; e++) {
      const a = int(rng, athleteCount);
      const resultado=pick(rng, ["Golo", "Defesa", "Fora / Poste", "Perda Bola"]);
      events.push({
        id: `evento-sint-${g}-${e}`, t: 30 + e * 47, parte: e % 2 + 1,
        equipa: e % 3 === 2 ? "Adversário" : "MinhaEquipa",
        numero: a + 1, jogadora: `Atleta Sintetica ${a}`, cipa: `sint-atleta-${a}`,
        resultado,
        zonaBaliza:["Golo","Defesa"].includes(resultado)?pick(rng,["1","3","5","7","9"]):null,
        destinoBaliza:resultado==="Fora / Poste"?pick(rng,["poste-esquerdo","trave","fora-cima"]):null,
        tipo: pick(rng, ["9m", "Ponta", "Pivot", "7m"]),
        zona: pick(rng, ["Centro", "Esq", "Dir"]), situacao: "Igualdade",
        editadoEm: stamp(8100 + g * 100 + e)
      });
    }
    games.push({
      id: `jogo-sint-${g}`, date: dateDay(g * 3), season: "2026-27",
      escalao: g % 2 ? "Sub18 Feminino" : "Senior Feminino",
      teamName: "Clube Sintetico 1", oppName: `Clube Sintetico ${2 + g}`,
      competition: `Competicao Sintetica ${1 + (g % 2)}`,
      phaseName: "Fase 1", zone: "Zona 1", jornada: `J0${g + 1}`,
      finished: true, updatedAt: stamp(8200 + g),
      rosters: { MinhaEquipa: Object.keys(atletas).slice(0, athleteCount)
          .map((cipa, a) => [a + 1, `Atleta Sintetica ${a}`, cipa]),
        "Adversário": [[9, "Atleta Sintetica Adversaria", "sint-atleta-adversaria"]] },
      deletedEventIds: [`evento-sint-apagado-${g}`], events
    });
  }
  return {
    current: null, minhaEquipa: "Clube Sintetico 1", equipas: [], fap: null,
    atletas, games,
    treinos: Array.from({ length: int(rng, 4) }, (_, t) => ({
      id: `treino-sint-${t}`, date: dateDay(t), season: "2026-27",
      escalao: "Senior Feminino", teamName: "Clube Sintetico 1",
      nota: `Nota sintetica ${t}`, updatedAt: stamp(8300 + t),
      presencas: [{ cipa: "sint-atleta-0", numero: 1,
        nome: "Atleta Sintetica 0", estado: "presente" }]
    })),
    deletedGames: { "jogo-sint-apagado": stamp(8400) },
    deletedTreinos: { "treino-sint-apagado": stamp(8401) },
    deletedAtletas: { "sint-atleta-apagada-presente": stamp(8402),
      "sint-atleta-apagada": stamp(8403) },
    playbook: genPlaybook(rng, 0),
    recuperacao: genRecovery(rng, 0),
    coachOs: genCoach(rng, 0),
    gestao: genGestao(rng, 0, ["sessions", "availability"]),
    organizacao: {
      version: HandballOrganization.ORGANIZATION_VERSION,
      manual: { ...HandballOrganization.emptyManualOrganization(),
        clubs: [{ id: "clube:manual-sint-frag", name: "Clube Manual Sintetico Frag",
          countryId: "pais:pt", updatedAt: stamp(8500) }] },
      deleted: { teams: { "equipa:manual-sint-apagada:senior-feminino": {
        id: "equipa:manual-sint-apagada:senior-feminino",
        deletedAt: stamp(8501),
        keys: ["id:equipa:manual-sint-apagada:senior-feminino"] } } },
      audit: [{ id: "audit-sint-frag", at: stamp(8502), action: "apagar" }]
    },
    fastModeDefault: rng() < 0.5, focusModeEnabled: rng() < 0.5,
    goalZoneMode, goalZoneEnabled: goalZoneMode!=="desligado", playEnabled: rng() < 0.5, plays: [],
    voiceEnabled: rng() < 0.5, photosSenior: true, photosYouth: rng() < 0.5,
    dashboardTiles: ["base", "atletas", "ultimo-jogo", "sincronizacao"],
    prefsUpdatedAt: stamp(8600)
  };
}

// Store base coerente para analyseRecordChanges (46) e mutacoes por lado.
function baseSyncStore() {
  const athlete = a => ({
    cipa: `sint-atleta-${a}`, nomeCurto: `Atleta Sintetica ${a}`,
    anoNascimento: "2001", updatedAt: stamp(9000 + a),
    inscricoes: [{ epoca: "2026-27", escalao: "Senior Feminino",
      equipa: "Clube Sintetico 1",
      teamEntityId: "equipa:sintetico-1:senior-feminino",
      numero: a + 1, atualizadaEm: stamp(9000 + a) }]
  });
  const game = (g, escalao, opp) => ({
    id: `jogo-sint-base-${g}`, date: dateDay(g), season: "2026-27", escalao,
    teamName: "Clube Sintetico 1", oppName: opp,
    competition: "Competicao Sintetica 1", phaseName: "Fase 1", zone: "Zona 1",
    jornada: `J0${g}`, finished: true, updatedAt: stamp(9100 + g),
    rosters: { MinhaEquipa: [[1, "Atleta Sintetica 0", "sint-atleta-0"],
      [2, "Atleta Sintetica 1", "sint-atleta-1"]], "Adversário": [] },
    deletedEventIds: [],
    events: [{ id: `evento-sint-base-${g}`, t: 60, parte: 1,
      equipa: "MinhaEquipa", numero: 1, jogadora: "Atleta Sintetica 0",
      cipa: "sint-atleta-0", resultado: "Golo", tipo: "9m", zona: "Centro", zonaBaliza: "7", destinoBaliza: null,
      situacao: "Igualdade", editadoEm: stamp(9100 + g) }]
  });
  return {
    current: null, minhaEquipa: "Clube Sintetico 1", equipas: [], fap: null,
    atletas: { "sint-atleta-0": athlete(0), "sint-atleta-1": athlete(1),
      "sint-atleta-2": athlete(2) },
    games: [game(1, "Senior Feminino", "Clube Sintetico 2"),
      game(2, "Sub18 Feminino", "Clube Sintetico 3")],
    treinos: [{ id: "treino-sint-base-1", date: dateDay(2), season: "2026-27",
      escalao: "Senior Feminino", teamName: "Clube Sintetico 1",
      nota: "Nota base sintetica", local: "Local base sintetico",
      updatedAt: stamp(9200),
      presencas: [{ cipa: "sint-atleta-0", numero: 1,
        nome: "Atleta Sintetica 0", estado: "presente" }] }],
    deletedGames: {}, deletedTreinos: {}, deletedAtletas: {},
    playbook: { version: 1, deletedPlays: {}, plays: [0, 1].map(i => ({
      id: `jogada-sint-base-${i}`, name: `Jogada sintetica base ${i}`,
      team: "Clube Sintetico 1", season: "2026-27", escalao: "Senior Feminino",
      phase: "ofensiva", system: "3:3", variants: [],
      notes: "Nota base sintetica", active: true,
      createdAt: stamp(9300 + i), updatedAt: stamp(9310 + i) })) },
    recuperacao: { version: 1, deletedRecords: {}, records: [0, 1].map(i => ({
      id: `rec-sint-base-${i}`, date: dateDay(i), escalao: "Senior Feminino",
      team: "Clube Sintetico 1", cipa: `sint-atleta-${i}`, numero: i + 1,
      nome: `Atleta Sintetica ${i}`, sleepHours: 8, availability: "disponivel",
      readiness: "pronta", notes: "", createdAt: stamp(9400 + i),
      updatedAt: stamp(9410 + i) })) },
    coachOs: { accent: "azul", sections: ["semana", "estado"],
      updatedAt: stamp(9500), escaloes: { senior: {
        objetivo: "Objectivo base sintetico", habitos: ["Habito sintetico comum"],
        habitChecks: { [dateDay(1)]: { "Habito sintetico comum":
          { done: true, updatedAt: stamp(9501) } } },
        updatedAt: stamp(9502) } } },
    gestao: {
      version: 1, deletedEvents: {}, deletedRecords: {}, conflicts: [],
      settings: {},
      events: [{ id: "gestao-evento-sint-base-1", type: "treino",
        title: "Evento base sintetico", location: "Local base sintetico",
        date: dateDay(3), season: "2026-27", escalao: "Senior Feminino",
        teamName: "Clube Sintetico 1", notes: "",
        participants: [{ cipa: "sint-atleta-0", numero: 1,
          nome: "Atleta Sintetica 0", presenca: "presente",
          intencao: "sem-registo", updatedAt: stamp(9600) }],
        exceptions: {}, status: "planeado", createdAt: stamp(9590),
        parentUpdatedAt: stamp(9595), fieldUpdatedAt: {},
        updatedAt: stamp(9600) }],
      sessions: [{ id: "gestao-sessao-sint-base-1", kind: "registo",
        title: "Sessao base sintetica", notes: "Nota base sintetica",
        date: dateDay(3), season: "2026-27", escalao: "Senior Feminino",
        teamName: "Clube Sintetico 1", status: "activo",
        createdAt: stamp(9590), parentUpdatedAt: stamp(9595),
        fieldUpdatedAt: {}, updatedAt: stamp(9600) }]
    },
    organizacao: {
      version: HandballOrganization.ORGANIZATION_VERSION,
      manual: { ...HandballOrganization.emptyManualOrganization(),
        clubs: [1, 2].map(n => ({ id: `clube:manual-sint-${n}`,
          name: `Clube Manual Sintetico ${n}`, countryId: "pais:pt",
          updatedAt: stamp(9700 + n) })) },
      deleted: {}, audit: []
    }
  };
}
// Mutacoes: cada uma guarda o alvo (outra mutacao do mesmo lado pode te-lo
// apagado). Edicoes mudam campo nao-volatil; stamps so desempatam tombstone.
const MUTATIONS = [
  ["add-event", (s, side) => s.games[0]?.events.push({
    id: `evento-sint-novo-${side}`, t: 300 + side, parte: 1,
    equipa: "MinhaEquipa", numero: 2, jogadora: "Atleta Sintetica 1",
    cipa: "sint-atleta-1", resultado: "Golo", tipo: "Ponta", zona: "Esq",
    situacao: "Igualdade", editadoEm: stamp(10000 + side * 100) })],
  ["edit-event", (s, side) => { const e = s.games[0]?.events[0];
    if (e) { e.resultado = side ? "Defesa" : "Fora";
      e.editadoEm = stamp(10010 + side * 100); } }],
  ["delete-event", (s, side) => { const g = s.games[0]; if (!g?.events[0]) return;
    g.deletedEventIds.push(g.events[0].id); g.events.splice(0, 1);
    g.updatedAt = stamp(10020 + side * 100); }],
  ["add-game", (s, side) => s.games.push({
    id: `jogo-sint-novo-${side}`, date: dateDay(9 + side), season: "2026-27",
    escalao: "Senior Feminino", teamName: "Clube Sintetico 1",
    oppName: `Clube Sintetico ${9 + side}`, competition: "Competicao Sintetica 1",
    phaseName: "Fase 1", zone: "Zona 1", finished: true,
    updatedAt: stamp(10030 + side * 100), rosters: {}, deletedEventIds: [],
    events: [{ id: `evento-sint-novo-jogo-${side}`, t: 60, parte: 1,
      equipa: "MinhaEquipa", numero: 1, jogadora: "Atleta Sintetica 0",
      cipa: "sint-atleta-0", resultado: "Golo", tipo: "9m", zona: "Centro",
      situacao: "Igualdade", editadoEm: stamp(10030 + side * 100) }] })],
  ["edit-game", (s, side) => { const g = s.games.find(x => x.id === "jogo-sint-base-2");
    if (g) { g.oppName = `Clube Sintetico ${20 + side}`;
      g.updatedAt = stamp(10040 + side * 100); } }],
  ["delete-game", (s, side) => {
    s.games = s.games.filter(g => g.id !== "jogo-sint-base-2");
    s.deletedGames["jogo-sint-base-2"] = stamp(10050 + side * 100); }],
  ["add-athlete", (s, side) => { s.atletas[`sint-atleta-nova-${side}`] = {
    cipa: `sint-atleta-nova-${side}`, nomeCurto: `Atleta Sintetica Nova ${side}`,
    anoNascimento: "2002", updatedAt: stamp(10060 + side * 100),
    inscricoes: [{ epoca: "2026-27", escalao: "Senior Feminino",
      equipa: "Clube Sintetico 1", numero: 20 + side,
      atualizadaEm: stamp(10060 + side * 100) }] }; }],
  ["edit-athlete", (s, side) => { const a = s.atletas["sint-atleta-1"];
    if (a) { a.nomeCurto = `Atleta Sintetica Editada ${side}`;
      a.updatedAt = stamp(10070 + side * 100); } }],
  ["delete-athlete", (s, side) => { delete s.atletas["sint-atleta-1"];
    s.deletedAtletas["sint-atleta-1"] = stamp(10080 + side * 100); }],
  ["edit-inscricao", (s, side) => { const i = s.atletas["sint-atleta-0"]?.inscricoes[0];
    if (i) { i.numero = 30 + side; i.atualizadaEm = stamp(10090 + side * 100); } }],
  ["delete-inscricao", (s, side) => { const a = s.atletas["sint-atleta-0"];
    if (!a?.inscricoes[0]) return;
    a.inscricoesRemovidas = [{ ...a.inscricoes[0],
      removidaEm: stamp(10100 + side * 100) }];
    a.inscricoes = []; a.updatedAt = stamp(10100 + side * 100); }],
  ["add-play", (s, side) => s.playbook.plays.push({
    id: `jogada-sint-nova-${side}`, name: `Jogada sintetica nova ${side}`,
    team: "Clube Sintetico 1", season: "2026-27", escalao: "Senior Feminino",
    phase: "ofensiva", system: "3:3", variants: [], notes: "", active: true,
    createdAt: stamp(10110 + side * 100), updatedAt: stamp(10110 + side * 100) })],
  ["edit-play", (s, side) => { const p = s.playbook.plays
      .find(x => x.id === "jogada-sint-base-0");
    if (p) { p.notes = `Nota sintetica lado${side}`;
      p.updatedAt = stamp(10120 + side * 100); } }],
  ["delete-play", (s, side) => {
    s.playbook.plays = s.playbook.plays.filter(p => p.id !== "jogada-sint-base-0");
    s.playbook.deletedPlays["jogada-sint-base-0"] = stamp(10130 + side * 100); }],
  ["add-recovery", (s, side) => s.recuperacao.records.push({
    id: `rec-sint-nova-${side}`, date: dateDay(15 + side),
    escalao: "Senior Feminino", team: "Clube Sintetico 1",
    cipa: "sint-atleta-2", numero: 3, nome: "Atleta Sintetica 2",
    sleepHours: 7 + side, availability: "disponivel", readiness: "pronta",
    notes: "", createdAt: stamp(10140 + side * 100),
    updatedAt: stamp(10140 + side * 100) })],
  ["edit-recovery", (s, side) => { const r = s.recuperacao.records
      .find(x => x.id === "rec-sint-base-0");
    if (r) { r.sleepHours = 6 + side; r.updatedAt = stamp(10150 + side * 100); } }],
  ["delete-recovery", (s, side) => {
    s.recuperacao.records = s.recuperacao.records
      .filter(r => r.id !== "rec-sint-base-0");
    s.recuperacao.deletedRecords["rec-sint-base-0"] = stamp(10160 + side * 100); }],
  ["add-gestao-event", (s, side) => s.gestao.events.push({
    id: `gestao-evento-sint-novo-${side}`, type: "reuniao",
    title: `Evento sintetico novo ${side}`, location: "",
    date: dateDay(12 + side), season: "2026-27", escalao: "Senior Feminino",
    teamName: "Clube Sintetico 1", notes: "", participants: [],
    exceptions: {}, status: "planeado", createdAt: stamp(10170 + side * 100),
    parentUpdatedAt: "", fieldUpdatedAt: {},
    updatedAt: stamp(10170 + side * 100) })],
  ["edit-gestao-event", (s, side) => { const e = s.gestao.events
      .find(x => x.id === "gestao-evento-sint-base-1");
    if (e) { e.title = `Evento sintetico editado ${side}`;
      e.fieldUpdatedAt = { title: stamp(10180 + side * 100) };
      e.updatedAt = stamp(10180 + side * 100); } }],
  ["delete-gestao-event", (s, side) => {
    s.gestao.events = s.gestao.events
      .filter(e => e.id !== "gestao-evento-sint-base-1");
    s.gestao.deletedEvents["gestao-evento-sint-base-1"] =
      stamp(10190 + side * 100); }],
  ["add-gestao-session", (s, side) => s.gestao.sessions.push({
    id: `gestao-sessao-sint-nova-${side}`, kind: "registo",
    title: `Sessao sintetica nova ${side}`, notes: "", date: dateDay(12 + side),
    season: "2026-27", escalao: "Senior Feminino",
    teamName: "Clube Sintetico 1", status: "activo",
    createdAt: stamp(10200 + side * 100), parentUpdatedAt: "",
    fieldUpdatedAt: {}, updatedAt: stamp(10200 + side * 100) })],
  ["edit-gestao-session", (s, side) => { const r = s.gestao.sessions
      .find(x => x.id === "gestao-sessao-sint-base-1");
    if (r) { r.title = `Sessao sintetica editada ${side}`;
      r.fieldUpdatedAt = { title: stamp(10210 + side * 100) };
      r.updatedAt = stamp(10210 + side * 100); } }],
  ["delete-gestao-session", (s, side) => {
    s.gestao.sessions = s.gestao.sessions
      .filter(r => r.id !== "gestao-sessao-sint-base-1");
    s.gestao.deletedRecords["sessions:gestao-sessao-sint-base-1"] =
      stamp(10220 + side * 100); }],
  ["coach-objetivo", (s, side) => {
    s.coachOs.escaloes.senior.objetivo = `Objectivo sintetico lado${side}`;
    s.coachOs.escaloes.senior.updatedAt = stamp(10230 + side * 100);
    s.coachOs.updatedAt = stamp(10230 + side * 100); }],
  ["coach-habit", (s, side) => {
    s.coachOs.escaloes.senior.habitChecks[dateDay(5 + side)] = {
      "Habito sintetico comum": { done: side === 0,
        updatedAt: stamp(10240 + side * 100) } };
    s.coachOs.escaloes.senior.updatedAt = stamp(10240 + side * 100); }],
  ["org-add-club", (s, side) => s.organizacao.manual.clubs.push({
    id: `clube:manual-sint-novo-${side}`,
    name: `Clube Manual Sintetico Novo ${side}`, countryId: "pais:pt",
    updatedAt: stamp(10250 + side * 100) })],
  ["org-edit-club", (s, side) => { const c = s.organizacao.manual.clubs
      .find(x => x.id === "clube:manual-sint-2");
    if (c) { c.name = `Clube Manual Sintetico Editado ${side}`;
      c.updatedAt = stamp(10260 + side * 100); } }],
  ["org-delete-club", (s, side) => {
    s.organizacao.manual.clubs = s.organizacao.manual.clubs
      .filter(c => c.id !== "clube:manual-sint-2");
    s.organizacao.deleted.clubs = { "clube:manual-sint-2": {
      id: "clube:manual-sint-2", deletedAt: stamp(10270 + side * 100),
      keys: ["id:clube:manual-sint-2"] } }; }],
  ["edit-treino", (s, side) => { const t = s.treinos[0];
    if (t) { t.nota = `Nota sintetica lado${side}`;
      t.updatedAt = stamp(10280 + side * 100); } }],
  ["delete-treino", (s, side) => { s.treinos = [];
    s.deletedTreinos["treino-sint-base-1"] = stamp(10290 + side * 100); }],
  ["add-treino", (s, side) => s.treinos.push({
    id: `treino-sint-novo-${side}`, date: dateDay(14 + side), season: "2026-27",
    escalao: "Senior Feminino", teamName: "Clube Sintetico 1",
    nota: "", local: "", updatedAt: stamp(10300 + side * 100), presencas: [] })]
];
const mutationByName = Object.fromEntries(MUTATIONS);
function analyseStores(base, local, remote) {
  return HandballSmartSync.analyseRecordChanges({
    base: HandballSmartSync.extractRecords(base),
    local: HandballSmartSync.extractRecords(local),
    remote: HandballSmartSync.extractRecords(remote) });
}

// ---------- Propriedades ----------
console.log(`teste-propriedades-sync seed=0x${SEED.toString(16)} (deterministico)`);

await property("playbook-fusao", 0x11, 160, rng => {
  const a = genPlaybook(rng, 0), b = genPlaybook(rng, 1), c = genPlaybook(rng, 2);
  const merged = HandballPlaybook.mergePlaybook(clone(a), clone(b));
  const expected = expectedLive([a, b], "plays", "deletedPlays");
  assertTombstoneMerge(merged.plays, merged.deletedPlays, expected, "playbook");
  for (const play of merged.plays)
    assert.equal(play.notes, expected.live.get(play.id).notes,
      "playbook: vencedor nao e o updatedAt maior (evento perdido/trocado)");
  assertCanonEqual(HandballPlaybook.mergePlaybook(clone(b), clone(a)), merged,
    "playbook: comutatividade");
  assertCanonEqual(HandballPlaybook.mergePlaybook(clone(merged), clone(merged)),
    merged, "playbook: idempotencia");
  assertCanonEqual(
    HandballPlaybook.mergePlaybook(
      HandballPlaybook.mergePlaybook(clone(a), clone(b)), clone(c)),
    HandballPlaybook.mergePlaybook(clone(a),
      HandballPlaybook.mergePlaybook(clone(b), clone(c))),
    "playbook: associatividade");
});

await property("recuperacao-fusao", 0x22, 160, rng => {
  const a = genRecovery(rng, 0), b = genRecovery(rng, 1), c = genRecovery(rng, 2);
  const merged = HandballRecovery.mergeRecovery(clone(a), clone(b));
  const expected = expectedLive([a, b], "records", "deletedRecords");
  assertTombstoneMerge(merged.records, merged.deletedRecords, expected, "recuperacao");
  for (const record of merged.records)
    assert.equal(record.sleepHours, expected.live.get(record.id).sleepHours,
      "recuperacao: vencedor nao e o updatedAt maior");
  assertNoDup(merged.records.map(r => HandballRecovery.recoveryScopeKey(r)),
    "recuperacao: ambito atleta/dia duplicado");
  assertCanonEqual(HandballRecovery.mergeRecovery(clone(b), clone(a)), merged,
    "recuperacao: comutatividade");
  assertCanonEqual(HandballRecovery.mergeRecovery(clone(merged), clone(merged)),
    merged, "recuperacao: idempotencia");
  assertCanonEqual(
    HandballRecovery.mergeRecovery(
      HandballRecovery.mergeRecovery(clone(a), clone(b)), clone(c)),
    HandballRecovery.mergeRecovery(clone(a),
      HandballRecovery.mergeRecovery(clone(b), clone(c))),
    "recuperacao: associatividade");
});

await property("gestao-fusao", 0x33, 120, rng => {
  const collections = shuffle(rng,
    ["sessions", "availability", "development", "library", "operation"])
    .slice(0, 2);
  const a = addGestaoShared(genGestao(rng, 0, collections), 0, collections[0]);
  const b = addGestaoShared(genGestao(rng, 1, collections), 1, collections[0]);
  const merged = HandballGestao.mergeGestao(clone(a), clone(b));

  const expectedEvents = expectedLive([a, b], "events", "deletedEvents");
  assertTombstoneMerge(merged.events, merged.deletedEvents, expectedEvents,
    "gestao eventos");
  for (const event of merged.events) {
    if (event.id === "gestao-evento-sint-partilhado") continue;
    assert.equal(event.title, expectedEvents.live.get(event.id).title,
      "gestao: titulo vencedor nao e o updatedAt maior");
    const participantUnion = [a, b]
      .flatMap(book => book.events.filter(e => e.id === event.id))
      .flatMap(e => e.participants.map(p => p.cipa));
    assertSetEqual(event.participants.map(p => p.cipa),
      [...new Set(participantUnion)],
      "gestao: participantes perdidos/duplicados na fusao");
  }
  const shared = merged.events.find(e => e.id === "gestao-evento-sint-partilhado");
  assert.equal(shared.title, "Titulo local sintetico",
    "gestao: campo disjunto local perdido");
  assert.equal(shared.location, "Local remoto sintetico",
    "gestao: campo disjunto remoto perdido");
  assertSetEqual(shared.participants.map(p => p.cipa),
    ["sint-atleta-0", "sint-atleta-1", "sint-atleta-2"],
    "gestao: participantes do partilhado");
  assertSetEqual(Object.keys(shared.exceptions), [dateDay(21), dateDay(22)],
    "gestao: excepcoes perdidas na fusao");

  for (const collection of collections) {
    const rowsOf = book => ({ rows: book[collection],
      tombs: Object.fromEntries(Object.entries(book.deletedRecords)
        .filter(([k]) => k.startsWith(collection + ":"))
        .map(([k, v]) => [k.slice(collection.length + 1), v])) });
    const expected = expectedLive(
      [rowsOf(a), rowsOf(b)].map(x => ({ rows: x.rows, tombs: x.tombs })),
      "rows", "tombs");
    assertSetEqual(merged[collection].map(r => r.id), [...expected.live.keys()],
      `gestao ${collection}: ids vivos != uniao menos tombstones`);
    for (const [id, when] of expected.dead)
      assert.equal(merged.deletedRecords[`${collection}:${id}`], when,
        `gestao ${collection}: tombstone ${id} perdido/alterado`);
    for (const row of merged[collection]) {
      if (row.id === "registo-sint-partilhado") continue;
      assert.equal(row.title, expected.live.get(row.id).title,
        `gestao ${collection}: vencedor nao e o updatedAt maior`);
    }
  }
  const sharedRecord = merged[collections[0]]
    .find(r => r.id === "registo-sint-partilhado");
  assert.equal(sharedRecord.title, "Titulo registo local sintetico",
    "gestao registo: campo disjunto local perdido");
  assert.equal(sharedRecord.notes, "Nota registo remota sintetica",
    "gestao registo: campo disjunto remoto perdido");
  // Settings: chaves dos dois lados sobrevivem; comum vence o mais recente.
  assert.equal(merged.settings.chaveSinteticaLado0, "valor-sintetico-0");
  assert.equal(merged.settings.chaveSinteticaLado1, "valor-sintetico-1");

  const swapped = HandballGestao.mergeGestao(clone(b), clone(a));
  assertCanonEqual({ ...swapped, conflicts: [] }, { ...merged, conflicts: [] },
    "gestao: comutatividade dos dados (conflitos registam ordem local/remoto)");
  assert.equal(swapped.conflicts.length, merged.conflicts.length,
    "gestao: numero de conflitos muda trocando os lados");
  // Idempotencia de dados + estabilizacao (ver cabecalho): a primeira
  // auto-fusao so pode expandir fieldUpdatedAt; nada mais pode mudar.
  const stripFieldStamps = value => Array.isArray(value)
    ? value.map(stripFieldStamps)
    : value && typeof value === "object"
      ? Object.fromEntries(Object.entries(value)
        .filter(([k]) => k !== "fieldUpdatedAt")
        .map(([k, v]) => [k, stripFieldStamps(v)]))
      : value;
  const selfMerged = HandballGestao.mergeGestao(clone(merged), clone(merged));
  assertCanonEqual(stripFieldStamps(selfMerged), stripFieldStamps(merged),
    "gestao: auto-fusao alterou dados alem de fieldUpdatedAt");
  assertSetEqual(selfMerged.conflicts.map(c => c.id),
    merged.conflicts.map(c => c.id),
    "gestao: auto-fusao duplicou/perdeu conflitos");
  assertCanonEqual(HandballGestao.mergeGestao(clone(selfMerged), clone(selfMerged)),
    selfMerged, "gestao: segunda auto-fusao nao estabilizou");
  assertNoDup(merged.conflicts.map(c => c.id), "gestao: conflitos duplicados");

  // Mesmo campo editado dos dois lados desde o pai: conflito visivel.
  const a2 = clone(a), b2 = clone(b);
  for (const [book, side] of [[a2, 0], [b2, 1]]) {
    const e = book.events.find(x => x.id === "gestao-evento-sint-partilhado");
    e.title = `Titulo concorrente sintetico ${side}`;
    e.fieldUpdatedAt = { title: stamp(6100 + side * 10) };
    e.updatedAt = stamp(6100 + side * 10);
  }
  const concurrent = HandballGestao.mergeGestao(a2, b2);
  assert.ok(concurrent.conflicts.some(c =>
    c.recordId === "gestao-evento-sint-partilhado" && c.field === "title"),
    "gestao: edicao concorrente do mesmo campo sem conflito registado");
});

await property("coach-fusao", 0x44, 120, rng => {
  const a = genCoach(rng, 0), b = genCoach(rng, 1);
  const merged = HandballCoachCoverage.mergeCoachOsPrefs(clone(a), clone(b));
  const na = HandballCoachCoverage.normalizeCoachOsPrefs(a);
  const nb = HandballCoachCoverage.normalizeCoachOsPrefs(b);
  assertSetEqual(Object.keys(merged.escaloes),
    [...new Set([...Object.keys(na.escaloes), ...Object.keys(nb.escaloes)])],
    "coach: escaloes perdidos/duplicados");
  for (const key of Object.keys(merged.escaloes)) {
    const winner = (nb.escaloes[key]?.updatedAt || "") >
        (na.escaloes[key]?.updatedAt || "")
      ? nb.escaloes[key] : na.escaloes[key];
    assert.equal(merged.escaloes[key].objetivo, winner.objetivo,
      `coach ${key}: objectivo vencedor nao e o updatedAt maior`);
    const checkKeys = book => Object.entries(book.escaloes[key]?.habitChecks || {})
      .flatMap(([date, habits]) => Object.keys(habits).map(h => `${date}|${h}`));
    assertSetEqual(checkKeys(merged),
      [...new Set([...checkKeys(na), ...checkKeys(nb)])],
      `coach ${key}: habitChecks perdidos/duplicados`);
    for (const [date, habits] of Object.entries(merged.escaloes[key].habitChecks))
      for (const [habit, entry] of Object.entries(habits)) {
        const candidates = [na, nb]
          .map(book => book.escaloes[key]?.habitChecks?.[date]?.[habit])
          .filter(Boolean)
          .sort((x, y) => x.updatedAt.localeCompare(y.updatedAt));
        assert.equal(entry.done, candidates.at(-1).done,
          `coach ${key}: habitCheck vencedor nao e o updatedAt maior`);
      }
  }
  const globalWinner = nb.updatedAt > na.updatedAt ? nb : na;
  assert.equal(merged.accent, globalWinner.accent, "coach: accent global");
  assertCanonEqual(HandballCoachCoverage.mergeCoachOsPrefs(clone(b), clone(a)),
    merged, "coach: comutatividade");
  assertCanonEqual(
    HandballCoachCoverage.mergeCoachOsPrefs(clone(merged), clone(merged)),
    merged, "coach: idempotencia");
});

await property("organizacao-fusao", 0x55, 80, rng => {
  const { local, remote, deadClub, deadTeam, deadMembershipId } =
    genOrganizationPair(rng);
  const orgA = HandballOrganization.deriveOrganization(clone(local));
  const orgB = HandballOrganization.deriveOrganization(clone(remote));
  assert.ok(orgB.teams.some(t => t.id === deadTeam.id),
    "organizacao: pre-condicao, remoto stale traz a equipa apagada");
  const merged = HandballOrganization.mergeOrganization(clone(orgA), clone(orgB));
  const collections = ["countries", "seasons", "clubs", "teams", "memberships",
    "competitions", "phases", "participations"];
  for (const name of collections)
    assertNoDup(merged[name].map(r => r.id), `organizacao ${name} duplicado`);
  assertSetEqual(merged.teams.map(t => t.id),
    [...new Set([...orgA.teams, ...orgB.teams].map(t => t.id))]
      .filter(id => id !== deadTeam.id),
    "organizacao: equipas != uniao menos tombstone (perda ou ressurreicao)");
  assertSetEqual(merged.clubs.map(c => c.id),
    [...new Set([...orgA.clubs, ...orgB.clubs].map(c => c.id))]
      .filter(id => id !== deadClub.id),
    "organizacao: clubes != uniao menos tombstone");
  const membershipKey = m => `${m.cipa}|${m.teamEntityId}|${m.season || ""}`;
  assertSetEqual(merged.memberships.map(membershipKey),
    [...new Set([...orgA.memberships, ...orgB.memberships].map(membershipKey))]
      .filter(k => !k.startsWith("sint-atleta-apagada|")),
    "organizacao: memberships != uniao menos tombstone");
  assert.ok(!merged.memberships.some(m => m.id === deadMembershipId),
    "organizacao: membership apagada ressuscitou");
  assert.ok(merged.deleted.teams[deadTeam.id] &&
    merged.deleted.clubs[deadClub.id] &&
    merged.deleted.memberships[deadMembershipId],
    "organizacao: tombstones perdidos na fusao");
  assertSetEqual(merged.audit.map(r => r.id),
    ["audit-sint-partilhada", "audit-sint-local", "audit-sint-remota"],
    "organizacao: audit != uniao sem duplicados");
  const report = HandballOrganization.validateOrganization(merged);
  assert.ok(report.ok, `organizacao fundida invalida: ${report.errors.join("; ")}`);
  const canonOrg = org => {
    const canonical = HandballOrganization.canonicalOrganization(org);
    for (const name of [...collections, "escaloes", "audit", "fapTeams"])
      canonical[name] = [...(canonical[name] || [])]
        .sort((x, y) => String(x.id).localeCompare(String(y.id)));
    return canonical;
  };
  assertCanonEqual(canonOrg(HandballOrganization.mergeOrganization(
    clone(orgB), clone(orgA))), canonOrg(merged),
    "organizacao: comutatividade (canonica)");
  assertCanonEqual(canonOrg(HandballOrganization.mergeOrganization(
    clone(merged), clone(merged))), canonOrg(merged),
    "organizacao: idempotencia (canonica)");
});

await property("atleta-fusao", 0x66, 120, rng => {
  const newerSide = int(rng, 2);
  const a = genAthleteSide(rng, 0, newerSide);
  const b = genAthleteSide(rng, 1, newerSide);
  const merged = HandballFragments.mergeAthlete(clone(a), clone(b));
  const linkId = link => link.teamEntityId;
  // mergeAthlete: uniao de ligacoes, mas a mesma ligacao vem do lado com
  // atleta mais recente (LWW do atleta), nao da maior atualizadaEm.
  const liveLinks = new Map(), removedLinks = new Map();
  for (const side of [a, b].sort((x, y) =>
      x.updatedAt.localeCompare(y.updatedAt))) {
    for (const link of side.inscricoes) liveLinks.set(linkId(link), link);
    for (const link of side.inscricoesRemovidas) {
      const hit = removedLinks.get(linkId(link));
      if (!hit || link.removidaEm > hit.removidaEm)
        removedLinks.set(linkId(link), link);
    }
  }
  const expectedLive = [...liveLinks.entries()]
    .filter(([id, link]) => link.atualizadaEm >
      (removedLinks.get(id)?.removidaEm || ""))
    .map(([id]) => id);
  assertSetEqual((merged.inscricoes || []).map(linkId), expectedLive,
    "atleta: inscricoes != uniao menos removidas (perda ou ressurreicao)");
  for (const link of merged.inscricoes || [])
    assert.equal(link.numero, liveLinks.get(linkId(link)).numero,
      "atleta: inscricao vencedora nao e a do atleta mais recente");
  assertSetEqual((merged.inscricoesRemovidas || []).map(linkId),
    [...removedLinks.keys()].filter(id => !expectedLive.includes(id)),
    "atleta: inscricoesRemovidas retidas incorretas");
  assert.equal(merged.nomeCurto, `Atleta Sintetica lado${newerSide}`,
    "atleta: escalar vencedor nao e o updatedAt maior");
  assert.equal(merged.posicao, "Pivot",
    "atleta: posicao manual nao venceu a nao-manual");
  assert.equal(merged.posicaoOrigem, "manual");
  const noteKeys = [...new Set([...Object.keys(a.perfilNotas),
    ...Object.keys(b.perfilNotas)])];
  assertSetEqual(Object.keys(merged.perfilNotas || {}), noteKeys,
    "atleta: perfilNotas perdidas");
  for (const key of noteKeys) {
    const candidates = [a.perfilNotas[key], b.perfilNotas[key]].filter(Boolean)
      .sort((x, y) => x.updatedAt.localeCompare(y.updatedAt));
    assert.equal(merged.perfilNotas[key].texto, candidates.at(-1).texto,
      "atleta: nota vencedora nao e a updatedAt maior");
  }
  assertSetEqual(Object.keys(merged.objectivos || {}),
    [...new Set([...Object.keys(a.objectivos), ...Object.keys(b.objectivos)])],
    "atleta: objectivos perdidos");
  const canonAthlete = athlete => ({ ...athlete,
    inscricoes: [...(athlete.inscricoes || [])]
      .sort((x, y) => linkId(x).localeCompare(linkId(y))),
    inscricoesRemovidas: [...(athlete.inscricoesRemovidas || [])]
      .sort((x, y) => linkId(x).localeCompare(linkId(y))) });
  assertCanonEqual(canonAthlete(HandballFragments.mergeAthlete(clone(b), clone(a))),
    canonAthlete(merged), "atleta: comutatividade (conjuntos)");
  assertCanonEqual(canonAthlete(
    HandballFragments.mergeAthlete(clone(merged), clone(merged))),
    canonAthlete(merged), "atleta: idempotencia (conjuntos)");
});

await property("fragmentos-roundtrip-segunda-sync", 0x77, 36, async (rng, caso) => {
  const store = genFragmentStore(rng);
  const revision = 10 + caso;
  const built = await HandballFragments.buildFragments(clone(store), revision);
  assertNoDup(built.fragments.map(f => f.key), "fragmentos: chaves duplicadas");
  assertSetEqual(built.fragments.filter(f => f.kind === "jogo").map(f => f.key),
    store.games.map(g => `jogo:${g.id}`), "fragmentos: um fragmento por jogo");
  for (const fragment of built.fragments)
    assert.match(fragment.checksum, /^[0-9a-f]{64}$/,
      "fragmentos: checksum nao e sha256 hex");
  const manifest = await HandballFragments.buildManifest(
    built.fragments, revision, null, stamp(8700 + caso));
  const byKey = Object.fromEntries(built.fragments
    .map(f => [f.key, JSON.parse(f.content)]));
  const assembled = await HandballFragments.assembleFragments(manifest, byKey);

  // Jogos/eventos/atletas preservados exactamente (ordem e conteudo).
  assertCanonEqual(assembled.games, store.games,
    "roundtrip: jogos/eventos alterados ou perdidos");
  assert.equal(assembled.games.reduce((n, g) => n + g.events.length, 0),
    store.games.reduce((n, g) => n + g.events.length, 0),
    "roundtrip: total de eventos");
  const liveAtletas = Object.fromEntries(Object.entries(store.atletas)
    .filter(([cipa]) => !store.deletedAtletas[cipa]));
  assertCanonEqual(assembled.atletas, liveAtletas,
    "roundtrip: atletas vivas alteradas/perdidas ou apagada ressuscitou");
  assertCanonEqual(assembled.treinos, store.treinos, "roundtrip: treinos");
  assertCanonEqual(assembled.deletedGames, store.deletedGames,
    "roundtrip: tombstones de jogos");
  assertCanonEqual(assembled.deletedTreinos, store.deletedTreinos,
    "roundtrip: tombstones de treinos");
  assertCanonEqual(assembled.deletedAtletas, store.deletedAtletas,
    "roundtrip: tombstones de atletas");
  assert.ok(!assembled.games.some(g => g.id === "jogo-sint-apagado"),
    "roundtrip: jogo apagado ressuscitou");
  assertCanonEqual(assembled.playbook,
    HandballPlaybook.normalizePlaybook(store.playbook), "roundtrip: playbook");
  assertCanonEqual(assembled.recuperacao,
    HandballRecovery.normalizeRecovery(store.recuperacao),
    "roundtrip: recuperacao");
  assertCanonEqual(assembled.gestao,
    HandballGestao.normalizeGestao(store.gestao), "roundtrip: gestao");
  assertCanonEqual(assembled.coachOs,
    HandballCoachCoverage.normalizeCoachOsPrefs(store.coachOs),
    "roundtrip: coachOs");
  assertCanonEqual(assembled.organizacao.deleted, store.organizacao.deleted,
    "roundtrip: tombstones de organizacao");
  assertCanonEqual(assembled.organizacao.audit, store.organizacao.audit,
    "roundtrip: audit de organizacao");
  assert.ok(assembled.organizacao.manual.clubs
    .some(c => c.id === "clube:manual-sint-frag"),
    "roundtrip: clube manual perdido");
  assert.ok(!assembled.organizacao.teams
    .some(t => t.id === "equipa:manual-sint-apagada:senior-feminino"),
    "roundtrip: equipa apagada ressuscitou na organizacao");

  // Segunda sync: reconstruir a mesma store E reconstruir a store montada
  // (aparelho que descarregou) tem de dar diffFragments 0/0.
  for (const [label, candidate] of [["mesma store", store],
      ["store montada", assembled]]) {
    const rebuilt = await HandballFragments.buildFragments(
      clone(candidate), revision + 1);
    const diff = HandballFragments.diffFragments(rebuilt.fragments, manifest);
    assert.deepEqual(diff.changed.map(f => f.key), [],
      `segunda sync (${label}, caso ${caso}): fragmentos alterados`);
    assert.deepEqual(diff.removed.map(f => f.key), [],
      `segunda sync (${label}, caso ${caso}): fragmentos removidos`);
    assert.equal(diff.unchanged.length, manifest.fragments.length,
      `segunda sync (${label}, caso ${caso}): nem todos inalterados`);
  }
  // Variante incoerente presente+tombstone: o fragmento atletas exclui a
  // atleta (tombstone manda) e o meta mantem o tombstone.
  const incoherent = clone(store);
  incoherent.atletas["sint-atleta-apagada-presente"] = {
    cipa: "sint-atleta-apagada-presente", nomeCurto: "Atleta Sintetica Apagada",
    anoNascimento: "2001", updatedAt: stamp(8010), inscricoes: [] };
  const incoherentBuilt = await HandballFragments.buildFragments(
    incoherent, revision + 2);
  const atletasFragment = incoherentBuilt.fragments.find(f => f.key === "atletas");
  assert.ok(!("sint-atleta-apagada-presente" in atletasFragment.data.atletas),
    "fragmentos: atleta presente+tombstone entrou no fragmento atletas");
  const metaFragment = incoherentBuilt.fragments.find(f => f.key === "meta");
  assert.ok(metaFragment.data.deletedAtletas["sint-atleta-apagada-presente"],
    "fragmentos: tombstone de atleta perdido no meta");
});

await property("sync-inteligente-cobertura", 0x88, 160, rng => {
  const base = baseSyncStore();
  const local = clone(base), remote = clone(base);
  for (const [, mutate] of MUTATIONS) {
    if (rng() < 0.28) mutate(local, 0);
    if (rng() < 0.28) mutate(remote, 1);
  }
  const baseMap = HandballSmartSync.extractRecords(base);
  const localMap = HandballSmartSync.extractRecords(local);
  const remoteMap = HandballSmartSync.extractRecords(remote);
  const analysis = HandballSmartSync.analyseRecordChanges(
    { base: baseMap, local: localMap, remote: remoteMap });

  // Cobertura: nenhum registo divergente fica sem decisao nem conflito
  // (perda silenciosa), e nenhuma decisao/conflito se duplica.
  const decisionKeys = analysis.decisions.map(d => d.key);
  assertNoDup(decisionKeys, "sync: decisoes duplicadas");
  assertNoDup(analysis.conflicts.map(c => c.id), "sync: conflitos duplicados");
  const covered = new Set(decisionKeys);
  for (const conflict of analysis.conflicts) {
    assertNoDup(conflict.groupKeys, "sync: groupKeys duplicadas num conflito");
    for (const key of conflict.groupKeys) covered.add(key);
  }
  const allKeys = new Set([...baseMap.keys(), ...localMap.keys(),
    ...remoteMap.keys()]);
  for (const key of allKeys) {
    const lh = localMap.get(key)?.hash || "ausente";
    const rh = remoteMap.get(key)?.hash || "ausente";
    if (lh !== rh)
      assert.ok(covered.has(key),
        `sync: registo divergente sem decisao/conflito (perda silenciosa): ${key}`);
  }
  for (const decision of analysis.decisions) {
    const lh = localMap.get(decision.key)?.hash || "ausente";
    const rh = remoteMap.get(decision.key)?.hash || "ausente";
    if (decision.side !== "fundido")
      assert.ok([lh, rh].includes(decision.chosen?.hash || "ausente"),
        `sync: decisao ${decision.key} escolheu valor de nenhum dos lados`);
  }
  // Comutatividade da analise: trocar local/remoto escolhe os mesmos
  // valores e levanta os mesmos conflitos (so os rotulos de lado trocam).
  const swapped = HandballSmartSync.analyseRecordChanges({
    base: HandballSmartSync.extractRecords(base),
    local: HandballSmartSync.extractRecords(remote),
    remote: HandballSmartSync.extractRecords(local) });
  const chosenHashes = result => Object.fromEntries(
    result.decisions.map(d => [d.key, d.chosen?.hash || "ausente"]));
  assertCanonEqual(chosenHashes(swapped), chosenHashes(analysis),
    "sync: valores escolhidos mudam trocando os lados");
  assertSetEqual(swapped.conflicts.map(c => c.key),
    analysis.conflicts.map(c => c.key),
    "sync: conflitos mudam trocando os lados");
  // Idempotencia: analisar um lado contra si proprio nao conflita nem decide.
  const self = HandballSmartSync.analyseRecordChanges(
    { base: localMap, local: localMap, remote: localMap });
  assert.deepEqual([self.decisions.length, self.conflicts.length], [0, 0],
    "sync: auto-analise devia ser vazia");
  const converged = HandballSmartSync.analyseRecordChanges(
    { base: baseMap, local: localMap, remote: localMap });
  assert.equal(converged.conflicts.length, 0,
    "sync: lados convergidos nao podem conflitar");
});

// Apagar-vs-editar por dominio: conflito obrigatorio; apagar-vs-inalterado:
// tombstone propaga sem conflito e a decisao escolhe o apagamento (null).
const DELETE_EDIT_DOMAINS = [
  ["jogo", "delete-game", "edit-game", `jogo:${enc("jogo-sint-base-2")}`],
  ["atleta", "delete-athlete", "edit-athlete", `atleta:${enc("sint-atleta-1")}`],
  ["evento", "delete-event", "edit-event",
    `evento:${enc("jogo-sint-base-1|evento-sint-base-1")}`],
  ["treino", "delete-treino", "edit-treino",
    `treino:${enc("treino-sint-base-1")}`],
  ["jogada", "delete-play", "edit-play", `jogada:${enc("jogada-sint-base-0")}`],
  ["recuperacao", "delete-recovery", "edit-recovery",
    `recuperacao:${enc("rec-sint-base-0")}`],
  ["gestao-evento", "delete-gestao-event", "edit-gestao-event",
    `gestao-evento:${enc("gestao-evento-sint-base-1")}`],
  ["gestao-sessions", "delete-gestao-session", "edit-gestao-session",
    `gestao-sessions:${enc("gestao-sessao-sint-base-1")}`],
  ["organizacao-clubs", "org-delete-club", "org-edit-club",
    `organizacao-clubs:${enc("clube:manual-sint-2")}`],
  ["inscricao", "delete-inscricao", "edit-inscricao",
    `inscricao:${enc("sint-atleta-0|2026-27|equipa:sintetico-1:senior-feminino")}`]
];
await property("sync-apagar-vs-editar", 0x99,
  DELETE_EDIT_DOMAINS.length * 24, (rng, caso) => {
  const [domain, deleteOp, editOp, targetKey] =
    DELETE_EDIT_DOMAINS[caso % DELETE_EDIT_DOMAINS.length];
  const deleteSide = int(rng, 2);
  const base = baseSyncStore();
  const sides = [clone(base), clone(base)];
  mutationByName[deleteOp](sides[deleteSide], deleteSide);
  mutationByName[editOp](sides[1 - deleteSide], 1 - deleteSide);
  const analysis = analyseStores(base, sides[0], sides[1]);
  assert.ok(analysis.conflicts.some(c => c.groupKeys.includes(targetKey)),
    `${domain}: apagar-vs-editar sem conflito sobre ${targetKey} ` +
    `(conflitos: ${analysis.conflicts.map(c => c.key).join(", ") || "nenhum"})`);

  const unchangedSides = [clone(base), clone(base)];
  mutationByName[deleteOp](unchangedSides[deleteSide], deleteSide);
  const propagated = analyseStores(base, unchangedSides[0], unchangedSides[1]);
  assert.equal(propagated.conflicts.length, 0,
    `${domain}: apagar-vs-inalterado gerou conflito`);
  const decision = propagated.decisions.find(d => d.key === targetKey);
  assert.ok(decision && decision.chosen.value === null,
    `${domain}: tombstone nao propagou como decisao de apagamento`);
});

// Editar-vs-editar: mesmo campo conflita; campos disjuntos fundem os dois.
const EDIT_EDIT = [
  ["treino-nota", "edit-treino", "edit-treino", `treino:${enc("treino-sint-base-1")}`],
  ["jogada-notas", "edit-play", "edit-play", `jogada:${enc("jogada-sint-base-0")}`],
  ["gestao-titulo", "edit-gestao-event", "edit-gestao-event",
    `gestao-evento:${enc("gestao-evento-sint-base-1")}`],
  ["atleta-nome", "edit-athlete", "edit-athlete", `atleta:${enc("sint-atleta-1")}`],
  ["jogo-adversario", "edit-game", "edit-game", `jogo:${enc("jogo-sint-base-2")}`],
  ["recuperacao-sono", "edit-recovery", "edit-recovery",
    `recuperacao:${enc("rec-sint-base-0")}`],
  ["coach-objectivo", "coach-objetivo", "coach-objetivo",
    `coachos:${enc("senior")}`],
  ["organizacao-clube", "org-edit-club", "org-edit-club",
    `organizacao-clubs:${enc("clube:manual-sint-2")}`]
];
await property("sync-editar-vs-editar", 0xaa, EDIT_EDIT.length * 20,
  (rng, caso) => {
    const [label, opA, opB, targetKey] = EDIT_EDIT[caso % EDIT_EDIT.length];
    const base = baseSyncStore();
    const local = clone(base), remote = clone(base);
    mutationByName[opA](local, 0);
    mutationByName[opB](remote, 1);
    const analysis = analyseStores(base, local, remote);
    assert.ok(analysis.conflicts.some(c => c.groupKeys.includes(targetKey)),
      `${label}: mesmo campo editado dos dois lados sem conflito`);

    // Campos disjuntos do mesmo registo: funde sem conflito, com os dois.
    const disjoint = [
      ["treino", s => { s.treinos[0].nota = "Nota local sintetica"; },
        s => { s.treinos[0].local = "Local remoto sintetico"; },
        `treino:${enc("treino-sint-base-1")}`,
        v => v.nota === "Nota local sintetica" &&
          v.local === "Local remoto sintetico"],
      ["gestao-evento",
        s => { s.gestao.events[0].title = "Titulo local sintetico"; },
        s => { s.gestao.events[0].location = "Local remoto sintetico"; },
        `gestao-evento:${enc("gestao-evento-sint-base-1")}`,
        v => v.title === "Titulo local sintetico" &&
          v.location === "Local remoto sintetico"],
      ["atleta", s => { s.atletas["sint-atleta-1"].nomeCurto =
          "Atleta Sintetica Local"; },
        s => { s.atletas["sint-atleta-1"].anoNascimento = "2003"; },
        `atleta:${enc("sint-atleta-1")}`,
        v => v.nomeCurto === "Atleta Sintetica Local" &&
          v.anoNascimento === "2003"],
      ["jogo", s => { s.games[1].oppName = "Clube Sintetico 21"; },
        s => { s.games[1].jornada = "J09"; },
        `jogo:${enc("jogo-sint-base-2")}`,
        v => v.oppName === "Clube Sintetico 21" && v.jornada === "J09"]
    ][caso % 4];
    const [dLabel, editLocal, editRemote, dKey, checkValue] = disjoint;
    const dBase = baseSyncStore(), dLocal = clone(dBase), dRemote = clone(dBase);
    editLocal(dLocal); editRemote(dRemote);
    const dAnalysis = analyseStores(dBase, dLocal, dRemote);
    assert.equal(dAnalysis.conflicts.length, 0,
      `${dLabel}: campos disjuntos geraram conflito`);
    const decision = dAnalysis.decisions.find(d => d.key === dKey);
    assert.ok(decision && decision.side === "fundido" &&
      checkValue(decision.chosen.value),
      `${dLabel}: fusao de campos disjuntos perdeu um dos campos`);
  });

const total = [...stats.values()].reduce((n, x) => n + x, 0);
console.log(`teste-propriedades-sync OK: ${total} casos gerados ` +
  `(seed=0x${SEED.toString(16)}), ` +
  [...stats.entries()].map(([k, v]) => `${k}=${v}`).join(", "));
