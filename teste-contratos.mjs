// Arquitectura etapa 7: contratos de dados como suite propria, sem browser.
// Valida fronteiras que sync/restore/importacao dependem: schema futuro
// recusado, manifesto incompleto recusado, migracao idempotente e
// project/reconstruct sem perda de entidades.
import assert from "node:assert/strict";
import { HandballContracts as C } from "./app/js/00-contratos-dados.mjs?v=v8.135.0";
import { ctx } from "./app/js/contexto.mjs?v=v8.135.0";
import { HandballPlaybook as PB } from "./app/js/32-playbook.mjs?v=v8.135.0";
import { HandballPlaybookEfficacy as PBE } from "./app/js/33-playbook-eficacia.mjs?v=v8.135.0";
import { HandballPlaybookTendencies as PBT } from "./app/js/34-playbook-tendencias.mjs?v=v8.135.0";
import { HandballCoachOs as COS } from "./app/js/35-coach-os.mjs?v=v8.135.0";
import { HandballRecovery as REC } from "./app/js/36-recuperacao.mjs?v=v8.135.0";
import { HandballCoachCoverage as COV } from "./app/js/37-coach-os-cobertura.mjs?v=v8.135.0";
import { HandballOrganization as ORG } from "./app/js/38-organizacao-equipas.mjs?v=v8.135.0";
import { HandballGestao as G } from "./app/js/39-gestao.mjs?v=v8.135.0";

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


ok("playbook etapa3 tendencias adversaria sistema zona atleta momento amostras",()=>{
  const ref={jogada:"Jogada B",jogadaId:"pb",jogadaVarianteId:"",
    jogadaFase:"ofensiva",jogadaSistema:"3:3",jogadaEquipa:"Equipa B"};
  const shots=(prefix,n,side,extra)=>Array.from({length:n},(_,i)=>({
    id:prefix+i,t:60+i*60,parte:1,equipa:side,
    resultado:i%2?"Defesa":"Golo",situacao:"Igualdade",...extra}));
  const g1={id:"g-t1",date:"2026-12-01",finished:true,teamName:"Equipa A",
    oppName:"Equipa B",season:"2026-27",escalao:"Sénior Feminino",events:[
    ...shots("b",12,"Adversário",{numero:7,jogadora:"Ana",tipo:"Penetração",
      zona:"Centro",sistemaDefensivo:"6-0",...ref}),
    ...shots("c",8,"Adversário",{numero:9,jogadora:"Bea",tipo:"Ponta",
      zona:"Esq",sistemaDefensivo:"5-1",parte:2,situacao:"Superioridade"}),
    ...shots("a",10,"MinhaEquipa",{numero:4,jogadora:"Cata",tipo:"9m",
      zona:"Centro",sistemaDefensivo:"6-0"}),
    {id:"loss",t:1500,parte:1,equipa:"Adversário",numero:7,jogadora:"Ana",
      resultado:"Perda Bola",situacao:"Igualdade"}]};
  // Bea shots need part 2 / situation: shots() defaults are overridden by extra.
  const g2={id:"g-t2",date:"2026-12-08",finished:true,teamName:"Equipa B",
    oppName:"Equipa A",season:"2026-27",escalao:"Sénior Feminino",events:
    shots("d",4,"MinhaEquipa",{numero:null,jogadora:"",tipo:"",zona:""})};
  const clips=[{id:"c1",kind:"posse",status:"confirmado",eventIds:["b0","b1"],
      possessionId:1,startSeconds:100,endSeconds:130,team:"Adversário",
      defendingTeam:"MinhaEquipa",system:"6-0",type:"Penetração",zone:"Centro",
      situation:"Igualdade",part:1,eventGameSecond:60,playId:"pb",
      playLabel:"Jogada B",playTeam:"Equipa B",
      athlete:{numero:7,nome:"Ana"},athleteTeam:"Adversário"},
    {id:"c2",kind:"evento",status:"proposto",eventIds:["b0"],possessionId:1,
      startSeconds:105,endSeconds:120,team:"Adversário",system:"6-0",
      playId:"pb",playLabel:"Jogada B",playTeam:"Equipa B"},
    {id:"c3",kind:"evento",status:"rejeitado",eventIds:["c0"],
      startSeconds:200,endSeconds:220,team:"Adversário",system:"5-1",
      type:"Ponta",zone:"Esq"},
    {id:"c4",kind:"evento",status:"proposto",eventIds:["c1"],
      startSeconds:300,endSeconds:325,team:"Adversário",
      defendingTeam:"MinhaEquipa",system:"5-1",type:"Ponta",zone:"Esq",
      situation:"Superioridade",part:2,eventGameSecond:1900,
      athlete:{numero:9,nome:"Bea"},athleteTeam:"Adversário"}];
  const opts={clipsByGame:{"g-t1":{clips,
    videoUrl:"https://www.youtube.com/watch?v=abc123"}}};
  const st=PBT.opponentTendencies([g1,g2,{...g1,id:"g-teste",teste:true}],
    "Equipa B",opts);
  assert.equal(st.totals.jogos,2);
  assert.equal(st.totals.remates,24);
  assert.equal(st.dimensions.sistemaAtaque.rows[0].label,"Contra 6-0");
  assert.equal(st.dimensions.sistemaAtaque.rows[0].remates,12);
  assert.equal(st.dimensions.sistemaAtaque.denominadorRemates,24);
  assert.equal(st.dimensions.sistemaDefesa.rows[0].label,"6-0");
  assert.equal(st.dimensions.sistemaDefesa.rows[0].remates,10);
  assert.equal(st.dimensions.zona.rows[0].label,"Penetração Centro");
  assert.equal(st.dimensions.atleta.rows[0].label,"7 Ana");
  assert.equal(st.dimensions.atleta.rows[0].perdas,1);
  assert.ok(st.dimensions.sistemaAtaque.rows
    .some(r=>r.label==="Sistema sem registo"&&r.remates===4));
  assert.ok(st.dimensions.situacao.rows
    .some(r=>r.label==="Superioridade"&&r.remates===8));
  assert.ok(st.dimensions.bloco.rows.length>=2);
  assert.equal(st.jogadas[0].label,"Jogada B");
  assert.equal(st.jogadas[0].posses,12);
  assert.ok(st.highlights.some(h=>h.dimension==="zona"));
  assert.ok(st.highlights.some(h=>h.dimension==="jogada"));
  const playList=st.playlists.find(p=>p.kind==="jogada");
  assert.equal(playList.total,1); // posse+evento mesmo lance, 1x
  assert.equal(playList.confirmados,1);
  assert.match(playList.clips[0].youtubeUrl,/t=100/);
  assert.equal(st.playlists.filter(p=>p.kind==="zona").length,2);
  assert.ok(st.playlists.filter(p=>p.kind==="zona").every(p=>p.total===1));
  assert.ok(!st.playlists.some(p=>p.clips.some(c=>c.clipId==="c3")));
  const html=PBT.opponentTendenciesHtml([g1,g2],"Equipa B",opts);
  assert.match(html,/Sistema defensivo dela/);
  assert.match(html,/Playlists de vídeo por jogada e tendência/);
  assert.match(html,/12\/24 remates/);
  assert.match(PBT.opponentTendenciesText([g1,g2],"Equipa B",opts),
    /Playlist Jogada · Jogada B/);
  const small=PBT.opponentTendencies([g2],"Equipa B",{});
  assert.equal(small.highlights.length,0);
  assert.equal(small.amostra,"muito pequena");
});

