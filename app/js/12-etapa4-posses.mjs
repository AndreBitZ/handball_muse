// handball_muse modulo 12-etapa4-posses.mjs
// Posses ligadas derivadas dos eventos ja registados, sem toques novos.
// ES module: importa utilidades/xG explicitamente; interface congelada
// HandballPossessions e tres nomes de compatibilidade para ecras classicos.
import { escHtml, xgOf } from "./01-utils-xg.mjs";
  var TERMINAL = {
    "Golo":"Golo",
    "Perda Bola":"Perda de bola",
    "Falha Técnica":"Falha técnica",
    "Roubo Sofrido":"Roubo sofrido"
  };
  var SHOTS = ["Golo","Defesa","Fora / Poste"];
  var LOSSES = ["Perda Bola","Falha Técnica","Roubo Sofrido"];
  var TEAMS = ["MinhaEquipa","Adversário"];

  function isNum(x){ return typeof x==="number" && isFinite(x); }
  function teamName(g,key){ return key==="MinhaEquipa" ? (g.teamName||"A minha equipa") : (g.oppName||"Adversário"); }
  function fmtTime(t){
    t=Math.max(0,Math.round(t||0));
    return String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0");
  }
  function outcomeOf(p){
    var last=p.events[p.events.length-1];
    if(!last) return "Sem desfecho registado";
    if(TERMINAL[last.resultado]) return TERMINAL[last.resultado];
    if(last.resultado==="Defesa") return "Remate defendido";
    if(last.resultado==="Fora / Poste") return "Remate fora/poste";
    if(last.resultado==="Roubo Feito") return "Roubo feito";
    if(last.resultado==="Bloco") return "Bloco";
    if(p.closedBy==="mudanca-equipa") return "Mudança de equipa sem desfecho terminal registado";
    if(p.closedBy==="fim-parte") return "Fim da parte sem desfecho terminal registado";
    return "Sem desfecho terminal registado";
  }
  function coverageOf(g,events,possessions){
    var all=g.events||[];
    var shots=events.filter(function(e){return SHOTS.indexOf(e.resultado)>=0;});
    var shotsXg=shots.filter(function(e){return xgOf(e)!=null;});
    var withPlayer=events.filter(function(e){return !!(e.jogadora||e.numero!=null||e.cipa);});
    var withSituation=events.filter(function(e){return !!e.situacao;});
    var withTime=events.filter(function(e){return isNum(e.t);});
    var terminal=possessions.filter(function(p){return p.terminal;});
    var fonteSheets=all.some(function(e){return e.fonte==="Sheets";});
    var pct=function(n,d){return d?Math.round(100*n/d):0;};
    var score=events.length ? Math.round((
      pct(withTime.length,events.length)+
      pct(shotsXg.length,shots.length||1)+
      pct(terminal.length,possessions.length||1)+
      pct(withSituation.length,events.length)
    )/4) : 0;
    if(fonteSheets) score=Math.min(score,69);
    var level=!events.length ? "sem dados" : score>=85 ? "alta" : score>=65 ? "média" : "baixa";
    return {
      eventosTotal:all.length,
      eventosUsados:events.length,
      timeoutsExcluidos:all.length-events.length,
      posses:possessions.length,
      possesComDesfechoTerminal:terminal.length,
      remates:shots.length,
      rematesComXg:shotsXg.length,
      eventosComJogadora:withPlayer.length,
      eventosComSituacao:withSituation.length,
      eventosComTempo:withTime.length,
      fonteSheets:fonteSheets,
      percentagem:score,
      nivel:level,
      denominadores:{
        golosPorPosse:"golos / posses ligadas",
        xgPorPosse:"xG dos remates com zona/tipo reconhecido / posses ligadas",
        rematesPorPosse:"remates registados / posses ligadas",
        perdasPorPosse:"perdas registadas / posses ligadas"
      }
    };
  }
  function buildPossessions(g){
    var indexed=(g.events||[]).map(function(e,i){return {e:e,i:i};});
    var events=indexed.filter(function(x){return x.e && x.e.resultado!=="Time-out" && TEAMS.indexOf(x.e.equipa)>=0;})
      .sort(function(a,b){
        return ((a.e.parte||1)-(b.e.parte||1)) || ((a.e.t||0)-(b.e.t||0)) || (a.i-b.i);
      }).map(function(x){return x.e;});
    var possessions=[];
    var current=null;
    function close(reason){
      if(!current) return;
      current.closedBy=reason;
      current.fim=current.events[current.events.length-1].t||current.inicio;
      current.parteFim=current.events[current.events.length-1].parte||current.parte;
      current.desfecho=outcomeOf(current);
      possessions.push(current);
      current=null;
    }
    events.forEach(function(e){
      var parte=e.parte||1;
      if(current && parte!==current.parte) close("fim-parte");
      if(current && e.equipa!==current.equipa) close("mudanca-equipa");
      if(!current){
        current={
          id:possessions.length+1,
          equipa:e.equipa,
          equipaNome:teamName(g,e.equipa),
          parte:parte,
          inicio:e.t||0,
          fim:e.t||0,
          events:[],
          remates:0,golos:0,perdas:0,xg:0,
          terminal:false,
          ressaltoDesconhecido:false,
          closedBy:null,
          desfecho:null
        };
      }
      if(current.events.length && SHOTS.indexOf(current.events[current.events.length-1].resultado)>=0 &&
         current.events[current.events.length-1].resultado!=="Golo"){
        current.ressaltoDesconhecido=true;
      }
      current.events.push(e);
      if(SHOTS.indexOf(e.resultado)>=0) current.remates++;
      if(e.resultado==="Golo") current.golos++;
      if(LOSSES.indexOf(e.resultado)>=0) current.perdas++;
      if(typeof xgOf==="function") current.xg+=xgOf(e)||0;
      if(TERMINAL[e.resultado]){
        current.terminal=true;
        close("desfecho-terminal");
      }
    });
    close("fim-registo");
    possessions.forEach(function(p,i){
      var next=possessions[i+1];
      p.eventos=p.events.length;
      p.duracaoRegistada=Math.max(0,(p.fim||0)-(p.inicio||0));
      // Janela comparavel com a metrica anterior: ate ao primeiro evento da
      // posse seguinte na mesma parte. E uma janela estimada, nao a duracao
      // exacta desde a recuperacao da bola, que nao e registada.
      p.janelaEstimada=(next && next.parte===p.parte) ? Math.max(0,(next.inicio||0)-(p.inicio||0)) : p.duracaoRegistada;
      p.confianca=p.terminal && !p.ressaltoDesconhecido ? "alta" : p.terminal ? "média" : "baixa";
      delete p.events;
    });
    return {events:events,possessions:possessions};
  }
  function emptyStats(){
    return {posses:0,golos:0,xg:0,duracao:0,duracaoRegistada:0,remates:0,perdas:0,
      desfechos:{},possesTerminais:0,ressaltoDesconhecido:0};
  }
  function possessionStats(g){
    g=g||{};
    var built=buildPossessions(g);
    var out={};
    TEAMS.forEach(function(k){out[k]=emptyStats();});
    built.possessions.forEach(function(p){
      var o=out[p.equipa]||(out[p.equipa]=emptyStats());
      o.posses++;
      o.golos+=p.golos;
      o.xg+=p.xg;
      o.remates+=p.remates;
      o.perdas+=p.perdas;
      o.duracao+=p.janelaEstimada;
      o.duracaoRegistada+=p.duracaoRegistada;
      if(p.terminal)o.possesTerminais++;
      if(p.ressaltoDesconhecido)o.ressaltoDesconhecido++;
      o.desfechos[p.desfecho]=(o.desfechos[p.desfecho]||0)+1;
    });
    TEAMS.forEach(function(k){
      var o=out[k];
      o.golosPorPosse=o.posses?o.golos/o.posses:0;
      o.xgPorPosse=o.posses?o.xg/o.posses:0;
      o.rematesPorPosse=o.posses?o.remates/o.posses:0;
      o.perdasPorPosse=o.posses?o.perdas/o.posses:0;
      o.duracaoMedia=o.posses?o.duracao/o.posses:0;
      o.duracaoRegistadaMedia=o.posses?o.duracaoRegistada/o.posses:0;
    });
    out.possessions=built.possessions;
    out.coverage=coverageOf(g,built.events,built.possessions);
    return out;
  }
  function coverageText(c){
    if(!c || !c.eventosUsados) return "Cobertura: sem eventos utilizáveis para posses.";
    return "Cobertura "+c.nivel+" ("+c.percentagem+"%): "+c.eventosUsados+"/"+c.eventosTotal+
      " eventos usados, "+c.timeoutsExcluidos+" Time-out excluído(s), "+
      c.possesComDesfechoTerminal+"/"+c.posses+" posses com desfecho terminal, xG em "+
      c.rematesComXg+"/"+c.remates+" remates, jogadora em "+c.eventosComJogadora+"/"+c.eventosUsados+
      " eventos"+(c.fonteSheets?"; fonte Sheets antiga, tempos por bloco e sem jogadora, tratar como estimativa":"")+".";
  }
  function possessionText(g){
    var st=possessionStats(g), a=st.MinhaEquipa, b=st["Adversário"];
    var fmt=function(o){return o.posses+" posses, "+o.golosPorPosse.toFixed(2)+" golos/posse, xG/posse "+
      o.xgPorPosse.toFixed(2)+", "+o.rematesPorPosse.toFixed(2)+" remates/posse, "+
      o.perdasPorPosse.toFixed(2)+" perdas/posse, ataque médio "+Math.round(o.duracaoMedia)+"s";};
    return (g.teamName||"A minha equipa")+": "+fmt(a)+" · "+(g.oppName||"Adversário")+": "+fmt(b)+
      " (posses ligadas derivadas dos eventos, sem toques novos; início real da posse não é registado, duração é janela estimada até à posse seguinte; não é posse oficial). "+
      coverageText(st.coverage);
  }
  function possessionHtml(g){
    var st=possessionStats(g);
    var rows=TEAMS.map(function(k){
      var o=st[k];
      var desfechos=Object.keys(o.desfechos).sort().map(function(d){return d+": "+o.desfechos[d];}).join(" · ")||"—";
      return "<tr><td>"+escHtml(teamName(g,k))+"</td><td>"+o.posses+"</td><td>"+o.golos+" ("+o.golosPorPosse.toFixed(2)+"/posse)</td>"+
        "<td>"+o.xg.toFixed(2)+" ("+o.xgPorPosse.toFixed(2)+"/posse)</td>"+
        "<td>"+o.remates+" ("+o.rematesPorPosse.toFixed(2)+"/posse)</td>"+
        "<td>"+o.perdas+" ("+o.perdasPorPosse.toFixed(2)+"/posse)</td>"+
        "<td>"+Math.round(o.duracaoMedia)+"s</td><td>"+o.possesTerminais+"/"+o.posses+"</td><td>"+escHtml(desfechos)+"</td></tr>";
    }).join("");
    var list=st.possessions.map(function(p){
      return "<div class=\"gameRow\"><span>#"+p.id+" · "+p.parte+".ª parte · "+fmtTime(p.inicio)+"–"+fmtTime(p.fim)+
        " · <b>"+escHtml(p.equipaNome)+"</b> · "+escHtml(p.desfecho)+"</span><span>"+p.remates+" rem. · "+
        p.perdas+" perd. · xG "+p.xg.toFixed(2)+" · janela "+Math.round(p.janelaEstimada)+"s · confiança "+p.confianca+
        (p.ressaltoDesconhecido?" · ressalto desconhecido":"")+"</span></div>";
    }).join("");
    return "<h3>Posses ligadas (derivadas)</h3>"+
      "<p class=\"hint\">Início e fim são os eventos registados que abrem e fecham cada posse. A recuperação real da bola não é registada; a duração média usa a janela estimada até à posse seguinte. Sem toques novos e sem posse oficial inventada.</p>"+
      "<div class=\"tableWrap\"><table><tr><th>Equipa</th><th>Posses</th><th>Golos</th><th>xG</th><th>Remates</th><th>Perdas</th><th>Janela média</th><th>Desfecho terminal</th><th>Desfechos</th></tr>"+rows+"</table></div>"+
      "<p class=\"hint\">"+escHtml(coverageText(st.coverage))+" Denominadores: "+escHtml(st.coverage.denominadores.golosPorPosse)+"; "+
      escHtml(st.coverage.denominadores.xgPorPosse)+".</p>"+
      "<details><summary>Ver posses ligadas uma a uma ("+st.possessions.length+")</summary>"+(list||"<p class=\"hint\">Sem posses deriváveis.</p>")+"</details>";
  }

export const HandballPossessions=Object.freeze({
    stats:possessionStats,
    text:possessionText,
    html:possessionHtml,
    coverageText:coverageText
  });
globalThis.HandballPossessions=HandballPossessions;
// Compatibilidade explicita com os ecras existentes.
globalThis.possessionStats=HandballPossessions.stats;
globalThis.possessionText=HandballPossessions.text;
globalThis.possessionHtml=HandballPossessions.html;
