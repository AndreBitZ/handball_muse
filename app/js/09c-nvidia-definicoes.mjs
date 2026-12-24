// handball_muse modulo 09c-nvidia-definicoes.mjs
// Controlos Nvidia das Definicoes, separados do merge/sync Drive para
// esse modulo nao crescer. A chave nunca entra nesta pagina: vive so na
// memoria do ajudante local. Fora da ponte, um clique abre a ponte activa
// e o teste arranca la dentro; dentro, o mesmo botao testa directamente.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.101.0";
import { ensureLazy } from "./00g-carregamento-lazy.mjs?v=v8.101.0";
import { mostrarMensagem, confirmarNaApp } from "./01-utils-xg.mjs?v=v8.101.0";
import { NvidiaAdapter } from "./00e-adaptadores.mjs?v=v8.101.0";
const $ = (...args) => callModule("$", ...args);
const deviceRole = (...args) => callModule("deviceRole", ...args);
const renderDrive = (...args) => callModule("renderDrive", ...args);
const saveDriveConfig = (...args) => callModule("saveDriveConfig", ...args);
const setTab = (...args) => callModule("setTab", ...args);

const nvidiaKeyStatus=text=>{const el=$("nvidiaApiKeyStatus");if(el)el.textContent=text;};
const nvidiaCopyCommandBtn=$("nvidiaCopyCommandBtn");
if(nvidiaCopyCommandBtn)nvidiaCopyCommandBtn.onclick=async()=>{
  const commandEl=$("nvidiaHelperCommand");
  const command=commandEl?commandEl.textContent.trim():"";
  try{
    if(!navigator.clipboard||!command)throw new Error("sem clipboard");
    await navigator.clipboard.writeText(command);
    nvidiaKeyStatus("Comando copiado. Abre o Terminal, cola e prime Enter.");
    mostrarMensagem("Comando copiado. Abre o Terminal, cola e prime Enter.");
  }catch(error){
    if(commandEl){
      const range=document.createRange();range.selectNodeContents(commandEl);
      const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
    }
    nvidiaKeyStatus("Nao foi possivel copiar automaticamente; o comando ficou seleccionado para copiares.");
    mostrarMensagem("O comando ficou seleccionado. Copia, cola no Terminal e prime Enter.");
  }
};
const nvidiaSaveBtn=$("nvidiaSaveBtn");
if(nvidiaSaveBtn)nvidiaSaveBtn.onclick=()=>{
  if(deviceRole()!=="postgame"){
    mostrarMensagem("O ajudante local Nvidia só se emparelha no Mac em Pós-jogo, nas Definições.");
    return;
  }
  const input=$("nvidiaApiKey");
  const value=input?input.value.trim().toUpperCase():"";
  if(value.length<6||value.length>24){
    nvidiaKeyStatus("Codigo incompleto. Copia o codigo do ajudante; a chave mete-se escondida no Terminal dele.");
    mostrarMensagem("Codigo incompleto. A chave Nvidia nao entra nesta pagina.");
    if(input)input.focus();
    return;
  }
  ctx.driveConfig.nvidiaLocalPair=value;
  delete ctx.driveConfig.nvidiaApiKey;
  if(input)input.value="";
  saveDriveConfig(); renderDrive();
  nvidiaKeyStatus("Codigo guardado so neste Mac. Carrega Testar via ajudante local.");
  mostrarMensagem("Ajudante local emparelhado neste Mac. A chave continua so na memoria do ajudante.");
};
const nvidiaTestBtn=$("nvidiaTestBtn");
const nvidiaBridgeNow=()=>{
  try{
    return window.parent!==window &&
      new URLSearchParams(location.search).get("hmNvidiaBridge")==="1" &&
      NvidiaAdapter.bridgeOrigins
        .includes(new URL(document.referrer||"").origin);
  }catch(e){return false;}
};
const nvidiaSafariHttpsNow=()=>location.protocol==="https:" &&
  /Safari\//.test(navigator.userAgent) &&
  !/(Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS)\//.test(navigator.userAgent);
