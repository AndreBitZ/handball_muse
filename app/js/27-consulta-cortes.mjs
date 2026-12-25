import { HostedVideoAdapter } from "./00e-adaptadores.mjs?v=v8.122.0";
// handball_muse modulo 27-consulta-cortes.mjs - etapa 7 pos-jogo.
// Modulo PURO: consulta de cortes no iPad por timestamps YouTube,
// filtros premium, Minha seleccao/listas guardadas e sequencia.
// Sem DOM, sem rede, sem MP4 e sem dados de equipas embutidos.
// O CIPA nunca entra nas chaves de filtro mostradas no ecra.

const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
const text = v => String(v || "").trim();
export function consultationFold(value) {
  return text(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
// A GR antiga vinha como texto "12 Nome" sem numero separado. Canonizar
// aqui evita duas opcoes para a mesma atleta (com e sem numero no nome).
export function consultationPerson(person) {
  if (!person) return null;
  let numero = person.numero == null || person.numero === "" ||
    !Number.isFinite(Number(person.numero)) ? null : Number(person.numero);
  let nome = text(person.nome || person.jogadora);
  const leading = nome.match(/^(\d{1,3})\s+(.+)$/);
  if (numero === null && leading) {
    numero = Number(leading[1]); nome = text(leading[2]);
  } else if (numero !== null && leading && Number(leading[1]) === numero) {
    nome = text(leading[2]);
  }
  return nome || numero !== null ? { numero, nome } : null;
}
const personLabel = person => {
  const p = consultationPerson(person);
  return p ? ((p.numero ?? "") + " " + p.nome).trim() : "";
};
// Chave visivel estavel sem CIPA: equipa + numero + nome normalizado.
export function consultationPersonKey(team, person) {
  const p = consultationPerson(person);
  if (!p) return "";
  return [text(team), p.numero ?? "", consultationFold(p.nome)].join("|");
}
const isPairEventClip = clip => clip && clip.kind === "evento" &&
  ((clip.categories || []).includes("roubos") ||
   (clip.categories || []).includes("blocos")) &&
  (/feito/i.test(text(clip.outcome)) || /sofrido/i.test(text(clip.result)));
function teamDisplayName(clip, team) {
  if (team && team === clip.team) return clip.teamName || team;
  if (team && team === clip.defendingTeam)
    return clip.defendingTeamName || team;
  return team || "";
}
// Identidade com equipa explicita. Em cortes antigos de roubo/bloco o
// atleta e quem FEZ (equipa defensora) e a contraparte e quem sofreu
// (equipa atacante); assumir atleta=equipa atacante trocava as duas.
export function consultationClipPeople(clip) {
  if (!clip) return [];
  const pairEvent = isPairEventClip(clip);
  const athleteTeam = text(clip.athleteTeam) ||
    (pairEvent ? clip.defendingTeam : clip.team) || "";
  const counterpartTeam = text(clip.counterpartTeam) ||
    (pairEvent ? clip.team : clip.defendingTeam) || "";
  const people = [];
  const add = (role, person, team) => {
    const canonical = consultationPerson(person);
    if (!canonical) return;
    const teamName = teamDisplayName(clip, team);
    const key = consultationPersonKey(teamName || team, canonical);
    if (!key || people.some(p => p.key === key)) return;
    people.push({ role, person: canonical, team, teamName, key,
      label: personLabel(canonical) + (teamName ? " · " + teamName : "") });
  };
  add("atleta", clip.athlete, athleteTeam);
  add("contraparte", clip.counterpart, counterpartTeam);
  return people;
}
function clipAthleteKeys(clip) {
  return consultationClipPeople(clip).map(p => p.key);
}
export function consultationSevenKey(teamName, seven) {
  const people = (Array.isArray(seven) ? seven : [])
    .map(p => consultationPersonKey(teamName, p)).filter(Boolean).sort();
  return people.length ? text(teamName) + "::" + people.join("::") : "";
}
function clipSevenEntries(clip) {
  const entries = [];
  const attackKey = consultationSevenKey(clip.teamName || clip.team, clip.seven);
  const defenceKey = consultationSevenKey(
    clip.defendingTeamName || clip.defendingTeam, clip.sevenDefesa);
  if (attackKey) entries.push({
    key: attackKey, side: "ataque", teamName: clip.teamName || clip.team || "",
    seven: clip.seven || [], coverage: clip.sevenCoverage || "sem-cobertura",
    expected: clip.sevenExpected?.ataque ?? null
  });
  if (defenceKey && defenceKey !== attackKey) entries.push({
    key: defenceKey, side: "defesa",
    teamName: clip.defendingTeamName || clip.defendingTeam || "",
    seven: clip.sevenDefesa || [], coverage: clip.sevenCoverage || "sem-cobertura",
    expected: clip.sevenExpected?.defesa ?? null
  });
  return entries;
}
const sortedClips = clips => (Array.isArray(clips) ? clips : Object.values(isObj(clips) ? clips : {}))
  .filter(c => c && c.id)
  .sort((a, b) => (Number(a.startSeconds) || 0) - (Number(b.startSeconds) || 0) ||
    String(a.id).localeCompare(String(b.id)));

function countOptions(items) {
  const byKey = new Map();
  items.forEach(item => {
    if (!item || !item.key) return;
    const prev = byKey.get(item.key);
    if (prev) prev.count++;
    else byKey.set(item.key, { ...item, count: 1 });
  });
  return [...byKey.values()].sort((a, b) =>
    b.count - a.count || String(a.label).localeCompare(String(b.label)));
}

// Opcoes reais dos cortes guardados, com contagens. Nada e inventado:
// zona/situacao/sistema/sete sem registo simplesmente nao aparecem.
export function consultationFilterOptions(clipsInput, categories) {
  const clips = sortedClips(clipsInput);
  const athletes = [], zones = [], situations = [], systems = [], sevens = [], plays = [];
  const categoryCounts = {};
  // Contagens por lance unico: posse+evento do mesmo lance nao inflam
  // atleta/zona/categoria; valores de qualquer representacao contam 1x.
  const groups = uniqueConsultationClips(clips);
  const byId = new Map(clips.map(c => [String(c.id), c]));
  groups.forEach(group => {
    const groupClips = [group.clip,
      ...group.duplicateIds.map(id => byId.get(id)).filter(Boolean)];
    const seenAthletes = new Set(), seenZones = new Set(),
      seenSituations = new Set(), seenSystems = new Set(), seenPlays = new Set(),
      seenSevens = new Set(), seenCategories = new Set();
    groupClips.forEach(clip => {
      consultationClipPeople(clip).forEach(person => {
        if (seenAthletes.has(person.key)) return;
        seenAthletes.add(person.key);
        athletes.push({ key: person.key, label: person.label });
      });
      if (text(clip.zone) && !seenZones.has(text(clip.zone))) {
        seenZones.add(text(clip.zone));
        zones.push({ key: text(clip.zone), label: text(clip.zone) });
      }
      if (text(clip.situation) && !seenSituations.has(text(clip.situation))) {
        seenSituations.add(text(clip.situation));
        situations.push({ key: text(clip.situation), label: text(clip.situation) });
      }
      if (text(clip.system) && !seenSystems.has(text(clip.system))) {
        seenSystems.add(text(clip.system));
        systems.push({ key: text(clip.system), label: text(clip.system) });
      }
      clipSevenEntries(clip).forEach(entry => {
        if (seenSevens.has(entry.key)) return;
        seenSevens.add(entry.key);
        const names = entry.seven.map(personLabel).filter(Boolean).join(" · ");
        const exact = entry.expected != null &&
          entry.seven.length === entry.expected && entry.coverage === "exacto";
        sevens.push({
          key: entry.key,
          label: (entry.teamName || "Equipa") + " · " + entry.side + " · " +
            entry.seven.length + "/" + (entry.expected ?? "?") +
            (exact ? " exacto" : " parcial") +
            (names ? " — " + names : "")
        });
      });
      const playKey = clip.playId ? clip.playId + "|" + (clip.playVariantId || "")
        : (clip.playLabel ? "legado|" + clip.playLabel : "");
      if (playKey && !seenPlays.has(playKey)) {
        seenPlays.add(playKey);
        plays.push({ key: playKey, label: (clip.playLabel || clip.playId) +
          (clip.playTeam ? " · " + clip.playTeam : "") });
      }
      (clip.categories || []).forEach(key => seenCategories.add(key));
    });
    seenCategories.forEach(key => {
      categoryCounts[key] = (categoryCounts[key] || 0) + 1;
    });
  });
  return {
    total: clips.length,
    uniqueTotal: groups.length,
    categories: (categories || []).map(cat => ({
      key: cat.key, label: cat.label, count: categoryCounts[cat.key] || 0
    })),
    athletes: countOptions(athletes),
    zones: countOptions(zones),
    situations: countOptions(situations),
    systems: countOptions(systems),
    plays: countOptions(plays),
    sevens: countOptions(sevens)
  };
}

export function isSupportedConsultationClip(clip) {
  return !!clip && clip.supported !== false &&
    ["proposto", "confirmado", "rejeitado"].includes(clip.status) &&
    ["posse", "evento", "sequencia"].includes(clip.kind) &&
    Number.isFinite(Number(clip.startSeconds)) &&
    Number.isFinite(Number(clip.endSeconds)) &&
    Number(clip.endSeconds) > Number(clip.startSeconds);
}
export function filterConsultationClips(clipsInput, filters, selectionIds) {
  const f = isObj(filters) ? filters : {};
  const selected = new Set(Array.isArray(selectionIds) ? selectionIds.map(String) : []);
  const search = consultationFold(f.search);
  return sortedClips(clipsInput).filter(clip => {
    const status = text(f.status) || "ativos";
    if (status === "ativos" && !isSupportedConsultationClip(clip)) return false;
    if (status === "ativos" ? clip.status === "rejeitado" :
      status !== "todos" && clip.status !== status) return false;
    if (f.category && !(clip.categories || []).includes(f.category)) return false;
    if (f.team && clip.team !== f.team && clip.defendingTeam !== f.team) return false;
    if (f.athlete && !clipAthleteKeys(clip).includes(f.athlete)) return false;
    if (f.zone && text(clip.zone) !== f.zone) return false;
    if (f.situation && text(clip.situation) !== f.situation) return false;
    if (f.system && text(clip.system) !== f.system) return false;
    if (f.play) {
      const playKey = clip.playId ? clip.playId + "|" + (clip.playVariantId || "")
        : (clip.playLabel ? "legado|" + clip.playLabel : "");
      if (playKey !== f.play) return false;
    }
    if (f.seven && !clipSevenEntries(clip).some(e => e.key === f.seven)) return false;
    if (f.onlySelection && !selected.has(String(clip.id))) return false;
    if (search) {
      const haystack = consultationFold([
        clip.label, clip.teamName, clip.defendingTeamName,
        personLabel(clip.athlete), personLabel(clip.counterpart),
        clip.outcome, clip.result, clip.type, clip.zone, clip.situation,
        clip.system, clip.playLabel, clip.playTeam, clip.playPhase,
        clip.playSystem, (clip.categories || []).join(" ")
      ].join(" "));
      if (!search.split(" ").every(word => haystack.includes(word))) return false;
    }
    return true;
  });
}

const clipEventIds = clip => [...new Set([
  ...(Array.isArray(clip?.eventIds) ? clip.eventIds : []),
  clip?.eventId
].map(v => text(v)).filter(Boolean))];
const isSubset = (small, big) => small.length > 0 &&
  small.every(id => big.includes(id));
// Posse, sequencia 7m e evento terminal podem descrever o MESMO lance.
// Sao duplicados quando um conjunto de eventos contem o outro (ou o
// evento principal e o mesmo); eventos distintos da mesma posse, por
// exemplo remate defendido e recarga, continuam lances separados.
export function consultationClipsSamePlay(a, b) {
  if (!a || !b) return false;
  if (a.id && a.id === b.id) return true;
  const ae = clipEventIds(a), be = clipEventIds(b);
  if (ae.length && be.length && (isSubset(ae, be) || isSubset(be, ae)))
    return true;
  if (a.eventId && b.eventId && a.eventId === b.eventId) return true;
  if (a.possessionId && a.possessionId === b.possessionId &&
      (a.kind === "posse" || b.kind === "posse")) return true;
  return !ae.length && !be.length && a.possessionId &&
    a.possessionId === b.possessionId &&
    Number(a.eventGameSecond) === Number(b.eventGameSecond);
}
const representativeRank = clip => [
  clip.status === "confirmado" ? 3 : clip.status === "proposto" ? 2 : 1,
  clip.kind === "posse" ? 3 : clip.kind === "sequencia" ? 2 : 1,
  clipEventIds(clip).length,
  Math.max(0, (Number(clip.endSeconds) || 0) - (Number(clip.startSeconds) || 0))
];
const betterRepresentative = (a, b) => {
  const ar = representativeRank(a), br = representativeRank(b);
  for (let i = 0; i < ar.length; i++)
    if (ar[i] !== br[i]) return ar[i] > br[i];
  return String(a.id).localeCompare(String(b.id)) < 0;
};
// Um representante por lance, na posicao da primeira ocorrencia. A ordem
// de entrada manda (lista filtrada ordenada ou ordem guardada da lista).
export function uniqueConsultationClips(clipsInput) {
  const input = Array.isArray(clipsInput) ? clipsInput : sortedClips(clipsInput);
  const groups = [];
  const byEvent = new Map(), byPossession = new Map(), byId = new Map();
  const indexGroup = (group, clip) => {
    byId.set(String(clip.id), group);
    clipEventIds(clip).forEach(id => {
      if (!byEvent.has(id)) byEvent.set(id, new Set());
      byEvent.get(id).add(group);
    });
    if (clip.possessionId) {
      if (!byPossession.has(clip.possessionId)) byPossession.set(clip.possessionId, new Set());
      byPossession.get(clip.possessionId).add(group);
    }
  };
  input.filter(c => c && c.id).forEach(clip => {
    const candidates = new Set();
    if (byId.has(String(clip.id))) candidates.add(byId.get(String(clip.id)));
    clipEventIds(clip).forEach(id =>
      (byEvent.get(id) || []).forEach(group => candidates.add(group)));
    if (clip.possessionId)
      (byPossession.get(clip.possessionId) || []).forEach(group => candidates.add(group));
    let group = [...candidates].find(g =>
      g.clips.some(other => consultationClipsSamePlay(other, clip)));
    if (!group) { group = { clips: [] }; groups.push(group); }
    group.clips.push(clip);
    indexGroup(group, clip);
  });
  return groups.map(group => {
    const representative = group.clips.reduce((best, clip) =>
      betterRepresentative(clip, best) ? clip : best, group.clips[0]);
    return { clip: representative,
      duplicateIds: group.clips.filter(c => c.id !== representative.id)
        .map(c => String(c.id)),
      clips: group.clips };
  });
}
export function consultationSummary(clipsInput) {
  const clips = Array.isArray(clipsInput) ? clipsInput : sortedClips(clipsInput);
  const unique = uniqueConsultationClips(clips);
  const reps = unique.map(g => g.clip);
  // Duracao da sequencia = uniao das janelas dos representantes; janelas
  // distintas sobrepostas nao contam duas vezes.
  const windows = reps.map(c => [Number(c.startSeconds) || 0,
      Math.max(Number(c.startSeconds) || 0, Number(c.endSeconds) || 0)])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let duration = 0;
  /** @type {any} */ let openStart = null;
  /** @type {any} */ let openEnd = null;
  windows.forEach(([start, end]) => {
    if (openStart === null) { openStart = start; openEnd = end; return; }
    if (start <= openEnd) openEnd = Math.max(openEnd, end);
    else { duration += openEnd - openStart; openStart = start; openEnd = end; }
  });
  if (openStart !== null) duration += openEnd - openStart;
  const xgClips = reps.filter(c => c.xg != null && Number.isFinite(Number(c.xg)));
  return {
    total: clips.length,
    uniqueTotal: reps.length,
    duplicateTotal: clips.length - reps.length,
    durationSeconds: Math.round(duration),
    proposed: clips.filter(c => c.status === "proposto").length,
    confirmed: clips.filter(c => c.status === "confirmado").length,
    rejected: clips.filter(c => c.status === "rejeitado").length,
    unsupported: clips.filter(c => !isSupportedConsultationClip(c)).length,
    xg: Math.round(xgClips.reduce((n, c) => n + Number(c.xg), 0) * 1000) / 1000,
    xgShots: xgClips.reduce((n, c) => n + (Number(c.xgShots) || 0), 0)
  };
}

export function toggleConsultationSelection(selectionIds, clipId) {
  const ids = [...new Set((Array.isArray(selectionIds) ? selectionIds : [])
    .map(String).filter(Boolean))];
  const id = String(clipId || "");
  if (!id) return ids;
  return ids.includes(id) ? ids.filter(v => v !== id) : [...ids, id];
}

// Ordem guardada da seleccao manda. Corte apagado/rejeitado nao entra na
// sequencia e e contado, nunca substituido por outro inventado. Posse +
// evento do mesmo lance entram uma so vez.
export function selectionConsultationClips(clipsInput, selection) {
  const byId = new Map(sortedClips(clipsInput).map(c => [String(c.id), c]));
  const ids = [...new Set(((selection && selection.clipIds) || []).map(String))];
  const found = [], missingIds = [], rejectedIds = [];
  ids.forEach(id => {
    const clip = byId.get(id);
    if (!clip) missingIds.push(id);
    else if (clip.status === "rejeitado" || !isSupportedConsultationClip(clip)) rejectedIds.push(id);
    else found.push(clip);
  });
  const unique = uniqueConsultationClips(found);
  return { clips: unique.map(g => g.clip), missingIds, rejectedIds,
    duplicateIds: unique.flatMap(g => g.duplicateIds), totalIds: ids.length };
}

// Fila de reproducao: rejeitados fora, lance unico e indice resolvido
// pelo ID pedido (nunca pela posicao na lista visivel, que pode incluir
// rejeitados/duplicados antes do corte tocado).
export function consultationPlaybackQueue(clipsInput, startClipId) {
  const active = (Array.isArray(clipsInput) ? clipsInput : sortedClips(clipsInput))
    .filter(c => isSupportedConsultationClip(c) && c.status !== "rejeitado");
  const unique = uniqueConsultationClips(active);
  const queue = unique.map(g => g.clip);
  let index = 0;
  if (startClipId) {
    const wanted = String(startClipId);
    const found = unique.findIndex(g => String(g.clip.id) === wanted ||
      g.duplicateIds.includes(wanted));
    if (found >= 0) index = found;
  }
  return { queue, index,
    duplicateIds: unique.flatMap(g => g.duplicateIds) };
}

export function hostedVideoEmbedUrl(videoId, startSeconds, options) {
  return HostedVideoAdapter.embedUrl(text(videoId), startSeconds,
    isObj(options) ? options : {});
}

// Decide a sequencia a partir do tempo reportado pelo player YouTube.
// Sem tempo reportado nao avanca sozinho: o utilizador usa Seguinte.
export function consultationSequenceAdvance(queue, index, currentTime) {
  const clips = Array.isArray(queue) ? queue : [];
  const i = Math.max(0, Math.min(clips.length - 1, Number(index) || 0));
  const clip = clips[i];
  if (!clip) return { action: "done", index: 0, clip: null };
  const now = Number(currentTime);
  if (!Number.isFinite(now)) return { action: "wait", index: i, clip };
  const end = Number(clip.endSeconds);
  if (!Number.isFinite(end) || now < end - 0.25)
    return { action: "wait", index: i, clip };
  if (i + 1 >= clips.length) return { action: "done", index: i, clip };
  return { action: "next", index: i + 1, clip: clips[i + 1] };
}

// Mensagens do player nao trazem epoch: uma mensagem atrasada do corte
// anterior pode chegar depois de Anterior/seek e parecer o fim do corte
// novo. So arma o avanco automatico depois de ver o relogio do player
// dentro da janela nova a uma velocidade compativel com o tempo real
// desde o seek; mensagens futuras/atrasadas sao ignoradas.
export function consultationSequenceMessageDecision(state, currentTime, receivedAt) {
  const queue = Array.isArray(state?.queue) ? state.queue : [];
  const index = Math.max(0, Math.min(queue.length - 1, Number(state?.index) || 0));
  const clip = queue[index];
  if (!clip || !state?.playing)
    return { action: "wait", index, clip: clip || null, seekArmed: false };
  if (state.lastAdvanceId === clip.id)
    return { action: "wait", index, clip, seekArmed: !!state.seekArmed };
  const now = Number(currentTime);
  if (!Number.isFinite(now))
    return { action: "wait", index, clip, seekArmed: !!state.seekArmed };
  const start = Number(clip.startSeconds) || 0;
  const end = Number(clip.endSeconds);
  let seekArmed = !!state.seekArmed;
  if (!seekArmed) {
    const issuedAt = Number(state.seekIssuedAt);
    const received = Number(receivedAt);
    const elapsed = Number.isFinite(issuedAt) && Number.isFinite(received)
      ? Math.max(0, (received - issuedAt) / 1000) : 0;
    // 900 ms de graca para a mensagem antiga escoar e tecto de velocidade:
    // a 1x o player nao pode estar alem de inicio+decorrido+folga.
    if (elapsed < 0.9 || now < start - 1.5 ||
        now > start + elapsed + 2.5)
      return { action: "wait", index, clip, seekArmed: false };
    seekArmed = true;
  }
  if (!Number.isFinite(end) || now < end - 0.25)
    return { action: seekArmed && !state.seekArmed ? "arm" : "wait",
      index, clip, seekArmed };
  if (index + 1 >= queue.length)
    return { action: "done", index, clip, seekArmed };
  return { action: "next", index: index + 1, clip: queue[index + 1], seekArmed };
}

export const HandballClipConsultation = Object.freeze({
  consultationFold, consultationPerson, consultationPersonKey,
  consultationClipPeople, consultationSevenKey,
  consultationFilterOptions, filterConsultationClips, isSupportedConsultationClip,
  consultationClipsSamePlay, uniqueConsultationClips, consultationSummary,
  toggleConsultationSelection, selectionConsultationClips,
  consultationPlaybackQueue, hostedVideoEmbedUrl, consultationSequenceAdvance,
  consultationSequenceMessageDecision
});
