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
const personLabel = person => person
  ? ((person.numero ?? "") + " " + text(person.nome)).trim() : "";
// Chave visivel estavel sem CIPA: equipa + numero + nome normalizado.
export function consultationPersonKey(team, person) {
  if (!person || (!text(person.nome) && person.numero == null)) return "";
  return [text(team), person.numero ?? "", consultationFold(person.nome)].join("|");
}
function clipAthleteKeys(clip) {
  const keys = [];
  const athleteTeam = clip.teamName || clip.team || "";
  const counterpartTeam = clip.defendingTeamName || clip.defendingTeam || "";
  const a = consultationPersonKey(athleteTeam, clip.athlete);
  const c = consultationPersonKey(counterpartTeam, clip.counterpart);
  if (a) keys.push(a);
  if (c && c !== a) keys.push(c);
  return keys;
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
    seven: clip.seven || [], coverage: clip.sevenCoverage || "sem-cobertura"
  });
  if (defenceKey && defenceKey !== attackKey) entries.push({
    key: defenceKey, side: "defesa",
    teamName: clip.defendingTeamName || clip.defendingTeam || "",
    seven: clip.sevenDefesa || [], coverage: clip.sevenCoverage || "sem-cobertura"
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
  const athletes = [], zones = [], situations = [], systems = [], sevens = [];
  clips.forEach(clip => {
    if (clip.athlete) athletes.push({
      key: consultationPersonKey(clip.teamName || clip.team, clip.athlete),
      label: personLabel(clip.athlete) +
        (clip.teamName ? " · " + clip.teamName : "")
    });
    if (clip.counterpart) athletes.push({
      key: consultationPersonKey(
        clip.defendingTeamName || clip.defendingTeam, clip.counterpart),
      label: personLabel(clip.counterpart) +
        (clip.defendingTeamName ? " · " + clip.defendingTeamName : "")
    });
    if (text(clip.zone)) zones.push({ key: text(clip.zone), label: text(clip.zone) });
    if (text(clip.situation))
      situations.push({ key: text(clip.situation), label: text(clip.situation) });
    if (text(clip.system)) systems.push({ key: text(clip.system), label: text(clip.system) });
    clipSevenEntries(clip).forEach(entry => {
      const names = entry.seven.map(personLabel).filter(Boolean).join(" · ");
      const exact = entry.seven.length === 7 && entry.coverage === "exacto";
      sevens.push({
        key: entry.key,
        label: (entry.teamName || "Equipa") + " · " + entry.side + " · " +
          entry.seven.length + "/7" + (exact ? " exacto" : " parcial") +
          (names ? " — " + names : "")
      });
    });
  });
  const categoryCounts = {};
  clips.forEach(clip => (clip.categories || []).forEach(key => {
    categoryCounts[key] = (categoryCounts[key] || 0) + 1;
  }));
  return {
    total: clips.length,
    categories: (categories || []).map(cat => ({
      key: cat.key, label: cat.label, count: categoryCounts[cat.key] || 0
    })),
    athletes: countOptions(athletes),
    zones: countOptions(zones),
    situations: countOptions(situations),
    systems: countOptions(systems),
    sevens: countOptions(sevens)
  };
}

export function filterConsultationClips(clipsInput, filters, selectionIds) {
  const f = isObj(filters) ? filters : {};
  const selected = new Set(Array.isArray(selectionIds) ? selectionIds.map(String) : []);
  const search = consultationFold(f.search);
  return sortedClips(clipsInput).filter(clip => {
    const status = text(f.status) || "ativos";
    if (status === "ativos" ? clip.status === "rejeitado" :
      status !== "todos" && clip.status !== status) return false;
    if (f.category && !(clip.categories || []).includes(f.category)) return false;
    if (f.team && clip.team !== f.team && clip.defendingTeam !== f.team) return false;
    if (f.athlete && !clipAthleteKeys(clip).includes(f.athlete)) return false;
    if (f.zone && text(clip.zone) !== f.zone) return false;
    if (f.situation && text(clip.situation) !== f.situation) return false;
    if (f.system && text(clip.system) !== f.system) return false;
    if (f.seven && !clipSevenEntries(clip).some(e => e.key === f.seven)) return false;
    if (f.onlySelection && !selected.has(String(clip.id))) return false;
    if (search) {
      const haystack = consultationFold([
        clip.label, clip.teamName, clip.defendingTeamName,
        personLabel(clip.athlete), personLabel(clip.counterpart),
        clip.outcome, clip.result, clip.type, clip.zone, clip.situation,
        clip.system, (clip.categories || []).join(" ")
      ].join(" "));
      if (!search.split(" ").every(word => haystack.includes(word))) return false;
    }
    return true;
  });
}

export function consultationSummary(clipsInput) {
  const clips = sortedClips(clipsInput);
  const duration = clips.reduce((n, c) =>
    n + Math.max(0, (Number(c.endSeconds) || 0) - (Number(c.startSeconds) || 0)), 0);
  const xgClips = clips.filter(c => c.xg != null && Number.isFinite(Number(c.xg)));
  return {
    total: clips.length,
    durationSeconds: Math.round(duration),
    proposed: clips.filter(c => c.status === "proposto").length,
    confirmed: clips.filter(c => c.status === "confirmado").length,
    rejected: clips.filter(c => c.status === "rejeitado").length,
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
// sequencia e e contado, nunca substituido por outro inventado.
export function selectionConsultationClips(clipsInput, selection) {
  const byId = new Map(sortedClips(clipsInput).map(c => [String(c.id), c]));
  const ids = [...new Set(((selection && selection.clipIds) || []).map(String))];
  const clips = [], missingIds = [], rejectedIds = [];
  ids.forEach(id => {
    const clip = byId.get(id);
    if (!clip) missingIds.push(id);
    else if (clip.status === "rejeitado") rejectedIds.push(id);
    else clips.push(clip);
  });
  return { clips, missingIds, rejectedIds, totalIds: ids.length };
}

export function youtubeEmbedUrl(videoId, startSeconds, options) {
  const id = text(videoId);
  if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) return "";
  const o = isObj(options) ? options : {};
  const u = new URL("https://www.youtube-nocookie.com/embed/" + id);
  u.searchParams.set("enablejsapi", "1");
  u.searchParams.set("playsinline", "1");
  u.searchParams.set("rel", "0");
  u.searchParams.set("start", String(Math.max(0, Math.round(Number(startSeconds) || 0))));
  if (o.autoplay) u.searchParams.set("autoplay", "1");
  if (o.origin && /^https?:\/\/[^/]+$/.test(String(o.origin)))
    u.searchParams.set("origin", String(o.origin));
  return u.toString();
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

export const HandballClipConsultation = Object.freeze({
  consultationFold, consultationPersonKey, consultationSevenKey,
  consultationFilterOptions, filterConsultationClips, consultationSummary,
  toggleConsultationSelection, selectionConsultationClips,
  youtubeEmbedUrl, consultationSequenceAdvance
});
