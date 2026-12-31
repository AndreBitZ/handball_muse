// handball_muse 01b-campo-oficial.mjs - desenhos oficiais de andebol.
// Geometria em metros: campo 40x20, area de baliza 6m, tiro livre 9m,
// marcas 7m/4m, baliza 3x2m com postes quadrados de 8cm. Sem dados.
import { uiChip, uiMapShell } from "./00d-componentes-ui.mjs?v=v8.160.0";
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
export const COURT = Object.freeze({
  lengthM: 40, widthM: 20, goalAreaM: 6, freeThrowM: 9,
  sevenM: 7, goalkeeperM: 4, goalWidthM: 3, goalHeightM: 2,
  postM: 0.08, substitutionFromCentreM: 4.5
});
const f = n => Math.round(n * 1000) / 1000;

// Linhas de uma baliza em vista de cima, coordenadas do campo inteiro.
// side=-1: baliza esquerda (x=0); side=1: direita (x=40).
function endLines(side) {
  const gx = side < 0 ? 0 : 40, dir = side < 0 ? 1 : -1;
  const X = d => f(gx + dir * d);
  const arc6a = `M ${X(0)} 2.5 A 6 6 0 0 ${side < 0 ? 1 : 0} ${X(6)} 8.5`;
  const arc6b = `M ${X(6)} 11.5 A 6 6 0 0 ${side < 0 ? 1 : 0} ${X(0)} 17.5`;
  const x9 = f(Math.sqrt(81 - 72.25)); // interseccao do arco 9m com lateral
  const arc9a = `M ${X(x9)} 0 A 9 9 0 0 ${side < 0 ? 1 : 0} ${X(9)} 8.5`;
  const arc9b = `M ${X(9)} 11.5 A 9 9 0 0 ${side < 0 ? 1 : 0} ${X(x9)} 20`;
  const postX = side < 0 ? -0.08 : 40;
  return `
  <path data-court-line="area-baliza-6m" d="${arc6a} L ${X(6)} 11.5 ${arc6b}" />
  <path data-court-line="tiro-livre-9m" class="courtLineDashed" d="${arc9a} L ${X(9)} 11.5 ${arc9b}" />
  <line data-court-line="marca-7m" x1="${X(7)}" y1="9.5" x2="${X(7)}" y2="10.5" />
  <line data-court-line="marca-4m-gr" x1="${X(4)}" y1="9.925" x2="${X(4)}" y2="10.075" />
  <g data-goal-frame="3m-postes-8cm">
    <rect x="${postX}" y="8.42" width="0.08" height="0.08" fill="#d92323"/>
    <rect x="${postX}" y="11.5" width="0.08" height="0.08" fill="#fff"/>
  </g>`;
}
// Grupo de linhas oficiais em coordenadas de metros (40x20).
export function courtLinesSvg() {
  return `<g class="courtLines" fill="none" aria-hidden="true">
  <rect data-court-line="limites-40x20" x="0" y="0" width="40" height="20"/>
  <line data-court-line="meio-campo" x1="20" y1="0" x2="20" y2="20"/>
  <line data-court-line="substituicao" x1="15.5" y1="0" x2="15.5" y2="0.15"/>
  <line data-court-line="substituicao" x1="24.5" y1="0" x2="24.5" y2="0.15"/>
  <line data-court-line="substituicao" x1="15.5" y1="19.85" x2="15.5" y2="20"/>
  <line data-court-line="substituicao" x1="24.5" y1="19.85" x2="24.5" y2="20"/>
  ${endLines(-1)}${endLines(1)}</g>`;
}
// Meio campo vertical: baliza em cima, x=largura 0-20, y=distancia a baliza 0-20.
export function halfCourtLinesSvg() {
  const y9 = f(Math.sqrt(81 - 72.25)); // arco 9m encontra as laterais
  return `<g class="courtLines" fill="none" aria-hidden="true">
  <rect data-court-line="meio-campo-20x20" x="0" y="0" width="20" height="20"/>
  <path data-court-line="area-baliza-6m" d="M 2.5 0 A 6 6 0 0 0 8.5 6 L 11.5 6 A 6 6 0 0 0 17.5 0"/>
  <path data-court-line="tiro-livre-9m" class="courtLineDashed" d="M 0 ${y9} A 9 9 0 0 0 8.5 9 L 11.5 9 A 9 9 0 0 0 20 ${y9}"/>
  <line data-court-line="marca-7m" x1="9.5" y1="7" x2="10.5" y2="7"/>
  <line data-court-line="marca-4m-gr" x1="9.925" y1="4" x2="10.075" y2="4"/>
  <line data-court-line="meio-campo" x1="0" y1="20" x2="20" y2="20"/>
  <line data-court-line="substituicao" x1="0" y1="15.5" x2="0.15" y2="15.5"/>
  <line data-court-line="substituicao" x1="19.85" y1="15.5" x2="20" y2="15.5"/>
  <g data-goal-frame="3m-postes-8cm">
    <rect x="8.42" y="-0.08" width="0.08" height="0.08" fill="#d92323"/>
    <rect x="11.5" y="-0.08" width="0.08" height="0.08" fill="#fff"/>
  </g></g>`;
}
export function courtSvg(overlay = "", label = "Campo oficial de andebol 40 por 20 metros") {
  return `<svg class="officialCourt" viewBox="-0.4 -0.4 40.8 20.8" role="img" aria-label="${esc(label)}">
    <rect class="courtSurface" x="0" y="0" width="40" height="20"/>${overlay}${courtLinesSvg()}</svg>`;
}
export function halfCourtSvg(overlay = "", label = "Meio campo oficial de andebol") {
  return `<svg class="officialCourt" viewBox="-0.4 -0.4 20.8 20.8" role="img" aria-label="${esc(label)}">
    <rect class="courtSurface" x="0" y="0" width="20" height="20"/>${overlay}${halfCourtLinesSvg()}</svg>`;
}
const ZONE_POS = {
  "Ponta Esq":[0.4,1.2],"Penetração Esq":[4.4,1.2],"Penetração Centro":[8.2,1.2],
  "Penetração Dir":[12,1.2],"Ponta Dir":[15.8,1.2],
  "Pivot Esq":[4.4,5.4],"Pivot Centro":[8.2,5.4],"Pivot Dir":[12,5.4],
  "6m Esq":[4.4,9.6],"6m Centro":[8.2,9.6],"6m Dir":[12,9.6],
  "9m Esq":[4.4,13.8],"9m Centro":[8.2,13.8],"9m Dir":[12,13.8]
};
// Mapa de zonas sobre meio campo oficial. cells: {label:{value,bg,title}}.
// As 4 linhas sao as exactas do Andre; CA/7m/BA vao em fichas por baixo.
export function shotZoneMapSvg(cells = {}, opts = {}) {
  const rects = Object.entries(ZONE_POS).map(([label,[x,y]]) => {
    const c = cells[label] || {};
    const words = label.split(" ");
    const l1 = words.slice(0,-1).join(" "), l2 = words[words.length-1];
    const attrs = opts.interactive
      ? ` data-field-zone="${esc(label)}" role="button" tabindex="0" aria-label="Filtrar destino pela zona de campo ${esc(label)}" class="fieldZonePick"` : "";
    return `<g${attrs}><title>${esc(c.title || label)}</title>
      <rect class="shotZoneCell" x="${x}" y="${y}" width="3.8" height="3.8" rx="0.35"
        fill="${esc(c.bg || "var(--border)")}" fill-opacity="0.88"/>
      <text class="shotZoneValue" x="${x+1.9}" y="${y+1.65}">${esc(c.value ?? "0/0")}</text>
      <text class="shotZoneLabel" x="${x+1.9}" y="${y+2.55}">${esc(l1)}</text>
      <text class="shotZoneLabel" x="${x+1.9}" y="${y+3.25}">${esc(l2)}</text></g>`;
  }).join("");
  const special = ["CA","7m","BA"].filter(z => cells[z]).map(z => {
    const chip = uiChip({ label:z, value:cells[z].value ?? "0/0", title:cells[z].title || z,
      style:`background:${cells[z].bg || "var(--border)"}` });
    return opts.interactive
      ? `<button type="button" class="hm-btn goalZoneChip" data-field-zone="${z}" aria-label="Filtrar destino pela zona de campo ${z}">${z} ${esc(cells[z].value ?? "0/0")}</button>`
      : chip;
  }).join(" ");
  return uiMapShell({
    svgHtml:halfCourtSvg(rects, "Mapa de remates em meio campo oficial de andebol"),
    legendHtml:special ? `<p class="row hm-map-legend">${special}</p>` : ""
  });
}
export const GOAL_ZONE_LABELS = Object.freeze([
  "Alto Esq","Alto Centro","Alto Dir","Meio Esq","Meio Centro","Meio Dir",
  "Baixo Esq","Baixo Centro","Baixo Dir"]);
