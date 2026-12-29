// handball_muse dominio perfil: 04e-perfil-gestao.mjs (extraido de
// 04b-perfil-atleta.mjs sem mudar comportamento; modulo acima de 60 KB).
// Seccao Gestao do perfil da atleta, importada por 04b.
import { ctx } from "./contexto.mjs?v=v8.136.0";
import { escHtml, semAcentos } from "./01-utils-xg.mjs?v=v8.136.0";
import { HandballGestao } from "./39-gestao.mjs?v=v8.136.0";
// --- Gestão no perfil: presenças/disponibilidade/desenvolvimento/
// documentos-operação. Só gestão (sem duplicar estatística de jogo),
// denominadores sempre, CIPA nunca no ecrã nem nos atributos.
const gestaoTodayIso=()=>{const d=new Date();
  d.setMinutes(d.getMinutes()-d.getTimezoneOffset());
  return d.toISOString().slice(0,10);};
export function gestaoAthleteHtml(cipa,a,escSel,seasonSel,teamName,numero){
  const today=gestaoTodayIso();
  const book=HandballGestao.normalizeGestao(ctx.store.gestao);
  const nameKey=semAcentos(a.nomeCurto||"").trim().toLowerCase();
  const mineRecord=r=>!r.archived&&
    (String(r.cipa||"")===String(cipa)||
     (!r.cipa&&r.nome&&semAcentos(r.nome).trim().toLowerCase()===nameKey));
  const mineParticipant=p=>String(p.cipa||"")===String(cipa)||
    (!p.cipa&&numero!=null&&Number(p.numero)===Number(numero)&&
     semAcentos(p.nome||"").trim().toLowerCase()===nameKey);
  // Presenças: ocorrências passadas deste escalão onde foi convocada.
  const occ=HandballGestao.gestaoOccurrences(ctx.store,
    HandballGestao.gestaoAddDays(today,-365),HandballGestao.gestaoAddDays(today,90),
    {includeFap:true})
    .filter(o=>o.escalao===escSel&&o.status!=="cancelado");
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
  let derived="";
  const derivedHelper=typeof HandballGestao.gestaoAvailabilityStatus==="function"?
    HandballGestao.gestaoAvailabilityStatus:null;
  if(derivedHelper){try{
    const out=derivedHelper(ctx.store.gestao,cipa,escSel,"",today);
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
  const objectives=development.filter(r=>r.kind!=="teste");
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
  const openBtn=(tab,label,record="")=>
    `<button type="button" class="hm-btn" data-gestao-open-tab="${tab}"${record?` data-gestao-open-record="${escHtml(record)}"`:""}>${label}</button>`;
  const recordLine=r=>`<div class="gameRow"><span><b>${escHtml(r.title)}</b></span>
    <span class="hint">${escHtml(r.escalao)} · ${escHtml(r.status)}${r.dueDate?" · prazo "+escHtml(r.dueDate):r.date?" · "+escHtml(r.date):""}${r.responsible?" · "+escHtml(r.responsible):""}</span></div>`;
  return `<section class="athleteSection athleteGestao" data-athlete-gestao>
    <div class="athleteSectionHead"><div><span>Gestão · ${escHtml(escSel)} · ${escHtml(seasonSel)}</span>
    <h3>Presenças, disponibilidade e desenvolvimento</h3></div>
    ${openBtn("semana","Abrir Gestão")}</div>
    <h4>Presenças (convocatórias passadas)</h4>
    ${den?`<div class="athleteKpiGrid">
      ${presRow("presentes","presente")}${presRow("atrasadas","atrasada")}
      ${presRow("ausentes","ausente")}${presRow("dispensadas","dispensada")}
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
    <p class="row">${openBtn("disponibilidade","Abrir disponibilidade",
      activeAvail?"availability:"+activeAvail.id:"")}</p>
    <h4>Desenvolvimento</h4>
    ${objectives.length?objectives.slice(0,4).map(r=>`<div class="gameRow">
      <span><b>${escHtml(r.title)}</b></span><span class="hint">${escHtml(r.kind)} · ${escHtml(r.objective||r.status)}${r.dueDate?" · revisão "+escHtml(r.dueDate):""}</span></div>`).join("")
      :'<p class="hint">Sem objectivos/avaliações registados.</p>'}
    ${latestByIndicator.size?[...latestByIndicator.values()].slice(0,6).map(r=>
      `<div class="gameRow"><span><b>${escHtml(r.indicator||r.title)}</b></span>
      <span class="hint">${r.value!=null?escHtml(r.value)+" "+escHtml(r.unit||""):"sem valor"} · ${escHtml(r.date||"sem data")} · ${tests.filter(t=>(t.indicator||t.title)===(r.indicator||r.title)).length} teste(s)</span></div>`).join("")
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
