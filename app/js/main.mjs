// handball_muse entrada ES (fase 2 completa): todos os modulos sao ES modules
// com interfaces explicitas via contexto.mjs. Relatorios/FAP e treino sao
// lazy: so carregam quando abertos (aba, perfil, pagina de jogo, relatorio).
import { ctx, ensureLazy, normalizeEscalao } from "./contexto.mjs?v=v8.63.0";
import { HandballContracts } from "./00-contratos-dados.mjs?v=v8.63.0";
import { APP_VERSION } from "./01-utils-xg.mjs?v=v8.63.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.63.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.63.0";
import { HandballFragments } from "./13-fragmentos-drive.mjs?v=v8.63.0";
import { HandballDecision } from "./16-etapa8-decisao.mjs?v=v8.63.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.63.0";
import { HandballZerozero } from "./18-posicoes-zerozero.mjs?v=v8.63.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.63.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.63.0";
import { HandballLocalLock } from "./21-bloqueio-local.mjs?v=v8.63.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.63.0";
import { HandballAutomaticClips } from "./24-cortes-automaticos.mjs?v=v8.63.0";
import { HandballClipReview } from "./25-revisao-cortes.mjs?v=v8.63.0";
import { HandballClipExport } from "./26-exportacao-cortes.mjs?v=v8.63.0";
import { HandballClipConsultation } from "./27-consulta-cortes.mjs?v=v8.63.0";
import { HandballLocalAnalysis } from "./28-analise-local-mp4.mjs?v=v8.63.0";
import { HandballNvidiaPoc } from "./29-poc-nvidia.mjs?v=v8.63.0";
import { HandballTrackingPoc } from "./30-tracking-poc.mjs?v=v8.63.0";
import "./02-store-migracao.mjs?v=v8.63.0";
import "./03-live-core.mjs?v=v8.63.0";
import "./04-jogos-equipas-perfis.mjs?v=v8.63.0";
import "./06-live-render.mjs?v=v8.63.0";
import "./06b-live-leitura.mjs?v=v8.63.0";
import "./07-export-drive-config.mjs?v=v8.63.0";
import "./08-tabs-consulta.mjs?v=v8.63.0";
import "./08b-consulta-abas.mjs?v=v8.63.0";
import "./09-drive.mjs?v=v8.63.0";
import "./09b-drive-merge-sync.mjs?v=v8.63.0";
import "./23-onboarding-google.mjs?v=v8.63.0";
import "./11b-etapa3-voz.mjs?v=v8.63.0";
import "./17b-pacote-ui.mjs?v=v8.63.0";
import "./10-main-boot.mjs?v=v8.63.0";