// Baliza frontal oficial 3x2m (300x200), postes/trave 8cm as riscas
// vermelhas/brancas de 20cm. cells: {label:{value,bg,title}}; interactive
// mantem data-goal-zone para registo tactil e compatibilidade.
export function goalSvg(cells = {}, opts = {}) {
  const stripes = [];
  for (let x = -8; x < 308; x += 20)
    stripes.push(`<rect x="${x}" y="-8" width="${Math.min(20,308-x)}" height="8" fill="${((x+8)/20)%2 ? "#fff" : "#d92323"}"/>`);
  for (let y = 0; y < 200; y += 20) {
    const col = (y/20)%2 ? "#d92323" : "#fff";
    stripes.push(`<rect x="-8" y="${y}" width="8" height="20" fill="${col}"/>`);
    stripes.push(`<rect x="300" y="${y}" width="8" height="20" fill="${col === "#fff" ? "#d92323" : "#fff"}"/>`);
  }
  const rects = GOAL_ZONE_LABELS.map((label,i) => {
    const x = (i%3)*100, y = Math.floor(i/3)*200/3, c = cells[label] || {};
    const attrs = opts.interactive
      ? ` data-goal-zone="${esc(label)}" role="button" tabindex="0" aria-label="Zona da baliza ${esc(label)}"` : "";
    return `<g${attrs} class="${opts.interactive ? "goalZonePick" : ""}"><title>${esc(c.title || label)}</title>
      <rect x="${x}" y="${f(y)}" width="100" height="${f(200/3)}" fill="${esc(c.bg || "var(--border)")}" fill-opacity="0.9" stroke="var(--card)" stroke-width="2"/>
      <text class="goalZoneValue" x="${x+50}" y="${f(y+30)}">${esc(c.value ?? label)}</text>
      ${c.value != null ? `<text class="goalZoneLabel" x="${x+50}" y="${f(y+50)}">${esc(label)}</text>` : ""}</g>`;
  }).join("");
  return `<svg class="officialGoal" viewBox="-14 -14 328 228" role="img"
    aria-label="Baliza oficial de andebol, 3 metros por 2 metros">
    <rect x="0" y="0" width="300" height="200" fill="var(--card)"/>${rects}
    <g data-goal-frame="3x2-postes-8cm" stroke="#7f1d1d" stroke-width="0.7">${stripes.join("")}</g></svg>`;
}

