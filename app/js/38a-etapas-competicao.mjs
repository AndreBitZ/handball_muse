// Modelo de competicoes/etapas: campeonato por Fase/Zona, Taca por
// eliminatorias. Puro: sem DOM, storage ou rede.
import { normalizeEscalao, normalizeGenero, escalaoBase,
  escalaoComGenero, generoLabel } from "./00f-ecra-escalao.mjs?v=v8.183.0";
import { HandballIdentity } from "./18-identidade-posicoes.mjs?v=v8.183.0";

export const DEFAULT_COUNTRY = Object.freeze({ id: "pais:pt", code: "PT", name: "Portugal" });
const cleanStage = v => String(v || "").replace(/\s+/g, " ").trim();
const slugStage = v => HandballIdentity.normalizeIdentityText(v).replace(/\s+/g, "-") || "por-definir";
const dateOnlyStage = v => {
  const t = cleanStage(v);
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : "";
};
const seasonCleanStage = v => {
  const raw = cleanStage(v).replace("/", "-");
  const m = raw.match(/(20\d{2})\s*-\s*(\d{2}|20\d{2})/);
  return m ? m[1] + "-" + String(m[2]).slice(-2) : raw;
};

export function countryFor(meta = {}) {
  const raw = cleanStage(meta.countryName || meta.pais || meta.country);
  const code = cleanStage(meta.countryCode).toUpperCase();
  if (!raw && !code && !meta.countryId) return { ...DEFAULT_COUNTRY };
  if (code === "PT" || slugStage(raw) === "portugal" ||
      ["pais:pt", "pais:portugal"].includes(cleanStage(meta.countryId)))
    return { ...DEFAULT_COUNTRY };
  const name = raw || (code === "PT" ? "Portugal" : code || "Pais por definir");
  return { id: cleanStage(meta.countryId) || "pais:" + slugStage(code || name),
    code: code || (slugStage(name) === "portugal" ? "PT" : ""), name };
}
// Campeonato organiza-se por Fase/Zona; Taça organiza-se por
// eliminatórias. São modelos diferentes: a Taça nunca ganha zona nem
// a fase genérica "Eliminatórias", e o campeonato nunca ganha
// eliminatória. Opções da Taça de Portugal, por esta ordem; a lista é
// de opções, não inventa jogos nem fases na base.
export const TACA_ELIMINATORIAS = Object.freeze([
  "1.ª eliminatória", "2.ª eliminatória", "16 avos de final",
  "8 avos de final", "Quartos de final", "Meias-finais", "Final"
].map((label, i) => Object.freeze({ label, order: i + 1,
  key: slugStage(label) })));
const normStageText = v => HandballIdentity.normalizeIdentityText(v)
  .replace(/\b1\s*a\b/g, "1").replace(/\b2\s*a\b/g, "2");
export function normalizeCupRound(value) {
  const t = " " + normStageText(value) + " ";
  if (!t.trim() || /\beliminatorias\b/.test(t) &&
      !/\b(1|2|primeira|segunda)\b/.test(t)) return null;
  const hit = label => TACA_ELIMINATORIAS.find(r => r.label === label);
  if (/\b(16|dezasseis)\s*avos\b/.test(t)) return hit("16 avos de final");
  if (/\b(8|oito)\s*avos\b/.test(t) || /\boitavos\b/.test(t))
    return hit("8 avos de final");
  if (/\bquartos\b/.test(t)) return hit("Quartos de final");
  if (/\b(meias|semifinais|semi finais)\b/.test(t)) return hit("Meias-finais");
  if (/\b(1|primeira)\s*(a\s*)?eliminatoria\b/.test(t) ||
      /\beliminatoria\s*(1|primeira)\b/.test(t))
    return hit("1.ª eliminatória");
  if (/\b(2|segunda)\s*(a\s*)?eliminatoria\b/.test(t) ||
      /\beliminatoria\s*(2|segunda)\b/.test(t))
    return hit("2.ª eliminatória");
  if (/\bfinal\b/.test(t) && !/\bfase final\b/.test(t)) return hit("Final");
  return null;
}
export function competitionKindFor(name, code) {
  const c = cleanStage(code).toUpperCase();
  const t = normStageText(name);
  if (c === "PO23" || c === "TACA-PORTUGAL" || /\btaca\b/.test(t))
    return "taca";
  if (/^PO\d+$/.test(c) || /\bcampeonato\b/.test(t) || /\bliga\b/.test(t))
    return "campeonato";
  return "outra";
}
export const stageFieldLabel = kind =>
  kind === "taca" ? "Eliminatória" : "Fase/Zona";
