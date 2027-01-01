// @ts-check
import { createGestaoContracts } from "./00h-contratos-gestao.mjs?v=v8.173.0";
  var SCHEMA_VERSION=1;
  var ENTITIES=["jogo","evento","atleta","treino","store","sync","video","playbook","recuperacao","coachOs","organizacao","gestao"];
  var DATABASE_SCHEMA="handball_muse_database";
  var DATABASE_VERSION=2;
  var STORAGE_VERSION=2;
  var SYNC_MANIFEST_SCHEMA="handball_muse_manifesto";
  var SYNC_FRAGMENT_SCHEMA="handball_muse_fragmento";
  var SYNC_VERSION=1;
  var POSTGAME_VERSION=1;
  var SYNC_REQUIRED_KINDS=["atletas","fap","treinos","meta"];
  var HEX64=/^[0-9a-f]{64}$/;
  var RESULTADOS=["Golo","Defesa","Fora / Poste","Perda Bola","Falha Técnica","Falta Sofrida","Roubo Sofrido","Bloco Sofrido","Bloco","Roubo Feito","7m","Advertência","Exclusão 2'","Time-out","Desqualificação"];
  var SITUACOES=["Igualdade","Superioridade","Inferioridade","7x6"];
  var ORIGENS=["app","drive","fap","sheets","manual","teste","importado","desconhecida"];
  function isObj(x){return !!x&&typeof x==="object"&&!Array.isArray(x);}
  function orgLen(o,k){return isObj(o)&&Array.isArray(o[k])?o[k].length:0;}
  function orgCounts(o){return {paises:orgLen(o,"countries"),clubes:orgLen(o,"clubs"),equipasOrganizacao:orgLen(o,"teams"),memberships:orgLen(o,"memberships"),competicoes:orgLen(o,"competitions"),fases:orgLen(o,"phases"),participacoes:orgLen(o,"participations")};}
  function isNum(x){return typeof x==="number"&&isFinite(x);}
  function clone(x){return x==null?x:JSON.parse(JSON.stringify(x));}
  function future(x){return isObj(x)&&isNum(x.schemaVersion)&&x.schemaVersion>SCHEMA_VERSION;}
  function nivel(score){return score>=0.85?"alta":score>=0.6?"media":"baixa";}
  function origemValida(o){return ORIGENS.indexOf(o)>=0?o:"desconhecida";}
  function report(){return {ok:true,errors:[],warnings:[]};}
  function err(r,m){r.errors.push(m);}
  function warn(r,m){r.warnings.push(m);}
  function finish(r){r.ok=r.errors.length===0;return r;}
  function checkSchema(r,x,label){
    if(!isObj(x)){err(r,label+": nao e objecto");return false;}
    if(x.schemaVersion!==undefined&&(!isNum(x.schemaVersion)||x.schemaVersion<0))
      err(r,label+": schemaVersion invalida");
    if(future(x))warn(r,label+": schema futuro v"+x.schemaVersion+" preservado sem migrar");
    if(x.origem!==undefined&&ORIGENS.indexOf(x.origem)<0)
      warn(r,label+": origem desconhecida '"+x.origem+"'");
    if(x.confiancaScore!==undefined&&(!isNum(x.confiancaScore)||x.confiancaScore<0||x.confiancaScore>1))
      err(r,label+": confiancaScore fora de 0-1");
    return true;
  }
  function validateEvent(e){
    var r=report(); if(!checkSchema(r,e,"evento"))return finish(r);
    if(e.equipa!==undefined&&["MinhaEquipa","Adversário"].indexOf(e.equipa)<0)
      err(r,"evento: equipa invalida");
    if(e.resultado!==undefined&&RESULTADOS.indexOf(e.resultado)<0)
      warn(r,"evento: resultado nao catalogado '"+e.resultado+"'");
    if(e.situacao!==undefined&&e.situacao!==""&&SITUACOES.indexOf(e.situacao)<0)
      warn(r,"evento: situacao nao catalogada '"+e.situacao+"'");
    // Destino v8.160.0: zonaBaliza 1-9/legado so Golo/Defesa;
    // destinoBaliza poste/fora so Fora/Poste (avisos, sem apagar).
    var ZB=/^([1-9]|(Alto|Meio|Baixo) (Esq|Centro|Dir))$/;
    var DB=/^(poste(-esquerdo|-direito)?|trave|fora(-esquerda|-direita|-cima)?)$/;
    if(e.zonaBaliza!=null&&e.zonaBaliza!==""){
      if(!ZB.test(String(e.zonaBaliza)))warn(r,"evento: zonaBaliza nao catalogada '"+e.zonaBaliza+"'");
      else if(["Golo","Defesa"].indexOf(e.resultado)<0)warn(r,"evento: zonaBaliza fora de Golo/Defesa");}
    if(e.destinoBaliza!=null&&e.destinoBaliza!==""){
      if(!DB.test(e.destinoBaliza))warn(r,"evento: destinoBaliza nao catalogado '"+e.destinoBaliza+"'");
      else if(e.resultado!=="Fora / Poste")warn(r,"evento: destinoBaliza fora de Fora / Poste");}
    if(e.t!==undefined&&(!isNum(e.t)||e.t<0))err(r,"evento: tempo invalido");
    if(e.realElapsed!=null&&Number(e.realElapsed)<0)err(r,"evento: realElapsed invalido");
    if(e.recordedAt!=null&&!/^\d{4}-\d{2}-\d{2}T/.test(e.recordedAt))err(r,"evento: recordedAt invalido");
    if(e.parte!==undefined&&[1,2].indexOf(e.parte)<0)warn(r,"evento: parte fora de 1-2");
    if(e.numero!==undefined&&e.numero!==null&&(!isNum(Number(e.numero))||Number(e.numero)<0))
      err(r,"evento: numero invalido");
    if(!e.id)warn(r,"evento: sem id estavel");
    if(!e.jogadora&&e.numero==null&&!e.cipa)warn(r,"evento: sem jogadora/numero/CIPA");
    return finish(r);
  }
  function validateGame(g){
    var r=report(); if(!checkSchema(r,g,"jogo"))return finish(r);
    if(!g.id)err(r,"jogo: sem id");
    if(g.date!==undefined&&g.date&&!/^\d{4}-\d{2}-\d{2}/.test(String(g.date)))
      warn(r,"jogo: data fora de AAAA-MM-DD");
    if(g.events!==undefined&&!Array.isArray(g.events))err(r,"jogo: events nao e lista");
    if(g.rosters!==undefined&&!isObj(g.rosters))err(r,"jogo: rosters nao e objecto");
    var ids={};
    (Array.isArray(g.events)?g.events:[]).forEach(function(e,i){
      var er=validateEvent(e);
      er.errors.forEach(function(m){err(r,"jogo.eventos["+i+"] "+m);});
      er.warnings.forEach(function(m){warn(r,"jogo.eventos["+i+"] "+m);});
      if(e&&e.id){if(ids[e.id])err(r,"jogo: evento duplicado "+e.id);ids[e.id]=1;}
    });
    if(!g.season||!g.escalao||g.escalao==="Escalão desconhecido")warn(r,"jogo: classificacao epoca/escalao incompleta");
    return finish(r);
  }

  function validateRealtimeEvent(e){
    var r=validateEvent(e);
    if(!isObj(e))return r;
    if(!e.id)err(r,"evento tempo real: sem id");
    if(["MinhaEquipa","Adversário"].indexOf(e.equipa)<0)
      err(r,"evento tempo real: equipa obrigatoria");
    if(!e.resultado)err(r,"evento tempo real: resultado obrigatorio");
    if(e.t===undefined||e.t===null||!isNum(e.t)||e.t<0||e.t>3600)
      err(r,"evento tempo real: tempo fora de 0-3600");
    if([1,2].indexOf(e.parte)<0)err(r,"evento tempo real: parte obrigatoria 1-2");
    if(e.videoSegundo!==undefined&&e.videoSegundo!==null&&
       (!isNum(Number(e.videoSegundo))||Number(e.videoSegundo)<0))
      err(r,"evento tempo real: videoSegundo invalido");
    if(e.resultado!=="Time-out"&&e.numero==null&&!e.jogadora&&!e.cipa)
      err(r,"evento tempo real: jogadora obrigatoria");
    return finish(r);
  }
  function validateRoster(roster,label){
    var r=report(),where=label||"plantel";
    if(!Array.isArray(roster)){err(r,where+": nao e lista");return finish(r);}
    var nums={},cipas={};
    roster.forEach(function(pl,i){
      var at=where+"["+i+"]";
      if(!Array.isArray(pl)||pl.length<2){err(r,at+": linha invalida");return;}
      var numero=Number(pl[0]);
      if(!Number.isInteger(numero)||numero<0||numero>999)
        err(r,at+": numero invalido");
      else if(nums[numero])err(r,where+": numero duplicado "+numero);
      nums[numero]=1;
      if(!String(pl[1]||"").trim())err(r,at+": nome em falta");
      if(pl[2]!==undefined&&pl[2]!==null&&String(pl[2]).trim()){
        var cipa=String(pl[2]);
        if(cipas[cipa])err(r,where+": CIPA duplicado");
        cipas[cipa]=1;
      }
    });
    if(roster.length>16)warn(r,where+": mais de 16 atletas");
    return finish(r);
  }
  function validateCourtState(g){
    var r=report();
    if(!isObj(g)){err(r,"campo: jogo invalido");return finish(r);}
    if(g.rosters!==undefined&&!isObj(g.rosters))err(r,"campo: planteis invalidos");
    ["MinhaEquipa","Adversário"].forEach(function(team){
      var roster=isObj(g.rosters)?g.rosters[team]:undefined;
      if(roster!==undefined)mergeReport(r,validateRoster(roster,"plantel "+team));
      var keys=new Set((Array.isArray(roster)?roster:[]).map(function(pl){
        return String(pl&&pl[2]||pl&&pl[1]||"");
      }));
      var selected=isObj(g.onCourtByTeam)&&Array.isArray(g.onCourtByTeam[team])
        ?g.onCourtByTeam[team]:[];
      if(selected.length>7)err(r,"campo "+team+": mais de 7 em campo");
      var seen={};
      selected.forEach(function(key){
        key=String(key);
        if(seen[key])err(r,"campo "+team+": atleta duplicada em campo");
        seen[key]=1;
        if(keys.size&&!keys.has(key))
          err(r,"campo "+team+": atleta fora do plantel");
      });
      var minutes=isObj(g.minutesByCourt)&&isObj(g.minutesByCourt[team])
        ?g.minutesByCourt[team]:{};
      Object.entries(minutes).forEach(function(pair){
        if(!isNum(Number(pair[1]))||Number(pair[1])<0||Number(pair[1])>3600)
          err(r,"minutos "+team+": valor invalido");
      });
    });
    if(g.minutesByCipa!==undefined&&!isObj(g.minutesByCipa))
      err(r,"minutos: minutesByCipa invalido");
    Object.values(isObj(g.minutesByCipa)?g.minutesByCipa:{}).forEach(function(v){
      if(!isNum(Number(v))||Number(v)<0||Number(v)>3600)
        err(r,"minutos: valor legado invalido");
    });
    if(Array.isArray(g.lineupStints))g.lineupStints.forEach(function(st,i){
      if(!isObj(st)||["MinhaEquipa","Adversário"].indexOf(st.equipa)<0||
         !Array.isArray(st.jogadoras)||st.jogadoras.length>7)
        err(r,"lineupStints["+i+"]: periodo invalido");
    });
    return finish(r);
  }
  function validateGameMutation(g,focus){
    var r=report();
    if(!isObj(g)){err(r,"mutacao: jogo invalido");return finish(r);}
    if(!g.id)err(r,"mutacao: jogo sem id");
    if(g.events!==undefined&&!Array.isArray(g.events))err(r,"mutacao: eventos invalidos");
    var ids={};
    (Array.isArray(g.events)?g.events:[]).forEach(function(e,i){
      if(e&&e.id){if(ids[e.id])err(r,"mutacao: evento duplicado "+e.id);ids[e.id]=1;}
      if(focus&&focus.eventId&&e&&String(e.id)===String(focus.eventId))
        mergeReport(r,validateRealtimeEvent(e));
      else if(e&&typeof e==="object"){
        var er=validateEvent(e);
        er.errors.forEach(function(m){err(r,"mutacao.eventos["+i+"] "+m);});
      }else err(r,"mutacao.eventos["+i+"]: nao e objecto");
    });
    if(focus&&focus.eventId&&!ids[focus.eventId])
      err(r,"mutacao: evento focado desapareceu");
    mergeReport(r,validateCourtState(g));
    return finish(r);
  }
  function validateClockLifecycle(g){
    var r=report();
    if(!isObj(g)){err(r,"relogio: jogo invalido");return finish(r);}
    if(g.part!==undefined&&[1,2].indexOf(Number(g.part))<0)
      err(r,"relogio: parte fora de 1-2");
    if(g.clockElapsed!==undefined&&g.clockElapsed!==null&&
       (!isNum(Number(g.clockElapsed))||Number(g.clockElapsed)<0||Number(g.clockElapsed)>1800))
      err(r,"relogio: clockElapsed fora de 0-1800");
    ["clockStart","clockHeartbeatAt","realStartedAt","realEndedAt"].forEach(function(k){
      if(g[k]!==undefined&&g[k]!==null&&(!isNum(Number(g[k]))||Number(g[k])<0))
        err(r,"relogio: "+k+" invalido");
    });
    if(g.realStartedAt&&g.realEndedAt&&Number(g.realEndedAt)<Number(g.realStartedAt))
      err(r,"relogio: realEndedAt anterior a realStartedAt");
    if(g.realTimeline!==undefined&&(!Array.isArray(g.realTimeline)||
       g.realTimeline.some(function(x){return !isObj(x)||
        ["inicio","pausa","retoma","time-out","fim-parte","inicio-parte2",
         "fim-jogo"].indexOf(x.kind)<0||Number(x.realElapsed)<0;})))
      err(r,"relogio: realTimeline invalida");
    if(g.clockStart&&g.clockHeartbeatAt&&Number(g.clockHeartbeatAt)<Number(g.clockStart))
      warn(r,"relogio: batimento anterior ao arranque");
    if(g.finished&&g.clockStart)
      err(r,"ciclo: jogo terminado com relogio a correr");
    ["finished","_clockStarted","clockRecoveredPaused","teste","isTest","analiseVideo"].forEach(function(k){
      if(g[k]!==undefined&&typeof g[k]!=="boolean")
        warn(r,"ciclo: "+k+" nao booleano");
    });
    return finish(r);
  }
  function validateReconciliationState(g){
    var r=report();
    if(!isObj(g)){err(r,"reconciliacao: jogo invalido");return finish(r);}
    if(g.reconciliacao===undefined||g.reconciliacao===null)return finish(r);
    if(!isObj(g.reconciliacao)){err(r,"reconciliacao: estado invalido");return finish(r);}
    if(g.reconciliacao.decisoes!==undefined&&!Array.isArray(g.reconciliacao.decisoes))
      err(r,"reconciliacao: decisoes nao e lista");
    var ids={};
    (Array.isArray(g.reconciliacao.decisoes)?g.reconciliacao.decisoes:[]).forEach(function(d,i){
      if(!isObj(d)||!d.id){err(r,"reconciliacao.decisoes["+i+"]: sem id");return;}
      if(ids[d.id])err(r,"reconciliacao: decisao duplicada "+d.id);
      ids[d.id]=1;
      if(d.addedEventIds!==undefined&&!Array.isArray(d.addedEventIds))
        err(r,"reconciliacao.decisoes["+i+"]: addedEventIds invalido");
      if(d.changed!==undefined&&!Array.isArray(d.changed))
        err(r,"reconciliacao.decisoes["+i+"]: changed invalido");
    });
    return finish(r);
  }
  function validateAthleteMutation(store,cipaKey){
    var r=report();
    if(!isObj(store)){err(r,"atleta: store invalida");return finish(r);}
    if(store.atletas!==undefined&&!isObj(store.atletas))
      err(r,"atleta: atletas invalido");
    if(store.deletedAtletas!==undefined&&!isObj(store.deletedAtletas))
      err(r,"atleta: deletedAtletas invalido");
    var key=cipaKey==null?null:String(cipaKey);
    if(key){
      var athlete=isObj(store.atletas)?store.atletas[key]:undefined;
      if(athlete!==undefined)mergeReport(r,validateAthlete(athlete,key),"atleta");
      if(athlete!==undefined&&isObj(store.deletedAtletas)&&store.deletedAtletas[key])
        err(r,"atleta: presente e com tombstone ao mesmo tempo");
    }
    return finish(r);
  }
  function validatePostgameMutation(store,gameId){
    var r=report();
    if(!isObj(store)){err(r,"posjogo: store invalida");return finish(r);}
    mergeReport(r,validatePostgameMetadata(store.posjogo));
    if(gameId&&isObj(store.posjogo)&&isObj(store.posjogo.games)&&
       store.posjogo.games[gameId]!==undefined)
      mergeReport(r,validateVideoGameMetadata(
        store.posjogo.games[gameId],"posjogo.jogo"));
    return finish(r);
  }
  function validateStoreMutation(store,focus){
    var r=report(),f=isObj(focus)?focus:{};
    if(!isObj(store)){err(r,"store: nao e objecto");return finish(r);}
    if(store.games!==undefined&&!Array.isArray(store.games))
      err(r,"store: games nao e lista");
    var gameIds={};
    (Array.isArray(store.games)?store.games:[]).forEach(function(g,i){
      if(!isObj(g)||!String(g.id||"")){err(r,"store.jogos["+i+"]: jogo invalido");return;}
      if(gameIds[String(g.id)])err(r,"store: jogo duplicado ("+g.id+")");
      gameIds[String(g.id)]=1;
      if(g.events!==undefined&&!Array.isArray(g.events))
        err(r,"store.jogo "+g.id+": events nao e lista");
      mergeReport(r,validateClockLifecycle(g),"store.jogo "+g.id);
      mergeReport(r,validateReconciliationState(g),"store.jogo "+g.id);
    });
    ["atletas","deletedGames","deletedAtletas","deletedTreinos"].forEach(function(k){
      if(store[k]!==undefined&&!isObj(store[k]))err(r,"store: "+k+" invalido");
    });
    ["treinos","equipas","plays","dashboardTiles"].forEach(function(k){
      if(store[k]!==undefined&&!Array.isArray(store[k]))err(r,"store: "+k+" invalido");
    });
    if(store.current!=null&&Array.isArray(store.games)&&store.games.length&&
       !gameIds[String(store.current)])
      err(r,"store: current sem jogo correspondente");
    if(store.activeGameId!=null){
      var active=(Array.isArray(store.games)?store.games:[]).find(function(g){
        return String(g&&g.id)===String(store.activeGameId);});
      if(!active)err(r,"store: activeGameId sem jogo correspondente");
      else if(active.finished)err(r,"store: jogo activo terminado");
    }
    Object.entries(isObj(store.atletas)?store.atletas:{}).forEach(function(pair){
      mergeReport(r,validateAthlete(pair[1],pair[0]),"store.atletas."+pair[0]);
      if(isObj(store.deletedAtletas)&&store.deletedAtletas[pair[0]])
        err(r,"store.atletas."+pair[0]+": presente e com tombstone");
    });
    (Array.isArray(store.treinos)?store.treinos:[]).forEach(function(t,i){
      mergeReport(r,validateTraining(t),"store.treinos["+i+"]");
    });
    if(store.fap!==undefined&&store.fap!==null&&!isObj(store.fap))
      err(r,"store: bloco FAP invalido");
    mergeReport(r,validatePostgameMetadata(store.posjogo));
    mergeReport(r,validatePlaybook(store.playbook));
    mergeReport(r,validateRecovery(store.recuperacao));
    mergeReport(r,validateCoachOsPrefs(store.coachOs));
    mergeReport(r,validateOrganization(store.organizacao));
    mergeReport(r,validateGestao(store.gestao));
    if(f.gameId&&!gameIds[String(f.gameId)])
      err(r,"store: jogo focado desapareceu ("+f.gameId+")");
    if(f.athleteKey)mergeReport(r,validateAthleteMutation(store,f.athleteKey));
    if(f.postgameGameId)mergeReport(r,validatePostgameMutation(store,f.postgameGameId));
    r.counts={jogos:Array.isArray(store.games)?store.games.length:0,
      eventos:(Array.isArray(store.games)?store.games:[]).reduce(function(n,g){
        return n+((g&&g.events&&g.events.length)||0);},0),
      atletas:Object.keys(isObj(store.atletas)?store.atletas:{}).length,
      treinos:Array.isArray(store.treinos)?store.treinos.length:0,
      posjogoJogos:Object.keys(isObj(store.posjogo&&store.posjogo.games)?store.posjogo.games:{}).length,
      jogadas:Array.isArray(store.playbook&&store.playbook.plays)?store.playbook.plays.length:0,
      recuperacao:Array.isArray(store.recuperacao&&store.recuperacao.records)?store.recuperacao.records.length:0,coachOs:coachOsFilled(store.coachOs),gestao:Array.isArray(store.gestao&&store.gestao.events)?store.gestao.events.length:0,...orgCounts(store.organizacao)};
    return finish(r);
  }
  function validateAthlete(a,cipaKey){
    var r=report(); if(!checkSchema(r,a,"atleta"))return finish(r);
    var cipa=a.cipa||cipaKey;
    if(!cipa)warn(r,"atleta: sem CIPA");
    if(cipa&&cipaKey&&String(cipa)!==String(cipaKey))err(r,"atleta: CIPA difere da chave");
    if(a.inscricoes!==undefined&&!Array.isArray(a.inscricoes))err(r,"atleta: inscricoes nao e lista");
    if(a.anoNascimento!==undefined&&a.anoNascimento&&!/^\d{4}$/.test(String(a.anoNascimento)))
      warn(r,"atleta: anoNascimento fora de AAAA");
    return finish(r);
  }
  function validateTraining(t){
    var r=report(); if(!checkSchema(r,t,"treino"))return finish(r);
    if(!t.id)err(r,"treino: sem id");
    if(!t.date)warn(r,"treino: sem data");
    if(t.presencas!==undefined&&!Array.isArray(t.presencas))err(r,"treino: presencas nao e lista");
    (Array.isArray(t.presencas)?t.presencas:[]).forEach(function(p,i){
      if(!isObj(p)){err(r,"treino.presencas["+i+"]: nao e objecto");return;}
      if(p.carga!==undefined&&p.carga!==null&&(!isNum(Number(p.carga))||Number(p.carga)<1||Number(p.carga)>10))
        err(r,"treino.presencas["+i+"]: carga fora de 1-10");
      if(p.duracaoMin!==undefined&&(!isNum(Number(p.duracaoMin))||Number(p.duracaoMin)<0))
        err(r,"treino.presencas["+i+"]: duracao invalida");
    });
    return finish(r);
  }

  function mergeReport(target,source,prefix){
    source.errors.forEach(function(m){target.errors.push(prefix?prefix+" "+m:m);});
    source.warnings.forEach(function(m){target.warnings.push(prefix?prefix+" "+m:m);});
  }
  const {validateGestao,validateGestaoMutation}=createGestaoContracts(
    {isObj,isNum,report,finish,mergeReport});
  function validateVideoClip(clip,label){
    var r=report(),where=label||"corte";
    if(!isObj(clip)){err(r,where+": nao e objecto");return finish(r);}
    ["startSeconds","endSeconds","videoEventSecond"].forEach(function(k){
      if(clip[k]!==undefined&&clip[k]!==null&&(!isNum(Number(clip[k]))||Number(clip[k])<0))
        err(r,where+": "+k+" invalido");
    });
    if(isNum(Number(clip.startSeconds))&&isNum(Number(clip.endSeconds))&&
       clip.startSeconds!=null&&clip.endSeconds!=null&&Number(clip.endSeconds)<Number(clip.startSeconds))
      err(r,where+": fim antes do inicio");
    if(clip.status!==undefined&&typeof clip.status!=="string")
      err(r,where+": estado invalido");
    return finish(r);
  }
  function validateVideoGameMetadata(meta,label){
    var r=report(),where=label||"video";
    if(!isObj(meta)){err(r,where+": nao e objecto");return finish(r);}
    if(meta.videoUrl!==undefined&&meta.videoUrl!==null&&typeof meta.videoUrl!=="string")
      err(r,where+": videoUrl invalido");
    if(meta.videoOffsets!==undefined&&!isObj(meta.videoOffsets))
      err(r,where+": offsets invalidos");
    Object.entries(isObj(meta.videoOffsets)?meta.videoOffsets:{}).forEach(function(pair){
      if(pair[1]!==undefined&&pair[1]!==null&&(!isNum(Number(pair[1]))||Number(pair[1])<0))
        err(r,where+": offset "+pair[0]+" invalido");
    });
    if(meta.clips!==undefined&&!Array.isArray(meta.clips)&&!isObj(meta.clips))
      err(r,where+": cortes invalidos");
    var clips=Array.isArray(meta.clips)?meta.clips:Object.values(isObj(meta.clips)?meta.clips:{});
    clips.forEach(function(clip,i){mergeReport(r,validateVideoClip(clip,where+".cortes["+i+"]"));});
    ["deletedClips","deletedSelections","deletedCalibrationPoints","fieldVersions","margins"].forEach(function(k){
      if(meta[k]!==undefined&&meta[k]!==null&&!isObj(meta[k]))err(r,where+": "+k+" invalido");
    });
    ["calibrationPoints","exports","selections"].forEach(function(k){
      if(meta[k]!==undefined&&meta[k]!==null&&!Array.isArray(meta[k]))err(r,where+": "+k+" invalido");
    });
    if(meta.localMp4!==undefined&&meta.localMp4!==null&&!isObj(meta.localMp4))
      err(r,where+": referencia MP4 invalida");
    return finish(r);
  }
  function validatePostgameMetadata(input){
    var r=report();
    if(input===undefined||input===null)return finish(r);
    if(!isObj(input)){err(r,"posjogo: nao e objecto");return finish(r);}
    if(input.version!==undefined&&(!isNum(Number(input.version))||Number(input.version)<0))
      err(r,"posjogo: versao invalida");
    else if(Number(input.version||POSTGAME_VERSION)>POSTGAME_VERSION)
      warn(r,"posjogo: schema futuro v"+input.version+" preservado sem truncar");
    if(input.games!==undefined&&!isObj(input.games))err(r,"posjogo: jogos invalidos");
    Object.entries(isObj(input.games)?input.games:{}).forEach(function(pair){
      mergeReport(r,validateVideoGameMetadata(pair[1],"posjogo.jogos."+pair[0]));
    });
    if(input.deletedGames!==undefined&&!isObj(input.deletedGames))
      err(r,"posjogo: deletedGames invalido");
    if(input.marginPatterns!==undefined&&input.marginPatterns!==null&&!isObj(input.marginPatterns))
      err(r,"posjogo: marginPatterns invalido");
    return finish(r);
  }

  function validatePlaybook(input){
    var r=report();
    if(input===undefined||input===null)return finish(r);
    if(!isObj(input)){err(r,"playbook: nao e objecto");return finish(r);}
    if(input.version!==undefined&&(!isNum(Number(input.version))||Number(input.version)<0))
      err(r,"playbook: versao invalida");
    else if(Number(input.version||1)>1)
      warn(r,"playbook: schema futuro v"+input.version+" preservado sem truncar");
    if(input.plays!==undefined&&!Array.isArray(input.plays))
      err(r,"playbook: jogadas invalidas");
    if(input.deletedPlays!==undefined&&!isObj(input.deletedPlays))
      err(r,"playbook: deletedPlays invalido");
    var ids={},scopes={};
    (Array.isArray(input.plays)?input.plays:[]).forEach(function(play,i){
      var where="playbook.jogadas["+i+"]";
      if(!isObj(play)){err(r,where+": nao e objecto");return;}
      ["id","name","team","season","escalao","system"].forEach(function(k){
        if(!String(play[k]||"").trim())err(r,where+": "+k+" em falta");
      });
      if(play.season&&!/^\d{4}-\d{2}$/.test(String(play.season).replace("/","-")))
        err(r,where+": epoca fora de AAAA-AA");
      if(["ofensiva","defensiva"].indexOf(play.phase)<0)
        err(r,where+": fase invalida");
      if(play.variants!==undefined&&!Array.isArray(play.variants))
        err(r,where+": variantes invalidas");
      var variantNames={};
      (Array.isArray(play.variants)?play.variants:[]).forEach(function(v,j){
        var name=typeof v==="string"?v:(isObj(v)?v.name:"");
        if(!String(name||"").trim())err(r,where+".variantes["+j+"]: nome em falta");
        var vk=String(name||"").trim().toLowerCase();
        if(vk&&variantNames[vk])err(r,where+": variante duplicada "+name);
        variantNames[vk]=1;
      });
      if(play.id){
        if(ids[play.id])err(r,"playbook: jogada duplicada "+play.id);
        ids[play.id]=1;
        if(isObj(input.deletedPlays)&&input.deletedPlays[play.id]&&
           !(String(play.updatedAt||"")>String(input.deletedPlays[play.id])))
          err(r,"playbook: jogada presente e com tombstone "+play.id);
      }
      var scope=[play.team,play.season,play.escalao,play.phase,play.system,play.name]
        .map(function(x){return String(x||"").trim().toLowerCase();}).join("|");
      if(scopes[scope])err(r,"playbook: nome duplicado no mesmo ambito");
      scopes[scope]=1;
    });
    r.counts={jogadas:Array.isArray(input.plays)?input.plays.length:0};
    return finish(r);
  }
  function validatePlaybookMutation(store){
    var r=report();
    if(!isObj(store)){err(r,"playbook: store invalida");return finish(r);}
    mergeReport(r,validatePlaybook(store.playbook));
    mergeReport(r,validateRecovery(store.recuperacao));
    mergeReport(r,validateCoachOsPrefs(store.coachOs));
    mergeReport(r,validateOrganization(store.organizacao));
    mergeReport(r,validateGestao(store.gestao));
    return finish(r);
  }

  function validateRecovery(input){
    var r=report();
    if(input===undefined||input===null)return finish(r);
    if(!isObj(input)){err(r,"recuperacao: nao e objecto");return finish(r);}
    if(input.version!==undefined&&(!isNum(Number(input.version))||Number(input.version)<0))
      err(r,"recuperacao: versao invalida");
    else if(Number(input.version||1)>1)
      warn(r,"recuperacao: schema futuro v"+input.version+" preservado sem truncar");
    if(input.records!==undefined&&!Array.isArray(input.records))
      err(r,"recuperacao: registos invalidos");
    if(input.deletedRecords!==undefined&&!isObj(input.deletedRecords))
      err(r,"recuperacao: deletedRecords invalido");
    var ids={},scopes={};
    (Array.isArray(input.records)?input.records:[]).forEach(function(rec,i){
      var where="recuperacao.registos["+i+"]";
      if(!isObj(rec)){err(r,where+": nao e objecto");return;}
      ["id","date","escalao","team","nome"].forEach(function(k){
        if(!String(rec[k]||"").trim())err(r,where+": "+k+" em falta");
      });
      if(rec.date&&!/^\d{4}-\d{2}-\d{2}$/.test(String(rec.date)))
        err(r,where+": data fora de AAAA-MM-DD");
      [["sleepHours",0,16],["sleepQuality",1,5],["pain",0,10]].forEach(function(spec){
        var v=rec[spec[0]];
        if(v!==undefined&&v!==null&&(!isNum(Number(v))||Number(v)<Number(spec[1])||Number(v)>Number(spec[2])))
          err(r,where+": "+spec[0]+" fora de "+spec[1]+"-"+spec[2]);
      });
      if(rec.availability&&["disponivel","limitada","indisponivel"].indexOf(rec.availability)<0)
        err(r,where+": disponibilidade invalida");
      if(rec.readiness&&["pronta","cautela","nao-pronta"].indexOf(rec.readiness)<0)
        err(r,where+": prontidao invalida");
      if(rec.sleepHours==null&&rec.sleepQuality==null&&rec.pain==null&&!rec.availability&&!rec.readiness)
        err(r,where+": sem sono/dor/disponibilidade/prontidao");
      if(rec.id){
        if(ids[rec.id])err(r,"recuperacao: registo duplicado "+rec.id);
        ids[rec.id]=1;
        if(isObj(input.deletedRecords)&&input.deletedRecords[rec.id]&&
           !(String(rec.updatedAt||"")>String(input.deletedRecords[rec.id])))
          err(r,"recuperacao: registo presente e com tombstone "+rec.id);
      }
      var athlete=rec.cipa?"cipa:"+rec.cipa:"num:"+(rec.numero==null?"":rec.numero)+":"+String(rec.nome||"").trim().toLowerCase();
      var scope=[rec.date,rec.escalao,rec.team,athlete]
        .map(function(x){return String(x||"").trim().toLowerCase();}).join("|");
      if(scopes[scope])err(r,"recuperacao: atleta duplicada no dia/escalao");
      scopes[scope]=1;
    });
    r.counts={recuperacao:Array.isArray(input.records)?input.records.length:0};
    return finish(r);
  }
  function validateRecoveryMutation(store){
    var r=report();
    if(!isObj(store)){err(r,"recuperacao: store invalida");return finish(r);}
    mergeReport(r,validateRecovery(store.recuperacao));
    mergeReport(r,validateCoachOsPrefs(store.coachOs));
    mergeReport(r,validateOrganization(store.organizacao));
    mergeReport(r,validateGestao(store.gestao));
    return finish(r);
  }
  function coachOsFilled(input){
    if(!isObj(input)||!isObj(input.escaloes))return 0;
    var n=0;
    ["senior","sub18"].forEach(function(k){
      var e=input.escaloes[k]; if(!isObj(e))return;
      if(e.objetivo)n++; if(e.objetivoData)n++; if(e.meta)n++;
      if(e.referencia)n++;
      if(Array.isArray(e.habitos)&&e.habitos.length)n++;
      if(e.jogoDestaqueId)n++;
    });
    return n;
  }
  function validateCoachOsPrefs(input){
    var r=report();
    if(input===undefined||input===null){r.counts={coachOs:0};return finish(r);}
    if(!isObj(input)){err(r,"coachOs: nao e objecto");return finish(r);}
    if(input.version!==undefined&&(!Number.isInteger(input.version)||input.version<1))
      err(r,"coachOs: versao invalida");
    else if(Number(input.version||1)>1)
      warn(r,"coachOs: schema futuro v"+input.version+" preservado sem truncar");
    if(input.accent!==undefined&&["azul","violeta","verde","laranja"].indexOf(input.accent)<0)
      err(r,"coachOs: cor de destaque invalida");
    if(input.sections!==undefined&&(!Array.isArray(input.sections)||
       input.sections.some(function(x){return ["semana","estado","carga","prioridades","recuperacao"].indexOf(x)<0;})))
      err(r,"coachOs: seccoes invalidas");
    if(input.escaloes!==undefined&&!isObj(input.escaloes))
      err(r,"coachOs: escaloes invalidos");
    ["senior","sub18"].forEach(function(k){
      var e=isObj(input.escaloes)?input.escaloes[k]:null;
      if(e===undefined||e===null)return;
      if(!isObj(e)){err(r,"coachOs."+k+": nao e objecto");return;}
      ["objetivo","meta","referencia","jogoDestaqueId"].forEach(function(f){
        if(e[f]!==undefined&&typeof e[f]!=="string")
          err(r,"coachOs."+k+"."+f+": texto invalido");});
      if(e.objetivoData&&!/^\d{4}-\d{2}-\d{2}$/.test(e.objetivoData))
        err(r,"coachOs."+k+".objetivoData: data invalida");
      if(e.habitos!==undefined&&(!Array.isArray(e.habitos)||e.habitos.length>6||
         e.habitos.some(function(x){return typeof x!=="string"||!x.trim();})))
        err(r,"coachOs."+k+".habitos: maximo 6 textos");
      if(e.habitChecks!==undefined&&!isObj(e.habitChecks))
        err(r,"coachOs."+k+".habitChecks: invalido");
    });
    r.counts={coachOs:coachOsFilled(input)};
    return finish(r);
  }
  function validateCoachOsMutation(store){
    var r=report();
    if(!isObj(store)){err(r,"coachOs: store invalida");return finish(r);}
    mergeReport(r,validateCoachOsPrefs(store.coachOs));
    mergeReport(r,validateOrganization(store.organizacao));
    mergeReport(r,validateGestao(store.gestao));
    return finish(r);
  }
  function validateOrganization(input){
    var r=report();
    if(input===undefined||input===null){r.counts={paises:0,clubes:0,equipasOrganizacao:0,memberships:0,competicoes:0,fases:0,participacoes:0};return finish(r);}
    if(!isObj(input)){err(r,"organizacao: nao e objecto");return finish(r);}
    if(input.version!==undefined&&(!isNum(input.version)||input.version<0))
      err(r,"organizacao: versao invalida");
    if(isNum(input.version)&&input.version>4)
      warn(r,"organizacao: schema futuro v"+input.version+" preservado sem truncar");
    ["countries","seasons","clubs","teams","memberships","competitions","phases","participations","fapTeams","escaloes","audit"].forEach(function(k){
      if(input[k]!==undefined&&!Array.isArray(input[k]))err(r,"organizacao: "+k+" nao e lista");});
    if(input.manual!==undefined&&!isObj(input.manual))err(r,"organizacao: manual invalido");
    if(input.deleted!==undefined&&!isObj(input.deleted))err(r,"organizacao: deleted invalido");
    var countryIds={},clubIds={},teamIds={},membershipKeys={},competitionIds={},phaseIds={},participationKeys={};
    (Array.isArray(input.countries)?input.countries:[]).forEach(function(c){
      if(!isObj(c)||!c.id||!c.name)err(r,"organizacao: pais invalido");
      if(c&&countryIds[c.id])err(r,"organizacao: pais duplicado "+c.id);
      if(c)countryIds[c.id]=1;});
    (Array.isArray(input.clubs)?input.clubs:[]).forEach(function(c){
      if(!isObj(c)||!c.id||!c.name)err(r,"organizacao: clube invalido");
      if(c&&clubIds[c.id])err(r,"organizacao: clube duplicado "+c.id);
      if(c)clubIds[c.id]=1;});
    (Array.isArray(input.teams)?input.teams:[]).forEach(function(t){
      if(!isObj(t)||!t.id||!t.clubId||!t.escalao)err(r,"organizacao: equipa invalida");
      if(t&&teamIds[t.id])err(r,"organizacao: equipa duplicada "+t.id);
      if(t&&t.genero&&["feminino","masculino","misto"].indexOf(t.genero)<0)
        err(r,"organizacao: genero invalido "+t.id);
      if(t&&t.clubId&&Object.keys(clubIds).length&&!clubIds[t.clubId])
        err(r,"organizacao: equipa sem clube "+t.id);
      if(t)teamIds[t.id]=1;});
    (Array.isArray(input.memberships)?input.memberships:[]).forEach(function(m){
      var key=m?[m.cipa,m.teamEntityId,m.season||""].join("|"):"";
      if(!isObj(m)||!m.cipa||!m.teamEntityId)err(r,"organizacao: membership invalida");
      if(membershipKeys[key])err(r,"organizacao: membership duplicada "+key);
      if(m&&m.teamEntityId&&Object.keys(teamIds).length&&!teamIds[m.teamEntityId])
        err(r,"organizacao: membership sem equipa "+key);
      membershipKeys[key]=1;});
    (Array.isArray(input.competitions)?input.competitions:[]).forEach(function(c){
      if(!isObj(c)||!c.id||!c.countryId||!c.name)err(r,"organizacao: competicao invalida");
      if(c&&competitionIds[c.id])err(r,"organizacao: competicao duplicada "+c.id);
      if(c&&c.countryId&&Object.keys(countryIds).length&&!countryIds[c.countryId])
        err(r,"organizacao: competicao sem pais "+c.id);
      if(c)competitionIds[c.id]=1;});
    (Array.isArray(input.phases)?input.phases:[]).forEach(function(ph){
      if(!isObj(ph)||!ph.id||!ph.competitionId)err(r,"organizacao: fase invalida");
      if(ph&&phaseIds[ph.id])err(r,"organizacao: fase duplicada "+ph.id);
      if(ph&&ph.competitionId&&Object.keys(competitionIds).length&&!competitionIds[ph.competitionId])
        err(r,"organizacao: fase sem competicao "+ph.id);
      if(ph)phaseIds[ph.id]=1;});
    (Array.isArray(input.participations)?input.participations:[]).forEach(function(row){
      var key=row?[row.teamEntityId,row.phaseId].join("|"):"";
      if(!isObj(row)||!row.id||!row.teamEntityId||!row.competitionId||!row.phaseId)
        err(r,"organizacao: participacao invalida");
      if(participationKeys[key])err(r,"organizacao: participacao duplicada "+key);
      if(row&&row.teamEntityId&&Object.keys(teamIds).length&&!teamIds[row.teamEntityId])
        err(r,"organizacao: participacao sem equipa "+key);
      if(row&&row.phaseId&&Object.keys(phaseIds).length&&!phaseIds[row.phaseId])
        err(r,"organizacao: participacao sem fase "+key);
      participationKeys[key]=1;});
    r.counts={paises:Array.isArray(input.countries)?input.countries.length:0,
      clubes:Array.isArray(input.clubs)?input.clubs.length:0,
      equipasOrganizacao:Array.isArray(input.teams)?input.teams.length:0,
      memberships:Array.isArray(input.memberships)?input.memberships.length:0,
      competicoes:Array.isArray(input.competitions)?input.competitions.length:0,
      fases:Array.isArray(input.phases)?input.phases.length:0,
      participacoes:Array.isArray(input.participations)?input.participations.length:0};
    return finish(r);
  }
  function validateOrganizationMutation(store){
    var r=report();
    if(!isObj(store)){err(r,"organizacao: store invalida");return finish(r);}
    mergeReport(r,validateOrganization(store.organizacao));
    mergeReport(r,validateGestao(store.gestao));return finish(r);
  }
  function validateSyncManifest(manifest){
    var r=report();
    if(!isObj(manifest)){err(r,"manifesto: nao e objecto");return finish(r);}
    if(manifest.schema!==SYNC_MANIFEST_SCHEMA)err(r,"manifesto: schema nao reconhecido");
    if(Number(manifest.version||0)>SYNC_VERSION)
      err(r,"manifesto: versao mais nova ("+manifest.version+")");
    if(!Number.isInteger(manifest.revision)||manifest.revision<1)
      err(r,"manifesto: revisao invalida");
    if(!Array.isArray(manifest.fragments)||!manifest.fragments.length)
      err(r,"manifesto: sem fragmentos");
    var keys={},kinds={},paths={};
    (Array.isArray(manifest.fragments)?manifest.fragments:[]).forEach(function(e,i){
      var where="manifesto.fragmentos["+i+"]";
      if(!isObj(e)||!e.key||!e.kind||!Array.isArray(e.path)||!e.path.length||
         e.path.some(function(x){return typeof x!=="string"||!x;})||!HEX64.test(e.checksum||"")){
        err(r,where+": entrada invalida ("+(e&&e.key)+")");return;
      }
      if(keys[e.key])err(r,"manifesto: chave duplicada ("+e.key+")");
      keys[e.key]=1;kinds[e.kind]=(kinds[e.kind]||0)+1;
      var pathKey=e.path.join("/");
      if(paths[pathKey])err(r,"manifesto: caminho duplicado ("+pathKey+")");
      paths[pathKey]=1;
      if(e.bytes!==undefined&&(!isNum(Number(e.bytes))||Number(e.bytes)<0))
        err(r,where+": bytes invalidos");
      if(e.revision!==undefined&&(!Number.isInteger(e.revision)||e.revision<1))
        err(r,where+": revisao invalida");
    });
    SYNC_REQUIRED_KINDS.forEach(function(k){
      if(kinds[k]!==1)err(r,"manifesto: fragmento obrigatorio "+k+" em falta ou duplicado");
    });
    if((kinds.posjogo||0)>1)err(r,"manifesto: fragmento posjogo duplicado");
    if((kinds.playbook||0)>1)err(r,"manifesto: fragmento playbook duplicado");
    if((kinds.recuperacao||0)>1)err(r,"manifesto: fragmento recuperacao duplicado");
    if((kinds.coachos||0)>1)err(r,"manifesto: fragmento coachos duplicado");
    if((kinds.organizacao||0)>1)err(r,"manifesto: fragmento organizacao duplicado");
    if((kinds.gestao||0)>1)err(r,"manifesto: fragmento gestao duplicado");
    ["gestao-eventos","gestao-sessoes","gestao-disponibilidade",
     "gestao-desenvolvimento","gestao-biblioteca","gestao-operacao",
     "gestao-meta"].forEach(function(k){
      if((kinds[k]||0)>1)err(r,"manifesto: fragmento "+k+" duplicado");});
    if(manifest.ancestry!==undefined){
      var anc=manifest.ancestry;
      if(!isObj(anc)||anc.version!==1||typeof anc.revisionId!=="string"||!anc.revisionId||
         !Array.isArray(anc.parents)||!Array.isArray(anc.ancestors)||
         anc.parents.some(function(x){return typeof x!=="string"||!x;})||
         anc.ancestors.some(function(x){return typeof x!=="string"||!x;})||
         !Number.isInteger(anc.revision)||anc.revision!==manifest.revision||
         (anc.contentChecksum!==null&&anc.contentChecksum!==undefined&&!HEX64.test(anc.contentChecksum))||
         !isObj(anc.counts))
        err(r,"manifesto: ascendencia invalida");
    }
    if(!HEX64.test(manifest.checksum||""))err(r,"manifesto: sem checksum");
    return finish(r);
  }
  function validateSyncFragment(fragment,entry){
    var r=report();
    if(!isObj(fragment)){err(r,"fragmento: nao e objecto");return finish(r);}
    if(fragment.schema!==SYNC_FRAGMENT_SCHEMA)err(r,"fragmento: schema nao reconhecido");
    if(Number(fragment.version||0)>SYNC_VERSION)
      err(r,"fragmento: versao mais nova ("+fragment.version+")");
    if(!fragment.kind||!fragment.key)err(r,"fragmento: kind/key em falta");
    if(!HEX64.test(fragment.checksum||""))err(r,"fragmento: sem checksum");
    if(!isObj(fragment.data))err(r,"fragmento: data invalido");
    if(entry){
      if(fragment.kind!==entry.kind||fragment.key!==entry.key)
        err(r,"fragmento: nao corresponde ao manifesto ("+entry.key+")");
      if(fragment.checksum!==entry.checksum)
        err(r,"fragmento: checksum difere do manifesto ("+entry.key+")");
    }
    if(fragment.kind==="jogo"){
      var g=isObj(fragment.data)?fragment.data.game:null;
      if(!isObj(g)||String(g.id||"")!==String(fragment.key||"").slice(5)||!Array.isArray(g.events))
        err(r,"fragmento: jogo invalido ("+fragment.key+")");
      else mergeReport(r,validateGame(g),"fragmento.jogo");
    }
    if(fragment.kind==="posjogo"&&isObj(fragment.data))
      mergeReport(r,validatePostgameMetadata(fragment.data.posjogo));
    if(fragment.kind==="playbook"&&isObj(fragment.data))
      mergeReport(r,validatePlaybook(fragment.data.playbook));
    if(fragment.kind==="recuperacao"&&isObj(fragment.data))
      mergeReport(r,validateRecovery(fragment.data.recuperacao));
    if(fragment.kind==="coachos"&&isObj(fragment.data))
      mergeReport(r,validateCoachOsPrefs(fragment.data.coachOs));
    if(fragment.kind==="organizacao"&&isObj(fragment.data))
      mergeReport(r,validateOrganization(fragment.data.organizacao));
    if((fragment.kind==="gestao"||String(fragment.kind||"").indexOf("gestao-")===0)&&isObj(fragment.data))
      mergeReport(r,validateGestao(fragment.data.gestao));
    return finish(r);
  }
  function validateDatabaseEnvelope(input){
    var r=report();
    if(!isObj(input)){err(r,"base: nao e objecto");return finish(r);}
    if(input.schema&&input.schema!==DATABASE_SCHEMA)
      err(r,"base: schema desconhecida ("+input.schema+")");
    if(Number(input.version||1)>DATABASE_VERSION)
      err(r,"base: versao mais nova ("+input.version+")");
    if(Number(input.storageVersion||0)>STORAGE_VERSION)
      err(r,"base: storageVersion mais nova ("+input.storageVersion+")");
    if(Number(input.schemaVersion||0)>SCHEMA_VERSION)
      err(r,"base: schemaVersion mais nova ("+input.schemaVersion+")");
    return finish(r);
  }
  function validateStore(store,options){
    var r=report(),opts=isObj(options)?options:{};
    if(!isObj(store)){err(r,"store: nao e objecto");return finish(r);}
    if(opts.envelope)mergeReport(r,validateDatabaseEnvelope(store));
    if(store.games!==undefined&&!Array.isArray(store.games))err(r,"store: games nao e lista");
    if(opts.requireGames&&!Array.isArray(store.games))err(r,"store: sem lista de jogos reconhecida");
    var gameIds={};
    (Array.isArray(store.games)?store.games:[]).forEach(function(g,i){
      if(!isObj(g)||!String(g.id||"")){err(r,"store.jogos["+i+"]: jogo invalido");return;}
      if(gameIds[String(g.id)])err(r,"store: jogo duplicado ("+g.id+")");
      gameIds[String(g.id)]=1;
      if(opts.requireEvents&&!Array.isArray(g.events))
        err(r,"store.jogo "+g.id+": sem lista de eventos");
      if(opts.requireEventResult)(Array.isArray(g.events)?g.events:[]).forEach(function(e,j){
        if(!isObj(e)||!String(e.resultado||""))
          err(r,"store.jogo "+g.id+".eventos["+j+"]: evento invalido");
      });
      mergeReport(r,validateGame(g),"store.jogos["+i+"]");
    });
    ["atletas","deletedGames","deletedAtletas","deletedTreinos"].forEach(function(k){
      if(store[k]!==undefined&&!isObj(store[k]))err(r,"store: "+k+" invalido");
    });
    Object.entries(isObj(store.atletas)?store.atletas:{}).forEach(function(pair){
      mergeReport(r,validateAthlete(pair[1],pair[0]),"store.atletas."+pair[0]);
    });
    ["treinos","equipas","plays","dashboardTiles"].forEach(function(k){
      if(store[k]!==undefined&&!Array.isArray(store[k]))err(r,"store: "+k+" invalido");
    });
    (Array.isArray(store.treinos)?store.treinos:[]).forEach(function(t,i){
      if(opts.requireTrainingPresences&&(!isObj(t)||!t.id||!Array.isArray(t.presencas)))
        err(r,"store.treinos["+i+"]: sessao de treino invalida");
      mergeReport(r,validateTraining(t),"store.treinos["+i+"]");
    });
    if(store.fap!==undefined&&store.fap!==null&&!isObj(store.fap))
      err(r,"store: bloco FAP invalido");
    mergeReport(r,validatePostgameMetadata(store.posjogo));
    mergeReport(r,validatePlaybook(store.playbook));
    mergeReport(r,validateRecovery(store.recuperacao));
    mergeReport(r,validateCoachOsPrefs(store.coachOs));
    mergeReport(r,validateOrganization(store.organizacao));
    mergeReport(r,validateGestao(store.gestao));
    r.counts={jogos:Array.isArray(store.games)?store.games.length:0,
      eventos:(Array.isArray(store.games)?store.games:[]).reduce(function(n,g){return n+((g&&g.events&&g.events.length)||0);},0),
      atletas:Object.keys(isObj(store.atletas)?store.atletas:{}).length,
      treinos:Array.isArray(store.treinos)?store.treinos.length:0,
      posjogoJogos:Object.keys(isObj(store.posjogo&&store.posjogo.games)?store.posjogo.games:{}).length,
      jogadas:Array.isArray(store.playbook&&store.playbook.plays)?store.playbook.plays.length:0,
      recuperacao:Array.isArray(store.recuperacao&&store.recuperacao.records)?store.recuperacao.records.length:0,coachOs:coachOsFilled(store.coachOs),gestao:Array.isArray(store.gestao&&store.gestao.events)?store.gestao.events.length:0,...orgCounts(store.organizacao)};
    return finish(r);
  }
  function eventConfidence(e){
    var s=0.45;
    if(e.id)s+=0.1; if(isNum(e.t))s+=0.1; if(e.resultado)s+=0.1;
    if(e.jogadora||e.numero!=null)s+=0.1; if(e.cipa)s+=0.1;
    if(e.situacao)s+=0.05;
    if(e.fonte==="Sheets")s=Math.min(s,0.65);
    return Math.round(Math.min(1,s)*100)/100;
  }
  function migrateEvent(e){
    if(!isObj(e)||future(e))return e;
    if(e.schemaVersion===undefined)e.schemaVersion=SCHEMA_VERSION;
    if(!e.origem)e.origem=e.fonte==="Sheets"?"sheets":(e.fonte==="FAP"?"fap":"app");
    e.origem=origemValida(e.origem);
    if(e.realElapsed!=null)e.realElapsed=Number(e.realElapsed)>=0?Math.round(e.realElapsed):null;
    if(e.recordedAt!=null&&!/^\d{4}-\d{2}-\d{2}T/.test(e.recordedAt))e.recordedAt=null;
    if(!isNum(e.confiancaScore))e.confiancaScore=eventConfidence(e);
    e.confianca=nivel(e.confiancaScore);
    return e;
  }
  function migrateGame(g){
    if(!isObj(g)||future(g))return g;
    if(g.schemaVersion===undefined)g.schemaVersion=SCHEMA_VERSION;
    // clockElapsed e sempre o relogio DA PARTE (0-1800), nunca o total.
    if(g.part!==undefined&&[1,2].indexOf(Number(g.part))<0)
      g.part=Number(g.part)>1?2:1;
    if(g.finished){g.part=2;g.clockStart=null;}
    if(g.clockElapsed!==undefined&&g.clockElapsed!==null)
      g.clockElapsed=Math.max(0,Math.min(1800,Number(g.clockElapsed)||0));
    ["clockStart","clockHeartbeatAt","realStartedAt","realEndedAt"].forEach(function(k){
      if(g[k]!==undefined&&g[k]!==null&&(!isNum(Number(g[k]))||Number(g[k])<0))
        g[k]=null;
    });
    if(g.realTimeline!==undefined&&!Array.isArray(g.realTimeline))g.realTimeline=[];
    if(!Array.isArray(g.events))g.events=[];
    g.events.forEach(migrateEvent);
    if(!g.origem)g.origem=g.teste?"teste":(g.events.some(function(e){return e.origem==="sheets";})?"sheets":"app");
    g.origem=origemValida(g.origem);
    if(!isNum(g.confiancaScore)){
      g.confiancaScore=g.events.length?
        Math.round(100*g.events.reduce(function(n,e){return n+(e.confiancaScore||0);},0)/g.events.length)/100:0.5;
    }
    g.confianca=nivel(g.confiancaScore);
    return g;
  }
  function migrateAthlete(a,cipaKey){
    if(!isObj(a)||future(a))return a;
    // Fonte externa removida: posicao so manual/FAP. Legado marcado
    // zerozero sai; manual (mesmo escolhido a partir de sugestao) fica.
    if(a.posicaoOrigem==="zerozero"){delete a.posicao;delete a.posicaoOrigem;delete a.posicaoEditadaEm;}
    delete a.posicaoZerozero;
    if(a.schemaVersion===undefined)a.schemaVersion=SCHEMA_VERSION;
    if(!a.cipa&&cipaKey)a.cipa=String(cipaKey);
    if(!a.origem)a.origem=(a.fotoUrl||(a.inscricoes&&a.inscricoes.length))?"fap":"manual";
    a.origem=origemValida(a.origem);
    if(!isNum(a.confiancaScore))a.confiancaScore=a.cipa?0.9:0.55;
    a.confianca=nivel(a.confiancaScore);
    return a;
  }
  function migrateTraining(t){
    if(!isObj(t)||future(t))return t;
    if(t.schemaVersion===undefined)t.schemaVersion=SCHEMA_VERSION;
    if(!t.origem)t.origem="app";
    t.origem=origemValida(t.origem);
    if(!isNum(t.confiancaScore))t.confiancaScore=(t.date&&t.escalao&&t.teamName)?0.9:0.6;
    t.confianca=nivel(t.confiancaScore);
    return t;
  }
  function migrateStore(store){
    var r=report();
    if(!isObj(store)){err(r,"store: nao e objecto");return finish(r);}
    if(future(store)){warn(r,"store: schema futuro preservado sem migrar");return finish(r);}
    if(store.schemaVersion===undefined)store.schemaVersion=SCHEMA_VERSION;
    delete store.posicoesZerozero;
    // Destino na baliza v8.160.0: sem modo guardado fica opcional
    // (false antigo indistinguivel do defeito; Saltar nao atrasa).
    if(["desligado","opcional","obrigatorio"].indexOf(store.goalZoneMode)<0)
      store.goalZoneMode="opcional";
    store.goalZoneEnabled=store.goalZoneMode!=="desligado";
    // Plantéis no Ao vivo v8.169.0: Foco posse predefinido. Ambos só
    // fica quando houve escolha explícita em Definições; aparelhos/jogos
    // v8.168.0 sem marcador adoptam foco sem perder dados.
    store.liveRosterModeExplicit=store.liveRosterModeExplicit===true&&
      ["ambos","foco-posse"].indexOf(store.liveRosterMode)>=0;
    if(!store.liveRosterModeExplicit)store.liveRosterMode="foco-posse";
    if(!Array.isArray(store.games))store.games=[];
    if(!isObj(store.atletas))store.atletas={};
    if(!Array.isArray(store.treinos))store.treinos=[];
    store.games.forEach(function(g,i){
      migrateGame(g); var gr=validateGame(g);
      gr.errors.forEach(function(m){err(r,"games["+i+"] "+m);});
      gr.warnings.forEach(function(m){warn(r,"games["+i+"] "+m);});
    });
    Object.keys(store.atletas).forEach(function(k){
      migrateAthlete(store.atletas[k],k); var ar=validateAthlete(store.atletas[k],k);
      ar.errors.forEach(function(m){err(r,"atletas["+k+"] "+m);});
      ar.warnings.forEach(function(m){warn(r,"atletas["+k+"] "+m);});
    });
    store.treinos.forEach(function(t,i){
      migrateTraining(t); var tr=validateTraining(t);
      tr.errors.forEach(function(m){err(r,"treinos["+i+"] "+m);});
      tr.warnings.forEach(function(m){warn(r,"treinos["+i+"] "+m);});
    });
    mergeReport(r,validatePostgameMetadata(store.posjogo));
    if(store.playbook===undefined)store.playbook={version:1,plays:[],deletedPlays:{}};
    mergeReport(r,validatePlaybook(store.playbook));
    if(store.recuperacao===undefined)store.recuperacao={version:1,records:[],deletedRecords:{}};
    mergeReport(r,validateRecovery(store.recuperacao));
    if(store.coachOs===undefined)store.coachOs={version:1,accent:"azul",sections:["semana","estado","carga","prioridades","recuperacao"],updatedAt:"",escaloes:{}};
    if(store.gestao===undefined)store.gestao={version:1,events:[],deletedEvents:{}};
    if(store.organizacao===undefined)store.organizacao={version:4,countries:[],seasons:[],clubs:[],teams:[],memberships:[],competitions:[],phases:[],participations:[],escaloes:[],manual:{countries:[],seasons:[],clubs:[],teams:[],competitions:[],phases:[],escaloes:[],memberships:[],participations:[]},deleted:{},audit:[],fapTeams:[],counts:{},migratedAt:null};
    mergeReport(r,validateCoachOsPrefs(store.coachOs));
    mergeReport(r,validateOrganization(store.organizacao));
    mergeReport(r,validateGestao(store.gestao));
    r.counts={jogos:store.games.length,
      eventos:store.games.reduce(function(n,g){return n+((g.events||[]).length);},0),
      atletas:Object.keys(store.atletas).length,treinos:store.treinos.length,
      posjogoJogos:Object.keys(isObj(store.posjogo&&store.posjogo.games)?store.posjogo.games:{}).length,
      jogadas:Array.isArray(store.playbook&&store.playbook.plays)?store.playbook.plays.length:0,
      recuperacao:Array.isArray(store.recuperacao&&store.recuperacao.records)?store.recuperacao.records.length:0,coachOs:coachOsFilled(store.coachOs),gestao:Array.isArray(store.gestao&&store.gestao.events)?store.gestao.events.length:0,...orgCounts(store.organizacao)};
    r.schemaVersion=SCHEMA_VERSION;
    return finish(r);
  }
  function projectEntities(store){
    var s=clone(store||{}); migrateStore(s);
    var games=[],events=[],athletes=[],trainings=[];
    (s.games||[]).forEach(function(g){
      var rec=clone(g); var evs=rec.events||[]; delete rec.events;
      rec.eventCount=evs.length; games.push(rec);
      evs.forEach(function(e,i){
        var er=clone(e);
        er._key=String(g.id)+":"+(e.id||("idx-"+i));
        er.gameId=g.id; er.ordem=i;
        er.season=g.season||""; er.escalao=g.escalao||"";
        er.teamName=e.equipa==="Adversário"?(g.oppName||""):(g.teamName||"");
        er.clubId=e.equipa==="Adversário"?(g.oppClubId||""):(g.clubId||"");
        er.teamEntityId=e.equipa==="Adversário"?(g.oppTeamEntityId||""):(g.teamEntityId||"");
        er.cipa=e.cipa?String(e.cipa):"";
        events.push(er);
      });
    });
    Object.keys(s.atletas||{}).forEach(function(k){
      var a=clone(s.atletas[k]); a._key=String(a.cipa||k); a.cipa=String(a.cipa||k);
      a.equipa=(a.inscricoes&&a.inscricoes[0]&&a.inscricoes[0].equipa)||a.equipa||"";
      athletes.push(a);
    });
    (s.treinos||[]).forEach(function(t){trainings.push(clone(t));});
    var meta={schemaVersion:SCHEMA_VERSION,current:s.current||null,
      activeGameId:s.activeGameId||null,deletedGames:s.deletedGames||{},
      deletedTreinos:s.deletedTreinos||{},deletedAtletas:s.deletedAtletas||{},photosSenior:s.photosSenior!==false,photosYouth:!!s.photosYouth,minhaEquipa:s.minhaEquipa||"",
      pendingDriveSync:!!s.pendingDriveSync,deviceId:s.deviceId||"",localRevision:Number(s.localRevision)||0,storageVersion:Number(s.storageVersion)||0,appVersion:s.appVersion||"",prefsUpdatedAt:s.prefsUpdatedAt||null,uiTab:s.uiTab||null,
      equipas:s.equipas||[],plays:s.plays||[],
      fastModeDefault:!!s.fastModeDefault,focusModeEnabled:!!s.focusModeEnabled,goalZoneEnabled:!!s.goalZoneEnabled,goalZoneMode:["desligado","opcional","obrigatorio"].includes(s.goalZoneMode)?s.goalZoneMode:"opcional",liveRosterMode:s.liveRosterModeExplicit===true&&["ambos","foco-posse"].includes(s.liveRosterMode)?s.liveRosterMode:"foco-posse",liveRosterModeExplicit:s.liveRosterModeExplicit===true&&["ambos","foco-posse"].includes(s.liveRosterMode),dashboardTiles:s.dashboardTiles||[],
      playEnabled:!!s.playEnabled,voiceEnabled:s.voiceEnabled===true,posjogo:s.posjogo||null,playbook:s.playbook||{version:1,plays:[],deletedPlays:{}},recuperacao:s.recuperacao||{version:1,records:[],deletedRecords:{}},coachOs:s.coachOs||{version:1,accent:"azul",sections:["semana","estado","carga","prioridades","recuperacao"],updatedAt:"",escaloes:{}},gestao:s.gestao||{version:1,events:[],deletedEvents:{}},organizacao:s.organizacao||{version:4,countries:[],seasons:[],clubs:[],teams:[],memberships:[],competitions:[],phases:[],participations:[],escaloes:[],manual:{countries:[],seasons:[],clubs:[],teams:[],competitions:[],phases:[],escaloes:[],memberships:[],participations:[]},deleted:{},audit:[],fapTeams:[],counts:{},migratedAt:null},
      updatedAt:new Date().toISOString()};
    return {games:games,events:events,athletes:athletes,trainings:trainings,meta:meta,fap:s.fap||null};
  }
  function reconstructStore(entities,base){
    var s=isObj(base)?clone(base):{};
    var byGame={};
    (entities.events||[]).slice().sort(function(a,b){return (a.ordem||0)-(b.ordem||0);})
      .forEach(function(e){
        var rec=clone(e),gid=rec.gameId;
        delete rec._key; delete rec.gameId; delete rec.ordem;
        delete rec.season; delete rec.escalao; delete rec.teamName; delete rec.clubId; delete rec.teamEntityId;
        if(!rec.cipa)delete rec.cipa;
        (byGame[gid]=byGame[gid]||[]).push(rec);
      });
    s.games=(entities.games||[]).map(function(g){
      var rec=clone(g); delete rec.eventCount; rec.events=byGame[g.id]||[]; return rec;
    });
    s.atletas={};
    (entities.athletes||[]).forEach(function(a){
      var rec=clone(a),k=String(rec.cipa||rec._key||""); delete rec._key;
      if(k)s.atletas[k]=rec;
    });
    s.treinos=(entities.trainings||[]).map(clone);
    var m=entities.meta||{};
    ["current","activeGameId","deletedGames","deletedTreinos","deletedAtletas","photosSenior","photosYouth","minhaEquipa",
     "pendingDriveSync","deviceId","equipas","plays","fastModeDefault","localRevision","storageVersion","appVersion","prefsUpdatedAt","uiTab",
     "goalZoneEnabled","goalZoneMode","liveRosterMode","liveRosterModeExplicit","focusModeEnabled","playEnabled","voiceEnabled","dashboardTiles","posjogo","playbook","recuperacao","coachOs","organizacao","gestao"].forEach(function(k){
       if(m[k]!==undefined)s[k]=clone(m[k]);
     });
    if(entities.fap!==undefined)s.fap=clone(entities.fap);
    s.schemaVersion=SCHEMA_VERSION;
    migrateStore(s);
    return s;
  }
  var IDB_SCHEMA=Object.freeze({
    database:"handball_muse",version:2,
    stores:Object.freeze({
      kv:Object.freeze({keyPath:null,indexes:Object.freeze([])}),
      games:Object.freeze({keyPath:"id",indexes:Object.freeze(["season","escalao","teamId","oppTeamId","clubId","teamEntityId","oppClubId","oppTeamEntityId","date","jornada","teamName"])}),
      events:Object.freeze({keyPath:"_key",indexes:Object.freeze(["gameId","cipa","equipa","season","escalao","clubId","teamEntityId","teamName","resultado"])}),
      athletes:Object.freeze({keyPath:"_key",indexes:Object.freeze(["cipa","equipa","nomeCurto"])}),
      trainings:Object.freeze({keyPath:"id",indexes:Object.freeze(["season","escalao","clubId","teamEntityId","teamName","date"])}),
      meta:Object.freeze({keyPath:null,indexes:Object.freeze([])})
    })
  });
