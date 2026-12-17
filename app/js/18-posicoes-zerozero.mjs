// Posicoes sugeridas zerozero (fonte externa, nao oficial).
// Regra: so preenche posicao principal vazia; edicao do Andre manda sempre.
export function mapZerozeroPosition(raw){
  const p=String(raw||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
  if(p==="guarda redes"||p==="guarda-redes"||p==="gr")return "GR";
  if(p==="ponta esquerda")return "Ponta Esq";
  if(p==="ponta direita")return "Ponta Dir";
  if(p==="lateral esquerdo")return "Lateral Esq";
  if(p==="lateral direito")return "Lateral Dir";
  if(p==="central")return "Central";
  if(p==="pivot")return "Pivot";
  if(p==="universal")return "Universal";
  return ""; // Ponta/Lateral sem lado: sugestao guardada, nao vira principal
}
export function zerozeroSuggestion(block,cipa,escalao){
  if(!block||!cipa)return null;
  const key=String(escalao||"").toLowerCase().includes("sub")?"sub18":"senior";
  const esc=block.escaloes&&block.escaloes[key];
  const hit=esc&&esc.porCipa&&esc.porCipa[String(cipa)];
  return hit||null;
}
export function effectivePosition(athlete,block,cipa,escalao){
  if(athlete&&athlete.posicao)return {posicao:athlete.posicao,origem:athlete.posicaoOrigem||"manual"};
  const s=zerozeroSuggestion(block,cipa||athlete&&athlete.cipa,escalao);
  if(s&&s.posicaoApp)return {posicao:s.posicaoApp,origem:"zerozero",sugestao:s};
  return {posicao:"",origem:"",sugestao:s};
}
export function chooseZerozeroBlock(local,remote){
  const lt=String(local&&local.actualizado||""),rt=String(remote&&remote.actualizado||"");
  if(rt&&(!lt||rt>lt))return remote;
  return local||remote||null;
}
export const HandballZerozero=Object.freeze({mapZerozeroPosition,zerozeroSuggestion,effectivePosition,chooseZerozeroBlock});
