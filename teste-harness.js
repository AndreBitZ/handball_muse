// Harness JSDOM (fase 2 completa): JSDOM nao executa ES modules/imports.
// Inline todos os .mjs na ordem de main.mjs, cada modulo de ecra em IIFE para
// espelhar o ambito de modulo; contexto/nucleo ficam lexicais partilhados.
// Lazy (relatorios/treino) entra pre-carregado e marcado, como apos ensureLazy.
// Exports reais e lazy sao provados em teste-core.mjs (Node).
const fs = require("fs");
const APP_DIR = process.env.HOME + "/workspace/handball_muse/app/";
function inlineModules() {
  const read = f => fs.readFileSync(APP_DIR + "js/" + f, "utf8");
  const strip = s => s
    .replace(/^import[^;]+;\s*$/gm, "")
    .replace(/^export\s*\{[^}]*\};\s*$/gm, "")
    .replace(/^export\s+/gm, "");
  const wrap = f => "(()=>{\n" + strip(read(f)) + "\n})();";
  const parts = [
    strip(read("contexto.mjs")),
    "ctx.lazyLoaded={relatorios:true,treino:true,leitura:true}; window.__ctx=ctx;",
    "const HandballContracts=(()=>{\n"+strip(read("00-contratos-dados.mjs"))+"\nreturn HandballContracts;})();",
    strip(read("01-utils-xg.mjs")),
    "const HandballCourt=(()=>{\n"+strip(read("01b-campo-oficial.mjs"))+"\nreturn HandballCourt;})();",
    "const HandballPossessions=(()=>{\n"+strip(read("12-etapa4-posses.mjs"))+"\nreturn HandballPossessions;})();",
    "const HandballFragments=(()=>{\n"+strip(read("13-fragmentos-drive.mjs"))+"\nreturn HandballFragments;})();",
    "const HandballFase5=(()=>{\n"+strip(read("15-fase5-core.mjs"))+"\nreturn HandballFase5;})();",
    "const HandballFase4=(()=>{\n"+strip(read("14-fase4-core.mjs"))+"\nreturn HandballFase4;})(); const ZONE_LABELS=HandballFase4.ZONE_LABELS;",
    "const HandballDecision=(()=>{\n"+strip(read("16-etapa8-decisao.mjs"))+"\nreturn HandballDecision;})();",
    "const HandballPriority=(()=>{\n"+strip(read("17-pacote-prioritario.mjs"))+"\nreturn HandballPriority;})();",
    "const HandballZerozero=(()=>{\n"+strip(read("18-posicoes-zerozero.mjs"))+"\nreturn HandballZerozero;})(); const HandballIdentity=HandballZerozero;",
    "const HandballLocalStorage=(()=>{\n"+strip(read("02b-armazenamento-local.mjs"))+"\nreturn HandballLocalStorage;})();",
    wrap("02-store-migracao.mjs"), wrap("03-live-core.mjs"),
    wrap("04-jogos-equipas-perfis.mjs"), wrap("05-relatorios-fap.mjs"),
    wrap("06-live-render.mjs"), wrap("06b-live-leitura.mjs"),
    wrap("07-export-drive-config.mjs"), wrap("08-tabs-consulta.mjs"),
    wrap("08b-consulta-abas.mjs"), wrap("09-drive.mjs"),
    wrap("09b-drive-merge-sync.mjs"), wrap("11-etapa3-treino.mjs"),
    wrap("11b-etapa3-voz.mjs"), wrap("17b-pacote-ui.mjs"), wrap("14c-fase4-ui.mjs"), wrap("15b-fase5-ui.mjs"), wrap("10-main-boot.mjs"),
    strip(read("main.mjs"))
  ];
  return parts.map(c => "<script>" + c + "</" + "script>").join("\n");
}
function appHtml() {
  return fs.readFileSync(APP_DIR + "index.html", "utf8")
    .replace(/<link rel="stylesheet"[^>]*>/, "")
    .replace(/<script type="module" src="js\/main\.mjs(?:\?v=[^"]*)?"><\/script>/, inlineModules);
}
module.exports = { inlineModules, appHtml };
