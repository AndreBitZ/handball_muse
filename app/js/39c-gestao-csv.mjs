// handball_muse dominio gestao: 39c-gestao-csv.mjs (extraido de
// 39b-gestao-relatorios.mjs, acima de 60 KB, sem mudar API).
// CSV de gestao + cobertura/relatorio semanal (extraido de 39b, tecto 60 KB).
export function createGestaoCsv(deps){
const {text,keyText,dateOnly,stampOrDate,numOrNull,normalizeGestaoRecord,
normalizeGestaoEvent,gestaoOf,GESTAO_COLLECTIONS,
GESTAO_RECORD_STRUCTURED_FIELDS,STRUCTURED_VALUE_FIELDS}=deps;
const CSV_COLUMNS=[...new Set(["collection","id","kind","title","season","escalao","teamName",
"teamEntityId","date","dueDate","returnDate","status","cipa","numero","nome",
"objective","phase","durationMin","intensity","blocks","notes","restriction",
"zone","indicator","value","unit","protocol","attempts","category","positions",
"athletes","space","material","description","url","tags","favourite","archived",
"attachTo","frames","responsible","quantity","size","message","channel","sentAt",
"group","review",...GESTAO_RECORD_STRUCTURED_FIELDS,
"type","startTime","endTime","arrivalTime","location","transport","fapRef",
"participants","recurrence","exceptions","createdAt","updatedAt"])];
const csvCell=v=>'"'+String(v==null?"":(typeof v==="object"?JSON.stringify(v):v))
  .replace(/"/g,'""')+'"';
function gestaoCsv(records){
return [CSV_COLUMNS.join(";"),...(records||[]).map(r=>
  CSV_COLUMNS.map(c=>csvCell(r?.[c])).join(";"))].join("\n");}
function gestaoCsvAll(gestao){
const g=gestaoOf(gestao),rows=[];
g.events.forEach(e=>rows.push({collection:"events",...e,kind:e.type}));
GESTAO_COLLECTIONS.forEach(name=>g[name].forEach(r=>
  rows.push({collection:name,...r})));
g.conflicts.forEach(c=>rows.push({collection:"conflicts",id:c.id,
  kind:"conflito",title:c.title,season:c.season,escalao:c.escalao,
  status:c.status,eventId:c.eventId,parentUpdatedAt:c.parentUpdatedAt,
  notes:c.collection+" · "+c.recordId+" · "+c.field,
  links:{localValue:c.localValue,remoteValue:c.remoteValue,
    chosenValue:c.chosenValue}}));
return gestaoCsv(rows);}
function parseCsvRows(textValue){
const src=String(textValue||"").replace(/^\uFEFF/,"");
const firstLine=src.split(/\r?\n/,1)[0]||"";
const delimiter=(firstLine.match(/;/g)||[]).length>=
  (firstLine.match(/,/g)||[]).length?";":",";
const rows=[];let row=[],cell="",quoted=false,line=1,rowLine=1;
for(let i=0;i<src.length;i++){const ch=src[i],next=src[i+1];
  if(quoted){if(ch==='"'&&next==='"'){cell+='"';i++;}
    else if(ch==='"')quoted=false;
    else{if(ch==="\n")line++;cell+=ch;}continue;}
  if(ch==='"'&&cell==="")quoted=true;
  else if(ch===delimiter){row.push(cell);cell="";}
  else if(ch==="\n"||ch==="\r"){if(ch==="\r"&&next==="\n")i++;
    row.push(cell);cell="";
    if(row.some(v=>String(v).trim()!==""))rows.push({line:rowLine,cells:row});
    row=[];line++;rowLine=line;}
  else cell+=ch;}
row.push(cell);
if(row.some(v=>String(v).trim()!==""))rows.push({line:rowLine,cells:row});
return {rows,delimiter,unterminated:quoted};}
const csvError=(line,field,message)=>({line,field,message,
  toString(){return "Linha "+line+": "+message;}});
function parseGestaoCsvPreview(textValue,collection){
const errors=[],warnings=[],rows=[];
const parsed=parseCsvRows(textValue);
if(parsed.unterminated)errors.push(csvError(parsed.rows.length+1,"","Aspas por fechar no CSV."));
if(!parsed.rows.length)return {rows,errors:[csvError(1,"","CSV vazio.")],warnings,valid:false,validCount:0,invalidCount:0,
  total:0,collection:collection||"",headers:[]};
// Mapeamento de cabecalhos PT/alternativos para campos canonicos,
// mostrado na pre-visualizacao; canonicos passam inalterados.
const ALIASES={titulo:"title",nome_registo:"title",escalao:"escalao",
  equipa:"teamName",data:"date",atleta:"nome",jogadora:"nome",
  indicador:"indicator",valor:"value",unidade:"unit",protocolo:"protocol",
  prazo:"dueDate",revisao:"reviewDate",posicao:"position",area:"area",
  tipo_teste:"testType",teste:"testType",direccao:"direction",
  condicoes:"conditions",categoria:"category",objectivo:"objective",
  descricao:"description",etiquetas:"tags",favorito:"favourite",
  arquivado:"archived",ligacao:"attachTo",youtube:"videoUrl",
  video:"videoUrl",imagem:"imageUrl",epoca:"season",estado:"status",
  tipo:"kind",comentario:"notes",notas:"notes",tentativas:"attempts",
  numero:"numero",duracao:"durationMin",intensidade:"intensity",
  posicoes:"positions",material:"material",espaco:"space",
  versao:"versionNo",coleccao:"collection",validade:"dueDate",
  tipo_documento:"documentType",alerta_dias:"alertDays",
  entregue:"deliveredQty",devolvido:"returnedQty",
  data_entrega:"deliveredAt",data_devolucao:"returnedAt",
  tamanho:"size",quantidade:"quantity",responsavel:"responsible",
  transporte:"transport",refeicao:"meal",alojamento:"lodging",
  chegada:"arrivalTime",canal:"channel",grupo:"group",
  enviado_em:"sentAt",mensagem:"message"};
const rawHeaders=parsed.rows[0].cells.map(h=>text(h,80));
const mapping=rawHeaders.map(h=>{const k=keyText(h).replace(/[\s-]+/g,"_");
  return {from:h,to:ALIASES[k]||h};});
const headers=mapping.map(m=>m.to);
const SENSITIVE=/^(emergency|contacto_?emergencia|telefone_?emergencia|document_?number|numero_?documento|cc|bi|nif|passaporte|passport)$/i;
mapping.forEach(m=>{if(SENSITIVE.test(m.from.replace(/[\s-]+/g,"_"))){
  warnings.push({line:1,field:m.from,
    message:"Coluna sensível ignorada (fora de relatórios/exportações): "+m.from});
  m.to="";}});
const known=new Set([...CSV_COLUMNS,"collection"]);
mapping.forEach(m=>{if(m.from&&!known.has(m.to))
  warnings.push({line:1,field:m.from,
    message:"Coluna desconhecida ignorada: "+m.from});});
if(!headers.includes("title")&&!headers.includes("nome"))
  errors.push(csvError(1,"title","Cabeçalho sem title/titulo nem nome/atleta."));
const seenIds=new Set();let invalidCount=0;
parsed.rows.slice(1).forEach(({line,cells})=>{
  const raw={},rowErrors=[];
  headers.forEach((h,j)=>{if(h)raw[h]=cells[j]??"";});
  const rowCollection=text(raw.collection,60)||collection||"";
  if(collection&&rowCollection&&rowCollection!==collection)
    rowErrors.push(csvError(line,"collection","Colecção "+rowCollection+" diferente de "+collection+"."));
  if(rowCollection&&rowCollection!=="events"&&rowCollection!=="conflicts"&&
     !GESTAO_COLLECTIONS.includes(rowCollection))
    rowErrors.push(csvError(line,"collection","Colecção inválida: "+rowCollection+"."));
  if(!text(raw.title,200)&&!text(raw.nome,100))
    rowErrors.push(csvError(line,"title","Título em falta."));
  if(raw.escalao&&!["senior","sub18","sub16","sub14","sub12"].some(b=>
      [b,b+" feminino",b+" masculino",b+" misto"].includes(keyText(raw.escalao))))
    rowErrors.push(csvError(line,"escalao","Escalão inválido: "+raw.escalao));
  const KINDS={development:["objectivo","avaliacao","teste","formulario"],
    library:["exercicio","documento","modelo-jogo","plano-adversario",
      "reuniao","relatorio","regulamento","apresentacao"],
    boards:["diagrama","diagrama-exercicio","diagrama-jogada"],
    operation:["documento-admin","equipamento","tarefa","checklist","logistica"],
    communications:["anuncio","modelo","registo-envio","revisao-microciclo"],
    sessions:["sessao","microciclo","plano-individual"],
    availability:["lesao","doenca","outro"]};
  if(KINDS[rowCollection]&&raw.kind&&!KINDS[rowCollection].includes(raw.kind))
    rowErrors.push(csvError(line,"kind","Tipo inválido para "+rowCollection+": "+raw.kind));
  if(raw.direction&&!["min","max","menor","maior"].includes(keyText(raw.direction)))
    rowErrors.push(csvError(line,"direction","Direcção inválida: "+raw.direction+" (min/max)"));
  if(raw.reviewDate&&!dateOnly(raw.reviewDate))
    rowErrors.push(csvError(line,"reviewDate","Data de revisão inválida: "+raw.reviewDate));
  const val=numOrNull(String(raw.value??"").replace(",","."));
  if(val!=null&&raw.scaleMin!=null&&raw.scaleMin!==""&&val<Number(raw.scaleMin))
    rowErrors.push(csvError(line,"value","Valor abaixo da escala ("+raw.scaleMin+")."));
  if(val!=null&&raw.scaleMax!=null&&raw.scaleMax!==""&&val>Number(raw.scaleMax))
    rowErrors.push(csvError(line,"value","Valor acima da escala ("+raw.scaleMax+")."));
  ["date","dueDate","returnDate","deliveredAt","returnedAt"].forEach(field=>{
    if(raw[field]&&!dateOnly(raw[field]))rowErrors.push(csvError(line,field,"Data inválida em "+field+": "+raw[field]));});
  if(raw.sentAt&&!stampOrDate(raw.sentAt))rowErrors.push(csvError(line,"sentAt","Data de envio inválida: "+raw.sentAt));
  ["value","durationMin","intensity","quantity","athletes","numero",
   "scaleMin","scaleMax","alertDays","deliveredQty","returnedQty"].forEach(field=>{
    if(raw[field]!=null&&raw[field]!==""&&numOrNull(
      String(raw[field]).replace(",","."))==null)
      rowErrors.push(csvError(line,field,"Número inválido em "+field+"."));});
  STRUCTURED_VALUE_FIELDS.concat(["attachments","tags","position","court",
    "participants","recurrence","exceptions","fieldUpdatedAt"])
    .forEach(field=>{const v=raw[field];
      if(typeof v==="string"&&/^\s*[\[{]/.test(v)){
        try{raw[field]=JSON.parse(v);}catch{rowErrors.push(csvError(line,field,"JSON inválido em "+field+"."));}}});
  if(typeof raw.tags==="string")raw.tags=raw.tags.split(/[|,]/)
    .map(x=>x.trim()).filter(Boolean);
  ["favourite","archived"].forEach(field=>{
    if(raw[field]!=null&&raw[field]!=="")
      raw[field]=/^(true|sim|1|x)$/i.test(String(raw[field]).trim());});
  ["value","durationMin","intensity","quantity","athletes","numero",
   "scaleMin","scaleMax","versionNo","revision","alertDays",
   "deliveredQty","returnedQty"].forEach(field=>{
    if(typeof raw[field]==="string"&&raw[field]!=="")
      raw[field]=Number(raw[field].replace(",","."));});
  if(Number(raw.returnedQty)>Number(raw.deliveredQty||0)&&raw.deliveredQty!=null&&raw.deliveredQty!=="")
    rowErrors.push(csvError(line,"returnedQty","Devolvido maior que entregue."));
  if(raw.arrivalTime&&!/^\d{1,2}[:h]\d{2}$/.test(String(raw.arrivalTime)))
    rowErrors.push(csvError(line,"arrivalTime","Hora de chegada inválida."));
  raw.id=text(raw.id,100)||((rowCollection||"gestao")+"-csv-"+line);
  raw.kind=text(raw.kind,60)||({development:"teste",library:"documento",
    boards:"diagrama-jogada"}[rowCollection]||rowCollection||"registo");
  if(seenIds.has(rowCollection+":"+raw.id))rowErrors.push(csvError(line,"id","Id duplicado: "+raw.id));
  seenIds.add(rowCollection+":"+raw.id);
  let record=null;
  if(rowCollection==="events"){
    const event=normalizeGestaoEvent({...raw,type:raw.type||raw.kind});
    if(!event||!event.date)rowErrors.push(csvError(line,"date","Evento sem data válida."));
    else record={...event,kind:event.type};
  }else if(rowCollection==="conflicts"){
    record=normalizeGestaoRecord(raw);
  }else record=normalizeGestaoRecord(raw);
  if(!record)rowErrors.push(csvError(line,"id","Registo inválido."));
  if(rowErrors.length){errors.push(...rowErrors);invalidCount++;return;}
  rows.push({...record,collection:rowCollection||collection||"",line});});
return {rows,errors,warnings,valid:errors.length===0,
  validCount:rows.length,invalidCount,total:parsed.rows.length-1,
  collection:collection||"",headers,mapping,delimiter:parsed.delimiter};}
function parseGestaoCsv(textValue,collection){
return parseGestaoCsvPreview(textValue,collection).rows
  .map(({collection:_c,line:_l,...r})=>r);}
return {gestaoCsv,gestaoCsvAll,parseGestaoCsvPreview,parseGestaoCsv};}

export function createGestaoCobertura(deps){
const {normalizeGestao,normalizeEscalao,escalaoEq,recordDate,keyText,pctOf,
gestaoAddDays,gestaoWeekMonday,gestaoOccurrences,gestaoWeekSummary,
gestaoPlannedLoad,gestaoAlerts,availabilityStatusOf,inSel,selectedTeamsOf}=deps;
function gestaoCoverage(store,escalao,today){
const monday=gestaoWeekMonday(today),sunday=gestaoAddDays(monday,6);
const occ=gestaoOccurrences(store,monday,sunday)
  .filter(o=>escalaoEq(o.escalao,escalao)&&(!inSel||inSel(store,o))&&o.status!=="cancelado");
const g=normalizeGestao(store?.gestao);
const sessions=g.sessions.filter(r=>!r.archived&&(!inSel||inSel(store,r))&&escalaoEq(r.escalao,escalao)&&r.date>=monday&&r.date<=sunday&&r.kind!=="microciclo");
const trainings=(store?.treinos||[]).filter(t=>(!inSel||inSel(store,t))&&normalizeEscalao(t.escalao,t.escalao)===escalao&&t.date>=monday&&t.date<=sunday);
const presences=occ.reduce((n,o)=>n+o.counts.presenca.presente+o.counts.presenca.atrasada+o.counts.presenca.ausente+o.counts.presenca.dispensada,0);
const convocadas=occ.reduce((n,o)=>n+o.counts.convocadas,0);
const rpeRows=[...trainings.flatMap(t=>(t.presencas||[]).filter(p=>p.presente)
    .map(p=>({known:Number(p.carga)>0}))),
  ...sessions.flatMap(r=>(r.participants||[])
    .filter(p=>["presente","atrasada"].includes(p.presenca))
    .map(p=>({known:Number(p.rpe)>0})))];
const latestTest=new Map();
g.development.filter(r=>!r.archived&&r.kind==="teste"&&(!inSel||inSel(store,r))&&
  escalaoEq(r.escalao,escalao)&&recordDate(r)).forEach(r=>{
  const k=(r.cipa||keyText(r.nome))+"|"+keyText(r.indicator||r.title);
  if(!latestTest.has(k)||recordDate(r)>=recordDate(latestTest.get(k)))
    latestTest.set(k,r);});
const tests=[...latestTest.values()];
const oldTests=tests.filter(r=>recordDate(r)<gestaoAddDays(today,-90));
const closed=sessions.filter(r=>r.status==="fechado").length;
const planned=gestaoPlannedLoad(store,escalao,monday,sunday);
const avail={disponivel:0,limitada:0,indisponivel:0,"em-retorno":0};
const seenAvail=new Set();
g.availability.filter(r=>!r.archived&&(!inSel||inSel(store,r))&&escalaoEq(r.escalao,escalao))
  .sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)))
  .forEach(r=>{const k=r.cipa||keyText(r.nome);if(seenAvail.has(k))return;
    seenAvail.add(k);const st=availabilityStatusOf(r);
    if(st in avail)avail[st]++;});
const nextGame=gestaoOccurrences(store,today,gestaoAddDays(today,90),
  {includeFap:true}).find(o=>escalaoEq(o.escalao,escalao)&&(!inSel||inSel(store,o))&&
  o.type==="jogo"&&o.status!=="cancelado")||null;
return {eventos:occ.length,sessoesPlaneadas:sessions.length,
  sessoesFechadas:closed,sessoesFechadasPct:pctOf(closed,sessions.length),
  presencasRegistadas:presences,convocadas,
  intencaoDenominador:occ.reduce((n,o)=>n+(o.counts.intencaoDenominador||0),0),
  presencasPct:convocadas?Math.round(100*presences/convocadas):null,
  treinos:trainings.length,
  rpeRegistados:rpeRows.filter(r=>r.known).length,
  rpeDenominador:rpeRows.length,
  rpeEmFalta:rpeRows.filter(r=>!r.known).length,
  testesActuais:tests.length,testesAntigos:oldTests.length,
  testesAntigosPct:pctOf(oldTests.length,tests.length),
  cargaPrevista:planned.plannedLoad,cargaRealizada:planned.actualLoad,
  cargaPrevistaMin:planned.plannedDurationMin,
  cargaRealizadaMin:planned.actualDurationMin,
  sessoesCargaConhecida:planned.knownLoadSessions,
  disponibilidade:avail,proximoJogo:nextGame};}
function gestaoWeeklyReport(store,escalao,today){
const week=gestaoWeekSummary(store,escalao,today,selectedTeamsOf?selectedTeamsOf(store):undefined),cov=gestaoCoverage(store,escalao,today);
const alerts=gestaoAlerts(store,today).filter(a=>a.escalao===escalao);
const g=normalizeGestao(store?.gestao);
const threshold=Number(g.settings?.cargaLimiarSemanal??
  g.settings?.loadThresholdWeekly??2500);
const review=g.communications.filter(r=>!r.archived&&
  r.kind==="revisao-microciclo"&&(!inSel||inSel(store,r))&&escalaoEq(r.escalao,escalao))
  .sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
return ["RELATÓRIO SEMANAL — "+escalao,"Semana "+week.monday+" a "+week.sunday,
"Eventos: "+week.events.length+" · convocadas "+week.convocadas,
"Confirmaram "+week.confirmadas+"/"+week.intencaoDenominador+" · não responderam "+week.naoRespondidas+"/"+week.intencaoDenominador+" · não vêm "+week.naoVem+"/"+week.intencaoDenominador+" (intenção registada; convocadas "+week.convocadas+")",
"Presenças recentes "+week.presencasRecentes+"/"+week.presencaDenominadorRecente+" · ausentes "+week.faltasRecentes+"/"+week.presencaDenominadorRecente+" (justificadas "+week.faltasJustificadasRecentes+" · injustificadas "+week.faltasInjustificadasRecentes+")",
"Disponibilidade registada: limitada "+cov.disponibilidade.limitada+" · indisponível "+cov.disponibilidade.indisponivel+" · em retorno "+cov.disponibilidade["em-retorno"]+" (sem detalhe de saúde)",
"Carga semana: prevista "+cov.cargaPrevista+" ("+cov.cargaPrevistaMin+" min, "+cov.sessoesCargaConhecida+"/"+cov.sessoesPlaneadas+" sessões com carga conhecida) · realizada "+cov.cargaRealizada+" ("+cov.cargaRealizadaMin+" min) · limiar "+threshold,
"Sessões planeadas "+cov.sessoesPlaneadas+" · fechadas "+cov.sessoesFechadas+"/"+cov.sessoesPlaneadas+(cov.sessoesFechadasPct==null?"":" ("+cov.sessoesFechadasPct+"%)"),
"Presenças registadas "+cov.presencasRegistadas+"/"+cov.convocadas+(cov.presencasPct==null?"":" ("+cov.presencasPct+"%)"),
"RPE registado "+cov.rpeRegistados+"/"+cov.rpeDenominador+" · em falta "+cov.rpeEmFalta+"/"+cov.rpeDenominador,
"Testes antigos (>90 dias) "+cov.testesAntigos+"/"+cov.testesActuais+(cov.testesAntigosPct==null?"":" ("+cov.testesAntigosPct+"%)"),
"Próximo jogo: "+(cov.proximoJogo?cov.proximoJogo.date+" "+(cov.proximoJogo.startTime||"")+" · "+cov.proximoJogo.title:"sem jogo registado nos próximos 90 dias"),
review?"Revisão microciclo: "+review.title+" · "+(review.reviewDecision||review.review||""):"Revisão microciclo: sem revisão registada",
"Alertas: "+(alerts.length?alerts.map(a=>a.title+" — "+a.detail).join("; "):"sem alertas"),
"Próximos: "+(week.next.map(o=>o.date+" "+o.title).join("; ")||"sem eventos")].join("\n");}
return {gestaoCoverage,gestaoWeeklyReport};}
