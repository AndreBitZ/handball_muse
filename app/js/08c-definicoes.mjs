// handball_muse dominio definicoes: 08c-definicoes.mjs (etapa 4, extraido de 08-tabs-consulta.mjs sem mudar comportamento).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule, tryCallModule } from "./contexto.mjs?v=v8.104.0";
import { normalizeEscalao, officialKeyForEscalao, captureFormState, restoreFormState } from "./00f-ecra-escalao.mjs?v=v8.104.0";
import {APP_VERSION, COMPETITIONS, ESCALOES, SHOT_RESULTS, safeHttpUrl, safeImageUrl, seasonOf, semAcentos, slugId, xgOf, escHtml, clearPhotoCacheAll, isAnnulledEvent , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.104.0";
import { HandballFase4 } from "./14-fase4-core.mjs?v=v8.104.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.104.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.104.0";
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const classifyGame = (...args) => callModule("classifyGame", ...args);
const download = (...args) => callModule("download", ...args);
const emptyUnfinishedGames = (...args) => callModule("emptyUnfinishedGames", ...args);
const deleteEmptyGame = (...args) => callModule("deleteEmptyGame", ...args);
const newGame = (...args) => callModule("newGame", ...args);
const nomeCurto = (...args) => callModule("nomeCurto", ...args);
const pointsOf = (...args) => callModule("pointsOf", ...args);
const realGames = (...args) => callModule("realGames", ...args);
const render = (...args) => callModule("render", ...args);
const renderCloud = (...args) => callModule("renderCloud", ...args);
const renderTabs = (...args) => callModule("renderTabs", ...args);
const renderVoicePanel = (...args) => callModule("renderVoicePanel", ...args);
const restoreStore = (...args) => callModule("restoreStore", ...args);
const save = (...args) => callModule("save", ...args);
const setTab = (...args) => callModule("setTab", ...args);
const dashboardHtml = (...args) => callModule("dashboardHtml", ...args);
// logoEquipaUrl vive no modulo lazy de relatorios: Hoje nao pode crashar
// nem esperar por ele. Fallback local no FAP ja adoptado/cache do fim de
// semana; sem logo, iniciais. Escalao normalizado (Senior -> Sénior).
const logoEquipaUrl = (name, escalao) => {
  const esc = normalizeEscalao(escalao);
  const fromLazy = tryCallModule("logoEquipaUrl", null, name, esc);
  if (fromLazy) return fromLazy;
  const key = officialKeyForEscalao(esc);
  const escFap = key && ctx.store && ctx.store.fap && ctx.store.fap.escaloes
    ? ctx.store.fap.escaloes[key] : null;
  const match = escFap ? HandballIdentity.matchTeamIdentity(name, escFap.equipas || []).match : null;
  if (match && match.logoUrl) return match.logoUrl;
  const created = (ctx.store && ctx.store.equipas || []).find(t =>
    normalizeEscalao(t.escalao) === esc && HandballIdentity.sameTeamIdentity(t.name, name) &&
    (t.logoUrl || t.logo));
  return created ? (created.logoUrl || created.logo) : null;
};
const localIsoDate = (d = new Date()) => {
  const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 10);
};
const bindDashboard = (...args) => callModule("bindDashboard", ...args);
// handball_muse modulo 08-tabs-consulta.js - Catalogo, agregados, filtros, definicoes e criar jogo.
// __HM_BODY__
export function renderSettingsTab(){
  const preserved=captureFormState($("panel-definicoes"));
  const card=$("driveCard");
  const nvidiaCard=$("nvidiaSettingsCard");
  $("panel-definicoes").innerHTML=`<section class="hm-card hm-card-pad"><div class="screenHero"><span class="screenEyebrow">Definições</span>
    <h2>Está tudo seguro e ligado?</h2><p>API Nvidia e Drive primeiro. O resto fica recolhido até precisares.</p>
    <div class="heroStats"><div class="heroStat"><b>${realGames().length}</b><span>jogos reais</span></div>
    <div class="heroStat"><b>${ctx.store.games.reduce((n,g)=>n+g.events.length,0)}</b><span>eventos guardados</span></div>
    <div class="heroStat"><b>${Object.keys(ctx.store.atletas||{}).length}</b><span>atletas na base</span></div></div></div>
    <div id="settingsNvidiaSlot"></div>
    <div id="settingsDriveSlot"></div>
    <h3>Registo ao vivo</h3>
    <p class="hint"><label><input type="checkbox" id="focusModeEnabled" ${ctx.store.focusModeEnabled?"checked":""}>
    Modo uma jogadora (scouting focado) activo. Só se activa/desactiva aqui nas Definições; no Ao vivo escolhes apenas a atleta focada.</label></p>
    <p class="hint"><label><input type="checkbox" id="fastModeDefault" ${ctx.store.fastModeDefault?"checked":""}>
    Modo registo rápido activo (sem minutos/substituições). Só se activa/desactiva aqui nas Definições e aplica-se ao jogo activo e aos jogos novos.</label></p>
    <p class="hint"><label><input type="checkbox" id="goalZoneEnabled" ${ctx.store.goalZoneEnabled?"checked":""}>
    Zona da baliza GR (opcional): toque extra só em remate enquadrado (golo/defesa), com botão Saltar. Desligado por defeito.</label></p>
    <p class="hint"><label><input type="checkbox" id="playEnabled" ${ctx.store.playEnabled?"checked":""}>
    Jogada ofensiva nomeada (opcional, desligada por defeito): escolher no Ao vivo, fica nos eventos até mudar. Nunca obrigatória.</label></p>
    <p class="hint">Jogadas editáveis (uma por linha, nomes teus):</p>
    <textarea id="playsList" rows="4" placeholder="Jogada 1&#10;Jogada 2">${escHtml((ctx.store.plays||[]).join("\n"))}</textarea>
    <p class="row"><button class="hm-btn" id="playsSaveBtn">Guardar jogadas</button></p>
    <p class="hint"><label><input type="checkbox" id="voiceEnabled" ${ctx.store.voiceEnabled===true?"checked":""}>
    Voz opcional no Ao vivo (pt-PT, só com confirmação visual; nunca substitui o toque). No iOS/Safari pode ficar indisponível.</label></p>
    <h3>Privacidade e fotos</h3>
    <p class="hint"><label><input type="checkbox" id="photosSenior" ${ctx.store.photosSenior!==false?"checked":""}>
    Fotos de atletas sénior (FPA) visíveis na app</label></p>
    <p class="hint"><label><input type="checkbox" id="photosYouth" ${ctx.store.photosYouth?"checked":""}>
    Fotos de atletas jovens/Sub18 visíveis (desligado por defeito; só ligar com autorização e necessidade)</label></p>
    <details class="detailBox"><summary>Privacidade Sub18 — detalhe</summary><p class="hint">Sub18: sem partilha nova a partir da app. Vídeo YouTube tem privacidade não verificada pela app; MP4 local não sai do aparelho. Tracking jovem só anónimo por equipa salvo prova e autorização.</p></details>
    <details class="detailBox"><summary>Snapshot e diagnóstico</summary><h3>Snapshot antes de migração</h3>
    <p class="hint" id="snapshotInfo"></p>
    <p class="row"><button class="hm-btn" id="snapshotDownloadBtn">Descarregar snapshot pré-migração</button>
    <button class="hm-btn" id="snapshotRestoreBtn">Restaurar snapshot pré-migração</button></p>
    <h3>Diagnóstico</h3>
    <p class="hint">Versão ${APP_VERSION} · ${realGames().length} jogo(s) real(is) · ${emptyUnfinishedGames().length} vazio(s) por terminar · ${ctx.store.games.length} no total · ${ctx.store.games.reduce((n,g)=>n+g.events.length,0)} eventos · ${Object.keys(ctx.store.atletas||{}).length} atletas · contratos de dados v1 (jogo/evento/atleta/treino, origem e confiança) · armazenamento: IndexedDB por entidades como fonte principal, gravação incremental, localStorage só definições/emergência do jogo activo, rollback antigo intacto e Drive como base canónica.</p></details>
    </section>`;
  if(nvidiaCard)$("settingsNvidiaSlot").appendChild(nvidiaCard);
  if(card)$("settingsDriveSlot").appendChild(card);
  const snapRaw=localStorage.getItem("muse_andebol_snapshot_antes_migracao");
  let snap=null; try{snap=snapRaw?JSON.parse(snapRaw):null;}catch(e){}
  $("snapshotInfo").textContent=snap?
    ("Snapshot guardado em "+new Date(snap.savedAt).toLocaleString("pt-PT")+
     " ("+snap.fromVersion+" → "+snap.toVersion+"). Descarregável e restaurável; restaurar não apaga a cópia actual, que fica guardada como backup antes do restauro."):
    "Ainda sem snapshot de migração neste aparelho. É criado automaticamente, datado, antes de qualquer mudança de formato/versão.";
  $("snapshotDownloadBtn").disabled=!snap;
  $("snapshotRestoreBtn").disabled=!snap;
  $("snapshotDownloadBtn").onclick=()=>{ if(!snap)return;
    download("handball_muse_snapshot_pre_migracao_"+snap.savedAt.slice(0,16).replace("T","_").replace(":","")+".json",
      JSON.stringify({schema:"handball_muse_local_backup",version:1,exportedAt:new Date().toISOString(),
        appVersion:APP_VERSION,snapshot:{savedAt:snap.savedAt,fromVersion:snap.fromVersion,toVersion:snap.toVersion},
        store:JSON.parse(snap.raw)},null,2),"application/json"); };
  $("snapshotRestoreBtn").onclick=()=>{ if(!snap)return;
    restoreStore(JSON.parse(snap.raw),"o snapshot pré-migração de "+new Date(snap.savedAt).toLocaleString("pt-PT")); };
  const fme=$("focusModeEnabled");
  if(fme)fme.onchange=()=>{
    ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,store=>{
      store.focusModeEnabled=!!fme.checked;
      if(!store.focusModeEnabled)(store.games||[]).forEach(g=>{
        if(g&&!g.finished&&g.focusPlayer){
          g.focusPlayer=null;g.updatedAt=new Date().toISOString();}
      });
      store.prefsUpdatedAt=new Date().toISOString();
    },{snapshotKeys:["focusModeEnabled","prefsUpdatedAt","games"]});
    save({touchGame:false});render();
  };
  const fmd=$("fastModeDefault");
  if(fmd)fmd.onchange=()=>{
    ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,store=>{
      store.fastModeDefault=!!fmd.checked;
      (store.games||[]).forEach(g=>{
        if(g&&!g.finished){
          g.fastMode=!!fmd.checked;g.updatedAt=new Date().toISOString();}
      });
      store.prefsUpdatedAt=new Date().toISOString();
    },{snapshotKeys:["fastModeDefault","prefsUpdatedAt","games"]});
    save({touchGame:false});render();
  };
  const gze=$("goalZoneEnabled");
  if(gze)gze.onchange=()=>{ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,store=>{store.goalZoneEnabled=!!gze.checked;store.prefsUpdatedAt=new Date().toISOString();},{snapshotKeys:["goalZoneEnabled","prefsUpdatedAt"]});save({touchGame:false});render();};
  const ple=$("playEnabled");
  if(ple)ple.onchange=()=>{ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,store=>{store.playEnabled=!!ple.checked;store.prefsUpdatedAt=new Date().toISOString();},{snapshotKeys:["playEnabled","prefsUpdatedAt"]});save({touchGame:false});render();};
  const ven=$("voiceEnabled");
  if(ven)ven.onchange=()=>{ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,store=>{store.voiceEnabled=!!ven.checked;store.prefsUpdatedAt=new Date().toISOString();},{snapshotKeys:["voiceEnabled","prefsUpdatedAt"]});save({touchGame:false});if(typeof ctx.renderVoicePanel==="function")renderVoicePanel();};
  const phS=$("photosSenior"),phY=$("photosYouth");
  if(phS)phS.onchange=()=>{ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,store=>{store.photosSenior=!!phS.checked;store.prefsUpdatedAt=new Date().toISOString();},{snapshotKeys:["photosSenior","prefsUpdatedAt"]});if(!phS.checked)clearPhotoCacheAll();save({touchGame:false});render();};
  if(phY)phY.onchange=()=>{ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,store=>{store.photosYouth=!!phY.checked;store.prefsUpdatedAt=new Date().toISOString();},{snapshotKeys:["photosYouth","prefsUpdatedAt"]});if(!phY.checked)clearPhotoCacheAll();save({touchGame:false});render();};
  const psb=$("playsSaveBtn");
  if(psb)psb.onclick=()=>{ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,store=>{store.plays=$("playsList").value.split("\n").map(x=>semAcentos(x.trim())).filter(Boolean);store.prefsUpdatedAt=new Date().toISOString();},{snapshotKeys:["plays","prefsUpdatedAt"]});save({touchGame:false});render();mostrarMensagem("Jogadas guardadas: "+ctx.store.plays.length);};
  renderCloud();
  restoreFormState($("panel-definicoes"),preserved);
}
// v8.33.0: cache compacta do calendario (so fixtures proximos + logos),
// para o Hoje mostrar o fim de semana antes do FAP completo carregar.
// Derivada local, nunca sincroniza, nunca inventa: sem cache e sem FAP,
// o estado honesto de sincronizar continua.
export const WEEKEND_CACHE_KEY="hm_weekend_cache_v1";
export function weekendCacheRead(){
  try{const raw=localStorage.getItem(WEEKEND_CACHE_KEY);const x=raw?JSON.parse(raw):null;
    return x&&x.escaloes?x:null;}catch(e){return null;}
}
export function weekendCacheWrite(fap){
  try{
    if(!fap||!fap.escaloes)return;
    const today=new Date();today.setHours(0,0,0,0);
    const from=new Date(today);from.setDate(from.getDate()-2);
    const to=new Date(today);to.setDate(to.getDate()+35);
    const iso=d=>localIsoDate(d);
    const out={savedAt:new Date().toISOString(),escaloes:{}};
    let total=0;
    Object.entries(fap.escaloes).forEach(([key,esc])=>{
      const logos={};(esc.equipas||[]).forEach(t=>{if(t.nome&&t.logoUrl)logos[t.nome]=t.logoUrl;});
      const rows=[...((esc&&esc.calendario)||[]),...((esc&&esc.jogos)||[])];
      const seen=new Set();const cal=[];
      rows.forEach(j=>{
        const data=String(j&&(j.data||j.date||j.dataJogo)||"").slice(0,10);
        if(!data||data<iso(from)||data>iso(to))return;
        const id=String(j.id||j.jogoNum||data+"|"+j.casa+"|"+j.fora);
        if(seen.has(id))return;seen.add(id);
        cal.push({id:j.id||null,jogoNum:j.jogoNum||null,data,hora:j.hora||"",casa:j.casa,fora:j.fora,
          jornada:j.jornada||"",recinto:j.recinto||"",golosCasa:j.golosCasa??null,golosFora:j.golosFora??null,
          casaLogo:logos[j.casa]||"",foraLogo:logos[j.fora]||""});
      });
      total+=cal.length;
      out.escaloes[key]={label:normalizeEscalao(esc.label||esc.escalao,key),competicao:esc.competicao||"",calendario:cal,jogos:[]};
    });
    if(total)localStorage.setItem(WEEKEND_CACHE_KEY,JSON.stringify(out));
  }catch(e){}
}
export const api = registerModule("08c-definicoes.mjs", { renderSettingsTab, weekendCacheWrite }, "definicoes");
