// handball_muse modulo 20-seguranca-aparelhos.mjs - etapa 1 pos-jogo.
// Modulo PURO: papel do aparelho, resumo/contagens da base, avaliacao da
// primeira ligacao/conflitos e barreira de credenciais. Sem DOM, sem rede,
// sem dados de equipas. Quem fala com a Drive e o 09b; quem mostra e o 09.
//
// Regras que este modulo impõe (decisoes de 20 dez 2026):
// - iPad = Ao vivo, Mac = Pos-jogo. O papel vive SO neste aparelho
//   (driveConfig local), nunca sincroniza para a Drive.
// - Primeiro aparelho novo: inspeccao so de leitura + confirmacao ligada a
//   pasta/revisao/checksum/contagens antes de qualquer escrita.
// - Base vazia/paralela, revisao a regredir ou base muito mais pequena que a
//   conhecida bloqueiam; substituir maior por menor exige confirmacao forte.
// - Outro aparelho escreveu entretanto + alteracoes locais por enviar =
//   conflito visivel, nunca fusao silenciosa automatica.
// - Credenciais (Google/Nvidia) ficam locais mascaradas e nunca entram em
//   payloads/fragmentos/exports: assertNoCredentials prova-o antes de gravar.

import { CloudFilesAdapter } from "./00e-adaptadores.mjs?v=v8.136.0";

export const DEVICE_ROLES = Object.freeze(["live", "postgame"]);
export const ROLE_LABELS = Object.freeze({
  live: "Ao vivo (iPad)",
  postgame: "Pós-jogo (Mac)"
});

export function normalizeDeviceRole(value) {
  const v = String(value || "").trim().toLowerCase();
  if (v === "live" || v === "ao-vivo" || v === "aovivo") return "live";
  if (v === "postgame" || v === "pos-jogo" || v === "posjogo" || v === "pós-jogo") return "postgame";
  return null;
}
export function roleLabel(role) {
  return ROLE_LABELS[normalizeDeviceRole(role)] || "por escolher";
}
// Papel Pos-jogo nao regista ao vivo: criar/retomar jogo fica bloqueado
// nesse aparelho (consulta, sincronizacao e pos-jogo continuam abertos).
export function canRegisterLive(role) {
  return normalizeDeviceRole(role) === "live";
}

// Onboarding exacto pedido pelo Andre (21 dez 2026): aparelho novo pede
// primeiro os dados Google de sincronizacao; depois abre no Hoje, sem
// PIN/login local. Um aparelho
// parcialmente configurado retoma no passo em falta sem repetir valores
// ja guardados (campos mascarados nascem vazios = manter).
export function cloudAccountOnboardingState(config) {
  const c = config || {};
  const credentials = CloudFilesAdapter.isClientId(c.clientId || "") &&
    String(c.apiKey || "").length >= 20;
  const role = !!normalizeDeviceRole(c.deviceRole) || !!c.lastSync; // legado ja sincronizado = Ao vivo
  const folder = !!(c.folderChosen && c.folderId);
  const inspected = !!(c.pendingInspection && c.pendingInspection.fingerprint &&
    c.pendingInspection.folderId === c.folderId);
  const inspectionBlocked = inspected && Array.isArray(c.pendingInspection.blockers) &&
    c.pendingInspection.blockers.length > 0;
  const confirmed = !!(c.lastSync ||
    (c.firstConnection && c.firstConnection.status === "confirmed" &&
      (!c.firstConnection.folderId || c.firstConnection.folderId === c.folderId) &&
      (!c.firstConnection.configGeneration ||
        Number(c.firstConnection.configGeneration) === Number(c.configGeneration || 0))));
  const synced = !!c.lastSync;
  const complete = credentials && role && folder && synced;
  let step = "complete";
  if (!credentials || !role) step = "credentials";
  else if (!folder) step = "folder";
  else if (!confirmed && (!inspected || inspectionBlocked)) step = "inspect";
  else if (!confirmed) step = "confirm";
  else if (!synced) step = "sync";
  return { credentials, role, folder, inspected, inspectionBlocked, confirmed, synced, complete, step };
}
export function cloudAccountOnboardingComplete(config) {
  return cloudAccountOnboardingState(config).complete;
}

