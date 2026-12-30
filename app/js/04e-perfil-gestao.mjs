// handball_muse dominio perfil: 04e-perfil-gestao.mjs (extraido de
// 04b-perfil-atleta.mjs sem mudar comportamento; modulo acima de 60 KB).
// Seccao Gestao do perfil da atleta, importada por 04b.
import { ctx } from "./contexto.mjs?v=v8.152.0";
import { escHtml, semAcentos, fmtPt } from "./01-utils-xg.mjs?v=v8.152.0";
import { HandballGestao } from "./39-gestao.mjs?v=v8.152.0";
// --- Gestão no perfil: presenças/disponibilidade/desenvolvimento/
// documentos-operação. Só gestão (sem duplicar estatística de jogo),
// denominadores sempre, CIPA nunca no ecrã nem nos atributos.
const gestaoTodayIso=()=>{const d=new Date();
  d.setMinutes(d.getMinutes()-d.getTimezoneOffset());
  return d.toISOString().slice(0,10);};
// Resumo visual do perfil: só registos reais, denominadores visíveis,
// disponibilidade sem detalhe de saúde e carga somada entre equipas.
export function gestaoAthleteVisualData(cipa,a,escSel,seasonSel,teamName,numero){
  const today=gestaoTodayIso();
  const book=HandballGestao.normalizeGestao(ctx.store.gestao);
  const nameKey=semAcentos(a.nomeCurto||"").trim().toLowerCase();
  const sameAthlete=r=>String(r.cipa||"")===String(cipa)||
    (!r.cipa&&r.nome&&semAcentos(r.nome).trim().toLowerCase()===nameKey&&
      (r.numero==null||numero==null||Number(r.numero)===Number(numero)));
  const sameScope=r=>(!escSel||r.escalao===escSel)&&
    (!seasonSel||!r.season||r.season===seasonSel)&&
    (!teamName||!r.teamName||
      semAcentos(r.teamName).toLowerCase()===semAcentos(teamName).toLowerCase()||
      semAcentos(r.teamEntityName||"").toLowerCase().includes(
        semAcentos(teamName).toLowerCase()));
  const occ=HandballGestao.gestaoOccurrences(ctx.store,
    HandballGestao.gestaoAddDays(today,-365),today,{includeFap:true})
    .filter(o=>o.type==="treino"&&o.status!=="cancelado"&&sameScope(o));
  let present=0,denominator=0;
  occ.forEach(o=>{
    const p=(o.participants||[]).find(sameAthlete);
    if(!p||p.convocada===false)return;
    denominator++;
    if(["presente","atrasada"].includes(p.presenca))present++;
  });
  const monday=HandballGestao.gestaoWeekMonday(today);
  const loadWeeks=[-28,-21,-14,-7,0].map(offset=>{
    const from=HandballGestao.gestaoAddDays(monday,offset);
    const to=HandballGestao.gestaoAddDays(from,6);
    const load=typeof HandballGestao.gestaoAthleteLoad==="function"?
      HandballGestao.gestaoAthleteLoad(ctx.store,
        {cipa,nome:a.nomeCurto||"",numero},{today:to,from,to}):null;
    return {from,to,totalMinutes:load?.total?.totalMinutes||0,
      rpeLoad:load?.total?.rpeLoad||0,rpeKnown:load?.total?.rpeKnown||0,
      rpeDenominator:load?.total?.rpeDenominator||0,
      byTeam:load?.byEscalao||[]};
  });
  const development=book.development.filter(r=>!r.archived&&sameAthlete(r)&&sameScope(r));
  const evalRows=development.filter(r=>r.kind==="avaliacao"&&r.area&&
      Number.isFinite(Number(r.value))&&Number(r.scaleMax)>Number(r.scaleMin))
    .sort((x,y)=>String(y.date||y.updatedAt).localeCompare(String(x.date||x.updatedAt)));
  const evaluations=[];
  [...new Set(evalRows.map(r=>r.area))].forEach(area=>{
    const rows=evalRows.filter(r=>r.area===area);
    const norm=r=>Math.max(0,Math.min(1,
      (Number(r.value)-Number(r.scaleMin))/(Number(r.scaleMax)-Number(r.scaleMin))));
    evaluations.push({area,value:Number(rows[0].value),
      scaleMin:Number(rows[0].scaleMin),scaleMax:Number(rows[0].scaleMax),
      date:rows[0].date||"",normalized:norm(rows[0]),
      previous:rows[1]?{value:Number(rows[1].value),date:rows[1].date||"",
        normalized:norm(rows[1])}:null,n:rows.length});
  });
  const objectives=development.filter(r=>r.kind==="objectivo"&&
    !["fechado","arquivado","atingido"].includes(r.status));
  const availability=book.availability.filter(r=>!r.archived&&sameAthlete(r)&&
      r.status!=="fechado")
    .sort((x,y)=>String(y.updatedAt||y.date).localeCompare(String(x.updatedAt||x.date)))[0];
  const availabilityLabel=!availability?"Sem limitação registada":
    availability.status==="disponivel"?"Disponível":
    availability.status==="em-retorno"?"Em retorno":
    availability.status==="indisponivel"?"Indisponível":"Limitada";
  return {attendance:{present,denominator,
      pct:denominator?Math.round(100*present/denominator):null},
    loadWeeks,evaluations,objectives,availabilityLabel};
}
export function athleteVisualDashboardHtml({cipa,a,escSel,seasonSel,teamName,numero,pl,eff,gamesCount}){
const visual=gestaoAthleteVisualData(cipa,a,escSel,seasonSel,teamName,numero);
const topKpis=[
  ["Minutos",Math.round(pl.minutes)+"'",pl.minutes?"registados":"sem registo"],
  ["Jogos",pl.gamesCount,`${gamesCount} com registo/minutos`],
  ["Golos · remates",`${pl.goals} · ${pl.shots}`,eff==null?"sem remates":eff+"% eficácia"],
  ["Eficácia · xG",eff==null?"—":eff+"%",`xG total ${fmtPt(pl.xg)} (n=${pl.xgShots})`],
  ["Rating · confiança",pl.ratingKnown===false?"—":fmtPt(pl.rating,1),
    `confiança ${pl.confidencePct}%`],
  ["Assiduidade treinos",visual.attendance.pct==null?"—":visual.attendance.pct+"%",
    `${visual.attendance.present}/${visual.attendance.denominator} treinos convocados`]
];
const radar=(()=>{
  const rows=visual.evaluations;
  if(rows.length<3)return `<div class="athleteRadarEmpty">
    <b>Radar de avaliações</b><p class="hint">Só aparece com pelo menos 3 áreas avaliadas reais. Agora: ${rows.length} área(s)${rows.length?" ("+escHtml(rows.map(r=>r.area).join(", "))+")":""}. Nada inventado.</p></div>`;
  const cx=150,cy=132,r=82;
  const point=(i,value)=>{const angle=-Math.PI/2+2*Math.PI*i/rows.length;
    return [cx+Math.cos(angle)*r*value,cy+Math.sin(angle)*r*value];};
  const polygon=values=>values.map((v,i)=>point(i,v).map(n=>n.toFixed(1)).join(",")).join(" ");
  return `<div class="athleteRadarWrap"><svg class="athleteRadar" viewBox="0 0 300 264" role="img"
    aria-label="Radar de avaliações reais por área">
    ${[0.25,0.5,0.75,1].map(v=>`<polygon points="${polygon(rows.map(()=>v))}" class="athleteRadarGrid"/>`).join("")}
    ${rows.map((row,i)=>{const [x,y]=point(i,1);const [lx,ly]=point(i,1.24);
      return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" class="athleteRadarAxis"/>
        <text x="${lx}" y="${ly}" text-anchor="middle">${escHtml(row.area)} ${escHtml(fmtPt(row.value,1))}</text>`;}).join("")}
    ${rows.some(r=>r.previous)?`<polygon points="${polygon(rows.map(r=>r.previous?r.previous.normalized:r.normalized))}" class="athleteRadarPrevious"/>`:""}
    <polygon points="${polygon(rows.map(r=>r.normalized))}" class="athleteRadarCurrent"/>
  </svg><p class="hint">Avaliações reais mais recentes por área${rows.some(r=>r.previous)?"; tracejado é avaliação anterior quando existe":""}. Escalas normalizadas só para desenho; valores e datas ficam no detalhe Gestão.</p></div>`;
})();
const maxLoad=Math.max(1,...visual.loadWeeks.map(w=>w.totalMinutes));
const loadHtml=`<div class="athleteLoadWeeks" role="img"
  aria-label="Carga das últimas cinco semanas, somando equipas">
  ${visual.loadWeeks.map(w=>`<div class="athleteLoadWeek">
    <span>${escHtml(w.from.slice(5))}</span>
    <div class="athleteLoadTrack"><i style="width:${Math.round(100*w.totalMinutes/maxLoad)}%"></i></div>
    <b>${w.totalMinutes}'</b><small>RPE×min ${w.rpeLoad} · ${w.rpeKnown}/${w.rpeDenominator}</small>
  </div>`).join("")}</div>
  <p class="hint">Carga soma equipas/escalões porque o corpo é um. Detalhe 28 dias na secção Gestão; rendimento continua separado por equipa.</p>`;
const noteKey=seasonSel+"|"+escSel;
const savedNotes=(a.perfilNotas&&a.perfilNotas[noteKey])||{};
const evalTrend=visual.evaluations.filter(r=>r.previous)
  .map(r=>`${r.area} ${fmtPt(r.previous.value,1)}→${fmtPt(r.value,1)}`).join(" · ");
const suggested={
  mudou:[pl.minutes?`${Math.round(pl.minutes)} min em ${pl.gamesCount} jogo(s); rating ${pl.ratingKnown===false?"sem minutos":fmtPt(pl.rating,1)} com confiança ${pl.confidencePct}%.`:"",
    evalTrend?"Avaliações: "+evalTrend+".":"",
    visual.attendance.denominator?`Assiduidade treinos ${visual.attendance.present}/${visual.attendance.denominator}.`:""]
    .filter(Boolean).join(" ")||"Sem amostra suficiente para concluir mudança.",
  rever:[pl.shots>=20&&eff!=null&&eff<50?`Finalização ${pl.goals}/${pl.shots} (${eff}%), xG total ${fmtPt(pl.xg)} (n=${pl.xgShots}).`:"",
    pl.perdas?`${pl.perdas} perdas registadas${pl.minutes?" ("+fmtPt(pl.perdas*60/pl.minutes,1)+"/60)":""}.`:"",
    visual.availabilityLabel!=="Sem limitação registada"?"Disponibilidade: "+visual.availabilityLabel+".":"",
    visual.objectives.length?visual.objectives.length+" objectivo(s) activo(s) por rever.":""]
    .filter(Boolean).join(" ")||"Sem sinal forte nos dados registados; confirmar em treino/jogo.",
  proximo:visual.objectives[0]?
    `Rever objectivo: ${visual.objectives[0].title}${visual.objectives[0].reviewDate?" · revisão "+visual.objectives[0].reviewDate:""}.`:
    "Definir próximo passo com base na amostra e confirmar com a atleta."
};
const notesHtml=`<section class="athleteSection athleteNotes" data-athlete-notes>
  <div class="athleteSectionHead"><div><span>Leitura do treinador · editável</span>
  <h3>O que mudou · O que rever · Próximo passo</h3></div>
  <button type="button" class="hm-btn" id="athleteNotesSave">Guardar notas</button></div>
  <p class="hint">Texto inicial vem só de dados/amostra registados. Edita antes de guardar; fica nesta época/escalão e sincroniza com a atleta.</p>
  <div class="athleteNotesGrid">
    ${[["mudou","O que mudou"],["rever","O que rever"],["proximo","Próximo passo"]]
      .map(([key,label])=>`<label><span>${label}</span>
        <textarea data-profile-note="${key}" rows="4">${escHtml(savedNotes[key]||suggested[key])}</textarea></label>`).join("")}
  </div></section>`;
const visualDashboard=`<section class="athleteSection athleteVisualDashboard">
  <div class="athleteTopKpis">${topKpis.map(([label,value,detail])=>
    `<article><span>${escHtml(label)}</span><b>${escHtml(value)}</b><small>${escHtml(detail)}</small></article>`).join("")}</div>
  <div class="athleteVisualGrid">
    <article class="hm-card athleteVisualCard"><h3>Avaliações</h3>${radar}</article>
    <article class="hm-card athleteVisualCard"><h3>Carga · últimas semanas</h3>${loadHtml}</article>
  </div>