ok("coach os etapa1 proximo contagem semana carga risco estado prioridades separados", () => {
  const ev=(id,equipa,resultado,tipo="6m",zona="Centro")=>({id,equipa,resultado,tipo,zona,
    numero:7,jogadora:"Ana",situacao:"Igualdade",sistemaDefensivo:"6-0",t:60,parte:1});
  const seniorGames=[1,2].map(i=>({id:"s"+i,date:"2026-12-1"+i,finished:true,
    escalao:"Sénior Feminino",teamName:"Equipa A",oppName:"Equipa B",
    rosters:{MinhaEquipa:[[7,"Ana","A7"]],Adversário:[[7,"Bia","B7"]]},
    minutesByCourt:{MinhaEquipa:{A7:80*60}},
    events:[...Array(12)].map((_,j)=>ev("b"+i+j,"Adversário",j<6?"Golo":"Defesa"))
      .concat([ev("a"+i,"MinhaEquipa","Golo")])}));
  const store={minhaEquipa:"Equipa A",
    games:[...seniorGames,{id:"u1",date:"2026-12-13",finished:true,
      escalao:"Sub18 Feminino",teamName:"Equipa A",oppName:"Equipa C",
      rosters:{MinhaEquipa:[[9,"Cris","C9"]]},minutesByCourt:{MinhaEquipa:{C9:30*60}},
      events:[ev("u1e","MinhaEquipa","Golo")]}],
    treinos:[{id:"t1",date:"2026-12-22",escalao:"Sénior Feminino",teamName:"Equipa A",
      focus:"Superioridade",durationMin:90,presencas:[{cipa:"A7",numero:7,nome:"Ana",
      presente:true,carga:9,duracaoMin:90}]},
      {id:"t2",date:"2026-12-26",escalao:"Sénior Feminino",teamName:"Equipa A",
      focus:"Transição",durationMin:60,presencas:[]},
      {id:"t3",date:"2026-12-23",escalao:"Sub18 Feminino",teamName:"Equipa A",
      focus:"Defesa",durationMin:60,presencas:[{cipa:"C9",numero:9,nome:"Cris",
      presente:true,carga:5,duracaoMin:60}]}],
    fap:{escaloes:{senior:{competicao:"Liga",calendario:[
      {id:"f1",data:"2026-12-27",hora:"18:30",casa:"Equipa B",fora:"Equipa A",jornada:"J09",recinto:"Pavilhão"}]},
      sub18:{competicao:"Liga Sub18",calendario:[
      {id:"f2",data:"2026-12-26",hora:"15:00",casa:"Equipa A",fora:"Equipa C",jornada:"J10"}]}}}};
  const os=COS.coachOs(store,new Date("2026-12-24T10:00:00"));
  assert.equal(os.escaloes.length,2);
  assert.equal(os.escaloes[0].next.opponent,"Equipa Sénior Feminino B");
  assert.equal(os.escaloes[0].next.opponentRaw,"Equipa B");
  assert.equal(os.escaloes[0].next.countdown,"faltam 3 dias");
  assert.equal(os.escaloes[1].next.opponent,"Equipa C Sub18 Feminino");
  assert.equal(os.escaloes[1].next.countdown,"faltam 2 dias");
  assert.equal(os.escaloes[0].week.done,1);
  assert.equal(os.escaloes[0].week.planned,1);
  assert.equal(os.escaloes[0].week.present,1);
  assert.equal(os.escaloes[1].week.done,1);
  assert.equal(os.escaloes[0].load.rows[0].gameMinutes,160);
  assert.equal(os.escaloes[0].load.rows[0].totalMinutes,250);
  assert.ok(os.escaloes[0].load.flagged[0].reasons.includes("minutos de jogo altos"));
  assert.equal(os.escaloes[1].load.rows[0].totalMinutes,90);
  assert.equal(os.escaloes[0].state.games,2);
  assert.ok(os.escaloes[0].priorities.length>=1);
  const html=COS.coachOsHtml(store,new Date("2026-12-24T10:00:00"));
  assert.match(html,/Coach OS/); assert.match(html,/Sénior Feminino/);
  assert.match(html,/Sub18 Feminino/); assert.match(html,/Semana de treinos/);
  assert.match(html,/Carga 14 dias/); assert.match(html,/Prioridades da adversária/);
  assert.doesNotMatch(html,/undefined|NaN|recuperação 84/);
});