const gamesOf = db => (db && Array.isArray(db.games) ? db.games : []);
// P0 dados: TESTE tem duas grafias historicas (teste/isTest). A seguranca
// usa as duas; base so com TESTE nunca conta como base real.
export function isTestGame(game) { return !!(game && (game.teste || game.isTest)); }
function countObj(v) { return v && typeof v === "object" ? Object.keys(v).length : 0; }
function officialCounts(fap) {
  const out = { fapEscaloes: 0, fapEquipas: 0, fapAtletas: 0, fapCalendario: 0, fapBoletins: 0 };
  if (!fap || typeof fap !== "object") return out;
  const escaloes = fap.escaloes && typeof fap.escaloes === "object" ? Object.values(fap.escaloes) : [];
  out.fapEscaloes = escaloes.length;
  escaloes.forEach(e => {
    if (!e || typeof e !== "object") return;
    out.fapEquipas += Array.isArray(e.equipas) ? e.equipas.length : countObj(e.equipas);
    out.fapAtletas += Array.isArray(e.atletas) ? e.atletas.length : countObj(e.atletas);
    out.fapCalendario += Array.isArray(e.calendario) ? e.calendario.length : countObj(e.calendario);
    out.fapBoletins += Array.isArray(e.boletins) ? e.boletins.length : countObj(e.boletins);
  });
  return out;
}
function postgameCounts(posjogo) {
  const out = { posjogoJogos: 0, posjogoCortes: 0, posjogoSelecoes: 0,
    posjogoCortesApagados: 0, posjogoSelecoesApagadas: 0 };
  if (!posjogo || typeof posjogo !== "object") return out;
  const games = posjogo.games && typeof posjogo.games === "object" ? Object.values(posjogo.games) : [];
  out.posjogoJogos = games.length;
  games.forEach(g => {
    if (!g || typeof g !== "object") return;
    out.posjogoCortes += Array.isArray(g.clips) ? g.clips.length : countObj(g.clips);
    out.posjogoSelecoes += (Array.isArray(g.selections) ? g.selections.length : 0) +
      (g.currentSelection ? 1 : 0) +
      (Array.isArray(g.savedSelections) ? g.savedSelections.length : 0);
    out.posjogoCortesApagados += countObj(g.deletedClips);
    out.posjogoSelecoesApagadas += countObj(g.deletedSelections);
  });
  return out;
}
export function databaseSummary(db) {
  const games = db && Array.isArray(db.games) ? db.games : [];
  let events = 0, realEvents = 0, realGames = 0, testGames = 0;
  games.forEach(g => {
    const n = g && Array.isArray(g.events) ? g.events.length : 0;
    events += n;
    if (isTestGame(g)) testGames++; else { realGames++; realEvents += n; }
  });
  return {
    revision: Number(db && db.revision) || 0,
    games: games.length, realGames, testGames, events, realEvents,
    atletas: countObj(db && db.atletas),
    treinos: db && Array.isArray(db.treinos) ? db.treinos.length : 0,
    jogadas: db && db.playbook && Array.isArray(db.playbook.plays) ? db.playbook.plays.length : 0,
    recuperacao: db && db.recuperacao && Array.isArray(db.recuperacao.records) ? db.recuperacao.records.length : 0,
    gestao: db && db.gestao && Array.isArray(db.gestao.events) ? db.gestao.events.length : 0,
    coachOs: db && db.coachOs && db.coachOs.escaloes ? ["senior","sub18"].reduce((n,k)=>{const e=db.coachOs.escaloes[k]||{};return n+(e.objetivo?1:0)+(e.objetivoData?1:0)+(e.meta?1:0)+(e.referencia?1:0)+((e.habitos||[]).length?1:0)+(e.jogoDestaqueId?1:0);},0) : 0,
    equipas: db && Array.isArray(db.equipas) ? db.equipas.length : countObj(db && db.equipas),
    clubes: db && db.organizacao && Array.isArray(db.organizacao.clubs) ? db.organizacao.clubs.length : 0,
    equipasOrganizacao: db && db.organizacao && Array.isArray(db.organizacao.teams) ? db.organizacao.teams.length : 0,
    memberships: db && db.organizacao && Array.isArray(db.organizacao.memberships) ? db.organizacao.memberships.length : 0,
    deletedGames: countObj(db && db.deletedGames),
    deletedAtletas: countObj(db && db.deletedAtletas),
    deletedTreinos: countObj(db && db.deletedTreinos),
    ...officialCounts(db && db.fap),
    ...postgameCounts(db && db.posjogo),
    checksum: db && typeof db.checksum === "string" ? db.checksum : null,
    manifestChecksum: db && typeof db.manifestChecksum === "string" ? db.manifestChecksum : null,
    fapChecksum: db && typeof db.fapChecksum === "string" ? db.fapChecksum : null,
    posjogoChecksum: db && typeof db.posjogoChecksum === "string" ? db.posjogoChecksum : null,
    playbookChecksum: db && typeof db.playbookChecksum === "string" ? db.playbookChecksum : null,
    recuperacaoChecksum: db && typeof db.recuperacaoChecksum === "string" ? db.recuperacaoChecksum : null,
    coachOsChecksum: db && typeof db.coachOsChecksum === "string" ? db.coachOsChecksum : null,
    gestaoChecksum: db && typeof db.gestaoChecksum === "string" ? db.gestaoChecksum : null,
    organizacaoChecksum: db && typeof db.organizacaoChecksum === "string" ? db.organizacaoChecksum : null,
    updatedAt: db && db.updatedAt ? String(db.updatedAt) : null,
    lastWriter: sanitizeWriter(db && db.lastWriter)
  };
}
export function summaryText(s) {
  if (!s) return "sem base";
  return "revisão " + s.revision + " · " + s.realGames + " jogo(s) real(is) · " +
    s.realEvents + " evento(s) · " + s.atletas + " atleta(s) · " + s.treinos + " treino(s)";
}
export function writerText(w) {
  const writer = sanitizeWriter(w);
  if (!writer) return "último escritor por registar (base antiga)";
  const who = writer.deviceName || ("aparelho " + String(writer.deviceId || "").slice(-6));
  const role = writer.role ? " · " + roleLabel(writer.role) : "";
  const when = writer.at ? " · " + writer.at : "";
  const rev = writer.revision ? " · revisão " + writer.revision : "";
  return "último escritor: " + who + role + rev + when;
}