// ---- Destino do remate na baliza (v8.160.0) ----
// Numeracao visual pedida pelo Andre: 7 8 9 / 4 5 6 / 1 2 3.
// zonaBaliza guarda "1".."9" (Golo/Defesa); destinoBaliza guarda o
// detalhe de poste/fora. O resultado canonico nao muda: Golo, Defesa
// ou "Fora / Poste" — GR, xG, rating e historico intactos. Zonas
// antigas ("Alto Esq"...) leem-se pelo mapa abaixo, sem reescrever.
export const GOAL_CELLS = Object.freeze([7,8,9,4,5,6,1,2,3]);
const CELL_LABEL = {7:"Alto Esq",8:"Alto Centro",9:"Alto Dir",4:"Meio Esq",
  5:"Meio Centro",6:"Meio Dir",1:"Baixo Esq",2:"Baixo Centro",3:"Baixo Dir"};
const LABEL_CELL = Object.fromEntries(
  Object.entries(CELL_LABEL).map(([n,l])=>[l,n]));
export const DESTINOS_BALIZA = Object.freeze(["poste-esquerdo","poste-direito",
  "trave","poste","fora-esquerda","fora-direita","fora-cima","fora"]);
export const DESTINO_LABEL = Object.freeze({
  "poste-esquerdo":"poste esquerdo","poste-direito":"poste direito",
  "trave":"trave","poste":"poste (lado por registar)",
  "fora-esquerda":"fora à esquerda","fora-direita":"fora à direita",
  "fora-cima":"fora por cima","fora":"fora (lado por registar)"});
export const FIELD_ZONES = Object.freeze(["Ponta Esq","Penetração Esq",
  "Penetração Centro","Penetração Dir","Ponta Dir","Pivot Esq","Pivot Centro",
  "Pivot Dir","6m Esq","6m Centro","6m Dir","9m Esq","9m Centro","9m Dir",
  "CA","7m","BA"]);
export function goalCellOf(v){
  const raw = v && typeof v==="object" ? v.zonaBaliza : v;
  if(raw==null||raw==="")return null;
  const s=String(raw).trim();
  if(/^[1-9]$/.test(s))return s;
  return LABEL_CELL[s]||null;
}
export function destinoOf(v){
  const raw = v && typeof v==="object" ? v.destinoBaliza : v;
  return DESTINOS_BALIZA.includes(raw)?raw:null;
}
export const destinoKindOf = v => {
  const d=destinoOf(v);
  return d?(d.startsWith("fora")?"fora":"poste"):null;
};
export function destinoLabel(ev){
  if(!ev)return "";
  const cell=goalCellOf(ev), d=destinoOf(ev);
  if(cell)return "baliza "+cell+" ("+CELL_LABEL[cell]+")";
  if(d)return DESTINO_LABEL[d];
  return "";
}
export function fieldZoneOf(ev){
  if(!ev||!ev.tipo)return null;
  if(String(ev.tipo).startsWith("CA"))return "CA";
  if(ev.tipo==="7m"||ev.tipo==="BA")return ev.tipo;
  const z=(ev.tipo+" "+(ev.zona||"")).trim();
  return FIELD_ZONES.includes(z)?z:null;
}
// Definicao: desligado/opcional/obrigatorio. Migracao v8.160.0: sem
// modo guardado (goalZoneEnabled true OU false — o false antigo e
// indistinguivel do defeito desligado) fica "opcional", porque o
// Andre quer usar o destino e Saltar nao atrasa o registo; quem nao
// quiser desliga nas Definicoes e esse desligado passa a ser
// explicito e preservado. goalZoneEnabled fica sincronizado para
// aparelhos antigos lerem ligado/desligado.
export const GOAL_ZONE_MODES = Object.freeze(["desligado","opcional","obrigatorio"]);
export function goalZoneModeOf(store){
  const m=store&&store.goalZoneMode;
  return GOAL_ZONE_MODES.includes(m)?m:"opcional";
}
export function normalizeGoalZonePrefs(store){
  if(!store||typeof store!=="object")return "opcional";
  store.goalZoneMode=goalZoneModeOf(store);
  store.goalZoneEnabled=store.goalZoneMode!=="desligado";
  return store.goalZoneMode;
}
const isShotEv = e => !!e && ["Golo","Defesa","Fora / Poste"].includes(e.resultado)
  && e.anulado!==true && !String(e.resultado).toLowerCase().includes("anulado");
