// handball_muse dominio video: 07g-video-tracking.mjs (etapa 4, extraido de 07-export-drive-config.mjs sem mudar comportamento).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.107.0";
import { escHtml, resultLabel, isYouthEscalao, sanitizeVideoUrl, semAcentos, xgOf , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.107.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.107.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.107.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.107.0";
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
import { deviceRole } from "./07b-drive-config.mjs?v=v8.107.0";
import { clipStatusBadge, hasLocalVideo, localVideoFiles, parseVideoOffset, postgameMeta, seekLocalVideo } from "./07c-video-base-cortes.mjs?v=v8.107.0";
import { analysisPercent, waitVideoEvent } from "./07e-video-analise-local.mjs?v=v8.107.0";
import { writePostgameVideo } from "./07i-video-revisao-bind.mjs?v=v8.107.0";
// __HM_BODY__
// Etapa 10: investigacao de tracking anonimo parcial no Mac. Troco curto
// explicito do MP4 local, sem upload e sem API. Detecta blobs de movimento
// e associa trilhos anonimos em coordenadas da imagem; identidade so entra
// depois, manualmente. Zonas do campo fora do enquadramento declarado sao
// NAO OBSERVADAS. Resumo/trilhos/metrica sincronizam para o iPad; frames e
// MP4 nunca saem do Mac. Sem promessa de posicoes completas: a camara segue
// a bola com pan/zoom e nao ha calibracao do campo.
export let trackingPocState=null; // {gameId,running,controller,status}
export let trackingOverlayOn=false;
export function trackingIdentityText(identity){
  if(!identity)return "Anónimo — por identificar manualmente";
  const person=((identity.numero??"")+" "+(identity.nome||"")).trim();
  const team=identity.team==="MinhaEquipa"?"minha equipa":
    identity.team==="Adversário"?"adversária":"equipa por indicar";
  return "Identidade manual: "+(person||team)+(person?" · "+team:"");
}
export function trackingIdentityOptions(g,track){
  const options=[{value:"",label:"Anónimo — por identificar"},
    {value:"MinhaEquipa|",label:"Só equipa: "+(g.teamName||"minha equipa")},
    {value:"Adversário|",label:"Só equipa: "+(g.oppName||"adversária")}];
  ["MinhaEquipa","Adversário"].forEach(team=>{
    (g.rosters&&g.rosters[team]||[]).forEach((row,index)=>{
      if(!Array.isArray(row))return;
      options.push({value:team+"|"+index,
        label:((row[0]??"")+" "+(row[1]||"")).trim()+" · "+
          (team==="MinhaEquipa"?g.teamName:g.oppName),
        numero:row[0],nome:row[1]});
    });
  });
  const identity=track.manualIdentity;
  let selected="";
  if(identity){
    const match=options.find(o=>o.value.includes("|")&&o.value.split("|")[1]!==""&&
      o.value.split("|")[0]===identity.team&&
      (String(o.numero??"")===String(identity.numero??"")&&o.nome===identity.nome));
    if(match)selected=match.value;
    else if(identity.team&&identity.numero==null&&!identity.nome)
      selected=identity.team+"|";
    else {
      options.push({value:"__actual__",label:trackingIdentityText(identity)+" · actual"});
      selected="__actual__";
    }
  }
  return {options,selected};
}
export function trackingTrackRows(g,meta,canEdit){
  const poc=HandballPostgameSync.normalizeTrackingPoc(meta.trackingPoc);
  const run=poc.runs[poc.runs.length-1];
  if(!run||!run.tracks.length)
    return '<p class="hint">Ainda sem trilhos anónimos. No Mac, selecciona o MP4 na aba Vídeo, declara as zonas visíveis e corre um POC curto explícito.</p>';
  const identityKey=id=>id&&id.nome?[id.team||"",id.numero??"",
    String(id.nome).normalize("NFD").replace(/[\u0300-\u036f]/g,"")
      .toLowerCase().trim()].join("|"):"";
  const identityCounts={};
  run.tracks.forEach(track=>{const key=identityKey(track.manualIdentity);
    if(key)identityCounts[key]=(identityCounts[key]||0)+1;});
  const reviewLabels={"por-rever":"Por rever manualmente",
    correcto:"Revisão manual: trilho real correcto",
    falso:"Revisão manual: falso, não é atleta",
    fragmentado:"Revisão manual: fragmentado/trocado"};
  return run.tracks.slice(0,40).map(track=>{
    const identity=trackingIdentityOptions(g,track);
    const duplicate=identityKey(track.manualIdentity)&&
      identityCounts[identityKey(track.manualIdentity)]>1;
    const reviewStatus=track.manualReview?track.manualReview.status:"por-rever";
    const usable=track.pointCount>=5&&
      (track.endSecond-track.startSecond)>=2&&track.continuity>=0.6;
    const actions=canEdit?`<span class="localAnalysisActions">
      <select data-tracking-identity="${escHtml(track.id)}" aria-label="Identidade manual de ${escHtml(track.label)}">
        ${identity.options.map(o=>`<option value="${escHtml(o.value)}"${o.value===identity.selected?" selected":""}>${escHtml(o.label)}</option>`).join("")}
      </select>
      <button class="hm-btn" type="button" data-tracking-assign="${escHtml(track.id)}">Guardar identidade manual</button>
      <select data-tracking-review="${escHtml(track.id)}" aria-label="Revisão manual de ${escHtml(track.label)}">
        ${Object.entries(reviewLabels).map(([value,label])=>`<option value="${value}"${value===reviewStatus?" selected":""}>${label}</option>`).join("")}
      </select>
      <button class="hm-btn" type="button" data-tracking-review-save="${escHtml(track.id)}">Guardar revisão manual</button>
      ${hasLocalVideo(g)?`<button class="hm-btn" type="button" data-tracking-preview="${track.startSecond}">▶ ${fmtClock(track.startSecond)}</button>`:""}
    </span>`:"";
    return `<div class="localAnalysisRow"><span><b>${escHtml(track.label)}</b>
      <span class="clipStatusBadge">${track.manualIdentity?"Manual":"Anónimo"}</span>
      <span class="clipStatusBadge">${usable?"Utilizável":"Curto/não utilizável"}</span>
      ${duplicate?'<span class="clipStatusBadge">Aviso: atleta duplicada noutro trilho</span>':""}
      ${track.colorSuggestion?'<span class="clipStatusBadge">Cor: grupo '+track.colorSuggestion.group+' · sugestão '+analysisPercent(track.colorSuggestion.confidence)+' · corrigível</span>':""}
      ${track.estimatedPointCount?'<span class="clipStatusBadge">'+track.estimatedPointCount+' ponto(s) estimado(s)</span>':""}
      <small>${fmtClock(track.startSecond)}–${fmtClock(track.endSecond)} no vídeo · ${track.pointCount}/${track.expectedPoints} pontos · continuidade ${analysisPercent(track.continuity)} · ${track.gaps} falha(s) · ${track.suspectedSwaps} troca(s) suspeita(s)</small>
      <small>Sectores da imagem: ${escHtml(track.sectors.join(", ")||"—")} · força média ${analysisPercent(track.meanStrength)} · ponto dos pés = centro inferior da caixa · coordenadas só da imagem, sem posição completa no campo.</small>
      <small>${escHtml(trackingIdentityText(track.manualIdentity))} · ${escHtml(reviewLabels[reviewStatus])}${duplicate?" · duplicada pode ser fragmentação e não conta duas vezes para precisão/recall":""}</small>${actions}</span></div>`;
  }).join("");
}
export function trackingMetricsText(run){
  if(!run||!run.metrics)
    return "Métricas: ainda sem POC de tracking. Corre um troço curto no Mac para medir cobertura, continuidade, fragmentação e trocas suspeitas.";
  const m=run.metrics;
  const truth=run.groundTruth||m.manualExpectedTracks?
    " Verdade manual: "+(m.manuallyReviewedTracks||0)+" revisto(s), "+
    (m.manualExpectedTracks||0)+" esperado(s), precisão "+
    analysisPercent(m.manualPrecision)+", recall "+
    analysisPercent(m.manualRecall)+", F1 "+analysisPercent(m.manualF1)+".":
    " Verdade manual: ainda sem revisão/esperados, sem precisão/recall.";
  return "Métricas do último POC: cobertura de detecção "+
    analysisPercent(m.detectionCoverage)+" ("+m.framesWithDetections+"/"+m.frames+
    " frames) · "+m.meanDetectionsPerFrame+" detecção(ões)/frame · "+
    m.tracks+" trilho(s), "+(m.usableTracks||0)+" utilizável(is), "+
    (m.shortTracks||0)+" curto(s), "+(m.onePointTracks||0)+
    " de 1 ponto · duração média "+m.meanTrackSeconds+
    "s · continuidade utilizáveis "+analysisPercent(m.meanContinuityUsable)+
    " · fragmentação "+m.fragmentedTracks+" ("+m.fragmentationPerMinute+
    "/min) · trocas suspeitas "+m.suspectedIdentitySwaps+
    " no troço (sem extrapolação) · movimento global da câmara "+
    analysisPercent(m.cameraMotionMean)+"."+truth;
}
export function trackingPocSectionHtml(g,meta,canEdit){
  const poc=HandballPostgameSync.normalizeTrackingPoc(meta.trackingPoc);
  const settings=poc.settings;
  const summary=HandballTrackingPoc.trackingPocSummary(poc);
  const last=summary.lastRun;
  const running=!!(trackingPocState&&trackingPocState.running&&
    trackingPocState.gameId===g.id);
  const lastText=last?("Último POC no Mac: "+
    escHtml(String(last.finishedAt||last.startedAt||"").slice(0,16).replace("T"," "))+
    " · "+escHtml(last.status)+" · troço "+fmtClock(last.startSeconds)+
    " +"+last.durationSeconds+"s · "+last.frames+" frame(s) · "+
    last.detections+" detecção(ões) · "+last.tracks.length+" trilho(s)."):"";
  const zoneText=last?("Zonas do campo declaradas no início: "+
    (last.visibleCourtZones.join(", ")||"nenhuma")+
    "; no fim: "+((last.visibleCourtZonesEnd||[]).join(", ")||"não declaradas")+
    "; sempre observadas: "+((last.alwaysObservedCourtZones||[]).join(", ")||"nenhuma")+
    (last.zoneDeclarationUncertain?
      ". Aviso pan/zoom: zonas incertas, declaração início/fim não fecha o enquadramento":"")+
    ". Não observadas: "+last.unobservedCourtZones.join(", ")+
    ". Sectores da imagem com movimento: "+
    (last.imageSectorsWithMotion.join(", ")||"nenhum")+
    "; sem movimento observado: "+
    (last.imageSectorsWithoutMotion.join(", ")||"nenhum")+"."):"";
  const warnings=last&&last.warnings&&last.warnings.length?
    '<p class="warn">'+escHtml(last.warnings.join(" "))+"</p>":"";
  return `<div class="hm-card videoCard localAnalysisCard"><h4>POC tracking anónimo parcial — investigação</h4>
  <p class="hint">${canEdit?
    "Corre só um <b>troço curto explícito</b> do MP4 local neste Mac, sem upload e sem API. Detecta movimento e cria trilhos <b>anónimos</b> em coordenadas da imagem; tu identificas manualmente depois. <b>Sem posições completas do campo</b>: a câmara segue a bola com pan/zoom e não há calibração."
    :"O POC de tracking faz-se só no Mac sobre o MP4 local. Aqui no iPad vês o resumo sincronizado: trilhos anónimos, identidade manual já atribuída, métricas e zonas não observadas. Frames e MP4 não vêm para este aparelho."}
  ${lastText}</p>
  <div class="clipConsultKpis localAnalysisKpis">
    <span><b>${summary.tracks}</b><small>trilhos anónimos no último POC</small></span>
    <span><b>${summary.identified}</b><small>identificados manualmente</small></span>
    <span><b>${last&&last.metrics?analysisPercent(last.metrics.detectionCoverage):"—"}</b><small>cobertura de detecção</small></span>
    <span><b>${last&&last.metrics?last.metrics.suspectedIdentitySwaps:"—"}</b><small>trocas suspeitas</small></span>
  </div>
  <p class="hint" id="trackingMetrics">${escHtml(trackingMetricsText(last))}</p>
  ${last?'<p class="hint" id="trackingZones">'+escHtml(zoneText)+"</p>":""}
  ${last?'<p class="hint" id="trackingVerdict"><b>Veredicto frio:</b> '+escHtml(summary.verdict||last.verdict||"")+"</p>":""}
  ${last&&summary.truth&&summary.truth.duplicateIdentities?'<p class="warn" id="trackingDuplicateWarning">Aviso: '+summary.truth.duplicateIdentities+' atleta(s) identificada(s) em vários trilhos. Pode ser fragmentação; duplicadas não contam duas vezes para precisão/recall.</p>':""}
  ${warnings}
  ${canEdit?`<div class="localAnalysisControls">
    <label>Início no vídeo<input id="trackingStart" placeholder="mm:ss" value="${fmtClock(settings.startSeconds)}"></label>
    <label>Duração do POC (5–60s)<input id="trackingDuration" type="number" min="5" max="60" step="1" value="${settings.durationSeconds}"></label>
    <label>Amostragem<select id="trackingInterval">${[0.25,0.5,1].map(v=>
      `<option value="${v}"${v===settings.sampleIntervalSeconds?" selected":""}>${String(v).replace(".",",")}s</option>`).join("")}</select></label>
    <label>Sensibilidade<select id="trackingSensitivity">${[["baixa","Baixa"],["media","Média"],["alta","Alta"]].map(([v,label])=>
      `<option value="${v}"${v===settings.sensitivity?" selected":""}>${label}</option>`).join("")}</select></label>
  </div>
  <fieldset class="clipEditCategories"><legend>Zonas do campo visíveis neste troço (declaração manual; o resto fica não observado)</legend>
    ${HandballPostgameSync.TRACKING_COURT_ZONES.map(zone=>
      `<label><input type="checkbox" data-tracking-zone="${zone.key}"${settings.visibleCourtZones.includes(zone.key)?" checked":""}> ${escHtml(zone.label)}</label>`).join("")}
  </fieldset>
  <fieldset class="clipEditCategories"><legend>Zonas do campo visíveis no fim do troço (com pan, declara início e fim)</legend>
    ${HandballPostgameSync.TRACKING_COURT_ZONES.map(zone=>
      `<label><input type="checkbox" data-tracking-zone-end="${zone.key}"${(settings.visibleCourtZonesEnd||[]).includes(zone.key)?" checked":""}> ${escHtml(zone.label)}</label>`).join("")}
  </fieldset>
  ${last?`<div class="localAnalysisControls">
    <label>Trilhos reais esperados (verdade manual)<input id="trackingExpected" type="number" min="1" max="40" step="1" value="${last.groundTruth?last.groundTruth.expectedTracks:""}"></label>
    <button class="hm-btn" type="button" id="trackingTruthBtn">Guardar verdade manual</button>
  </div>
  <p class="hint">Precisão/recall só com revisão manual dos trilhos e esperados: revê cada trilho como correcto, falso ou fragmentado. Sem isso, sem veredicto de precisão.</p>`:""}
  <p class="hint" id="trackingSource">${hasLocalVideo(g)?
    "MP4 seleccionado nesta sessão: "+escHtml(localVideoFiles.get(g.id).name)+" — POC local, sem upload."
    :"Selecciona o MP4 local na aba Vídeo nesta sessão. O YouTube não dá frames à app."}</p>
  <label class="videoConfirm"><input id="trackingConsent" type="checkbox"> Quero correr este POC curto de tracking anónimo neste Mac. Sei que é investigação parcial, sem upload, sem identidade automática e sem posições completas do campo.</label>
  <p class="row"><button id="trackingRunBtn" class="hm-btn hm-btn-primary" style="flex:1;padding:14px" ${running?"disabled":""}>Correr POC curto de tracking</button>
  <button class="hm-btn" id="trackingCancelBtn" style="flex:1;padding:12px" ${running?"":"disabled"}>Cancelar POC</button></p>
  <div class="clipExportProgress" ${running?"":"hidden"} id="trackingProgressBox">
    <progress id="trackingProgress" max="1" value="0"></progress>
    <span id="trackingStatus" class="hint">${escHtml(trackingPocState&&trackingPocState.gameId===g.id?trackingPocState.status||"A correr POC…":"A correr POC…")}</span>
  </div>`:""}
  ${last?'<p class="hint" id="trackingCache">Fonte do último POC: '+escHtml(last.sourceFingerprint?last.sourceFingerprint.name:"não registada (execução antiga)")+' · algoritmo '+escHtml(last.algorithmVersion||"antigo")+(last.cacheKey?' · cache '+escHtml(last.cacheKey):' · sem chave de cache')+'. Mesma fonte/definições reutilizam com confirmação; diferente corre de novo.</p>':""}
  ${canEdit&&last&&hasLocalVideo(g)?'<p class="row"><button class="hm-btn" type="button" id="trackingOverlayBtn" style="flex:1;padding:12px">'+(trackingOverlayOn?"Esconder trilhos no vídeo":"Mostrar trilhos no vídeo")+'</button></p><p class="hint">Anotação sobre o MP4 local: caixa, ponto dos pés, rótulo anónimo e confiança; tracejado amarelo = ponto estimado, não observado. Grupo de cor é sugestão corrigível, não equipa.</p>':""}
  <div id="trackingTracks">${trackingTrackRows(g,meta,canEdit)}</div>
  <p class="hint">Limites frios: movimento não é pessoa identificada; atletas juntas podem fundir-se, pan/zoom pode partir trilhos e trocas são apenas suspeitas por proximidade/cruzamento. Zonas não observadas nunca viram zero nem posição inventada.</p>
  </div>`;
}
export function readTrackingSettings(){
  const value=id=>{const el=$(id);return el?el.value:"";};
  const start=parseVideoOffset(value("trackingStart"));
  return HandballPostgameSync.normalizeTrackingPocSettings({
    startSeconds:start===null?0:start,
    durationSeconds:Number(value("trackingDuration"))||30,
    sampleIntervalSeconds:Number(value("trackingInterval"))||0.5,
    sensitivity:value("trackingSensitivity")||"media",
    visibleCourtZones:[...document.querySelectorAll("[data-tracking-zone]:checked")]
      .map(box=>box.dataset.trackingZone),
    visibleCourtZonesEnd:[...document.querySelectorAll("[data-tracking-zone-end]:checked")]
      .map(box=>box.dataset.trackingZoneEnd),
    updatedAt:new Date().toISOString()
  });
}
export function setTrackingProgress(fraction,text){
  const box=$("trackingProgressBox"),bar=$("trackingProgress"),status=$("trackingStatus");
  if(box)box.hidden=false;
  if(bar)bar.value=Math.min(1,Math.max(0,fraction||0));
  if(status)status.textContent=text;
  if(trackingPocState)trackingPocState.status=text;
}
export async function sampleTrackingFrames(g,plan,hooks){
  hooks=hooks||{};
  const entry=localVideoFiles.get(g.id);
  if(!entry)throw new Error("MP4 local não seleccionado nesta sessão do Mac.");
  const video=document.createElement("video");
  video.src=entry.url; video.muted=true; video.playsInline=true; video.preload="auto";
  const canvas=document.createElement("canvas");
  canvas.width=160; canvas.height=90;
  const context=canvas.getContext&&canvas.getContext("2d",{willReadFrequently:true});
  if(!context)throw new Error("Este Safari não deu canvas para amostrar frames do MP4 local.");
  const frames=[]; let failed=0,previous=null;
  try{
    if(video.readyState<1)await waitVideoEvent(video,"loadedmetadata",30000,hooks.signal);
    const duration=Number.isFinite(video.duration)?video.duration:null;
    const times=plan.sampleTimes.filter(t=>duration===null||t<=duration);
    for(let index=0;index<times.length;index++){
      if(hooks.signal&&hooks.signal.aborted)
        throw new DOMException("POC cancelado.","AbortError");
      const second=times[index];
      try{
        video.currentTime=Math.max(0,second);
        await waitVideoEvent(video,"seeked",8000,hooks.signal);
        if(Math.abs(video.currentTime-second)>1.5||video.readyState<2)
          throw new Error("seek nao verificado");
        context.drawImage(video,0,0,canvas.width,canvas.height);
        const image=context.getImageData(0,0,canvas.width,canvas.height).data;
        const gray=new Float32Array(canvas.width*canvas.height);
        for(let i=0,p=0;i<image.length;i+=4,p++)
          gray[p]=(image[i]*0.299+image[i+1]*0.587+image[i+2]*0.114)/255;
        if(previous){
          const detected=HandballTrackingPoc.detectMotionBlobs(
            previous,gray,canvas.width,canvas.height,
            {sensitivity:plan.settings.sensitivity,colorData:image});
          frames.push({t:second,...detected});
        }
        previous=gray;
      }catch(error){
        if(error&&error.name==="AbortError")throw error;
        failed++; previous=null;
      }
      if(index%5===0||index===times.length-1){
        if(typeof hooks.onProgress==="function")
          hooks.onProgress(times.length?(index+1)/times.length:1,index+1,times.length);
        await new Promise(resolve=>setTimeout(resolve,0));
      }
    }
    return {frames,failed,durationSeconds:duration};
  }finally{
    try{video.pause();}catch(e){}
    video.removeAttribute("src");
    try{video.load();}catch(e){}
  }
}
export async function runTrackingPocForGame(g,rerender){
  if(deviceRole()!=="postgame"){
    mostrarMensagem("O POC de tracking só se faz no Mac em Pós-jogo.");return null;}
  if(trackingPocState&&trackingPocState.running){
    mostrarMensagem("Já há um POC de tracking a correr. Cancela ou espera.");return null;}
  const consentEl=$("trackingConsent");
  if(!consentEl||!consentEl.checked){
    mostrarMensagem("Sem confirmação explícita o POC de tracking não corre. Marca a caixa do troço curto sem upload.");return null;}
  if(!hasLocalVideo(g)){
    mostrarMensagem("Selecciona primeiro o MP4 local na aba Vídeo, nesta sessão do Mac. O YouTube não dá frames à app.");return null;}
  const settings=readTrackingSettings();
  const metaBefore=postgameMeta(g);
  const plan=HandballTrackingPoc.buildTrackingPlan({...settings,consent:true,
    videoDurationSeconds:metaBefore.localMp4&&metaBefore.localMp4.durationSeconds});
  const entry=localVideoFiles.get(g.id);
  const source=entry&&entry.file?{name:entry.file.name,size:entry.file.size,
    lastModified:entry.file.lastModified||null,
    durationSeconds:metaBefore.localMp4&&metaBefore.localMp4.durationSeconds}:null;
  const cacheKey=HandballTrackingPoc.trackingCacheKey(source,settings);
  const previous=HandballPostgameSync.normalizeTrackingPoc(metaBefore.trackingPoc);
  const cached=cacheKey?previous.runs.find(run=>run.cacheKey===cacheKey):null;
  if(cached&&await confirmarNaApp("Já há POC guardado para esta fonte, definições e algoritmo ("+cacheKey+"). Reutilizar sem correr de novo? Cancelar corre outra vez.","Reutilizar")){
    mostrarMensagem("POC reutilizado da cache: "+cached.tracks.length+" trilho(s). Nada foi recalculado nem sobrescrito.");
    return {run:cached,cached:true};
  }
  writePostgameVideo(g,{trackingPoc:{...previous,settings,
    updatedAt:new Date().toISOString()}});
  save({touchGame:false});
  const controller=new AbortController();
  const startedAt=new Date().toISOString();
  const runId="tracking-"+startedAt.replace(/[^0-9]/g,"").slice(0,14)+"-"+
    Math.random().toString(36).slice(2,7);
  trackingPocState={gameId:g.id,running:true,controller,
    status:"A amostrar troço curto no Mac, sem upload…"};
  rerender();
  try{
    setTrackingProgress(0.02,"A amostrar "+plan.estimatedFrames+
      " frame(s) de "+plan.durationSeconds+"s, só neste Mac…");
    const sampled=await sampleTrackingFrames(g,plan,{
      signal:controller.signal,
      onProgress:(fraction,done,total)=>setTrackingProgress(
        0.02+fraction*0.9,"Frames locais "+done+"/"+total+" · tracking anónimo…")});
    const tracked=HandballTrackingPoc.trackDetections(sampled.frames,settings);
    const finishedAt=new Date().toISOString();
    const warnings=[...plan.warnings,...tracked.warnings];
    if(sampled.failed)warnings.push(sampled.failed+
      " frame(s) falharam no MP4 local e ficaram fora, sem tempo inventado.");
    const run=HandballPostgameSync.normalizeTrackingPocRun({
      id:runId,status:sampled.failed?"parcial":"concluido",
      ...settings,durationSeconds:tracked.metrics.durationSeconds ?? settings.durationSeconds,
      frames:tracked.metrics.frames,
      failedFrames:sampled.failed,detections:tracked.metrics.detections,
      tracks:tracked.tracks,metrics:tracked.metrics,
      visibleCourtZones:tracked.visibleCourtZones,
      visibleCourtZonesEnd:tracked.visibleCourtZonesEnd,
      imageSectorsWithMotion:tracked.imageSectorsWithMotion,
      imageSectorsWithoutMotion:tracked.imageSectorsWithoutMotion,
      verdict:tracked.verdict,warnings,startedAt,finishedAt,
      algorithmVersion:tracked.algorithmVersion,cacheKey,
      sourceFingerprint:HandballTrackingPoc.trackingSourceFingerprint(source),
      updatedAt:finishedAt,deviceRole:"postgame"
    });
    const current=HandballPostgameSync.normalizeTrackingPoc(
      postgameMeta(g).trackingPoc);
    writePostgameVideo(g,{trackingPoc:{settings,
      runs:[...current.runs,run],updatedAt:finishedAt}});
    save({touchGame:false});
    trackingPocState={gameId:g.id,running:false,controller:null,
      status:"POC de tracking terminado."};
    rerender();
    mostrarMensagem("POC tracking "+run.status+": "+run.tracks.length+
      " trilho(s) anónimo(s), cobertura "+
      analysisPercent(run.metrics&&run.metrics.detectionCoverage)+
      ", continuidade "+analysisPercent(run.metrics&&run.metrics.meanContinuity)+
      ", "+(run.metrics?run.metrics.suspectedIdentitySwaps:0)+
      " troca(s) suspeita(s). "+run.verdict+
      " Identifica manualmente só se os trilhos fizerem sentido.");
    return {run,tracked};
  }catch(error){
    const cancelled=error&&error.name==="AbortError";
    trackingPocState={gameId:g.id,running:false,controller:null,
      status:cancelled?"POC cancelado sem guardar trilhos.":"POC falhou."};
    rerender();
    mostrarMensagem(cancelled?
      "POC de tracking cancelado. Não guardei trilhos parciais.":
      "POC de tracking falhou: "+String(error&&error.message||error)+
      " Cortes e dados intactos.");
    return null;
  }
}
export function assignTrackingIdentityForGame(g,trackId,identity){
  if(deviceRole()!=="postgame")return null;
  const meta=postgameMeta(g);
  const poc=HandballPostgameSync.normalizeTrackingPoc(meta.trackingPoc);
  const last=poc.runs[poc.runs.length-1];
  if(!last)return {ok:false,error:"Sem POC de tracking."};
  const result=HandballTrackingPoc.assignManualIdentity(last,trackId,identity);
  if(!result.ok)return result;
  const runs=poc.runs.slice(0,-1).concat([result.run]);
  writePostgameVideo(g,{trackingPoc:{...poc,runs,
    updatedAt:result.run.updatedAt}});
  return result;
}
export function drawTrackingOverlay(g){
  const player=$("localVideoPlayer"),canvas=$("trackingOverlay");
  if(!player||!canvas)return;
  canvas.hidden=!trackingOverlayOn;
  if(!trackingOverlayOn)return;
  const meta=postgameMeta(g),poc=HandballPostgameSync.normalizeTrackingPoc(meta.trackingPoc);
  const run=poc.runs[poc.runs.length-1]; if(!run)return;
  const w=player.clientWidth,h=player.clientHeight; if(!w||!h)return;
  const dpr=window.devicePixelRatio||1;
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const ctx2=canvas.getContext("2d"); if(!ctx2)return; ctx2.scale(dpr,dpr);
  const vw=player.videoWidth||16,vh=player.videoHeight||9;
  const scale=Math.min(w/vw,h/vh),rw=vw*scale,rh=vh*scale,ox=(w-rw)/2,oy=(h-rh)/2;
  ctx2.clearRect(0,0,w,h);ctx2.font="700 12px system-ui";ctx2.lineWidth=2;
  HandballTrackingPoc.trackingAnnotationsAt(run,player.currentTime||0).forEach(a=>{
    const x=ox+(a.x-a.width/2)*rw,y=oy+(a.y-a.height/2)*rh;
    ctx2.strokeStyle=a.estimated?"#facc15":a.colorGroup===2?"#fb923c":"#38bdf8";
    ctx2.setLineDash(a.estimated?[5,4]:[]);
    ctx2.strokeRect(x,y,a.width*rw,a.height*rh);
    const fx=ox+a.footX*rw,fy=oy+a.footY*rh;
    ctx2.beginPath();ctx2.moveTo(fx-6,fy);ctx2.lineTo(fx+6,fy);
    ctx2.moveTo(fx,fy-6);ctx2.lineTo(fx,fy+6);ctx2.stroke();ctx2.setLineDash([]);
    const label=a.label+" "+Math.round(a.confidence*100)+"%"+(a.estimated?" est.":"");
    ctx2.fillStyle="rgba(0,0,0,.72)";ctx2.fillRect(x,Math.max(0,y-18),ctx2.measureText(label).width+8,16);
    ctx2.fillStyle="#fff";ctx2.fillText(label,x+4,Math.max(12,y-6));
  });
}
export function bindTrackingPocSection(g,rerender){
  if(deviceRole()!=="postgame")return;
  const runBtn=$("trackingRunBtn");
  if(runBtn)runBtn.onclick=()=>runTrackingPocForGame(g,rerender);
  const cancelBtn=$("trackingCancelBtn");
  if(cancelBtn)cancelBtn.onclick=()=>{
    if(trackingPocState&&trackingPocState.controller)
      trackingPocState.controller.abort();
    setTrackingProgress(0,"A cancelar POC de tracking…");};
  const overlayBtn=$("trackingOverlayBtn");
  if(overlayBtn)overlayBtn.onclick=()=>{trackingOverlayOn=!trackingOverlayOn;
    const player=$("localVideoPlayer");
    if(trackingOverlayOn&&player)player.scrollIntoView({behavior:"smooth",block:"center"});
    rerender();};
  const player=$("localVideoPlayer");
  if(player&&trackingOverlayOn){player.addEventListener("timeupdate",()=>drawTrackingOverlay(g));
    player.addEventListener("seeked",()=>drawTrackingOverlay(g));
    requestAnimationFrame(()=>drawTrackingOverlay(g));}
  document.querySelectorAll("[data-tracking-preview]").forEach(btn=>{
    btn.onclick=()=>seekLocalVideo(g,Number(btn.dataset.trackingPreview));});
  document.querySelectorAll("[data-tracking-assign]").forEach(btn=>{
    btn.onclick=()=>{
      const trackId=btn.dataset.trackingAssign;
      const select=document.querySelector(
        '[data-tracking-identity="'+trackId+'"]');
      const value=select?select.value:"";
      let identity=null;
      if(value==="__actual__"){
        const poc=HandballPostgameSync.normalizeTrackingPoc(postgameMeta(g).trackingPoc);
        const run=poc.runs[poc.runs.length-1];
        const track=run&&run.tracks.find(item=>item.id===trackId);
        identity=track?track.manualIdentity:null;
      }else if(value){
        const [team,index]=value.split("|");
        if(index===""||index===undefined)identity={team};
        else{
          const row=(g.rosters&&g.rosters[team]||[])[Number(index)];
          if(Array.isArray(row))
            identity={team,numero:row[0],nome:row[1]};
        }
      }
      const result=assignTrackingIdentityForGame(g,trackId,identity);
      if(!result||!result.ok){
        mostrarMensagem(result&&result.error?result.error:
          "Identidade manual não guardada.");return;}
      save({touchGame:false}); rerender();
      mostrarMensagem((identity?
        "Identidade manual guardada no trilho. Sincroniza para o iPad ver o resumo.":
        "Trilho voltou a anónimo. Sincroniza para o iPad ver o resumo.")+
        (result.warning?" "+result.warning:""));};});
  document.querySelectorAll("[data-tracking-review-save]").forEach(btn=>{
    btn.onclick=()=>{
      const trackId=btn.dataset.trackingReviewSave;
      const select=document.querySelector(
        '[data-tracking-review="'+trackId+'"]');
      const poc=HandballPostgameSync.normalizeTrackingPoc(postgameMeta(g).trackingPoc);
      const run=poc.runs[poc.runs.length-1];
      if(!run){mostrarMensagem("Sem POC de tracking.");return;}
      const result=HandballTrackingPoc.reviewManualTrack(
        run,trackId,select?select.value:"por-rever");
      if(!result.ok){mostrarMensagem(result.error);return;}
      writePostgameVideo(g,{trackingPoc:{...poc,
        runs:poc.runs.slice(0,-1).concat([result.run]),
        updatedAt:result.run.updatedAt}});
      save({touchGame:false}); rerender();
      mostrarMensagem("Revisão manual guardada: "+result.truth.reviewedTracks+
        " revisto(s), precisão "+analysisPercent(result.truth.precision)+
        ", recall "+analysisPercent(result.truth.recall)+".");};});
  const truthBtn=$("trackingTruthBtn");
  if(truthBtn)truthBtn.onclick=()=>{
    const poc=HandballPostgameSync.normalizeTrackingPoc(postgameMeta(g).trackingPoc);
    const run=poc.runs[poc.runs.length-1];
    if(!run){mostrarMensagem("Sem POC de tracking.");return;}
    const expectedEl=$("trackingExpected");
    const result=HandballTrackingPoc.setManualGroundTruth(
      run,expectedEl?Number(expectedEl.value):null);
    if(!result.ok){mostrarMensagem(result.error);return;}
    writePostgameVideo(g,{trackingPoc:{...poc,
      runs:poc.runs.slice(0,-1).concat([result.run]),
      updatedAt:result.run.updatedAt}});
    save({touchGame:false}); rerender();
    mostrarMensagem("Verdade manual guardada: "+result.truth.expectedTracks+
      " esperado(s), precisão "+analysisPercent(result.truth.precision)+
      ", recall "+analysisPercent(result.truth.recall)+".");};
}

export const api = registerModule("07g-video-tracking.mjs", { runTrackingPocForGame, assignTrackingIdentityForGame, trackingPocSectionHtml }, "video");