const NVIDIA_BRIDGE_TEST_URL=NvidiaAdapter.bridgeTestUrl;
// Um clique fora da ponte: abrir/reutilizar a ponte ja activa. A janela
// abre sincronamente no gesto do clique (Safari nao bloqueia como popup
// tardio) e o #test=1 faz o teste arrancar sozinho la dentro (o
// fragmento tambem abre a ponte de um ajudante antigo sem 404). Nunca ha
// chamada directa HTTPS->127.0.0.1 nem erro mixed content.
function openNvidiaBridgeAndTest(){
  let opened=null;
  try{opened=window.open(NVIDIA_BRIDGE_TEST_URL,"handballMuseNvidiaBridge");}
  catch(e){opened=null;}
  if(opened){
    try{opened.opener=null;}catch(e){}
    try{opened.focus();}catch(e){}
    const text="Ponte local Nvidia aberta. O teste comeca automaticamente la dentro; se for um ajudante antigo e nao comecar, carrega Testar via ajudante local la dentro. Mantem o Terminal aberto.";
    nvidiaKeyStatus(text);
    return true;
  }
  const text="O Safari nao abriu a ponte. Carrega Abrir ponte local Nvidia; se nao abrir, corre o ajudante no Terminal, cola a chave escondida e carrega outra vez.";
  nvidiaKeyStatus(text);
  mostrarMensagem(text);
  const bridgeBtn=$("nvidiaBridgeBtn");
  if(bridgeBtn&&typeof bridgeBtn.focus==="function")bridgeBtn.focus();
  return false;
}
async function runNvidiaTest(auto){
  if(deviceRole()!=="postgame"){
    if(auto){
      setTab("definicoes"); renderDrive();
      nvidiaKeyStatus("Ponte aberta. Para testar, este aparelho tem de estar em Pos-jogo (Mac) nas Definicoes.");
      return;
    }
    mostrarMensagem("O ajudante local Nvidia só se testa no Mac em Pós-jogo, nas Definições.");
    return;
  }
  if(ctx._nvidiaTestRunning)return;
  const bridge=nvidiaBridgeNow();
  ctx.nvidiaBridgeMode=bridge;
  const pair=String(ctx.driveConfig.nvidiaLocalPair||"").trim();
  if(!bridge&&(nvidiaSafariHttpsNow()||pair.length<6)){
    if(auto){
      setTab("definicoes"); renderDrive();
      nvidiaKeyStatus("Carrega Abrir ponte e testar Nvidia: a ponte abre e o teste comeca la dentro.");
      return;
    }
    openNvidiaBridgeAndTest();
    return;
  }
  const input=$("nvidiaApiKey");
  if(!bridge&&input&&input.value.trim()){
    nvidiaKeyStatus("Codigo novo por guardar. Guarda primeiro; o teste usa o codigo guardado.");
    mostrarMensagem("Guarda primeiro o codigo novo.");input.focus();return;
  }
  ctx._nvidiaTestRunning=true;
  if(nvidiaTestBtn){nvidiaTestBtn.disabled=true;
    nvidiaTestBtn.textContent="A testar Nvidia…";}
  nvidiaKeyStatus(auto
    ? "Ponte local activa. A testar chave e modelo, sem enviar frames…"
    : "A testar chave e modelo, sem enviar frames…");
  try{
    await ensureLazy(["posjogo"]);
    const api=ctx.HandballNvidiaPoc;
    if(!api||typeof api.testNvidiaApiKey!=="function")
      throw new Error("modulo Nvidia indisponivel");
    if(auto&&bridge&&typeof api.probeNvidiaHelper==="function"){
      // Ponte aberta antes da chave: esperar no Terminal em vez de
      // falhar e exigir outro clique. Limite generoso e visivel.
      for(let attempt=0;attempt<60;attempt++){
        const probe=await api.probeNvidiaHelper();
        if(probe&&probe.keyReady)break;
        if(probe&&probe.state==="waiting_key"){
          nvidiaKeyStatus("Ponte aberta. Cola a chave escondida no Terminal e prime Enter; o teste comeca sozinho.");
          await new Promise(r=>setTimeout(r,2000));
          continue;
        }
        break;
      }
    }
    const result=await api.testNvidiaApiKey(pair);
    ctx._nvidiaTestRunning=false;
    renderDrive();
    nvidiaKeyStatus(result.message);
    mostrarMensagem(result.message);
  }catch(error){
    ctx._nvidiaTestRunning=false;
    const text=bridge
      ? "Ponte sem resposta. Mantem o Terminal em 3/3 e recarrega a ponte."
      : "Ajudante local sem resposta. Mantem o Terminal aberto em 3/3, ou carrega Abrir ponte e testar Nvidia.";
    renderDrive();
    nvidiaKeyStatus(text);
    mostrarMensagem(text);
  }
}
if(nvidiaTestBtn)nvidiaTestBtn.onclick=()=>{void runNvidiaTest(false);};
// Chegada pela ponte com #test=1 (um clique fora): abrir Definicoes no
// cartao Nvidia e testar uma vez, sem segundo clique. O parametro sai do
// URL para recarregar a ponte nao repetir o teste.
(function autoNvidiaBridgeTest(){
  let params;
  try{params=new URLSearchParams(location.search||"");}catch(e){return;}
  if(params.get("hmNvidiaAutoTest")!=="1"||!nvidiaBridgeNow())return;
  try{
    const url=new URL(location.href);
    url.searchParams.delete("hmNvidiaAutoTest");
    history.replaceState(null,"",url.pathname+(url.search||"")+url.hash);
  }catch(e){}
  let attempts=0;
  const start=()=>{
    attempts++;
    if(!ctx._coreAdopted&&attempts<120){setTimeout(start,250);return;}
    try{
      setTab("definicoes"); renderDrive();
      const card=$("nvidiaSettingsCard");
      if(card&&typeof card.scrollIntoView==="function")
        card.scrollIntoView({block:"start"});
    }catch(e){}
    void runNvidiaTest(true);
  };
  setTimeout(start,0);
})();
const nvidiaClearBtn=$("nvidiaClearBtn");
if(nvidiaClearBtn)nvidiaClearBtn.onclick=async()=>{
  if(!String(ctx.driveConfig.nvidiaLocalPair||"").trim()){
    renderDrive();
    nvidiaKeyStatus("Sem codigo guardado neste Mac.");
    mostrarMensagem("Sem codigo guardado neste Mac.");
    return;
  }
  if(!await confirmarNaApp("Esquecer o codigo neste Mac? O POC desliga ate emparelhar outra vez. Fecha o ajudante para apagar a chave."))return;
  delete ctx.driveConfig.nvidiaLocalPair;
  delete ctx.driveConfig.nvidiaApiKey;
  const input=$("nvidiaApiKey"); if(input)input.value="";
  const consent=$("nvidiaConsent"); if(consent)consent.checked=false;
  saveDriveConfig(); renderDrive();
  nvidiaKeyStatus("Codigo esquecido. Fecha o ajudante para apagar a chave.");
  mostrarMensagem("Codigo esquecido neste Mac.");
};
export const api = registerModule("09c-nvidia-definicoes.mjs", {
  openNvidiaBridgeAndTest, runNvidiaTest
});
export { openNvidiaBridgeAndTest, runNvidiaTest };
