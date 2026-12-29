// handball_muse gestao modulos: biblioteca e quadro tactico.
// Extraido de 41-gestao-modulos-ui.mjs sem mudar comportamento/API;
// estado/helpers partilhados em 41a-gestao-modulos-base.mjs.
import { domainFn, save, renderGestaoTab, gestaoPdfBlob, winAnsiBytes, todayIso, uid, ESCALOES, LIBRARY_CATEGORIES, CONFIG, book, persist, download, copyText, playbookPlays, eventOptions, attachSelectHtml, fieldHtml, versionOf, startEdit, ctx, escHtml, semAcentos, seasonOf, mostrarMensagem, confirmarNaApp, HandballGestao, gestaoConvocatoriaText, S, selectedTeams, selectedEscaloes, selectedSeason, visibleRows } from "./41a-gestao-modulos-base.mjs?v=v8.138.0";
export function libraryRows(){
const filters={...S.libraryFilters,
  archived:S.libraryFilters.archived?undefined:false,
  includeArchived:!!S.libraryFilters.archived};
const all=visibleRows(book().library).filter(r=>S.libraryFilters.archived||!r.archived);
const fromDomain=domainFn("gestaoLibrarySearch",visibleRows(book().library),
  S.libraryFilters.q,filters);
if(Array.isArray(fromDomain)&&fromDomain.every(r=>r&&typeof r==="object"&&r.id))
  return fromDomain.filter(r=>S.libraryFilters.archived||!r.archived);
return all.filter(r=>(!S.libraryFilters.category||r.category===S.libraryFilters.category)&&(!S.libraryFilters.kind||r.kind===S.libraryFilters.kind)&&(!S.libraryFilters.escalao||r.escalao===S.libraryFilters.escalao)&&(!S.libraryFilters.favourite||r.favourite)&&(!S.libraryFilters.season||r.season===S.libraryFilters.season));}
export function libraryPanelHtml(){
const games=eventOptions().filter(o=>o.type==="jogo");
return `<div class="filters">
<label>Pesquisar<input id="lib-q" value="${escHtml(S.libraryFilters.q)}" placeholder="Título, objectivo, etiqueta"></label>
<label>Categoria<select id="lib-category"><option value="">Todas</option>
${LIBRARY_CATEGORIES.map(c=>`<option ${S.libraryFilters.category===c?"selected":""}>${c}</option>`).join("")}</select></label>
<label>Tipo<select id="lib-kind"><option value="">Todos</option>
${CONFIG.biblioteca.kinds.map(k=>`<option ${S.libraryFilters.kind===k?"selected":""}>${k}</option>`).join("")}</select></label>
<label>Escalão<select id="lib-escalao"><option value="">Sénior e Sub18 separados</option>
${selectedEscaloes().map(e=>`<option ${S.libraryFilters.escalao===e?"selected":""}>${e}</option>`).join("")}</select></label>
<label>Época<input id="lib-season" value="${escHtml(S.libraryFilters.season||"")}" placeholder="2026-27"></label>
<label class="gestaoCalled"><input type="checkbox" id="lib-favourite" ${S.libraryFilters.favourite?"checked":""}> Só favoritos</label>
<label class="gestaoCalled"><input type="checkbox" id="lib-archived" ${S.libraryFilters.archived?"checked":""}> Mostrar arquivados</label>
<button type="button" class="hm-btn" data-lib-search>Pesquisar</button>
</div>
<p class="hint">Metadados (título/categoria/objectivo/etiquetas/ligações) abrem offline; ficheiro Drive, imagem e YouTube só abrem online.</p>
<p class="hint">Categorias iniciais: ${LIBRARY_CATEGORIES.map(escHtml).join(" · ")}. Toca numa categoria vazia para criar o primeiro registo nela.</p>
<div class="row">${LIBRARY_CATEGORIES.map(c=>{const n=visibleRows(book().library).filter(r=>!r.archived&&r.category===c).length;
  return `<button type="button" class="hm-btn" data-lib-category-new="${escHtml(c)}">${escHtml(c)} (${n})</button>`;}).join("")}</div>
<fieldset class="gestaoGamePackage"><legend>Pacote de jogo</legend>
<label>Jogo<select id="lib-package-game"><option value="">Escolher jogo/evento</option>
${games.map(o=>`<option value="${escHtml(o.occurrenceId)}">${escHtml(o.date)} · ${escHtml(o.title)} · ${escHtml(o.escalao)}</option>`).join("")}</select></label>
<div class="row"><button class="hm-btn" data-lib-package="copy">Gerar pacote (copiar)</button>
<button class="hm-btn" data-lib-package="pdf">Pacote PDF</button>
<button class="hm-btn" data-lib-package="share">Partilhar pacote</button></div>
<p class="hint">Índice exportável: convocatória, plano, documentos/biblioteca anexados a este jogo, quadros anexados, Playbook ligado e playlist YouTube. Nada de outro escalão/jogo entra por omissão.</p>
</fieldset>`;}
export function gamePackageText(occurrenceId){
const occ=eventOptions().find(o=>o.occurrenceId===occurrenceId);
if(!occ)return "";
const fromDomain=domainFn("gestaoCommunicationText",ctx.store,"pacote-jogo",
  {occurrenceId:occ.occurrenceId,escalao:occ.escalao});
if(typeof fromDomain==="string"&&fromDomain.includes("PACOTE DE JOGO"))
  return fromDomain;
return gestaoConvocatoriaText(occ);}
// ---- quadro táctico ----
// frames: linhas kind|x|y|label|x2|y2 separadas por --- ; court em category.
const BOARD_KINDS=[["jogador","Jogador"],["adversario","Adversária"],["bola","Bola"],["cone","Cone"],
["passe","Seta passe"],["deslocamento","Seta deslocamento"],["remate","Seta remate"],
["defesa","Seta defesa"],["texto","Texto"],["zona","Zona"]];
function parseFrames(textValue){
const frames=String(textValue||"").split("\n---\n").map(f=>f.trim()).filter(Boolean);
return (frames.length?frames:[""]).map(frame=>frame.split("\n").map(l=>l.trim())
  .filter(Boolean).map(line=>{const p=line.split("|").map(x=>x.trim());
    const kind=p[0]==="seta"?"passe":p[0]||"jogador";
    return {kind,x:Number(p[1])||50,y:Number(p[2])||50,label:p[3]||"",
      x2:p[4]===""||p[4]==null?null:Number(p[4]),y2:p[5]===""||p[5]==null?null:Number(p[5])};}));}