export function destinoStats(events){
  const shots=(events||[]).filter(isShotEv);
  const cells={}; GOAL_CELLS.forEach(n=>cells[n]={golos:0,defesas:0,total:0});
  const st={remates:shots.length,
    golos:shots.filter(e=>e.resultado==="Golo").length,
    defesas:shots.filter(e=>e.resultado==="Defesa").length,
    foraPoste:shots.filter(e=>e.resultado==="Fora / Poste").length,
    comDestino:0,semDestino:0,cells,
    postes:{total:0,"poste-esquerdo":0,"poste-direito":0,trave:0,poste:0},
    foras:{total:0,"fora-esquerda":0,"fora-direita":0,"fora-cima":0,fora:0},
    foraPosteSemDetalhe:0};
  shots.forEach(e=>{
    const cell=goalCellOf(e), d=destinoOf(e);
    if(e.resultado==="Golo"||e.resultado==="Defesa"){
      if(cell){const c=cells[cell];c.total++;
        if(e.resultado==="Golo")c.golos++;else c.defesas++;st.comDestino++;}
      else st.semDestino++;
    }else if(d){
      const bucket=destinoKindOf(d)==="fora"?st.foras:st.postes;
      bucket.total++;bucket[d]++;st.comDestino++;
    }else{st.semDestino++;st.foraPosteSemDetalhe++;}
  });
  st.coberturaPct=st.remates?Math.round(100*st.comDestino/st.remates):null;
  return st;
}
export function destinoTexto(events,label){
  const st=destinoStats(events);
  const cellTxt=GOAL_CELLS.map(n=>{const c=st.cells[n];
    return n+": "+c.golos+"G/"+c.defesas+"D (n="+c.total+")";}).join(" · ");
  return ["Destino na baliza"+(label?" — "+label:"")+": cobertura "+
    st.comDestino+"/"+st.remates+" remates"+
    (st.coberturaPct==null?"":" ("+st.coberturaPct+"%)")+
    (st.semDestino?"; "+st.semDestino+" sem destino (antigos/saltado, não inventado)":""),
    "Células 7 8 9 / 4 5 6 / 1 2 3 (golos/defesas): "+cellTxt,
    "Postes "+st.postes.total+" (esq "+st.postes["poste-esquerdo"]+
    " · dir "+st.postes["poste-direito"]+" · trave "+st.postes.trave+
    (st.postes.poste?" · lado por registar "+st.postes.poste:"")+
    ") · Foras "+st.foras.total+" (esq "+st.foras["fora-esquerda"]+
    " · dir "+st.foras["fora-direita"]+" · cima "+st.foras["fora-cima"]+
    (st.foras.fora?" · lado por registar "+st.foras.fora:"")+")"+
    (st.foraPosteSemDetalhe?"; Fora/Poste sem detalhe: "+
      st.foraPosteSemDetalhe+" (não repartido)":"")+
    ". GR só conta Golo/Defesa; poste/fora não é enfrentado."];
}
// Baliza grande de registo: celulas 1-9, moldura com faixa de toque
// alargada (postes/trave) e fora esquerda/direita/cima a volta.
function frameStripes(x0,y0,w,h,vertical){
  const out=[];const step=vertical?h/10:w/15;
  for(let i=0;i<(vertical?10:15);i++)
    out.push(`<rect x="${f(x0+(vertical?0:i*step))}" y="${f(y0+(vertical?i*step:0))}" width="${f(vertical?w:step)}" height="${f(vertical?step:h)}" fill="${i%2?"#fff":"#d92323"}"/>`);
  return out.join("");
}
export function goalDestinoSvg(){
  const cellRects=GOAL_CELLS.map((n,i)=>{
    const x=(i%3)*100,y=Math.floor(i/3)*200/3;
    return `<g data-goal-cell="${n}" role="button" tabindex="0" class="goalCellPick" aria-label="Baliza ${n}, ${CELL_LABEL[n]}">
      <rect x="${x}" y="${f(y)}" width="100" height="${f(200/3)}" class="goalCellRect"/>
      <text class="goalCellNum" x="${x+50}" y="${f(y+44)}">${n}</text>
      <text class="goalCellName" x="${x+50}" y="${f(y+60)}">${CELL_LABEL[n]}</text></g>`;
  }).join("");
  const hit=(d,x,y,w,h,label,cls)=>`<g data-destino-baliza="${d}" role="button" tabindex="0" class="goalHitPick ${cls}" aria-label="${label}">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" class="goalHitRect"/>
    <text class="goalHitLabel" x="${f(x+w/2)}" y="${f(y+h/2+5)}">${label}</text></g>`;
  return `<svg class="goalDestino" viewBox="-96 -86 492 306" role="group"
    aria-label="Destino do remate: baliza 7 8 9, 4 5 6, 1 2 3, postes, trave e fora">
    ${hit("fora-esquerda",-96,-86,58,306,"FORA","goalForaPick")}
    ${hit("fora-direita",338,-86,58,306,"FORA","goalForaPick")}
    ${hit("fora-cima",-38,-86,376,48,"FORA POR CIMA","goalForaPick")}
    <rect x="0" y="0" width="300" height="200" class="goalNet"/>
    ${cellRects}
    <g data-destino-baliza="poste-esquerdo" role="button" tabindex="0" class="goalHitPick goalPostePick" aria-label="Poste esquerdo">
      <rect x="-38" y="-38" width="38" height="238" class="goalHitRect"/>
      ${frameStripes(-14,0,14,200,true)}
      <text class="goalHitLabel goalPosteLabel" transform="rotate(-90 -19 100)" x="-19" y="100">POSTE</text></g>
    <g data-destino-baliza="poste-direito" role="button" tabindex="0" class="goalHitPick goalPostePick" aria-label="Poste direito">
      <rect x="300" y="-38" width="38" height="238" class="goalHitRect"/>
      ${frameStripes(300,0,14,200,true)}
      <text class="goalHitLabel goalPosteLabel" transform="rotate(90 319 100)" x="319" y="100">POSTE</text></g>
    <g data-destino-baliza="trave" role="button" tabindex="0" class="goalHitPick goalPostePick" aria-label="Trave">
      <rect x="0" y="-38" width="300" height="38" class="goalHitRect"/>
      ${frameStripes(0,-14,300,14,false)}
      <text class="goalHitLabel goalPosteLabel" x="150" y="-20">TRAVE</text></g>
  </svg>`;
}
const KIND_COLOR={golo:"#16a34a",defesa:"#dc2626",poste:"#d97706",fora:"#64748b"};
export const destinoKindColor = kind => KIND_COLOR[kind]||"#64748b";
export function outcomeKindOf(ev){
  if(!ev)return "fora";
  if(ev.resultado==="Golo")return "golo";
  if(ev.resultado==="Defesa")return "defesa";
  return destinoKindOf(ev)||"fora";
}
// Confirmacao com trajectoria zona de campo -> destino.
export function trajectoriaSvg(ev){
  const kind=outcomeKindOf(ev),color=KIND_COLOR[kind];
  const cell=goalCellOf(ev),d=destinoOf(ev);
  const idx=cell?GOAL_CELLS.indexOf(Number(cell)):-1;
  const tx=cell?470+(idx%3)*46+23:d==="fora-esquerda"||d==="poste-esquerdo"?452
    :d==="fora-direita"||d==="poste-direito"?630:541;
  const ty=cell?34+Math.floor(idx/3)*44+22:d==="fora-cima"||d==="trave"?16:100;
  const zona=fieldZoneOf(ev)||"zona campo";
  return `<svg class="goalTraj" viewBox="0 0 660 190" role="img" aria-label="Trajectória ${esc(zona)} para ${esc(destinoLabel(ev)||"sem destino")}">
    <rect x="18" y="18" width="210" height="154" rx="14" class="goalTrajField"/>
    <text class="goalTrajZone" x="123" y="88">${esc(zona)}</text>
    <text class="goalTrajSub" x="123" y="112">zona de campo</text>
    <line x1="228" y1="95" x2="${tx}" y2="${ty}" stroke="${color}" stroke-width="5" stroke-linecap="round"/>
    <circle cx="228" cy="95" r="8" fill="${color}"/>
    <rect x="470" y="34" width="138" height="132" class="goalNet"/>
    ${GOAL_CELLS.map((n,i)=>`<rect x="${470+(i%3)*46}" y="${34+Math.floor(i/3)*44}" width="46" height="44" class="goalCellRect"/><text class="goalTrajCell" x="${493+(i%3)*46}" y="${62+Math.floor(i/3)*44}">${n}</text>`).join("")}
    <circle cx="${tx}" cy="${ty}" r="11" fill="${color}" stroke="#fff" stroke-width="3"/>
    <text class="goalTrajDest" x="541" y="186">${esc(destinoLabel(ev)||"sem destino registado")}</text>
  </svg>`;
}
// ---- Consulta destino: heatmap / linhas / ambos, com filtros ----
const consultState=new Map();
export function goalConsultState(id){
  if(!consultState.has(id))consultState.set(id,{zona:"",modo:"ambos",
    equipa:"",atleta:"",gr:"",tipo:"",situacao:"",bloco:"",resultado:""});
  return consultState.get(id);
}
export function setGoalConsultZone(id,zona){
  goalConsultState(id).zona=zona||"";
}
const teamLabelOf=(e,opts)=>(e&&e._equipaLabel)||
  (opts.teamLabels&&opts.teamLabels[e.equipa])||e.equipa||"";