ok("coach os etapa2 recuperacao vazia validacao duplicado e escaloes separados", () => {
  assert.deepEqual(REC.emptyRecovery(), {version:1,records:[],deletedRecords:{}});
  const senior={id:"r1",date:"2026-12-24",escalao:"Sénior Feminino",
    team:"Equipa A",cipa:"A7",numero:7,nome:"Ana Ágil",sleepHours:6.5,
    sleepQuality:2,pain:6,painArea:"joelho",availability:"limitada",
    readiness:"cautela",notes:"declarado",createdAt:"",updatedAt:""};
  const book=REC.upsertRecoveryRecord(REC.emptyRecovery(),senior,
    "2026-12-24T08:00:00.000Z");
  assert.equal(book.records[0].nome,"Ana Agil");
  assert.equal(C.validateRecovery(book).ok,true);
  assert.match(REC.recoveryValidationErrors({...senior,id:"r2"},book).join(" "),
    /Já existe/);
  assert.match(REC.recoveryValidationErrors({...senior,id:"r3",sleepHours:null,
    sleepQuality:null,pain:null,availability:"",readiness:""},book).join(" "),
    /pelo menos/);
  const both=REC.upsertRecoveryRecord(book,{...senior,id:"r-sub",
    escalao:"Sub18 Feminino",cipa:"C9",numero:9,nome:"Cris",sleepHours:8,
    sleepQuality:5,pain:0,painArea:"",availability:"disponivel",
    readiness:"pronta"},"2026-12-24T08:05:00.000Z");
  const sumSenior=REC.recoverySummary(both,"Sénior Feminino","2026-12-24");
  const sumSub=REC.recoverySummary(both,"Sub18 Feminino","2026-12-24");
  assert.equal(sumSenior.athletes,1); assert.equal(sumSub.athletes,1);
  assert.equal(sumSenior.availability.limitada,1);
  assert.equal(sumSub.availability.disponivel,1);
  assert.equal(sumSenior.sleepAverage,6.5); assert.equal(sumSenior.sleepN,1);
  assert.ok(sumSenior.flagged[0].flags.some(x=>x.includes("sono 6,5 h")));
  assert.ok(sumSenior.flagged[0].flags.some(x=>x.includes("dor 6/10")));
  assert.equal("score" in sumSenior,false);
  assert.equal(C.validateRecovery({version:1,deletedRecords:{},
    records:[senior,senior]}).ok,false);
  assert.equal(C.validateStore({games:[],atletas:{},treinos:[],
    recuperacao:both}).counts.recuperacao,2);
});