function serializeFrames(frames){
return frames.map(items=>items.map(i=>[i.kind,Math.round(i.x*10)/10,
  Math.round(i.y*10)/10,String(i.label||"").replace(/[|\n]/g," "),
  i.x2??"",i.y2??""].join("|")).join("\n"))
  .join("\n---\n");}
function currentBoard(){
if(S.boardId==="")return null; // "Novo diagrama" explicito
const boards=visibleRows(book().boards).filter(r=>!r.archived||S.showArchived.quadro);
return boards.find(r=>r.id===S.boardId)||boards[0]||null;}
function boardCourtOf(board){
const court=typeof board?.court==="string"?board.court:board?.boardData?.court;
return court==="meio"||board?.category==="meio"?"meio":
  court==="inteiro"?"inteiro":S.boardCourt;}
function boardItemSvg(item,index,court){
const W=court==="meio"?200:400,H=200;
const cx=Math.max(0,Math.min(100,item.x))/100*W;
const cy=Math.max(0,Math.min(100,item.y))/100*H;
const selected=index===S.boardSelected?' class="gestaoBoardSelected"':"";
const common=`data-board-item="${index}" tabindex="0" role="button" aria-label="${escHtml(item.kind)} ${escHtml(item.label)}" style="cursor:grab;touch-action:none"`;
const label=escHtml(item.label||"");
if(["passe","deslocamento","remate","defesa"].includes(item.kind)){
  const x2=(item.x2??Math.min(100,item.x+18))/100*W;
  const y2=(item.y2??item.y)/100*H;
  const style={passe:'stroke="#f2b544" stroke-width="3" stroke-dasharray="7 4"',
    deslocamento:'stroke="#167a7a" stroke-width="3"',
    remate:'stroke="#c0392b" stroke-width="4"',
    defesa:'stroke="#6d4aa0" stroke-width="3" stroke-dasharray="2 4"'}[item.kind];
  const marker={passe:"arrPasse",deslocamento:"arrDesloc",remate:"arrRemate",defesa:"arrDefesa"}[item.kind];
  return `<g ${common}${selected}><line x1="${cx}" y1="${cy}" x2="${x2}" y2="${y2}" ${style} marker-end="url(#${marker})"/>
  <circle cx="${cx}" cy="${cy}" r="10" fill="transparent"/>
  ${label?`<text x="${cx}" y="${cy-8}" class="gestaoBoardText">${label}</text>`:""}</g>`;}
if(item.kind==="bola")return `<g ${common}${selected}><circle cx="${cx}" cy="${cy}" r="8" fill="#f2b544" stroke="#263746"/>
  <text x="${cx+10}" y="${cy+4}" class="gestaoBoardText">${label||"bola"}</text></g>`;
if(item.kind==="cone")return `<g ${common}${selected}><path d="M${cx} ${cy-12} L${cx+10} ${cy+10} L${cx-10} ${cy+10} Z" fill="#d97706"/>
  ${label?`<text x="${cx+12}" y="${cy+4}" class="gestaoBoardText">${label}</text>`:""}</g>`;
if(item.kind==="texto")return `<g ${common}${selected}><rect x="${cx-4}" y="${cy-14}" width="${Math.max(30,label.length*7+8)}" height="20" rx="5" fill="rgba(255,255,255,.85)"/>
  <text x="${cx}" y="${cy}" class="gestaoBoardText">${label||"texto"}</text></g>`;
if(item.kind==="zona"){const w=(item.x2??22)/100*W,h=(item.y2??30)/100*H;
  return `<g ${common}${selected}><rect x="${cx}" y="${cy}" width="${w}" height="${h}" rx="8"
    fill="rgba(22,122,122,.18)" stroke="#167a7a" stroke-dasharray="6 4"/>
    ${label?`<text x="${cx+6}" y="${cy+16}" class="gestaoBoardText">${label}</text>`:""}</g>`;}
const foe=item.kind==="adversario";
return `<g ${common}${selected}><circle cx="${cx}" cy="${cy}" r="15" fill="${foe?"#c0392b":"#167a7a"}" stroke="#fff" stroke-width="2"/>
  <text x="${cx}" y="${cy+5}" text-anchor="middle" fill="white" font-weight="700">${label||"1"}</text></g>`;}