const athleteLabelOf=e=>e.jogadora?((e.numero!=null?e.numero+" ":"")+e.jogadora)
  :(e.numero!=null?"nº "+e.numero:"sem atleta");
const grLabelOf=e=>{
  if(e._grLabel)return e._grLabel;
  const v=e.equipa==="MinhaEquipa"?e.grAdv:e.gr;
  return v?String(v):"GR não identificada";
};
const blocoOf=e=>e.t==null||!isFinite(Number(e.t))?"sem tempo"
  :(Math.min(11,Math.floor(Number(e.t)/300))*5)+"-"+
   (Math.min(11,Math.floor(Number(e.t)/300))*5+5)+"'";
function consultFilter(events,st,opts){
  return events.filter(e=>
    (!st.zona||fieldZoneOf(e)===st.zona)&&
    (!st.equipa||teamLabelOf(e,opts)===st.equipa)&&
    (!st.atleta||athleteLabelOf(e)===st.atleta)&&
    (!st.gr||grLabelOf(e)===st.gr)&&
    (!st.tipo||(e.tipo||"sem tipo")===st.tipo)&&
    (!st.situacao||(e.situacao||"sem situação")===st.situacao)&&
    (!st.bloco||blocoOf(e)===st.bloco)&&
    (!st.resultado||e.resultado===st.resultado));
}
function heatSvg(st){
  const cells=GOAL_CELLS.map((n,i)=>{
    const c=st.cells[n],x=(i%3)*100,y=Math.floor(i/3)*200/3;
    const eff=c.total?Math.round(100*c.golos/c.total):null;
    const adj=c.total?(c.golos+2)/(c.total+4):0;
    const bg=c.total?`hsl(${Math.round(adj*125)} ${Math.round(25+45*Math.min(1,c.total/10))}% ${Math.round(84-16*Math.min(1,c.total/10))}%)`
      :"var(--hm-surface-3,#e2e8f0)";
    return `<g><title>Baliza ${n} (${CELL_LABEL[n]}): ${c.golos} golos / ${c.defesas} defesas · eficácia ${eff==null?"—":eff+"%"} · denominador n=${c.total}</title>
      <rect x="${x}" y="${f(y)}" width="100" height="${f(200/3)}" fill="${bg}" stroke="var(--card,#fff)" stroke-width="2"/>
      <text class="goalHeatNum" x="${x+14}" y="${f(y+20)}">${n}</text>
      <text class="goalHeatValue" x="${x+50}" y="${f(y+34)}">${c.golos}G/${c.defesas}D</text>
      <text class="goalHeatEff" x="${x+50}" y="${f(y+54)}">${eff==null?"sem amostra":eff+"% · n="+c.total}</text></g>`;
  }).join("");
  const badge=(x,y,txt,cls)=>`<g class="goalHeatBadge ${cls}"><rect x="${x-26}" y="${y-15}" width="52" height="30" rx="9"/><text x="${x}" y="${y+5}">${txt}</text></g>`;
  return `<svg class="goalHeat" viewBox="-78 -64 456 292" role="img"
    aria-label="Heatmap da baliza 7 8 9, 4 5 6, 1 2 3, postes na moldura e foras à volta">
    <text class="goalHeatOut" x="150" y="-46">fora cima ${st.foras["fora-cima"]}</text>
    <text class="goalHeatOut" transform="rotate(-90 -58 100)" x="-58" y="100">fora esq ${st.foras["fora-esquerda"]}</text>
    <text class="goalHeatOut" transform="rotate(90 358 100)" x="358" y="100">fora dir ${st.foras["fora-direita"]}</text>
    <rect x="0" y="0" width="300" height="200" class="goalNet"/>${cells}
    ${frameStripes(-10,0,10,200,true)}${frameStripes(300,0,10,200,true)}
    ${frameStripes(0,-10,300,10,false)}
    ${badge(-16,100,st.postes["poste-esquerdo"],"poste")}
    ${badge(316,100,st.postes["poste-direito"],"poste")}
    ${badge(150,-24,st.postes.trave,"poste")}
    <text class="goalHeatOut" x="150" y="224">postes ${st.postes.total} · foras ${st.foras.total}</text>
  </svg>`;
}
function linesSvg(events){
  const agg=new Map();
  events.forEach(e=>{
    const cell=goalCellOf(e),d=destinoOf(e);
    if(e.resultado!=="Fora / Poste"&&!cell)return;
    if(e.resultado==="Fora / Poste"&&!d)return;
    const zona=fieldZoneOf(e)||"sem zona campo";
    const dest=cell?"baliza "+cell:DESTINO_LABEL[d];
    const kind=outcomeKindOf(e);
    const key=zona+"|"+dest+"|"+kind;
    const row=agg.get(key)||{zona,dest,kind,n:0,cell,d};
    row.n++;agg.set(key,row);
  });
  const rows=[...agg.values()].sort((a,b)=>b.n-a.n);
  const zones=[...new Set(rows.map(r=>r.zona))];
  const zy=z=>zones.length<=1?150:36+zones.indexOf(z)*(268/(zones.length-1));
  const destXY=r=>{
    if(r.cell){const i=GOAL_CELLS.indexOf(Number(r.cell));
      return [478+(i%3)*52+26,58+Math.floor(i/3)*56+28];}
    if(r.d==="poste-esquerdo")return [466,142];
    if(r.d==="poste-direito")return [646,142];
    if(r.d==="trave"||r.d==="poste")return [556,46];
    if(r.d==="fora-esquerda")return [438,142];
    if(r.d==="fora-direita")return [674,142];
    return [556,22];
  };
  const lines=rows.map(r=>{
    const [tx,ty]=destXY(r);
    return `<line x1="196" y1="${f(zy(r.zona))}" x2="${tx}" y2="${ty}"
      stroke="${KIND_COLOR[r.kind]}" stroke-width="${f(Math.min(10,1.6+Math.sqrt(r.n)*2.2))}"
      stroke-linecap="round" opacity="0.72"><title>${esc(r.zona)} → ${esc(r.dest)} · ${r.kind} · ${r.n} remate(s)</title></line>`;
  }).join("");
  return `<svg class="goalLines" viewBox="0 0 712 340" role="img"
    aria-label="Linhas da zona de campo para o destino na baliza; espessura é quantidade, cor é desfecho">
    ${zones.map(z=>`<text class="goalLineZone" x="188" y="${f(zy(z)+5)}">${esc(z)}</text><circle cx="196" cy="${f(zy(z))}" r="5" class="goalLineDot"/>`).join("")}
    ${lines}
    <rect x="478" y="58" width="156" height="168" class="goalNet"/>
    ${GOAL_CELLS.map((n,i)=>`<rect x="${478+(i%3)*52}" y="${58+Math.floor(i/3)*56}" width="52" height="56" class="goalCellRect"/><text class="goalTrajCell" x="${504+(i%3)*52}" y="${92+Math.floor(i/3)*56}">${n}</text>`).join("")}
    ${frameStripes(468,58,10,168,true)}${frameStripes(634,58,10,168,true)}
    ${frameStripes(478,48,156,10,false)}
    <text class="goalHeatOut" x="556" y="252">baliza 7 8 9 / 4 5 6 / 1 2 3 · moldura = poste/trave · fora à volta</text>
    <text class="goalHeatOut" x="356" y="330">verde golo · vermelho defesa · âmbar poste · cinzento fora · espessura = quantidade</text>
  </svg>${rows.length?"":'<p class="hint">Sem destinos registados nesta fatia para desenhar linhas (não é zero: é sem cobertura).</p>'}`;
}
export function goalConsultHtml(id,events,opts={}){
  const st=goalConsultState(id);
  const shots=(events||[]).filter(isShotEv);
  const filtered=consultFilter(shots,st,opts);
  const stats=destinoStats(filtered);
  const uniq=(fn)=>[...new Set(shots.map(fn).filter(Boolean))]
    .sort((a,b)=>String(a).localeCompare(String(b),"pt"));
  const select=(key,label,values)=>{
    if((opts.hideFilters||[]).includes(key)||values.length<2)return "";
    return `<label class="goalConsultFilter"><span>${label}</span>
      <select data-goal-filter="${key}" aria-label="Filtrar destino por ${label}">
      <option value="">Todas</option>
      ${values.map(v=>`<option value="${esc(v)}"${st[key]===v?" selected":""}>${esc(v)}</option>`).join("")}
      </select></label>`;
  };
  const zoneCounts={};
  shots.forEach(e=>{const z=fieldZoneOf(e);if(z)zoneCounts[z]=(zoneCounts[z]||0)+1;});
  const zoneChips=FIELD_ZONES.filter(z=>zoneCounts[z]||st.zona===z).map(z=>
    `<button type="button" class="hm-btn goalZoneChip${st.zona===z?" sel":""}"
      data-goal-field-zone="${esc(z)}" aria-pressed="${st.zona===z}">${esc(z)}<small>n=${zoneCounts[z]||0}</small></button>`).join("");
  const modoBtn=(m,label)=>`<button type="button" class="hm-btn${st.modo===m?" sel":""}"
    data-goal-modo="${m}" aria-pressed="${st.modo===m}">${label}</button>`;
  return `<section class="goalConsult" data-goal-consult="${esc(id)}"
    aria-label="Consulta do destino na baliza">
    <div class="goalConsultHead"><div><span class="goalConsultEyebrow">Destino na baliza · 7 8 9 / 4 5 6 / 1 2 3</span>
      <h3>${esc(opts.title||"Para onde foi o remate?")}</h3></div>
      <div class="goalConsultModes" role="group" aria-label="Modo da consulta do destino">
        ${modoBtn("heatmap","Heatmap")}${modoBtn("linhas","Linhas")}${modoBtn("ambos","Ambos")}
      </div></div>
    <p class="hint">Cobertura do destino: <b>${stats.comDestino}/${stats.remates} remates</b>
      ${stats.coberturaPct==null?"":"("+stats.coberturaPct+"%)"}
      ${stats.semDestino?"· "+stats.semDestino+" sem destino (dados antigos ou saltado, não inventado)":""}
      ${stats.foraPosteSemDetalhe?"· Fora/Poste sem detalhe: "+stats.foraPosteSemDetalhe+" (não repartido entre poste e fora)":""}.
      Células: golos/defesas e eficácia com denominador n. Postes na moldura, foras à volta.
      GR só conta Golo/Defesa; poste/fora não entra no denominador da GR.</p>
    <div class="goalConsultFilters">
      ${select("equipa","Equipa",uniq(e=>teamLabelOf(e,opts)))}
      ${select("atleta","Atleta",uniq(athleteLabelOf))}
      ${select("gr","GR adversária",uniq(grLabelOf))}
      ${select("tipo","Tipo",uniq(e=>e.tipo||"sem tipo"))}
      ${select("situacao","Situação",uniq(e=>e.situacao||"sem situação"))}
      ${select("bloco","Bloco",uniq(blocoOf))}
      ${select("resultado","Resultado",uniq(e=>e.resultado))}
    </div>
    <div class="goalZoneChips" role="group" aria-label="Filtrar por zona de campo">
      <button type="button" class="hm-btn goalZoneChip${!st.zona?" sel":""}"
        data-goal-field-zone="" aria-pressed="${!st.zona}">Todas as zonas</button>
      ${zoneChips}</div>
    ${st.zona?`<p class="hint">Zona de campo filtrada: <b>${esc(st.zona)}</b> — heatmap e linhas só desta zona.</p>`:""}
    <div class="goalConsultGrid">
      ${st.modo!=="linhas"?`<div class="goalConsultPanel">${heatSvg(stats)}</div>`:""}
      ${st.modo!=="heatmap"?`<div class="goalConsultPanel">${linesSvg(filtered)}</div>`:""}
    </div>
    <p class="hint">Postes ${stats.postes.total} (esq ${stats.postes["poste-esquerdo"]} · dir ${stats.postes["poste-direito"]} · trave ${stats.postes.trave}${stats.postes.poste?" · lado por registar "+stats.postes.poste:""})
      · Foras ${stats.foras.total} (esq ${stats.foras["fora-esquerda"]} · dir ${stats.foras["fora-direita"]} · cima ${stats.foras["fora-cima"]}${stats.foras.fora?" · lado por registar "+stats.foras.fora:""}).
      Amostra pequena lê-se com o denominador, nunca como sentença.</p>
  </section>`;
}
export function bindGoalConsult(container,id,events,opts={}){
  if(!container)return;
  const rerender=()=>{
    container.innerHTML=goalConsultHtml(id,events,opts);
    bindGoalConsult(container,id,events,opts);
  };
  container.querySelectorAll("[data-goal-modo]").forEach(b=>b.onclick=()=>{
    goalConsultState(id).modo=b.dataset.goalModo;rerender();});
  container.querySelectorAll("[data-goal-field-zone]").forEach(b=>b.onclick=()=>{
    setGoalConsultZone(id,b.dataset.goalFieldZone);rerender();});
  container.querySelectorAll("[data-goal-filter]").forEach(sel=>sel.onchange=()=>{
    goalConsultState(id)[sel.dataset.goalFilter]=sel.value;rerender();});
}

