// handball_muse modulo 11-etapa3-treino.mjs - ES module (fase 2 completa).
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.153.0";
import { escHtml, seasonOf, semAcentos , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.153.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.153.0";
import { GENEROS, escalaoBase, escalaoComGenero, normalizeGenero } from "./00f-ecra-escalao.mjs?v=v8.153.0";
import { HandballGestao } from "./39-gestao.mjs?v=v8.153.0";
const $ = (...args) => callModule("$", ...args);
const aggregateEvents = (...args) => callModule("aggregateEvents", ...args);
const ensureTrainingStore = (...args) => callModule("ensureTrainingStore", ...args);
const rosterForTeam = (...args) => callModule("rosterForTeam", ...args);
const save = (...args) => callModule("save", ...args);
const teamCatalog = (...args) => callModule("teamCatalog", ...args);
// handball_muse modulo 11-etapa3-treino-voz.js - Treino/carga e voz opcional confirmada.
// Script classico: partilha globais, ordem deterministica em index.html.

// ---------- Treino / carga ----------
ctx.trainingDraft={season:"",escalao:"",escalaoBase:"Sénior",genero:"feminino",teamName:"",date:"",focus:"",durationMin:75,rows:{}};
function trainingSessions(season,escalao,teamName){
  return ensureTrainingStore().filter(s=>s&&s.id&&!ctx.store.deletedTreinos[s.id]&&
    (!season||s.season===season)&&(!escalao||s.escalao===escalao)&&
    (!teamName||s.teamName===teamName))
    .sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.createdAt).localeCompare(String(a.createdAt)));
}
function trainingRoster(teamName,season,escalao){
  if(!teamName)return [];
  let roster=(typeof ctx.rosterForTeam==="function")?rosterForTeam(teamName,season,escalao):[];
  const dedupe=rows=>{const seen=new Set();return (rows||[]).filter(pl=>{
    const key=pl[2]?"cipa:"+pl[2]:"num:"+pl[0]+"|"+semAcentos(pl[1]||"").toLowerCase();
    if(seen.has(key))return false;seen.add(key);return true;});};
  if(roster.length)return dedupe(roster);
  const last=[...ctx.store.games].filter(g=>g.season===season&&g.escalao===escalao&&
    (g.teamName===teamName||g.oppName===teamName))
    .sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
  if(last)return dedupe(JSON.parse(JSON.stringify(last.teamName===teamName?last.rosters.MinhaEquipa:last.rosters["Adversário"])));
  return [];
}
function trainingLoadOf(p){return p&&p.presente?Math.round((Number(p.carga)||0)*(Number(p.duracaoMin)||0)):0;}
function trainingStatsForAthlete(cipa,nome,escalao){
  const sessions=trainingSessions("",escalao||"","");
  let present=0,minutes=0,load=0,rpeSum=0,rpeKnown=0,total=0;const rows=[];
  sessions.forEach(s=>{
    const p=(s.presencas||[]).find(x=>(cipa&&String(x.cipa||"")===String(cipa))||
      (!cipa&&nome&&semAcentos(x.nome||"")===semAcentos(nome)));
    if(!p)return;
    total++;
    if(p.presente){present++;minutes+=Number(p.duracaoMin)||0;load+=trainingLoadOf(p);if(Number(p.carga)>0){rpeSum+=Number(p.carga);rpeKnown++;}}
    rows.push({session:s,presence:p});
  });
  return {total,present,minutes,load,rpeKnown,avgRpe:rpeKnown?rpeSum/rpeKnown:0,rows};
}
function trainingHistoryHtml(cipa,nome,escalao){
  const st=trainingStatsForAthlete(cipa,nome,escalao);
  if(!st.total)return `<h3>Treino e carga — ${escHtml(escalao)}</h3><p class="hint">Sem sessões de treino registadas neste escalão.</p>`;
  return `<h3>Treino e carga — ${escHtml(escalao)}</h3>
    <div class="kpiGrid">
      <div class="kpi" style="background:var(--lus)"><b>${st.present}/${st.total}</b><span>Presenças</span></div>
      <div class="kpi" style="background:#15803d"><b>${st.minutes}'</b><span>Minutos de carga</span></div>
      <div class="kpi" style="background:#b45309"><b>${st.present?st.avgRpe.toFixed(1).replace(".",","):"—"}</b><span>Carga percebida média (${st.rpeKnown}/${st.present} RPE)</span></div>
      <div class="kpi" style="background:#7c3aed"><b>${st.load}</b><span>Carga total RPE×min</span></div>
    </div>
    ${st.rows.slice(0,8).map(({session:s,presence:p})=>`<div class="gameRow"><span>${escHtml(s.date)} · ${escHtml(s.teamEntityName||s.teamName)} · ${escHtml(s.focus||"sem foco")}</span><span>${p.presente?`presente · ${p.duracaoMin}' · RPE ${p.carga??"sem registo"} · carga ${trainingLoadOf(p)}`:"ausente"}</span></div>`).join("")}`;
}
function weeklyFocusSuggestion(escalao,teamName){
  const last=ctx.store.games.filter(g=>g.finished&&!g.teste&&g.escalao===escalao&&
    (!teamName||g.teamName===teamName))
    .sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
  if(!last)return "";
  const agg=aggregateEvents([last]),A=agg.teams[last.teamName],B=agg.teams[last.oppName];
  if(!A||!B)return "";
  const focus=[];
  if((A.perdas+(A.roubos||0))>(B.perdas+(B.roubos||0)))focus.push("perdas de bola e saída de pressão");
  if(A.shots&&A.goals/A.shots<0.55)focus.push("eficácia de remate sob pressão");
  if(A.xg<B.xg)focus.push("penetração, pivot e contra-ataque");
  if(A.conceded>25)focus.push("bloco central, ajuda ao pivot e transição defensiva");
  return (focus.length?focus:["ritmo, contra-ataque e finalização"]).join("; ");
}
function saveTrainingSession(session){
  ensureTrainingStore();
  const now=new Date().toISOString();
  const ent=HandballOrganization.teamEntityFor(session.teamName,session.escalao,session);
  const clean={
    id:session.id||("treino-"+Date.now().toString(36)+Math.random().toString(36).slice(2,7)),
    date:session.date,season:session.season||seasonOf(session.date),escalao:session.escalao,
    escalaoBase:session.escalaoBase||ent.escalaoBase,genero:session.genero||ent.genero,
    countryId:ent.countryId,countryName:ent.countryName,
    teamName:String(session.teamName||"").trim(),clubId:ent.clubId,clubName:ent.clubName,
    teamEntityId:ent.teamEntityId,teamEntityName:ent.teamEntityName,
    focus:semAcentos(session.focus||""),
    durationMin:Math.max(1,Number(session.durationMin)||0),
    presencas:(session.presencas||[]).map(p=>({
      cipa:p.cipa?String(p.cipa):null,numero:Number(p.numero)||null,nome:semAcentos(p.nome||""),
      presente:!!p.presente,carga:Number(p.carga)>0?Math.min(10,Math.max(1,Number(p.carga))):null,
      duracaoMin:p.presente?Math.max(0,Number(p.duracaoMin)||Number(session.durationMin)||0):0
    })),
    createdAt:session.createdAt||now,updatedAt:now,schemaVersion:1,origem:"app",confianca:"alta",confiancaScore:0.9
  };
  clean.presencas.forEach(p=>p.cargaTotal=trainingLoadOf(p));
  ctx.mutateStore(ctx.domainActions.TRAINING_UPDATED,store=>{
    const i=store.treinos.findIndex(s=>s.id===clean.id);
    if(i>=0)store.treinos[i]=clean;else store.treinos.push(clean);
    delete store.deletedTreinos[clean.id];
    HandballOrganization.applyOrganization(store);
  },{snapshotKeys:["treinos","deletedTreinos","organizacao"]});
  save();
  return clean;
}
async function deleteTrainingSession(id){
  ensureTrainingStore();
  if(!await confirmarNaApp("Apagar esta sessão de treino? Fica marcada como apagada para não voltar na sincronização."))return false;
  ctx.mutateStore(ctx.domainActions.TRAINING_REMOVED,store=>{
    store.deletedTreinos[id]=new Date().toISOString();
    store.treinos=store.treinos.filter(s=>s.id!==id);
  },{snapshotKeys:["treinos","deletedTreinos"]});
  save();return true;
}
function renderTrainingSessions(){
  const host=$("trainingSessions");if(!host)return;
  ensureTrainingStore();
  const today=new Date().toISOString().slice(0,10);
  if(!ctx.trainingDraft.season)ctx.trainingDraft.season=seasonOf(today);
  if(!ctx.trainingDraft.date)ctx.trainingDraft.date=today;
  if(!ctx.trainingDraft.escalao){
    const sel=HandballGestao.myTeamsForSeason(ctx.store.gestao,
      HandballGestao.gestaoSeasonFor(ctx.store,today));
    const prim=sel.find(t=>t.primary)||sel[0];
    if(prim){ctx.trainingDraft.escalao=prim.escalao;
      ctx.trainingDraft.escalaoBase=prim.escalaoBase||escalaoBase(prim.escalao);
      ctx.trainingDraft.genero=prim.genero||normalizeGenero("",prim.escalao);
      ctx.trainingDraft.season=prim.season||ctx.trainingDraft.season;
      if(!ctx.trainingDraft.teamName)ctx.trainingDraft.teamName=prim.teamName||prim.clubName||"";}
    else ctx.trainingDraft.escalao=escalaoComGenero(ctx.trainingDraft.escalaoBase,ctx.trainingDraft.genero);
  }
  const teams=[...new Set(teamCatalog().map(t=>t.name).concat(ctx.store.minhaEquipa||"").filter(Boolean))].sort();
  const escaloes=["Sénior","Sub18","Sub16","Sub14","Sub12"];
  const roster=trainingRoster(ctx.trainingDraft.teamName,ctx.trainingDraft.season,ctx.trainingDraft.escalao);
  const history=trainingSessions(ctx.trainingDraft.season,ctx.trainingDraft.escalao,ctx.trainingDraft.teamName);
  const presentTotal=history.reduce((n,s)=>n+(s.presencas||[]).filter(p=>p.presente).length,0);
  const athleteTotal=history.reduce((n,s)=>n+(s.presencas||[]).length,0);
  const loadTotal=history.reduce((n,s)=>n+(s.presencas||[]).reduce((m,p)=>m+trainingLoadOf(p),0),0);
  host.innerHTML=`<section class="hm-card hm-card-pad"><h2>Sessões de treino e carga</h2>
    <p class="hint">Sessão por clube e equipa; escalão é atributo e rendimento continua separado. Presença, duração e carga percebida (RPE 1–10) por atleta global; carga física total soma entre equipas. Sincroniza na Drive com a base.</p>
    <div class="filters">
      <input id="trainingSeason" value="${escHtml(ctx.trainingDraft.season)}" placeholder="Época" aria-label="Época do treino">
      <label>Escalão<select id="trainingEscalaoBase">${escaloes.map(x=>`<option ${x===(ctx.trainingDraft.escalaoBase||escalaoBase(ctx.trainingDraft.escalao))?"selected":""}>${x}</option>`).join("")}</select></label>
      <label>Género<select id="trainingGenero">${GENEROS.map(g=>`<option value="${g.key}"${g.key===(ctx.trainingDraft.genero||normalizeGenero("",ctx.trainingDraft.escalao))?" selected":""}>${g.label}</option>`).join("")}</select></label>
      <input id="trainingTeam" list="trainingTeams" value="${escHtml(ctx.trainingDraft.teamName)}" placeholder="Equipa" aria-label="Equipa do treino">
      <datalist id="trainingTeams">${teams.map(t=>`<option value="${escHtml(t)}">`).join("")}</datalist>
      <input id="trainingDate" type="date" value="${escHtml(ctx.trainingDraft.date)}" aria-label="Data do treino">
      <input id="trainingDuration" type="number" min="1" max="300" value="${ctx.trainingDraft.durationMin}" aria-label="Duração da sessão em minutos">
    </div>
    <p class="hint">Foco da sessão (podes usar o foco da semana do último jogo deste escalão/equipa)</p>
    <div class="row"><input id="trainingFocus" value="${escHtml(ctx.trainingDraft.focus)}" placeholder="Ex.: defesa 6-0 e transição" style="flex:2;font-size:16px;padding:12px">
    <button class="hm-btn" id="trainingFocusBtn" style="flex:1">Usar foco da semana</button></div>
    <h3>Presença e carga por atleta</h3>
    ${roster.length?`<div class="tableWrap"><table><tr><th>Presente</th><th>Atleta</th><th>Objectivos</th><th>RPE 1–10</th><th>Minutos</th><th>Carga</th></tr>
      ${roster.map(p=>{
        const key=String(p[2]||p[1]);const row=ctx.trainingDraft.rows[key]||{presente:true,carga:null,duracaoMin:ctx.trainingDraft.durationMin};
        const a=p[2]&&ctx.store.atletas?ctx.store.atletas[p[2]]:null;
        const obj=a&&((a.objectivoGolos?"golos "+a.objectivoGolos:"")+(a.objectivoGolos&&a.objectivoRating?" · ":"")+(a.objectivoRating?"rating "+String(a.objectivoRating).replace(".",","):""));
        return `<tr><td><input type="checkbox" data-training-present="${escHtml(key)}" ${row.presente?"checked":""} aria-label="Presente ${escHtml(p[1])}"></td>
        <td><b>${escHtml(p[0])}</b> ${escHtml(semAcentos(p[1]))}</td><td>${escHtml(obj||"—")}</td>
        <td><input type="number" min="1" max="10" step="1" value="${row.carga}" data-training-rpe="${escHtml(key)}" style="width:72px;font-size:16px;padding:8px"></td>
        <td><input type="number" min="0" max="300" value="${row.duracaoMin}" data-training-min="${escHtml(key)}" style="width:82px;font-size:16px;padding:8px"></td>
        <td data-training-load="${escHtml(key)}">${row.presente?Math.round(row.carga*row.duracaoMin):0}</td></tr>`;
      }).join("")}</table></div>`
      :'<p class="hint">Sem plantel nesta época/escalão/equipa. Sincroniza a Drive ou confirma equipa, época e escalão. A sessão pode ficar guardada sem atletas, mas sem presenças nem carga individual.</p>'}
    <p class="row"><button class="hm-btn hm-btn-primary" id="trainingSaveBtn" style="flex:1;padding:16px">Guardar sessão de treino</button></p>
    <h3>Histórico — ${escHtml(HandballOrganization.teamEntityFor(ctx.trainingDraft.teamName,ctx.trainingDraft.escalao).teamEntityName)} · escalão ${escHtml(ctx.trainingDraft.escalao)}</h3>
    <p class="hint">${history.length} sessão(ões) · presenças ${presentTotal}/${athleteTotal} · carga total acumulada ${loadTotal}</p>
    ${history.length?history.map(s=>{
      const pres=(s.presencas||[]).filter(p=>p.presente);
      const load=pres.reduce((n,p)=>n+trainingLoadOf(p),0);
      const rpeRows=pres.filter(p=>Number(p.carga)>0);
      const avg=rpeRows.length?rpeRows.reduce((n,p)=>n+Number(p.carga),0)/rpeRows.length:0;
      return `<div class="gameRow"><span><b>${escHtml(s.date)}</b> · ${escHtml(s.focus||"sem foco")} · ${escHtml(s.durationMin)}' · ${pres.length}/${(s.presencas||[]).length} presentes · RPE médio ${avg?avg.toFixed(1).replace(".",","):"—"} (${rpeRows.length}/${pres.length} RPE) · carga ${load}</span>
      <button class="hm-btn" data-delete-training="${escHtml(s.id)}" style="color:var(--adv);font-weight:800">Apagar</button></div>`;
    }).join(""):'<p class="hint">Sem sessões neste filtro.</p>'}
  </section>`;
  const syncDraft=()=>{
    ctx.trainingDraft.season=$("trainingSeason").value.trim();
    ctx.trainingDraft.escalaoBase=$("trainingEscalaoBase").value;
    ctx.trainingDraft.genero=$("trainingGenero").value;
    ctx.trainingDraft.escalao=escalaoComGenero(ctx.trainingDraft.escalaoBase,ctx.trainingDraft.genero);
    ctx.trainingDraft.teamName=$("trainingTeam").value.trim();
    ctx.trainingDraft.date=$("trainingDate").value;
    ctx.trainingDraft.durationMin=Math.max(1,Number($("trainingDuration").value)||75);
    ctx.trainingDraft.focus=$("trainingFocus").value.trim();
    roster.forEach(p=>{
      const key=String(p[2]||p[1]);
      const present=host.querySelector(`[data-training-present="${CSS.escape(key)}"]`);
      const rpe=host.querySelector(`[data-training-rpe="${CSS.escape(key)}"]`);
      const mins=host.querySelector(`[data-training-min="${CSS.escape(key)}"]`);
      ctx.trainingDraft.rows[key]={presente:present?present.checked:true,
        carga:Number(rpe&&rpe.value)>0?Math.min(10,Math.max(1,Number(rpe.value))):null,
        duracaoMin:Math.max(0,Number(mins&&mins.value)||0)};
    });
  };
  ["trainingSeason","trainingEscalaoBase","trainingGenero","trainingTeam"].forEach(id=>{
    $(id).onchange=()=>{syncDraft();ctx.trainingDraft.rows={};renderTrainingSessions();};
  });
  ["trainingDate","trainingDuration","trainingFocus"].forEach(id=>{$(id).onchange=syncDraft;});
  host.querySelectorAll("[data-training-present],[data-training-rpe],[data-training-min]").forEach(el=>{
    el.onchange=()=>{syncDraft();
      const key=el.dataset.trainingPresent||el.dataset.trainingRpe||el.dataset.trainingMin;
      const cell=host.querySelector(`[data-training-load="${CSS.escape(key)}"]`);
      const row=ctx.trainingDraft.rows[key];
      if(cell&&row)cell.textContent=row.presente&&row.carga?Math.round(row.carga*row.duracaoMin):0;
    };
  });
  $("trainingFocusBtn").onclick=()=>{
    syncDraft();
    const suggestion=weeklyFocusSuggestion(ctx.trainingDraft.escalao,ctx.trainingDraft.teamName);
    if(!suggestion){mostrarMensagem("Sem jogo terminado deste escalão/equipa para gerar foco.");return;}
    ctx.trainingDraft.focus=suggestion;$("trainingFocus").value=suggestion;
  };
  $("trainingSaveBtn").onclick=()=>{
    syncDraft();
    if(!ctx.trainingDraft.teamName){mostrarMensagem("Escreve a equipa da sessão.");return;}
    if(!ctx.trainingDraft.date){mostrarMensagem("Escolhe a data da sessão.");return;}
    const session=saveTrainingSession({
      date:ctx.trainingDraft.date,season:ctx.trainingDraft.season,escalao:ctx.trainingDraft.escalao,
      escalaoBase:ctx.trainingDraft.escalaoBase,genero:ctx.trainingDraft.genero,
      teamName:ctx.trainingDraft.teamName,focus:ctx.trainingDraft.focus,durationMin:ctx.trainingDraft.durationMin,
      presencas:roster.map(p=>{
        const key=String(p[2]||p[1]),row=ctx.trainingDraft.rows[key]||{presente:true,carga:null,duracaoMin:ctx.trainingDraft.durationMin};
        return {cipa:p[2]||null,numero:p[0],nome:p[1],presente:row.presente,carga:row.carga,duracaoMin:row.duracaoMin};
      })
    });
    ctx.trainingDraft.rows={};
    renderTrainingSessions();
    mostrarMensagem("Sessão guardada: "+session.date+" · "+session.teamEntityName+" · escalão "+session.escalao+". Sincroniza na Drive quando puderes.");
  };
  host.querySelectorAll("[data-delete-training]").forEach(btn=>btn.onclick=async()=>{
    if(await deleteTrainingSession(btn.dataset.deleteTraining))renderTrainingSessions();
  });
}
export const api = registerModule("11-etapa3-treino.mjs", { trainingSessions, trainingRoster, trainingLoadOf, trainingStatsForAthlete, trainingHistoryHtml, weeklyFocusSuggestion, saveTrainingSession, deleteTrainingSession, renderTrainingSessions });
export { trainingSessions, trainingRoster, trainingLoadOf, trainingStatsForAthlete, trainingHistoryHtml, weeklyFocusSuggestion, saveTrainingSession, deleteTrainingSession, renderTrainingSessions };
