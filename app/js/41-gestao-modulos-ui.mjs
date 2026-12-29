import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.135.0";
import { escHtml, semAcentos, seasonOf, mostrarMensagem, confirmarNaApp } from "./01-utils-xg.mjs?v=v8.135.0";
import { HandballGestao, gestaoAlerts, gestaoCoverage, gestaoWeeklyReport, gestaoCsv, parseGestaoCsv, gestaoAddDays } from "./39-gestao.mjs?v=v8.135.0";
const save=(...a)=>callModule("save",...a);
const renderGestaoTab=(...a)=>callModule("renderGestaoTab",...a);
const gestaoPdfBlob=(...a)=>callModule("gestaoPdfBlob",...a);
const todayIso=()=>{const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10);};
export const GESTAO_MODULE_TABS=Object.freeze([
["sessoes","Sessões"],["disponibilidade","Disponibilidade"],["desenvolvimento","Desenvolvimento"],
["biblioteca","Biblioteca"],["quadro","Quadro táctico"],["operacao","Operação"],
["comunicacao","Comunicação"],["relatorios","Relatórios"],["arquivo","Arquivo"]]);
const CONFIG={
sessoes:{collection:"sessions",title:"Sessões e microciclo",kinds:["sessao","microciclo","plano-individual"],
 fields:[["objective","Objectivo"],["phase","Fase microciclo (MD-4…MD+2)"],["durationMin","Duração min","number"],["intensity","Intensidade prevista 0-10","number"],["blocks","Blocos: tipo | exercício | min | séries | grupos | material | intensidade | critério | Playbook | estado","textarea"],["notes","Notas / previsto vs realizado","textarea"]]},
disponibilidade:{collection:"availability",title:"Disponibilidade e retorno",kinds:["lesao","doenca","outro"],
 fields:[["nome","Atleta"],["cipa","CIPA (oculto no ecrã principal)"],["zone","Zona"],["restriction","Restrição prática"],["returnDate","Retorno previsto","date"],["notes","Nota curta, sem diagnóstico","textarea"]]},
desenvolvimento:{collection:"development",title:"Desenvolvimento, avaliações e testes",kinds:["objectivo","avaliacao","teste","formulario"],
 fields:[["nome","Atleta"],["cipa","CIPA"],["objective","Objectivo / área"],["indicator","Indicador"],["value","Valor","number"],["unit","Unidade"],["protocol","Protocolo / condições"],["attempts","Tentativas / respostas","textarea"],["dueDate","Prazo / revisão","date"],["notes","Comentário / ligação exercício, Playbook, vídeo","textarea"]]},
biblioteca:{collection:"library",title:"Biblioteca de exercícios e documentos",kinds:["exercicio","documento","modelo-jogo","plano-adversario","regulamento","apresentacao"],
 fields:[["category","Categoria"],["objective","Objectivo"],["positions","Posições"],["athletes","Nº atletas","number"],["space","Espaço"],["material","Material"],["durationMin","Duração min","number"],["intensity","Intensidade 0-10","number"],["description","Descrição","textarea"],["url","URL Drive/YouTube/HTTPS"],["tags","Etiquetas"],["attachTo","Anexar a sessão/evento/atleta/equipa/jogo"]]},
operacao:{collection:"operation",title:"Operação do plantel",kinds:["documento-admin","equipamento","tarefa","checklist","logistica"],
 fields:[["nome","Atleta (se aplicável)"],["cipa","CIPA"],["dueDate","Validade / prazo","date"],["responsible","Responsável"],["quantity","Quantidade","number"],["size","Tamanho"],["notes","Estado, entrega/devolução, transporte, refeição, alojamento, material","textarea"]]},
comunicacao:{collection:"communications",title:"Comunicação sem contas",kinds:["anuncio","modelo","registo-envio"],
 fields:[["channel","Canal: WhatsApp/email/cópia/PDF"],["group","Grupo"],["sentAt","Enviado em (AAAA-MM-DD)"],["message","Texto / modelo","textarea"],["notes","Nota; sem confirmação de leitura","textarea"]]}
};
let editingModule=null,boardFrame=0,boardPlaying=null;
function book(){return /** @type {any} */ (HandballGestao.normalizeGestao(ctx.store.gestao));}
function persist(next){
ctx.mutateStore(ctx.domainActions.GESTAO_UPDATED,store=>{
store.gestao=HandballGestao.normalizeGestao(next);store.pendingDriveSync=true;
},{snapshotKeys:["gestao"],validate:"gestao"});save({touchGame:false});renderGestaoTab();}
function fieldHtml(name,label,type,value){
if(type==="textarea")return `<label>${label}<textarea id="gm-${name}" rows="4">${escHtml(value||"")}</textarea></label>`;
return `<label>${label}<input id="gm-${name}" type="${type||"text"}" value="${escHtml(value??"")}"></label>`;}
function moduleHtml(tab){
const cfg=CONFIG[tab],rows=book()[cfg.collection].filter(r=>!r.archived);
const e=editingModule?.tab===tab?editingModule.record:null;
return `<section class="gestaoModule"><div class="gestaoRosterHead"><h3>${cfg.title}</h3>
<button class="hm-btn" data-gm-new="${tab}">Novo registo</button></div>
${tab==="sessoes"?`<p class="hint">Foco editável a partir do último jogo/tendências: regista a amostra no objectivo; a app não inventa causalidade. Modelos e duplicar semana abaixo.</p>
<div class="row"><button class="hm-btn" data-gm-template>Guardar sessão como modelo</button>
<button class="hm-btn" data-gm-duplicate-week>Duplicar semana +7 dias</button></div>
<div class="gestaoList">${book().templates.map(r=>`<article class="gestaoAgendaRow"><div><b>Modelo</b><span>${escHtml(r.escalao)}</span></div>
<button class="hm-btn gestaoEvent" data-gm-use-template="${escHtml(r.id)}"><strong>${escHtml(r.title)}</strong><small>${escHtml(r.objective||"")}</small></button></article>`).join("")}</div>`:""}
${tab==="disponibilidade"?`<p class="hint">Sem diagnóstico, tratamento, medicação ou documentos clínicos. Convocatória/sessão avisam; incluir continua decisão tua.</p>`:""}
${tab==="desenvolvimento"?`<label>Importar CSV (separador ;)<textarea id="gm-csv" rows="3" placeholder="title;escalao;teamName;date;nome;value;unit"></textarea></label>
<button class="hm-btn" data-gm-import-csv>Importar CSV</button>`:""}
${e?`<form class="gestaoForm" data-gm-form="${tab}"><h4>${e.id?"Editar":"Novo"} · ${cfg.title}</h4>
<div class="filters">
<label>Tipo<select id="gm-kind">${cfg.kinds.map(k=>`<option ${e.kind===k?"selected":""}>${k}</option>`).join("")}</select></label>
${fieldHtml("title","Título","text",e.title)}
<label>Escalão<select id="gm-escalao">${["Sénior Feminino","Sub18 Feminino"].map(x=>`<option ${e.escalao===x?"selected":""}>${x}</option>`).join("")}</select></label>
${fieldHtml("teamName","Equipa","text",e.teamName||ctx.store.minhaEquipa||"")}
${fieldHtml("date","Data","date",e.date||todayIso())}
<label>Estado<select id="gm-status">${["activo","planeado","fechado","limitada","indisponivel","em-retorno","disponivel","entregue","devolvido","arquivado"].map(x=>`<option ${e.status===x?"selected":""}>${x}</option>`).join("")}</select></label>
${cfg.fields.map(([n,l,t])=>fieldHtml(n,l,t,e[n])).join("")}
<label><input type="checkbox" id="gm-favourite" ${e.favourite?"checked":""}> Favorito</label>
<label><input type="checkbox" id="gm-archived" ${e.archived?"checked":""}> Arquivar</label></div>
<div class="row"><button class="hm-btn hm-btn-primary" type="submit">Guardar</button>
<button class="hm-btn" type="button" data-gm-cancel>Cancelar</button></div></form>`:""}
<div class="gestaoList">${rows.length?rows.map(r=>`<article class="gestaoAgendaRow">
<div><b>${escHtml(r.date||r.dueDate||"sem data")}</b><span>${escHtml(r.escalao)} · ${escHtml(r.status)}</span></div>
<div class="gestaoEvent"><strong>${escHtml(r.title)}</strong>
<small>${escHtml([r.kind,r.nome,r.objective,r.category,r.restriction,r.value!=null?r.value+" "+(r.unit||""):"",r.responsible].filter(Boolean).join(" · "))}</small>
${r.blocks?`<small>Blocos: ${escHtml(r.blocks.split("\n").filter(Boolean).length)} · feito/alterado/omitido no texto do bloco</small>`:""}
${r.url?`<a href="${escHtml(r.url)}" target="_blank" rel="noopener noreferrer">Abrir referência</a>`:""}
<span class="row"><button class="hm-btn" data-gm-edit="${tab}:${escHtml(r.id)}">Editar</button>
<button class="hm-btn" data-gm-delete="${tab}:${escHtml(r.id)}">Apagar</button>
<button class="hm-btn" data-gm-export="${tab}:${escHtml(r.id)}">Exportar texto/PDF</button></span></div></article>`).join("")
:'<p class="emptyState">Sem registos. Cria o primeiro; sénior e Sub18 ficam separados pelo escalão.</p>'}</div></section>`;}
function boardHtml(){
const boards=book().boards.filter(r=>!r.archived);
const current=boards[0]||null;
const frames=current?String(current.frames||"").split("\n---\n").filter(Boolean):[];
const frame=frames[Math.min(boardFrame,Math.max(0,frames.length-1))]||"";
const items=frame.split("\n").filter(Boolean).map(line=>line.split("|").map(x=>x.trim()));
const svgItems=items.map(([kind,x,y,label])=>{
const cx=Math.max(0,Math.min(100,Number(x)||50))*4,cy=Math.max(0,Math.min(100,Number(y)||50))*2;
if(kind==="seta")return `<line x1="${cx}" y1="${cy}" x2="${cx+50}" y2="${cy}" stroke="#f2b544" stroke-width="4" marker-end="url(#arr)"/><text x="${cx}" y="${cy-8}">${escHtml(label||"")}</text>`;
if(kind==="bola")return `<circle cx="${cx}" cy="${cy}" r="8" fill="#f2b544"/><text x="${cx+10}" y="${cy}">${escHtml(label||"bola")}</text>`;
if(kind==="cone")return `<path d="M${cx} ${cy-12} L${cx+10} ${cy+10} L${cx-10} ${cy+10} Z" fill="#d97706"/><text x="${cx+12}" y="${cy}">${escHtml(label||"")}</text>`;
return `<circle cx="${cx}" cy="${cy}" r="16" fill="#167a7a"/><text x="${cx}" y="${cy+5}" text-anchor="middle" fill="white" font-weight="700">${escHtml(label||"1")}</text>`;}).join("");
return `<section class="gestaoModule"><h3>Quadro táctico</h3>
<p class="hint">Campo sempre normal. Cada linha da moldura: jogador|bola|cone|seta|texto | x 0-100 | y 0-100 | etiqueta. Molduras separadas por ---.</p>
<svg id="gestaoBoardSvg" viewBox="0 0 400 200" role="img" aria-label="Campo de andebol" style="width:100%;background:#dff3e4;border:2px solid #167a7a;border-radius:16px">
<defs><marker id="arr" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#f2b544"/></marker></defs>
<rect x="10" y="10" width="380" height="180" fill="none" stroke="#263746" stroke-width="3"/>
<line x1="200" y1="10" x2="200" y2="190" stroke="#263746"/><circle cx="200" cy="100" r="28" fill="none" stroke="#263746"/>
<path d="M10 55 A60 60 0 0 1 10 145" fill="none" stroke="#263746"/><path d="M390 55 A60 60 0 0 0 390 145" fill="none" stroke="#263746"/>
${svgItems}</svg>
<div class="row"><button class="hm-btn" data-board-frame="-1">Moldura anterior</button>
<span>Moldura ${frames.length?boardFrame+1:0}/${frames.length}</span>
<button class="hm-btn" data-board-frame="1">Moldura seguinte</button>
<button class="hm-btn" data-board-play>Animar</button>
<button class="hm-btn" data-board-export>Exportar PNG/PDF</button>
<button class="hm-btn" data-board-full>Apresentação ecrã inteiro</button></div>
<form class="gestaoForm" data-board-form><div class="filters">
${fieldHtml("title","Título diagrama","text",current?.title||"Jogada")}
<label>Escalão<select id="gm-escalao">${["Sénior Feminino","Sub18 Feminino"].map(x=>`<option ${current?.escalao===x?"selected":""}>${x}</option>`).join("")}</select></label>
${fieldHtml("teamName","Equipa","text",current?.teamName||ctx.store.minhaEquipa||"")}
${fieldHtml("attachTo","Ligar Playbook/sessão/pacote","text",current?.attachTo||"")}
${fieldHtml("frames","Molduras","textarea",current?.frames||"jogador|20|50|7\nbola|24|50|bola\nseta|28|50|passe\n---\njogador|45|50|7\nbola|49|50|bola")}
</div><button class="hm-btn hm-btn-primary" type="submit">Guardar diagrama</button></form>
<div class="gestaoList">${boards.map(r=>`<p><b>${escHtml(r.title)}</b> · ${escHtml(r.escalao)} · ${escHtml(r.attachTo||"sem ligação")}</p>`).join("")}</div></section>`;}
function reportsHtml(){
const today=todayIso(),alerts=gestaoAlerts(ctx.store,today);
return `<section class="gestaoModule"><h3>Coach OS de gestão e relatórios</h3>
${["Sénior Feminino","Sub18 Feminino"].map(escalao=>{const cov=gestaoCoverage(ctx.store,escalao,today);
return `<article class="hm-card hm-card-pad"><h4>${escalao}</h4>
<p>Eventos ${cov.eventos} · sessões fechadas ${cov.sessoesFechadas}/${cov.sessoesPlaneadas} · presenças ${cov.presencasRegistadas}/${cov.convocadas} · RPE ${cov.rpeRegistados}/${cov.rpeDenominador}</p>
<pre class="gestaoReport">${escHtml(gestaoWeeklyReport(ctx.store,escalao,today))}</pre>
<div class="row"><button class="hm-btn" data-report-copy="${escHtml(escalao)}">Copiar relatório semanal</button>
<button class="hm-btn" data-report-pdf="${escHtml(escalao)}">PDF semanal</button></div></article>`;}).join("")}
<h4>Alertas accionáveis</h4><div class="gestaoList">${alerts.length?alerts.map(a=>
`<article class="gestaoAgendaRow"><div><b>${escHtml(a.escalao)}</b><span>${escHtml(a.kind)}</span></div>
<div class="gestaoEvent"><strong>${escHtml(a.title)}</strong><small>${escHtml(a.detail)}</small>
<button class="hm-btn" data-alert-open="${escHtml(a.ref)}">Abrir origem</button></div></article>`).join("")
:'<p class="emptyState">Sem alertas de gestão.</p>'}</div>
<form class="gestaoForm" data-review-form><h4>Revisão de microciclo</h4>
<div class="filters">${fieldHtml("title","Título revisão","text","Revisão "+today)}
<label>Escalão<select id="gm-escalao"><option>Sénior Feminino</option><option>Sub18 Feminino</option></select></label>
${fieldHtml("review","Objectivo, sessões, presenças, carga, disponibilidade, foco do jogo e decisão seguinte","textarea","")}
</div><button class="hm-btn hm-btn-primary" type="submit">Guardar revisão</button></form></section>`;}
function archiveHtml(){
const g=book(),bytes=new Blob([JSON.stringify(g)]).size;
return `<section class="gestaoModule"><h3>Arquivo, importação e endurecimento</h3>
<p>Fragmento gestão: ${bytes} bytes · eventos ${g.events.length} · sessões ${g.sessions.length} · biblioteca ${g.library.length} · operação ${g.operation.length}. UI lazy; Ao vivo não carrega módulos de gestão.</p>
<p>Apagar atleta remove participantes e registos de gestão com esse CIPA; histórico estatístico agregado fica. Sem contas, auditoria é por aparelho/data, não por pessoa.</p>
<div class="row"><button class="hm-btn" data-archive-json>Exportar JSON gestão</button>
<button class="hm-btn" data-archive-csv>Exportar CSV registos</button>
<button class="hm-btn" data-archive-season>Arquivar época actual</button></div>
<label>Importar JSON gestão<textarea id="gm-import-json" rows="5"></textarea></label>
<button class="hm-btn" data-import-json>Importar e fundir JSON</button>
<h4>Registo local de alterações</h4><div class="gestaoList">${g.audit.slice(-30).reverse().map(r=>
`<p><b>${escHtml(r.date)}</b> ${escHtml(r.title)} · ${escHtml(r.notes||"")}</p>`).join("")||'<p class="emptyState">Sem alterações registadas.</p>'}</div></section>`;}
export function gestaoModuleHtml(tab){
if(tab==="quadro")return boardHtml();
if(tab==="relatorios")return reportsHtml();
if(tab==="arquivo")return archiveHtml();
return CONFIG[tab]?moduleHtml(tab):"";}
function download(name,content,type="text/plain"){
const blob=content instanceof Blob?content:new Blob([content],{type});
const url=URL.createObjectURL(blob),a=document.createElement("a");
a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function copyText(textValue){
try{await navigator.clipboard.writeText(textValue);mostrarMensagem("Texto copiado.");}
catch{download("gestao.txt",textValue);}}
export function bindGestaoModules(panel,openTab){
panel.querySelectorAll("[data-gm-new]").forEach(b=>b.onclick=()=>{
editingModule={tab:b.dataset.gmNew,record:{id:"",kind:CONFIG[b.dataset.gmNew].kinds[0],
escalao:"Sénior Feminino",teamName:ctx.store.minhaEquipa||"",date:todayIso(),status:"activo"}};renderGestaoTab();});
panel.querySelectorAll("[data-gm-cancel]").forEach(b=>b.onclick=()=>{editingModule=null;renderGestaoTab();});
panel.querySelectorAll("[data-gm-edit]").forEach(b=>b.onclick=()=>{
const [tab,id]=b.dataset.gmEdit.split(":");editingModule={tab,
record:book()[CONFIG[tab].collection].find(r=>r.id===id)};renderGestaoTab();});
panel.querySelectorAll("[data-gm-delete]").forEach(b=>b.onclick=async()=>{
const [tab,id]=b.dataset.gmDelete.split(":");
if(await confirmarNaApp("Apagar este registo de gestão? Fica tombstone para sincronização."))
persist(HandballGestao.removeGestaoRecord(book(),CONFIG[tab].collection,id));});
panel.querySelectorAll("[data-gm-export]").forEach(b=>b.onclick=()=>{
const [tab,id]=b.dataset.gmExport.split(":");
const r=book()[CONFIG[tab].collection].find(x=>x.id===id);
const textValue=[r.title,r.escalao,r.date,r.objective||r.message||r.description||r.notes||""].join("\n");
copyText(textValue);download("gestao-"+semAcentos(r.title)+".pdf",gestaoPdfBlob(textValue),"application/pdf");});
panel.querySelectorAll("[data-gm-form]").forEach(form=>form.onsubmit=ev=>{
ev.preventDefault();const tab=form.dataset.gmForm,cfg=CONFIG[tab],e=editingModule.record;
const get=id=>panel.querySelector("#gm-"+id)?.value||"";
const record={...e,id:e.id||tab+"-"+Date.now().toString(36)+Math.random().toString(36).slice(2,7),
kind:get("kind"),title:get("title"),escalao:get("escalao"),teamName:get("teamName"),
season:seasonOf(get("date")||todayIso()),date:get("date"),status:get("status"),
favourite:panel.querySelector("#gm-favourite")?.checked,archived:panel.querySelector("#gm-archived")?.checked};
cfg.fields.forEach(([name])=>record[name]=get(name));
editingModule=null;persist(HandballGestao.upsertGestaoRecord(book(),cfg.collection,record,null,ctx.store.deviceId));});
const templateBtn=panel.querySelector("[data-gm-template]");
if(templateBtn)templateBtn.onclick=()=>{const s=book().sessions.at(-1);
if(!s)return mostrarMensagem("Cria primeiro uma sessão.");
persist(HandballGestao.upsertGestaoRecord(book(),"templates",{...s,id:"modelo-"+Date.now().toString(36),kind:"modelo-sessao"}));};
const dupBtn=panel.querySelector("[data-gm-duplicate-week]");
if(dupBtn)dupBtn.onclick=()=>{let next=book();const monday=HandballGestao.gestaoWeekMonday(todayIso());
next.sessions.filter(r=>r.date>=monday&&r.date<=gestaoAddDays(monday,6)).forEach(r=>{
next=HandballGestao.upsertGestaoRecord(next,"sessions",{...r,id:r.id+"-semana-seguinte",date:gestaoAddDays(r.date,7),status:"planeado"});});
persist(next);};
panel.querySelectorAll("[data-gm-use-template]").forEach(b=>b.onclick=()=>{
const t=book().templates.find(r=>r.id===b.dataset.gmUseTemplate);
persist(HandballGestao.upsertGestaoRecord(book(),"sessions",{...t,id:"sessao-"+Date.now().toString(36),kind:"sessao",date:todayIso(),status:"planeado"}));});
const csvBtn=panel.querySelector("[data-gm-import-csv]");
if(csvBtn)csvBtn.onclick=()=>{let next=book();
parseGestaoCsv(panel.querySelector("#gm-csv").value,"development").forEach(r=>{
next=HandballGestao.upsertGestaoRecord(next,"development",r);});persist(next);};
panel.querySelectorAll("[data-board-frame]").forEach(b=>b.onclick=()=>{
boardFrame=Math.max(0,boardFrame+Number(b.dataset.boardFrame));renderGestaoTab();});
const play=panel.querySelector("[data-board-play]");
if(play)play.onclick=()=>{clearInterval(boardPlaying);boardFrame=0;renderGestaoTab();
boardPlaying=setInterval(()=>{boardFrame++;renderGestaoTab();},900);
setTimeout(()=>clearInterval(boardPlaying),5000);};
const boardForm=panel.querySelector("[data-board-form]");
if(boardForm)boardForm.onsubmit=ev=>{ev.preventDefault();const get=id=>panel.querySelector("#gm-"+id)?.value||"";
persist(HandballGestao.upsertGestaoRecord(book(),"boards",{id:"quadro-"+semAcentos(get("title")).toLowerCase().replace(/\W+/g,"-"),
kind:"diagrama",title:get("title"),escalao:get("escalao"),teamName:get("teamName"),
date:todayIso(),attachTo:get("attachTo"),frames:get("frames"),status:"activo"}));};
const boardExport=panel.querySelector("[data-board-export]");
if(boardExport)boardExport.onclick=()=>{const svg=panel.querySelector("#gestaoBoardSvg");
download("quadro-tatico.svg",new XMLSerializer().serializeToString(svg),"image/svg+xml");
download("quadro-tatico.pdf",gestaoPdfBlob(book().boards[0]?.frames||"Quadro táctico"),"application/pdf");};
const full=panel.querySelector("[data-board-full]");
if(full)full.onclick=()=>panel.querySelector("#gestaoBoardSvg")?.requestFullscreen?.();
panel.querySelectorAll("[data-report-copy]").forEach(b=>b.onclick=()=>copyText(gestaoWeeklyReport(ctx.store,b.dataset.reportCopy,todayIso())));
panel.querySelectorAll("[data-report-pdf]").forEach(b=>b.onclick=()=>download("relatorio-semanal.pdf",gestaoPdfBlob(gestaoWeeklyReport(ctx.store,b.dataset.reportPdf,todayIso())),"application/pdf"));
panel.querySelectorAll("[data-alert-open]").forEach(b=>b.onclick=()=>openTab(b.dataset.alertOpen));
const review=panel.querySelector("[data-review-form]");
if(review)review.onsubmit=ev=>{ev.preventDefault();const get=id=>panel.querySelector("#gm-"+id)?.value||"";
persist(HandballGestao.upsertGestaoRecord(book(),"communications",{id:"revisao-"+Date.now().toString(36),
kind:"revisao-microciclo",title:get("title"),escalao:get("escalao"),date:todayIso(),review:get("review"),status:"fechado"}));};
const jsonBtn=panel.querySelector("[data-archive-json]");
if(jsonBtn)jsonBtn.onclick=()=>download("gestao.json",JSON.stringify(book(),null,2),"application/json");
const csvExport=panel.querySelector("[data-archive-csv]");
if(csvExport)csvExport.onclick=()=>{const g=book();
download("gestao.csv",gestaoCsv([...g.sessions,...g.availability,...g.development,...g.library,...g.operation]),"text/csv");};
const seasonBtn=panel.querySelector("[data-archive-season]");
if(seasonBtn)seasonBtn.onclick=()=>{let next=book();
HandballGestao.GESTAO_COLLECTIONS.forEach(name=>next[name].forEach(r=>{
if(r.season&&r.season!==seasonOf(todayIso()))r.archived=true;}));persist(next);};
const importBtn=panel.querySelector("[data-import-json]");
if(importBtn)importBtn.onclick=()=>{try{const imported=JSON.parse(panel.querySelector("#gm-import-json").value);
persist(HandballGestao.mergeGestao(book(),imported));}catch(e){mostrarMensagem("JSON inválido: "+e.message);}};}
export const api=registerModule("41-gestao-modulos-ui.mjs",{GESTAO_MODULE_TABS,gestaoModuleHtml,bindGestaoModules},"gestao");
