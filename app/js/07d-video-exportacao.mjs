// handball_muse dominio video: 07d-video-exportacao.mjs (etapa 4, extraido de 07-export-drive-config.mjs sem mudar comportamento).
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.148.0";
import { escHtml, resultLabel, isYouthEscalao, sanitizeVideoUrl, semAcentos, xgOf , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.148.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.148.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.148.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.148.0";
// Prioridade 6: APIs pos-jogo lazy YouTube (24-27/31), resolvidas em ctx so depois
// de abrir a aba Video. Proxy falha visivelmente se usado antes disso.
/** @type {(name: string) => any} */ const lazyPostgameApi = name => new Proxy({}, {
  get(_target, prop) {
    const api = ctx[name];
    if (!api) throw new Error("Modulo pos-jogo nao carregado: " + name);
    const value = api[prop];
    return typeof value === "function" ? value.bind(api) : value;
  }
});
const HandballAutomaticClips = lazyPostgameApi("HandballAutomaticClips");
const HandballClipReview = lazyPostgameApi("HandballClipReview");
const HandballClipExport = lazyPostgameApi("HandballClipExport");
const HandballClipConsultation = lazyPostgameApi("HandballClipConsultation");
const HandballVideoTabs = lazyPostgameApi("HandballVideoTabs");
const $ = (...args) => callModule("$", ...args);
const cloudGamePath = (...args) => callModule("cloudGamePath", ...args);
const fmtClock = (...args) => callModule("fmtClock", ...args);
const normalizeGameKeys = (...args) => callModule("normalizeGameKeys", ...args);
const save = (...args) => callModule("save", ...args);
const renderCloud = (...args) => callModule("renderCloud", ...args);
const setTab = (...args) => callModule("setTab", ...args);
// handball_muse modulo 07-export-drive-config.js - Exportacao CSV/JSON e configuracao Drive guardada no aparelho.
import { download } from "./07a-exportacao.mjs?v=v8.148.0";
import { postgameMeta } from "./07c-video-base-cortes.mjs?v=v8.148.0";
// __HM_BODY__
// Exportar activo: apenas timestamps JSON/CSV e listas YouTube. A
// exportacao de ficheiros MP4 foi arquivada a 28 Dez 2026; metadados
// antigos de exportacao continuam preservados/sincronizados.
export function currentExportPlan(g){
  const scopeEl=$("clipExportScope"),catEl=$("clipExportCategory");
  return HandballClipExport.buildExportPlan(g,postgameMeta(g),{
    scope:scopeEl?scopeEl.value:"confirmados",
    category:catEl?catEl.value:""});
}
export function exportPlanSummaryText(plan){
  return plan.items.length+" corte(s) · "+fmtClock(plan.totalDurationSeconds)+
    " de vídeo YouTube"+(plan.warnings.length?" · "+plan.warnings.join(" "):"");
}
export function updateExportPlanSummary(g){
  const el=$("clipExportPlan"); if(el)el.textContent=exportPlanSummaryText(currentExportPlan(g));
}
export function exportSectionHtml(g,meta,canEdit,clipSummary){
  const plan=HandballClipExport.buildExportPlan(g,meta,{scope:"confirmados"});
  return `<div class="hm-card videoCard" id="videoStepExportar"><h4 tabindex="-1">Exportar timestamps e listas</h4>
  <p class="hint">Descarrega os timestamps dos cortes para JSON ou CSV. Os cortes abrem no YouTube; nenhum ficheiro de vídeo é criado ou enviado para a Drive.</p>
  <div class="row">
    <select id="clipExportScope" style="flex:1">${HandballClipExport.EXPORT_SCOPES.map(s=>
      `<option value="${s.key}">${escHtml(s.label)}</option>`).join("")}</select>
    <select id="clipExportCategory" style="flex:1"><option value="">Todas as listas</option>${HandballPostgameSync.AUTOMATIC_CLIP_CATEGORIES.map(cat=>
      `<option value="${cat.key}">${escHtml(cat.label)} (${clipSummary.byCategory[cat.key]||0})</option>`).join("")}</select>
  </div>
  <p class="hint" id="clipExportPlan">${escHtml(exportPlanSummaryText(plan))}</p>
  <p class="row"><button class="hm-btn hm-btn-primary" id="clipTimestampsJsonBtn" style="flex:1;padding:14px">Descarregar timestamps JSON</button>
  <button class="hm-btn hm-btn-primary" id="clipTimestampsCsvBtn" style="flex:1;padding:14px">Descarregar timestamps CSV</button></p>
  </div>`;
}
export function timestampsManifestForGame(g,plan){
  return HandballClipExport.timestampsManifest(g,postgameMeta(g),plan||currentExportPlan(g));
}
export function downloadTimestamps(g,ext){
  const plan=currentExportPlan(g);
  if(!plan.items.length){
    mostrarMensagem("Sem cortes neste âmbito para gerar timestamps. Gera e confirma cortes primeiro.");return;}
  const manifest=timestampsManifestForGame(g,plan);
  if(ext==="csv")download(plan.timestampsCsvName,HandballClipExport.timestampsCsv(manifest),"text/csv");
  else download(plan.timestampsJsonName,JSON.stringify(manifest,null,2),"application/json");
}
export function bindExportSection(g,rerender){
  ["clipExportScope","clipExportCategory"].forEach(id=>{
    const el=$(id); if(el)el.onchange=()=>updateExportPlanSummary(g);
  });
  updateExportPlanSummary(g);
  const jsonBtn=$("clipTimestampsJsonBtn");
  if(jsonBtn)jsonBtn.onclick=()=>downloadTimestamps(g,"json");
  const csvBtn=$("clipTimestampsCsvBtn");
  if(csvBtn)csvBtn.onclick=()=>downloadTimestamps(g,"csv");
}

export const api = registerModule("07d-video-exportacao.mjs", { currentExportPlan, timestampsManifestForGame, downloadTimestamps }, "video");