ok("coach os etapa2 merge tombstone edicao posterior e opcoes sem inventar", () => {
  const base={id:"r1",date:"2026-12-24",escalao:"Sénior Feminino",
    team:"Equipa A",cipa:"A7",numero:7,nome:"Ana",sleepHours:7,
    sleepQuality:4,pain:1,painArea:"",availability:"disponivel",
    readiness:"pronta",notes:"",createdAt:"",updatedAt:""};
  const created=REC.upsertRecoveryRecord(REC.emptyRecovery(),base,
    "2026-12-24T08:00:00.000Z");
  const deleted=REC.removeRecoveryRecord(created,"r1",
    "2026-12-24T09:00:00.000Z");
  assert.equal(REC.mergeRecovery(deleted,created).records.length,0);
  const edited=REC.upsertRecoveryRecord(REC.emptyRecovery(),
    {...base,pain:5,availability:"limitada",readiness:"cautela"},
    "2026-12-24T10:00:00.000Z");
  const merged=REC.mergeRecovery(deleted,edited);
  assert.equal(merged.records.length,1);
  assert.equal(merged.records[0].pain,5);
  assert.equal(merged.deletedRecords.r1,undefined);
  const store={games:[{date:"2026-12-20",escalao:"Sénior Feminino",
      teamName:"Equipa A",rosters:{MinhaEquipa:[[7,"Ana","A7"]]}},
    {date:"2026-12-20",escalao:"Sub18 Feminino",teamName:"Equipa A",
      rosters:{MinhaEquipa:[[9,"Cris","C9"]]}}],
    treinos:[],atletas:{}};
  assert.deepEqual(REC.recoveryAthleteOptions(store,"Sénior Feminino",["Equipa A"])
    .map(a=>a.numero+" "+a.nome),["7 Ana"]);
  assert.deepEqual(REC.recoveryAthleteOptions(store,"Sub18 Feminino",["Equipa A"])
    .map(a=>a.numero+" "+a.nome),["9 Cris"]);
  const html=COS.coachOsHtml({...store,minhaEquipa:"Equipa A",recuperacao:merged},
    new Date("2026-12-24T10:00:00"));
  assert.match(html,/Recuperação manual · Sénior/);
  assert.match(html,/Recuperação manual · Sub18/);
  assert.match(html,/Sem score mágico nem diagnóstico/);
  assert.doesNotMatch(html,/A7|C9/);
});


ok("coach os cobertura entrevista objectivo habitos cor seccoes separados", () => {
  const prefs = COV.updateCoachOsPrefs(COV.emptyCoachOsPrefs(), {
    accent: "violeta", sections: ["semana", "recuperacao"],
    escaloes: { senior: { objetivo: "Subir", objetivoData: "2027-03-13",
      meta: "1.º lugar", referencia: "2.º época passada",
      habitos: ["Sono", "Sono", "Rever vídeo"], jogoDestaqueId: "s1" } }
  }, "2026-12-24T10:00:00.000Z");
  assert.equal(prefs.escaloes.senior.habitos.length, 2);
  assert.equal(prefs.escaloes.sub18.objetivo, "");
  assert.equal(COV.coachOsInterviewState(prefs).filled, 6);
  assert.equal(C.validateCoachOsPrefs(prefs).ok, true);
  assert.equal(C.validateCoachOsPrefs({ accent: "rosa" }).ok, false);
  assert.equal(C.validateStore({ games: [], atletas: {}, treinos: [],
    coachOs: prefs }).counts.coachOs, 6);
  const checked = COV.toggleCoachHabit(prefs, "senior", "Sono",
    "2026-12-24", true, "2026-12-24T21:00:00.000Z");
  const unchecked = COV.toggleCoachHabit(prefs, "senior", "Sono",
    "2026-12-24", false, "2026-12-24T22:00:00.000Z");
  assert.equal(COV.mergeCoachOsPrefs(checked, unchecked)
    .escaloes.senior.habitChecks["2026-12-24"].Sono.done, false);
  const sub = COV.updateCoachOsPrefs(COV.emptyCoachOsPrefs(), {
    escaloes: { sub18: { objetivo: "Formar base" } }
  }, "2026-12-24T11:00:00.000Z");
  const merged = COV.mergeCoachOsPrefs(checked, sub);
  assert.equal(merged.escaloes.senior.objetivo, "Subir");
  assert.equal(merged.escaloes.sub18.objetivo, "Formar base");
});