// Registo de escritor: so identidade do aparelho/papel/quando/revisao.
// Nunca credenciais, nunca dados pessoais.
export function sanitizeWriter(w) {
  if (!w || typeof w !== "object" || !w.deviceId) return null;
  return {
    deviceId: String(w.deviceId).slice(0, 80),
    deviceName: String(w.deviceName || "").slice(0, 60),
    role: normalizeDeviceRole(w.role),
    at: w.at ? String(w.at).slice(0, 40) : null,
    revision: Number(w.revision) || 0,
    appVersion: w.appVersion ? String(w.appVersion).slice(0, 20) : null
  };
}
/** @param {any} writer */
export function makeWriter({ deviceId, deviceName, role, revision, appVersion, at }) {
  return sanitizeWriter({ deviceId, deviceName, role, revision, appVersion, at: at || new Date().toISOString() });
}

// Confirmacao da primeira ligacao fica ligada ao que foi inspeccionado:
// pasta + revisao + checksums + todas as contagens + escritor + contexto
// do aparelho (papel e impressao nao secreta das credenciais). Mudar
// papel, aparelho ou credenciais depois de confirmar invalida-a.
export function credentialFingerprint(values) {
  const parts = (Array.isArray(values) ? values : [values])
    .map(v => String(v || "")).filter(Boolean);
  if (!parts.length) return "sem-credenciais";
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  const text = parts.join("\u0000");
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return "cred-" + h1.toString(16) + "-" + h2.toString(16) + "-" + text.length;
}
export function inspectionContext(context) {
  const c = context && typeof context === "object" ? context : {};
  return {
    role: normalizeDeviceRole(c.role) || "",
    deviceId: String(c.deviceId || ""),
    credentialFingerprint: String(c.credentialFingerprint || "sem-contexto"),
    configGeneration: Number(c.configGeneration) || 0,
    source: String(c.source || "")
  };
}
export function inspectionFingerprint(folderId, summary, context) {
  if (!folderId || !summary) return null;
  const s = summary, c = inspectionContext(context), w = s.lastWriter || {};
  return "hm-inspect-v3:" + JSON.stringify([String(folderId), s.revision || 0,
    s.checksum || null, s.manifestChecksum || null, s.games || 0, s.realGames || 0,
    s.testGames || 0, s.events || 0, s.realEvents || 0, s.atletas || 0,
    s.treinos || 0, s.equipas || 0, s.deletedGames || 0,
    s.deletedAtletas || 0, s.deletedTreinos || 0, s.fapEscaloes || 0,
    s.fapEquipas || 0, s.fapAtletas || 0, s.fapCalendario || 0,
    s.fapBoletins || 0, s.posjogoJogos || 0, s.posjogoCortes || 0,
    s.posjogoSelecoes || 0, s.posjogoCortesApagados || 0,
    s.posjogoSelecoesApagadas || 0, w.deviceId || "", w.role || "",
    w.revision || 0, c.role, c.deviceId, c.credentialFingerprint,
    c.configGeneration, c.source]);
}
export function confirmationMatches(confirmation, folderId, summary, context) {
  if (!confirmation || confirmation.status !== "confirmed" || !confirmation.fingerprint)
    return false;
  if (confirmation.folderId && confirmation.folderId !== folderId) return false;
  return confirmation.fingerprint === inspectionFingerprint(folderId, summary, context);
}

