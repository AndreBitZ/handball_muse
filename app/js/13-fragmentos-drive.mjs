// handball_muse modulo 13-fragmentos-drive.mjs - Fase 3: Drive fragmentada/delta.
// Modulo PURO: sem DOM, sem ctx, sem rede. So transforma store <-> fragmentos
// + manifesto e valida checksums. Quem fala com a Drive e o 09b.
//
// Seguranca (maxima, fase de prova):
// - A escrita fragmentada esta ligada por defeito desde a v6.2.0
//   (driveConfig.fragmented; desligar explicito fica registado); este
//   modulo nunca decide escrever.
// - Cada fragmento e imutavel: o nome do ficheiro leva o SHA-256 do conteudo
//   (fragmento_jogo_<checksum>.json). Conteudo novo = ficheiro novo; o antigo
//   nunca e sobrescrito nem apagado. Por isso uma sincronizacao interrompida
//   antes do manifesto deixa o manifesto antigo valido e legivel.
// - O manifesto e pequeno (so entradas key/kind/path/checksum/revisao) e e
//   escrito por ultimo; a base central e espelho diario/manual/recuperacao
//   (v8.26, flag reversivel), nao custo de cada sincronizacao normal.
//   Leitura fragmentada so com manifesto e checksums
//   validos; qualquer falha cai para a base central (ver 09b).
// - O checksum de um fragmento cobre {kind,key,data} canonico, NUNCA a
//   revisao: senao todos os fragmentos mudavam em cada sincronizacao e o
//   delta desaparecia. A revisao guardada na entrada e a revisao em que
//   aquele conteudo foi escrito pela primeira vez.

import { HandballPostgameSync } from "./22-posjogo-sync.mjs?v=v8.86.0";
export const FRAGMENT_SCHEMA = "handball_muse_fragmento";
export const MANIFEST_SCHEMA = "handball_muse_manifesto";
export const MANIFEST_NAME = "handball_muse_manifesto.json";
export const FRAGMENT_VERSION = 1;
const REQUIRED_KINDS = ["atletas", "fap", "treinos", "meta"];

// JSON canonico: chaves ordenadas recursivamente, para o checksum nao
// depender da ordem de insercao dos campos.
export function canonicalJson(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
  const keys = Object.keys(value).filter(k => value[k] !== undefined).sort();
  return "{" + keys.map(k => JSON.stringify(k) + ":" + canonicalJson(value[k])).join(",") + "}";
}

export async function sha256Hex(text) {
  const subtle = globalThis.crypto && globalThis.crypto.subtle;
  if (!subtle) throw new Error("SHA-256 indisponivel neste contexto (sem crypto.subtle). Fragmentos recusados; a base central continua.");
  const buf = await subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}

const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
const byteLen = s => new TextEncoder().encode(s).length;