export const EAGER_MODULES = Object.freeze([
  "contexto.mjs","00-contratos-dados.mjs","01-utils-xg.mjs","01b-campo-oficial.mjs","12-etapa4-posses.mjs",
  "02-store-migracao.mjs","03-live-core.mjs","04-jogos-equipas-perfis.mjs",
  "06-live-render.mjs","06b-live-leitura.mjs","07-export-drive-config.mjs",
  "02b-armazenamento-local.mjs","08-tabs-consulta.mjs","08b-consulta-abas.mjs","09-drive.mjs",
  "09b-drive-merge-sync.mjs","11b-etapa3-voz.mjs","10-main-boot.mjs",
  "13-fragmentos-drive.mjs","14-fase4-core.mjs","16-etapa8-decisao.mjs","17-pacote-prioritario.mjs","17b-pacote-ui.mjs","18-posicoes-zerozero.mjs","19-plus-minus.mjs","20-seguranca-aparelhos.mjs","21-bloqueio-local.mjs","22-posjogo-sync.mjs","23-onboarding-google.mjs","24-cortes-automaticos.mjs","25-revisao-cortes.mjs","26-exportacao-cortes.mjs","27-consulta-cortes.mjs","28-analise-local-mp4.mjs","29-poc-nvidia.mjs","30-tracking-poc.mjs"
]);
export const LAZY_MODULE_FILES = Object.freeze({
  relatorios: "05-relatorios-fap.mjs",
  leitura: "14c-fase4-ui.mjs+15b-fase5-ui.mjs",
  treino: "11-etapa3-treino.mjs",
  worker: "14b-fase4-worker.mjs",
  fase5: "15-fase5-core.mjs"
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
ctx.HandballDecision = HandballDecision;
ctx.HandballPriority = HandballPriority;
ctx.HandballZerozero = HandballZerozero;
ctx.HandballIdentity = HandballZerozero;
ctx.HandballPlusMinus = HandballPlusMinus;
ctx.HandballDeviceSafety = HandballDeviceSafety;
ctx.HandballLocalLock = HandballLocalLock;
ctx.HandballPostgameSync = HandballPostgameSync;
ctx.HandballAutomaticClips = HandballAutomaticClips;
ctx.HandballClipReview = HandballClipReview;
ctx.HandballClipExport = HandballClipExport;
ctx.HandballClipConsultation = HandballClipConsultation;
ctx.HandballLocalAnalysis = HandballLocalAnalysis;
ctx.HandballNvidiaPoc = HandballNvidiaPoc;
ctx.HandballTrackingPoc = HandballTrackingPoc;
ctx.modules["24-cortes-automaticos.mjs"]=Object.freeze(["HandballAutomaticClips"]);
ctx.modules["25-revisao-cortes.mjs"]=Object.freeze(["HandballClipReview"]);
ctx.modules["26-exportacao-cortes.mjs"]=Object.freeze(["HandballClipExport"]);
ctx.modules["27-consulta-cortes.mjs"]=Object.freeze(["HandballClipConsultation"]);
ctx.modules["28-analise-local-mp4.mjs"]=Object.freeze(["HandballLocalAnalysis"]);
ctx.modules["29-poc-nvidia.mjs"]=Object.freeze(["HandballNvidiaPoc"]);
ctx.modules["30-tracking-poc.mjs"]=Object.freeze(["HandballTrackingPoc"]);
ctx.modules["22-posjogo-sync.mjs"]=Object.freeze(["HandballPostgameSync"]);
ctx.modules["23-onboarding-google.mjs"]=Object.freeze(["HandballGoogleOnboarding","renderGoogleOnboarding","initGoogleOnboarding"]);
ctx.modules["20-seguranca-aparelhos.mjs"]=Object.freeze(["HandballDeviceSafety"]);
ctx.modules["21-bloqueio-local.mjs"]=Object.freeze(["HandballLocalLock","initLocalLock","lockNow","renderLocalLockSettings","localLockState","continueAfterGoogleOnboarding"]);
ctx.plusMinusStats = HandballPlusMinus.plusMinusStats;
ctx.plusMinusText = HandballPlusMinus.plusMinusText;
ctx.modules["17-pacote-prioritario.mjs"]=Object.freeze(["HandballPriority"]);
ctx.modules["18-posicoes-zerozero.mjs"]=Object.freeze(["HandballZerozero"]);
ctx.modules["19-plus-minus.mjs"]=Object.freeze(["HandballPlusMinus"]);
ctx.APP_VERSION = APP_VERSION;

// Etapa 6: sem handlers inline nem ponte global. HTML gerado usa
// data-action/data-* escapados; um unico listener delegado despacha.
const lazyCall=(mods,fn,...args)=>{
  const run=()=>{
    if(typeof ctx[fn]!=="function")throw new Error("Funcao nao carregada: "+fn);
    return ctx[fn](...args);
  };
  const fail=e=>{
    const msg="Não foi possível abrir esta parte da app (sem ligação ou cache incompleta). Nada foi apagado.";
    const status=document.getElementById("bootStatus");
    if(status){
      status.hidden=false; status.innerHTML="";
      const span=document.createElement("span"); span.textContent="⚠ "+msg+" ";
      const btn=document.createElement("button"); btn.type="button";
      btn.textContent="Tentar outra vez";
      btn.onclick=()=>{status.hidden=true; lazyCall(mods,fn,...args);};
      status.append(span,btn);
    }else if(typeof ctx.mostrarMensagem==="function")ctx.mostrarMensagem(msg);
  };
  try{
    const p=ensureLazy(mods);
    if(p)return p.then(run).catch(fail);
    return run();
  }catch(e){ fail(e); return undefined; }
};
document.addEventListener("click",ev=>{
  const el=ev.target.closest&&ev.target.closest("[data-action]"); if(!el)return;
  const d=el.dataset;
  if(d.action==="abrir-jogo")lazyCall(["relatorios","leitura"],"abrirJogo",d.id,d.back||undefined);
  else if(d.action==="perfil-jogadora")lazyCall(["relatorios","treino"],"abrirPerfilJogadora",d.cipa,
    d.team?{team:d.team,season:d.season||"",escalao:normalizeEscalao(d.escalao)}:null,
    d.escalao?normalizeEscalao(d.escalao):undefined);
  else if(d.action==="perfil-equipa")lazyCall(["relatorios"],"abrirPerfilEquipa",d.team,d.season||"",normalizeEscalao(d.escalao),d.competition||"");
  else if(d.action==="voltar-equipas"){ctx.fecharPerfil(); if(typeof ctx.setTab==="function")ctx.setTab("equipas");}
  else if(d.action==="fechar-perfil")ctx.fecharPerfil();
  else if(d.action==="print")window.print();
});
document.addEventListener("keydown",ev=>{
  if(ev.key!=="Enter"&&ev.key!==" ")return;
  const el=ev.target.closest&&ev.target.closest('[data-action][role="button"]'); if(!el)return;
  ev.preventDefault(); el.dispatchEvent(new MouseEvent("click",{bubbles:true}));
});
document.addEventListener("error",ev=>{
  const el=ev.target;
  if(el&&el.tagName==="IMG"&&el.hasAttribute("data-img-fallback"))el.remove();
},true);
document.body.dataset.boot = "ok";