ok("coach os cobertura ligacoes faltas e validacao de totais", () => {
  const ev = id => ({ id, equipa: "MinhaEquipa", resultado: "Golo" });
  const store = { minhaEquipa: "Equipa A",
    games: [{ id: "s1", date: "2026-12-12", finished: true, season: "2026-27",
        escalao: "Sénior Feminino", teamName: "Equipa A", oppName: "Equipa B",
        events: [ev("e1"), ev("e2")], rosters: { MinhaEquipa: [[7, "Ana", "A7"]] } },
      { id: "u1", date: "2026-12-13", finished: true, season: "2026-27",
        escalao: "Sub18 Feminino", teamName: "Equipa A", oppName: "Equipa C",
        events: [ev("e3")], rosters: { MinhaEquipa: [[9, "Cris", "C9"]] } },
      { id: "t1", date: "2026-12-14", finished: true, teste: true,
        escalao: "Sénior Feminino", teamName: "Equipa A", oppName: "Equipa B",
        events: [ev("e4")] }],
    atletas: { A7: { inscricoes: [{ escalao: "Sénior Feminino" }] } },
    treinos: [{ id: "tr1", date: "2026-12-22", escalao: "Sénior Feminino" }],
    recuperacao: { version: 1, deletedRecords: {}, records: [
      { id: "r1", date: "2026-12-24", escalao: "Sénior Feminino" }] },
    playbook: { version: 1, deletedPlays: {}, plays: [
      { id: "p1", escalao: "Sénior Feminino" }] },
    posjogo: { games: { s1: { videoUrl: "https://youtu.be/x", clips: [
      { id: "c1", state: "confirmado" }, { id: "c2", state: "proposto" },
      { id: "c3", state: "rejeitado" }] } } },
    fap: { escaloes: { senior: { equipas: [{ nome: "Equipa A",
        plantel: [{ cipa: "A7" }] }], jogos: [{ id: "j1" }],
        calendario: [{ data: "2027-01-09", casa: "Equipa A", fora: "Equipa B" }] },
      sub18: { equipas: [], jogos: [], calendario: [] } } },
    coachOs: COV.emptyCoachOsPrefs() };
  const report = COV.coachCoverage(store, { driveConfigured: true,
    folderChosen: true, lastSync: "24/12 10:00", pending: false },
    new Date("2026-12-24T10:00:00"));
  assert.equal(report.totals.games, 3);
  assert.equal(report.totals.realGames, 2);
  assert.equal(report.totals.events, 4);
  assert.equal(report.escaloes[0].realEvents, 2);
  assert.equal(report.escaloes[0].clipsConfirmed, 1);
  assert.equal(report.escaloes[0].clipsReview, 1);
  assert.ok(report.checks.every(c => c.ok));
  assert.ok(report.missing.some(m => m.includes("Sub18: calendário FAP")));
  assert.ok(report.missing.some(m => m.includes("Entrevista Coach OS incompleta: 0/12")));
  const html = COV.coachCoverageHtml(store, {}, new Date("2026-12-24T10:00:00"));
  assert.match(html, /Cobertura e entrevista/);
  assert.match(html, /Validação de totais/);
  assert.match(html, /Faltas visíveis/);
  assert.match(html, /Drive por configurar/);
  assert.match(html, /data-coach-interview-save/);
  assert.doesNotMatch(html, /undefined|NaN|A7|C9/);
});


ok("organizacao clube equipas atleta global memberships carga separada", () => {
  const store = { minhaEquipa: "Clube X", deletedAtletas: {}, deletedTreinos: {},
    equipas: [{ name: "Clube X", escalao: "Sénior Feminino" },
      { name: "Clube X", escalao: "Sub18 Feminino" }],
    games: [
      { id: "s1", date: "2026-12-12", finished: true, season: "2026-27",
        escalao: "Sénior Feminino", competition: "PO10", teamName: "Clube X",
        oppName: "Clube Y", events: [{ id: "e1" }],
        rosters: { MinhaEquipa: [[7, "Ana", "A7"]], "Adversário": [] },
        minutesByCourt: { MinhaEquipa: { A7: 30*60 }, "Adversário": {} } },
      { id: "u1", date: "2026-12-13", finished: true, season: "2026-27",
        escalao: "Sub18 Feminino", competition: "PO12", teamName: "Clube X",
        oppName: "Clube Y", events: [{ id: "e2" }],
        rosters: { MinhaEquipa: [[7, "Ana", "A7"]], "Adversário": [] },
        minutesByCourt: { MinhaEquipa: { A7: 20*60 }, "Adversário": {} } }],
    atletas: { A7: { cipa: "A7", nomeCurto: "Ana", inscricoes: [
      { epoca: "2026-27", escalao: "Sénior Feminino", equipa: "Clube X", numero: 7 },
      { epoca: "2026-27", escalao: "Sub18 Feminino", equipa: "Clube X", numero: 7 }] } },
    treinos: [{ id: "t1", date: "2026-12-22", season: "2026-27",
      escalao: "Sub18 Feminino", teamName: "Clube X",
      presencas: [{ cipa: "A7", presente: true, duracaoMin: 90, carga: 5 }] }],
    fap: { escaloes: { senior: { equipas: [{ nome: "Clube Y", plantel: [] }],
      calendario: [] }, sub18: { equipas: [{ nome: "Clube Y", plantel: [] }],
      calendario: [] } } } };
  const before = structuredClone(store);
  const org = ORG.applyOrganization(store);
  assert.equal(org.counts.migrationPreserved, true);
  assert.equal(store.games.length, before.games.length);
  assert.equal(store.games.reduce((n,g)=>n+g.events.length,0), 2);
  assert.equal(Object.keys(store.atletas).length, 1);
  assert.equal(store.treinos.length, 1);
  assert.equal(org.clubs.filter(c=>c.name==="Clube X").length, 1);
  assert.equal(org.teams.filter(t=>t.clubName==="Clube X").length, 2);
  assert.equal(org.teams.filter(t=>t.clubName==="Clube Y").length, 2);
  assert.equal(ORG.membershipsForAthlete(org, "A7").length, 2);
  assert.notEqual(store.games[0].teamEntityId, store.games[1].teamEntityId);
  assert.equal(store.games[0].clubId, store.games[1].clubId);
  assert.deepEqual(ORG.cloudGamePathParts(store.games[0], org).slice(0,7),
    ["Portugal", "2026-27", "Clube X", "Clube X Sénior Feminino", "PO10",
     "Fase por definir", "Jogos"]);
  assert.equal(org.countries[0].name, "Portugal");
  assert.ok(org.competitions.some(c=>c.code==="PO10"));
  assert.ok(org.participations.length>=4);
  const load = ORG.physicalLoad(store, { today: "2026-12-24", days: 14, cipa: "A7" }).rows[0];
  assert.equal(load.totalMinutes, 140);
  assert.equal(Object.keys(load.byTeam).length, 2);
  const again = ORG.deriveOrganization(store);
  assert.deepEqual(
    { clubs: again.clubs, teams: again.teams, memberships: again.memberships },
    { clubs: org.clubs, teams: org.teams, memberships: org.memberships });
  assert.equal(C.validateOrganization(org).ok, true);
  assert.equal(C.validateOrganization({ version: 1,
    clubs: [{ id: "clube:x" }, { id: "clube:x" }], teams: [], memberships: [] }).ok, false);
  assert.equal(C.validateSyncFragment({ schema: C.SYNC_FRAGMENT_SCHEMA,
    version: C.SYNC_VERSION, checksum: "a".repeat(64),
    kind: "organizacao", key: "organizacao",
    data: { organizacao: org } }).ok, true);
  assert.equal(C.validateStore(store).counts.memberships, 2);
});

