// Arquitectura etapa 7: contratos de dados como suite propria, sem browser.
// Valida fronteiras que sync/restore/importacao dependem: schema futuro
// recusado, manifesto incompleto recusado, migracao idempotente e
// project/reconstruct sem perda de entidades.
import assert from "node:assert/strict";
import { HandballContracts as C } from "./app/js/00-contratos-dados.mjs?v=v8.181.0";
import { ctx } from "./app/js/contexto.mjs?v=v8.181.0";
import { HandballPlaybook as PB } from "./app/js/32-playbook.mjs?v=v8.181.0";
import { HandballPlaybookEfficacy as PBE } from "./app/js/33-playbook-eficacia.mjs?v=v8.181.0";
import { HandballPlaybookTendencies as PBT } from "./app/js/34-playbook-tendencias.mjs?v=v8.181.0";
import { HandballCoachOs as COS } from "./app/js/35-coach-os.mjs?v=v8.181.0";
import { HandballRecovery as REC } from "./app/js/36-recuperacao.mjs?v=v8.181.0";
import { HandballCoachCoverage as COV } from "./app/js/37-coach-os-cobertura.mjs?v=v8.181.0";
import { HandballOrganization as ORG } from "./app/js/38-organizacao-equipas.mjs?v=v8.181.0";
import { HandballGestao as G } from "./app/js/39-gestao.mjs?v=v8.181.0";
import { HandballDatabase as DB } from "./app/js/44-base-dados.mjs?v=v8.181.0";


const myTeam=(season,team,escalao,extra={})=>{const e=ORG.teamEntityFor(team,escalao,extra);
  return {id:G.myTeamRecordId(season,e.teamEntityId),kind:"equipa-treinada",
    title:e.teamEntityName,season,escalao,escalaoBase:e.escalaoBase,genero:e.genero,
    teamName:team,clubId:e.clubId,clubName:e.clubName,teamEntityId:e.teamEntityId,
    teamEntityName:e.teamEntityName,countryId:e.countryId,countryName:e.countryName,
    role:"principal",primary:true,startDate:"",endDate:"",...extra};};
const gestaoWith=(season,teams)=>({settings:{myTeamsSeason:season},
  myTeams:teams.map((t,i)=>({...t,primary:i===0}))});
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
  // Legado rev51: Sheets gravou total 3600 e Sub18 1883,215 na 2.a parte.
  // Migracao canonicaliza relogio da parte sem tocar eventos/minutos.
  const legado={games:[
    {id:"sheets",events:[{id:"e1",t:3570,parte:2}],part:2,finished:true,
      clockElapsed:3600,clockStart:123,minutesByCipa:{A7:3600}},
    {id:"sub18",events:[{id:"e2",t:3580,parte:2}],part:2,finished:true,
      clockElapsed:1883.215,clockStart:null,minutesByCipa:{A7:1883.215}}],
    current:"sheets",atletas:{},treinos:[],posjogo:{games:{}}};
  assert.equal(C.validateStoreMutation(legado).ok,false);
  C.migrateStore(legado);
  assert.deepEqual(legado.games.map(g=>[g.part,g.clockElapsed,g.clockStart]),
    [[2,1800,null],[2,1800,null]]);
  assert.equal(legado.games[0].events[0].t,3570);
  assert.equal(legado.games[0].minutesByCipa.A7,3600);
  assert.equal(C.validateStoreMutation(legado).ok,true);
  ctx.store={games:[],current:null,atletas:{},treinos:[],posjogo:{games:{}}};
  ctx.mutateStore(ctx.domainActions.STORE_SYNC_MERGED,s=>{
    s.games=[{id:"sheets",events:[],part:2,finished:true,clockElapsed:3600}];
    s.current="sheets";
  });
  assert.equal(ctx.store.games[0].clockElapsed,1800);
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
    gestao:gestaoWith("2026-27",[myTeam("2026-27","Equipa A","Sénior Feminino"),
      myTeam("2026-27","Equipa A","Sub18 Feminino")]),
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
  assert.equal(os.configuredTeams.length,2);
  assert.equal(os.escaloes.length,1);
  assert.equal(os.activeTeam.label,"Sénior Feminino");
  assert.equal(os.escaloes[0].next.opponent,"Equipa Sénior Feminino B");
  assert.equal(os.escaloes[0].next.opponentRaw,"Equipa B");
  assert.equal(os.escaloes[0].next.countdown,"faltam 3 dias");
  assert.equal(os.configuredTeams[1].label,"Sub18 Feminino");
  assert.equal(os.escaloes[0].week.done,1);
  assert.equal(os.escaloes[0].week.planned,1);
  assert.equal(os.escaloes[0].week.present,1);
  assert.equal(os.escaloes[0].load.rows[0].gameMinutes,160);
  assert.equal(os.escaloes[0].load.rows[0].totalMinutes,250);
  assert.ok(os.escaloes[0].load.flagged[0].reasons.includes("minutos de jogo altos"));
  assert.equal(os.escaloes[0].state.games,2);
  assert.ok(os.escaloes[0].priorities.length>=1);
  const html=COS.coachOsHtml(store,new Date("2026-12-24T10:00:00"));
  assert.match(html,/Coach OS/); assert.match(html,/Sénior Feminino/);
  assert.doesNotMatch(html,/Sub18 Feminino/); assert.match(html,/Semana de treinos/);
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
  const html=COS.coachOsHtml({...store,minhaEquipa:"Equipa A",recuperacao:merged,
    gestao:gestaoWith("2026-27",[myTeam("2026-27","Equipa A","Sénior Feminino"),
      myTeam("2026-27","Equipa A","Sub18 Feminino")])},
    new Date("2026-12-24T10:00:00"));
  assert.match(html,/Recuperação manual · Sénior/);
  assert.doesNotMatch(html,/Recuperação manual · Sub18/);
  assert.doesNotMatch(html,/Sem score mágico nem diagnóstico/);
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
    gestao: gestaoWith("2026-27",[myTeam("2026-27","Equipa A","Sénior Feminino"),
      myTeam("2026-27","Equipa A","Sub18 Feminino")]),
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
  assert.equal(report.totals.games, 2);
  assert.equal(report.totals.realGames, 1);
  assert.equal(report.totals.events, 3);
  assert.equal(report.configuredTeams.length, 2);
  assert.equal(report.escaloes.length, 1);
  assert.equal(report.escaloes[0].realEvents, 2);
  assert.equal(report.escaloes[0].clipsConfirmed, 1);
  assert.equal(report.escaloes[0].clipsReview, 1);
  assert.ok(report.checks.every(c => c.ok));
  assert.ok(report.missing.some(m => m.includes("Entrevista Coach OS incompleta: 0/6")));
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
     "Fase-Zona por definir", "Jogos"]);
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
      mk("j2","Taça de Portugal",{phaseLabel:"16 avos de final"}),
      mk("j3","PO10",{phaseLabel:"Fase 2"})],
    atletas:{},treinos:[],fap:{escaloes:{senior:{prova:10025,
      competicao:"PO10",zona:"1a Fase - Zona 2",equipas:[],calendario:[]}}}};
  const org=ORG.applyOrganization(store);
  assert.equal(org.version,4);
  assert.equal(org.countries.length,1);
  assert.equal(org.countries[0].id,"pais:pt");
  assert.equal(org.competitions.length,2);
  assert.equal(org.phases.length,3);
  const senior=org.teams.find(t=>t.clubName==="Clube X");
  const parts=ORG.participationsForTeam(org,senior.id);
  assert.equal(parts.length,3);
  assert.ok(parts.some(x=>x.competitionCode==="PO10"&&x.phaseLabel==="Fase 1 · Zona 2"));
  assert.ok(parts.some(x=>x.competitionCode==="TACA-PORTUGAL"&&x.phaseLabel==="16 avos de final"&&
    x.kind==="taca"&&x.stageKind==="eliminatoria"&&x.eliminatoria==="16 avos de final"&&!x.zone));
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

ok("taca eliminatorias ordenadas campeonato fase zona migracao sem duplicar", () => {
  assert.deepEqual(ORG.TACA_ELIMINATORIAS.map(r => r.label),
    ["1.ª eliminatória", "2.ª eliminatória", "16 avos de final",
     "8 avos de final", "Quartos de final", "Meias-finais", "Final"]);
  assert.equal(ORG.normalizeCupRound("oitavos").label, "8 avos de final");
  assert.equal(ORG.normalizeCupRound("Eliminatórias"), null);
  const cup = ORG.parseCompetition("PO23", { season: "2026-27",
    escalao: "Sénior Feminino", phaseLabel: "16 avos de final", zone: "Zona 2" });
  const cupText = ORG.parseCompetition("Taça de Portugal", { season: "2026-27",
    escalao: "Sénior Feminino", phaseLabel: "16 avos de final" });
  assert.equal(cup.competitionId, cupText.competitionId);
  assert.equal(cup.kind, "taca"); assert.equal(cup.stageKind, "eliminatoria");
  assert.equal(cup.zone, ""); assert.equal(cup.eliminatoriaOrder, 3);
  assert.match(cup.phaseId, /:eliminatoria:16-avos-de-final$/);
  const league = ORG.parseCompetition("PO10", { season: "2026-27",
    escalao: "Sénior Feminino", phaseLabel: "Fase 1 · Zona 2" });
  assert.equal(league.kind, "campeonato");
  assert.equal(league.stageKind, "fase-zona");
  assert.equal(league.phaseName, "Fase 1"); assert.equal(league.zone, "Zona 2");
  assert.equal(league.eliminatoria, "");
  const mk = (id, opp, phaseLabel) => ({ id, date: "2026-10-10",
    finished: true, season: "2026-27", escalao: "Sénior Feminino",
    competition: "PO23", competitionName: "Taça de Portugal",
    competitionCode: "PO23", phaseLabel,
    phaseEntityId: "fase:pt:2026-27:senior-feminino:taca-portugal:eliminatorias",
    teamName: "Lusitano", oppName: opp, events: [{ id: id + "-e1" }],
    rosters: { MinhaEquipa: [], "Adversário": [] } });
  const games = [mk("po23-monte", "Monte", "1.ª eliminatória"),
    mk("po23-batalha", "Batalha", "2.ª eliminatória"),
    mk("po23-arca", "ARCA", "16 avos de final"),
    mk("po23-alpendorada", "Alpendorada", "16 avos de final")];
  const store = { minhaEquipa: "Lusitano", deletedAtletas: {},
    deletedTreinos: {}, equipas: [], games, atletas: {}, treinos: [],
    organizacao: { version: 4, countries: [], clubs: [], teams: [],
      memberships: [],
      competitions: [{ id: cup.competitionId, code: "PO23",
        name: "Taça de Portugal", season: "2026-27",
        escalao: "Sénior Feminino" }],
      phases: [{ id: "fase:pt:2026-27:senior-feminino:taca-portugal:eliminatorias",
        competitionId: cup.competitionId, name: "Eliminatórias",
        label: "Eliminatórias", zone: "" }],
      participations: [], fapTeams: [],
      manual: { competitions: [], phases: [], participations: [] } },
    fap: { escaloes: {} } };
  const org = ORG.applyOrganization(store);
  assert.deepEqual(store.games.map(g => g.id),
    ["po23-monte", "po23-batalha", "po23-arca", "po23-alpendorada"]);
  assert.equal(store.games.reduce((n, g) => n + g.events.length, 0), 4);
  assert.deepEqual(store.games.map(g => g.phaseLabel),
    ["1.ª eliminatória", "2.ª eliminatória", "16 avos de final", "16 avos de final"]);
  assert.ok(store.games.every(g => g.competitionKind === "taca" &&
    g.stageKind === "eliminatoria" && !g.zone &&
    /:eliminatoria:/.test(g.phaseEntityId)));
  assert.equal(org.competitions.filter(c => c.kind === "taca").length, 1);
  assert.deepEqual(org.phases.map(p => p.label),
    ["1.ª eliminatória", "2.ª eliminatória", "16 avos de final"]);
  assert.ok(!org.phases.some(p => p.label === "Eliminatórias"));
  const again = ORG.deriveOrganization(store);
  assert.equal(again.phases.length, org.phases.length);
  assert.equal(again.participations.length, org.participations.length);
  assert.equal(C.validateOrganization(org).ok, true);
});