</section>${notesHtml}`;
return visualDashboard;
}
export function gestaoAthleteHtml(cipa,a,escSel,seasonSel,teamName,numero){
  const today=gestaoTodayIso();
  const book=HandballGestao.normalizeGestao(ctx.store.gestao);
  const nameKey=semAcentos(a.nomeCurto||"").trim().toLowerCase();
  const sameScope=r=>(!escSel||r.escalao===escSel)&&
    (!seasonSel||!r.season||r.season===seasonSel)&&
    (!teamName||!r.teamName||
     semAcentos(r.teamName).toLowerCase()===semAcentos(teamName).toLowerCase()||
     semAcentos(r.teamEntityName||"").toLowerCase().includes(
       semAcentos(teamName).toLowerCase()));
  const mineRecord=r=>!r.archived&&sameScope(r)&&
    (String(r.cipa||"")===String(cipa)||
     (!r.cipa&&r.nome&&semAcentos(r.nome).trim().toLowerCase()===nameKey&&
      (r.numero==null||numero==null||Number(r.numero)===Number(numero))));
  const mineParticipant=p=>String(p.cipa||"")===String(cipa)||
    (!p.cipa&&numero!=null&&Number(p.numero)===Number(numero)&&
     semAcentos(p.nome||"").trim().toLowerCase()===nameKey);
  // Presenças: ocorrências passadas deste escalão onde foi convocada.
  const occ=HandballGestao.gestaoOccurrences(ctx.store,
    HandballGestao.gestaoAddDays(today,-365),HandballGestao.gestaoAddDays(today,90),
    {includeFap:true})
    .filter(o=>o.escalao===escSel&&o.status!=="cancelado"&&
      (!seasonSel||o.season===seasonSel)&&
      (!teamName||semAcentos(o.teamName||"").toLowerCase()===
        semAcentos(teamName).toLowerCase()||
       semAcentos(o.teamEntityName||"").toLowerCase().includes(
        semAcentos(teamName).toLowerCase())));
  const past=[],upcoming=[];
  occ.forEach(o=>{const p=(o.participants||[]).find(mineParticipant);
    if(!p||p.convocada===false)return;
    (o.date<=today?past:upcoming).push({o,p});});
  const count=(rows,field,key)=>rows.filter(x=>x.p[field]===key).length;
  const den=past.length,denUp=upcoming.length;
  const presRow=(label,key)=>`<span><b>${count(past,"presenca",key)}/${den}</b> ${label}</span>`;
  const intRow=(label,key)=>`<span><b>${count(upcoming,"intencao",key)}/${denUp}</b> ${label}</span>`;
  const motivos=past.filter(x=>x.p.motivo).slice(-3)
    .map(x=>`${escHtml(x.o.date)} · ${escHtml(x.p.motivo)}`).join(" · ");
  // Disponibilidade: estado derivado do registo activo mais recente
  // (helper do domínio quando existir; sem registo não se inventa).
  const availability=book.availability.filter(mineRecord)
    .sort((x,y)=>String(y.updatedAt||y.date).localeCompare(String(x.updatedAt||x.date)));
  const activeAvail=availability.find(r=>r.status!=="fechado")||null;
  const availHistory=book.availability.filter(r=>!r.archived&&
    (String(r.cipa||"")===String(cipa)||
     (!r.cipa&&r.nome&&semAcentos(r.nome).trim().toLowerCase()===nameKey)))
    .sort((x,y)=>String(y.date||y.start).localeCompare(String(x.date||x.start)));
  let derived="";
  const derivedHelper=typeof HandballGestao.gestaoAvailabilityStatus==="function"?
    HandballGestao.gestaoAvailabilityStatus:null;
  if(derivedHelper){try{
    const out=derivedHelper(ctx.store,cipa,escSel,"",today,
      {cipa,nome:a.nomeCurto||"",numero});
    derived=typeof out==="string"?out:out?
      [(out.label||out.estado||out.status||""),
       out.restriction||"",out.overdue?"retorno vencido — confirmar":"",
       out.returnDate&&!out.overdue?"retorno "+out.returnDate:""]
        .filter(Boolean).join(" · "):"";}catch{}}
  if(!derived)derived=!activeAvail?"Sem limitação registada":
    activeAvail.status==="disponivel"?"Disponível (registo fechado/disponível)":
    activeAvail.returnDate&&activeAvail.returnDate<today?
      "Retorno vencido — confirmar estado actual":
    activeAvail.status==="em-retorno"?"Em retorno"+
      (activeAvail.returnDate?" · previsto "+activeAvail.returnDate:""):
    (activeAvail.status==="indisponivel"?"Indisponível":"Limitada")+
      (activeAvail.restriction?" · "+activeAvail.restriction:"")+
      (activeAvail.returnDate?" · retorno "+activeAvail.returnDate:" · sem data de retorno");
  // Desenvolvimento: objectivos/avaliações e testes (último por indicador).
  const development=book.development.filter(mineRecord);
  const objectives=development.filter(r=>r.kind==="objectivo"&&!["fechado","arquivado","atingido"].includes(r.status));
  const avaliacoes=development.filter(r=>r.kind==="avaliacao"||r.kind==="formulario");
  const tests=development.filter(r=>r.kind==="teste")
    .sort((x,y)=>String(y.date).localeCompare(String(x.date)));
  const latestByIndicator=new Map();
  tests.forEach(r=>{const k=r.indicator||r.title;
    if(!latestByIndicator.has(k))latestByIndicator.set(k,r);});
  // Documentos/operação + biblioteca ligada à atleta.
  const operation=book.operation.filter(mineRecord)
    .sort((x,y)=>String(x.dueDate||x.date).localeCompare(String(y.dueDate||y.date)));
  const documents=book.library.filter(r=>!r.archived&&(mineRecord(r)||
    (r.attachTo&&semAcentos(r.attachTo).toLowerCase().includes(nameKey))));
  const carga=typeof HandballGestao.gestaoAthleteLoad==="function"?
    HandballGestao.gestaoAthleteLoad(ctx.store,
      {cipa,nome:a.nomeCurto||"",numero},{today,days:28}):null;
  const openBtn=(tab,label,record="")=>
    `<button type="button" class="hm-btn" data-gestao-open-tab="${tab}"${record?` data-gestao-open-record="${escHtml(record)}"`:""}>${label}</button>`;
  const recordLine=r=>`<div class="gameRow"><span><b>${escHtml(r.title)}</b></span>
    <span class="hint">${escHtml([r.escalao,r.status,r.documentType,
      r.dueDate?"validade/prazo "+r.dueDate:r.date,
      r.size?"tam. "+r.size:"",r.deliveredQty?"entregue "+r.deliveredQty:"",
      r.returnedQty?"devolvido "+r.returnedQty:"",
      r.transport,r.meal,r.lodging,r.material,
      r.arrivalTime?"chegada "+r.arrivalTime:"",r.responsible]
      .filter(Boolean).join(" · "))}</span></div>`;
  return `<section class="athleteSection athleteGestao" data-athlete-gestao>
    <div class="athleteSectionHead"><div><span>Gestão · ${escHtml(escSel)} · ${escHtml(seasonSel)}</span>
    <h3>Presenças, disponibilidade e desenvolvimento</h3></div>
    ${openBtn("semana","Abrir Gestão")}</div>
    <h4>Presenças (convocatórias passadas)</h4>
    ${den?`<div class="athleteKpiGrid">
      ${presRow("presentes","presente")}${presRow("atrasadas","atrasada")}
      ${presRow("ausentes","ausente")}${presRow("dispensadas","dispensada")}
      <span><b>${past.filter(x=>x.p.presenca==="ausente"&&x.p.justificada===true).length}/${den}</b> ausências justificadas</span>
      <span><b>${past.filter(x=>x.p.presenca==="ausente"&&x.p.justificada===false).length}/${den}</b> ausências injustificadas</span>
      ${presRow("por registar","por-registar")}</div>
      <p class="hint">Denominador: ${den} convocatória(s) neste escalão (últimos 365 dias).${motivos?" Motivos recentes: "+motivos+".":""}</p>`
      :'<p class="hint">Sem convocatórias passadas registadas neste escalão — denominador 0, nada inventado.</p>'}
    <h4>Intenção (próximas convocatórias)</h4>
    ${denUp?`<div class="athleteKpiGrid">${intRow("confirmou","confirmou")}
      ${intRow("não vem","nao-vem")}${intRow("não respondeu","nao-respondeu")}</div>
      <p class="hint">Denominador: ${denUp} convocatória(s) futuras registadas.</p>`
      :'<p class="hint">Sem convocatórias futuras registadas — denominador 0.</p>'}
    <h4>Disponibilidade</h4>
    <p><b>${escHtml(derived)}</b></p>
    ${activeAvail?recordLine(activeAvail):'<p class="hint">Sem registo activo de lesão/doença/limitação. Sem diagnóstico na app.</p>'}
    ${availHistory.length?`<div class="athleteGestaoHistory"><small>Histórico de episódios (todos os escalões, corpo único): ${
      availHistory.slice(0,5).map(r=>escHtml(r.escalao)+" · "+escHtml(r.status)+
        " · "+escHtml(r.start||r.date||"sem data")+
        (r.returnDate?" → retorno "+escHtml(r.returnDate):"")+
        (r.end?" · fecho "+escHtml(r.end):"")).join(" · ")}</small></div>`:""}
    <p class="row">${openBtn("disponibilidade","Abrir disponibilidade",
      activeAvail?"availability:"+activeAvail.id:"")}</p>
    <h4>Carga física somada (28 dias)</h4>
    ${carga?`<p><b>${carga.total.totalMinutes}' total</b> · treino ${carga.total.trainMinutes}' + jogo ${carga.total.gameMinutes}' + sessão ${carga.total.sessionMinutes}' · RPE×min ${carga.total.rpeLoad} (${carga.total.rpeKnown}/${carga.total.rpeDenominator} RPE registados) · presente ${carga.total.present}/${carga.total.convocadas}</p>
    ${carga.byEscalao.map(b=>`<div class="gameRow"><span><b>${escHtml(b.escalao)} · ${escHtml(b.teamName||"equipa")}</b></span>
      <span class="hint">${b.totalMinutes}' (treino ${b.trainMinutes}' + jogo ${b.gameMinutes}' + sessão ${b.sessionMinutes}') · RPE×min ${b.rpeLoad} (${b.rpeKnown}/${b.rpeDenominator}) · presente ${b.present}/${b.convocadas}</span></div>`).join("")}
    <p class="hint">Carga soma entre escalões porque o corpo é um; rendimento continua separado acima. Sem RPE registado não se inventa carga.</p>`
    :'<p class="hint">Sem carga registada.</p>'}
    <h4>Desenvolvimento</h4>
    <p class="hint">Objectivos activos ${objectives.length}/4 (intervalo 2–4) · avaliações/formulários ${avaliacoes.length} registo(s).</p>
    ${objectives.length?objectives.slice(0,4).map(r=>`<div class="gameRow">
      <span><b>${escHtml(r.title)}</b></span><span class="hint">${escHtml(r.indicator||r.objective||r.status)}${r.dueDate?" · prazo "+escHtml(r.dueDate):""}${r.reviewDate?" · revisão "+escHtml(r.reviewDate):""} · ${escHtml(r.status)}</span></div>`).join("")
      :'<p class="hint">Sem objectivos activos registados.</p>'}
    ${latestByIndicator.size?[...latestByIndicator.values()].slice(0,6).map(r=>
      `<div class="gameRow"><span><b>${escHtml(r.indicator||r.title)}</b></span>
      <span class="hint">${(()=>{const best=HandballGestao.gestaoBestAttempt?.(r)?.value??r.value;return best!=null?escHtml(best)+" "+escHtml(r.unit||""):"sem valor";})()} · ${escHtml(r.date||"sem data")} · ${tests.filter(t=>(t.indicator||t.title)===(r.indicator||r.title)).length} teste(s)${r.protocol?" · "+escHtml(r.protocol):""}</span></div>`).join("")
      :'<p class="hint">Sem testes registados.</p>'}
    <p class="row">${openBtn("desenvolvimento","Abrir desenvolvimento",
      development[0]?"development:"+development[0].id:"")}</p>
    <h4>Documentos e operação</h4>
    ${operation.length?operation.slice(0,5).map(recordLine).join("")
      :'<p class="hint">Sem documentos/equipamento/tarefas registados para esta atleta.</p>'}
    ${documents.length?documents.slice(0,3).map(recordLine).join(""):""}
    <p class="row">${openBtn("operacao","Abrir operação",
      operation[0]?"operation:"+operation[0].id:"")}
    ${openBtn("agenda","Abrir agenda")}</p>
    <p class="hint">Gestão não duplica estatística de jogo: golos/xG/rating ficam nas secções de rendimento acima.</p>
  </section>`;
}
