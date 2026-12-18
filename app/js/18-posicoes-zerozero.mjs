// Identidade robusta equipa/atleta + posicoes sugeridas zerozero.
// Regra: nome exacto da federacao NAO e obrigatorio. CIPA manda; depois
// escalao/epoca + equipa normalizada + numero/nome. Ambiguo fica em revisao.
const GENERIC_TEAM_TOKENS=new Set(["de","da","do","das","dos","e","fc","ac","cd","acd","ca","csc","cdc","sc","ad","arc","cj","clube","desportivo","desportiva","futebol","andebol","associacao","grupo","uniao","centro","cultura","recreio","academia"]);
export function normalizeIdentityText(raw){
  return String(raw||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .toLowerCase().replace(/&/g," e ").replace(/[^a-z0-9]+/g," ").replace(/\s+/g," ").trim();
}
function teamTokenVariants(raw){
  const clean=String(raw||"").replace(/\([^)]*\)/g," ");
  const parts=clean.split("/").map(x=>x.trim()).filter(Boolean);
  const variants=[clean,...parts];
  return [...new Set(variants.map(v=>{
    const toks=normalizeIdentityText(v).split(" ").filter(Boolean);
    let core=toks.filter(t=>!GENERIC_TEAM_TOKENS.has(t));
    // A/B final distingue equipas; iniciais soltas so caem com nucleo longo.
    if(core.length>2)core=core.filter(t=>!["a","o","as","os","c"].includes(t));
    return (core.length?core:toks).join(" ");
  }).filter(Boolean))];
}
export function teamIdentityKey(raw){return teamTokenVariants(raw)[0]||"";}
function editDistance(a,b){
  const dp=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){let prev=dp[0];dp[0]=i;
    for(let j=1;j<=b.length;j++){const old=dp[j];
      dp[j]=Math.min(dp[j]+1,dp[j-1]+1,prev+(a[i-1]===b[j-1]?0:1));prev=old;}}
  return dp[b.length];
}
function variantScore(a,b){
  if(!a||!b)return 0;
  if(a===b)return 1;
  const at=a.split(" "),bt=b.split(" "),aj=at.join(""),bj=bt.join("");
  if(aj===bj)return .98;
  const aset=new Set(at),bset=new Set(bt);
  const inter=[...aset].filter(x=>bset.has(x)).length;
  const subset=inter===Math.min(aset.size,bset.size);
  let score=0;
  if(subset)score=Math.max(score,.86+.10*(Math.min(aset.size,bset.size)/Math.max(aset.size,bset.size)));
  const jac=inter/(aset.size+bset.size-inter||1);
  score=Math.max(score,jac*.92);
  const sim=1-editDistance(aj,bj)/Math.max(aj.length,bj.length,1);
  // Abreviaturas coladas tipo Nunalves ~ Nun Alvares: similaridade alta,
  // mas abaixo de igualdade/subconjunto para nao vencer um match claro.
  if(sim>=.78)score=Math.max(score,.80+(sim-.78)*.35);
  // Nome colado/abreviado contra nome composto: Nunalves ~ Nun Alvares.
  if(Math.min(at.length,bt.length)===1&&Math.max(at.length,bt.length)>1&&sim>=.78){
    let pref=0;while(pref<Math.min(aj.length,bj.length)&&aj[pref]===bj[pref])pref++;
    if(pref>=5)score=Math.max(score,.87);
  }
  const acronym=toks=>toks.map(t=>t[0]).join("");
  if(aj===acronym(bt)||bj===acronym(at))score=Math.max(score,.90);
  return score;
}
export function teamMatchScore(a,b){
  let best=0;
  for(const av of teamTokenVariants(a))for(const bv of teamTokenVariants(b))
    best=Math.max(best,variantScore(av,bv));
  return best;
}
export function sameTeamIdentity(a,b){return teamMatchScore(a,b)>=.84;}
export function matchTeamIdentity(name,candidates){
  const list=(candidates||[]).map(c=>typeof c==="string"?{nome:c,item:c}:{nome:c&& (c.nome||c.name||c.equipa),item:c})
    .filter(c=>c.nome);
  const scored=list.map(c=>({...c,score:teamMatchScore(name,c.nome)}))
    .sort((x,y)=>y.score-x.score);
  if(!scored.length||scored[0].score<.84)return {match:null,score:scored[0]?.score||0,ambiguous:false,candidates:scored.slice(0,3)};
  const tied=scored.filter(c=>Math.abs(c.score-scored[0].score)<.06);
  if(tied.length>1)return {match:null,score:scored[0].score,ambiguous:true,candidates:tied};
  return {match:scored[0].item,score:scored[0].score,ambiguous:false,candidates:scored.slice(0,3)};
}
export function athleteNameKey(raw){
  const toks=normalizeIdentityText(raw).split(" ").filter(Boolean);
  return toks.length>1?toks[0]+" "+toks[toks.length-1]:(toks[0]||"");
}
export function matchAthleteIdentity(identity,roster){
  const list=roster||[];
  const cipa=identity&&(identity.cipa||identity.CIPA);
  if(cipa){const hit=list.find(p=>String(p.cipa||"")===String(cipa));if(hit)return {match:hit,method:"cipa",ambiguous:false};}
  const nome=identity&&(identity.nome||identity.nomeCurto||identity.name||identity.jogadora);
  const numero=identity&&(identity.numero??identity.number);
  if(!nome)return {match:null,method:"",ambiguous:false};
  const full=normalizeIdentityText(nome),short=athleteNameKey(nome);
  let hits=list.filter(p=>{
    const pn=p.nome||p.nomeCurto||p.name||"";
    return normalizeIdentityText(pn)===full||athleteNameKey(pn)===short;
  });
  if(numero!=null&&numero!=="")hits=hits.filter(p=>Number(p.numero)===Number(numero));
  if(hits.length===1)return {match:hits[0],method:numero!=null&&numero!==""?"numero+nome":"nome unico no plantel",ambiguous:false};
  return {match:null,method:"",ambiguous:hits.length>1,candidates:hits};
}
export function mapZerozeroPosition(raw){
  const p=normalizeIdentityText(raw);
  if(p==="guarda redes"||p==="gr")return "GR";
  if(p==="ponta esquerda")return "Ponta Esq";
  if(p==="ponta direita")return "Ponta Dir";
  if(p==="lateral esquerdo"||p==="lateral esquerda")return "Lateral Esq";
  if(p==="lateral direito"||p==="lateral direita")return "Lateral Dir";
  if(p==="central")return "Central";
  if(p==="pivot"||p==="pivo")return "Pivot";
  if(p==="universal")return "Universal";
  return "";
}
export function escalaoBlockKey(escalao){
  const e=normalizeIdentityText(escalao);
  if(e==="senior feminino")return "senior";
  if(e==="sub18 feminino")return "sub18";
  return null;
}
export function zerozeroSuggestion(block,cipa,escalao,identity){
  const key=escalaoBlockKey(escalao);
  if(!block||!key)return null;
  const esc=block.escaloes&&block.escaloes[key];
  if(!esc)return null;
  if(cipa&&esc.porCipa&&esc.porCipa[String(cipa)])return esc.porCipa[String(cipa)];
  if(!identity)return null;
  const entries=Object.values(esc.porCipa||{});
  const teamName=identity.equipa||identity.team||identity.teamName;
  let pool=entries;
  if(teamName){
    const teams=[...new Set(entries.map(e=>e.equipa).filter(Boolean))];
    const tm=matchTeamIdentity(teamName,teams);
    if(!tm.match)return null;
    pool=entries.filter(e=>e.equipa===tm.match);
  }
  const am=matchAthleteIdentity({...identity,cipa:null},pool);
  return am.match||null;
}
const KNOWN_POSITIONS=new Set(["GR","Ponta Esq","Ponta Dir","Lateral Esq","Lateral Dir","Central","Pivot","Universal"]);
export function knownPosition(raw){
  const mapped=mapZerozeroPosition(raw);
  if(mapped)return mapped;
  const clean=String(raw||"").trim();
  return KNOWN_POSITIONS.has(clean)?clean:"";
}
export function effectivePosition(athlete,block,cipa,escalao,identity){
  if(athlete&&athlete.posicao&&knownPosition(athlete.posicao))
    return {posicao:knownPosition(athlete.posicao),origem:athlete.posicaoOrigem||"manual"};
  if(athlete&&athlete.posicaoOrigem==="manual"&&athlete.posicaoEditadaEm)
    return {posicao:"",origem:"manual",sugestao:null};
  const fapPos=identity&&(identity.posicaoFap||identity.fapPosicao);
  // Posicao externa crua nunca entra no rotulo: so lista conhecida/mapeada.
  if(fapPos&&knownPosition(fapPos))return {posicao:knownPosition(fapPos),origem:"fap"};
  const id={...(identity||{}),nome:(identity&&(identity.nome||identity.nomeCurto))||athlete&&(athlete.nomeCurto||athlete.nome),
    numero:identity&&identity.numero,equipa:identity&&(identity.equipa||identity.team)};
  const s=zerozeroSuggestion(block,cipa||athlete&&athlete.cipa,escalao,id);
  if(s&&(knownPosition(s.posicaoApp)||mapZerozeroPosition(s.posicaoZerozero)))
    return {posicao:knownPosition(s.posicaoApp)||mapZerozeroPosition(s.posicaoZerozero),origem:"zerozero",sugestao:s};
  return {posicao:"",origem:"",sugestao:s};
}
export function positionLabel(athlete,block,cipa,escalao,identity){
  const ef=effectivePosition(athlete,block,cipa,escalao,identity);
  if(ef.posicao)return ef.posicao+(ef.origem==="zerozero"?" (zerozero)":ef.origem==="fap"?" (FAP)":"");
  // Sugestao sem lado: so rotulos externos curtos e sem markup; o resto
  // cai para "por definir" em vez de ecoar texto importado.
  const raw=String(ef.sugestao&&ef.sugestao.posicaoZerozero||"").trim();
  if(raw&&raw.length<=40&&!/[<>"'`]/.test(raw))return raw+" (zerozero, sem lado)";
  return "posição por definir";
}
export function chooseZerozeroBlock(local,remote){
  const lt=String(local&&local.actualizado||""),rt=String(remote&&remote.actualizado||"");
  if(rt&&(!lt||rt>lt))return remote;
  return local||remote||null;
}
export const HandballIdentity=Object.freeze({normalizeIdentityText,teamIdentityKey,teamMatchScore,sameTeamIdentity,
  matchTeamIdentity,athleteNameKey,matchAthleteIdentity,escalaoBlockKey,mapZerozeroPosition,knownPosition,
  zerozeroSuggestion,effectivePosition,positionLabel,chooseZerozeroBlock});
export const HandballZerozero=HandballIdentity;
