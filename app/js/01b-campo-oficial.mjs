// handball_muse 01b-campo-oficial.mjs - desenhos oficiais de andebol.
// Geometria em metros: campo 40x20, area de baliza 6m, tiro livre 9m,
// marcas 7m/4m, baliza 3x2m com postes quadrados de 8cm. Sem dados.
import { uiChip, uiMapShell } from "./00d-componentes-ui.mjs?v=v8.118.0";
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
export function shotZoneMapSvg(cells = {}) {
  const rects = Object.entries(ZONE_POS).map(([label,[x,y]]) => {
    const c = cells[label] || {};
    const words = label.split(" ");
    const l1 = words.slice(0,-1).join(" "), l2 = words[words.length-1];
    return `<g><title>${esc(c.title || label)}</title>
      <rect class="shotZoneCell" x="${x}" y="${y}" width="3.8" height="3.8" rx="0.35"
        fill="${esc(c.bg || "var(--border)")}" fill-opacity="0.88"/>
      <text class="shotZoneValue" x="${x+1.9}" y="${y+1.65}">${esc(c.value ?? "0/0")}</text>
      <text class="shotZoneLabel" x="${x+1.9}" y="${y+2.55}">${esc(l1)}</text>
      <text class="shotZoneLabel" x="${x+1.9}" y="${y+3.25}">${esc(l2)}</text></g>`;
  }).join("");
  const special = ["CA","7m","BA"].filter(z => cells[z]).map(z =>
    uiChip({ label:z, value:cells[z].value ?? "0/0", title:cells[z].title || z,
      style:`background:${cells[z].bg || "var(--border)"}` })).join(" ");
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
export const HandballCourt = Object.freeze({
  COURT, courtLinesSvg, halfCourtLinesSvg, courtSvg, halfCourtSvg,
  shotZoneMapSvg, goalSvg, GOAL_ZONE_LABELS
});
