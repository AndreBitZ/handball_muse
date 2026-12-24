// Arquitectura etapa 7: contratos de dados como suite propria, sem browser.
// Valida fronteiras que sync/restore/importacao dependem: schema futuro
// recusado, manifesto incompleto recusado, migracao idempotente e
// project/reconstruct sem perda de entidades.
import assert from "node:assert/strict";
import { HandballContracts as C } from "./app/js/00-contratos-dados.mjs?v=v8.114.0";
import { ctx } from "./app/js/contexto.mjs?v=v8.114.0";
import { HandballPlaybook as PB } from "./app/js/32-playbook.mjs?v=v8.114.0";
import { HandballPlaybookEfficacy as PBE } from "./app/js/33-playbook-eficacia.mjs?v=v8.114.0";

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


ok("contrato tempo real evento plantel campo minutos", () => {
  assert.equal(C.validateRealtimeEvent({id:"e1",equipa:"MinhaEquipa",numero:7,
    jogadora:"Atleta A",resultado:"Golo",t:60,parte:1}).ok,true);
  assert.equal(C.validateRealtimeEvent({equipa:"MinhaEquipa",resultado:"Golo"}).ok,false);
  assert.equal(C.validateRoster([[7,"Atleta A","A7"],[8,"Atleta B"]]).ok,true);
  assert.equal(C.validateRoster([[7,"Atleta A"],[7,"Atleta B"]]).ok,false);
  const game={id:"g1",events:[],rosters:{MinhaEquipa:[[7,"Atleta A","A7"]],"Adversário":[]},
    onCourtByTeam:{MinhaEquipa:["A7"],"Adversário":[]},
    minutesByCourt:{MinhaEquipa:{A7:60},"Adversário":{}},minutesByCipa:{A7:60}};
  assert.equal(C.validateCourtState(game).ok,true);
  assert.equal(C.validateCourtState({...game,
    onCourtByTeam:{MinhaEquipa:["fora"],"Adversário":[]}}).ok,false);
  assert.equal(C.validateGameMutation(game).ok,true);
});

ok("contratos bloco B relogio ciclo reconciliacao atleta posjogo store", () => {
  assert.equal(C.validateClockLifecycle({part:2,clockElapsed:1800,
    finished:true,clockStart:null}).ok,true);
  assert.equal(C.validateClockLifecycle({part:3,clockElapsed:1801,
    finished:true,clockStart:10}).ok,false);
  assert.equal(C.validateReconciliationState({reconciliacao:{decisoes:[
    {id:"d1",addedEventIds:[]},{id:"d1"}]}}).ok,false);
  const store={games:[{id:"g1",events:[],part:1,clockElapsed:0},
      {id:"g1",events:[]}],
    current:"ausente",activeGameId:"g1",
    atletas:{A7:{cipa:"A7",nomeCurto:"Atleta A"}},
    deletedAtletas:{A7:"2026-12-24T00:00:00Z"},
    treinos:[],posjogo:{games:{g1:{videoOffsets:{1:-1}}}}};
  assert.equal(C.validateAthleteMutation(store,"A7").ok,false);
  assert.equal(C.validatePostgameMutation(store,"g1").ok,false);
  const report=C.validateStoreMutation(store);
  assert.equal(report.ok,false);
  assert.match(report.errors.join(" "),/duplicado/);
  assert.match(report.errors.join(" "),/current/);
  assert.match(report.errors.join(" "),/tombstone/);
});

ok("transaccoes bloco B sucesso rollback erros antigos e historico limpo", () => {
  const game={id:"g1",events:[],part:1,clockElapsed:0,finished:false,
    reconciliacao:{decisoes:[]}};
  const store={games:[game],current:"g1",activeGameId:"g1",
    atletas:{A7:{cipa:"A7",nomeCurto:"Atleta A"}},deletedAtletas:{},
    treinos:[],posjogo:{games:{}}};
  ctx.store=store;ctx.game=game;
  const before=ctx.getCentralState().domain.revision;
  ctx.mutateGame(ctx.domainActions.CLOCK_CHANGED,g=>{g.clockElapsed=60;},
    {validate:"lifecycle",snapshot:false});
  assert.equal(game.clockElapsed,60);
  assert.throws(()=>ctx.mutateGame(
    ctx.domainActions.GAME_LIFECYCLE_CHANGED,g=>{
      g.finished=true;g.clockStart=123;
    },{validate:"lifecycle"}),/Contrato recusou/);
  assert.equal(game.finished,false);
  assert.equal(game.clockStart,undefined);
  ctx.mutateStore(ctx.domainActions.ATHLETE_UPDATED,s=>{
    s.atletas.A7.posicao="Ponta Esq";
  },{validate:"athlete",focus:{athleteKey:"A7"},snapshotKeys:["atletas"]});
  assert.equal(store.atletas.A7.posicao,"Ponta Esq");
  assert.throws(()=>ctx.mutateStore(ctx.domainActions.ATHLETE_REMOVED,s=>{
    s.deletedAtletas.A7="2026-12-24T00:00:00Z";
  },{validate:"athlete",focus:{athleteKey:"A7"},
    snapshotKeys:["deletedAtletas"]}),/tombstone/);
  assert.deepEqual(store.deletedAtletas,{});
  assert.equal(ctx.mutateStore(ctx.domainActions.STORE_IMPORTED,s=>{
    s.current="g1";return false;
  },{snapshotKeys:["current"]}),false);
  assert.equal(ctx.store,store);
  // Erro legado pre-existente nao bloqueia mutacao alheia; erro novo sim.
  store.games.push({id:"g1",events:[]});
  ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,s=>{
    s.minhaEquipa="Equipa A";
  },{snapshotKeys:["minhaEquipa"]});
  assert.equal(store.minhaEquipa,"Equipa A");
  store.games.pop();
  const history=JSON.stringify(ctx.centralState.actionHistory());
  const last=JSON.stringify(ctx.getCentralState().domain.lastMutation);
  assert.equal(history.includes("A7"),false);
  assert.equal(last.includes("A7"),false);
  assert.ok(ctx.getCentralState().domain.revision>before);
});

