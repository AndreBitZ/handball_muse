// handball_muse modulo 22-posjogo-sync.mjs - etapa 2 pos-jogo.
// Modulo PURO: contrato de metadados pos-jogo (video/timestamps/cortes
// futuros), fusao por ID com tombstones e ambito de escrita por papel.
// Sem DOM, sem rede, sem dados de equipas, sem cortes ainda (etapa 3+).
//
// Regras (decisoes 20-21 dez 2026):
// - iPad Ao vivo escreve jogos/eventos/atletas/treinos/meta/FAP.
// - Mac Pos-jogo devolve SO metadados pos-jogo (fragmento "posjogo"):
//   link YouTube nao listado, offsets por parte e, no futuro, timestamps
//   de cortes por ID. O video nunca vai para a Drive; MP4 local fica no
//   aparelho (referencia local nunca sincroniza).
// - Fusão por ID de corte: o mesmo corte editado nos dois aparelhos fica
//   uma vez (vence o updatedAt mais recente); tombstone apaga e nao
//   ressuscita a partir de copia antiga.

const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
const iso = v => (typeof v === "string" && v ? v : null);
const numOrNull = v => (Number.isFinite(Number(v)) ? Number(v) : null);

export function sanitizePostgameVideoUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return "";
    // Links de ficheiro local/Drive nunca sao metadado sincronizavel.
    if (/drive\.google\.com|docs\.google\.com/i.test(u.hostname)) return "";
    return u.toString();
  } catch (e) { return ""; }
}

function normalizeClip(raw, gameId) {
  if (!isObj(raw) || !raw.id) return null;
  const start = numOrNull(raw.startSeconds), end = numOrNull(raw.endSeconds);
  return {
    id: String(raw.id).slice(0, 80),
    gameId: String(raw.gameId || gameId || "").slice(0, 80),
    eventId: raw.eventId ? String(raw.eventId).slice(0, 80) : null,
    startSeconds: start === null ? null : Math.max(0, Math.round(start)),
    endSeconds: end === null ? null : Math.max(0, Math.round(end)),
    label: String(raw.label || "").slice(0, 120),
    status: ["proposto", "confirmado", "rejeitado"].includes(raw.status) ? raw.status : "proposto",
    updatedAt: iso(raw.updatedAt),
    updatedByRole: raw.updatedByRole === "postgame" ? "postgame"
      : raw.updatedByRole === "live" ? "live" : null
  };
}

function normalizeGameMeta(raw) {
  const g = isObj(raw) ? raw : {};
  const clips = {};
  Object.values(isObj(g.clips) ? g.clips : {}).forEach(c => {
    const n = normalizeClip(c, g.gameId);
    if (n) clips[n.id] = n;
  });
  const deletedClips = {};
  Object.entries(isObj(g.deletedClips) ? g.deletedClips : {}).forEach(([id, when]) => {
    if (id && iso(when)) deletedClips[String(id).slice(0, 80)] = when;
  });
  // Tombstone manda sobre copia antiga do mesmo corte.
  Object.entries(deletedClips).forEach(([id, when]) => {
    if (clips[id] && String(clips[id].updatedAt || "") <= when) delete clips[id];
  });
  const off = isObj(g.videoOffsets) ? g.videoOffsets : {};
  return {
    videoUrl: sanitizePostgameVideoUrl(g.videoUrl),
    videoOffsets: {
      1: Math.max(0, Math.round(numOrNull(off[1]) || 0)),
      2: Math.max(0, Math.round(numOrNull(off[2]) || 0))
    },
    clips, deletedClips,
    updatedAt: iso(g.updatedAt)
  };
}

export function normalizePostgameMetadata(input) {
  const games = {};
  Object.entries(isObj(input && input.games) ? input.games : {}).forEach(([gameId, raw]) => {
    if (!gameId) return;
    games[String(gameId).slice(0, 80)] = normalizeGameMeta(raw);
  });
  const deletedGames = {};
  Object.entries(isObj(input && input.deletedGames) ? input.deletedGames : {}).forEach(([id, when]) => {
    if (id && iso(when)) deletedGames[String(id).slice(0, 80)] = when;
  });
  Object.entries(deletedGames).forEach(([id, when]) => {
    if (games[id] && String(games[id].updatedAt || "") <= when) delete games[id];
  });
  return { version: 1, games, deletedGames };
}

export function emptyPostgameMetadata() {
  return { version: 1, games: {}, deletedGames: {} };
}

// Semeia metadados a partir do legado dentro do jogo (videoUrl/offsets),
// sem inventar cortes. updatedAt = o do jogo, deterministico: semear duas
// vezes da o mesmo fragmento (segunda sync continua 0 fragmentos).
export function seedPostgameFromGames(metadata, games) {
  const out = normalizePostgameMetadata(metadata);
  (games || []).forEach(g => {
    if (!g || !g.id || out.games[g.id] || out.deletedGames[g.id]) return;
    const url = sanitizePostgameVideoUrl(g.videoUrl);
    const off = isObj(g.videoOffsets) ? g.videoOffsets : {};
    const o1 = Math.max(0, Math.round(numOrNull(off[1]) ?? numOrNull(g.videoOffsetSeconds) ?? 0));
    const o2 = Math.max(0, Math.round(numOrNull(off[2]) ?? o1));
    if (!url && !o1 && !o2) return;
    out.games[g.id] = normalizeGameMeta({
      videoUrl: url, videoOffsets: { 1: o1, 2: o2 },
      clips: {}, deletedClips: {}, updatedAt: iso(g.updatedAt)
    });
  });
  return out;
}

