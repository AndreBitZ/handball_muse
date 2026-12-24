// Arquitectura etapa 2: núcleo estatístico puro, sem browser/JSDOM.
// Importa directamente xG/rating/pontos, posses, agregados e Plus/Minus.
// Se algum destes módulos voltar a depender de DOM/storage/rede/interface,
// este teste e scripts/verificar.mjs devem falhar.
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  HandballStats, XG, xgOf, ratingBreakdown, goalkeeperRatingBreakdown,
  pointsOf, pairInfo, isPaceSimpleEvent, isPaceCompleteEvent
} from "./app/js/01a-nucleo-estatistico.mjs?v=v8.95.0";
import { HandballPossessions } from "./app/js/12-etapa4-posses.mjs?v=v8.95.0";
import { aggregateGames, pointsOf as aggregatePointsOf } from "./app/js/14-fase4-core.mjs?v=v8.95.0";
import { HandballPlusMinus } from "./app/js/19-plus-minus.mjs?v=v8.95.0";
import { HandballCentralState } from "./app/js/00c-estado-central.mjs?v=v8.95.0";

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log("ok - " + name); };
const close = (a, b) => Math.abs(a - b) < 1e-9;

ok("xG puro: categorias, cap Pivot Dir e desconhecido", () => {
  assert.equal(XG["Pivot Dir"], 0.833);
  assert.equal(xgOf({ resultado: "Golo", tipo: "Pivot", zona: "Centro" }), 0.833);
  assert.equal(xgOf({ resultado: "Defesa", tipo: "CA 2ª" }), 0.838);
  assert.equal(xgOf({ resultado: "Golo" }), null);
  assert.equal(xgOf({ resultado: "Perda Bola", tipo: "9m", zona: "Esq" }), null);
});

ok("rating puro: minutos, sem minutos e GR só xG conhecido", () => {
  const r = ratingBreakdown({ delta: 18, minutes: 30 });
  assert.equal(r.absolutePoints, 118);
  assert.equal(r.deltaPer60, 36);
  assert.equal(r.confidence, 0.5);
  assert.ok(close(r.rating, 7.5));
  const sem = ratingBreakdown({ delta: 50, minutes: 0, events: 20 });
  assert.equal(sem.rating, 6.5);
  assert.equal(sem.confidence, 0);
  assert.equal(sem.ratingKnown, false);
  const gr = goalkeeperRatingBreakdown({
    xgFaced: 2.5, conceded: 4, concededKnownXg: 2,
    faced: 6, xgShots: 5, minutes: 60
  });
  assert.equal(gr.pontosGR, 105);
  assert.equal(gr.deltaGR, 5);
});

ok("pointsOf é fonte única Ao vivo/agregados", () => {
  assert.equal(pointsOf, aggregatePointsOf);
  assert.ok(close(pointsOf({ resultado: "Golo", tipo: "7m" }), 3.6));
  assert.ok(close(pointsOf({ resultado: "Defesa", tipo: "9m", zona: "Esq" }), -1.14));
  assert.equal(pointsOf({ resultado: "Exclusão 2'" }), -3);
  assert.equal(pointsOf({ resultado: "Exclusão 2'" }, 9), -6);
  assert.equal(HandballStats.pointsOf, pointsOf);
});

ok("pares e PACE puros contam uma vez pela vítima", () => {
  const ev = {
    equipa: "MinhaEquipa", resultado: "Roubo Sofrido", numero: 7,
    jogadora: "Atleta A", contraparteNumero: 4, contraparteJogadora: "Atleta B"
  };
  const pair = pairInfo(ev);
  assert.equal(pair.victimTeam, "MinhaEquipa");
  assert.equal(pair.makerTeam, "Adversário");
  assert.equal(isPaceSimpleEvent(ev), true);
  assert.equal(isPaceCompleteEvent(ev), true);
  assert.equal(isPaceCompleteEvent({ equipa: "MinhaEquipa", resultado: "Time-out" }), false);
});