export const stageUnknownLabel = kind =>
  kind === "taca" ? "Eliminatória por definir" : "Fase/Zona por definir";
export function compareStageLabels(a, b) {
  const ra = normalizeCupRound(a), rb = normalizeCupRound(b);
  if (ra && rb) return ra.order - rb.order;
  if (ra) return -1;
  if (rb) return 1;
  return String(a || "").localeCompare(String(b || ""), "pt");
}
const isGenericStageText = v => {
  const t = normStageText(v);
  return !t || t === "eliminatorias" || t === "eliminatoria" ||
    /^(fase|zona|fase zona|eliminatoria) por definir$/.test(t) ||
    t === "por definir";
};
export function parseCompetition(rawCompetition, meta = {}) {
  const country = countryFor(meta);
  const season = seasonCleanStage(meta.season || meta.epoca);
  const escalao = normalizeEscalao(meta.escalao);
  let raw = cleanStage(rawCompetition || meta.competition || meta.campeonato) || "Competicao por definir";
  const codeInRaw = (raw.match(/\b(PO\d+)\b/i) || [])[1];
  const codeIn = cleanStage(meta.competitionCode || meta.codigoCompeticao ||
    codeInRaw || "").toUpperCase();
  // A eliminatória pode vir em qualquer campo antigo (phaseLabel,
  // phaseName/faseNome, zona, jornada ou no próprio texto da
  // competição FAP). "Eliminatórias" genérico não é eliminatória.
  const roundCandidates = [meta.eliminatoria, meta.round, meta.ronda,
    meta.phaseLabel, meta.phaseName, meta.faseNome, meta.faseLabel,
    meta.zone, meta.zona, meta.jornada, raw];
  const round = roundCandidates.map(normalizeCupRound).find(Boolean) || null;
  const isTacaPortugal = codeIn === "PO23" || codeIn === "TACA-PORTUGAL" ||
    /ta[çc]a\s+de\s+portugal/i.test(raw) ||
    /ta[çc]a\s+de\s+portugal/i.test(cleanStage(meta.competitionName));
  let kind = competitionKindFor(
    cleanStage(meta.competitionName) || raw, codeIn);
  if (isTacaPortugal) kind = "taca";
  if (kind === "outra" && round) kind = "taca";
  const stageKind = kind === "taca" ? "eliminatoria" : "fase-zona";

  let phaseName = "", zone = "", eliminatoria = "";
  if (kind === "taca") {
    eliminatoria = round ? round.label : "";
    phaseName = eliminatoria;
  } else {
    phaseName = cleanStage(meta.phaseName || meta.faseNome || meta.faseLabel);
    zone = cleanStage(meta.zone || meta.zona);
    if (isGenericStageText(phaseName)) phaseName = "";
    if (isGenericStageText(zone)) zone = "";
    if (normalizeCupRound(phaseName)) phaseName = "";
    if (normalizeCupRound(zone)) zone = "";
    const phaseLabelInput = cleanStage(meta.phaseLabel);
    if (phaseLabelInput && !isGenericStageText(phaseLabelInput)) {
      const fp = phaseLabelInput.match(/fase\s*(\d+)/i);
      const zp = phaseLabelInput.match(/zona\s*([a-z0-9]+)/i);
      if (fp && !phaseName) phaseName = "Fase " + fp[1];
      if (zp && !zone) zone = "Zona " + zp[1].toUpperCase();
      if (!phaseName && !zone && !normalizeCupRound(phaseLabelInput))
        phaseName = phaseLabelInput;
    }
    const zonePhase = zone.match(/^(\d+)\s*[aª]?\s*fase\s*[-–]\s*(.+)$/i);
    if (zonePhase) { if (!phaseName) phaseName = "Fase " + zonePhase[1]; zone = cleanStage(zonePhase[2]); }
    const phaseZone = phaseName.match(/^(\d+)\s*[aª]?\s*fase\s*[-–]\s*(zona\s*.+)$/i);
    if (phaseZone) { phaseName = "Fase " + phaseZone[1]; if (!zone) zone = cleanStage(phaseZone[2]); }
    if (/^zona\s/i.test(phaseName) && !zone) { zone = phaseName; phaseName = ""; }
    const rawPhase = raw.match(/\b(?:fase\s*(\d+)|((?:\d+)\s*[aª]?\s*fase))\b/i);
    if (rawPhase && !phaseName) phaseName = "Fase " + (rawPhase[1] || rawPhase[2].match(/\d+/)[0]);
    const rawZone = raw.match(/\bzona\s*([a-z0-9]+)\b/i);
    if (rawZone && !zone) zone = "Zona " + rawZone[1].toUpperCase();
    if (zone && !/^zona\b/i.test(zone) && /^[a-z0-9]+$/i.test(zone))
      zone = "Zona " + zone.toUpperCase();
  }
  let name = raw
    .replace(/\s*[-–·]\s*(?:\d+\s*[aª]?\s*fase|fase\s*\d+).*$/i, "")
    .replace(/\s*[-–·]\s*zona\s*[a-z0-9]+.*$/i, "")
    .replace(/\s*[-–·]\s*(?:\d+\s*[aª.]?\s*eliminat[óo]ria|eliminat[óo]rias?|16\s*avos.*|8\s*avos.*|quartos.*|meias[-\s]finais.*|final)\s*$/i, "")
    .trim() || raw;
  const codeMatch = name.match(/\b(PO\d+)\b/i);
  const code = codeIn || (codeMatch ? codeMatch[1].toUpperCase() :
    isTacaPortugal ? "TACA-PORTUGAL" : "");
  if (isTacaPortugal) name = "Taça de Portugal";
  // PO23 e "Taça de Portugal" são a mesma competição: uma só
  // identidade, venha o jogo da FAP (PO23) ou escrito à mão.
  const key = isTacaPortugal ? "taca-portugal" : (code || slugStage(name));
  const canonicalId = "competicao:" + slugStage(country.code || country.name) +
    ":" + (season || "sem-epoca") + ":" + slugStage(key) + ":" + slugStage(escalao || "sem-escalao");
  const suppliedCompId = cleanStage(meta.competitionEntityId);
  const suppliedIsOldCupId = isTacaPortugal && suppliedCompId &&
    /:(po23|taca-portugal):/.test(suppliedCompId) &&
    suppliedCompId !== canonicalId;
  const id = suppliedCompId && !suppliedIsOldCupId
    ? suppliedCompId : canonicalId;
  const phaseLabel = kind === "taca" ? eliminatoria
    : [phaseName, zone].filter(Boolean).join(" · ");
  const stageSlug = slugStage(phaseLabel || "por-definir");
  const canonicalPhaseId = id + (kind === "taca" ? ":eliminatoria:" : ":fase:") +
    stageSlug;
  const suppliedPhaseId = cleanStage(meta.phaseEntityId);
  // ID antigo genérico (…:fase:eliminatorias / …:por-definir) com
  // eliminatória/fase conhecida no rótulo migra para o ID específico;
  // ID específico ou manual preserva-se. Jogo/eventos nunca mudam.
  const suppliedGeneric = suppliedPhaseId &&
    /(eliminatorias|por-definir|fase-zona)/.test(suppliedPhaseId) &&
    !!phaseLabel;
  const phaseId = suppliedPhaseId && !suppliedGeneric
    ? suppliedPhaseId : canonicalPhaseId;
  return { country, season, escalao, code, name, label: raw,
    competitionId: id, kind, competitionKind: kind, stageKind,
    eliminatoria, eliminatoriaKey: round ? round.key : "",
    eliminatoriaOrder: round ? round.order : null,
    phaseId, phaseName, zone, phaseLabel };
}