export async function fragmentChecksum(kind, key, data) {
  return sha256Hex(canonicalJson({ kind, key, data }));
}
export async function contentChecksum(value){ return sha256Hex(canonicalJson(value)); }
// Paralelismo limitado: ordem dos resultados preservada, nunca mais de
// `limit` operacoes em voo (Drive nao gosta de rajadas sem limite).
export async function mapLimit(items, limit, fn){
  const out=new Array(items.length); let next=0;
  const workers=Array.from({length:Math.max(1,Math.min(limit||4,items.length||1))},async()=>{
    while(next<items.length){ const i=next++; out[i]=await fn(items[i],i); }
  });
  await Promise.all(workers); return out;
}
// v8.26 medidas 2/6/7/8 (puras, testaveis): espelho central e backup
// completo diarios/manuais/recuperacao, nunca custo de cada sync normal;
// payload JSON compacto (sem indentacao: mesmo conteudo, menos bytes na
// rede; gzip binario quebraria leitura/restauro directo dos ficheiros).
export function centralMirrorDue(config, today, force){
  if(force) return true;
  if(!config || config.fragmented!==true) return true; // sem fragmentos, central e canonica
  if(config.centralMirrorDailyExplicit===true && config.centralMirrorDaily===false) return true; // flag reversivel: espelho sempre
  return config.lastCentralMirrorDate!==today;
}
export function backupDue(config, today, force){
  if(force) return true;
  return !config || config.lastBackupDate!==today;
}
export const compactJson = value => JSON.stringify(value);
export function formatSyncTimings(phases, stats){
  const parts=Object.entries(phases||{}).filter(([,v])=>Number.isFinite(v))
    .map(([k,v])=>k+" "+Math.round(v)+" ms");
  let out=parts.join(", ");
  if(stats) out+=(out?"; ":"")+(stats.requests||0)+" pedido(s) Drive, "+
    Math.round((stats.bytesUp||0)/1024)+" KB enviados, "+
    Math.round((stats.bytesDown||0)/1024)+" KB recebidos";
  return out;
}
// Retencao de backups: 14 mais recentes + 1 por mes nos ultimos 12 meses.
// Nunca devolve para lixo o unico backup nem apaga dados reais: so nomes
// handball_muse_base_dados_AAAA-MM-DD_HHMM_revN.json entram na politica.
export function backupRetention(files, now){
  const parsed=(files||[]).map(f=>{
    const m=String(f&&f.name||"").match(/^handball_muse_base_dados_(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})_rev(\d+)\.json$/);
    return m?{file:f,at:Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5]),rev:+m[6],month:m[1]+"-"+m[2]}:null;
  }).filter(Boolean).sort((a,b)=>b.at-a.at||b.rev-a.rev);
  if(parsed.length<=14) return {keep:parsed.map(x=>x.file),trash:[]};
  const keep=new Set(parsed.slice(0,14).map(x=>x.file.id));
  const cutoff=(now?new Date(now):new Date()); cutoff.setUTCMonth(cutoff.getUTCMonth()-12);
  const months=new Set();
  parsed.forEach(x=>{ if(x.at>=cutoff.getTime()&&!months.has(x.month)){months.add(x.month);keep.add(x.file.id);} });
  return {keep:parsed.filter(x=>keep.has(x.file.id)).map(x=>x.file),
    trash:parsed.filter(x=>!keep.has(x.file.id)).map(x=>x.file)};
}
// Orfaos: plano DRY-RUN apenas. Referenciados pelo manifesto ficam sempre;
// candidatos so fragmentos imutaveis nao referenciados com >90 dias.
// Nunca apaga: devolve lista para decisao explicita e lixo recuperavel.
export function orphanRetentionPlan(files, manifest, now){
  const refs=new Set();
  const add=v=>{if(!v)return; if(typeof v==="string")refs.add(v);
    else if(Array.isArray(v))v.forEach(add);
    else if(typeof v==="object"){["fileId","id","checksum","name","path"].forEach(k=>add(v[k]));}};
  add(manifest&&manifest.fragments); add(manifest&&manifest.entries); add(manifest&&manifest.files);
  const at=now?new Date(now).getTime():Date.now(), cutoff=at-90*864e5;
  const keep=[],candidates=[],review=[];
  (files||[]).forEach(f=>{
    const name=String(f&&f.name||""), id=String(f&&f.id||"");
    const referenced=refs.has(id)||refs.has(name)||[...refs].some(r=>name.includes(r));
    const modified=Date.parse(f&&(f.modifiedTime||f.createdTime)||"")||0;
    const fragment=/fragment|handball_muse_.*_[a-f0-9]{16,}\.json$/i.test(name);
    if(referenced||!fragment)keep.push(f);
    else if(modified&&modified<cutoff)candidates.push(f);
    else review.push(f);
  });
  return {dryRun:true,requiresApproval:true,keep,candidates,review,
    policy:"referenciados sempre; candidatos orfaos >90 dias; nada apagado sem aprovacao"};
}
// FAP: escolher o mais rico/recente; empate fica o local (sem regressao).
export function fapScore(fap){
  if(!fap||!fap.escaloes) return -1;
  let n=0; Object.values(fap.escaloes).forEach(e=>{ if(!e)return;
    n+=(e.equipas||[]).length*10+(e.jogos||[]).length*3+(e.calendario||[]).length*4+
      (e.calendario||[]).filter(j=>j&&j.golosCasa==null).length*2+(e.classificacao||[]).length*5+
      (e.equipas||[]).reduce((m,t)=>m+((t&&t.plantel)||[]).length,0); });
  return n;
}
export function chooseFap(local,remote){
  if(!remote||!remote.escaloes) return local||remote||null;
  if(!local||!local.escaloes) return remote;
  const lt=Date.parse(local.actualizado||local.updatedAt||local.dataRecolha||"")||0;
  const rt=Date.parse(remote.actualizado||remote.updatedAt||remote.dataRecolha||"")||0;
  let winner,loser;
  if(rt>lt&&fapScore(remote)>=fapScore(local)*0.9){winner=remote;loser=local;}
  else if(lt>rt&&fapScore(local)>=fapScore(remote)*0.9){winner=local;loser=remote;}
  else if(fapScore(remote)>fapScore(local)){winner=remote;loser=local;}
  else{winner=local;loser=remote;}
  // Nunca perder calendario/jogos/classificacao na escolha entre blocos:
  // um bloco antigo sem calendario nao pode esconder o fim de semana.
  const out=clone(winner); out.escaloes=out.escaloes||{};
  const union=(a,b,keyFn)=>{const m=new Map();[...(b||[]),...(a||[])].forEach(x=>{if(x)m.set(keyFn(x),clone(x));});return [...m.values()];};
  Object.entries(loser.escaloes||{}).forEach(([k,esc])=>{
    const cur=out.escaloes[k]=out.escaloes[k]||clone(esc||{});
    const id=x=>String(x.id||x.jogoNum||`${x.data||x.date||""}|${x.casa||""}|${x.fora||""}`);
    if((cur.calendario||[]).length||(esc.calendario||[]).length)cur.calendario=union(cur.calendario,esc.calendario,id);
    if((cur.jogos||[]).length||(esc.jogos||[]).length)cur.jogos=union(cur.jogos,esc.jogos,id);
    if((cur.classificacao||[]).length||(esc.classificacao||[]).length)cur.classificacao=union(cur.classificacao,esc.classificacao,x=>String(x.equipa||x.nome||x.posicao||JSON.stringify(x)));
    const teams=new Map();
    [...(esc.equipas||[]),...(cur.equipas||[])].forEach(t=>{if(!t)return;const key=String(t.nome||t.name||"").toLowerCase();const prev=teams.get(key);
      if(!prev)teams.set(key,clone(t));else{const merged={...clone(prev),...clone(t)};
        const plantel=new Map();[...(prev.plantel||[]),...(t.plantel||[])].forEach(a=>{if(a)plantel.set(String(a.cipa||a.numero+"|"+a.nome),{...(plantel.get(String(a.cipa||a.numero+"|"+a.nome))||{}),...clone(a)});});
        if((prev.plantel||[]).length||(t.plantel||[]).length)merged.plantel=[...plantel.values()];teams.set(key,merged);}});
    cur.equipas=[...teams.values()];
  });
  return out;
}
export function fapIsComplete(fap){ return !fap||!!fap.escaloes; }
export function fapIsRefPlaceholder(fap){
  return !!(fap&&fap.ref&&!fap.escaloes);
}
// Atleta: campos do mais recente, lacunas preenchidas pelo outro,
// inscricoes unidas (nunca perder inscricao por merge).
export function mergeAthlete(local,remote){
  if(!local) return clone(remote); if(!remote) return clone(local);
  const newer=String(remote.updatedAt||"")>String(local.updatedAt||"")?remote:local;
  const older=newer===remote?local:remote;
  const out=Object.assign({},clone(older),clone(newer));
  Object.entries(older).forEach(([k,v])=>{ if(out[k]===undefined||out[k]===null||out[k]==="") out[k]=clone(v); });
  const key=i=>[i.epoca||"",i.escalao||"",i.equipa||"",i.jornada||"",i.numero||""].join("|");
  const ins=new Map(); [...(older.inscricoes||[]),...(newer.inscricoes||[])].forEach(i=>ins.set(key(i),clone(i)));
  if(ins.size) out.inscricoes=[...ins.values()];
  // Posicao manual manda sempre: uma copia remota mais recente sem a
  // edicao manual nao a apaga; entre manuais vence a editada mais tarde.
  const manual=[local,remote].filter(a=>a&&a.posicaoOrigem==="manual")
    .sort((x,y)=>String(x.posicaoEditadaEm||"").localeCompare(String(y.posicaoEditadaEm||""))).pop();
  if(manual){ out.posicao=manual.posicao||""; out.posicaoOrigem="manual";
    out.posicaoEditadaEm=manual.posicaoEditadaEm||out.posicaoEditadaEm; }
  else if(out.posicaoOrigem==="zerozero"){delete out.posicao;delete out.posicaoOrigem;delete out.posicaoEditadaEm;}
  delete out.posicaoZerozero;
  // Objectivos por epoca: uniao, o atleta mais recente vence conflitos.
  if(local.objectivos||remote.objectivos)
    out.objectivos=Object.assign({},clone(older.objectivos||{}),clone(newer.objectivos||{}));
  return out;
}

