// handball_muse dominio video: 07d-video-exportacao.mjs (etapa 4, extraido de 07-export-drive-config.mjs sem mudar comportamento).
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
import { download } from "./07a-exportacao.mjs?v=v8.120.0";
import { deviceRole } from "./07b-drive-config.mjs?v=v8.120.0";
import { hasLocalVideo, localVideoFiles, postgameMeta } from "./07c-video-base-cortes.mjs?v=v8.120.0";
import { writePostgameVideo } from "./07i-video-revisao-bind.mjs?v=v8.120.0";
// __HM_BODY__
// Etapa 6: exportacao de cortes no Mac a partir do MP4 local. Gravacao
// no browser (MediaRecorder) em tempo real, fila sequencial um ficheiro
// de cada vez para nao rebentar a memoria do Safari. Safari nao tem
// HTMLMediaElement.captureStream: rota principal canvas+WebAudio,
// captureStream nativo como alternativa. So MP4 a serio, blob verificado
// (imagem/audio/duracao/resolucao/seek) e falha sistematica para a fila.
// Registo e timestamps sincronizam como metadados; video nunca na Drive.
export let clipExportState=null; // {gameId,running,controller,results:[{name,url,size}],status}
export function currentExportPlan(g){
  const scopeEl=$("clipExportScope"),catEl=$("clipExportCategory");
  return HandballClipExport.buildExportPlan(g,postgameMeta(g),{
    scope:scopeEl?scopeEl.value:"confirmados",
    category:catEl?catEl.value:""});
}
export function exportPlanSummaryText(plan){
  const mb=plan.estimatedBytes==null?"":(" · estimativa "+
    Math.max(1,Math.round((plan.estimatedBytesMin||plan.estimatedBytes)/1048576))+"–"+
    Math.max(1,Math.round((plan.estimatedBytesMax||plan.estimatedBytes)/1048576))+
    " MB (bitrate variável)");
  return plan.items.length+" corte(s) · "+fmtClock(plan.totalDurationSeconds)+
    " de vídeo · gravação em tempo real (cerca de "+
    Math.max(1,Math.ceil(plan.estimatedSeconds/60))+" min)"+mb+
    (plan.warnings.length?" · "+plan.warnings.join(" "):"");
}
export function updateExportPlanSummary(g){
  const el=$("clipExportPlan"); if(el)el.textContent=exportPlanSummaryText(currentExportPlan(g));
}
export function exportResultsHtml(g){
  if(!clipExportState||clipExportState.gameId!==g.id||!clipExportState.results.length)return "";
  return `<div class="clipExportResults"><b>Ficheiros prontos — descarrega cada um:</b>`+
    clipExportState.results.map(r=>
      `<a href="${escHtml(r.url)}" download="${escHtml(r.name)}">${escHtml(r.name)}`+
      (r.size?` (${(r.size/1048576).toFixed(1).replace(".",",")} MB)`:"")+`</a>`+
      (r.verification?`<small>Verificado: ${escHtml(r.route||"")} · `+
        `${r.verification.width||"?"}×${r.verification.height||"?"} · `+
        `${r.verification.durationSeconds==null?"?":r.verification.durationSeconds.toFixed(1).replace(".",",")}s · `+
        `áudio ${r.verification.audioTrack?"com faixa":"não confirmado"}`+
        (r.verification.warnings&&r.verification.warnings.length
          ?" · "+escHtml(r.verification.warnings.join(" ")):"")+`</small>`:"")
      ).join("")+
    `<small>Os links vivem só nesta sessão do browser. Depois de descarregar, sincroniza para o iPad receber o registo e os timestamps.</small></div>`;
}
export function exportSectionHtml(g,meta,canEdit,clipSummary){
  const plan=HandballClipExport.buildExportPlan(g,meta,{scope:"confirmados"});
  const last=(meta.exports||[])[(meta.exports||[]).length-1];
  const lastText=last?("Última exportação no Mac: "+escHtml(String(last.exportedAt||"").slice(0,16).replace("T"," "))+
    " · "+(last.mode==="treino"?"lista completa de treino":"cortes individuais")+
    " · "+last.exportedClips+"/"+last.totalClips+" corte(s) · "+escHtml(last.status)+
    (last.trainingFile?" · "+escHtml(last.trainingFile):"")+
    (last.files&&last.files.length?" · "+last.files.length+" ficheiro(s)":"")+"."):"";
  const running=!!(clipExportState&&clipExportState.running&&clipExportState.gameId===g.id);
  return `<div class="hm-card videoCard" id="videoStepExportar"><h4 tabindex="-1">Exportação dos cortes</h4>
  <p class="hint">${canEdit?
    "Cria ficheiros MP4 dos cortes confirmados. Demora o tempo dos cortes; mantém esta aba aberta."
    :"A exportação MP4 faz-se no Mac a partir do MP4 local. Aqui no iPad recebes os timestamps sincronizados, abres cada corte no YouTube e podes descarregar a lista de timestamps."}
  ${lastText}</p>
  <div class="row">
    <select id="clipExportScope" style="flex:1">${HandballClipExport.EXPORT_SCOPES.map(s=>
      `<option value="${s.key}">${escHtml(s.label)}</option>`).join("")}</select>
    <select id="clipExportCategory" style="flex:1"><option value="">Todas as listas</option>${HandballPostgameSync.AUTOMATIC_CLIP_CATEGORIES.map(cat=>
      `<option value="${cat.key}">${escHtml(cat.label)} (${clipSummary.byCategory[cat.key]||0})</option>`).join("")}</select>
  </div>
  <p class="hint" id="clipExportPlan">${escHtml(exportPlanSummaryText(plan))}</p>
  ${canEdit?`<p class="hint" id="clipExportRoute">Motor neste browser: ${escHtml(exportCapabilities().label)}. Mantém esta aba visível durante a gravação.</p>
  <p class="hint" id="clipExportSource">${hasLocalVideo(g)?
    "MP4 seleccionado nesta sessão: "+escHtml(localVideoFiles.get(g.id).name)+" — pronto para exportar."
    :"Selecciona primeiro o MP4 na aba Vídeo, nesta sessão, para exportar."}</p>
  <p class="row"><button id="clipExportIndividualBtn" class="hm-btn hm-btn-primary" style="flex:1;padding:14px" ${running?"disabled":""}>Exportar cortes MP4 individuais</button>
  <button id="clipExportTrainingBtn" class="hm-btn hm-btn-primary" style="flex:1;padding:14px" ${running?"disabled":""}>Exportar lista completa de treino</button>
  <button class="hm-btn" id="clipExportCancelBtn" style="flex:1;padding:12px" ${running?"":"disabled"}>Cancelar exportação</button></p>`:""}
  <div class="clipExportProgress" ${running?"":"hidden"} id="clipExportProgressBox">
    <progress id="clipExportProgress" max="1" value="0"></progress>
    <span id="clipExportStatus" class="hint">A preparar…</span>
  </div>
  <p class="row"><button class="hm-btn" id="clipTimestampsJsonBtn" style="flex:1;padding:12px">Descarregar timestamps JSON</button>
  <button class="hm-btn" id="clipTimestampsCsvBtn" style="flex:1;padding:12px">Descarregar timestamps CSV</button></p>
  <div id="clipExportResults">${exportResultsHtml(g)}</div>
  </div>`;
}
export function timestampsManifestForGame(g,plan){
  return HandballClipExport.timestampsManifest(g,postgameMeta(g),plan||currentExportPlan(g));
}
export function downloadTimestamps(g,ext){
  const plan=currentExportPlan(g);
  if(!plan.items.length){
    mostrarMensagem("Sem cortes neste âmbito para gerar timestamps. Gera e confirma cortes primeiro.");return;}
  const manifest=timestampsManifestForGame(g,plan);
  if(ext==="csv")download(plan.timestampsCsvName,HandballClipExport.timestampsCsv(manifest),"text/csv");
  else download(plan.timestampsJsonName,JSON.stringify(manifest,null,2),"application/json");
}
export const MP4_MIME_CANDIDATES=[
  'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',
  "video/mp4;codecs=avc1,mp4a.40.2",
  "video/mp4"
];
export function supportedMp4Mime(){
  if(typeof MediaRecorder==="undefined"||typeof MediaRecorder.isTypeSupported!=="function")return "";
  return MP4_MIME_CANDIDATES.find(m=>{try{return MediaRecorder.isTypeSupported(m);}catch(e){return false;}})||"";
}
// Deteccao de capacidades sem efeitos secundarios (nao cria AudioContext
// no render): Safari nao tem HTMLMediaElement.captureStream, por isso a
// rota principal e canvas+WebAudio; captureStream nativo e alternativa.
export function exportCapabilities(){
  const AudioCtor=typeof window!=="undefined"
    ?(window.AudioContext||window.webkitAudioContext):null;
  let canvas2d=false;
  try{canvas2d=!!document.createElement("canvas").getContext("2d");}catch(e){}
  return HandballClipExport.assessExportCapabilities({
    mediaRecorder:typeof MediaRecorder!=="undefined",
    mp4Mime:supportedMp4Mime(),
    videoCaptureStream:typeof HTMLMediaElement!=="undefined"&&
      !!(HTMLMediaElement.prototype.captureStream||
         HTMLMediaElement.prototype.mozCaptureStream),
    canvasCaptureStream:typeof HTMLCanvasElement!=="undefined"&&
      !!HTMLCanvasElement.prototype.captureStream,
    canvas2d,
    webAudio:!!AudioCtor,
    mediaElementSource:!!(AudioCtor&&AudioCtor.prototype.createMediaElementSource),
    mediaStreamDestination:!!(AudioCtor&&AudioCtor.prototype.createMediaStreamDestination)
  });
}
// AudioContext partilhado, criado/retomado no clique de exportar (gesto do
// utilizador); criado tarde, o Safari pode mante-lo suspenso e gravar mudo.
export let exportAudioContext=null;
export function primeExportAudio(){
  const AudioCtor=window.AudioContext||window.webkitAudioContext;
  if(!AudioCtor)return null;
  if(!exportAudioContext)exportAudioContext=new AudioCtor();
  if(exportAudioContext.state==="suspended")
    exportAudioContext.resume().catch(()=>{});
  return exportAudioContext;
}
export const exportWaitEvent=(target,name,timeoutMs,signal)=>new Promise((resolve,reject)=>{
  if(signal&&signal.aborted){reject(new DOMException("Exportação cancelada.","AbortError"));return;}
  const cleanup=()=>{clearTimeout(timer);
    target.removeEventListener(name,onEvent);
    if(signal)signal.removeEventListener("abort",onAbort);};
  const onEvent=()=>{cleanup();resolve();};
  const onAbort=()=>{cleanup();reject(new DOMException("Exportação cancelada.","AbortError"));};
  const timer=setTimeout(()=>{cleanup();reject(new Error(
    "O MP4 local não respondeu ("+name+")."));},timeoutMs||20000);
  target.addEventListener(name,onEvent,{once:true});
  if(signal)signal.addEventListener("abort",onAbort,{once:true});
});
// Seek verificado: depois de seeked, currentTime tem de estar no destino
// (tolerancia 1,5s); uma repeticao antes de desistir.
export async function seekExportVideo(video,seconds,signal){
  for(let attempt=0;attempt<2;attempt++){
    if(signal&&signal.aborted)
      throw new DOMException("Exportação cancelada.","AbortError");
    video.currentTime=Math.max(0,seconds);
    await exportWaitEvent(video,"seeked",20000,signal);
    if(Math.abs(video.currentTime-seconds)<=1.5)return;
  }
  throw HandballClipExport.exportError("fonte-sem-imagem",
    "O MP4 local não salta para "+Math.round(seconds)+
    "s (ficou em "+video.currentTime.toFixed(1)+"s). Confirma offsets/calibração.");
}
// Verificacao do ficheiro gravado: reler o blob, metadados, duracao
// (MediaRecorder pode dar Infinity ate um seek ao fim), resolucao, seek
// interno e frame desenhado. Sem isto, blob>0 nao prova nada.
export async function verifyExportedBlob(blob,expected,signal){
  const url=URL.createObjectURL(blob);
  const video=document.createElement("video");
  video.playsInline=true; video.preload="auto"; video.muted=true;
  let frameDrawn=false,frameUniform=null,seekOk=false;
  try{
    video.src=url;
    await exportWaitEvent(video,"loadedmetadata",20000,signal);
    let duration=video.duration;
    if(!Number.isFinite(duration)){
      video.currentTime=Number.MAX_SAFE_INTEGER;
      await Promise.race([
        exportWaitEvent(video,"durationchange",8000,signal),
        new Promise(r=>setTimeout(r,8000))]);
      duration=video.duration;
    }
    const seekTarget=Number.isFinite(duration)&&duration>1
      ?Math.min(0.5,duration/2):0;
    try{
      video.currentTime=seekTarget;
      await exportWaitEvent(video,"seeked",10000,signal);
      seekOk=Math.abs(video.currentTime-seekTarget)<=1.5;
    }catch(e){seekOk=false;}
    if(video.readyState<2){
      try{await exportWaitEvent(video,"loadeddata",8000,signal);}catch(e){if(e&&e.name==="AbortError")throw e;}
    }
    try{
      const canvas=document.createElement("canvas");
      canvas.width=64; canvas.height=36;
      const ctx2d=canvas.getContext("2d",{willReadFrequently:true});
      ctx2d.drawImage(video,0,0,64,36);
      const data=ctx2d.getImageData(0,0,64,36).data;
      let sum=0,sumSq=0,count=0;
      for(let i=0;i<data.length;i+=16){
        const lum=(data[i]+data[i+1]+data[i+2])/3;
        sum+=lum; sumSq+=lum*lum; count++;
      }
      const mean=count?sum/count:0;
      const variance=count?Math.max(0,sumSq/count-mean*mean):0;
      frameDrawn=count>0;
      frameUniform=variance<1;
    }catch(e){frameDrawn=false;}
    const audioTrack=!!(video.audioTracks&&video.audioTracks.length);
    return HandballClipExport.assessExportedClip({
      blobSize:blob.size,mimeType:blob.type,
      durationSeconds:Number.isFinite(duration)?duration:null,
      expectedDurationSeconds:expected.durationSeconds,
      width:video.videoWidth,height:video.videoHeight,
      expectedWidth:expected.width,seekOk,frameDrawn,frameUniform,
      route:expected.route,audioTrack,audioPeak:expected.audioPeak});
  }finally{
    try{video.pause();}catch(e){}
    video.removeAttribute("src");
    try{video.load();}catch(e){}
    URL.revokeObjectURL(url);
  }
}
// Grava segmentos do MP4 local num so ficheiro MP4. Um segmento = corte
// individual; varios = lista completa de treino (pausa a gravacao nos
// saltos). Rota canvas+WebAudio (Safari, sem captureStream do video):
// frames desenhados num canvas capturado a 30fps + audio do elemento via
// MediaElementSource para MediaStreamDestination (volume cheio, sem som
// nas colunas). Tempo real; cancelavel; blob verificado antes de pronto.
export async function recordClipSegments(g,segments,options){
  options=options||{};
  const entry=g&&localVideoFiles.get(g.id);
  if(!entry)throw new Error("MP4 local não seleccionado nesta sessão do Mac.");
  const caps=exportCapabilities();
  if(!caps.ok)throw HandballClipExport.exportError(
    !caps.caps.mediaRecorder?"sem-media-recorder":
    !caps.caps.mp4Mime?"sem-mp4":"sem-captura",
    "Exportação MP4 indisponível neste browser ("+caps.blockers.join("; ")+
    "). Não exportei WebM disfarçado de MP4; os timestamps continuam disponíveis e o YouTube abre cada corte.");
  const mime=caps.caps.mp4Mime, route=caps.route;
  const video=document.createElement("video");
  video.src=entry.url; video.playsInline=true; video.preload="auto";
  video.volume=1; video.muted=false;
  const totalSeconds=segments.reduce((n,s)=>n+Math.max(0,s.endSeconds-s.startSeconds),0);
  let elapsedBefore=0,recorder=null,stream=null,aborted=false;
  let canvas=null,drawTimer=null,rafId=null,audioNodes=[];
  let framesDrawn=0,lastFrameTime=-1,distinctFrameTimes=0,audioPeak=0;
  let chunkBytes=0;
  const onAbort=()=>{aborted=true; try{video.pause();}catch(e){}
    if(recorder&&recorder.state!=="inactive")try{recorder.stop();}catch(e){}};
  if(options.signal){
    if(options.signal.aborted)throw new DOMException("Exportação cancelada.","AbortError");
    options.signal.addEventListener("abort",onAbort,{once:true});
  }
  try{
    if(video.readyState<1)await exportWaitEvent(video,"loadedmetadata",30000,options.signal);
    if(aborted)throw new DOMException("Exportação cancelada.","AbortError");
    if(!(video.videoWidth>0)||!(video.videoHeight>0))
      throw HandballClipExport.exportError("fonte-sem-imagem",
        "O MP4 local não tem imagem legível neste Safari (sem resolução).");
    const meta=postgameMeta(g);
    if(meta.localMp4){
      const ref=meta.localMp4,file=entry.file;
      const sizeDiff=ref.size&&file&&file.size?Math.abs(file.size-ref.size)/ref.size:0;
      const durationDiff=ref.durationSeconds&&Number.isFinite(video.duration)
        ?Math.abs(video.duration-ref.durationSeconds):0;
      if(sizeDiff>0.01||durationDiff>2)
        throw HandballClipExport.exportError("fonte-divergente",
          "O MP4 seleccionado não bate com a referência guardada ("+
          (ref.name||"referência")+" vs "+entry.name+"; tamanho/duração diferentes). "+
          "Selecciona o MP4 deste jogo ou actualiza a referência na aba Vídeo antes de exportar.");
    }
    const srcBps=meta.localMp4&&meta.localMp4.size&&meta.localMp4.durationSeconds
      ?meta.localMp4.size*8/meta.localMp4.durationSeconds:0;
    const profile=HandballClipExport.exportEncodingProfile({
      width:video.videoWidth,height:video.videoHeight,
      sourceBitsPerSecond:srcBps||null});
    let audioTrack=false;
    if(route==="canvas-webaudio"){
      canvas=document.createElement("canvas");
      canvas.width=profile.width; canvas.height=profile.height;
      const ctx2d=canvas.getContext("2d");
      if(!ctx2d)throw HandballClipExport.exportError("sem-canvas",
        "Este Safari não deu contexto 2D para desenhar os frames da exportação.");
      const draw=()=>{
        try{ctx2d.drawImage(video,0,0,canvas.width,canvas.height);}catch(e){return;}
        framesDrawn++;
        if(Math.abs(video.currentTime-lastFrameTime)>0.01){
          distinctFrameTimes++; lastFrameTime=video.currentTime;
        }
      };
      draw();
      const loop=()=>{draw(); rafId=requestAnimationFrame(loop);};
      rafId=requestAnimationFrame(loop);
      // rAF abranda com a aba escondida; intervalo mantem frames a 30fps.
      drawTimer=setInterval(draw,33);
      const audioCtx=primeExportAudio();
      if(!audioCtx)throw HandballClipExport.exportError("sem-webaudio",
        "WebAudio indisponível neste Safari para capturar o áudio do MP4.");
      if(audioCtx.state==="suspended"){
        await audioCtx.resume().catch(()=>{});
        if(audioCtx.state==="suspended")
          throw HandballClipExport.exportError("audio-suspenso",
            "O áudio ficou suspenso pelo Safari. Carrega outra vez em Exportar (o clique liberta o áudio) e mantém esta aba visível.");
      }
      const source=audioCtx.createMediaElementSource(video);
      const gain=audioCtx.createGain(); gain.gain.value=1;
      const analyser=audioCtx.createAnalyser();
      analyser.fftSize=512;
      const destination=audioCtx.createMediaStreamDestination();
      source.connect(gain); gain.connect(analyser); analyser.connect(destination);
      audioNodes=[source,gain,analyser,destination];
      const samples=new Float32Array(analyser.fftSize);
      const sampleAudio=()=>{
        analyser.getFloatTimeDomainData(samples);
        for(let i=0;i<samples.length;i++)
          audioPeak=Math.max(audioPeak,Math.abs(samples[i]));
      };
      const audioTimer=setInterval(sampleAudio,100);
      audioNodes.push({disconnect:()=>clearInterval(audioTimer)});
      const canvasStream=canvas.captureStream(profile.fps);
      const videoTracks=canvasStream.getVideoTracks();
      const audioTracks=destination.stream.getAudioTracks();
      if(!videoTracks.length)throw HandballClipExport.exportError("sem-faixa-video",
        "O canvas não deu faixa de vídeo para gravar.");
      if(!audioTracks.length)throw HandballClipExport.exportError("sem-faixa-audio",
        "O WebAudio não deu faixa de áudio para gravar.");
      audioTrack=true;
      stream=new MediaStream([...videoTracks,...audioTracks]);
    }else{
      const capture=video.captureStream||video.mozCaptureStream;
      stream=capture.call(video);
      audioTrack=stream.getAudioTracks().length>0;
      const frameTimer=setInterval(()=>{
        if(Math.abs(video.currentTime-lastFrameTime)>0.01){
          distinctFrameTimes++; lastFrameTime=video.currentTime; framesDrawn++;
        }
      },100);
      audioNodes.push({disconnect:()=>clearInterval(frameTimer)});
      if(!stream.getVideoTracks().length)
        throw HandballClipExport.exportError("sem-faixa-video",
          "A captura do vídeo não deu faixa de imagem para gravar.");
    }
    recorder=new MediaRecorder(stream,{mimeType:mime,
      videoBitsPerSecond:profile.videoBitsPerSecond,
      audioBitsPerSecond:profile.audioBitsPerSecond});
    if(segments.length>1&&typeof recorder.pause!=="function")
      throw HandballClipExport.exportError("recorder-erro",
        "Este Safari não pausa a gravação entre cortes; exporta os cortes individuais.");
    const chunks=[];
    let recorderError=null;
    recorder.ondataavailable=e=>{
      if(e.data&&e.data.size){chunks.push(e.data); chunkBytes+=e.data.size;}
    };
    recorder.onerror=e=>{recorderError=(e&&e.error)||
      new Error("MediaRecorder falhou durante a gravação.");};
    const stopped=new Promise(resolve=>{recorder.onstop=resolve;});
    for(const segment of segments){
      if(aborted)break;
      video.pause();
      if(recorder.state==="recording")recorder.pause();
      await seekExportVideo(video,segment.startSeconds,options.signal);
      if(aborted)break;
      if(recorder.state==="inactive")recorder.start(1000); else recorder.resume();
      await video.play();
      await new Promise((resolve,reject)=>{
        const startedAt=Date.now();
        const limitMs=(segment.endSeconds-segment.startSeconds+30)*1000;
        const tick=setInterval(()=>{
          const doneInSegment=Math.min(segment.endSeconds-segment.startSeconds,
            Math.max(0,video.currentTime-segment.startSeconds));
          if(typeof options.onProgress==="function"&&totalSeconds)
            options.onProgress((elapsedBefore+doneInSegment)/totalSeconds);
          if(recorderError){
            clearInterval(tick);
            reject(HandballClipExport.exportError("recorder-erro",
              "MediaRecorder falhou: "+(recorderError.message||recorderError)));
          }else if(chunkBytes>HandballClipExport.EXPORT_LIMITS.blockBytes){
            clearInterval(tick);
            reject(HandballClipExport.exportError("memoria-excedida",
              "A gravação passou de 1,5 GB em memória e foi parada. Exporta menos cortes de cada vez."));
          }else if(aborted||video.ended||video.currentTime>=segment.endSeconds){
            clearInterval(tick);resolve();
          }else if(Date.now()-startedAt>limitMs){
            clearInterval(tick);
            reject(new Error("A gravação do corte parou de avançar no MP4 local."));
          }
        },120);
      });
      elapsedBefore+=Math.max(0,segment.endSeconds-segment.startSeconds);
      video.pause();
    }
    if(recorder.state!=="inactive")recorder.stop();
    await Promise.race([stopped,new Promise((resolve,reject)=>
      setTimeout(()=>reject(aborted
        ?new DOMException("Exportação cancelada.","AbortError")
        :HandballClipExport.exportError("recorder-erro",
          "MediaRecorder não fechou o ficheiro a tempo.")),aborted?1500:15000))]);
    if(aborted)throw new DOMException("Exportação cancelada.","AbortError");
    if(distinctFrameTimes<2)
      throw HandballClipExport.exportError("fonte-sem-imagem",
        "Os frames não avançaram durante a gravação (aba escondida ou MP4 parado). Mantém esta aba visível e tenta outra vez.");
    const blob=new Blob(chunks,{type:mime.split(";")[0]});
    if(!blob.size)throw HandballClipExport.exportError("verificacao-falhou",
      "A gravação MP4 ficou vazia. Confirma que o MP4 local toca neste Safari e tenta outra vez.");
    const verification=await verifyExportedBlob(blob,{
      durationSeconds:totalSeconds,width:profile.width,route,
      audioTrack,audioPeak},options.signal);
    verification.framesDrawn=framesDrawn;
    verification.distinctFrameTimes=distinctFrameTimes;
    if(!verification.ok)
      throw HandballClipExport.exportError("verificacao-falhou",
        "Ficheiro gravado não passou na verificação: "+
        verification.errors.join("; ")+". Não o dei como pronto.");
    return {blob,verification,route,profile};
  }finally{
    if(options.signal)options.signal.removeEventListener("abort",onAbort);
    if(drawTimer)clearInterval(drawTimer);
    if(rafId)cancelAnimationFrame(rafId);
    audioNodes.forEach(n=>{try{n.disconnect();}catch(e){}});
    try{video.pause();}catch(e){}
    if(stream)stream.getTracks().forEach(t=>{try{t.stop();}catch(e){}});
    video.removeAttribute("src");
    try{video.load();}catch(e){}
  }
}
export function setExportProgress(fraction,text){
  const box=$("clipExportProgressBox"),bar=$("clipExportProgress"),status=$("clipExportStatus");
  if(box)box.hidden=false;
  if(bar)bar.value=Math.min(1,Math.max(0,fraction||0));
  if(status)status.textContent=text;
}
export async function exportClipsAction(g,mode,rerender){
  if(deviceRole()!=="postgame"){
    mostrarMensagem("A exportação MP4 só se faz no Mac em Pós-jogo.");return;}
  if(clipExportState&&clipExportState.running){
    mostrarMensagem("Já há uma exportação a correr. Cancela ou espera que termine.");return;}
  if(!hasLocalVideo(g)){
    mostrarMensagem("Selecciona primeiro o MP4 local na aba Vídeo, nesta sessão do Mac. O ficheiro nunca vai para a Drive.");return;}
  primeExportAudio();
  const caps=exportCapabilities();
  if(!caps.ok){
    mostrarMensagem("Exportação MP4 indisponível neste browser ("+
      caps.blockers.join("; ")+"). Não exporto WebM disfarçado de MP4; "+
      "os timestamps e o YouTube continuam a servir os cortes.");return;}
  const plan=currentExportPlan(g);
  const assessment=HandballClipExport.assessExportPlan(plan,mode);
  if(!assessment.ok){mostrarMensagem(assessment.blockers.join(" "));return;}
  if(assessment.warnings.length&&
      !(await confirmarNaApp(assessment.warnings.join(" ")+" Continuar?")))return;
  const controller=new AbortController();
  if(clipExportState&&clipExportState.results)
    clipExportState.results.forEach(r=>{try{URL.revokeObjectURL(r.url);}catch(e){}});
  clipExportState={gameId:g.id,running:true,controller,results:[]};
  rerender();
  try{
  const items=mode==="treino"
    ?[{durationSeconds:plan.totalDurationSeconds,fileName:plan.trainingFileName,
       clip:{id:"lista-treino"},segments:plan.items}]
    :plan.items;
  const queue=await HandballClipExport.runExportQueue(items,async(item,hooks)=>{
    const segments=mode==="treino"?item.segments:[item];
    const recorded=await recordClipSegments(g,segments,{
      signal:hooks.signal,
      onProgress:f=>hooks.onItemProgress(f)});
    const url=URL.createObjectURL(recorded.blob);
    clipExportState.results=[...clipExportState.results,
      {name:item.fileName,url,size:recorded.blob.size,
       route:recorded.route,verification:recorded.verification}];
    const resultsEl=$("clipExportResults");
    if(resultsEl)resultsEl.innerHTML=exportResultsHtml(g);
    return {fileName:item.fileName,size:recorded.blob.size,
      route:recorded.route,verification:recorded.verification};
  },{signal:controller.signal,onProgress:p=>{
    const pct=Math.round(p.fraction*100);
    const eta=Math.max(0,p.totalSeconds-p.doneSeconds);
    setExportProgress(p.fraction,
      (mode==="treino"?"Lista completa de treino":"Cortes individuais")+
      " · "+p.index+"/"+p.total+" ficheiro(s) · "+pct+"% · faltam cerca de "+
      fmtClock(eta)+" de gravação em tempo real");
  }});
  const record=HandballClipExport.buildExportRecord(plan,mode,queue,
    {route:caps.route});
  const prev=postgameMeta(g);
  writePostgameVideo(g,{exports:[...(prev.exports||[]),record]});
  save({touchGame:false});
  rerender();
  mostrarMensagem("Exportação "+record.status+": "+queue.summary.done+"/"+
    queue.summary.total+" ficheiro(s) pronto(s)"+
    (queue.failed.length?" · "+queue.failed.length+" falha(s): "+
      queue.failed.map(f=>f.error).join(" | "):"")+
    (queue.summary.stoppedReason?" · fila parada ("+
      queue.summary.stoppedReason+"), "+queue.summary.remaining+
      " corte(s) por tentar":"")+
    ". Descarrega os ficheiros acima e sincroniza para o iPad receber o registo e os timestamps.");
  }catch(error){
    mostrarMensagem("Exportação falhou: "+String(error&&error.message||error));
  }finally{
    if(clipExportState){clipExportState.running=false;clipExportState.controller=null;}
    rerender();
  }
}
export function cancelClipExport(){
  if(clipExportState&&clipExportState.controller)clipExportState.controller.abort();
}
export function bindExportSection(g,rerender){
  ["clipExportScope","clipExportCategory"].forEach(id=>{
    const el=$(id); if(el)el.onchange=()=>updateExportPlanSummary(g);
  });
  updateExportPlanSummary(g);
  const jsonBtn=$("clipTimestampsJsonBtn");
  if(jsonBtn)jsonBtn.onclick=()=>downloadTimestamps(g,"json");
  const csvBtn=$("clipTimestampsCsvBtn");
  if(csvBtn)csvBtn.onclick=()=>downloadTimestamps(g,"csv");
  if(deviceRole()!=="postgame")return;
  const individualBtn=$("clipExportIndividualBtn");
  if(individualBtn)individualBtn.onclick=()=>exportClipsAction(g,"individual",rerender);
  const trainingBtn=$("clipExportTrainingBtn");
  if(trainingBtn)trainingBtn.onclick=()=>exportClipsAction(g,"treino",rerender);
  const cancelBtn=$("clipExportCancelBtn");
  if(cancelBtn)cancelBtn.onclick=()=>{
    cancelClipExport();
    setExportProgress(0,"A cancelar… os ficheiros já prontos ficam para descarregar.");};
}

export const api = registerModule("07d-video-exportacao.mjs", { currentExportPlan, timestampsManifestForGame, downloadTimestamps, recordClipSegments, exportClipsAction, cancelClipExport, supportedMp4Mime }, "video");