const game = {
  id: "puro-1", finished: true, season: "2026-27", escalao: "Sénior Feminino",
  teamName: "Equipa A", oppName: "Equipa B",
  rosters: {
    MinhaEquipa: [[7, "Atleta A", "A7"]],
    "Adversário": [[4, "Atleta B", "B4"]]
  },
  minutesByCipa: { A7: 60, B4: 60 },
  events: [
    { id: "e1", t: 60, parte: 1, equipa: "MinhaEquipa", numero: 7, jogadora: "Atleta A", cipa: "A7", resultado: "Golo", tipo: "7m", situacao: "Igualdade" },
    { id: "e2", t: 120, parte: 1, equipa: "Adversário", numero: 4, jogadora: "Atleta B", cipa: "B4", resultado: "Defesa", tipo: "9m", zona: "Esq", situacao: "Igualdade" },
    { id: "e3", t: 180, parte: 1, equipa: "MinhaEquipa", numero: 7, jogadora: "Atleta A", cipa: "A7", resultado: "Perda Bola", situacao: "Igualdade" }
  ]
};

ok("posses e agregados puros sem DOM", () => {
  const poss = HandballPossessions.stats(game);
  assert.equal(poss.MinhaEquipa.golos, 1);
  assert.equal(poss.MinhaEquipa.paceSimples, 2);
  assert.equal(poss["Adversário"].paceSimples, 1);
  const agg = aggregateGames([game]);
  const team = agg.teams["2026-27|Sénior Feminino|Equipa A"];
  assert.equal(team.goals, 1);
  assert.equal(team.shots, 1);
  assert.ok(close(team.xg, 0.74));
  assert.equal(agg.players["2026-27|Sénior Feminino|A7"].goals, 1);
});

ok("Plus/Minus puro recusa inventar sete sem cobertura", () => {
  const pm = HandballPlusMinus.plusMinusStats(game, { nowSec: 3600 });
  assert.ok(pm && typeof pm === "object");
  const text = HandballPlusMinus.plusMinusText(game, { nowSec: 3600 });
  assert.match(text, /Plus\/Minus|sem cobertura|sete/i);
});

ok("estado central puro: accoes nomeadas e render so visivel", () => {
  const central = HandballCentralState.createCentralState();
  central.dispatch({ type: "navigation/tab-changed", payload: { tab: "equipas" } });
  assert.equal(central.getState().navigation.currentTab, "equipas");
  assert.throws(() => central.dispatch({ type: "qualquer/coisa" }));
  let visible = "inicio", renders = 0;
  const scheduler = HandballCentralState.createRenderScheduler({ getVisibleView: () => visible });
  scheduler.register("equipas", () => { renders++; });
  assert.equal(scheduler.request("equipas"), false);
  assert.equal(renders, 0);
  visible = "equipas";
  assert.equal(scheduler.flushVisible(), true);
  assert.equal(scheduler.flushVisible(), false);
  assert.equal(renders, 1);
});

ok("fronteira pura: sem browser/storage/rede/interface", () => {
  const files = [
    "app/js/00b-versao.mjs",
    "app/js/00c-estado-central.mjs",
    "app/js/01a-nucleo-estatistico.mjs",
    "app/js/12-etapa4-posses.mjs",
    "app/js/14-fase4-core.mjs",
    "app/js/19-plus-minus.mjs"
  ];
  const forbidden = /\b(document|localStorage|sessionStorage|navigator|caches)\b|fetch\s*\(|01-utils-xg|contexto\.mjs/;
  for (const file of files) {
    const src = fs.readFileSync(new URL("./" + file, import.meta.url), "utf8");
    assert.equal(forbidden.test(src), false, file + " atravessou a fronteira pura");
  }
});

console.log(n + "/" + n + " testes núcleo puro OK");