ok("organizacao pais competicoes fases participacoes mesma equipa", () => {
  const mk=(id,competition,extra={})=>({id,date:"2026-12-12",finished:true,
    season:"2026-27",escalao:"Sénior Feminino",competition,
    teamName:"Clube X",oppName:"Clube Y",events:[{id:id+"-e"}],
    rosters:{MinhaEquipa:[],Adversário:[]},...extra});
  const store={minhaEquipa:"Clube X",deletedAtletas:{},deletedTreinos:{},
    equipas:[{name:"Clube X",escalao:"Sénior Feminino",season:"2026-27",
      competition:"PO10",phaseLabel:"Fase 2"}],
    games:[mk("j1","PO10 - Campeonato Nacional 2a Divisao Feminina",
      {phaseLabel:"Fase 1 · Zona 2"}),
      mk("j2","Taça de Portugal",{phaseLabel:"Eliminatórias"}),
      mk("j3","PO10",{phaseLabel:"Fase 2"})],
    atletas:{},treinos:[],fap:{escaloes:{senior:{prova:10025,
      competicao:"PO10",zona:"1a Fase - Zona 2",equipas:[],calendario:[]}}}};
  const org=ORG.applyOrganization(store);
  assert.equal(org.version,2);
  assert.equal(org.countries.length,1);
  assert.equal(org.countries[0].id,"pais:pt");
  assert.equal(org.competitions.length,2);
  assert.equal(org.phases.length,3);
  const senior=org.teams.find(t=>t.clubName==="Clube X");
  const parts=ORG.participationsForTeam(org,senior.id);
  assert.equal(parts.length,3);
  assert.ok(parts.some(x=>x.competitionCode==="PO10"&&x.phaseLabel==="Fase 1 · Zona 2"));
  assert.ok(parts.some(x=>x.competitionCode==="TACA-PORTUGAL"&&x.phaseLabel==="Eliminatórias"));
  assert.ok(parts.some(x=>x.competitionCode==="PO10"&&x.phaseLabel==="Fase 2"));
  assert.equal(new Set(store.games.map(g=>g.teamEntityId)).size,1);
  assert.equal(new Set(store.games.map(g=>g.phaseEntityId)).size,3);
  assert.deepEqual(ORG.cloudGamePathParts(store.games[0],org).slice(0,7),
    ["Portugal","2026-27","Clube X","Clube X Sénior Feminino","PO10",
     "Fase 1 · Zona 2","Jogos"]);
  assert.equal(org.counts.migrationPreserved,true);
  assert.equal(store.games.reduce((n,g)=>n+g.events.length,0),3);
  const again=ORG.deriveOrganization(store);
  assert.deepEqual(ORG.canonicalOrganization(again),ORG.canonicalOrganization(org));
  assert.equal(C.validateOrganization(org).ok,true);
  const bad=structuredClone(org);
  bad.participations[0].phaseId="fase:inexistente";
  assert.equal(C.validateOrganization(bad).ok,false);
  const old={version:1,clubs:org.clubs,teams:org.teams,memberships:[]};
  assert.equal(C.validateOrganization(old).ok,true);
});