function mergeGameMeta(local, remote) {
  const a = normalizeGameMeta(local), b = normalizeGameMeta(remote);
  const newer = String(b.updatedAt || "") > String(a.updatedAt || "") ? b : a;
  const older = newer === b ? a : b;
  const deletedClips = { ...a.deletedClips };
  Object.entries(b.deletedClips).forEach(([id, when]) => {
    if (!deletedClips[id] || when > deletedClips[id]) deletedClips[id] = when;
  });
  const clips = {};
  [...Object.values(a.clips), ...Object.values(b.clips)].forEach(c => {
    const prev = clips[c.id];
    if (!prev || String(c.updatedAt || "") > String(prev.updatedAt || "")) clips[c.id] = clone(c);
  });
  Object.entries(deletedClips).forEach(([id, when]) => {
    if (clips[id] && String(clips[id].updatedAt || "") <= when) delete clips[id];
  });
  return {
    // Video/offsets: vence a edicao mais recente; lacuna nao apaga o outro.
    videoUrl: newer.videoUrl || older.videoUrl || "",
    videoOffsets: (newer.videoUrl || newer.videoOffsets[1] || newer.videoOffsets[2])
      ? { ...newer.videoOffsets } : { ...older.videoOffsets },
    clips, deletedClips,
    updatedAt: [a.updatedAt, b.updatedAt].filter(Boolean).sort().pop() || null
  };
}

export function mergePostgameMetadata(local, remote) {
  const a = normalizePostgameMetadata(local), b = normalizePostgameMetadata(remote);
  const deletedGames = { ...a.deletedGames };
  Object.entries(b.deletedGames).forEach(([id, when]) => {
    if (!deletedGames[id] || when > deletedGames[id]) deletedGames[id] = when;
  });
  const games = {};
  [...Object.keys(a.games), ...Object.keys(b.games)].forEach(id => {
    if (games[id]) return;
    games[id] = mergeGameMeta(a.games[id], b.games[id]);
  });
  Object.entries(deletedGames).forEach(([id, when]) => {
    if (games[id] && String(games[id].updatedAt || "") <= when) delete games[id];
  });
  return { version: 1, games, deletedGames };
}

export function postgameSummary(metadata) {
  const m = normalizePostgameMetadata(metadata);
  const gameIds = Object.keys(m.games);
  return {
    games: gameIds.length,
    withVideo: gameIds.filter(id => m.games[id].videoUrl).length,
    clips: gameIds.reduce((n, id) => n + Object.keys(m.games[id].clips).length, 0),
    deletedClips: gameIds.reduce((n, id) => n + Object.keys(m.games[id].deletedClips).length, 0)
  };
}
export function postgameSummaryText(metadata) {
  const s = postgameSummary(metadata);
  return s.games + " jogo(s) com metadados pós-jogo · " + s.withVideo +
    " com vídeo ligado · " + s.clips + " corte(s) registado(s)";
}

// Ambito de escrita por papel. "meta" e partilhado so para preferencias;
// tombstones/equipas dentro do meta continuam proibidos no Mac (ver
// assessRoleWrite). Tudo o resto e do iPad.
export const POSTGAME_WRITABLE_KINDS = Object.freeze(["posjogo", "meta"]);
export function roleWriteScopeText(role) {
  if (role === "postgame")
    return "Este aparelho (Mac) só devolve metadados pós-jogo: link de vídeo, offsets e timestamps de cortes. Jogos, eventos, atletas e treinos são escritos no iPad.";
  if (role === "live")
    return "Este aparelho (iPad) escreve jogos, eventos, atletas, treinos e metadados pós-jogo.";
  return "Papel por escolher: sem âmbito de escrita definido.";
}

const KIND_LABELS = {
  jogo: "jogos/eventos", atletas: "atletas", treinos: "treinos",
  fap: "dados FAP", meta: "preferências/apagamentos", posjogo: "metadados pós-jogo"
};

// baseline: {key: checksum} da ultima sincronizacao deste aparelho, ou
// null. localFragments: [{key,kind,checksum}] do estado local actual.
// Sem baseline (primeira sync/upgrade) nao se bloqueia por diff: quem
// chama usa a heuristica de edicoes locais mais recentes que o remoto.
export function changedFragmentKeys(baseline, localFragments) {
  if (!baseline || typeof baseline !== "object") return null;
  const now = new Map((localFragments || []).map(f => [f.key, f]));
  const changed = [];
  now.forEach((f, key) => { if (baseline[key] !== f.checksum) changed.push(f); });
  Object.keys(baseline).forEach(key => {
    if (!now.has(key)) changed.push({ key, kind: key.split(":")[0], checksum: null, removed: true });
  });
  return changed;
}

