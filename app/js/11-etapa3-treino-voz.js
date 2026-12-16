// handball_muse modulo 11-etapa3-treino-voz.js - Treino/carga e voz opcional confirmada.
// Script classico: partilha globais, ordem deterministica em index.html.
"use strict";

// ---------- Treino / carga ----------
let trainingDraft={season:"",escalao:"Sénior Feminino",teamName:"",date:"",focus:"",durationMin:75,rows:{}};
function ensureTrainingStore(){
  if(!Array.isArray(store.treinos))store.treinos=[];
  if(!store.deletedTreinos||typeof store.deletedTreinos!=="object")store.deletedTreinos={};
  if(store.voiceEnabled===undefined)store.voiceEnabled=true;
  return store.treinos;
}
function trainingSessions(season,escalao,teamName){
  return ensureTrainingStore().filter(s=>s&&s.id&&!store.deletedTreinos[s.id]&&
    (!season||s.season===season)&&(!escalao||s.escalao===escalao)&&
    (!teamName||s.teamName===teamName))
    .sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.createdAt).localeCompare(String(a.createdAt)));
}
function trainingRoster(teamName,season,escalao){
  if(!teamName)return [];
  let roster=(typeof rosterForTeam==="function")?rosterForTeam(teamName,season,escalao):[];
  if(roster.length)return roster;
  const last=[...store.games].filter(g=>g.season===season&&g.escalao===escalao&&
    (g.teamName===teamName||g.oppName===teamName))
    .sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
  if(last)return JSON.parse(JSON.stringify(last.teamName===teamName?last.rosters.MinhaEquipa:last.rosters["Adversário"]));
  return [];
}
function trainingLoadOf(p){return p&&p.presente?Math.round((Number(p.carga)||0)*(Number(p.duracaoMin)||0)):0;}
function trainingStatsForAthlete(cipa,nome,escalao){
  const sessions=trainingSessions("",escalao||"","");
  let present=0,minutes=0,load=0,rpeSum=0,total=0;const rows=[];
  sessions.forEach(s=>{
    const p=(s.presencas||[]).find(x=>(cipa&&String(x.cipa||"")===String(cipa))||
      (!cipa&&nome&&semAcentos(x.nome||"")===semAcentos(nome)));
    if(!p)return;
    total++;
    if(p.presente){present++;minutes+=Number(p.duracaoMin)||0;load+=trainingLoadOf(p);rpeSum+=Number(p.carga)||0;}
    rows.push({session:s,presence:p});
  });
  return {total,present,minutes,load,avgRpe:present?rpeSum/present:0,rows};
}
function trainingHistoryHtml(cipa,nome,escalao){
  const st=trainingStatsForAthlete(cipa,nome,escalao);
  if(!st.total)return `<h3>Treino e carga — ${escHtml(escalao)}</h3><p class="hint">Sem sessões de treino registadas neste escalão.</p>`;
  return `<h3>Treino e carga — ${escHtml(escalao)}</h3>
    <div class="kpiGrid">
      <div class="kpi" style="background:var(--lus)"><b>${st.present}/${st.total}</b><span>Presenças</span></div>
      <div class="kpi" style="background:#15803d"><b>${st.minutes}'</b><span>Minutos de carga</span></div>
      <div class="kpi" style="background:#b45309"><b>${st.present?st.avgRpe.toFixed(1).replace(".",","):"—"}</b><span>Carga percebida média</span></div>
      <div class="kpi" style="background:#7c3aed"><b>${st.load}</b><span>Carga total RPE×min</span></div>
    </div>
    ${st.rows.slice(0,8).map(({session:s,presence:p})=>`<div class="gameRow"><span>${escHtml(s.date)} · ${escHtml(s.teamName)} · ${escHtml(s.focus||"sem foco")}</span><span>${p.presente?`presente · ${p.duracaoMin}' · RPE ${p.carga} · carga ${trainingLoadOf(p)}`:"ausente"}</span></div>`).join("")}`;
}
function weeklyFocusSuggestion(escalao,teamName){
  const last=store.games.filter(g=>g.finished&&!g.teste&&g.escalao===escalao&&
    (!teamName||g.teamName===teamName))
    .sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
  if(!last)return "";
  const agg=aggregateEvents([last]),A=agg.teams[last.teamName],B=agg.teams[last.oppName];
  if(!A||!B)return "";
  const focus=[];
  if(A.perdas>B.perdas)focus.push("perdas de bola e saída de pressão");
  if(A.shots&&A.goals/A.shots<0.55)focus.push("eficácia de remate sob pressão");
  if(A.xg<B.xg)focus.push("penetração, pivot e contra-ataque");
  if(A.conceded>25)focus.push("bloco central, ajuda ao pivot e transição defensiva");
  return (focus.length?focus:["ritmo, contra-ataque e finalização"]).join("; ");
}
function saveTrainingSession(session){
  ensureTrainingStore();
  const now=new Date().toISOString();
  const clean={
    id:session.id||("treino-"+Date.now().toString(36)+Math.random().toString(36).slice(2,7)),
    date:session.date,season:session.season||seasonOf(session.date),escalao:session.escalao,
    teamName:String(session.teamName||"").trim(),focus:semAcentos(session.focus||""),
    durationMin:Math.max(1,Number(session.durationMin)||0),
    presencas:(session.presencas||[]).map(p=>({
      cipa:p.cipa?String(p.cipa):null,numero:Number(p.numero)||null,nome:semAcentos(p.nome||""),
      presente:!!p.presente,carga:Math.min(10,Math.max(1,Number(p.carga)||5)),
      duracaoMin:p.presente?Math.max(0,Number(p.duracaoMin)||Number(session.durationMin)||0):0
    })),
    createdAt:session.createdAt||now,updatedAt:now,schemaVersion:1,origem:"app",confianca:"alta",confiancaScore:0.9
  };
  clean.presencas.forEach(p=>p.cargaTotal=trainingLoadOf(p));
  const i=store.treinos.findIndex(s=>s.id===clean.id);
  if(i>=0)store.treinos[i]=clean;else store.treinos.push(clean);
  delete store.deletedTreinos[clean.id];
  save();
  return clean;
}
function deleteTrainingSession(id){
  ensureTrainingStore();
  if(!confirm("Apagar esta sessão de treino? Fica marcada como apagada para não voltar na sincronização."))return false;
  store.deletedTreinos[id]=new Date().toISOString();
  store.treinos=store.treinos.filter(s=>s.id!==id);
  save();return true;
}
function renderTrainingSessions(){
  const host=$("trainingSessions");if(!host)return;
  ensureTrainingStore();
  const today=new Date().toISOString().slice(0,10);
  if(!trainingDraft.season)trainingDraft.season=seasonOf(today);
  if(!trainingDraft.date)trainingDraft.date=today;
  if(!trainingDraft.teamName)trainingDraft.teamName=store.minhaEquipa||"";
  const teams=[...new Set(teamCatalog().map(t=>t.name).concat(store.minhaEquipa||"").filter(Boolean))].sort();
  const escaloes=["Sénior Feminino","Sub18 Feminino","Sub16 Feminino","Sénior Masculino","Sub18 Masculino","Sub16 Masculino"];
  const roster=trainingRoster(trainingDraft.teamName,trainingDraft.season,trainingDraft.escalao);
  const history=trainingSessions(trainingDraft.season,trainingDraft.escalao,trainingDraft.teamName);
  const presentTotal=history.reduce((n,s)=>n+(s.presencas||[]).filter(p=>p.presente).length,0);
  const athleteTotal=history.reduce((n,s)=>n+(s.presencas||[]).length,0);
  const loadTotal=history.reduce((n,s)=>n+(s.presencas||[]).reduce((m,p)=>m+trainingLoadOf(p),0),0);
  host.innerHTML=`<section class="card"><h2>Sessões de treino e carga</h2>
    <p class="hint">Sénior e Sub18 sempre separados. Presença, duração e carga percebida (RPE 1–10) por atleta; carga total = RPE × minutos. Sincroniza na Drive com a base.</p>
    <div class="filters">
      <input id="trainingSeason" value="${escHtml(trainingDraft.season)}" placeholder="Época" aria-label="Época do treino">
      <select id="trainingEscalao" aria-label="Escalão do treino">${escaloes.map(x=>`<option ${x===trainingDraft.escalao?"selected":""}>${x}</option>`).join("")}</select>
      <input id="trainingTeam" list="trainingTeams" value="${escHtml(trainingDraft.teamName)}" placeholder="Equipa" aria-label="Equipa do treino">
      <datalist id="trainingTeams">${teams.map(t=>`<option value="${escHtml(t)}">`).join("")}</datalist>
      <input id="trainingDate" type="date" value="${escHtml(trainingDraft.date)}" aria-label="Data do treino">
      <input id="trainingDuration" type="number" min="1" max="300" value="${trainingDraft.durationMin}" aria-label="Duração da sessão em minutos">
    </div>
    <p class="hint">Foco da sessão (podes usar o foco da semana do último jogo deste escalão/equipa)</p>
    <div class="row"><input id="trainingFocus" value="${escHtml(trainingDraft.focus)}" placeholder="Ex.: defesa 6-0 e transição" style="flex:2;font-size:16px;padding:12px">
    <button id="trainingFocusBtn" style="flex:1">Usar foco da semana</button></div>
    <h3>Presença e carga por atleta</h3>
    ${roster.length?`<div class="tableWrap"><table><tr><th>Presente</th><th>Atleta</th><th>Objectivos</th><th>RPE 1–10</th><th>Minutos</th><th>Carga</th></tr>
      ${roster.map(p=>{
        const key=String(p[2]||p[1]);const row=trainingDraft.rows[key]||{presente:true,carga:5,duracaoMin:trainingDraft.durationMin};
        const a=p[2]&&store.atletas?store.atletas[p[2]]:null;
        const obj=a&&((a.objectivoGolos?"golos "+a.objectivoGolos:"")+(a.objectivoGolos&&a.objectivoRating?" · ":"")+(a.objectivoRating?"rating "+String(a.objectivoRating).replace(".",","):""));
        return `<tr><td><input type="checkbox" data-training-present="${escHtml(key)}" ${row.presente?"checked":""} aria-label="Presente ${escHtml(p[1])}"></td>
        <td><b>${p[0]}</b> ${escHtml(semAcentos(p[1]))}</td><td>${escHtml(obj||"—")}</td>
        <td><input type="number" min="1" max="10" step="1" value="${row.carga}" data-training-rpe="${escHtml(key)}" style="width:72px;font-size:16px;padding:8px"></td>
        <td><input type="number" min="0" max="300" value="${row.duracaoMin}" data-training-min="${escHtml(key)}" style="width:82px;font-size:16px;padding:8px"></td>
        <td data-training-load="${escHtml(key)}">${row.presente?Math.round(row.carga*row.duracaoMin):0}</td></tr>`;
      }).join("")}</table></div>`
      :'<p class="hint">Sem plantel nesta época/escalão/equipa. Sincroniza a Drive ou confirma equipa, época e escalão. A sessão pode ficar guardada sem atletas, mas sem presenças nem carga individual.</p>'}
    <p class="row"><button class="primary" id="trainingSaveBtn" style="flex:1;padding:16px">Guardar sessão de treino</button></p>
    <h3>Histórico — ${escHtml(trainingDraft.escalao)}${trainingDraft.teamName?" · "+escHtml(trainingDraft.teamName):""}</h3>
    <p class="hint">${history.length} sessão(ões) · presenças ${presentTotal}/${athleteTotal} · carga total acumulada ${loadTotal}</p>
    ${history.length?history.map(s=>{
      const pres=(s.presencas||[]).filter(p=>p.presente);
      const load=pres.reduce((n,p)=>n+trainingLoadOf(p),0);
      const avg=pres.length?pres.reduce((n,p)=>n+(Number(p.carga)||0),0)/pres.length:0;
      return `<div class="gameRow"><span><b>${escHtml(s.date)}</b> · ${escHtml(s.focus||"sem foco")} · ${s.durationMin}' · ${pres.length}/${(s.presencas||[]).length} presentes · RPE médio ${avg?avg.toFixed(1).replace(".",","):"—"} · carga ${load}</span>
      <button data-delete-training="${escHtml(s.id)}" style="color:var(--adv);font-weight:800">Apagar</button></div>`;
    }).join(""):'<p class="hint">Sem sessões neste filtro.</p>'}
  </section>`;
  const syncDraft=()=>{
    trainingDraft.season=$("trainingSeason").value.trim();
    trainingDraft.escalao=$("trainingEscalao").value;
    trainingDraft.teamName=$("trainingTeam").value.trim();
    trainingDraft.date=$("trainingDate").value;
    trainingDraft.durationMin=Math.max(1,Number($("trainingDuration").value)||75);
    trainingDraft.focus=$("trainingFocus").value.trim();
    roster.forEach(p=>{
      const key=String(p[2]||p[1]);
      const present=host.querySelector(`[data-training-present="${CSS.escape(key)}"]`);
      const rpe=host.querySelector(`[data-training-rpe="${CSS.escape(key)}"]`);
      const mins=host.querySelector(`[data-training-min="${CSS.escape(key)}"]`);
      trainingDraft.rows[key]={presente:present?present.checked:true,
        carga:Math.min(10,Math.max(1,Number(rpe&&rpe.value)||5)),
        duracaoMin:Math.max(0,Number(mins&&mins.value)||0)};
    });
  };
  ["trainingSeason","trainingEscalao","trainingTeam"].forEach(id=>{
    $(id).onchange=()=>{syncDraft();trainingDraft.rows={};renderTrainingSessions();};
  });
  ["trainingDate","trainingDuration","trainingFocus"].forEach(id=>{$(id).onchange=syncDraft;});
  host.querySelectorAll("[data-training-present],[data-training-rpe],[data-training-min]").forEach(el=>{
    el.onchange=()=>{syncDraft();
      const key=el.dataset.trainingPresent||el.dataset.trainingRpe||el.dataset.trainingMin;
      const cell=host.querySelector(`[data-training-load="${CSS.escape(key)}"]`);
      const row=trainingDraft.rows[key];
      if(cell&&row)cell.textContent=row.presente?Math.round(row.carga*row.duracaoMin):0;
    };
  });
  $("trainingFocusBtn").onclick=()=>{
    syncDraft();
    const suggestion=weeklyFocusSuggestion(trainingDraft.escalao,trainingDraft.teamName);
    if(!suggestion){alert("Sem jogo terminado deste escalão/equipa para gerar foco.");return;}
    trainingDraft.focus=suggestion;$("trainingFocus").value=suggestion;
  };
  $("trainingSaveBtn").onclick=()=>{
    syncDraft();
    if(!trainingDraft.teamName){alert("Escreve a equipa da sessão.");return;}
    if(!trainingDraft.date){alert("Escolhe a data da sessão.");return;}
    const session=saveTrainingSession({
      date:trainingDraft.date,season:trainingDraft.season,escalao:trainingDraft.escalao,
      teamName:trainingDraft.teamName,focus:trainingDraft.focus,durationMin:trainingDraft.durationMin,
      presencas:roster.map(p=>{
        const key=String(p[2]||p[1]),row=trainingDraft.rows[key]||{presente:true,carga:5,duracaoMin:trainingDraft.durationMin};
        return {cipa:p[2]||null,numero:p[0],nome:p[1],presente:row.presente,carga:row.carga,duracaoMin:row.duracaoMin};
      })
    });
    trainingDraft.rows={};
    renderTrainingSessions();
    alert("Sessão guardada: "+session.date+" · "+session.escalao+" · "+session.teamName+". Sincroniza na Drive quando puderes.");
  };
  host.querySelectorAll("[data-delete-training]").forEach(btn=>btn.onclick=()=>{
    if(deleteTrainingSession(btn.dataset.deleteTraining))renderTrainingSessions();
  });
}

