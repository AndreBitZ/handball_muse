// Testes directos dos ES modules (fase 2 completa), sem JSDOM.
import assert from "node:assert/strict";
import fs from "node:fs";
import { HandballContracts } from "./app/js/00-contratos-dados.mjs";
import { APP_VERSION, XG, semAcentos, escHtml, xgOf } from "./app/js/01-utils-xg.mjs";
import { HandballPossessions } from "./app/js/12-etapa4-posses.mjs";
import { HandballFragments } from "./app/js/13-fragmentos-drive.mjs";
import { HandballFase4 } from "./app/js/14-fase4-core.mjs";
import { ctx, registerModule, callModule, ensureLazy, LAZY_MODULES } from "./app/js/contexto.mjs";
let n=0; const check=(name,cond)=>{assert.ok(cond,name);n++;console.log("ok -",name);};
check("APP_VERSION v7.0.0",APP_VERSION==="v7.0.0");
check("xgOf penetracao centro",xgOf({resultado:"Golo",tipo:"Penetração",zona:"Centro"})===XG["Penetração Centro"]);
check("xgOf nao-remate null",xgOf({resultado:"Perda Bola"})===null);
check("semAcentos",semAcentos("Inês Bárbara")==="Ines Barbara");
check("escHtml",escHtml("<a>")==="&lt;a&gt;");
const store={games:[{id:"g1",season:"2026-27",escalao:"Sénior Feminino",events:[{id:"e1",equipa:"MinhaEquipa",resultado:"Golo",t:10,parte:1,numero:11,jogadora:"Jogadora Um"}]}],atletas:{},treinos:[]};
const rep=HandballContracts.migrateStore(store);
check("contratos migram sem erros",rep.ok&&store.games[0].schemaVersion===1&&!!store.games[0].events[0].origem);
check("schema futuro intacto",HandballContracts.migrateGame({id:"x",schemaVersion:99,events:[]}).schemaVersion===99);
const st=HandballPossessions.stats({teamName:"Equipa A",oppName:"Equipa B",events:[
 {t:0,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",resultado:"Golo",tipo:"Penetração",zona:"Centro",situacao:"Igualdade"},
 {t:30,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",resultado:"Perda Bola",situacao:"Igualdade"}]});
check("posses duas equipas",st.MinhaEquipa.posses===1&&st["Adversário"].posses===1&&st.MinhaEquipa.golos===1);
check("sem globais de compatibilidade do nucleo",
  globalThis.HandballContracts===undefined&&globalThis.HandballPossessions===undefined&&
  globalThis.possessionStats===undefined&&globalThis.APP_VERSION===undefined);
// Contexto explicito: registo, chamada e estado mutavel partilhado por import.
registerModule("teste.mjs",{dobro:x=>x*2});
check("registo explicito em ctx",callModule("dobro",21)===42&&ctx.modules["teste.mjs"].includes("dobro"));
let threw=false; try{callModule("naoExiste");}catch(e){threw=true;}
check("callModule falha claro sem modulo",threw);
// Lazy real: relatorios/treino nao estao importados estaticamente em main.mjs,
// carregam por ensureLazy e registam-se em ctx.
const mainSrc=fs.readFileSync(new URL("./app/js/main.mjs",import.meta.url),"utf8");
check("main sem import estatico lazy",
  !mainSrc.includes('import "./05-relatorios-fap.mjs"')&&
  !mainSrc.includes('import "./11-etapa3-treino.mjs"')&&
  mainSrc.includes('import "./11b-etapa3-voz.mjs"'));
check("lazy declarados",LAZY_MODULES.join(",")==="relatorios,leitura,treino");
check("lazy por carregar antes de abrir",!ctx.lazyLoaded.relatorios&&typeof ctx.fapData!=="function");
await ensureLazy(["relatorios","treino"]);
check("lazy carregados e registados",
  ctx.lazyLoaded.relatorios&&ctx.lazyLoaded.treino&&
  typeof ctx.fapData==="function"&&typeof ctx.renderTrainingSessions==="function"&&
  ctx.modules["05-relatorios-fap.mjs"].includes("scoutingVisual")&&
  ctx.modules["11-etapa3-treino.mjs"].includes("trainingStatsForAthlete"));
check("ensureLazy ja carregado devolve null",ensureLazy(["relatorios"])===null);
// Ponte global minima documentada em main.mjs.
const bridge=mainSrc.match(/const bridge = \{([\s\S]*?)\n\};/)[1];
const bridgeNames=[...bridge.matchAll(/^\s{2}([A-Za-z_$][\w$]*):/gm)].map(m=>m[1]);
check("ponte global minima",bridgeNames.join(",")==="abrirJogo,abrirPerfilJogadora,abrirPerfilEquipa,fecharPerfil,filterValues,HandballModules");
// Nenhum classico restante na app.
const jsFiles=fs.readdirSync(new URL("./app/js/",import.meta.url));
check("sem scripts classicos na app",jsFiles.every(f=>f.endsWith(".mjs")));

// ---- Fase 3: fragmentos Drive (modulo puro) ----
const F = HandballFragments;
const fragStore = () => ({
  current:"g1", deviceId:"dev-teste", minhaEquipa:"Equipa A", equipas:[],
  atletas:{"111111":{cipa:"111111",nomeCurto:"Jogadora Um",dataNascimento:"2001-01-29",updatedAt:"2026-12-12T00:00:00.000Z"}},
  fap:{escaloes:{senior:{equipas:[{nome:"Equipa A"}]}}},
  treinos:[{id:"t1",date:"2026-12-14",escalao:"Sénior Feminino",teamName:"Equipa A",presencas:[]}],
  deletedGames:{"jogo-apagado":"2026-12-01T00:00:00.000Z"}, deletedTreinos:{"treino-apagado":"2026-12-02T00:00:00.000Z"},
  fastModeDefault:true, goalZoneEnabled:false, playEnabled:true, plays:["Jogada 1"], voiceEnabled:false,
  games:[
    {id:"g1",name:"Equipa A x Equipa B",date:"2026-12-12",season:"2026-27",escalao:"Sénior Feminino",
     teamName:"Equipa A",oppName:"Equipa B",competition:"Campeonato Teste",jornada:"J07",derivedKey:"local",
     events:[{id:"e1",t:30,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"Penetração",zona:"Centro"}]},
    {id:"g2",name:"Equipa A x Equipa C",date:"2026-12-13",season:"2026-27",escalao:"Sub18 Feminino",
     teamName:"Equipa A",oppName:"Equipa C",competition:"Campeonato Sub18",jornada:"J09",
     events:[{id:"e2",t:40,parte:1,equipa:"Adversário",resultado:"Golo",tipo:"Ponta",zona:"Esq"}]}
  ]});
const built = await F.buildFragments(fragStore(), 5);
check("fragmentos: kinds atletas/fap/treinos/meta/jogos",
  built.fragments.map(f=>f.key).join(",")==="atletas,fap,treinos,meta,jogo:g1,jogo:g2");
check("fragmentos: jogo no caminho epoca/escalao/equipa/campeonato/Jogos",
  built.fragments[4].path.join("/").startsWith("2026-27/Sénior Feminino/Equipa A/Campeonato Teste/Jogos/2026-12-12 - J07 - ") &&
  built.fragments[5].path[1]==="Sub18 Feminino" &&
  /^fragmento_jogo_[0-9a-f]{64}\.json$/.test(built.fragments[4].fileName));
check("fragmentos: cada um revisao+checksum sha256",
  built.fragments.every(f=>f.revision===5 && /^[0-9a-f]{64}$/.test(f.checksum)));
check("fragmentos: atletas sem data nascimento completa, so ano",
  !built.fragments[0].content.includes("dataNascimento") && built.fragments[0].content.includes('"anoNascimento": "2001"'));
check("fragmentos: derivedKey local fora do conteudo", !built.fragments[4].content.includes("derivedKey"));
const manifest = await F.buildManifest(built.fragments, 5, null, "2026-12-16T00:00:00.000Z");
check("manifesto pequeno e sem dados de jogos/atletas",
  JSON.stringify(manifest).length < 4000 && !JSON.stringify(manifest).includes("Golo") &&
  !JSON.stringify(manifest).includes("Jogadora Um"));
const filesByPath = new Map(built.fragments.map(f=>[f.path.join("/"), JSON.parse(f.content)]));
const assembleFromFiles = (man, files) => F.assembleFragments(man,
  Object.fromEntries(man.fragments.map(e=>[e.key, files.get(e.path.join("/"))])));
const remoteNovo = await assembleFromFiles(manifest, filesByPath);
check("aparelho novo: assemble reconstroi base remota compativel",
  remoteNovo.schema==="handball_muse_database" && remoteNovo.version===2 && remoteNovo.revision===5 &&
  remoteNovo.games.length===2 && remoteNovo.games[0].events.length===1 &&
  remoteNovo.atletas["111111"].anoNascimento==="2001" && !!remoteNovo.fap.escaloes &&
  remoteNovo.treinos.length===1 && remoteNovo.current==="g1" && remoteNovo.minhaEquipa==="Equipa A");
check("tombstones e prefs preservados no assemble",
  remoteNovo.deletedGames["jogo-apagado"]==="2026-12-01T00:00:00.000Z" &&
  remoteNovo.deletedTreinos["treino-apagado"]==="2026-12-02T00:00:00.000Z" &&
  remoteNovo.fastModeDefault===true && remoteNovo.voiceEnabled===false &&
  remoteNovo.plays.join()==="Jogada 1");
// Delta: mesma loja, revisao nova -> nada muda (checksum nao leva revisao).
const builtSame = await F.buildFragments(fragStore(), 6);
check("delta: sem alteracoes, zero fragmentos para gravar",
  F.diffFragments(builtSame.fragments, manifest).changed.length===0);
// Delta: um evento num jogo -> so esse fragmento.
const storeDelta = fragStore();
storeDelta.games[0].events.push({id:"e3",t:90,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"7m"});
const builtDelta = await F.buildFragments(storeDelta, 6);
const diffDelta = F.diffFragments(builtDelta.fragments, manifest);
check("delta: so o jogo alterado entra para gravar",
  diffDelta.changed.map(f=>f.key).join()==="jogo:g1" && diffDelta.unchanged.length===5);
// Interrompido antes do manifesto: fragmentos novos escritos, manifesto
// antigo continua a montar a base antiga (ficheiros imutaveis por checksum).
diffDelta.changed.forEach(f=>filesByPath.set(f.path.join("/"), JSON.parse(f.content)));
const remoteAntigo = await assembleFromFiles(manifest, filesByPath);
check("interrompido antes do manifesto: manifesto antigo valido",
  remoteAntigo.revision===5 && remoteAntigo.games[0].events.length===1);
// Jogo apagado: fragmento sai do manifesto (removed), tombstone no meta.
const storeDel = fragStore();
storeDel.games = storeDel.games.filter(g=>g.id!=="g2");
storeDel.deletedGames["g2"]="2026-12-16T10:00:00.000Z";
const builtDel = await F.buildFragments(storeDel, 7);
const diffDel = F.diffFragments(builtDel.fragments, manifest);
check("jogo apagado: removed + meta alterado, ficheiro antigo fica orfao",
  diffDel.removed.map(e=>e.key).join()==="jogo:g2" &&
  diffDel.changed.map(f=>f.key).join()==="meta");
// Checksum adulterado: fragmento mexido nao monta; manifesto mexido nao valida.
const tampered = new Map(filesByPath);
const g1Entry = manifest.fragments.find(e=>e.key==="jogo:g1");
const g1Frag = JSON.parse(JSON.stringify(tampered.get(g1Entry.path.join("/"))));
g1Frag.data.game.events[0].resultado = "Defesa";
tampered.set(g1Entry.path.join("/"), g1Frag);
let threwTamper=false; try{ await assembleFromFiles(manifest, tampered); }catch(e){ threwTamper=/Checksum/.test(e.message); }
check("checksum adulterado no fragmento recusa assemble", threwTamper);
const manifestTamper = JSON.parse(JSON.stringify(manifest));
manifestTamper.fragments[0].checksum = "0".repeat(64);
let threwManifest=false; try{ await F.validateManifest(manifestTamper); }catch(e){ threwManifest=true; }
check("checksum adulterado no manifesto recusa validacao", threwManifest);
let threwMissing=false;
try{ await F.assembleFragments(manifest, {}); }catch(e){ threwMissing=/em falta/.test(e.message); }
check("fragmento em falta recusa assemble", threwMissing);
let threwDup=false;
const storeDup = fragStore(); storeDup.games.push(storeDup.games[0]);
try{ await F.buildFragments(storeDup, 8); }catch(e){ threwDup=/duplicado/.test(e.message); }
check("jogo duplicado recusa buildFragments", threwDup);
check("fila pendentes: entradas persistiveis com chave/caminho/erro",
  (()=>{ const q=F.pendingEntries(diffDelta.changed,6,new Error("rede caiu"),"2026-12-16T11:00:00.000Z");
    return q.length===1 && q[0].key==="jogo:g1" && q[0].error==="rede caiu" && q[0].path.length>3; })());


// ---- Fase 4: cache, mapas temporais, replay, playlists ----
const F4=HandballFase4;
const jogoF4=()=>({id:"gf4",teamName:"Equipa A",oppName:"Equipa B",season:"2026-27",escalao:"Senior",finished:true,events:[
 {id:"a1",t:60,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",resultado:"Golo",tipo:"Pivot",zona:"Centro",situacao:"Igualdade",sistemaDefensivo:"6-0"},
 {id:"a2",t:400,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",resultado:"Golo",tipo:"Pivot",zona:"Esq",situacao:"Igualdade",sistemaDefensivo:"5-1"},
 {id:"a3",t:1900,parte:2,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",resultado:"Perda Bola",situacao:"Superioridade",sistemaDefensivo:"6-0"},
 {id:"a4",t:2000,parte:2,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",resultado:"Defesa",tipo:"9m",zona:"Centro",situacao:"Igualdade",sistemaDefensivo:"5-1"}]});
const g4=jogoF4();
check("fase4 hash muda com evento",F4.hashGame(g4)!==F4.hashGame({...g4,events:[...g4.events,{id:"x",t:2100,parte:2,equipa:"MinhaEquipa",resultado:"Golo",tipo:"Ponta",zona:"Esq"}]}));
const memStore={d:{},getItem(k){return this.d[k]||null;},setItem(k,v){this.d[k]=v;},removeItem(k){delete this.d[k];}};
const cache=F4.createAggregateCache(memStore);
const c1=cache.get([g4]),c2=cache.get([jogoF4()]);
check("fase4 cache miss depois hit",!c1.cached&&c2.cached&&c1.agg.teams["Equipa A"].goals===1);
const g4b=jogoF4(); g4b.events[0].resultado="Defesa";
check("fase4 cache invalida por hash",!cache.get([g4b]).cached);
check("fase4 cache persistida fora do store",Object.keys(memStore.d).join()==="muse_andebol_agg_cache_v1");
check("fase4 agregado serializavel",Array.isArray(c1.agg.players["Equipa A|11|Jogadora Um"].games));
for(const dim of F4.TEMPORAL_DIMENSIONS){
  const maps=F4.temporalMaps(g4,dim);
  check("fase4 mapa temporal "+dim,maps.length>=1&&maps.every(m=>m.MinhaEquipa&&m["Adversário"]&&typeof m.n==="number"));
}
check("fase4 bloco n visivel",F4.temporalMaps(g4,"bloco")[0].n===1);
check("fase4 sistema confronta",F4.temporalMaps(g4,"sistema").some(m=>m.label.includes("6-0")&&m.MinhaEquipa.goals===1));
const frames=F4.replayFrames(g4);
check("fase4 replay marcador/xg/momentum",frames.length===4&&frames[1].score.join("-")==="1-1"&&frames[3].xgTotal[1]>0&&frames[0].zone==="Pivot Centro");
const pls=F4.playlists(g4);
check("fase4 playlists temas",pls.some(p=>p.id==="golos-pivot-sofridos"&&p.events.length===1)&&pls.some(p=>p.id==="perdas-superioridade"));
const reading=F4.computeGameReading(g4);
check("fase4 pacote worker",reading.hash===F4.hashGame(g4)&&reading.replay.length===4&&!!reading.temporal.bloco);
check("fase4 sem dados embebidos no core",!fs.readFileSync(new URL("./app/js/14-fase4-core.mjs",import.meta.url),"utf8").match(/Lusitano|Monte|Estarreja/));

console.log(n+"/"+n+" testes core OK");