export function splitTeamName(rawName, rawEscalao) {
  let name = cleanStage(rawName) || "Equipa por definir";
  const escalao = normalizeEscalao(rawEscalao) || "Escalão desconhecido";
  name = name.replace(/\b(s[ée]nior(?:es)?|sub\s*-?\s*(?:18|16|14|12))\s*(feminino|masculino|misto)?\b/gi, " ")
    .replace(/\s+/g, " ").trim();
  let variant = "";
  const vm = name.match(/^(.*?)(?:\s+[-–]\s*|\s+)([AB])$/i);
  if (vm && vm[1].trim().length > 2) { name = vm[1].trim(); variant = vm[2].toUpperCase(); }
  if (!name) name = "Clube por definir";
  return { clubName: name, escalao, variant };
}

export function teamEntityFor(rawName, rawEscalao, opts = {}) {
  const genero = normalizeGenero(opts.genero || opts.gender || opts.sexo, rawEscalao);
  const escalao = escalaoComGenero(rawEscalao, genero);
  const rawParts = splitTeamName(rawName, escalao);
  const parts = splitTeamName(opts.clubName || rawName, escalao);
  if (!parts.variant && rawParts.variant) parts.variant = rawParts.variant;
  const clubKey = HandballIdentity.teamIdentityKey(parts.clubName) || slugStage(parts.clubName);
  const clubId = cleanStage(opts.clubId) || "clube:" + slugStage(clubKey);
  const variant = cleanStage(opts.variant || parts.variant).toUpperCase();
  const derivedId = "equipa:" + slugStage(clubKey) + ":" + slugStage(parts.escalao) +
    (variant ? ":" + variant.toLowerCase() : "");
  const storedId = cleanStage(opts.teamEntityId || opts.teamId);
  const teamId = storedId && (storedId === derivedId ||
    storedId.includes(":" + slugStage(parts.escalao) + ":") ||
    storedId.endsWith(":" + slugStage(parts.escalao))) ? storedId : derivedId;
  const derivedName = (parts.clubName + " " + parts.escalao +
    (variant ? " " + variant : "")).trim();
  const storedName = cleanStage(opts.teamEntityName || opts.displayName);
  const displayName = storedName && storedName.includes(parts.escalao) &&
    (!variant || storedName.endsWith(" " + variant)) ? storedName : derivedName;
  return { clubId, clubKey, clubName: parts.clubName, teamEntityId: teamId,
    teamEntityName: displayName, escalao: parts.escalao,
    escalaoBase: escalaoBase(parts.escalao), genero, gender: genero,
    generoLabel: generoLabel(genero), variant };
}