function sanitizeAtletas(atletas, deletedAtletas) {
  const out = {};
  Object.entries(atletas || {}).forEach(([cipa, a]) => {
    if(deletedAtletas && deletedAtletas[cipa]) return; // tombstone manda
    const copy = Object.assign({}, a);
    // Igual ao payload central: data de nascimento completa nunca entra na
    // copia de trabalho sincronizada, so o ano.
    if(copy.posicaoOrigem==="zerozero"){delete copy.posicao;delete copy.posicaoOrigem;delete copy.posicaoEditadaEm;}
    delete copy.posicaoZerozero;
    if (copy.dataNascimento) {
      copy.anoNascimento = copy.anoNascimento || String(copy.dataNascimento).slice(0, 4);
      delete copy.dataNascimento;
    }
    out[cipa] = copy;
  });
  return out;
}

function defaultGameFolderParts(g) {
  const leaf = g.date + " - " + (g.jornada || "Jogo") + " - " +
    String(g.name || "").replace(/\s+—\s+J\d+$/, "");
  return [g.season, g.escalao, g.teamName, g.competition, "Jogos", leaf];
}

// buildFragments(store, revision, opts?) -> { revision, fragments: [...] }
// Cada fragmento: { key, kind, path (partes, incl. nome do ficheiro),
// fileName, revision, checksum, bytes, data, content (JSON do ficheiro) }.
// opts.gamePathParts(g) pode injectar o caminho canonico da app
// (driveGamePath); sem ele usa a mesma convencao epoca/escalao/equipa/
// campeonato/Jogos/jogo.
export async function buildFragments(store, revision, opts) {
  if (!store || !Array.isArray(store.games))
    throw new Error("Fragmentos: store sem jogos reconhecidos. Nada foi gravado.");
  const rev = Number(revision);
  if (!Number.isInteger(rev) || rev < 1)
    throw new Error("Fragmentos: revisao invalida (" + revision + "). Nada foi gravado.");
  // FAP apenas referenciado (lazy por resolver) nunca entra num fragmento
  // novo: substituia o bloco completo no manifesto. So reutilizar a
  // entrada remota existente, ou resolver antes de construir.
  if(fapIsRefPlaceholder(store.fap)&&!((opts&&opts.reuseEntries)&&(opts.reuseEntries.fap)))
    throw new Error("Fragmentos: FAP por resolver (so referencia). Nada foi gravado; resolve o bloco FAP completo ou reutiliza a entrada remota.");
  const seen = new Set();
  store.games.forEach(g => {
    if (!g || !g.id || !Array.isArray(g.events))
      throw new Error("Fragmentos: jogo invalido sem id/eventos. Nada foi gravado.");
    if (seen.has(g.id))
      throw new Error("Fragmentos: jogo duplicado (" + g.id + "). Nada foi gravado.");
    seen.add(g.id);
  });

  const specs = [
    { kind: "atletas", key: "atletas", data: { atletas: sanitizeAtletas(store.atletas, store.deletedAtletas) } },
    { kind: "fap", key: "fap", data: { fap: clone(store.fap || null) } },
    { kind: "treinos", key: "treinos", data: { treinos: clone(store.treinos || []) } },
    // Etapa 2: metadados pos-jogo em fragmento proprio. O Mac devolve so
    // isto (+meta de preferencias); eventos/jogos nao mudam quando ele grava.
    { kind: "posjogo", key: "posjogo", data: { posjogo:
        // Prioridade 6: payload nunca volta a gravar atleta/jogo apagado.
        HandballPostgameSync.applyPostgameDeletions(
          HandballPostgameSync.seedPostgameFromGames(store.posjogo, store.games), {
            deletedGames: store.deletedGames || {},
            deletedAtletas: store.deletedAtletas || {},
            athleteNames: Object.fromEntries(Object.keys(store.deletedAtletas || {})
              .map(cipa => [cipa, [(store.atletas || {})[cipa]?.nome,
                (store.atletas || {})[cipa]?.nomeCompleto].filter(Boolean)]))
          }) } },
    { kind: "meta", key: "meta", data: {
        // current e navegacao deste aparelho: fora do meta sincronizado,
        // para consultar no Mac nao mudar fragmento nem roubar o jogo
        // aberto no iPad.
        current: null,
        // Sem deviceId do aparelho actual: trocar de aparelho nao pode, so
        // por si, mudar o fragmento meta nem forcar revisao nova. Quem
        // escreveu fica no manifesto (lastWriter) e no espelho central.
        minhaEquipa: store.minhaEquipa || "",
        equipas: clone(store.equipas || []),
        // Tombstones vivem no meta: jogo/treino apagado nao regressa mesmo
        // que o fragmento antigo continue na Drive (nunca se apaga Drive).
        deletedGames: clone(store.deletedGames || {}),
        deletedTreinos: clone(store.deletedTreinos || {}),
        deletedAtletas: clone(store.deletedAtletas || {}),
        prefs: {
          fastModeDefault: !!store.fastModeDefault,
          focusModeEnabled: !!store.focusModeEnabled,
          goalZoneEnabled: !!store.goalZoneEnabled,
          playEnabled: !!store.playEnabled,
          plays: clone(store.plays || []),
          voiceEnabled: store.voiceEnabled === true,
          photosSenior: store.photosSenior !== false,
          photosYouth: !!store.photosYouth,
          dashboardTiles: clone(Array.isArray(store.dashboardTiles)?store.dashboardTiles:["base","atletas","ultimo-jogo","sincronizacao"]),
          prefsUpdatedAt: store.prefsUpdatedAt || null
        }
      } }
  ];
  store.games.forEach(g => {
    const game = clone(g);
    // Marcadores locais de derivados: nao fazem parte do conteudo do jogo;
    // inclui-los fazia o fragmento mudar sem o jogo mudar.
    delete game.derivedKey; delete game.derivedRevision;
    // Referencia MP4 local e deste aparelho: nunca sincroniza.
    delete game.videoLocal;
    // Link/offsets de video vivem no fragmento posjogo: guardar video no
    // Mac nao muda o fragmento do jogo nem os eventos.
    delete game.videoUrl; delete game.videoOffsets; delete game.videoOffsetSeconds;
    specs.push({ kind: "jogo", key: "jogo:" + g.id, data: { game }, game: g });
  });

  const reuse = (opts && opts.reuseEntries) || {};
  const fragments = await mapLimit(specs, 4, async spec => {
    const reused = reuse[spec.kind] || reuse[spec.key];
    if (reused && reused.checksum && Array.isArray(reused.path)) {
      // FAP lazy: reutilizar entrada remota sem descarregar nem reescrever
      // o bloco pesado; manifesto continua a apontar para o mesmo ficheiro.
      return { key: spec.key, kind: spec.kind, path: [...reused.path],
        fileName: reused.path[reused.path.length-1], revision: reused.revision,
        checksum: reused.checksum, bytes: reused.bytes || 0,
        data: spec.data, content: null, reused: true };
    }
    const checksum = await fragmentChecksum(spec.kind, spec.key, spec.data);
    const fileName = "fragmento_" + spec.kind + "_" + checksum + ".json";
    let folder;
    if (spec.kind === "jogo") {
      folder = (opts && typeof opts.gamePathParts === "function")
        ? opts.gamePathParts(spec.game) : defaultGameFolderParts(spec.game);
      if (!Array.isArray(folder) || folder.some(p => !String(p || "").trim()))
        throw new Error("Fragmentos: classificacao incompleta do jogo " + spec.game.id +
          " (epoca/escalao/equipa/campeonato). Nada foi gravado.");
    } else {
      folder = ["00 - Base de Dados", "fragmentos"];
    }
    const fileObject = { schema: FRAGMENT_SCHEMA, version: FRAGMENT_VERSION,
      kind: spec.kind, key: spec.key, revision: rev, checksum, data: spec.data };
    const content = compactJson(fileObject);
    return { key: spec.key, kind: spec.kind, path: [...folder, fileName],
      fileName, revision: rev, checksum, bytes: byteLen(content),
      data: spec.data, content };
  });
  return { revision: rev, fragments };
}