function boardSvgHtml(board,frameIndex){
const court=boardCourtOf(board);
const frames=parseFrames(board?.frames);
const items=frames[Math.min(frameIndex,frames.length-1)]||[];
const W=court==="meio"?200:400;
return `<svg id="gestaoBoardSvg" viewBox="0 0 ${W} 200" role="group"
aria-label="Campo de andebol ${court==="meio"?"meio campo":"inteiro"}, moldura ${frameIndex+1} de ${frames.length}"
style="width:100%;background:#dff3e4;border:2px solid #167a7a;border-radius:16px;touch-action:none">
<defs>
<marker id="arrPasse" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#f2b544"/></marker>
<marker id="arrDesloc" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#167a7a"/></marker>
<marker id="arrRemate" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#c0392b"/></marker>
<marker id="arrDefesa" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#6d4aa0"/></marker>
</defs>
<rect x="6" y="6" width="${W-12}" height="188" fill="none" stroke="#263746" stroke-width="3"/>
<rect x="2" y="82" width="8" height="36" fill="none" stroke="#263746" stroke-width="3"/>
${court==="inteiro"?'<rect x="390" y="82" width="8" height="36" fill="none" stroke="#263746" stroke-width="3"/>':""}
<line x1="34" y1="94" x2="34" y2="106" stroke="#263746" stroke-width="3"/>
${court==="inteiro"?'<line x1="366" y1="94" x2="366" y2="106" stroke="#263746" stroke-width="3"/>':""}
<line x1="22" y1="96" x2="22" y2="104" stroke="#263746" stroke-width="2"/>
${court==="inteiro"?'<line x1="378" y1="96" x2="378" y2="104" stroke="#263746" stroke-width="2"/>':""}
${court==="inteiro"?`<line x1="200" y1="6" x2="200" y2="194" stroke="#263746"/>
<circle cx="200" cy="100" r="26" fill="none" stroke="#263746"/>
<path d="M6 48 A58 58 0 0 1 6 152" fill="none" stroke="#263746"/>
<path d="M394 48 A58 58 0 0 0 394 152" fill="none" stroke="#263746"/>
<path d="M6 30 A88 88 0 0 1 6 170" fill="none" stroke="#263746" stroke-dasharray="5 4"/>
<path d="M394 30 A88 88 0 0 0 394 170" fill="none" stroke="#263746" stroke-dasharray="5 4"/>`:
`<path d="M6 48 A58 58 0 0 1 6 152" fill="none" stroke="#263746"/>
<path d="M6 30 A88 88 0 0 1 6 170" fill="none" stroke="#263746" stroke-dasharray="5 4"/>
<line x1="194" y1="6" x2="194" y2="194" stroke="#263746" stroke-dasharray="4 4"/>`}
${items.map((item,i)=>boardItemSvg(item,i,court)).join("")}
</svg>`;}
export function boardHtml(){
const boards=visibleRows(book().boards).filter(r=>!r.archived||S.showArchived.quadro);
const current=currentBoard();
if(current&&!S.boardId)S.boardId=current.id;
const frames=parseFrames(current?.frames);
S.boardFrame=Math.min(S.boardFrame,Math.max(0,frames.length-1));
const items=frames[S.boardFrame]||[];
const selected=items[S.boardSelected];
return `<section class="gestaoModule"><h3>Quadro táctico</h3>
<p class="hint">Campo sempre normal. Toca/arrasta itens no campo (pointer), adiciona jogador/bola/cone/setas/texto/zona e ordena molduras. Sem tracking.</p>
<div class="filters">
<label>Diagrama<select id="board-select"><option value="">Novo diagrama</option>
${boards.map(r=>`<option value="${escHtml(r.id)}" ${current?.id===r.id?"selected":""}>${escHtml(r.title)} · ${escHtml(r.escalao)} · ${parseFrames(r.frames).length} moldura(s)</option>`).join("")}
</select></label>
<label>Campo<select id="board-court">
<option value="inteiro" ${boardCourtOf(current)==="inteiro"?"selected":""}>Campo inteiro</option>
<option value="meio" ${boardCourtOf(current)==="meio"?"selected":""}>Meio campo</option></select></label>
</div>
<label class="gestaoCalled"><input type="checkbox" id="board-archived" ${S.showArchived.quadro?"checked":""}> Mostrar arquivados</label>
${selectedEscaloes().map(esc=>boards.some(r=>r.escalao===esc)?
`<section data-gestao-escalao-group="${escHtml(esc)}"><h4>${escHtml(esc)}</h4>
<div class="gestaoList">${boards.filter(r=>r.escalao===esc).map(r=>`<article class="gestaoAgendaRow">
<div><b>${escHtml(r.escalao)}</b><span>${escHtml(boardCourtOf(r)==="meio"?"meio campo":"campo inteiro")}</span></div>
<div class="gestaoEvent"><strong>${escHtml(r.title)}</strong>
<small>${escHtml(r.kind)} · ${parseFrames(r.frames).length} moldura(s) · ${escHtml(r.attachTo||"sem ligação")}${r.archived?" · arquivado":""}</small>
<span class="row"><button class="hm-btn" data-board-open="${escHtml(r.id)}">Abrir diagrama</button>
<button class="hm-btn" data-board-archive="${escHtml(r.id)}">${r.archived?"Desarquivar":"Arquivar"}</button>
<button class="hm-btn" data-gm-delete="boards:${escHtml(r.id)}">Apagar</button></span></div></article>`).join("")}
</div></section>`:"").join("")}
<div class="gestaoBoardStage" id="gestaoBoardStage">
${boardSvgHtml(current,S.boardFrame)}
<div class="row gestaoBoardPresent" role="group" aria-label="Apresentação do quadro">
<button class="hm-btn" data-board-frame="-1">◀ Moldura</button>
<span aria-live="polite">Moldura ${S.boardFrame+1}/${frames.length}</span>
<button class="hm-btn" data-board-frame="1">Moldura ▶</button>
<button class="hm-btn" data-board-play>${S.boardPlaying?"Parar animação":"Animar transição"}</button>
<button class="hm-btn" data-board-full>Apresentação ecrã inteiro</button></div>
</div>
<div class="row gestaoBoardTools" role="group" aria-label="Adicionar item ao quadro">
${BOARD_KINDS.map(([k,l])=>`<button type="button" class="hm-btn" data-board-add="${k}">+ ${l}</button>`).join("")}
</div>
${selected?`<div class="row gestaoBoardSelectedTools">
<label>Etiqueta do item seleccionado<input id="board-item-label" value="${escHtml(selected.label)}"></label>
<button class="hm-btn" data-board-label-save>Guardar etiqueta</button>
<button class="hm-btn" data-board-item-delete>Apagar item</button></div>`:
'<p class="hint">Toca num item para seleccionar, arrasta para mover. Setas e zonas arrastam inteiras.</p>'}
<div class="row">
<button class="hm-btn" data-board-frame="-1">Moldura anterior</button>
<span>Moldura ${S.boardFrame+1}/${frames.length}</span>
<button class="hm-btn" data-board-frame="1">Moldura seguinte</button>
<button class="hm-btn" data-board-frame-add>Adicionar moldura</button>
<button class="hm-btn" data-board-frame-duplicate>Duplicar moldura</button>
<button class="hm-btn" data-board-frame-move="-1" aria-label="Mover moldura para trás">Moldura ↑</button>
<button class="hm-btn" data-board-frame-move="1" aria-label="Mover moldura para a frente">Moldura ↓</button>
<button class="hm-btn" data-board-frame-delete>Apagar moldura</button>
<button class="hm-btn" data-board-png>Exportar PNG</button>
<button class="hm-btn" data-board-pdf>Exportar PDF moldura</button>
<button class="hm-btn" data-board-pdf-all>Exportar PDF todas as molduras</button>
<button class="hm-btn" data-board-svg>Exportar SVG</button></div>
<form class="gestaoForm" data-board-form><div class="filters">
${fieldHtml("title","Título diagrama","text",current?.title||"Jogada")}
<label>Guardar como<select id="board-kind">
<option value="diagrama-jogada" ${current?.kind!=="diagrama-exercicio"?"selected":""}>Diagrama de jogada</option>
<option value="diagrama-exercicio" ${current?.kind==="diagrama-exercicio"?"selected":""}>Diagrama de exercício</option></select></label>
${fieldHtml("notes","Descrição","textarea",current?.notes||"")}
${fieldHtml("tags","Etiquetas","text",(current?.tags||[]).join(", "))}
<label>Equipa seleccionada<select id="gm-teamEntity">${selectedTeams().map(t=>
  `<option value="${escHtml(t.teamEntityId)}" ${current?.teamEntityId===t.teamEntityId?"selected":""}>${escHtml(t.teamEntityName||t.teamName)} · ${escHtml(t.escalao)}</option>`).join("")}</select></label>
${attachSelectHtml("gm-attachTo",current?.attachTo||"","Ligar Playbook / sessão / pacote de jogo / biblioteca")}
${fieldHtml("frames","Molduras (texto: tipo|x|y|etiqueta|x2|y2, separadas por ---)","textarea",
  current?.frames||"jogador|20|50|7\nbola|24|50|bola\npasse|28|50|passe|44|50\n---\njogador|45|50|7\nbola|49|50|bola")}
</div><button class="hm-btn hm-btn-primary" type="submit">Guardar diagrama</button></form>
</section>`;}
function saveBoardFrames(frames,extra={}){
const current=currentBoard();
const record={id:current?.id||uid("quadro"),
  kind:current?.kind||"diagrama-jogada",
  title:current?.title||"Jogada",notes:current?.notes||"",
  tags:current?.tags||[],escalao:current?.escalao||selectedTeams()[0]?.escalao||"",
  escalaoBase:current?.escalaoBase||selectedTeams()[0]?.escalaoBase||"",
  genero:current?.genero||selectedTeams()[0]?.genero||"",
  teamName:current?.teamName||selectedTeams()[0]?.clubName||"",
  teamEntityId:current?.teamEntityId||selectedTeams()[0]?.teamEntityId||"",
  teamEntityName:current?.teamEntityName||selectedTeams()[0]?.teamEntityName||"",
  clubId:current?.clubId||selectedTeams()[0]?.clubId||"",
  clubName:current?.clubName||selectedTeams()[0]?.clubName||"",
  countryId:current?.countryId||selectedTeams()[0]?.countryId||"pais:pt",
  countryName:current?.countryName||selectedTeams()[0]?.countryName||"Portugal",
  date:todayIso(),season:selectedSeason(),attachTo:current?.attachTo||"",
  category:boardCourtOf(current),court:boardCourtOf(current),
  boardData:{court:boardCourtOf(current),frames},
  frames:serializeFrames(frames),status:"activo",...extra};
S.boardId=record.id;
persist(HandballGestao.upsertGestaoRecord(book(),"boards",record,null,ctx.store.deviceId));}
function boardPdfBlob(board,frameIndex){
const frames=parseFrames(board?.frames);
const items=frames[Math.min(frameIndex,frames.length-1)]||[];
const court=boardCourtOf(board);
const textLines=[`QUADRO TÁCTICO — ${board?.title||"Diagrama"} · ${board?.escalao||""}`,
  `Campo ${court} · moldura ${frameIndex+1}/${frames.length}`,"",
  ...items.map((i,n)=>`${n+1}. ${i.kind} · x ${Math.round(i.x)} y ${Math.round(i.y)}${i.label?" · "+i.label:""}${i.x2!=null?" · até x "+Math.round(i.x2)+" y "+Math.round(i.y2??i.y):""}`)];
// PDF vectorial simples: campo + itens + texto WinAnsi por baixo.
try{
const enc=s=>{const bytes=winAnsiBytes(s);const out=[];
  bytes.forEach(b=>{if(b===92||b===40||b===41)out.push(92);out.push(b);});
  return Uint8Array.from(out);};
const W=court==="meio"?260:520,H=260,X0=37,Y0=500;
const px=x=>X0+Math.max(0,Math.min(100,x))/100*W;
const py=y=>Y0+H-Math.max(0,Math.min(100,y))/100*H;
let content=`0.85 0.95 0.88 rg ${X0} ${Y0} ${W} ${H} re f\n`;
content+=`0.15 0.22 0.27 RG 2 w ${X0} ${Y0} ${W} ${H} re S\n`;
if(court==="inteiro")content+=`${X0+W/2} ${Y0} m ${X0+W/2} ${Y0+H} l S\n`;
const parts=[winAnsiBytes(content)];
items.forEach(item=>{
  if(["passe","deslocamento","remate","defesa"].includes(item.kind)){
    const color={passe:"0.95 0.71 0.27",deslocamento:"0.09 0.48 0.48",
      remate:"0.75 0.22 0.17",defesa:"0.43 0.29 0.63"}[item.kind];
    parts.push(winAnsiBytes(`${color} RG 2.5 w ${px(item.x)} ${py(item.y)} m ${px(item.x2??item.x+18)} ${py(item.y2??item.y)} l S\n`));
  }else if(item.kind==="zona"){
    parts.push(winAnsiBytes(`0.09 0.48 0.48 RG 1.5 w ${px(item.x)} ${py(item.y+(item.y2??30))} ${(item.x2??22)/100*W} ${(item.y2??30)/100*H} re S\n`));
  }else if(item.kind==="bola"||item.kind==="jogador"||item.kind==="cone"){
    const fill=item.kind==="bola"?"0.95 0.71 0.27":item.kind==="cone"?"0.85 0.47 0.02":"0.09 0.48 0.48";
    const r=item.kind==="jogador"?13:8,cx=px(item.x),cy=py(item.y),k=r*0.5523;
    parts.push(winAnsiBytes(`${fill} rg ${cx-r} ${cy} m ${cx-r} ${cy+k} ${cx-k} ${cy+r} ${cx} ${cy+r} c ${cx+k} ${cy+r} ${cx+r} ${cy+k} ${cx+r} ${cy} c ${cx+r} ${cy-k} ${cx+k} ${cy-r} ${cx} ${cy-r} c ${cx-k} ${cy-r} ${cx-r} ${cy-k} ${cx-r} ${cy} c f\n`));
  }
  if(item.label)parts.push(winAnsiBytes("BT /F1 10 Tf 0 0 0 rg "+
    `${px(item.x)+10} ${py(item.y)-3} Td (`),enc(item.label),
    winAnsiBytes(") Tj ET\n"));});
textLines.slice(0,18).forEach((line,i)=>{
  parts.push(winAnsiBytes(`BT /F1 11 Tf 0 0 0 rg 37 ${470-i*16} Td (`),
    enc(line.slice(0,110)),winAnsiBytes(") Tj ET\n"));});
const streamLength=parts.reduce((n,b)=>n+b.length,0);
const objects=["<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >> >> >> /Contents 4 0 R >>`,
  {header:`<< /Length ${streamLength} >>\nstream\n`,parts,footer:"\nendstream"}];
const chunks=[];let length=0;const offsets=[0];
const push=part=>{const bytes=typeof part==="string"?
  Uint8Array.from([...part].map(c=>c.charCodeAt(0)&0xff)):part;
  chunks.push(bytes);length+=bytes.length;};
push("%PDF-1.4\n");
objects.forEach((obj,i)=>{offsets.push(length);push(`${i+1} 0 obj\n`);
  if(typeof obj==="string")push(obj);
  else{push(obj.header);obj.parts.forEach(push);push(obj.footer);}
  push("\nendobj\n");});
const xref=length;
push(`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`+
  offsets.slice(1).map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+
  `trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
return new Blob(chunks,{type:"application/pdf"});
}catch{return gestaoPdfBlob(textLines.join("\n"));}}
function boardPdfAllBlob(board){
const frames=parseFrames(board?.frames);
if(frames.length<=1)return boardPdfBlob(board,0);
// PDF de texto/campo por moldura reutilizando gestaoPdfBlob paginado:
// indice completo e legivel; moldura visual exporta em PNG/SVG/PDF.
const lines=[`QUADRO TÁCTICO — ${board?.title||"Diagrama"} · ${board?.escalao||""}`,
  `Campo ${boardCourtOf(board)} · ${frames.length} moldura(s)`];
frames.forEach((items,i)=>{lines.push("",`Moldura ${i+1}/${frames.length}`);
  items.forEach((it,n)=>lines.push(
    `${n+1}. ${it.kind} · x ${Math.round(it.x)} y ${Math.round(it.y)}`+
    `${it.label?" · "+it.label:""}${it.x2!=null?" · até x "+Math.round(it.x2)+" y "+Math.round(it.y2??it.y):""}`));});
return gestaoPdfBlob(lines.join("\n"));}
export function bindBiblioteca(panel){
// biblioteca
const applyLibFilters=()=>{S.libraryFilters={q:panel.querySelector("#lib-q").value,
    category:panel.querySelector("#lib-category").value,
    kind:panel.querySelector("#lib-kind").value,
    escalao:panel.querySelector("#lib-escalao").value,
    season:panel.querySelector("#lib-season")?.value.trim()||"",
    favourite:panel.querySelector("#lib-favourite").checked,
    archived:panel.querySelector("#lib-archived")?.checked||false};
  S.showArchived.biblioteca=S.libraryFilters.archived;renderGestaoTab();};
["lib-q","lib-category","lib-kind","lib-escalao","lib-favourite",
 "lib-season","lib-archived"].forEach(id=>{
  const el=panel.querySelector("#"+id);if(!el)return;
  el.onchange=applyLibFilters;});
panel.querySelectorAll("[data-lib-search]").forEach(b=>b.onclick=applyLibFilters);
panel.querySelectorAll("[data-lib-category-new]").forEach(b=>b.onclick=()=>{
  startEdit("biblioteca",null);
  S.editingModule.record.category=b.dataset.libCategoryNew;renderGestaoTab();});
panel.querySelectorAll("[data-lib-favourite]").forEach(b=>b.onclick=()=>{
  const record=book().library.find(r=>r.id===b.dataset.libFavourite);if(!record)return;
  persist(HandballGestao.upsertGestaoRecord(book(),"library",
    {...record,favourite:!record.favourite},null,ctx.store.deviceId));});
panel.querySelectorAll("[data-lib-new-version]").forEach(b=>b.onclick=()=>{
  const source=book().library.find(r=>r.id===b.dataset.libNewVersion);if(!source)return;
  const version=versionOf(source)+1;
  persist(HandballGestao.upsertGestaoRecord(book(),"library",
    {...source,id:uid("biblioteca"),version,versionNo:version,parentId:source.id,date:todayIso(),
     tags:[...(source.tags||[]).filter(t=>!/^v\d+$/i.test(t)),"v"+version],
     notes:[source.notes,"Versão "+version+" a partir de "+source.id].filter(Boolean).join(" · ")},
    null,ctx.store.deviceId));
  mostrarMensagem("Versão nova v"+version+" criada; anterior fica guardada.");});
panel.querySelectorAll("[data-lib-package]").forEach(b=>b.onclick=async()=>{
  const occurrenceId=panel.querySelector("#lib-package-game")?.value;
  if(!occurrenceId)return mostrarMensagem("Escolhe um jogo para o pacote.");
  const textValue=gamePackageText(occurrenceId);
  if(b.dataset.libPackage==="pdf")download("pacote-jogo.pdf",gestaoPdfBlob(textValue),"application/pdf");
  else if(b.dataset.libPackage==="share"&&navigator.share){
    try{await navigator.share({title:"Pacote de jogo",text:textValue});}catch{}}
  else copyText(textValue);});
}
export function bindQuadro(panel){
// quadro táctico
const boardArchived=panel.querySelector("#board-archived");
if(boardArchived)boardArchived.onchange=()=>{
  S.showArchived.quadro=boardArchived.checked;renderGestaoTab();};
panel.querySelectorAll("[data-board-archive]").forEach(b=>b.onclick=()=>{
  const r=book().boards.find(x=>x.id===b.dataset.boardArchive);if(!r)return;
  persist(HandballGestao.upsertGestaoRecord(book(),"boards",
    {...r,archived:!r.archived,
     status:!r.archived?"arquivado":"activo"},null,ctx.store.deviceId));});
const boardSelect=panel.querySelector("#board-select");
if(boardSelect)boardSelect.onchange=()=>{S.boardId=boardSelect.value;S.boardFrame=0;
  S.boardSelected=-1;renderGestaoTab();};
const boardCourtSelect=panel.querySelector("#board-court");
if(boardCourtSelect)boardCourtSelect.onchange=()=>{S.boardCourt=boardCourtSelect.value;
  const current=currentBoard();
  if(current)saveBoardFrames(parseFrames(current.frames),{category:S.boardCourt});
  else renderGestaoTab();};
panel.querySelectorAll("[data-board-open]").forEach(b=>b.onclick=()=>{
  S.boardId=b.dataset.boardOpen;S.boardFrame=0;S.boardSelected=-1;renderGestaoTab();
  document.querySelector("#gestaoBoardSvg")?.scrollIntoView({behavior:"smooth",block:"center"});});
panel.querySelectorAll("[data-board-frame]").forEach(b=>b.onclick=()=>{
  const frames=parseFrames(currentBoard()?.frames);
  S.boardFrame=Math.max(0,Math.min(frames.length-1,S.boardFrame+Number(b.dataset.boardFrame)));
  S.boardSelected=-1;renderGestaoTab();});
panel.querySelectorAll("[data-board-add]").forEach(b=>b.onclick=()=>{
  const kind=b.dataset.boardAdd;
  const frames=parseFrames(currentBoard()?.frames);
  const items=frames[S.boardFrame]||(frames[S.boardFrame]=[]);
  const n=items.filter(i=>i.kind===kind).length+1;
  const x=30+items.length*4%40,y=30+items.length*6%40;
  items.push({kind,x,y,
    label:["jogador","adversario"].includes(kind)?String(n):
      kind==="texto"?"texto":kind==="zona"?"zona":"",
    x2:["passe","deslocamento","remate","defesa"].includes(kind)?
      Math.min(100,x+18):kind==="zona"?22:null,
    y2:["passe","deslocamento","remate","defesa"].includes(kind)?y:
      kind==="zona"?30:null});
  S.boardSelected=items.length-1;saveBoardFrames(frames);});
panel.querySelectorAll("[data-board-label-save]").forEach(b=>b.onclick=()=>{
  const frames=parseFrames(currentBoard()?.frames);
  const item=frames[S.boardFrame]?.[S.boardSelected];if(!item)return;
  item.label=panel.querySelector("#board-item-label")?.value||"";
  saveBoardFrames(frames);});
panel.querySelectorAll("[data-board-item-delete]").forEach(b=>b.onclick=()=>{
  const frames=parseFrames(currentBoard()?.frames);
  frames[S.boardFrame]?.splice(S.boardSelected,1);S.boardSelected=-1;saveBoardFrames(frames);});
panel.querySelectorAll("[data-board-frame-add]").forEach(b=>b.onclick=()=>{
  const frames=parseFrames(currentBoard()?.frames);
  frames.splice(S.boardFrame+1,0,[]);S.boardFrame++;S.boardSelected=-1;saveBoardFrames(frames);});
panel.querySelectorAll("[data-board-frame-duplicate]").forEach(b=>b.onclick=()=>{
  const frames=parseFrames(currentBoard()?.frames);
  frames.splice(S.boardFrame+1,0,JSON.parse(JSON.stringify(frames[S.boardFrame]||[])));
  S.boardFrame++;saveBoardFrames(frames);});
panel.querySelectorAll("[data-board-frame-move]").forEach(b=>b.onclick=()=>{
  const frames=parseFrames(currentBoard()?.frames);
  const j=S.boardFrame+Number(b.dataset.boardFrameMove);
  if(j<0||j>=frames.length)return;
  [frames[S.boardFrame],frames[j]]=[frames[j],frames[S.boardFrame]];
  S.boardFrame=j;saveBoardFrames(frames);});
panel.querySelectorAll("[data-board-frame-delete]").forEach(b=>b.onclick=async()=>{
  const frames=parseFrames(currentBoard()?.frames);
  if(frames.length<=1)return mostrarMensagem("O diagrama precisa de pelo menos uma moldura.");
  if(!await confirmarNaApp("Apagar esta moldura?"))return;
  frames.splice(S.boardFrame,1);S.boardFrame=Math.max(0,S.boardFrame-1);
  S.boardSelected=-1;saveBoardFrames(frames);});
const boardSvg=panel.querySelector("#gestaoBoardSvg");
if(boardSvg){
  let drag=null;
  const toCourt=ev=>{const rect=boardSvg.getBoundingClientRect();
    return {x:Math.max(0,Math.min(100,(ev.clientX-rect.left)/rect.width*100)),
      y:Math.max(0,Math.min(100,(ev.clientY-rect.top)/rect.height*100))};};
  boardSvg.querySelectorAll("[data-board-item]").forEach(el=>{
    el.addEventListener("pointerdown",ev=>{
      ev.preventDefault();
      const index=Number(el.dataset.boardItem);
      S.boardSelected=index;
      const frames=parseFrames(currentBoard()?.frames);
      const item=frames[S.boardFrame]?.[index];if(!item)return;
      const pos=toCourt(ev);
      drag={index,frames,dx:item.x-pos.x,dy:item.y-pos.y,
        startX:item.x,startY:item.y,x2:item.x2,y2:item.y2,moved:false};
      try{el.setPointerCapture(ev.pointerId);}catch{}
      boardSvg.querySelectorAll("[data-board-item]").forEach(other=>
        other.classList.toggle("gestaoBoardSelected",other===el));});
    el.addEventListener("pointermove",ev=>{
      if(!drag||drag.index!==Number(el.dataset.boardItem))return;
      const item=drag.frames[S.boardFrame]?.[drag.index];if(!item)return;
      const pos=toCourt(ev);
      const nx=Math.max(0,Math.min(100,pos.x+drag.dx));
      const ny=Math.max(0,Math.min(100,pos.y+drag.dy));
      const shiftX=nx-drag.startX,shiftY=ny-drag.startY;
      item.x=nx;item.y=ny;
      if(drag.x2!=null&&!["zona"].includes(item.kind))
        item.x2=Math.max(0,Math.min(100,drag.x2+shiftX));
      if(drag.y2!=null&&!["zona"].includes(item.kind))
        item.y2=Math.max(0,Math.min(100,drag.y2+shiftY));
      drag.moved=true;
      const courtW=boardCourtOf(currentBoard())==="meio"?200:400;
      el.setAttribute("transform","translate("+
        ((item.x-drag.startX)/100*courtW)+" "+((item.y-drag.startY)/100*200)+")");});
    el.addEventListener("pointerup",()=>{
      if(!drag)return;const frames=drag.frames;drag=null;
      saveBoardFrames(frames);});
    el.addEventListener("pointercancel",()=>{drag=null;renderGestaoTab();});
    el.addEventListener("keydown",ev=>{
      const index=Number(el.dataset.boardItem);
      if(ev.key==="Delete"||ev.key==="Backspace"){
        ev.preventDefault();
        const frames=parseFrames(currentBoard()?.frames);
        frames[S.boardFrame]?.splice(index,1);S.boardSelected=-1;
        saveBoardFrames(frames);return;}
      if(ev.key==="Enter"||ev.key===" "){
        ev.preventDefault();S.boardSelected=index;renderGestaoTab();
        document.querySelector(`[data-board-item="${index}"]`)?.focus?.();
        return;}
      const step=ev.shiftKey?5:1;let dx=0,dy=0;
      if(ev.key==="ArrowLeft")dx=-step;else if(ev.key==="ArrowRight")dx=step;
      else if(ev.key==="ArrowUp")dy=-step;else if(ev.key==="ArrowDown")dy=step;
      else return;
      ev.preventDefault();
      const frames=parseFrames(currentBoard()?.frames);
      const item=frames[S.boardFrame]?.[index];if(!item)return;
      item.x=Math.max(0,Math.min(100,item.x+dx));
      item.y=Math.max(0,Math.min(100,item.y+dy));
      if(item.x2!=null&&item.kind!=="zona")
        item.x2=Math.max(0,Math.min(100,item.x2+dx));
      if(item.y2!=null&&item.kind!=="zona")
        item.y2=Math.max(0,Math.min(100,item.y2+dy));
      S.boardSelected=index;saveBoardFrames(frames);
      document.querySelector(`[data-board-item="${index}"]`)?.focus?.();});
    el.addEventListener("click",()=>{
      if(S.boardSelected!==Number(el.dataset.boardItem)){
        S.boardSelected=Number(el.dataset.boardItem);renderGestaoTab();}});});}
panel.querySelectorAll("[data-board-play]").forEach(play=>play.onclick=()=>{
  if(S.boardPlaying){clearInterval(S.boardPlaying);S.boardPlaying=null;
    renderGestaoTab();return;}
  const frames=parseFrames(currentBoard()?.frames);
  if(frames.length<2)return mostrarMensagem("Animação precisa de pelo menos 2 molduras.");
  S.boardFrame=0;renderGestaoTab();
  let step=0;
  S.boardPlaying=setInterval(()=>{
    const svg=document.querySelector("#gestaoBoardSvg");
    const from=frames[step],to=frames[step+1];
    if(!svg||!to){clearInterval(S.boardPlaying);S.boardPlaying=null;
      renderGestaoTab();return;}
    const courtW=boardCourtOf(currentBoard())==="meio"?200:400;
    // Transicao: itens casados por indice+tipo deslizam para a
    // posicao da moldura seguinte antes de esta ser desenhada.
    svg.querySelectorAll("[data-board-item]").forEach(el=>{
      const i=Number(el.dataset.boardItem);
      if(from[i]&&to[i]&&from[i].kind===to[i].kind){
        el.style.transition="transform 800ms ease";
        el.setAttribute("transform","translate("+
          ((to[i].x-from[i].x)/100*courtW)+" "+
          ((to[i].y-from[i].y)/100*200)+")");}});
    step++;
    setTimeout(()=>{S.boardFrame=step;
      if(step>=frames.length-1){clearInterval(S.boardPlaying);
        S.boardPlaying=null;}
      renderGestaoTab();},850);
  },950);});
const boardForm=panel.querySelector("[data-board-form]");
if(boardForm)boardForm.onsubmit=ev=>{ev.preventDefault();
  const get=id=>panel.querySelector("#gm-"+id)?.value||"";
  const current=currentBoard();
  const team=selectedTeams().find(t=>t.teamEntityId===get("teamEntity"));
  if(!team)return mostrarMensagem("Escolhe primeiro uma equipa em As minhas equipas "+selectedSeason()+".");
  const record={id:current?.id||uid("quadro"),
    kind:panel.querySelector("#board-kind")?.value||"diagrama-jogada",
    title:get("title"),notes:get("notes"),
    tags:get("tags").split(",").map(x=>x.trim()).filter(Boolean),
    escalao:team.escalao,escalaoBase:team.escalaoBase,genero:team.genero,
    teamName:team.clubName||team.teamName,teamEntityId:team.teamEntityId,
    teamEntityName:team.teamEntityName,clubId:team.clubId,clubName:team.clubName,
    countryId:team.countryId,countryName:team.countryName,
    date:todayIso(),season:selectedSeason(),attachTo:get("attachTo"),
    category:boardCourtOf(current),court:boardCourtOf(current),
    boardData:{court:boardCourtOf(current),frames:parseFrames(get("frames"))},
    frames:get("frames"),status:"activo"};
  S.boardId=record.id;
  persist(HandballGestao.upsertGestaoRecord(book(),"boards",record,null,ctx.store.deviceId));};
const standaloneSvg=svg=>new XMLSerializer().serializeToString(svg)
  .replace("<svg ",'<svg xmlns="http://www.w3.org/2000/svg" ')
  .replace("</defs>",'<style>.gestaoBoardText{font:700 11px sans-serif;fill:#263746}</style></defs>');
panel.querySelectorAll("[data-board-png]").forEach(b=>b.onclick=()=>{
  const svg=panel.querySelector("#gestaoBoardSvg");if(!svg)return;
  const serialized=standaloneSvg(svg);
  const url=URL.createObjectURL(new Blob([serialized],{type:"image/svg+xml;charset=utf-8"}));
  const img=new Image();
  img.onload=()=>{const canvas=document.createElement("canvas");
    canvas.width=1200;canvas.height=boardCourtOf(currentBoard())==="meio"?1200:600;
    const context=canvas.getContext("2d");
    context.fillStyle="#dff3e4";context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(img,0,0,canvas.width,canvas.height);
    URL.revokeObjectURL(url);
    canvas.toBlob(blob=>{if(blob)download("quadro-tatico.png",blob,"image/png");
      else mostrarMensagem("PNG não gerado neste aparelho.");},"image/png");};
  img.onerror=()=>{URL.revokeObjectURL(url);
    mostrarMensagem("PNG não gerado; usa Exportar SVG/PDF.");};
  img.src=url;});
panel.querySelectorAll("[data-board-pdf]").forEach(b=>b.onclick=()=>
  download("quadro-tatico.pdf",boardPdfBlob(currentBoard(),S.boardFrame),"application/pdf"));
panel.querySelectorAll("[data-board-svg]").forEach(b=>b.onclick=()=>{
  const svg=panel.querySelector("#gestaoBoardSvg");
  if(svg)download("quadro-tatico.svg",standaloneSvg(svg),"image/svg+xml");});
panel.querySelectorAll("[data-board-pdf-all]").forEach(b=>b.onclick=()=>
  download("quadro-tatico-molduras.pdf",boardPdfAllBlob(currentBoard()),
    "application/pdf"));
panel.querySelectorAll("[data-board-full]").forEach(b=>b.onclick=()=>{
  const stage=panel.querySelector("#gestaoBoardStage")||
    panel.querySelector("#gestaoBoardSvg");
  stage?.requestFullscreen?.().catch?.(()=>
    mostrarMensagem("Ecrã inteiro não disponível neste aparelho."));});
const stage=panel.querySelector("#gestaoBoardStage");
if(stage)stage.addEventListener("keydown",ev=>{
  if(!document.fullscreenElement)return;
  const total=parseFrames(currentBoard()?.frames).length;
  if(ev.key==="ArrowRight"&&S.boardFrame<total-1){S.boardFrame++;renderGestaoTab();}
  if(ev.key==="ArrowLeft"&&S.boardFrame>0){S.boardFrame--;renderGestaoTab();}});
}
