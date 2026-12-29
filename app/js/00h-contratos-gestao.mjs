// @ts-check
// handball_muse modulo 00h-contratos-gestao.mjs (extraido de
// 00-contratos-dados.mjs sem mudar comportamento/API; modulo acima de
// 60 KB). Validacao estrutural da gestao (etapas 1-10). Fabrica com
// dependencias do nucleo (00) para nao criar ciclo de imports nem
// exportar helpers privados; 00 instancia uma vez e expoe via
// HandballContracts.validateGestao/validateGestaoMutation.
export function createGestaoContracts(deps){
const {isObj,isNum,report,finish,mergeReport}=deps;
  // Gestao (etapas 1-10): validacao estrutural de TODAS as coleccoes,
  // conflicts/settings, tipos dos campos estruturados, duplicados e
  // tombstones. Aditiva: campos desconhecidos/futuros sao preservados
  // (warning quando o schema e futuro), nunca apagados nem rejeitados
  // so por existirem. Formas antigas (blocks/frames/attempts em texto)
  // e estruturadas (listas de objectos) sao ambas aceites.
  var GESTAO_COLLECTIONS=["myTeams","sessions","templates","availability","development",
    "library","boards","operation","communications","audit"];
  var GESTAO_DATE=/^\d{4}-\d{2}-\d{2}$/;
  var GESTAO_STAMP=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
  function gestaoIsDate(v){return typeof v==="string"&&GESTAO_DATE.test(v)&&
    !isNaN(Date.parse(v+"T12:00:00"));}
  function gestaoIsStamp(v){return typeof v==="string"&&GESTAO_STAMP.test(v)&&
    !isNaN(Date.parse(v));}
  function validateGestao(input){
    var r=report();
    if(input==null){r.counts={gestao:0};return finish(r);}
    if(!isObj(input)){r.errors.push("gestao: nao e objecto");return finish(r);}
    if(input.version!==undefined&&(!isNum(input.version)||input.version<1))r.errors.push("gestao: versao invalida");
    if(isNum(input.version)&&input.version>1)r.warnings.push("gestao: schema futuro preservado");
    var counts={gestao:Array.isArray(input.events)?input.events.length:0};
    // Tombstones: deletedEvents (eventos) e deletedRecords ("coleccao:id").
    ["deletedEvents","deletedRecords"].forEach(function(k){
      if(input[k]!==undefined&&!isObj(input[k]))r.errors.push("gestao: "+k+" invalido");
      Object.keys(isObj(input[k])?input[k]:{}).forEach(function(id){
        if(!id||!gestaoIsStamp(input[k][id]))
          r.errors.push("gestao: tombstone "+k+" invalido "+id);});});
    var deletedEvents=isObj(input.deletedEvents)?input.deletedEvents:{};
    var deletedRecords=isObj(input.deletedRecords)?input.deletedRecords:{};
    // Settings: objecto; limiares numericos, flags booleanas, carimbos.
    if(input.settings!==undefined){
      if(!isObj(input.settings))r.errors.push("gestao: settings invalido");
      else Object.keys(input.settings).forEach(function(k){
        var v=input.settings[k];
        if(v===undefined||v===null)return;
        if(/At$/.test(k)&&!gestaoIsStamp(v)&&!gestaoIsDate(v))
          r.errors.push("gestao.settings."+k+": carimbo invalido");
        else if(/(limite|limiar|threshold|dias|days|min|max|horas|hours|semanas|weeks|carga|load|rpe)/i.test(k)&&!isNum(v))
          r.errors.push("gestao.settings."+k+": nao e numero");
        else if(/^(activo|ativa|enabled|mostrar|show|incluir|include)/i.test(k)&&typeof v!=="boolean")
          r.errors.push("gestao.settings."+k+": nao e booleano");
        else if(typeof v==="function"||typeof v==="symbol")
          r.errors.push("gestao.settings."+k+": tipo invalido");});}
    // Campos estruturados partilhados por registos/eventos.
    function checkStructured(row,where){
      ["title","kind","season","escalao","teamName","teamEntityId","clubId",
       "status","cipa","nome","objective","phase","restriction","zone",
       "indicator","unit","protocol","category","positions","space",
       "material","attachTo","responsible","size","channel","group",
       "location","transport","meal","lodging","documentType","reviewObjective",
       "reviewDecision","reviewFocus","fapRef","trainingId","eventId","templateId",
       "focusSource","focusGameId","copyKey","sourceId","episodeType",
       "libraryId","playbookId","statRef","teamEntityName","clubName",
       "countryId","countryName","genero","escalaoBase","role",
       "parentId","generatedKind","shareStatus","position","area","testType","direction","conditions"].forEach(function(k){
        if(row[k]!==undefined&&row[k]!==null&&typeof row[k]!=="string")
          r.errors.push(where+"."+k+": nao e texto");});
      ["notes","description","message","review"].forEach(function(k){
        if(row[k]!==undefined&&row[k]!==null&&typeof row[k]!=="string")
          r.errors.push(where+"."+k+": nao e texto");});
      ["durationMin","intensity","quantity","athletes","numero","alertDays",
       "deliveredQty","returnedQty","scaleMin",
       "scaleMax","versionNo","revision","focusSample","weekdayOffset"].forEach(function(k){
        if(row[k]!==undefined&&row[k]!==null&&!isNum(row[k]))
          r.errors.push(where+"."+k+": nao e numero");});
      if(isNum(row.intensity)&&(row.intensity<0||row.intensity>10))
        r.errors.push(where+".intensity: fora de 0-10");
      if(row.value!==undefined&&row.value!==null&&!isNum(row.value))
        r.errors.push(where+".value: nao e numero");
      ["favourite","archived","cancelled","primary"].forEach(function(k){
        if(row[k]!==undefined&&typeof row[k]!=="boolean")
          r.errors.push(where+"."+k+": nao e booleano");});
      ["date","dueDate","returnDate","reviewDate","deliveredAt","returnedAt","start","end","startDate","endDate"].forEach(function(k){
        if(row[k]!==undefined&&row[k]!==""&&row[k]!==null&&!gestaoIsDate(row[k]))
          r.errors.push(where+"."+k+": data invalida");});
      ["createdAt","updatedAt","parentUpdatedAt"].forEach(function(k){
        if(row[k]!==undefined&&row[k]!==""&&row[k]!==null&&!gestaoIsStamp(row[k]))
          r.errors.push(where+"."+k+": carimbo invalido");});
      // sentAt (comunicacao): data ou carimbo ISO; registo de envio sem
      // sentAt e aviso visivel, nao leitura inventada de "enviado".
      if(row.sentAt!==undefined&&row.sentAt!==""&&row.sentAt!==null&&
         !gestaoIsStamp(row.sentAt)&&!gestaoIsDate(row.sentAt))
        r.errors.push(where+".sentAt: data/carimbo invalido");
      if((row.kind==="registo-envio"||row.status==="enviado")&&!row.sentAt)
        r.warnings.push(where+": enviado sem sentAt");
      ["emergencyContact","contactoEmergencia","documentNumber",
       "numeroDocumento"].forEach(function(k){
        if(row[k]!==undefined&&row[k]!==null&&row[k]!=="")
          r.warnings.push(where+"."+k+": campo sensivel ignorado/fora de exportacoes");});
      if(isNum(row.deliveredQty)&&isNum(row.returnedQty)&&
         row.returnedQty>row.deliveredQty)
        r.errors.push(where+".returnedQty: maior que deliveredQty");
      if(row.arrivalTime&&!/^\d{2}:\d{2}$/.test(String(row.arrivalTime)))
        r.errors.push(where+".arrivalTime: hora invalida");
      if(row.url!==undefined&&row.url!==""&&row.url!==null&&
         (typeof row.url!=="string"||!/^https:\/\//i.test(row.url)))
        r.errors.push(where+".url: nao e URL HTTPS");
      if(row.tags!==undefined&&row.tags!==null&&typeof row.tags!=="string"&&
         !(Array.isArray(row.tags)&&row.tags.every(function(t){return typeof t==="string";})))
        r.errors.push(where+".tags: lista de texto invalida");
      // blocks/frames/attempts/checklist/items: texto antigo OU lista
      // estruturada de objectos/texto; itens com tipos conferidos.
      ["blocks","frames","attempts","checklist","items","blocksData",
       "attemptsData","checklistItems","packageItems","links","participants","formData"].forEach(function(k){
        var v=row[k];if(v===undefined||v===null||typeof v==="string")return;
        if(!Array.isArray(v)){r.errors.push(where+"."+k+": nao e texto nem lista");return;}
        v.forEach(function(item,j){
          if(typeof item==="string")return;
          if(!isObj(item)){r.errors.push(where+"."+k+"["+j+"]: item invalido");return;}
          ["durationMin","minutes","minutos","intensity","intensidade",
           "series","reps","x","y","value","valor"].forEach(function(nk){
            if(item[nk]!==undefined&&item[nk]!==null&&!isNum(item[nk]))
              r.errors.push(where+"."+k+"["+j+"]."+nk+": nao e numero");});
          ["done","checked","feito","concluido"].forEach(function(bk){
            if(item[bk]!==undefined&&typeof item[bk]!=="boolean")
              r.errors.push(where+"."+k+"["+j+"]."+bk+": nao e booleano");});
          ["title","label","nome","name","kind","type","estado","status"].forEach(function(sk){
            if(item[sk]!==undefined&&item[sk]!==null&&typeof item[sk]!=="string")
              r.errors.push(where+"."+k+"["+j+"]."+sk+": nao e texto");});});});
      ["planned","actual","boardData","equipmentState","court"].forEach(function(k){
        var v=row[k];if(v===undefined||v===null||typeof v==="string")return;
        if(!isObj(v)&&!Array.isArray(v))
          r.errors.push(where+"."+k+": nao e objecto/lista estruturada");});
      if(row.fieldUpdatedAt!==undefined&&row.fieldUpdatedAt!==null){
        if(!isObj(row.fieldUpdatedAt))
          r.errors.push(where+".fieldUpdatedAt: nao e objecto");
        else Object.keys(row.fieldUpdatedAt).forEach(function(k){
          if(!gestaoIsStamp(row.fieldUpdatedAt[k]))
            r.errors.push(where+".fieldUpdatedAt."+k+": carimbo invalido");});}
      if(row.videoUrl&&!/^https:\/\//i.test(String(row.videoUrl)))
        r.errors.push(where+".videoUrl: nao e URL HTTPS");
      if(row.imageUrl&&!/^https:\/\//i.test(String(row.imageUrl)))
        r.errors.push(where+".imageUrl: nao e URL HTTPS");
      if(row.genero&&["feminino","masculino","misto"].indexOf(row.genero)<0)
        r.errors.push(where+".genero: invalido");
      if(row.role&&["principal","adjunto","preparador","analista","outra"].indexOf(row.role)<0)
        r.errors.push(where+".role: funcao invalida");
      if(row.direction&&["min","max"].indexOf(row.direction)<0)
        r.errors.push(where+".direction: nao e min/max");
      if(row.attachments!==undefined&&row.attachments!==null){
        if(!Array.isArray(row.attachments))r.errors.push(where+".attachments: nao e lista");
        else row.attachments.forEach(function(a,j){
          if(!isObj(a)||typeof a.name!=="string"||
             (a.url&&!/^https:\/\//i.test(String(a.url))))
            r.errors.push(where+".attachments["+j+"]: anexo invalido");});}
    }
    // Eventos de agenda/convocatoria.
    if(input.events!==undefined&&!Array.isArray(input.events))r.errors.push("gestao: eventos invalidos");
    var ids={},types=["treino","jogo","reuniao","viagem","teste","outro"];
    (Array.isArray(input.events)?input.events:[]).forEach(function(e,i){
      var where="gestao.eventos["+i+"]";
      if(!isObj(e)||!e.id||typeof e.id!=="string"){r.errors.push(where+": invalido");return;}
      if(ids[e.id])r.errors.push("gestao: duplicado "+e.id);ids[e.id]=1;
      if(types.indexOf(e.type)<0||!gestaoIsDate(e.date||"")||!e.escalao||!e.teamName)
        r.errors.push(where+": tipo/data/equipa invalido");
      ["startTime","endTime","arrivalTime"].forEach(function(k){
        if(e[k]&&!/^\d{2}:\d{2}$/.test(String(e[k])))
          r.errors.push(where+"."+k+": hora invalida");});
      if(e.recurrence!==undefined&&e.recurrence!==null){
        var rec=e.recurrence;
        if(!isObj(rec)||rec.freq!=="semanal"||
           (rec.interval!==undefined&&(!isNum(rec.interval)||rec.interval<1))||
           (rec.weekdays!==undefined&&!(Array.isArray(rec.weekdays)&&
             rec.weekdays.every(function(d){return isNum(d)&&d>=0&&d<=6;})))||
           (rec.until&&!gestaoIsDate(rec.until)))
          r.errors.push(where+".recurrence: recorrencia invalida");}
      if(e.exceptions!==undefined&&e.exceptions!==null){
        if(!isObj(e.exceptions))r.errors.push(where+".exceptions: nao e objecto");
        else Object.keys(e.exceptions).forEach(function(day){
          var ex=e.exceptions[day];
          if(!gestaoIsDate(day)||!isObj(ex)||
             (ex.cancelled!==undefined&&typeof ex.cancelled!=="boolean")||
             (ex.participants!==undefined&&ex.participants!==null&&!Array.isArray(ex.participants))||
             (ex.overrides!==undefined&&!isObj(ex.overrides)))
            r.errors.push(where+".exceptions["+day+"]: excepcao invalida");
          else if(isObj(ex.overrides)){
            var ov=ex.overrides;
            ["title","type","teamName","escalao","season","clubId","clubName",
             "teamEntityId","teamEntityName","countryId","countryName","genero","escalaoBase","role",
             "fapRef","trainingId","location","transport","meal","lodging","material","notes","status"]
             .forEach(function(k){if(ov[k]!==undefined&&ov[k]!==null&&typeof ov[k]!=="string")
               r.errors.push(where+".exceptions["+day+"].overrides."+k+": nao e texto");});
            if(ov.date&&!gestaoIsDate(ov.date))
              r.errors.push(where+".exceptions["+day+"].overrides.date: data invalida");
            if(ov.tags!==undefined&&!Array.isArray(ov.tags)&&typeof ov.tags!=="string")
              r.errors.push(where+".exceptions["+day+"].overrides.tags: invalido");
            if(ov.attachments!==undefined&&!Array.isArray(ov.attachments))
              r.errors.push(where+".exceptions["+day+"].overrides.attachments: nao e lista");}});}
      checkStructured(e,where);
      if(e.participants!==undefined&&!Array.isArray(e.participants))r.errors.push("gestao: participantes invalidos");
      var seenAthlete={};
      (Array.isArray(e.participants)?e.participants:[]).forEach(function(p){
        if(!isObj(p)||!p.nome||["nao-respondeu","confirmou","nao-vem","sem-registo"].indexOf(p.intencao)<0||
          ["por-registar","presente","atrasada","ausente","dispensada"].indexOf(p.presenca)<0||
          (p.convocada!==undefined&&typeof p.convocada!=="boolean")||
          (p.motivo!==undefined&&p.motivo!==null&&typeof p.motivo!=="string")||
          (p.motivoTipo!==undefined&&["","justificada","injustificada","lesao","doenca","escola","trabalho","outro"].indexOf(p.motivoTipo)<0)||
          (p.justificada!==undefined&&p.justificada!==null&&typeof p.justificada!=="boolean")||
          (p.minutos!==undefined&&p.minutos!==null&&!isNum(p.minutos))||
          (p.rpe!==undefined&&p.rpe!==null&&(!isNum(p.rpe)||p.rpe<1||p.rpe>10))||
          (p.numero!==undefined&&p.numero!==null&&!isNum(p.numero)))
          r.errors.push("gestao: participante invalido");
        var key=p&&(p.cipa?"cipa:"+p.cipa:"num:"+(p.numero??"")+":"+String(p.nome||"").toLowerCase());
        if(key&&seenAthlete[key])r.warnings.push("gestao: participante duplicado em "+e.id);
        if(key)seenAthlete[key]=1;});
      if(deletedEvents[e.id]&&!(String(e.updatedAt||"")>String(deletedEvents[e.id])))
        r.errors.push("gestao: tombstone vivo "+e.id);});
    // Coleccoes de registos (sessoes..auditoria): id unico por coleccao,
    // tombstone deletedRecords, tipos estruturados.
    GESTAO_COLLECTIONS.forEach(function(name){
      var rows=input[name];
      counts[name]=Array.isArray(rows)?rows.length:0;
      if(rows!==undefined&&!Array.isArray(rows)){
        r.errors.push("gestao."+name+": nao e lista");return;}
      var seen={};
      (Array.isArray(rows)?rows:[]).forEach(function(row,i){
        var where="gestao."+name+"["+i+"]";
        if(!isObj(row)||!row.id||typeof row.id!=="string"){
          r.errors.push(where+": registo sem id");return;}
        if(seen[row.id])r.errors.push("gestao."+name+": duplicado "+row.id);
        seen[row.id]=1;
        checkStructured(row,where);
        var tomb=deletedRecords[name+":"+row.id];
        if(tomb&&!(String(row.updatedAt||"")>String(tomb)))
          r.errors.push("gestao."+name+": tombstone vivo "+row.id);});});
    // Conflicts (sincronizacao): lista de registos ou mapa id->conflito.
    if(input.conflicts!==undefined&&input.conflicts!==null){
      var conflictRows=Array.isArray(input.conflicts)?input.conflicts:
        isObj(input.conflicts)?Object.keys(input.conflicts).map(function(k){
          var v=input.conflicts[k];return isObj(v)?Object.assign({id:v.id||k},v):v;}):null;
      if(!conflictRows)r.errors.push("gestao.conflicts: nao e lista nem objecto");
      else{
        counts.conflicts=conflictRows.length;
        var seenConflict={};
        conflictRows.forEach(function(row,i){
          var where="gestao.conflicts["+i+"]";
          if(!isObj(row)||!row.id){r.errors.push(where+": conflito sem id");return;}
          if(seenConflict[row.id])r.errors.push("gestao.conflicts: duplicado "+row.id);
          seenConflict[row.id]=1;
          ["collection","recordId","eventId","field","title","escalao",
           "season","status","resolution"].forEach(function(k){
            if(row[k]!==undefined&&row[k]!==null&&typeof row[k]!=="string")
              r.errors.push(where+"."+k+": nao e texto");});
          if(row.collection&&GESTAO_COLLECTIONS.indexOf(row.collection)<0&&
             row.collection!=="events")
            r.warnings.push(where+": coleccao desconhecida "+row.collection);
          ["createdAt","updatedAt","resolvedAt","detectedAt",
           "parentUpdatedAt","localUpdatedAt","remoteUpdatedAt"].forEach(function(k){
            if(row[k]&&!gestaoIsStamp(row[k])&&!gestaoIsDate(row[k]))
              r.errors.push(where+"."+k+": carimbo invalido");});});}}
    r.counts=counts;return finish(r);
  }
  function validateGestaoMutation(store){
    var r=report();if(!isObj(store)){r.errors.push("gestao: store invalida");return finish(r);}
    mergeReport(r,validateGestao(store.gestao));return finish(r);
  }
return {validateGestao,validateGestaoMutation};
}