// ---------- Voz opcional, sempre confirmada ----------
let voiceRecognition=null,voicePending=null;
function voiceSupported(){
  return !!(window.SpeechRecognition||window.webkitSpeechRecognition);
}
function voiceNumber(text){
  const words={um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,
    onze:11,doze:12,treze:13,catorze:14,quatorze:14,quinze:15,dezasseis:16,dezesseis:16,dezassete:17,
    dezessete:17,dezoito:18,dezanove:19,dezenove:19,vinte:20,trinta:30,quarenta:40,cinquenta:50,
    sessenta:60,setenta:70,oitenta:80,noventa:90};
  const digit=text.match(/\b(\d{1,2})\b/);
  if(digit&&!/7\s*m|sete metros/.test(text.slice(Math.max(0,digit.index-2),digit.index+8)))return Number(digit[1]);
  const tokens=text.split(/\s+/);
  for(let i=0;i<tokens.length;i++){
    if(words[tokens[i]]!==undefined){
      let n=words[tokens[i]];
      if(tokens[i+1]==="e"&&words[tokens[i+2]]!==undefined&&n>=20)n+=words[tokens[i+2]];
      if(!(n===7&&/metros/.test(tokens.slice(i,i+3).join(" "))))return n;
    }
  }
  return null;
}
function parseVoiceCommand(transcript){
  const raw=String(transcript||"").trim();
  const text=semAcentos(raw).toLowerCase().replace(/-/g," ");
  const has=(...parts)=>parts.some(p=>text.includes(p));
  let equipa=game.team;
  if(has("adversaria","adversario","outra equipa"))equipa="Adversário";
  else if(has("minha equipa","nossa equipa"))equipa="MinhaEquipa";
  else{
    const mine=semAcentos(game.teamName||"").toLowerCase(),opp=semAcentos(game.oppName||"").toLowerCase();
    if(opp&&text.includes(opp))equipa="Adversário";
    else if(mine&&text.includes(mine))equipa="MinhaEquipa";
  }
  let resultado=null;
  if(has("desqualificacao","desqualificada"))resultado="Desqualificação";
  else if(has("exclusao","dois minutos","2 minutos"))resultado="Exclusão 2'";
  else if(has("time out","timeout","desconto de tempo"))resultado="Time-out";
  else if(has("roubo feito","roubou a bola","roubou"))resultado="Roubo Feito";
  else if(has("roubo sofrido","roubaram"))resultado="Roubo Sofrido";
  else if(has("falha tecnica","passos","falta tecnica"))resultado="Falha Técnica";
  else if(has("perda de bola","perdeu a bola","perda bola","perdeu"))resultado="Perda Bola";
  else if(has("falta sofrida","sofreu falta"))resultado="Falta Sofrida";
  else if(has("bloco","bloqueou"))resultado="Bloco";
  else if(has("fora","poste"))resultado="Fora / Poste";
  else if(has("defesa","defendeu","defendido"))resultado="Defesa";
  else if(has("golo","marcou"))resultado="Golo";
  else if(has("sete metros","7 metros","7m"))resultado="7m";
  let tipo=null,zona=null;
  const side=has("esquerda","esquerdo","esq")?"Esq":has("direita","direito","dir")?"Dir":has("centro","central")?"Centro":null;
  if(has("contra ataque","contraataque")){
    tipo=has("terceira","3a","3ª")?"CA 3ª":has("segunda","2a","2ª")?"CA 2ª":"CA 1ª";
  }else if(has("baliza aberta"))tipo="BA";
  else if(has("sete metros","7 metros","7m"))tipo="7m";
  else if(has("ponta")){tipo="Ponta";zona=side==="Centro"?null:side;}
  else if(has("penetracao")){tipo="Penetração";zona=side;}
  else if(has("pivot")){tipo="Pivot";zona=side;}
  else if(has("seis metros","6 metros","6m")){tipo="6m";zona=side;}
  else if(has("nove metros","9 metros","9m")){tipo="9m";zona=side;}
  const numero=voiceNumber(text);
  let player=numero===null?null:(game.rosters[equipa]||[]).find(p=>Number(p[0])===numero)||null;
  if(numero!==null&&!player){
    const other=equipa==="MinhaEquipa"?"Adversário":"MinhaEquipa";
    const otherPlayer=(game.rosters[other]||[]).find(p=>Number(p[0])===numero);
    if(otherPlayer){equipa=other;player=otherPlayer;}
  }
  const errors=[];
  if(!resultado)errors.push("resultado não reconhecido");
  if(resultado!=="Time-out"&&numero===null)errors.push("número não reconhecido");
  if(resultado!=="Time-out"&&numero!==null&&!player)errors.push("número "+numero+" não está no plantel dessa equipa");
  if(SHOT_RESULTS.includes(resultado)&&(!tipo||(["Ponta","Penetração","Pivot","6m","9m"].includes(tipo)&&!zona)))
    errors.push("tipo/zona do remate em falta — diz, por exemplo, penetração centro ou ponta esquerda");
  return {transcript:raw,equipa,numero,player,resultado,tipo,zona,errors,valid:!errors.length};
}
function voicePreviewText(cmd){
  if(!cmd)return "";
  const team=cmd.equipa==="MinhaEquipa"?(game.teamName||"A minha equipa"):(game.oppName||"Adversário");
  return team+(cmd.player?" · nº"+cmd.player[0]+" "+semAcentos(cmd.player[1]):cmd.numero?" · nº"+cmd.numero:"")+
    " · "+(cmd.resultado||"resultado por reconhecer")+(cmd.tipo?" · "+cmd.tipo+(cmd.zona?" "+cmd.zona:""):"");
}
function showVoicePreview(transcript){
  voicePending=parseVoiceCommand(transcript);
  const box=$("voicePreview");if(!box)return voicePending;
  box.hidden=false;
  $("voiceTranscript").textContent="Ouvi: “"+voicePending.transcript+"”";
  $("voiceParsed").textContent=voicePreviewText(voicePending)+
    (voicePending.errors.length?"\n⚠ "+voicePending.errors.join("; ")+". Não gravei nada.":"\nConfirma visualmente antes de gravar.");
  $("voiceConfirmBtn").disabled=!voicePending.valid;
  return voicePending;
}
function cancelVoicePreview(){
  voicePending=null;
  if($("voicePreview"))$("voicePreview").hidden=true;
  if($("voiceStatus"))$("voiceStatus").textContent="Comando cancelado. Nada foi gravado.";
}
function confirmVoicePreview(){
  if(!voicePending||!voicePending.valid)return false;
  const cmd=voicePending;voicePending=null;
  game.team=cmd.equipa;game.player=cmd.player;pendingResult=cmd.resultado;
  if($("voicePreview"))$("voicePreview").hidden=true;
  if(SHOT_RESULTS.includes(cmd.resultado))finishShot(cmd.tipo,cmd.zona);
  else addEvent(cmd.tipo,cmd.zona);
  if($("voiceStatus"))$("voiceStatus").textContent="Evento gravado após confirmação: "+voicePreviewText(cmd);
  return true;
}
function startVoiceRecognition(){
  const status=$("voiceStatus");
  if(!voiceSupported()){
    if(status)status.textContent="Voz indisponível neste navegador/aparelho (no iOS/Safari pode não existir). Usa o toque ou escreve o comando para interpretar.";
    return false;
  }
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  voiceRecognition=new Recognition();
  voiceRecognition.lang="pt-PT";
  voiceRecognition.interimResults=false;
  voiceRecognition.maxAlternatives=1;
  voiceRecognition.onstart=()=>{if(status)status.textContent="A ouvir… diz número, resultado e tipo. Ex.: “onze golo penetração centro”.";};
  voiceRecognition.onerror=e=>{
    if(status)status.textContent="Voz falhou ("+(e.error||"erro")+"). Nada foi gravado; usa o toque.";
  };
  voiceRecognition.onresult=e=>{
    const transcript=e.results&&e.results[0]&&e.results[0][0]?e.results[0][0].transcript:"";
    if(status)status.textContent="Transcrição recebida. Confirma antes de gravar.";
    showVoicePreview(transcript);
  };
  try{voiceRecognition.start();return true;}
  catch(e){if(status)status.textContent="Não consegui abrir o microfone. Nada foi gravado; usa o toque.";return false;}
}
function renderVoicePanel(){
  const panel=$("voicePanel");if(!panel)return;
  ensureTrainingStore();
  panel.style.display=store.voiceEnabled===false?"none":"";
  const btn=$("voiceBtn"),status=$("voiceStatus");
  if(btn){
    btn.disabled=!voiceSupported();
    btn.textContent=voiceSupported()?"🎙 Dizer evento (opcional)":"🎙 Voz indisponível neste aparelho";
    btn.onclick=startVoiceRecognition;
  }
  if(status&&!voiceSupported())
    status.textContent="Web Speech indisponível aqui (iOS/Safari pode não expor). O registo por toque continua completo; também podes escrever um comando para interpretar.";
  const interpret=$("voiceTextBtn");
  if(interpret)interpret.onclick=()=>{
    const value=$("voiceTextInput").value.trim();
    if(value)showVoicePreview(value);
  };
  if($("voiceConfirmBtn"))$("voiceConfirmBtn").onclick=confirmVoicePreview;
  if($("voiceCancelBtn"))$("voiceCancelBtn").onclick=cancelVoicePreview;
}
ensureTrainingStore();
renderVoicePanel();
