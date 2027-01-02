// Testes directos dos ES modules (fase 2 completa), sem JSDOM.
import assert from "node:assert/strict";
import fs from "node:fs";
import { HandballContracts } from "./app/js/00-contratos-dados.mjs?v=v8.183.0";
import { APP_VERSION } from "./app/js/00b-versao.mjs?v=v8.183.0";
import { HandballCentralState } from "./app/js/00c-estado-central.mjs?v=v8.183.0";
import { HandballUI } from "./app/js/00d-componentes-ui.mjs?v=v8.183.0";
import { pairInfo, pairPoints, pairLabel, resultLabel, XG, XG_MODEL, ZONES, semAcentos, escHtml, xgOf, zoneOfEvent, ratingBreakdown, goalkeeperRatingBreakdown, RATING_FORMULA_PT, SAMPLE_RULES, zoneRateStyle, compareRatingRows, compareGoalkeeperRows } from "./app/js/01a-nucleo-estatistico.mjs?v=v8.183.0";
import { ESCALOES, officialEscalaoKey, safeHttpUrl, sanitizeVideoUrl, isYouthEscalao } from "./app/js/01-utils-xg.mjs?v=v8.183.0";
import { HandballCourt } from "./app/js/01b-campo-oficial.mjs?v=v8.183.0";
import { HandballLocalStorage } from "./app/js/02b-armazenamento-local.mjs?v=v8.183.0";
import { HandballPossessions } from "./app/js/12-etapa4-posses.mjs?v=v8.183.0";
import { HandballFragments } from "./app/js/13-fragmentos-drive.mjs?v=v8.183.0";
import { HandballFase4 } from "./app/js/14-fase4-core.mjs?v=v8.183.0";
import { HandballPlusMinus } from "./app/js/19-plus-minus.mjs?v=v8.183.0";
import { HandballDeviceSafety } from "./app/js/20-seguranca-aparelhos.mjs?v=v8.183.0";
import { HandballPostgameSync } from "./app/js/22-posjogo-sync.mjs?v=v8.183.0";
import { HandballAutomaticClips } from "./app/js/24-cortes-automaticos.mjs?v=v8.183.0";
import { HandballClipReview } from "./app/js/25-revisao-cortes.mjs?v=v8.183.0";
import { HandballClipExport } from "./app/js/26-exportacao-cortes.mjs?v=v8.183.0";
import { HandballClipConsultation } from "./app/js/27-consulta-cortes.mjs?v=v8.183.0";
import { markReal, realElapsedSec, realStamp } from "./app/js/03-live-core.mjs?v=v8.183.0";
import { HandballVideoTabs } from "./app/js/31-video-abas-nvidia.mjs?v=v8.183.0";
import { HandballDecision } from "./app/js/16-etapa8-decisao.mjs?v=v8.183.0";
import { ctx, registerModule, callModule } from "./app/js/contexto.mjs?v=v8.183.0";
import { ensureLazy, LAZY_MODULES } from "./app/js/00g-carregamento-lazy.mjs?v=v8.183.0";
import { analiseClockPartSec, analiseEventVideoSecond, isAnaliseVideo, analisesVideo, analysisForCalendarFixture, filterCalendarFixtures, clampAvPopupGeometry, avVideoBusMessage, isAvVideoBusMessage, AV_VIDEO_MODES } from "./app/js/47-analise-video.mjs?v=v8.183.0";
import { HandballPlaybookTendencies } from "./app/js/34-playbook-tendencias.mjs?v=v8.183.0";
import { HandballOrganization as ORG } from "./app/js/38-organizacao-equipas.mjs?v=v8.183.0";
import { HandballAnalysisCards } from "./app/js/48-cartoes-analise.mjs?v=v8.183.0";
// Etapa 4: fonte de um dominio = entrada + submodulos pequenos.
const DOMAIN_SRC={"04-jogos-equipas-perfis.mjs":["04a-jogos.mjs", "04b-perfil-atleta.mjs", "04e-perfil-gestao.mjs", "04c-perfil-equipa.mjs", "04d-jogo-terminado.mjs"],"06b-live-leitura.mjs":["06c-live-resumo.mjs", "06d-live-individual.mjs", "06e-live-eventos.mjs", "06f-live-mapas-plusminus.mjs", "06g-live-render.mjs"],"07-export-drive-config.mjs":["07a-exportacao.mjs", "07b-drive-config.mjs", "07c-video-base-cortes.mjs", "07d-video-exportacao.mjs", "07h-video-consulta.mjs", "07i-video-revisao-bind.mjs"],"08-tabs-consulta.mjs":["08a-equipas-catalogo.mjs", "08c-definicoes.mjs", "08e-criar-hoje.mjs"],"08b-consulta-abas.mjs":["08f-consulta-jogos-equipas.mjs", "08g-navegacao.mjs", "08h-faq.mjs"],"09b-drive-merge-sync.mjs":["09d-drive-inspeccao.mjs", "09e-drive-merge.mjs", "09f-drive-derivados.mjs", "09g-drive-fragmentos.mjs", "09h-drive-sync.mjs", "09i-drive-definicoes.mjs"],"09-drive.mjs":["09j-drive-ui-restauro.mjs","09k-drive-ligacao-ficheiros.mjs"],"22-posjogo-sync.mjs":["22a-posjogo-base.mjs","22b-posjogo-analise.mjs","22c-posjogo-metadados.mjs","22d-posjogo-ambito.mjs"]};
const domainSrc=f=>["app/js/"+f,...(DOMAIN_SRC[f]||[]).map(x=>"app/js/"+x)].map(x=>fs.readFileSync(x,"utf8")).join("\n");
let n=0; const check=(name,cond)=>{assert.ok(cond,name);n++;console.log("ok -",name);};
check("APP_VERSION v8.183.0",APP_VERSION==="v8.183.0");
check("D3motion orcamentos/frases/latest guard",HandballUI.MOTION_BUDGETS.press.value===120&&HandballUI.MOTION_BUDGETS.feedback.value===200&&HandballUI.MOTION_BUDGETS.panel.value===420&&HandballUI.MOTION_SENTENCES.length>=6&&(()=>{const g=HandballUI.latestGuard(),a=g.next(),b=g.next();return !g.isCurrent(a)&&g.isCurrent(b);})());
// Desenhos oficiais: geometria em metros, nao futebol.
const courtSvgT=HandballCourt.courtSvg(), halfSvgT=HandballCourt.halfCourtSvg(), goalSvgT=HandballCourt.goalSvg({},{interactive:true});
check("campo oficial 40x20 proporcional",HandballCourt.COURT.lengthM===40&&HandballCourt.COURT.widthM===20&&courtSvgT.includes('viewBox="-0.4 -0.4 40.8 20.8"')&&courtSvgT.includes('width="40" height="20"'));
check("linhas oficiais 6m/9m/7m/4m/meio/substituicao",['area-baliza-6m','tiro-livre-9m','marca-7m','marca-4m-gr','meio-campo','substituicao'].every(k=>courtSvgT.includes('data-court-line="'+k+'"'))&&(courtSvgT.match(/area-baliza-6m/g)||[]).length===2);
check("arcos 6m raio 6 dos postes e 9m tracejado",courtSvgT.includes('A 6 6')&&courtSvgT.includes('A 9 9')&&courtSvgT.includes('courtLineDashed'));
check("meio campo oficial 20x20 baliza centrada 3m",halfSvgT.includes('width="20" height="20"')&&halfSvgT.includes('M 2.5 0 A 6 6')&&halfSvgT.includes('M 0 2.958 A 9 9')&&halfSvgT.includes('x="8.42"'));
check("baliza oficial 3x2 postes 8cm riscas",HandballCourt.COURT.goalWidthM===3&&HandballCourt.COURT.goalHeightM===2&&HandballCourt.COURT.postM===0.08&&goalSvgT.includes('width="300" height="200"')&&goalSvgT.includes('data-goal-frame="3x2-postes-8cm"')&&goalSvgT.includes('#d92323'));
check("baliza 3x3 compativel registo",(goalSvgT.match(/data-goal-zone=/g)||[]).length===9&&goalSvgT.includes('data-goal-zone="Alto Esq"')&&goalSvgT.includes('data-goal-zone="Baixo Dir"'));
check("mapa zonas sobre meio campo oficial",HandballCourt.shotZoneMapSvg({"Ponta Esq":{value:"1/2"},CA:{value:"2/3"}}).includes('data-court-line="area-baliza-6m"'));
// Destino na baliza v8.160.0 (puro): numeracao, legado, cobertura.
check("destino numeracao visual 789456123 e legado Alto Esq=7 Baixo Dir=3",
  HandballCourt.GOAL_CELLS.join("")==="789456123" &&
  HandballCourt.goalCellOf({zonaBaliza:"Alto Esq"})==="7" &&
  HandballCourt.goalCellOf({zonaBaliza:"Baixo Dir"})==="3" &&
  HandballCourt.goalCellOf({zonaBaliza:"9"})==="9" &&
  HandballCourt.goalCellOf({zonaBaliza:null})===null);
const destinoEvs=[
  {resultado:"Golo",tipo:"Ponta",zona:"Esq",zonaBaliza:"7"},
  {resultado:"Defesa",tipo:"Ponta",zona:"Esq",zonaBaliza:"Alto Esq"},
  {resultado:"Golo",tipo:"CA 1ª",zonaBaliza:null},
  {resultado:"Fora / Poste",tipo:"9m",zona:"Centro",destinoBaliza:"trave"},
  {resultado:"Fora / Poste",tipo:"9m",zona:"Dir",destinoBaliza:"fora-direita"},
  {resultado:"Fora / Poste",tipo:"9m",zona:"Esq"},
  {resultado:"Perda Bola",tipo:null}];
const destinoSt=HandballCourt.destinoStats(destinoEvs);
check("destino stats cobertura denominador antigos sem inventar",
  destinoSt.remates===6 && destinoSt.comDestino===4 && destinoSt.semDestino===2 &&
  destinoSt.coberturaPct===67 && destinoSt.cells[7].golos===1 &&
  destinoSt.cells[7].defesas===1 && destinoSt.cells[7].total===2 &&
  destinoSt.postes.total===1 && destinoSt.postes.trave===1 &&
  destinoSt.foras.total===1 && destinoSt.foraPosteSemDetalhe===1);
check("destino texto relatorio cobertura celulas poste fora GR",
  HandballCourt.destinoTexto(destinoEvs,"Equipa A").join("\n").includes("cobertura 4/6") &&
  HandballCourt.destinoTexto(destinoEvs).join("\n").includes("GR só conta Golo/Defesa"));
check("destino picker svg celulas moldura fora confirmacao sem linhas cores",
  HandballCourt.goalDestinoSvg().includes('data-goal-cell="7"') &&
  HandballCourt.goalDestinoSvg().includes('data-destino-baliza="poste-direito"') &&
  HandballCourt.goalDestinoSvg().includes('data-destino-baliza="fora-esquerda"') &&
  HandballCourt.trajectoriaSvg(destinoEvs[0]).includes("#16a34a") &&
  HandballCourt.trajectoriaSvg(destinoEvs[3]).includes("#d97706") &&
  HandballCourt.trajectoriaSvg(destinoEvs[4]).includes("#64748b") &&
  !HandballCourt.trajectoriaSvg(destinoEvs[0]).includes("<line"));
const consultHtmlT=HandballCourt.goalConsultHtml("teste-core",destinoEvs,
  {title:"Destino teste",teamLabels:{MinhaEquipa:"Equipa A"}});
check("destino consulta apenas heatmap sem linhas filtros cobertura",
  consultHtmlT.includes("Cobertura do destino") && consultHtmlT.includes("4/6") &&
  consultHtmlT.includes("goalHeat") && !consultHtmlT.includes("goalLines") &&
  !consultHtmlT.includes("data-goal-modo") && !consultHtmlT.includes(">Linhas<") &&
  !consultHtmlT.includes(">Ambos<") &&
  consultHtmlT.includes('data-goal-field-zone="Ponta Esq"') &&
  consultHtmlT.includes("não inventado"));
check("destino migracao preferencia sem modo opcional desligado explicito preservado",
  HandballCourt.normalizeGoalZonePrefs({goalZoneEnabled:false})==="opcional" &&
  HandballCourt.normalizeGoalZonePrefs({goalZoneEnabled:true})==="opcional" &&
  HandballCourt.normalizeGoalZonePrefs({goalZoneMode:"desligado",goalZoneEnabled:true})==="desligado" &&
  HandballCourt.normalizeGoalZonePrefs({goalZoneMode:"obrigatorio"})==="obrigatorio");
check("destino contrato evento coerencia avisos sem apagar",
  HandballContracts.validateEvent({id:"e1",equipa:"MinhaEquipa",numero:11,
    resultado:"Golo",zonaBaliza:"7"}).warnings.every(w=>!w.includes("zonaBaliza")) &&
  HandballContracts.validateEvent({id:"e2",equipa:"MinhaEquipa",numero:11,
    resultado:"Fora / Poste",destinoBaliza:"trave"}).warnings.every(w=>!w.includes("destinoBaliza")) &&
  HandballContracts.validateEvent({id:"e3",equipa:"MinhaEquipa",numero:11,
    resultado:"Golo",destinoBaliza:"trave"}).warnings.some(w=>w.includes("destinoBaliza fora")) &&
  HandballContracts.validateEvent({id:"e4",equipa:"MinhaEquipa",numero:11,
    resultado:"Fora / Poste",zonaBaliza:"7"}).warnings.some(w=>w.includes("zonaBaliza fora")));
const destinoStoreMig={games:[],atletas:{},treinos:[],goalZoneEnabled:false};
HandballContracts.migrateStore(destinoStoreMig);
check("destino migrateStore opcional e enabled sincronizado",
  destinoStoreMig.goalZoneMode==="opcional" && destinoStoreMig.goalZoneEnabled===true);
const posseStoreMig={games:[],atletas:{},treinos:[],liveRosterMode:"ambos"};
HandballContracts.migrateStore(posseStoreMig);
const posseStoreExplicito={games:[],atletas:{},treinos:[],liveRosterMode:"ambos",liveRosterModeExplicit:true};
HandballContracts.migrateStore(posseStoreExplicito);
const posseProjectado=HandballContracts.projectEntities(posseStoreMig);
const posseReconstruido=HandballContracts.reconstructStore(posseProjectado,{});
check("foco posse migrateStore predefinido ambos so explicito projecta reconstrui",
  posseStoreMig.liveRosterMode==="foco-posse"&&posseStoreMig.liveRosterModeExplicit===false&&
  posseStoreExplicito.liveRosterMode==="ambos"&&posseStoreExplicito.liveRosterModeExplicit===true&&
  posseProjectado.meta.liveRosterMode==="foco-posse"&&posseProjectado.meta.liveRosterModeExplicit===false&&
  posseReconstruido.liveRosterMode==="foco-posse"&&posseReconstruido.liveRosterModeExplicit===false);

{
  const btn=HandballUI.uiButton({label:'<Confirmar>',variant:"primary",data:{videoTabGo:"rever"}});
  const card=HandballUI.uiCard({title:"<Cartao>",className:"videoNext",bodyHtml:"<p>ok</p>"});
  const tabs=HandballUI.uiTabs({tabs:[{key:"a",label:"A"},{key:"b",label:"B"}],active:"b",
    idPrefix:"videoTab",panelPrefix:"videoPanel",className:"videoWorkTabs",dataKey:"videoWorkTab"});
  const panel=HandballUI.uiTabPanel({key:"a",active:"b",idPrefix:"videoTab",
    panelPrefix:"videoPanel",title:"A",className:"videoWorkPanel",dataKey:"videoWorkPanel"});
  const map=HandballCourt.shotZoneMapSvg({CA:{value:"2/3"}});
  check("arquitectura etapa5/blocoD componentes unicos sem aliases legados",
    btn.includes('class="hm-btn hm-btn-primary"')&&btn.includes("&lt;Confirmar&gt;")&&
    btn.includes('data-video-tab-go="rever"')&&
    card.includes('class="hm-card videoNext"')&&card.includes("&lt;Cartao&gt;")&&
    tabs.includes("hm-tabs videoWorkTabs")&&tabs.includes("hm-tab")&&
    tabs.includes('aria-selected="true"')&&panel.includes("hm-tab-panel videoWorkPanel")&&
    panel.includes(" hidden")&&map.includes('class="hm-map"')&&
    map.includes('class="hm-chip"')&&map.includes("hm-map-legend")&&
    !/shotZoneMap|class="chip| primary"/.test(btn+card+tabs+panel+map));
  const rich=HandballUI.uiButton({bodyHtml:"<b>Entrar</b>",className:"hm-tab",
    attrs:{title:'a"b',role:"tab","aria-selected":"true","x-evil":"1"}});
  const pad=HandballUI.uiCard({tag:"article",padded:true,bodyHtml:"x"});
  const chipBtn=HandballUI.uiChip({tag:"button",label:"CA",data:{tipo:"CA"}});
  check("blocoD uiButton bodyHtml attrs escapados uiCard padded uiChip button",
    rich.includes("<b>Entrar</b>")&&rich.includes('title="a&quot;b"')&&
    rich.includes('aria-selected="true"')&&pad.startsWith('<article class="hm-card hm-card-pad">')&&
    chipBtn.startsWith('<button type="button" class="hm-btn hm-chip"')&&
    chipBtn.includes('data-tipo="CA"'));
}
{
  const tsconfig=JSON.parse(fs.readFileSync(new URL("./tsconfig.json",import.meta.url),"utf8"));
  const cssF=fs.readFileSync(new URL("./app/css/app.css",import.meta.url),"utf8");
  check("blocoF tipos app inteira e cartoes variantes hm-card",
    tsconfig.include.includes("app/js/**/*.mjs")&&tsconfig.include.includes("app/sw.js")&&
    tsconfig.include.includes("tipos/globais.d.ts")&&cssF.includes(".hm-card{min-width:0}")&&
    cssF.includes(".hm-card-pad,.dashCard"));
}
check("mapa ao vivo 4 linhas exactas Andre",ZONES.length===14&&[...new Set(ZONES.map(z=>z[4]))].length===4&&ZONES.slice(0,5).map(z=>z[0]).join("|")==="Ponta Esq|Penetração Esq|Penetração Centro|Penetração Dir|Ponta Dir");
check("xgOf penetracao centro",xgOf({resultado:"Golo",tipo:"Penetração",zona:"Centro"})===XG["Penetração Centro"]);
check("xgOf nao-remate null",xgOf({resultado:"Perda Bola"})===null);
check("semAcentos",semAcentos("Inês Bárbara")==="Ines Barbara");
check("escHtml",escHtml("<a>")==="&lt;a&gt;");
check("escHtml sem undefined NaN object",escHtml(undefined)===""&&escHtml(null)===""&&escHtml(NaN)==="—"&&escHtml(Infinity)==="—"&&escHtml({})===""&&escHtml([])==="");
const store={games:[{id:"g1",season:"2026-27",escalao:"Sénior Feminino",events:[{id:"e1",equipa:"MinhaEquipa",resultado:"Golo",t:10,parte:1,numero:11,jogadora:"Jogadora Um"}]}],atletas:{},treinos:[]};
const rep=HandballContracts.migrateStore(store);
check("contratos migram sem erros",rep.ok&&store.games[0].schemaVersion===1&&!!store.games[0].events[0].origem);
check("schema futuro intacto",HandballContracts.migrateGame({id:"x",schemaVersion:99,events:[]}).schemaVersion===99);
// Arquitectura etapa 1: contrato unico store/sync/video, sem mutar entrada.
const contractStore={schema:"handball_muse_database",version:2,games:[{id:"g1",season:"2026-27",escalao:"Sénior Feminino",events:[{id:"e1",equipa:"MinhaEquipa",resultado:"Golo",t:10,parte:1,numero:11}]}],atletas:{"123":{cipa:"123",nomeCurto:"Jogadora Um"}},treinos:[{id:"t1",presencas:[]}],
  posjogo:{version:1,games:{g1:{videoUrl:"https://youtu.be/abc",videoOffsets:{1:30,2:1900},clips:{c1:{id:"c1",startSeconds:10,endSeconds:20,status:"confirmado"}},selections:[]}}}};
const contractStoreBefore=JSON.stringify(contractStore);
const contractReport=HandballContracts.validateStore(contractStore,{envelope:true,requireGames:true,requireEvents:true,requireEventResult:true,requireTrainingPresences:true});
check("arquitectura etapa1 validateStore jogo atleta treino video sem mutar",
  contractReport.ok&&contractReport.counts.posjogoJogos===1&&JSON.stringify(contractStore)===contractStoreBefore);
check("arquitectura etapa1 validateStore recusa duplicado atleta divergente e corte invertido",
  !HandballContracts.validateStore({games:[{id:"g",events:[]},{id:"g",events:[]}]},{requireGames:true}).ok&&
  !HandballContracts.validateStore({games:[],atletas:{"123":{cipa:"999"}}}).ok&&
  !HandballContracts.validatePostgameMetadata({version:1,games:{g:{clips:{c:{startSeconds:20,endSeconds:10}}}}}).ok);
const syncChecksum="a".repeat(64);
const syncManifest={schema:HandballContracts.SYNC_MANIFEST_SCHEMA,version:1,revision:3,checksum:syncChecksum,
  fragments:["atletas","fap","treinos","meta","posjogo"].map(kind=>({key:kind,kind,path:["00 - Base de Dados","fragmento_"+kind+".json"],checksum:syncChecksum,bytes:10,revision:3}))};
check("arquitectura etapa1 manifesto e fragmento sync estruturais",
  HandballContracts.validateSyncManifest(syncManifest).ok&&
  HandballContracts.validateSyncFragment({schema:HandballContracts.SYNC_FRAGMENT_SCHEMA,version:1,kind:"posjogo",key:"posjogo",checksum:syncChecksum,data:{posjogo:contractStore.posjogo}},syncManifest.fragments[4]).ok&&
  !HandballContracts.validateSyncManifest({...syncManifest,fragments:syncManifest.fragments.slice(1)}).ok);
check("arquitectura etapa1 entidades incluem store sync video",
  ["store","sync","video"].every(x=>HandballContracts.ENTITIES.includes(x)));
// Arquitectura etapa 3: estado central, accoes nomeadas, scheduler visivel.
{
  const central=HandballCentralState.createCentralState();
  const seen=[]; const unsubscribe=central.subscribe(e=>seen.push(e.action.type));
  const fakeStore={games:[]};
  central.dispatch({type:"domain/store-replaced",payload:{store:fakeStore}});
  central.dispatch({type:"navigation/tab-changed",payload:{tab:"jogos"}});
  central.dispatch({type:"navigation/live-view-changed",payload:{view:"geral"}});
  central.dispatch({type:"session/pending-result-changed",payload:{value:"Golo"}});
  unsubscribe();
  central.dispatch({type:"navigation/tab-changed",payload:{tab:"inicio"}});
  let unknownThrew=false;
  try{central.dispatch({type:"session/set-anything",payload:{value:1}});}catch(e){unknownThrew=true;}
  check("arquitectura etapa3 accoes nomeadas subscritor historico sem payload",
    central.getState().domain.store===fakeStore&&
    central.getState().navigation.currentTab==="inicio"&&
    central.getState().navigation.liveView==="geral"&&
    central.getState().session.pendingResult==="Golo"&&
    seen.join(",")==="domain/store-replaced,navigation/tab-changed,navigation/live-view-changed,session/pending-result-changed"&&
    central.actionHistory().every(h=>Object.keys(h).sort().join(",")==="sequence,type")&&unknownThrew);
  let visible="inicio", renders=0;
  const scheduler=HandballCentralState.createRenderScheduler({getVisibleView:()=>visible});
  scheduler.register("jogos",()=>{renders++;});
  const hiddenResult=scheduler.request("jogos");
  const dirtyBefore=scheduler.isDirty("jogos");
  visible="jogos";
  const flushed=scheduler.flushVisible();
  const flushedAgain=scheduler.flushVisible();
  check("arquitectura etapa3 render escondido sujo visivel uma vez",
    hiddenResult===false&&dirtyBefore&&flushed&&!flushedAgain&&renders===1&&!scheduler.isDirty("jogos"));
  const prevStore=ctx.store, prevTab=ctx.currentTab;
  const ctxStore={games:[],uiTab:"inicio"};
  ctx.store=ctxStore; ctx.currentTab="jogos";
  const sameTruth=ctx.getCentralState().domain.store===ctxStore&&
    ctx.getCentralState().navigation.currentTab==="jogos"&&ctx.store===ctxStore;
  ctx.store=prevStore; ctx.currentTab=prevTab;
  check("arquitectura etapa3 acessores ctx mesma fonte verdade",sameTruth);
}

