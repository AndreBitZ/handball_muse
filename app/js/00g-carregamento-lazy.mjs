// handball_muse nucleo lazy: relatorios/leitura/treino/pos-jogo so quando
// abertos (bloco C, extraido de contexto.mjs sem mudar comportamento).
import { ctx, registerModule } from "./contexto.mjs?v=v8.178.0";
import { APP_VERSION } from "./00b-versao.mjs?v=v8.178.0";

const LAZY_FILES = {
  relatorios: ["./05-relatorios-fap.mjs"],
  leitura: ["./14c-fase4-ui.mjs"],
  treino: ["./11-etapa3-treino.mjs"],
  campeonatos: ["./43-campeonatos.mjs"],
  baseDados: ["./44-base-dados.mjs", "./45-base-dados-ui.mjs"],
  gestao: ["./41a-gestao-modulos-base.mjs",
    "./41b-gestao-biblioteca-quadro.mjs",
    "./41c-gestao-operacao-relatorios.mjs",
    "./41-gestao-modulos-ui.mjs", "./42-minhas-equipas-ui.mjs",
    "./40-gestao-ui.mjs"],
  // Prioridade 6: pos-jogo (24-30) fora do arranque/Ao vivo no iPad.
  // So carrega ao abrir a aba Video de um jogo terminado; 22 fica no
  // nucleo porque store/sync/apagamentos precisam dos metadados.
  posjogo: ["./24-cortes-automaticos.mjs", "./25-revisao-cortes.mjs",
    "./26-exportacao-cortes.mjs", "./27-consulta-cortes.mjs",
    "./31-video-abas-nvidia.mjs"],
  // Analise de video (v8.178.0): fora do arranque/Ao vivo; a Recolha
  // reutilizada ja esta no nucleo.
  analiseVideo: ["./47-analise-video.mjs"]
};
const POSJOGO_APIS = [
  ["24-cortes-automaticos.mjs", "HandballAutomaticClips"],
  ["25-revisao-cortes.mjs", "HandballClipReview"],
  ["26-exportacao-cortes.mjs", "HandballClipExport"],
  ["27-consulta-cortes.mjs", "HandballClipConsultation"],
  ["31-video-abas-nvidia.mjs", "HandballVideoTabs"]
];
// Retry automatico: 1a tentativa URL canonica versionada (cache SW exacto);
// se falhar online (cache incompleta/mista apos actualizacao), 2a tentativa
// com &retry= unico fura o cache-first do SW e vai a rede (Pages). Offline
// falha nas duas e o chamador mostra erro visivel com retry manual.
async function loadLazyFile(file) {
  try { return await import(file + "?v=" + APP_VERSION); }
  catch (first) {
    await new Promise(r => setTimeout(r, 400));
    return import(file + "?v=" + APP_VERSION + "&retry=" + Date.now());
  }
}
const LAZY_LOADERS = Object.fromEntries(Object.entries(LAZY_FILES).map(([name, files]) =>
  [name, async () => {
    if (name === "posjogo") {
      const mods = [];
      for (const f of files) mods.push(await loadLazyFile(f));
      mods.forEach((mod, i) => {
        const [file, api] = POSJOGO_APIS[i];
        if (!mod || !mod[api]) throw new Error("Modulo pos-jogo sem API: " + file);
        registerModule(file, { [api]: mod[api] }, "video");
      });
      return;
    }
    for (const f of files) await loadLazyFile(f);
  }]));
export const LAZY_MODULES = Object.freeze(Object.keys(LAZY_LOADERS));
// Devolve null se ja carregado (render sincrono preservado), senao Promise.
// Falha (offline/cache incompleta) nunca marca carregado: a promessa em
// curso e limpa para o chamador mostrar erro visivel e tentar outra vez.
ctx.lazyPromises = {};
ctx.lazyErrors = {};
export function ensureLazy(names) {
  const wanted = [...new Set(names || [])];
  const unknown = wanted.filter(n => !LAZY_LOADERS[n]);
  if (unknown.length)
    return Promise.reject(new Error("Modulo lazy desconhecido: " + unknown.join(", ")));
  const missing = wanted.filter(n => !ctx.lazyLoaded[n]);
  if (!missing.length) return null;
  return Promise.all(missing.map(n => {
    if (!ctx.lazyPromises[n]) {
      ctx.lazyPromises[n] = Promise.resolve()
        .then(() => LAZY_LOADERS[n]())
        .then(() => { ctx.lazyLoaded[n] = true; delete ctx.lazyErrors[n]; })
        .catch(err => {
          ctx.lazyLoaded[n] = false;
          const wrapped = new Error("Nao foi possivel carregar " + n +
            " (sem ligacao ou cache incompleta). Nada foi apagado; tenta outra vez. " +
            String((err && err.message) || err || ""));
          ctx.lazyErrors[n] = wrapped;
          throw wrapped;
        })
        .finally(() => { delete ctx.lazyPromises[n]; });
    }
    return ctx.lazyPromises[n];
  }));
}

// Pre-carregamento em idle (online, sem jogo activo): popula cache SW e
// modulos lazy antes do toque, sem bloquear primeiro ecra. Falha silenciosa:
// o toque posterior volta a tentar com retry automatico.
export function prefetchLazy() {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  if (ctx.game && !ctx.game.finished) return;
  // Pos-jogo nunca entra no prefetch: nao pesar arranque/registo no iPad.
  const run = () => {
    const p = ensureLazy(LAZY_MODULES.filter(n => n !== "posjogo" && n !== "gestao" && n !== "campeonatos" && n !== "baseDados" && n !== "analiseVideo"));
    if (p) p.catch(() => {});
  };
  if (typeof requestIdleCallback === "function") requestIdleCallback(run, { timeout: 5000 });
  else setTimeout(run, 1500);
}