// Avaliacao central de seguranca antes de fundir/gravar.
// Entradas: papel, resumos local/remoto/conhecido, revisao conhecida,
// confirmacao da primeira ligacao, alteracoes locais pendentes, manual/auto.
// Saida: { ok, blockers[], strongConfirmations[], warnings[], conflict }
// blockers = nao grava de todo; strongConfirmations = so grava apos
// confirmacao forte manual (nunca em sincronizacao automatica).
export function assessSyncSafety(input) {
  const o = input || {};
  const role = normalizeDeviceRole(o.role);
  const local = o.local || databaseSummary(null);
  const remote = o.remote || null;
  const known = o.known || null;
  const knownRevision = Number(o.knownRevision) || (known ? known.revision : 0) || 0;
  const blockers = [], strong = [], warnings = [];
  let conflict = null;

  if (!role)
    blockers.push("Papel deste aparelho por escolher. Em Definições → Google Drive escolhe Ao vivo (iPad) ou Pós-jogo (Mac) antes de sincronizar.");

  const firstConnection = !o.everSynced;
  if (firstConnection && !o.confirmationMatches)
    blockers.push("Primeira ligação deste aparelho ainda em só-leitura: carrega Ligar e sincronizar; a app inspecciona jogos/eventos/revisão e só confirma automaticamente sem bloqueios nem confirmações fortes. Nada foi gravado.");

  if (!remote) {
    // Sem base na pasta escolhida.
    if (knownRevision > 0)
      blockers.push("A pasta escolhida não tem a base conhecida (revisão " + knownRevision + "). Isto cheira a pasta paralela ou conta errada: sincronização bloqueada, nada foi gravado. Escolhe a pasta handballmuse existente.");
    else if (role === "postgame")
      blockers.push("Base não encontrada na pasta escolhida. No Mac (Pós-jogo) a app nunca cria uma base nova: sincroniza primeiro no iPad e escolhe aqui a mesma pasta handballmuse existente. Nada foi gravado.");
    else if (local.realGames === 0)
      blockers.push("Base não encontrada e este aparelho não tem jogos reais. Criar uma base vazia/paralela está bloqueado: escolhe a pasta handballmuse existente ou regista/importa jogos reais primeiro. Nada foi gravado.");
    else
      strong.push("Não existe base na pasta escolhida e este aparelho tem " + local.realGames + " jogo(s) real(is) (" + local.realEvents + " eventos). Criar aqui a base canónica nova só com confirmação forte: confirma que esta é mesmo a pasta handballmuse certa e não uma paralela.");
    return { ok: blockers.length === 0, blockers, strongConfirmations: strong, warnings, conflict, firstConnection };
  }

  const remoteEmpty = remote.realGames === 0 && remote.realEvents === 0;
  if (remoteEmpty && (knownRevision > 0 || (known && (known.realGames > 0 || known.realEvents > 0))))
    blockers.push("A base da Drive está vazia (" + summaryText(remote) + ") mas este aparelho conhece uma base com dados (revisão " + knownRevision + "). Base vazia/paralela bloqueada: nada foi gravado nem apagado. Escolhe a pasta handballmuse certa.");
  else if (remoteEmpty && role === "postgame")
    blockers.push("A base da Drive está vazia (" + summaryText(remote) + "). No Mac (Pós-jogo) isto é pasta/conta errada até prova em contrário: bloqueado, nada foi gravado. Sincroniza no iPad e escolhe a mesma pasta.");
  else if (remoteEmpty && local.realGames > 0)
    strong.push("A base da Drive está vazia (" + summaryText(remote) + ") e este aparelho tem " + local.realGames + " jogo(s) real(is). Gravar por cima de uma base vazia só com confirmação forte: confirma que não é uma pasta paralela.");
  else if (remoteEmpty && local.realGames === 0)
    blockers.push("Base da Drive vazia e aparelho sem jogos reais: nada para sincronizar e criar base vazia está bloqueado.");

  if (knownRevision > 0 && remote.revision < knownRevision)
    strong.push("A revisão da Drive regrediu: Drive na revisão " + remote.revision + ", este aparelho já conhecia a " + knownRevision + ". Pode ser restauro de backup ou pasta paralela. Só continua com confirmação forte, com backup da base actual antes de gravar.");

  const shrinkKeys = ["realGames", "realEvents", "atletas", "treinos", "equipas",
    "fapEquipas", "fapAtletas", "fapCalendario", "fapBoletins",
    "posjogoJogos", "posjogoCortes", "posjogoSelecoes"];
  const knownShrink = known && remote.revision >= knownRevision
    ? shrinkKeys.filter(k => Number(remote[k] || 0) < Number(known[k] || 0)) : [];
  if (knownShrink.length)
    strong.push("A base da Drive ficou mais pequena que a conhecida (" +
      summaryText(remote) + " contra " + summaryText(known) + "; encolheu em " +
      knownShrink.join(", ") +
      "). Substituir maior por menor só com confirmação forte e backup antes de gravar.");

  // Prioridade 3: mesma revisao nao e prova de mesmo conteudo. Dois
  // aparelhos podem publicar a revisao N e o ultimo manifesto/central
  // ganhar. Comparar checksums, contagens nucleares e escritor com o
  // resumo conhecido; divergencia e conflito visivel, nunca adopcao
  // silenciosa. FAP so compara quando os dois lados o tem resolvido;
  // equipas fica fora porque o resumo local pode nao ser o catalogo.
  if (known && knownRevision > 0 && remote.revision === knownRevision) {
    const differences = [];
    ["checksum", "manifestChecksum", "fapChecksum", "posjogoChecksum"].forEach(k => {
      if (known[k] && remote[k] && known[k] !== remote[k]) differences.push(k);
    });
    ["games", "realGames", "testGames", "events", "realEvents", "atletas",
      "treinos", "deletedGames", "deletedAtletas", "deletedTreinos",
      "posjogoJogos", "posjogoCortes", "posjogoSelecoes",
      "posjogoCortesApagados", "posjogoSelecoesApagadas"].forEach(k => {
      if (known[k] !== undefined && remote[k] !== undefined &&
          Number(known[k] || 0) !== Number(remote[k] || 0))
        differences.push(k + " " + Number(known[k] || 0) + "→" + Number(remote[k] || 0));
    });
    if (known.fapEscaloes > 0 && remote.fapEscaloes > 0) {
      ["fapEscaloes", "fapEquipas", "fapAtletas", "fapCalendario", "fapBoletins"].forEach(k => {
        if (Number(known[k] || 0) !== Number(remote[k] || 0))
          differences.push(k + " " + Number(known[k] || 0) + "→" + Number(remote[k] || 0));
      });
    }
    const knownWriter = known.lastWriter, remoteWriter = remote.lastWriter;
    if (knownWriter && remoteWriter &&
        (knownWriter.deviceId !== remoteWriter.deviceId ||
         Number(knownWriter.revision || 0) !== Number(remoteWriter.revision || 0)))
      differences.push("escritor");
    if (differences.length) {
      conflict = {
        knownRevision, remoteRevision: remote.revision, writer: remoteWriter,
        localPending: !!o.localPending, sameRevision: true, differences
      };
      strong.push("Conflito visível na mesma revisão " + remote.revision +
        ": o conteúdo da Drive difere do que este aparelho conhecia (" +
        differences.join(", ") + "). " + writerText(remoteWriter) + ". " +
        (o.localPending
          ? "Este aparelho também tem alterações por enviar. "
          : "Mesmo sem alterações locais, substituir a base conhecida exige confirmação. ") +
        "A fusão é por evento sem duplicar, mas só avança com confirmação forte manual; sincronização automática fica parada.");
    }
  }

  // Conflito visivel: outro aparelho escreveu depois da revisao conhecida
  // e este aparelho tambem tem alteracoes por enviar.
  const writer = remote.lastWriter;
  const otherWriter = !!(writer && o.deviceId && writer.deviceId !== o.deviceId);
  if (knownRevision > 0 && remote.revision > knownRevision && otherWriter) {
    conflict = {
      knownRevision, remoteRevision: remote.revision, writer,
      localPending: !!o.localPending
    };
    if (o.localPending)
      strong.push("Conflito visível: " + writerText(writer) + " gravou a revisão " + remote.revision +
        " depois da revisão " + knownRevision + " que este aparelho conhecia, e este aparelho também tem alterações por enviar. " +
        "A fusão é por evento sem duplicar, mas só avança com confirmação forte manual; sincronização automática fica parada.");
    else
      warnings.push("Outro aparelho gravou entretanto: " + writerText(writer) + " (revisão " + remote.revision +
        " > conhecida " + knownRevision + "). Sem alterações locais por enviar: esta sincronização adopta a base da Drive.");
  } else if (knownRevision > 0 && remote.revision > knownRevision && !writer) {
    warnings.push("A Drive está na revisão " + remote.revision + ", acima da conhecida " + knownRevision +
      ", sem registo de último escritor (base antiga). Confirma contagens antes de gravar.");
  }

  if (firstConnection && local.realGames > 0 && remote.realGames > 0)
    warnings.push("Primeira ligação com jogos dos dois lados: local " + local.realGames + " jogo(s)/" + local.realEvents +
      " eventos, Drive " + remote.realGames + " jogo(s)/" + remote.realEvents +
      " eventos. A fusão é por evento sem duplicar e com backup antes de gravar.");

  return { ok: blockers.length === 0, blockers, strongConfirmations: strong, warnings, conflict, firstConnection };
}

