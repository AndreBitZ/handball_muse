// Template PDF premium A4 (v8.180.0): em vez de despejar o ecra,
// constroi documento proprio a partir da vista actual — capa,
// resumo executivo, secoes limpas e apendices (detalhe/FAP).
// Sem dados novos: so reorganiza o que ja esta renderizado,
// com denominadores visiveis e FAP sempre separado.
const norm=s=>String(s||"").replace(/\s+/g," ").trim();
const key=s=>norm(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function cleanClone(el){
  const c=el.cloneNode(true);
  c.querySelectorAll("button,select,input,textarea,iframe,video,.noPrint,.kickToggle,"+
    ".goalConsultFilters,.goalZoneChips,.relActions,.hm-tabs,.teamRosterTools,"+
    ".athleteDeleteHelp,.tcReportRow,summary").forEach(n=>n.remove());
  c.querySelectorAll("a").forEach(a=>a.replaceWith(...a.childNodes));
  c.querySelectorAll("[data-action]").forEach(n=>n.removeAttribute("data-action"));
  // Listas longas nao viram parede: corta com nota de denominador.
  const cap=(sel,max,label)=>{
    const items=[...c.querySelectorAll(sel)];
    if(items.length>max){
      items.slice(max).forEach(n=>n.remove());
      const note=c.ownerDocument.createElement("p");
      note.className="pdfNote";
      note.textContent=`A mostrar ${max} de ${items.length} ${label}; detalhe completo no ecrã.`;
      items[max-1].after(note);
    }
  };
  cap(".kickEvidenceRow",8,"eventos-evidência");
  cap(".athleteClipCard",6,"cortes");
  cap(".calendarRow",12,"jogos do calendário");
  cap(".rosterCard,.rosterVisualCard,.relPlayerCard",18,"atletas");
  c.querySelectorAll("table").forEach(t=>{
    const rows=[...t.querySelectorAll("tbody tr")];
    if(rows.length>12){
      rows.slice(12).forEach(r=>r.remove());
      const note=c.ownerDocument.createElement("p");
      note.className="pdfNote";
      note.textContent=`Tabela curta: primeiras 12 de ${rows.length} linhas; detalhe completo no ecrã.`;
      t.after(note);
    }
  });
  return c;
}

function headingOf(el){
  const h=el.querySelector(":scope > .relSectionHead h3,:scope > .tcSectionHead h3,"+
    ":scope > .athleteSectionHead h3,:scope > .kickHead h4,:scope > h3,:scope > h4,"+
    ".relSectionHead h3,.tcSectionHead h3,.athleteSectionHead h3,.kickHead h4");
  return norm(h?.textContent);
}
function eyebrowOf(el){
  const e=el.querySelector(".relSectionHead span,.tcEyebrow,.athleteSectionHead span,.screenEyebrow");
  return norm(e?.textContent);
}

export function buildPremiumPrint(doc,target,surfaceLabel){
  doc.getElementById("hmPrintPremium")?.remove();
  if(!target)return null;
  const title=norm(target.querySelector("h2,h1")?.textContent)||surfaceLabel||"Relatório";
  const eyebrow=norm(target.querySelector(".screenEyebrow,.tcEyebrow")?.textContent)||surfaceLabel||"handball_muse";
  const subs=[...target.querySelectorAll(".screenHero p,.relHero p,.perfilTopo p,.printContext,.tcSubTitle")]
    .map(p=>norm(p.textContent)).filter(Boolean);
  const subtitle=[...new Map(subs.map(s=>[key(s),s])).values()].slice(0,3);
  const date=new Date().toLocaleDateString("pt-PT",{day:"numeric",month:"long",year:"numeric"});

  // Resumo executivo: KPI ja renderizados, uma vez cada.
  const kpis=[];const seenKpi=new Set();
  target.querySelectorAll(".relKpi,.tcKpi,.heroStat,.athleteKpi").forEach(el=>{
    const value=norm(el.querySelector("b")?.textContent);
    const label=norm(el.querySelector("span")?.textContent);
    const detail=norm(el.querySelector("small")?.textContent);
    if(!value||!label)return;
    const k=key(label+"|"+value);
    if(seenKpi.has(k))return;
    seenKpi.add(k);kpis.push({value,label,detail});
  });

  // Confronto frente a frente (Kickoff) entra no resumo, nao repetido.
  const cmpRows=[...target.querySelectorAll(".kickCmpRow")].slice(0,7).map(r=>({
    a:norm(r.querySelector(".kickCmpVal")?.textContent),
    mid:norm(r.querySelector(".kickCmpMid")?.textContent),
    b:norm(r.querySelectorAll(".kickCmpVal")[1]?.textContent)
  })).filter(r=>r.mid);
  const cmpHead=[...target.querySelectorAll(".kickCmpHead b")].map(b=>norm(b.textContent)).filter(Boolean);

  // Secoes: candidatas de topo, sem duplicar titulo+conteudo.
  const sel=".relSection,.teamCollectiveSection,.athleteSection,.kickCard,.goalConsult,"+
    ".liveStatCard,.possSection";
  const all=[...target.querySelectorAll(sel)];
  const tops=all.filter(el=>!all.some(o=>o!==el&&o.contains(el)));
  const seenSec=new Set();const main=[],detail=[],fap=[];
  for(const el of tops){
    const head=headingOf(el);
    const text=norm(el.textContent);
    if(text.length<12)continue;
    if(el.classList.contains("kickCard")&&/compara/i.test(head)&&cmpRows.length)continue;
    const k=key(head+"|"+text.slice(0,240));
    if(seenSec.has(k))continue;
    seenSec.add(k);
    const isFap=/\bfap\b|oficial/i.test(eyebrowOf(el)+" "+head)||
      el.classList.contains("relSectionFap")||el.classList.contains("teamFap");
    const rows=el.querySelectorAll("tbody tr,.calendarRow,.gameRow").length;
    const bucket=isFap?fap:(rows>12||text.length>4200?detail:main);
    bucket.push(el);
  }
  // Mapas e cartoes primeiro dentro do corpo principal.
  const rank=el=>el.querySelector("svg")?0:el.classList.contains("kickCard")?1:2;
  main.sort((a,b)=>rank(a)-rank(b));

  const sectionHtml=(el,i)=>{
    const head=headingOf(el)||"Detalhe";
    const eye=eyebrowOf(el);
    const clone=cleanClone(el);
    clone.querySelectorAll(".relSectionHead,.tcSectionHead,.athleteSectionHead,.kickHead")
      .forEach(n=>n.remove());
    return `<section class="pdfSection"><div class="pdfSecHead">`+
      `<span class="pdfSecNum">${String(i+1).padStart(2,"0")}</span><div>`+
      (eye?`<span class="pdfEyebrow">${esc(eye)}</span>`:"")+
      `<h3>${esc(head)}</h3></div></div><div class="pdfSecBody">${clone.innerHTML}</div></section>`;
  };

  const root=doc.createElement("div");
  root.id="hmPrintPremium";
  root.innerHTML=
   `<header class="pdfCover"><div class="pdfCoverTop"><span>handball_muse</span>`+
   `<span>${esc(date)}</span></div><span class="pdfEyebrow pdfEyebrowLight">${esc(eyebrow)}</span>`+
   `<h1>${esc(title)}</h1>`+
   subtitle.map(s=>`<p class="pdfCoverSub">${esc(s)}</p>`).join("")+
   `<div class="pdfCoverRule"></div>`+
   `<p class="pdfCoverNote">Dados obtidos na app e dados FAP oficiais sempre separados. `+
   `Valores com denominador/amostra; nada inventado onde o registo não chega.</p></header>`+
   ((kpis.length||cmpRows.length)?`<section class="pdfSummary"><span class="pdfEyebrow">Resumo executivo</span>`+
     `<h2>O essencial numa página</h2>`+
     (kpis.length?`<div class="pdfKpis">${kpis.slice(0,8).map(k=>
       `<article class="pdfKpi"><span>${esc(k.label)}</span><b>${esc(k.value)}</b>`+
       (k.detail?`<small>${esc(k.detail)}</small>`:"")+`</article>`).join("")}</div>`:"")+
     (cmpRows.length?`<div class="pdfCmp"><div class="pdfCmpHead"><b>${esc(cmpHead[0]||"Equipa A")}</b>`+
       `<span>confronto · diferença</span><b>${esc(cmpHead[1]||"Equipa B")}</b></div>`+
       cmpRows.map(r=>`<div class="pdfCmpRow"><b>${esc(r.a)}</b><span>${esc(r.mid)}</span><b>${esc(r.b)}</b></div>`).join("")+
       `</div>`:"")+`</section>`:"")+
   main.map(sectionHtml).join("")+
   (detail.length?`<div class="pdfAppendix"><span class="pdfEyebrow">Apêndice</span><h2>Detalhe</h2>`+
     detail.map(sectionHtml).join("")+`</div>`:"")+
   (fap.length?`<div class="pdfAppendix pdfAppendixFap"><span class="pdfEyebrow">Apêndice · fonte oficial</span>`+
     `<h2>Dados FAP — oficial, separados</h2>`+fap.map(sectionHtml).join("")+`</div>`:"");
  doc.body.appendChild(root);
  doc.body.classList.add("printPremium");
  return root;
}

export function clearPremiumPrint(doc){
  doc.getElementById("hmPrintPremium")?.remove();
  doc.body.classList.remove("printPremium");
}

export const HandballPdfPremium=Object.freeze({buildPremiumPrint,clearPremiumPrint});
