// handball_muse modulo 12-etapa4-posses.mjs
// Posses ligadas derivadas dos eventos ja registados, sem toques novos.
// Etapa 2 (numeros honestos): eventos administrativos nao criam posse,
// 7m ganho+exclusao+remate 7m e uma posse, Bloco Feito/Roubo Feito sao
// transicao defensiva e Falta Sofrida e continuacao do ataque.
import { escHtml, xgOf, pairInfo, isAnnulledEvent, isLossEventForTeam, paceTeamOfEvent, isPaceSimpleEvent, isPaceCompleteEvent } from "./01a-nucleo-estatistico.mjs?v=v8.114.0";
  var TERMINAL = {"Golo":"Golo","Perda Bola":"Perda de bola","Falha Técnica":"Falha técnica","Roubo Sofrido":"Roubo sofrido","Bloco Sofrido":"Bloco sofrido"};
  var SHOTS = ["Golo","Defesa","Fora / Poste"];
  var LOSSES = ["Perda Bola","Falha Técnica","Roubo Sofrido"];
  var ADMIN = ["Time-out","Exclusão 2'","Desqualificação"];
  var TRANSITION = ["Bloco","Roubo Feito"];
  var TEAMS = ["MinhaEquipa","Adversário"];
  function isNum(x){ return typeof x==="number" && isFinite(x); }
  function teamName(g,key){ return key==="MinhaEquipa" ? (g.teamName||"A minha equipa") : (g.oppName||"Adversário"); }
  function fmtTime(t){ t=Math.max(0,Math.round(t||0)); return String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0"); }
  function isSheets(e){ return e.fonte==="Sheets" || e.origem==="sheets"; }
  function isAnnulled(e){ return isAnnulledEvent(e); }
  function hasTime(e){ return e&&e.t!=null&&isFinite(Number(e.t)); }
  function outcomeOf(p){
    var last=p.events[p.events.length-1];
    if(p.transitionOutcome) return p.transitionOutcome;
    if(!last) return "Sem desfecho registado";
    if(TERMINAL[last.resultado]) return TERMINAL[last.resultado];
    if(last.resultado==="Defesa") return "Remate defendido";
    if(last.resultado==="Fora / Poste") return "Remate fora/poste";
    if(last.resultado==="7m") return "7m ganho sem remate registado";
    if(p.closedBy==="mudanca-equipa") return "Mudança de equipa sem desfecho terminal registado";
    if(p.closedBy==="fim-parte") return "Fim da parte sem desfecho terminal registado";
    return "Sem desfecho terminal registado";
  }
  function paceOf(g){
    var out={}; TEAMS.forEach(function(k){out[k]={paceSimples:0,paceCompleto:0};});
    (g.events||[]).forEach(function(e){
      if(!out[e.equipa]||isAnnulled(e)) return;
      var owner=paceTeamOfEvent(e);
      if(isPaceSimpleEvent(e)) out[owner].paceSimples++;
      if(isPaceCompleteEvent(e)) out[owner].paceCompleto++;
    });
    return out;
  }
  function coverageOf(g,used,possessions,meta){
    var all=g.events||[];
    var shots=used.filter(function(e){return SHOTS.indexOf(e.resultado)>=0;});
    var shotsXg=shots.filter(function(e){return xgOf(e)!=null;});
    var withPlayer=used.filter(function(e){return !!(e.jogadora||e.numero!=null||e.cipa);});
    var withSituation=used.filter(function(e){return !!e.situacao;});
    var exactTime=used.filter(function(e){return isNum(e.t)&&!isSheets(e);});
    var blockTime=used.filter(function(e){return isNum(e.t)&&isSheets(e);});
    var terminal=possessions.filter(function(p){return p.terminal;});
    var fonteSheets=all.some(isSheets);
    var semTempo=used.filter(function(e){return !hasTime(e);}).length;
    var anulados=all.filter(isAnnulled).length;
    // Percentagem = verificacoes conhecidas / verificacoes possiveis,
    // somando numeradores e denominadores reais. Sem media de percentagens
    // nem tecto arbitrario: Sheets baixa sozinha por jogadora/tempo exacto.
    var checks=[
      {k:"jogadora",n:withPlayer.length,d:used.length},
      {k:"situacao",n:withSituation.length,d:used.length},
      {k:"tempo exacto",n:exactTime.length,d:used.length},
      {k:"xG reconhecido",n:shotsXg.length,d:shots.length},
      {k:"desfecho terminal",n:terminal.length,d:possessions.length}
    ].filter(function(c){return c.d>0;});
    var num=checks.reduce(function(n,c){return n+c.n;},0);
    var den=checks.reduce(function(n,c){return n+c.d;},0);
    var score=den?Math.round(100*num/den):0;
    var level=!used.length?"sem dados":score>=85?"alta":score>=65?"média":"baixa";
    return {eventosTotal:all.length,eventosUsados:used.length,
      administrativosExcluidos:meta.admin,transicoes:meta.transitions,
      timeoutsExcluidos:meta.timeouts,exclusoesExcluidas:meta.exclusions,
      posses:possessions.length,possesComDesfechoTerminal:terminal.length,
      remates:shots.length,rematesComXg:shotsXg.length,
      eventosComJogadora:withPlayer.length,eventosComSituacao:withSituation.length,
      eventosTempoExacto:exactTime.length,eventosTempoBloco:blockTime.length,
      eventosComTempo:exactTime.length+blockTime.length,
      eventosSemTempo:semTempo,eventosAnuladosExcluidos:anulados,
      fonteSheets:fonteSheets,verificacoesConhecidas:num,verificacoesPossiveis:den,
      verificacoes:checks,percentagem:score,nivel:level,
      denominadores:{golosPorPosse:"golos / posses ligadas",
        xgPorPosse:"xG total (soma, n=remates com xG) / posses ligadas",
        rematesPorPosse:"remates registados / posses ligadas",
        perdasPorPosse:"perdas registadas / posses ligadas"}};
  }
  function buildPossessions(g,options){
    // Eventos anulados na reconciliacao ficam fora de posses e dos dois
    // PACE (original preservado na auditoria). Eventos sem tempo (ex.:
    // golo acrescentado pela reconciliacao) contam no volume/marcador e
    // formam posse derivada assinalada sem tempo: tempo nao inventado,
    // nunca 00:00 nem parte 1 assumida.
    var indexed=(g.events||[]).map(function(e,i){return {e:e,i:i};})
      .filter(function(x){return x.e && TEAMS.indexOf(x.e.equipa)>=0 && !isAnnulled(x.e);})
      .sort(function(a,b){
        var at=hasTime(a.e),bt=hasTime(b.e);
        if(at!==bt)return at?-1:1;
        if(!at)return a.i-b.i;
        return ((a.e.parte||(Number(a.e.t)>=1800?2:1))-(b.e.parte||(Number(b.e.t)>=1800?2:1)))||
          (Number(a.e.t)-Number(b.e.t))||(a.i-b.i);});
    var possessions=[],current=null,used=[],meta={admin:0,transitions:0,timeouts:0,exclusions:0};
    function open(e,team){
      current={id:possessions.length+1,equipa:team||e.equipa,equipaNome:teamName(g,team||e.equipa),
        parte:hasTime(e)?(e.parte||(Number(e.t)>=1800?2:1)):null,
        inicio:hasTime(e)?Number(e.t):null,fim:hasTime(e)?Number(e.t):null,
        semTempo:!hasTime(e),events:[],adminEvents:0,adminEventObjects:[],transitionEvent:null,
        remates:0,rematesComXg:0,golos:0,perdas:0,blocosSofridos:0,xg:0,terminal:false,pendingSeven:false,
        ressaltoDesconhecido:false,closedBy:null,desfecho:null,transitionOutcome:null};
    }
    function close(reason){
      if(!current)return;
      current.closedBy=reason;
      var last=current.events[current.events.length-1];
      current.fim=last&&hasTime(last)?Number(last.t):current.inicio;
      current.parteFim=last?(last.parte||current.parte):current.parte;
      current.desfecho=outcomeOf(current);
      possessions.push(current); current=null;
    }
    indexed.forEach(function(x){
      var e=x.e,parte=hasTime(e)?(e.parte||(Number(e.t)>=1800?2:1)):null;
      if(ADMIN.indexOf(e.resultado)>=0){
        meta.admin++; if(e.resultado==="Time-out")meta.timeouts++; else meta.exclusions++;
        // Exclusao dentro da sequencia 7m pertence a essa posse; fora dela
        // nao cria nem fecha posse nenhuma.
        if(current && parte!=null && parte===current.parte && e.resultado!=="Time-out"){
          current.adminEvents++; current.adminEventObjects.push(e);
        }
        return;
      }
      if(TRANSITION.indexOf(e.resultado)>=0){
        meta.transitions++;
        // Bloco/Roubo Feito e registado pela equipa que defende: fecha a
        // posse da vitima como transicao, nunca abre posse da defensora.
        // Sem posse aberta (ex.: roubo logo apos outro desfecho), a vitima
        // tinha a bola: cria-se a posse derivada so com este desfecho,
        // para perdas/blocos reconciliarem com o nucleo estatistico.
        var pair=pairInfo(e);
        var victim=(pair&&pair.victim&&pair.victim.equipa)||
          (e.equipa==="MinhaEquipa"?"Adversário":"MinhaEquipa");
        if(current && parte!=null && parte!==current.parte) close("fim-parte");
        if(current && current.equipa!==victim) close("mudanca-equipa");
        if(!current){
          // Transicao isolada sem vitima identificada nao fabrica posse.
          if(!(pair&&pair.victim&&pair.victim.identified)) return;
          open(e,victim);
        }
        current.transitionOutcome=e.resultado==="Bloco"?"Bloco sofrido (transição)":"Roubo feito pelo adversário (transição)";
        if(e.resultado==="Roubo Feito")current.perdas++;
        if(e.resultado==="Bloco")current.blocosSofridos++;
        current.transitionEvent=e;
        current.terminal=true; close("transicao-defensiva");
        return;
      }
      used.push(e);
      var semTempo=!hasTime(e);
      if(semTempo&&current) close("antes-sem-tempo");
      if(current && parte!==current.parte) close("fim-parte");
      if(current && e.equipa!==current.equipa) close("mudanca-equipa");
      if(!current) open(e);
      var prev=current.events[current.events.length-1];
      if(prev && SHOTS.indexOf(prev.resultado)>=0 && prev.resultado!=="Golo" && !current.pendingSeven)
        current.ressaltoDesconhecido=true;
      current.events.push(e);
      if(SHOTS.indexOf(e.resultado)>=0){current.remates++;if(xgOf(e)!=null)current.rematesComXg++;}
      if(e.resultado==="Golo") current.golos++;
      if(isLossEventForTeam(e,current.equipa)) current.perdas++;
      if(e.resultado==="Bloco Sofrido") current.blocosSofridos++;
      current.xg+=xgOf(e)||0;
      if(e.resultado==="7m"){ current.pendingSeven=true; return; }
      if(current.pendingSeven && e.tipo==="7m" && SHOTS.indexOf(e.resultado)>=0){
        current.pendingSeven=false; current.terminal=true; close("remate-7m"); return;
      }
      if(TERMINAL[e.resultado]){ current.terminal=true; close("desfecho-terminal"); return; }
      if(semTempo&&current) close("sem-tempo");
    });
    close("fim-registo");
    possessions.forEach(function(p,i){
      var next=possessions[i+1];
      p.eventos=p.events.length;
      p.duracaoRegistada=p.semTempo?null:Math.max(0,(p.fim||0)-(p.inicio||0));
      p.janelaEstimada=p.semTempo?null:
        (next&&!next.semTempo&&next.parte===p.parte)?Math.max(0,(next.inicio||0)-(p.inicio||0)):p.duracaoRegistada;
      var known=p.events.filter(function(e){return (e.jogadora||e.numero!=null)&&e.situacao&&hasTime(e)&&!isSheets(e);}).length;
      p.confiancaScore=p.events.length?Math.round(100*((p.terminal?1:0)+(p.ressaltoDesconhecido?0:1)+known/p.events.length)/3)/100:0;
      p.confianca=p.confiancaScore>=0.85?"alta":p.confiancaScore>=0.6?"média":"baixa";
      if(!(options&&options.keepEvents)) delete p.events;
    });
    return {events:used,possessions:possessions,meta:meta};
  }
  function emptyStats(){return {posses:0,possesComTempo:0,possesSemTempo:0,golos:0,xg:0,remates:0,rematesComXg:0,duracao:0,duracaoRegistada:0,perdas:0,blocosSofridos:0,desfechos:{},possesTerminais:0,ressaltoDesconhecido:0,paceSimples:0,paceCompleto:0};}
  function possessionStats(g){
    g=g||{}; var built=buildPossessions(g),pace=paceOf(g),out={};
    TEAMS.forEach(function(k){out[k]=emptyStats();out[k].paceSimples=pace[k].paceSimples;out[k].paceCompleto=pace[k].paceCompleto;});
    built.possessions.forEach(function(p){
      var o=out[p.equipa]; o.posses++;o.golos+=p.golos;o.xg+=p.xg;o.remates+=p.remates;
      o.perdas+=p.perdas;o.blocosSofridos+=p.blocosSofridos||0;
      if(p.semTempo)o.possesSemTempo++;
      else{o.possesComTempo++;o.duracao+=p.janelaEstimada||0;o.duracaoRegistada+=p.duracaoRegistada||0;}
      if(p.terminal)o.possesTerminais++; if(p.ressaltoDesconhecido)o.ressaltoDesconhecido++;
      o.desfechos[p.desfecho]=(o.desfechos[p.desfecho]||0)+1;
    });
    built.events.forEach(function(e){if(SHOTS.indexOf(e.resultado)>=0&&xgOf(e)!=null)out[e.equipa].rematesComXg++;});
    TEAMS.forEach(function(k){var o=out[k];
      o.golosPorPosse=o.posses?o.golos/o.posses:0;o.xgPorPosse=o.posses?o.xg/o.posses:0;
      o.rematesPorPosse=o.posses?o.remates/o.posses:0;o.perdasPorPosse=o.posses?o.perdas/o.posses:0;
      o.duracaoMedia=o.possesComTempo?o.duracao/o.possesComTempo:null;
      o.duracaoRegistadaMedia=o.possesComTempo?o.duracaoRegistada/o.possesComTempo:null;});
    out.possessions=built.possessions;
    out.coverage=coverageOf(g,built.events,built.possessions,built.meta);
    out.reconciliacao="PACE simples = remates + perdas sem remate + blocos sofridos. PACE completo = todos os registos excepto Time-out, exclusões e desqualificação (inclui Falta Sofrida, 7m ganho, Bloco/Bloco Sofrido e Roubo Feito/Sofrido); o par conta uma vez na equipa que sofreu nos dois PACE. Posses ligadas = ataques derivados; usa posses para eficiência e PACE simples/PACE completo para volume/ritmo. Não somar os três. Eventos anulados na reconciliação não contam em posses nem em PACE simples/PACE completo; eventos sem tempo contam no volume e ficam assinalados, sem tempo inventado.";
    return out;
  }
  function coverageText(c){
    if(!c||!c.eventosUsados)return "Cobertura: sem eventos ofensivos utilizáveis para posses"+
      (c&&c.eventosAnuladosExcluidos?" ("+c.eventosAnuladosExcluidos+" anulado(s) excluído(s) de posses e de PACE simples/PACE completo)":"")+".";
    return "Cobertura "+c.nivel+" ("+c.percentagem+"% = "+c.verificacoesConhecidas+"/"+c.verificacoesPossiveis+" verificações): "+
      c.eventosUsados+"/"+c.eventosTotal+" eventos ofensivos usados, "+c.administrativosExcluidos+" administrativo(s) fora das posses ("+
      c.timeoutsExcluidos+" Time-out, "+c.exclusoesExcluidas+" exclusões/desqualificações), "+c.transicoes+" transição(ões) defensiva(s), "+
      c.possesComDesfechoTerminal+"/"+c.posses+" posses com desfecho terminal, xG em "+c.rematesComXg+"/"+c.remates+
      " remates, jogadora em "+c.eventosComJogadora+"/"+c.eventosUsados+", situação em "+c.eventosComSituacao+"/"+c.eventosUsados+
      ", tempo exacto em "+c.eventosTempoExacto+"/"+c.eventosUsados+
      (c.eventosTempoBloco?(", tempo por bloco Sheets em "+c.eventosTempoBloco+"/"+c.eventosUsados):"")+
      (c.eventosSemTempo?(", "+c.eventosSemTempo+" evento(s) sem tempo registado (tempo desconhecido, nao zero)"):"")+
      (c.eventosAnuladosExcluidos?(", "+c.eventosAnuladosExcluidos+" evento(s) anulado(s) fora de posses e de PACE simples/PACE completo"):"")+
      (c.fonteSheets?"; fonte Sheets antiga sem jogadora, tratar como estimativa":"")+".";
  }
  function possessionText(g){
    var st=possessionStats(g),a=st.MinhaEquipa,b=st["Adversário"];
    var fmt=function(o){var pp=function(v){return o.posses?v.toFixed(2).replace(".",","):"—";};
      return o.posses+" posses"+(o.possesSemTempo?" ("+o.possesSemTempo+" sem tempo)":"")+", "+pp(o.golosPorPosse)+" golos/posse, xG total "+o.xg.toFixed(2).replace(".",",")+
      " (n="+o.rematesComXg+" remates; "+pp(o.xgPorPosse)+"/posse), "+pp(o.rematesPorPosse)+
      " remates/posse, "+pp(o.perdasPorPosse)+" perdas/posse, janela média "+
      (o.duracaoMedia==null?"— (sem posses com tempo)":Math.round(o.duracaoMedia)+"s")+
      ", PACE simples "+o.paceSimples+", PACE completo "+o.paceCompleto;};
    return (g.teamName||"A minha equipa")+": "+fmt(a)+" · "+(g.oppName||"Adversário")+": "+fmt(b)+
      " (posses derivadas; início real não registado). "+st.reconciliacao+" "+coverageText(st.coverage);
  }
  function possessionHtml(g){
    var st=possessionStats(g),a=st.MinhaEquipa,b=st["Adversário"],c=st.coverage;
    var f2=function(x){return Number(x||0).toFixed(2).replace(".",",");};
    var pct=function(x,y){var m=Math.max(Math.abs(x),Math.abs(y),0.0001);return Math.max(2,Math.round(100*Math.abs(x)/m));};
    var metric=function(label,va,vb,ta,tb,note){
      return "<div class=\"possMetric\"><div class=\"possVal possValL\"><b>"+ta+"</b>"+(note&&note[0]?"<small>"+note[0]+"</small>":"")+"</div>"+
      "<div class=\"possMid\"><span>"+label+"</span><div class=\"possBars\"><i class=\"possBarL\" style=\"width:"+pct(va,vb)+"%\"></i><i class=\"possBarA\" style=\"width:"+pct(vb,va)+"%\"></i></div></div>"+
      "<div class=\"possVal possValA\"><b>"+tb+"</b>"+(note&&note[1]?"<small>"+note[1]+"</small>":"")+"</div></div>";};
    var teamCard=function(k){
      var o=st[k],cls=k==="MinhaEquipa"?"possTeamL":"possTeamA";
      var outcomes=Object.keys(o.desfechos).sort().map(function(d){return "<span class=\"possChip\">"+escHtml(d)+" <b>"+o.desfechos[d]+"</b></span>";}).join("")||"<span class=\"possChip\">Sem desfechos</span>";
      return "<article class=\"possTeam "+cls+"\"><h4>"+escHtml(teamName(g,k))+"</h4>"+
      "<div class=\"possKpis\">"+
      "<div><b>"+o.paceSimples+"</b><span>PACE simples</span></div>"+
      "<div><b>"+o.paceCompleto+"</b><span>PACE completo</span></div>"+
      "<div><b>"+(o.duracaoMedia==null?"—":Math.round(o.duracaoMedia)+"s")+"</b><span>janela média"+(o.possesSemTempo?" ("+o.possesSemTempo+" sem tempo fora)":"")+"</span></div>"+
      "<div><b>"+o.possesTerminais+"/"+o.posses+"</b><span>desfecho terminal</span></div></div>"+
      "<div class=\"possChips\">"+outcomes+"</div></article>";};
    var checks=(c.verificacoes||[]).map(function(x){
      return "<span class=\"possChip\">"+escHtml(x.k)+" <b>"+x.n+"/"+x.d+"</b></span>";}).join("");
    var list=st.possessions.map(function(p){
      return "<div class=\"gameRow\"><span>#"+p.id+" · "+(p.semTempo?"parte/tempo desconhecidos":p.parte+".ª parte · "+fmtTime(p.inicio)+"–"+fmtTime(p.fim))+
      " · <b>"+escHtml(p.equipaNome)+"</b> · "+escHtml(p.desfecho)+"</span><span>"+p.remates+" rem. · "+p.perdas+
      " perd. · xG total "+f2(p.xg)+" (n="+p.rematesComXg+" com xG) · janela "+(p.janelaEstimada==null?"desconhecida":Math.round(p.janelaEstimada)+"s")+" · confiança "+p.confianca+
      (p.adminEvents?" · "+p.adminEvents+" administrativo(s) na sequência":"")+
      (p.ressaltoDesconhecido?" · ressalto desconhecido":"")+"</span></div>";}).join("");
    return "<section class=\"possSection\" aria-label=\"Posses, PACE simples e PACE completo\">"+
      "<div class=\"possHead\"><div><h3>Posses e ritmo</h3><p>Eficiência por posse · confronto directo</p></div>"+
      "<span class=\"possCoverageChip\">Cobertura "+escHtml(c.nivel)+" · "+c.percentagem+"%</span></div>"+
      "<div class=\"possTeams\"><span class=\"possNameL\">"+escHtml(teamName(g,"MinhaEquipa"))+"</span><span class=\"possVs\">vs</span><span class=\"possNameA\">"+escHtml(teamName(g,"Adversário"))+"</span></div>"+
      "<div class=\"possMetrics\">"+
      metric("Posses",a.posses,b.posses,a.posses,b.posses)+
      metric("Golos / posse",a.golosPorPosse,b.golosPorPosse,a.posses?f2(a.golosPorPosse):"—",b.posses?f2(b.golosPorPosse):"—",[a.golos+" golos",b.golos+" golos"])+
      metric("xG / posse",a.xgPorPosse,b.xgPorPosse,a.posses?f2(a.xgPorPosse):"—",b.posses?f2(b.xgPorPosse):"—",
        ["xG total "+f2(a.xg)+" · n="+a.rematesComXg,"xG total "+f2(b.xg)+" · n="+b.rematesComXg])+
      metric("Remates / posse",a.rematesPorPosse,b.rematesPorPosse,a.posses?f2(a.rematesPorPosse):"—",b.posses?f2(b.rematesPorPosse):"—",[a.remates+" remates",b.remates+" remates"])+
      metric("Perdas / posse · menos é melhor",a.perdasPorPosse,b.perdasPorPosse,a.posses?f2(a.perdasPorPosse):"—",b.posses?f2(b.perdasPorPosse):"—",[a.perdas+" perdas",b.perdas+" perdas"])+
      "</div>"+
      "<div class=\"possTeamGrid\">"+teamCard("MinhaEquipa")+teamCard("Adversário")+"</div>"+
      "<div class=\"possCoverage\"><div class=\"possCoverageTop\"><b>Cobertura "+escHtml(c.nivel)+"</b><span>"+c.verificacoesConhecidas+"/"+c.verificacoesPossiveis+" verificações · "+c.eventosUsados+"/"+c.eventosTotal+" eventos ofensivos</span><strong>"+c.percentagem+"%</strong></div>"+
      "<div class=\"possCoverageTrack\"><i style=\"width:"+Math.max(0,Math.min(100,c.percentagem))+"%\"></i></div>"+
      "<div class=\"possChips\">"+checks+
      "<span class=\"possChip\">administrativos fora <b>"+c.administrativosExcluidos+"</b></span>"+
      "<span class=\"possChip\">transições defensivas <b>"+c.transicoes+"</b></span></div></div>"+
      "<details class=\"possDetails\"><summary>Como ler posses, PACE simples e PACE completo</summary>"+
      "<p>Posses ligadas são ataques derivados dos eventos. Exclusão, desqualificação e Time-out não criam posse; 7m ganho + exclusão + remate de 7m é uma só posse. Bloco Feito/Roubo Feito fecham a posse adversária como transição e Bloco/Roubo Sofrido fecham a própria; Falta Sofrida continua o ataque. A recuperação real da bola não é registada.</p>"+
      "<p>"+escHtml(st.reconciliacao)+"</p>"+
      "<p>"+escHtml(coverageText(c))+" Denominadores: "+escHtml(c.denominadores.golosPorPosse)+"; "+escHtml(c.denominadores.xgPorPosse)+".</p></details>"+
      "<details class=\"possDetails\"><summary>Ver posses ligadas uma a uma ("+st.possessions.length+")</summary>"+(list||"<p class=\"hint\">Sem posses deriváveis.</p>")+"</details></section>";
  }
export const HandballPossessions=Object.freeze({stats:possessionStats,text:possessionText,html:possessionHtml,coverageText:coverageText,buildPossessions:buildPossessions,isAnnulled:isAnnulled});