// Manifesto pequeno: so o indice. Entrada reutilizada (checksum igual ao do
// manifesto anterior) mantem a revisao em que foi escrita; entrada nova ou
// alterada fica com a revisao actual.
export async function buildManifest(fragments, revision, previousManifest, updatedAt, lastWriter) {
  const prev = new Map(((previousManifest && previousManifest.fragments) || [])
    .map(e => [e.key, e]));
  const entries = fragments.map(f => {
    const old = prev.get(f.key);
    return { key: f.key, kind: f.kind, path: [...f.path], checksum: f.checksum,
      bytes: f.bytes, revision: (old && old.checksum === f.checksum) ? old.revision : revision };
  });
  // Ultimo escritor coberto pelo checksum do manifesto (conflito visivel
  // entre aparelhos). Manifestos antigos sem lastWriter validam pela
  // formula antiga; o manifesto so e reescrito quando ha delta real, por
  // isso uma sincronizacao sem alteracoes nao muda o escritor registado.
  const writer = lastWriter && lastWriter.deviceId ? {
    deviceId: String(lastWriter.deviceId).slice(0, 80),
    deviceName: String(lastWriter.deviceName || "").slice(0, 60),
    role: lastWriter.role || null,
    at: lastWriter.at || updatedAt || new Date().toISOString(),
    revision, appVersion: lastWriter.appVersion || null
  } : null;
  const checksum = await sha256Hex(canonicalJson(writer
    ? { revision, fragments: entries, lastWriter: writer }
    : { revision, fragments: entries }));
  const manifest = { schema: MANIFEST_SCHEMA, version: FRAGMENT_VERSION, revision,
    updatedAt: updatedAt || new Date().toISOString(), fragments: entries, checksum };
  if (writer) manifest.lastWriter = writer;
  return manifest;
}

