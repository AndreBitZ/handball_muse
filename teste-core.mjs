// Testes directos dos ES modules (fase 2 completa), sem JSDOM.
import assert from "node:assert/strict";
import fs from "node:fs";
import { HandballContracts } from "./app/js/00-contratos-dados.mjs";
import { APP_VERSION, XG, semAcentos, escHtml, xgOf } from "./app/js/01-utils-xg.mjs";
import { HandballPossessions } from "./app/js/12-etapa4-posses.mjs";
import { ctx, registerModule, callModule, ensureLazy, LAZY_MODULES } from "./app/js/contexto.mjs";
let n=0; const check=(name,cond)=>{assert.ok(cond,name);n++;console.log("ok -",name);};
check("APP_VERSION v6.0.0",APP_VERSION==="v6.0.0");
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
check("lazy declarados",LAZY_MODULES.join(",")==="relatorios,treino");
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
console.log(n+"/"+n+" testes core OK");