function newTombstones(local, remote) {
  const out = [];
  ["deletedGames", "deletedTreinos", "deletedAtletas"].forEach(field => {
    Object.entries((local && local[field]) || {}).forEach(([id, when]) => {
      const r = remote && remote[field] && remote[field][id];
      if (!r || String(when) > String(r)) out.push(field + ":" + id);
    });
  });
  return out;
}

// Avalia se este aparelho pode gravar o que mudou localmente.
// Entradas: role, baseline, localFragments, localStore, remoteStore.
export function assessRoleWrite(input) {
  const o = input || {};
  const role = o.role === "postgame" ? "postgame" : o.role === "live" ? "live" : null;
  const blockers = [], warnings = [];
  if (!role) {
    blockers.push("Papel deste aparelho por escolher: sem âmbito de escrita, nada é gravado.");
    return { ok: false, blockers, warnings, changed: [] };
  }
  if (role === "live") return { ok: true, blockers, warnings, changed: [] };
  const changed = changedFragmentKeys(o.baseline, o.localFragments);
  if (changed) {
    const forbidden = changed.filter(f => !POSTGAME_WRITABLE_KINDS.includes(f.kind));
    if (forbidden.length) {
      const kinds = [...new Set(forbidden.map(f => KIND_LABELS[f.kind] || f.kind))].join(", ");
      blockers.push("Âmbito de escrita do Mac: alteraste " + kinds +
        " neste aparelho (" + forbidden.map(f => f.key).join(", ") +
        "). No Pós-jogo só se devolvem metadados de vídeo/cortes; jogos, eventos, atletas e treinos escrevem-se no iPad (Ao vivo). Nada foi gravado. Sincroniza no iPad ou desfaz a alteração aqui.");
    }
  }
  const tombs = newTombstones(o.localStore, o.remoteStore);
  if (tombs.length)
    blockers.push("Âmbito de escrita do Mac: apagamentos marcados neste aparelho (" +
      tombs.join(", ") + ") não são devolvidos pelo Pós-jogo. Apaga no iPad (Ao vivo). Nada foi gravado.");
  const localTeam = String((o.localStore && o.localStore.minhaEquipa) || "");
  const remoteTeam = String((o.remoteStore && o.remoteStore.minhaEquipa) || "");
  if (o.remoteStore && localTeam && remoteTeam && localTeam !== remoteTeam)
    blockers.push("Âmbito de escrita do Mac: a minha equipa foi mudada neste aparelho (" +
      localTeam + " ≠ " + remoteTeam + " na Drive). Muda no iPad. Nada foi gravado.");
  return { ok: blockers.length === 0, blockers, warnings, changed: changed || [] };
}

// Heuristica sem baseline: edicoes locais que o remoto nao tem (jogo/evento
// novo ou mais recente que a copia da Drive). Copia local antiga (Drive
// mais nova) nao conta: e adopcao, nao edicao do Mac.
export function localEditsBeyondRemote(localStore, remoteStore) {
  const edits = [];
  const remoteGames = new Map(((remoteStore && remoteStore.games) || []).map(g => [g && g.id, g]));
  ((localStore && localStore.games) || []).forEach(g => {
    if (!g || !g.id || g.teste) return;
    const r = remoteGames.get(g.id);
    if (!r) { if ((g.events || []).length || g.finished) edits.push("jogo:" + g.id); return; }
    const remoteEventIds = new Set((r.events || []).map(e => e && e.id).filter(Boolean));
    const newEvents = (g.events || []).filter(e => e && e.id && !remoteEventIds.has(e.id));
    if (newEvents.length && String(g.updatedAt || "") >= String(r.updatedAt || ""))
      edits.push("jogo:" + g.id + " (" + newEvents.length + " evento(s) novo(s))");
    else if (String(g.updatedAt || "") > String(r.updatedAt || "") &&
      (g.events || []).length !== (r.events || []).length)
      edits.push("jogo:" + g.id);
    const deletedIds = new Set(g.deletedEventIds || []);
    const remoteDeleted = new Set(r.deletedEventIds || []);
    if ([...deletedIds].some(id => !remoteDeleted.has(id))) edits.push("jogo:" + g.id + " (evento apagado)");
  });
  const remoteTreinos = new Map(((remoteStore && remoteStore.treinos) || []).map(t => [t && t.id, t]));
  ((localStore && localStore.treinos) || []).forEach(t => {
    if (!t || !t.id) return;
    const r = remoteTreinos.get(t.id);
    if (!r || String(t.updatedAt || "") > String(r.updatedAt || "")) edits.push("treinos:" + t.id);
  });
  return [...new Set(edits)];
}

export const HandballPostgameSync = Object.freeze({
  sanitizePostgameVideoUrl, normalizePostgameMetadata, emptyPostgameMetadata,
  seedPostgameFromGames, mergePostgameMetadata, postgameSummary,
  postgameSummaryText, POSTGAME_WRITABLE_KINDS, roleWriteScopeText,
  changedFragmentKeys, assessRoleWrite, localEditsBeyondRemote
});