export const HandballContracts=Object.freeze({
    SCHEMA_VERSION:SCHEMA_VERSION,ENTITIES:Object.freeze(ENTITIES.slice()),
    RESULTADOS:Object.freeze(RESULTADOS.slice()),SITUACOES:Object.freeze(SITUACOES.slice()),
    ORIGENS:Object.freeze(ORIGENS.slice()),IDB_SCHEMA:IDB_SCHEMA,
    DATABASE_SCHEMA:DATABASE_SCHEMA,DATABASE_VERSION:DATABASE_VERSION,
    STORAGE_VERSION:STORAGE_VERSION,SYNC_MANIFEST_SCHEMA:SYNC_MANIFEST_SCHEMA,
    SYNC_FRAGMENT_SCHEMA:SYNC_FRAGMENT_SCHEMA,SYNC_VERSION:SYNC_VERSION,
    POSTGAME_VERSION:POSTGAME_VERSION,
    SYNC_REQUIRED_KINDS:Object.freeze(SYNC_REQUIRED_KINDS.slice()),
    validateEvent:validateEvent,validateRealtimeEvent:validateRealtimeEvent,
    validateRoster:validateRoster,validateCourtState:validateCourtState,
    validateGameMutation:validateGameMutation,validateGame:validateGame,
    validateClockLifecycle:validateClockLifecycle,
    validateReconciliationState:validateReconciliationState,
    validateAthleteMutation:validateAthleteMutation,
    validatePostgameMutation:validatePostgameMutation,validatePlaybook:validatePlaybook,validatePlaybookMutation:validatePlaybookMutation,validateRecovery:validateRecovery,validateRecoveryMutation:validateRecoveryMutation,validateCoachOsPrefs:validateCoachOsPrefs,validateCoachOsMutation:validateCoachOsMutation,validateOrganization:validateOrganization,validateOrganizationMutation:validateOrganizationMutation,validateGestao:validateGestao,validateGestaoMutation:validateGestaoMutation,
    validateStoreMutation:validateStoreMutation,
    validateAthlete:validateAthlete,validateTraining:validateTraining,
    validateVideoClip:validateVideoClip,
    validateVideoGameMetadata:validateVideoGameMetadata,
    validatePostgameMetadata:validatePostgameMetadata,
    validateSyncManifest:validateSyncManifest,
    validateSyncFragment:validateSyncFragment,
    validateDatabaseEnvelope:validateDatabaseEnvelope,
    validateStore:validateStore,
    migrateEvent:migrateEvent,migrateGame:migrateGame,
    migrateAthlete:migrateAthlete,migrateTraining:migrateTraining,
    migrateStore:migrateStore,projectEntities:projectEntities,
    reconstructStore:reconstructStore
  });
