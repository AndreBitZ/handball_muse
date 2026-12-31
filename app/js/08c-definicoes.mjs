// handball_muse dominio definicoes: 08c-definicoes.mjs (etapa 4, extraido de 08-tabs-consulta.mjs sem mudar comportamento).
import { ctx, registerModule, callModule, tryCallModule } from "./contexto.mjs?v=v8.160.0";
import { normalizeEscalao, officialKeyForEscalao, captureFormState, restoreFormState, GENEROS, escalaoBase, escalaoComGenero, normalizeGenero } from "./00f-ecra-escalao.mjs?v=v8.160.0";
import {APP_VERSION, COMPETITIONS, ESCALOES, SHOT_RESULTS, safeHttpUrl, safeImageUrl, seasonOf, semAcentos, slugId, xgOf, escHtml, clearPhotoCacheAll, isAnnulledEvent , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.160.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.160.0";
import { HandballFase4 } from "./14-fase4-core.mjs?v=v8.160.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.160.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.160.0";
import { HandballPlaybook } from "./32-playbook.mjs?v=v8.160.0";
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
// logoEquipaUrl lazy (relatorios); fallback FAP/cache, sem logo iniciais.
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
// Playbook: biblioteca do utilizador (sem dados embutidos), vista
// propria no menu Principal; Definicoes so toggle/atalho. Fragmento 13/09e.
let playbookEditingId=null;
let playbookFilter={q:"",phase:""};
function playbookBook(){return HandballPlaybook.normalizePlaybook(ctx.store.playbook);}
function playbookTeams(){
  const names=new Set();
  if(ctx.store.minhaEquipa)names.add(ctx.store.minhaEquipa);
  (ctx.store.equipas||[]).forEach(t=>{if(t&&t.name)names.add(t.name);});
  (ctx.store.games||[]).forEach(g=>{[g.teamName,g.oppName].forEach(n=>{if(n)names.add(n);});});
  playbookBook().plays.forEach(play=>names.add(play.team));
  return [...names].sort((a,b)=>a.localeCompare(b,"pt"));
}
function playbookSeasons(){
  const seasons=new Set([seasonOf()]);
  (ctx.store.equipas||[]).forEach(t=>{if(t&&t.season)seasons.add(String(t.season).replace("/","-"));});
  (ctx.store.games||[]).forEach(g=>{if(g.season)seasons.add(String(g.season).replace("/","-"));});
  playbookBook().plays.forEach(play=>seasons.add(play.season));
  return [...seasons].sort().reverse();
}
function playbookListHtml(){
  const q=semAcentos(playbookFilter.q||"").toLowerCase();
  const plays=playbookBook().plays.filter(play=>{
    if(playbookFilter.phase&&play.phase!==playbookFilter.phase)return false;
    if(!q)return true;
    return semAcentos([play.name,play.team,play.season,play.escalao,play.phase,
      play.system,...play.variants.map(v=>v.name)].join(" ")).toLowerCase().includes(q);
  });
  if(!plays.length)return '<p class="hint">Sem jogadas neste filtro. Cria a primeira acima; nada vem pré-carregado.</p>';
  return plays.map(play=>`<div class="hm-card" style="padding:12px;margin:8px 0">
    <div class="row" style="justify-content:space-between;align-items:center">
      <b>${escHtml(play.name)}</b>
      <span class="hm-chip">${play.active?"Activa":"Inactiva"}</span></div>
    <p class="hint" style="margin:6px 0">${escHtml(play.team)} · ${escHtml(play.season)} · ${escHtml(play.escalao)} ·
      ${play.phase==="ofensiva"?"Ofensiva":"Defensiva"} · Sistema ${escHtml(play.system)}</p>
    ${play.variants.length?`<p class="hint" style="margin:6px 0">Variantes: ${play.variants.map(v=>escHtml(v.name)).join(" · ")}</p>`:""}
    ${play.notes?`<p class="hint" style="margin:6px 0">${escHtml(play.notes)}</p>`:""}
    <div class="row">
      <button class="hm-btn" data-playbook-edit="${escHtml(play.id)}">Editar</button>
      <button class="hm-btn" data-playbook-duplicate="${escHtml(play.id)}">Duplicar</button>
      <button class="hm-btn" data-playbook-toggle="${escHtml(play.id)}">${play.active?"Desactivar":"Activar"}</button>
      <button class="hm-btn" data-playbook-delete="${escHtml(play.id)}">Apagar</button>
    </div></div>`).join("");
}
function playbookHtml(){
  const editing=playbookBook().plays.find(play=>play.id===playbookEditingId)||null;
  const team=editing?editing.team:(ctx.store.minhaEquipa||playbookTeams()[0]||"");
  const season=editing?editing.season:seasonOf();
  const escalao=editing?editing.escalao:ESCALOES[0];
  return `<p class="hint">Biblioteca por equipa, época e escalão: fase, sistema e variantes. Nasce vazia, guarda neste aparelho e sincroniza na Drive. Para escolher no Ao vivo, activa <b>Jogada nomeada</b> em Definições.</p>
    <input type="hidden" id="playbookId" value="${escHtml(editing?editing.id:"")}">
    <p class="hint"><label>Nome da jogada<input id="playbookName" value="${escHtml(editing?editing.name:"")}" placeholder="Nome teu da jogada"></label></p>
    <div class="row">
      <label style="flex:2;min-width:180px">Equipa<input id="playbookTeam" list="playbookTeams" value="${escHtml(team)}" placeholder="Equipa"></label>
      <label style="flex:1;min-width:120px">Época<input id="playbookSeason" list="playbookSeasons" value="${escHtml(season)}" placeholder="2026-27"></label>
      <label style="flex:1;min-width:120px">Escalão<select id="playbookEscalaoBase">${["Sénior","Sub18","Sub16","Sub14","Sub12"].map(v=>`<option ${v===escalaoBase(escalao)?"selected":""}>${v}</option>`).join("")}</select></label>
      <label style="flex:1;min-width:120px">Género<select id="playbookGenero">${GENEROS.map(g=>`<option value="${g.key}"${g.key===(normalizeGenero("",escalao)||"feminino")?" selected":""}>${g.label}</option>`).join("")}</select></label>
    </div>
    <datalist id="playbookTeams">${playbookTeams().map(v=>`<option value="${escHtml(v)}"></option>`).join("")}</datalist>
    <datalist id="playbookSeasons">${playbookSeasons().map(v=>`<option value="${escHtml(v)}"></option>`).join("")}</datalist>
    <div class="row">
      <label style="flex:1;min-width:160px">Fase<select id="playbookPhase">
        <option value="ofensiva" ${editing&&editing.phase==="ofensiva"?"selected":""}>Ofensiva</option>
        <option value="defensiva" ${editing&&editing.phase==="defensiva"?"selected":""}>Defensiva</option></select></label>
      <label style="flex:1;min-width:160px">Sistema<input id="playbookSystem" value="${escHtml(editing?editing.system:"")}" placeholder="Sistema da jogada"></label>
      <label style="align-self:end"><input type="checkbox" id="playbookActive" ${!editing||editing.active?"checked":""}> Activa</label>
    </div>
    <p class="hint"><label>Variantes (uma por linha)<textarea id="playbookVariants" rows="3" placeholder="Variante A&#10;Variante B">${escHtml(editing?editing.variants.map(v=>v.name).join("\n"):"")}</textarea></label></p>
    <p class="hint"><label>Notas<textarea id="playbookNotes" rows="2" placeholder="Objectivo, sinal, leitura ou ajuste">${escHtml(editing?editing.notes:"")}</textarea></label></p>
    <p class="row"><button class="hm-btn hm-btn-primary" id="playbookSaveBtn">${editing?"Guardar alterações":"Adicionar jogada"}</button>
    ${editing?'<button class="hm-btn" id="playbookCancelBtn">Cancelar edição</button>':""}</p>
    <div class="row">
      <input id="playbookSearch" style="flex:2;min-width:180px" value="${escHtml(playbookFilter.q)}" placeholder="Procurar jogada, equipa, sistema ou variante" aria-label="Procurar no Playbook">
      <select id="playbookPhaseFilter" style="flex:1;min-width:150px" aria-label="Filtrar fase do Playbook">
        <option value="">Ofensiva e defensiva</option>
        <option value="ofensiva" ${playbookFilter.phase==="ofensiva"?"selected":""}>Só ofensiva</option>
        <option value="defensiva" ${playbookFilter.phase==="defensiva"?"selected":""}>Só defensiva</option>
      </select>
    </div>
    <div id="playbookList">${playbookListHtml()}</div>`;
}
function playbookSave(nextBook,message){
  ctx.mutateStore(ctx.domainActions.PLAYBOOK_UPDATED,store=>{
    store.playbook=HandballPlaybook.normalizePlaybook(nextBook);
  },{snapshotKeys:["playbook"],validate:"playbook"});
  save({touchGame:false});
  renderPlaybookTab();
  if(message)mostrarMensagem(message);
}
function bindPlaybookList(){
  const list=$("playbookList"); if(!list)return;
  list.querySelectorAll("[data-playbook-edit]").forEach(b=>b.onclick=()=>{
    playbookEditingId=b.dataset.playbookEdit; renderPlaybookTab();
    const name=$("playbookName"); if(name)name.focus({preventScroll:false});
  });
  list.querySelectorAll("[data-playbook-duplicate]").forEach(b=>b.onclick=()=>{
    const play=playbookBook().plays.find(p=>p.id===b.dataset.playbookDuplicate);
    if(!play)return;
    let name=play.name+" copia",n=2;
    while(HandballPlaybook.playValidationErrors({...play,id:"",name},playbookBook()).length)
      name=play.name+" copia "+(++n);
    const copy={...play,id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),name,
      variants:play.variants.map(v=>({...v,id:v.id+"-"+Math.random().toString(36).slice(2,6)}))};
    playbookSave(HandballPlaybook.upsertPlay(playbookBook(),copy),"Jogada duplicada: "+name);
  });
  list.querySelectorAll("[data-playbook-toggle]").forEach(b=>b.onclick=()=>{
    const play=playbookBook().plays.find(p=>p.id===b.dataset.playbookToggle);
    if(!play)return;
    playbookSave(HandballPlaybook.upsertPlay(playbookBook(),{...play,active:!play.active}),
      (play.active?"Jogada desactivada: ":"Jogada activada: ")+play.name);
  });
  list.querySelectorAll("[data-playbook-delete]").forEach(b=>b.onclick=async()=>{
    const play=playbookBook().plays.find(p=>p.id===b.dataset.playbookDelete);
    if(!play)return;
    if(!await confirmarNaApp("Apagar a jogada "+play.name+" do Playbook? A sincronização propaga o apagamento com tombstone.","Apagar"))return;
    if(playbookEditingId===play.id)playbookEditingId=null;
    playbookSave(HandballPlaybook.removePlay(playbookBook(),play.id),"Jogada apagada: "+play.name);
  });
}
function bindPlaybook(){
  const saveBtn=$("playbookSaveBtn"); if(!saveBtn)return;
  saveBtn.onclick=()=>{
    const id=$("playbookId").value||Date.now().toString(36)+Math.random().toString(36).slice(2,7);
    const existing=playbookBook().plays.find(p=>p.id===id);
    const variants=$("playbookVariants").value.split("\n").map(x=>x.trim()).filter(Boolean)
      .map((name,i)=>{
        const prev=existing&&existing.variants.find(v=>v.name===name);
        return {id:prev?prev.id:"v"+(i+1)+"-"+Math.random().toString(36).slice(2,6),name};
      });
    const play={id,name:$("playbookName").value,team:$("playbookTeam").value,
      season:$("playbookSeason").value,
      escalao:escalaoComGenero($("playbookEscalaoBase").value,$("playbookGenero").value),
      escalaoBase:$("playbookEscalaoBase").value,genero:$("playbookGenero").value,
      phase:$("playbookPhase").value,system:$("playbookSystem").value,
      variants,notes:$("playbookNotes").value,active:$("playbookActive").checked,
      createdAt:existing?existing.createdAt:""};
    const errors=HandballPlaybook.playValidationErrors(play,playbookBook());
    if(errors.length){mostrarMensagem(errors.join(" "));return;}
    const wasEditing=!!existing;
    playbookEditingId=null;
    try{
      playbookSave(HandballPlaybook.upsertPlay(playbookBook(),play),
        (wasEditing?"Jogada actualizada: ":"Jogada adicionada: ")+play.name.trim());
    }catch(e){mostrarMensagem(e.message||String(e));}
  };
  const cancel=$("playbookCancelBtn");
  if(cancel)cancel.onclick=()=>{playbookEditingId=null;renderPlaybookTab();};
  const search=$("playbookSearch"),phase=$("playbookPhaseFilter");
  const refresh=()=>{
    playbookFilter={q:search?search.value:"",phase:phase?phase.value:""};
    $("playbookList").innerHTML=playbookListHtml(); bindPlaybookList();
  };
  if(search)search.oninput=refresh;
  if(phase)phase.onchange=refresh;
  bindPlaybookList();
}

