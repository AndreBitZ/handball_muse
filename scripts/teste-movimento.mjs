// D3motion v8.183.0: orcamentos, congelamento 0/35/70/100, troca,
// estados/saidas e interrupcao. Modelo estatico + fontes; nao prova
// Safari, toque real nem todos os frames renderizados.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MOTION_BUDGETS, MOTION_SENTENCES, latestGuard }
  from "../app/js/00d-componentes-ui.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = rel => fs.readFileSync(path.join(root, rel), "utf8");
let n = 0;
const check = (name, cond) => {
  if (!cond) throw new Error("movimento: " + name);
  n++; console.log("ok -", name);
};
const css = read("app/css/app.css");

// 3) Orcamentos medidos: registo JS = tokens CSS, dentro dos intervalos.
for (const [key, budget] of Object.entries(MOTION_BUDGETS)) {
  check(`orcamento ${key} ${budget.value}ms em ${budget.min}-${budget.max}`,
    budget.value >= budget.min && budget.value <= budget.max &&
    css.includes(`--hm-motion-${key}:${budget.value}ms`));
}
check("toque 90-150 feedback 160-240 separador 350-550",
  MOTION_BUDGETS.press.value === 120 &&
  MOTION_BUDGETS.feedback.value === 200 &&
  MOTION_BUDGETS.panel.value === 420);
const hardcoded = [...css.matchAll(/(?:transition|animation)(?:-duration|-delay)?\s*:[^;}]*?(\d*\.?\d+)(ms|s)\b/g)]
  .map(m => m[2] === "s" ? Number(m[1]) * 1000 : Number(m[1]));
check("duracoes CSS literais so reduced-motion/spinner/shimmer/delay curto",
  hardcoded.every(ms => ms <= 200 || ms === 800 || ms === 1250));
check("Ao vivo e popup individual estaticos",
  css.includes("#panel-live,#panel-live *") &&
  css.includes("#indPopupBackdrop,#indPopupBackdrop *") &&
  css.includes("animation:none!important;transition:none!important"));
check("reduced-motion desliga painel/dialogo/entrada",
  /prefers-reduced-motion:reduce\)\{[\s\S]*?\.hm-dialog-overlay,\.hm-dialog-card/.test(css));

// 5) Uma frase antes de animar, registada no codigo.
check("frases de movimento X-Y-A-B-Z-W registadas",
  MOTION_SENTENCES.length >= 6 &&
  MOTION_SENTENCES.every(s => /Quando|Ao vivo/.test(s) && s.length > 70));

// 4) Congelamento: interpolar keyframes reais a 0/35/70/100%.
const frames = [0, 0.35, 0.7, 1];
for (const name of ["hmPanelIn", "hmFadeIn", "hmCardIn", "hmPremiumIn"]) {
  const m = css.match(new RegExp(
    `@keyframes ${name}\\{from\\{([^}]*)\\}to\\{([^}]*)\\}\\}`));
  check(`keyframe ${name} existe`, !!m);
  const num = (body, re, fallback) => {
    const hit = body.match(re); return hit ? Number(hit[1]) : fallback;
  };
  const fromOpacity = num(m[1], /opacity:([\d.]+)/, 1);
  const toOpacity = num(m[2], /opacity:([\d.]+)/, 1);
  const fromY = num(m[1], /translateY\(([\d.]+)px\)/, 0);
  const samples = frames.map(t => ({
    opacity: fromOpacity + (toOpacity - fromOpacity) * t,
    y: fromY * (1 - t)
  }));
  check(`congelamento ${name} 0/35/70/100 legivel`,
    samples.every(s => s.opacity >= 0.72 && s.y <= 8) &&
    samples[3].opacity === 1 && samples[3].y === 0);
}
check("PDF/print sem movimento e com documento proprio",
  css.includes("@media print{*,*::before,*::after{animation:none!important;transition:none!important}") &&
  /capa|resumo executivo|apêndice|apendice/i.test(read("app/js/49-pdf-premium.mjs")));

// 1+2) Interrupcao do estado visivel e saida sempre.
const guard = latestGuard();
const oldToken = guard.next(), newToken = guard.next();
check("guarda latest invalida callback velho",
  !guard.isCurrent(oldToken) && guard.isCurrent(newToken));
const exits = [
  ["popup adversaria Foco posse", "app/js/06-live-render.mjs",
    ["possePopupCancel", "Escape", "backdrop.onclick", '"Tab"']],
  ["popup atleta Individual", "app/js/06d-live-individual.mjs",
    ["indPopupClose", "Escape", "backdrop.onclick", '"Tab"']],
  ["confirmacao", "app/js/01-utils-xg.mjs",
    ["confirmActive", "Escape", "cancel.onclick", "overlay.onclick"]],
  ["calendario dia", "app/js/08g-navegacao.mjs",
    ["data-calendar-day-close", "Escape", "overlay.remove"]],
  ["conflitos sync", "app/js/46b-sync-conflitos.mjs",
    ["Escape", "cancel.addEventListener", "overlay.addEventListener"]],
  ["perfil/consulta", "app/js/04b-perfil-atleta.mjs",
    ["fecharPerfil", "perfilOpener"]],
  ["video popup", "app/js/47a-video-janela.mjs",
    ["pointercancel", "cancelled", "avNormal"]],
  ["quadro tactico", "app/js/41b-gestao-biblioteca-quadro.mjs",
    ["boardPlayGeneration", "clearTimeout(S.boardPlayTimer)", "700ms"]],
  ["flash ao vivo", "app/js/03-live-core.mjs",
    ["clearTimeout(f._hmTimer)", "_hmToken"]],
  ["feedback", "app/js/01-utils-xg.mjs",
    ["feedbackGeneration", "clearTimeout(feedbackTimer)"]]
];
for (const [name, rel, needles] of exits) {
  const src = read(rel);
  check(`estado/saida ${name}`, needles.every(x => src.includes(x)));
}

// 6) Troca: superficies nao sao cartao generico titulo-metrica-botao.
const surfaces = [
  ["Hoje fim de semana treinador", "app/js/08e-criar-hoje.mjs",
    /Hoje|fim de semana|Painel do treinador/i, "#panel-inicio .dashCard{box-shadow:inset 0 5px var(--hm-amber)"],
  ["Clubes acumuladas plantel", "app/js/08f-consulta-jogos-equipas.mjs",
    /data-team-identity[\s\S]*Acumuladas e plantel/, "#panel-equipas .clubTeamCard{box-shadow:inset 5px 0 var(--hm-primary)"],
  ["Campeonatos fase eliminatoria", "app/js/43-campeonatos.mjs",
    /data-champ-card/, "#panel-campeonatos .clubTeamCard{box-shadow:inset 5px 0 var(--hm-violet)"],
  ["Relatorios ficha scouting", "app/js/05-relatorios-fap.mjs",
    /Ficha de jogo[\s\S]*Ficha de adversário e scouting/, "#panel-relatorios .relHubCard{box-shadow:inset 0 5px var(--hm-primary)"],
  ["Cartoes confronto heatmap", "app/js/48-cartoes-analise.mjs",
    /kickCard/, ".kickCard{box-shadow:inset 0 5px var(--hm-amber)"]
];
for (const [name, rel, re, rail] of surfaces)
  check(`troca ${name}`, re.test(read(rel)) && css.includes(rail));

console.log(`movimento OK · ${n} checks · congelamento 0/35/70/100 modelado, Safari/toque por provar`);