ok("replaceStore bloco B valida antes de adoptar importar restaurar", () => {
  const current=ctx.store;
  const invalid={games:[{id:"g2",events:[]},{id:"g2",events:[]}],
    current:"g2",atletas:{},treinos:[],posjogo:{games:{}}};
  assert.throws(()=>ctx.replaceStore(
    ctx.domainActions.STORE_RESTORED,invalid),/duplicado/);
  assert.equal(ctx.store,current);
  const next={games:[{id:"g2",events:[],part:1,clockElapsed:0}],
    current:"g2",activeGameId:null,atletas:{},treinos:[],
    posjogo:{games:{}}};
  assert.equal(ctx.replaceStore(ctx.domainActions.STORE_ADOPTED,next),next);
  assert.equal(ctx.store,next);
  ctx.mutateStore(ctx.domainActions.STORE_IMPORTED,s=>{s.current="g2";},
    {snapshotKeys:["current"]});
  assert.equal(ctx.store,next);
});


ok("playbook etapa1 vazio sem dados embutidos e ambito completo",()=>{
  assert.deepEqual(PB.emptyPlaybook(),{version:1,plays:[],deletedPlays:{}});
  const play={id:"p1",name:"Jogada A",team:"Equipa A",season:"2026/27",
    escalao:"Sénior Feminino",phase:"ofensiva",system:"3:3",
    variants:[{id:"v1",name:"Variante 1"}],notes:"",active:true,
    createdAt:"2026-12-24T00:00:00Z",updatedAt:"2026-12-24T00:00:00Z"};
  const book=PB.upsertPlay(PB.emptyPlaybook(),play);
  assert.equal(book.plays[0].season,"2026-27");
  assert.equal(C.validatePlaybook(book).ok,true);
  assert.match(PB.playValidationErrors({...play,id:"p2",name:" jogada a "},book).join(" "),/Já existe/);
  assert.match(PB.playValidationErrors({...play,id:"p3",name:"Outra",phase:"ataque"},book).join(" "),/Fase/);
  assert.match(PB.playValidationErrors({...play,id:"p4",name:"Outra",season:"26-27"},book).join(" "),/Época/);
  assert.equal(C.validatePlaybook({version:1,plays:[play,play],deletedPlays:{}}).ok,false);
});

ok("playbook merge dois aparelhos tombstone e edicao posterior",()=>{
  const base={id:"p1",name:"Jogada A",team:"Equipa A",season:"2026-27",
    escalao:"Sénior Feminino",phase:"defensiva",system:"6:0",variants:[],
    notes:"",active:true,createdAt:"2026-12-24T00:00:00Z",
    updatedAt:"2026-12-24T10:00:00Z"};
  const local=PB.removePlay(PB.upsertPlay(PB.emptyPlaybook(),base,"2026-12-24T10:00:00Z"),"p1",
    "2026-12-24T11:00:00Z");
  const remote=PB.upsertPlay(PB.emptyPlaybook(),base,"2026-12-24T10:00:00Z");
  assert.equal(PB.mergePlaybook(local,remote).plays.length,0);
  const edited=PB.upsertPlay(PB.emptyPlaybook(),
    {...base,notes:"nova"},"2026-12-24T12:00:00Z");
  const merged=PB.mergePlaybook(local,edited);
  assert.equal(merged.plays.length,1);
  assert.equal(merged.plays[0].notes,"nova");
  assert.equal(merged.deletedPlays.p1,undefined);
});