// Arquitectura etapa A: mutacoes internas por accoes centrais validadas.
{
  const prevGame=ctx.game;
  const gameA={id:"etapa-a",events:[],rosters:{MinhaEquipa:[[7,"Atleta A","A7"]],"Adversário":[[9,"Atleta B","B9"]]},
    onCourt:[],onCourtByTeam:{MinhaEquipa:[],"Adversário":[]},
    minutesByCourt:{MinhaEquipa:{},"Adversário":{}},minutesByCipa:{},lineupStints:[]};
  ctx.game=gameA;
  const rev0=ctx.getCentralState().domain.revision;
  ctx.mutateGame(ctx.domainActions.EVENT_ADDED,g=>g.events.push({
    id:"ea1",equipa:"MinhaEquipa",numero:7,jogadora:"Atleta A",cipa:"A7",
    resultado:"Golo",tipo:"7m",t:60,parte:1,situacao:"Igualdade"}),
    {focus:{eventId:"ea1"}});
  ctx.mutateGame(ctx.domainActions.COURT_CHANGED,g=>{
    g.onCourtByTeam.MinhaEquipa=["A7"];g.onCourt=["A7"];
  },{validate:"court",team:"MinhaEquipa"});
  ctx.mutateGame(ctx.domainActions.MINUTES_TICKED,g=>{
    g.minutesByCourt.MinhaEquipa.A7=30;g.minutesByCipa.A7=30;
  },{validate:"court",snapshot:false});
  let invalidThrew=false;
  try{
    ctx.mutateGame(ctx.domainActions.ROSTER_REPLACED,g=>{
      g.rosters.MinhaEquipa=[[7,"Atleta A","A7"],[7,"Duplicada","A8"]];
    });
  }catch(e){invalidThrew=/Contrato recusou/.test(e.message);}
  const rolledBack=gameA.rosters.MinhaEquipa.length===1&&
    gameA.events.length===1&&gameA.onCourtByTeam.MinhaEquipa[0]==="A7";
  let invalidEventThrew=false;
  try{
    ctx.mutateGame(ctx.domainActions.EVENT_ADDED,g=>g.events.push({
      id:"ea2",equipa:"MinhaEquipa",resultado:"Golo",t:70,parte:1}),
      {focus:{eventId:"ea2"}});
  }catch(e){invalidEventThrew=true;}
  check("arquitectura etapaA eventos plantel campo minutos accoes contrato rollback",
    ctx.getCentralState().domain.revision===rev0+3&&
    ctx.getCentralState().domain.lastMutation.type==="domain/minutes-ticked"&&
    ctx.centralState.actionHistory().some(h=>h.type==="domain/event-added")&&
    invalidThrew&&invalidEventThrew&&rolledBack&&gameA.events.length===1);
  ctx.game=prevGame;
}
const st=HandballPossessions.stats({teamName:"Equipa A",oppName:"Equipa B",events:[
 {t:0,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",resultado:"Golo",tipo:"Penetração",zona:"Centro",situacao:"Igualdade"},
 {t:30,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",resultado:"Perda Bola",situacao:"Igualdade"}]});
check("cobertura posses sem undefined denominador xG",!HandballPossessions.coverageText(st.coverage).includes("undefined")&&HandballPossessions.coverageText(st.coverage).includes("xG em 1/1 remates"));
check("posses duas equipas",st.MinhaEquipa.posses===1&&st["Adversário"].posses===1&&st.MinhaEquipa.golos===1);
check("sem globais de compatibilidade do nucleo",
  globalThis.HandballContracts===undefined&&globalThis.HandballPossessions===undefined&&
  globalThis.possessionStats===undefined&&globalThis.APP_VERSION===undefined);
// Contexto explicito: registo, chamada e estado mutavel partilhado por import.
registerModule("teste.mjs",{dobro:x=>x*2});
check("registo explicito em ctx",callModule("dobro",21)===42&&ctx.modules["teste.mjs"].includes("dobro"));
// Arquitectura etapa 4: dominios pequenos, registo congelado por dominio,
// entradas historicas pequenas e nenhum modulo de ecrã gigante.
{
  const ctxSrc=fs.readFileSync("app/js/contexto.mjs","utf8");
  const domainFiles=Object.values(DOMAIN_SRC).flat();
  const sizes=domainFiles.map(f=>fs.statSync("app/js/"+f).size);
  const entrySizes=Object.keys(DOMAIN_SRC).map(f=>fs.statSync("app/js/"+f).size);
  check("arquitectura etapa4 dominios registo sem copia para ctx",
    ["ao-vivo","equipas","perfil","video","drive","definicoes"].every(d=>ctx.domains[d])&&
    !ctxSrc.includes("Object.assign(ctx, api)")&&ctxSrc.includes("ctx.domains[dom][name] = frozen"));
  check("arquitectura etapa4 submodulos pequenos entradas pequenas",
    domainFiles.length===34&&Math.max(...sizes)<60000&&Math.max(...entrySizes)<6000&&fs.statSync("app/js/contexto.mjs").size<16000);
  registerModule("teste-video.mjs",{ecoVideo:x=>x+1},"video");
  check("arquitectura etapa4 callModule resolve pelo dominio",
    callModule("ecoVideo",41)===42&&ctx.domains.video["teste-video.mjs"].ecoVideo===ctx.ecoVideo&&
    Object.isFrozen(ctx.domains.video["teste-video.mjs"]));
}
let threw=false; try{callModule("naoExiste");}catch(e){threw=true;}
check("callModule falha claro sem modulo",threw);
// Lazy real: relatorios/treino nao estao importados estaticamente em main.mjs,
// carregam por ensureLazy e registam-se em ctx.
const mainSrc=fs.readFileSync(new URL("./app/js/main.mjs?v=v8.183.0",import.meta.url),"utf8");
check("main sem import estatico lazy",
  !mainSrc.includes('05-relatorios-fap.mjs?v=')&&
  !mainSrc.includes('11-etapa3-treino.mjs?v=')&&!mainSrc.includes('47-analise-video.mjs?v=')&&
  mainSrc.includes('import "./11b-etapa3-voz.mjs?v=v8.183.0"'));
check("lazy declarados",LAZY_MODULES.join(",")==="relatorios,leitura,treino,campeonatos,baseDados,gestao,posjogo,analiseVideo");
check("lazy por carregar antes de abrir",!ctx.lazyLoaded.relatorios&&typeof ctx.officialData!=="function");
await ensureLazy(["relatorios","treino"]);
check("lazy carregados e registados",
  ctx.lazyLoaded.relatorios&&ctx.lazyLoaded.treino&&
  typeof ctx.officialData==="function"&&typeof ctx.renderTrainingSessions==="function"&&
  ctx.modules["05-relatorios-fap.mjs"].includes("scoutingVisual")&&
  ctx.modules["11-etapa3-treino.mjs"].includes("trainingStatsForAthlete"));
check("ensureLazy ja carregado devolve null",ensureLazy(["relatorios"])===null);
await ensureLazy(["campeonatos"]);
check("lazy campeonatos carrega e regista renderer",
  ctx.lazyLoaded.campeonatos&&typeof ctx.renderCampeonatosTab==="function"&&
  ctx.modules["43-campeonatos.mjs"].includes("renderCampeonatosTab"));
await ensureLazy(["baseDados"]);
check("lazy base dados carrega e regista editor",
  ctx.lazyLoaded.baseDados&&typeof ctx.baseDadosHtml==="function"&&
  typeof ctx.openBaseDados==="function"&&
  ctx.modules["45-base-dados-ui.mjs"].includes("baseDadosHtml"));
// Etapa 6: sem ponte global nem handlers inline; delegacao data-action.
check("sem ponte global, delegacao data-action",
  !mainSrc.includes("Object.assign(globalThis")&&mainSrc.includes('closest("[data-action]")'));
// Nenhum classico restante na app.
const jsFiles=fs.readdirSync(new URL("./app/js/",import.meta.url));
check("sem scripts classicos na app excepto vigilante actualizacao",jsFiles.every(f=>f.endsWith(".mjs")||f==="atualizar.js"));

// ---- Fase 3: fragmentos Drive (modulo puro) ----
const F = HandballFragments;
const fragStore = () => ({
  current:"g1", deviceId:"dev-teste", minhaEquipa:"Equipa A", equipas:[],
  atletas:{"111111":{cipa:"111111",nomeCurto:"Jogadora Um",dataNascimento:"2001-01-29",updatedAt:"2026-12-12T00:00:00.000Z"}},
  fap:{escaloes:{senior:{equipas:[{nome:"Equipa A"}]}}},
  treinos:[{id:"t1",date:"2026-12-14",escalao:"Sénior Feminino",teamName:"Equipa A",presencas:[]}],
  deletedGames:{"jogo-apagado":"2026-12-01T00:00:00.000Z"}, deletedTreinos:{"treino-apagado":"2026-12-02T00:00:00.000Z"},
  fastModeDefault:true, focusModeEnabled:true, goalZoneEnabled:false, playEnabled:true, plays:["Jogada 1"], voiceEnabled:false,
  games:[
    {id:"g1",name:"Equipa A x Equipa B",date:"2026-12-12",season:"2026-27",escalao:"Sénior Feminino",
     teamName:"Equipa A",oppName:"Equipa B",competition:"Campeonato Teste",jornada:"J07",derivedKey:"local",
     events:[{id:"e1",t:30,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"Penetração",zona:"Centro"}]},
    {id:"g2",name:"Equipa A x Equipa C",date:"2026-12-13",season:"2026-27",escalao:"Sub18 Feminino",
     teamName:"Equipa A",oppName:"Equipa C",competition:"Campeonato Sub18",jornada:"J09",
     events:[{id:"e2",t:40,parte:1,equipa:"Adversário",resultado:"Golo",tipo:"Ponta",zona:"Esq"}]}
  ]});
const built = await F.buildFragments(fragStore(), 5);
check("fragmentos: kinds com gestao por dominio",
  built.fragments.map(f=>f.key).join(",")==="atletas,fap,treinos,posjogo,playbook,recuperacao,coachos,gestao-eventos,gestao-sessoes,gestao-disponibilidade,gestao-desenvolvimento,gestao-biblioteca,gestao-operacao,gestao-meta,organizacao,meta,jogo:g1,jogo:g2");
check("fragmentos: jogo no caminho pais/epoca/clube/equipa/competicao/fase/Jogos",
  built.fragments[16].path.join("/").startsWith("Portugal/2026-27/Equipa/Equipa Sénior Feminino A/Campeonato Teste/Fase-Zona por definir/Jogos/2026-12-12 - J07 - ") &&
  built.fragments[17].path[3]==="Equipa Sub18 Feminino A" &&
  /^fragmento_jogo_[0-9a-f]{64}\.json$/.test(built.fragments[16].fileName));
check("fragmentos: cada um revisao+checksum sha256",
  built.fragments.every(f=>f.revision===5 && /^[0-9a-f]{64}$/.test(f.checksum)));
check("fragmentos: atletas sem data nascimento completa, so ano",
  !built.fragments[0].content.includes("dataNascimento") && built.fragments[0].content.includes('"anoNascimento":"2001"'));
check("fragmentos: derivedKey local fora do conteudo", !built.fragments[9].content.includes("derivedKey"));
check("v8.26 espelho/backup diarios e flag reversivel",
  F.centralMirrorDue({fragmented:true,lastCentralMirrorDate:"2026-12-17"},"2026-12-18")===true &&
  F.centralMirrorDue({fragmented:true,lastCentralMirrorDate:"2026-12-18"},"2026-12-18")===false &&
  F.centralMirrorDue({fragmented:true,centralMirrorDaily:false,centralMirrorDailyExplicit:true,lastCentralMirrorDate:"2026-12-18"},"2026-12-18")===true &&
  F.backupDue({lastBackupDate:"2026-12-18"},"2026-12-18")===false &&
  F.backupDue({lastBackupDate:"2026-12-18"},"2026-12-18",true)===true);
check("v8.26 compacto e tempos formatados",
  F.compactJson({a:1}).length<JSON.stringify({a:1},null,2).length &&
  F.formatSyncTimings({leitura:10,total:25},{requests:3,bytesUp:2048,bytesDown:1024}).includes("3 pedido(s)"));
const manifest = await F.buildManifest(built.fragments, 5, null, "2026-12-16T00:00:00.000Z");
check("manifesto pequeno e sem dados de jogos/atletas",
  JSON.stringify(manifest).length < 6000 && !JSON.stringify(manifest).includes("Golo") &&
  !JSON.stringify(manifest).includes("Jogadora Um"));
const filesByPath = new Map(built.fragments.map(f=>[f.path.join("/"), JSON.parse(f.content)]));
const assembleFromFiles = (man, files) => F.assembleFragments(man,
  Object.fromEntries(man.fragments.map(e=>[e.key, files.get(e.path.join("/"))])));
const remoteNovo = await assembleFromFiles(manifest, filesByPath);
check("aparelho novo: assemble reconstroi base remota compativel",
  remoteNovo.schema==="handball_muse_database" && remoteNovo.version===2 && remoteNovo.revision===5 &&
  remoteNovo.games.length===2 && remoteNovo.games[0].events.length===1 &&
  remoteNovo.atletas["111111"].anoNascimento==="2001" && !!remoteNovo.fap.escaloes &&
  remoteNovo.treinos.length===1 && remoteNovo.current===null && remoteNovo.minhaEquipa==="Equipa A" && remoteNovo.posjogo.version===1);
check("tombstones e prefs preservados no assemble",
  remoteNovo.deletedGames["jogo-apagado"]==="2026-12-01T00:00:00.000Z" &&
  remoteNovo.deletedTreinos["treino-apagado"]==="2026-12-02T00:00:00.000Z" &&
  remoteNovo.fastModeDefault===true && remoteNovo.focusModeEnabled===true && remoteNovo.voiceEnabled===false &&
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
  diffDelta.changed.map(f=>f.key).join()==="jogo:g1" && diffDelta.unchanged.length===17);
const storeTesteLocal=fragStore();
storeTesteLocal.games.push({id:"teste-mac",name:"TESTE Lusitano FC x AD SANJOANENSE",
  date:"2026-12-31",season:"2026-27",escalao:"Sénior Feminino",teste:true,
  teamName:"Lusitano FC",oppName:"AD SANJOANENSE",competition:"Campeonato",
  events:[{id:"ev-teste-mac",t:30,parte:1,equipa:"MinhaEquipa",resultado:"Golo"}]});
const builtTesteLocal=await F.buildFragments(storeTesteLocal,6);
check("TESTE local Mac fora fragmentos Drive delta zero",
  !builtTesteLocal.fragments.some(f=>f.key==="jogo:teste-mac")&&
  F.diffFragments(builtTesteLocal.fragments,manifest).changed.length===0);

// Gestao etapa1: delta so gestao, segunda sync 0, manifesto antigo sem
// gestao valida e assemble devolve vazio sem apagar local no merge.
{
  const storeGestao=fragStore();
  storeGestao.gestao={version:1,deletedEvents:{},events:[{id:"g-ev1",type:"reuniao",
    title:"Reuniao",season:"2026-27",escalao:"Sénior Feminino",teamName:"Equipa A",
    date:"2026-12-20",participants:[],createdAt:"2026-12-01T09:00:00.000Z",
    updatedAt:"2026-12-01T10:00:00.000Z"}]};
  const builtGestao=await F.buildFragments(storeGestao,6);
  check("gestao delta so subfragmento eventos",
    F.diffFragments(builtGestao.fragments,manifest).changed.map(f=>f.key).join()==="gestao-eventos");
  const manifestGestao=await F.buildManifest(builtGestao.fragments,6,manifest,
    "2026-12-20T00:00:00.000Z");
  const builtGestaoSame=await F.buildFragments(storeGestao,7);
  check("gestao segunda sync 0 fragmentos",
    F.diffFragments(builtGestaoSame.fragments,manifestGestao).changed.length===0);
  const oldManifest=JSON.parse(JSON.stringify(manifest));
  oldManifest.fragments=oldManifest.fragments.filter(e=>!e.key.startsWith("gestao"));
  // Recalcular checksum do manifesto antigo como aparelho anterior faria.
  const oldBuilt=built.fragments.filter(f=>!f.key.startsWith("gestao"));
  const oldMan=await F.buildManifest(oldBuilt,5,null,"2026-12-16T00:00:00.000Z");
  check("gestao manifesto antigo sem fragmento valida",await F.validateManifest(oldMan)===true);
  const oldRemote=await assembleFromFiles(oldMan,filesByPath);
  check("gestao assemble manifesto antigo vazio",oldRemote.gestao.events.length===0);
  const legacyMan=JSON.parse(JSON.stringify(manifestGestao));
  legacyMan.fragments=legacyMan.fragments.filter(e=>!e.key.startsWith("gestao-"));
  const legacyFiles=Object.fromEntries(legacyMan.fragments.map(e=>[e.key,
    filesByPath.get(e.path.join("/"))]));
  legacyFiles.gestao={schema:"handball_muse_fragmento",checksum:"0".repeat(64),version:1,kind:"gestao",key:"gestao",revision:6,
    data:{gestao:storeGestao.gestao}};
  const legacyChecksum=await F.fragmentChecksum("gestao","gestao",
    legacyFiles.gestao.data);
  legacyFiles.gestao.checksum=legacyChecksum;
  const legacyFragList=[...builtGestao.fragments.filter(f=>!f.key.startsWith("gestao-")),
    {kind:"gestao",key:"gestao",revision:6,checksum:legacyChecksum,
     path:["gestao.json"],fileName:"gestao.json"}];
  const legacyMan2=await F.buildManifest(legacyFragList,6,null,
    "2026-12-20T00:00:00.000Z");
  legacyMan.fragments=legacyMan2.fragments;
  legacyMan.checksum=legacyMan2.checksum;
  const legacyRemote=await F.assembleFragments(legacyMan,legacyFiles);
  check("gestao fragmento unico antigo monta eventos",
    legacyRemote.gestao.events.length===1&&legacyRemote.gestao.events[0].id==="g-ev1");
}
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
  diffDel.changed.map(f=>f.key).join()==="posjogo,organizacao,meta");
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
// Remocao fonte externa: bloco antigo legivel, nunca regravado; manual fica.
{
  const legacyStore=fragStore();
  legacyStore.posicoesZerozero={escaloes:{senior:{porCipa:{"111111":{posicaoApp:"Central"}}}}};
  legacyStore.atletas["111111"].posicao="Pivot";
  legacyStore.atletas["111111"].posicaoOrigem="manual";
  legacyStore.atletas["222222"]={cipa:"222222",nomeCurto:"Jogadora Legada",
    posicao:"Central",posicaoOrigem:"zerozero",posicaoZerozero:"Central"};
  const builtLegacy=await F.buildFragments(legacyStore,9);
  const metaLegacy=builtLegacy.fragments.find(f=>f.key==="meta");
  const atletasLegacy=builtLegacy.fragments.find(f=>f.key==="atletas");
  check("fragmentos nao regravam bloco legado e manual preservado",
    !metaLegacy.content.includes("posicoesZerozero")&&
    atletasLegacy.content.includes('"posicao":"Pivot"')&&
    atletasLegacy.content.includes('"posicaoOrigem":"manual"')&&
    !atletasLegacy.content.includes("posicaoZerozero")&&
    !atletasLegacy.content.includes('"posicaoOrigem":"zerozero"'));
  const oldFiles=new Map(builtLegacy.fragments.map(f=>[f.path.join("/"),JSON.parse(f.content)]));
  const oldMetaEntry=builtLegacy.fragments.find(f=>f.key==="meta");
  const oldMeta=oldFiles.get(oldMetaEntry.path.join("/"));
  oldMeta.data.posicoesZerozero=legacyStore.posicoesZerozero;
  const oldMetaChecksum=await F.fragmentChecksum(oldMeta.kind,oldMeta.key,oldMeta.data);
  oldMeta.checksum=oldMetaChecksum;
  const oldFragments=builtLegacy.fragments.map(f=>f.key==="meta"
    ?{...f,checksum:oldMetaChecksum,content:JSON.stringify(oldMeta)}:f);
  const oldManifest=await F.buildManifest(oldFragments,9);
  const assembledLegacy=await F.assembleFragments(oldManifest,
    Object.fromEntries(oldManifest.fragments.map(e=>[e.key,oldFiles.get(e.path.join("/"))])));
  check("fragmento meta antigo com bloco legado le sem reter",
    !("posicoesZerozero" in assembledLegacy)&&
    assembledLegacy.atletas["111111"].posicao==="Pivot"&&
    !assembledLegacy.atletas["222222"].posicao);
  const migratedLegacy=JSON.parse(JSON.stringify(legacyStore));
  HandballContracts.migrateStore(migratedLegacy);
  check("contratos removem bloco legado preservam manual e FAP",
    !("posicoesZerozero" in migratedLegacy)&&
    migratedLegacy.atletas["111111"].posicao==="Pivot"&&
    !migratedLegacy.atletas["222222"].posicao&&
    !!migratedLegacy.fap.escaloes);
}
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
check("fase4 cache persistida fora do store",Object.keys(memStore.d).join()==="muse_andebol_agg_cache_v7_"+APP_VERSION);
check("fase4 agregado serializavel",Array.isArray(Object.values(c1.agg.players).find(x=>x.name==="Jogadora Um").games));
for(const dim of F4.TEMPORAL_DIMENSIONS){
  const maps=F4.temporalMaps(g4,dim);
  check("fase4 mapa temporal "+dim,maps.length>=1&&maps.every(m=>m.MinhaEquipa&&m["Adversário"]&&typeof m.n==="number"));
}
check("fase4 bloco n visivel",F4.temporalMaps(g4,"bloco")[0].n===1);
check("fase4 sistema confronta",F4.temporalMaps(g4,"sistema").some(m=>m.label.includes("6-0")&&m.MinhaEquipa.goals===1));
// Subfiltros v8.17.0: uma fatia de cada vez, sem scroll por todas.
const optsBloco=F4.temporalFilterOptions(F4.temporalMaps(g4,"bloco"),"bloco");
check("subfiltro bloco Todos+12 blocos 0-5..55-60",
  optsBloco.length===13&&optsBloco[0].label==="Todos"&&optsBloco[1].label==="0-5'"&&
  optsBloco[12].label==="55-60'"&&optsBloco[12].n===0);
check("subfiltro Todos soma fatias sem inventar",
  optsBloco[0].n===3&&optsBloco[0].MinhaEquipa.goals===1&&optsBloco[0]["Adversário"].shots===2&&
  optsBloco[0].MinhaEquipa.zones["Pivot Centro"].goals===1);
check("subfiltro defeito primeira fatia, nao Todos",
  F4.pickTemporalOption(optsBloco,null).label==="0-5'"&&
  F4.pickTemporalOption(optsBloco,"__todos").label==="Todos"&&
  F4.pickTemporalOption(optsBloco,"chave-invalida").label==="0-5'");
const optsParte=F4.temporalFilterOptions(F4.temporalMaps(g4,"parte"),"parte");
check("subfiltro parte 1a/2a sempre",optsParte.length===3&&optsParte[1].label==="1.ª parte"&&optsParte[2].label==="2.ª parte");
const optsSit=F4.temporalFilterOptions(F4.temporalMaps(g4,"situacao"),"situacao");
check("subfiltro situacao so presentes ordem canonica",
  optsSit.map(o=>o.key).join()==="__todos,Igualdade,Superioridade");
check("subfiltro dimensao vazia honesta",
  F4.temporalFilterOptions([],"sistema").length===1&&
  F4.pickTemporalOption(F4.temporalFilterOptions([],"sistema"),null).n===0&&
  F4.temporalFilterOptions([],"bloco").length===13);
const frames=F4.replayFrames(g4);
check("fase4 replay marcador/xg/momentum",frames.length===4&&frames[1].score.join("-")==="1-1"&&frames[3].xgTotal[1]>0&&frames[0].zone==="Pivot Centro");
const pls=F4.playlists(g4);
check("fase4 playlists temas",pls.some(p=>p.id==="golos-pivot-sofridos"&&p.events.length===1)&&pls.some(p=>p.id==="perdas-superioridade"));
const reading=F4.computeGameReading(g4);
check("fase4 pacote worker",reading.hash===F4.hashGame(g4)&&reading.replay.length===4&&!!reading.temporal.bloco);
check("fase4 sem dados embebidos no core",!fs.readFileSync(new URL("./app/js/14-fase4-core.mjs?v=v8.183.0",import.meta.url),"utf8").match(/Lusitano|Monte|Estarreja/));

// ---- Video avancado arquivado: sem Fase5/MP4/Nvidia/POC/tracking ----
{
  const src07=domainSrc("07-export-drive-config.mjs");
  const srcIndex=fs.readFileSync(new URL("./app/index.html",import.meta.url),"utf8");
  const srcSw=fs.readFileSync(new URL("./app/sw.js",import.meta.url),"utf8");
  check("arquivo video so YouTube sem entradas avancadas",
    src07.includes("videoUrlInput")&&src07.includes("Gerar cortes automáticos")&&
    src07.includes("Descarregar timestamps JSON")&&
    !src07.includes("videoLocalFile")&&!src07.includes("localVideoPlayer")&&
    !src07.includes("nvidiaConsent")&&!src07.includes("trackingConsent")&&
    !srcIndex.includes("nvidiaSettingsCard")&&!srcIndex.includes("127.0.0.1:8765")&&
    !srcSw.includes("nvidia-local.py")&&!srcSw.includes("28-analise-local")&&
    !srcSw.includes("15b-fase5"));
}
console.log(n+"/"+n+" testes core OK");


// ---- Etapa 2: numeros honestos ----
check("etapa2 Pivot Dir limitado sem inventar refit",
  XG["Pivot Dir"]===0.833 && XG_MODEL.capped["Pivot Dir"].raw===0.950 && XG_MODEL.capped["Pivot Dir"].n===9 && XG_MODEL.totalShots===459);
check("etapa2 CA 1/2/3 mesma zona", ["CA 1ª","CA 2ª","CA 3ª"].every(t=>zoneOfEvent({tipo:t})==="CA"));
const seq7m=HandballPossessions.stats({teamName:"Equipa A",oppName:"Equipa B",events:[
 {t:10,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",resultado:"7m",situacao:"Igualdade"},
 {t:12,parte:1,equipa:"Adversário",numero:5,jogadora:"Jogadora Cinco",resultado:"Exclusão 2'",situacao:"Igualdade"},
 {t:20,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",resultado:"Golo",tipo:"7m",situacao:"Superioridade"},
 {t:40,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",resultado:"Perda Bola",situacao:"Inferioridade"}]});
check("etapa2 7m+exclusao+remate uma posse, total duas",
  seq7m.MinhaEquipa.posses===1 && seq7m["Adversário"].posses===1 && seq7m.possessions.length===2 &&
  seq7m.coverage.exclusoesExcluidas===1 && seq7m.coverage.percentagem===100);
const adminOnly=HandballPossessions.stats({teamName:"Equipa A",oppName:"Equipa B",events:[
 {t:10,parte:1,equipa:"MinhaEquipa",resultado:"Time-out"},
 {t:20,parte:1,equipa:"Adversário",resultado:"Exclusão 2'"},
 {t:30,parte:1,equipa:"Adversário",resultado:"Desqualificação"},
 {t:40,parte:1,equipa:"MinhaEquipa",resultado:"Bloco"},
 {t:50,parte:1,equipa:"Adversário",resultado:"Roubo Feito"}]});
check("etapa2 admin/transicao isolados nao fabricam posse",adminOnly.possessions.length===0 && adminOnly.coverage.administrativosExcluidos===3);
// Posse registada v8.168.0: tabela de troca automatica completa.
{
  const P=HandballPossessions;
  const g={teamName:"Equipa A",oppName:"Equipa B",events:[],possesRegistadas:[],posseAtual:null,posseReposicao:null};
  const ev=(id,equipa,resultado,t)=>({id,equipa,resultado,t,parte:1});
  P.recordedManualSwap(g,0,1,"Igualdade","MinhaEquipa");
  ["Bloco Sofrido","Falta Sofrida","Fora / Poste","7m","Advertência","Exclusão 2'","Desqualificação","Time-out"]
    .forEach((r,i)=>P.recordedTransition(g,ev("n"+i,"MinhaEquipa",r,10+i),"Igualdade"));
  check("posse registada bloco falta poste 7m cartoes timeout nao trocam",
    g.posseAtual.equipa==="MinhaEquipa"&&g.possesRegistadas.length===0);
  P.recordedTransition(g,ev("f1","MinhaEquipa","Falha Técnica",30),"Superioridade");
  check("posse registada falha tecnica troca situacao nova",
    g.posseAtual.equipa==="Adversário"&&g.posseAtual.situacao==="Superioridade"&&
    g.possesRegistadas[0].resultado==="Falha técnica"&&g.possesRegistadas[0].duracao===30);
  P.recordedTransition(g,ev("g1","Adversário","Golo",50),"Igualdade");
  check("posse registada golo reposicao pendente sem abrir",
    !g.posseAtual&&g.posseReposicao.equipa==="MinhaEquipa"&&g.possesRegistadas.length===2);
  P.recordedTransition(g,ev("r1","MinhaEquipa","Falta Sofrida",55),"Igualdade");
  check("posse registada evento reposicao abre posse",
    g.posseAtual.equipa==="MinhaEquipa"&&g.posseAtual.inicio===55&&!g.posseReposicao);
  P.recordedCloseBreak(g,1800,"Fim da parte");
  const rec=P.recordedStats(g);
  check("posse registada fim parte fecha total media situacao resultado",
    !g.posseAtual&&rec.MinhaEquipa.posses===2&&rec["Adversário"].posses===1&&
    rec.MinhaEquipa.porResultado["Fim da parte"].n===1&&
    rec["Adversário"].porSituacao.Superioridade.n===1&&rec.totalFechadas===3);
  check("posse registada antigo sem registo nao inventa",
    P.recordedStats({events:[ev("x","MinhaEquipa","Golo",5)]}).comRegisto===false);
}
const trans=HandballPossessions.stats({teamName:"Equipa A",oppName:"Equipa B",events:[
 {t:10,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",resultado:"Falta Sofrida",situacao:"Igualdade"},
 {t:20,parte:1,equipa:"Adversário",numero:5,jogadora:"Jogadora Cinco",resultado:"Roubo Feito",situacao:"Igualdade"},
 {t:30,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",resultado:"Golo",tipo:"CA 2ª",situacao:"Igualdade"}]});
check("etapa2 falta continua e roubo feito fecha como transicao",
  trans.MinhaEquipa.posses===1 && trans["Adversário"].posses===1 && trans.possessions[0].desfecho.includes("transição"));
check("etapa2 PACE reconciliado",seq7m.MinhaEquipa.paceSimples===1 && seq7m.MinhaEquipa.paceCompleto===2 &&
  seq7m["Adversário"].paceSimples===1 && seq7m["Adversário"].paceCompleto===1 &&
  seq7m.reconciliacao.includes("Não somar"));
const sheetsCov=HandballPossessions.stats({teamName:"Equipa A",oppName:"Equipa B",events:[
 {t:150,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"Penetração",zona:"Centro",fonte:"Sheets",situacao:"Igualdade"}]});
check("etapa2 cobertura Sheets denominadores reais sem tecto arbitrario",
  sheetsCov.coverage.verificacoesConhecidas===3 && sheetsCov.coverage.verificacoesPossiveis===5 &&
  sheetsCov.coverage.percentagem===60 && sheetsCov.coverage.eventosTempoBloco===1);
const mkRatedGame=(id,mins)=>({id,teamName:"Equipa A",oppName:"Equipa B",season:"2026-27",escalao:"Senior",finished:true,
 minutesByCipa:{"123":mins},events:[{id:id+"e",t:60,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"123",
 resultado:"Golo",tipo:"CA 3ª",situacao:"Igualdade"}]});
const rated1=F4.aggregateGames([mkRatedGame("r1",1800)]).players["123"];
const rated6=F4.aggregateGames([1,2,3,4,5,6].map(i=>mkRatedGame("r"+i,1800))).players["123"];
check("rating v2 pontos absolutos ritmo e confianca separados",
  Math.abs(rated1.ptsAbsolute-(100+rated1.ptsDelta))<1e-9 && rated6.ptsAbsolute>rated1.ptsAbsolute &&
  Math.abs(rated1.deltaPer60-rated6.deltaPer60)<1e-9 &&
  Math.abs(rated1.ptsPerGame-rated6.ptsPerGame)<1e-9 &&
  rated6.confidence>rated1.confidence && rated6.rating>rated1.rating &&
  rated6.rating<rated6.rawRatingPer60 && rated6.gamesCount===6);
check("rating v2 minutos influenciam sem premiar so volume",
  ratingBreakdown({delta:18,minutes:60,events:20}).rating>
  ratingBreakdown({delta:18,minutes:120,events:20}).rating &&
  ratingBreakdown({delta:9,minutes:5,events:2}).rating<8 &&
  ratingBreakdown({delta:-9,minutes:5,events:2}).rating>5 &&
  ratingBreakdown({delta:9,minutes:30,events:10}).confidencePct===50);
check("rating v2 sem minutos neutro sem exposicao inventada",
  ratingBreakdown({delta:6,minutes:0,events:4}).exposureEstimated===false &&
  ratingBreakdown({delta:6,minutes:0,events:4}).rating===6.5 &&
  ratingBreakdown({delta:6,minutes:0,events:4}).ratingKnown===false &&
  ratingBreakdown({delta:6,minutes:0,events:4}).confidencePct===0 &&
  ratingBreakdown({delta:6,minutes:0,events:4}).absolutePoints===106 &&
  ratingBreakdown({delta:6,minutes:0,events:4}).deltaPer60===null &&
  RATING_FORMULA_PT.includes("minutos + 30"));
check("rating GR proprio pontos ritmo confianca",
  goalkeeperRatingBreakdown({xgFaced:12,conceded:8,faced:20,minutes:60}).pontosGR===140 &&
  goalkeeperRatingBreakdown({xgFaced:12,conceded:8,faced:20,minutes:60}).rating>
  goalkeeperRatingBreakdown({xgFaced:3,conceded:1,faced:5,minutes:10}).rating);
const courtAgg=F4.aggregateGames([{id:"court1",teamName:"Estarreja AC",oppName:"Lusitano FC",finished:true,
  rosters:{MinhaEquipa:[[1,"Guarda Casa","901"]],"Adversário":[[1,"Guarda Fora","902"],[10,"Jogadora Fora","903"]]},
  onCourtByTeam:{MinhaEquipa:["901"],"Adversário":["902","903"]},
  minutesByCourt:{MinhaEquipa:{"901":1200},"Adversário":{"902":1500,"903":900}},
  minutesByCipa:{"901":1200,"902":1500,"903":900},
  events:[
    {id:"c1",t:60,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Fora",cipa:"903",resultado:"Golo",tipo:"Penetração",zona:"Centro",situacao:"Igualdade"},
    {id:"c2",t:120,parte:1,equipa:"MinhaEquipa",numero:1,jogadora:"Guarda Casa",cipa:"901",resultado:"Perda Bola",situacao:"Igualdade"}]}]);
check("minutos em campo agregados nas duas equipas sem duplicar legado",
  courtAgg.players["903"].minutes===15 && courtAgg.players["901"].minutes===20);
check("preferencia scouting focado nas settings locais",
  HandballLocalStorage.SETTINGS_KEYS.includes("focusModeEnabled") &&
  HandballLocalStorage.settingsFromStore({focusModeEnabled:true,fastModeDefault:false}).focusModeEnabled===true);
check("etapa2 mapa temporal tipo agrupa CA",F4.temporalMaps({events:[
 {t:10,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"CA 1ª"},
 {t:20,parte:1,equipa:"Adversário",resultado:"Defesa",tipo:"CA 3ª"}]},"tipo").some(m=>m.key==="CA"&&m.n===2&&m.MinhaEquipa.zones.CA.shots===1));

// Par bloco/roubo: um evento, papeis espelhados, canonico por equipa.
{
  const ev={equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Bloco Sofrido",
    contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"fez"};
  const pair=pairInfo(ev);
  check("pairInfo bloco sofrido maker victim",pair.kind==="bloco"&&pair.maker.numero===10&&pair.victim.numero===11&&pair.counterpart.identified);
  check("pairPoints espelho bloco roubo",pairPoints("bloco","fez")===4&&pairPoints("bloco","sofreu")===-4&&pairPoints("roubo","fez")===6&&pairPoints("roubo","sofreu")===-8);
  check("pairLabel fez sofreu",pairLabel(ev).includes("bloco feito por")&&pairLabel(ev).includes("sofrido por"));
  check("semantica Andre Bloco/Roubo seleccionada sofreu, Feito inversa, canonico antigo intacto",
    resultLabel("Bloco Sofrido")==="Bloco Sofrido"&&resultLabel("Bloco")==="Bloco Feito"&&
    resultLabel("Roubo Sofrido")==="Roubo Sofrido"&&resultLabel("Roubo Feito")==="Roubo Feito"&&
    pairInfo({equipa:"MinhaEquipa",numero:11,resultado:"Bloco"}).primaryRole==="fez"&&
    pairInfo({equipa:"MinhaEquipa",numero:11,resultado:"Roubo Sofrido"}).primaryRole==="sofreu");
  const g={id:"pair1",teamName:"Equipa A",oppName:"Equipa B",finished:true,season:"2026-27",escalao:"Sénior Feminino",events:[
    {id:"p1",t:10,parte:1,...ev},
    {id:"p2",t:20,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Roubo Feito",
      contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"sofreu"},
    {id:"p3",t:30,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",cipa:"110",resultado:"Roubo Sofrido"}]};
  const agg=HandballFase4.aggregateGames([g]);
  const A=Object.values(agg.teams).find(t=>t.name==="Equipa A"),B=Object.values(agg.teams).find(t=>t.name==="Equipa B");
  check("aggregate pares canonicos equipas",A.blocosSofridos===1&&B.blocosFeitos===1&&A.roubosFeitos===2&&B.roubosSofridos===2&&A.paceSimples===1&&B.paceSimples===2);
  check("aggregate pares individuais e pontos espelho",agg.players["111"].blocosSofridos===1&&agg.players["111"].roubosFeitos===1&&agg.players["110"].blocosFeitos===1&&agg.players["110"].roubosSofridos===2&&agg.players["111"].ptsAbsolute===102&&agg.players["110"].ptsAbsolute===88);
  const poss=HandballPossessions.stats(g);
  check("posses pares PACE simples vitima uma vez",poss.MinhaEquipa.paceSimples===1&&poss["Adversário"].paceSimples===2);
  check("colectivo completo posses dimensoes cobertura denominadores",
    A.possessions.posses>=0&&A.coverage.events===2&&A.attack.situations["Situação desconhecida"].events===2&&
    B.defence.situations["Situação desconhecida"].events===2&&A.perGame.paceSimples===1&&
    agg.players["111"].situations["Situação desconhecida"].events===2);
}

// Plus/Minus: sete exacto, substituicoes, amostra minima e historico antigo.
{
  const mk=(team,n)=>({equipa:team,numero:n,jogadora:"Jogadora "+team+" "+n,cipa:team+n});
  const A=[1,2,3,4,5,6,7].map(n=>mk("MinhaEquipa",n)), B=[1,2,3,4,5,6,7].map(n=>mk("Adversário",n));
  const key=x=>x.cipa, g={teamName:"Equipa A",oppName:"Equipa B",part:1,events:[],lineupStints:[],
    onCourtByTeam:{MinhaEquipa:A.map(key),"Adversário":B.map(key)},
    rosters:{MinhaEquipa:A.map(x=>[x.numero,x.jogadora,x.cipa]),
      "Adversário":B.map(x=>[x.numero,x.jogadora,x.cipa])}};
  HandballPlusMinus.syncLineupStints(g,0);
  g.events.push({t:60,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"Penetração",zona:"Centro",situacao:"Igualdade",lineups:HandballPlusMinus.lineupSnapshot(g)});
  g.events.push({t:120,parte:1,equipa:"Adversário",resultado:"Golo",tipo:"Ponta",zona:"Esq",situacao:"Superioridade",lineups:HandballPlusMinus.lineupSnapshot(g)});
  g.onCourtByTeam.MinhaEquipa=[...A.slice(0,6).map(key),"MinhaEquipa8"];
  g.rosters.MinhaEquipa.push([8,"Jogadora MinhaEquipa 8","MinhaEquipa8"]);
  HandballPlusMinus.syncLineupStints(g,180);
  g.events.push({t:240,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"CA 1ª",zona:"CA 1ª",situacao:"Igualdade",lineups:HandballPlusMinus.lineupSnapshot(g)});
  g.events.push({t:300,parte:1,equipa:"MinhaEquipa",resultado:"Defesa",tipo:"Ponta",zona:"Dir",situacao:"Igualdade",lineups:HandballPlusMinus.lineupSnapshot(g)});
  const poss=[{equipa:"MinhaEquipa",inicio:50,parte:1},{equipa:"Adversário",inicio:110,parte:1},{equipa:"MinhaEquipa",inicio:230,parte:1}];
  const pm=HandballPlusMinus.plusMinusStats(g,{nowSec:360,possessions:poss});
  check("plusminus sete exacto substituicao fecha abre stints",g.lineupStints.filter(x=>x.equipa==="MinhaEquipa").length===2&&g.lineupStints.filter(x=>x.equipa==="MinhaEquipa")[0].fim===180&&g.lineupStints.filter(x=>x.equipa==="MinhaEquipa").at(-1).inicio===180);
  check("plusminus coletivo quatro destaques duas equipas amostra minima",pm.coverage.available&&pm.coverage.minRankMinutes===5&&pm.coverage.minRankPossessions===10&&pm.collective.MinhaEquipa.highlights.provisional===true&&["MinhaEquipa","Adversário"].every(t=>pm.collective[t].highlights.mostScored&&pm.collective[t].highlights.leastScored&&pm.collective[t].highlights.leastConceded&&pm.collective[t].highlights.mostConceded));
  check("plusminus coletivo golos xg posses taxas60 diferenca",pm.collective.MinhaEquipa.combos.length===2&&pm.collective.MinhaEquipa.combos.find(c=>c.goalsAgainst===1).goalsFor===1&&pm.collective.MinhaEquipa.combos.find(c=>c.goalsAgainst===1).possessionsFor===1&&pm.collective.MinhaEquipa.combos.find(c=>c.goalsAgainst===0).goalsFor===1&&pm.collective.MinhaEquipa.combos.find(c=>c.goalsAgainst===0).plusMinusPer60===20&&pm.collective.MinhaEquipa.combos.find(c=>c.goalsAgainst===0).xgFor>0.8);
  const ind=pm.individual.MinhaEquipa.find(x=>x.numero===8), starter=pm.individual.MinhaEquipa.find(x=>x.numero===7);
  check("plusminus individual minutos situacoes por60",ind.seconds===180&&ind.plusMinus===1&&ind.plusMinusPer60===20&&starter.seconds===180&&starter.plusMinus===0&&starter.situations.Superioridade.goalsAgainst===1);
  check("plusminus texto relatorio aviso ruido",HandballPlusMinus.plusMinusText(g,{nowSec:360,possessions:poss}).includes("Amostra mínima para destaques do sete: 5 minutos e 10 posses")&&HandballPlusMinus.plusMinusText(g,{nowSec:360,possessions:poss}).includes("não prova causalidade"));
  const decisionGame={teamName:"Equipa A",oppName:"Equipa B",part:1,rosters:g.rosters,
    lineupStints:[
      {equipa:"MinhaEquipa",jogadoras:A.slice(0,7).map(key),inicio:0,fim:180},
      {equipa:"MinhaEquipa",jogadoras:A.slice(0,7).map(key),inicio:240,fim:420},
      {equipa:"Adversário",jogadoras:B.map(key),inicio:0,fim:420}],
    events:[
      {t:60,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"CA 1ª",zona:"CA 1ª",situacao:"Igualdade"},
      {t:120,parte:1,equipa:"Adversário",resultado:"Golo",tipo:"Ponta",zona:"Esq",situacao:"Igualdade"},
      {t:300,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"CA 1ª",zona:"CA 1ª",situacao:"Igualdade"}]};
  const decisionPoss=[10,70,250,310,340,370].map(inicio=>({equipa:"MinhaEquipa",inicio,parte:1}))
    .concat([40,110,270,330,390].map(inicio=>({equipa:"Adversário",inicio,parte:1})));
  const decisionRatings={};
  decisionRatings["MinhaEquipa|"+A[0].cipa]={rating:7.5,confidencePct:70,pointsAbsolute:112,contributionPer60:12};
  decisionRatings["MinhaEquipa|"+A[1].cipa]={rating:5.8,confidencePct:70,pointsAbsolute:94,contributionPer60:-6};
  const decisionPm=HandballPlusMinus.plusMinusStats(decisionGame,
    {nowSec:420,possessions:decisionPoss,ratings:decisionRatings});
  check("plusminus decisao vantagem repetida golos xg posses confianca",
    decisionPm.decision.collective.MinhaEquipa.repeatedAdvantage.length===1&&
    decisionPm.decision.collective.MinhaEquipa.repeatedAdvantage[0].stints===2&&
    decisionPm.decision.collective.MinhaEquipa.repeatedAdvantage[0].pmConfidencePct>25&&
    decisionPm.decision.collective.MinhaEquipa.repeatedAdvantage[0].situations.Igualdade.plusMinus===1);
  check("plusminus decisao individual confirma e contradiz rating",
    decisionPm.decision.individual.MinhaEquipa.confirms.some(r=>r.numero===1)&&
    decisionPm.decision.individual.MinhaEquipa.contradicts.some(r=>r.numero===2&&
      r.decisionCode==="coletivo-acima-individual"));
  const sufferGame={teamName:"Equipa A",oppName:"Equipa B",part:1,rosters:g.rosters,
    lineupStints:[
      {equipa:"MinhaEquipa",jogadoras:A.slice(0,7).map(key),inicio:0,fim:360},
      {equipa:"Adversário",jogadoras:B.map(key),inicio:0,fim:360}],
    events:[
      {t:60,parte:1,equipa:"Adversário",resultado:"Golo",tipo:"Penetração",zona:"Centro",situacao:"Igualdade"},
      {t:120,parte:1,equipa:"Adversário",resultado:"Golo",tipo:"CA 1ª",zona:"CA 1ª",situacao:"Igualdade"},
      {t:180,parte:1,equipa:"Adversário",resultado:"Golo",tipo:"Ponta",zona:"Dir",situacao:"Superioridade"},
      {t:240,parte:1,equipa:"MinhaEquipa",resultado:"Defesa",tipo:"9m",zona:"Esq",situacao:"Igualdade"}]};
  const sufferPoss=[10,130,250,280,310].map(inicio=>({equipa:"MinhaEquipa",inicio,parte:1}))
    .concat([40,100,160,220,295,340].map(inicio=>({equipa:"Adversário",inicio,parte:1})));
  const sufferPm=HandballPlusMinus.plusMinusStats(sufferGame,{nowSec:360,possessions:sufferPoss});
  check("plusminus decisao sofre sem criar situacao contexto",
    sufferPm.decision.collective.MinhaEquipa.suffersWithoutCreating.length===1&&
    sufferPm.decision.collective.MinhaEquipa.suffersWithoutCreating[0].xgPlusMinus<0&&
    sufferPm.decision.collective.MinhaEquipa.suffersWithoutCreating[0].situations.Superioridade.goalsAgainst===1);
  check("plusminus texto decisao vantagem sofre confianca",
    HandballPlusMinus.plusMinusText(decisionGame,{nowSec:420,possessions:decisionPoss}).includes("vantagem repetida")&&
    HandballPlusMinus.plusMinusText(sufferGame,{nowSec:360,possessions:sufferPoss}).includes("sofre sem criar"));
  const old=HandballPlusMinus.plusMinusStats({teamName:"A",oppName:"B",events:[{t:10,parte:1,equipa:"MinhaEquipa",resultado:"Golo"}]},{nowSec:3600});
  check("plusminus jogo antigo sem historico nao inventa",!old.coverage.available&&old.collective.MinhaEquipa.combos.length===0);
  const partial={teamName:"A",oppName:"B",part:2,events:[{t:100,parte:2,equipa:"MinhaEquipa",resultado:"Golo"}],lineupStints:[],onCourtByTeam:{MinhaEquipa:A.map(key),"Adversário":B.map(key)},rosters:g.rosters};
  HandballPlusMinus.syncLineupStints(partial,2000);
  check("plusminus adocao meio jogo cobertura parcial",partial.plusMinusCoverageStart===2000&&HandballPlusMinus.plusMinusStats(partial,{nowSec:2100}).coverage.partial);
  const covPm=HandballPlusMinus.plusMinusStats(g,{nowSec:360,possessions:poss});
  check("plusminus cobertura sete exacto atribuicao snapshot stint",
    covPm.coverage.teams.MinhaEquipa.exactSevenSeconds===360&&
    covPm.coverage.teams.MinhaEquipa.shotsAttributedExact===4&&
    covPm.coverage.teams.MinhaEquipa.shotsSnapshot===4&&
    covPm.coverage.teams.MinhaEquipa.possessionsAttributedExact===3);
  const conflictGame={...g,lineupStints:g.lineupStints.filter(x=>x.inicio===0),events:[{t:60,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"CA 1ª",zona:"CA 1ª",
    lineups:{MinhaEquipa:[...A.slice(0,6).map(key),"MinhaEquipa8"],"Adversário":B.map(key)}}]};
  const conflictPm=HandballPlusMinus.plusMinusStats(conflictGame,{nowSec:180,possessions:[]});
  check("plusminus conflito snapshot stint visivel e sete snapshot nao se perde",
    conflictPm.coverage.teams.MinhaEquipa.shotsConflict===1&&
    conflictPm.collective.MinhaEquipa.combos.some(c=>c.snapshotOnly&&c.goalsFor===1));
  const rateGame={teamName:"Equipa A",oppName:"Equipa B",part:1,rosters:g.rosters,
    lineupStints:[
      {equipa:"MinhaEquipa",jogadoras:A.map(key),inicio:0,fim:3000},
      {equipa:"MinhaEquipa",jogadoras:[...A.slice(0,6).map(key),"MinhaEquipa8"],inicio:3000,fim:3600},
      {equipa:"Adversário",jogadoras:B.map(key),inicio:0,fim:3600}],
    events:[60,120,180].map(t=>({t,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"CA 1ª",zona:"CA 1ª",
      lineups:{MinhaEquipa:A.map(key),"Adversário":B.map(key)}}))
      .concat([3060,3120].map(t=>({t,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"CA 1ª",zona:"CA 1ª",
      lineups:{MinhaEquipa:[...A.slice(0,6).map(key),"MinhaEquipa8"],"Adversário":B.map(key)}})))};
  const ratePoss=Array.from({length:24},(_,i)=>({equipa:i%2?"Adversário":"MinhaEquipa",inicio:30+i*150,parte:1})).concat(Array.from({length:8},(_,i)=>({equipa:i%2?"Adversário":"MinhaEquipa",inicio:3020+i*60,parte:2})));
  const ratePm=HandballPlusMinus.plusMinusStats(rateGame,{nowSec:3600,possessions:ratePoss});
  check("plusminus destaque marcou mais por taxa nao contagem bruta",
    ratePm.collective.MinhaEquipa.highlights.mostScored.goalsFor===2&&
    ratePm.collective.MinhaEquipa.highlights.mostScored.goalsForPer60===12);
  check("fase4 hash muda com plantel sem tocar eventos",
    F4.hashGame(g4)!==F4.hashGame({...g4,rosters:{MinhaEquipa:[[11,"Jogadora Um","111"]],"Adversário":[]}}));
  const src02=fs.readFileSync(new URL("./app/js/02-store-migracao.mjs?v=v8.183.0",import.meta.url),"utf8");
  check("escalao desconhecido nao cai para senior",
    src02.includes('"Escalão desconhecido"')&&!src02.includes('sub18 ? "Sub18 Feminino" : "Sénior Feminino"'));
}

console.log(`${n}/${n} testes core OK`);

// ---- Etapa 3: escaloes sem fugas ----
check("etapa3 FAP so senior/sub18 feminino, outro escalao null",
  officialEscalaoKey("Sénior Feminino")==="senior"&&officialEscalaoKey("Sub18 Feminino")==="sub18"&&
  officialEscalaoKey("Sub16 Feminino")===null&&officialEscalaoKey("Sénior Masculino")===null&&
  officialEscalaoKey("")===null&&ESCALOES.length===15);
const src05=fs.readFileSync(new URL("./app/js/05-relatorios-fap.mjs?v=v8.183.0",import.meta.url),"utf8");
const src08=domainSrc("08-tabs-consulta.mjs");
const src04=domainSrc("04-jogos-equipas-perfis.mjs");
check("etapa3 sem fallback FAP para senior nem heranca pelo nome",
  !src05.includes('?"sub18":"senior"')&&src08.includes("officialKeyForEscalao(escalao)")&&
  src08.includes("normalizeEscalao(esc.label||esc.escalao,key)")&&src05.includes("logoEquipaUrl(nome,escalao)"));
check("auditoria Senior sem acento casa FAP senior, masculino nao",
  officialEscalaoKey("Senior Feminino")==="senior"&&officialEscalaoKey("Senior Masculino")===null);
const auditTemporal=F4.temporalMaps({events:[
 {t:null,parte:null,equipa:"MinhaEquipa",resultado:"Perda Bola"},
 {t:60,parte:1,equipa:"MinhaEquipa",resultado:"Golo",tipo:"Ponta",zona:"Esq",anulado:true}]},"tipo");
check("auditoria mapa tipo desconhecido visivel e anulado fora",
  auditTemporal.some(g=>g.key==="sem-tipo"&&g.MinhaEquipa.perdas===1)&&
  auditTemporal.every(g=>g.n===0));
check("etapa3 profundidade so plantel da equipa/escalao",
  src04.includes("roster.filter(i=>HandballIdentity.effectivePosition")&&
  !src04.includes("Object.values(ctx.store.atletas||{}).filter(a=>a.posicao===pos)"));

// Par bloco/roubo: um evento, papeis espelhados, canonico por equipa.
{
  const ev={equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Bloco Sofrido",
    contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"fez"};
  const pair=pairInfo(ev);
  check("pairInfo bloco sofrido maker victim",pair.kind==="bloco"&&pair.maker.numero===10&&pair.victim.numero===11&&pair.counterpart.identified);
  check("pairPoints espelho bloco roubo",pairPoints("bloco","fez")===4&&pairPoints("bloco","sofreu")===-4&&pairPoints("roubo","fez")===6&&pairPoints("roubo","sofreu")===-8);
  check("pairLabel fez sofreu",pairLabel(ev).includes("bloco feito por")&&pairLabel(ev).includes("sofrido por"));
  const g={id:"pair1",teamName:"Equipa A",oppName:"Equipa B",finished:true,season:"2026-27",escalao:"Sénior Feminino",events:[
    {id:"p1",t:10,parte:1,...ev},
    {id:"p2",t:20,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Roubo Feito",
      contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"sofreu"},
    {id:"p3",t:30,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",cipa:"110",resultado:"Roubo Sofrido"}]};
  const agg=HandballFase4.aggregateGames([g]);
  const A=Object.values(agg.teams).find(t=>t.name==="Equipa A"),B=Object.values(agg.teams).find(t=>t.name==="Equipa B");
  check("aggregate pares canonicos equipas",A.blocosSofridos===1&&B.blocosFeitos===1&&A.roubosFeitos===2&&B.roubosSofridos===2&&A.paceSimples===1&&B.paceSimples===2);
  check("aggregate pares individuais e pontos espelho",agg.players["111"].blocosSofridos===1&&agg.players["111"].roubosFeitos===1&&agg.players["110"].blocosFeitos===1&&agg.players["110"].roubosSofridos===2&&agg.players["111"].ptsAbsolute===102&&agg.players["110"].ptsAbsolute===88);
  const poss=HandballPossessions.stats(g);
  check("posses pares PACE simples vitima uma vez",poss.MinhaEquipa.paceSimples===1&&poss["Adversário"].paceSimples===2);
  check("colectivo completo posses dimensoes cobertura denominadores",
    A.possessions.posses>=0&&A.coverage.events===2&&A.attack.situations["Situação desconhecida"].events===2&&
    B.defence.situations["Situação desconhecida"].events===2&&A.perGame.paceSimples===1&&
    agg.players["111"].situations["Situação desconhecida"].events===2);
}
console.log(`${n}/${n} testes core OK`);

// ---- Etapa 4: Drive leve ----
let inFlight=0,maxInFlight=0;
const mapped=await F.mapLimit([1,2,3,4,5,6,7,8],3,async x=>{inFlight++;maxInFlight=Math.max(maxInFlight,inFlight);
  await new Promise(r=>setTimeout(r,5));inFlight--;return x*2;});
check("etapa4 mapLimit paralelo limitado ordem preservada",maxInFlight===3&&mapped.join(",")==="2,4,6,8,10,12,14,16");
const bk=[...Array.from({length:14},(_,i)=>({id:"b"+i,name:"handball_muse_base_dados_2026-12-"+String(i+1).padStart(2,"0")+"_0900_rev"+i+".json"})),
  ...Array.from({length:6},(_,i)=>({id:"m"+i,name:"handball_muse_base_dados_2026-0"+(i+1)+"-15_0900_rev"+(20+i)+".json"}))];
const rot=F.backupRetention(bk,new Date("2026-12-17T00:00:00Z"));
check("etapa4 retencao backups 14 recentes + mensal, unico nunca",rot.keep.length===20&&rot.trash.length===0&&
  F.backupRetention(bk.slice(0,3)).trash.length===0&&
  F.backupRetention([...bk,...Array.from({length:5},(_,i)=>({id:"x"+i,name:"handball_muse_base_dados_2024-01-0"+(i+1)+"_0900_rev"+i+".json"}))],new Date("2026-12-17T00:00:00Z")).trash.length===5);
check("etapa4 FAP rico/recente vence, empate local sem regressao",
  F.chooseOfficial({actualizado:"2026-12-16",escaloes:{senior:{equipas:[1,2],jogos:[1],atletas:[1]}}},
    {actualizado:"2026-12-10",escaloes:{senior:{equipas:[1],jogos:[],atletas:[]}}}).actualizado==="2026-12-16"&&
  F.chooseOfficial({escaloes:{senior:{equipas:[1],jogos:[],atletas:[]}}},
    {escaloes:{senior:{equipas:[1],jogos:[],atletas:[]}}})!==null);
const mergedAth=F.mergeAthlete({cipa:"1",nomeCurto:"Um",fotoUrl:"f",updatedAt:"2026-01-01",inscricoes:[{epoca:"2025-26",escalao:"Sub18 Feminino",equipa:"A",numero:1}]},
  {cipa:"1",nomeCurto:"Um Novo",updatedAt:"2026-02-01",inscricoes:[{epoca:"2026-27",escalao:"Sénior Feminino",equipa:"A",numero:2}]});
check("etapa4 atleta merge inscricoes unidas lacunas preenchidas",
  mergedAth.nomeCurto==="Um Novo"&&mergedAth.fotoUrl==="f"&&mergedAth.inscricoes.length===2);
const mergedRemoved=F.mergeAthlete(
  {cipa:"1",updatedAt:"2026-01-01",inscricoes:[{epoca:"2026-27",escalao:"Sénior Feminino",equipa:"A",numero:2}]},
  {cipa:"1",updatedAt:"2026-02-01",inscricoes:[],
   inscricoesRemovidas:[{epoca:"2026-27",escalao:"Sénior Feminino",equipa:"A",numero:2,removidaEm:"2026-02-01T00:00:00.000Z"}]});
const mergedReadded=F.mergeAthlete(mergedRemoved,
  {cipa:"1",updatedAt:"2026-03-01",inscricoes:[{epoca:"2026-27",escalao:"Sénior Feminino",equipa:"A",numero:2,atualizadaEm:"2026-03-01T00:00:00.000Z"}]});
check("base dados ligacao removida nao ressuscita e reposta vence",
  mergedRemoved.inscricoes.length===0&&mergedReadded.inscricoes.length===1);

// Par bloco/roubo: um evento, papeis espelhados, canonico por equipa.
{
  const ev={equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Bloco Sofrido",
    contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"fez"};
  const pair=pairInfo(ev);
  check("pairInfo bloco sofrido maker victim",pair.kind==="bloco"&&pair.maker.numero===10&&pair.victim.numero===11&&pair.counterpart.identified);
  check("pairPoints espelho bloco roubo",pairPoints("bloco","fez")===4&&pairPoints("bloco","sofreu")===-4&&pairPoints("roubo","fez")===6&&pairPoints("roubo","sofreu")===-8);
  check("pairLabel fez sofreu",pairLabel(ev).includes("bloco feito por")&&pairLabel(ev).includes("sofrido por"));
  const g={id:"pair1",teamName:"Equipa A",oppName:"Equipa B",finished:true,season:"2026-27",escalao:"Sénior Feminino",events:[
    {id:"p1",t:10,parte:1,...ev},
    {id:"p2",t:20,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Roubo Feito",
      contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"sofreu"},
    {id:"p3",t:30,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",cipa:"110",resultado:"Roubo Sofrido"}]};
  const agg=HandballFase4.aggregateGames([g]);
  const A=Object.values(agg.teams).find(t=>t.name==="Equipa A"),B=Object.values(agg.teams).find(t=>t.name==="Equipa B");
  check("aggregate pares canonicos equipas",A.blocosSofridos===1&&B.blocosFeitos===1&&A.roubosFeitos===2&&B.roubosSofridos===2&&A.paceSimples===1&&B.paceSimples===2);
  check("aggregate pares individuais e pontos espelho",agg.players["111"].blocosSofridos===1&&agg.players["111"].roubosFeitos===1&&agg.players["110"].blocosFeitos===1&&agg.players["110"].roubosSofridos===2&&agg.players["111"].ptsAbsolute===102&&agg.players["110"].ptsAbsolute===88);
  const poss=HandballPossessions.stats(g);
  check("posses pares PACE simples vitima uma vez",poss.MinhaEquipa.paceSimples===1&&poss["Adversário"].paceSimples===2);
  check("colectivo completo posses dimensoes cobertura denominadores",
    A.possessions.posses>=0&&A.coverage.events===2&&A.attack.situations["Situação desconhecida"].events===2&&
    B.defence.situations["Situação desconhecida"].events===2&&A.perGame.paceSimples===1&&
    agg.players["111"].situations["Situação desconhecida"].events===2);
}
console.log(`${n}/${n} testes core OK`);

// ---- Etapa 6: seguranca e privacidade ----
check("etapa6 escHtml atributos e texto",escHtml('"><svg onload=x>')==="&quot;&gt;&lt;svg onload=x&gt;");
check("etapa6 safeHttpUrl rejeita javascript/data",safeHttpUrl("javascript:alert(1)")===""&&safeHttpUrl("data:text/html,x")===""&&safeHttpUrl("https://exemplo.invalid/a.png").startsWith("https://"));
check("etapa6 video nunca Drive invariante",sanitizeVideoUrl("https://drive.google.com/file/d/x")===""&&sanitizeVideoUrl("https://docs.google.com/file/d/x")===""&&sanitizeVideoUrl("https://youtu.be/abc").includes("youtu.be"));
check("etapa6 escalao jovem detectado",isYouthEscalao("Sub18 Feminino")&&isYouthEscalao("Sub16 Masculino")&&!isYouthEscalao("Sénior Feminino"));
const srcIndex=fs.readFileSync(new URL("./app/index.html",import.meta.url),"utf8");
const srcAll=fs.readdirSync(new URL("./app/js/",import.meta.url)).filter(f=>f.endsWith(".mjs"))
  .map(f=>fs.readFileSync(new URL("./app/js/"+f,import.meta.url),"utf8")).join("\n");
check("etapa6 CSP sem script inline e sem handlers inline gerados",
  srcIndex.includes("Content-Security-Policy")&&srcIndex.includes("script-src 'self'")&&
  !srcIndex.includes("script-src 'self' 'unsafe-inline'")&&
  !srcAll.includes('onclick="')&&!srcAll.includes('onerror="')&&srcAll.includes("data-action"));
check("etapa6 credenciais mascaradas nunca repostas",
  srcIndex.includes('id="driveApiKey" type="password"')&&srcIndex.includes('id="driveClientId" type="password"')&&
  !srcAll.includes('$("driveApiKey").value = ctx.driveConfig.apiKey')&&
  !srcAll.includes('$("driveClientId").value = ctx.driveConfig.clientId')&&
  srcAll.includes("valor oculto"));
check("etapa6 fotos jovens desligadas por defeito e tombstone atleta",
  srcAll.includes("photosYouth:false")&&srcAll.includes("deletedAtletas")&&
  srcAll.includes("deleteAthleteWithTombstone")&&srcAll.includes("Apagar atleta"));

// Par bloco/roubo: um evento, papeis espelhados, canonico por equipa.
{
  const ev={equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Bloco Sofrido",
    contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"fez"};
  const pair=pairInfo(ev);
  check("pairInfo bloco sofrido maker victim",pair.kind==="bloco"&&pair.maker.numero===10&&pair.victim.numero===11&&pair.counterpart.identified);
  check("pairPoints espelho bloco roubo",pairPoints("bloco","fez")===4&&pairPoints("bloco","sofreu")===-4&&pairPoints("roubo","fez")===6&&pairPoints("roubo","sofreu")===-8);
  check("pairLabel fez sofreu",pairLabel(ev).includes("bloco feito por")&&pairLabel(ev).includes("sofrido por"));
  const g={id:"pair1",teamName:"Equipa A",oppName:"Equipa B",finished:true,season:"2026-27",escalao:"Sénior Feminino",events:[
    {id:"p1",t:10,parte:1,...ev},
    {id:"p2",t:20,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Roubo Feito",
      contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"sofreu"},
    {id:"p3",t:30,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",cipa:"110",resultado:"Roubo Sofrido"}]};
  const agg=HandballFase4.aggregateGames([g]);
  const A=Object.values(agg.teams).find(t=>t.name==="Equipa A"),B=Object.values(agg.teams).find(t=>t.name==="Equipa B");
  check("aggregate pares canonicos equipas",A.blocosSofridos===1&&B.blocosFeitos===1&&A.roubosFeitos===2&&B.roubosSofridos===2&&A.paceSimples===1&&B.paceSimples===2);
  check("aggregate pares individuais e pontos espelho",agg.players["111"].blocosSofridos===1&&agg.players["111"].roubosFeitos===1&&agg.players["110"].blocosFeitos===1&&agg.players["110"].roubosSofridos===2&&agg.players["111"].ptsAbsolute===102&&agg.players["110"].ptsAbsolute===88);
  const poss=HandballPossessions.stats(g);
  check("posses pares PACE simples vitima uma vez",poss.MinhaEquipa.paceSimples===1&&poss["Adversário"].paceSimples===2);
  check("colectivo completo posses dimensoes cobertura denominadores",
    A.possessions.posses>=0&&A.coverage.events===2&&A.attack.situations["Situação desconhecida"].events===2&&
    B.defence.situations["Situação desconhecida"].events===2&&A.perGame.paceSimples===1&&
    agg.players["111"].situations["Situação desconhecida"].events===2);
}
console.log(`${n}/${n} testes core OK`);

// ---- Etapa 7: gravacao local incremental / IndexedDB principal ----
const LS=HandballLocalStorage;
const store7={games:[
 {id:"g1",updatedAt:"2026-12-17T10:00:00Z",finished:false,events:[{id:"e1",resultado:"Golo"}]},
 {id:"g2",updatedAt:"2026-12-17T10:00:00Z",finished:true,events:[{id:"e2",resultado:"Defesa"}]}],
 current:"g1",activeGameId:"g1",atletas:{},treinos:[],fap:{escaloes:{senior:{equipas:[1,2,3]}}},
 minhaEquipa:"Equipa A",localRevision:7,storageVersion:2};
const em7=LS.emergencySnapshot(store7,store7.games[0]);
check("etapa7 emergencia so definicoes+jogo activo",LS.isEmergency(em7)&&em7.activeGame.id==="g1"&&!JSON.stringify(em7).includes('"g2"')&&!JSON.stringify(em7).includes("escaloes"));
check("etapa7 emergencia reconstrói jogo activo",LS.storeFromEmergency(em7).games[0].events[0].id==="e1");
const sig7a=LS.signatures(store7);
const store7b=JSON.parse(JSON.stringify(store7));store7b.games[0].events.push({id:"e3",resultado:"Golo"});store7b.games[0].updatedAt="2026-12-17T10:01:00Z";
const diff7=LS.diffSignatures(sig7a,LS.signatures(store7b),"g1");
check("etapa7 diff incremental so jogo afectado",diff7.changedGames.join()==="g1"&&!diff7.atletas&&!diff7.treinos&&!diff7.fap);
const store7c=JSON.parse(JSON.stringify(store7));store7c.games=store7c.games.filter(g=>g.id!=="g2");
check("etapa7 diff detecta jogo apagado",LS.diffSignatures(sig7a,LS.signatures(store7c),"g1").deletedGames.join()==="g2");
check("etapa7 quota aviso/critico antes falhar",LS.quotaState(85*1024*1024,100*1024*1024).level==="aviso"&&LS.quotaState(95*1024*1024,100*1024*1024).level==="critico"&&LS.quotaState(10*1024*1024,100*1024*1024).level==="ok");
check("etapa7 fonte arranque entidades/emergencia/legado",
 LS.chooseBootSource({hasEntities:true,storageVersion:2,idbRevision:5,emergencyRevision:6})==="entidades+emergencia"&&
 LS.chooseBootSource({hasEntities:true,storageVersion:2,idbRevision:6,emergencyRevision:6})==="entidades"&&
 LS.chooseBootSource({hasLegacy:true})==="legado-migrar");
const meas7=LS.measureWrite(store7,"g1");
check("etapa7 escrita incremental menor que integral",meas7.incrementalBytes<meas7.fullBytes&&meas7.ratio<1);
const ent7=HandballContracts.projectEntities(store7);
check("etapa7 FAP fora da meta pequena",ent7.meta.fap===undefined&&!!ent7.fap.escaloes&&
 HandballContracts.reconstructStore(ent7,{}).fap.escaloes.senior.equipas.length===3);
const src02=fs.readFileSync(new URL("./app/js/02-store-migracao.mjs?v=v8.183.0",import.meta.url),"utf8");
check("etapa7 save nao serializa store inteira localStorage",
 !src02.includes('localStorage.setItem("muse_andebol_v2", JSON.stringify(ctx.store))')&&
 src02.includes("emergencySnapshot")&&src02.includes("queuePersist")&&src02.includes("idbBoot"));

// Par bloco/roubo: um evento, papeis espelhados, canonico por equipa.
{
  const ev={equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Bloco Sofrido",
    contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"fez"};
  const pair=pairInfo(ev);
  check("pairInfo bloco sofrido maker victim",pair.kind==="bloco"&&pair.maker.numero===10&&pair.victim.numero===11&&pair.counterpart.identified);
  check("pairPoints espelho bloco roubo",pairPoints("bloco","fez")===4&&pairPoints("bloco","sofreu")===-4&&pairPoints("roubo","fez")===6&&pairPoints("roubo","sofreu")===-8);
  check("pairLabel fez sofreu",pairLabel(ev).includes("bloco feito por")&&pairLabel(ev).includes("sofrido por"));
  const g={id:"pair1",teamName:"Equipa A",oppName:"Equipa B",finished:true,season:"2026-27",escalao:"Sénior Feminino",events:[
    {id:"p1",t:10,parte:1,...ev},
    {id:"p2",t:20,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Roubo Feito",
      contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"sofreu"},
    {id:"p3",t:30,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",cipa:"110",resultado:"Roubo Sofrido"}]};
  const agg=HandballFase4.aggregateGames([g]);
  const A=Object.values(agg.teams).find(t=>t.name==="Equipa A"),B=Object.values(agg.teams).find(t=>t.name==="Equipa B");
  check("aggregate pares canonicos equipas",A.blocosSofridos===1&&B.blocosFeitos===1&&A.roubosFeitos===2&&B.roubosSofridos===2&&A.paceSimples===1&&B.paceSimples===2);
  check("aggregate pares individuais e pontos espelho",agg.players["111"].blocosSofridos===1&&agg.players["111"].roubosFeitos===1&&agg.players["110"].blocosFeitos===1&&agg.players["110"].roubosSofridos===2&&agg.players["111"].ptsAbsolute===102&&agg.players["110"].ptsAbsolute===88);
  const poss=HandballPossessions.stats(g);
  check("posses pares PACE simples vitima uma vez",poss.MinhaEquipa.paceSimples===1&&poss["Adversário"].paceSimples===2);
  check("colectivo completo posses dimensoes cobertura denominadores",
    A.possessions.posses>=0&&A.coverage.events===2&&A.attack.situations["Situação desconhecida"].events===2&&
    B.defence.situations["Situação desconhecida"].events===2&&A.perGame.paceSimples===1&&
    agg.players["111"].situations["Situação desconhecida"].events===2);
}
console.log(`${n}/${n} testes core OK`);

// ---- Etapa 8: leitura de decisao ----
const ev8=[];let t8=0;const add8=(equipa,numero,jogadora,resultado,tipo,zona,extra={})=>ev8.push({t:t8+=30,parte:t8<1800?1:2,equipa,numero,jogadora,resultado,tipo,zona,situacao:"Igualdade",...extra});
for(let i=0;i<6;i++)add8("Adversário",10,"Ameaca Um","Golo","Penetração","Centro",{gr:"GR Nossa"});
for(let i=0;i<3;i++)add8("Adversário",11,"Ameaca Dois","Golo","Pivot","Centro",{gr:"GR Nossa"});
for(let i=0;i<2;i++)add8("Adversário",12,"Ameaca Tres","Golo","Ponta","Esq",{gr:"GR Nossa"});
for(let i=0;i<8;i++)add8("Adversário",13,"Perdedora","Perda Bola");
for(let i=0;i<12;i++)add8("MinhaEquipa",7,"Marcadora","Golo","Penetração","Centro",{grAdv:"GR Adv"});
add8("Adversário",10,"Ameaca Um","Exclusão 2'");add8("Adversário",10,"Ameaca Um","Exclusão 2'");
add8("MinhaEquipa",null,null,"Time-out");add8("MinhaEquipa",null,null,"Time-out");
const g8={teamName:"Equipa A",oppName:"Equipa B",escalao:"Sénior Feminino",date:"2026-12-19",jornada:"J08",competition:"Liga",part:1,events:ev8,
 targets:{goalsAgainst:12,oppTrio:12,goalsFor:10,lossesFor:5}};
const alerts8=HandballDecision.alerts(g8);
check("etapa8 alertas simetricos ameaca e oportunidade",alerts8.length<=8&&
 alerts8.some(a=>a.text.includes("Ameaça Equipa B"))&&alerts8.some(a=>a.text.includes("Oportunidade perdas Equipa B"))&&
 alerts8.some(a=>a.text.includes("2 exclusões"))&&alerts8.some(a=>a.text.includes("Time-outs Equipa A")));
check("etapa8 alvos progresso dentro/fora",HandballDecision.targets(g8).length===4&&
 HandballDecision.targets(g8).find(x=>x.key==="goalsAgainst").ok&&
 HandballDecision.targets({...g8,targets:{goalsAgainst:10}})[0].ok===false);
const rep8=HandballDecision.reportText(g8,{players:{}},["Equipa A FAP linha oficial"]);
check("etapa8 relatorio completo conclusao posses situacao blocos GR FAP separado",
 ["CONCLUSÃO FRIA","Posses:","Cobertura","SITUAÇÃO NUMÉRICA","BLOCOS DE 5 MINUTOS","GUARDA-REDES INDIVIDUAL","ALVOS PRÉ-JOGO","DADOS FAP (OFICIAL) — SEPARADOS","Equipa A FAP linha oficial"].every(x=>rep8.includes(x)));
const src06b=domainSrc("06b-live-leitura.mjs");
const src04b=domainSrc("04-jogos-equipas-perfis.mjs");
const srcIndex8=fs.readFileSync(new URL("./app/index.html",import.meta.url),"utf8");
check("etapa8 UI alvos posses ao vivo e editar terminado",
 srcIndex8.includes('id="targets"')&&src06b.includes("Posses e eficiência ao vivo")&&
 src06b.includes("saveTargets")&&src04b.includes("data-finished-edit")&&src06b.includes("opts.game"));

// Par bloco/roubo: um evento, papeis espelhados, canonico por equipa.
{
  const ev={equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Bloco Sofrido",
    contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"fez"};
  const pair=pairInfo(ev);
  check("pairInfo bloco sofrido maker victim",pair.kind==="bloco"&&pair.maker.numero===10&&pair.victim.numero===11&&pair.counterpart.identified);
  check("pairPoints espelho bloco roubo",pairPoints("bloco","fez")===4&&pairPoints("bloco","sofreu")===-4&&pairPoints("roubo","fez")===6&&pairPoints("roubo","sofreu")===-8);
  check("pairLabel fez sofreu",pairLabel(ev).includes("bloco feito por")&&pairLabel(ev).includes("sofrido por"));
  const g={id:"pair1",teamName:"Equipa A",oppName:"Equipa B",finished:true,season:"2026-27",escalao:"Sénior Feminino",events:[
    {id:"p1",t:10,parte:1,...ev},
    {id:"p2",t:20,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Roubo Feito",
      contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"sofreu"},
    {id:"p3",t:30,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",cipa:"110",resultado:"Roubo Sofrido"}]};
  const agg=HandballFase4.aggregateGames([g]);
  const A=Object.values(agg.teams).find(t=>t.name==="Equipa A"),B=Object.values(agg.teams).find(t=>t.name==="Equipa B");
  check("aggregate pares canonicos equipas",A.blocosSofridos===1&&B.blocosFeitos===1&&A.roubosFeitos===2&&B.roubosSofridos===2&&A.paceSimples===1&&B.paceSimples===2);
  check("aggregate pares individuais e pontos espelho",agg.players["111"].blocosSofridos===1&&agg.players["111"].roubosFeitos===1&&agg.players["110"].blocosFeitos===1&&agg.players["110"].roubosSofridos===2&&agg.players["111"].ptsAbsolute===102&&agg.players["110"].ptsAbsolute===88);
  const poss=HandballPossessions.stats(g);
  check("posses pares PACE simples vitima uma vez",poss.MinhaEquipa.paceSimples===1&&poss["Adversário"].paceSimples===2);
  check("colectivo completo posses dimensoes cobertura denominadores",
    A.possessions.posses>=0&&A.coverage.events===2&&A.attack.situations["Situação desconhecida"].events===2&&
    B.defence.situations["Situação desconhecida"].events===2&&A.perGame.paceSimples===1&&
    agg.players["111"].situations["Situação desconhecida"].events===2);
}
console.log(`${n}/${n} testes core OK`);

// ---- Pacote prioritario: reconciliacao, foco, tiles, defesa, video ----
import { HandballPriority } from "./app/js/17-pacote-prioritario.mjs?v=v8.183.0";
import { HandballIdentity } from "./app/js/18-identidade-posicoes.mjs?v=v8.183.0";
const HP=HandballPriority;
check("pacote tiles normaliza defaults e ordem",HP.normalizeDashboardTiles(["forma","x","base","forma"]).join()==="forma,base"&&HP.normalizeDashboardTiles([]).length===4);
const gRec={id:"gr",teamName:"Equipa A",oppName:"Equipa B",escalao:"Sénior Feminino",date:"2026-12-12",jornada:"J07",fpaGameId:999,
 events:[
  {id:"e1",t:60,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Golo",tipo:"Ponta",zona:"Esq"},
  {id:"e2",t:120,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Golo",tipo:"7m"},
  {id:"e3",t:180,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",cipa:"222",resultado:"Golo",tipo:"Pivot",zona:"Centro"},
  {id:"e4",t:240,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",cipa:"222",resultado:"Exclusão 2'"},
  {id:"e5",t:300,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",cipa:"222",resultado:"Exclusão 2'"}]};
const fapRec={escaloes:{senior:{jogos:[{id:999,jogoNum:77,jornada:"J07",data:"2026-12-12",casa:"Equipa B",fora:"Equipa A",golosCasa:1,golosFora:3,
 boletim:{casa:[{numero:10,cipa:"222",nome:"Jogadora Tres",nomeCurto:"Jogadora Tres",golos:1,exclusoes:1,desqualificacao:""}],
 fora:[{numero:11,cipa:"111",nome:"Jogadora Um",nomeCurto:"Jogadora Um",golos:3,exclusoes:0,desqualificacao:""}]}}]},
 sub18:{jogos:[]}}};
const rec=HP.reconcileGame(gRec,fapRec);
check("pacote reconciliacao orientacao fora e diferencas jogadora",
 rec.matched&&rec.orientation==="fora"&&rec.teams[0].diff.golos===1&&rec.teams[1].diff.exclusoes===-1&&rec.pending===2);
check("pacote reconciliacao 7m/tempos indisponiveis sem inventar",
 rec.differences.some(d=>d.kind==="sete-unavailable")&&rec.differences.some(d=>d.kind==="times-unavailable"));
const addProp=rec.proposals.find(p=>p.kind==="add");
const decAdd=HP.applyReconciliation(gRec,addProp,{at:"2026-12-17T15:00:00Z"});
check("pacote correccao adiciona sem tempo inventado e audita original",
 gRec.events.length===6&&gRec.events.at(-1).t===null&&gRec.events.at(-1).origem==="reconciliacao-fap"&&gRec.reconciliacao.original.score.join()==="2,1");
check("pacote desfazer correccao remove so adicionado",HP.undoReconciliation(gRec,decAdd.id)&&gRec.events.length===5);
const rec2=HP.reconcileGame(gRec,fapRec);
const excessProp=rec2.proposals.find(p=>p.kind==="excess");
const decEx=HP.applyReconciliation(gRec,excessProp,{eventIds:["e5"]});
check("pacote excesso anula preservando original",
 gRec.events.find(e=>e.id==="e5").resultadoOriginalReconciliacao==="Exclusão 2'"&&
 gRec.events.find(e=>e.id==="e5").resultado.includes("anulado"));
check("pacote desfazer excesso restaura original",HP.undoReconciliation(gRec,decEx.id)&&gRec.events.find(e=>e.id==="e5").resultado==="Exclusão 2'");
check("pacote reconciliacao nao mistura escalao",!HP.reconcileGame({...gRec,escalao:"Sub18 Feminino"},fapRec).matched);
const foc=HP.focusSummary(gRec,{equipa:"MinhaEquipa",numero:11,cipa:"111"});
check("pacote foco resumo uma jogadora",foc.goals===2&&foc.shots===2&&foc.xg>1);
const gDef={teamName:"Equipa A",oppName:"Equipa B",events:[{id:"d1",avaliacoesDefensivas:[
 {equipa:"MinhaEquipa",numero:5,nome:"Defensora Um",ajuda:2,recuo:1,duelo:0,bloco:2},
 {equipa:"MinhaEquipa",numero:5,nome:"Defensora Um",ajuda:0,recuo:1,duelo:-1,bloco:0}]}]};
check("pacote avaliacao defensiva medias e limites",HP.defensiveSummary(gDef)[0].ajuda===1&&HP.normalizeDefensiveReview({ajuda:9,nota:"boa ajuda"}).ajuda===2);
check("pacote offset video por parte sem deriva intervalo",
 HP.videoSecond({videoOffsets:{1:600,2:4200}},{parte:1,t:60},5)===655&&
 HP.videoSecond({videoOffsets:{1:600,2:4200}},{parte:2,t:1860},5)===4255&&
 HP.videoSecond({videoOffsetSeconds:600},{parte:2,t:1860},0)===660);
check("pacote playlist avanca e termina",HP.playlistAdvance([1,2],0).index===1&&HP.playlistAdvance([1,2],1).done);
const src17=fs.readFileSync(new URL("./app/js/17b-pacote-ui.mjs?v=v8.183.0",import.meta.url),"utf8");
const src07v=domainSrc("07-export-drive-config.mjs");
check("pacote UI foco tiles reconciliacao defesa playlist continua",
 src17.includes("Jogadora focada (scouting)")&&src17.includes("focusModeEnabled")&&src17.includes("Escolher e ordenar tiles")&&
 src17.includes("Reconciliacao oficial")&&src17.includes("Avaliacao defensiva")&&
 src07v.includes("Gerar cortes automáticos")&&src07v.includes("Início 2.ª parte no vídeo")&&src07v.includes("Calibração por lances conhecidos"));

// Par bloco/roubo: um evento, papeis espelhados, canonico por equipa.
{
  const ev={equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Bloco Sofrido",
    contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"fez"};
  const pair=pairInfo(ev);
  check("pairInfo bloco sofrido maker victim",pair.kind==="bloco"&&pair.maker.numero===10&&pair.victim.numero===11&&pair.counterpart.identified);
  check("pairPoints espelho bloco roubo",pairPoints("bloco","fez")===4&&pairPoints("bloco","sofreu")===-4&&pairPoints("roubo","fez")===6&&pairPoints("roubo","sofreu")===-8);
  check("pairLabel fez sofreu",pairLabel(ev).includes("bloco feito por")&&pairLabel(ev).includes("sofrido por"));
  const g={id:"pair1",teamName:"Equipa A",oppName:"Equipa B",finished:true,season:"2026-27",escalao:"Sénior Feminino",events:[
    {id:"p1",t:10,parte:1,...ev},
    {id:"p2",t:20,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Roubo Feito",
      contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"sofreu"},
    {id:"p3",t:30,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",cipa:"110",resultado:"Roubo Sofrido"}]};
  const agg=HandballFase4.aggregateGames([g]);
  const A=Object.values(agg.teams).find(t=>t.name==="Equipa A"),B=Object.values(agg.teams).find(t=>t.name==="Equipa B");
  check("aggregate pares canonicos equipas",A.blocosSofridos===1&&B.blocosFeitos===1&&A.roubosFeitos===2&&B.roubosSofridos===2&&A.paceSimples===1&&B.paceSimples===2);
  check("aggregate pares individuais e pontos espelho",agg.players["111"].blocosSofridos===1&&agg.players["111"].roubosFeitos===1&&agg.players["110"].blocosFeitos===1&&agg.players["110"].roubosSofridos===2&&agg.players["111"].ptsAbsolute===102&&agg.players["110"].ptsAbsolute===88);
  const poss=HandballPossessions.stats(g);
  check("posses pares PACE simples vitima uma vez",poss.MinhaEquipa.paceSimples===1&&poss["Adversário"].paceSimples===2);
  check("colectivo completo posses dimensoes cobertura denominadores",
    A.possessions.posses>=0&&A.coverage.events===2&&A.attack.situations["Situação desconhecida"].events===2&&
    B.defence.situations["Situação desconhecida"].events===2&&A.perGame.paceSimples===1&&
    agg.players["111"].situations["Situação desconhecida"].events===2);
}
console.log(`${n}/${n} testes core OK`);
check("pacote correccao sem tempo fora bloco/clips/posses",
 HandballFase4.temporalMaps({events:[{t:null,parte:null,equipa:"MinhaEquipa",resultado:"Golo"}]},"bloco").every(g=>g.key==="sem-tempo")&&
 HandballFase4.playlists({events:[{t:null,equipa:"MinhaEquipa",resultado:"Golo"}]}).length===0&&
 HP.videoSecond({videoOffsets:{1:10,2:20}},{t:null,parte:null})===null);

// Par bloco/roubo: um evento, papeis espelhados, canonico por equipa.
{
  const ev={equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Bloco Sofrido",
    contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"fez"};
  const pair=pairInfo(ev);
  check("pairInfo bloco sofrido maker victim",pair.kind==="bloco"&&pair.maker.numero===10&&pair.victim.numero===11&&pair.counterpart.identified);
  check("pairPoints espelho bloco roubo",pairPoints("bloco","fez")===4&&pairPoints("bloco","sofreu")===-4&&pairPoints("roubo","fez")===6&&pairPoints("roubo","sofreu")===-8);
  check("pairLabel fez sofreu",pairLabel(ev).includes("bloco feito por")&&pairLabel(ev).includes("sofrido por"));
  const g={id:"pair1",teamName:"Equipa A",oppName:"Equipa B",finished:true,season:"2026-27",escalao:"Sénior Feminino",events:[
    {id:"p1",t:10,parte:1,...ev},
    {id:"p2",t:20,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Roubo Feito",
      contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"sofreu"},
    {id:"p3",t:30,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",cipa:"110",resultado:"Roubo Sofrido"}]};
  const agg=HandballFase4.aggregateGames([g]);
  const A=Object.values(agg.teams).find(t=>t.name==="Equipa A"),B=Object.values(agg.teams).find(t=>t.name==="Equipa B");
  check("aggregate pares canonicos equipas",A.blocosSofridos===1&&B.blocosFeitos===1&&A.roubosFeitos===2&&B.roubosSofridos===2&&A.paceSimples===1&&B.paceSimples===2);
  check("aggregate pares individuais e pontos espelho",agg.players["111"].blocosSofridos===1&&agg.players["111"].roubosFeitos===1&&agg.players["110"].blocosFeitos===1&&agg.players["110"].roubosSofridos===2&&agg.players["111"].ptsAbsolute===102&&agg.players["110"].ptsAbsolute===88);
  const poss=HandballPossessions.stats(g);
  check("posses pares PACE simples vitima uma vez",poss.MinhaEquipa.paceSimples===1&&poss["Adversário"].paceSimples===2);
  check("colectivo completo posses dimensoes cobertura denominadores",
    A.possessions.posses>=0&&A.coverage.events===2&&A.attack.situations["Situação desconhecida"].events===2&&
    B.defence.situations["Situação desconhecida"].events===2&&A.perGame.paceSimples===1&&
    agg.players["111"].situations["Situação desconhecida"].events===2);
}
console.log(`${n}/${n} testes core OK`);

check("posicao manual FAP mapa generico sem lado nao preenche",HandballIdentity.normalizePositionLabel("Guarda Redes")==="GR"&&HandballIdentity.normalizePositionLabel("Ponta")===""&&HandballIdentity.normalizePositionLabel("Lateral")==="");
check("posicao FAP so preenche vazia e manual manda",HandballIdentity.effectivePosition({cipa:"111"},{posicaoFap:"Ponta Esquerda"}).posicao==="Ponta Esq"&&HandballIdentity.effectivePosition({cipa:"111",posicao:"Pivot",posicaoOrigem:"manual"},{posicaoFap:"Ponta Esquerda"}).posicao==="Pivot");
check("posicao legado fonte removida nao preenche",HandballIdentity.effectivePosition({cipa:"111",posicao:"Central",posicaoOrigem:"zerozero"}).posicao==="");

// Par bloco/roubo: um evento, papeis espelhados, canonico por equipa.
{
  const ev={equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Bloco Sofrido",
    contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"fez"};
  const pair=pairInfo(ev);
  check("pairInfo bloco sofrido maker victim",pair.kind==="bloco"&&pair.maker.numero===10&&pair.victim.numero===11&&pair.counterpart.identified);
  check("pairPoints espelho bloco roubo",pairPoints("bloco","fez")===4&&pairPoints("bloco","sofreu")===-4&&pairPoints("roubo","fez")===6&&pairPoints("roubo","sofreu")===-8);
  check("pairLabel fez sofreu",pairLabel(ev).includes("bloco feito por")&&pairLabel(ev).includes("sofrido por"));
  const g={id:"pair1",teamName:"Equipa A",oppName:"Equipa B",finished:true,season:"2026-27",escalao:"Sénior Feminino",events:[
    {id:"p1",t:10,parte:1,...ev},
    {id:"p2",t:20,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Roubo Feito",
      contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"sofreu"},
    {id:"p3",t:30,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",cipa:"110",resultado:"Roubo Sofrido"}]};
  const agg=HandballFase4.aggregateGames([g]);
  const A=Object.values(agg.teams).find(t=>t.name==="Equipa A"),B=Object.values(agg.teams).find(t=>t.name==="Equipa B");
  check("aggregate pares canonicos equipas",A.blocosSofridos===1&&B.blocosFeitos===1&&A.roubosFeitos===2&&B.roubosSofridos===2&&A.paceSimples===1&&B.paceSimples===2);
  check("aggregate pares individuais e pontos espelho",agg.players["111"].blocosSofridos===1&&agg.players["111"].roubosFeitos===1&&agg.players["110"].blocosFeitos===1&&agg.players["110"].roubosSofridos===2&&agg.players["111"].ptsAbsolute===102&&agg.players["110"].ptsAbsolute===88);
  const poss=HandballPossessions.stats(g);
  check("posses pares PACE simples vitima uma vez",poss.MinhaEquipa.paceSimples===1&&poss["Adversário"].paceSimples===2);
  check("colectivo completo posses dimensoes cobertura denominadores",
    A.possessions.posses>=0&&A.coverage.events===2&&A.attack.situations["Situação desconhecida"].events===2&&
    B.defence.situations["Situação desconhecida"].events===2&&A.perGame.paceSimples===1&&
    agg.players["111"].situations["Situação desconhecida"].events===2);
}
console.log(`${n}/${n} testes core OK`);

const possVisual=HandballPossessions.html({teamName:"Equipa A",oppName:"Equipa B",events:[
 {t:0,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",resultado:"Golo",tipo:"Ponta",zona:"Esq",situacao:"Igualdade"},
 {t:30,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",resultado:"Perda Bola",situacao:"Igualdade"}]});
check("posses visual confronto barras KPI sem tabela larga",
 possVisual.includes("possMetric")&&possVisual.includes("possBarL")&&possVisual.includes("PACE simples")&&
 possVisual.includes("Cobertura")&&!possVisual.includes("<table")&&!possVisual.includes("Como ler posses"));
check("posses visual xG decimal virgula e n",
 possVisual.includes("0,58")&&possVisual.includes("xG total 0,58")&&possVisual.includes("n=1"));

// Par bloco/roubo: um evento, papeis espelhados, canonico por equipa.
{
  const ev={equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Bloco Sofrido",
    contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"fez"};
  const pair=pairInfo(ev);
  check("pairInfo bloco sofrido maker victim",pair.kind==="bloco"&&pair.maker.numero===10&&pair.victim.numero===11&&pair.counterpart.identified);
  check("pairPoints espelho bloco roubo",pairPoints("bloco","fez")===4&&pairPoints("bloco","sofreu")===-4&&pairPoints("roubo","fez")===6&&pairPoints("roubo","sofreu")===-8);
  check("pairLabel fez sofreu",pairLabel(ev).includes("bloco feito por")&&pairLabel(ev).includes("sofrido por"));
  const g={id:"pair1",teamName:"Equipa A",oppName:"Equipa B",finished:true,season:"2026-27",escalao:"Sénior Feminino",events:[
    {id:"p1",t:10,parte:1,...ev},
    {id:"p2",t:20,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Roubo Feito",
      contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"sofreu"},
    {id:"p3",t:30,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",cipa:"110",resultado:"Roubo Sofrido"}]};
  const agg=HandballFase4.aggregateGames([g]);
  const A=Object.values(agg.teams).find(t=>t.name==="Equipa A"),B=Object.values(agg.teams).find(t=>t.name==="Equipa B");
  check("aggregate pares canonicos equipas",A.blocosSofridos===1&&B.blocosFeitos===1&&A.roubosFeitos===2&&B.roubosSofridos===2&&A.paceSimples===1&&B.paceSimples===2);
  check("aggregate pares individuais e pontos espelho",agg.players["111"].blocosSofridos===1&&agg.players["111"].roubosFeitos===1&&agg.players["110"].blocosFeitos===1&&agg.players["110"].roubosSofridos===2&&agg.players["111"].ptsAbsolute===102&&agg.players["110"].ptsAbsolute===88);
  const poss=HandballPossessions.stats(g);
  check("posses pares PACE simples vitima uma vez",poss.MinhaEquipa.paceSimples===1&&poss["Adversário"].paceSimples===2);
  check("colectivo completo posses dimensoes cobertura denominadores",
    A.possessions.posses>=0&&A.coverage.events===2&&A.attack.situations["Situação desconhecida"].events===2&&
    B.defence.situations["Situação desconhecida"].events===2&&A.perGame.paceSimples===1&&
    agg.players["111"].situations["Situação desconhecida"].events===2);
}
console.log(`${n}/${n} testes core OK`);

// Identidade robusta: nome exacto FAP nao obrigatorio.
const HI=HandballIdentity;
check("identidade equipas variantes Lusitano Monte Academico Felix Nunalves SPS",
  HI.sameTeamIdentity("Lusitano","LUSITANO FC")&&HI.sameTeamIdentity("Monte","ACD MONTE")&&
  HI.sameTeamIdentity("Academico","ACADÉMICO FC / Ribadouro")&&HI.sameTeamIdentity("S. Felix","CA S. FÉLIX MARINHA")&&
  HI.sameTeamIdentity("Nunalves","SC NUN ALVARES")&&HI.sameTeamIdentity("SPS","AD ACADEMIA ANDEBOL SPS")&&
  HI.sameTeamIdentity("Garrett","CJ A. GARRETT")&&!HI.sameTeamIdentity("Equipa A","Equipa B"));
check("identidade equipa ambigua fica revisao",
  HI.matchTeamIdentity("Monte",[{nome:"ACD Monte"},{nome:"Monte FC"}]).ambiguous&&
  !HI.matchTeamIdentity("Monte",[{nome:"ACD Monte"},{nome:"Monte FC"}]).match);
check("identidade ambito pais epoca genero escalao CIPA ambiguo",
  (()=>{const base={countryId:"pais:pt",season:"2026-27",escalaoBase:"Sénior",
    genero:"feminino",variant:"",cipas:["1","2","3"]};
    const rows=[{...base,name:"Batalha AC",teamEntityId:"equipa:batalha:senior-feminino"},
      {...base,name:"Monte",cipas:["7"],teamEntityId:"equipa:monte:senior-feminino"},
      {...base,name:"ACD Monte",cipas:["8"],teamEntityId:"equipa:acd-monte:senior-feminino"}];
    return HI.resolveTeamCandidate(rows,{...base,name:"BAC",cipas:["1","2"]}).row.name==="Batalha AC"&&
      !HI.resolveTeamCandidate(rows,{...base,name:"Batalha AC",season:"2025-26"}).row&&
      !HI.resolveTeamCandidate(rows,{...base,name:"Batalha AC",genero:"masculino"}).row&&
      HI.resolveTeamCandidate(rows,{...base,name:"Monte FC",cipas:[]}).ambiguous;})());
check("identidade atleta numero nome e ambiguo",
  HI.matchAthleteIdentity({nome:"Maria Exemplo Silva",numero:11},
    [{numero:11,nome:"Maria Silva",cipa:"555"}]).match.cipa==="555"&&
  HI.matchAthleteIdentity({nome:"Maria Silva",numero:11},
    [{numero:11,nome:"Maria Silva",cipa:"1"},{numero:11,nome:"Maria Silva",cipa:"2"}]).ambiguous);
check("posicao FAP rotulo origem e manual preservada",
  HI.positionLabel(null,{posicaoFap:"Ponta Esquerda"})==="Ponta Esq (FAP)"&&
  HI.positionLabel({posicao:"Pivot",posicaoOrigem:"manual"},{posicaoFap:"Ponta Esquerda"})==="Pivot");
check("posicao manual vazia bloqueia FAP e sem fonte fica por definir",
  HI.effectivePosition({cipa:"555",posicao:"",posicaoOrigem:"manual",posicaoEditadaEm:"2026-12-17"},{posicaoFap:"Central"}).posicao===""&&
  HI.positionLabel({cipa:"555"})==="posição por definir");
check("reconciliacao ID FPA vence nome variante",
  HP.findOfficialGame({teamName:"Lusitano",oppName:"Monte",escalao:"Sénior Feminino",fpaGameId:42},
    {escaloes:{senior:{jogos:[{id:42,casa:"LUSITANO FC",fora:"ACD MONTE"}]},sub18:{jogos:[]}}}).score>=140);

// Par bloco/roubo: um evento, papeis espelhados, canonico por equipa.
{
  const ev={equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Bloco Sofrido",
    contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"fez"};
  const pair=pairInfo(ev);
  check("pairInfo bloco sofrido maker victim",pair.kind==="bloco"&&pair.maker.numero===10&&pair.victim.numero===11&&pair.counterpart.identified);
  check("pairPoints espelho bloco roubo",pairPoints("bloco","fez")===4&&pairPoints("bloco","sofreu")===-4&&pairPoints("roubo","fez")===6&&pairPoints("roubo","sofreu")===-8);
  check("pairLabel fez sofreu",pairLabel(ev).includes("bloco feito por")&&pairLabel(ev).includes("sofrido por"));
  const g={id:"pair1",teamName:"Equipa A",oppName:"Equipa B",finished:true,season:"2026-27",escalao:"Sénior Feminino",events:[
    {id:"p1",t:10,parte:1,...ev},
    {id:"p2",t:20,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Roubo Feito",
      contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"sofreu"},
    {id:"p3",t:30,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",cipa:"110",resultado:"Roubo Sofrido"}]};
  const agg=HandballFase4.aggregateGames([g]);
  const A=Object.values(agg.teams).find(t=>t.name==="Equipa A"),B=Object.values(agg.teams).find(t=>t.name==="Equipa B");
  check("aggregate pares canonicos equipas",A.blocosSofridos===1&&B.blocosFeitos===1&&A.roubosFeitos===2&&B.roubosSofridos===2&&A.paceSimples===1&&B.paceSimples===2);
  check("aggregate pares individuais e pontos espelho",agg.players["111"].blocosSofridos===1&&agg.players["111"].roubosFeitos===1&&agg.players["110"].blocosFeitos===1&&agg.players["110"].roubosSofridos===2&&agg.players["111"].ptsAbsolute===102&&agg.players["110"].ptsAbsolute===88);
  const poss=HandballPossessions.stats(g);
  check("posses pares PACE simples vitima uma vez",poss.MinhaEquipa.paceSimples===1&&poss["Adversário"].paceSimples===2);
  check("colectivo completo posses dimensoes cobertura denominadores",
    A.possessions.posses>=0&&A.coverage.events===2&&A.attack.situations["Situação desconhecida"].events===2&&
    B.defence.situations["Situação desconhecida"].events===2&&A.perGame.paceSimples===1&&
    agg.players["111"].situations["Situação desconhecida"].events===2);
}
console.log(`${n}/${n} testes core OK`);

const orphanPlan=HandballFragments.orphanRetentionPlan([
 {id:"ref",name:"fragmento_jogo_a_0123456789abcdef.json",modifiedTime:"2025-01-01T00:00:00Z"},
 {id:"old",name:"fragmento_jogo_b_0123456789abcdef.json",modifiedTime:"2025-01-01T00:00:00Z"},
 {id:"new",name:"fragmento_jogo_c_0123456789abcdef.json",modifiedTime:"2026-12-01T00:00:00Z"},
 {id:"base",name:"handball_muse_base_dados.json",modifiedTime:"2025-01-01T00:00:00Z"}],
 {fragments:[{fileId:"ref"}]},new Date("2026-12-17T00:00:00Z"));
check("retencao orfaos dry-run referenciado fica candidato antigo exige aprovacao",
 orphanPlan.dryRun&&orphanPlan.requiresApproval&&orphanPlan.keep.some(f=>f.id==="ref")&&
 orphanPlan.candidates.map(f=>f.id).join()==="old"&&orphanPlan.review.some(f=>f.id==="new"));
const fapSemCal={actualizado:"2026-12-18",escaloes:{senior:{equipas:[{nome:"A",plantel:[{cipa:"1",fotoUrl:"x"}]}],jogos:[{}],calendario:[]}}};
const fapComCal={actualizado:"2026-12-17",escaloes:{senior:{equipas:[{nome:"A",plantel:[]}],jogos:[],calendario:[{id:9,data:"2026-12-19",casa:"ESTARREJA AC",fora:"LUSITANO FC",golosCasa:null}]}}};
check("chooseOfficial nunca perde calendario do bloco perdedor",
  HandballFragments.chooseOfficial(fapSemCal,fapComCal).escaloes.senior.calendario.length===1);

// Par bloco/roubo: um evento, papeis espelhados, canonico por equipa.
{
  const ev={equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Bloco Sofrido",
    contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"fez"};
  const pair=pairInfo(ev);
  check("pairInfo bloco sofrido maker victim",pair.kind==="bloco"&&pair.maker.numero===10&&pair.victim.numero===11&&pair.counterpart.identified);
  check("pairPoints espelho bloco roubo",pairPoints("bloco","fez")===4&&pairPoints("bloco","sofreu")===-4&&pairPoints("roubo","fez")===6&&pairPoints("roubo","sofreu")===-8);
  check("pairLabel fez sofreu",pairLabel(ev).includes("bloco feito por")&&pairLabel(ev).includes("sofrido por"));
  const g={id:"pair1",teamName:"Equipa A",oppName:"Equipa B",finished:true,season:"2026-27",escalao:"Sénior Feminino",events:[
    {id:"p1",t:10,parte:1,...ev},
    {id:"p2",t:20,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Roubo Feito",
      contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"sofreu"},
    {id:"p3",t:30,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",cipa:"110",resultado:"Roubo Sofrido"}]};
  const agg=HandballFase4.aggregateGames([g]);
  const A=Object.values(agg.teams).find(t=>t.name==="Equipa A"),B=Object.values(agg.teams).find(t=>t.name==="Equipa B");
  check("aggregate pares canonicos equipas",A.blocosSofridos===1&&B.blocosFeitos===1&&A.roubosFeitos===2&&B.roubosSofridos===2&&A.paceSimples===1&&B.paceSimples===2);
  check("aggregate pares individuais e pontos espelho",agg.players["111"].blocosSofridos===1&&agg.players["111"].roubosFeitos===1&&agg.players["110"].blocosFeitos===1&&agg.players["110"].roubosSofridos===2&&agg.players["111"].ptsAbsolute===102&&agg.players["110"].ptsAbsolute===88);
  const poss=HandballPossessions.stats(g);
  check("posses pares PACE simples vitima uma vez",poss.MinhaEquipa.paceSimples===1&&poss["Adversário"].paceSimples===2);
  check("colectivo completo posses dimensoes cobertura denominadores",
    A.possessions.posses>=0&&A.coverage.events===2&&A.attack.situations["Situação desconhecida"].events===2&&
    B.defence.situations["Situação desconhecida"].events===2&&A.perGame.paceSimples===1&&
    agg.players["111"].situations["Situação desconhecida"].events===2);
}
console.log(`${n}/${n} testes core OK`);
const fapWeek={escaloes:{senior:{competicao:"PO10",calendario:[{id:1,data:"2026-12-19",hora:"21:00",casa:"ESTARREJA AC",fora:"LUSITANO FC",jornada:"J08",recinto:"Pavilhao"}]},sub18:{competicao:"PO12",calendario:[{id:2,data:"2026-12-20",hora:"15:00",casa:"LUSITANO FC",fora:"CJ A. GARRETT",jornada:"J10",recinto:"Fontelo"}]}}};
check("hoje fim semana quinta sabado domingo senior sub18 separados",HP.weekendWindow(new Date("2026-12-17T12:00:00")).sabado==="2026-12-19"&&HP.weekendFixtures(fapWeek,"Lusitano",new Date("2026-12-17T12:00:00")).jogos.length===2);
check("fap com calendario futuro vence fap antigo mesmo score base",
  HandballFragments.chooseOfficial(
    {actualizado:"2026-12-17",escaloes:{senior:{equipas:[{nome:"A",plantel:[]}],jogos:[{}]}}},
    {actualizado:"2026-12-17",escaloes:{senior:{equipas:[{nome:"A",plantel:[]}],jogos:[{}],calendario:[{data:"2026-12-19",golosCasa:null}]}}})
    .escaloes.senior.calendario.length===1);
check("hoje fim semana candidatos e diagnostico sem match",
  HP.weekendFixtures(fapWeek,["Equipa Errada","Lusitano"],new Date("2026-12-17T12:00:00")).jogos.length===2&&
  HP.weekendFixtures(fapWeek,"Equipa Errada",new Date("2026-12-17T12:00:00")).diagnostico.semMatch===true&&
  HP.weekendFixtures(null,"Lusitano",new Date("2026-12-17T12:00:00")).diagnostico.semCalendario===true);
check("emergencia nao ressuscita teste apagado nem fantasma Sem jogo",
  HandballLocalStorage.emergencySnapshot({games:[{id:"teste1",teste:true,finished:false,events:[]}],activeGameId:"teste1",deletedGames:{teste1:"2026-12-17T20:00:00Z"}},null).activeGame===null&&
  HandballLocalStorage.storeFromEmergency({schema:"handball_muse_emergency",version:1,settings:{deletedGames:{teste1:"2026-12-17T20:00:00Z"}},activeGame:{id:"teste1",name:"TESTE",finished:false,events:[]}}).games.length===0);
check("hoje fim semana data portuguesa e diagnostico",
  HP.weekendFixtures({escaloes:{senior:{calendario:[{id:3,data:"19/12/2026",casa:"ESTARREJA AC",fora:"LUSITANO FC",golosCasa:null}]}}},"Lusitano",new Date("2026-12-17T12:00:00")).diagnostico.calendarioNaJanela===1);
check("hoje fim semana sabado domingo mantem e segunda rola",HP.weekendWindow(new Date("2026-12-19T12:00:00")).domingo==="2026-12-20"&&HP.weekendWindow(new Date("2026-12-20T12:00:00")).sabado==="2026-12-19"&&HP.weekendWindow(new Date("2026-12-21T12:00:00")).sabado==="2026-12-26");

// Par bloco/roubo: um evento, papeis espelhados, canonico por equipa.
{
  const ev={equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Bloco Sofrido",
    contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"fez"};
  const pair=pairInfo(ev);
  check("pairInfo bloco sofrido maker victim",pair.kind==="bloco"&&pair.maker.numero===10&&pair.victim.numero===11&&pair.counterpart.identified);
  check("pairPoints espelho bloco roubo",pairPoints("bloco","fez")===4&&pairPoints("bloco","sofreu")===-4&&pairPoints("roubo","fez")===6&&pairPoints("roubo","sofreu")===-8);
  check("pairLabel fez sofreu",pairLabel(ev).includes("bloco feito por")&&pairLabel(ev).includes("sofrido por"));
  const g={id:"pair1",teamName:"Equipa A",oppName:"Equipa B",finished:true,season:"2026-27",escalao:"Sénior Feminino",events:[
    {id:"p1",t:10,parte:1,...ev},
    {id:"p2",t:20,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Roubo Feito",
      contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"sofreu"},
    {id:"p3",t:30,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",cipa:"110",resultado:"Roubo Sofrido"}]};
  const agg=HandballFase4.aggregateGames([g]);
  const A=Object.values(agg.teams).find(t=>t.name==="Equipa A"),B=Object.values(agg.teams).find(t=>t.name==="Equipa B");
  check("aggregate pares canonicos equipas",A.blocosSofridos===1&&B.blocosFeitos===1&&A.roubosFeitos===2&&B.roubosSofridos===2&&A.paceSimples===1&&B.paceSimples===2);
  check("aggregate pares individuais e pontos espelho",agg.players["111"].blocosSofridos===1&&agg.players["111"].roubosFeitos===1&&agg.players["110"].blocosFeitos===1&&agg.players["110"].roubosSofridos===2&&agg.players["111"].ptsAbsolute===102&&agg.players["110"].ptsAbsolute===88);
  const poss=HandballPossessions.stats(g);
  check("posses pares PACE simples vitima uma vez",poss.MinhaEquipa.paceSimples===1&&poss["Adversário"].paceSimples===2);
  check("colectivo completo posses dimensoes cobertura denominadores",
    A.possessions.posses>=0&&A.coverage.events===2&&A.attack.situations["Situação desconhecida"].events===2&&
    B.defence.situations["Situação desconhecida"].events===2&&A.perGame.paceSimples===1&&
    agg.players["111"].situations["Situação desconhecida"].events===2);
}
console.log(`${n}/${n} testes core OK`);

// v8.33.0 regressao screenshot Equipas: harness JSDOM inlina modulos e
// mascarava imports em falta (officialCollectionSeason/safeImageUrl usados sem
// importar em 08b -> ReferenceError mascarado como "cache incompleta").
// Auditoria estatica: todo o nome exportado por um modulo e chamado noutro
// tem de estar importado ou definido nesse ficheiro.
{
  const fs2 = await import("node:fs");
  const dir = new URL("./app/js/", import.meta.url);
  const files = fs2.readdirSync(dir).filter(f => f.endsWith(".mjs"));
  const exportsOf = {}, allNames = new Set();
  for (const f of files) {
    const s = fs2.readFileSync(new URL(f, dir), "utf8");
    const names = new Set([...s.matchAll(/export\s+(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/g)].map(m => m[1]));
    for (const m of s.matchAll(/export\s*\{([^}]*)\}/g))
      for (const p of m[1].split(",")) { const q = p.trim().split(/\s+as\s+/).pop().trim(); if (q) names.add(q); }
    exportsOf[f] = names; names.forEach(x => allNames.add(x));
  }
  const missing = [];
  for (const f of files) {
    const s = fs2.readFileSync(new URL(f, dir), "utf8");
    const imported = new Set();
    for (const m of s.matchAll(/import\s*\{([^}]*)\}\s*from/g))
      for (const p of m[1].split(",")) { const q = p.trim().split(/\s+as\s+/).pop().trim(); if (q) imported.add(q); }
    const defined = new Set([...s.matchAll(/(?:function|class|const|let|var)\s+([A-Za-z_$][\w$]*)/g)].map(m => m[1]));
    for (const m of s.matchAll(/(?:const|let|var)\s*\{([^}]*)\}\s*=/g))
      for (const p of m[1].split(",")) { const q = p.trim().split(/[:=]/).pop().trim(); if (q) defined.add(q); }
    for (const name of allNames)
      if (new RegExp("(?<![\\w$.])" + name + "\\s*\\(").test(s) &&
          !imported.has(name) && !defined.has(name) && !exportsOf[f].has(name))
        missing.push(f + ":" + name);
  }
  check("imports completos todos modulos sem ReferenceError mascarado", missing.length === 0);
  const abas = domainSrc("08b-consulta-abas.mjs");
  const contexto = fs2.readFileSync(new URL("00g-carregamento-lazy.mjs", dir), "utf8");
  check("equipas hoje jogos sem lazy relatorios e erro render distinto",
    abas.includes('tab==="relatorios"?["relatorios"]') &&
    !abas.includes('tab==="equipas"||tab==="relatorios"') &&
    abas.includes("Erro interno ao desenhar") && abas.includes("showRenderError(tab,e"));
  check("lazy retry automatico cache-bust e prefetch idle",
    contexto.includes("&retry=") && contexto.includes("loadLazyFile") &&
    contexto.includes("prefetchLazy"));
}

// Par bloco/roubo: um evento, papeis espelhados, canonico por equipa.
{
  const ev={equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Bloco Sofrido",
    contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"fez"};
  const pair=pairInfo(ev);
  check("pairInfo bloco sofrido maker victim",pair.kind==="bloco"&&pair.maker.numero===10&&pair.victim.numero===11&&pair.counterpart.identified);
  check("pairPoints espelho bloco roubo",pairPoints("bloco","fez")===4&&pairPoints("bloco","sofreu")===-4&&pairPoints("roubo","fez")===6&&pairPoints("roubo","sofreu")===-8);
  check("pairLabel fez sofreu",pairLabel(ev).includes("bloco feito por")&&pairLabel(ev).includes("sofrido por"));
  const g={id:"pair1",teamName:"Equipa A",oppName:"Equipa B",finished:true,season:"2026-27",escalao:"Sénior Feminino",events:[
    {id:"p1",t:10,parte:1,...ev},
    {id:"p2",t:20,parte:1,equipa:"MinhaEquipa",numero:11,jogadora:"Jogadora Um",cipa:"111",resultado:"Roubo Feito",
      contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Jogadora Tres",contraparteCipa:"110",contrapartePapel:"sofreu"},
    {id:"p3",t:30,parte:1,equipa:"Adversário",numero:10,jogadora:"Jogadora Tres",cipa:"110",resultado:"Roubo Sofrido"}]};
  const agg=HandballFase4.aggregateGames([g]);
  const A=Object.values(agg.teams).find(t=>t.name==="Equipa A"),B=Object.values(agg.teams).find(t=>t.name==="Equipa B");
  check("aggregate pares canonicos equipas",A.blocosSofridos===1&&B.blocosFeitos===1&&A.roubosFeitos===2&&B.roubosSofridos===2&&A.paceSimples===1&&B.paceSimples===2);
  check("aggregate pares individuais e pontos espelho",agg.players["111"].blocosSofridos===1&&agg.players["111"].roubosFeitos===1&&agg.players["110"].blocosFeitos===1&&agg.players["110"].roubosSofridos===2&&agg.players["111"].ptsAbsolute===102&&agg.players["110"].ptsAbsolute===88);
  const poss=HandballPossessions.stats(g);
  check("posses pares PACE simples vitima uma vez",poss.MinhaEquipa.paceSimples===1&&poss["Adversário"].paceSimples===2);
  check("colectivo completo posses dimensoes cobertura denominadores",
    A.possessions.posses>=0&&A.coverage.events===2&&A.attack.situations["Situação desconhecida"].events===2&&
    B.defence.situations["Situação desconhecida"].events===2&&A.perGame.paceSimples===1&&
    agg.players["111"].situations["Situação desconhecida"].events===2);
}
console.log(`${n}/${n} testes core OK`);

// Etapa 1 pos-jogo: seguranca iPad/Mac (simulacao primeiro Mac, base
// vazia/paralela, conflito, base mais pequena, credenciais, escritor).
{
  const S=HandballDeviceSafety;
  const game=(id,n,teste)=>({id,teste:!!teste,finished:true,events:Array.from({length:n},(_,i)=>({id:id+"e"+i,resultado:"Golo"}))});
  const remoteDb={revision:41,games:[game("g1",100),game("g2",82)],atletas:{a:{},b:{}},treinos:[{id:"t1"}],
    checksum:"abc",lastWriter:{deviceId:"ipad1",deviceName:"iPad Ao vivo",role:"live",at:"2026-12-20T21:00:00Z",revision:41}};
  const remote=S.databaseSummary(remoteDb);
  const emptyLocal=S.databaseSummary({games:[],atletas:{},treinos:[]});
  check("seguranca resumo base contagens escritor",
    remote.revision===41&&remote.realGames===2&&remote.realEvents===182&&remote.atletas===2&&
    S.writerText(remote.lastWriter).includes("iPad Ao vivo"));
  check("seguranca papel pos-jogo nao regista ao vivo",
    S.normalizeDeviceRole("postgame")==="principal"&&S.canManage("postgame")===true&&S.canManage("live")===false&&S.canRegisterLive("postgame")===false&&
    S.canRegisterLive("live")===true&&S.roleLabel("live").includes("iPad"));
  const firstMac=S.assessSyncSafety({role:"postgame",local:emptyLocal,remote,everSynced:false,
    confirmationMatches:false,deviceId:"mac1"});
  check("primeiro Mac sem inspeccao confirmada bloqueia escrita",
    firstMac.blockers.some(x=>x.includes("só-leitura"))&&firstMac.firstConnection===true);
  const confirmedMac=S.assessSyncSafety({role:"postgame",local:emptyLocal,remote,everSynced:false,
    confirmationMatches:true,deviceId:"mac1"});
  check("primeiro Mac apos inspeccao confirmada pode adoptar base",
    confirmedMac.blockers.length===0&&confirmedMac.strongConfirmations.length===0);
  const fp=S.inspectionFingerprint("folder1",remote);
  check("confirmacao ligada pasta revisao checksum contagens",
    S.confirmationMatches({status:"confirmed",fingerprint:fp},"folder1",remote)&&
    !S.confirmationMatches({status:"confirmed",fingerprint:fp},"folder2",remote)&&
    !S.confirmationMatches({status:"confirmed",fingerprint:fp},"folder1",{...remote,revision:42}));
  const noBaseMac=S.assessSyncSafety({role:"postgame",local:emptyLocal,remote:null,everSynced:false,
    confirmationMatches:true,deviceId:"mac1"});
  check("Mac Principal vazio sem base nao cria paralela vazia",noBaseMac.blockers.some(x=>x.includes("vazia/paralela")));
  const emptyRemote=S.databaseSummary({revision:1,games:[],atletas:{},treinos:[]});
  const emptyBase=S.assessSyncSafety({role:"postgame",local:emptyLocal,remote:emptyRemote,
    everSynced:false,confirmationMatches:true,deviceId:"mac1"});
  check("base vazia e aparelho vazio bloqueia",emptyBase.blockers.some(x=>x.includes("vazia")));
  const parallel=S.assessSyncSafety({role:"live",local:remote,remote:null,known:remote,
    knownRevision:41,everSynced:true,confirmationMatches:true,deviceId:"ipad1"});
  check("pasta paralela sem base conhecida bloqueia",parallel.blockers.some(x=>x.includes("paralela")));
  const smaller=S.assessSyncSafety({role:"live",local:remote,known:remote,knownRevision:41,
    remote:{...remote,revision:42,realGames:1,realEvents:50},everSynced:true,
    confirmationMatches:true,deviceId:"ipad1"});
  check("base mais pequena exige confirmacao forte",smaller.strongConfirmations.some(x=>x.includes("mais pequena")));
  const regressed=S.assessSyncSafety({role:"live",local:remote,known:remote,knownRevision:41,
    remote:{...remote,revision:40},everSynced:true,confirmationMatches:true,deviceId:"ipad1"});
  check("revisao a regredir exige confirmacao forte",regressed.strongConfirmations.some(x=>x.includes("regrediu")));
  const conflict=S.assessSyncSafety({role:"postgame",local:remote,known:{...remote,revision:40},
    knownRevision:40,remote,everSynced:true,confirmationMatches:true,localPending:true,deviceId:"mac1"});
  check("conflito outro escritor com pendentes visivel e forte",
    !!conflict.conflict&&conflict.strongConfirmations.some(x=>x.includes("Conflito visível")));
  const adopt=S.assessSyncSafety({role:"postgame",local:remote,known:{...remote,revision:40},
    knownRevision:40,remote,everSynced:true,confirmationMatches:true,localPending:false,deviceId:"mac1"});
  check("outro escritor sem pendentes adopta com aviso",
    !!adopt.conflict&&adopt.strongConfirmations.length===0&&adopt.warnings.length===1);
  const shrink=S.shrinkingDeletions(
    {games:[{id:"g1",events:[],deletedEventIds:["g1e0","g1e1"]}],deletedGames:{g2:"2027-01-01"}},
    {games:[{id:"g1",updatedAt:"2026-01-01",events:[{id:"g1e0"},{id:"g1e1"}]},
            {id:"g2",updatedAt:"2026-01-01",events:[{id:"x"}]}]});
  check("apagamentos que encolhem detectados",shrink.games===1&&shrink.events===3&&shrink.deletedEvents===2);
  let leak=false; try{S.assertNoCredentials({a:{apiKey:"segredo-longo-123456"}},["segredo-longo-123456"],"teste");}
  catch(e){leak=/contém credenciais/.test(e.message);}
  const onboardingBase={clientId:"123-abc.apps.googleusercontent.com",apiKey:"chave-google-teste-123456",deviceRole:"postgame",folderChosen:true,folderId:"pasta1"};
  check("onboarding aparelho novo comeca dados Google papel",
    S.cloudAccountOnboardingState({}).step==="credentials"&&
    S.cloudAccountOnboardingState({clientId:onboardingBase.clientId,apiKey:onboardingBase.apiKey}).step==="credentials");
  check("onboarding parcial retoma pasta inspeccao confirmacao sync sem repetir Google",
    S.cloudAccountOnboardingState({...onboardingBase,folderChosen:false,folderId:null}).step==="folder"&&
    S.cloudAccountOnboardingState(onboardingBase).step==="inspect"&&
    S.cloudAccountOnboardingState({...onboardingBase,pendingInspection:{folderId:"pasta1",fingerprint:"f1",blockers:[]}}).step==="confirm"&&
    S.cloudAccountOnboardingState({...onboardingBase,firstConnection:{status:"confirmed"}}).step==="sync");
  check("onboarding base vazia inspeccionada bloqueia confirmacao",
    S.cloudAccountOnboardingState({...onboardingBase,pendingInspection:{folderId:"pasta1",fingerprint:"f0",blockers:["base vazia"]}}).step==="inspect"&&
    S.cloudAccountOnboardingState({...onboardingBase,pendingInspection:{folderId:"pasta1",fingerprint:"f0",blockers:["base vazia"]}}).inspectionBlocked===true);
  check("onboarding configurado sincronizado completo abre Hoje sem PIN",
    S.cloudAccountOnboardingComplete({...onboardingBase,lastSync:"21/12/2026"})===true&&
    S.cloudAccountOnboardingState({...onboardingBase,lastSync:"21/12/2026"}).step==="complete"&&
    S.cloudAccountOnboardingComplete({...onboardingBase,deviceRole:null,lastSync:"21/12/2026"})===true);
  check("barreira credenciais payload e texto",leak&&
    S.findCredentialLeaks({lastWriter:{deviceId:"mac1"}},["segredo-longo-123456"]).length===0);
  // Manifesto com escritor coberto por checksum; antigo sem escritor valida.
  const fragStore={games:[{id:"g1",season:"2026-27",escalao:"Sénior Feminino",teamName:"Equipa A",
    competition:"Campeonato",date:"2026-12-20",jornada:"J01",name:"Equipa A x Equipa B",finished:true,
    events:[{id:"e1",resultado:"Golo"}],rosters:{MinhaEquipa:[],Adversário:[]}}],
    atletas:{},treinos:[],deletedGames:{},deletedTreinos:{},deletedAtletas:{},equipas:[],fap:null,deviceId:"mac1"};
  const built=await HandballFragments.buildFragments(fragStore,42);
  const meta=built.fragments.find(f=>f.kind==="meta");
  check("fragmento meta sem deviceId do aparelho actual",!("deviceId" in meta.data));
  const writer=S.makeWriter({deviceId:"mac1",deviceName:"Mac M3 Pro",role:"principal",revision:42,appVersion:APP_VERSION});
  const manifest=await HandballFragments.buildManifest(built.fragments,42,null,"2026-12-21T10:00:00Z",writer);
  check("manifesto regista ultimo escritor",manifest.lastWriter.deviceId==="mac1"&&manifest.lastWriter.role==="principal");
  check("manifesto com escritor valida checksum",await HandballFragments.validateManifest(manifest)===true);
  const tampered=JSON.parse(JSON.stringify(manifest)); tampered.lastWriter.deviceId="outro";
  let tamperFails=false; try{await HandballFragments.validateManifest(tampered);}catch(e){tamperFails=true;}
  check("escritor adulterado quebra checksum manifesto",tamperFails);
  const oldManifest=await HandballFragments.buildManifest(built.fragments,42,null,"2026-12-21T10:00:00Z");
  check("manifesto antigo sem escritor continua valido",await HandballFragments.validateManifest(oldManifest)===true);
  const byKey={}; built.fragments.forEach(f=>{byKey[f.key]=JSON.parse(f.content);});
  const assembled=await HandballFragments.assembleFragments(manifest,byKey);
  check("base montada expoe escritor e checksum manifesto",
    assembled.lastWriter.deviceId==="mac1"&&assembled.manifestChecksum===manifest.checksum);
  const src09b=domainSrc("09b-drive-merge-sync.mjs");
  const src09=domainSrc("09-drive.mjs");
  const srcIndex=fs.readFileSync(new URL("./app/index.html",import.meta.url),"utf8");
  check("sync inspeccao so leitura backup forcado leitura volta ligados",
    src09b.includes("inspectCloudBaseReadOnly")&&src09b.includes("assertSyncSafety(remote,manual,ancestryState)")&&src09b.includes("HandballSmartSync.classifyAncestry")&&src09b.includes("resolveConflictsUi")&&
    src09b.includes("Backup completo obrigatório antes de gravar")&&
    src09b.includes("verifyCentralReadBack")&&src09b.includes("Leitura de volta do manifesto")&&
    src09b.includes("nunca automatica"));
  check("UI papel inspeccao confirmacao sem Nvidia",
    srcIndex.includes('id="deviceRoleSelect"')&&srcIndex.includes("Inspeccionar base Drive — só leitura")&&
    !srcIndex.includes("nvidiaSettingsCard")&&!srcIndex.includes("nvidia-local.py")&&
    src09.includes("renderDeviceSecurity"));
  check("credenciais fora payload fragmentos derivados backup",
    src09b.includes('assertNoLocalCredentials(payloadObject,"espelho central")')&&
    src09b.includes('assertNoLocalCredentials(complete,"backup completo")')&&
    src09b.includes("fragmento \"+f.key")&&src09b.includes("eventos.csv derivado"));
}
console.log(`${n}/${n} testes core OK`);

// Sem PIN/login local: gate so onboarding Google + limpeza legado.
{
  const L = (await import("./app/js/21-bloqueio-local.mjs?v=v8.183.0")).HandballAccessGate;
  const srcLock=fs.readFileSync(new URL("./app/js/21-bloqueio-local.mjs",import.meta.url),"utf8");
  const srcIndexLock=fs.readFileSync(new URL("./app/index.html",import.meta.url),"utf8");
  const srcVigLock=fs.readFileSync(new URL("./app/js/atualizar.js",import.meta.url),"utf8");
  const srcOnboarding=fs.readFileSync(new URL("./app/js/23-onboarding-google.mjs",import.meta.url),"utf8");
  const srcFaq=fs.readFileSync(new URL("./app/js/08h-faq.mjs",import.meta.url),"utf8");
  check("sem PIN UI so Google sem setup unlock recuperacao settings",
    srcIndexLock.includes('id="localLockOverlay"') &&
    srcIndexLock.includes('id="localLockView-google"') &&
    srcIndexLock.includes('id="onboardingClientId" type="password"') &&
    srcIndexLock.includes('id="onboardingApiKey" type="password"') &&
    srcIndexLock.includes("Inspeccionar base Drive — só leitura") &&
    srcFaq.includes("abre directamente no Hoje") &&
    !srcIndexLock.includes('id="localLockSetupPin"') &&
    !srcIndexLock.includes('id="localLockPin"') &&
    !srcIndexLock.includes("Esqueci o PIN") &&
    !srcIndexLock.includes('id="localLockIdle"') &&
    !srcIndexLock.includes("Login local deste aparelho") &&
    srcIndexLock.includes("Papel deste aparelho") &&
    !srcOnboarding.includes("Criar PIN"));
  const roster7=Array.from({length:7},(_,i)=>[i+1,"Jogadora "+(i+1),""]);
  check("gate casca vazia nao dispensa Google preparado e registo dispensam",
    L.isRecordingGame({finished:false,events:[],clockStart:null,clockElapsed:0})===false &&
    L.isRecordingGame({finished:false,events:[],clockStart:null,clockElapsed:0,
      rosters:{MinhaEquipa:roster7,"Adversário":roster7.slice(0,6)}})===false &&
    L.isPreparedGame({finished:false,events:[],clockElapsed:0,
      rosters:{MinhaEquipa:roster7,"Adversário":roster7}})===true &&
    L.isRecordingGame({finished:false,events:[{id:"e1"}],clockStart:null,clockElapsed:0})===true &&
    L.isRecordingGame({finished:true,events:[{id:"e1"}],clockElapsed:60,
      rosters:{MinhaEquipa:roster7,"Adversário":roster7}})===false &&
    srcVigLock.includes("preparedGame"));
  check("gate HTML nasce fechado antes Hoje e vigilante logo apos overlay",
    srcIndexLock.includes('<body class="hm-locked">') &&
    srcIndexLock.includes('<div id="localLockOverlay" class="localLockOverlay" role="dialog"') &&
    !srcIndexLock.includes('id="localLockOverlay" class="localLockOverlay" hidden') &&
    srcIndexLock.indexOf('js/atualizar.js?v=') < srcIndexLock.indexOf('<header>') &&
    srcIndexLock.indexOf('js/atualizar.js?v=') < srcIndexLock.indexOf('id="panel-inicio"'));
  check("actualizacao maximo um reload alvo backoff persistente sem loop",
    srcVigLock.includes('hm-update-state-v1') &&
    srcVigLock.includes('BACKOFF = [600000, 1800000, 7200000, 21600000, 86400000]') &&
    srcVigLock.includes('st.nextReloadAt = now + BACKOFF') &&
    srcVigLock.includes('now < (st.nextProbeAt || 0)') &&
    srcVigLock.includes('retry-after') &&
    !srcVigLock.includes('15000') && !srcVigLock.includes('unregister') &&
    !srcVigLock.includes('caches.delete') &&
    srcVigLock.includes('fetch("versao.txt?hm=" + now, { cache: "no-store" })') &&
    !srcVigLock.includes('fetch("index.html"') &&
    !srcVigLock.includes('addEventListener("focus"') &&
    !srcVigLock.includes('addEventListener("online"'));
  {
    const mem=new Map(),timers=[];let replaces=0,fetches=0;
    const storage={getItem:k=>mem.get(k)||null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)};
    const el={textContent:"app v0.0.1 (JS)",hidden:false};
    const makeEl=()=>({children:[],style:{},dataset:{},classList:{add(){}},setAttribute(){},
      appendChild(c){this.children.push(c);return c;},insertBefore(c){this.children.push(c);return c;}});
    const noticeParent=makeEl(),bootStatus={...makeEl(),parentNode:noticeParent};
    const run=()=>{timers.length=0;new Function("localStorage","sessionStorage","document","window","navigator","location","fetch","setTimeout",srcVigLock)(
      storage,storage,{getElementById:id=>id==="appVersion"?el:id==="bootStatus"?bootStatus:null,
        createElement:()=>makeEl(),body:{...makeEl(),classList:{add(){},remove(){}}},addEventListener(){}},
      {addEventListener(){},fetch:async()=>{fetches++;return{ok:true,headers:{get:()=>null},text:async()=>"v8.183.0"};}},{onLine:true},{pathname:"/handball_muse/app/",hash:"",replace(){replaces++;},assign(){replaces++;}},
      async()=>{fetches++;return{ok:true,headers:{get:()=>null},text:async()=>"v8.183.0"};},
      fn=>timers.push(fn));timers.forEach(fn=>fn());};
    run();await new Promise(r=>setTimeout(r,0));const first={replaces,fetches};
    run();await new Promise(r=>setTimeout(r,0));
    check("vigilante avisa sem auto-reload e sonda bloqueada um minuto",
      first.replaces===0&&first.fetches===1&&replaces===0&&fetches===1&&
      noticeParent.children[0].children[0].textContent.includes("Nova actualização v8.183.0")&&
      noticeParent.children[0].children[1].textContent==="Actualizar agora"&&
      JSON.parse(mem.get("hm-update-state-v1")).nextProbeAt>Date.now()+50000);
  }
  check("sem PIN arranque limpa legado e configurado abre directo",
    srcVigLock.includes("earlyCloudGate") &&
    srcVigLock.includes('localStorage.removeItem("muse_andebol_lock_v1")') &&
    srcVigLock.includes('sessionStorage.removeItem("hm-local-unlocked-v1")') &&
    srcVigLock.includes("cloudComplete") && srcVigLock.includes("Configurar Google") &&
    !srcVigLock.includes("Criar PIN") && !srcVigLock.includes("hm-unlocked-v1:") &&
    srcLock.includes("clearLegacyPinState") && srcLock.includes("continueAfterCloudAccountOnboarding") &&
    !srcLock.includes("createLockConfig") && !srcLock.includes("shouldLock"));
  check("limpeza PIN legado nao apaga jogos Google papel Drive",
    srcLock.includes('LEGACY_LOCK_STORAGE_KEY = "muse_andebol_lock_v1"') &&
    !srcLock.includes("localStorage.clear") &&
    !srcLock.includes("indexedDB.deleteDatabase") &&
    !srcLock.includes('removeItem("muse_andebol_v2")') &&
    !srcLock.includes('removeItem("muse_andebol_drive_v1")'));
  check("barreira credenciais ainda cobre chaves PIN legadas",
    HandballDeviceSafety.findCredentialLeaks({pinHash:"hash-legado"},[]).length===1 &&
    HandballDeviceSafety.findCredentialLeaks({recoveryHash:"hash-legado"},[]).length===1);
}
// Etapa 2 pos-jogo: metadados separados, fusao por ID/tombstone, ambito.
{
  const P=HandballPostgameSync;
  const local={version:1,games:{g1:{videoUrl:"https://youtu.be/abc",videoOffsets:{1:10,2:2000},
    clips:{c1:{id:"c1",gameId:"g1",eventId:"e1",startSeconds:40,endSeconds:55,status:"proposto",updatedAt:"2026-12-21T10:00:00.000Z"},
           c2:{id:"c2",gameId:"g1",eventId:"e2",startSeconds:90,endSeconds:105,status:"confirmado",updatedAt:"2026-12-21T10:00:00.000Z"}},
    deletedClips:{},updatedAt:"2026-12-21T10:00:00.000Z"}},deletedGames:{}};
  const remote={version:1,games:{g1:{videoUrl:"https://youtu.be/abc",videoOffsets:{1:10,2:2000},
    clips:{c1:{id:"c1",gameId:"g1",eventId:"e1",startSeconds:42,endSeconds:57,status:"confirmado",updatedAt:"2026-12-21T11:00:00.000Z"}},
    deletedClips:{c2:"2026-12-21T11:00:00.000Z"},updatedAt:"2026-12-21T11:00:00.000Z"}},deletedGames:{}};
  const merged=P.mergePostgameMetadata(local,remote);
  check("etapa2 fusao cortes por ID sem duplicar, recente vence",
    Object.keys(merged.games.g1.clips).length===1 &&
    merged.games.g1.clips.c1.startSeconds===42 && merged.games.g1.clips.c1.status==="confirmado");
  check("etapa2 tombstone corte nao ressuscita de copia antiga",
    !merged.games.g1.clips.c2 && merged.games.g1.deletedClips.c2==="2026-12-21T11:00:00.000Z" &&
    !P.mergePostgameMetadata(merged,local).games.g1.clips.c2);
  check("etapa2 video Drive/local recusado, YouTube aceite",
    P.sanitizePostgameVideoUrl("https://drive.google.com/file/d/x")==="" &&
    P.sanitizePostgameVideoUrl("https://www.youtube.com/watch?v=abc").includes("youtube"));
  const seeded=P.seedPostgameFromGames(null,[{id:"g9",videoUrl:"https://youtu.be/xyz",
    videoOffsets:{1:5,2:1900},updatedAt:"2026-12-20T00:00:00.000Z"}]);
  check("etapa2 legado video semeia metadados deterministico",
    seeded.games.g9.videoOffsets[2]===1900 &&
    JSON.stringify(P.seedPostgameFromGames(seeded,[{id:"g9",videoUrl:"https://youtu.be/outro",updatedAt:"2026-12-22T00:00:00.000Z"}]))===JSON.stringify(seeded));
  const baseline={posjogo:"a",meta:"m","jogo:g1":"j",atletas:"at"};
  const okMac=P.assessRoleWrite({role:"live",baseline,
    localFragments:[{key:"posjogo",kind:"posjogo",checksum:"b"},{key:"meta",kind:"meta",checksum:"m2"},
      {key:"jogo:g1",kind:"jogo",checksum:"j"},{key:"atletas",kind:"atletas",checksum:"at"}],
    localStore:{deletedGames:{}},remoteStore:{deletedGames:{},minhaEquipa:""}});
  const badMac=P.assessRoleWrite({role:"live",baseline,
    localFragments:[{key:"posjogo",kind:"posjogo",checksum:"a"},{key:"jogo:g1",kind:"jogo",checksum:"j2"}],
    localStore:{deletedGames:{g2:"2026-12-21T12:00:00.000Z"}},remoteStore:{deletedGames:{},minhaEquipa:""}});
  check("papeis iPad so jogo/atletas/meta, Principal completo",
    okMac.ok===false && badMac.ok===false &&
    P.assessRoleWrite({role:"live",baseline,localFragments:[{key:"posjogo",kind:"posjogo",checksum:"a"},{key:"meta",kind:"meta",checksum:"m"},{key:"jogo:g1",kind:"jogo",checksum:"x"},{key:"atletas",kind:"atletas",checksum:"at"}]}).ok===true &&
    P.assessRoleWrite({role:"principal",baseline,localFragments:[{key:"gestao-meta",kind:"gestao-meta",checksum:"x"},{key:"organizacao",kind:"organizacao",checksum:"y"}]}).ok===true);
  const stale=P.localEditsBeyondRemote(
    {games:[{id:"g1",updatedAt:"2026-12-20T00:00:00.000Z",events:[{id:"e1"}]}]},
    {games:[{id:"g1",updatedAt:"2026-12-21T00:00:00.000Z",events:[{id:"e1"},{id:"e2"}]}]});
  const edit=P.localEditsBeyondRemote(
    {games:[{id:"g1",updatedAt:"2026-12-21T00:00:00.000Z",events:[{id:"e1"},{id:"e9"}]}]},
    {games:[{id:"g1",updatedAt:"2026-12-20T00:00:00.000Z",events:[{id:"e1"}]}]});
  check("etapa2 heuristica copia antiga adopta, edicao Mac detecta",
    stale.length===0 && edit.length===1);
  // Prioridade 1 v8.59: updatedAt envenenado por guardar pos-jogo em
  // versao antiga nao bloqueia; edicao real de evento continua a bloquear.
  const remoteGame={id:"g1",updatedAt:"2026-12-20T00:00:00.000Z",finished:true,
    events:[{id:"e1",resultado:"Golo"}]};
  const poisoned=P.assessRoleWrite({role:"live",baseline,
    localFragments:[{key:"posjogo",kind:"posjogo",checksum:"b"},
      {key:"jogo:g1",kind:"jogo",checksum:"j-poisoned",
       data:{game:{...remoteGame,updatedAt:"2026-12-21T12:00:00.000Z",
         videoUrl:"https://youtu.be/abc",videoOffsets:{1:10}}}}],
    localStore:{deletedGames:{},pendingDriveSync:true},
    remoteStore:{games:[remoteGame],deletedGames:{},minhaEquipa:""},
    pendingLocal:true});
  const realEdit=P.assessRoleWrite({role:"live",baseline,
    localFragments:[{key:"posjogo",kind:"posjogo",checksum:"a"},{key:"meta",kind:"meta",checksum:"m"},{key:"atletas",kind:"atletas",checksum:"at"},{key:"jogo:g1",kind:"jogo",checksum:"j-edit",
       data:{game:{...remoteGame,updatedAt:"2026-12-21T12:00:00.000Z",
         events:[{id:"e1",resultado:"Defesa"}]}}}],
    localStore:{deletedGames:{}},remoteStore:{games:[remoteGame],deletedGames:{},minhaEquipa:""},
    pendingLocal:true});
  check("prioridade1 updatedAt so pos-jogo nao bloqueia, evento editado bloqueia",
    poisoned.ok===false && realEdit.ok===true);
  const metaWarn=P.assessRoleWrite({role:"live",baseline,
    localFragments:[{key:"posjogo",kind:"posjogo",checksum:"a"},{key:"jogo:g1",kind:"jogo",checksum:"j"},{key:"atletas",kind:"atletas",checksum:"at"},{key:"meta",kind:"meta",checksum:"m2"}],
    localStore:{deletedGames:{},minhaEquipa:"Outra",equipas:[{name:"Outra"}],
      posjogo:{deletedGames:{g9:"2026-12-21T12:00:00.000Z"},games:{}}},
    remoteStore:{deletedGames:{},minhaEquipa:"Equipa A",equipas:[],
      posjogo:{deletedGames:{},games:{}}},
    pendingLocal:true});
  check("prioridade1 meta proibida avisa e tombstone jogo posjogo bloqueia",
    metaWarn.ok===false && metaWarn.warnings.length===1 &&
    metaWarn.blockers.join(" ").includes("posjogo.deletedGames:g9") &&
    P.metaForbiddenDiffs({minhaEquipa:"Outra",equipas:[],deletedGames:{}},
      {minhaEquipa:"Equipa A",equipas:[],deletedGames:{}}).join()==="minhaEquipa");
  const noBaseline=P.assessRoleWrite({role:"live",baseline:null,localFragments:null,
    localStore:{games:[],deletedGames:{},atletas:{a1:{cipa:"a1",nomeCurto:"Nova",
      updatedAt:"2026-12-21T12:00:00.000Z"}},
      fap:{escaloes:{senior:{}},actualizado:"2026-12-21T12:00:00.000Z"}},
    remoteStore:{games:[],deletedGames:{},atletas:{},
      fap:{escaloes:{senior:{equipas:[]}},actualizado:"2026-12-20T00:00:00.000Z"}},
    pendingLocal:true});
  check("prioridade1 sem baseline heuristica cobre atletas e FAP",
    noBaseline.ok===false && !noBaseline.blockers.join(" ").includes("atletas:a1") &&
    noBaseline.blockers.join(" ").includes("fap"));
  // rev51 externa: baseline antiga + jogos locais pre-migracao nao bloqueiam;
  // ambito decide no payload final vs Drive (igual nao e escrita Mac).
  const adopt=P.assessRoleWrite({role:"live",baseline,
    localFragments:[{key:"jogo:g1",kind:"jogo",checksum:"pre-migracao"}],
    localStore:{deletedGames:{}},remoteStore:{deletedGames:{},minhaEquipa:""},
    adoptRemoteExternal:true,pendingLocal:false});
  const payloadOk=P.assessRoleWrite({role:"live",
    payloadFragments:[{key:"jogo:g1",kind:"jogo",checksum:"rev51"},
      {key:"gestao-meta",kind:"gestao-meta",checksum:"local"}],
    remoteFragments:[{key:"jogo:g1",kind:"jogo",checksum:"rev51"}]});
  const payloadBad=P.assessRoleWrite({role:"live",
    payloadFragments:[{key:"jogo:g1",kind:"jogo",checksum:"editado-mac"}],
    remoteFragments:[{key:"jogo:g1",kind:"jogo",checksum:"rev51"}]});
  check("rev51 ambito payload vs Drive, adopcao externa nao bloqueia",
    adopt.ok===true && payloadOk.ok===false && payloadBad.ok===true);
}

// Etapa 3 pos-jogo: YouTube, calibracao, margens e referencia MP4 local.
{
  const P=HandballPostgameSync;
  const parsed=P.parseHostedVideoUrl("https://youtu.be/abc123XYZ_-?list=PL123456789&si=ignorar");
  check("etapa3 YouTube canonicaliza video e playlist, rejeita Drive/outro",
    parsed.videoId==="abc123XYZ_-" && parsed.playlistId==="PL123456789" &&
    parsed.url==="https://www.youtube.com/watch?v=abc123XYZ_-&list=PL123456789" &&
    P.parseHostedVideoUrl("https://drive.google.com/file/d/x")===null &&
    P.parseHostedVideoUrl("https://example.com/video")===null &&
    P.hostedVideoTimestampUrl(parsed.url,805).includes("t=805"));
  const meta=P.normalizePostgameMetadata({version:1,deletedGames:{},games:{g3:{
    videoUrl:parsed.url,privacyConfirmedAt:"2026-12-21T12:00:00.000Z",
    videoOffsets:{1:750,2:4200},
    margins:{remate:{before:9,after:4},contraAtaque:{before:99,after:-2}},
    calibrationPoints:[
      {id:"c1",eventId:"e1",part:1,eventSecond:60,videoSecond:812,label:"lance 1",updatedAt:"2026-12-21T12:00:00.000Z"},
      {id:"c2",eventId:"e2",part:1,eventSecond:600,videoSecond:1350,label:"lance 2",updatedAt:"2026-12-21T12:01:00.000Z"},
      {id:"c3",eventId:"e3",part:2,eventSecond:60,videoSecond:4262,label:"lance 3",updatedAt:"2026-12-21T12:02:00.000Z"}],
    localMp4:{name:"jogo.mp4",size:123456,durationSeconds:5400,selectedAt:"2026-12-21T12:03:00.000Z",deviceRole:"postgame"},
    clips:{},deletedClips:{},updatedAt:"2026-12-21T12:03:00.000Z"}}}).games.g3;
  const cal=P.calibrationSummary(meta.calibrationPoints);
  check("etapa3 calibracao mediana por parte com erro medido",
    cal.byPart[1].offset===751 && cal.byPart[1].maxErrorSeconds===1 &&
    cal.byPart[2].offset===4202 && cal.totalPoints===3);
  const shot=P.eventVideoWindow(meta,{parte:1,t:120,resultado:"Golo",tipo:"Penetração"});
  const counter=P.eventVideoWindow(meta,{parte:2,t:1920,resultado:"Golo",tipo:"CA 1ª"});
  check("etapa3 janela antiga interpola anchors jogo margem por tipo",
    shot.mapMode==="jogo-interpolado" && shot.mapConfidence==="baixa" &&
    shot.startSeconds===863 && shot.endSeconds===876 && shot.category==="remate" &&
    counter.startSeconds===4262 && counter.endSeconds===4322 &&
    meta.margins.contraAtaque.before===60 && meta.margins.contraAtaque.after===0);
  const merged=P.mergePostgameMetadata(
    {version:1,deletedGames:{},games:{g3:meta}},
    {version:1,deletedGames:{},games:{g3:{...meta,calibrationPoints:[
      {id:"c4",eventId:"e4",part:2,eventSecond:300,videoSecond:4500,label:"lance 4",updatedAt:"2026-12-21T12:04:00.000Z"}],
      updatedAt:"2026-12-21T12:04:00.000Z"}}});
  check("etapa3 metadados fundem calibracao/MP4 sem ficheiro nem URL local",
    merged.games.g3.calibrationPoints.length===4 &&
    merged.games.g3.localMp4.name==="jogo.mp4" &&
    !JSON.stringify(merged).includes("blob:") &&
    P.normalizeLocalMp4Reference({name:"jogo.mov"})===null);
}


// Tempo real + tempo de jogo: anchors reais, antigo interpolado, cortes.
{
  const P=HandballPostgameSync;
  const meta={videoUrl:"https://www.youtube.com/watch?v=abcdefghijk",
    videoOffsets:{1:0,2:3600},videoOffsetDefined:{1:true,2:true},
    margins:P.normalizeVideoMargins(null),clips:{},
    calibrationPoints:[
      {id:"r1",eventId:"a1",part:1,eventSecond:300,realSecond:420,videoSecond:900,updatedAt:"2026-12-30T10:00:00.000Z"},
      {id:"r2",eventId:"a2",part:1,eventSecond:900,realSecond:1500,videoSecond:2100,updatedAt:"2026-12-30T10:01:00.000Z"}]};
  // 1 anchor efectivo na zona: video=900+(600-420)=1080
  const w1=P.eventVideoWindow({...meta,calibrationPoints:[meta.calibrationPoints[0]]},
    {parte:1,t:420,realElapsed:600,resultado:"Golo",tipo:"Penetração"});
  // entre anchors offset interpola 480->600: real 960 -> offset 540 -> 1500
  const w2=P.eventVideoWindow(meta,{parte:1,t:600,realElapsed:960,resultado:"Golo",tipo:"Penetração"});
  check("tempo real anchor exacto e interpolacao offset real",
    w1.mapMode==="real"&&w1.eventSecond===1080&&w1.realSecond===600&&
    w1.realStartSeconds===600-w1.before&&w1.realEndSeconds===600+w1.after&&
    w2.eventSecond===1500&&w2.mapConfidence==="alta"&&w2.anchors===2);
  const old=P.eventVideoWindow(meta,{parte:1,t:600,resultado:"Golo",tipo:"Penetração"});
  check("jogo antigo sem real interpola jogo confianca menor sem inventar",
    old.mapMode==="jogo-interpolado"&&old.mapConfidence==="baixa"&&
    old.realSecond===null&&old.realStartSeconds===null&&old.eventSecond===1500);
  const game={id:"grt",finished:true,teamName:"Casa",oppName:"Fora",
    realStartedAt:1000000,realEndedAt:1000000+5400000,
    realTimeline:[{kind:"inicio",part:1,gameSecond:0,realElapsed:0,recordedAt:"2026-12-30T10:00:00.000Z"},
      {kind:"pausa",part:1,gameSecond:300,realElapsed:420,recordedAt:"2026-12-30T10:07:00.000Z"},
      {kind:"fim-parte",part:1,gameSecond:1800,realElapsed:2700,recordedAt:"2026-12-30T10:45:00.000Z"},
      {kind:"inicio-parte2",part:2,gameSecond:1800,realElapsed:3600,recordedAt:"2026-12-30T11:00:00.000Z"}],
    rosters:{MinhaEquipa:[[2,"Casa 2","c2"]],Adversário:[[3,"Fora 3","f3"]]},
    events:[{id:"g1",t:420,parte:1,equipa:"MinhaEquipa",numero:2,jogadora:"Casa 2",
      resultado:"Golo",tipo:"Penetração",situacao:"Igualdade",
      recordedAt:"2026-12-30T10:10:00.000Z",realElapsed:600}]};
  const clip=HandballAutomaticClips.generateAutomaticClips(game,meta)
    .clips.find(c=>c.eventId==="g1"&&c.kind==="evento");
  check("corte inicio fim duracao reais jogo video mapeamento",
    clip.eventGameSecond===420&&clip.eventRealSecond===600&&
    clip.realStartSeconds===600-clip.marginBefore&&
    clip.realEndSeconds===600+clip.marginAfter&&
    clip.realDurationSeconds===clip.marginBefore+clip.marginAfter&&
    clip.videoEventSecond===1100&&clip.mapMode==="real"&&
    clip.confidenceReasons.some(r=>r.includes("tempo real calibrado")));
  const plan=HandballClipExport.buildExportPlan(game,
    {...meta,clips:{[clip.id]:{...clip,status:"confirmado"}}},{scope:"confirmados"});
  const man=HandballClipExport.timestampsManifest(game,meta,plan);
  const csv=HandballClipExport.timestampsCsv(man);
  check("exports cortes ambos tempos",
    man.clips[0].eventRealSecond===600&&man.clips[0].realStartSeconds===clip.realStartSeconds&&
    man.clips[0].mapMode==="real"&&csv.includes("real_inicio_s")&&
    csv.includes(String(clip.realStartSeconds)));
  const v=HandballContracts.validateGame(game);
  const mig=HandballContracts.migrateGame(JSON.parse(JSON.stringify(
    {...game,events:[{...game.events[0],realElapsed:-5,recordedAt:"lixo"}]})));
  const migOld=HandballContracts.migrateGame({id:"old",events:[{id:"x",t:10,parte:1}]});
  check("contratos tempo real valido migracao nao inventa antigo",
    !v.errors.some(e=>e.includes("real"))&&
    mig.events[0].realElapsed===null&&mig.events[0].recordedAt===null&&
    migOld.realStartedAt===undefined&&migOld.events[0].realElapsed===undefined);
}


// Paragens acumuladas + intervalo: real - jogo.
{
  const t0=1700000000000,g={part:1,clockElapsed:0,clockStart:t0,events:[]};
  markReal(g,"inicio",t0);
  g.clockElapsed=600;g.clockStart=null;markReal(g,"pausa",t0+600000);
  markReal(g,"retoma",t0+900000);g.clockStart=t0+900000;
  g.clockElapsed=1800;g.clockStart=null;markReal(g,"fim-parte",t0+2100000);
  g.part=2;g.clockElapsed=0;markReal(g,"inicio-parte2",t0+3000000);
  g.clockStart=t0+3000000;g.clockElapsed=1800;g.clockStart=null;
  markReal(g,"fim-jogo",t0+5100000);
  check("paragens acumuladas intervalo real menos jogo",
    g.realTimeline.map(x=>x.kind).join()==="inicio,pausa,retoma,fim-parte,inicio-parte2,fim-jogo" &&
    g.realTimeline[3].gameSecond===1800&&g.realTimeline[3].realElapsed===2100&&
    g.realTimeline[4].realElapsed===3000&&realElapsedSec(g,t0+9999000)===5100&&
    realElapsedSec(g)-3600===1500&&realStamp(g,t0+5100000).realElapsed===5100&&
    realElapsedSec({})===null&&realStamp({}).realElapsed===null);
}

// Prioridade 3 auditoria: fusao por campo com tombstones/versoes.
{
  const P=HandballPostgameSync;
  const T=n=>"2026-12-21T1"+n+":00:00.000Z";
  const base=P.applyPostgamePatch(null,{
    videoUrl:"https://youtu.be/abc123?list=PL123456789",
    privacyConfirmedAt:T(0),
    privacyConfirmedFor:P.privacyConfirmationKey("abc123","PL123456789"),
    videoOffsets:{1:750,2:4200},
    margins:P.normalizeVideoMargins({remate:{before:9,after:4}}),
    localMp4:{name:"jogo.mp4",size:10,durationSeconds:5400,selectedAt:T(0),deviceRole:"postgame"},
    calibrationPoints:[{id:"c1",part:1,eventSecond:60,videoSecond:810,updatedAt:T(0)}]
  },T(0));
  const wrap=meta=>({version:1,deletedGames:{},games:{g3:meta}});
  // Apagar link/MP4/ponto no Mac propaga e nao ressuscita da copia antiga.
  const deleted=P.applyPostgamePatch(base,{videoUrl:"",privacyConfirmedAt:null,
    privacyConfirmedFor:"",localMp4:null,calibrationPoints:[]},T(2));
  const afterDelete=P.mergePostgameMetadata(wrap(deleted),wrap(base)).games.g3;
  const afterDeleteReverse=P.mergePostgameMetadata(wrap(base),wrap(deleted)).games.g3;
  check("prioridade3 apagar link MP4 calibracao propaga sem ressuscitar",
    afterDelete.videoUrl==="" && afterDelete.localMp4===null &&
    afterDelete.calibrationPoints.length===0 &&
    afterDeleteReverse.videoUrl==="" && afterDeleteReverse.localMp4===null &&
    afterDeleteReverse.calibrationPoints.length===0 &&
    afterDelete.fieldVersions.video.deleted===true &&
    !!afterDelete.deletedCalibrationPoints.c1);
  // Offset zero versionado vence offset antigo; campos diferentes coexistem.
  const macOffsets=P.applyPostgamePatch(base,{videoOffsets:{1:0,2:4200}},T(2));
  const otherOffset2=P.applyPostgamePatch(base,{videoOffsets:{1:750,2:4300}},T(3));
  const mergedOffsets=P.mergePostgameMetadata(wrap(macOffsets),wrap(otherOffset2)).games.g3;
  check("prioridade3 offset zero versionado e offsets por parte concorrentes",
    mergedOffsets.videoOffsets[1]===0 && mergedOffsets.videoOffsets[2]===4300);
  // Seleccao nova no iPad (updatedAt do jogo mais recente) nao pisa
  // margens do Mac; margens por categoria concorrentes coexistem.
  const macMargins=P.applyPostgamePatch(base,{
    margins:P.normalizeVideoMargins({remate:{before:15,after:4}})},T(2));
  const ipadSelection=P.applyPostgamePatch(base,{
    selections:[{id:"minha-seleccao",name:"Minha selecção",clipIds:["x1"],
      createdAt:T(4),updatedAt:T(4),updatedByRole:"live"}]},T(4));
  const mergedSel=P.mergePostgameMetadata(wrap(ipadSelection),wrap(macMargins)).games.g3;
  const otherMargin=P.applyPostgamePatch(base,{
    margins:P.normalizeVideoMargins({remate:{before:9,after:4},perda:{before:20,after:6}})},T(3));
  const mergedMargins=P.mergePostgameMetadata(wrap(macMargins),wrap(otherMargin)).games.g3;
  check("prioridade3 iPad seleccao nao pisa margens Mac e margens fundem por categoria",
    mergedSel.margins.remate.before===15 && mergedSel.selections.length===1 &&
    mergedMargins.margins.remate.before===15 && mergedMargins.margins.perda.before===20);
  // Privacidade ligada a video+playlist: trocar playlist invalida.
  const swappedPlaylist=P.normalizePostgameMetadata(wrap({...base,
    videoUrl:"https://www.youtube.com/watch?v=abc123&list=PL999999999"})).games.g3;
  check("prioridade3 privacidade nao sobrevive a troca de playlist",
    base.privacyConfirmedAt===T(0) && swappedPlaylist.privacyConfirmedAt===null &&
    swappedPlaylist.playlistId==="PL999999999");
  // Validacao de offsets.
  check("prioridade3 validacao offsets segunda parte depois da primeira",
    P.validateVideoOffsets(750,4200).ok===true &&
    P.validateVideoOffsets(0,0).ok===true &&
    P.validateVideoOffsets(4200,750).ok===false &&
    P.validateVideoOffsets(750,0).ok===false &&
    P.validateVideoOffsets(-1,10).ok===false);
  // Guardar sem mudar configuracao nao carimba versoes novas.
  const untouched=P.applyPostgamePatch(base,{clips:{}},T(5));
  check("prioridade3 patch sem configuracao nao carimba campos",
    JSON.stringify(untouched.fieldVersions)===JSON.stringify(base.fieldVersions));
}

// Etapa 4 pos-jogo: cortes automaticos propostos a partir dos eventos.
{
  const A=HandballAutomaticClips;
  const roster=prefix=>Array.from({length:7},(_,i)=>[i+1,"Jogadora "+prefix+(i+1),prefix.toLowerCase()+i]);
  const game={id:"g4",finished:true,teamName:"Equipa A",oppName:"Equipa B",
    rosters:{MinhaEquipa:roster("A"),"Adversário":roster("B")},
    lineupStints:[
      {equipa:"MinhaEquipa",jogadoras:roster("A").map(x=>x[2]),inicio:0,fim:3600},
      {equipa:"Adversário",jogadoras:roster("B").map(x=>x[2]),inicio:0,fim:3600}],
    events:[
      {id:"e1",t:60,parte:1,equipa:"MinhaEquipa",numero:2,jogadora:"Jogadora A2",cipa:"a1",resultado:"Falta Sofrida",situacao:"Igualdade",sistemaDefensivo:"6-0"},
      {id:"e2",t:80,parte:1,equipa:"MinhaEquipa",numero:3,jogadora:"Jogadora A3",cipa:"a2",resultado:"Golo",tipo:"Penetração",zona:"Centro",situacao:"Igualdade",sistemaDefensivo:"6-0"},
      {id:"e3",t:120,parte:1,equipa:"Adversário",numero:4,jogadora:"Jogadora B4",cipa:"b3",resultado:"Roubo Sofrido",contraparteNumero:5,contraparteJogadora:"Jogadora A5",contraparteCipa:"a4",situacao:"Igualdade",sistemaDefensivo:"5-1"},
      {id:"e4",t:150,parte:1,equipa:"MinhaEquipa",numero:2,jogadora:"Jogadora A2",resultado:"7m",situacao:"Igualdade",sistemaDefensivo:"6-0"},
      {id:"e5",t:155,parte:1,equipa:"Adversário",numero:6,jogadora:"Jogadora B6",resultado:"Exclusão 2'",situacao:"Igualdade"},
      {id:"e6",t:170,parte:1,equipa:"MinhaEquipa",numero:7,jogadora:"Jogadora A7",resultado:"Golo",tipo:"7m",situacao:"Superioridade",sistemaDefensivo:"6-0"},
      {id:"e7",t:1900,parte:2,equipa:"Adversário",numero:8,jogadora:"Jogadora B8",resultado:"Defesa",tipo:"CA 1ª",situacao:"Inferioridade",sistemaDefensivo:"6-0",gr:"Jogadora A1"},
      {id:"e8",t:1950,parte:2,equipa:"MinhaEquipa",numero:4,jogadora:"Jogadora A4",resultado:"Perda Bola",situacao:"Superioridade",sistemaDefensivo:"5-1"},
      {id:"e9",t:2000,parte:2,equipa:"Adversário",numero:3,jogadora:"Jogadora B3",resultado:"Bloco Sofrido",contraparteNumero:6,contraparteJogadora:"Jogadora A6",situacao:"Igualdade",sistemaDefensivo:"6-0"},
      {id:"e10",parte:2,equipa:"MinhaEquipa",resultado:"Golo",tipo:"Ponta",zona:"Esq"},
      {id:"e11",t:2100,parte:2,equipa:"MinhaEquipa",resultado:"Golo anulado",tipo:"Ponta",zona:"Dir"}
    ]};
  const meta={videoUrl:"https://youtu.be/abc123?list=PL123456789",
    videoOffsets:{1:750,2:4200},margins:{remate:{before:9,after:4}},
    calibrationPoints:[{id:"c1",part:1,eventSecond:60,videoSecond:810}]};
  const out=A.generateAutomaticClips(game,meta,{generatedAt:"2026-12-21T12:00:00.000Z"});
  const byId=Object.fromEntries(out.clips.map(c=>[c.id,c]));
  check("etapa4 gera posses ataques defesas e categorias pedidas",
    out.summary.possessions===6 && out.summary.byCategory.posses===6 &&
    out.summary.byCategory.ataques===6 && out.summary.byCategory.defesas>=8 &&
    out.summary.byCategory.golos===2 && out.summary.byCategory.perdas===1 &&
    out.summary.byCategory.roubos===1 && out.summary.byCategory.blocos===1 &&
    out.summary.byCategory.seteMetros===1 && out.summary.byCategory.exclusoes===1 &&
    out.summary.byCategory.contraAtaques===1 && out.summary.byCategory.situacoes>=3);
  check("etapa4 corte identificado equipa atleta zona situacao sistema xG sete",
    byId["auto-evento-e2"].teamName==="Equipa A" &&
    byId["auto-evento-e2"].athlete.nome==="Jogadora A3" &&
    byId["auto-evento-e2"].zone==="Penetração Centro" &&
    byId["auto-evento-e2"].situation==="Igualdade" &&
    byId["auto-evento-e2"].system==="6-0" &&
    byId["auto-evento-e2"].xg===0.544 && byId["auto-evento-e2"].xgShots===1 &&
    byId["auto-evento-e2"].seven.length===7 &&
    byId["auto-evento-e2"].sevenDefesa.length===7 &&
    byId["auto-evento-e2"].status==="proposto");
  check("etapa4 janela usa offset calibracao manual e margens etapa3",
    byId["auto-evento-e2"].startSeconds===821 && byId["auto-evento-e2"].endSeconds===834 &&
    byId["auto-evento-e7"].startSeconds===4288 && byId["auto-evento-e7"].endSeconds===4305);
  check("etapa4 sequencia 7m ganho exclusao remate num so corte",
    byId["auto-7m-e4"].eventIds.join(",")==="e4,e5,e6" &&
    byId["auto-7m-e4"].categories.includes("exclusoes") &&
    !byId["auto-evento-e5"] && !byId["auto-evento-e6"]);
  check("etapa4 par roubo/bloco um corte com fez e sofreu",
    byId["auto-evento-e3"].athlete.nome==="Jogadora A5" &&
    byId["auto-evento-e3"].counterpart.nome==="Jogadora B4" &&
    byId["auto-evento-e9"].outcome==="Bloco feito" &&
    out.clips.filter(c=>c.eventId==="e3").length===2); // posse + evento, sem duplicar par
  check("etapa4 sem tempo e anulado fora sem inventar",
    out.summary.skippedNoTime===1 && out.summary.skippedAnnulled===1 &&
    !out.clips.some(c=>c.eventIds.includes("e10")||c.eventIds.includes("e11")));
  const firstMerge=A.mergeGeneratedClips({}, {}, out.clips);
  const secondMerge=A.mergeGeneratedClips(firstMerge.clips, {}, out.clips);
  check("etapa4 regenerar idempotente sem duplicar nem mudar timestamps",
    firstMerge.summary.added===out.clips.length &&
    secondMerge.summary.unchanged===out.clips.length &&
    JSON.stringify(secondMerge.clips)===JSON.stringify(firstMerge.clips));
  const reviewed={...firstMerge.clips,
    "auto-evento-e2":{...firstMerge.clips["auto-evento-e2"],status:"confirmado",label:"revisto"}};
  const reviewedMerge=A.mergeGeneratedClips(reviewed,
    {"auto-evento-e3":"2026-12-21T13:00:00.000Z"},out.clips);
  check("etapa4 regenerar nao pisa revisto nem ressuscita apagado",
    reviewedMerge.clips["auto-evento-e2"].label==="revisto" &&
    !reviewedMerge.clips["auto-evento-e3"] &&
    reviewedMerge.summary.preservedReviewed===1 &&
    reviewedMerge.summary.skippedDeleted===1);
  const normalized=HandballPostgameSync.normalizePostgameMetadata({version:1,deletedGames:{},
    games:{g4:{...meta,clips:firstMerge.clips,deletedClips:{},updatedAt:"2026-12-21T12:00:00.000Z"}}});
  check("etapa4 metadados ricos sobrevivem normalizacao posjogo",
    normalized.games.g4.clips["auto-7m-e4"].categories.includes("seteMetros") &&
    normalized.games.g4.clips["auto-7m-e4"].seven.length===7 &&
    normalized.games.g4.clips["auto-evento-e3"].counterpart.nome==="Jogadora B4");


// Etapa 5 pos-jogo: revisao manual depois do automatico.
  const R=HandballClipReview;
  const base=A.mergeGeneratedClips({}, {}, out.clips).clips;
  const ids=Object.keys(base);
  const batch=R.confirmClips(base,ids.slice(0,3),{now:"2026-12-21T14:00:00.000Z"});
  const batchAgain=R.confirmClips(batch.clips,ids.slice(0,3),{now:"2026-12-21T14:01:00.000Z"});
  check("etapa5 confirmar em lote so propostos e idempotente",
    batch.changed===3 && batchAgain.changed===0 &&
    ids.slice(0,3).every(id=>batch.clips[id].status==="confirmado"&&
      batch.clips[id].reviewedByRole==="principal") &&
    R.reviewSummary(batch.clips).confirmed===3);
  const target=base["auto-evento-e2"];
  const corrected=R.correctClip(target,{
    startSeconds:target.startSeconds-3,endSeconds:target.endSeconds+2,
    athlete:{numero:9,nome:"Jogadora A9",cipa:"a8"},type:"Ponta",
    categories:["golos","contraAtaques"]},{now:"2026-12-21T14:05:00.000Z"});
  check("etapa5 corrigir inicio fim atleta tipo categorias confirma e guarda original",
    corrected.ok && corrected.clip.status==="confirmado" &&
    corrected.clip.manualCorrection && corrected.clip.athlete.nome==="Jogadora A9" &&
    corrected.clip.type==="Ponta" && corrected.clip.categories.includes("contraAtaques") &&
    corrected.clip.originalStartSeconds===target.startSeconds &&
    corrected.clip.originalAthlete.nome==="Jogadora A3" &&
    ["inicio","fim","atleta","tipo","categorias"].every(f=>corrected.clip.correctedFields.includes(f)) &&
    corrected.clip.marginBefore===target.marginBefore+3 &&
    corrected.clip.marginAfter===target.marginAfter+2);
  check("etapa5 correccao invalida fim antes inicio e sem categorias",
    !R.correctClip(target,{startSeconds:100,endSeconds:100}).ok &&
    !R.correctClip(target,{categories:[]}).ok);
  const rejected=R.rejectClips(batch.clips,[ids[3]],{now:"2026-12-21T14:06:00.000Z"});
  const returned=R.returnClipsToProposed(
    {...rejected.clips,[corrected.clip.id]:corrected.clip},
    [corrected.clip.id],{now:"2026-12-21T14:07:00.000Z"});
  check("etapa5 rejeitar e voltar a por rever mantem correccao manual",
    rejected.clips[ids[3]].status==="rejeitado" &&
    returned.clips[corrected.clip.id].status==="proposto" &&
    returned.clips[corrected.clip.id].manualCorrection);
  const regen=A.mergeGeneratedClips(returned.clips,{},out.clips);
  check("etapa5 regenerar nao pisa confirmado rejeitado nem corrigido a mao",
    regen.clips[ids[0]].status==="confirmado" &&
    regen.clips[ids[3]].status==="rejeitado" &&
    regen.clips[corrected.clip.id].startSeconds===corrected.clip.startSeconds &&
    regen.clips[corrected.clip.id].athlete.nome==="Jogadora A9" &&
    regen.summary.preservedReviewed>=4);
  const metaReviewed={version:1,deletedGames:{},games:{g4:{
    ...meta,clips:{...batch.clips,[corrected.clip.id]:corrected.clip},
    deletedClips:{},updatedAt:"2026-12-21T14:05:00.000Z"}}};
  const patterns=R.learnMarginPatterns(metaReviewed,{now:"2026-12-21T14:10:00.000Z"});
  const applied=R.applyMarginPatterns({remate:{before:9,after:4}},patterns);
  const appliedAgain=R.applyMarginPatterns(applied.margins,patterns);
  check("etapa5 padroes margem aprendidos mediana e aplicar idempotente",
    patterns.byCategory.remate.samples===1 &&
    patterns.byCategory.remate.before===target.marginBefore+3 &&
    patterns.byCategory.remate.after===target.marginAfter+2 &&
    patterns.byCategory.remate.beforeDelta===3 &&
    patterns.byCategory.remate.afterDelta===2 &&
    applied.margins.remate.before===9 && applied.skipped.includes("remate") &&
    appliedAgain.applied.length===0);
  const normalizedReviewed=HandballPostgameSync.normalizePostgameMetadata(
    {...metaReviewed,marginPatterns:patterns});
  const mergedReviewed=HandballPostgameSync.mergePostgameMetadata(
    {version:1,deletedGames:{},games:{g4:{...meta,clips:base,deletedClips:{},
      updatedAt:"2026-12-21T12:00:00.000Z"}}},normalizedReviewed);
  check("etapa5 estados correccao e padroes sobrevivem normalizacao e fusao posjogo",
    normalizedReviewed.games.g4.clips[corrected.clip.id].manualCorrection &&
    normalizedReviewed.marginPatterns.byCategory.remate.samples===1 &&
    mergedReviewed.games.g4.clips[corrected.clip.id].status==="confirmado" &&
    mergedReviewed.marginPatterns.byCategory.remate.before===target.marginBefore+3 &&
    HandballPostgameSync.postgameSummary(normalizedReviewed).confirmedClips>=3);


// Prioridade 5 auditoria: revistos obsoletos/orfaos, IDs estaveis,
// padroes por lado/categoria e confianca com calibracao.
{
  // IDs sem id de evento: inserir outro evento antes nao muda identidades.
  const noIdGame={...game,events:game.events.map(({id,...e})=>e)};
  const noIdOut=A.generateAutomaticClips(noIdGame,meta,
    {generatedAt:"2026-12-21T12:00:00.000Z"});
  const insertedGame={...noIdGame,events:[
    {t:10,parte:1,equipa:"Adversário",numero:9,jogadora:"Jogadora B9",
     resultado:"Perda Bola",situacao:"Igualdade",sistemaDefensivo:"6-0"},
    ...noIdGame.events]};
  const insertedOut=A.generateAutomaticClips(insertedGame,meta,
    {generatedAt:"2026-12-21T12:00:00.000Z"});
  const goalClip=noIdOut.clips.find(c=>c.kind==="evento"&&c.result==="Golo"&&c.part===1);
  check("prioridade5 IDs estaveis sem id e sem indice ao inserir evento",
    !!goalClip && insertedOut.clips.some(c=>c.id===goalClip.id&&
      c.sourceKey===goalClip.sourceKey) &&
    !goalClip.id.includes("-0") &&
    noIdOut.clips.filter(c=>c.kind==="posse").every(c=>
      insertedOut.clips.some(x=>x.id===c.id||x.sourceKey===c.sourceKey)));
  // Confianca com calibracao: sem pontos cap media, 2 pontos erro pequeno
  // e offset aplicado permite alta, erro grande baixa.
  const noCal=A.generateAutomaticClips(game,{...meta,calibrationPoints:[]},
    {generatedAt:"2026-12-21T12:00:00.000Z"});
  const goodCal=A.generateAutomaticClips(game,{...meta,calibrationPoints:[
    {id:"c1",part:1,eventSecond:60,videoSecond:810},
    {id:"c2",part:1,eventSecond:80,videoSecond:832}]},
    {generatedAt:"2026-12-21T12:00:00.000Z"});
  const badCal=A.generateAutomaticClips(game,{...meta,calibrationPoints:[
    {id:"c1",part:1,eventSecond:60,videoSecond:810},
    {id:"c2",part:1,eventSecond:80,videoSecond:845}]},
    {generatedAt:"2026-12-21T12:00:00.000Z"});
  const clipOf=(list,id)=>list.clips.find(c=>c.id===id);
  check("prioridade5 confianca inclui calibracao com motivos",
    clipOf(noCal,"auto-evento-e2").confidence==="media" &&
    clipOf(noCal,"auto-evento-e2").confidenceReasons
      .some(r=>r.includes("sem calibração")) &&
    clipOf(goodCal,"auto-evento-e2").confidence==="media" &&
    clipOf(goodCal,"auto-evento-e2").calibration.points===2 &&
    clipOf(badCal,"auto-evento-e2").confidence==="baixa" &&
    clipOf(badCal,"auto-evento-e2").confidenceReasons
      .some(r=>r.includes("erro máx.")));
  // Revisto obsoleto por offset e orfao por evento apagado, visiveis.
  const reviewedClips={...base,
    "auto-evento-e2":{...base["auto-evento-e2"],status:"confirmado",
      reviewedAt:"2026-12-21T14:00:00.000Z",reviewedByRole:"postgame"}};
  const offsetMeta={...meta,videoOffsets:{1:780,2:4200}};
  const offsetPreview=A.generateAutomaticClips(game,offsetMeta,
    {generatedAt:"2026-12-21T15:00:00.000Z"});
  const staleHealth=A.clipHealth(game,offsetMeta,reviewedClips,offsetPreview.clips);
  const deletedGame={...game,events:game.events.filter(e=>e.id!=="e2")};
  const deletedPreview=A.generateAutomaticClips(deletedGame,meta,
    {generatedAt:"2026-12-21T15:00:00.000Z"});
  const orphanHealth=A.clipHealth(deletedGame,meta,reviewedClips,deletedPreview.clips);
  check("prioridade5 revisto obsoleto offset e orfao evento apagado com motivos",
    staleHealth.byId["auto-evento-e2"].state==="obsoleto" &&
    staleHealth.summary.reviewedStale>=1 &&
    staleHealth.byId["auto-evento-e2"].reasons
      .some(r=>r.includes("offset")||r.includes("janela")) &&
    orphanHealth.byId["auto-evento-e2"].state==="orfao" &&
    orphanHealth.summary.reviewedOrphan>=1 &&
    orphanHealth.byId["auto-evento-e2"].reasons
      .some(r=>r.includes("apagado")));
  // Legado revisto com id antigo nao duplica ao regenerar com id novo.
  const legacyReviewed={"auto-evento-legado-3":{...base["auto-evento-e2"],
    id:"auto-evento-legado-3",sourceKey:"",status:"confirmado",
    reviewedAt:"2026-12-21T14:00:00.000Z",label:"revisto legado"}};
  const legacyMerge=A.mergeGeneratedClips(legacyReviewed,{},out.clips);
  check("prioridade5 regenerar casa revisto legado por eventos sem duplicar",
    legacyMerge.clips["auto-evento-legado-3"].label==="revisto legado" &&
    !legacyMerge.clips["auto-evento-e2"] &&
    legacyMerge.summary.preservedReviewed>=1);
  // Padroes: so lado corrigido, categoria desse lado.
  const possession=Object.values(base).find(c=>c.kind==="posse"&&
    c.marginBeforeCategory==="defesa"&&c.marginAfterCategory==="remate");
  const startOnly=R.correctClip(possession,
    {startSeconds:possession.startSeconds-4},
    {now:"2026-12-21T16:00:00.000Z"});
  const startPatterns=R.learnMarginPatterns({version:1,deletedGames:{},
    games:{g4:{...meta,clips:{[possession.id]:startOnly.clip}}}},
    {now:"2026-12-21T16:01:00.000Z"});
  const endOnly=R.correctClip(possession,
    {endSeconds:possession.endSeconds+3},
    {now:"2026-12-21T16:02:00.000Z"});
  const endPatterns=R.learnMarginPatterns({version:1,deletedGames:{},
    games:{g4:{...meta,clips:{[possession.id]:endOnly.clip}}}},
    {now:"2026-12-21T16:03:00.000Z"});
  const appliedStart=R.applyMarginPatterns(
    {defesa:{before:8,after:6},remate:{before:9,after:4}},startPatterns);
  check("prioridade5 padrao so lado corrigido na categoria do lado",
    !!possession && startOnly.ok && endOnly.ok &&
    startPatterns.byCategory.defesa.beforeSamples===1 &&
    startPatterns.byCategory.defesa.afterSamples===0 &&
    startPatterns.byCategory.defesa.after===null &&
    !startPatterns.byCategory.remate &&
    endPatterns.byCategory.remate.afterSamples===1 &&
    endPatterns.byCategory.remate.beforeSamples===0 &&
    !endPatterns.byCategory.defesa &&
    appliedStart.margins.defesa.before===8 && appliedStart.skipped.includes("defesa") &&
    appliedStart.margins.defesa.after===6 &&
    appliedStart.margins.remate.before===9);
  // Sem mudanca: correctClip nao reescreve e reaprender preserva updatedAt.
  const noChange=R.correctClip(startOnly.clip,
    {startSeconds:startOnly.clip.startSeconds,
     endSeconds:startOnly.clip.endSeconds},
    {now:"2026-12-21T17:00:00.000Z"});
  const relearned=R.learnMarginPatterns({version:1,deletedGames:{},
    marginPatterns:startPatterns,
    games:{g4:{...meta,clips:{[possession.id]:startOnly.clip}}}},
    {now:"2026-12-21T17:01:00.000Z"});
  check("prioridade5 sem mudanca nao actualiza revisao nem padroes",
    noChange.ok && noChange.unchanged===true &&
    noChange.clip.reviewedAt===startOnly.clip.reviewedAt &&
    noChange.clip.updatedAt===startOnly.clip.updatedAt &&
    relearned.updatedAt===startPatterns.updatedAt &&
    relearned.byCategory.defesa.updatedAt===
      startPatterns.byCategory.defesa.updatedAt);
  // Snapshot/sourceKey sobrevivem normalizacao posjogo.
  const normalizedP5=HandballPostgameSync.normalizePostgameMetadata(
    {version:1,deletedGames:{},games:{g4:{...meta,clips:base}}});
  const normClip=normalizedP5.games.g4.clips["auto-evento-e2"];
  check("prioridade5 sourceKey snapshot calibracao sobrevivem normalizacao",
    normClip.sourceKey==="evento:e2" &&
    normClip.sourceSnapshot.startSeconds===base["auto-evento-e2"].startSeconds &&
    normClip.marginBeforeCategory==="remate" &&
    normClip.calibration.points===1 &&
    normClip.confidenceReasons.length>0);
}

// Etapa 6 pos-jogo: exportacao de cortes no Mac, timestamps sincronizaveis.
  const X=HandballClipExport;
  const exportGame={...game,date:"2026-12-19",teamName:"Equipa Á",oppName:"Equipa B"};
  const exportClips={...batch.clips,[corrected.clip.id]:corrected.clip,
    [ids[3]]:{...base[ids[3]],status:"rejeitado"}};
  const exportMeta={videoUrl:"https://www.youtube.com/watch?v=abc123&list=PL123456789",
    videoId:"abc123",playlistId:"PL123456789",videoOffsets:{1:750,2:4200},
    localMp4:{name:"jogo.mp4",size:5400*1048576,durationSeconds:5400},
    clips:exportClips,deletedClips:{}};
  const planConfirmed=X.buildExportPlan(exportGame,exportMeta,{scope:"confirmados"});
  const planActive=X.buildExportPlan(exportGame,exportMeta,{scope:"ativos"});
  const planGoals=X.buildExportPlan(exportGame,exportMeta,{scope:"ativos",category:"golos"});
  check("etapa6 plano ambito confirmados activos categoria e rejeitado nunca",
    planConfirmed.items.length===HandballClipConsultation.uniqueConsultationClips(
      Object.values(exportClips).filter(c=>c.status==="confirmado")).length &&
    planActive.items.length===HandballClipConsultation.uniqueConsultationClips(
      Object.values(exportClips).filter(c=>c.status!=="rejeitado")).length &&
    planGoals.items.length>=1 &&
    planGoals.items.every(i=>i.clip.categories.includes("golos")) &&
    !planActive.items.some(i=>i.clip.id===ids[3]) &&
    planConfirmed.totalDurationSeconds>0 &&
    !("estimatedBytes" in planConfirmed) && !("trainingFileName" in planConfirmed));
  check("etapa6 timestamps nomes sem acentos sem ficheiros MP4",
    planActive.items.every(i=>!("fileName" in i)) &&
    planConfirmed.timestampsJsonName==="timestamps_2026-12-19_equipa-a-vs-equipa-b.json" &&
    planConfirmed.timestampsCsvName==="timestamps_2026-12-19_equipa-a-vs-equipa-b.csv" &&
    X.exportSlug("Inês Páscoa Çã") ==="ines-pascoa-ca");
  const invalidMeta={...exportMeta,clips:{...exportClips,
    invalido:{id:"invalido",kind:"evento",status:"confirmado",categories:["golos"],
      startSeconds:900,endSeconds:900,eventId:"e-invalido",eventIds:["e-invalido"]}}};
  const invalidPlan=X.buildExportPlan(exportGame,invalidMeta,{scope:"ativos"});
  check("etapa6 janela invalida fica fora com aviso sem inventar tempo",
    invalidPlan.warnings.some(w=>w.includes("janela inválida")) &&
    !invalidPlan.items.some(i=>i.clip.id==="invalido"));
  const manifest=X.timestampsManifest(exportGame,exportMeta,planConfirmed,
    {exportedAt:"2026-12-21T15:00:00.000Z"});
  const csv=X.timestampsCsv(manifest);
  check("etapa6 manifesto timestamps YouTube atleta sem acentos sem CIPA",
    manifest.schema==="handball_muse_cortes" &&
    manifest.totalClips===planConfirmed.items.length &&
    manifest.clips.every(c=>c.youtubeUrl.includes("youtube.com/watch")&&
      c.youtubeUrl.includes("t="+c.startSeconds)) &&
    !JSON.stringify(manifest).includes('"cipa"') &&
    !JSON.stringify(manifest).includes("blob:") &&
    csv.startsWith("ordem,corte_id") &&
    csv.trim().split("\n").length===planConfirmed.items.length+1);
  const record={id:"exp-teste",mode:"individual",status:"parcial",
    exportedAt:"2026-12-21T15:05:00.000Z",exportedClips:2,totalClips:3,
    failedClips:["c3"],files:["ok.mp4"],timestampsFile:planConfirmed.timestampsJsonName};
  const normalizedExport=HandballPostgameSync.normalizePostgameMetadata(
    {version:1,deletedGames:{},games:{g4:{...exportMeta,exports:[record,
      {...record,files:["/Users/andre/jogo.mp4","blob:xyz","ok.mp4"]}]}}});
  const mergedExport=HandballPostgameSync.mergePostgameMetadata(
    {version:1,deletedGames:{},games:{g4:{...exportMeta,exports:[]}}},
    normalizedExport);
  check("arquivo registo exportacao antigo sincroniza sem caminho blob nem video",
    normalizedExport.games.g4.exports.length===1 &&
    mergedExport.games.g4.exports[0].id==="exp-teste" &&
    mergedExport.games.g4.exports[0].timestampsFile===planConfirmed.timestampsJsonName &&
    !JSON.stringify(mergedExport).includes("/Users/") &&
    !JSON.stringify(mergedExport).includes("blob:") &&
    HandballPostgameSync.postgameSummary(mergedExport).exports===1);

// Etapa 7 pos-jogo: consulta iPad YouTube, filtros e seleccoes.
  const C=HandballClipConsultation;
  const consultOptions=C.consultationFilterOptions(base,
    HandballPostgameSync.AUTOMATIC_CLIP_CATEGORIES);
  const athleteOption=consultOptions.athletes.find(o=>o.label.includes("Jogadora A3"));
  const sevenOption=consultOptions.sevens.find(o=>o.label.includes("Equipa A")&&o.label.includes("7/7 exacto"));
  check("etapa7 opcoes filtros atleta zona situacao sistema sete com contagens sem CIPA",
    consultOptions.categories.find(c=>c.key==="golos").count>=2 &&
    !!athleteOption && consultOptions.zones.some(z=>z.key==="Penetração Centro") &&
    consultOptions.situations.some(z=>z.key==="Igualdade") &&
    consultOptions.systems.some(z=>z.key==="6-0") && !!sevenOption &&
    !JSON.stringify(consultOptions).includes('"a2"') &&
    !athleteOption.key.includes("a2"));
  const filteredConsult=C.filterConsultationClips(base,{
    status:"ativos",category:"golos",athlete:athleteOption.key,
    zone:"Penetração Centro",situation:"Igualdade",system:"6-0",
    seven:sevenOption.key,team:"MinhaEquipa",search:"jogadora a3"},[]);
  const consultSummary=C.consultationSummary(filteredConsult);
  check("etapa7 filtros combinados lista atleta zona situacao sistema sete equipa pesquisa",
    filteredConsult.length===1 && filteredConsult[0].id==="auto-evento-e2" &&
    consultSummary.durationSeconds===filteredConsult[0].endSeconds-filteredConsult[0].startSeconds &&
    consultSummary.xg===0.544 && consultSummary.xgShots===1);
  const toggled=C.toggleConsultationSelection(["auto-evento-e2"],"auto-7m-e4");
  const untoggled=C.toggleConsultationSelection(toggled,"auto-evento-e2");
  const selectionResolved=C.selectionConsultationClips(exportClips,
    {clipIds:["auto-7m-e4","apagado",ids[3],"auto-evento-e2"]});
  check("etapa7 Minha seleccao alterna ordem guardada apagado rejeitado fora",
    toggled.join(",")==="auto-evento-e2,auto-7m-e4" &&
    untoggled.join(",")==="auto-7m-e4" &&
    selectionResolved.clips.map(c=>c.id).join(",")==="auto-7m-e4,auto-evento-e2" &&
    selectionResolved.missingIds[0]==="apagado" &&
    selectionResolved.rejectedIds[0]===ids[3]);
  const embed=C.hostedVideoEmbedUrl("abc123",821,{autoplay:true,origin:"https://andrebitz.github.io"});
  const seqQueue=selectionResolved.clips;
  check("etapa7 embed YouTube nocookie timestamp e sequencia avanca no fim",
    embed.includes("youtube-nocookie.com/embed/abc123") &&
    embed.includes("enablejsapi=1") && embed.includes("start=821") &&
    embed.includes("autoplay=1") &&
    C.hostedVideoEmbedUrl("javascript:alert(1)",0)==="" &&
    C.consultationSequenceAdvance(seqQueue,0,seqQueue[0].endSeconds-1).action==="wait" &&
    C.consultationSequenceAdvance(seqQueue,0,seqQueue[0].endSeconds).action==="next" &&
    C.consultationSequenceAdvance(seqQueue,1,seqQueue[1].endSeconds).action==="done" &&
    C.consultationSequenceAdvance(seqQueue,0,null).action==="wait");
  // Prioridade 4 auditoria: consulta sem dupla contagem, atleta/equipa
  // roubo/bloco/GR, rejeitados/indice, mensagens atrasadas, cartoes.
  const allConsultSummary=C.consultationSummary(Object.values(base));
  const possessionE2=Object.values(base).find(c=>c.kind==="posse"&&c.eventIds.includes("e2"));
  const possessionE6=Object.values(base).find(c=>c.kind==="posse"&&c.eventIds.includes("e6"));
  check("prioridade4 posse evento 7m mesmo lance xG duracao uma vez",
    allConsultSummary.total===Object.keys(base).length &&
    allConsultSummary.uniqueTotal===6 &&
    allConsultSummary.duplicateTotal===allConsultSummary.total-6 &&
    allConsultSummary.xg===2.122 && allConsultSummary.xgShots===3 &&
    C.consultationClipsSamePlay(possessionE2,base["auto-evento-e2"]) &&
    C.consultationClipsSamePlay(possessionE6,base["auto-7m-e4"]) &&
    C.uniqueConsultationClips([base["auto-evento-e2"],possessionE2]).length===1 &&
    C.consultationSummary([base["auto-evento-e2"],possessionE2]).xg===0.544);
  const pairPeople=C.consultationClipPeople(base["auto-evento-e3"]);
  const blockPeople=C.consultationClipPeople(base["auto-evento-e9"]);
  const legacyPair={...base["auto-evento-e3"]};
  delete legacyPair.athleteTeam; delete legacyPair.counterpartTeam;
  const legacyPeople=C.consultationClipPeople(legacyPair);
  const grPeople=C.consultationClipPeople(base["auto-evento-e7"]);
  check("prioridade4 roubo bloco atleta equipa certa e GR plantel sem duplicar",
    base["auto-evento-e3"].athleteTeam==="MinhaEquipa" &&
    base["auto-evento-e3"].counterpartTeam==="Adversário" &&
    pairPeople[0].label==="5 Jogadora A5 · Equipa A" &&
    pairPeople[1].label==="4 Jogadora B4 · Equipa B" &&
    blockPeople[0].label==="6 Jogadora A6 · Equipa A" &&
    blockPeople[1].label==="3 Jogadora B3 · Equipa B" &&
    legacyPeople[0].teamName==="Equipa A" &&
    legacyPeople[1].teamName==="Equipa B" &&
    base["auto-evento-e7"].counterpart.numero===1 &&
    base["auto-evento-e7"].counterpart.nome==="Jogadora A1" &&
    grPeople[1].label==="1 Jogadora A1 · Equipa A" &&
    C.consultationPersonKey("Equipa A",{numero:null,nome:"1 Jogadora A1"})===
      C.consultationPersonKey("Equipa A",{numero:1,nome:"Jogadora A1"}) &&
    consultOptions.athletes.filter(o=>o.label==="5 Jogadora A5 · Equipa A").length===1 &&
    consultOptions.athletes.find(o=>o.label==="5 Jogadora A5 · Equipa A").count===1 &&
    consultOptions.categories.find(c=>c.key==="ataques").count===6);
  const duplicateSelection=C.selectionConsultationClips(base,
    {clipIds:["auto-evento-e2",possessionE2.id,"auto-7m-e4",possessionE6.id]});
  const rejectedFirst={...base["auto-evento-e8"],status:"rejeitado"};
  const queueBuilt=C.consultationPlaybackQueue(
    [rejectedFirst,base["auto-evento-e2"],possessionE2,base["auto-7m-e4"]],
    "auto-evento-e2");
  const queueFromDuplicate=C.consultationPlaybackQueue(
    [rejectedFirst,base["auto-evento-e2"],possessionE2,base["auto-7m-e4"]],
    possessionE2.id);
  check("prioridade4 seleccao e fila lance unico indice por ID com rejeitado antes",
    duplicateSelection.clips.length===2 &&
    duplicateSelection.duplicateIds.length===2 &&
    queueBuilt.queue.length===2 && queueBuilt.index===0 &&
    queueBuilt.queue[0].id===possessionE2.id &&
    queueFromDuplicate.index===0 &&
    !queueBuilt.queue.some(c=>c.status==="rejeitado"));
  const msgQueue=[{id:"m1",startSeconds:100,endSeconds:110},
    {id:"m2",startSeconds:200,endSeconds:210}];
  const msgState={queue:msgQueue,index:0,playing:true,lastAdvanceId:null,
    seekIssuedAt:1000,seekArmed:false};
  const delayed=C.consultationSequenceMessageDecision(msgState,500,1500);
  const armed=C.consultationSequenceMessageDecision(msgState,101,2500);
  const advanced=C.consultationSequenceMessageDecision(
    {...msgState,seekArmed:true},110,12000);
  const backState={queue:[{id:"b1",startSeconds:50,endSeconds:60},msgQueue[0]],
    index:0,playing:true,lastAdvanceId:null,seekIssuedAt:10000,seekArmed:false};
  check("prioridade4 mensagem atrasada nao salta depois de seek anterior",
    delayed.action==="wait" && !delayed.seekArmed &&
    armed.action==="arm" && armed.seekArmed &&
    advanced.action==="next" && advanced.index===1 &&
    C.consultationSequenceMessageDecision(backState,110,10400).action==="wait" &&
    C.consultationSequenceMessageDecision(backState,51,11500).action==="arm");
  const selectionMeta=HandballPostgameSync.normalizePostgameMetadata({version:1,deletedGames:{},
    games:{g4:{...exportMeta,updatedAt:"2026-12-21T16:00:00.000Z",
      selections:[
        {id:"minha-seleccao",name:"Minha selecção",clipIds:["auto-evento-e2","auto-evento-e2"],
         filters:{category:"golos",blob:"blob:xyz"},createdAt:"2026-12-21T15:50:00.000Z",
         updatedAt:"2026-12-21T16:00:00.000Z",updatedByRole:"live"},
        {id:"lista-mac",name:"Ataques 6-0",clipIds:["auto-7m-e4"],
         filters:{system:"6-0"},createdAt:"2026-12-21T15:55:00.000Z",
         updatedAt:"2026-12-21T15:55:00.000Z",updatedByRole:"postgame"},
        {id:"lista-apagada",name:"Velha",clipIds:["auto-evento-e2"],
         updatedAt:"2026-12-21T15:40:00.000Z",updatedByRole:"live"}],
      deletedSelections:{"lista-apagada":"2026-12-21T15:45:00.000Z"}}}});
  const mergedSelection=HandballPostgameSync.mergePostgameMetadata(
    {version:1,deletedGames:{},games:{g4:{...exportMeta,selections:[
      {id:"minha-seleccao",name:"Minha selecção",clipIds:[],
       updatedAt:"2026-12-21T15:00:00.000Z",updatedByRole:"postgame"}],
      deletedSelections:{},updatedAt:"2026-12-21T15:00:00.000Z"}}},
    selectionMeta);
  check("etapa7 seleccoes sincronizam fusao ID tombstone sem blob nem video",
    selectionMeta.games.g4.selections.length===2 &&
    selectionMeta.games.g4.selections[0].clipIds.length===1 &&
    !JSON.stringify(selectionMeta.games.g4.selections).includes("blob:") &&
    mergedSelection.games.g4.selections.find(x=>x.id==="minha-seleccao").clipIds[0]==="auto-evento-e2" &&
    mergedSelection.games.g4.selections.some(x=>x.id==="lista-mac") &&
    !mergedSelection.games.g4.selections.some(x=>x.id==="lista-apagada") &&
    HandballPostgameSync.postgameSummary(mergedSelection).selections===2);
}

// Video avancado arquivado: motores locais/Nvidia/tracking fora da app,
// mas metadados antigos normalizam/fundem sem segredo/frame/caminho e as
// abas activas sao so Video/Cortes/Rever/Exportar.
{
  const meta=HandballPostgameSync.normalizePostgameMetadata({version:1,
    deletedGames:{},games:{g4:{
      localMp4:{name:"jogo.mp4",size:1000,durationSeconds:3600},
      localAnalysis:{settings:{},runs:[{id:"local-antiga",status:"concluido"}],
        suggestions:{c1:{clipId:"c1",status:"proposta",currentStartSeconds:10,
          currentEndSeconds:20,suggestedStartSeconds:9,suggestedEndSeconds:21}}},
      nvidiaPoc:{settings:{model:"meta/llama-3.2-11b-vision-instruct",
        nvidiaApiKey:"segredo-nunca"},
        runs:[{id:"nvidia-antiga",status:"concluido"}],
        suggestions:{c1:{clipId:"c1",status:"proposta",currentStartSeconds:10,
          currentEndSeconds:20,suggestedStartSeconds:9,suggestedEndSeconds:21,
          evidence:[{kind:"nvidia",frame:"data:image/jpeg;base64,segredo"}]}}},
      trackingPoc:{settings:{visibleCourtZones:["Z2","Z3"]},
        runs:[{id:"tracking-antiga",status:"concluido",startSeconds:120,
          durationSeconds:30,frame:"data:image/jpeg;base64,segredo",
          localPath:"/Users/teste/jogo.mp4",
          tracks:[{id:"anon-1",manualIdentity:{numero:11,nome:"Jogadora Um",
            source:"manual"}}]}]}}}});
  const merged=HandballPostgameSync.mergePostgameMetadata(
    {version:1,deletedGames:{},games:{g4:{}}},meta);
  const text=JSON.stringify(merged);
  check("arquivo metadados avancados preservados sem segredo frame caminho",
    merged.games.g4.localMp4.name==="jogo.mp4" &&
    merged.games.g4.localAnalysis.runs.length===1 &&
    merged.games.g4.nvidiaPoc.runs.length===1 &&
    merged.games.g4.nvidiaPoc.settings.model.includes("nemotron") &&
    merged.games.g4.trackingPoc.runs.length===1 &&
    HandballPostgameSync.postgameSummary(merged).localAnalysisRuns===1 &&
    HandballPostgameSync.postgameSummary(merged).nvidiaPocRuns===1 &&
    HandballPostgameSync.postgameSummary(merged).trackingPocRuns===1 &&
    !text.includes("segredo") && !text.includes("base64") &&
    !text.includes("/Users/") && !text.toLowerCase().includes("cipa"));
  const nextTabs=HandballVideoTabs.videoNextByTab({canEdit:true,hasFonte:true,
    offsetsOk:true,videoUrl:"https://youtu.be/abc123",savedClips:3,
    proposed:2,confirmed:1,clipsStale:false});
  check("arquivo abas video so YouTube sem avancado",
    HandballVideoTabs.VIDEO_WORK_TABS.map(t=>t.label).join("|")==="Vídeo|Cortes|Rever|Exportar" &&
    !HandballVideoTabs.isVideoWorkTab("avancado") &&
    !("avancado" in nextTabs) && !("aiKeyStatusHtml" in HandballVideoTabs));
}

// Prioridade 6: schema futuro, limpeza pos-jogo, lazy e gate preparado.
{
  const P=HandballPostgameSync;
  const future={version:2,deletedGames:{},futureTop:{modo:"novo"},
    apiKey:"segredo",marginPatterns:{byCategory:{
      "categoria-futura":{samples:2,before:3,after:4,beforeSamples:2,afterSamples:2,
        updatedAt:"2026-12-21T20:00:00.000Z"}},updatedAt:"2026-12-21T20:00:00.000Z"},
    games:{g6:{videoUrl:"https://www.youtube.com/watch?v=abcdefghijk",
      futureGame:{nivel:3},updatedAt:"2026-12-21T20:00:00.000Z",
      clips:{c6:{id:"c6",status:"estado-futuro",kind:"tipo-futuro",
        categories:["categoria-futura"],startSeconds:10,endSeconds:20,
        athlete:{team:"MinhaEquipa",numero:9,nome:"Jogadora Um",cipa:"123456"},
        futureClip:{score:0.7},token:"segredo",localPath:"/Users/teste/x.mp4",
        updatedAt:"2026-12-21T20:00:00.000Z"}},
      selections:[{id:"s6",name:"Lista",clipIds:["c6"],
        filters:{athlete:"Jogadora Um",futureFilter:"x"},
        futureSelection:true,updatedAt:"2026-12-21T20:00:00.000Z"}],
      exports:[{id:"e6",mode:"modo-futuro",status:"estado-futuro",clipIds:["c6"],
        files:["jogadora-um-golo.mp4"],futureExport:{ok:true},
        exportedAt:"2026-12-21T20:00:00.000Z",updatedAt:"2026-12-21T20:00:00.000Z"}],
      trackingPoc:{settings:{visibleCourtZones:["Z9"],futureSetting:1},
        runs:[{id:"t6",status:"estado-futuro",tracks:[{id:"tr6",points:[],
          manualIdentity:{team:"MinhaEquipa",numero:9,nome:"Jogadora Um",
            cipa:"123456",source:"manual"},futureTrack:2}],
          visibleCourtZones:["Z9"],updatedAt:"2026-12-21T20:00:00.000Z"}],
        futureTracking:true,updatedAt:"2026-12-21T20:00:00.000Z"}}}};
  const normalized=P.normalizePostgameMetadata(future);
  const mergedOld=P.mergePostgameMetadata(
    {version:1,deletedGames:{},games:{g6:{updatedAt:"2026-12-21T19:00:00.000Z"}}},
    normalized);
  const futureText=JSON.stringify(mergedOld);
  check("prioridade6 aparelho antigo nao trunca schema futuro pos-jogo",
    mergedOld.version===2 && mergedOld.futureTop.modo==="novo" &&
    mergedOld.games.g6.futureGame.nivel===3 &&
    mergedOld.games.g6.clips.c6.status==="estado-futuro" &&
    mergedOld.games.g6.clips.c6.categories.includes("categoria-futura") &&
    mergedOld.games.g6.clips.c6.futureClip.score===0.7 &&
    mergedOld.games.g6.selections[0].futureSelection===true &&
    mergedOld.games.g6.exports[0].futureExport.ok===true &&
    mergedOld.games.g6.trackingPoc.futureTracking===true &&
    mergedOld.marginPatterns.byCategory["categoria-futura"].samples===2 &&
    !futureText.includes("segredo") && !futureText.includes("/Users/"));
  const scrubbed=P.scrubPostgameAthlete(normalized,"123456",["Jogadora Um"],
    "2026-12-21T21:00:00.000Z");
  const scrubText=JSON.stringify(scrubbed);
  check("prioridade6 apagar atleta limpa nome CIPA cortes seleccao export tracking",
    scrubbed.games.g6.videoUrl.includes("abcdefghijk") &&
    !!scrubbed.games.g6.clips.c6 && !scrubbed.games.g6.clips.c6.athlete &&
    !scrubText.includes("Jogadora Um") && !scrubText.includes("123456") &&
    !scrubText.includes("jogadora-um") &&
    !scrubbed.games.g6.selections[0].filters.athlete &&
    scrubbed.games.g6.trackingPoc.runs[0].tracks[0].manualIdentity===null);
  const deletedGame=P.applyPostgameDeletions(normalized,{
    deletedGames:{g6:"2026-12-21T22:00:00.000Z"}});
  check("prioridade6 apagar jogo remove link cortes e mantem tombstone",
    !deletedGame.games.g6 &&
    deletedGame.deletedGames.g6==="2026-12-21T22:00:00.000Z" &&
    !JSON.stringify(deletedGame).includes("abcdefghijk"));
  const srcContexto=fs.readFileSync("app/js/00g-carregamento-lazy.mjs","utf8");
  const src07=domainSrc("07-export-drive-config.mjs");
  const src31=fs.readFileSync("app/js/31-video-abas-nvidia.mjs","utf8");
  const src04=domainSrc("04-jogos-equipas-perfis.mjs");
  check("prioridade6 pos-jogo lazy fora arranque e prefetch",
    LAZY_MODULES.includes("posjogo") &&
    !mainSrc.includes("24-cortes-automaticos.mjs?v=") &&
    !src07.includes('from "./24-cortes-automaticos.mjs') &&
    srcContexto.includes('filter(n => n !== "posjogo" && n !== "gestao" && n !== "campeonatos" && n !== "baseDados" && n !== "analiseVideo")') &&
    src04.includes('ensureLazy(["posjogo"])'));
}

// Prioridade 10 + residuos etapas 1-10.
{
  const S=HandballDeviceSafety,P=HandballPostgameSync;
  const summary=S.databaseSummary({revision:9,games:[{id:"g",events:[{}]}],
    atletas:{a:{}},treinos:[{id:"t"}],equipas:[{},{}],
    fap:{escaloes:{senior:{equipas:[{},{}],atletas:[{}],calendario:[{},{},{}],boletins:[{}]}}},
    posjogo:{games:{g:{clips:{c1:{},c2:{}},currentSelection:{id:"minha-seleccao"},
      savedSelections:[{id:"l1"}],deletedClips:{x:"2026-01-01"}}}},
    checksum:"abc",lastWriter:{deviceId:"ipad",role:"live",revision:9}});
  const ctxMac={role:"postgame",deviceId:"mac",credentialFingerprint:S.credentialFingerprint(["client-a","key-a"])};
  const fp=S.inspectionFingerprint("pasta",summary,ctxMac);
  check("p10 fingerprint inclui FAP posjogo treinos escritor papel credenciais",
    summary.fapCalendario===3&&summary.posjogoCortes===2&&summary.posjogoSelecoes===2&&
    S.confirmationMatches({status:"confirmed",folderId:"pasta",fingerprint:fp},"pasta",summary,ctxMac)&&
    !S.confirmationMatches({status:"confirmed",folderId:"pasta",fingerprint:fp},"pasta",summary,{...ctxMac,role:"live"})&&
    !S.confirmationMatches({status:"confirmed",folderId:"pasta",fingerprint:fp},"pasta",summary,
      {...ctxMac,credentialFingerprint:S.credentialFingerprint(["client-b","key-a"])})&&
    !S.confirmationMatches({status:"confirmed",folderId:"pasta",fingerprint:fp},"pasta",
      {...summary,posjogoCortes:1},ctxMac));
  const shrink=S.shrinkingDeletions(
    {deletedAtletas:{a:"2026-01-01"},deletedTreinos:{t:"2026-01-01"},
     posjogo:{games:{g:{deletedClips:{c1:"2026-01-01"},
       deletedSelections:{l1:"2026-01-01"}}}}},
    {games:[],atletas:{a:{}},treinos:[{id:"t"}],
     posjogo:{games:{g:{clips:[{id:"c1"}],savedSelections:[{id:"l1"}]}}}});
  check("p10 encolhimento atletas treinos cortes seleccoes",
    shrink.atletas===1&&shrink.treinos===1&&shrink.posjogoCortes===1&&
    shrink.posjogoSelecoes===1&&shrink.total===4);
  let deep={valor:"segredo-profundo-123456"};let cursor=deep;
  for(let i=0;i<30;i++){cursor.next={};cursor=cursor.next;}
  cursor["nvapi-key"]="outro-segredo-123456";cursor.self=deep;
  check("p10 barreira profunda ciclos variantes chave texto",
    S.findCredentialLeaks(deep,["segredo-profundo-123456"]).length>=2&&
    S.findCredentialLeaksInText('{"client_id":"x"}',[]).length===1&&
    S.findCredentialLeaksInText("a%20b%20c",["a b c"]).length===1);

  const roster=(prefix,n)=>Array.from({length:n},(_,i)=>[i+1,prefix+" "+(i+1),prefix+(i+1)]);
  const game={id:"gp10",finished:true,teamName:"Casa",oppName:"Fora",
    rosters:{MinhaEquipa:roster("Casa",8),Adversário:roster("Fora",8)},
    lineupStints:[
      {equipa:"MinhaEquipa",inicio:0,fim:1800,jogadoras:roster("Casa",6).map(r=>r[1])},
      {equipa:"Adversário",inicio:0,fim:1800,jogadoras:roster("Fora",7).map(r=>r[1])}],
    events:[
      {id:"e1",t:60,parte:1,equipa:"MinhaEquipa",numero:2,jogadora:"Casa 2",resultado:"Fora / Poste",tipo:"Ponta",zona:"Esq",situacao:"Inferioridade"},
      {id:"e2",t:90,parte:1,equipa:"Adversário",numero:3,jogadora:"Fora 3",resultado:"Golo",tipo:"Penetração",zona:"Centro",situacao:"Superioridade"},
      {id:"e3",t:120,parte:1,equipa:"MinhaEquipa",numero:2,jogadora:"Casa 2",resultado:"Falta Sofrida",situacao:"Inferioridade"},
      {id:"e4",t:150,parte:1,equipa:"MinhaEquipa",resultado:"Time-out",situacao:"Igualdade"},
      {id:"e5",t:180,parte:1,equipa:"MinhaEquipa",numero:2,jogadora:"Casa 2",resultado:"7m",situacao:"Igualdade"},
      {id:"e6",t:210,parte:1,equipa:"Adversário",numero:3,jogadora:"Fora 3",resultado:"Golo",tipo:"Penetração",zona:"Centro",situacao:"Igualdade",anulado:true},
      {id:"e7",t:240,parte:1,equipa:"Adversário",numero:3,jogadora:"Fora 3",resultado:"Roubo Feito",situacao:"Igualdade"}
    ]};
  const meta={videoUrl:"https://www.youtube.com/watch?v=abcdefghijk",
    videoOffsets:{1:0,2:3600},videoOffsetDefined:{1:true,2:true},
    calibrationPoints:[],margins:P.normalizeVideoMargins(null),clips:{}};
  const gen=HandballAutomaticClips.generateAutomaticClips(game,meta,
    {generatedAt:"2026-12-21T20:00:00.000Z"});
  const byCat=gen.summary.byCategory;
  const fora=gen.clips.find(c=>c.eventId==="e1"&&c.kind==="evento");
  const timeout=gen.clips.find(c=>c.categories.includes("timeouts"));
  const sevenNoShot=gen.clips.find(c=>c.kind==="sequencia");
  check("p10 cobertura fora falta timeout situacoes e anulado fora",
    byCat.foraPoste>=1&&byCat.faltas===1&&byCat.timeouts===1&&
    fora.categories.includes("situacoes")&&timeout.team==="MinhaEquipa"&&
    !timeout.defendingTeam&&!timeout.athlete&&
    !gen.clips.some(c=>c.eventId==="e6"));
  check("p10 sete inferioridade exacto 6+7 offset0 definido confianca",
    fora.sevenCoverage==="exacto"&&fora.sevenExpected.ataque===6&&
    fora.sevenExpected.defesa===7&&fora.confidence!=="baixa"&&
    fora.confidenceReasons.some(r=>r.includes("offset 0 definido")));
  check("p10 7m sem remate nao nasce media por defeito",
    sevenNoShot&&sevenNoShot.confidence!=="alta"&&
    sevenNoShot.confidenceReasons.some(r=>r.includes("sem desfecho")));
  const stats=HandballPossessions.stats(game);
  check("p10 posses verdade unica anulado transicao legada",
    gen.summary.possessionsStatsTotal===stats.coverage.posses&&
    gen.summary.possessions===stats.coverage.posses&&
    stats.coverage.eventosAnuladosExcluidos===1);
  const game8={...game,lineupStints:[
    {equipa:"MinhaEquipa",inicio:0,fim:1800,jogadoras:roster("Casa",8).map(r=>r[1])},
    {equipa:"Adversário",inicio:0,fim:1800,jogadoras:roster("Fora",7).map(r=>r[1])}],
    events:[{...game.events[1],id:"e8",equipa:"MinhaEquipa",numero:2,
      jogadora:"Casa 2",situacao:"Igualdade"}]};
  const clip8=HandballAutomaticClips.generateAutomaticClips(game8,meta).clips
    .find(c=>c.kind==="evento");
  check("p10 oito em campo parcial nao exacto",
    clip8.seven.length===8&&clip8.sevenCoverage==="parcial"&&
    clip8.sevenIssues.some(x=>x.includes("esperado 7")));

  const baseClip={id:"cr",gameId:"gp10",kind:"evento",status:"proposto",
    categories:["golos"],startSeconds:100,endSeconds:120,videoEventSecond:110,
    athlete:null,athleteTeam:"",type:"",marginBefore:10,marginAfter:10,
    source:"automatico-eventos"};
  const corrected=HandballClipReview.correctClip(baseClip,
    {startSeconds:95,endSeconds:125,athlete:{numero:9,nome:"Nova"},
     athleteTeam:"MinhaEquipa",type:"Ponta",categories:["golos","contraAtaques"]},
    {now:"2026-12-21T20:01:00.000Z"});
  const corrected2=HandballClipReview.correctClip(corrected.clip,
    {startSeconds:95,endSeconds:125,athlete:{numero:9,nome:"Nova"},
     athleteTeam:"MinhaEquipa",type:"Ponta",categories:["golos","contraAtaques"]},
    {now:"2026-12-21T20:02:00.000Z"});
  check("p10 revisao originais vazios registados sem ambiguidade",
    corrected.ok&&corrected.clip.originalAthlete===null&&
    corrected.clip.originalAthleteRecorded&&corrected.clip.originalType===""&&
    corrected.clip.originalTypeRecorded&&corrected2.unchanged===true);
  check("p10 revisao janela contem evento e nao absurda",
    !HandballClipReview.correctClip(baseClip,{startSeconds:111,endSeconds:125}).ok&&
    !HandballClipReview.correctClip(baseClip,{startSeconds:0,endSeconds:700}).ok);
  const patternClip=(id,kind)=>({id,kind,status:"confirmado",manualCorrection:true,
    correctedFields:["inicio"],eventId:"ev1",possessionId:"pos1",
    categories:["golos"],startSeconds:95,endSeconds:120,
    originalStartSeconds:100,originalEndSeconds:120,marginBefore:15,marginAfter:10,
    marginBeforeCategory:"remate",marginAfterCategory:"remate",
    correctionProvenance:{inicio:"manual"},updatedAt:"2026-12-21T20:00:00.000Z"});
  const learned=HandballClipReview.learnMarginPatterns({version:1,deletedGames:{},
    marginPatterns:{byCategory:{"categoria-futura":{samples:2,beforeSamples:2,
      afterSamples:0,before:12,after:null,beforeDelta:2,afterDelta:null,
      updatedAt:"2026-12-21T19:00:00.000Z"}}},
    games:{g:{clips:{a:patternClip("a","posse"),b:patternClip("b","evento")}}}});
  const applied=HandballClipReview.applyMarginPatterns(
    P.normalizeVideoMargins(null),learned);
  check("p10 padroes deduplica lance preserva futura minimo amostras",
    learned.byCategory.remate.beforeSamples===1&&
    learned.byCategory["categoria-futura"].samples===2&&
    applied.skipped.includes("remate")&&applied.minSamples===3);

  const selA={id:"minha-seleccao",name:"Minha selecção",clipIds:["a"],
    members:{a:{addedAt:"2026-12-21T20:00:00.000Z",removedAt:null,
      updatedAt:"2026-12-21T20:00:00.000Z",order:0}},
    createdAt:"2026-12-21T20:00:00.000Z",updatedAt:"2026-12-21T20:00:00.000Z"};
  const selB={id:"minha-seleccao",name:"Minha selecção",clipIds:["b"],
    members:{b:{addedAt:"2026-12-21T20:00:01.000Z",removedAt:null,
      updatedAt:"2026-12-21T20:00:01.000Z",order:0}},
    createdAt:"2026-12-21T20:00:00.000Z",updatedAt:"2026-12-21T20:00:01.000Z"};
  const mergedSel=P.mergeClipSelections(selA,selB);
  check("p10 listas simultaneas fundem por corte sem perder lado",
    mergedSel.clipIds.includes("a")&&mergedSel.clipIds.includes("b"));
  const weird=P.normalizeAutomaticClip({id:"w",kind:"futuro",status:"futuro",
    confidence:"certissima",categories:["futura"],startSeconds:10,endSeconds:10,
    athlete:{numero:-2,nome:"Inês"}},"g");
  check("p10 corte estranho preservado nao suportado nome sem acento",
    weird.supported===false&&weird.unsupportedReasons.length>=4&&
    weird.athlete.numero===null&&weird.athlete.nome==="Ines"&&
    !HandballClipConsultation.isSupportedConsultationClip(weird));
  const many=Array.from({length:400},(_,i)=>({id:"c"+i,kind:"evento",
    status:"confirmado",categories:["golos"],startSeconds:i*10,endSeconds:i*10+5,
    eventId:"e"+i,eventIds:["e"+i],possessionId:"p"+i}));
  const t0=Date.now();
  const uniqueMany=HandballClipConsultation.uniqueConsultationClips(many);
  const optionsMany=HandballClipConsultation.consultationFilterOptions(many,
    P.AUTOMATIC_CLIP_CATEGORIES);
  check("p10 consulta 400 cortes indexada dentro orcamento",
    uniqueMany.length===400&&optionsMany.uniqueTotal===400&&Date.now()-t0<500);

  const exportMeta={videoUrl:"https://youtu.be/abc123",clips:{
      posse:{id:"posse",kind:"posse",status:"confirmado",categories:["posses"],
        startSeconds:10,endSeconds:30,eventId:"e1",eventIds:["e1"],possessionId:"p1"},
      evento:{id:"evento",kind:"evento",status:"confirmado",categories:["golos"],
        startSeconds:20,endSeconds:30,eventId:"e1",eventIds:["e1"],possessionId:"p1"},
      estranho:{id:"estranho",kind:"futuro",status:"confirmado",categories:["golos"],
        startSeconds:40,endSeconds:50,supported:false}}};
  const plan=HandballClipExport.buildExportPlan(game,exportMeta,{scope:"confirmados"});
  const manifest=HandballClipExport.timestampsManifest(game,exportMeta,plan);
  check("p10 timestamps lance unico nao suportado fora sem MP4",
    plan.items.length===1&&manifest.totalClips===1&&
    manifest.clips[0].youtubeUrl.includes("t=10")&&
    !JSON.stringify(manifest).includes(".mp4"));

  const src21=fs.readFileSync("app/js/21-bloqueio-local.mjs","utf8");
  const srcCss=fs.readFileSync("app/css/app.css","utf8");
  const src09b=domainSrc("09b-drive-merge-sync.mjs");
  const src07=domainSrc("07-export-drive-config.mjs");
  const src31=fs.readFileSync("app/js/31-video-abas-nvidia.mjs","utf8");
  check("p10 gate Google focus trap inert sem PIN print",
    src21.includes("trapGateFocus")&&src21.includes("setBackgroundInert")&&
    !srcCss.includes("Introduz o PIN")&&!src21.includes("createLockConfig"));
  check("p10 leitura volta derivados FAP e listas colapsadas paginadas",
    src09b.includes('verifyUploadedText(savedCsv,csv,"eventos.csv derivado")')&&
    src09b.includes('verifyUploadedText(savedFap,fapText,"ficheiro FAP separado")')&&
    src07.includes("clipReviewShared.renderState")&&src07.includes("uniqueGroups")&&
    src07.includes('panel("rever","Rever")')&&
    !src07.includes('panel("avancado"')&&
    src31.includes("Próximo passo")&&src31.includes("videoWorkTabs"));
}

{
  const S=HandballDeviceSafety;
  const remote={revision:9,games:[{id:"g1",events:[{id:"e1"},{id:"e2"}]},{id:"g2",events:[{id:"e3"}]}],
    atletas:{a1:{}},treinos:[{id:"t1"}],equipas:[{id:"eq1"}],
    fap:{escaloes:{senior:{equipas:[{}],atletas:[{}],calendario:[{}],boletins:[{}]}}},
    posjogo:{games:{g1:{clips:{c1:{}},currentSelection:{id:"s1"},savedSelections:[]},
      g2:{clips:{c2:{}},savedSelections:[{id:"s2"}]}}},
    checksum:"base",fapChecksum:"fap",posjogoChecksum:"pos"};
  const shrink=S.shrinkingDeletions({games:[{id:"g2",deletedEventIds:["e3"]}],
    deletedGames:{g1:"2026-12-21T00:00:00.000Z"},deletedAtletas:{a1:"x"},
    deletedTreinos:{t1:"x"},posjogo:{games:{g2:{deletedClips:{c2:"x"},
      deletedSelections:{s2:"x"}}}}},remote);
  check("residuo encolhimento conta eventos e posjogo do jogo apagado",
    shrink.games===1&&shrink.events===3&&shrink.deletedEvents===1&&
    shrink.posjogoCortesJogoApagado===1&&shrink.posjogoSelecoesJogoApagado===1);
  const remoteSummary=S.databaseSummary(remote);
  const expectedFinal={...remoteSummary,realGames:1,realEvents:0,atletas:0,treinos:0,
    posjogoCortes:0,posjogoSelecoes:0};
  const unexpectedFinal={...expectedFinal,realEvents:0,atletas:0,fapCalendario:0};
  check("residuo pos-fusao so encolhimento inesperado bloqueia",
    S.unexpectedSummaryShrink(remoteSummary,expectedFinal,shrink).totalUnexpected===0&&
    S.unexpectedSummaryShrink(remoteSummary,unexpectedFinal,shrink,{includeFap:true})
      .items.some(x=>x.key==="fapCalendario"&&x.unexpected===1)&&
    remoteSummary.fapChecksum==="fap"&&remoteSummary.posjogoChecksum==="pos");
  const src09=domainSrc("09-drive.mjs");
  const src09b=domainSrc("09b-drive-merge-sync.mjs");
  const srcApp=fs.readFileSync("teste-app.js","utf8");
  check("residuo barreira credenciais choke upload escrita leitura",
    src09.includes("assertCloudWriteNoCredentials(String(content")&&
    src09.includes('assertCloudWriteNoCredentials(String(url),"URL de escrita Drive")')&&
    src09.includes('assertCloudWriteNoCredentials(text,"conteudo lido da Drive")'));
  check("residuo derivados registo limpeza tombstone indice antigo",
    src09b.includes("pendingDerivedCleanups")&&src09b.includes("derivado_apagado.json")&&
    src09b.includes("processDerivedCleanups")&&src09b.includes("recordDerivedPath(ctx.game)"));
  check("residuo leitura volta completa e pos-fusao antes gravar",
    src09b.includes("summaryReadBackMatches(backupBack,complete)")&&
    src09b.includes("assertPostMergeNoUnexpectedShrink(remote,safety,manual,ancestryState)")&&
    src09b.includes("posjogoCortesApagados"));
  check("residuo teste-app watchdog e filtro leitura",
    srcApp.includes("HM_TEST_TIMEOUT_MS")&&srcApp.includes("--filter=")&&
    srcApp.includes("clearTimeout(testWatchdog)"));
  const posjogo={version:1,deletedGames:{},marginPatterns:{byCategory:{}},
    games:{g:{updatedAt:"2026-12-21T00:00:00.000Z",clips:{c:{id:"c"}},deletedClips:{},exports:[]}}};
  const storePerf={games:[{id:"g",updatedAt:"2026-12-21T00:00:00.000Z",events:[]}],
    atletas:{},treinos:[],fap:null,posjogo,current:"g"};
  const sig1=HandballLocalStorage.signatures(storePerf);
  const sig2=HandballLocalStorage.signatures(storePerf);
  const normalized1=HandballPostgameSync.normalizePostgameMetadata(posjogo);
  const normalized2=HandballPostgameSync.normalizePostgameMetadata(normalized1);
  check("residuo performance assinatura posjogo cache e normalizacao idempotente",
    sig1.posjogo===sig2.posjogo&&sig1.settings===sig2.settings&&
    JSON.stringify(normalized1)===JSON.stringify(normalized2));
}

// ---- P0 dados auditoria completa: identidade invertida, Sheets, TESTE ----
{
  const roster=(base,n)=>Array.from({length:n},(_,i)=>[i+1,"Jogadora "+base+(i+1),String(base+i)]);
  const boletim=(base,n,goals)=>Array.from({length:n},(_,i)=>({numero:i+1,
    cipa:String(base+i),nome:"Jogadora "+base+(i+1),nomeCurto:"Jogadora "+base+(i+1),
    golos:i===0?goals:0,exclusoes:0,desqualificacao:""}));
  const goalEvents=(equipa,base,n,start)=>Array.from({length:n},(_,i)=>({id:"ev-"+start+"-"+i,
    t:60+i*60,parte:1,equipa,numero:1,jogadora:"Jogadora "+base+"1",cipa:String(base),
    resultado:"Golo",tipo:"Penetração",zona:"Centro",situacao:"Igualdade",
    gr:"1 GR Fora",grAdv:"1 GR Casa",
    lineups:{MinhaEquipa:["2000"], "Adversário":["1000"]}}));
  const inverted={id:"inv",finished:true,teste:false,date:"2026-12-20",jornada:"J10",
    escalao:"Sub18 Feminino",season:"2026-27",teamName:"Equipa B",oppName:"Equipa A",
    homeName:"Equipa B",fixtureHome:"Equipa B",fixtureAway:"Equipa A",
    name:"Equipa B x Equipa A — J10",fpaGameId:4242,fpaGameNumber:99,
    gr:"1 GR Fora",grAdv:"1 GR Casa",defLus:"5-1",defAdv:"6-0",team:"Adversário",
    targets:{golos:9},preGameSnapshot:"resumo errado",
    rosters:{MinhaEquipa:roster(2000,8),"Adversário":roster(1000,7)},
    onCourt:["2000"],onCourtByTeam:{MinhaEquipa:["2000"],"Adversário":["1000"]},
    minutesByCipa:{"1000":1800,"2000":3600},
    minutesByCourt:{MinhaEquipa:{"2000":3600},"Adversário":{"1000":1800}},
    lineupStints:[{equipa:"MinhaEquipa",inicio:0,fim:3600,jogadoras:["2000"]},
      {equipa:"Adversário",inicio:0,fim:1800,jogadoras:["1000"]},
      {equipa:"Adversário",inicio:1800,fim:3600,jogadoras:["1000"]}],
    events:[...goalEvents("MinhaEquipa",2000,5,0),...goalEvents("Adversário",1000,2,10),
      {id:"ev-pair",t:900,parte:1,equipa:"Adversário",numero:1,jogadora:"Jogadora 10001",
       cipa:"1000",resultado:"Roubo Sofrido",contraparteEquipa:"MinhaEquipa",
       contraparteNumero:1,contraparteJogadora:"Jogadora 20001",contraparteCipa:"2000",
       contrapartePapel:"fez",gr:"1 GR Fora",grAdv:"1 GR Casa",
       lineups:{MinhaEquipa:["2000"],"Adversário":["1000"]}}]};
  const consensus=[1,2,3].map(i=>({id:"cons"+i,finished:true,teamName:"Equipa A",
    oppName:"Equipa C"+i,events:[]}));
  const fapInv={escaloes:{sub18:{jogos:[{id:4242,jogoNum:99,jornada:"J10",
    data:"2026-12-20",casa:"Equipa A",fora:"Equipa B",golosCasa:2,golosFora:5,
    boletim:{casa:boletim(1000,6,2),fora:boletim(2000,7,5)}}]},senior:{jogos:[]}}};
  const storeInv={games:[...consensus,inverted],minhaEquipa:"",fap:fapInv,
    posjogo:{games:{inv:{clips:[{id:"c1",team:"MinhaEquipa",defendingTeam:"Adversário",
      athleteTeam:"MinhaEquipa",counterpartTeam:"Adversário"}]}}}};
  const migrated=HP.migrateInvertedGames(storeInv,{at:"2026-12-22T10:40:00.000Z"});
  const gi=storeInv.games.find(g=>g.id==="inv");
  check("P0 migracao identidade invertida troca equipas resultado fixture",
    migrated.length===1&&gi.teamName==="Equipa A"&&gi.oppName==="Equipa B"&&
    gi.fixtureHome==="Equipa A"&&gi.fixtureAway==="Equipa B"&&
    gi.events.filter(e=>e.equipa==="MinhaEquipa"&&e.resultado==="Golo").length===2&&
    gi.events.filter(e=>e.equipa==="Adversário"&&e.resultado==="Golo").length===5&&
    gi.events.length===8&&gi.migracaoIdentidade.before.teamName==="Equipa B");
  check("P0 migracao plantéis minutos setes GR contraparte lineups posjogo",
    gi.rosters.MinhaEquipa.length===7&&gi.rosters["Adversário"].length===8&&
    gi.minutesByCourt.MinhaEquipa["1000"]===1800&&gi.minutesByCourt["Adversário"]["2000"]===3600&&
    gi.minutesByCipa["1000"]===1800&&gi.lineupStints.filter(x=>x.equipa==="MinhaEquipa").length===2&&
    gi.gr==="1 GR Casa"&&gi.grAdv==="1 GR Fora"&&gi.team==="MinhaEquipa"&&
    gi.events.find(e=>e.id==="ev-pair").equipa==="MinhaEquipa"&&
    gi.events.find(e=>e.id==="ev-pair").contraparteEquipa==="Adversário"&&
    gi.events[0].lineups.MinhaEquipa[0]==="1000"&&gi.events[0].gr==="1 GR Casa"&&
    storeInv.posjogo.games.inv.clips[0].team==="Adversário"&&
    Object.keys(gi.targets).length===0&&gi.preGameSnapshot===null);
  check("P0 migracao idempotente e reversivel com auditoria",
    HP.migrateInvertedGames(storeInv).length===0&&HP.undoInvertedGameIdentity(gi)&&
    gi.teamName==="Equipa B"&&gi.oppName==="Equipa A"&&!gi.migracaoIdentidade&&
    gi.targets.golos===9&&gi.preGameSnapshot==="resumo errado");
  // Jogo legitimo fora de casa (minha equipa como visitante) nao migra.
  const away={...JSON.parse(JSON.stringify(inverted)),id:"away",teamName:"Equipa A",
    oppName:"Equipa B",homeName:"Equipa A",fixtureHome:"Equipa B",fixtureAway:"Equipa A",
    name:"Equipa B x Equipa A — J10"};
  delete away.migracaoIdentidade;
  // eventos do away: MinhaEquipa tem 5 golos (fora), Adversário 2 (casa)
  const storeAway={games:[...consensus,away],minhaEquipa:"",fap:fapInv};
  check("P0 jogo legitimo fora nao migra",
    HP.migrateInvertedGames(storeAway).length===0&&away.teamName==="Equipa A");
  // Prova fraca (resultado nao bate) nao toca em nada.
  const weak=JSON.parse(JSON.stringify(inverted)); weak.id="weak";
  weak.events=weak.events.filter(e=>e.id!=="ev-0-0");
  const storeWeak={games:[...consensus,weak],minhaEquipa:"",fap:fapInv};
  check("P0 prova fraca nao migra nem apaga",
    HP.migrateInvertedGames(storeWeak).length===0&&weak.teamName==="Equipa B"&&weak.events.length===7);
  // Fusao: copia antiga invertida vira antes de fundir com migrada.
  HP.migrateInvertedGames(storeInv,{at:"2026-12-22T10:41:00.000Z"});
  const oldCopy=JSON.parse(JSON.stringify(inverted));
  const normalized=HP.normalizeInvertedVersions([oldCopy,gi]);
  check("P0 fusao aparelho antigo nao ressuscita lados trocados",
    normalized[0].teamName==="Equipa A"&&
    normalized[0].events.filter(e=>e.equipa==="MinhaEquipa"&&e.resultado==="Golo").length===2&&
    normalized[0].lineupStints.filter(x=>x.equipa==="MinhaEquipa").length===2);
  // Sheets sem identidade: so equipa, zero propostas individuais.
  const sheets={id:"sheets1",origem:"sheets",finished:true,teamName:"Equipa A",
    oppName:"Equipa B",escalao:"Sénior Feminino",date:"2026-10-17",jornada:"J01",
    events:[...Array.from({length:3},(_,i)=>({id:"s"+i,equipa:"MinhaEquipa",
      jogadora:"",numero:null,cipa:null,resultado:"Golo",origem:"sheets"})),
      {id:"s9",equipa:"Adversário",jogadora:"",numero:null,cipa:null,
       resultado:"Golo",origem:"sheets"}]};
  const fapSheets={escaloes:{senior:{jogos:[{id:7,jogoNum:7,jornada:"J01",
    data:"2026-10-17",casa:"Equipa A",fora:"Equipa B",golosCasa:4,golosFora:1,
    boletim:{casa:[{numero:1,cipa:"1000",nome:"Jogadora 10001",nomeCurto:"Jogadora 10001",
      golos:4,exclusoes:1,desqualificacao:""}],
     fora:[{numero:1,cipa:"2000",nome:"Jogadora 20001",nomeCurto:"Jogadora 20001",
      golos:1,exclusoes:0,desqualificacao:""}]}}]},sub18:{jogos:[]}}};
  const recSheets=HP.reconcileGame(sheets,fapSheets);
  check("P0 reconciliacao Sheets so equipa sem propostas individuais",
    recSheets.matched&&recSheets.proposals.length===0&&recSheets.teams[0].diff.golos===1&&
    recSheets.differences.filter(d=>d.kind==="identity-unavailable").length===2&&
    recSheets.players.every(p=>p.diff.golos===null));
  let blockedApply=false;
  try{HP.applyReconciliation(sheets,{kind:"add",field:"golos",resultado:"Golo",
    count:1,equipa:"MinhaEquipa",numero:null,nome:"",cipa:null});}
  catch(e){blockedApply=/identidade/.test(e.message);}
  check("P0 aplicar proposta anonima bloqueado sem alterar",blockedApply&&sheets.events.length===4);
  // TESTE nas duas grafias conta como teste na seguranca.
  const S=HandballDeviceSafety;
  const sumTeste=S.databaseSummary({revision:1,games:[
    {id:"t1",teste:true,events:[{resultado:"Golo"}]},
    {id:"t2",isTest:true,events:[{resultado:"Golo"},{resultado:"Golo"}]}],
    atletas:{},treinos:[]});
  check("P0 seguranca TESTE teste/isTest nao conta real",
    sumTeste.testGames===2&&sumTeste.realGames===0&&sumTeste.realEvents===0&&
    S.isTestGame({isTest:true})&&HP.isTestGame({teste:true}));
  const shrinkTeste=S.shrinkingDeletions(
    {deletedGames:{t1:"2026-12-22T00:00:00.000Z",t2:"2026-12-22T00:00:00.000Z"}},
    {games:[{id:"t1",teste:true,updatedAt:"2026-12-20T00:00:00.000Z",events:[{}]},
            {id:"t2",isTest:true,updatedAt:"2026-12-20T00:00:00.000Z",events:[{},{}]}]});
  check("P0 seguranca apagar TESTE nao encolhe base real",shrinkTeste.games===0&&shrinkTeste.total===0);
}

// ---- Prioridade 2: nucleo estatistico unico / reconciliacao de vistas ----
// Fixture calculado a mao: anulado booleano + anulado string fora; remate
// sem tipo conta remate mas nao xG n; perdas = PB/FT + roubo canonico
// (Sofrido e Feito legado pela autora); bloco sofrido nao e perda mas
// entra no PACE simples; par conta uma vez na vitima nos dois PACE;
// Time-out e exclusao fora do PACE completo.
{
  const ev=(id,t,equipa,resultado,extra={})=>({id,t,parte:1,equipa,resultado,situacao:"Igualdade",...extra});
  const g={id:"p2",season:"2026-27",escalao:"Sénior Feminino",finished:true,
    teamName:"Lusitano",oppName:"Monte",
    rosters:{MinhaEquipa:[[7,"Maria Leao","C1"],[12,"Ana Baptista","G1"],[9,"Sem Minutos","C9"]],
      "Adversário":[[10,"Ana Afonso","C2"],[1,"GR Monte","G2"]]},
    minutesByCourt:{MinhaEquipa:{C1:3600,G1:3600},"Adversário":{C2:3600,G2:1800}},
    events:[
      ev("1",10,"MinhaEquipa","Golo",{numero:7,jogadora:"Maria Leao",cipa:"C1",tipo:"Penetração",zona:"Centro",grAdv:"GR Monte"}),
      ev("2",20,"MinhaEquipa","Defesa",{numero:7,jogadora:"Maria Leao",cipa:"C1",tipo:"Ponta",zona:"Esq",grAdv:"1 GR Monte"}),
      ev("3",30,"MinhaEquipa","Golo",{numero:7,jogadora:"Maria Leao",cipa:"C1",anulado:true,tipo:"Penetração",zona:"Centro",grAdv:"GR Monte"}),
      ev("4",40,"Adversário","Golo anulado reconciliacao",{numero:10,jogadora:"Ana Afonso",cipa:"C2",tipo:"Penetração",zona:"Centro",gr:"Ana Baptista"}),
      ev("5",50,"Adversário","Golo",{numero:10,jogadora:"Ana Afonso",cipa:"C2"}),
      ev("6",60,"MinhaEquipa","Perda Bola",{numero:7,jogadora:"Maria Leao",cipa:"C1"}),
      ev("7",70,"Adversário","Falha Técnica",{numero:10,jogadora:"Ana Afonso",cipa:"C2"}),
      ev("8",80,"MinhaEquipa","Roubo Sofrido",{numero:7,jogadora:"Maria Leao",cipa:"C1",contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Ana Afonso",contraparteCipa:"C2"}),
      ev("9",90,"Adversário","Roubo Feito",{numero:10,jogadora:"Ana Afonso",cipa:"C2",contraparteEquipa:"MinhaEquipa",contraparteNumero:7,contraparteJogadora:"Maria Leao",contraparteCipa:"C1"}),
      ev("10",100,"MinhaEquipa","Bloco Sofrido",{numero:7,jogadora:"Maria Leao",cipa:"C1",contraparteEquipa:"Adversário",contraparteNumero:10,contraparteJogadora:"Ana Afonso",contraparteCipa:"C2"}),
      ev("11",110,"Adversário","Time-out",{}),
      ev("12",120,"MinhaEquipa","Exclusão 2'",{numero:7,jogadora:"Maria Leao",cipa:"C1"})]};
  const agg=HandballFase4.aggregateGames([g]);
  const lus=agg.teams["Lusitano"],mon=agg.teams["Monte"];
  check("P2 anulados fora marcador/remates/xG",
    lus.goals===1&&mon.goals===1&&lus.shots===2&&mon.shots===1&&
    Math.abs(lus.xg-1.121)<1e-9&&lus.xgShots===2&&mon.xg===0&&mon.xgShots===0&&mon.xgUnknown===1);
  check("P2 perdas canonicas e bloco nao e perda",
    lus.perdas===1&&lus.roubos===2&&lus.perdasSemRemate===3&&lus.blocosSofridos===1&&
    mon.perdas===1&&mon.perdasSemRemate===1);
  check("P2 PACE simples/completo par na vitima",
    lus.paceSimples===6&&lus.paceCompleto===6&&mon.paceSimples===2&&mon.paceCompleto===2);
  const poss=HandballPossessions.stats(g);
  check("P2 posses reconciliam perdas/blocos/PACE/xG n",
    poss.MinhaEquipa.perdas===3&&poss.MinhaEquipa.blocosSofridos===1&&
    poss.MinhaEquipa.paceSimples===lus.paceSimples&&poss.MinhaEquipa.paceCompleto===lus.paceCompleto&&
    poss.MinhaEquipa.remates===2&&poss.MinhaEquipa.rematesComXg===2&&
    poss["Adversário"].perdas===1&&poss["Adversário"].remates===1&&poss["Adversário"].rematesComXg===0);
  const maria=Object.values(agg.players).find(x=>x.cipa==="C1");
  check("P2 atleta perdas/xG n/minutos",
    maria.goals===1&&maria.shots===2&&maria.xgShots===2&&maria.perdas===3&&maria.minutes===60&&maria.ratingKnown===true);
  const grs=Object.values(agg.goalkeepers);
  const grMonte=grs.find(x=>x.name==="GR Monte"),grSem=grs.find(x=>x.name==="GR não identificada");
  check("P2 GR identidade variantes fundidas e nao identificada explicita",
    grs.length===2&&grMonte.faced===2&&grMonte.saves===1&&grMonte.conceded===1&&
    grMonte.xgShots===2&&Math.abs(grMonte.pontosGR-101.21)<1e-9&&grMonte.minutes===30&&
    grSem.faced===1&&grSem.conceded===1&&grSem.xgShots===0&&grSem.pontosGR===null&&grSem.identified===false);
  check("P2 GR sem xG conhecido sem pontos inventados",
    goalkeeperRatingBreakdown({xgFaced:0,conceded:1,concededKnownXg:0,xgShots:0,faced:1,minutes:60}).pontosGR===null);
  const sub={...g,id:"p2sub",escalao:"Sub18 Feminino"};
  const mixed=HandballFase4.aggregateGames([g,sub,{...g,id:"p2unf",finished:false},{...g,id:"p2test",teste:true}]);
  const c1rows=Object.values(mixed.players).filter(x=>x.cipa==="C1");
  check("P2 acumulado exclui TESTE/por terminar e nao funde escaloes",
    mixed.scope.gamesIncluded===2&&mixed.scope.excludedTest===1&&mixed.scope.excludedUnfinished===1&&
    mixed.scope.mixedEscalao===true&&c1rows.length===2&&c1rows.every(x=>x.goals===1)&&
    mixed.players["C1"]===undefined);
  const seniorOnly=HandballFase4.aggregateGames([g,sub],{escalao:"Sénior Feminino"});
  check("P2 filtro escalao isola senior",
    seniorOnly.scope.gamesIncluded===1&&Object.values(seniorOnly.players).filter(x=>x.cipa==="C1").length===1);
  check("P2 PlusMinus amostra 5min+10posses",
    HandballPlusMinus.MIN_RANK_SEC===300&&HandballPlusMinus.MIN_RANK_POSSESSIONS===10);
}

// ---- Prioridade 3: update/guardado/conflito/restore/duplicados/CIPA ----
{
  const S=HandballDeviceSafety;
  const writer=(id,revision=44)=>S.makeWriter({deviceId:id,deviceName:id,role:"live",revision,appVersion:"v8.74.0"});
  const summary=(extra={})=>({revision:44,games:10,realGames:10,testGames:0,events:1939,realEvents:1939,
    atletas:44,treinos:0,equipas:31,deletedGames:0,deletedAtletas:0,deletedTreinos:0,
    fapEscaloes:2,fapEquipas:16,fapAtletas:273,fapCalendario:120,fapBoletins:70,
    posjogoJogos:0,posjogoCortes:0,posjogoSelecoes:0,posjogoCortesApagados:0,posjogoSelecoesApagadas:0,
    checksum:"aaa",manifestChecksum:"mmm",fapChecksum:"fff",posjogoChecksum:"ppp",
    lastWriter:writer("ipad"),...extra});
  const assess=(remote,localPending=false)=>S.assessSyncSafety({
    role:"live",local:summary(),remote,known:summary(),knownRevision:44,
    everSynced:true,confirmationMatches:true,localPending,deviceId:"ipad"});
  check("P3 mesma revisao identica nao conflita",
    !assess(summary()).conflict&&assess(summary()).strongConfirmations.length===0);
  const byChecksum=assess(summary({manifestChecksum:"outro"}));
  check("P3 mesma revisao checksum diferente conflito forte",
    byChecksum.conflict.sameRevision&&byChecksum.conflict.differences.includes("manifestChecksum")&&
    byChecksum.strongConfirmations.some(x=>x.includes("mesma revisão 44")));
  const byCounts=assess(summary({realEvents:1940,events:1940}),true);
  check("P3 mesma revisao contagens diferentes com pendentes conflito",
    byCounts.conflict.sameRevision&&byCounts.conflict.localPending&&
    byCounts.conflict.differences.some(x=>x.startsWith("realEvents")));
  const byWriter=assess(summary({lastWriter:writer("mac")}));
  check("P3 mesma revisao escritor diferente conflito",
    byWriter.conflict.sameRevision&&byWriter.conflict.differences.includes("escritor"));
  const src=f=>DOMAIN_SRC[f]?domainSrc(f):fs.readFileSync(new URL("./app/js/"+f,import.meta.url),"utf8");
  const vig=src("atualizar.js"),boot=src("10-main-boot.mjs"),sw=fs.readFileSync(new URL("./app/sw.js",import.meta.url),"utf8");
  check("P3 update vigilante/boot/SW nunca jogo activo",
    vig.includes("function deferForActiveGame")&&vig.includes("activeGame()) { deferForActiveGame(target); return; }")&&
    boot.includes("hasActiveUnfinishedGame()")&&boot.includes("activeGameState()")&&
    boot.includes("emergencia-stale-reparada")&&
    boot.includes("a gravação local falhou após repetir")&&
    !boot.includes("gravação local por confirmar ou jogo activo")&&
    boot.includes("confirmLocalSaveForUpdate()")&&
    boot.includes("HM_SKIP_WAITING")&&sw.includes("HM_SKIP_WAITING")&&
    sw.includes("Reter a cache imediatamente anterior")&&!sw.includes("await self.skipWaiting();\n  })());\nself.addEventListener(\"activate\""));
  const storeSrc=src("02-store-migracao.mjs");
  check("P3 guardado so apos IndexedDB por geracao",
    storeSrc.includes('setSaveStatus("a-guardar",generation,emergencyOk)')&&
    storeSrc.includes('setSaveStatus("guardado",useGeneration,true)')&&
    storeSrc.includes("só emergência local — IndexedDB não confirmou")&&
    storeSrc.includes("async function flushLocalSave()")&&
    storeSrc.includes("sem-alteracoes-indexeddb-confirmado")&&
    storeSrc.includes("indexeddb-meta-antiga")&&storeSrc.includes("retries++>=2")&&
    !storeSrc.includes('el.textContent="✓ guardado "+new Date()'));
  const driveSrc=src("09-drive.mjs"),syncSrc=src("09b-drive-merge-sync.mjs");
  check("P3 duplicados Drive alarme sem escolher recente",
    driveSrc.includes("duplicateCloudError")&&driveSrc.includes("não escolhe o mais recente")&&
    !driveSrc.includes("fica o mais recente"));
  check("P3 restore validado posjogo snapshot confirmado",
    driveSrc.includes("function validateRestoreStore")&&driveSrc.includes("posjogoJogos")&&
    driveSrc.includes("await snapshotBeforeRestore()")&&driveSrc.includes("await flushLocalSave()")&&
    syncSrc.includes("await restoreStore(data,\"a base de dados importada\")"));
  check("P3 canonica reverificada antes manifesto/central",
    syncSrc.includes("canonicalSnapshot")&&syncSrc.includes("assertBeforeManifest")&&
    syncSrc.includes("mesma revisão")&&syncSrc.includes("drive-concurrent-write")&&
    syncSrc.includes("v3-sem-cipa:"));
}
// ---- Prioridade 5: rankings/percentis honestos, mapas, ordenacao ----
{
  check("P5 limiares serios ranking percentil GR finalizacao PM",
    SAMPLE_RULES.rankingMinutes===120&&SAMPLE_RULES.rankingPoolMin===5&&
    SAMPLE_RULES.percentilePoolMin===10&&SAMPLE_RULES.finishingShots===20&&
    SAMPLE_RULES.plusMinusSeconds===3600&&SAMPLE_RULES.goalkeeperFaced===30);
  const one=zoneRateStyle(1,1),many=zoneRateStyle(18,20),zero=zoneRateStyle(0,20);
  check("P5 mapa 1/1 nao parece 18/20 cor encolhida amostra",
    one.rate===1&&many.rate===0.9&&one.adjustedRate<many.adjustedRate&&
    one.confidence<many.confidence&&one.bg!==many.bg&&
    one.sample==="amostra muito pequena"&&many.sample==="amostra utilizável"&&
    zero.adjustedRate>0&&zoneRateStyle(0,0).rate===null);
  const rows=[
    {name:"Sem minutos volume",rating:6.5,ratingKnown:false,minutes:0,confidence:0,ptsAbsolute:130,events:30},
    {name:"Jogou mal",rating:5.1,ratingKnown:true,minutes:60,confidence:0.67,ptsAbsolute:82,events:20},
    {name:"Jogou bem",rating:7.2,ratingKnown:true,minutes:60,confidence:0.67,ptsAbsolute:118,events:20}
  ].sort(compareRatingRows);
  check("P5 rating sem minutos nunca acima de quem jogou mal",
    rows.map(x=>x.name).join("|")==="Jogou bem|Jogou mal|Sem minutos volume");
  const grs=[
    {name:"GR sem minutos",rating:6.5,ratingKnown:false,minutes:0,confidence:0,faced:40,saves:20},
    {name:"GR fraca com minutos",rating:5.4,ratingKnown:true,minutes:60,confidence:0.5,faced:25,saves:5}
  ].sort(compareGoalkeeperRows);
  check("P5 GR sem minutos nunca acima de GR com leitura",
    grs[0].name==="GR fraca com minutos");
  const profileSrc=domainSrc("04-jogos-equipas-perfis.mjs");
  check("P5 perfil competicao cobertura FAP empates posicao GR nao identificada",
    profileSrc.includes("rankingGames=scopeGames.filter")&&
    profileSrc.includes("Cobertura do ranking (Dados obtidos)")&&
    profileSrc.includes("Ranking FAP golos")&&profileSrc.includes("empatado")&&
    profileSrc.includes("posição conhecida em")&&
    profileSrc.includes("fora do denominador")&&
    !profileSrc.includes("todas as GR do escalão/época")&&
    !profileSrc.includes("mínimo 30 min"));
}
// Etapas 1-3 gestao: denominadores, excepcao, FAP, disponibilidade,
// carga somada com detalhe, copia sessao idempotente sem realizado.
{
  const { HandballGestao } = await import("./app/js/39-gestao.mjs?v=v8.183.0");
  const G = HandballGestao;
  const ev = {id:"ev1",type:"treino",title:"Treino",season:"2026-27",
    escalao:"Sénior Feminino",teamName:"Lusitano",date:"2026-12-29",
    participants:[
      {cipa:"1",numero:7,nome:"Ana Um",convocada:true,presenca:"ausente",motivoTipo:"lesao"},
      {cipa:"2",numero:8,nome:"Bia Dois",convocada:true,intencao:"nao-respondeu",presenca:"ausente",motivoTipo:"injustificada"},
      {cipa:"3",numero:9,nome:"Cid Tres",convocada:true,intencao:"confirmou",presenca:"presente",minutos:60,rpe:7}]};
  const occ = G.gestaoOccurrences({gestao:{events:[ev]}},"2026-12-29","2026-12-29")[0];
  check("gestao sem intencao e sem-registo fora denominador",
    occ.participants[0].intencao==="sem-registo" &&
    occ.counts.intencaoDenominador===2 && occ.counts.presencaDenominador===3);
  check("gestao ausencia lesao justificada e injustificada separadas",
    occ.counts.ausenteLesao===1 && occ.counts.ausenteJustificada===1 &&
    occ.counts.ausenteInjustificada===1);
  check("gestao export omite detalhe saude",
    !G.gestaoConvocatoriaText(occ).toLowerCase().includes("lesao") &&
    G.gestaoConvocatoriaText(occ).includes("ausência justificada"));
  const serie = {id:"s1",type:"treino",title:"Serie",season:"2026-27",
    escalao:"Sénior Feminino",teamName:"Lusitano",date:"2026-12-28",
    recurrence:{freq:"semanal",until:"2027-01-18"},
    exceptions:{"2027-01-04":{cancelled:false,overrides:{type:"reuniao",
      teamName:"Lusitano B",tags:["video"],attachments:[{name:"a.pdf"}],
      location:"",fapRef:"fap:x"},participants:[]}},participants:[]};
  const exOcc = G.gestaoOccurrences({gestao:{events:[serie]}},
    "2027-01-04","2027-01-04")[0];
  check("gestao excepcao preserva tipo equipa tags anexos fapRef e limpa local",
    exOcc.type==="reuniao" && exOcc.teamName==="Lusitano B" &&
    exOcc.tags.join()==="video" && exOcc.attachments.length===1 &&
    exOcc.location==="" && exOcc.fapRef==="fap:x" && !!exOcc.teamEntityId);
  const storeFap = {gestao:{events:[{id:"overlay",type:"jogo",title:"Lusitano x Monte",
      season:"2026-27",escalao:"Sénior Feminino",teamName:"Lusitano",
      date:"2027-01-09",fapRef:"fap:1",participants:ev.participants}]},
    fap:{escaloes:{senior:{calendario:[{data:"2027-01-09",casa:"Lusitano",fora:"Monte"}],
      jogos:[{data:"2027-01-09",casa:"Lusitano",fora:"Monte",golosCasa:20,golosFora:18}]}}}};
  const fapOcc = G.gestaoOccurrences(storeFap,"2027-01-09","2027-01-09",{includeFap:true});
  const fapNo = G.gestaoOccurrences(storeFap,"2027-01-09","2027-01-09",{includeFap:false});
  check("gestao FAP calendario+jogos uma ocorrencia e overlay nao duplica sem FAP",
    fapOcc.length===1 && fapNo.length===0);
  const storeAvail = {gestao:{availability:[
    {id:"av1",kind:"episodio",escalao:"Sub18 Feminino",teamName:"Lusitano",
     nome:"Ana Um",numero:7,status:"indisponivel",start:"2026-12-20",date:"2026-12-20"},
    {id:"av2",kind:"episodio",escalao:"Sénior Feminino",teamName:"Lusitano",
     cipa:"1",nome:"Ana Um",numero:7,status:"limitada",start:"2026-12-21",date:"2026-12-21"}]},
    recuperacao:{records:[{cipa:"1",nome:"Ana Um",date:"2026-12-28",
      readiness:"nao-pronta"}]}};
  const avail = G.gestaoAvailabilityStatus(storeAvail,"1",
    "Sénior Feminino","","2026-12-29",{cipa:"1",nome:"Ana Um",numero:7});
  check("disponibilidade severidade outro escalao vence e sem CIPA casa nome numero",
    avail.status==="indisponivel" && avail.byEscalao.length===2 &&
    avail.recovery?.status==="limitada" && avail.noReturnDate===true);
  const storeLoad = {gestao:{events:[
      {id:"e18",type:"treino",title:"T18",season:"2026-27",escalao:"Sub18 Feminino",
       teamName:"Lusitano",date:"2026-12-27",participants:[
         {cipa:"1",numero:7,nome:"Ana Um",convocada:true,presenca:"presente",minutos:50,rpe:6}]}],
      sessions:[{id:"sess1",kind:"sessao",escalao:"Sénior Feminino",teamName:"Lusitano",
        date:"2026-12-28",status:"fechado",participants:[
          {cipa:"1",numero:7,nome:"Ana Um",convocada:true,presenca:"presente",minutos:40,rpe:null}]}]},
    treinos:[{id:"tr1",date:"2026-12-26",escalao:"Sénior Feminino",teamName:"Lusitano",
      durationMin:60,presencas:[{cipa:"1",numero:7,nome:"Ana Um",presente:true,carga:null,duracaoMin:60}]}],
    games:[]};
  const load = G.gestaoAthleteLoad(storeLoad,{cipa:"1",nome:"Ana Um",numero:7},
    {today:"2026-12-29",days:28});
  check("carga atleta soma escaloes com detalhe e RPE denominador",
    load.total.totalMinutes===150 && load.byEscalao.length===2 &&
    load.total.rpeKnown===1 && load.total.rpeDenominator===3);
  const source = {id:"sess9",kind:"sessao",escalao:"Sénior Feminino",
    teamName:"Lusitano",date:"2026-12-28",status:"fechado",eventId:"ev1",
    trainingId:"tr1",attachTo:"evento:ev1",actual:{durationMin:40},
    blocks:"tecnica | passe | 20 | 7 | feito | 18 | 8",
    participants:ev.participants};
  const copy1 = G.gestaoSessionCopy(source,{date:"2027-01-05",copyKey:"teste:1"});
  const copy2 = G.gestaoSessionCopy(source,{date:"2027-01-05",copyKey:"teste:1"});
  check("copia sessao idempotente sem realizado nem ligacoes",
    copy1.id===copy2.id && !copy1.actual && !copy1.eventId && !copy1.trainingId &&
    copy1.blocks.includes("planeado") &&
    copy1.participants.every(p=>p.intencao==="sem-registo"&&p.rpe==null));
  const rec = G.normalizeGestaoRecord({id:"r1",kind:"sessao",
    escalao:"Sénior Feminino",teamName:"Lusitano",date:"2026-12-29",title:"S"});
  check("registo gestao sai com teamEntityId e epoca derivada",
    !!rec.teamEntityId && rec.season==="2026-27");
  const week = G.gestaoWeekSummary({gestao:{events:[{...ev,id:"futuro",
    date:"2027-01-20"}]}},"Sénior Feminino","2026-12-29");
  check("coach gestao proximo alem da semana", week.next.length===1 &&
    week.next[0].date==="2027-01-20");
}

// Analise de video v8.175.0: ancoras/relogio, fora agregado proprio,
// dentro scouting/tendencias, fragmentos so metadados (sem video).
{
  check("analise video relogio ancora clamp partes",
    analiseClockPartSec(180,60)===120 && analiseClockPartSec(30,60)===0 &&
    analiseClockPartSec(9999,60)===1800 && analiseClockPartSec(180,null)===null);
  const avGeo=clampAvPopupGeometry({width:2000,left:5000,top:5000},{width:1280,height:800});
  const avMsg=avVideoBusMessage("sessao","detached","state",{videoSec:200},7);
  check("analise video popup geometria clamp bus duas janelas",
    AV_VIDEO_MODES.join("|")==="normal|popup|detached"&&
    avGeo.width===960&&avGeo.left<=312&&avGeo.top>=8&&
    isAvVideoBusMessage(avMsg,"sessao","detached")&&
    !isAvVideoBusMessage(avMsg,"outra","detached")&&
    !isAvVideoBusMessage(avMsg,"sessao","main"));
  check("analise video timestamp evento por ancora parte",
    analiseEventVideoSecond(60,1,120)===180 &&
    analiseEventVideoSecond(3300,2,1920)===3420 &&
    analiseEventVideoSecond(null,1,120)===null);
  const avGame={id:"av1",date:"2026-12-20",season:"2026-27",escalao:"Sénior Feminino",
    teamName:"Equipa Beta",oppName:"Equipa Gama",finished:true,analiseVideo:true,
    analise:{estado:"terminada",pausarAoRegistar:true,velocidade:1},
    rosters:{MinhaEquipa:[[7,"Beta Um","AVB7"]],"Adversário":[[9,"Gama Um","AVG9"]]},
    minutesByCourt:{MinhaEquipa:{AVB7:1800},"Adversário":{AVG9:1800}},
    events:[{id:"ave1",equipa:"MinhaEquipa",numero:7,jogadora:"Beta Um",cipa:"AVB7",
      resultado:"Golo",tipo:"Penetração",zona:"Centro",situacao:"Igualdade",
      t:120,parte:1,videoSegundo:180}]};
  check("analise video marcada listada",
    isAnaliseVideo(avGame) && analisesVideo({games:[avGame,{id:"x"}]}).length===1);
  const aggOwn=HandballFase4.aggregateGames([avGame]);
  const aggScout=HandballFase4.aggregateGames([avGame],{allowAnaliseVideo:true});
  check("analise video fora agregado proprio dentro scouting",
    aggOwn.scope.gamesIncluded===0 && aggOwn.scope.excludedAnalise===1 &&
    aggScout.scope.gamesIncluded===1 &&
    Object.values(aggScout.teams).find(t=>t.name==="Equipa Beta").goals===1);
  const avOwn={...avGame,id:"av-own",fpaGame:"1192 / 991",
    analise:{...avGame.analise,equipaTreinada:true,propria:true,
      fixtureKey:"fixture-own"}};
  const aggOwnVideo=HandballFase4.aggregateGames([avOwn]);
  const liveSame={...avGame,id:"live-same",analiseVideo:false,analise:undefined,
    fpaGame:"1192 / 991"};
  const aggNoDup=HandballFase4.aggregateGames([avOwn,liveSame]);
  check("analise equipa treinada conta propria sem live e nao duplica com live",
    aggOwnVideo.scope.gamesIncluded===1 &&
    Object.values(aggOwnVideo.teams).find(t=>t.name==="Equipa Beta").goals===1 &&
    aggNoDup.scope.gamesIncluded===1 && aggNoDup.scope.excludedAnalise===1 &&
    Object.values(aggNoDup.teams).find(t=>t.name==="Equipa Beta").goals===1);
  const avFixtureStore={fap:{escaloes:{senior:{label:"Sénior Feminino",
    epoca:"2026-27",competicao:"PO10",calendario:[
      {id:991,jogoNum:1192,data:"20/12/2026",hora:"18:00",jornada:"J09",
       casa:"Equipa Beta",fora:"Equipa Gama",golosCasa:24,golosFora:21,
       recinto:"Pavilhão Beta",faseNome:"Fase 1",zona:"Zona 2"},
      {id:992,data:"2026-12-20",hora:"20:00",jornada:"J09",
       casa:"Equipa Delta",fora:"Equipa Epsilon"}],
    jogos:[{id:991,jogoNum:1192,data:"2026-12-20",casa:"Equipa Beta",
      fora:"Equipa Gama"}]}}}};
  const avFixtures=ORG.calendarFixtureRows(avFixtureStore);
  check("calendario fixture rows dedupe data pt competicao fase chave",
    avFixtures.length===2&&avFixtures[0].data==="2026-12-20"&&
    avFixtures[0].season==="2026-27"&&avFixtures[0].competitionName==="PO10"&&
    avFixtures[0].phaseLabel==="Fase 1 · Zona 2"&&!!avFixtures[0].fixtureKey);
  check("analise video selector filtros pesquisa epoca escalao genero data competicao",
    filterCalendarFixtures(avFixtures,{search:"gama",season:"2026-27",
      escalaoBase:"Sénior",genero:"feminino",date:"2026-12-20",
      competition:avFixtures[0].competitionEntityId}).length===1&&
    filterCalendarFixtures(avFixtures,{search:"delta"}).length===1);
  const avFixtureGame={...avGame,id:"av-fixture",date:"2026-12-20",
    fpaGame:"1192 / 991",analise:{...avGame.analise,
      fixtureKey:avFixtures[0].fixtureKey,fonte:"calendario"}};
  check("analise video fixture existente reabre sem duplicar chave fpa equipas",
    analysisForCalendarFixture({games:[avFixtureGame]},avFixtures[0])?.id==="av-fixture"&&
    analysisForCalendarFixture({games:[{...avFixtureGame,analise:{}}]},
      avFixtures[0])?.id==="av-fixture"&&
    analysisForCalendarFixture({games:[avFixtureGame]},avFixtures[1])===null);
  check("analise video tendencias adversaria incluem terminada",
    HandballPlaybookTendencies.opponentTendenciesText([avGame],"Equipa Beta")
      .includes("1 jogo(s), 1 remates"));
  // Cartoes etapa 3: cobertura, TESTE fora, fluxo, evidencia clip.
  const kickGame={...avGame,id:"kick1",events:[
    ...avGame.events,
    {id:"ke2",equipa:"Adversário",numero:9,jogadora:"Gama Um",resultado:"Defesa",
      tipo:"Ponta",zona:"Esq",situacao:"Igualdade",t:240,parte:1,videoSegundo:300},
    {id:"ke3",equipa:"MinhaEquipa",numero:7,jogadora:"Beta Um",resultado:"Golo",
      situacao:"Igualdade",t:300,parte:1}]};
  const kickTeste={...kickGame,id:"kick-teste",teste:true};
  const kickHtml=HandballAnalysisCards.analysisCardsHtml({
    id:"teste-kick",labelA:"Equipa Beta",labelB:"Equipa Gama",
    games:[kickGame,kickTeste],
    aggA:{goals:2,shots:2,xg:1.2,xgShots:2,perdas:1,roubos:0,seteWon:0,
      blocosFeitos:0,roubosFeitos:0,excl:0,paceSimples:3},
    aggB:{goals:0,shots:1,xg:.4,xgShots:1,perdas:0,roubos:0,seteWon:0,
      blocosFeitos:0,roubosFeitos:0,excl:0,paceSimples:1},
    clipsByGame:{kick1:[{eventId:"ave1",eventIds:["ave1"],startSeconds:170}]},
    sideOf:(g,e)=>e.equipa==="MinhaEquipa"?0:1,
    urlFor:(g,sec)=>sec!=null?"https://www.youtube.com/watch?v=abc123XYZ09&t="+sec:""});
  check("cartoes kickoff comparacao heatmap fluxo evidencia zonas cobertura teste fora",
    kickHtml.includes("Comparação frente a frente")&&kickHtml.includes("Count")&&
    kickHtml.includes("Share")&&kickHtml.includes("diferença +2")&&
    kickHtml.includes("Heat map de remates")&&
    kickHtml.includes("2 de 3 remates mapeados")&&
    kickHtml.includes("1 sem tipo/zona fora do mapa")&&
    kickHtml.includes("Fluxo do jogo")&&kickHtml.includes("Diferença final +2")&&
    kickHtml.includes("Eventos-evidência")&&kickHtml.includes("3 de 3 eventos")&&
    kickHtml.includes("▶ Clip 2'50")&&kickHtml.includes("Zonas do campo")&&
    kickHtml.includes("Penetração Centro")&&!kickHtml.includes("donut"));
  const printCss=fs.readFileSync("app/css/app.css","utf8");
  const printMain=fs.readFileSync("app/js/main.mjs","utf8");
  check("print pdf a4 dedicado cartoes empilhados sem controlos alvo overlay painel",
    printCss.includes("@page{size:A4 portrait")&&
    printCss.includes("body.printOverlay #perfilOverlay")&&
    printCss.includes("body.printPanel #panel-campeonatos")&&
    printCss.includes("body.printPanel #panel-analise-video")&&
    printCss.includes(".kickGrid{display:block")&&
    printCss.includes(".goalConsultFilters,.goalZoneChips")&&
    printCss.includes("counter(page)")&&
    printMain.includes('addEventListener("beforeprint",preparePrint)')); 
  const printSurfaces=["app/js/04b-perfil-atleta.mjs","app/js/04c-perfil-equipa.mjs",
    "app/js/04d-jogo-terminado.mjs","app/js/43-campeonatos.mjs","app/index.html"]
    .map(f=>fs.readFileSync(f,"utf8"));
  check("print pdf directo clube atleta campeonato jogo ao vivo consulta ambito",
    printSurfaces.every(x=>x.includes('data-action="print"'))&&
    printSurfaces[4].split('data-action="print"').length-1===5&&
    printSurfaces[3].includes("printContext")&&printSurfaces[3].includes("Âmbito actual")&&
    printCss.includes("body.printLive #panel-live")&&
    printCss.includes('.liveView:not([hidden]):not([data-live-panel="recolha"])')&&
    printMain.includes("ctx.game.clockStart")&&
    printMain.includes("Pausa o relógio antes de gerar o PDF Ao vivo"));
  check("pdf campeonato identidade unica ambito cartoes tendencias fap resumo sem duplicacoes",
    printSurfaces[3].includes("teamKeyOf")&&printSurfaces[3].includes("sameTeamName(g.teamName, kickTeam)")&&
    printSurfaces[3].includes("trendAlias")&&printSurfaces[3].includes("fapCalendarSummary")&&
    printCss.includes("#panel-campeonatos .fapCalendarFull")&&
    printCss.includes(".athleteDeleteHelp")&&printCss.includes(".athleteTopKpis")&&
    printCss.includes('.tcMetric:is([data-metric="Jogos"]')&&
    printSurfaces[0].includes("clipsUnicos"));
  const pdfPremium=fs.readFileSync("app/js/49-pdf-premium.mjs","utf8");
  check("pdf premium capa resumo executivo apendices sem despejo ecra",
    pdfPremium.includes("pdfCover")&&pdfPremium.includes("Resumo executivo")&&
    pdfPremium.includes("Apêndice · fonte oficial")&&pdfPremium.includes("seenKpi")&&
    pdfPremium.includes("Tabela curta: primeiras 12 de")&&
    printCss.includes("body.printPremium #hmPrintPremium")&&
    printCss.includes(".pdfCover{")&&printMain.includes("buildPremiumPrint")&&
    printMain.includes("afterprint"));
  const avStore={games:[avGame],atletas:{},treinos:[],deletedGames:{},
    deletedTreinos:{},deletedAtletas:{},equipas:[],fap:null,
    activeAnalysisId:"av1",
    posjogo:{games:{av1:{videoUrl:"https://www.youtube.com/watch?v=abc123XYZ09",
      videoOffsets:{1:60,2:3300},videoOffsetDefined:{1:true,2:true},clips:{}}}}};
  const avBuilt=await HandballFragments.buildFragments(avStore,7);
  const avKeys=avBuilt.fragments.map(f=>f.kind);
  const avMeta=avBuilt.fragments.find(f=>f.kind==="meta");
  check("analise video fragmentos jogo posjogo sem lock local nem video",
    avKeys.includes("jogo") && avKeys.includes("posjogo") &&
    !("activeAnalysisId" in (avMeta?.data||{})) &&
    avBuilt.fragments.every(f=>!/\.mp4|videoFile|blob:/i.test(f.content)));
}
console.log(`${n}/${n} testes core OK (com P0+P2+P3+P5)`);