const HEX64 = /^[0-9a-f]{64}$/;

export async function validateManifest(manifest) {
  const fail = msg => { throw new Error("Manifesto invalido: " + msg + " Nada foi sobrescrito."); };
  if (!manifest || manifest.schema !== MANIFEST_SCHEMA) fail("schema nao reconhecido.");
  if ((Number(manifest.version) || 0) > FRAGMENT_VERSION)
    fail("versao mais nova (" + manifest.version + "). Actualiza a app antes de sincronizar.");
  if (!Number.isInteger(manifest.revision) || manifest.revision < 1) fail("revisao invalida.");
  if (!Array.isArray(manifest.fragments) || !manifest.fragments.length) fail("sem fragmentos.");
  const keys = new Set(), kinds = {}, paths = new Set();
  manifest.fragments.forEach(e => {
    if (!e || !e.key || !e.kind || !Array.isArray(e.path) || !e.path.length ||
        e.path.some(p => typeof p !== "string" || !p) || !HEX64.test(e.checksum || ""))
      fail("entrada invalida (" + (e && e.key) + ").");
    if (keys.has(e.key)) fail("chave duplicada (" + e.key + ").");
    keys.add(e.key); kinds[e.kind] = (kinds[e.kind] || 0) + 1;
    const pathKey=e.path.join("/");
    if (paths.has(pathKey)) fail("caminho duplicado (" + pathKey + ").");
    paths.add(pathKey);
    if (e.kind === "jogo" && e.key !== "jogo:" + e.key.slice(5)) fail("chave de jogo invalida.");
  });
  REQUIRED_KINDS.forEach(k => {
    if (kinds[k] !== 1) fail("fragmento obrigatorio " + k + " em falta ou duplicado.");
  });
  // posjogo e opcional na leitura (manifestos antigos nao o tem) mas
  // nunca duplicado.
  if ((kinds.posjogo || 0) > 1) fail("fragmento posjogo duplicado.");
  if (!HEX64.test(manifest.checksum || "")) fail("sem checksum.");
  const calc = await sha256Hex(canonicalJson(manifest.lastWriter
    ? { revision: manifest.revision, fragments: manifest.fragments, lastWriter: manifest.lastWriter }
    : { revision: manifest.revision, fragments: manifest.fragments }));
  if (calc !== manifest.checksum) fail("checksum nao bate.");
  return true;
}

