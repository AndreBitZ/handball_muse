// handball_muse entrada ES (fase 2 completa): todos os modulos sao ES modules
// com interfaces explicitas via contexto.mjs. Relatorios/FAP e treino sao
// lazy: so carregam quando abertos (aba, perfil, pagina de jogo, relatorio).
import { ctx, ensureLazy } from "./contexto.mjs";
import { HandballContracts } from "./00-contratos-dados.mjs";
import { APP_VERSION } from "./01-utils-xg.mjs";
import { HandballCourt } from "./01b-campo-oficial.mjs";
import { HandballPossessions } from "./12-etapa4-posses.mjs";
import { HandballFragments } from "./13-fragmentos-drive.mjs";
import "./02-store-migracao.mjs";
import "./03-live-core.mjs";
import "./04-jogos-equipas-perfis.mjs";
import "./06-live-render.mjs";
import "./06b-live-leitura.mjs";
import "./07-export-drive-config.mjs";
import "./08-tabs-consulta.mjs";
import "./08b-consulta-abas.mjs";
import "./09-drive.mjs";
import "./09b-drive-merge-sync.mjs";
import "./11b-etapa3-voz.mjs";
import "./10-main-boot.mjs";

export const EAGER_MODULES = Object.freeze([
  "contexto.mjs","00-contratos-dados.mjs","01-utils-xg.mjs","01b-campo-oficial.mjs","12-etapa4-posses.mjs",
  "02-store-migracao.mjs","03-live-core.mjs","04-jogos-equipas-perfis.mjs",
  "06-live-render.mjs","06b-live-leitura.mjs","07-export-drive-config.mjs",
  "08-tabs-consulta.mjs","08b-consulta-abas.mjs","09-drive.mjs",
  "09b-drive-merge-sync.mjs","11b-etapa3-voz.mjs","10-main-boot.mjs",
  "13-fragmentos-drive.mjs"
]);
export const LAZY_MODULE_FILES = Object.freeze({
  relatorios: "05-relatorios-fap.mjs",
  leitura: "14c-fase4-ui.mjs+15b-fase5-ui.mjs",
  treino: "11-etapa3-treino.mjs"
});
ctx.modules["00-contratos-dados.mjs"]=Object.freeze(["HandballContracts"]);
ctx.modules["01b-campo-oficial.mjs"]=Object.freeze(["HandballCourt"]);
ctx.modules["01-utils-xg.mjs"]=Object.freeze(["APP_VERSION","semAcentos","slugId","escHtml","xgOf"]);
ctx.modules["12-etapa4-posses.mjs"]=Object.freeze(["HandballPossessions"]);
ctx.modules["13-fragmentos-drive.mjs"]=Object.freeze(["HandballFragments"]);
ctx.HandballContracts = HandballContracts;
ctx.HandballPossessions = HandballPossessions;
ctx.HandballFragments = HandballFragments;
ctx.possessionStats = HandballPossessions.stats;
ctx.possessionText = HandballPossessions.text;
ctx.possessionHtml = HandballPossessions.html;
ctx.HandballCourt = HandballCourt;
ctx.APP_VERSION = APP_VERSION;

// Ponte minima documentada: apenas os nomes usados por onclick inline no
// HTML gerado. Tudo o resto vive em ctx/modulos, sem globais.
const bridge = {
  abrirJogo: (...args) => { const p=ensureLazy(["relatorios","leitura"]); return p?p.then(()=>ctx.abrirJogo(...args)):ctx.abrirJogo(...args); },
  abrirPerfilJogadora: (...args) => { const p=ensureLazy(["relatorios","treino"]); return p?p.then(()=>ctx.abrirPerfilJogadora(...args)):ctx.abrirPerfilJogadora(...args); },
  abrirPerfilEquipa: (...args) => { const p=ensureLazy(["relatorios"]); return p?p.then(()=>ctx.abrirPerfilEquipa(...args)):ctx.abrirPerfilEquipa(...args); },
  fecharPerfil: (...args) => ctx.fecharPerfil(...args),
  filterValues: (...args) => ctx.filterValues(...args),
  HandballModules: ctx.modules
};
Object.assign(globalThis, bridge);
document.body.dataset.boot = "ok";
