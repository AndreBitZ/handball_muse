// handball_muse modulo 00-contratos-dados.mjs
// Fase 1 da arquitectura por camadas: contratos de dados versionados.
// ES module sem dependencias: valida e migra jogo/evento/atleta/
// treino de forma aditiva e nao destrutiva. Nunca apaga campos desconhecidos;
// schema futuro (> suportado) fica intacto para rollback/leitura antiga.
  var SCHEMA_VERSION=1;
  var ENTITIES=["jogo","evento","atleta","treino"];
  var RESULTADOS=["Golo","Defesa","Fora / Poste","Perda Bola","Falha Técnica","Falta Sofrida","Roubo Sofrido","Bloco Sofrido","Bloco","Roubo Feito","7m","Exclusão 2'","Time-out","Desqualificação"];
  var SITUACOES=["Igualdade","Superioridade","Inferioridade","7x6"];
  var ORIGENS=["app","drive","fap","sheets","manual","teste","importado","desconhecida"];
  function isObj(x){return !!x&&typeof x==="object"&&!Array.isArray(x);}
  function isNum(x){return typeof x==="number"&&isFinite(x);}
  function clone(x){return x==null?x:JSON.parse(JSON.stringify(x));}
  function future(x){return isObj(x)&&isNum(x.schemaVersion)&&x.schemaVersion>SCHEMA_VERSION;}
  function nivel(score){return score>=0.85?"alta":score>=0.6?"media":"baixa";}
  function origemValida(o){return ORIGENS.indexOf(o)>=0?o:"desconhecida";}
  function report(){return {ok:true,errors:[],warnings:[]};}
  function finish(r){r.ok=r.errors.length===0;return r;}
  function checkSchema(r,x,label){
    if(!isObj(x)){r.errors.push(label+": nao e objecto");return false;}
    if(x.schemaVersion!==undefined&&(!isNum(x.schemaVersion)||x.schemaVersion<0))
      r.errors.push(label+": schemaVersion invalida");
    if(future(x))r.warnings.push(label+": schema futuro v"+x.schemaVersion+" preservado sem migrar");
    if(x.origem!==undefined&&ORIGENS.indexOf(x.origem)<0)
      r.warnings.push(label+": origem desconhecida '"+x.origem+"'");
    if(x.confiancaScore!==undefined&&(!isNum(x.confiancaScore)||x.confiancaScore<0||x.confiancaScore>1))
      r.errors.push(label+": confiancaScore fora de 0-1");
    return true;
  }
  function validateEvent(e){
    var r=report(); if(!checkSchema(r,e,"evento"))return finish(r);
    if(e.equipa!==undefined&&["MinhaEquipa","Adversário"].indexOf(e.equipa)<0)
      r.errors.push("evento: equipa invalida");
    if(e.resultado!==undefined&&RESULTADOS.indexOf(e.resultado)<0)
      r.warnings.push("evento: resultado nao catalogado '"+e.resultado+"'");
    if(e.situacao!==undefined&&e.situacao!==""&&SITUACOES.indexOf(e.situacao)<0)
      r.warnings.push("evento: situacao nao catalogada '"+e.situacao+"'");
    if(e.t!==undefined&&(!isNum(e.t)||e.t<0))r.errors.push("evento: tempo invalido");
    if(e.parte!==undefined&&[1,2].indexOf(e.parte)<0)r.warnings.push("evento: parte fora de 1-2");
    if(e.numero!==undefined&&e.numero!==null&&(!isNum(Number(e.numero))||Number(e.numero)<0))
      r.errors.push("evento: numero invalido");
    if(!e.id)r.warnings.push("evento: sem id estavel");
    if(!e.jogadora&&e.numero==null&&!e.cipa)r.warnings.push("evento: sem jogadora/numero/CIPA");
    return finish(r);
  }
  function validateGame(g){
    var r=report(); if(!checkSchema(r,g,"jogo"))return finish(r);
    if(!g.id)r.errors.push("jogo: sem id");
    if(g.date!==undefined&&g.date&&!/^\d{4}-\d{2}-\d{2}/.test(String(g.date)))
      r.warnings.push("jogo: data fora de AAAA-MM-DD");
    if(g.events!==undefined&&!Array.isArray(g.events))r.errors.push("jogo: events nao e lista");
    if(g.rosters!==undefined&&!isObj(g.rosters))r.errors.push("jogo: rosters nao e objecto");
    var ids={};
    (Array.isArray(g.events)?g.events:[]).forEach(function(e,i){
      var er=validateEvent(e);
      er.errors.forEach(function(m){r.errors.push("jogo.eventos["+i+"] "+m);});
      er.warnings.forEach(function(m){r.warnings.push("jogo.eventos["+i+"] "+m);});
      if(e&&e.id){if(ids[e.id])r.errors.push("jogo: evento duplicado "+e.id);ids[e.id]=1;}
    });
    if(!g.season||!g.escalao||g.escalao==="Escalão desconhecido")r.warnings.push("jogo: classificacao epoca/escalao incompleta");
    return finish(r);
  }
  function validateAthlete(a,cipaKey){
    var r=report(); if(!checkSchema(r,a,"atleta"))return finish(r);
    var cipa=a.cipa||cipaKey;
    if(!cipa)r.warnings.push("atleta: sem CIPA");
    if(cipa&&cipaKey&&String(cipa)!==String(cipaKey))r.errors.push("atleta: CIPA difere da chave");
    if(a.inscricoes!==undefined&&!Array.isArray(a.inscricoes))r.errors.push("atleta: inscricoes nao e lista");
    if(a.anoNascimento!==undefined&&a.anoNascimento&&!/^\d{4}$/.test(String(a.anoNascimento)))
      r.warnings.push("atleta: anoNascimento fora de AAAA");
    return finish(r);
  }
  function validateTraining(t){
    var r=report(); if(!checkSchema(r,t,"treino"))return finish(r);
    if(!t.id)r.errors.push("treino: sem id");
    if(!t.date)r.warnings.push("treino: sem data");
    if(t.presencas!==undefined&&!Array.isArray(t.presencas))r.errors.push("treino: presencas nao e lista");
    (Array.isArray(t.presencas)?t.presencas:[]).forEach(function(p,i){
      if(!isObj(p)){r.errors.push("treino.presencas["+i+"]: nao e objecto");return;}
      if(p.carga!==undefined&&(!isNum(Number(p.carga))||Number(p.carga)<1||Number(p.carga)>10))
        r.errors.push("treino.presencas["+i+"]: carga fora de 1-10");
      if(p.duracaoMin!==undefined&&(!isNum(Number(p.duracaoMin))||Number(p.duracaoMin)<0))
        r.errors.push("treino.presencas["+i+"]: duracao invalida");
    });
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
    if(!isNum(e.confiancaScore))e.confiancaScore=eventConfidence(e);
    e.confianca=nivel(e.confiancaScore);
    return e;
  }
  function migrateGame(g){
    if(!isObj(g)||future(g))return g;
    if(g.schemaVersion===undefined)g.schemaVersion=SCHEMA_VERSION;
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
    if(!isObj(store)){r.errors.push("store: nao e objecto");return finish(r);}
    if(future(store)){r.warnings.push("store: schema futuro preservado sem migrar");return finish(r);}
    if(store.schemaVersion===undefined)store.schemaVersion=SCHEMA_VERSION;
    delete store.posicoesZerozero;
    if(!Array.isArray(store.games))store.games=[];
    if(!isObj(store.atletas))store.atletas={};
    if(!Array.isArray(store.treinos))store.treinos=[];
    store.games.forEach(function(g,i){
      migrateGame(g); var gr=validateGame(g);
      gr.errors.forEach(function(m){r.errors.push("games["+i+"] "+m);});
      gr.warnings.forEach(function(m){r.warnings.push("games["+i+"] "+m);});
    });
    Object.keys(store.atletas).forEach(function(k){
      migrateAthlete(store.atletas[k],k); var ar=validateAthlete(store.atletas[k],k);
      ar.errors.forEach(function(m){r.errors.push("atletas["+k+"] "+m);});
      ar.warnings.forEach(function(m){r.warnings.push("atletas["+k+"] "+m);});
    });
    store.treinos.forEach(function(t,i){
      migrateTraining(t); var tr=validateTraining(t);
      tr.errors.forEach(function(m){r.errors.push("treinos["+i+"] "+m);});
      tr.warnings.forEach(function(m){r.warnings.push("treinos["+i+"] "+m);});
    });
    r.counts={jogos:store.games.length,
      eventos:store.games.reduce(function(n,g){return n+((g.events||[]).length);},0),
      atletas:Object.keys(store.atletas).length,treinos:store.treinos.length};
    r.schemaVersion=SCHEMA_VERSION;
    return finish(r);
  }
  // Projecao por entidades para IndexedDB. Jogos sem eventos embutidos;
  // eventos com chaves de indice desnormalizadas. Nao altera o store.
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
      fastModeDefault:!!s.fastModeDefault,focusModeEnabled:!!s.focusModeEnabled,goalZoneEnabled:!!s.goalZoneEnabled,dashboardTiles:s.dashboardTiles||[],
      playEnabled:!!s.playEnabled,voiceEnabled:s.voiceEnabled===true,posjogo:s.posjogo||null,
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
        delete rec.season; delete rec.escalao; delete rec.teamName;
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
     "goalZoneEnabled","focusModeEnabled","playEnabled","voiceEnabled","dashboardTiles","posjogo"].forEach(function(k){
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
      games:Object.freeze({keyPath:"id",indexes:Object.freeze(["season","escalao","teamId","oppTeamId","date","jornada","teamName"])}),
      events:Object.freeze({keyPath:"_key",indexes:Object.freeze(["gameId","cipa","equipa","season","escalao","teamName","resultado"])}),
      athletes:Object.freeze({keyPath:"_key",indexes:Object.freeze(["cipa","equipa","nomeCurto"])}),
      trainings:Object.freeze({keyPath:"id",indexes:Object.freeze(["season","escalao","teamName","date"])}),
      meta:Object.freeze({keyPath:null,indexes:Object.freeze([])})
    })
  });
export const HandballContracts=Object.freeze({
    SCHEMA_VERSION:SCHEMA_VERSION,ENTITIES:Object.freeze(ENTITIES.slice()),
    RESULTADOS:Object.freeze(RESULTADOS.slice()),SITUACOES:Object.freeze(SITUACOES.slice()),
    ORIGENS:Object.freeze(ORIGENS.slice()),IDB_SCHEMA:IDB_SCHEMA,
    validateEvent:validateEvent,validateGame:validateGame,
    validateAthlete:validateAthlete,validateTraining:validateTraining,
    migrateEvent:migrateEvent,migrateGame:migrateGame,
    migrateAthlete:migrateAthlete,migrateTraining:migrateTraining,
    migrateStore:migrateStore,projectEntities:projectEntities,
    reconstructStore:reconstructStore
  });