export function calendarFixtureKey(row) {
  if (!row) return "";
  const refs = [row.jogoNum, row.id, row.fpaGameId, row.fpaGame]
    .filter(Boolean).map(v => cleanStage(v)).filter(Boolean);
  return ["calendario", seasonCleanStage(row.season || row.epoca),
    normalizeEscalao(row.escalao), dateOnlyStage(row.data || row.date),
    row.casaTeamEntityId || slugStage(row.casa || row.fixtureHome || row.teamName),
    row.foraTeamEntityId || slugStage(row.fora || row.fixtureAway || row.oppName),
    refs.join("/")].join("|");
}
export function calendarFixtureRows(store) {
  const seen = new Set(), rows = [];
  Object.entries((store?.fap && store.fap.escaloes) || {}).forEach(([key, esc]) => {
    const escalao = normalizeEscalao(esc?.label || esc?.escalao, key);
    [...((esc && esc.calendario) || []), ...((esc && esc.jogos) || [])].forEach(j => {
      if (!j) return;
      const data = dateOnlyStage(j.data || j.date);
      const casaEnt = teamEntityFor(j.casa, escalao);
      const foraEnt = teamEntityFor(j.fora, escalao);
      const season = seasonCleanStage(j.epoca || j.season || esc.epoca || esc.season) ||
        (() => { const y = +data.slice(0, 4), m = +data.slice(5, 7),
          start = m >= 7 ? y : y - 1;
          return data ? `${start}-${String(start + 1).slice(2)}` : ""; })();
      const parsed = parseCompetition(j.competicao || esc.competicao || "",
        { season, escalao, countryId: j.countryId || esc.countryId,
          countryName: j.countryName || j.pais || esc.countryName || esc.pais,
          phaseName: j.faseNome || j.phaseName || esc.faseNome,
          zone: j.zona || j.zone || esc.zona,
          phaseLabel: j.phaseLabel || j.eliminatoria || esc.phaseLabel,
          eliminatoria: j.eliminatoria || esc.eliminatoria,
          jornada: j.jornada,
          competitionCode: j.competitionCode || j.codigoCompeticao,
          officialCompetitionId: esc.prova });
      const row = { ...j, data, escalao, escalaoBase: escalaoBase(escalao),
        genero: normalizeGenero(j.genero || esc.genero, escalao), season,
        countryId: parsed.country.id, countryName: parsed.country.name,
        competicao: j.competicao || esc.competicao || "",
        competitionEntityId: parsed.competitionId,
        competitionName: parsed.name, competitionCode: parsed.code,
        competitionKind: parsed.kind, stageKind: parsed.stageKind,
        phaseEntityId: parsed.phaseId,
        phaseName: parsed.phaseName, zone: parsed.zone,
        eliminatoria: parsed.eliminatoria,
        eliminatoriaOrder: parsed.eliminatoriaOrder,
        phaseLabel: parsed.phaseLabel,
        casaClubId: casaEnt.clubId, casaClubName: casaEnt.clubName,
        casaTeamEntityId: casaEnt.teamEntityId,
        casaTeamEntityName: casaEnt.teamEntityName,
        foraClubId: foraEnt.clubId, foraClubName: foraEnt.clubName,
        foraTeamEntityId: foraEnt.teamEntityId,
        foraTeamEntityName: foraEnt.teamEntityName, type: "jogo" };
      row.fixtureKey = calendarFixtureKey(row);
      const id = [data, String(row.casa || "").toLowerCase(),
        String(row.fora || "").toLowerCase(), escalao,
        row.competitionEntityId].join("|");
      if (!data || seen.has(id)) return;
      seen.add(id); rows.push(row);
    });
  });
  return rows.sort((a, b) => a.data.localeCompare(b.data) ||
    String(a.hora || "").localeCompare(String(b.hora || "")) ||
    String(a.casa || "").localeCompare(String(b.casa || ""), "pt"));
}
export function stageLabelFor(row) {
  if (!row) return "";
  const parsed = parseCompetition(row.competitionName || row.competition || "",
    { season: row.season, escalao: row.escalao,
      competitionCode: row.competitionCode || row.code,
      phaseLabel: row.phaseLabel || row.label,
      phaseName: row.phaseName || row.name, zone: row.zone,
      eliminatoria: row.eliminatoria });
  return parsed.phaseLabel;
}
export function competitionLabel(row) {
  if (!row) return "";
  const parsed = parseCompetition(row.competitionName || row.competition || "",
    { season: row.season, escalao: row.escalao,
      competitionCode: row.competitionCode || row.code,
      phaseLabel: row.phaseLabel || row.label,
      phaseName: row.phaseName || row.name, zone: row.zone,
      eliminatoria: row.eliminatoria });
  return [parsed.name, parsed.phaseLabel].filter(Boolean).join(" · ");
}