ok("playbook opcoes ao vivo filtram equipa epoca escalao activas variantes",()=>{
  const mk=(id,team,season,escalao,active=true)=>({id,name:"Jogada "+id,team,season,
    escalao,phase:"ofensiva",system:"3:3",variants:[{id:"v-"+id,name:"Var "+id}],
    notes:"",active,createdAt:"2026-12-24T00:00:00Z",updatedAt:"2026-12-24T00:00:00Z"});
  const book={version:1,deletedPlays:{},plays:[
    mk("a","Equipa A","2026-27","Sénior Feminino"),
    mk("b","Equipa B","2026-27","Sénior Feminino"),
    mk("c","Equipa C","2026-27","Sénior Feminino"),
    mk("d","Equipa A","2025-26","Sénior Feminino"),
    mk("e","Equipa A","2026-27","Sub18 Feminino"),
    mk("f","Equipa A","2026-27","Sénior Feminino",false)]};
  const options=PB.playOptionsForGame(book,{teamName:"Equipa A",oppName:"Equipa B",
    season:"2026-27",escalao:"Sénior Feminino"});
  assert.deepEqual(options.map(o=>o.playId+":"+o.variantId),
    ["a:","a:v-a","b:","b:v-b"]);
});

ok("playbook etapa2 eficacia por posse ambas equipas 7m situacao cortes",()=>{
  const ref=(id,label,phase,system,team,variantId="")=>({jogada:label,jogadaId:id,
    jogadaVarianteId:variantId,jogadaFase:phase,jogadaSistema:system,jogadaEquipa:team});
  const game={id:"g-pb",finished:true,teamName:"Equipa A",oppName:"Equipa B",
    season:"2026-27",escalao:"Sénior Feminino",events:[
    {id:"e1",t:60,parte:1,equipa:"MinhaEquipa",resultado:"7m",situacao:"Igualdade",
      ...ref("p1","Jogada A","ofensiva","3:3","Equipa A","v1")},
    {id:"e2",t:70,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"7m",
      situacao:"Superioridade",...ref("p1","Jogada A","ofensiva","3:3","Equipa A","v1")},
    {id:"e3",t:120,parte:1,equipa:"Adversário",resultado:"Golo",tipo:"Penetração",
      zona:"Centro",situacao:"Igualdade",...ref("p2","Jogada B","ofensiva","3:3","Equipa B")},
    {id:"e4",t:180,parte:1,equipa:"MinhaEquipa",resultado:"Perda Bola",
      situacao:"Igualdade",...ref("p1","Jogada A","ofensiva","3:3","Equipa A","v1")},
    {id:"e5",t:240,parte:1,equipa:"Adversário",resultado:"Defesa",tipo:"9m",
      zona:"Centro",situacao:"Inferioridade",
      ...ref("p3","Defesa A","defensiva","6:0","Equipa A")},
    {id:"e6",t:300,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"CA1",situacao:"Igualdade"}
  ]};
  const clips=[{id:"c1",status:"confirmado",eventIds:["e1","e2"],possessionId:1},
    {id:"c2",status:"proposto",eventIds:["e5"]},
    {id:"c3",status:"rejeitado",eventIds:["e3"]}];
  const st=PBE.playbookGameStats(game,clips);
  const a=st.rows.find(r=>r.playId==="p1"), b=st.rows.find(r=>r.playId==="p2"),
    d=st.rows.find(r=>r.playId==="p3");
  assert.equal(st.possesTotal,5); assert.equal(st.possesLigadas,4);
  assert.equal(a.posses,2); assert.equal(a.golos,1); assert.equal(a.perdas,1);
  assert.equal(a.seteGanhos,1); assert.equal(a.seteGolos,1); assert.equal(a.seteRemates,1);
  assert.ok(Math.abs(a.xg-0.74)<1e-9); assert.equal(a.rematesComXg,1);
  assert.equal(a.situacoes.Superioridade,1); assert.equal(a.situacoes.Igualdade,1);
  assert.equal(a.cortes,1); assert.equal(a.cortesConfirmados,1);
  assert.equal(b.posses,1); assert.equal(b.golos,1); assert.equal(b.cortes,0);
  assert.equal(d.side,"MinhaEquipa"); assert.equal(d.posses,1);
  assert.equal(d.golos,0); assert.equal(d.remates,1); assert.equal(d.cortes,1);
  assert.equal(st.totals.MinhaEquipa.possesLigadas,3);
  assert.equal(st.totals["Adversário"].possesLigadas,1);
  assert.equal(st.confronto.golos,0);
  const html=PBE.playbookStatsHtml(game,clips);
  assert.match(html,/Playbook — eficácia por jogada/);
  assert.match(html,/xG total 0,74 \(n=1 remates/);
  assert.match(html,/7m ganhos 1/);
  const agg=PBE.playbookAggregateStats([game,{...game,id:"g-teste",teste:true}],
    {"g-pb":clips});
  assert.equal(agg.jogos,1);
  assert.equal(agg.rows.find(r=>r.playId==="p1").posses,2);
});

console.log(n + "/" + n + " testes contratos OK");
