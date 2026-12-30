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
  if(sim>=.78)score=Math.max(score,.80+(sim-.78)*.35);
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
export function normalizePositionLabel(raw){
  const p=normalizeIdentityText(raw);
  if(p==="guarda redes"||p==="gr")return "GR";
  if(p==="ponta esquerda"||p==="ponta esq")return "Ponta Esq";
  if(p==="ponta direita"||p==="ponta dir")return "Ponta Dir";
  if(p==="lateral esquerdo"||p==="lateral esquerda"||p==="lateral esq")return "Lateral Esq";
  if(p==="lateral direito"||p==="lateral direita"||p==="lateral dir")return "Lateral Dir";
  if(p==="central")return "Central";
  if(p==="pivot"||p==="pivo")return "Pivot";
  if(p==="universal")return "Universal";
  return "";
}
const KNOWN_POSITIONS=new Set(["GR","Ponta Esq","Ponta Dir","Lateral Esq","Lateral Dir","Central","Pivot","Universal"]);
export function knownPosition(raw){
  const mapped=normalizePositionLabel(raw);
  if(mapped)return mapped;
  const clean=String(raw||"").trim();
  return KNOWN_POSITIONS.has(clean)?clean:"";
}
export function effectivePosition(athlete,identity){
  if(athlete&&athlete.posicaoOrigem==="manual"){
    return {posicao:knownPosition(athlete.posicao),origem:"manual"};
  }
  if(athlete&&athlete.posicao&&athlete.posicaoOrigem!=="zerozero"&&knownPosition(athlete.posicao))
    return {posicao:knownPosition(athlete.posicao),origem:athlete.posicaoOrigem||"manual"};
  const fapPos=identity&&(identity.posicaoFap||identity.fapPosicao);
  if(fapPos&&knownPosition(fapPos))return {posicao:knownPosition(fapPos),origem:"fap"};
  return {posicao:"",origem:""};
}
export function positionLabel(athlete,identity){
  const ef=effectivePosition(athlete,identity);
  if(ef.posicao)return ef.posicao+(ef.origem==="fap"?" (FAP)":"");
  return "posição por definir";
}
export function resolveTeamCandidate(rows,c){
  const scope=r=>(!r.countryId||!c.countryId||r.countryId===c.countryId)&&
    (!r.season||!c.season||r.season===c.season)&&
    (!r.escalaoBase||!c.escalaoBase||r.escalaoBase===c.escalaoBase)&&
    (!r.genero||!c.genero||r.genero===c.genero)&&
    String(r.variant||"")===String(c.variant||"");
  const scored=(rows||[]).filter(scope).map(row=>{
    const names=[row.name,row.clubName,...(row.aliases||[])].filter(Boolean);
    let score=row.teamEntityId&&row.teamEntityId===c.teamEntityId?100:0;
    for(const n of names){const s=teamMatchScore(n,c.name);
      score=Math.max(score,s>=.999?96:s>=.84?84+s:0);}
    const a=new Set((row.cipas||[]).map(String)),b=new Set((c.cipas||[]).map(String));
    const hit=[...b].filter(x=>a.has(x)).length;
    if(hit>=2&&hit>=Math.min(a.size,b.size)*.4)score=Math.max(score,92);
    return {row,score};
  }).filter(x=>x.score>=84).sort((x,y)=>y.score-x.score);
  if(!scored.length)return {row:null,ambiguous:false,score:0};
  const tied=scored.filter(x=>scored[0].score-x.score<3);
  return tied.length>1&&scored[0].score<100
    ? {row:null,ambiguous:true,score:scored[0].score,candidates:tied.map(x=>x.row)}
    : {row:scored[0].row,ambiguous:false,score:scored[0].score};
}
export const HandballIdentity=Object.freeze({normalizeIdentityText,teamIdentityKey,teamMatchScore,sameTeamIdentity,
  matchTeamIdentity,resolveTeamCandidate,athleteNameKey,matchAthleteIdentity,normalizePositionLabel,knownPosition,
  effectivePosition,positionLabel});
