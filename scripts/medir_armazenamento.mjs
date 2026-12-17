// Medicao simulada etapa 7: escrita integral antiga vs incremental.
// Sem dados reais/embebidos: jogos/eventos sinteticos genericos.
import { HandballLocalStorage } from "../app/js/02b-armazenamento-local.mjs";
function makeStore(games,eventsPerGame,fapBytes){
  const gs=[];
  for(let gi=0;gi<games;gi++){
    const events=[];
    for(let ei=0;ei<eventsPerGame;ei++)events.push({id:"e"+gi+"-"+ei,t:ei*15,parte:ei<eventsPerGame/2?1:2,
      equipa:ei%2?"Adversário":"MinhaEquipa",numero:11,jogadora:"Jogadora Um",resultado:ei%3?"Golo":"Defesa",
      tipo:"Penetração",zona:"Centro",situacao:"Igualdade",schemaVersion:1,origem:"app",confiancaScore:0.95});
    gs.push({id:"g"+gi,date:"2026-12-12",season:"2026-27",escalao:"Sénior Feminino",
      teamName:"Equipa A",oppName:"Equipa B",competition:"Campeonato",jornada:"J01",
      updatedAt:"2026-12-17T10:00:00.000Z",finished:gi>0,events,
      rosters:{MinhaEquipa:[[11,"Jogadora Um"]],"Adversário":[[10,"Jogadora Tres"]]}});
  }
  return {games:gs,current:"g0",activeGameId:"g0",atletas:{},treinos:[],
    fap:{escaloes:{senior:{texto:"x".repeat(fapBytes)}}},minhaEquipa:"Equipa A",
    localRevision:1,storageVersion:2};
}
function timeit(fn,reps){
  const t0=performance.now();let out;
  for(let i=0;i<reps;i++)out=fn();
  return {ms:(performance.now()-t0)/reps,out};
}
for(const [label,games,events,fap] of [
  ["actual simulada 8 jogos/1539 eventos/FAP~400KB",8,192,400000],
  ["grande 100 jogos/20000 eventos/FAP~2MB",100,200,2000000]]){
  const store=makeStore(games,events,fap);
  store.games[0].events=store.games[0].events.slice(0,games===8?195:200);
  const m=HandballLocalStorage.measureWrite(store,"g0");
  const full=timeit(()=>JSON.stringify(store),20);
  const inc=timeit(()=>JSON.stringify({settings:HandballLocalStorage.settingsFromStore(store),game:store.games[0]}),20);
  console.log(label);
  console.log("  integral antiga: "+m.fullBytes+" bytes, "+full.ms.toFixed(2)+" ms serializar");
  console.log("  incremental/emergencia: "+m.incrementalBytes+" bytes, "+inc.ms.toFixed(2)+
    " ms serializar, "+(m.ratio*100).toFixed(1)+"% dos bytes");
}
