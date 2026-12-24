// handball_muse dominio video: 07i-video-revisao-bind.mjs (etapa 4, extraido de 07-export-drive-config.mjs sem mudar comportamento).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.105.0";
import { escHtml, resultLabel, isYouthEscalao, sanitizeVideoUrl, semAcentos, xgOf , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.105.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.105.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.105.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.105.0";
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
import { download } from "./07a-exportacao.mjs?v=v8.105.0";
import { deviceRole } from "./07b-drive-config.mjs?v=v8.105.0";
import { automaticClipsPreview, clipEvents, clipPersonText, clipReviewShared, hasLocalVideo, localVideoFiles, localVideoGenerations, parseVideoOffset, postgameMeta, postgameOperationRunning, stepLocalPlaylist, stopLocalPlaylist, updatePlaylistStatus, videoEventLabel, videoSecond } from "./07c-video-base-cortes.mjs?v=v8.105.0";
import { bindExportSection } from "./07d-video-exportacao.mjs?v=v8.105.0";
import { bindLocalAnalysisSection } from "./07e-video-analise-local.mjs?v=v8.105.0";
import { bindAiSection } from "./07f-video-nvidia.mjs?v=v8.105.0";
import { bindTrackingPocSection } from "./07g-video-tracking.mjs?v=v8.105.0";
import { bindConsultationSection, renderClipList, selectedClipIds, updateClipSelectedCount } from "./07h-video-consulta.mjs?v=v8.105.0";
// __HM_BODY__
// Etapa 5: toda a revisao grava so no fragmento posjogo (clips + padroes
// de margem aprendidos). Jogos/eventos nunca mudam ao rever.
export function writeClipReview(g,clips){
  writePostgameVideo(g,{clips});
  const patterns=HandballClipReview.learnMarginPatterns(ctx.store.posjogo);
  ctx.mutateStore(ctx.domainActions.POSTGAME_UPDATED,store=>{
    store.posjogo=HandballPostgameSync.normalizePostgameMetadata(
      {...store.posjogo,marginPatterns:patterns});
  },{validate:"postgame",focus:{postgameGameId:g&&g.id},
    snapshotKeys:["posjogo"]});
  return patterns;
}
export function reviewClipsForGame(g,action,ids,options){
  if(deviceRole()!=="postgame")return null;
  const meta=postgameMeta(g);
  const fn=action==="confirmar"?HandballClipReview.confirmClips
    :action==="rejeitar"?HandballClipReview.rejectClips
    :HandballClipReview.returnClipsToProposed;
  const result=fn(meta.clips||{},ids||[],options||{});
  if(result.changed)writeClipReview(g,result.clips);
  return result;
}
export function reviewClipsAction(g,action,ids,rerender,options){
  const result=reviewClipsForGame(g,action,ids,options);
  if(!result){mostrarMensagem("A revisão dos cortes só se faz no Mac em Pós-jogo.");return;}
  if(!result.changed){
    mostrarMensagem(action==="confirmar"?"Nenhum corte por rever seleccionado para confirmar."
      :"Nenhum corte seleccionado para esta acção.");return;}
  save({touchGame:false}); rerender();
  mostrarMensagem(result.changed+" corte(s) "+
    (action==="confirmar"?"confirmado(s)":action==="rejeitar"?"rejeitado(s)":"devolvido(s) a por rever")+
    ". Sincroniza para o iPad ver os estados.");
}
export function correctAutomaticClip(g,clipId,patch){
  if(deviceRole()!=="postgame")return null;
  const meta=postgameMeta(g);
  const result=HandballClipReview.correctClipInMap(meta.clips||{},clipId,patch);
  if(result.ok)writeClipReview(g,result.clips);
  return result;
}
export function applyMarginPatternsForGame(g){
  if(deviceRole()!=="postgame")return null;
  const meta=postgameMeta(g);
  const patterns=ctx.store.posjogo&&ctx.store.posjogo.marginPatterns;
  const result=HandballClipReview.applyMarginPatterns(meta.margins,patterns);
  if(result.applied.length)writePostgameVideo(g,{margins:result.margins});
  return result;
}
export function openClipEditor(g,clipId){
  const clip=(postgameMeta(g).clips||{})[clipId];
  const editor=$("clipEditor");
  if(!clip||!editor)return;
  clipReviewShared.editingId=clipId;
  editor.hidden=false;
  $("clipEditorTitle").textContent="Corrigir · "+clip.label;
  $("clipEditStart").value=fmtClock(clip.startSeconds);
  $("clipEditEnd").value=fmtClock(clip.endSeconds);
  const athleteSelect=$("clipEditAthlete");
  const options=[{value:"",label:"Por identificar"}];
  ["MinhaEquipa","Adversário"].forEach(team=>{
    (g.rosters&&g.rosters[team]||[]).forEach((row,index)=>{
      if(!Array.isArray(row))return;
      options.push({value:team+"|"+index,
        label:((row[0]??"")+" "+(row[1]||"")).trim()+" · "+
          (team==="MinhaEquipa"?g.teamName:g.oppName),
        numero:row[0],nome:row[1],cipa:row[2]||null});
    });
  });
  const current=clip.athlete;
  const currentTeam=clip.athleteTeam||
    HandballClipConsultation.consultationClipPeople(clip)
      .find(person=>person.role==="atleta")?.team||"";
  const match=options.find(o=>o.value&&currentTeam&&
      o.value.split("|")[0]===currentTeam&&(current&&
    ((current.cipa&&o.cipa===current.cipa)||
     (String(o.numero??"")===String(current.numero??"")&&o.nome===current.nome))))||
    options.find(o=>o.value&&(current&&
    ((current.cipa&&o.cipa===current.cipa)||
     (String(o.numero??"")===String(current.numero??"")&&o.nome===current.nome))));
  if(current&&!match)options.push({value:"__actual__",
    label:clipPersonText(current)+" · actual"});
  athleteSelect.innerHTML=options.map(o=>
    `<option value="${escHtml(o.value)}">${escHtml(o.label)}</option>`).join("");
  athleteSelect.value=match?match.value:(current?"__actual__":"");
  const typeSelect=$("clipEditType");
  if(clip.type&&![...typeSelect.options].some(o=>o.value===clip.type)){
    const extra=document.createElement("option");
    extra.value=clip.type; extra.textContent=clip.type;
    typeSelect.appendChild(extra);
  }
  typeSelect.value=clip.type||"";
  document.querySelectorAll("[data-clip-edit-category]").forEach(box=>{
    box.checked=(clip.categories||[]).includes(box.dataset.clipEditCategory);
  });
  editor.scrollIntoView({behavior:"smooth",block:"center"});
}
export function saveClipEditor(g,rerender){
  const clipId=clipReviewShared.editingId;
  const clip=(postgameMeta(g).clips||{})[clipId];
  if(!clip){mostrarMensagem("Escolhe primeiro um corte para corrigir.");return;}
  const start=parseVideoOffset($("clipEditStart").value);
  const end=parseVideoOffset($("clipEditEnd").value);
  if(start===null||end===null){
    mostrarMensagem("Indica início e fim do corte em mm:ss.");return;}
  const athleteValue=$("clipEditAthlete").value;
  let athlete=null,athleteTeam="";
  if(athleteValue==="__actual__"){
    athlete=clip.athlete;
    athleteTeam=clip.athleteTeam||
      HandballClipConsultation.consultationClipPeople(clip)
        .find(person=>person.role==="atleta")?.team||"";
  }else if(athleteValue){
    const [team,index]=athleteValue.split("|");
    const row=(g.rosters&&g.rosters[team]||[])[Number(index)];
    if(Array.isArray(row)){
      athlete={numero:row[0],nome:row[1],cipa:row[2]||null};
      athleteTeam=team;
    }
  }
  const categories=[...document.querySelectorAll("[data-clip-edit-category]:checked")]
    .map(box=>box.dataset.clipEditCategory);
  const result=correctAutomaticClip(g,clipId,{
    startSeconds:start,endSeconds:end,athlete,athleteTeam,
    type:$("clipEditType").value,categories});
  if(!result){mostrarMensagem("A correcção dos cortes só se faz no Mac em Pós-jogo.");return;}
  if(!result.ok){mostrarMensagem(result.error);return;}
  clipReviewShared.editingId=null;
  save({touchGame:false}); rerender();
  mostrarMensagem("Corte corrigido e confirmado. Padrões de margem actualizados; sincroniza para o iPad ver o estado.");
}
export function generateAutomaticClipsForGame(g){
  if(deviceRole()!=="postgame")return null;
  const meta=postgameMeta(g);
  const generated=automaticClipsPreview(g,meta);
  const merged=HandballAutomaticClips.mergeGeneratedClips(
    meta.clips||{},meta.deletedClips||{},generated.clips);
  writePostgameVideo(g,{clips:merged.clips});
  return {...generated,merge:merged.summary};
}
// Etapas 3-5: toda a configuracao de video, cortes e revisao vive nos metadados pos-jogo
// (fragmento proprio), espelhada no jogo so para leitura. Guardar video no
// Mac nao toca em jogos/eventos; e a unica escrita devolvida a Drive.
export function writePostgameVideo(g,patch){
  const now=new Date().toISOString();
  return ctx.mutateStore(ctx.domainActions.POSTGAME_UPDATED,store=>{
    store.posjogo=HandballPostgameSync.applyPostgameDeletions(store.posjogo,{
      deletedGames:store.deletedGames||{},
      deletedAtletas:store.deletedAtletas||{}});
    // Jogo apagado nao ressuscita por escrita tardia da UI.
    if(g&&store.deletedGames&&store.deletedGames[g.id]&&
       !(store.games||[]).some(x=>x.id===g.id))return postgameMeta(g);
    const prev=postgameMeta(g);
    // Prioridade 3: carimba versoes so nos campos de configuracao que
    // mudaram (link/offsets/margens/MP4/calibracao com tombstones), para a
    // fusao por campo nao ressuscitar apagados nem pisar o outro aparelho.
    const next=HandballPostgameSync.applyPostgamePatch(prev,
      {clips:prev.clips||{},deletedClips:prev.deletedClips||{},
       selections:prev.selections||[],
       deletedSelections:prev.deletedSelections||{},
       ...patch},now);
    store.posjogo.games[g.id]=next;
    store.posjogo=HandballPostgameSync.applyPostgameDeletions(store.posjogo,{
      deletedGames:store.deletedGames||{},
      deletedAtletas:store.deletedAtletas||{}});
    const cleanNext=store.posjogo.games[g.id]||next;
    if((store.games||[]).some(x=>x.id===g.id))
      delete store.posjogo.deletedGames[g.id];
    const storedGame=(store.games||[]).find(x=>x.id===g.id);
    [g,storedGame].forEach(game=>{
      if(!game)return;
      game.videoUrl=cleanNext.videoUrl;
      game.videoOffsetSeconds=cleanNext.videoOffsets[1]||0;
      game.videoOffsets={...cleanNext.videoOffsets};
      if(cleanNext.localMp4)game.videoLocal={...cleanNext.localMp4};
      else delete game.videoLocal;
    });
    return cleanNext;
  },{validate:"postgame",focus:{postgameGameId:g&&g.id},
    snapshotKeys:["posjogo","games"]});
}
export function readVideoMarginsFromForm(){
  const margins={};
  document.querySelectorAll("[data-video-margin]").forEach(input=>{
    const [key,side]=input.dataset.videoMargin.split(":");
    margins[key]=margins[key]||{};
    margins[key][side]=input.value;
  });
  return HandballPostgameSync.normalizeVideoMargins(margins);
}
export function bindVideoSection(g,rerender){
  const videoRoot=document.querySelector('[data-game-section="video"]');
  const goAiSettings=()=>{
    setTab("definicoes");
    const card=$("nvidiaSettingsCard"),input=$("nvidiaApiKey");
    if(card)card.scrollIntoView({behavior:"smooth",block:"start"});
    if(input&&!input.disabled)input.focus({preventScroll:true});
  };
  HandballVideoTabs.bindVideoWorkTabs(videoRoot,g.id,
    {goSettings:goAiSettings});
  if(videoRoot)videoRoot.querySelectorAll("[data-nvidia-settings-go]")
    .forEach(button=>button.onclick=goAiSettings);
  const exp=$("sessionExportBtn");
  if(exp)exp.onclick=()=>download(sessionFileName(g),sessionContent(g),"application/json");
  clipReviewShared.rerender=rerender;
  ["clipEstado","clipCategoria","clipEquipa","clipJogadora"].forEach(id=>{
    const el=$(id); if(el)el.onchange=()=>renderClipList(g);
  });
  renderClipList(g);
  const player=$("localVideoPlayer");
  if(player&&hasLocalVideo(g))player.src=localVideoFiles.get(g.id).url;
  const plPrev=$("localPlaylistPrev"),plNext=$("localPlaylistNext"),plStop=$("localPlaylistStop");
  if(plPrev)plPrev.onclick=()=>stepLocalPlaylist(g,-1);
  if(plNext)plNext.onclick=()=>stepLocalPlaylist(g,1);
  if(plStop)plStop.onclick=()=>stopLocalPlaylist(true);
  updatePlaylistStatus();
  bindExportSection(g,rerender);
  bindConsultationSection(g,rerender);
  bindLocalAnalysisSection(g,rerender);
  bindAiSection(g,rerender);
  bindTrackingPocSection(g,rerender);
  if(deviceRole()!=="postgame")return;
  const selectVisibleBtn=$("clipSelectVisibleBtn");
  if(selectVisibleBtn)selectVisibleBtn.onclick=()=>{
    document.querySelectorAll("[data-clip-select]").forEach(box=>{box.checked=true;});
    updateClipSelectedCount();};
  const confirmSelectedBtn=$("clipConfirmSelectedBtn");
  if(confirmSelectedBtn)confirmSelectedBtn.onclick=()=>
    reviewClipsAction(g,"confirmar",selectedClipIds(),rerender);
  const confirmVisibleBtn=$("clipConfirmVisibleBtn");
  if(confirmVisibleBtn)confirmVisibleBtn.onclick=()=>
    reviewClipsAction(g,"confirmar",clipReviewShared,rerender);
  const rejectSelectedBtn=$("clipRejectSelectedBtn");
  if(rejectSelectedBtn)rejectSelectedBtn.onclick=()=>
    reviewClipsAction(g,"rejeitar",selectedClipIds(),rerender);
  const patternsBtn=$("marginPatternsApplyBtn");
  if(patternsBtn)patternsBtn.onclick=()=>{
    const result=applyMarginPatternsForGame(g);
    if(!result){mostrarMensagem("Os padrões de margem só se aplicam no Mac em Pós-jogo.");return;}
    if(!result.applied.length){
      mostrarMensagem("Sem padrões novos para aplicar: corrige início/fim de cortes primeiro, ou as margens já estão nos valores aprendidos.");return;}
    save({touchGame:false}); rerender();
    mostrarMensagem("Padrões aplicados às margens ("+result.applied.join(", ")+
      "). Regenera os cortes automáticos para actualizar os propostos; os revistos não são pisados.");};
  const editSaveBtn=$("clipEditSaveBtn");
  if(editSaveBtn)editSaveBtn.onclick=()=>saveClipEditor(g,rerender);
  const editCancelBtn=$("clipEditCancelBtn");
  if(editCancelBtn)editCancelBtn.onclick=()=>{
    clipReviewShared.editingId=null;
    const editor=$("clipEditor"); if(editor)editor.hidden=true;};
  const generateBtn=$("automaticClipsGenerateBtn");
  if(generateBtn)generateBtn.onclick=()=>{
    const result=generateAutomaticClipsForGame(g);
    if(!result){mostrarMensagem("Os cortes automáticos só se geram no Mac em Pós-jogo.");return;}
    save({touchGame:false}); rerender();
    mostrarMensagem(result.summary.total+" corte(s) automático(s) guardado(s): "+
      result.merge.added+" novo(s), "+result.merge.updated+" actualizado(s), "+
      result.merge.unchanged+" sem alteração, "+result.merge.preservedReviewed+
      " revisto(s) preservado(s). Revê abaixo e sincroniza para o iPad ver os estados.");
  };

  const urlInput=$("videoUrlInput"),privacyConfirm=$("videoPrivacyConfirm");
  if(urlInput&&privacyConfirm)urlInput.oninput=()=>{
    const parsed=HandballPostgameSync.parseHostedVideoUrl(urlInput.value);
    const meta=postgameMeta(g);
    if(!parsed||parsed.videoId!==meta.videoId||parsed.playlistId!==meta.playlistId)
      privacyConfirm.checked=false;
  };
  const saveBtn=$("videoSaveBtn");
  if(saveBtn)saveBtn.onclick=()=>{
    const raw=$("videoUrlInput").value.trim();
    const parsed=raw?HandballPostgameSync.parseHostedVideoUrl(raw):null;
    const off1Raw=$("videoOffset1Input").value.trim();
    const off2Raw=$("videoOffset2Input").value.trim();
    const off1=parseVideoOffset(off1Raw);
    const off2=parseVideoOffset(off2Raw);
    if(raw&&!parsed){mostrarMensagem("Link inválido para esta etapa. Cola um vídeo YouTube ou vídeo dentro de playlist YouTube; vídeo nunca fica na Drive.");return;}
    if(parsed&&!$("videoPrivacyConfirm").checked){
      mostrarMensagem("Confirma primeiro que o vídeo/playlist YouTube está não listado.");return;}
    if(off1===null||off2===null){mostrarMensagem("Offset inválido. Usa segundos ou mm:ss, por exemplo 750 ou 12:30.");return;}
    // Offset em branco nao vira zero em silencio: 0 tem de ser explicito.
    if(!off1Raw||!off2Raw){mostrarMensagem("Indica os dois offsets de início de parte. Escreve 0 se a parte começa no início do vídeo; em branco não é assumido.");return;}
    const offsetsCheck=HandballPostgameSync.validateVideoOffsets(off1,off2);
    if(!offsetsCheck.ok){mostrarMensagem(offsetsCheck.error);return;}
    const prev=postgameMeta(g);
    const sameVideoPlaylist=parsed&&prev.videoId===parsed.videoId&&
      prev.playlistId===parsed.playlistId;
    writePostgameVideo(g,{
      videoUrl:parsed?parsed.url:"",
      privacyConfirmedAt:parsed?(sameVideoPlaylist&&prev.privacyConfirmedAt
        ?prev.privacyConfirmedAt:new Date().toISOString()):null,
      privacyConfirmedFor:parsed
        ?HandballPostgameSync.privacyConfirmationKey(parsed.videoId,parsed.playlistId):"",
      videoOffsets:{1:offsetsCheck.offset1,2:offsetsCheck.offset2},videoOffsetDefined:{1:true,2:true},
      margins:readVideoMarginsFromForm()
    });
    save({touchGame:false}); rerender();
  };
  const rm=$("videoRemoveBtn");
  if(rm)rm.onclick=async()=>{ if(await confirmarNaApp("Remover o link YouTube deste jogo? O vídeo em si não é apagado e a calibração/margens ficam guardadas.")){
    writePostgameVideo(g,{videoUrl:"",privacyConfirmedAt:null}); save({touchGame:false}); rerender(); } };

  const calibrationAdd=$("calibrationAddBtn");
  if(calibrationAdd)calibrationAdd.onclick=()=>{
    const events=clipEvents(g,{});
    const event=events[Number($("calibrationEvent").value)];
    const videoSecond=parseVideoOffset($("calibrationVideoSecond").value);
    const at=HandballPostgameSync.eventPartAndSecond(event);
    if(!event||!at){mostrarMensagem("Escolhe um evento conhecido com tempo registado.");return;}
    if(videoSecond===null){mostrarMensagem("Indica o segundo do vídeo onde esse lance acontece, em mm:ss ou segundos.");return;}
    const now=new Date().toISOString();
    const point={id:"cal-"+Date.now().toString(36)+Math.random().toString(36).slice(2,7),
      eventId:event.id||null,part:at.part,eventSecond:at.eventSecond,videoSecond,
      label:videoEventLabel(g,event),createdAt:now,updatedAt:now};
    const prev=postgameMeta(g);
    writePostgameVideo(g,{calibrationPoints:[...prev.calibrationPoints,point]});
    save({touchGame:false}); rerender();
  };
  document.querySelectorAll("[data-calibration-remove]").forEach(btn=>{
    btn.onclick=()=>{
      const prev=postgameMeta(g);
      writePostgameVideo(g,{calibrationPoints:prev.calibrationPoints.filter(p=>p.id!==btn.dataset.calibrationRemove)});
      save({touchGame:false}); rerender();
    };
  });
  const calibrationApply=$("calibrationApplyBtn");
  if(calibrationApply)calibrationApply.onclick=()=>{
    const prev=postgameMeta(g);
    const summary=HandballPostgameSync.calibrationSummary(prev.calibrationPoints);
    if(!summary.totalPoints){mostrarMensagem("Adiciona primeiro um ponto conhecido.");return;}
    const offsets={...prev.videoOffsets};
    [1,2].forEach(part=>{
      if(summary.byPart[part].offset!=null)offsets[part]=Math.max(0,summary.byPart[part].offset);
    });
    const offsetsCheck=HandballPostgameSync.validateVideoOffsets(offsets[1],offsets[2]);
    if(!offsetsCheck.ok){mostrarMensagem("Calibração não aplicada: "+offsetsCheck.error);return;}
    writePostgameVideo(g,{videoOffsets:{1:offsetsCheck.offset1,2:offsetsCheck.offset2},videoOffsetDefined:{1:true,2:true}});
    save({touchGame:false}); rerender();
  };

  const localFile=$("videoLocalFile");
  if(localFile)localFile.onchange=async()=>{
    const f=localFile.files&&localFile.files[0]; if(!f)return;
    if(postgameOperationRunning(g)){
      mostrarMensagem("Há uma operação pós-jogo a correr com o MP4 actual. Cancela ou espera antes de trocar/remover o ficheiro.");
      localFile.value=""; return;
    }
    if(!/\.mp4$/i.test(f.name)&&(f.type&&f.type!=="video/mp4")){
      mostrarMensagem("Selecciona um ficheiro MP4."); return; }
    const previousRef=postgameMeta(g).localMp4;
    if(previousRef&&(previousRef.name!==f.name||
        (previousRef.size&&Math.abs(f.size-previousRef.size)/previousRef.size>0.01))){
      const ok=await confirmarNaApp("Este MP4 não bate com a referência guardada ("+
        (previousRef.name||"referência")+" vs "+f.name+
        "). Substituir a referência deste jogo? Cortes/offsets passam a apontar para este ficheiro.");
      if(!ok){localFile.value="";return;}
    }
    const generation=(localVideoGenerations.get(g.id)||0)+1;
    localVideoGenerations.set(g.id,generation);
    const old=localVideoFiles.get(g.id); if(old)URL.revokeObjectURL(old.url);
    const objectUrl=URL.createObjectURL(f);
    localVideoFiles.set(g.id,{url:objectUrl,name:f.name,file:f,generation});
    const reference={name:f.name,size:f.size,lastModified:f.lastModified||null,
      durationSeconds:null,selectedAt:new Date().toISOString(),deviceRole:"postgame"};
    writePostgameVideo(g,{localMp4:reference});
    save({touchGame:false});
    const probe=document.createElement("video");
    probe.preload="metadata"; probe.src=objectUrl;
    probe.onloadedmetadata=()=>{
      if(localVideoGenerations.get(g.id)!==generation)return;
      const duration=Number.isFinite(probe.duration)?Math.round(probe.duration):null;
      if(duration!=null){
        writePostgameVideo(g,{localMp4:{...reference,durationSeconds:duration}});
        save({touchGame:false});
      }
      if(document.getElementById("videoLocalStatus"))rerender();
    };
    probe.onerror=()=>{
      if(localVideoGenerations.get(g.id)!==generation)return;
      if(document.getElementById("videoLocalStatus"))rerender();
    };
    rerender();
  };
  const localRm=$("videoLocalRemoveBtn");
  if(localRm)localRm.onclick=()=>{
    if(postgameOperationRunning(g)){
      mostrarMensagem("Há uma operação pós-jogo a correr com o MP4 actual. Cancela ou espera antes de remover o ficheiro.");
      return;
    }
    localVideoGenerations.set(g.id,(localVideoGenerations.get(g.id)||0)+1);
    const old=localVideoFiles.get(g.id); if(old)URL.revokeObjectURL(old.url);
    localVideoFiles.delete(g.id);
    writePostgameVideo(g,{localMp4:null});
    save({touchGame:false}); rerender(); };
}
// Sessao do segundo registador: ficheiro com o mesmo jogo (mesmo id/codigo).
export function sessionCode(g){
  const base=String(g.id||"")+"|"+(g.date||"")+"|"+(g.teamName||"")+"|"+(g.oppName||"");
  let h=0; for(let i=0;i<base.length;i++)h=((h<<5)-h+base.charCodeAt(i))|0;
  return "HM-"+String(g.id||"").slice(-6).toUpperCase()+"-"+Math.abs(h).toString(36).toUpperCase().slice(0,4);
}
export function sessionContent(g){
  return JSON.stringify({schema:"handball_muse_session",version:1,code:sessionCode(g),
    exportedAt:new Date().toISOString(),exportedByDevice:ctx.store.deviceId||null,
    instrucoes:"Importar em Importar JSON/sessao. Registar no mesmo jogo. No fim exportar sessao e devolver o ficheiro para fusao sem duplicar.",
    game:g},null,2);
}
export function sessionFileName(g){
  return "handball_muse_sessao_"+sessionCode(g).toLowerCase()+"_"+(g.date||"jogo")+".json";
}
export function mergeSessionGame(incoming){
  const g=incoming&&incoming.schema==="handball_muse_session"?incoming.game:incoming;
  if(!g||!Array.isArray(g.events)) throw new Error("formato");
  normalizeGameKeys(g); g.videoUrl=sanitizeVideoUrl(g.videoUrl);
  const result=ctx.mutateStore(ctx.domainActions.STORE_IMPORTED,store=>{
  const existing=g.id&&store.games.find(x=>x.id===g.id);
  if(!existing){
    if(!g.id)g.id=Date.now().toString(36)+Math.random().toString(36).slice(2,7);
    g.updatedAt=new Date().toISOString(); delete store.deletedGames[g.id];
    store.games.push(g); store.current=g.id; 
    if(store.fap&&store.fap.escaloes)HandballPriority.migrateInvertedGames(store);
    return {added:(g.events||[]).length,total:(g.events||[]).length,created:true,code:sessionCode(g)};
  }
  const deletedIds=new Set([...(existing.deletedEventIds||[]),...(g.deletedEventIds||[])]);
  const key=e=>e.id||[e.t,e.parte,e.equipa,e.numero,e.resultado,e.tipo,e.zona,e.situacao].join("|");
  const keys=new Set(existing.events.filter(e=>!deletedIds.has(e.id)).map(key));
  let added=0;
  (g.events||[]).forEach(e=>{
    if(deletedIds.has(e.id))return;
    const k=key(e);
    if(!keys.has(k)){existing.events.push(e);keys.add(k);added++;}
    else if(e.cipa){ const cur=existing.events.find(x=>key(x)===k&&!x.cipa); if(cur)Object.assign(cur,e); }
  });
  existing.events=existing.events.filter(e=>!deletedIds.has(e.id))
    .sort((a,b)=>(a.parte||1)-(b.parte||1)||(a.t||0)-(b.t||0));
  existing.deletedEventIds=[...deletedIds];
  ["MinhaEquipa","Adversário"].forEach(team=>{
    const have=new Set((existing.rosters[team]||[]).map(p=>p[0]+"|"+p[1]));
    (g.rosters&&g.rosters[team]||[]).forEach(p=>{if(!have.has(p[0]+"|"+p[1]))existing.rosters[team].push(p);});
  });
  existing.videoUrl=sanitizeVideoUrl(existing.videoUrl);
  if(!existing.videoUrl&&g.videoUrl){existing.videoUrl=sanitizeVideoUrl(g.videoUrl);existing.videoOffsetSeconds=g.videoOffsetSeconds||0;existing.videoOffsets=g.videoOffsets||{1:existing.videoOffsetSeconds,2:existing.videoOffsetSeconds};}
  if(g.finished)existing.finished=true;
  existing.updatedAt=new Date().toISOString(); delete store.deletedGames[existing.id];
  store.current=existing.id; 
  if(store.fap&&store.fap.escaloes)HandballPriority.migrateInvertedGames(store);
  return {added,total:existing.events.length,created:false,code:sessionCode(existing)};
  },{snapshotKeys:["games","current","deletedGames","fap"]});
  ctx.game=ctx.store.games.find(x=>x.id===ctx.store.current)||ctx.game;
  return result;
}
export const api = registerModule("07i-video-revisao-bind.mjs", { generateAutomaticClipsForGame, reviewClipsForGame, correctAutomaticClip, applyMarginPatternsForGame, bindVideoSection, sessionCode, sessionContent, sessionFileName, mergeSessionGame }, "video");