// Apagamentos locais que encolheriam a base remota: jogos/eventos,
// atletas, treinos e posjogo marcados apagados aqui mas vivos na Drive.
export function shrinkingDeletions(localStore, remote) {
  const out = { games: 0, events: 0, deletedEvents: 0, atletas: 0, treinos: 0,
    posjogoCortes: 0, posjogoSelecoes: 0, posjogoCortesJogoApagado: 0,
    posjogoSelecoesJogoApagado: 0, jogadas: 0, recuperacao: 0, gestao: 0, total: 0 };
  if (!localStore || !remote) return out;
  const deletedGames = localStore.deletedGames || {};
  (Array.isArray(remote.games) ? remote.games : []).forEach(g => {
    if (g && !isTestGame(g) && deletedGames[g.id] &&
        String(deletedGames[g.id]) > String(g.updatedAt || "")) {
      out.games++;
      out.events += Array.isArray(g.events) ? g.events.length : 0;
    }
  });
  const remoteByGame = new Map((Array.isArray(remote.games) ? remote.games : [])
    .filter(g => g && g.id).map(g => [g.id, g]));
  (Array.isArray(localStore.games) ? localStore.games : []).forEach(localGame => {
    const remoteGame = localGame && remoteByGame.get(localGame.id);
    if (!remoteGame || deletedGames[localGame.id]) return;
    const remoteEventIds = new Set((Array.isArray(remoteGame.events) ? remoteGame.events : [])
      .map(e => e && e.id).filter(Boolean));
    (Array.isArray(localGame.deletedEventIds) ? localGame.deletedEventIds : [])
      .forEach(id => { if (remoteEventIds.has(id)) { out.events++; out.deletedEvents++; } });
  });
  const remoteAtletas = remote.atletas && typeof remote.atletas === "object" ? remote.atletas : {};
  Object.keys(localStore.deletedAtletas || {}).forEach(id => {
    if (remoteAtletas[id]) out.atletas++;
  });
  const remoteTreinos = new Set((Array.isArray(remote.treinos) ? remote.treinos : [])
    .map(t => t && t.id).filter(Boolean));
  Object.keys(localStore.deletedTreinos || {}).forEach(id => {
    if (remoteTreinos.has(id)) out.treinos++;
  });
  const remotePlays = new Set(((remote.playbook && remote.playbook.plays) || [])
    .map(play => play && play.id).filter(Boolean));
  Object.keys((localStore.playbook && localStore.playbook.deletedPlays) || {})
    .forEach(id => { if (remotePlays.has(id)) out.jogadas++; });
  const remoteRecovery = new Set(((remote.recuperacao && remote.recuperacao.records) || [])
    .map(record => record && record.id).filter(Boolean));
  Object.keys((localStore.recuperacao && localStore.recuperacao.deletedRecords) || {})
    .forEach(id => { if (remoteRecovery.has(id)) out.recuperacao++; });
  const remoteGestao = new Set(((remote.gestao && remote.gestao.events) || [])
    .map(e => e && e.id).filter(Boolean));
  Object.keys((localStore.gestao && localStore.gestao.deletedEvents) || {})
    .forEach(id => { if (remoteGestao.has(id)) out.gestao++; });
  const localPos = localStore.posjogo && localStore.posjogo.games ? localStore.posjogo.games : {};
  const remotePos = remote.posjogo && remote.posjogo.games ? remote.posjogo.games : {};
  Object.entries(remotePos).forEach(([gameId, r]) => {
    if (!r || !deletedGames[gameId]) return;
    out.posjogoCortesJogoApagado += Array.isArray(r.clips) ? r.clips.length : countObj(r.clips);
    out.posjogoSelecoesJogoApagado += (r.currentSelection ? 1 : 0) +
      (Array.isArray(r.savedSelections) ? r.savedSelections.length : 0);
  });
  Object.entries(localPos).forEach(([gameId, meta]) => {
    const r = remotePos[gameId];
    if (!r || !meta) return;
    const remoteClipIds = new Set(Array.isArray(r.clips) ? r.clips.map(c => c && c.id) : Object.keys(r.clips || {}));
    Object.keys(meta.deletedClips || {}).forEach(id => {
      if (remoteClipIds.has(id)) out.posjogoCortes++;
    });
    const remoteSelIds = new Set([
      ...(r.currentSelection ? [r.currentSelection.id] : []),
      ...(Array.isArray(r.savedSelections) ? r.savedSelections.map(x => x && x.id) : [])
    ]);
    Object.keys(meta.deletedSelections || {}).forEach(id => {
      if (remoteSelIds.has(id)) out.posjogoSelecoes++;
    });
  });
  out.total = out.games + out.deletedEvents + out.atletas + out.treinos + out.posjogoCortes + out.posjogoSelecoes;
  return out;
}

