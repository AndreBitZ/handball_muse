// handball_muse dominio video: 07e-video-analise-local.mjs (etapa 4, extraido de 07-export-drive-config.mjs sem mudar comportamento).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.109.0";
import { escHtml, resultLabel, isYouthEscalao, sanitizeVideoUrl, semAcentos, xgOf , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.109.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.109.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.109.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.109.0";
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
import { deviceRole } from "./07b-drive-config.mjs?v=v8.109.0";
import { assertLocalMp4Identity, clipStatusBadge, hasLocalVideo, localVideoFiles, postgameMeta, seekLocalVideo } from "./07c-video-base-cortes.mjs?v=v8.109.0";
import { writeClipReview, writePostgameVideo } from "./07i-video-revisao-bind.mjs?v=v8.109.0";
// __HM_BODY__
// Etapa 8: analise local do MP4 no Mac M3 Pro. Amostra frames/audio no
// proprio aparelho, detecta paragens/fronteiras/buzina candidata/
// alteracao na zona do marcador e propoe ajustes de inicio/fim. Nunca
// aplica sozinha, nunca faz upload e nunca chama API: aplicar e botao
// explicito e confirmados servem so para medir erro/correcções evitadas.
export let localAnalysisState=null; // {gameId,running,controller,status}
export function localAnalysisSettings(meta){
  return HandballPostgameSync.normalizeLocalAnalysis(meta&&meta.localAnalysis).settings;
}
export function analysisPercent(value){
  return value==null?"—":String(Math.round(value*100)).replace(".",",")+"%";
}
export function analysisDecimal(value){
  return value==null?"—":Number(value).toFixed(1).replace(".",",")+"s";
}
export function localAnalysisMeasurementText(measurement){
  if(!measurement||!measurement.confirmed)
    return "Medição: ainda sem cortes confirmados analisados. Confirma alguns cortes na revisão e analisa com âmbito Activos ou Só confirmados.";
  return "Medição contra "+measurement.confirmed+" confirmado(s): erro médio total automático "+
    analysisDecimal(measurement.baselineMeanAbsTotal)+" → com sugestão "+
    analysisDecimal(measurement.suggestedMeanAbsTotal)+" (melhoria média "+
    analysisDecimal(measurement.meanImprovementSeconds)+"); dentro de ±"+
    measurement.toleranceSeconds+"s: "+measurement.baselineWithinTolerance+" → "+
    measurement.suggestedWithinTolerance+"; correcções evitadas "+
    measurement.correctionsAvoided+"; regressões "+measurement.regressions+
    "; melhorou "+measurement.improved+", piorou "+measurement.worsened+".";
}
export function localAnalysisSuggestionRows(g,meta,canEdit){
  const clips=meta.clips||{};
  const order={proposta:0,medicao:1,aplicada:2,ignorada:3};
  const suggestions=Object.values((meta.localAnalysis&&meta.localAnalysis.suggestions)||{})
    .filter(s=>clips[s.clipId])
    .sort((a,b)=>(order[a.status]-order[b.status])||
      a.suggestedStartSeconds-b.suggestedStartSeconds);
  if(!suggestions.length)
    return '<p class="hint">Ainda sem sugestões de análise local. No Mac, selecciona o MP4 na aba Vídeo, gera cortes e carrega em Analisar MP4 local.</p>';
  const statusLabel={proposta:"Sugestão por aplicar",medicao:"Medição (confirmado)",
    aplicada:"Aplicada por ti",ignorada:"Ignorada por ti"};
  return suggestions.slice(0,120).map(suggestion=>{
    const clip=clips[suggestion.clipId];
    const stale=suggestion.status==="proposta"&&
      (Math.round(clip.startSeconds)!==suggestion.currentStartSeconds||
       Math.round(clip.endSeconds)!==suggestion.currentEndSeconds);
    const delta=(suggestion.deltaStartSeconds>0?"+":"")+suggestion.deltaStartSeconds+
      "s início · "+(suggestion.deltaEndSeconds>0?"+":"")+
      suggestion.deltaEndSeconds+"s fim";
    const evidence=(suggestion.evidence||[]).map(e=>
      `<i>${escHtml(e.kind)} ${fmtClock(e.second)} · ${escHtml(e.label)}</i>`).join("");
    const actions=canEdit?`<span class="localAnalysisActions">
      ${hasLocalVideo(g)?`<button class="hm-btn" type="button" data-analysis-preview="${suggestion.currentStartSeconds}">▶ Actual ${fmtClock(suggestion.currentStartSeconds)}</button>
      <button class="hm-btn" type="button" data-analysis-preview="${suggestion.suggestedStartSeconds}">▶ Sugestão ${fmtClock(suggestion.suggestedStartSeconds)}</button>`:""}
      ${stale?'<small class="warn">Sugestão obsoleta: a janela do corte mudou depois da análise. Analisa outra vez; aplicar está recusado para não apagar a correcção mais recente.</small>':""}
      ${suggestion.status==="proposta"&&clip.status==="proposto"&&!stale?
        `<button type="button" class="hm-btn hm-btn-primary" data-analysis-apply="${escHtml(suggestion.clipId)}">Aplicar sugestão</button>
         <button class="hm-btn" type="button" data-analysis-ignore="${escHtml(suggestion.clipId)}">Ignorar</button>`:""}
      </span>`:"";
    return `<div class="localAnalysisRow">
      <span><b>${escHtml(clip.label)}</b>
      <span class="clipStatusBadge localAnalysisStatus-${escHtml(suggestion.status)}">${escHtml(statusLabel[suggestion.status]||suggestion.status)}</span>
      <small>actual ${fmtClock(suggestion.currentStartSeconds)}–${fmtClock(suggestion.currentEndSeconds)} → sugerido ${fmtClock(suggestion.suggestedStartSeconds)}–${fmtClock(suggestion.suggestedEndSeconds)} · ${delta} · confiança ${escHtml(suggestion.confidence)} (${analysisPercent(suggestion.score)})</small>
      <small>${escHtml(suggestion.reason)}</small>
      <span class="automaticClipTags">${evidence}</span>${actions}</span></div>`;
  }).join("")+(suggestions.length>120?
    '<p class="hint">A mostrar 120 sugestões; reduz o âmbito para rever o resto.</p>':"");
}
export function localAnalysisSectionHtml(g,meta,canEdit){
  const analysis=HandballPostgameSync.normalizeLocalAnalysis(meta.localAnalysis);
  const settings=analysis.settings;
  const summary=HandballLocalAnalysis.localAnalysisSummary(analysis);
  const last=summary.lastRun;
  const running=!!(localAnalysisState&&localAnalysisState.running&&
    localAnalysisState.gameId===g.id);
  const roi=settings.scoreboardRoi||{x:0.78,y:0.04,width:0.2,height:0.12};
  const pct=v=>Math.round(v*100);
  const lastText=last?("Última análise no Mac: "+
    escHtml(String(last.finishedAt||last.startedAt||"").slice(0,16).replace("T"," "))+
    " · "+escHtml(last.status)+" · "+last.clipsAnalyzed+" corte(s) · "+
    last.samples+" amostra(s) · "+last.stoppages+" paragem(ns) · "+
    last.buzzerCandidates+" buzina(s) candidata(s) · "+
    last.scoreboardChanges+" alteração(ões) do marcador · "+
    last.suggestions+" sugestão(ões)"+
    (last.processingSeconds!=null?" · "+analysisDecimal(last.processingSeconds)+" de processamento":"")+"."):"";
  const warnings=last&&last.warnings&&last.warnings.length?
    '<p class="warn">'+escHtml(last.warnings.join(" "))+"</p>":"";
  return `<div class="hm-card videoCard localAnalysisCard"><h4>Análise local MP4 — movimento, áudio e marcador</h4>
  <p class="hint">${canEdit?
    "Analisa o MP4 seleccionado neste Mac, sem upload e sem API: movimento por zonas, paragens, áudio/buzina candidata e, se definires a zona, alteração do marcador. Propõe ajustes de início/fim; <b>nunca aplica sozinha</b>. Cortes confirmados servem só para medir erro e correcções evitadas."
    :"A análise local faz-se no Mac a partir do MP4. Aqui no iPad vês o resumo, a medição e as sugestões sincronizadas como metadados; frames, áudio e MP4 não vêm para este aparelho."}
  ${lastText}</p>
  <div class="clipConsultKpis localAnalysisKpis">
    <span><b>${summary.proposed}</b><small>sugestões por aplicar</small></span>
    <span><b>${summary.applied}</b><small>aplicadas por ti</small></span>
    <span><b>${last?last.stoppages+" / "+last.buzzerCandidates:"—"}</b><small>paragens / buzinas candidatas</small></span>
    <span><b>${summary.measurement&&summary.measurement.confirmed?summary.measurement.correctionsAvoided+" evitadas":"—"}</b><small>correcções evitadas (medição)</small></span>
  </div>
  <p class="hint" id="localAnalysisMeasurement">${escHtml(localAnalysisMeasurementText(summary.measurement))}</p>
  ${warnings}
  ${canEdit?`<div class="localAnalysisControls">
    <label>Âmbito<select id="localAnalysisScope">${HandballLocalAnalysis.LOCAL_ANALYSIS_SCOPES.map(scope=>
      `<option value="${scope.key}"${scope.key===settings.scope?" selected":""}>${escHtml(scope.label)}</option>`).join("")}</select></label>
    <label>Amostragem<select id="localAnalysisInterval">
      ${[0.5,1,2].map(v=>`<option value="${v}"${v===settings.sampleIntervalSeconds?" selected":""}>${String(v).replace(".",",")}s</option>`).join("")}
    </select></label>
    <label>Raio de procura (s)<input id="localAnalysisRadius" type="number" min="4" max="30" step="1" value="${settings.searchRadiusSeconds}"></label>
    <label class="localAnalysisToggle"><input id="localAnalysisMotion" type="checkbox" ${settings.useMotion?"checked":""}> Movimento/paragens</label>
    <label class="localAnalysisToggle"><input id="localAnalysisAudio" type="checkbox" ${settings.useAudio?"checked":""}> Áudio/buzina</label>
    <label class="localAnalysisToggle"><input id="localAnalysisScoreboard" type="checkbox" ${settings.useScoreboard?"checked":""}> Marcador opcional</label>
  </div>
  <div class="localAnalysisRoi">
    <span>Zona do marcador (% do enquadramento, sem leitura de dígitos)</span>
    <label>x<input id="localAnalysisRoiX" type="number" min="0" max="97" value="${pct(roi.x)}"></label>
    <label>y<input id="localAnalysisRoiY" type="number" min="0" max="97" value="${pct(roi.y)}"></label>
    <label>largura<input id="localAnalysisRoiW" type="number" min="3" max="100" value="${pct(roi.width)}"></label>
    <label>altura<input id="localAnalysisRoiH" type="number" min="3" max="100" value="${pct(roi.height)}"></label>
  </div>
  <p class="hint" id="localAnalysisSource">${hasLocalVideo(g)?
    "MP4 seleccionado nesta sessão: "+escHtml(localVideoFiles.get(g.id).name)+" — pronto para analisar localmente."
    :"Selecciona o MP4 local na aba Vídeo nesta sessão. A referência sincronizada não chega e o YouTube não dá frames/áudio à app."}</p>
  <p class="row"><button id="localAnalysisRunBtn" class="hm-btn hm-btn-primary" style="flex:1;padding:14px" ${running?"disabled":""}>Analisar MP4 local</button>
  <button class="hm-btn" id="localAnalysisCancelBtn" style="flex:1;padding:12px" ${running?"":"disabled"}>Cancelar análise</button>
  <button class="hm-btn" id="localAnalysisApplyHighBtn" style="flex:1;padding:12px" ${running||!summary.proposed?"disabled":""}>Aplicar sugestões de confiança alta</button></p>
  <div class="clipExportProgress" ${running?"":"hidden"} id="localAnalysisProgressBox">
    <progress id="localAnalysisProgress" max="1" value="0"></progress>
    <span id="localAnalysisStatus" class="hint">${escHtml(localAnalysisState&&localAnalysisState.gameId===g.id?localAnalysisState.status||"A analisar…":"A analisar…")}</span>
  </div>`:""}
  <div id="localAnalysisSuggestions">${localAnalysisSuggestionRows(g,meta,canEdit)}</div>
  <p class="hint">Limites frios: câmara a seguir a bola com pan/zoom pode criar movimento global; apito e gritos podem imitar buzina; marcador só detecta alteração na zona, não lê o resultado. Precisão real só se prova com o teu vídeo completo e cortes confirmados.</p>
  </div>`;
}
export function readLocalAnalysisSettings(){
  const value=id=>{const el=$(id);return el?el.value:"";};
  const checked=id=>{const el=$(id);return !!(el&&el.checked);};
  const roi={
    x:Number(value("localAnalysisRoiX"))/100,
    y:Number(value("localAnalysisRoiY"))/100,
    width:Number(value("localAnalysisRoiW"))/100,
    height:Number(value("localAnalysisRoiH"))/100
  };
  return HandballPostgameSync.normalizeLocalAnalysisSettings({
    scope:value("localAnalysisScope")||"ativos",
    sampleIntervalSeconds:Number(value("localAnalysisInterval"))||1,
    searchRadiusSeconds:Number(value("localAnalysisRadius"))||12,
    useMotion:checked("localAnalysisMotion"),
    useAudio:checked("localAnalysisAudio"),
    useScoreboard:checked("localAnalysisScoreboard"),
    scoreboardRoi:roi,
    updatedAt:new Date().toISOString()
  });
}
export function setLocalAnalysisProgress(fraction,text){
  const box=$("localAnalysisProgressBox"),bar=$("localAnalysisProgress"),
    status=$("localAnalysisStatus");
  if(box)box.hidden=false;
  if(bar)bar.value=Math.min(1,Math.max(0,fraction||0));
  if(status)status.textContent=text;
  if(localAnalysisState)localAnalysisState.status=text;
}
export function waitVideoEvent(video,name,timeoutMs,signal){
  return new Promise((resolve,reject)=>{
    let timer=null;
    const cleanup=()=>{
      if(timer)clearTimeout(timer);
      video.removeEventListener(name,onEvent);
      video.removeEventListener("error",onError);
      if(signal)signal.removeEventListener("abort",onAbort);
    };
    const onEvent=()=>{cleanup();resolve();};
    const onError=()=>{cleanup();reject(new Error("O MP4 local não respondeu ("+name+")."));};
    const onAbort=()=>{cleanup();reject(new DOMException("Análise cancelada.","AbortError"));};
    timer=setTimeout(()=>{cleanup();reject(new Error("O MP4 local demorou demasiado ("+name+")."));},
      timeoutMs||8000);
    video.addEventListener(name,onEvent,{once:true});
    video.addEventListener("error",onError,{once:true});
    if(signal){
      if(signal.aborted){onAbort();return;}
      signal.addEventListener("abort",onAbort,{once:true});
    }
  });
}
export async function sampleLocalMp4Frames(g,plan,settings,hooks){
  hooks=hooks||{};
  const entry=localVideoFiles.get(g.id);
  if(!entry)throw new Error("MP4 local não seleccionado nesta sessão do Mac.");
  const video=document.createElement("video");
  video.src=entry.url; video.muted=true; video.playsInline=true; video.preload="auto";
  const canvas=document.createElement("canvas");
  canvas.width=96; canvas.height=54;
  const context=canvas.getContext&&canvas.getContext("2d",{willReadFrequently:true});
  if(!context)throw new Error("Este Safari não deu canvas para amostrar frames do MP4 local.");
  const samples=[];
  let failed=0,previous=null,previousSecond=null,previousRoi=null;
  try{
    if(video.readyState<1)await waitVideoEvent(video,"loadedmetadata",30000,hooks.signal);
    const duration=Number.isFinite(video.duration)?video.duration:null;
    assertLocalMp4Identity(g,duration);
    const times=plan.sampleTimes.filter(t=>duration===null||t<=duration);
    for(let index=0;index<times.length;index++){
      if(hooks.signal&&hooks.signal.aborted)
        throw new DOMException("Análise cancelada.","AbortError");
      const second=times[index];
      try{
        video.currentTime=Math.max(0,second);
        await waitVideoEvent(video,"seeked",8000,hooks.signal);
        if(Math.abs(video.currentTime-second)>1.5||video.readyState<2)
          throw new Error("seek nao verificado");
        context.drawImage(video,0,0,canvas.width,canvas.height);
        const image=context.getImageData(0,0,canvas.width,canvas.height).data;
        const gray=new Float32Array(canvas.width*canvas.height);
        let brightness=0;
        for(let i=0,p=0;i<image.length;i+=4,p++){
          const value=(image[i]*0.299+image[i+1]*0.587+image[i+2]*0.114)/255;
          gray[p]=value; brightness+=value;
        }
        brightness/=gray.length;
        let motion=null,cameraMotion=null,scoreboard=null;
        const contiguous=previous&&previousSecond!==null&&
          second-previousSecond<=Math.max(2.5,
            (plan.effectiveSampleIntervalSeconds||settings.sampleIntervalSeconds)*2.5);
        if(contiguous){
          let total=0;
          const zones=new Array(9).fill(0),zoneCounts=new Array(9).fill(0);
          for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
            const p=y*canvas.width+x;
            const diff=Math.abs(gray[p]-previous[p]);
            total+=diff;
            const zone=Math.min(2,Math.floor(y/(canvas.height/3)))*3+
              Math.min(2,Math.floor(x/(canvas.width/3)));
            zones[zone]+=diff; zoneCounts[zone]++;
          }
          motion=total/gray.length;
          const zoneMeans=zones.map((v,i)=>v/Math.max(1,zoneCounts[i]))
            .sort((a,b)=>a-b);
          const medianZone=zoneMeans[4]||0,maxZone=zoneMeans[8]||0;
          cameraMotion=maxZone>0?Math.min(1,medianZone/maxZone):0;
          if(settings.useScoreboard&&settings.scoreboardRoi&&previousRoi){
            const roi=settings.scoreboardRoi;
            const x0=Math.floor(roi.x*canvas.width),y0=Math.floor(roi.y*canvas.height);
            const x1=Math.min(canvas.width,Math.ceil((roi.x+roi.width)*canvas.width));
            const y1=Math.min(canvas.height,Math.ceil((roi.y+roi.height)*canvas.height));
            let roiTotal=0,roiCount=0;
            for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
              const p=y*canvas.width+x;
              roiTotal+=Math.abs(gray[p]-previousRoi[p]); roiCount++;
            }
            scoreboard=roiCount?roiTotal/roiCount:null;
          }
        }
        samples.push({t:second,
          motion:settings.useMotion?motion:null,
          cameraMotion:settings.useMotion?cameraMotion:null,
          brightness,
          scoreboard:settings.useScoreboard?scoreboard:null});
        previous=gray; previousSecond=second;
        previousRoi=settings.useScoreboard?gray:null;
      }catch(error){
        if(error&&error.name==="AbortError")throw error;
        failed++;
        previous=null; previousSecond=null; previousRoi=null;
      }
      if(index%10===0||index===times.length-1){
        if(typeof hooks.onProgress==="function")
          hooks.onProgress(times.length?(index+1)/times.length:1,index+1,times.length);
        await new Promise(resolve=>setTimeout(resolve,0));
      }
    }
    return {samples,failed,durationSeconds:duration};
  }finally{
    try{video.pause();}catch(e){}
    video.removeAttribute("src");
    try{video.load();}catch(e){}
  }
}
// Audio SO nas janelas dos cortes (prioridade 7): nunca descodificar o
// MP4 inteiro. Captura PCM via WebAudio enquanto o video local toca cada
// janela fundida; cancelar pausa o video e desliga a captura de imediato.
export async function sampleLocalMp4Audio(g,plan,settings,hooks){
  hooks=hooks||{};
  const entry=localVideoFiles.get(g.id);
  if(!entry||!entry.file)return {samples:[],warning:"Sem ficheiro MP4 nesta sessão para áudio.",windows:0,windowSeconds:0};
  const windows=(plan&&plan.audioWindows)||[];
  const windowSeconds=windows.reduce((n,w)=>n+(w.endSecond-w.startSecond),0);
  if(!windows.length)
    return {samples:[],warning:"Sem janelas de cortes para áudio.",windows:0,windowSeconds:0};
  const AudioCtor=window.AudioContext||window.webkitAudioContext;
  if(!AudioCtor)
    return {samples:[],warning:"Este Safari não dá WebAudio para capturar o áudio das janelas. Buzina fica por avaliar; movimento continua.",windows:windows.length,windowSeconds};
  const video=document.createElement("video");
  video.src=entry.url; video.playsInline=true; video.preload="auto";
  let context=null,source=null,processor=null,gain=null;
  const abortError=()=>new DOMException("Análise cancelada.","AbortError");
  try{
    if(hooks.signal&&hooks.signal.aborted)throw abortError();
    context=new AudioCtor();
    if(context.state==="suspended"&&typeof context.resume==="function")
      await context.resume();
    if(typeof context.createMediaElementSource!=="function"||
       typeof context.createScriptProcessor!=="function")
      return {samples:[],warning:"Este Safari não permite capturar o áudio do MP4 por janelas. Buzina fica por avaliar; movimento continua.",windows:windows.length,windowSeconds};
    source=context.createMediaElementSource(video);
    processor=context.createScriptProcessor(4096,2,1);
    gain=context.createGain(); gain.gain.value=0;
    source.connect(processor); processor.connect(gain); gain.connect(context.destination);
    if(video.readyState<1)await waitVideoEvent(video,"loadedmetadata",30000,hooks.signal);
    assertLocalMp4Identity(g,Number.isFinite(video.duration)?video.duration:null);
    const samples=[];
    for(let index=0;index<windows.length;index++){
      const windowRange=windows[index];
      if(hooks.signal&&hooks.signal.aborted)throw abortError();
      const chunks=[]; let chunkStart=null;
      processor.onaudioprocess=event=>{
        if(video.paused)return;
        const input=event.inputBuffer;
        const channels=input.numberOfChannels||1;
        const length=input.length;
        const mono=new Float32Array(length);
        for(let channel=0;channel<channels;channel++){
          const data=input.getChannelData(channel);
          for(let i=0;i<length;i++)mono[i]+=data[i]/channels;
        }
        if(chunkStart===null)
          chunkStart=Math.max(windowRange.startSecond,
            video.currentTime-length/context.sampleRate);
        chunks.push(mono);
      };
      video.currentTime=windowRange.startSecond;
      await waitVideoEvent(video,"seeked",8000,hooks.signal);
      await video.play();
      await new Promise((resolve,reject)=>{
        const startedAt=Date.now();
        const limitMs=(windowRange.endSecond-windowRange.startSecond+30)*1000;
        const timer=setInterval(()=>{
          if(hooks.signal&&hooks.signal.aborted){cleanup();reject(abortError());}
          else if(video.ended||video.currentTime>=windowRange.endSecond){
            cleanup();resolve();}
          else if(Date.now()-startedAt>limitMs){
            cleanup();reject(new Error("Áudio da janela parou de avançar (stall)."));}
        },100);
        const cleanup=()=>{clearInterval(timer);
          if(hooks.signal)hooks.signal.removeEventListener("abort",onAbort);};
        const onAbort=()=>{cleanup();reject(abortError());};
        if(hooks.signal)hooks.signal.addEventListener("abort",onAbort,{once:true});
      });
      video.pause();
      processor.onaudioprocess=null;
      const total=chunks.reduce((n,c)=>n+c.length,0);
      if(total&&chunkStart!==null){
        const pcm=new Float32Array(total); let offset=0;
        chunks.forEach(chunk=>{pcm.set(chunk,offset);offset+=chunk.length;});
        samples.push(...HandballLocalAnalysis.audioFrameFeatures(
          pcm,context.sampleRate,{hopSeconds:0.25,startSecond:chunkStart}));
      }
      if(typeof hooks.onProgress==="function")
        hooks.onProgress((index+1)/windows.length,index+1,windows.length);
    }
    return {samples,warning:"",windows:windows.length,windowSeconds};
  }catch(error){
    if(error&&error.name==="AbortError")throw error;
    return {samples:[],warning:"Áudio das janelas não capturado neste Safari ("+
      String(error&&error.message||error)+"). Buzina fica por avaliar; movimento continua.",
      windows:windows.length,windowSeconds};
  }finally{
    try{video.pause();}catch(e){}
    if(processor){processor.onaudioprocess=null;
      try{processor.disconnect();}catch(e){}}
    if(source)try{source.disconnect();}catch(e){}
    if(gain)try{gain.disconnect();}catch(e){}
    video.removeAttribute("src");
    try{video.load();}catch(e){}
    if(context&&typeof context.close==="function")try{await context.close();}catch(e){}
  }
}
export async function analyzeLocalMp4ForGame(g,rerender){
  if(deviceRole()!=="postgame"){
    mostrarMensagem("A análise local do MP4 só se faz no Mac em Pós-jogo.");return null;}
  if(localAnalysisState&&localAnalysisState.running){
    mostrarMensagem("Já há uma análise local a correr. Cancela ou espera que termine.");return null;}
  if(!hasLocalVideo(g)){
    mostrarMensagem("Selecciona primeiro o MP4 local na aba Vídeo, nesta sessão do Mac. O YouTube não dá frames/áudio à app e o vídeo nunca vai para a Drive.");return null;}
  const settings=readLocalAnalysisSettings();
  if(!settings.useMotion&&!settings.useAudio&&!settings.useScoreboard){
    mostrarMensagem("Activa pelo menos movimento, áudio ou marcador para analisar.");return null;}
  if(settings.useScoreboard&&!settings.scoreboardRoi){
    mostrarMensagem("Zona do marcador inválida. Usa percentagens dentro do enquadramento, por exemplo x 78, y 4, largura 20, altura 12.");return null;}
  const metaBefore=postgameMeta(g);
  const plan=HandballLocalAnalysis.buildAnalysisPlan(metaBefore.clips||{},{
    ...settings,
    durationSeconds:metaBefore.localMp4&&metaBefore.localMp4.durationSeconds});
  if(!plan.clips.length){
    mostrarMensagem(plan.warnings.join(" ")||"Sem cortes neste âmbito para analisar.");return null;}
  if(settings.useAudio&&plan.audioWindowSeconds>900&&
      !(await confirmarNaApp("Áudio dos cortes soma "+Math.round(plan.audioWindowSeconds/60)+
        " min em tempo real. Continuar?")))
    return null;
  const previousAnalysis=HandballPostgameSync.normalizeLocalAnalysis(metaBefore.localAnalysis);
  writePostgameVideo(g,{localAnalysis:{...previousAnalysis,settings,
    updatedAt:new Date().toISOString()}});
  save({touchGame:false});
  const controller=new AbortController();
  const startedAt=new Date().toISOString();
  const startedMs=Date.now();
  const runId="analise-"+startedAt.replace(/[^0-9]/g,"").slice(0,14)+"-"+
    Math.random().toString(36).slice(2,7);
  localAnalysisState={gameId:g.id,running:true,controller,
    status:"A amostrar frames do MP4 local…"};
  rerender();
  try{
    setLocalAnalysisProgress(0.02,"A amostrar "+plan.estimatedSamples+
      " frame(s) em "+plan.clips.length+" corte(s), só neste Mac…");
    const frames=await sampleLocalMp4Frames(g,plan,settings,{
      signal:controller.signal,
      onProgress:(fraction,done,total)=>setLocalAnalysisProgress(
        0.02+fraction*0.68,"Frames locais "+done+"/"+total+
        " · movimento/paragens"+(settings.useScoreboard?" + marcador":"")+"…")});
    let audio={samples:[],warning:"",windows:0,windowSeconds:0};
    if(settings.useAudio){
      setLocalAnalysisProgress(0.74,"A capturar áudio só nas "+
        plan.audioWindows.length+" janela(s) dos cortes ("+
        plan.audioWindowSeconds+"s) para buzina candidata…");
      audio=await sampleLocalMp4Audio(g,plan,settings,{
        signal:controller.signal,
        onProgress:(fraction,done,total)=>setLocalAnalysisProgress(
          0.74+fraction*0.14,"Áudio das janelas "+done+"/"+total+"…")});
    }
    const coverage=HandballLocalAnalysis.analysisCoverage(plan,
      [...frames.samples,...audio.samples],{settings});
    setLocalAnalysisProgress(0.9,"A cruzar sinais com os cortes registados…");
    const events=HandballLocalAnalysis.detectSignalEvents(
      [...frames.samples,...audio.samples],settings);
    const meta=postgameMeta(g);
    const suggested=HandballLocalAnalysis.suggestClipWindows(
      meta.clips||{},events,{...settings,runId,now:new Date().toISOString(),
        analyzedClipIds:coverage.analyzedClipIds});
    const measurement=HandballLocalAnalysis.measureSuggestions(
      meta.clips||{},suggested.evaluations,{toleranceSeconds:1});
    const warnings=[...plan.warnings,...events.warnings];
    if(audio.warning)warnings.push(audio.warning);
    if(coverage.skippedClipIds.length)warnings.push(
      coverage.skippedClipIds.length+" corte(s) sem amostras suficientes "+
      "ficaram por analisar e fora da medição (sem tempo inventado).");
    if(measurement.excludedProvenance)warnings.push(
      measurement.excludedProvenance+" confirmado(s) vindos de sugestão "+
      "automática aplicada ficaram fora da medição (referência não independente).");
    if(frames.failed)warnings.push(frames.failed+
      " amostra(s) de frame falharam no MP4 local e ficaram fora, sem tempo inventado.");
    if(!measurement.confirmed)
      warnings.push("Sem confirmados neste âmbito: sugestões ainda sem medição de precisão.");
    const finishedAt=new Date().toISOString();
    const run=HandballPostgameSync.normalizeLocalAnalysisRun({
      id:runId,
      status:frames.failed||audio.warning?"parcial":"concluido",
      scope:settings.scope,
      clipsAnalyzed:suggested.clipsAnalyzed,
      clipsSkipped:coverage.skippedClipIds.length,
      audioWindows:audio.windows||0,
      audioWindowSeconds:audio.windowSeconds||0,
      samples:events.samples,
      motionSamples:events.motionSamples,
      audioSamples:events.audioSamples,
      scoreboardSamples:events.scoreboardSamples,
      failedSamples:frames.failed,
      stoppages:events.stoppages.length,
      motionBoundaries:events.motionStarts.length+events.motionEnds.length,
      buzzerCandidates:events.buzzerCandidates.length,
      scoreboardChanges:events.scoreboardChanges.length,
      suggestions:Object.keys(suggested.suggestions).length,
      processingSeconds:Math.round((Date.now()-startedMs)/100)/10,
      measurement,evaluations:suggested.evaluations,
      warnings,startedAt,finishedAt,updatedAt:finishedAt,
      deviceRole:"postgame"
    });
    const previous=HandballPostgameSync.normalizeLocalAnalysis(
      postgameMeta(g).localAnalysis);
    const mergedSuggestions={...previous.suggestions};
    suggested.evaluations.forEach(evaluation=>{
      const old=mergedSuggestions[evaluation.clipId];
      if(old&&(old.status==="ignorada"||old.status==="aplicada"))return;
      if(suggested.suggestions[evaluation.clipId])
        mergedSuggestions[evaluation.clipId]=suggested.suggestions[evaluation.clipId];
      else delete mergedSuggestions[evaluation.clipId];
    });
    writePostgameVideo(g,{localAnalysis:{
      settings,
      runs:[...previous.runs,run],
      suggestions:mergedSuggestions,
      updatedAt:finishedAt
    }});
    save({touchGame:false});
    localAnalysisState={gameId:g.id,running:false,controller:null,
      status:"Análise local concluída."};
    rerender();
    mostrarMensagem("Análise local "+run.status+": "+run.clipsAnalyzed+
      " corte(s), "+run.suggestions+" sugestão(ões), "+run.stoppages+
      " paragem(ns), "+run.buzzerCandidates+" buzina(s) candidata(s). "+
      localAnalysisMeasurementText(measurement)+
      " Nada foi aplicado sozinho; revê e aplica só o que confirmares.");
    return {run,events,suggested,measurement};
  }catch(error){
    const cancelled=error&&error.name==="AbortError";
    localAnalysisState={gameId:g.id,running:false,controller:null,
      status:cancelled?"Análise cancelada sem guardar sugestões.":"Análise falhou."};
    rerender();
    mostrarMensagem(cancelled?
      "Análise local cancelada. Não guardei sugestões parciais nem alterei cortes.":
      "Análise local falhou: "+String(error&&error.message||error)+
      " Cortes intactos; confirma que o MP4 toca neste Safari.");
    return null;
  }
}
export function applyLocalAnalysisForGame(g,ids){
  if(deviceRole()!=="postgame")return null;
  const meta=postgameMeta(g);
  const analysis=HandballPostgameSync.normalizeLocalAnalysis(meta.localAnalysis);
  const result=HandballLocalAnalysis.applyLocalAnalysisSuggestions(
    meta.clips||{},analysis.suggestions,ids||[]);
  if(result.applied.length){
    writeClipReview(g,result.clips);
    writePostgameVideo(g,{localAnalysis:{...analysis,
      suggestions:result.suggestions,updatedAt:new Date().toISOString()}});
  }
  return result;
}
export function ignoreLocalAnalysisForGame(g,ids){
  if(deviceRole()!=="postgame")return null;
  const meta=postgameMeta(g);
  const analysis=HandballPostgameSync.normalizeLocalAnalysis(meta.localAnalysis);
  const result=HandballLocalAnalysis.ignoreLocalAnalysisSuggestions(
    analysis.suggestions,ids||[]);
  if(result.ignored)writePostgameVideo(g,{localAnalysis:{...analysis,
    suggestions:result.suggestions,updatedAt:new Date().toISOString()}});
  return result;
}
export function bindLocalAnalysisSection(g,rerender){
  if(deviceRole()!=="postgame")return;
  const runBtn=$("localAnalysisRunBtn");
  if(runBtn)runBtn.onclick=()=>analyzeLocalMp4ForGame(g,rerender);
  const cancelBtn=$("localAnalysisCancelBtn");
  if(cancelBtn)cancelBtn.onclick=()=>{
    if(localAnalysisState&&localAnalysisState.controller)
      localAnalysisState.controller.abort();
    setLocalAnalysisProgress(0,"A cancelar análise local…");};
  const highBtn=$("localAnalysisApplyHighBtn");
  if(highBtn)highBtn.onclick=async()=>{
    const meta=postgameMeta(g);
    const ids=Object.values((meta.localAnalysis&&meta.localAnalysis.suggestions)||{})
      .filter(s=>s.status==="proposta"&&s.confidence==="alta"&&
        meta.clips[s.clipId]&&meta.clips[s.clipId].status==="proposto"&&
        Math.round(meta.clips[s.clipId].startSeconds)===s.currentStartSeconds&&
        Math.round(meta.clips[s.clipId].endSeconds)===s.currentEndSeconds)
      .map(s=>s.clipId);
    if(!ids.length){
      mostrarMensagem("Sem sugestões de confiança alta por aplicar.");return;}
    if(!(await confirmarNaApp("Aplicar "+ids.length+
      " sugestão(ões) de confiança alta? Cada corte fica confirmado com a janela sugerida; os restantes não mudam.")))return;
    const result=applyLocalAnalysisForGame(g,ids);
    if(!result||!result.applied.length){
      mostrarMensagem("Nenhuma sugestão aplicada.");return;}
    save({touchGame:false}); rerender();
    mostrarMensagem(result.applied.length+
      " sugestão(ões) aplicada(s) e corte(s) confirmado(s). Sincroniza para o iPad ver os timestamps.");};
  document.querySelectorAll("[data-analysis-preview]").forEach(btn=>{
    btn.onclick=()=>seekLocalVideo(g,Number(btn.dataset.analysisPreview));});
  document.querySelectorAll("[data-analysis-apply]").forEach(btn=>{
    btn.onclick=()=>{
      const result=applyLocalAnalysisForGame(g,[btn.dataset.analysisApply]);
      if(!result||!result.applied.length){
        mostrarMensagem(result&&result.skippedReasons&&
          result.skippedReasons[btn.dataset.analysisApply]==="obsoleta"?
          "Sugestão obsoleta recusada: a janela do corte mudou depois da análise. Analisa outra vez.":
          "Sugestão já não está aplicável. Analisa outra vez ou corrige na revisão.");return;}
      save({touchGame:false}); rerender();
      mostrarMensagem("Sugestão aplicada e corte confirmado. Sincroniza para o iPad ver o timestamp.");};});
  document.querySelectorAll("[data-analysis-ignore]").forEach(btn=>{
    btn.onclick=()=>{
      const result=ignoreLocalAnalysisForGame(g,[btn.dataset.analysisIgnore]);
      if(!result||!result.ignored)return;
      save({touchGame:false}); rerender();
      mostrarMensagem("Sugestão ignorada. O corte não mudou.");};});
}


export const api = registerModule("07e-video-analise-local.mjs", { analyzeLocalMp4ForGame, applyLocalAnalysisForGame, ignoreLocalAnalysisForGame, localAnalysisSectionHtml }, "video");