ok("gestao etapa1 agenda recorrencia excepcoes denominadores exportacao", () => {
  const ev=G.normalizeGestaoEvent({id:"ev1",type:"treino",title:"Treino tatico",
    season:"2026-27",escalao:"Sénior Feminino",teamName:"Equipa A",
    date:"2027-01-04",startTime:"19:00",endTime:"20:30",arrivalTime:"18:40",
    location:"Pavilhao",transport:"Autocarro",notes:"Levar coletes",
    tags:["tatica"],attachments:[{name:"Plano",url:"https://example.com/plano",kind:"link"}],
    participants:[
      {cipa:"A7",numero:7,nome:"Ana",convocada:true,intencao:"confirmou",presenca:"presente",updatedAt:"2027-01-01T10:00:00.000Z"},
      {cipa:"B8",numero:8,nome:"Bia",convocada:true,intencao:"nao-respondeu",presenca:"por-registar",updatedAt:"2027-01-01T10:00:00.000Z"},
      {cipa:"C9",numero:9,nome:"Cris",convocada:false,intencao:"nao-vem",presenca:"dispensada",motivo:"lesao",updatedAt:"2027-01-01T10:00:00.000Z"}],
    recurrence:{freq:"semanal",weekdays:[1,3],interval:1,until:"2027-01-13"},
    exceptions:{"2027-01-06":{cancelled:true,updatedAt:"2027-01-02T10:00:00.000Z"},
      "2027-01-11":{overrides:{location:"Pavilhao B"},updatedAt:"2027-01-02T10:00:00.000Z"}},
    createdAt:"2027-01-01T09:00:00.000Z",updatedAt:"2027-01-01T10:00:00.000Z"});
  const occ=G.expandGestaoEvent(ev,"2027-01-01","2027-01-31");
  assert.deepEqual(occ.map(o=>o.date),["2027-01-04","2027-01-11","2027-01-13"]);
  assert.equal(occ[1].location,"Pavilhao B");
  assert.equal(occ[0].counts.convocadas,2);
  assert.equal(occ[0].counts.intencao.confirmou,1);
  assert.equal(occ[0].counts.intencao["nao-respondeu"],1);
  assert.equal(occ[0].counts.presentes,1);
  const text=G.gestaoConvocatoriaText(occ[0]);
  assert.match(text,/Convocadas \(2\)/);assert.match(text,/Chegada: 18:40/);
  assert.match(text,/Não convocadas \(1\)/);assert.match(text,/Plano/);
  assert.equal(C.validateGestao({version:1,events:[ev],deletedEvents:{}}).ok,true);
  assert.equal(C.validateGestao({version:1,events:[{...ev,participants:[{nome:"X",intencao:"talvez",presenca:"presente"}]}],deletedEvents:{}}).ok,false);
});

ok("gestao merge tombstone treino FAP sem duplicar e semana separada", () => {
  const base={version:1,events:[],deletedEvents:{}};
  const ev={id:"ev2",type:"reuniao",title:"Reuniao",season:"2026-27",
    escalao:"Sub18 Feminino",teamName:"Equipa A",date:"2027-01-05",
    participants:[{cipa:"S1",numero:1,nome:"Sara",convocada:true,intencao:"nao-respondeu",presenca:"por-registar",updatedAt:"2027-01-01T10:00:00.000Z"}],
    createdAt:"2027-01-01T09:00:00.000Z",updatedAt:"2027-01-01T10:00:00.000Z"};
  const local=G.upsertGestaoEvent(base,ev);
  const remote=G.upsertGestaoEvent(base,{...ev,updatedAt:"2027-01-02T10:00:00.000Z",
    participants:[{...ev.participants[0],intencao:"confirmou",updatedAt:"2027-01-02T10:00:00.000Z"}]});
  assert.equal(G.mergeGestao(local,remote).events[0].participants[0].intencao,"confirmou");
  const deleted=G.removeGestaoEvent(remote,"ev2","2027-01-03T10:00:00.000Z");
  assert.equal(G.mergeGestao(remote,deleted).events.length,0);
  const revived=G.upsertGestaoEvent(deleted,ev,"2027-01-04T10:00:00.000Z");
  assert.equal(G.mergeGestao(deleted,revived).events.length,1);
  const store={minhaEquipa:"Equipa A",gestao:{version:1,deletedEvents:{},events:[
    {id:"overlay-treino",type:"treino",title:"Treino",season:"2026-27",escalao:"Sénior Feminino",
     teamName:"Equipa A",date:"2027-01-04",trainingId:"t1",participants:[],updatedAt:"2027-01-01T10:00:00.000Z"},
    {id:"overlay-fap",type:"jogo",title:"Jogo",season:"2026-27",escalao:"Sénior Feminino",
     teamName:"Equipa A",date:"2027-01-09",fapRef:G.gestaoOfficialRef("Sénior Feminino",{id:"f1",data:"2027-01-09",casa:"Equipa A",fora:"Equipa B"}),
     participants:[],updatedAt:"2027-01-01T10:00:00.000Z"}]},
    treinos:[{id:"t1",date:"2027-01-04",season:"2026-27",escalao:"Sénior Feminino",teamName:"Equipa A",focus:"Defesa",presencas:[{cipa:"A7",numero:7,nome:"Ana",presente:true}]}],
    fap:{escaloes:{senior:{label:"Sénior Feminino",epoca:"2026-27",calendario:[
      {id:"f1",data:"2027-01-09",hora:"18:30",casa:"Equipa A",fora:"Equipa B",recinto:"Pavilhao"}]}}}};
  const occ=G.gestaoOccurrences(store,"2027-01-04","2027-01-10");
  assert.equal(occ.filter(o=>o.type==="treino").length,1);
  assert.equal(occ.filter(o=>o.type==="jogo").length,1);
  assert.equal(occ.find(o=>o.type==="treino").counts.presentes,1);
  const senior=G.gestaoWeekSummary(store,"Sénior Feminino","2027-01-06");
  const sub18=G.gestaoWeekSummary(store,"Sub18 Feminino","2027-01-06");
  assert.equal(senior.events.length,2);assert.equal(sub18.events.length,0);
  const scrub=G.removeAthleteFromGestao({version:1,deletedEvents:{},events:[ev]},"S1");
  assert.equal(scrub.gestao.events[0].participants.length,0);
  const projected=C.projectEntities({games:[],atletas:{},treinos:[],gestao:local});
  assert.equal(C.reconstructStore(projected).gestao.events.length,1);
});