// Comparacao pos-fusao: o resultado final nao pode encolher face ao remoto
// alem dos apagamentos ja confirmados antes da fusao. FAP/equipas so entram
// quando quem chama prova que os dois lados estao resolvidos/comparaveis.
export function unexpectedSummaryShrink(remoteSummary, finalSummary, shrink, options) {
  const remote = remoteSummary || {}, final = finalSummary || {}, s = shrink || {}, o = options || {};
  const expected = {
    realGames: s.games || 0,
    realEvents: s.events || 0,
    atletas: s.atletas || 0,
    treinos: s.treinos || 0,
    jogadas: s.jogadas || 0,
    recuperacao: s.recuperacao || 0,
    gestao: s.gestao || 0,
    posjogoCortes: (s.posjogoCortes || 0) + (s.posjogoCortesJogoApagado || 0),
    posjogoSelecoes: (s.posjogoSelecoes || 0) + (s.posjogoSelecoesJogoApagado || 0)
  };
  if (o.includeEquipas) expected.equipas = 0;
  if (o.includeFap) ["fapEscaloes", "fapEquipas", "fapAtletas", "fapCalendario", "fapBoletins"]
    .forEach(k => { expected[k] = 0; });
  const items = Object.entries(expected).map(([key, allowed]) => {
    const before = Number(remote[key] || 0), after = Number(final[key] || 0);
    const unexpected = Math.max(0, before - allowed - after);
    return { key, remote: before, final: after, expected: allowed, unexpected };
  }).filter(x => x.unexpected > 0);
  return { items, totalUnexpected: items.reduce((n, x) => n + x.unexpected, 0) };
}

