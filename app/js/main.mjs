import { ctx, registerModule } from "./contexto.mjs?v=v8.181.0";
import { normalizeEscalao } from "./00f-ecra-escalao.mjs?v=v8.181.0";
import { ensureLazy } from "./00g-carregamento-lazy.mjs?v=v8.181.0";
import { HandballContracts } from "./00-contratos-dados.mjs?v=v8.181.0";
import { HandballCentralState } from "./00c-estado-central.mjs?v=v8.181.0";
import { HandballUI } from "./00d-componentes-ui.mjs?v=v8.181.0";
import { HandballAdapters } from "./00e-adaptadores.mjs?v=v8.181.0";
import { APP_VERSION } from "./00b-versao.mjs?v=v8.181.0";
import { HandballStats } from "./01a-nucleo-estatistico.mjs?v=v8.181.0";
import { HandballCourt } from "./01b-campo-oficial.mjs?v=v8.181.0";
import { HandballPossessions } from "./12-etapa4-posses.mjs?v=v8.181.0";
import { HandballFragments } from "./13-fragmentos-drive.mjs?v=v8.181.0";
import { HandballDecision } from "./16-etapa8-decisao.mjs?v=v8.181.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.181.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.181.0";
import { HandballPlusMinus } from "./19-plus-minus.mjs?v=v8.181.0";
import { HandballDeviceSafety } from "./20-seguranca-aparelhos.mjs?v=v8.181.0";
import { HandballAccessGate } from "./21-bloqueio-local.mjs?v=v8.181.0";
import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.181.0";
import { HandballPlaybook } from "./32-playbook.mjs?v=v8.181.0";
import { HandballPlaybookEfficacy } from "./33-playbook-eficacia.mjs?v=v8.181.0";
import { HandballPlaybookTendencies } from "./34-playbook-tendencias.mjs?v=v8.181.0";
import { HandballCoachOs } from "./35-coach-os.mjs?v=v8.181.0";
import { HandballRecovery } from "./36-recuperacao.mjs?v=v8.181.0";
import { HandballCoachCoverage } from "./37-coach-os-cobertura.mjs?v=v8.181.0";
import { HandballOrganization } from "./38-organizacao-equipas.mjs?v=v8.181.0";
import { HandballGestao } from "./39-gestao.mjs?v=v8.181.0";
import { HandballSmartSync } from "./46-sync-inteligente.mjs?v=v8.181.0";
import { HandballSmartSyncConflicts } from "./46b-sync-conflitos.mjs?v=v8.181.0";
import { HandballPdfPremium } from "./49-pdf-premium.mjs?v=v8.181.0";
import "./02-store-migracao.mjs?v=v8.181.0";
import "./03-live-core.mjs?v=v8.181.0";
import "./04-jogos-equipas-perfis.mjs?v=v8.181.0";
import "./06-live-render.mjs?v=v8.181.0";
import "./06b-live-leitura.mjs?v=v8.181.0";
import "./07-export-drive-config.mjs?v=v8.181.0";
import "./08-tabs-consulta.mjs?v=v8.181.0";
import "./08b-consulta-abas.mjs?v=v8.181.0";
import "./09-drive.mjs?v=v8.181.0";
import "./09b-drive-merge-sync.mjs?v=v8.181.0";
import "./23-onboarding-google.mjs?v=v8.181.0";
import "./11b-etapa3-voz.mjs?v=v8.181.0";
import "./17b-pacote-ui.mjs?v=v8.181.0";
import "./10-main-boot.mjs?v=v8.181.0";