// diffFragments(fragments, previousManifest) -> { changed, unchanged, removed }
// removed = entradas do manifesto anterior que ja nao existem (ex.: jogo
// apagado). O ficheiro fica na Drive como orfao; nunca se apaga.
export function diffFragments(fragments, previousManifest) {
  const prev = new Map(((previousManifest && previousManifest.fragments) || [])
    .map(e => [e.key, e]));
  const changed = [], unchanged = [];
  fragments.forEach(f => {
    const old = prev.get(f.key);
    if (old && old.checksum === f.checksum &&
        JSON.stringify(old.path) === JSON.stringify(f.path)) unchanged.push(f);
    else changed.push(f);
  });
  const now = new Set(fragments.map(f => f.key));
  const removed = [...prev.values()].filter(e => !now.has(e.key));
  return { changed, unchanged, removed };
}

// assembleFragments(manifest, fragmentsByKey) -> objecto de base remota com
// o mesmo formato que mergeDriveDatabase consome da base central.
// fragmentsByKey: Map ou objecto simples key -> objecto do ficheiro.
// Qualquer checksum que nao bata lanca erro; quem chama cai para a central
// ou recusa sem sobrescrever.
export async function assembleFragments(manifest, fragmentsByKey, opts) {
  await validateManifest(manifest);
  const get = key => (fragmentsByKey instanceof Map)
    ? fragmentsByKey.get(key) : (fragmentsByKey || {})[key];
  const byKind = {}, games = [];
  const reuseKinds = new Set((opts && opts.reuseKinds) || []);
  const reusedEntries = {};
  for (const entry of manifest.fragments) {
    if (reuseKinds.has(entry.kind) && !get(entry.key)) {
      reusedEntries[entry.kind] = entry; byKind[entry.kind] = {}; continue;
    }
    const frag = get(entry.key);
    if (!frag) throw new Error("Fragmento em falta: " + entry.key + ". Nada foi sobrescrito.");
    if (frag.schema !== FRAGMENT_SCHEMA || frag.kind !== entry.kind || frag.key !== entry.key)
      throw new Error("Fragmento nao corresponde ao manifesto: " + entry.key + ". Nada foi sobrescrito.");
    if ((Number(frag.version) || 0) > FRAGMENT_VERSION)
      throw new Error("Fragmento de versao mais nova: " + entry.key + ". Actualiza a app; nada foi sobrescrito.");
    const calc = await fragmentChecksum(frag.kind, frag.key, frag.data);
    if (calc !== entry.checksum || frag.checksum !== entry.checksum)
      throw new Error("Checksum nao bate no fragmento " + entry.key + ". Nada foi sobrescrito.");
    if (entry.kind === "jogo") {
      const g = frag.data && frag.data.game;
      if (!g || g.id !== entry.key.slice(5) || !Array.isArray(g.events))
        throw new Error("Fragmento de jogo invalido: " + entry.key + ". Nada foi sobrescrito.");
      games.push(clone(g));
    } else {
      byKind[entry.kind] = frag.data || {};
    }
  }
  const meta = byKind.meta || {}, prefs = meta.prefs || {};
  const atletas = clone((byKind.atletas || {}).atletas || {});
  const treinos = clone((byKind.treinos || {}).treinos || []);
  const deletedGames = clone(meta.deletedGames || {});
  const deletedTreinos = clone(meta.deletedTreinos || {});
  const deletedAtletas = clone(meta.deletedAtletas || {});
  const athleteNames = Object.fromEntries(Object.keys(deletedAtletas).map(cipa => {
    const names = new Set([atletas[cipa]?.nome, atletas[cipa]?.nomeCompleto,
      atletas[cipa]?.nomeCurto].filter(Boolean));
    games.forEach(g => {
      (g.events || []).forEach(e => {
        if (String(e.cipa || "") === cipa && e.jogadora) names.add(e.jogadora); });
      Object.values(g.rosters || {}).forEach(r => (r || []).forEach(pl => {
        if (String(pl[2] || "") === cipa && pl[1]) names.add(pl[1]); }));
    });
    return [cipa, [...names]];
  }));
  const posjogo = HandballPostgameSync.applyPostgameDeletions(
    (byKind.posjogo || {}).posjogo || null,
    { deletedGames, deletedAtletas, athleteNames });
  Object.keys(deletedAtletas).forEach(k=>delete atletas[k]);
  // Checksum no mesmo formato da base central, para verifyDatabaseChecksum
  // validar o objecto montado exactamente como valida a central.
  const core = { revision: manifest.revision, current: meta.current || null,
    atletas, games, deletedGames, treinos, deletedTreinos, deletedAtletas };
  const checksum = await sha256Hex(JSON.stringify(core));
  return {
    schema: "handball_muse_database", version: 2, fonteFragmentos: true,
    revision: manifest.revision, checksum, manifestChecksum: manifest.checksum,
    updatedAt: manifest.updatedAt || null,
    lastWriter: manifest.lastWriter || null,
    deviceId: (manifest.lastWriter && manifest.lastWriter.deviceId) || meta.deviceId || null,
    current: meta.current || null,
    minhaEquipa: meta.minhaEquipa || "", equipas: clone(meta.equipas || []),
    atletas, fap: clone((byKind.fap || {}).fap || null),
    fastModeDefault: !!prefs.fastModeDefault,
    focusModeEnabled: prefs.focusModeEnabled===undefined?undefined:!!prefs.focusModeEnabled,
    goalZoneEnabled: !!prefs.goalZoneEnabled,
    playEnabled: !!prefs.playEnabled, plays: clone(prefs.plays || []),
    voiceEnabled: prefs.voiceEnabled === true, prefsUpdatedAt: prefs.prefsUpdatedAt || null,
    photosSenior: prefs.photosSenior !== false, photosYouth: !!prefs.photosYouth,
    dashboardTiles: clone(Array.isArray(prefs.dashboardTiles)?prefs.dashboardTiles:["base","atletas","ultimo-jogo","sincronizacao"]),
    treinos, deletedTreinos, deletedAtletas, games, deletedGames, posjogo,
    _fapIncomplete: !!reusedEntries.fap,
    _reusedFragmentEntries: reusedEntries
  };
}

