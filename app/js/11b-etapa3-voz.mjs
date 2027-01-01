// handball_muse modulo 11b-etapa3-voz.mjs - ES module (fase 2 completa).
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.169.0";
import { SHOT_RESULTS, semAcentos } from "./01-utils-xg.mjs?v=v8.169.0";
const $ = (...args) => callModule("$", ...args);
const addEvent = (...args) => callModule("addEvent", ...args);
const finishShot = (...args) => callModule("finishShot", ...args);
function ensureTrainingStore(){
  if(!Array.isArray(ctx.store.treinos)||
     !ctx.store.deletedTreinos||typeof ctx.store.deletedTreinos!=="object")
    ctx.mutateStore(ctx.domainActions.STORE_MIGRATED,store=>{
      if(!Array.isArray(store.treinos))store.treinos=[];
      if(!store.deletedTreinos||typeof store.deletedTreinos!=="object")
        store.deletedTreinos={};
    },{snapshotKeys:["treinos","deletedTreinos"]});
  // Voz OFF por defeito (extra opcional). Preferencia explicita existente
  // respeita-se: ligar em Definicoes grava voiceEnabled=true E
  // prefsUpdatedAt. Um true antigo sem prefsUpdatedAt e o defeito antigo
  // da app, nao uma escolha distinguivel: passa a desligado uma vez.
  if(ctx.store.voiceEnabled===undefined||
     (ctx.store.voiceEnabled===true&&!ctx.store.prefsUpdatedAt&&
      !ctx.store.voiceExplicit))
    ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,store=>{
      store.voiceEnabled=false;
    },{snapshotKeys:["voiceEnabled"]});
  return ctx.store.treinos;
}
// ---------- Voz opcional, sempre confirmada ----------
ctx.voiceRecognition=null; ctx.voicePending=null;
function voiceSupported(){
  return !!(window.SpeechRecognition||window.webkitSpeechRecognition);
}
function voiceNumber(text){
  const words={um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,
    onze:11,doze:12,treze:13,catorze:14,quatorze:14,quinze:15,dezasseis:16,dezesseis:16,dezassete:17,
    dezessete:17,dezoito:18,dezanove:19,dezenove:19,vinte:20,trinta:30,quarenta:40,cinquenta:50,
    sessenta:60,setenta:70,oitenta:80,noventa:90};
  const digit=text.match(/\b(\d{1,2})\b/);
  if(digit&&!/7\s*m|sete metros/.test(text.slice(Math.max(0,digit.index-2),digit.index+8)))return Number(digit[1]);
  const tokens=text.split(/\s+/);
  for(let i=0;i<tokens.length;i++){
    if(words[tokens[i]]!==undefined){
      let n=words[tokens[i]];
      if(tokens[i+1]==="e"&&words[tokens[i+2]]!==undefined&&n>=20)n+=words[tokens[i+2]];
      if(!(n===7&&/metros/.test(tokens.slice(i,i+3).join(" "))))return n;
    }
  }
  return null;
}
function parseVoiceCommand(transcript){
  const raw=String(transcript||"").trim();
  const text=semAcentos(raw).toLowerCase().replace(/-/g," ");
  const has=(...parts)=>parts.some(p=>text.includes(p));
  let equipa=ctx.game.team;
  if(has("adversaria","adversario","outra equipa"))equipa="Adversário";
  else if(has("minha equipa","nossa equipa"))equipa="MinhaEquipa";
  else{
    const mine=semAcentos(ctx.game.teamName||"").toLowerCase(),opp=semAcentos(ctx.game.oppName||"").toLowerCase();
    if(opp&&text.includes(opp))equipa="Adversário";
    else if(mine&&text.includes(mine))equipa="MinhaEquipa";
  }
  let resultado=null;
  if(has("desqualificacao","desqualificada","cartao vermelho"))resultado="Desqualificação";
  else if(has("advertencia","cartao amarelo"))resultado="Advertência";
  else if(has("exclusao","dois minutos","2 minutos"))resultado="Exclusão 2'";
  else if(has("time out","timeout","desconto de tempo"))resultado="Time-out";
  else if(has("roubo feito","roubou a bola","roubou"))resultado="Roubo Feito";
  else if(has("roubo sofrido","roubo","roubaram"))resultado="Roubo Sofrido";
  else if(has("falha tecnica","passos","falta tecnica"))resultado="Falha Técnica";
  else if(has("perda de bola","perdeu a bola","perda bola","perdeu"))resultado="Perda Bola";
  else if(has("falta sofrida","sofreu falta"))resultado="Falta Sofrida";
  else if(has("bloco feito","bloqueou"))resultado="Bloco";
  else if(has("bloco sofrido","bloco","sofreu bloco","foi bloqueada"))resultado="Bloco Sofrido";
  else if(has("fora","poste"))resultado="Fora / Poste";
  else if(has("defesa","defendeu","defendido"))resultado="Defesa";
  else if(has("golo","marcou"))resultado="Golo";
  else if(has("sete metros","7 metros","7m"))resultado="7m";
  let tipo=null,zona=null;
  const side=has("esquerda","esquerdo","esq")?"Esq":has("direita","direito","dir")?"Dir":has("centro","central")?"Centro":null;
  if(has("contra ataque","contraataque")){
    tipo=has("terceira","3a","3ª")?"CA 3ª":has("segunda","2a","2ª")?"CA 2ª":"CA 1ª";
  }else if(has("baliza aberta"))tipo="BA";
  else if(has("sete metros","7 metros","7m"))tipo="7m";
  else if(has("ponta")){tipo="Ponta";zona=side==="Centro"?null:side;}
  else if(has("penetracao")){tipo="Penetração";zona=side;}
  else if(has("pivot")){tipo="Pivot";zona=side;}
  else if(has("seis metros","6 metros","6m")){tipo="6m";zona=side;}
  else if(has("nove metros","9 metros","9m")){tipo="9m";zona=side;}
  // Destino na baliza dito: "baliza sete", "poste esquerdo",
  // "trave", "fora direita/cima" — grava directo, sem picker.
  let zonaBaliza=null,destinoBaliza=null;
  const cellWords={um:"1",dois:"2",tres:"3",quatro:"4",cinco:"5",seis:"6",sete:"7",oito:"8",nove:"9"};
  const cellMatch=text.match(/baliza\s+([1-9]|um|dois|tres|quatro|cinco|seis|sete|oito|nove)\b/);
  if(cellMatch)zonaBaliza=/^[1-9]$/.test(cellMatch[1])?cellMatch[1]:cellWords[cellMatch[1]];
  if(has("trave"))destinoBaliza="trave";
  else if(has("poste esquerdo"))destinoBaliza="poste-esquerdo";
  else if(has("poste direito"))destinoBaliza="poste-direito";
  else if(has("fora esquerda","fora esquerdo"))destinoBaliza="fora-esquerda";
  else if(has("fora direita","fora direito"))destinoBaliza="fora-direita";
  else if(has("fora cima","fora por cima"))destinoBaliza="fora-cima";
  else if(has("poste")&&resultado==="Fora / Poste")destinoBaliza="poste";
  else if(has("fora")&&resultado==="Fora / Poste")destinoBaliza="fora";
  if(destinoBaliza)resultado="Fora / Poste";
  if(zonaBaliza&&!["Golo","Defesa"].includes(resultado))resultado="Golo";
  const numero=voiceNumber(text);
  let player=numero===null?null:(ctx.game.rosters[equipa]||[]).find(p=>Number(p[0])===numero)||null;
  if(numero!==null&&!player){
    const other=equipa==="MinhaEquipa"?"Adversário":"MinhaEquipa";
    const otherPlayer=(ctx.game.rosters[other]||[]).find(p=>Number(p[0])===numero);
    if(otherPlayer){equipa=other;player=otherPlayer;}
  }
  const errors=[];
  if(!resultado)errors.push("resultado não reconhecido");
  if(resultado!=="Time-out"&&numero===null)errors.push("número não reconhecido");
  if(resultado!=="Time-out"&&numero!==null&&!player)errors.push("número "+numero+" não está no plantel dessa equipa");
  if(SHOT_RESULTS.includes(resultado)&&(!tipo||(["Ponta","Penetração","Pivot","6m","9m"].includes(tipo)&&!zona)))
    errors.push("tipo/zona do remate em falta — diz, por exemplo, penetração centro ou ponta esquerda");
  return {transcript:raw,equipa,numero,player,resultado,tipo,zona,zonaBaliza,destinoBaliza,errors,valid:!errors.length};
}
function voicePreviewText(cmd){
  if(!cmd)return "";
  const team=cmd.equipa==="MinhaEquipa"?(ctx.game.teamName||"A minha equipa"):(ctx.game.oppName||"Adversário");
  return team+(cmd.player?" · nº"+cmd.player[0]+" "+semAcentos(cmd.player[1]):cmd.numero?" · nº"+cmd.numero:"")+
    " · "+(cmd.resultado||"resultado por reconhecer")+(cmd.tipo?" · "+cmd.tipo+(cmd.zona?" "+cmd.zona:""):"")+
    (cmd.zonaBaliza?" → baliza "+cmd.zonaBaliza:cmd.destinoBaliza?" → "+cmd.destinoBaliza.replace(/-/g," "):"");
}
function showVoicePreview(transcript){
  ctx.voicePending=parseVoiceCommand(transcript);
  const box=$("voicePreview");if(!box)return ctx.voicePending;
  box.hidden=false;
  $("voiceTranscript").textContent="Ouvi: “"+ctx.voicePending.transcript+"”";
  $("voiceParsed").textContent=voicePreviewText(ctx.voicePending)+
    (ctx.voicePending.errors.length?"\n⚠ "+ctx.voicePending.errors.join("; ")+". Não gravei nada.":"\nConfirma visualmente antes de gravar.");
  $("voiceConfirmBtn").disabled=!ctx.voicePending.valid;
  return ctx.voicePending;
}
function cancelVoicePreview(){
  ctx.voicePending=null;
  if($("voicePreview"))$("voicePreview").hidden=true;
  if($("voiceStatus"))$("voiceStatus").textContent="Comando cancelado. Nada foi gravado.";
}
function confirmVoicePreview(){
  if(!ctx.voicePending||!ctx.voicePending.valid)return false;
  const cmd=ctx.voicePending;ctx.voicePending=null;
  ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
    g.team=cmd.equipa;g.player=cmd.player;
  },{validate:"lifecycle",snapshot:false});
  ctx.pendingResult=cmd.resultado;
  if($("voicePreview"))$("voicePreview").hidden=true;
  const gravou=SHOT_RESULTS.includes(cmd.resultado)
    ? finishShot(cmd.tipo,cmd.zona,(cmd.zonaBaliza||cmd.destinoBaliza)
        ? {zonaBaliza:cmd.zonaBaliza||null,destinoBaliza:cmd.destinoBaliza||null} : undefined)
    : addEvent(cmd.tipo,cmd.zona);
  if($("voiceStatus"))$("voiceStatus").textContent=gravou
    ? "Evento gravado após confirmação: "+voicePreviewText(cmd)
    : ctx.pendingShot
      ? "Falta o destino na baliza (toca 1–9, moldura, fora ou Saltar) para gravar: "+voicePreviewText(cmd)
      : "Evento NÃO gravado (confirmação recusada ou dados em falta): "+voicePreviewText(cmd);
  return !!gravou;
}
function startVoiceRecognition(){
  const status=$("voiceStatus");
  ensureTrainingStore();
  if(ctx.store.voiceEnabled!==true){
    if(status)status.textContent="Voz desligada nas Definições. O registo por toque continua completo.";
    return false;
  }
  if(!voiceSupported()){
    if(status)status.textContent="Voz indisponível neste navegador/aparelho (no iOS/Safari pode não existir). Usa o toque ou escreve o comando para interpretar.";
    return false;
  }
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  ctx.voiceRecognition=new Recognition();
  ctx.voiceRecognition.lang="pt-PT";
  ctx.voiceRecognition.interimResults=false;
  ctx.voiceRecognition.maxAlternatives=1;
  ctx.voiceRecognition.onstart=()=>{if(status)status.textContent="A ouvir… diz número, resultado e tipo. Ex.: “onze golo penetração centro”.";};
  ctx.voiceRecognition.onerror=e=>{
    if(status)status.textContent="Voz falhou ("+(e.error||"erro")+"). Nada foi gravado; usa o toque.";
  };
  ctx.voiceRecognition.onresult=e=>{
    const transcript=e.results&&e.results[0]&&e.results[0][0]?e.results[0][0].transcript:"";
    if(status)status.textContent="Transcrição recebida. Confirma antes de gravar.";
    showVoicePreview(transcript);
  };
  try{ctx.voiceRecognition.start();return true;}
  catch(e){if(status)status.textContent="Não consegui abrir o microfone. Nada foi gravado; usa o toque.";return false;}
}
function renderVoicePanel(){
  const panel=$("voicePanel");if(!panel)return;
  ensureTrainingStore();
  panel.style.display=ctx.store.voiceEnabled===true?"":"none";
  const btn=$("voiceBtn"),status=$("voiceStatus");
  if(btn){
    btn.disabled=!voiceSupported();
    btn.textContent=voiceSupported()?"🎙 Dizer evento (opcional)":"🎙 Voz indisponível neste aparelho";
    btn.onclick=startVoiceRecognition;
  }
  if(status&&!voiceSupported())
    status.textContent="Web Speech indisponível aqui (iOS/Safari pode não expor). O registo por toque continua completo; também podes escrever um comando para interpretar.";
  const interpret=$("voiceTextBtn");
  if(interpret)interpret.onclick=()=>{
    const value=$("voiceTextInput").value.trim();
    if(value)showVoicePreview(value);
  };
  if($("voiceConfirmBtn"))$("voiceConfirmBtn").onclick=confirmVoicePreview;
  if($("voiceCancelBtn"))$("voiceCancelBtn").onclick=cancelVoicePreview;
}
ensureTrainingStore();
renderVoicePanel();
export const api = registerModule("11b-etapa3-voz.mjs", { ensureTrainingStore, voiceSupported, voiceNumber, parseVoiceCommand, voicePreviewText, showVoicePreview, cancelVoicePreview, confirmVoicePreview, startVoiceRecognition, renderVoicePanel });
export { ensureTrainingStore, voiceSupported, voiceNumber, parseVoiceCommand, voicePreviewText, showVoicePreview, cancelVoicePreview, confirmVoicePreview, startVoiceRecognition, renderVoicePanel };
