// handball_muse dominio video: 07c-video-base-cortes.mjs (etapa 4, extraido de 07-export-drive-config.mjs sem mudar comportamento).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.112.0";
import { escHtml, resultLabel, isYouthEscalao, sanitizeVideoUrl, semAcentos, xgOf , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.112.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.112.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.112.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.112.0";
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
import { deviceRole } from "./07b-drive-config.mjs?v=v8.112.0";
import { clipExportState, exportSectionHtml } from "./07d-video-exportacao.mjs?v=v8.112.0";
import { localAnalysisSectionHtml, localAnalysisState } from "./07e-video-analise-local.mjs?v=v8.112.0";
import { aiKeyConfigured, aiPocSectionHtml, nvidiaPocState } from "./07f-video-nvidia.mjs?v=v8.112.0";
import { trackingPocSectionHtml, trackingPocState } from "./07g-video-tracking.mjs?v=v8.112.0";
import { consultationSectionHtml } from "./07h-video-consulta.mjs?v=v8.112.0";
import { HostedVideoAdapter } from "./00e-adaptadores.mjs?v=v8.112.0";
// __HM_BODY__
// Etapas 3-9 pos-jogo: video NUNCA fica na Drive. YouTube nao listado e a
// entrega/consulta por timestamp; MP4 local no Mac e a fonte de
// exportacao de cortes (etapa 6) e de analise local (etapa 8).
// Sincronizam-se so metadados pos-jogo (link, offsets, calibracao,
// margens, referencia MP4, cortes, revisao, seleccoes e sugestoes de
// analise). Object URL, frames e audio vivem so em memoria neste Mac.
export const localVideoFiles = new Map(); // gameId -> {url, name, file} (so em memoria)
export const localVideoGenerations = new Map();
export function hasLocalVideo(g){ return !!(g && localVideoFiles.has(g.id)); }
export function postgameOperationRunning(g){
  return !!((typeof clipExportState!=="undefined"&&clipExportState&&clipExportState.running)||
    (typeof localAnalysisState!=="undefined"&&localAnalysisState&&localAnalysisState.running)||
    (typeof nvidiaPocState!=="undefined"&&nvidiaPocState&&nvidiaPocState.running)||
    (typeof trackingPocState!=="undefined"&&trackingPocState&&trackingPocState.running));
}
export function assertLocalMp4Identity(g,videoDuration){
  const entry=g&&localVideoFiles.get(g.id);
  const ref=postgameMeta(g).localMp4;
  if(!entry||!ref)return true;
  const sizeDiff=ref.size&&entry.file&&entry.file.size
    ?Math.abs(entry.file.size-ref.size)/ref.size:0;
  const durationDiff=ref.durationSeconds&&Number.isFinite(videoDuration)
    ?Math.abs(videoDuration-ref.durationSeconds):0;
  if(sizeDiff>0.01||durationDiff>2)
    throw new Error("O MP4 seleccionado não bate com a referência guardada ("+
      (ref.name||"referência")+" vs "+entry.name+
      "). Selecciona o MP4 deste jogo ou confirma a substituição da referência na aba Vídeo.");
  return true;
}
export function postgameMeta(g){
  const cleaned=HandballPostgameSync.applyPostgameDeletions(ctx.store.posjogo,{
    deletedGames:ctx.store.deletedGames||{},
    deletedAtletas:ctx.store.deletedAtletas||{}});
  if(JSON.stringify(cleaned)!==JSON.stringify(ctx.store.posjogo||null))
    ctx.mutateStore(ctx.domainActions.POSTGAME_MERGED,store=>{
      store.posjogo=cleaned;
    },{validate:"postgame",focus:{postgameGameId:g&&g.id},
      snapshotKeys:["posjogo"]});
  const meta=ctx.store.posjogo.games[g&&g.id];
  if(meta)return meta;
  const seeded=HandballPostgameSync.seedPostgameFromGames(ctx.store.posjogo,[g]);
  return seeded.games[g&&g.id]||HandballPostgameSync.normalizePostgameMetadata(null).games[g&&g.id]||
    {videoUrl:(g&&g.videoUrl)||"",videoOffsets:HandballPriority.videoOffsets(g||{}),
     calibrationPoints:[],margins:HandballPostgameSync.normalizeVideoMargins(null),
     localMp4:HandballPostgameSync.normalizeLocalMp4Reference(g&&g.videoLocal),clips:{},deletedClips:{},exports:[],selections:[],deletedSelections:{},localAnalysis:HandballPostgameSync.normalizeLocalAnalysis(null),nvidiaPoc:HandballPostgameSync.normalizeAiPoc(null),trackingPoc:HandballPostgameSync.normalizeTrackingPoc(null)};
}
export function localVideoMeta(g){ return postgameMeta(g).localMp4 || (g && g.videoLocal) || null; }
export function eventWindow(g,e){ return HandballPostgameSync.eventVideoWindow(postgameMeta(g),e); }
export function seekLocalVideo(g, seconds){
  const entry=g && localVideoFiles.get(g.id); if(!entry) return false;
  const player=document.getElementById("localVideoPlayer");
  if(!player) return false;
  if(player.src!==entry.url) player.src=entry.url;
  const go=()=>{ try{player.currentTime=Math.max(0,seconds||0); player.play();}catch(e){} };
  if(player.readyState>=1) go(); else player.addEventListener("loadedmetadata",go,{once:true});
  const root=document.querySelector('[data-game-section="video"]');
  if(root&&ctx.HandballVideoTabs)
    HandballVideoTabs.activateVideoWorkTab(root,g.id,"video");
  player.scrollIntoView({behavior:"smooth",block:"center"});
  return true;
}
export let localPlaylist=null;
export function playlistStatusText(){
  if(!localPlaylist)return "Playlist continua MP4 parada.";
  const e=localPlaylist.queue[localPlaylist.index];
  return "Playlist continua: "+(localPlaylist.label||"clips")+" · clip "+(localPlaylist.index+1)+"/"+
    localPlaylist.queue.length+(e?" · "+fmtClock(e.t)+" "+(e.jogadora||"")+" "+e.resultado:"");
}
export function updatePlaylistStatus(){const el=document.getElementById("localPlaylistStatus");if(el)el.textContent=playlistStatusText();}
export function stopLocalPlaylist(pause){
  const player=document.getElementById("localVideoPlayer");
  if(player&&pause)try{player.pause();}catch(e){}
  localPlaylist=null;updatePlaylistStatus();
}
export function playLocalPlaylist(g,events,opts){
  opts=opts||{};
  const queue=(events||[]).filter(e=>e&&Number.isFinite(Number(e.t)));
  if(!hasLocalVideo(g)||!queue.length)return false;
  localPlaylist={gameId:g.id,queue,index:0,label:opts.label||"clips",
    preRoll:opts.preRoll==null?null:opts.preRoll,clipSeconds:opts.clipSeconds||null,endAt:null};
  const player=document.getElementById("localVideoPlayer"); if(!player)return false;
  const startClip=()=>{
    if(!localPlaylist)return;
    const e=localPlaylist.queue[localPlaylist.index];
    const win=eventWindow(g,e);
    const sec=localPlaylist.preRoll==null?(win?win.startSeconds:videoSecond(g,e,5)):videoSecond(g,e,localPlaylist.preRoll);
    localPlaylist.endAt=localPlaylist.clipSeconds?sec+localPlaylist.clipSeconds:(win?win.endSeconds:sec+12);
    seekLocalVideo(g,sec);updatePlaylistStatus();
  };
  player.ontimeupdate=()=>{
    if(!localPlaylist||localPlaylist.gameId!==g.id)return;
    if(localPlaylist.endAt!=null&&player.currentTime>=localPlaylist.endAt){
      const next=HandballPriority.playlistAdvance(localPlaylist.queue,localPlaylist.index);
      if(next.done){stopLocalPlaylist(true);const el=document.getElementById("localPlaylistStatus");
        if(el)el.textContent="Playlist continua terminada.";return;}
      localPlaylist.index=next.index;startClip();
    }
  };
  player.onended=()=>{
    if(!localPlaylist)return;
    const next=HandballPriority.playlistAdvance(localPlaylist.queue,localPlaylist.index);
    if(next.done){stopLocalPlaylist(false);return;}
    localPlaylist.index=next.index;startClip();
  };
  startClip();return true;
}
export function stepLocalPlaylist(g,delta){
  if(!localPlaylist||localPlaylist.gameId!==g.id)return false;
  const next=Math.max(0,Math.min(localPlaylist.queue.length-1,localPlaylist.index+delta));
  localPlaylist.index=next;
  const e=localPlaylist.queue[next],win=eventWindow(g,e);
  const sec=localPlaylist.preRoll==null?(win?win.startSeconds:videoSecond(g,e,5)):videoSecond(g,e,localPlaylist.preRoll);
  localPlaylist.endAt=localPlaylist.clipSeconds?sec+localPlaylist.clipSeconds:(win?win.endSeconds:sec+12);
  seekLocalVideo(g,sec);updatePlaylistStatus();return true;
}
export function validVideoUrl(url){ return sanitizeVideoUrl(url); }
export function parseVideoOffset(v){
  const s=String(v??"").trim(); if(!s) return 0;
  if(/^\d+$/.test(s)) return +s;
  const m=s.match(/^(?:(\d+):)?(\d+):([0-5]\d)$/);
  return m ? (+(m[1]||0))*3600+(+m[2])*60+(+m[3]) : null;
}
export function videoSecond(g,e,preRoll){
  if(preRoll==null){const win=eventWindow(g,e);return win?win.startSeconds:null;}
  return HandballPriority.videoSecond(g,e,preRoll||0);
}
export function videoUrlAt(g,e,preRoll){
  const meta=postgameMeta(g);
  const raw=validVideoUrl(meta.videoUrl||(g&&g.videoUrl)); if(!raw) return "";
  const win=eventWindow(g,e);
  const sec=preRoll==null?(win?win.startSeconds:videoSecond(g,e,5)):videoSecond(g,e,preRoll);
  if(sec==null)return "";
  const youtube=HandballPostgameSync.hostedVideoTimestampUrl(raw,sec);
  if(youtube)return youtube;
  const u=new URL(raw);
  const host=u.hostname.replace(/^www\./,"");
  if(HostedVideoAdapter.isHost(raw)){
    u.searchParams.set("t",String(sec)); u.hash=""; return u.href;
  }
  if(host==="vimeo.com"||host.endsWith(".vimeo.com")){ u.hash="t="+sec+"s"; return u.href; }
  // Generico: fragmento de media #t=segundos. Alguns alojamentos ignoram-no;
  // nesses casos abre o video e o utilizador salta para o minuto indicado.
  u.hash="t="+sec; return u.href;
}
export function videoLinkHtml(g,e,label){
  const url=videoUrlAt(g,e);
  const win=eventWindow(g,e);
  const text=label||(win?"vídeo "+fmtClock(win.startSeconds)+"–"+fmtClock(win.endSeconds):"vídeo");
  return url?` <a href="${escHtml(url)}" target="_blank" rel="noopener noreferrer" style="font-weight:900">▶ ${escHtml(text)}</a>`:"";
}
export function clipEvents(g,f){
  f=f||{};
  return [...(g.events||[])].filter(e=>e.t!=null)
    .sort((a,b)=>(a.parte||1)-(b.parte||1)||(a.t||0)-(b.t||0)).filter(e=>
    (!f.equipa||e.equipa===f.equipa)&&(!f.jogadora||(e.jogadora||"")===f.jogadora)&&
    (!f.resultado||e.resultado===f.resultado)&&(!f.tipo||(e.tipo||"")===f.tipo));
}
export function videoEventLabel(g,e){
  const at=HandballPostgameSync.eventPartAndSecond(e);
  return (at?at.part:1)+".ª parte · "+fmtClock(e.t)+" · "+
    (e.equipa==="MinhaEquipa"?g.teamName:g.oppName)+" · "+
    ((e.numero??"")+" "+(e.jogadora||"")).trim()+" · "+resultLabel(e.resultado)+
    (e.tipo?" · "+e.tipo+(e.zona?" "+e.zona:""):"");
}

export const clipPreviewCache=new WeakMap();
export function clipPreviewSignature(g,meta){
  const events=g&&g.events||[];
  return [g&&g.id,g&&g.updatedAt,events.length,
    events.length?events[events.length-1].id||events[events.length-1].t:"",
    meta&&meta.updatedAt,meta&&Object.keys(meta.clips||{}).length,
    meta&&meta.videoUrl,meta&&JSON.stringify(meta.videoOffsets||{}),
    meta&&JSON.stringify(meta.videoOffsetDefined||{}),
    meta&&(meta.calibrationPoints||[]).length,
    meta&&JSON.stringify(meta.margins||{}),
    meta&&meta.localMp4&&meta.localMp4.name].join("|");
}
export function automaticClipsPreview(g,meta){
  const m=meta||postgameMeta(g);
  const signature=clipPreviewSignature(g,m);
  const cached=g&&clipPreviewCache.get(g);
  if(cached&&cached.signature===signature)return cached.preview;
  const preview=HandballAutomaticClips.generateAutomaticClips(g,m);
  if(g)clipPreviewCache.set(g,{signature,preview,health:null});
  return preview;
}
export function clipPersonText(person){
  return person?((person.numero??"")+" "+(person.nome||"")).trim():"por identificar";
}
export function clipCategoryLabel(key){
  const found=HandballPostgameSync.AUTOMATIC_CLIP_CATEGORIES.find(c=>c.key===key);
  return found?found.label:key;
}
export function clipStatusBadge(clip){
  const label=HandballClipReview.clipStatusLabel(clip.status);
  const corrected=clip.manualCorrection?" · corrigido à mão":"";
  return `<span class="clipStatusBadge clipStatus-${escHtml(clip.status||"proposto")}">${escHtml(label+corrected)}</span>`;
}
export function clipHealthFor(g,meta){
  const preview=automaticClipsPreview(g,meta);
  const cached=g&&clipPreviewCache.get(g);
  if(cached&&cached.health)return cached.health;
  const health=HandballAutomaticClips.clipHealth(g,meta,meta.clips||{},preview.clips);
  if(cached)cached.health=health;
  return health;
}
export function clipHealthBadge(health){
  if(!health||health.state==="actual")return "";
  const label=health.state==="orfao"?"Órfão":"Obsoleto";
  const reasons=(health.reasons||[]).join("; ");
  return ` <span class="clipHealthBadge clipHealth-${escHtml(health.state)}" title="${escHtml(reasons)}">${label}${reasons?" · "+escHtml(reasons):""}</span>`;
}
export function clipConfidenceText(clip){
  const reasons=(clip.confidenceReasons||[]).join("; ");
  return "confiança "+(clip.confidence||"—")+(reasons?" ("+reasons+")":"");
}
export function automaticClipRows(g,clips){
  const meta=postgameMeta(g);
  const health=clipHealthFor(g,meta).byId;
  const canEdit=deviceRole()==="postgame";
  return clips.map(clip=>{
    const windowLabel=fmtClock(clip.startSeconds)+"–"+fmtClock(clip.endSeconds);
    const youtube=meta.videoUrl?HandballPostgameSync.hostedVideoTimestampUrl(meta.videoUrl,clip.startSeconds):"";
    const xg=clip.xg==null?"":(" · xG total "+Number(clip.xg).toFixed(2).replace(".",",")+" (n="+clip.xgShots+")");
    const seven=clip.sevenCoverage==="exacto"?("sete exacto "+clip.seven.length+"+"+clip.sevenDefesa.length):
      clip.sevenCoverage==="parcial"?("sete parcial "+clip.seven.length+"/"+(clip.sevenExpected?.ataque??"?")+"+"+clip.sevenDefesa.length+"/"+(clip.sevenExpected?.defesa??"?")):"sete sem cobertura";
    const context=[clip.teamName+(clip.defendingTeamName?" vs "+clip.defendingTeamName:""),
      clipPersonText(clip.athlete)+(clip.counterpart?" · contra "+clipPersonText(clip.counterpart):""),
      clip.outcome,clip.type,clip.zone,clip.situation,clip.system].filter(Boolean).join(" · ");
    const reviewButtons=canEdit?`<span class="clipReviewActions">
      ${clip.status==="proposto"?`<label class="clipSelectLabel"><input type="checkbox" data-clip-select="${escHtml(clip.id)}"> seleccionar</label>
      <button class="hm-btn" type="button" data-clip-confirm="${escHtml(clip.id)}">Confirmar</button>
      <button class="hm-btn" type="button" data-clip-reject="${escHtml(clip.id)}">Rejeitar</button>`:""}
      ${clip.status==="confirmado"?`<button class="hm-btn" type="button" data-clip-reject="${escHtml(clip.id)}">Rejeitar</button>
      <button class="hm-btn" type="button" data-clip-return="${escHtml(clip.id)}">Voltar a por rever</button>`:""}
      ${clip.status==="rejeitado"?`<button class="hm-btn" type="button" data-clip-confirm-one="${escHtml(clip.id)}">Confirmar</button>
      <button class="hm-btn" type="button" data-clip-return="${escHtml(clip.id)}">Voltar a por rever</button>`:""}
      <button class="hm-btn" type="button" data-clip-edit="${escHtml(clip.id)}">Corrigir</button></span>`:"";
    return `<div class="gameRow videoEventRow automaticClipRow"><span><b>${escHtml(clip.label)}</b> ${clipStatusBadge(clip)}${clipHealthBadge(health[clip.id])}
      <small>${escHtml(context)}${xg} · ${seven} · ${escHtml(clipConfidenceText(clip))}</small>
      <span class="automaticClipTags">${(clip.categories||[]).map(key=>`<i>${escHtml(clipCategoryLabel(key))}</i>`).join("")}</span>
      <small>janela vídeo ${windowLabel} · margem ${clip.marginBefore??"—"}s antes / ${clip.marginAfter??"—"}s depois${clip.reviewedAt?" · revisto no Mac":""}</small>
      ${reviewButtons}</span>
      <span>${hasLocalVideo(g)?`<button class="hm-btn" data-local-clip="${clip.startSeconds}" style="padding:8px;font-weight:900">▶ MP4 ${fmtClock(clip.startSeconds)}</button>`:
        youtube?`<a href="${escHtml(youtube)}" target="_blank" rel="noopener noreferrer" style="font-weight:900">▶ YouTube ${windowLabel}</a>`:""}</span></div>`;
  }).join("");
}
// Estado partilhado explicito do dominio video (consulta/revisao/bind):
// objecto unico, sem atribuir a bindings importados entre submodulos.
export const clipReviewShared={visibleIds:[],renderState:{gameId:null,signature:"",limit:60},editingId:null,rerender:null};
export function marginPatternsHtml(){
  const patterns=HandballPostgameSync.normalizeMarginPatterns(
    ctx.store.posjogo&&ctx.store.posjogo.marginPatterns);
  const entries=Object.entries(patterns.byCategory);
  if(!entries.length)
    return '<p class="hint" id="marginPatternsStatus">Padrões de margem: ainda sem amostras. Corrige início e/ou fim de cortes e confirma; a app aprende só o lado corrigido, na categoria desse lado.</p>';
  const chips=entries.map(([key,pattern])=>{
    const cat=HandballPostgameSync.VIDEO_MARGIN_CATEGORIES.find(c=>c.key===key);
    const side=(label,value,delta,n)=>n?
      label+" "+value+"s (n="+n+", ajuste "+(delta>0?"+":"")+delta+"s)":
      label+" sem amostras";
    return `<span class="automaticClipCount"><b>${escHtml(cat?cat.label:key)}</b> ${side("antes",pattern.before,pattern.beforeDelta,pattern.beforeSamples)} · ${side("depois",pattern.after,pattern.afterDelta,pattern.afterSamples)}</span>`;
  }).join("");
  return `<p class="hint" id="marginPatternsStatus">Padrões de margem aprendidos das tuas correcções confirmadas (mediana, todos os jogos):</p>
  <div class="automaticClipCounts">${chips}</div>`;
}
export function videoSectionHtml(g){
  const meta=postgameMeta(g);
  const role=deviceRole();
  const canEdit=role==="postgame";
  const summary=HandballPostgameSync.calibrationSummary(meta.calibrationPoints);
  const opt=(v,label)=>`<option value="${escHtml(v)}">${escHtml(label||v)}</option>`;
  const knownEvents=clipEvents(g,{});
  const calibrationRows=summary.points.map(point=>{
    const partSummary=summary.byPart[point.part];
    const error=partSummary.offset==null?null:point.impliedOffset-partSummary.offset;
    return `<div class="videoCalibrationRow"><span><b>${point.part}.ª parte</b> · ${escHtml(point.label||"evento conhecido")}<small>evento ${fmtClock(point.eventSecond)} na parte · vídeo ${fmtClock(point.videoSecond)} · offset implícito ${fmtClock(Math.max(0,point.impliedOffset))}${error==null?"":" · desvio "+(error>0?"+":"")+error+"s"}</small></span>${canEdit?`<button class="hm-btn" type="button" data-calibration-remove="${escHtml(point.id)}">Remover</button>`:""}</div>`;
  }).join("");
  const marginRows=HandballPostgameSync.VIDEO_MARGIN_CATEGORIES.map(cat=>{
    const margin=meta.margins[cat.key];
    return `<label class="videoMarginRow"><span>${escHtml(cat.label)}</span><span>antes <input data-video-margin="${cat.key}:before" type="number" min="0" max="60" step="1" value="${margin.before}" ${canEdit?"":"disabled"}>s</span><span>depois <input data-video-margin="${cat.key}:after" type="number" min="0" max="60" step="1" value="${margin.after}" ${canEdit?"":"disabled"}>s</span></label>`;
  }).join("");
  const mp4=meta.localMp4;
  const mp4Size=mp4&&mp4.size?` · ${(mp4.size/1048576).toFixed(1).replace(".",",")} MB`:"";
  const mp4Duration=mp4&&mp4.durationSeconds?` · ${fmtClock(mp4.durationSeconds)}`:"";
  const savedClips=Object.values(meta.clips||{}).sort((a,b)=>a.startSeconds-b.startSeconds||a.id.localeCompare(b.id));
  const clipSummary=HandballAutomaticClips.automaticClipSummary(meta.clips||{});
  const reviewSummary=HandballClipReview.reviewSummary(meta.clips||{});
  const preview=automaticClipsPreview(g,meta);
  const previewMerge=HandballAutomaticClips.mergeGeneratedClips(meta.clips||{},meta.deletedClips||{},preview.clips);
  const clipHealth=HandballAutomaticClips.clipHealth(g,meta,meta.clips||{},preview.clips);
  const healthSummary=clipHealth.summary;
  const clipsStale=savedClips.length>0&&(previewMerge.summary.added>0||previewMerge.summary.updated>0||
    healthSummary.reviewedStale>0||healthSummary.reviewedOrphan>0);
  const clipPlayers=[...new Set(savedClips.flatMap(c=>[c.athlete&&c.athlete.nome,c.counterpart&&c.counterpart.nome]).filter(Boolean))].sort();
  const categoryChips=HandballPostgameSync.AUTOMATIC_CLIP_CATEGORIES.map(cat=>
    `<span class="automaticClipCount"><b>${clipSummary.byCategory[cat.key]||0}</b> ${escHtml(cat.label)}</span>`).join("");
  const hasFonte=!!meta.videoUrl||!!mp4||hasLocalVideo(g);
  const offsetsOk=!!(meta.videoOffsetDefined&&meta.videoOffsetDefined[1]&&meta.videoOffsetDefined[2]);
  const suggestedTab=!canEdit?(savedClips.length?"exportar":"video")
    :(!hasFonte||(meta.videoUrl&&!offsetsOk))?"video"
    :!savedClips.length?"cortes"
    :reviewSummary.proposed?"rever":"exportar";
  const activeTab=HandballVideoTabs.initialVideoWorkTab(g.id,suggestedTab);
  const nextByTab=HandballVideoTabs.videoNextByTab({canEdit,hasFonte,
    hasLocalVideo:hasLocalVideo(g),offsetsOk,videoUrl:meta.videoUrl,
    savedClips:savedClips.length,proposed:reviewSummary.proposed,
    confirmed:reviewSummary.confirmed,clipsStale,
    nvidiaConfigured:aiKeyConfigured()});
  const panel=(key,label)=>HandballVideoTabs.videoPanelOpenHtml(key,activeTab,label)+
    HandballVideoTabs.videoNextBannerHtml(nextByTab[key]);
  return `<section class="videoPostgame" aria-label="Vídeo pós-jogo">
  <div class="videoHero"><div><h3>Vídeo do jogo</h3>
  <p>${canEdit?"Liga o vídeo, cria os cortes, revê e exporta.":"Vê os cortes e monta a tua selecção."} <b>O vídeo nunca fica na Drive.</b></p></div>
  <span class="videoRoleBadge">${canEdit?"Mac":"iPad · consultar"}</span></div>
  ${HandballVideoTabs.videoWorkTabsHtml(activeTab)}
  <div class="videoKpis">
    <span><b>${meta.videoUrl?"Ligado":"Por ligar"}</b><small>YouTube${meta.playlistId?" + playlist":""}</small></span>
    <span><b>${hasLocalVideo(g)?"Pronto":mp4?"No Mac":"Por ligar"}</b><small>MP4</small></span>
    <span><b>${savedClips.length}</b><small>cortes criados</small></span>
    <span><b>${reviewSummary.proposed}</b><small>por rever</small></span>
  </div>
  ${isYouthEscalao(g.escalao)?'<p class="warn">Escalão jovem/Sub18: confirma privacidade reforçada antes de guardar o link. Não listado não é segredo: quem recebe o link pode reencaminhá-lo. MP4 local não sai do Mac.</p>':""}
  ${canEdit?"":'<p class="hint">Neste aparelho só vês cortes. Ligar vídeo, criar e rever faz-se no Mac.</p>'}
  ${panel("video","Vídeo")}
  <div class="hm-card videoCard" id="videoStepFonte"><h4 tabindex="-1">Vídeo YouTube — para ver no iPad</h4>
  <p class="hint">Cola o link não listado e indica onde começa cada parte. Depois carrega em Guardar.</p>
  <p class="row"><input id="videoUrlInput" type="url" inputmode="url" placeholder="${HostedVideoAdapter.placeholder}" value="${escHtml(meta.videoUrl||"")}" ${canEdit?"":"disabled"} style="flex:2;font-size:16px;padding:12px"></p>
  ${canEdit?`<label class="videoConfirm"><input id="videoPrivacyConfirm" type="checkbox" ${meta.privacyConfirmedAt?"checked":""}> Confirmo que este vídeo/playlist está <b>não listado</b> (não público nem privado).</label>`:
    `<p class="hint">${meta.privacyConfirmedAt?"Privacidade não listada confirmada no Mac.":"Privacidade ainda por confirmar no Mac."}</p>`}
  <div class="row"><label style="flex:1">Início 1.ª parte no vídeo<input id="videoOffset1Input" placeholder="mm:ss ou segundos" value="${meta.videoOffsetDefined&&meta.videoOffsetDefined[1]?fmtClock(meta.videoOffsets[1]):""}" ${canEdit?"":"disabled"} style="width:100%;font-size:16px;padding:12px"></label>
  <label style="flex:1">Início 2.ª parte no vídeo<input id="videoOffset2Input" placeholder="mm:ss ou segundos" value="${meta.videoOffsetDefined&&meta.videoOffsetDefined[2]?fmtClock(meta.videoOffsets[2]):""}" ${canEdit?"":"disabled"} style="width:100%;font-size:16px;padding:12px"></label></div>
  <p class="row">${canEdit?'<button id="videoSaveBtn" class="hm-btn hm-btn-primary" style="flex:1;padding:14px">Guardar vídeo e tempos</button>':""}
  ${sanitizeVideoUrl(meta.videoUrl)?`<a href="${escHtml(sanitizeVideoUrl(meta.videoUrl))}" target="_blank" rel="noopener noreferrer" class="videoOpenLink">▶ Abrir YouTube</a>${canEdit?'<button class="hm-btn" id="videoRemoveBtn" style="flex:1;padding:12px">Remover link</button>':""}`:""}</p></div>

  <details class="hm-card videoCard"><summary>Calibração por lances conhecidos (opcional)</summary>
  <p class="hint">Só se os tempos estiverem desalinhados: marca 2–3 lances conhecidos em cada parte.</p>
  <div class="videoCalibrationSummary">
    <span><b>1.ª parte</b> ${summary.byPart[1].points} ponto(s)${summary.byPart[1].offset==null?"":" · offset "+fmtClock(Math.max(0,summary.byPart[1].offset))+" · erro máx. "+summary.byPart[1].maxErrorSeconds+"s"}</span>
    <span><b>2.ª parte</b> ${summary.byPart[2].points} ponto(s)${summary.byPart[2].offset==null?"":" · offset "+fmtClock(Math.max(0,summary.byPart[2].offset))+" · erro máx. "+summary.byPart[2].maxErrorSeconds+"s"}</span>
  </div>
  ${calibrationRows||'<p class="hint">Sem pontos de calibração. Os offsets manuais acima continuam válidos.</p>'}
  ${canEdit?`<div class="row"><select id="calibrationEvent" style="flex:2;min-width:0">${knownEvents.map((e,i)=>`<option value="${i}">${escHtml(videoEventLabel(g,e))}</option>`).join("")}</select>
  <input id="calibrationVideoSecond" placeholder="Vídeo mm:ss" style="flex:1;min-width:110px;font-size:16px;padding:12px"></div>
  <p class="row"><button class="hm-btn" id="calibrationAddBtn" style="flex:1;padding:12px">Adicionar ponto conhecido</button>
  <button id="calibrationApplyBtn" class="hm-btn hm-btn-primary" style="flex:1;padding:12px" ${summary.totalPoints?"":"disabled"}>Aplicar calibração aos offsets</button></p>`:""}
  </details>

  <details class="hm-card videoCard"><summary>Margens dos cortes (opcional)</summary>
  <p class="hint">Segundos antes e depois de cada lance. Guardam-se com o botão Guardar vídeo e tempos.</p>
  <div class="videoMargins">${marginRows}</div></details>

  <div class="hm-card videoCard"><h4>Vídeo MP4 — só neste Mac</h4>
  <p class="hint">Necessário para exportar cortes. O ficheiro fica neste Mac, nunca vai para a Drive.</p>
  ${canEdit?`<p class="row"><label class="videoFilePick">Seleccionar MP4 local (sem upload)<input id="videoLocalFile" type="file" accept="video/mp4,.mp4" hidden></label>
  ${mp4?'<button class="hm-btn" id="videoLocalRemoveBtn" style="flex:1;padding:12px">Remover referência MP4</button>':""}</p>`:""}
  <p class="hint" id="videoLocalStatus">${hasLocalVideo(g)?"MP4 seleccionado neste Mac: "+escHtml(localVideoFiles.get(g.id).name)+" — pronto para consulta local dos cortes."
    :(mp4?"Referência sincronizada: "+escHtml(mp4.name)+mp4Size+mp4Duration+" — o ficheiro está no Mac, não neste aparelho."
    :"Sem referência MP4 local.")}</p>
  <div style="position:relative"><video id="localVideoPlayer" controls playsinline preload="metadata" style="width:100%;max-height:60vh;background:#000;border-radius:12px;display:block;${hasLocalVideo(g)?"":"display:none"}"></video><canvas id="trackingOverlay" hidden style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></canvas></div>
  <p class="hint" id="localPlaylistStatus">Playlist MP4 parada. No iPad, cada evento abre o YouTube no timestamp calculado.</p>
  ${hasLocalVideo(g)?'<p class="row"><button class="hm-btn" id="localPlaylistPrev" style="flex:1;padding:12px">Evento anterior</button><button class="hm-btn" id="localPlaylistNext" style="flex:1;padding:12px">Evento seguinte</button><button class="hm-btn" id="localPlaylistStop" style="flex:1;padding:12px">Parar</button></p>':""}
  </div></div>

  ${panel("cortes","Cortes")}
  <div class="hm-card videoCard" id="videoStepCortes"><h4 tabindex="-1">Cortes automáticos</h4>
  <p class="hint">Um toque cria cortes de todos os lances registados. Depois revês e confirmas.</p>
  <div class="automaticClipCounts">${categoryChips}</div>
  <p class="hint" id="automaticClipsStatus">${savedClips.length?
    savedClips.length+" corte(s): "+reviewSummary.proposed+" por rever, "+reviewSummary.confirmed+" confirmado(s), "+reviewSummary.rejected+" rejeitado(s)."+(clipsStale?" Algo mudou: regenera para actualizar os por rever; os revistos ficam intactos.":"")
    :"Ainda sem cortes. Vão nascer "+preview.summary.total+" corte(s) dos lances registados."}
  ${preview.summary.skippedNoTime?" "+preview.summary.skippedNoTime+" evento(s) sem tempo ficaram fora, sem tempo inventado.":""}
  ${preview.warnings.length?" "+escHtml(preview.warnings.join(" ")):""}</p>
  ${canEdit?`<p class="row"><button id="automaticClipsGenerateBtn" class="hm-btn hm-btn-primary" style="flex:1;padding:14px">${savedClips.length?"Regenerar cortes automáticos":"Gerar cortes automáticos"}</button></p>`:""}
  </div></div>

  ${panel("rever","Rever")}
  <div class="hm-card videoCard" id="videoStepRever"><h4 tabindex="-1">Revisão dos cortes${reviewSummary.proposed?" — "+reviewSummary.proposed+" por rever":""}</h4>
  <p class="hint" id="clipReviewStatus">${canEdit?
    "Confirma os certos. Corrige ou rejeita os errados."
    :"Estados vindos do Mac: por rever, confirmado ou rejeitado."}
  Revisão: ${reviewSummary.reviewed}/${reviewSummary.total} (${reviewSummary.reviewedPercent}%) · ${reviewSummary.corrected} corrigido(s) à mão.</p>
  ${healthSummary.stale||healthSummary.orphan?`<p class="warn" id="clipHealthStatus">${healthSummary.stale} obsoleto(s) e ${healthSummary.orphan} órfão(s): vê o motivo em cada cartão (filtros Obsoletos/Órfãos). Regenerar não os apaga.</p>`:'<p class="hint" id="clipHealthStatus">Cortes alinhados com os lances e tempos actuais.</p>'}
  ${marginPatternsHtml()}
  ${canEdit?`<p class="row"><button class="hm-btn" id="marginPatternsApplyBtn" style="flex:1;padding:12px">Aplicar padrões às margens deste jogo</button></p>
  <div class="clipBatchBar">
    <button class="hm-btn" type="button" id="clipSelectVisibleBtn">Seleccionar visíveis por rever</button>
    <button type="button" id="clipConfirmSelectedBtn" class="hm-btn hm-btn-primary">Confirmar seleccionados</button>
    <button type="button" id="clipConfirmVisibleBtn" class="hm-btn hm-btn-primary">Confirmar visíveis por rever</button>
    <button class="hm-btn" type="button" id="clipRejectSelectedBtn">Rejeitar seleccionados</button>
    <span id="clipSelectedCount" class="hint">0 seleccionado(s)</span>
  </div>
  <div id="clipEditor" class="clipEditor" hidden>
    <h5 id="clipEditorTitle">Corrigir corte</h5>
    <div class="row">
      <label style="flex:1">Início no vídeo<input id="clipEditStart" placeholder="mm:ss" style="width:100%;font-size:16px;padding:12px"></label>
      <label style="flex:1">Fim no vídeo<input id="clipEditEnd" placeholder="mm:ss" style="width:100%;font-size:16px;padding:12px"></label>
    </div>
    <div class="row">
      <label style="flex:1">Atleta<select id="clipEditAthlete" style="width:100%"></select></label>
      <label style="flex:1">Tipo<select id="clipEditType" style="width:100%">${HandballClipReview.CLIP_TYPE_OPTIONS.map(t=>`<option value="${escHtml(t)}">${escHtml(t||"Sem tipo")}</option>`).join("")}</select></label>
    </div>
    <fieldset class="clipEditCategories"><legend>Tipo de corte / listas</legend>
      ${HandballPostgameSync.AUTOMATIC_CLIP_CATEGORIES.map(cat=>`<label><input type="checkbox" data-clip-edit-category="${cat.key}"> ${escHtml(cat.label)}</label>`).join("")}
    </fieldset>
    <p class="row"><button type="button" id="clipEditSaveBtn" class="hm-btn hm-btn-primary" style="flex:1;padding:14px">Guardar correcção e confirmar</button>
    <button class="hm-btn" type="button" id="clipEditCancelBtn" style="flex:1;padding:12px">Cancelar</button></p>
  </div>`:""}
  <div class="row">
    <select id="clipEstado" style="flex:1"><option value="ativos">Activos (por rever + confirmados)</option><option value="proposto">Por rever</option><option value="confirmado">Confirmados</option><option value="rejeitado">Rejeitados</option><option value="todos">Todos os estados</option><option value="obsoleto">Obsoletos</option><option value="orfao">Órfãos</option></select>
    <select id="clipCategoria" style="flex:1"><option value="">Todas as listas</option>${HandballPostgameSync.AUTOMATIC_CLIP_CATEGORIES.map(cat=>opt(cat.key,cat.label+" ("+(clipSummary.byCategory[cat.key]||0)+")")).join("")}</select>
    <select id="clipEquipa" style="flex:1"><option value="">As duas equipas</option>${opt("MinhaEquipa",g.teamName)}${opt("Adversário",g.oppName)}</select>
    <select id="clipJogadora" style="flex:1"><option value="">Todas as jogadoras</option>${clipPlayers.map(x=>opt(x)).join("")}</select>
  </div>
  <div id="clipList" style="margin-top:8px"></div></div></div>

  ${panel("exportar","Exportar")}
  ${exportSectionHtml(g,meta,canEdit,clipSummary)}
  <div id="videoStepVer">${consultationSectionHtml(g,meta,canEdit)}</div></div>

  ${panel("avancado","Avançado")}
  <p class="hint">Opcional. Não é preciso para ligar vídeo, criar, rever, exportar ou ver cortes.</p>
  ${HandballVideoTabs.aiKeyStatusHtml(aiKeyConfigured(),canEdit)}
  ${localAnalysisSectionHtml(g,meta,canEdit)}
  ${aiPocSectionHtml(g,meta,canEdit)}
  ${trackingPocSectionHtml(g,meta,canEdit)}</div>
  </section>`;
}

export const api = registerModule("07c-video-base-cortes.mjs", { validVideoUrl, parseVideoOffset, videoSecond, videoUrlAt, videoLinkHtml, hasLocalVideo, localVideoMeta, seekLocalVideo, playLocalPlaylist, stopLocalPlaylist, stepLocalPlaylist, clipEvents, postgameMeta, eventWindow, automaticClipsPreview, videoSectionHtml }, "video");
