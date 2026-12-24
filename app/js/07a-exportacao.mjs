// handball_muse dominio drive: 07a-exportacao.mjs (etapa 4, extraido de 07-export-drive-config.mjs sem mudar comportamento).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.120.0";
import { escHtml, resultLabel, isYouthEscalao, sanitizeVideoUrl, semAcentos, xgOf , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.120.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.120.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.120.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.120.0";
// Prioridade 6: APIs pos-jogo lazy (24-30), resolvidas em ctx so depois
// de abrir a aba Video. Proxy falha visivelmente se usado antes disso.
/** @type {(name: string) => any} */ const lazyPostgameApi = name => new Proxy({}, {
  get(_target, prop) {
    const api = ctx[name];
    if (!api) throw new Error("Modulo pos-jogo nao carregado: " + name);
    const value = api[prop];
    return typeof value === "function" ? value.bind(api) : value;
  }
});
const HandballAutomaticClips = lazyPostgameApi("HandballAutomaticClips");
const HandballClipReview = lazyPostgameApi("HandballClipReview");
const HandballClipExport = lazyPostgameApi("HandballClipExport");
const HandballClipConsultation = lazyPostgameApi("HandballClipConsultation");
const HandballLocalAnalysis = lazyPostgameApi("HandballLocalAnalysis");
const HandballAiPoc = lazyPostgameApi("HandballAiPoc");
const HandballTrackingPoc = lazyPostgameApi("HandballTrackingPoc");
const HandballVideoTabs = lazyPostgameApi("HandballVideoTabs");
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const cloudGamePath = (...args) => callModule("cloudGamePath", ...args);
const fmtClock = (...args) => callModule("fmtClock", ...args);
const normalizeGameKeys = (...args) => callModule("normalizeGameKeys", ...args);
const save = (...args) => callModule("save", ...args);
const renderCloud = (...args) => callModule("renderCloud", ...args);
const setTab = (...args) => callModule("setTab", ...args);
// handball_muse modulo 07-export-drive-config.js - Exportacao CSV/JSON e configuracao Drive guardada no aparelho.
// __HM_BODY__
export function download(name, content, type){
  const a = document.createElement("a");
  const url=URL.createObjectURL(new Blob([content],{type}));
  a.href = url; a.download = String(name||"ficheiro").replace(/[\\/:*?"<>|]/g,"-");
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000); }
export const gameFileBase = () => "muse_andebol_"+String(ctx.game.date||"").replace(/[^0-9-]/g,"")+"_"+semAcentos(ctx.game.name).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
// CSV sem CIPA (identificador oculto nunca sai em exportacao/derivado) e
// com escape RFC4180 + neutralizacao de formula injection (=,+,-,@,|,%).
export function csvField(value){
  if(value==null) return "";
  if(typeof value==="number") return Number.isFinite(value)?String(value):"";
  let s=String(value);
  if(/^\s*[=+\-@|%]/.test(s)||/^[\t\r]/.test(s)) s="'"+s;
  return /[",\r\n]/.test(s) ? '"'+s.replace(/"/g,'""')+'"' : s;
}
export function derivedCipaMap(g){
  const map=new Map();
  const add=(cipa,name)=>{
    const key=String(cipa||"").trim();
    if(!key)return;
    const label=String(name||"").trim();
    if(!map.has(key)||(!map.get(key)&&label))map.set(key,label);
  };
  Object.entries(ctx.store&&ctx.store.atletas||{}).forEach(([cipa,a])=>
    add(cipa,a&&(a.nomeCurto||a.nome||a.nomeCompleto)));
  Object.keys(ctx.store&&ctx.store.deletedAtletas||{}).forEach(cipa=>add(cipa,""));
  Object.values(g&&g.rosters||{}).forEach(roster=>(roster||[]).forEach(pl=>{
    if(Array.isArray(pl))add(pl[2],pl[1]);
    else if(pl&&typeof pl==="object")add(pl.cipa,pl.nome||pl.name);
  }));
  (g&&g.events||[]).forEach(e=>{
    add(e.cipa,e.jogadora); add(e.contraparteCipa,e.contraparteJogadora);
    add(e.grCipa,e.gr); add(e.grAdvCipa,e.grAdv);
  });
  if(g&&g.focusPlayer)add(g.focusPlayer.cipa,g.focusPlayer.nome||g.focusPlayer.jogadora);
  Object.keys(g&&g.minutesByCipa||{}).forEach(cipa=>add(cipa,""));
  const structural=[];
  Object.values(g&&g.minutesByCourt||{}).forEach(m=>structural.push(...Object.keys(m||{})));
  structural.push(...(g&&g.onCourt||[]));
  Object.values(g&&g.onCourtByTeam||{}).forEach(list=>structural.push(...(list||[])));
  (g&&g.lineupStints||[]).forEach(st=>structural.push(...(st.jogadoras||[])));
  (g&&g.events||[]).forEach(e=>Object.values(e.lineups||{}).forEach(list=>structural.push(...(list||[]))));
  structural.forEach(key=>{
    const value=String(key||"");
    if(/^[0-9]{4,}$/.test(value))add(value,"");
  });
  return map;
}
export function derivedCipaLabel(map,cipa){
  const label=map.get(String(cipa));
  return label||"jogadora sem nome";
}
export function sanitizeDerivedValue(value,map,seen){
  map=map||new Map(); seen=seen||new WeakSet();
  if(typeof value==="string"){
    if(map.has(value))return derivedCipaLabel(map,value);
    // URLs/paths com CIPA conhecido (ex.: foto FPA) nao saem derivados.
    for(const cipa of map.keys()){
      if(cipa&&value.includes(cipa))return "";
    }
    return value;
  }
  if(!value||typeof value!=="object")return value;
  if(seen.has(value))return null;
  seen.add(value);
  if(Array.isArray(value)){
    // Plantel [numero,nome,cipa] -> [numero,nome]. Outras listas de
    // chaves CIPA (sete/lineups) viram nomes, nunca identificadores.
    const isRosterRow=value.length>=3&&Number.isFinite(Number(value[0]))&&
      typeof value[1]==="string"&&map.has(String(value[2]));
    const source=isRosterRow?value.slice(0,2):value;
    return source.map(v=>sanitizeDerivedValue(v,map,seen));
  }
  const out={};
  Object.entries(value).forEach(([key,v])=>{
    const norm=key.toLowerCase().replace(/[^a-z0-9]/g,"");
    if((norm.includes("cipa")&&key!=="minutesByCipa")||
       ["videolocal","derivedkey","derivedrevision",
      "drivesavedat","fotourl"].includes(norm))return;
    let outKey=key;
    if(map.has(key))outKey=derivedCipaLabel(map,key);
    if(outKey==="minutesByCipa")outKey="minutesByJogadora";
    // Colisoes de nomes nao podem apagar minutos de outra jogadora.
    if(Object.prototype.hasOwnProperty.call(out,outKey)){
      let n=2; while(Object.prototype.hasOwnProperty.call(out,outKey+" ("+n+")"))n++;
      outKey=outKey+" ("+n+")";
    }
    out[outKey]=sanitizeDerivedValue(v,map,seen);
  });
  return out;
}
export function assertDerivedNoCipa(text,g,label){
  const map=derivedCipaMap(g);
  const body=String(text||"");
  const leaked=[...map.keys()].filter(cipa=>cipa&&body.includes(cipa));
  if(leaked.length||/"[^"]*cipa[^"]*"\s*:/i.test(body)||/(^|,)cipa(,|$)/im.test(body))
    throw new Error("Derivado "+(label||"")+" bloqueado: contem CIPA/identificador oculto. Nada foi gravado nesse derivado.");
  return true;
}
export function csvContent(g){ g=g||ctx.game;
  const map=derivedCipaMap(g);
  const clean=value=>{
    if(typeof value==="string"&&(map.has(value)||[...map.keys()].some(c=>c&&value.includes(c))))
      return derivedCipaLabel(map,value);
    return value;
  };
  const head = "segundos,minuto,parte,equipa,numero,jogadora,resultado,tipo,zona,zona_baliza,jogada,jogada_id,jogada_variante_id,jogada_fase,jogada_sistema,jogada_equipa,situacao,sistema_defensivo,gr_minha_equipa,gr_adversario,contraparte_equipa,contraparte_numero,contraparte_jogadora,contraparte_papel,xg\n";
  const body = (g.events||[]).map(e => [e.t,Number.isFinite(Number(e.t))?Math.floor(Number(e.t)/60):"",e.parte??"",e.equipa,e.numero??"",clean(e.jogadora??""),
    e.resultado,e.tipo??"",e.zona??"",e.zonaBaliza??"",e.jogada??"",e.jogadaId??"",e.jogadaVarianteId??"",e.jogadaFase??"",e.jogadaSistema??"",e.jogadaEquipa??"",e.situacao,e.sistemaDefensivo??"",clean(e.gr??""),clean(e.grAdv??""),e.contraparteEquipa??"",e.contraparteNumero??"",clean(e.contraparteJogadora??""),e.contrapartePapel??"",xgOf(e)??""]
    .map(csvField).join(",")).join("\n");
  const csv=head+body;
  assertDerivedNoCipa(csv,g,"eventos.csv");
  return csv;
}
export const jsonContent = g => { g=g||ctx.game;
  const map=derivedCipaMap(g);
  const json=JSON.stringify(Object.assign({},sanitizeDerivedValue(g,map),{
    _meta:{fonteCanonica:"handballmuse/00 - Base de Dados/handball_muse_base_dados.json",
      derivadoEm:new Date().toISOString(), revisaoBase:ctx.driveConfig.lastRevision||null,
      caminhoDrive:"handballmuse/"+cloudGamePath(g).join("/")}
  }));
  assertDerivedNoCipa(json,g,"jogo.json");
  return json;
};
$("exportBtn").onclick = () => download(gameFileBase()+".csv", csvContent(), "text/csv");
$("jsonBtn").onclick = () => download(gameFileBase()+".json", jsonContent(), "application/json");

export const api = registerModule("07a-exportacao.mjs", { download, gameFileBase, csvContent, csvField, sanitizeDerivedValue, assertDerivedNoCipa, jsonContent }, "drive");