ok("gestao etapa1 agenda recorrencia excepcoes denominadores exportacao", () => {
  const ev=G.normalizeGestaoEvent({id:"ev1",type:"treino",title:"Treino tatico",
    season:"2026-27",escalao:"Sénior Feminino",teamName:"Equipa A",
    date:"2027-01-04",startTime:"19:00",endTime:"20:30",arrivalTime:"18:40",
    location:"Pavilhao",transport:"Autocarro",notes:"Levar coletes",
    tags:["tatica"],attachments:[{id:"anexo-plano",name:"Plano",url:"https://example.com/plano",kind:"link",note:"versao 1",driveId:"drive-123",offline:true}],
    participants:[
      {cipa:"A7",numero:7,nome:"Ana",convocada:true,intencao:"confirmou",presenca:"presente",updatedAt:"2027-01-01T10:00:00.000Z"},
      {cipa:"B8",numero:8,nome:"Bia",convocada:true,intencao:"nao-respondeu",presenca:"por-registar",updatedAt:"2027-01-01T10:00:00.000Z"},
      {cipa:"C9",numero:9,nome:"Cris",convocada:false,intencao:"nao-vem",presenca:"dispensada",motivo:"lesao",updatedAt:"2027-01-01T10:00:00.000Z"}],
    recurrence:{freq:"semanal",weekdays:[1,3],interval:1,until:"2027-01-13"},
    exceptions:{"2027-01-06":{cancelled:true,updatedAt:"2027-01-02T10:00:00.000Z"},
      "2027-01-11":{overrides:{location:"Pavilhao B"},updatedAt:"2027-01-02T10:00:00.000Z"}},
    createdAt:"2027-01-01T09:00:00.000Z",updatedAt:"2027-01-01T10:00:00.000Z"});
  const occ=G.expandGestaoEvent(ev,"2027-01-01","2027-01-31");
  assert.deepEqual(occ.map(o=>o.date),
    ["2027-01-04","2027-01-06","2027-01-11","2027-01-13"]);
  assert.equal(occ[1].status,"cancelado"); // cancelada visivel, nao some
  assert.equal(occ[1].occurrenceId,"ev1@2027-01-06");
  assert.equal(occ[2].location,"Pavilhao B");
  assert.deepEqual(ev.attachments[0],{id:"anexo-plano",name:"Plano",
    url:"https://example.com/plano",kind:"link",note:"versao 1",
    driveId:"drive-123",offline:true});
  const weekStore={gestao:{version:1,events:[ev],deletedEvents:{}},treinos:[],fap:null};
  const week=G.gestaoWeekSummary(weekStore,"Sénior Feminino","2027-01-06");
  assert.deepEqual(week.events.map(o=>o.date),["2027-01-04"]); // semana exclui cancelada dos denominadores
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
g.myTeams=[myTeam("2026-27","Equipa A","Sénior Feminino")];g.settings={myTeamsSeason:"2026-27"};
  const store={gestao:g,treinos:[{id:"t1",date:"2027-01-04",escalao:"Sénior Feminino",teamName:"Equipa A",presencas:[{cipa:"A7",nome:"Ana",presente:true,carga:7}]}],fap:null};
  const alerts=G.gestaoAlerts(store,"2027-01-04");
  assert.ok(alerts.some(a=>a.kind==="retorno"));
  assert.ok(alerts.some(a=>a.kind==="documento"));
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


ok("gestao records estruturados preservam campos e sentAt aceita data", () => {
  const rec=G.normalizeGestaoRecord({id:"r-estruturado",kind:"sessao",
    title:"Sessao estruturada",season:"2026/27",escalao:"Sénior Feminino",
    teamName:"Equipa A",teamEntityId:"equipa:a-senior",date:"2027-01-04",
    blocksData:[{title:"6x5",durationMin:20,intensity:8}],
    eventId:"ev1",trainingId:"t1",templateId:"m1",
    planned:{durationMin:90,intensity:7},actual:{durationMin:80,intensity:8},
    focusSource:"tendencias",episodeType:"lesao",start:"2027-01-04",
    end:"2027-01-20",scaleMin:0,scaleMax:10,
    attemptsData:[{value:40},{value:42}],position:"Ponta Esq",
    libraryId:"l1",playbookId:"p1",videoUrl:"https://example.com/video",
    statRef:"jogo:g1",versionNo:3,parentId:"r-pai",
    links:[{kind:"playbook",id:"p1"}],packageItems:[{title:"Video"}],
    boardData:{frames:[{x:20,y:50}]},court:"inteiro",
    checklistItems:[{title:"Coletes",done:true}],
    equipmentState:{coletes:"entregue"},generatedKind:"plano-semanal",
    shareStatus:"pronto",revision:4,parentUpdatedAt:"2027-01-01T10:00:00.000Z",
    fieldUpdatedAt:{title:"2027-01-02T10:00:00.000Z"},
    attachments:[{id:"a1",name:"Plano",url:"https://example.com/plano",
      kind:"pdf",note:"offline",driveId:"drive-1",offline:true}],
    sentAt:"2027-01-03",createdAt:"2027-01-01T09:00:00.000Z",
    updatedAt:"2027-01-02T10:00:00.000Z"});
  assert.equal(rec.season,"2026-27");assert.equal(rec.sentAt,"2027-01-03");
  assert.equal(rec.blocksData[0].title,"6x5");
  assert.equal(rec.eventId,"ev1");assert.equal(rec.trainingId,"t1");
  assert.equal(rec.templateId,"m1");assert.equal(rec.planned.durationMin,90);
  assert.equal(rec.actual.intensity,8);assert.equal(rec.focusSource,"tendencias");
  assert.equal(rec.episodeType,"lesao");assert.equal(rec.start,"2027-01-04");
  assert.equal(rec.end,"2027-01-20");assert.equal(rec.teamEntityId,"equipa:a-senior");
  assert.equal(rec.scaleMin,0);assert.equal(rec.scaleMax,10);
  assert.equal(rec.attemptsData[1].value,42);assert.equal(rec.position,"Ponta Esq");
  assert.equal(rec.libraryId,"l1");assert.equal(rec.playbookId,"p1");
  assert.match(rec.videoUrl,/example/);assert.equal(rec.statRef,"jogo:g1");
  assert.equal(rec.versionNo,3);assert.equal(rec.parentId,"r-pai");
  assert.equal(rec.links[0].id,"p1");assert.equal(rec.packageItems[0].title,"Video");
  assert.equal(rec.boardData.frames[0].x,20);assert.equal(rec.court,"inteiro");
  assert.equal(rec.checklistItems[0].done,true);
  assert.equal(rec.equipmentState.coletes,"entregue");
  assert.equal(rec.generatedKind,"plano-semanal");assert.equal(rec.shareStatus,"pronto");
  assert.equal(rec.revision,4);
  assert.equal(rec.parentUpdatedAt,"2027-01-01T10:00:00.000Z");
  assert.equal(rec.fieldUpdatedAt.title,"2027-01-02T10:00:00.000Z");
  assert.equal(rec.attachments[0].driveId,"drive-1");
  assert.equal(rec.attachments[0].offline,true);
  const round=G.normalizeGestao({version:1,events:[],deletedEvents:{},
    sessions:[rec],deletedRecords:{}});
  assert.deepEqual(round.sessions[0].blocksData,rec.blocksData);
  assert.equal(round.sessions[0].sentAt,"2027-01-03");
});

ok("gestao disponibilidade por atleta escalao equipa data e ocorrencia", () => {
  let g=G.emptyGestao();
  g=G.upsertGestaoRecord(g,"availability",{id:"disp-ana",kind:"lesao",
    title:"Limitacao Ana",season:"2026-27",escalao:"Sénior Feminino",
    teamName:"Equipa A",teamEntityId:"equipa:a-senior",date:"2027-01-01",
    start:"2027-01-01",end:"2027-01-20",cipa:"A7",nome:"Ana",
    status:"limitada",episodeType:"lesao",zone:"joelho",
    restriction:"sem contacto",returnDate:"2027-01-10"},
    "2027-01-01T10:00:00.000Z");
  const st=G.gestaoAvailabilityStatus(g,"A7","Sénior Feminino",
    "equipa:a-senior","2027-01-12");
  assert.equal(st.status,"limitada");assert.equal(st.active,true);
  assert.equal(st.overdue,true);assert.equal(st.recordId,"disp-ana");
  // Corpo unico: episodio num escalao/equipa avisa nos outros.
  assert.equal(G.gestaoAvailabilityStatus(g,"A7","Sub18 Feminino",
    "equipa:a-senior","2027-01-12").status,"limitada");
  assert.equal(G.gestaoAvailabilityStatus(g,"A7","Sénior Feminino",
    "equipa:outra","2027-01-12").status,"limitada");
  assert.equal(G.gestaoAvailabilityStatus(g,"A7","Sénior Feminino",
    "equipa:a-senior","2027-01-21").status,"disponivel");
  const occ={occurrenceId:"ev@2027-01-12",eventId:"ev",date:"2027-01-12",
    escalao:"Sénior Feminino",teamEntityId:"equipa:a-senior",participants:[
    {cipa:"A7",numero:7,nome:"Ana",convocada:true,intencao:"confirmou",presenca:"por-registar"},
    {cipa:"B8",numero:8,nome:"Bia",convocada:true,intencao:"confirmou",presenca:"por-registar"}]};
  const avail=G.gestaoAvailabilityForOccurrence({gestao:g},occ);
  assert.equal(avail.counts.total,2);assert.equal(avail.counts.limitada,1);
  assert.equal(avail.counts.disponivel,1);assert.equal(avail.warnings.length,1);
  assert.equal(avail.warnings[0].refId,"disp-ana");
  assert.equal(avail.warnings[0].occurrenceId,"ev@2027-01-12");
});

ok("gestao carga sessao blocos previsto realizado e carga planeada", () => {
  const session={id:"s-carga",kind:"sessao",title:"Defesa",season:"2026-27",
    escalao:"Sénior Feminino",teamName:"Equipa A",date:"2027-01-04",
    durationMin:90,intensity:7,status:"fechado",
    planned:{durationMin:90,intensity:7},actual:{durationMin:80,intensity:8},
    blocksData:[{title:"Aquecimento",durationMin:15,intensity:4},
      {title:"6x5",durationMin:25,intensity:9}]};
  const load=G.gestaoSessionLoad(session);
  assert.equal(load.plannedLoad,630);assert.equal(load.actualLoad,640);
  assert.equal(load.blockLoad,285);assert.equal(load.deviation,10);
  assert.ok(Math.abs(load.completionPct-101.6)<0.01);
  let g=G.upsertGestaoRecord(G.emptyGestao(),"sessions",session,
    "2027-01-04T10:00:00.000Z");
  g=G.upsertGestaoRecord(g,"sessions",{...session,id:"s-carga-2",
    date:"2027-01-06",planned:{durationMin:60,intensity:5},
    actual:null,status:"planeado",blocksData:[]},"2027-01-04T11:00:00.000Z");
  g=G.upsertGestaoRecord(g,"sessions",{...session,id:"s-sub18",
    escalao:"Sub18 Feminino",date:"2027-01-06"},"2027-01-04T12:00:00.000Z");
g.myTeams=[myTeam("2026-27","Equipa A","Sénior Feminino")];g.settings={myTeamsSeason:"2026-27"};
  const planned=G.gestaoPlannedLoad({gestao:g},"Sénior Feminino",
    "2027-01-04","2027-01-10");
  assert.equal(planned.sessions,2);assert.equal(planned.plannedLoad,930);
  assert.equal(planned.plannedDurationMin,150);
  assert.equal(planned.byDate["2027-01-06"],300);
  assert.equal(planned.byWeek["2027-01-04"],930);
});

ok("gestao desenvolvimento serie comparacao posicao e biblioteca pesquisa", () => {
  const records=[
    {id:"d1",kind:"teste",title:"Salto",indicator:"CMJ",escalao:"Sénior Feminino",
     teamName:"Equipa A",date:"2026-09-01",cipa:"A7",nome:"Ana",value:40,unit:"cm",position:"Ponta Esq"},
    {id:"d2",kind:"teste",title:"Salto",indicator:"CMJ",escalao:"Sénior Feminino",
     teamName:"Equipa A",date:"2027-01-10",cipa:"A7",nome:"Ana",unit:"cm",
     position:"Ponta Esq",attemptsData:[{value:42},{value:44}]},
    {id:"d3",kind:"teste",title:"Salto",indicator:"CMJ",escalao:"Sénior Feminino",
     teamName:"Equipa A",date:"2027-01-10",cipa:"B8",nome:"Bia",value:38,unit:"cm",position:"Ponta Esq"},
    {id:"d4",kind:"teste",title:"Salto",indicator:"CMJ",escalao:"Sub18 Feminino",
     teamName:"Equipa A",date:"2027-01-10",cipa:"C9",nome:"Cris",value:50,unit:"cm",position:"Ponta Esq"}];
  const series=G.gestaoDevelopmentSeries(records,"A7","Salto");
  assert.equal(series.n,2);assert.equal(series.first.value,40);
  assert.equal(series.last.value,44);assert.equal(series.delta,4);
  assert.equal(series.deltaPct,10);assert.equal(series.trend,"subida");
  const comp=G.gestaoComparison(records,{escalao:"Sénior Feminino",
    position:"Ponta Esq",title:"Salto"});
  assert.equal(comp.n,2);assert.equal(comp.mean,41);assert.equal(comp.median,41);
  assert.equal(comp.rows[0].nome,"Ana");assert.equal(comp.rows[0].rank,1);
  assert.equal(comp.rows[0].percentile,100);assert.equal(comp.rows[1].deltaMean,-3);
  const library=[
    {id:"l1",kind:"exercicio",title:"Superioridade 6x5",escalao:"Sénior Feminino",
     category:"tatica",objective:"fechar centro",positions:"Ponta Esq, Central",
     tags:["6x5"],favourite:true,description:"Exercicio de superioridade"},
    {id:"l2",kind:"exercicio",title:"Transicao",escalao:"Sénior Feminino",
     category:"fisico",objective:"correr",positions:"Ponta Dir",tags:["contra-ataque"]},
    {id:"l3",kind:"documento",title:"Superioridade arquivo",escalao:"Sénior Feminino",
     category:"tatica",archived:true}];
  const found=G.gestaoLibrarySearch(library,"superioridade 6x5",
    {escalao:"Sénior Feminino",category:"tatica",position:"Ponta Esq"});
  assert.deepEqual(found.map(r=>r.id),["l1"]);assert.ok(found[0].score>10);
  assert.equal(G.gestaoLibrarySearch(library,"superioridade",
    {includeArchived:true}).length,2);
});

ok("gestao etapas4-6 melhor tentativa direccao arquivados posicao csv pacote relatorio", () => {
  // Melhor tentativa: sprint/direccao = minimo, invalida fora,
  // value cache errado nao sobrepoe tentativas validas.
  const sprint={id:"sp1",kind:"teste",title:"Sprint 20m",indicator:"Sprint 20m",
    testType:"sprint",direction:"min",escalao:"Sénior Feminino",
    teamName:"Equipa A",date:"2027-01-10",cipa:"A7",nome:"Ana",value:9.9,
    unit:"s",position:"Ponta Esq",protocol:"fotocelulas",conditions:"piso seco",
    attemptsData:[{value:3.4,valid:true},{value:3.1,valid:false},
      {value:3.25,valid:true}]};
  assert.equal(G.gestaoBestAttempt(sprint).value,3.25);
  assert.equal(G.gestaoBestAttempt(sprint).validAttempts,2);
  assert.equal(G.gestaoBestAttempt({...sprint,direction:"",
    attemptsData:[{value:3.4},{value:3.2}]}).value,3.2);
  assert.equal(G.gestaoBestAttempt({kind:"teste",testType:"salto",
    attemptsData:[{value:40},{value:44,valid:false},{value:42}]}).value,42);
  assert.equal(G.gestaoBestAttempt({kind:"teste",value:50,
    attempts:"50 | cm | inválida"}).value,null);
  // Serie/comparacao: arquivado fora, indicador exacto, posicao e
  // rank por direccao (menor sprint fica em primeiro).
  const recs=[sprint,
    {id:"sp2",kind:"teste",title:"Sprint 20m",indicator:"Sprint 20m",
     testType:"sprint",direction:"min",escalao:"Sénior Feminino",
     teamName:"Equipa A",date:"2027-01-10",cipa:"B8",nome:"Bia",value:3.5,
     unit:"s",position:"Ponta Esq"},
    {id:"sp3",kind:"teste",title:"Sprint 20m",indicator:"Sprint 20m",
     testType:"sprint",direction:"min",escalao:"Sénior Feminino",
     teamName:"Equipa A",date:"2027-01-11",cipa:"A7",nome:"Ana",value:2.9,
     unit:"s",position:"Ponta Esq",archived:true},
    {id:"sp4",kind:"teste",title:"Sprint 20m extra",indicator:"Sprint 20m extra",
     testType:"sprint",escalao:"Sénior Feminino",teamName:"Equipa A",
     date:"2027-01-12",cipa:"A7",nome:"Ana",value:2.8,unit:"s",
     position:"Central"}];
  const serie=G.gestaoDevelopmentSeries(recs,"A7","Sprint 20m");
  assert.equal(serie.n,1);assert.equal(serie.last.value,3.25);
  assert.equal(serie.direction,"min");
  const comp=G.gestaoComparison(recs,{escalao:"Sénior Feminino",
    position:"Ponta Esq",title:"Sprint 20m"});
  assert.equal(comp.n,2);assert.equal(comp.rows[0].nome,"Ana");
  assert.equal(comp.direction,"min");assert.ok(comp.sampleWarning);
  // CSV PT mapeado + validacao escalao/tipo/escala.
  const preview=G.parseGestaoCsvPreview(
    "titulo;escalao;equipa;data;atleta;cipa;indicador;valor;unidade;posicao;tipo_teste;direccao\n"+
    "Sprint;Sénior Feminino;Equipa A;2027-01-10;Ana;A7;Sprint 20m;3,25;s;Ponta Esq;sprint;min\n"+
    "Mau;Juvenil;Equipa A;2027-01-10;Ana;A7;X;1;s;;salto;max",
    "development");
  assert.equal(preview.rows.length,1);assert.equal(preview.rows[0].value,3.25);
  assert.equal(preview.rows[0].position,"Ponta Esq");
  assert.ok(preview.mapping.some(m=>m.from==="titulo"&&m.to==="title"));
  assert.ok(preview.errors.some(e=>/Escalão inválido/.test(e.message)));
  const escala=G.parseGestaoCsvPreview(
    "title;escalao;kind;value;scaleMin;scaleMax\nAval;Sénior Feminino;avaliacao;11;1;10",
    "development");
  assert.equal(escala.rows.length,0);
  assert.ok(escala.errors.some(e=>/acima da escala/.test(e.message)));
  // Campos novos preservados na normalizacao.
  const norm=G.normalizeGestaoRecord({id:"dev-novo",kind:"formulario",
    title:"Sono",escalao:"Sub18 Feminino",teamName:"Equipa A",
    area:"comportamento",testType:"resistencia",direction:"min",
    reviewDate:"2027-02-01",conditions:"manha",
    formData:[{question:"Sono",answer:"8h"}],
    imageUrl:"https://example.com/img.png"});
  assert.equal(norm.area,"comportamento");assert.equal(norm.reviewDate,"2027-02-01");
  assert.equal(norm.formData[0].answer,"8h");assert.match(norm.imageUrl,/example/);
  // Pacote de jogo exacto: so anexados a este jogo, secoes completas,
  // quadro de outro jogo/escalao nao entra.
  let g=G.emptyGestao();
  g=G.upsertGestaoEvent(g,{id:"jogo1",type:"jogo",title:"Equipa A x B",
    season:"2026-27",escalao:"Sénior Feminino",teamName:"Equipa A",
    date:"2027-01-16",fapRef:"fap:jogo1",participants:[{cipa:"A7",numero:7,nome:"Ana",
      convocada:true,intencao:"confirmou",presenca:"por-registar"}]},
    "2027-01-10T10:00:00.000Z");
  const add=(col,rec)=>{g=G.upsertGestaoRecord(g,col,rec,
    "2027-01-10T10:00:00.000Z");};
  add("library",{id:"plano1",kind:"plano-adversario",title:"Plano B",
    escalao:"Sénior Feminino",teamName:"Equipa A",attachTo:"evento:jogo1@2027-01-16",
    versionNo:2,videoUrl:"https://youtube.com/watch?v=abc"});
  add("library",{id:"doc1",kind:"reuniao",title:"Reuniao pre-jogo",
    escalao:"Sénior Feminino",teamName:"Equipa A",
    attachTo:"evento:jogo1@2027-01-16"});
  add("boards",{id:"quadro1",kind:"diagrama-jogada",title:"Saida 6x5",
    escalao:"Sénior Feminino",teamName:"Equipa A",
    attachTo:"evento:jogo1@2027-01-16",playbookId:"play1",
    frames:"jogador|20|50|7"});
  add("boards",{id:"quadro-outro",kind:"diagrama-jogada",title:"Quadro Sub18",
    escalao:"Sub18 Feminino",teamName:"Equipa A",frames:"jogador|20|50|9"});
  const store={gestao:g,treinos:[],fap:null,
    playbook:{plays:[{id:"play1",name:"Jogada 1",escalao:"Sénior Feminino",
      phase:"ofensiva",system:"6x5",active:true},
      {id:"play2",name:"Jogada Sub18",escalao:"Sub18 Feminino",active:true}]}};
  const pacote=G.gestaoCommunicationText(store,"pacote-jogo",
    {occurrenceId:"jogo1@2027-01-16",escalao:"Sénior Feminino"});
  for(const sec of ["CONVOCAT","PLANO (1)","DOCUMENTOS/BIBLIOTECA",
      "QUADROS (1)","PLAYBOOK (1)","PLAYLIST YOUTUBE (1)"])
    assert.ok(pacote.includes(sec),"pacote sem "+sec+" :: "+pacote);
  assert.ok(pacote.includes("Plano B")&&pacote.includes("Saida 6x5"));
  assert.ok(!pacote.includes("Quadro Sub18")&&!pacote.includes("Jogada Sub18"));
  // Relatorio individual: objectivos 2-4/prazo/revisao, testes n/contexto,
  // sem causalidade, tecto de 1 pagina (<=40 linhas).
  add("development",{id:"obj1",kind:"objectivo",title:"Defesa 1x1",
    escalao:"Sénior Feminino",teamName:"Equipa A",date:"2027-01-01",
    cipa:"A7",nome:"Ana",indicator:"duelos ganhos",dueDate:"2027-03-01",
    reviewDate:"2027-02-01",status:"em-curso"});
  add("development",sprint);
  const rel=G.gestaoIndividualReport({gestao:g,treinos:[],fap:null},
    "A7","Sénior Feminino","2027-01-20");
  assert.ok(rel.text.includes("Objectivos activos 1/4"));
  assert.ok(rel.text.includes("revisão 2027-02-01"));
  assert.ok(rel.text.includes("n=1")&&rel.text.includes("fotocelulas"));
  assert.ok(rel.text.includes("sem causalidade"));
  assert.ok(rel.text.split("\n").length<=40);
  // Biblioteca: arquivado fora, epoca/posicao filtram.
  const lib=[{id:"l1",kind:"exercicio",title:"6x5",escalao:"Sénior Feminino",
      season:"2026-27",category:"Táctica colectiva",positions:"Central"},
    {id:"l2",kind:"relatorio",title:"6x5 antigo",escalao:"Sénior Feminino",
      season:"2025-26",category:"Relatório",positions:"Central",archived:true}];
  assert.deepEqual(G.gestaoLibrarySearch(lib,"6x5",
    {season:"2026-27",position:"Central"}).map(r=>r.id),["l1"]);
});

ok("gestao comunicacao todos tipos relatorio individual e faltas repetidas", () => {
  const mkEvent=(id,date,presenca,intencao="confirmou")=>({id,type:"treino",
    title:"Treino "+date,season:"2026-27",escalao:"Sénior Feminino",
    teamName:"Equipa A",date,startTime:"19:00",endTime:"20:30",
    location:"Pavilhao",participants:[
      {cipa:"A7",numero:7,nome:"Ana",convocada:true,intencao,presenca,
       updatedAt:"2027-01-01T10:00:00.000Z"},
      {cipa:"B8",numero:8,nome:"Bia",convocada:true,intencao:"confirmou",
       presenca:"presente",updatedAt:"2027-01-01T10:00:00.000Z"}],
    createdAt:"2027-01-01T09:00:00.000Z",updatedAt:"2027-01-01T10:00:00.000Z"});
  let g=G.emptyGestao();
  [mkEvent("ev-a","2027-01-05","ausente"),mkEvent("ev-b","2027-01-12","ausente"),
   mkEvent("ev-c","2027-01-19","presente"),
   {id:"ev-jogo",type:"jogo",title:"Equipa A x Equipa B",season:"2026-27",
    escalao:"Sénior Feminino",teamName:"Equipa A",date:"2027-01-09",
    startTime:"18:30",arrivalTime:"17:30",location:"Pavilhao",
    fapRef:"fap:1",participants:mkEvent("x","2027-01-09","por-registar").participants,
    attachments:[{id:"an1",name:"Plano jogo",url:"https://example.com/plano",
      kind:"pdf",note:"",driveId:"drive-jogo",offline:true}],
    createdAt:"2027-01-01T09:00:00.000Z",updatedAt:"2027-01-01T10:00:00.000Z"}
  ].forEach(e=>{g=G.upsertGestaoEvent(g,e,"2027-01-01T10:00:00.000Z");});
  g=G.upsertGestaoRecord(g,"library",{id:"pacote-1",kind:"plano-adversario",
    title:"Plano adversario",escalao:"Sénior Feminino",teamName:"Equipa A",
    eventId:"ev-jogo",packageItems:[{title:"Video adversario",
      url:"https://example.com/video"}],
    checklistItems:[{title:"Coletes",done:true},{title:"Bolas",done:false}]},
    "2027-01-02T10:00:00.000Z");
  g=G.upsertGestaoRecord(g,"development",{id:"dev-ana",kind:"teste",
    title:"Salto",escalao:"Sénior Feminino",teamName:"Equipa A",
    date:"2027-01-10",cipa:"A7",nome:"Ana",value:44,unit:"cm"},
    "2027-01-10T10:00:00.000Z");
g.myTeams=[myTeam("2026-27","Equipa A","Sénior Feminino")];g.settings={myTeamsSeason:"2026-27"};
  const store={gestao:g,treinos:[],fap:null};
  const repeated=G.gestaoRepeatedAbsences(store,"Sénior Feminino","2027-01-20");
  assert.equal(repeated.length,1);assert.equal(repeated[0].cipa,"A7");
  assert.equal(repeated[0].faltas,2);assert.equal(repeated[0].convocadas,4);
  assert.equal(repeated[0].pct,66.7); // denominador: presencas registadas
  assert.equal(repeated[0].lastOccurrenceId,"ev-b@2027-01-12");
  const individual=G.gestaoIndividualReport(store,"A7","Sénior Feminino","2027-01-20");
  assert.equal(individual.nome,"Ana");assert.equal(individual.presencas.presentes,1);
  assert.equal(individual.presencas.convocadas,4);
  assert.match(individual.text,/1\/3 \(33[.,]3%\)/);
  assert.match(individual.text,/Faltas repetidas.*2\/3 presenças registadas \(66[.,]7%\)/);
  assert.match(individual.text,/Salto 44 cm/);
  assert.match(G.gestaoCommunicationText(store,"plano-semanal",
    {escalao:"Sénior Feminino",today:"2027-01-06"}),/PLANO SEMANAL/);
  assert.match(G.gestaoCommunicationText(store,"plano-semanal",
    {escalao:"Sénior Feminino",today:"2027-01-06"}),/Equipa A x Equipa B/);
  const occ=G.gestaoOccurrences(store,"2027-01-09","2027-01-09")
    .find(o=>o.eventId==="ev-jogo");
  assert.match(G.gestaoCommunicationText(store,"convocatoria",
    {occurrenceId:occ.occurrenceId,today:"2027-01-06"}),/CONVOCATÓRIA/);
  const change=G.gestaoCommunicationText(store,"alteracao-horario",
    {occurrenceId:occ.occurrenceId,today:"2027-01-06",
     previous:{date:"2027-01-09",startTime:"17:00",location:"Pavilhao B"}});
  assert.match(change,/Hora: 17:00 → 18:30/);
  assert.match(change,/Local: Pavilhao B → Pavilhao/);
  const pack=G.gestaoCommunicationText(store,"pacote-jogo",
    {occurrenceId:occ.occurrenceId,today:"2027-01-06"});
  assert.match(pack,/PACOTE DE JOGO/);assert.match(pack,/Video adversario/);
  assert.match(pack,/\[x\] Coletes/);assert.match(pack,/Plano jogo/);
  assert.match(G.gestaoCommunicationText(store,"resumo",
    {escalao:"Sénior Feminino",today:"2027-01-06"}),/RELATÓRIO SEMANAL/);
});

ok("gestao csv all preview erros validos e importacao auditada", () => {
  let g=G.upsertGestaoRecord(G.emptyGestao(),"development",
    {id:"d-csv",kind:"teste",title:"Salto; vertical",season:"2026-27",
     escalao:"Sénior Feminino",teamName:"Equipa A",date:"2027-01-10",
     cipa:"A7",nome:"Ana",value:44,unit:"cm",
     attemptsData:[{value:42},{value:44}],sentAt:"2027-01-10"},
    "2027-01-10T10:00:00.000Z");
  g=G.upsertGestaoEvent(g,{id:"ev-csv",type:"reuniao",title:"Reuniao CSV",
    season:"2026-27",escalao:"Sénior Feminino",teamName:"Equipa A",
    date:"2027-01-11",participants:[]},"2027-01-10T11:00:00.000Z");
  const csv=G.gestaoCsvAll(g);
  assert.match(csv,/collection;id;kind;title/);
  assert.match(csv,/"development";"d-csv";"teste";"Salto; vertical"/);
  assert.match(csv,/"events";"ev-csv";"reuniao";"Reuniao CSV"/);
  const preview=G.parseGestaoCsvPreview(csv);
  assert.equal(preview.valid,true);assert.ok(preview.rows.length>=3);
  assert.equal(preview.rows.find(r=>r.id==="d-csv").attemptsData[1].value,44);
  assert.equal(preview.rows.find(r=>r.id==="ev-csv").collection,"events");
  const bad=G.parseGestaoCsvPreview(
    "id;title;date;value;sentAt\n"+
    "x1;Salto;2027-02-30;abc;ontem\n"+
    "x1;;2027-01-10;42;2027-01-10","development");
  assert.equal(bad.valid,false);assert.equal(bad.rows.length,0);
  assert.ok(bad.errors.some(e=>e.line===2&&e.field==="date"));
  assert.ok(bad.errors.some(e=>e.line===2&&e.field==="value"));
  assert.ok(bad.errors.some(e=>e.line===3&&e.field==="id"));
  assert.ok(bad.errors.some(e=>e.line===3&&e.field==="title"));
  const good=G.parseGestaoCsvPreview(
    "title;escalao;teamName;date;nome;value;unit;sentAt\n"+
    "Sprint;Sénior Feminino;Equipa A;2027-01-04;Ana;3,2;s;2027-01-04",
    "development");
  assert.equal(good.valid,true);assert.equal(good.rows[0].value,3.2);
  assert.equal(good.rows[0].sentAt,"2027-01-04");
  const imported=G.gestaoImportRecords(G.emptyGestao(),"development",
    good.rows,"2027-01-05T10:00:00.000Z","aparelho-teste");
  assert.equal(imported.development.length,1);
  assert.ok(imported.audit.some(r=>r.generatedKind==="importar"));
});

ok("gestao merge field-level records eventos conflitos visiveis e audit", () => {
  const baseRecord={id:"r-merge",kind:"sessao",title:"Titulo base",
    season:"2026-27",escalao:"Sénior Feminino",teamName:"Equipa A",
    date:"2027-01-04",objective:"base",notes:"base"};
  const base=G.upsertGestaoRecord(G.emptyGestao(),"sessions",baseRecord,
    "2027-01-01T10:00:00.000Z","local");
  const local=G.upsertGestaoRecord(base,"sessions",
    {...base.sessions[0],title:"Titulo local",objective:"objectivo local"},
    "2027-01-02T10:00:00.000Z","local");
  const remote=G.upsertGestaoRecord(base,"sessions",
    {...base.sessions[0],title:"Titulo remoto",notes:"nota remota"},
    "2027-01-03T10:00:00.000Z","remoto");
  const merged=G.mergeGestao(local,remote);
  assert.equal(merged.sessions[0].title,"Titulo remoto");
  assert.equal(merged.sessions[0].objective,"objectivo local");
  assert.equal(merged.sessions[0].notes,"nota remota");
  const conflict=merged.conflicts.find(c=>c.collection==="sessions"&&
    c.recordId==="r-merge"&&c.field==="title");
  assert.ok(conflict);assert.equal(conflict.localValue,"Titulo local");
  assert.equal(conflict.remoteValue,"Titulo remoto");
  assert.equal(conflict.chosenValue,"Titulo remoto");
  assert.equal(conflict.parentUpdatedAt,"2027-01-01T10:00:00.000Z");
  assert.equal(G.mergeGestao(merged,merged).conflicts
    .filter(c=>c.id===conflict.id).length,1);
  const remoteAgain=G.upsertGestaoRecord(remote,"sessions",
    {...remote.sessions[0],notes:"nota remota 2"},
    "2027-01-03T12:00:00.000Z","remoto");
  assert.equal(G.mergeGestao(local,remoteAgain).sessions[0].objective,
    "objectivo local");
  const baseEvent={id:"ev-merge",type:"treino",title:"Treino base",
    season:"2026-27",escalao:"Sénior Feminino",teamName:"Equipa A",
    date:"2027-01-04",location:"Pavilhao A",notes:"base",participants:[]};
  const eventBase=G.upsertGestaoEvent(G.emptyGestao(),baseEvent,
    "2027-01-01T10:00:00.000Z","local");
  const eventLocal=G.upsertGestaoEvent(eventBase,
    {...eventBase.events[0],title:"Treino local",location:"Pavilhao B"},
    "2027-01-02T10:00:00.000Z","local");
  const eventRemote=G.upsertGestaoEvent(eventBase,
    {...eventBase.events[0],title:"Treino remoto",notes:"nota remota"},
    "2027-01-03T10:00:00.000Z","remoto");
  const eventMerged=G.mergeGestao(eventLocal,eventRemote);
  assert.equal(eventMerged.events[0].title,"Treino remoto");
  assert.equal(eventMerged.events[0].location,"Pavilhao B");
  assert.equal(eventMerged.events[0].notes,"nota remota");
  assert.ok(eventMerged.conflicts.some(c=>c.collection==="events"&&
    c.field==="title"&&c.eventId==="ev-merge"));
  const auditKinds=eventMerged.audit.map(r=>r.generatedKind);
  assert.ok(auditKinds.includes("criar"));assert.ok(auditKinds.includes("editar"));
  const deletedEvent=G.removeGestaoEvent(eventMerged,"ev-merge",
    "2027-01-04T10:00:00.000Z","local");
  assert.ok(deletedEvent.audit.some(r=>r.generatedKind==="apagar"&&
    r.statRef==="events:ev-merge"));
  const deletedRecord=G.removeGestaoRecord(merged,"sessions","r-merge",
    "2027-01-04T10:00:00.000Z","local");
  assert.ok(deletedRecord.audit.some(r=>r.generatedKind==="apagar"&&
    r.statRef==="sessions:r-merge"));
  const entry=G.gestaoAuditEntry("importar","development",
    {id:"d1",title:"Salto",escalao:"Sénior Feminino"},
    "2027-01-05T10:00:00.000Z","aparelho-x","lote CSV");
  assert.equal(entry.generatedKind,"importar");
  assert.equal(entry.statRef,"development:d1");
  assert.match(entry.notes,/importar.*lote CSV.*aparelho-x/);
});

ok("gestao alertas refs exactas faltas repetidas e testes antigos percentagem", () => {
  const participant=(cipa,nome,presenca,intencao="confirmou")=>({cipa,
    numero:cipa==="A7"?7:8,nome,convocada:true,intencao,presenca,
    updatedAt:"2027-01-01T10:00:00.000Z"});
  const event=(id,date,anaPresenca,intencao="confirmou")=>({id,type:"treino",
    title:"Treino "+date,season:"2026-27",escalao:"Sénior Feminino",
    teamName:"Equipa A",date,participants:[
      participant("A7","Ana",anaPresenca,intencao),
      participant("B8","Bia","presente")],
    createdAt:"2027-01-01T09:00:00.000Z",updatedAt:"2027-01-01T10:00:00.000Z"});
  let g=G.emptyGestao();
  [event("ev-1","2027-01-05","ausente"),event("ev-2","2027-01-12","ausente"),
   event("ev-3","2027-01-20","por-registar","nao-respondeu")]
    .forEach(e=>{g=G.upsertGestaoEvent(g,e,"2027-01-01T10:00:00.000Z");});
  const add=(col,rec)=>{g=G.upsertGestaoRecord(g,col,rec,
    "2027-01-15T10:00:00.000Z");};
  add("development",{id:"teste-antigo",kind:"teste",title:"Salto",
    escalao:"Sénior Feminino",teamName:"Equipa A",date:"2026-09-01",
    cipa:"A7",nome:"Ana",value:40,unit:"cm"});
  add("development",{id:"teste-novo",kind:"teste",title:"Salto",
    escalao:"Sénior Feminino",teamName:"Equipa A",date:"2027-01-10",
    cipa:"B8",nome:"Bia",value:38,unit:"cm"});
  add("availability",{id:"disp-1",kind:"lesao",title:"Retorno Ana",
    escalao:"Sénior Feminino",teamName:"Equipa A",date:"2027-01-01",
    cipa:"A7",nome:"Ana",status:"limitada",restriction:"sem contacto",
    returnDate:"2027-01-18"});
  add("operation",{id:"op-1",kind:"documento-admin",title:"Exame Ana",
    escalao:"Sénior Feminino",teamName:"Equipa A",cipa:"A7",nome:"Ana",
    dueDate:"2027-01-19",status:"activo"});
g.myTeams=[myTeam("2026-27","Equipa A","Sénior Feminino")];g.settings={myTeamsSeason:"2026-27"};
  const alerts=G.gestaoAlerts({gestao:g,treinos:[],fap:null},"2027-01-20");
  const nao=alerts.find(a=>a.kind==="nao-respondidas");
  assert.equal(nao.refTab,"agenda");assert.equal(nao.refId,"ev-3");
  assert.equal(nao.occurrenceId,"ev-3@2027-01-20");
  assert.match(nao.detail,/1\/2 com intenção registada \(50%\)/);
  const faltas=alerts.find(a=>a.kind==="faltas-repetidas");
  assert.equal(faltas.refTab,"agenda");assert.equal(faltas.refId,"A7");
  assert.equal(faltas.occurrenceId,"ev-2@2027-01-12");
  assert.equal(faltas.pct,100);assert.match(faltas.detail,/2\/2 presenças registadas/);
  const teste=alerts.find(a=>a.kind==="teste");
  assert.equal(teste.refTab,"desenvolvimento");assert.equal(teste.refId,"teste-antigo");
  assert.equal(teste.occurrenceId,"");assert.equal(teste.pct,50);
  assert.match(teste.detail,/1\/2 testes actuais antigos \(50%\)/);
  assert.equal(alerts.find(a=>a.kind==="retorno").refId,"disp-1");
  assert.equal(alerts.find(a=>a.kind==="documento").refTab,"operacao");
  assert.equal(alerts.find(a=>a.kind==="documento").refId,"op-1");
  assert.ok(alerts.every(a=>a.ref===a.refTab&&"refId" in a&&"occurrenceId" in a));
});

ok("gestao arquivar epoca eventos e records sem apagar outras epocas", () => {
  let g=G.emptyGestao();
  g=G.upsertGestaoEvent(g,{id:"ev-antigo",type:"reuniao",title:"Reuniao antiga",
    season:"2025-26",escalao:"Sénior Feminino",teamName:"Equipa A",
    date:"2026-01-10",participants:[]},"2026-01-01T10:00:00.000Z");
  g=G.upsertGestaoEvent(g,{id:"ev-actual",type:"reuniao",title:"Reuniao actual",
    season:"2026-27",escalao:"Sénior Feminino",teamName:"Equipa A",
    date:"2027-01-10",participants:[]},"2027-01-01T10:00:00.000Z");
  g=G.upsertGestaoRecord(g,"sessions",{id:"s-antiga",kind:"sessao",
    title:"Sessao antiga",season:"2025-26",escalao:"Sénior Feminino",
    teamName:"Equipa A",date:"2026-01-10"},"2026-01-01T10:00:00.000Z");
  g=G.upsertGestaoRecord(g,"library",{id:"l-sem-epoca",kind:"exercicio",
    title:"Exercicio reutilizavel",escalao:"Sénior Feminino",
    teamName:"Equipa A"},"2026-01-01T10:00:00.000Z");
  const archived=G.gestaoArchiveSeason(g,"2025/26","2027-06-01T10:00:00.000Z");
  assert.equal(archived.events.find(e=>e.id==="ev-antigo").archived,true);
  assert.equal(archived.events.find(e=>e.id==="ev-actual").archived,false);
  assert.equal(archived.sessions[0].archived,true);
  assert.equal(archived.library[0].archived,false);
  assert.ok(archived.audit.some(r=>r.generatedKind==="arquivar"&&
    /eventos 1 · registos 1/.test(r.notes)));
  const occ=G.gestaoOccurrences({gestao:archived,treinos:[],fap:null},
    "2026-01-01","2027-01-31");
  assert.deepEqual(occ.map(o=>o.eventId),["ev-actual"]);
});

ok("gestao scrub atleta anonimiza nome sem cipa audit comunicacao notas titulos", () => {
  let g=G.emptyGestao();
  g=G.upsertGestaoEvent(g,{id:"ev-scrub",type:"treino",
    title:"Treino Maria Beatriz Leao",season:"2026-27",
    escalao:"Sénior Feminino",teamName:"Equipa A",date:"2027-01-04",
    notes:"Maria Leao com carga reduzida",participants:[
      {cipa:"M9",numero:9,nome:"Maria Beatriz Leao",convocada:true,
       intencao:"confirmou",presenca:"presente",
       updatedAt:"2027-01-01T10:00:00.000Z"},
      {cipa:"B8",numero:8,nome:"Bia",convocada:true,intencao:"confirmou",
       presenca:"presente",motivo:"trabalhou com Maria Leao",
       updatedAt:"2027-01-01T10:00:00.000Z"}]},
    "2027-01-01T10:00:00.000Z");
  g=G.upsertGestaoRecord(g,"operation",{id:"op-maria",kind:"documento-admin",
    title:"Exame Maria Beatriz Leao",escalao:"Sénior Feminino",
    teamName:"Equipa A",cipa:"M9",nome:"Maria Beatriz Leao",
    dueDate:"2027-01-20"},"2027-01-02T10:00:00.000Z");
  g=G.upsertGestaoRecord(g,"communications",{id:"com-sem-cipa",
    kind:"registo-envio",title:"Aviso Maria Leao",escalao:"Sénior Feminino",
    teamName:"Equipa A",date:"2027-01-03",channel:"WhatsApp",
    message:"Maria Beatriz Leao chega mais tarde. Maria Leao confirmou.",
    notes:"Falar com Maria Leao",sentAt:"2027-01-03"},
    "2027-01-03T10:00:00.000Z");
  g=G.upsertGestaoRecord(g,"library",{id:"lib-sem-cipa",kind:"documento",
    title:"Plano Maria Leao",escalao:"Sénior Feminino",teamName:"Equipa A",
    description:"Exercicios para Maria Beatriz Leao",
    blocksData:[{title:"Bloco Maria Leao"}]},"2027-01-03T11:00:00.000Z");
  const scrub=G.removeAthleteFromGestao(g,"M9");
  const json=JSON.stringify(scrub.gestao);
  assert.equal(scrub.gestao.events[0].participants.length,1);
  assert.equal(scrub.gestao.operation.length,0);
  assert.equal(scrub.gestao.communications.length,1);
  assert.match(scrub.gestao.communications[0].message,/Atleta removida/);
  assert.doesNotMatch(json,/Maria Beatriz|Maria Leao|M9/);
  assert.ok(scrub.anonymized>=3);assert.ok(scrub.removed>=1);
  assert.ok(scrub.namesKnown>=2);
});


ok("gestao etapas7-10 operacao comunicacao coachos arquivo privacidade", () => {
  let g=G.emptyGestao();
  g.settings={cargaLimiarSemanal:100,documentoAlertaDias:30};
  const add=(col,rec)=>{g=G.upsertGestaoRecord(g,col,rec,
    "2027-01-04T10:00:00.000Z","aparelho-teste");};
  add("operation",{id:"doc1",kind:"documento-admin",title:"Exame medico",
    documentType:"exame",escalao:"Sénior Feminino",teamName:"Equipa A",
    cipa:"A7",numero:7,nome:"Ana",dueDate:"2027-01-20",alertDays:30,
    status:"activo",emergencyContact:"912345678",documentNumber:"12345678"});
  add("operation",{id:"eq1",kind:"equipamento",title:"Camisola jogo",
    escalao:"Sénior Feminino",teamName:"Equipa A",cipa:"A7",nome:"Ana",
    size:"M",quantity:2,deliveredQty:2,deliveredAt:"2027-01-02",
    returnedQty:1,dueDate:"2027-01-03",status:"entregue"});
  add("operation",{id:"tar1",kind:"tarefa",title:"Reservar autocarro",
    escalao:"Sénior Feminino",teamName:"Equipa A",responsible:"Staff",
    dueDate:"2027-01-03",status:"activo",notes:"confirmar"});
  add("operation",{id:"log1",kind:"logistica",title:"Deslocacao B",
    escalao:"Sénior Feminino",teamName:"Equipa A",date:"2027-01-09",
    dueDate:"2027-01-09",attachTo:"evento:ev-jogo",transport:"Autocarro",
    arrivalTime:"17:30",status:"activo"});
  add("sessions",{id:"s-carga",kind:"sessao",title:"Sessao carga",
    escalao:"Sénior Feminino",teamName:"Equipa A",date:"2027-01-05",
    durationMin:90,intensity:8,status:"fechado",
    participants:[{cipa:"A7",numero:7,nome:"Ana",convocada:true,
      intencao:"confirmou",presenca:"presente",minutos:80,rpe:8}]});
  add("communications",{id:"mod1",kind:"modelo",title:"Modelo treino",
    escalao:"Sénior Feminino",teamName:"Equipa A",status:"activo",
    message:"Treino {data} em {local}. Chegada {chegada}."});
  add("communications",{id:"an1",kind:"anuncio",title:"Jantar equipa",
    escalao:"Sénior Feminino",teamName:"Equipa A",status:"activo",
    message:"Sexta depois do treino."});
  g=G.upsertGestaoEvent(g,{id:"ev-jogo",type:"jogo",title:"Equipa A x B",
    season:"2026-27",escalao:"Sénior Feminino",teamName:"Equipa A",
    date:"2027-01-09",startTime:"18:30",arrivalTime:"17:30",
    location:"Pavilhao B",transport:"Autocarro",meal:"Lanche",
    lodging:"Hotel",material:"Bolas e coletes",fapRef:"fap:1",
    participants:[{cipa:"A7",numero:7,nome:"Ana",convocada:true,
      intencao:"confirmou",presenca:"presente"}]},
    "2027-01-04T10:00:00.000Z","aparelho-teste");
  const json=JSON.stringify(g);
  assert.doesNotMatch(json,/912345678|12345678|emergencyContact|documentNumber/);
  assert.equal(g.operation.find(r=>r.id==="eq1").returnedQty,1);
g.myTeams=[myTeam("2026-27","Equipa A","Sénior Feminino")];g.settings={...g.settings,myTeamsSeason:"2026-27"};
  const store={gestao:g,treinos:[],fap:null,minhaEquipa:"Equipa A",
    games:[{id:"g1",finished:true,escalao:"Sénior Feminino",
      date:"2027-01-09",teamName:"Equipa A",oppName:"Equipa B",
      events:[{equipa:"MinhaEquipa",resultado:"Golo",jogadoraNome:"Ana"},
        {equipa:"MinhaEquipa",resultado:"Golo",jogadoraNome:"Ana"},
        {equipa:"Adversário",resultado:"Golo",jogadoraNome:"X"},
        {equipa:"MinhaEquipa",resultado:"Perda Bola"}]}]};
  const alerts=G.gestaoAlerts(store,"2027-01-04");
  for(const kind of ["documento","equipamento","tarefa","logistica","carga"])
    assert.ok(alerts.some(a=>a.kind===kind),"alerta "+kind);
  assert.match(alerts.find(a=>a.kind==="carga").detail,/limiar 100/);
  const resolved=G.gestaoResolveAlert(g,
    alerts.find(a=>a.kind==="tarefa"),"2027-01-04T12:00:00.000Z","aparelho-teste");
  assert.equal(resolved.operation.find(r=>r.id==="tar1").status,"fechado");
  assert.ok(!G.gestaoAlerts({gestao:resolved,treinos:[],fap:null},
    "2027-01-04").some(a=>a.refId==="tar1"));
  assert.ok(resolved.audit.some(r=>r.generatedKind==="resolver-alerta"&&
    /aparelho-teste/.test(r.notes)));
  const cov=G.gestaoCoverage(store,"Sénior Feminino","2027-01-04");
  assert.equal(cov.sessoesFechadas,1);assert.equal(cov.rpeRegistados,1);
  assert.equal(cov.proximoJogo.title,"Equipa A x B");
  const weekly=G.gestaoWeeklyReport(store,"Sénior Feminino","2027-01-04");
  assert.match(weekly,/Carga semana: prevista 720/);
  assert.match(weekly,/Próximo jogo: 2027-01-09/);
  assert.match(weekly,/Testes antigos/);
  const templ=G.gestaoCommunicationText(store,"convocatoria",
    {escalao:"Sénior Feminino",today:"2027-01-04",
     occurrenceId:"ev-jogo@2027-01-09",
     template:"Treino {data} em {local}. Chegada {chegada}."});
  assert.match(templ,/Treino 2027-01-09 em Pavilhao B\. Chegada 17:30\./);
  assert.match(templ,/CONVOCATÓRIA/);
  assert.match(G.gestaoCommunicationText(store,"anuncio",
    {escalao:"Sénior Feminino",today:"2027-01-04"}),/Jantar equipa/);
  const pos=G.gestaoCommunicationText(store,"resumo-pos-jogo",
    {escalao:"Sénior Feminino",today:"2027-01-10",
     occurrenceId:"ev-jogo@2027-01-09"});
  assert.match(pos,/Equipa A 2–1 Equipa B/);assert.match(pos,/Ana 2/);
  assert.match(pos,/perdas sem remate 1/);
  const pack=G.gestaoCommunicationText(store,"pacote-jogo",
    {escalao:"Sénior Feminino",today:"2027-01-04",
     occurrenceId:"ev-jogo@2027-01-09"});
  for(const x of ["Refeição: Lanche","Alojamento: Hotel","Material: Bolas"])
    assert.ok(pack.includes(x),x);
  const csv=G.gestaoCsv(g.operation.map(r=>({collection:"operation",...r})));
  assert.match(csv,/documentType/);assert.match(csv,/deliveredQty/);
  const preview=G.parseGestaoCsvPreview(
    "titulo;escalao;equipa;data;atleta;validade;contacto_emergencia\n"+
    "Exame;Sénior Feminino;Equipa A;2027-01-04;Ana;2027-02-01;912345678",
    "operation");
  assert.equal(preview.rows.length,1);
  assert.ok(preview.warnings.some(w=>/sensível/.test(w.message)));
  assert.doesNotMatch(JSON.stringify(preview.rows),/912345678/);
  const badEquip=G.parseGestaoCsvPreview(
    "title;escalao;kind;deliveredQty;returnedQty\nCamisola;Sénior Feminino;equipamento;1;2",
    "operation");
  assert.equal(badEquip.rows.length,0);
  const backup=G.gestaoBackup(g,"2027-01-04T12:00:00.000Z","aparelho-teste");
  assert.equal(backup.schema,"handball_muse_gestao_backup");
  assert.equal(G.gestaoRestoreBackup(backup).operation.length,4);
  assert.throws(()=>G.gestaoRestoreBackup({foo:1}),/inválido/);
  const sizes=G.gestaoFragmentSizes(g);
  assert.equal(sizes.length,7);
  assert.ok(sizes.every(f=>f.limit===G.GESTAO_FRAGMENT_LIMIT&&f.bytes>0));
  assert.ok(sizes.some(f=>f.kind==="gestao-operacao"));
  const scrub=G.removeAthleteFromGestao(g,"A7");
  assert.equal(scrub.gestao.operation.filter(r=>r.cipa==="A7").length,0);
  assert.doesNotMatch(JSON.stringify(scrub.gestao),/\"Ana\"/);
});


ok("equipa activa unica persistida epoca alertas relatorios coach preserva outra",()=>{
  const mem=new Map();globalThis.localStorage={
    getItem:k=>mem.get(k)||null,setItem:(k,v)=>mem.set(k,String(v)),
    removeItem:k=>mem.delete(k)};
  try{
    const g=gestaoWith("2026-27",[myTeam("2026-27","Equipa A","Sénior Feminino"),
      myTeam("2026-27","Equipa A","Sub18 Feminino")]);
    const seniorId=g.myTeams[0].teamEntityId,subId=g.myTeams[1].teamEntityId;
    assert.equal(G.activeTeamForSeason(g,"2026-27").teamEntityId,seniorId);
    assert.equal(G.setActiveTeamForSeason("2026-27",subId),true);
    assert.equal(G.activeTeamForSeason(g,"2026-27").teamEntityId,subId);
    assert.equal(G.myTeamsForSeason(g,"2026-27").length,2);
    const ev=(id,escalao,teamEntityId,title)=>({id,type:"reuniao",title,
      season:"2026-27",escalao,teamName:"Equipa A",teamEntityId,
      date:"2027-01-04",participants:[{cipa:id,numero:7,nome:"Ana "+id,
        convocada:true,intencao:"nao-respondeu",presenca:"por-registar"}]});
    let book=G.upsertGestaoEvent(g,ev("sen","Sénior Feminino",seniorId,"Senior activo"));
    book=G.upsertGestaoEvent(book,ev("sub","Sub18 Feminino",subId,"Sub activo"));
    const store={gestao:book,treinos:[],fap:null,games:[],atletas:{}};
    const alerts=G.gestaoAlerts(store,"2027-01-04")
      .filter(a=>a.kind==="nao-respondidas");
    assert.equal(alerts.length,1);assert.equal(alerts[0].escalao,"Sub18 Feminino");
    assert.match(G.gestaoWeeklyReport(store,"Sub18 Feminino","2027-01-04"),/Sub activo/);
    assert.doesNotMatch(G.gestaoWeeklyReport(store,"Sub18 Feminino","2027-01-04"),/Senior activo/);
    const os=COS.coachOs(store,new Date("2027-01-04T10:00:00"));
    assert.equal(os.escaloes.length,1);assert.equal(os.escaloes[0].label,"Sub18 Feminino");
    assert.equal(book.events.length,2);
    G.setActiveTeamForSeason("2026-27",seniorId);
    assert.equal(COS.coachOs(store,new Date("2027-01-04T10:00:00")).escaloes[0].label,
      "Sénior Feminino");
  }finally{delete globalThis.localStorage;}
});


ok("filtro sincroniza minhas equipas Lusitano Canedo datas sem sinais contexto",()=>{
  const mem=new Map();globalThis.localStorage={
    getItem:k=>mem.get(k)||null,setItem:(k,v)=>mem.set(k,String(v)),
    removeItem:k=>mem.delete(k)};
  try{
    const S="2026-27",JAN="2027-01-15";
    const lusS=myTeam(S,"Lusitano","Sénior Feminino");
    const lus18=myTeam(S,"Lusitano","Sub18 Feminino");
    const can=myTeam(S,"Canedo","Sénior Feminino",{primary:false,role:"adjunto"});
    // Janeiro: Lusitano sénior+Sub18 terminam 2027-01-14, Canedo começa 2027-01-15.
    let g=gestaoWith(S,[{...lusS,endDate:"2027-01-14"},
      {...lus18,primary:false,endDate:"2027-01-14"},
      {...can,startDate:"2027-01-15"}]);
    g.myTeams[2].primary=false;
    // Antes da troca (2027-01-14): Lusitano actuais, Canedo futura fora;
    // fim hoje ainda actual, início amanhã ainda fora.
    assert.deepEqual(G.currentMyTeamsForSeason(g,S,"2027-01-14")
      .map(r=>r.teamEntityId),[lusS.teamEntityId,lus18.teamEntityId]);
    G.setActiveTeamForSeason(S,lus18.teamEntityId);
    assert.equal(G.syncActiveTeamForSeason(g,S,"2027-01-14").teamEntityId,
      lus18.teamEntityId);
    // Dia da troca: fim ontem sai, início hoje entra; activa Lusitano
    // passa automaticamente a Canedo (única actual restante).
    assert.deepEqual(G.currentMyTeamsForSeason(g,S,JAN)
      .map(r=>r.teamEntityId),[can.teamEntityId]);
    assert.equal(G.syncActiveTeamForSeason(g,S,JAN).teamEntityId,can.teamEntityId);
    assert.ok(mem.get("hmActiveTeamBySeason").includes(can.teamEntityId));
    const html=G.activeTeamSelectorHtml(g,S,JAN);
    assert.match(html,/Sincronizado com As minhas equipas/);
    assert.match(html,/Canedo/);assert.doesNotMatch(html,/data-active-team="[^"]*lusitano/);
    assert.match(html,/Adjunto · desde 2027-01-15/);
    // Configuração/histórico preservados: as três continuam configuradas.
    assert.equal(G.myTeamsForSeason(g,S).length,3);
    // Fronteiras: fim hoje/amanhã dentro; início amanhã fora.
    const edge=gestaoWith(S,[{...lusS,endDate:JAN},
      {...lus18,primary:false,endDate:"2027-01-16"},
      {...can,startDate:"2027-01-16"}]);
    assert.deepEqual(G.currentMyTeamsForSeason(edge,S,JAN)
      .map(r=>r.teamEntityId),[lusS.teamEntityId,lus18.teamEntityId]);
    // Adicionar não rouba activa manual válida; remover inactiva idem;
    // remover activa cai para principal/primeira; uma só auto-selecciona.
    let book=gestaoWith(S,[lusS]);g=book;
    assert.equal(G.syncActiveTeamForSeason(g,S,JAN).teamEntityId,lusS.teamEntityId);
    book=G.upsertGestaoRecord(book,"myTeams",{...lus18,primary:false});
    assert.equal(G.syncActiveTeamForSeason(book,S,JAN).teamEntityId,lusS.teamEntityId);
    G.setActiveTeamForSeason(S,lus18.teamEntityId);
    book=G.upsertGestaoRecord(book,"myTeams",{...can,primary:false});
    assert.equal(G.syncActiveTeamForSeason(book,S,JAN).teamEntityId,lus18.teamEntityId);
    book=G.removeGestaoRecord(book,"myTeams",can.id);
    assert.equal(G.syncActiveTeamForSeason(book,S,JAN).teamEntityId,lus18.teamEntityId);
    book=G.removeGestaoRecord(book,"myTeams",lus18.id);
    assert.equal(G.syncActiveTeamForSeason(book,S,JAN).teamEntityId,lusS.teamEntityId);
    // Tornar principal muda fallback, não a manual válida; função reflecte.
    book=G.upsertGestaoRecord(book,"myTeams",{...lus18,primary:true,role:"analista"});
    book=G.upsertGestaoRecord(book,"myTeams",{...lusS,primary:false});
    assert.equal(G.syncActiveTeamForSeason(book,S,JAN).teamEntityId,lusS.teamEntityId);
    assert.match(G.activeTeamSelectorHtml(book,S,JAN),/Analista · principal/);
    book=G.removeGestaoRecord(book,"myTeams",lusS.id);
    assert.equal(G.syncActiveTeamForSeason(book,S,JAN).teamEntityId,lus18.teamEntityId);
    // Sync outro aparelho: configuração nova entra, manual válida fica;
    // activa removida no outro aparelho cai para principal restante.
    const synced=gestaoWith(S,[{...can,primary:true},{...lusS,primary:false}]);
    G.setActiveTeamForSeason(S,lusS.teamEntityId);
    assert.equal(G.syncActiveTeamForSeason(synced,S,JAN).teamEntityId,lusS.teamEntityId);
    assert.equal(G.currentMyTeamsForSeason(synced,S,JAN).length,2);
    const synced2=gestaoWith(S,[{...can,primary:true}]);
    assert.equal(G.syncActiveTeamForSeason(synced2,S,JAN).teamEntityId,can.teamEntityId);
    // Época muda lista e preserva a outra época.
    const two={settings:{myTeamsSeason:S},myTeams:[
      {...lusS,primary:true},myTeam("2025-26","Lusitano","Sénior Feminino")]};
    G.setActiveTeamForSeason("2025-26",two.myTeams[1].teamEntityId);
    assert.equal(G.syncActiveTeamForSeason(two,S,JAN).teamEntityId,lusS.teamEntityId);
    assert.equal(G.activeTeamForSeason(two,"2025-26",JAN).teamEntityId,
      two.myTeams[1].teamEntityId);
    assert.equal(G.myTeamsForSeason(two,"2025-26").length,1);
    // Sem actual: nenhuma assumida e escolha guardada limpa.
    const ended=gestaoWith(S,[{...lusS,endDate:"2027-01-14"}]);
    assert.equal(G.syncActiveTeamForSeason(ended,S,JAN),null);
    assert.doesNotMatch(mem.get("hmActiveTeamBySeason"),new RegExp(S));
  }finally{delete globalThis.localStorage;}
});

ok("minhas equipas genero paises duas epocas sugestao tombstone fora seleccao",()=>{
  const fem=ORG.teamEntityFor("Clube X","Sénior Feminino");
  const masc=ORG.teamEntityFor("Clube X","Sénior",{genero:"masculino"});
  const misto=ORG.teamEntityFor("Clube X","Sub14",{genero:"misto",
    countryId:"pais:es",countryName:"Espanha"});
  assert.equal(fem.teamEntityId,"equipa:x:senior-feminino");
  assert.equal(masc.teamEntityId,"equipa:x:senior-masculino");
  assert.equal(misto.genero,"misto");assert.equal(misto.escalaoBase,"Sub14");
  assert.equal(new Set([fem.teamEntityId,masc.teamEntityId,misto.teamEntityId]).size,3);
  const store={minhaEquipa:"Clube X",equipas:[
    {name:"Clube X",escalao:"Sénior Feminino",season:"2026-27"},
    {name:"Clube X",escalao:"Sénior Masculino",season:"2026-27"},
    {name:"Clube X",escalao:"Sub14 Misto",season:"2025-26",
     countryId:"pais:es",countryName:"Espanha"}],
    games:[],atletas:{},treinos:[],fap:null,gestao:G.emptyGestao()};
  const org=ORG.applyOrganization(store);
  assert.equal(org.teams.filter(t=>t.clubName==="Clube X").length,3);
  assert.ok(org.countries.some(c=>c.name==="Espanha"));
  const sug=G.suggestedMyTeams(store,"2026-27");
  assert.equal(sug.length,2);assert.equal(store.gestao.myTeams.length,0);
  let g=G.upsertGestaoRecord(G.emptyGestao(),"myTeams",
    myTeam("2026-27","Clube X","Sénior Masculino",
      {role:"adjunto",startDate:"2026-09-01",endDate:"2027-06-30"}),
    "2026-09-01T10:00:00.000Z");
  g.settings={myTeamsSeason:"2026-27"};
  assert.equal(G.myTeamsForSeason(g,"2026-27")[0].role,"adjunto");
  assert.equal(G.myTeamsForSeason(g,"2025-26").length,0);
  g=G.upsertGestaoEvent(g,{id:"ev-fora",type:"treino",title:"Fora",
    season:"2026-27",escalao:"Sénior Feminino",teamName:"Clube X",
    date:"2027-01-04"},"2027-01-01T10:00:00.000Z");
  assert.equal(G.gestaoOutsideSelection(g,"2026-27").events,1);
  assert.equal(g.events.length,1);
  const removed=G.removeGestaoRecord(g,"myTeams",
    G.myTeamsForSeason(g,"2026-27")[0].id,"2027-02-01T10:00:00.000Z");
  assert.equal(G.mergeGestao(g,removed).myTeams.length,0);
  assert.equal(G.mergeGestao(g,removed).events.length,1);
  const os=COS.coachOs({...store,gestao:{...g,settings:{myTeamsSeason:"2026-27"}}},
    new Date("2027-01-04T10:00:00"));
  assert.equal(os.escaloes.length,1);
  assert.equal(os.escaloes[0].genero,"masculino");
  const empty=COS.coachOs(store,new Date("2027-01-04T10:00:00"));
  assert.equal(empty.escaloes.length,0);assert.ok(empty.suggestions.length>=1);
});

ok("base dados CRUD todas entidades duplicados impacto fusao cascata tombstone", () => {
  const store={minhaEquipa:"Clube X",deletedAtletas:{},deletedTreinos:{},
    equipas:[],treinos:[],gestao:G.emptyGestao(),
    games:[{id:"g1",season:"2026-27",escalao:"Sénior Feminino",
      competition:"PO10 · Fase 1 · Zona 2",teamName:"Clube X",oppName:"Clube Y",
      events:[{id:"e1",cipa:"111",jogadora:"Ana Silva"}],
      rosters:{MinhaEquipa:[[7,"Ana Silva","111"]],Adversário:[]}}],
    atletas:{111:{cipa:"111",nomeCurto:"Ana Silva",inscricoes:[
      {equipa:"Clube X",escalao:"Sénior Feminino",epoca:"2026-27",numero:7}]}},
    fap:{escaloes:{senior:{label:"Sénior Feminino",epoca:"2026-27",
      competicao:"PO10",equipas:[{nome:"Clube X",plantel:[
        {cipa:"111",numero:7,nomeCurto:"Ana Silva"}]}]}}},
    organizacao:ORG.emptyOrganization()};
  ORG.applyOrganization(store);
  const country=DB.upsertDatabaseEntity(store,"countries",{name:"Espanha",code:"ES"}).row;
  const season=DB.upsertDatabaseEntity(store,"seasons",
    {season:"2027-28",countryId:country.id}).row;
  const club=DB.upsertDatabaseEntity(store,"clubs",
    {name:"Clube Novo",countryId:country.id}).row;
  const escalao=DB.upsertDatabaseEntity(store,"escaloes",
    {escalaoBase:"Sub20",genero:"masculino"}).row;
  const team=DB.upsertDatabaseEntity(store,"teams",{clubId:club.id,
    escalaoBase:"Sub20",genero:"masculino",seasons:["2027-28"]}).row;
  const comp=DB.upsertDatabaseEntity(store,"competitions",{name:"Liga Teste",
    code:"LT",countryId:country.id,season:"2027-28",escalaoBase:"Sub20",
    genero:"masculino"}).row;
  const phase=DB.upsertDatabaseEntity(store,"phases",
    {competitionId:comp.id,name:"Fase 1",zone:"Zona Norte"}).row;
  const athlete=DB.upsertDatabaseEntity(store,"athletes",
    {nomeCurto:"Beatriz Costa",anoNascimento:"2010",genero:"feminino",
     memberships:[{teamEntityId:team.id,season:"2027-28",numero:9,
       posicao:"Ponta"}]}).row;
  assert.ok(country.id&&season.id&&club.id&&escalao.id&&team.id&&comp.id&&phase.id&&athlete.id);
  assert.equal(DB.listDatabaseEntities(store,"athletes")
    .find(a=>a.id===athlete.id).memberships.length,1);
  assert.throws(()=>DB.upsertDatabaseEntity(store,"countries",
    {name:"Espanha",code:"ES"}),/Duplicado/);
  const clubX=DB.listDatabaseEntities(store,"clubs").find(c=>c.name==="Clube X");
  const renamed=DB.upsertDatabaseEntity(store,"clubs",
    {...clubX,name:"Clube X Novo"}).row;
  assert.equal(renamed.id,clubX.id);
  assert.equal(DB.listDatabaseEntities(store,"clubs")
    .filter(c=>c.name==="Clube X Novo").length,1);
  assert.ok(DB.listDatabaseEntities(store,"teams")
    .some(t=>t.name==="Clube X Novo Sénior Feminino"));
  const teamX=DB.listDatabaseEntities(store,"teams")
    .find(t=>t.name==="Clube X Novo Sénior Feminino");
  const impact=DB.databaseImpact(store,"teams",teamX.id);
  assert.ok(impact.counts.jogos>=1&&impact.counts.fap>=1&&impact.total>0);
  assert.throws(()=>DB.deleteDatabaseEntity(store,"teams",teamX.id),/bloqueado/);
  const teamY=DB.listDatabaseEntities(store,"teams")
    .find(t=>t.name==="Clube Y Sénior Feminino");
  const merged=DB.deleteDatabaseEntity(store,"teams",teamX.id,
    {mode:"merge",targetId:teamY.id});
  assert.equal(merged.mode,"merge");
  ORG.applyOrganization(store);
  assert.equal(DB.listDatabaseEntities(store,"teams")
    .some(t=>t.id===teamX.id),false);
  assert.equal(store.organizacao.fapTeams.some(t=>t.teamEntityId===teamX.id),false);
  const remote=structuredClone(store);
  remote.organizacao=ORG.mergeOrganization(remote.organizacao,store.organizacao,remote);
  assert.equal(DB.listDatabaseEntities(remote,"teams")
    .some(t=>t.id===teamX.id),false);
  const snap=DB.databaseSnapshot(store);
  DB.deleteDatabaseEntity(store,"competitions",comp.id,
    {mode:"cascade",confirmed:true});
  assert.equal(DB.listDatabaseEntities(store,"competitions")
    .some(c=>c.id===comp.id),false);
  DB.restoreDatabaseSnapshot(store,snap);
  assert.equal(DB.listDatabaseEntities(store,"competitions")
    .some(c=>c.id===comp.id),true);
  assert.ok(store.organizacao.audit.length>=8);
  assert.equal(C.validateOrganization(store.organizacao).ok,true);
  assert.deepEqual(ORG.canonicalOrganization(ORG.deriveOrganization(store)).deleted,
    ORG.canonicalOrganization(store.organizacao).deleted);
});

ok("base dados ambitos participacoes cipa legado fusao pais epoca escalao", () => {
  const store={minhaEquipa:"Clube X",deletedAtletas:{},deletedTreinos:{},
    equipas:[],treinos:[],gestao:G.emptyGestao(),posjogo:{games:{g1:{clips:{
      c1:{athleteCipa:"manual-atleta:ana",athleteName:"Ana Silva"}}}}},
    games:[{id:"g1",season:"2026-27",escalao:"Sénior Feminino",
      competition:"PO10 · Fase 1 · Zona 2",teamName:"Clube X",oppName:"Clube Y",
      events:[{id:"e1",cipa:"111",jogadora:"Ana Silva"}],
      rosters:{MinhaEquipa:[[7,"Ana Silva","111"]],Adversário:[]}}],
    atletas:{111:{cipa:"111",nomeCurto:"Ana Silva",inscricoes:[
      {equipa:"Clube X",escalao:"Sénior Feminino",epoca:"2026-27",numero:7}]}},
    fap:{escaloes:{senior:{label:"Sénior Feminino",epoca:"2026-27",
      competicao:"PO10",equipas:[{nome:"Clube X",plantel:[
        {cipa:"111",numero:7,nomeCurto:"Ana Silva"}]}]}}},
    organizacao:ORG.emptyOrganization()};
  ORG.applyOrganization(store);
  const es=DB.upsertDatabaseEntity(store,"countries",{name:"Espanha",code:"ES"}).row;
  // Mesmo rotulo noutro ambito nao e duplicado.
  const seasonEs=DB.upsertDatabaseEntity(store,"seasons",
    {season:"2026-27",countryId:es.id}).row;
  assert.ok(seasonEs.id);
  const clubEs=DB.upsertDatabaseEntity(store,"clubs",
    {name:"Clube X",countryId:es.id}).row;
  assert.ok(clubEs.id);
  const comp27=DB.upsertDatabaseEntity(store,"competitions",{name:"PO10",
    code:"PO10",season:"2027-28",escalaoBase:"Sénior",genero:"feminino"}).row;
  assert.ok(comp27.id);
  const phase27=DB.listDatabaseEntities(store,"phases")
    .find(ph=>ph.competitionId===comp27.id);
  const comp26=DB.listDatabaseEntities(store,"competitions")
    .find(c=>c.code==="PO10"&&c.season==="2026-27");
  const phaseSame=DB.upsertDatabaseEntity(store,"phases",
    {competitionId:comp27.id,name:"Fase 1",zone:"Zona 2"}).row;
  assert.ok(phaseSame.id&&phaseSame.id!==phase27.id);
  // Participacao manual equipa+fase no campeonato.
  const teamX=DB.listDatabaseEntities(store,"teams")
    .find(t=>t.name==="Clube X Sénior Feminino");
  const compEdited=DB.upsertDatabaseEntity(store,"competitions",
    {...comp27,participations:[{teamEntityId:teamX.id,phaseId:phaseSame.id}]}).row;
  assert.equal(compEdited.participations.length,1);
  assert.equal(compEdited.participations[0].teamEntityId,teamX.id);
  // Atleta manual ganha CIPA: chave e referencias migram, sem duplicar.
  const manual=DB.upsertDatabaseEntity(store,"athletes",
    {nomeCurto:"Beatriz Costa",genero:"feminino",memberships:[
      {teamEntityId:teamX.id,season:"2026-27",numero:9,posicao:"Ponta"}]}).row;
  store.posjogo.games.g1.clips.c1.athleteCipa=manual.id;
  const withCipa=DB.upsertDatabaseEntity(store,"athletes",
    {...manual,cipa:"222",memberships:manual.memberships}).row;
  assert.equal(withCipa.id,"222");
  assert.equal(store.atletas[manual.id],undefined);
  assert.equal(store.posjogo.games.g1.clips.c1.athleteCipa,"222");
  assert.equal(DB.listDatabaseEntities(store,"athletes")
    .find(a=>a.id==="222").memberships.length,1);
  // Impacto legado sem IDs: jogo so com nomes conta para equipa/clube.
  const legacy={...structuredClone(store),games:[{id:"leg",season:"2026-27",
    escalao:"Sénior Feminino",competition:"PO10",teamName:"Clube X",
    oppName:"Clube Y",events:[{id:"le"}],rosters:{MinhaEquipa:[],Adversário:[]}}]};
  delete legacy.games[0].teamEntityId;delete legacy.games[0].oppTeamEntityId;
  delete legacy.games[0].clubId;delete legacy.games[0].competitionEntityId;
  ORG.applyOrganization(legacy);
  const legacyTeam=DB.listDatabaseEntities(legacy,"teams")
    .find(t=>t.name==="Clube X Sénior Feminino");
  assert.ok(DB.databaseImpact(legacy,"teams",legacyTeam.id).counts.jogos>=1);
  // Fundir pais/epoca/escalao nao apaga equipas manuais dependentes.
  const pt=DB.listDatabaseEntities(store,"countries").find(c=>c.code==="PT");
  const teamEs=DB.upsertDatabaseEntity(store,"teams",{clubId:clubEs.id,
    escalaoBase:"Sub20",genero:"masculino",seasons:["2026-27"]}).row;
  DB.deleteDatabaseEntity(store,"countries",es.id,{mode:"merge",targetId:pt.id});
  assert.ok(DB.listDatabaseEntities(store,"teams").some(t=>t.id===teamEs.id));
  const seasonPt=DB.listDatabaseEntities(store,"seasons")
    .find(x=>x.season==="2026-27"&&x.countryId===pt.id);
  const season28=DB.upsertDatabaseEntity(store,"seasons",{season:"2028-29"}).row;
  DB.deleteDatabaseEntity(store,"seasons",season28.id,
    {mode:"merge",targetId:seasonPt.id});
  assert.ok(DB.listDatabaseEntities(store,"teams").some(t=>t.id===teamEs.id));
  const escSub20=DB.listDatabaseEntities(store,"escaloes")
    .find(e=>e.label==="Sub20 Masculino");
  const escSeniorM=DB.upsertDatabaseEntity(store,"escaloes",
    {escalaoBase:"Sénior",genero:"masculino"}).row;
  DB.deleteDatabaseEntity(store,"escaloes",escSub20.id,
    {mode:"merge",targetId:escSeniorM.id});
  assert.ok(DB.listDatabaseEntities(store,"teams")
    .some(t=>t.id===teamEs.id&&t.escalao==="Sénior Masculino"));
  assert.equal(C.validateOrganization(store.organizacao).ok,true);
});

ok("plantel multi-escalao Sub16 Sub18 Senior mesma epoca sem duplicar", () => {
  const game=(id,escalao,numero,minutes)=>({id,date:"2026-12-20",finished:true,
    season:"2026-27",escalao,competition:"Liga",teamName:"Clube X",
    oppName:"Clube Y",events:[{id:id+"e",equipa:"MinhaEquipa",numero,
      jogadora:"Ana Silva",cipa:"111",resultado:"Golo",tipo:"6m"}],
    rosters:{MinhaEquipa:[[numero,"Ana Silva","111"]],Adversário:[]},
    minutesByCourt:{MinhaEquipa:{"111":minutes*60},Adversário:{}}});
  const store={minhaEquipa:"Clube X",deletedAtletas:{},deletedTreinos:{},
    equipas:[],treinos:[{id:"t18",date:"2026-12-22",season:"2026-27",
      escalao:"Sub18 Feminino",teamName:"Clube X",
      presencas:[{cipa:"111",presente:true,duracaoMin:60,carga:5}]},
      {id:"tsen",date:"2026-12-23",season:"2026-27",
      escalao:"Sénior Feminino",teamName:"Clube X",
      presencas:[{cipa:"111",presente:true,duracaoMin:30,carga:6}]}],
    gestao:G.emptyGestao(),
    games:[game("g16","Sub16 Feminino",7,20),game("g18","Sub18 Feminino",9,30),
      game("gsen","Sénior Feminino",11,10)],
    atletas:{111:{cipa:"111",nomeCurto:"Ana Silva",inscricoes:[]}},
    fap:{escaloes:{
      sub16:{label:"Sub16 Feminino",epoca:"2026-27",equipas:[{nome:"Clube X",
        plantel:[{cipa:"111",numero:7,nomeCurto:"Ana Silva"}]}]},
      sub18:{label:"Sub18 Feminino",epoca:"2026-27",equipas:[{nome:"Clube X",
        plantel:[{cipa:"111",numero:9,nomeCurto:"Ana Silva"}]}]},
      senior:{label:"Sénior Feminino",epoca:"2026-27",equipas:[{nome:"Clube X",
        plantel:[{cipa:"111",numero:11,nomeCurto:"Ana Silva"}]}]}}},
    organizacao:ORG.emptyOrganization()};
  ORG.applyOrganization(store);
  const teams=Object.fromEntries(DB.listDatabaseEntities(store,"teams")
    .filter(t=>t.clubName==="Clube X").map(t=>[t.escalao,t]));
  assert.deepEqual(Object.keys(teams).sort(),
    ["Sub16 Feminino","Sub18 Feminino","Sénior Feminino"]);
  // Editar plantel directamente em cada equipa: mesma atleta, numero/posicao
  // proprios por escalao, sem criar outra atleta.
  DB.setTeamRosterRows(store,teams["Sub16 Feminino"].id,
    [{athleteId:"111",season:"2026-27",numero:7,posicao:"Ponta Esq"}]);
  DB.setTeamRosterRows(store,teams["Sub18 Feminino"].id,
    [{athleteId:"111",season:"2026-27",numero:9,posicao:"Central"}]);
  DB.setTeamRosterRows(store,teams["Sénior Feminino"].id,
    [{athleteId:"111",season:"2026-27",numero:11,posicao:"Lateral Esq"},
     {season:"2026-27",numero:12,posicao:"Pivot",
       newAthlete:{nomeCurto:"Beatriz Costa",anoNascimento:"2010"}}]);
  assert.equal(Object.keys(store.atletas).length,2);
  let memberships=ORG.membershipsForAthlete(store.organizacao,"111");
  assert.equal(memberships.length,3);
  assert.deepEqual(memberships.map(m=>[m.escalao,m.numero,m.posicao]).sort(),
    [["Sub16 Feminino",7,"Ponta Esq"],["Sub18 Feminino",9,"Central"],
     ["Sénior Feminino",11,"Lateral Esq"]].sort());
  assert.equal(store.atletas["111"].inscricoes.length,3);
  const load=ORG.physicalLoad(store,{today:"2026-12-24",days:14,cipa:"111"}).rows[0];
  assert.equal(load.totalMinutes,150);
  assert.equal(Object.keys(load.byTeam).length,3);
  // Remover so Sub18: atleta, Sub16 e Senior ficam; jogo/FAP nao ressuscitam.
  DB.setTeamRosterRows(store,teams["Sub18 Feminino"].id,[]);
  memberships=ORG.membershipsForAthlete(store.organizacao,"111");
  assert.deepEqual(memberships.map(m=>m.escalao).sort(),
    ["Sub16 Feminino","Sénior Feminino"]);
  assert.ok(store.atletas["111"]);
  assert.equal(store.atletas["111"].inscricoes.length,2);
  assert.equal(store.atletas["111"].inscricoesRemovidas.length,1);
  ORG.applyOrganization(store);
  assert.equal(ORG.membershipsForAthlete(store.organizacao,"111").length,2);
  const remote=structuredClone(store);
  remote.organizacao=ORG.mergeOrganization(remote.organizacao,store.organizacao,remote);
  assert.equal(ORG.membershipsForAthlete(remote.organizacao,"111").length,2);
  // Repor Sub18 vence tombstone e volta a coexistir com Senior.
  DB.setTeamRosterRows(store,teams["Sub18 Feminino"].id,
    [{athleteId:"111",season:"2026-27",numero:19,posicao:"Central"}]);
  memberships=ORG.membershipsForAthlete(store.organizacao,"111");
  assert.equal(memberships.length,3);
  assert.equal(memberships.find(m=>m.escalao==="Sub18 Feminino").numero,19);
  assert.equal(C.validateOrganization(store.organizacao).ok,true);
});


ok("contratos efeitos accoes le escreve rede e escrita fora ambito recusada",()=>{
  const actions=Object.values(ctx.domainActions);
  assert.equal(Object.keys(ctx.actionEffects).length,actions.length);
  for(const type of actions){
    const effect=ctx.actionEffects[type];
    assert.ok(effect&&effect.le.length&&effect.escreve.length,type);
    assert.ok(["nenhuma","local","drive"].includes(effect.rede),type);
  }
  assert.equal(ctx.actionEffects[ctx.domainActions.EVENT_ADDED].rede,"nenhuma");
  assert.equal(ctx.actionEffects[ctx.domainActions.STORE_SYNC_MERGED].rede,"drive");
  ctx.store={games:[{id:"g1",season:"2026-27",escalao:"Sénior Feminino",events:[]}],
    playbook:{plays:[]},atletas:{},treinos:[]};
  ctx.mutateStore(ctx.domainActions.PLAYBOOK_UPDATED,store=>{
    store.pendingDriveSync=true;});
  assert.equal(ctx.store.pendingDriveSync,true);
  assert.throws(()=>ctx.mutateStore(ctx.domainActions.PLAYBOOK_UPDATED,store=>{
    store.games[0].events.push({id:"e1"});
    store.playbook={plays:[{id:"p1"}]};
  }),/escrita fora de ambito em games/);
  assert.equal(ctx.store.games[0].events.length,0);
  assert.equal(ctx.store.playbook.plays.length,0);
  ctx.game={id:"g1",season:"2026-27",escalao:"Sénior Feminino",events:[],
    rosters:{MinhaEquipa:[],"Adversário":[]}};
  assert.throws(()=>ctx.mutateGame(ctx.domainActions.EVENT_ADDED,game=>{
    game.events.push({id:"e1",equipa:"MinhaEquipa",numero:7,jogadora:"Atleta A",
      resultado:"Golo",tipo:"6m",situacao:"Igualdade"});
    game.rosters.MinhaEquipa.push([7,"Atleta A"]);
  }),/escrita fora de ambito em rosters/);
  assert.equal(ctx.game.events.length,0);
  assert.equal(ctx.game.rosters.MinhaEquipa.length,0);
  // Snapshot parcial tambem repoe dominio fora de ambito.
  assert.throws(()=>ctx.mutateStore(ctx.domainActions.PLAYBOOK_UPDATED,store=>{
    store.atletas.A7={cipa:"A7",nomeCurto:"Atleta A"};
  },{snapshotKeys:["playbook"]}),/escrita fora de ambito em atletas/);
  assert.deepEqual(ctx.store.atletas,{});
});

console.log(n + "/" + n + " testes contratos OK");