export function renderPlaybookTab(){
  const panel=$("panel-playbook");if(!panel)return;
  const plays=playbookBook().plays;
  panel.innerHTML=`<section class="hm-card hm-card-pad"><div class="screenHero"><span class="screenEyebrow">Principal · Playbook</span>
    <h2>Jogadas nomeadas</h2><p>Biblioteca única: criar, editar e activar aqui. Em Definições fica só o interruptor do Ao vivo.</p>
    <div class="heroStats"><div class="heroStat"><b>${plays.length}</b><span>jogada(s) na biblioteca</span></div>
    <div class="heroStat"><b>${plays.filter(p=>p.active).length}</b><span>activa(s) para o Ao vivo</span></div></div></div>
    ${playbookHtml()}</section>`;
  bindPlaybook();
}
ctx.registerViewRenderer("playbook",renderPlaybookTab);
export function renderSettingsTab(){
  const preserved=captureFormState($("panel-definicoes"));
  const card=$("driveCard");
  $("panel-definicoes").innerHTML=`<section class="hm-card hm-card-pad"><div class="screenHero"><span class="screenEyebrow">Definições</span>
    <h2>Está tudo seguro e ligado?</h2><p>Drive primeiro. O resto fica recolhido até precisares.</p>
    <div class="heroStats"><div class="heroStat"><b>${realGames().length}</b><span>jogos reais</span></div>
    <div class="heroStat"><b>${ctx.store.games.reduce((n,g)=>n+g.events.length,0)}</b><span>eventos guardados</span></div>
    <div class="heroStat"><b>${Object.keys(ctx.store.atletas||{}).length}</b><span>atletas na base</span></div></div></div>
    <div id="settingsDriveSlot"></div>
    ${tryCallModule("baseDadosHtml", `<section aria-label="Base de dados"><h3>Base de dados</h3>
      <p class="hint">Tu mandas na base: criar, editar e apagar épocas, países, clubes, campeonatos/fases, equipas, escalões e atletas.</p>
      <p class="row"><button type="button" class="hm-btn hm-btn-primary" data-action="base-dados" data-type="teams">Abrir Base de dados</button></p></section>`)}
    <h3>Registo ao vivo</h3>
    <p class="hint"><label><input type="checkbox" id="focusModeEnabled" ${ctx.store.focusModeEnabled?"checked":""}>
    Modo uma jogadora (scouting focado) activo. Só se activa/desactiva aqui nas Definições; no Ao vivo escolhes apenas a atleta focada.</label></p>
    <p class="hint"><label><input type="checkbox" id="fastModeDefault" ${ctx.store.fastModeDefault?"checked":""}>
    Modo registo rápido activo (sem minutos/substituições). Só se activa/desactiva aqui nas Definições e aplica-se ao jogo activo e aos jogos novos.</label></p>
    <p class="hint"><label>Destino na baliza (7 8 9 / 4 5 6 / 1 2 3, postes/trave e fora)
    <select id="goalZoneMode" aria-label="Destino na baliza: desligado, opcional ou obrigatório">
      ${[["desligado","Desligado — resultado e zona de campo gravam logo"],
         ["opcional","Opcional (predefinido) — atleta → zona de campo → destino, com Saltar"],
         ["obrigatorio","Obrigatório — sem Saltar; destino sempre tocado"]]
        .map(([v,l])=>`<option value="${v}"${HandballCourt.goalZoneModeOf(ctx.store)===v?" selected":""}>${l}</option>`).join("")}
    </select></label><br>
    Bola verde Golo predefinida; tocar alterna para X vermelho Defesa e volta a Golo após cada remate.
    Tocar 1–9 grava Golo/Defesa, moldura grava Poste, à volta grava Fora. Saltar (só no opcional)
    grava o Golo/Defesa do interruptor sem destino, sem atrasar.</label></p>
    <p class="hint"><label><input type="checkbox" id="playEnabled" ${ctx.store.playEnabled?"checked":""}>
    Jogada nomeada do Playbook (opcional, desligada por defeito): escolher no Ao vivo, fica nos eventos até mudar. Nunca obrigatória.</label></p>
    <p class="row"><button class="hm-btn" id="playbookOpenBtn">Abrir Playbook — biblioteca de jogadas</button></p>
    <details class="detailBox"><summary>Jogadas simples antigas</summary>
    <p class="hint">Lista antiga sem âmbito, mantida por compatibilidade. A biblioteca nova é o Playbook, no menu Principal.</p>
    <textarea id="playsList" rows="4" placeholder="Jogada 1&#10;Jogada 2">${escHtml((ctx.store.plays||[]).join("\n"))}</textarea>
    <p class="row"><button class="hm-btn" id="playsSaveBtn">Guardar jogadas simples</button></p></details>
    <p class="hint"><label><input type="checkbox" id="voiceEnabled" ${ctx.store.voiceEnabled===true?"checked":""}>
    Voz opcional no Ao vivo (pt-PT, só com confirmação visual; nunca substitui o toque). No iOS/Safari pode ficar indisponível.</label></p>
    <h3>Privacidade e fotos</h3>
    <p class="hint"><label><input type="checkbox" id="photosSenior" ${ctx.store.photosSenior!==false?"checked":""}>
    Fotos de atletas sénior (FPA) visíveis na app</label></p>
    <p class="hint"><label><input type="checkbox" id="photosYouth" ${ctx.store.photosYouth?"checked":""}>
    Fotos de atletas jovens/Sub18 visíveis (desligado por defeito; só ligar com autorização e necessidade)</label></p>
    <details class="detailBox"><summary>Privacidade Sub18 — detalhe</summary><p class="hint">Sub18: sem partilha nova a partir da app. Vídeo YouTube tem privacidade não verificada pela app; não partilhes o link não listado sem autorização.</p></details>
    <details class="detailBox"><summary>Snapshot e diagnóstico</summary><h3>Snapshot antes de migração</h3>
    <p class="hint" id="snapshotInfo"></p>
    <p class="row"><button class="hm-btn" id="snapshotDownloadBtn">Descarregar snapshot pré-migração</button>
    <button class="hm-btn" id="snapshotRestoreBtn">Restaurar snapshot pré-migração</button></p>
    <h3>Diagnóstico</h3>
    <p class="hint">Versão ${APP_VERSION} · ${realGames().length} jogo(s) real(is) · ${emptyUnfinishedGames().length} vazio(s) por terminar · ${ctx.store.games.length} no total · ${ctx.store.games.reduce((n,g)=>n+g.events.length,0)} eventos · ${Object.keys(ctx.store.atletas||{}).length} atletas · contratos de dados v1 (jogo/evento/atleta/treino, origem e confiança) · armazenamento: IndexedDB por entidades como fonte principal, gravação incremental, localStorage só definições/emergência do jogo activo, rollback antigo intacto e Drive como base canónica.</p></details>
    </section>`;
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
  const gzm=$("goalZoneMode");
  if(gzm)gzm.onchange=()=>{ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,store=>{
    store.goalZoneMode=["desligado","opcional","obrigatorio"].includes(gzm.value)?gzm.value:"opcional";
    store.goalZoneEnabled=store.goalZoneMode!=="desligado";
    store.prefsUpdatedAt=new Date().toISOString();
  },{snapshotKeys:["goalZoneEnabled","goalZoneMode","prefsUpdatedAt"]});save({touchGame:false});render();};
  const ple=$("playEnabled");
  if(ple)ple.onchange=()=>{ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,store=>{store.playEnabled=!!ple.checked;store.prefsUpdatedAt=new Date().toISOString();},{snapshotKeys:["playEnabled","prefsUpdatedAt"]});save({touchGame:false});render();};
  const ven=$("voiceEnabled");
  if(ven)ven.onchange=()=>{ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,store=>{store.voiceEnabled=!!ven.checked;store.prefsUpdatedAt=new Date().toISOString();},{snapshotKeys:["voiceEnabled","prefsUpdatedAt"]});save({touchGame:false});if(typeof ctx.renderVoicePanel==="function")renderVoicePanel();};
  const phS=$("photosSenior"),phY=$("photosYouth");
  if(phS)phS.onchange=()=>{ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,store=>{store.photosSenior=!!phS.checked;store.prefsUpdatedAt=new Date().toISOString();},{snapshotKeys:["photosSenior","prefsUpdatedAt"]});if(!phS.checked)clearPhotoCacheAll();save({touchGame:false});render();};
  if(phY)phY.onchange=()=>{ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,store=>{store.photosYouth=!!phY.checked;store.prefsUpdatedAt=new Date().toISOString();},{snapshotKeys:["photosYouth","prefsUpdatedAt"]});if(!phY.checked)clearPhotoCacheAll();save({touchGame:false});render();};
  const psb=$("playsSaveBtn");
  if(psb)psb.onclick=()=>{ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,store=>{store.plays=$("playsList").value.split("\n").map(x=>semAcentos(x.trim())).filter(Boolean);store.prefsUpdatedAt=new Date().toISOString();},{snapshotKeys:["plays","prefsUpdatedAt"]});save({touchGame:false});render();mostrarMensagem("Jogadas guardadas: "+ctx.store.plays.length);};
  const pob=$("playbookOpenBtn");if(pob)pob.onclick=()=>setTab("playbook");
  tryCallModule("bindBaseDados", undefined);
  renderCloud();
  restoreFormState($("panel-definicoes"),preserved);
}
// Cache local do calendario p/ Hoje antes do FAP completo; nunca sincroniza/inventa.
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
export const api = registerModule("08c-definicoes.mjs", { renderSettingsTab, renderPlaybookTab, weekendCacheWrite }, "definicoes");
