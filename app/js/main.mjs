// handball_muse entrada ES (fase 2): nucleo isolado primeiro, depois os
// modulos classicos restantes na ordem exacta anterior. Relatorios/FAP e
// treino/voz ainda nao sao lazy: funcoes deles sao chamadas no arranque,
// nos perfis e no registo ao vivo (voz); carregar tarde arriscava partir
// render/boot. Ficam para conversao modulo a modulo com testes proprios.
import { HandballContracts } from "./00-contratos-dados.mjs";
import { APP_VERSION } from "./01-utils-xg.mjs";
import { HandballPossessions } from "./12-etapa4-posses.mjs";

export const CLASSIC_SCRIPTS = Object.freeze([
  "02-store-migracao.js",
  "03-live-core.js",
  "04-jogos-equipas-perfis.js",
  "05-relatorios-fap.js",
  "06-live-render.js",
  "06b-live-leitura.js",
  "07-export-drive-config.js",
  "08-tabs-consulta.js",
  "08b-consulta-abas.js",
  "09-drive.js",
  "09b-drive-merge-sync.js",
  "11-etapa3-treino-voz.js",
  "10-main-boot.js"
]);
export const CORE_MODULES = Object.freeze({
  "00-contratos-dados.mjs": ["HandballContracts"],
  "01-utils-xg.mjs": ["APP_VERSION","EMPTY_ROSTERS","RESULTS","SHOT_RESULTS","SITUACOES","XG","ZONES","SPECIAL","SISTEMAS","semAcentos","seasonOf","COMPETITIONS","slugId","escHtml","xgOf"],
  "12-etapa4-posses.mjs": ["HandballPossessions","possessionStats","possessionText","possessionHtml"]
});
globalThis.HandballCore = Object.freeze({APP_VERSION, HandballContracts, HandballPossessions, CORE_MODULES, CLASSIC_SCRIPTS});

async function loadClassic(file){
  await new Promise((resolve,reject)=>{
    const el=document.createElement("script");
    el.src=new URL(file, import.meta.url).href;
    el.async=false;
    el.onload=resolve;
    el.onerror=()=>reject(new Error("Falha ao carregar "+file));
    document.body.appendChild(el);
  });
}
try{
  for(const file of CLASSIC_SCRIPTS) await loadClassic(file);
  document.body.dataset.boot="ok";
}catch(err){
  document.body.dataset.boot="erro";
  console.error(err);
  const el=document.getElementById("flash");
  if(el) el.textContent="Erro ao arrancar a app. Actualiza a app; os dados guardados nao foram apagados.";
  throw err;
}