export function mountGoalConsult(container,id,events,opts={},fieldRoot){
  if(!container)return;
  const render=()=>{container.innerHTML=goalConsultHtml(id,events,opts);
    bindGoalConsult(container,id,events,opts);};
  render();
  (fieldRoot||container.ownerDocument).querySelectorAll("[data-field-zone]")
    .forEach(el=>{
      const pick=()=>{setGoalConsultZone(id,el.dataset.fieldZone);render();
        container.scrollIntoView({behavior:"smooth",block:"start"});};
      el.onclick=pick;
      el.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();pick();}};
    });
}

export const HandballCourt = Object.freeze({
  COURT, courtLinesSvg, halfCourtLinesSvg, courtSvg, halfCourtSvg,
  shotZoneMapSvg, goalSvg, GOAL_ZONE_LABELS, GOAL_CELLS, DESTINOS_BALIZA,
  DESTINO_LABEL, FIELD_ZONES, goalCellOf, destinoOf, destinoKindOf,
  destinoLabel, fieldZoneOf, GOAL_ZONE_MODES, goalZoneModeOf,
  normalizeGoalZonePrefs, destinoStats, destinoTexto, goalDestinoSvg,
  destinoKindColor, outcomeKindOf, trajectoriaSvg, goalConsultState,
  setGoalConsultZone, goalConsultHtml, bindGoalConsult, mountGoalConsult
});
