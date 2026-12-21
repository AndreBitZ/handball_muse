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
  return normalizeDeviceRole(role) !== "postgame";
}

// Onboarding exacto pedido pelo Andre (21 dez 2026): aparelho novo pede
// primeiro os dados Google de sincronizacao e so depois criar PIN. Nas
// aberturas seguintes, com Google completo, pede apenas PIN. Um aparelho
// parcialmente configurado retoma no passo em falta sem repetir valores
// ja guardados (campos mascarados nascem vazios = manter).
export function googleOnboardingState(config) {
  const c = config || {};
  const credentials = /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test(c.clientId || "") &&
    String(c.apiKey || "").length >= 20;
  const role = !!normalizeDeviceRole(c.deviceRole) || !!c.lastSync; // legado ja sincronizado = Ao vivo
  const folder = !!(c.folderChosen && c.folderId);
  const inspected = !!(c.pendingInspection && c.pendingInspection.fingerprint &&
    c.pendingInspection.folderId === c.folderId);
  const inspectionBlocked = inspected && Array.isArray(c.pendingInspection.blockers) &&
    c.pendingInspection.blockers.length > 0;
  const confirmed = !!(c.lastSync ||
    (c.firstConnection && c.firstConnection.status === "confirmed"));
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
export function googleOnboardingComplete(config) {
  return googleOnboardingState(config).complete;
}

const gamesOf = db => (db && Array.isArray(db.games) ? db.games : []);
export function databaseSummary(db) {
  const games = gamesOf(db);
  const real = games.filter(g => g && !g.teste);
  return {
    revision: Number(db && db.revision) || 0,
    games: games.length,
    realGames: real.length,
    testGames: games.length - real.length,
    events: games.reduce((n, g) => n + ((g && g.events && g.events.length) || 0), 0),
    realEvents: real.reduce((n, g) => n + ((g && g.events && g.events.length) || 0), 0),
    atletas: db && db.atletas && typeof db.atletas === "object" ? Object.keys(db.atletas).length : 0,
    treinos: db && Array.isArray(db.treinos) ? db.treinos.length : 0,
    checksum: (db && (db.manifestChecksum || db.checksum)) || null,
    updatedAt: (db && db.updatedAt) || null,
    lastWriter: sanitizeWriter(db && (db.lastWriter || null)) ||
      (db && db.deviceId ? { deviceId: String(db.deviceId), deviceName: "", role: null, at: db.updatedAt || null, revision: Number(db.revision) || 0 } : null)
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
export function makeWriter({ deviceId, deviceName, role, revision, appVersion, at }) {
  return sanitizeWriter({ deviceId, deviceName, role, revision, appVersion, at: at || new Date().toISOString() });
}

// Confirmacao da primeira ligacao fica ligada ao que foi inspeccionado:
// pasta + revisao + checksum + contagens. Se a Drive mudar entre inspeccao
// e primeira escrita, a confirmacao caduca e e preciso inspeccionar outra vez.
export function inspectionFingerprint(folderId, summary) {
  if (!folderId || !summary) return null;
  return [folderId, summary.revision, summary.checksum || "sem-checksum",
    summary.realGames, summary.realEvents, summary.atletas].join("|");
}
export function confirmationMatches(confirmation, folderId, summary) {
  if (!confirmation || confirmation.status !== "confirmed") return false;
  return confirmation.fingerprint === inspectionFingerprint(folderId, summary);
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
    blockers.push("Primeira ligação deste aparelho ainda em só-leitura: inspecciona a base da Drive (botão Inspeccionar base Drive — só leitura), confirma jogos/eventos/revisão e só depois sincroniza. Nada foi gravado.");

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

  if (known && remote.revision >= knownRevision &&
      (remote.realGames < known.realGames || remote.realEvents < known.realEvents))
    strong.push("A base da Drive ficou mais pequena que a conhecida: conhecida " + known.realGames + " jogo(s)/" + known.realEvents +
      " eventos, Drive agora " + remote.realGames + " jogo(s)/" + remote.realEvents +
      " eventos. Substituir maior por menor só com confirmação forte e backup antes de gravar.");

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

// Apagamentos locais que encolheriam a base remota (tombstones): substituir
// maior por menor exige confirmacao forte mesmo com fusao por evento.
export function shrinkingDeletions(localStore, remote) {
  const deletedGames = (localStore && localStore.deletedGames) || {};
  const games = gamesOf(remote).filter(g => g && !g.teste &&
    deletedGames[g.id] && String(deletedGames[g.id]) > String(g.updatedAt || ""));
  let events = 0;
  const localById = new Map(gamesOf(localStore).map(g => [g && g.id, g]));
  gamesOf(remote).forEach(g => {
    if (!g || g.teste) return;
    const local = localById.get(g.id);
    const deletedIds = new Set((local && local.deletedEventIds) || []);
    if (deletedIds.size) events += (g.events || []).filter(e => e && deletedIds.has(e.id)).length;
  });
  return { games: games.length, events };
}

// Barreira de credenciais: nenhum payload/fragmento/export pode conter
// valores de credenciais deste aparelho nem chaves de credencial.
const CREDENTIAL_KEYS = /^(clientId|apiKey|nvidiaApiKey|accessToken|refreshToken|clientSecret|password|secret|token|pin|pinHash|pinSalt|recoveryCode|recoveryHash|recoverySalt|localLock)$/i;
export function findCredentialLeaks(value, secretValues, path) {
  const leaks = [];
  const secrets = (secretValues || []).filter(s => typeof s === "string" && s.length >= 12);
  const walk = (v, p, depth) => {
    if (depth > 14 || v == null) return;
    if (typeof v === "string") {
      secrets.forEach(s => { if (v.includes(s)) leaks.push(p || "(raiz)"); });
      return;
    }
    if (Array.isArray(v)) { v.forEach((x, i) => walk(x, p + "[" + i + "]", depth + 1)); return; }
    if (typeof v === "object") {
      Object.entries(v).forEach(([k, x]) => {
        if (CREDENTIAL_KEYS.test(k) && typeof x === "string" && x.length >= 8)
          leaks.push((p ? p + "." : "") + k);
        walk(x, (p ? p + "." : "") + k, depth + 1);
      });
    }
  };
  walk(value, path || "", 0);
  return [...new Set(leaks)];
}
export function assertNoCredentials(value, secretValues, label) {
  const leaks = findCredentialLeaks(value, secretValues);
  if (leaks.length)
    throw new Error("Segurança: credencial detectada em " + (label || "payload") +
      " (" + leaks.join(", ") + "). Nada foi gravado; credenciais ficam só neste aparelho.");
  return true;
}
export function assertNoCredentialsInText(text, secretValues, label) {
  const secrets = (secretValues || []).filter(s => typeof s === "string" && s.length >= 12);
  const hit = secrets.some(s => String(text || "").includes(s));
  if (hit)
    throw new Error("Segurança: credencial detectada em " + (label || "ficheiro") +
      ". Nada foi gravado; credenciais ficam só neste aparelho.");
  return true;
}

export const HandballDeviceSafety = Object.freeze({
  DEVICE_ROLES, ROLE_LABELS, normalizeDeviceRole, roleLabel, canRegisterLive,
  googleOnboardingState, googleOnboardingComplete,
  databaseSummary, summaryText, writerText, sanitizeWriter, makeWriter,
  inspectionFingerprint, confirmationMatches, assessSyncSafety,
  shrinkingDeletions, findCredentialLeaks, assertNoCredentials,
  assertNoCredentialsInText
});