// Entradas da fila de pendentes (persistida em driveConfig.pendingFragments
// pelo 09b quando uma escrita fragmentada falha). A fila e registo/aviso:
// a correccao nao depende dela, porque cada sincronizacao recalcula o diff
// contra o manifesto que esta na Drive.
export function pendingEntries(fragments, revision, error, queuedAt) {
  const at = queuedAt || new Date().toISOString();
  const msg = String((error && error.message) || error || "falha desconhecida");
  if (!fragments || !fragments.length)
    return [{ key: "fragmentos", path: [], checksum: null, revision, queuedAt: at, error: msg }];
  return fragments.map(f => ({ key: f.key, path: [...(f.path || [])],
    checksum: f.checksum || null, revision, queuedAt: at, error: msg }));
}

export const HandballFragments = Object.freeze({
  FRAGMENT_SCHEMA, MANIFEST_SCHEMA, MANIFEST_NAME, FRAGMENT_VERSION,
  canonicalJson, sha256Hex, fragmentChecksum, contentChecksum, mapLimit,
  centralMirrorDue, backupDue, compactJson, formatSyncTimings, fapIsComplete, fapIsRefPlaceholder,
  backupRetention, orphanRetentionPlan, fapScore, chooseFap, mergeAthlete, buildFragments, buildManifest,
  validateManifest, diffFragments, assembleFragments, pendingEntries
});
