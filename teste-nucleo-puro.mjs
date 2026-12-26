// Arquitectura etapa 2: núcleo estatístico puro, sem browser/JSDOM.
// Importa directamente xG/rating/pontos, posses, agregados e Plus/Minus.
// Se algum destes módulos voltar a depender de DOM/storage/rede/interface,
// este teste e scripts/verificar.mjs devem falhar.
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  HandballStats, XG, xgOf, ratingBreakdown, goalkeeperRatingBreakdown,
  pointsOf, pairInfo, isPaceSimpleEvent, isPaceCompleteEvent
} from "./app/js/01a-nucleo-estatistico.mjs?v=v8.125.0";
import { HandballPossessions } from "./app/js/12-etapa4-posses.mjs?v=v8.125.0";
import { aggregateGames, pointsOf as aggregatePointsOf } from "./app/js/14-fase4-core.mjs?v=v8.125.0";
import { HandballPlusMinus } from "./app/js/19-plus-minus.mjs?v=v8.125.0";
import { HandballCentralState } from "./app/js/00c-estado-central.mjs?v=v8.125.0";
import { HandballAdapters, CloudFilesAdapter, OfficialDataAdapter, HostedVideoAdapter, AiHelperAdapter } from "./app/js/00e-adaptadores.mjs?v=v8.125.0";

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
  const team = Object.values(agg.teams).find(t=>t.name==="Equipa A");
  assert.equal(team.goals, 1);
  assert.equal(team.shots, 1);
  assert.ok(close(team.xg, 0.74));
  const player = Object.values(agg.players).find(pl=>pl.cipa==="A7");
  assert.equal(player.goals, 1);
  assert.match(player.teamEntityId, /^equipa:/);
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

ok("adaptadores etapa6: Drive/FAP/YouTube/Nvidia isolados e comportamento igual", () => {
  assert.deepEqual(Object.keys(HandballAdapters), ["cloud", "official", "hostedVideo", "ai"]);
  assert.equal(HandballAdapters.cloud, CloudFilesAdapter);
  assert.match(CloudFilesAdapter.mediaUrl("a/b"), /files\/a%2Fb\?alt=media$/);
  assert.match(CloudFilesAdapter.uploadUrl(null, "id,name"), /uploadType=multipart&fields=id%2Cname$/);
  assert.equal(CloudFilesAdapter.isVideoHost("https://drive.google.com/file/x"), true);
  assert.equal(OfficialDataAdapter.safeImageUrl("https://portal.fpa.pt/foto.jpg"), "https://portal.fpa.pt/foto.jpg");
  assert.equal(OfficialDataAdapter.safeImageUrl("https://exemplo.pt/foto.jpg"), "");
  assert.equal(OfficialDataAdapter.escalaoKey("Sub18 Feminino"), "sub18");
  assert.equal(OfficialDataAdapter.escalaoKey("Sub16 Feminino"), null);
  const parsed = HostedVideoAdapter.parse("https://youtu.be/abcDEF123_-?list=PLabcDEF123");
  assert.equal(parsed.videoId, "abcDEF123_-");
  assert.equal(HostedVideoAdapter.timestampUrl(parsed.url, 65), parsed.url + "&t=65");
  assert.match(HostedVideoAdapter.embedUrl(parsed.videoId, 5, { autoplay: true }),
    /enablejsapi=1.*start=5.*autoplay=1/);
  assert.equal(HostedVideoAdapter.parse("https://exemplo.pt/watch?v=abcDEF123"), null);
  assert.equal(AiHelperAdapter.isBridgeOrigin(AiHelperAdapter.helperBase), true);
  assert.equal(AiHelperAdapter.bridgeOrigin({ origin: "https://exemplo.pt" }), "");
  assert.ok(AiHelperAdapter.defaultModel.includes("nemotron"));
  // Bloco E: globais/protocolo do fornecedor so no adaptador.
  const calls = [];
  const env = {
    google: {accounts:{oauth2:{initTokenClient:o=>({options:o})}},
      picker:{PickerBuilder:class{}, DocsView:class{setIncludeFolders(){return this}setSelectFolderEnabled(){return this}setMimeTypes(m){calls.push(m);return this}},
        ViewId:{DOCS:"docs"}, Action:{LOADED:"loaded"}}},
    gapi:{load:(name,options)=>calls.push(name)}
  };
  assert.equal(CloudFilesAdapter.isIdentityReady(env), true);
  assert.equal(CloudFilesAdapter.isPickerReady(env), true);
  assert.equal(CloudFilesAdapter.createTokenClient(env,{scope:"x"}).options.scope, "x");
  CloudFilesAdapter.loadPicker(env,{}); CloudFilesAdapter.createFolderView(env);
  assert.deepEqual(calls, ["picker", CloudFilesAdapter.folderMimeType]);
  assert.equal(CloudFilesAdapter.pickerAction(env,"LOADED"), "loaded");
  assert.match(CloudFilesAdapter.folderQuery("handballmuse"), /mimeType = 'application\/vnd\.google-apps\.folder'/);
  assert.equal(HostedVideoAdapter.isPlayerOrigin("https://www.youtube-nocookie.com"), true);
  assert.equal(HostedVideoAdapter.isPlayerOrigin("https://exemplo.pt"), false);
  assert.deepEqual(JSON.parse(HostedVideoAdapter.playerCommand("seekTo",[5,true])),
    {event:"command",func:"seekTo",args:[5,true]});
  assert.equal(AiHelperAdapter.isDeprecatedModel("meta/llama-3.2-11b-vision"), true);
  const collection = {actualizado:"2026-12-21", escaloes:{senior:{equipas:[{nome:"A",plantel:[{cipa:"1"}]}],
    jogos:[{data:"2026-12-20"}], calendario:[{data:"2027-01-09",golosCasa:null}], classificacao:[{}]}}};
  const report = OfficialDataAdapter.validateCollection(collection);
  assert.equal(report.ok, true); assert.equal(report.season, "2026-27");
  assert.deepEqual(report.counts, {escaloes:1,equipas:1,atletas:1,jogos:1,calendario:1,classificacao:1});
  assert.equal(OfficialDataAdapter.calendarCount(collection), 1);
  assert.ok(OfficialDataAdapter.score(collection) > 0);
  assert.equal(OfficialDataAdapter.validateCollection({escaloes:{sub16:{}}}).ok, false);
  assert.equal(OfficialDataAdapter.validateCollection({ref:"fap.json"}).ok, true);
});
{
  let seen = null;
  const res = await CloudFilesAdapter.request({
    url: CloudFilesAdapter.mediaUrl("x"), token: "token-teste",
    fetchImpl: async (url, options) => { seen = { url, options }; return { ok: true }; }
  });
  assert.equal(res.ok, true);
  assert.equal(seen.options.headers.Authorization, "Bearer token-teste");
  n++; console.log("ok - adaptador Drive: transporte injectavel com token");
}

console.log(n + "/" + n + " testes núcleo puro OK");
