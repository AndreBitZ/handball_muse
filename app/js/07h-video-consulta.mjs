// handball_muse dominio video: 07h-video-consulta.mjs (etapa 4, extraido de 07-export-drive-config.mjs sem mudar comportamento).
// Dependencias explicitas: contexto importado (ctx) + imports do nucleo; sem globais partilhados.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.117.0";
import { escHtml, resultLabel, isYouthEscalao, sanitizeVideoUrl, semAcentos, xgOf , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.117.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.117.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.117.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.117.0";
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
import { deviceRole } from "./07b-drive-config.mjs?v=v8.117.0";
import { automaticClipRows, clipCategoryLabel, clipConfidenceText, clipHealthBadge, clipHealthFor, clipPersonText, clipReviewShared, clipStatusBadge, hasLocalVideo, postgameMeta, seekLocalVideo } from "./07c-video-base-cortes.mjs?v=v8.117.0";
import { openClipEditor, reviewClipsAction, sessionCode, writePostgameVideo } from "./07i-video-revisao-bind.mjs?v=v8.117.0";
import { HostedVideoAdapter } from "./00e-adaptadores.mjs?v=v8.117.0";
import { HandballPlaybookTendencies } from "./34-playbook-tendencias.mjs?v=v8.117.0";
// __HM_BODY__
// Etapa 7: consulta no iPad por timestamps YouTube, sequencia de cortes,
// filtros premium e Minha seleccao/listas guardadas. As seleccoes vivem
// nos metadados posjogo e sincronizam iPad <-> Mac; o MP4 nunca entra
// nesta consulta e nao e preciso no iPad.
export let clipConsultFilters = { gameId:null, status:"ativos", category:"", team:"",
  athlete:"", zone:"", situation:"", system:"", play:"", seven:"", search:"",
  onlySelection:false };
export let clipConsultVisibleIds = [];
export let clipConsultSequence = null; // {gameId,queue,index,label,playing,lastAdvanceId,seekIssuedAt,seekArmed}
export const CLIP_CONSULT_PAGE = 60;
export let clipConsultRenderState = {gameId:null,signature:"",limit:CLIP_CONSULT_PAGE};
export let clipConsultSearchTimer = null;
export let clipConsultMessageBound = false;
export function myClipSelection(meta){
  return (meta.selections||[]).find(s=>s.id===HandballPostgameSync.MY_CLIP_SELECTION_ID) ||
    {id:HandballPostgameSync.MY_CLIP_SELECTION_ID,name:"Minha selecção",clipIds:[],filters:{}};
}
export function consultationFiltersFor(g){
  if(clipConsultFilters.gameId!==g.id)
    clipConsultFilters={gameId:g.id,status:"ativos",category:"",team:"",
      athlete:"",zone:"",situation:"",system:"",play:"",seven:"",search:"",
      onlySelection:false};
  return clipConsultFilters;
}
export function consultationClipsForGame(g,filters){
  const meta=postgameMeta(g);
  return HandballClipConsultation.filterConsultationClips(
    meta.clips||{},filters||consultationFiltersFor(g),myClipSelection(meta).clipIds);
}
export function consultationOption(value,label,current){
  return `<option value="${escHtml(value)}"${String(value)===String(current||"")?" selected":""}>${escHtml(label)}</option>`;
}
export function consultationSectionHtml(g,meta,canEdit){
  const filters=consultationFiltersFor(g);
  const clips=Object.values(meta.clips||{});
  const options=HandballClipConsultation.consultationFilterOptions(
    clips,HandballPostgameSync.AUTOMATIC_CLIP_CATEGORIES);
  const mine=myClipSelection(meta);
  const mineResolved=HandballClipConsultation.selectionConsultationClips(clips,mine);
  const saved=(meta.selections||[]).filter(s=>s.id!==HandballPostgameSync.MY_CLIP_SELECTION_ID);
  const summary=HandballClipConsultation.consultationSummary(
    consultationClipsForGame(g,filters));
  const select=(id,label,allLabel,items,current)=>`<label class="clipConsultFilter"><span>${label}</span>
    <select id="${id}">${consultationOption("",allLabel,current)}${items.map(item=>
      consultationOption(item.key,item.label+" ("+item.count+")",current)).join("")}</select></label>`;
  const tendencyPlaylists=HandballPlaybookTendencies.tendencyPlaylists(
    [g],g.oppName,{clipsByGame:{[g.id]:{clips,videoUrl:meta.videoUrl||""}}})
    .slice(0,12);
  const tendencyRows=tendencyPlaylists.map((pl,i)=>`<div class="clipSavedSelection">
    <span><b>${escHtml(pl.label)}</b>
    <small>${pl.total} lance(s) único(s) · ${pl.confirmados} confirmado(s), ${pl.propostos} por rever · ${fmtClock(pl.duracaoSegundos)} · adversária ${escHtml(g.oppName)}</small></span>
    <span class="clipSavedActions">
    <button class="hm-btn" type="button" data-tendency-play="${i}" ${meta.videoId?"":"disabled"}>▶ Playlist</button>
    <button class="hm-btn" type="button" data-tendency-load="${i}">Minha selecção</button>
    <button class="hm-btn" type="button" data-tendency-save="${i}">Guardar lista</button></span></div>`).join("");
  const savedRows=saved.map(selection=>{
    const resolved=HandballClipConsultation.selectionConsultationClips(clips,selection);
    const dur=HandballClipConsultation.consultationSummary(resolved.clips).durationSeconds;
    return `<div class="clipSavedSelection"><span><b>${escHtml(selection.name)}</b>
      <small>${resolved.clips.length} lance(s) único(s) · ${fmtClock(dur)}${resolved.duplicateIds.length?" · "+resolved.duplicateIds.length+" duplicado(s) fora da sequência":""}${resolved.missingIds.length?" · "+resolved.missingIds.length+" apagado(s) fora":""}${resolved.rejectedIds.length?" · "+resolved.rejectedIds.length+" rejeitado(s) fora":""} · sincroniza como metadados</small></span>
      <span class="clipSavedActions">
      <button class="hm-btn" type="button" data-consult-saved-play="${escHtml(selection.id)}" ${resolved.clips.length&&meta.videoId?"":"disabled"}>▶ Sequência</button>
      <button class="hm-btn" type="button" data-consult-saved-load="${escHtml(selection.id)}">Carregar na Minha selecção</button>
      <button class="hm-btn" type="button" data-consult-saved-delete="${escHtml(selection.id)}">Apagar</button></span></div>`;
  }).join("");
  return `<div class="hm-card videoCard clipConsultCard"><div class="clipConsultHead">
  <div><h4>Ver cortes — Consulta iPad, timestamps e sequências</h4>
  <p class="hint">${canEdit?
    "A mesma consulta do iPad, para conferir listas e selecções sincronizadas. O MP4 continua só para exportação/análise neste Mac."
    :"Abre cada corte no timestamp YouTube ou reproduz a lista filtrada em sequência, sem MP4 neste aparelho. Junta cortes à Minha selecção e guarda listas; sincronizam para o Mac como metadados."}
  ${meta.videoId?"":"Liga primeiro o YouTube não listado no Mac e sincroniza; os filtros e selecções ficam guardados na mesma."}</p></div>
  <span class="clipConsultBadge">${canEdit?"Mac · sincronizado":"iPad · YouTube"}</span></div>
  <div class="clipConsultKpis">
    <span><b id="clipConsultFilteredCount">${summary.uniqueTotal}/${options.uniqueTotal}</b><small>lances únicos filtrados</small></span>
    <span><b id="clipConsultDuration">${fmtClock(summary.durationSeconds)}</b><small>duração da sequência</small></span>
    <span><b id="clipConsultXg">${summary.xg?summary.xg.toFixed(2).replace(".",",")+" (n="+summary.xgShots+")":"—"}</b><small>xG total filtrado</small></span>
    <span><b id="clipConsultMyCount">${mineResolved.clips.length}</b><small>lances na Minha selecção</small></span>
  </div>
  <div class="clipConsultPlayerWrap">
    <iframe id="clipConsultPlayer" title="Cortes YouTube do jogo" loading="lazy"
      referrerpolicy="strict-origin-when-cross-origin"
      allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen hidden></iframe>
    <div id="clipConsultPlayerEmpty" class="clipConsultPlayerEmpty">
      <b>Sequência YouTube</b><span>Escolhe uma lista e toca Reproduzir. Cada corte abre no início da janela e avança sozinho no fim.</span>
    </div>
  </div>
  <p class="hint" id="clipConsultStatus" role="status" aria-live="polite">Sequência parada.</p>
  <div class="clipConsultControls">
    <button type="button" id="clipConsultPlayFiltered" class="hm-btn hm-btn-primary" ${meta.videoId?"":"disabled"}>▶ Reproduzir filtrados</button>
    <button type="button" id="clipConsultPlayMine" class="hm-btn hm-btn-primary" ${meta.videoId&&mineResolved.clips.length?"":"disabled"}>▶ Minha selecção</button>
    <button class="hm-btn" type="button" id="clipConsultPrev">Anterior</button>
    <button class="hm-btn" type="button" id="clipConsultNext">Seguinte</button>
    <button class="hm-btn" type="button" id="clipConsultStop">Parar</button>
  </div>
  <div class="clipConsultFilters" aria-label="Filtros de consulta dos cortes">
    ${select("clipConsultCategory","Lista","Todas as listas",options.categories,filters.category)}
    ${select("clipConsultAthlete","Atleta","Todas as atletas",options.athletes,filters.athlete)}
    ${select("clipConsultZone","Zona","Todas as zonas",options.zones,filters.zone)}
    ${select("clipConsultSituation","Situação","Todas as situações",options.situations,filters.situation)}
    ${select("clipConsultSystem","Sistema","Todos os sistemas",options.systems,filters.system)}
    ${select("clipConsultPlay","Jogada Playbook","Todas as jogadas",options.plays||[],filters.play)}
    ${select("clipConsultSeven","Sete","Todos os setes",options.sevens,filters.seven)}
    <label class="clipConsultFilter"><span>Equipa</span><select id="clipConsultTeam">
      ${consultationOption("","As duas equipas",filters.team)}
      ${consultationOption("MinhaEquipa",g.teamName,filters.team)}
      ${consultationOption("Adversário",g.oppName,filters.team)}</select></label>
    <label class="clipConsultFilter"><span>Estado</span><select id="clipConsultStatusFilter">
      ${consultationOption("ativos","Activos",filters.status)}
      ${consultationOption("confirmado","Confirmados",filters.status)}
      ${consultationOption("proposto","Por rever",filters.status)}
      ${consultationOption("rejeitado","Rejeitados",filters.status)}
      ${consultationOption("todos","Todos",filters.status)}</select></label>
    <label class="clipConsultFilter clipConsultSearch"><span>Pesquisa</span>
      <input id="clipConsultSearch" type="search" placeholder="atleta, lance, zona…" value="${escHtml(filters.search||"")}"></label>
    <label class="clipConsultOnly"><input id="clipConsultOnlySelection" type="checkbox" ${filters.onlySelection?"checked":""}> Só Minha selecção</label>
    <button class="hm-btn" type="button" id="clipConsultClearFilters">Limpar filtros</button>
  </div>
  <div class="clipSelectionSave"><h5>Playlists por jogada e tendência da adversária</h5>
    <p class="hint">Geradas dos cortes deste jogo: jogada Playbook, sistema, zona, atleta e momento. Lances únicos, rejeitados fora; guardar cria lista sincronizável nos metadados posjogo.</p>
    ${tendencyRows||'<p class="hint">Sem cortes activos da adversária para playlists. Gera cortes automáticos primeiro.</p>'}</div>
  <div id="clipConsultList" class="clipConsultList"></div>
  <div class="clipSelectionSave">
    <h5>Listas guardadas</h5>
    <p class="hint">Guarda a Minha selecção ou os cortes filtrados com um nome. A lista guarda IDs, ordem e filtros nos metadados <b>posjogo</b>; aparece no outro aparelho depois de sincronizar. O vídeo continua no YouTube e o MP4 no Mac.</p>
    <div class="row"><input id="clipSelectionName" type="text" maxlength="80"
      placeholder="Nome da lista, ex.: Ataques 6-0" style="flex:2;font-size:16px;padding:12px">
    <button class="hm-btn" type="button" id="clipSelectionSaveMine" style="flex:1;padding:12px">Guardar Minha selecção</button>
    <button class="hm-btn" type="button" id="clipSelectionSaveFiltered" style="flex:1;padding:12px">Guardar filtrados</button></div>
    <div id="clipSavedSelections">${savedRows||'<p class="hint">Ainda sem listas guardadas neste jogo.</p>'}</div>
  </div></div>`;
}
export function consultationCardRows(g,clips,myIds,groupsByRepId){
  const meta=postgameMeta(g);
  const health=clipHealthFor(g,meta).byId;
  const selected=new Set(myIds||[]);
  const currentId=clipConsultSequence&&clipConsultSequence.gameId===g.id&&
    clipConsultSequence.queue[clipConsultSequence.index]
    ?clipConsultSequence.queue[clipConsultSequence.index].id:null;
  return clips.map((clip,index)=>{
    const windowLabel=fmtClock(clip.startSeconds)+"–"+fmtClock(clip.endSeconds);
    const youtube=meta.videoUrl?HandballPostgameSync.hostedVideoTimestampUrl(meta.videoUrl,clip.startSeconds):"";
    const xg=clip.xg==null?"":("xG total "+Number(clip.xg).toFixed(2).replace(".",",")+" (n="+clip.xgShots+")");
    const seven=clip.sevenCoverage==="exacto"?("sete exacto "+clip.seven.length+"+"+clip.sevenDefesa.length):
      clip.sevenCoverage==="parcial"?("sete parcial "+clip.seven.length+"/"+(clip.sevenExpected?.ataque??"?")+"+"+clip.sevenDefesa.length+"/"+(clip.sevenExpected?.defesa??"?")):"sete sem cobertura";
    const people=HandballClipConsultation.consultationClipPeople(clip);
    const athletePerson=people.find(person=>person.role==="atleta");
    const counterpartPerson=people.find(person=>person.role==="contraparte");
    const context=[clip.teamName+(clip.defendingTeamName?" vs "+clip.defendingTeamName:""),
      (athletePerson?athletePerson.label:clipPersonText(clip.athlete))+
        (counterpartPerson?" · contra "+counterpartPerson.label:""),
      clip.outcome,clip.type].filter(Boolean).join(" · ");
    const chips=[...(clip.categories||[]).map(clipCategoryLabel),clip.zone,clip.situation,
      clip.system,clip.playLabel,seven,xg].filter(Boolean);
    const group=groupsByRepId&&groupsByRepId.get(clip.id);
    const groupIds=group?[clip.id,...group.duplicateIds]:[clip.id];
    const inMine=groupIds.some(id=>selected.has(id));
    return `<article class="clipConsultItem ${clip.id===currentId?" current":""}" data-consult-card="${escHtml(clip.id)}">
      <div class="clipConsultItemHead"><span class="clipConsultOrder">${index+1}</span>
      <span><b>${escHtml(clip.label)}</b> ${clipStatusBadge(clip)}${clipHealthBadge(health[clip.id])}${group&&group.duplicateIds.length?` <span class="clipStatusBadge">${group.duplicateIds.length+1} representações · 1 lance</span>`:""}
      <small>${escHtml(context)}</small></span></div>
      <div class="automaticClipTags">${chips.map(chip=>`<i>${escHtml(chip)}</i>`).join("")}</div>
      <small class="clipConsultWindow">YouTube ${windowLabel} · ${Math.max(0,clip.endSeconds-clip.startSeconds)}s · ${escHtml(clipConfidenceText(clip))}</small>
      <div class="clipConsultItemActions">
        <button class="hm-btn" type="button" data-consult-play="${escHtml(clip.id)}" ${meta.videoId&&clip.status!=="rejeitado"?"":"disabled"}>${clip.status==="rejeitado"?"Rejeitado":"▶ Ver corte"}</button>
        ${youtube?`<a href="${escHtml(youtube)}" target="_blank" rel="noopener noreferrer">Abrir no YouTube ${fmtClock(clip.startSeconds)}</a>`:""}
        <button class="hm-btn" type="button" data-consult-toggle="${escHtml(clip.id)}" aria-pressed="${inMine}">${inMine?"★ Na Minha selecção":"☆ Minha selecção"}</button>
      </div></article>`;
  }).join("");
}
export function renderConsultationList(g){
  const el=$("clipConsultList"); if(!el)return;
  const meta=postgameMeta(g);
  const filters=consultationFiltersFor(g);
  const clips=consultationClipsForGame(g,filters);
  clipConsultVisibleIds=clips.map(c=>c.id);
  const signature=JSON.stringify(filters)+"|"+clips.length+"|"+
    (clips[0]?clips[0].id:"")+"|"+(clips[clips.length-1]?clips[clips.length-1].id:"");
  if(clipConsultRenderState.gameId!==g.id||
     clipConsultRenderState.signature!==signature)
    clipConsultRenderState={gameId:g.id,signature,limit:CLIP_CONSULT_PAGE};
  const uniqueGroups=HandballClipConsultation.uniqueConsultationClips(clips);
  const shownGroups=uniqueGroups.slice(0,clipConsultRenderState.limit);
  const shownClips=shownGroups.map(group=>group.clip);
  const groupsByRepId=new Map(shownGroups.map(group=>[group.clip.id,group]));
  const summary=HandballClipConsultation.consultationSummary(clips);
  const mine=HandballClipConsultation.selectionConsultationClips(
    meta.clips||{},myClipSelection(meta));
  const setText=(id,value)=>{const n=$(id);if(n)n.textContent=value;};
  const allSummary=HandballClipConsultation.consultationSummary(
    Object.values(meta.clips||{}));
  setText("clipConsultFilteredCount",summary.uniqueTotal+"/"+allSummary.uniqueTotal);
  setText("clipConsultDuration",fmtClock(summary.durationSeconds));
  setText("clipConsultXg",summary.xg?summary.xg.toFixed(2).replace(".",",")+" (n="+summary.xgShots+")":"—");
  setText("clipConsultMyCount",String(mine.clips.length));
  const playMine=$("clipConsultPlayMine");
  if(playMine)playMine.disabled=!meta.videoId||!mine.clips.length;
  el.innerHTML=`<p class="hint">${summary.uniqueTotal} lance(s) único(s) em ${clips.length} corte(s) · ${summary.confirmed} confirmado(s), ${summary.proposed} por rever${summary.rejected?", "+summary.rejected+" rejeitado(s)":""}${summary.duplicateTotal?" · "+summary.duplicateTotal+" representação(ões) do mesmo lance fora do xG/duração/sequência":""} · sequência ${fmtClock(summary.durationSeconds)} · a mostrar ${shownClips.length} cartão(ões)${meta.videoId?"":" · YouTube por ligar no Mac"}.</p>`+
    (clips.length?`<div class="clipConsultGrid">${consultationCardRows(g,shownClips,myClipSelection(meta).clipIds,groupsByRepId)}</div>`+
      (shownGroups.length<uniqueGroups.length?`<p class="row"><button class="hm-btn" type="button" id="clipConsultMore" style="flex:1;padding:12px">Mostrar mais cartões (${uniqueGroups.length-shownGroups.length} lance(s) restante(s))</button></p>`:"")
      :'<p class="hint">Nenhum corte com estes filtros. Limpa um filtro ou junta cortes à Minha selecção.</p>');
  const more=$("clipConsultMore");
  if(more)more.onclick=()=>{
    clipConsultRenderState.limit+=CLIP_CONSULT_PAGE;
    renderConsultationList(g);};
  el.querySelectorAll("[data-consult-toggle]").forEach(btn=>btn.onclick=()=>{
    const result=toggleMySelectionForGame(g,btn.dataset.consultToggle);
    if(!result){mostrarMensagem("Escolhe primeiro o papel deste aparelho em Definições.");return;}
    save({touchGame:false}); renderConsultationList(g);
    mostrarMensagem(result.inSelection?"Corte junto à Minha selecção.":"Corte retirado da Minha selecção.");
  });
  el.querySelectorAll("[data-consult-play]").forEach(btn=>btn.onclick=()=>{
    const visible=consultationClipsForGame(g);
    playConsultationSequence(g,visible,"Lista filtrada",0,btn.dataset.consultPlay);
  });
}
export function writeClipSelections(g,selections,deletedSelections){
  return writePostgameVideo(g,{selections,
    deletedSelections:deletedSelections||postgameMeta(g).deletedSelections||{}});
}
export function upsertClipSelection(g,selection){
  const meta=postgameMeta(g);
  const now=new Date().toISOString();
  const prev=(meta.selections||[]).find(s=>s.id===selection.id)||
    {clipIds:[],members:{}};
  const nextIds=[...new Set((selection.clipIds||[]).map(String).filter(Boolean))];
  const members={...(prev.members||{}),...(selection.members||{})};
  nextIds.forEach((id,index)=>{
    const old=members[id];
    members[id]={...(old||{}),addedAt:old&&!old.removedAt?old.addedAt||now:now,
      removedAt:null,updatedAt:old&&!old.removedAt&&old.order===index?old.updatedAt||now:now,
      order:index};
  });
  (prev.clipIds||[]).forEach(id=>{
    if(!nextIds.includes(String(id)))
      members[id]={...(members[id]||{}),removedAt:now,updatedAt:now};
  });
  const next={...selection,clipIds:nextIds,members,updatedAt:now,updatedByRole:deviceRole(),
    createdAt:selection.createdAt||prev.createdAt||now};
  const selections=[...(meta.selections||[]).filter(s=>s.id!==next.id),next];
  const deleted={...(meta.deletedSelections||{})};
  delete deleted[next.id];
  writeClipSelections(g,selections,deleted);
  return HandballPostgameSync.normalizeClipSelection(next);
}
export function toggleMySelectionForGame(g,clipId){
  if(!deviceRole())return null;
  const meta=postgameMeta(g);
  const mine=myClipSelection(meta);
  const group=HandballClipConsultation.uniqueConsultationClips(
    Object.values(meta.clips||{})).find(gr=>gr.clip.id===String(clipId)||
      gr.duplicateIds.includes(String(clipId)));
  const groupIds=group?[group.clip.id,...group.duplicateIds]:[String(clipId)];
  const wasIn=groupIds.some(id=>mine.clipIds.includes(id));
  const clipIds=wasIn?mine.clipIds.filter(id=>!groupIds.includes(id))
    :[...mine.clipIds,group?group.clip.id:String(clipId)];
  const selection=upsertClipSelection(g,{...mine,clipIds});
  return {selection,inSelection:!wasIn};
}
export function saveNamedSelectionForGame(g,name,clipIds,filters){
  if(!deviceRole())return null;
  const cleanName=String(name||"").trim().slice(0,80);
  const ids=[...new Set((clipIds||[]).map(String).filter(Boolean))];
  if(!cleanName||!ids.length)return null;
  const id="lista-"+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  return upsertClipSelection(g,{id,name:cleanName,clipIds:ids,filters:filters||{}});
}
export function deleteNamedSelectionForGame(g,selectionId){
  if(!deviceRole()||selectionId===HandballPostgameSync.MY_CLIP_SELECTION_ID)return false;
  const meta=postgameMeta(g);
  if(!(meta.selections||[]).some(s=>s.id===selectionId))return false;
  writeClipSelections(g,(meta.selections||[]).filter(s=>s.id!==selectionId),
    {...(meta.deletedSelections||{}),[selectionId]:new Date().toISOString()});
  return true;
}
export function loadSavedSelectionIntoMine(g,selectionId){
  const meta=postgameMeta(g);
  const saved=(meta.selections||[]).find(s=>s.id===selectionId);
  if(!saved)return null;
  return upsertClipSelection(g,{...myClipSelection(meta),clipIds:[...saved.clipIds],
    filters:{...(saved.filters||{})}});
}
export function hostedVideoPlayerCommand(func,args){
  const player=$("clipConsultPlayer");
  if(!player||!player.contentWindow)return false;
  player.contentWindow.postMessage(HostedVideoAdapter.playerCommand(func,args),HostedVideoAdapter.playerOrigin);
  return true;
}
export function consultationStatusText(){
  if(!clipConsultSequence)return "Sequência parada.";
  const clip=clipConsultSequence.queue[clipConsultSequence.index];
  if(!clip)return "Sequência terminada.";
  return (clipConsultSequence.playing?"A reproduzir":"Sequência em pausa")+" · "+
    clipConsultSequence.label+" · corte "+(clipConsultSequence.index+1)+"/"+
    clipConsultSequence.queue.length+" · "+clip.label+" · YouTube "+
    fmtClock(clip.startSeconds)+"–"+fmtClock(clip.endSeconds);
}
export function updateConsultationStatus(){
  const el=$("clipConsultStatus");
  if(el)el.textContent=consultationStatusText();
  document.querySelectorAll("[data-consult-card]").forEach(card=>{
    const current=clipConsultSequence&&
      clipConsultSequence.queue[clipConsultSequence.index]&&
      card.dataset.consultCard===clipConsultSequence.queue[clipConsultSequence.index].id;
    card.classList.toggle("current",!!current);
  });
}
export function showConsultationClip(g,index,autoplay){
  const meta=postgameMeta(g);
  if(!clipConsultSequence||!meta.videoId)return false;
  clipConsultSequence.index=Math.max(0,Math.min(
    clipConsultSequence.queue.length-1,index));
  const clip=clipConsultSequence.queue[clipConsultSequence.index];
  const player=$("clipConsultPlayer"),empty=$("clipConsultPlayerEmpty");
  if(!clip||!player)return false;
  clipConsultSequence.playing=!!autoplay;
  clipConsultSequence.lastAdvanceId=null;
  clipConsultSequence.seekIssuedAt=Date.now();
  clipConsultSequence.seekArmed=false;
  if(player.hidden||!player.src){
    player.src=HandballClipConsultation.hostedVideoEmbedUrl(
      meta.videoId,clip.startSeconds,{autoplay:!!autoplay,
        origin:window.location.origin});
    player.hidden=false;
    if(empty)empty.hidden=true;
    player.onload=()=>{
      if(player.contentWindow)player.contentWindow.postMessage(HostedVideoAdapter.playerListening("clipConsultPlayer"),HostedVideoAdapter.playerOrigin);
      if(clipConsultSequence&&clipConsultSequence.playing){
        hostedVideoPlayerCommand("seekTo",[clip.startSeconds,true]);
        hostedVideoPlayerCommand("playVideo",[]);
      }
    };
  }else{
    hostedVideoPlayerCommand("seekTo",[clip.startSeconds,true]);
    hostedVideoPlayerCommand(autoplay?"playVideo":"pauseVideo",[]);
  }
  updateConsultationStatus();
  player.scrollIntoView({behavior:"smooth",block:"center"});
  return true;
}
export function playConsultationSequence(g,clips,label,startIndex,startClipId){
  const meta=postgameMeta(g);
  if(startClipId){
    const wanted=(clips||[]).find(c=>String(c.id)===String(startClipId));
    if(wanted&&wanted.status==="rejeitado"){
      mostrarMensagem("Corte rejeitado não entra na sequência.");return false;}
  }
  const built=HandballClipConsultation.consultationPlaybackQueue(
    clips||[],startClipId||null);
  const queue=built.queue;
  if(!meta.videoId){
    mostrarMensagem("Liga primeiro o YouTube não listado no Mac e sincroniza para o iPad.");return false;}
  if(!queue.length){
    mostrarMensagem("Sem cortes activos nesta lista para reproduzir.");return false;}
  clipConsultSequence={gameId:g.id,queue,
    index:startClipId?built.index:Math.max(0,Math.min(queue.length-1,startIndex||0)),
    label:label||"Sequência",playing:true,lastAdvanceId:null,
    seekIssuedAt:Date.now(),seekArmed:false};
  return showConsultationClip(g,clipConsultSequence.index,true);
}
export function stepConsultationSequence(g,delta){
  if(!clipConsultSequence||clipConsultSequence.gameId!==g.id){
    mostrarMensagem("Reproduz primeiro uma lista de cortes.");return false;}
  return showConsultationClip(g,clipConsultSequence.index+delta,true);
}
export function stopConsultationSequence(){
  if(clipConsultSequence)clipConsultSequence.playing=false;
  hostedVideoPlayerCommand("pauseVideo",[]);
  updateConsultationStatus();
}
export function bindConsultationMessage(g){
  if(clipConsultMessageBound)return;
  clipConsultMessageBound=true;
  window.addEventListener("message",event=>{
    if(!HostedVideoAdapter.isPlayerOrigin(event.origin))return;
    if(!clipConsultSequence||!clipConsultSequence.playing)return;
    let data=event.data;
    if(typeof data==="string"){try{data=JSON.parse(data);}catch(e){return;}}
    const info=data&&data.info;
    if(!info||!Number.isFinite(Number(info.currentTime)))return;
    const current=clipConsultSequence.queue[clipConsultSequence.index];
    if(!current||clipConsultSequence.lastAdvanceId===current.id)return;
    const advance=HandballClipConsultation.consultationSequenceMessageDecision(
      clipConsultSequence,Number(info.currentTime),Date.now());
    clipConsultSequence.seekArmed=advance.seekArmed;
    if(advance.action==="next"){
      clipConsultSequence.lastAdvanceId=current.id;
      const game=ctx.store.games.find(x=>x.id===clipConsultSequence.gameId)||g;
      showConsultationClip(game,advance.index,true);
    }else if(advance.action==="done"&&Number(info.currentTime)>=current.endSeconds-0.25){
      clipConsultSequence.lastAdvanceId=current.id;
      clipConsultSequence.playing=false;
      hostedVideoPlayerCommand("pauseVideo",[]);
      const el=$("clipConsultStatus");
      if(el)el.textContent="Sequência terminada · "+clipConsultSequence.queue.length+" corte(s).";
    }
  });
}
export function readConsultationFilters(g){
  const filters=consultationFiltersFor(g);
  const value=id=>{const el=$(id);return el?el.value:"";};
  filters.category=value("clipConsultCategory");
  filters.athlete=value("clipConsultAthlete");
  filters.zone=value("clipConsultZone");
  filters.situation=value("clipConsultSituation");
  filters.system=value("clipConsultSystem");
  filters.play=value("clipConsultPlay");
  filters.seven=value("clipConsultSeven");
  filters.team=value("clipConsultTeam");
  filters.status=value("clipConsultStatusFilter")||"ativos";
  filters.search=value("clipConsultSearch");
  const only=$("clipConsultOnlySelection");
  filters.onlySelection=!!(only&&only.checked);
  return filters;
}
export function bindConsultationSection(g,rerender){
  if(!$("clipConsultList"))return;
  bindConsultationMessage(g);
  renderConsultationList(g);
  ["clipConsultCategory","clipConsultAthlete","clipConsultZone",
   "clipConsultSituation","clipConsultSystem","clipConsultSeven",
   "clipConsultTeam","clipConsultStatusFilter","clipConsultOnlySelection"]
    .forEach(id=>{const el=$(id);if(el)el.onchange=()=>{
      readConsultationFilters(g);renderConsultationList(g);};});
  const search=$("clipConsultSearch");
  if(search)search.oninput=()=>{
    window.clearTimeout(clipConsultSearchTimer);
    clipConsultSearchTimer=window.setTimeout(()=>{
      readConsultationFilters(g);renderConsultationList(g);},140);};
  const clear=$("clipConsultClearFilters");
  if(clear)clear.onclick=()=>{
    clipConsultFilters={gameId:g.id,status:"ativos",category:"",team:"",
      athlete:"",zone:"",situation:"",system:"",play:"",seven:"",search:"",
      onlySelection:false};
    rerender();
  };
  const playFiltered=$("clipConsultPlayFiltered");
  if(playFiltered)playFiltered.onclick=()=>
    playConsultationSequence(g,consultationClipsForGame(g,readConsultationFilters(g)),
      "Lista filtrada",0);
  const playMine=$("clipConsultPlayMine");
  if(playMine)playMine.onclick=()=>{
    const meta=postgameMeta(g);
    const resolved=HandballClipConsultation.selectionConsultationClips(
      meta.clips||{},myClipSelection(meta));
    playConsultationSequence(g,resolved.clips,"Minha selecção",0);
  };
  const prev=$("clipConsultPrev"),next=$("clipConsultNext"),stop=$("clipConsultStop");
  if(prev)prev.onclick=()=>stepConsultationSequence(g,-1);
  if(next)next.onclick=()=>stepConsultationSequence(g,1);
  if(stop)stop.onclick=stopConsultationSequence;
  const saveSelection=(ids,filters)=>{
    const nameEl=$("clipSelectionName");
    const selection=saveNamedSelectionForGame(g,nameEl?nameEl.value:"",ids,filters);
    if(!selection){
      mostrarMensagem("Dá um nome à lista e junta pelo menos um corte activo.");return;}
    save({touchGame:false}); rerender();
    mostrarMensagem("Lista guardada: "+selection.name+" ("+selection.clipIds.length+
      " corte(s)). Sincroniza para aparecer no outro aparelho.");
  };
  const saveMine=$("clipSelectionSaveMine");
  if(saveMine)saveMine.onclick=()=>
    saveSelection(myClipSelection(postgameMeta(g)).clipIds,{});
  const saveFiltered=$("clipSelectionSaveFiltered");
  if(saveFiltered)saveFiltered.onclick=()=>{
    const filters=readConsultationFilters(g);
    saveSelection(HandballClipConsultation.uniqueConsultationClips(consultationClipsForGame(g,filters)).map(gr=>gr.clip.id),{...filters});
  };
  const tendencyPlaylistAt=index=>HandballPlaybookTendencies.tendencyPlaylists(
    [g],g.oppName,{clipsByGame:{[g.id]:{clips:Object.values(postgameMeta(g).clips||{}),
      videoUrl:postgameMeta(g).videoUrl||""}}}).slice(0,12)[Number(index)];
  document.querySelectorAll("[data-tendency-play]").forEach(btn=>btn.onclick=()=>{
    const pl=tendencyPlaylistAt(btn.dataset.tendencyPlay); if(!pl)return;
    const byId=new Map(Object.values(postgameMeta(g).clips||{}).map(c=>[String(c.id),c]));
    playConsultationSequence(g,pl.clips.map(c=>byId.get(c.clipId)).filter(Boolean),pl.label,0);
  });
  document.querySelectorAll("[data-tendency-load]").forEach(btn=>btn.onclick=()=>{
    if(!deviceRole()){mostrarMensagem("Escolhe primeiro o papel deste aparelho em Definições.");return;}
    const pl=tendencyPlaylistAt(btn.dataset.tendencyLoad); if(!pl)return;
    upsertClipSelection(g,{...myClipSelection(postgameMeta(g)),
      clipIds:pl.clips.map(c=>c.clipId),filters:{tendencia:pl.id}});
    save({touchGame:false}); rerender();
    mostrarMensagem("Playlist carregada na Minha selecção: "+pl.label+".");
  });
  document.querySelectorAll("[data-tendency-save]").forEach(btn=>btn.onclick=()=>{
    const pl=tendencyPlaylistAt(btn.dataset.tendencySave); if(!pl)return;
    const selection=saveNamedSelectionForGame(g,pl.label.slice(0,80),
      pl.clips.map(c=>c.clipId),{tendencia:pl.id});
    if(!selection){mostrarMensagem("Escolhe primeiro o papel deste aparelho em Definições.");return;}
    save({touchGame:false}); rerender();
    mostrarMensagem("Playlist guardada: "+selection.name+" ("+selection.clipIds.length+" corte(s)).");
  });
  document.querySelectorAll("[data-consult-saved-play]").forEach(btn=>btn.onclick=()=>{
    const meta=postgameMeta(g);
    const selection=(meta.selections||[]).find(s=>s.id===btn.dataset.consultSavedPlay);
    if(!selection)return;
    const resolved=HandballClipConsultation.selectionConsultationClips(
      meta.clips||{},selection);
    playConsultationSequence(g,resolved.clips,selection.name,0);
  });
  document.querySelectorAll("[data-consult-saved-load]").forEach(btn=>btn.onclick=()=>{
    const selection=loadSavedSelectionIntoMine(g,btn.dataset.consultSavedLoad);
    if(!selection)return;
    save({touchGame:false}); rerender();
    mostrarMensagem("Lista carregada na Minha selecção. Sincroniza para o outro aparelho ver.");
  });
  document.querySelectorAll("[data-consult-saved-delete]").forEach(btn=>btn.onclick=async()=>{
    if(!(await confirmarNaApp("Apagar esta lista guardada? Os cortes e o vídeo ficam intactos.")))return;
    if(deleteNamedSelectionForGame(g,btn.dataset.consultSavedDelete)){
      save({touchGame:false}); rerender();
      mostrarMensagem("Lista apagada. A sincronização propaga o apagamento sem ressuscitar cópia antiga.");
    }
  });
  if(clipConsultSequence&&clipConsultSequence.gameId===g.id&&
     clipConsultSequence.queue.length){
    const player=$("clipConsultPlayer"),empty=$("clipConsultPlayerEmpty");
    const clip=clipConsultSequence.queue[clipConsultSequence.index];
    const meta=postgameMeta(g);
    if(player&&clip&&meta.videoId){
      player.src=HandballClipConsultation.hostedVideoEmbedUrl(
        meta.videoId,clip.startSeconds,{autoplay:false,origin:window.location.origin});
      player.hidden=false;
      if(empty)empty.hidden=true;
      clipConsultSequence.playing=false;
      updateConsultationStatus();
    }
  }
}

export function sessionSectionHtml(g){
  return `<h3>Segundo registador</h3>
  <p class="hint">Sem servidor próprio não há tempo real seguro: cada aparelho tem a sua autorização Drive e sincronizar a base inteira durante o jogo arrisca conflitos. O caminho seguro é por ficheiro de sessão: 1) exporta a sessão deste jogo e envia o ficheiro ao segundo registador antes do apito; 2) ele importa em Mais/plantéis → Importar JSON/sessão e regista no mesmo jogo; 3) no fim exporta a sessão dele; 4) importas aqui e os eventos fundem por identidade, sem duplicar. Código da sessão: <b>${escHtml(sessionCode(g))}</b></p>
  <p class="row"><button class="hm-btn" id="sessionExportBtn" style="flex:1;padding:12px;font-weight:800">Exportar sessão (2.º registador)</button></p>`;
}
export function selectedClipIds(){
  return [...document.querySelectorAll("[data-clip-select]:checked")]
    .map(el=>el.dataset.clipSelect);
}
export function updateClipSelectedCount(){
  const el=$("clipSelectedCount");
  if(el)el.textContent=selectedClipIds().length+" seleccionado(s)";
}
export function renderClipList(g){
  const el=$("clipList"); if(!el)return;
  const meta=postgameMeta(g);
  const estado=$("clipEstado")?$("clipEstado").value:"ativos";
  const category=$("clipCategoria")?$("clipCategoria").value:"";
  const equipa=$("clipEquipa")?$("clipEquipa").value:"";
  const jogadora=$("clipJogadora")?$("clipJogadora").value:"";
  const health=clipHealthFor(g,meta).byId;
  const clips=Object.values(meta.clips||{})
    .filter(clip=>(estado==="todos"||(estado==="ativos"
        ?(clip.status!=="rejeitado"&&HandballClipConsultation.isSupportedConsultationClip(clip)):(estado==="obsoleto"||estado==="orfao")
        ?health[clip.id]&&health[clip.id].state===estado
        :clip.status===estado))&&
      (!category||(clip.categories||[]).includes(category))&&
      (!equipa||clip.team===equipa||clip.defendingTeam===equipa)&&
      (!jogadora||clip.athlete&&clip.athlete.nome===jogadora||
        clip.counterpart&&clip.counterpart.nome===jogadora))
    .sort((a,b)=>a.startSeconds-b.startSeconds||a.id.localeCompare(b.id));
  const signature=[estado,category,equipa,jogadora,clips.length].join("|");
  if(clipReviewShared.renderState.gameId!==g.id||clipReviewShared.renderState.signature!==signature)
    clipReviewShared.renderState={gameId:g.id,signature,limit:60};
  const shownClips=clips.slice(0,clipReviewShared.renderState.limit);
  clipReviewShared.visibleIds=shownClips.map(c=>c.id);
  const proposedVisible=shownClips.filter(c=>c.status==="proposto").length;
  el.innerHTML=`<p class="hint">${clips.length} corte(s) no filtro, a mostrar ${shownClips.length} (${proposedVisible} por rever nesta página; acções em lote visíveis só tocam nesta página)${(meta.videoUrl||hasLocalVideo(g))?"":" — liga o YouTube no Mac ou selecciona o MP4 local para abrir cada timestamp"}.</p>`+
    automaticClipRows(g,shownClips)+
    (shownClips.length<clips.length?`<p class="row"><button class="hm-btn" type="button" id="clipReviewMore" style="flex:1;padding:12px">Mostrar mais cortes (${clips.length-shownClips.length} restante(s))</button></p>`:"");
  const moreBtn=$("clipReviewMore");
  if(moreBtn)moreBtn.onclick=()=>{clipReviewShared.renderState.limit+=60;renderClipList(g);};
  el.querySelectorAll("[data-local-clip]").forEach(b=>b.onclick=()=>seekLocalVideo(g,Number(b.dataset.localClip)));
  el.querySelectorAll("[data-clip-select]").forEach(box=>box.onchange=updateClipSelectedCount);
  updateClipSelectedCount();
  if(deviceRole()!=="postgame")return;
  const rerender=clipReviewShared.rerender||(()=>renderClipList(g));
  el.querySelectorAll("[data-clip-confirm]").forEach(b=>b.onclick=()=>
    reviewClipsAction(g,"confirmar",[b.dataset.clipConfirm],rerender));
  el.querySelectorAll("[data-clip-confirm-one]").forEach(b=>b.onclick=()=>
    reviewClipsAction(g,"confirmar",[b.dataset.clipConfirmOne],rerender,{onlyProposed:false}));
  el.querySelectorAll("[data-clip-reject]").forEach(b=>b.onclick=()=>
    reviewClipsAction(g,"rejeitar",[b.dataset.clipReject],rerender,{onlyProposed:false}));
  el.querySelectorAll("[data-clip-return]").forEach(b=>b.onclick=()=>
    reviewClipsAction(g,"proposto",[b.dataset.clipReturn],rerender));
  el.querySelectorAll("[data-clip-edit]").forEach(b=>b.onclick=()=>
    openClipEditor(g,b.dataset.clipEdit));
}
export const api = registerModule("07h-video-consulta.mjs", { consultationClipsForGame, toggleMySelectionForGame, saveNamedSelectionForGame, deleteNamedSelectionForGame, playConsultationSequence, sessionSectionHtml, renderClipList }, "video");