ok("gestao etapas2-10 sessoes disponibilidade desenvolvimento biblioteca quadro operacao comunicacao relatorios arquivo", () => {
  let g=G.emptyGestao();
  const add=(col,rec)=>{g=G.upsertGestaoRecord(g,col,rec,"2027-01-04T10:00:00.000Z","aparelho-teste");};
  add("sessions",{id:"s1",kind:"sessao",title:"Sessao defesa",escalao:"Sénior Feminino",teamName:"Equipa A",date:"2027-01-04",objective:"6x5",phase:"MD-3",durationMin:90,intensity:7,blocks:"tatica|6x5|20|4|equipa|coletes|7|fechar centro|Jogada 1|feito",status:"fechado"});
  add("templates",{id:"m1",kind:"modelo-sessao",title:"Modelo defesa",escalao:"Sénior Feminino",teamName:"Equipa A",date:"2027-01-04"});
  add("availability",{id:"a1",kind:"lesao",title:"Retorno Ana",escalao:"Sénior Feminino",teamName:"Equipa A",date:"2027-01-01",cipa:"A7",nome:"Ana",status:"limitada",zone:"joelho",restriction:"sem contacto",returnDate:"2027-01-03"});
  add("development",{id:"d1",kind:"teste",title:"Salto",escalao:"Sénior Feminino",teamName:"Equipa A",date:"2026-09-01",cipa:"A7",nome:"Ana",value:42,unit:"cm",protocol:"CMJ"});
  add("library",{id:"l1",kind:"exercicio",title:"Exercicio 6x5",escalao:"Sénior Feminino",teamName:"Equipa A",category:"tatica",objective:"superioridade",url:"https://example.com/exercicio",favourite:true});
  add("boards",{id:"b1",kind:"diagrama",title:"Jogada 6x5",escalao:"Sénior Feminino",teamName:"Equipa A",frames:"jogador|20|50|7\n---\njogador|45|50|7",attachTo:"Playbook Jogada 1"});
  add("operation",{id:"o1",kind:"documento-admin",title:"Exame Ana",escalao:"Sénior Feminino",teamName:"Equipa A",cipa:"A7",nome:"Ana",dueDate:"2027-01-02",status:"activo"});
  add("communications",{id:"c1",kind:"registo-envio",title:"Convocatoria enviada",escalao:"Sénior Feminino",teamName:"Equipa A",date:"2027-01-04",channel:"WhatsApp",group:"Sénior",message:"Convocatoria"});
  assert.equal(g.sessions.length,1);assert.equal(g.templates.length,1);
  assert.ok(g.audit.length>=8);
  const store={gestao:g,treinos:[{id:"t1",date:"2027-01-04",escalao:"Sénior Feminino",teamName:"Equipa A",presencas:[{cipa:"A7",nome:"Ana",presente:true,carga:7}]}],fap:null};
  const alerts=G.gestaoAlerts(store,"2027-01-04");
  assert.ok(alerts.some(a=>a.kind==="retorno"));
  assert.ok(alerts.some(a=>a.kind==="operacao"));
  assert.ok(alerts.some(a=>a.kind==="teste"));
  assert.match(G.gestaoWeeklyReport(store,"Sénior Feminino","2027-01-04"),/RELATÓRIO SEMANAL/);
  assert.match(G.gestaoCsv(g.development),/Salto/);
  assert.equal(G.parseGestaoCsv("title;escalao;teamName;date;nome;value;unit\nSprint;Sénior Feminino;Equipa A;2027-01-04;Ana;3.2;s","development")[0].value,3.2);
  const deleted=G.removeGestaoRecord(g,"library","l1","2027-01-05T10:00:00.000Z");
  assert.equal(G.mergeGestao(g,deleted).library.length,0);
  const scrub=G.removeAthleteFromGestao(g,"A7");
  assert.equal(scrub.gestao.availability.length,0);
  assert.equal(scrub.gestao.development.length,0);
});

console.log(n + "/" + n + " testes contratos OK");