// Barreira de credenciais: nenhum payload para a Drive pode conter
// credenciais Google e chaves legadas (e chaves PIN legadas), nem por chave nem por valor.
// Varredura iterativa, sem limite de profundidade, segura contra ciclos;
// se exceder o tecto de nos falha fechado em vez de deixar passar.
const CREDENTIAL_KEY_PATTERNS = [
  /clientid/, /clientsecret/, /apikey/, /apisecret/, /accesstoken/,
  /refreshtoken/, /idtoken/, /authorization/, /bearer/, /password/,
  /passwd/, /secret/, /credential/, /privatekey/, /nvapi|nvidia.*key/i, /google.*key/, /pinhash/, /pinsalt/, /pin/, /recoverycode/, /recoveryhash/, /recoverysalt/, /locallock/, /sessiontoken/
];
function credentialKeyHit(key) {
  const norm = String(key || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return CREDENTIAL_KEY_PATTERNS.some(re => re.test(norm));
}
function secretVariants(secret) {
  const out = new Set([secret]);
  try { out.add(encodeURIComponent(secret)); } catch (e) {}
  try { out.add(JSON.stringify(secret).slice(1, -1)); } catch (e) {}
  try {
    const bytes = new TextEncoder().encode(secret);
    let binary = ""; bytes.forEach(b => { binary += String.fromCharCode(b); });
    out.add(btoa(binary));
  } catch (e) {}
  return [...out].filter(v => v && v.length >= 4);
}
export function findCredentialLeaks(payload, secrets) {
  const leaks = [];
  const variants = (Array.isArray(secrets) ? secrets : [])
    .map(v => String(v || "")).filter(v => v.length >= 4).flatMap(secretVariants);
  const seen = new WeakSet();
  const stack = [{ value: payload, path: "$" }];
  let nodes = 0;
  const MAX_NODES = 2000000;
  while (stack.length) {
    const { value, path } = stack.pop();
    if (++nodes > MAX_NODES) { leaks.push("$.limite-varredura"); break; }
    if (typeof value === "string") {
      if (variants.some(v => value.includes(v))) leaks.push(path);
      continue;
    }
    if (!value || typeof value !== "object") continue;
    if (seen.has(value)) continue;
    seen.add(value);
    if (Array.isArray(value)) {
      for (let i = value.length - 1; i >= 0; i--)
        stack.push({ value: value[i], path: path + "[" + i + "]" });
      continue;
    }
    Object.entries(value).forEach(([key, v]) => {
      if (credentialKeyHit(key) && v !== null && v !== undefined && v !== "")
        leaks.push(path + "." + key);
      stack.push({ value: v, path: path + "." + key });
    });
  }
  return [...new Set(leaks)];
}
export function findCredentialLeaksInText(text, secrets) {
  const body = String(text || "");
  const leaks = [];
  (Array.isArray(secrets) ? secrets : []).map(v => String(v || ""))
    .filter(v => v.length >= 4).forEach(secret => {
      if (secretVariants(secret).some(v => body.includes(v))) leaks.push("texto:valor");
    });
  if (/nvapi[^"\s]*/i.test(body) || /"(?:client[_-]?id|client[_-]?secret|api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|password|pin[_-]?hash|recovery[_-]?code)"\s*:/i.test(body))
    leaks.push("texto:chave");
  return [...new Set(leaks)];
}
export function assertNoCredentials(payload, secrets, label) {
  const leaks = typeof payload === "string"
    ? findCredentialLeaksInText(payload, secrets)
    : findCredentialLeaks(payload, secrets);
  if (leaks.length)
    throw new Error("Barreira de segurança: " + (label || "payload") +
      " contém credenciais (" + leaks.slice(0, 5).join(", ") +
      "). Nada foi gravado na Drive.");
}

export function assertNoCredentialsInText(text, secrets, label) {
  return assertNoCredentials(String(text || ""), secrets, label);
}

export const HandballDeviceSafety = Object.freeze({
  DEVICE_ROLES, ROLE_LABELS, normalizeDeviceRole, roleLabel, canRegisterLive,
  cloudAccountOnboardingState, cloudAccountOnboardingComplete, isTestGame,
  databaseSummary, summaryText, writerText, sanitizeWriter, makeWriter,
  inspectionFingerprint, confirmationMatches, credentialFingerprint, inspectionContext, assessSyncSafety,
  shrinkingDeletions, unexpectedSummaryShrink, findCredentialLeaks, findCredentialLeaksInText, assertNoCredentials,
  assertNoCredentialsInText
});