export const EAGER_MODULES = Object.freeze([
  "contexto.mjs","00-contratos-dados.mjs","00b-versao.mjs","00c-estado-central.mjs","00d-componentes-ui.mjs","00e-adaptadores.mjs","00f-ecra-escalao.mjs","00g-carregamento-lazy.mjs","00h-contratos-gestao.mjs","01a-nucleo-estatistico.mjs","01-utils-xg.mjs","01b-campo-oficial.mjs","12-etapa4-posses.mjs",
  "02-store-migracao.mjs","03-live-core.mjs","04-jogos-equipas-perfis.mjs",
  "06-live-render.mjs","06b-live-leitura.mjs","07-export-drive-config.mjs",
  "02b-armazenamento-local.mjs","08-tabs-consulta.mjs","08b-consulta-abas.mjs","09-drive.mjs",
  "09b-drive-merge-sync.mjs","11b-etapa3-voz.mjs","10-main-boot.mjs",
  "13-fragmentos-drive.mjs","04a-jogos.mjs","04b-perfil-atleta.mjs","04c-perfil-equipa.mjs","04d-jogo-terminado.mjs","04e-perfil-gestao.mjs","06c-live-resumo.mjs","06d-live-individual.mjs","06e-live-eventos.mjs","06f-live-mapas-plusminus.mjs","06g-live-render.mjs","07a-exportacao.mjs","07b-drive-config.mjs","07c-video-base-cortes.mjs","07d-video-exportacao.mjs","07h-video-consulta.mjs","07i-video-revisao-bind.mjs","08a-equipas-catalogo.mjs","08c-definicoes.mjs","08e-criar-hoje.mjs","08f-consulta-jogos-equipas.mjs","08g-navegacao.mjs","08h-faq.mjs","09d-drive-inspeccao.mjs","09e-drive-merge.mjs","09f-drive-derivados.mjs","09g-drive-fragmentos.mjs","09h-drive-sync.mjs","09i-drive-definicoes.mjs","09j-drive-ui-restauro.mjs","09k-drive-ligacao-ficheiros.mjs","14-fase4-core.mjs","16-etapa8-decisao.mjs","17-pacote-prioritario.mjs","17b-pacote-ui.mjs","18-identidade-posicoes.mjs","19-plus-minus.mjs","20-seguranca-aparelhos.mjs","21-bloqueio-local.mjs","22a-posjogo-base.mjs","22b-posjogo-analise.mjs","22c-posjogo-metadados.mjs","22d-posjogo-ambito.mjs","22-posjogo-sync.mjs","23-onboarding-google.mjs","32-playbook.mjs","33-playbook-eficacia.mjs","34-playbook-tendencias.mjs","35-coach-os.mjs","36-recuperacao.mjs","37-coach-os-cobertura.mjs","38a-etapas-competicao.mjs","38b-organizacao-manual.mjs","38-organizacao-equipas.mjs","39-gestao.mjs","46-sync-inteligente.mjs","46b-sync-conflitos.mjs","49-pdf-premium.mjs"
]);
export const LAZY_MODULE_FILES = Object.freeze({
  relatorios: "05-relatorios-fap.mjs",
  leitura: "14c-fase4-ui.mjs",
  treino: "11-etapa3-treino.mjs",
  gestao: "40-gestao-ui.mjs",
  campeonatos: "43-campeonatos.mjs",
  baseDados: "44-base-dados.mjs+45-base-dados-ui.mjs",
  worker: "14b-fase4-worker.mjs",
  posjogo: "24-cortes-automaticos.mjs+25-revisao-cortes.mjs+26-exportacao-cortes.mjs+27-consulta-cortes.mjs+31-video-abas-nvidia.mjs",
  analiseVideo: "47-analise-video.mjs"
});
registerModule("00-contratos-dados.mjs", { HandballContracts }, "nucleo");
ctx.modules["00c-estado-central.mjs"]=Object.freeze(["HandballCentralState"]);
registerModule("main:HandballCentralState", { HandballCentralState: HandballCentralState }, "nucleo");
ctx.modules["01b-campo-oficial.mjs"]=Object.freeze(["HandballCourt"]);
ctx.modules["00b-versao.mjs"]=Object.freeze(["APP_VERSION"]);
ctx.modules["00d-componentes-ui.mjs"]=Object.freeze(["HandballUI"]);
registerModule("main:HandballUI", { HandballUI }, "nucleo");
ctx.modules["00e-adaptadores.mjs"]=Object.freeze(["HandballAdapters"]);
registerModule("00e-adaptadores.mjs", { HandballAdapters }, "adaptadores");
ctx.modules["01a-nucleo-estatistico.mjs"]=Object.freeze(["HandballStats","xgOf","ratingBreakdown","pointsOf"]);
ctx.modules["01-utils-xg.mjs"]=Object.freeze(["APP_VERSION","semAcentos","slugId","escHtml","xgOf"]);
ctx.modules["12-etapa4-posses.mjs"]=Object.freeze(["HandballPossessions"]);
ctx.modules["13-fragmentos-drive.mjs"]=Object.freeze(["HandballFragments"]);
registerModule("main:HandballPossessions", { HandballPossessions: HandballPossessions }, "nucleo");
registerModule("main:HandballFragments", { HandballFragments: HandballFragments }, "nucleo");
registerModule("main:possessionStats", { possessionStats: HandballPossessions.stats }, "nucleo");
registerModule("main:possessionText", { possessionText: HandballPossessions.text }, "nucleo");
registerModule("main:possessionHtml", { possessionHtml: HandballPossessions.html }, "nucleo");
registerModule("main:HandballCourt", { HandballCourt: HandballCourt }, "nucleo");
registerModule("main:HandballDecision", { HandballDecision: HandballDecision }, "nucleo");
registerModule("main:HandballPriority", { HandballPriority: HandballPriority }, "nucleo");
registerModule("main:HandballIdentity", { HandballIdentity: HandballIdentity }, "nucleo");
registerModule("main:HandballPlusMinus", { HandballPlusMinus: HandballPlusMinus }, "nucleo");
registerModule("main:HandballDeviceSafety", { HandballDeviceSafety: HandballDeviceSafety }, "nucleo");
registerModule("main:HandballAccessGate", { HandballAccessGate: HandballAccessGate }, "nucleo");
registerModule("main:HandballPostgameSync", { HandballPostgameSync: HandballPostgameSync }, "nucleo");
registerModule("32-playbook.mjs", { HandballPlaybook }, "nucleo");
registerModule("33-playbook-eficacia.mjs", { HandballPlaybookEfficacy }, "nucleo");
registerModule("34-playbook-tendencias.mjs", { HandballPlaybookTendencies }, "nucleo");
registerModule("35-coach-os.mjs", { HandballCoachOs }, "nucleo");
registerModule("36-recuperacao.mjs", { HandballRecovery }, "nucleo");
registerModule("37-coach-os-cobertura.mjs", { HandballCoachCoverage }, "nucleo");
registerModule("38-organizacao-equipas.mjs", { HandballOrganization }, "nucleo");
registerModule("39-gestao.mjs", { HandballGestao }, "nucleo");
registerModule("46-sync-inteligente.mjs", { HandballSmartSync }, "nucleo");
registerModule("46b-sync-conflitos.mjs", { HandballSmartSyncConflicts }, "nucleo");
registerModule("49-pdf-premium.mjs", { HandballPdfPremium }, "nucleo");
ctx.modules["22-posjogo-sync.mjs"]=Object.freeze(["HandballPostgameSync"]);
ctx.modules["23-onboarding-google.mjs"]=Object.freeze(["HandballCloudOnboarding","renderCloudAccountOnboarding","initCloudAccountOnboarding"]);
ctx.modules["20-seguranca-aparelhos.mjs"]=Object.freeze(["HandballDeviceSafety"]);
ctx.modules["21-bloqueio-local.mjs"]=Object.freeze(["HandballAccessGate","initAccessGate","accessGateState","continueAfterCloudAccountOnboarding"]);
registerModule("main:plusMinusStats", { plusMinusStats: HandballPlusMinus.plusMinusStats }, "nucleo");
registerModule("main:plusMinusText", { plusMinusText: HandballPlusMinus.plusMinusText }, "nucleo");
ctx.modules["17-pacote-prioritario.mjs"]=Object.freeze(["HandballPriority"]);
ctx.modules["18-identidade-posicoes.mjs"]=Object.freeze(["HandballIdentity"]);
ctx.modules["19-plus-minus.mjs"]=Object.freeze(["HandballPlusMinus"]);
registerModule("main:APP_VERSION", { APP_VERSION: APP_VERSION }, "nucleo");
registerModule("main:HandballStats", { HandballStats: HandballStats }, "nucleo");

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
      const btn=document.createElement("button"); btn.type="button"; btn.className="hm-btn";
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
// Print/PDF A4: alvo e o overlay de relatorio/perfil se aberto, senao
// o painel visivel (Campeonatos/Analise de video/Relatorios).
function preparePrint(){
  const overlay=document.getElementById("perfilOverlay");
  const panel=["panel-campeonatos","panel-analise-video","panel-relatorios"]
    .map(id=>document.getElementById(id)).find(el=>el&&!el.hidden);
  const live=document.getElementById("panel-live");
  const liveConsult=!!(live&&!live.hidden&&live.querySelector('.liveView:not([hidden]):not([data-live-panel="recolha"])'));
  document.body.classList.toggle("printOverlay",!!(overlay&&!overlay.hidden));
  document.body.classList.toggle("printPanel",!!(!(overlay&&!overlay.hidden)&&panel));
  document.body.classList.toggle("printLive",!!(!(overlay&&!overlay.hidden)&&!panel&&liveConsult));
  const target=(overlay&&!overlay.hidden)?overlay:(panel||(liveConsult?live:null));
  const label=panel?({ "panel-campeonatos":"Campeonato","panel-analise-video":"Análise de vídeo","panel-relatorios":"Relatório" })[panel.id]
    :(liveConsult?"Ao vivo · consulta":"Consulta");
  try{HandballPdfPremium.buildPremiumPrint(document,target,label);}
  catch(e){HandballPdfPremium.clearPremiumPrint(document);}
  const foot=document.getElementById("printFooter");
  if(foot)foot.textContent="handball_muse · "+new Date().toLocaleString("pt-PT")+
    " · dados obtidos e dados FAP separados no relatório";
}
window.addEventListener("beforeprint",preparePrint);
window.addEventListener("afterprint",()=>HandballPdfPremium.clearPremiumPrint(document));
document.addEventListener("click",ev=>{
  const el=ev.target.closest&&ev.target.closest("[data-action]"); if(!el)return;
  const d=el.dataset;
  if(d.action==="abrir-jogo")lazyCall(["relatorios","leitura"],"abrirJogo",d.id,d.back||undefined);
  else if(d.action==="abrir-jogo-video")lazyCall(["relatorios","leitura"],"abrirJogo",d.id,undefined,"video");
  else if(d.action==="perfil-jogadora")lazyCall(["relatorios","treino"],"abrirPerfilJogadora",d.cipa,
    d.team?{team:d.team,season:d.season||"",escalao:normalizeEscalao(d.escalao)}:null,
    d.escalao?normalizeEscalao(d.escalao):undefined);
  else if(d.action==="perfil-equipa")lazyCall(["relatorios"],"abrirPerfilEquipa",d.team,d.season||"",normalizeEscalao(d.escalao),d.competition||"");
  else if(d.action==="voltar-equipas"){ctx.fecharPerfil(); if(typeof ctx.setTab==="function")ctx.setTab("equipas");}
  else if(d.action==="fechar-perfil")ctx.fecharPerfil();
  else if(d.action==="base-dados")lazyCall(["baseDados"],"openBaseDados",d.type||"teams",d.id||"");
  else if(d.action==="print"){
    const live=document.getElementById("panel-live");
    if(live&&!live.hidden&&el.closest("#panel-live")&&ctx.game&&ctx.game.clockStart){
      if(typeof ctx.mostrarMensagem==="function")ctx.mostrarMensagem("Pausa o relógio antes de gerar o PDF Ao vivo, para não perderes o registo.");
      return;
    }
    preparePrint();window.print();
  }
});
document.addEventListener("keydown",ev=>{
  const perfilOverlay=document.getElementById("perfilOverlay");
  if(ev.key==="Escape"&&perfilOverlay&&!perfilOverlay.hidden&&typeof ctx.fecharPerfil==="function"
      &&!document.querySelector(".hm-dialog-overlay")){
    ev.preventDefault();ctx.fecharPerfil();return;
  }
  if(ev.key==="Tab"&&perfilOverlay&&!perfilOverlay.hidden&&!document.querySelector(".hm-dialog-overlay")){
    const focusables=[...perfilOverlay.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')]
      .filter(el=>el.offsetParent!==null||el===document.activeElement);
    if(!focusables.length){ev.preventDefault();perfilOverlay.focus({preventScroll:true});return;}
    const first=focusables[0],last=focusables[focusables.length-1];
    if(ev.shiftKey&&(document.activeElement===first||perfilOverlay.querySelector(".perfilCard,.relVisual")===document.activeElement)){
      ev.preventDefault();last.focus();}
    else if(!ev.shiftKey&&document.activeElement===last){ev.preventDefault();first.focus();}
    return;
  }
  if(ev.key!=="Enter"&&ev.key!==" ")return;
  const el=ev.target.closest&&ev.target.closest('[data-action][role="button"]'); if(!el)return;
  ev.preventDefault(); el.dispatchEvent(new MouseEvent("click",{bubbles:true}));
});
document.addEventListener("error",ev=>{
  const el=ev.target;
  if(el&&el.tagName==="IMG"&&el.hasAttribute("data-img-fallback"))el.remove();
},true);
document.body.dataset.boot = "ok";
