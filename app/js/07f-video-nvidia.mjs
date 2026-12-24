// handball_muse dominio video: 07f-video-nvidia.mjs (etapa 4, extraido de 07-export-drive-config.mjs sem mudar comportamento).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.101.0";
import { escHtml, resultLabel, isYouthEscalao, sanitizeVideoUrl, semAcentos, xgOf , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.101.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.101.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.101.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.101.0";
// Prioridade 6: APIs pos-jogo lazy (24-30), resolvidas em ctx so depois
// de abrir a aba Video. Proxy falha visivelmente se usado antes disso.
const lazyPostgameApi = name => new Proxy({}, {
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
const HandballNvidiaPoc = lazyPostgameApi("HandballNvidiaPoc");
const HandballTrackingPoc = lazyPostgameApi("HandballTrackingPoc");
const HandballVideoTabs = lazyPostgameApi("HandballVideoTabs");
// Funcoes de outros modulos, resolvidas pelo registo explicito em ctx:
const $ = (...args) => callModule("$", ...args);
const driveGamePath = (...args) => callModule("driveGamePath", ...args);
const fmtClock = (...args) => callModule("fmtClock", ...args);
const normalizeGameKeys = (...args) => callModule("normalizeGameKeys", ...args);
const save = (...args) => callModule("save", ...args);
const renderDrive = (...args) => callModule("renderDrive", ...args);
const setTab = (...args) => callModule("setTab", ...args);
// handball_muse modulo 07-export-drive-config.js - Exportacao CSV/JSON e configuracao Drive guardada no aparelho.
import { deviceRole } from "./07b-drive-config.mjs?v=v8.101.0";
import { assertLocalMp4Identity, clipStatusBadge, hasLocalVideo, localVideoFiles, postgameMeta, seekLocalVideo } from "./07c-video-base-cortes.mjs?v=v8.101.0";
import { analysisDecimal, analysisPercent, localAnalysisMeasurementText, waitVideoEvent } from "./07e-video-analise-local.mjs?v=v8.101.0";
import { writeClipReview, writePostgameVideo } from "./07i-video-revisao-bind.mjs?v=v8.101.0";
// __HM_BODY__
// Etapa 9: POC Nvidia OPCIONAL no Mac. Frames seleccionados do MP4
// local so saem do Mac com consentimento explicito por execucao
// (checkbox + confirmacao com contagens exactas). Chave mascarada so
// neste aparelho, nunca sincroniza. Sem chave/consentimento ou com
// erro, o nucleo local continua. Sugestoes so aplicam por botao.
export let nvidiaPocState=null; // {gameId,running,controller,status}
export function nvidiaKeyConfigured(){
  if(ctx.nvidiaBridgeMode)return true;
  return !!(ctx.driveConfig&&String(ctx.driveConfig.nvidiaLocalPair||"").trim());
}
export function nvidiaSuggestionRows(g,meta,canEdit){
  const clips=meta.clips||{};
  const order={proposta:0,medicao:1,aplicada:2,ignorada:3};
  const suggestions=Object.values((meta.nvidiaPoc&&meta.nvidiaPoc.suggestions)||{})
    .filter(s=>clips[s.clipId])
    .sort((a,b)=>(order[a.status]-order[b.status])||
      a.suggestedStartSeconds-b.suggestedStartSeconds);
  if(!suggestions.length)
    return '<p class="hint">Ainda sem sugestões Nvidia. O POC é opcional: o núcleo local das etapas 3–8 não precisa de chave nem de enviar frames.</p>';
  const statusLabel={proposta:"Sugestão Nvidia por aplicar",
    medicao:"Medição Nvidia (confirmado)",aplicada:"Aplicada por ti",
    ignorada:"Ignorada por ti"};
  return suggestions.slice(0,60).map(suggestion=>{
    const clip=clips[suggestion.clipId];
    const obsolete=suggestion.status==="proposta"&&
      (Math.round(clip.startSeconds)!==suggestion.currentStartSeconds||
       Math.round(clip.endSeconds)!==suggestion.currentEndSeconds);
    const actions=canEdit?`<span class="localAnalysisActions">
      ${hasLocalVideo(g)?`<button class="hm-btn" type="button" data-nvidia-preview="${suggestion.currentStartSeconds}">▶ Actual ${fmtClock(suggestion.currentStartSeconds)}</button>
      <button class="hm-btn" type="button" data-nvidia-preview="${suggestion.suggestedStartSeconds}">▶ Sugestão ${fmtClock(suggestion.suggestedStartSeconds)}</button>`:""}
      ${suggestion.status==="proposta"&&clip.status==="proposto"&&!obsolete?
        `<button type="button" class="hm-btn hm-btn-primary" data-nvidia-apply="${escHtml(suggestion.clipId)}">Aplicar sugestão Nvidia</button>`:""}
      ${suggestion.status==="proposta"?
         `<button class="hm-btn" type="button" data-nvidia-ignore="${escHtml(suggestion.clipId)}">Ignorar</button>`:""}
      </span>`:"";
    return `<div class="localAnalysisRow">
      <span><b>${escHtml(clip.label)}</b>
      <span class="clipStatusBadge localAnalysisStatus-${escHtml(suggestion.status)}">${escHtml(statusLabel[suggestion.status]||suggestion.status)}</span>
      <small>actual ${fmtClock(suggestion.currentStartSeconds)}–${fmtClock(suggestion.currentEndSeconds)} → sugerido ${fmtClock(suggestion.suggestedStartSeconds)}–${fmtClock(suggestion.suggestedEndSeconds)} · confiança ${escHtml(suggestion.confidence)} (${analysisPercent(suggestion.score)})</small>
      <small>${escHtml(suggestion.reason)}</small>
      ${obsolete?'<small><b>Sugestão obsoleta recusada:</b> a janela do corte mudou depois do POC. Corre o POC outra vez; aplicar por cima apagaria a correcção mais recente.</small>':""}
      ${suggestion.status==="aplicada"?'<small>Proveniência Nvidia: esta janela não alimenta padrões de margem nem conta como referência independente na medição.</small>':""}
      ${actions}</span></div>`;
  }).join("");
}
export function nvidiaPocSectionHtml(g,meta,canEdit){
  const poc=HandballPostgameSync.normalizeNvidiaPoc(meta.nvidiaPoc);
  const settings=poc.settings;
  const summary=HandballNvidiaPoc.nvidiaPocSummary(poc);
  const last=summary.lastRun;
  const running=!!(nvidiaPocState&&nvidiaPocState.running&&
    nvidiaPocState.gameId===g.id);
  const plan=HandballNvidiaPoc.buildNvidiaPlan(meta.clips||{},settings);
  const lastText=last?("Último POC no Mac: "+
    escHtml(String(last.finishedAt||last.startedAt||"").slice(0,16).replace("T"," "))+
    " · "+escHtml(last.status)+" · modelo "+escHtml(last.model||"—")+
    " · "+last.requests+" pedido(s) · "+last.framesSent+" frame(s) enviados ("+
    Math.round((last.bytesSent||0)/1024)+" KB) · "+last.totalTokens+
    " token(s)"+(last.estimatedCostEur!=null?
      " · custo estimado "+String(last.estimatedCostEur).replace(".",",")+" €":
      " · custo € por definir (sem preço por tokens)")+
    (last.totalProcessingSeconds!=null?
      " · tempo total "+analysisDecimal(last.totalProcessingSeconds)+
      " (extracção "+analysisDecimal(last.extractionSeconds)+
      " + API "+analysisDecimal(last.apiSeconds)+")":
      last.processingSeconds!=null?
      " · "+analysisDecimal(last.processingSeconds)+
      " (execução antiga sem tempo total com extracção)":"")+"."):"";
  const compareText=last?
    "Comparação com o método local no mesmo conjunto — "+
    (last.comparableConfirmed||0)+" confirmado(s) comparável(is), mínimo "+
    (last.minimumConfirmed||HandballNvidiaPoc.NVIDIA_MIN_COMPARABLE_CONFIRMED)+
    (last.sampleSufficient?" (amostra suficiente)":" (amostra insuficiente, sem veredicto de ganho/perda)")+
    " — Nvidia: "+
    escHtml(localAnalysisMeasurementText(last.measurement))+
    (last.localMeasurement&&last.localMeasurement.confirmed?
      " Local: "+escHtml(localAnalysisMeasurementText(last.localMeasurement)):
      " Local: sem medição no mesmo conjunto.")+
    (last.totalProcessingSeconds!=null&&last.localProcessingSeconds!=null?
      " Tempo total Nvidia "+analysisDecimal(last.totalProcessingSeconds)+
      " vs local "+analysisDecimal(last.localProcessingSeconds)+".":"")+
    (last.verdict?" Veredicto: "+escHtml(last.verdict):""):"";
  return `<div class="videoCard localAnalysisCard" id="nvidiaPocCard"><h4>POC Nvidia opcional — frames seleccionados</h4>
  <p class="hint">${canEdit?
    "Opcional e desligado sem chave: envia só frames JPEG seleccionados do MP4 deste Mac para a Nvidia, <b>apenas com o teu consentimento explícito em cada execução</b>, sem nomes nem vídeo inteiro. A chave fica só na memória do ajudante local deste Mac e nunca entra na app nem sincroniza. As respostas são sugestões; <b>nunca aplica sozinha</b>."
    :"O POC Nvidia faz-se só no Mac, com consentimento por execução. Aqui vês resumo e sugestões sincronizadas como metadados; chave e frames nunca vêm para este aparelho."}
  ${lastText}</p>
  <div class="clipConsultKpis localAnalysisKpis">
    <span><b>${canEdit?(nvidiaKeyConfigured()?"Configurada":"Por configurar"):"Só no Mac"}</b><small>ajudante local emparelhado</small></span>
    <span><b>${summary.proposed}</b><small>sugestões Nvidia por aplicar</small></span>
    <span><b>${last?last.framesSent+" frames":"—"}</b><small>enviados no último POC</small></span>
    <span><b>${last&&last.measurement&&last.measurement.confirmed?last.measurement.correctionsAvoided+" evitadas":"—"}</b><small>correcções evitadas (medição)</small></span>
  </div>
  ${compareText?'<p class="hint" id="nvidiaCompare">'+compareText+"</p>":""}
  ${canEdit?`<div class="localAnalysisControls">
    <label>Modelo de visão Nvidia<input id="nvidiaModel" type="text" value="${escHtml(settings.model)}" autocapitalize="none" spellcheck="false"></label>
    <label>Cortes no POC (máx. ${HandballNvidiaPoc.NVIDIA_LIMITS.maxClips})<input id="nvidiaMaxClips" type="number" min="1" max="${HandballNvidiaPoc.NVIDIA_LIMITS.maxClips}" step="1" value="${settings.maxClips}"></label>
    <label>Preço € / milhão de tokens (opcional)<input id="nvidiaPrice" type="number" min="0" step="0.01" value="${settings.pricePerMillionTokensEur==null?"":settings.pricePerMillionTokensEur}" placeholder="sem preço = sem € inventado"></label>
  </div>
  <p class="hint" id="nvidiaPlanStatus">Plano actual: ${plan.items.length} corte(s) (${plan.confirmedIndependent} confirmado(s) independente(s) para medição, mínimo ${plan.minimumConfirmed}; ${plan.proposed} proposto(s)), até ${plan.estimatedFrames} frame(s) JPEG de ${HandballNvidiaPoc.NVIDIA_LIMITS.frameWidth}px, ${plan.estimatedRequests} pedido(s). Limites duros: ${HandballNvidiaPoc.NVIDIA_LIMITS.maxFrames} frames e ${Math.round(HandballNvidiaPoc.NVIDIA_LIMITS.maxTotalBytes/1048576)} MB por execução. ${escHtml(plan.warnings.join(" "))}</p>
  <p class="hint">${nvidiaKeyConfigured()?
    "Ajudante local emparelhado nas Definições. Mantém a janela dele aberta."
    :"Sem ajudante local emparelhado: corre-o em Mais → Definições → API Nvidia e mete o código. Sem isso, este POC fica desligado e o núcleo local continua."}</p>
  <label class="videoConfirm"><input id="nvidiaConsent" type="checkbox"> Consinto enviar os frames seleccionados deste MP4 para a Nvidia nesta execução. Sei que saem do Mac para um serviço externo, sem nomes nem vídeo inteiro, mas com atletas visíveis e <b>podem incluir menores</b>; só consinto se tiver autorização para isso. Nos termos de teste a Nvidia pode recolher conteúdo enviado/gerado para melhorar produtos/modelos; dados pessoais não devem ser enviados salvo permissão expressa. Não consinto frames com menores ou atletas identificáveis sem base e autorização claras.</label>
  <p class="row"><button id="nvidiaRunBtn" class="hm-btn hm-btn-primary" style="flex:1;padding:14px" ${running?"disabled":""}>Correr POC Nvidia com consentimento</button>
  <button class="hm-btn" id="nvidiaCancelBtn" style="flex:1;padding:12px" ${running?"":"disabled"}>Cancelar POC</button></p>
  <div class="clipExportProgress" ${running?"":"hidden"} id="nvidiaProgressBox">
    <progress id="nvidiaProgress" max="1" value="0"></progress>
    <span id="nvidiaStatus" class="hint">${escHtml(nvidiaPocState&&nvidiaPocState.gameId===g.id?nvidiaPocState.status||"A correr POC…":"A correr POC…")}</span>
  </div>`:""}
  <div id="nvidiaSuggestions">${nvidiaSuggestionRows(g,meta,canEdit)}</div>
  <p class="hint">Privacidade e custo frios: método local envia 0 frames e custa 0 € de API; Nvidia recebe frames com atletas visíveis, que podem incluir menores, e pode cobrar/limitar pela tua conta. Nos termos de teste a Nvidia pode recolher conteúdo para melhorar produtos/modelos; dados pessoais exigem permissão expressa do serviço. Só fica por rotina se ganhar claramente ao local em precisão, tempo total e custo, medido em pelo menos ${HandballNvidiaPoc.NVIDIA_MIN_COMPARABLE_CONFIRMED} confirmados independentes no mesmo conjunto. Sugestão aplicada fica com proveniência Nvidia e não alimenta padrões nem medição independente.</p>
  </div>`;
}
export function readNvidiaSettings(){
  const value=id=>{const el=$(id);return el?el.value:"";};
  return HandballPostgameSync.normalizeNvidiaPocSettings({
    model:value("nvidiaModel"),
    maxClips:Number(value("nvidiaMaxClips"))||6,
    pricePerMillionTokensEur:value("nvidiaPrice")===""?null:Number(value("nvidiaPrice")),
    updatedAt:new Date().toISOString()
  });
}
export function setNvidiaProgress(fraction,text){
  const box=$("nvidiaProgressBox"),bar=$("nvidiaProgress"),status=$("nvidiaStatus");
  if(box)box.hidden=false;
  if(bar)bar.value=Math.min(1,Math.max(0,fraction||0));
  if(status)status.textContent=text;
  if(nvidiaPocState)nvidiaPocState.status=text;
}
export async function extractNvidiaFrames(g,plan,hooks){
  hooks=hooks||{};
  const entry=localVideoFiles.get(g.id);
  if(!entry)throw new Error("MP4 local não seleccionado nesta sessão do Mac.");
  const video=document.createElement("video");
  video.src=entry.url; video.muted=true; video.playsInline=true; video.preload="auto";
  const canvas=document.createElement("canvas");
  const context=canvas.getContext&&canvas.getContext("2d");
  if(!context)throw new Error("Este Safari não deu canvas para extrair frames do MP4 local.");
  const items=[];
  try{
    if(video.readyState<1)await waitVideoEvent(video,"loadedmetadata",30000,hooks.signal);
    const duration=Number.isFinite(video.duration)?video.duration:null;
    assertLocalMp4Identity(g,duration);
    const width=Math.min(HandballNvidiaPoc.NVIDIA_LIMITS.frameWidth,
      video.videoWidth||HandballNvidiaPoc.NVIDIA_LIMITS.frameWidth);
    const height=Math.max(2,Math.round(width*
      ((video.videoHeight||9)/Math.max(1,video.videoWidth||16))));
    canvas.width=width; canvas.height=height;
    let done=0;
    const total=plan.estimatedFrames||1;
    for(const item of plan.items){
      const frames=[];
      for(const second of item.frameTimes){
        if(hooks.signal&&hooks.signal.aborted)
          throw new DOMException("POC cancelado.","AbortError");
        if(duration!==null&&second>duration)continue;
        try{
          video.currentTime=Math.max(0,second);
          await waitVideoEvent(video,"seeked",8000,hooks.signal);
          if(Math.abs(video.currentTime-second)>1.5||video.readyState<2)
            throw new Error("seek nao verificado");
          context.drawImage(video,0,0,canvas.width,canvas.height);
          const dataUrl=canvas.toDataURL("image/jpeg",
            HandballNvidiaPoc.NVIDIA_LIMITS.frameQuality);
          const bytes=Math.round((dataUrl.length-dataUrl.indexOf(",")-1)*3/4);
          if(bytes<=HandballNvidiaPoc.NVIDIA_LIMITS.maxFrameBytes)
            frames.push({second,dataUrl,bytes});
          else frames.dropped=(frames.dropped||0)+1;
        }catch(error){
          if(error&&error.name==="AbortError")throw error;
        }
        done++;
        if(typeof hooks.onProgress==="function")
          hooks.onProgress(done/total,done,total);
      }
      items.push({item,frames,droppedFrames:frames.dropped||0});
    }
    return items;
  }finally{
    try{video.pause();}catch(e){}
    video.removeAttribute("src");
    try{video.load();}catch(e){}
  }
}
export async function runNvidiaPocForGame(g,rerender){
  if(deviceRole()!=="postgame"){
    mostrarMensagem("O POC Nvidia só se faz no Mac em Pós-jogo.");return null;}
  if(nvidiaPocState&&nvidiaPocState.running){
    mostrarMensagem("Já há um POC Nvidia a correr. Cancela ou espera.");return null;}
  if(!nvidiaKeyConfigured()){
    mostrarMensagem("Sem ajudante local Nvidia emparelhado o POC fica desligado. Corre o ajudante em Mais → Definições → API Nvidia; o núcleo local continua disponível.");return null;}
  const consentEl=$("nvidiaConsent");
  if(!consentEl||!consentEl.checked){
    mostrarMensagem("Sem consentimento explícito não envio frames para a Nvidia. Marca a caixa de consentimento desta execução.");return null;}
  if(!hasLocalVideo(g)){
    mostrarMensagem("Selecciona primeiro o MP4 local na aba Vídeo, nesta sessão do Mac. O YouTube não dá frames à app.");return null;}
  const settings=readNvidiaSettings();
  const metaBefore=postgameMeta(g);
  const plan=HandballNvidiaPoc.buildNvidiaPlan(metaBefore.clips||{},settings);
  if(!plan.items.length){
    mostrarMensagem(plan.warnings.join(" ")||"Sem cortes para o POC.");return null;}
  const controller=new AbortController();
  const startedAt=new Date().toISOString();
  const runId="nvidia-"+startedAt.replace(/[^0-9]/g,"").slice(0,14)+"-"+
    Math.random().toString(36).slice(2,7);
  nvidiaPocState={gameId:g.id,running:true,controller,
    status:"A extrair frames seleccionados no Mac…"};
  rerender();
  try{
    setNvidiaProgress(0.02,"A extrair até "+plan.estimatedFrames+
      " frame(s) no Mac, ainda sem enviar nada…");
    const extractionStartedMs=Date.now();
    const items=await extractNvidiaFrames(g,plan,{
      signal:controller.signal,
      onProgress:(fraction,done,total)=>setNvidiaProgress(
        0.02+fraction*0.38,"Frames extraídos no Mac "+done+"/"+total+"…")});
    const extractionSeconds=Math.round(
      (Date.now()-extractionStartedMs)/100)/10;
    const framesTotal=items.reduce((n,i)=>n+i.frames.length,0);
    const bytesTotal=items.reduce((n,i)=>n+
      i.frames.reduce((k,f)=>k+f.dataUrl.length,0),0);
    const droppedFrames=items.reduce((n,i)=>n+(i.droppedFrames||0),0);
    const thinClips=items.filter(i=>i.frames.length<2).length;
    if(!framesTotal)throw new Error("Não consegui extrair frames deste MP4; nada foi enviado.");
    const confirmed=await confirmarNaApp("Enviar agora "+framesTotal+
      " frame(s) JPEG (payload ~"+Math.round(bytesTotal/1024)+" KB) de "+
      items.length+" corte(s) para a Nvidia, modelo "+settings.model+
      "? Saem do Mac para um serviço externo, sem nomes nem vídeo inteiro, "+
      "mas com atletas visíveis e podem incluir menores. Só confirma se "+
      "tiveres autorização. Retenção e uso regem-se pela tua conta e pelos "+
      "termos/privacidade da Nvidia; a app não garante apagamento nem "+
      "prazo de retenção. Pode ter custo/limites na tua conta."+
      (droppedFrames?" "+droppedFrames+" frame(s) grandes foram descartados.":"")+
      (thinClips?" "+thinClips+" corte(s) ficam com menos de 2 frames.":""));
    if(!confirmed){
      nvidiaPocState={gameId:g.id,running:false,controller:null,
        status:"Envio cancelado antes de sair do Mac."};
      rerender();
      mostrarMensagem("POC cancelado antes do envio: nenhum frame saiu do Mac.");
      return null;
    }
    setNvidiaProgress(0.45,"A enviar frames consentidos para a Nvidia…");
    const result=await HandballNvidiaPoc.runNvidiaPoc({
      consent:true,
      pairCode:ctx.driveConfig.nvidiaLocalPair,
      model:settings.model,items,runId,extractionSeconds,
      signal:controller.signal,
      onProgress:(done,total)=>setNvidiaProgress(
        0.45+(total?done/total:1)*0.5,
        "Pedidos Nvidia "+done+"/"+total+"…")});
    const meta=postgameMeta(g);
    const localSummary=HandballLocalAnalysis.localAnalysisSummary(
      HandballPostgameSync.normalizeLocalAnalysis(meta.localAnalysis));
    const localLast=localSummary.lastRun;
    const comparison=HandballNvidiaPoc.compareNvidiaVsLocal(
      meta.clips||{},result,localLast?{
        measurement:localLast.measurement,
        evaluations:localLast.evaluations,
        processingSeconds:localLast.processingSeconds}:null,
      {pricePerMillionTokensEur:settings.pricePerMillionTokensEur,
        extractionSeconds});
    const finishedAt=new Date().toISOString();
    const cancelled=result.failures.some(f=>f.kind==="cancelado");
    const run=HandballPostgameSync.normalizeNvidiaPocRun({
      id:runId,
      status:cancelled?"cancelado":result.failures.length?
        (result.evaluations.length?"parcial":"falhou"):"concluido",
      model:settings.model,
      clipsAnalyzed:result.evaluations.length,
      requests:result.requests,framesSent:result.framesSent,
      bytesSent:result.bytesSent,
      promptTokens:result.tokens.prompt,
      completionTokens:result.tokens.completion,
      totalTokens:result.tokens.total,
      estimatedCostEur:comparison.estimatedCostEur,
      suggestions:Object.keys(result.suggestions).length,
      failures:result.failures.length,
      processingSeconds:comparison.totalProcessingSeconds ??
        result.processingSeconds,
      extractionSeconds:comparison.nvidiaExtractionSeconds,
      apiSeconds:comparison.nvidiaApiSeconds,
      totalProcessingSeconds:comparison.totalProcessingSeconds,
      localProcessingSeconds:comparison.localSeconds,
      measurement:comparison.nvidiaMeasurement,
      localMeasurement:comparison.localMeasurement,
      evaluations:result.evaluations,
      comparisonClipIds:comparison.comparisonClipIds,
      comparableConfirmed:comparison.comparableConfirmed,
      minimumConfirmed:comparison.minimumConfirmed,
      sampleSufficient:comparison.sampleSufficient,
      verdict:comparison.verdict+" "+comparison.privacy,
      warnings:[...plan.warnings,
        ...result.failures.map(f=>f.message)],
      error:result.failures.length?result.failures[0].message:"",
      startedAt,finishedAt,updatedAt:finishedAt,deviceRole:"postgame"
    });
    const previous=HandballPostgameSync.normalizeNvidiaPoc(meta.nvidiaPoc);
    const mergedSuggestions={...previous.suggestions};
    result.evaluations.forEach(evaluation=>{
      const old=mergedSuggestions[evaluation.clipId];
      if(old&&(old.status==="ignorada"||old.status==="aplicada"))return;
      if(result.suggestions[evaluation.clipId])
        mergedSuggestions[evaluation.clipId]=result.suggestions[evaluation.clipId];
      else delete mergedSuggestions[evaluation.clipId];
    });
    writePostgameVideo(g,{nvidiaPoc:{settings,
      runs:[...previous.runs,run],suggestions:mergedSuggestions,
      updatedAt:finishedAt}});
    save({touchGame:false});
    nvidiaPocState={gameId:g.id,running:false,controller:null,
      status:"POC Nvidia terminado."};
    rerender();
    mostrarMensagem("POC Nvidia "+run.status+": "+run.requests+
      " pedido(s), "+run.framesSent+" frame(s), "+run.suggestions+
      " sugestão(ões), "+run.totalTokens+" token(s)"+
      (run.estimatedCostEur!=null?", custo estimado "+
        String(run.estimatedCostEur).replace(".",",")+" €":"")+
      ". "+comparison.verdict+" Nada foi aplicado sozinho.");
    return {run,result,comparison};
  }catch(error){
    const cancelled=error&&error.name==="AbortError";
    nvidiaPocState={gameId:g.id,running:false,controller:null,
      status:cancelled?"POC cancelado.":"POC falhou."};
    rerender();
    mostrarMensagem(cancelled?
      "POC Nvidia cancelado. Sugestões anteriores e cortes intactos.":
      "POC Nvidia falhou: "+String(error&&error.message||error)+
      " Cortes intactos; núcleo local continua disponível.");
    return null;
  }
}
export function applyNvidiaForGame(g,ids){
  if(deviceRole()!=="postgame")return null;
  const meta=postgameMeta(g);
  const poc=HandballPostgameSync.normalizeNvidiaPoc(meta.nvidiaPoc);
  const result=HandballNvidiaPoc.applyNvidiaSuggestions(
    meta.clips||{},poc.suggestions,ids||[]);
  if(result.applied.length){
    writeClipReview(g,result.clips);
    writePostgameVideo(g,{nvidiaPoc:{...poc,
      suggestions:result.suggestions,updatedAt:new Date().toISOString()}});
  }
  return result;
}
export function ignoreNvidiaForGame(g,ids){
  if(deviceRole()!=="postgame")return null;
  const meta=postgameMeta(g);
  const poc=HandballPostgameSync.normalizeNvidiaPoc(meta.nvidiaPoc);
  const result=HandballNvidiaPoc.ignoreNvidiaSuggestions(
    poc.suggestions,ids||[]);
  if(result.ignored)writePostgameVideo(g,{nvidiaPoc:{...poc,
    suggestions:result.suggestions,updatedAt:new Date().toISOString()}});
  return result;
}
export function bindNvidiaSection(g,rerender){
  if(deviceRole()!=="postgame")return;
  const runBtn=$("nvidiaRunBtn");
  if(runBtn)runBtn.onclick=()=>runNvidiaPocForGame(g,rerender);
  const cancelBtn=$("nvidiaCancelBtn");
  if(cancelBtn)cancelBtn.onclick=()=>{
    if(nvidiaPocState&&nvidiaPocState.controller)
      nvidiaPocState.controller.abort();
    setNvidiaProgress(0,"A cancelar POC Nvidia…");};
  document.querySelectorAll("[data-nvidia-preview]").forEach(btn=>{
    btn.onclick=()=>seekLocalVideo(g,Number(btn.dataset.nvidiaPreview));});
  document.querySelectorAll("[data-nvidia-apply]").forEach(btn=>{
    btn.onclick=()=>{
      const result=applyNvidiaForGame(g,[btn.dataset.nvidiaApply]);
      if(!result||!result.applied.length){
        mostrarMensagem(result&&result.skippedReasons&&
          result.skippedReasons[btn.dataset.nvidiaApply]==="obsoleta"?
          "Sugestão Nvidia obsoleta recusada: a janela do corte mudou depois do POC. Corre o POC outra vez.":
          "Sugestão Nvidia já não está aplicável.");return;}
      save({touchGame:false}); rerender();
      mostrarMensagem("Sugestão Nvidia aplicada por ti e corte confirmado, com proveniência Nvidia: não alimenta padrões de margem nem medição independente. Sincroniza para o iPad ver o timestamp.");};});
  document.querySelectorAll("[data-nvidia-ignore]").forEach(btn=>{
    btn.onclick=()=>{
      const result=ignoreNvidiaForGame(g,[btn.dataset.nvidiaIgnore]);
      if(!result||!result.ignored)return;
      save({touchGame:false}); rerender();
      mostrarMensagem("Sugestão Nvidia ignorada. O corte não mudou.");};});
}


export const api = registerModule("07f-video-nvidia.mjs", { runNvidiaPocForGame, applyNvidiaForGame, ignoreNvidiaForGame, nvidiaPocSectionHtml }, "video");
