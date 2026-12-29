// handball_muse dominio pos-jogo: 22d-posjogo-ambito.mjs (bloco C, extraido de 22-posjogo-sync.mjs sem mudar comportamento).
// Ambito de escrita por papel e deteccao de edicoes fora do remoto.

export const POSTGAME_WRITABLE_KINDS = Object.freeze(["posjogo", "meta", "playbook", "recuperacao", "coachos", "gestao",
  "gestao-eventos", "gestao-sessoes", "gestao-disponibilidade",
  "gestao-desenvolvimento", "gestao-biblioteca", "gestao-operacao",
  "gestao-meta"]);
export function roleWriteScopeText(role) {
  if (role === "postgame")
    return "Este aparelho (Mac) só devolve metadados pós-jogo YouTube: link, offsets, calibração, margens, padrões de margem, timestamps, estados de revisão e selecções de consulta, além da biblioteca Playbook, recuperação manual Coach OS, cobertura/entrevista e Gestão (agenda, convocatórias e presenças). Metadados antigos arquivados são preservados sem acesso; jogos, eventos, atletas e treinos são escritos no iPad.";
  if (role === "live")
    return "Este aparelho (iPad) escreve jogos, eventos, atletas, treinos e metadados pós-jogo.";
  return "Papel por escolher: sem âmbito de escrita definido.";
}

const KIND_LABELS = {
  jogo: "jogos/eventos", atletas: "atletas", treinos: "treinos",
  fap: "dados FAP", meta: "preferências/apagamentos", posjogo: "metadados pós-jogo", playbook: "biblioteca Playbook", recuperacao: "recuperação manual Coach OS", coachos: "cobertura/entrevista Coach OS", gestao: "agenda/convocatorias/presencas",
  "gestao-eventos": "agenda/convocatorias/presencas",
  "gestao-sessoes": "sessoes/modelos", "gestao-disponibilidade": "disponibilidade",
  "gestao-desenvolvimento": "desenvolvimento", "gestao-biblioteca": "biblioteca/quadro",
  "gestao-operacao": "operacao/comunicacao", "gestao-meta": "gestao meta/conflitos", organizacao: "organizacao por equipas"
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
  // Apagar um JOGO tambem nao e metadado pos-jogo: tombstone novo em
  // posjogo.deletedGames bloqueia igual. Apagar cortes/seleccoes e
  // pos-jogo legitimo e nao entra aqui.
  const localDeleted = (local && local.posjogo && local.posjogo.deletedGames) || {};
  const remoteDeleted = (remote && remote.posjogo && remote.posjogo.deletedGames) || {};
  Object.entries(localDeleted).forEach(([id, when]) => {
    const r = remoteDeleted[id];
    if (!r || String(when) > String(r)) out.push("posjogo.deletedGames:" + id);
  });
  return out;
}

// Igualdade canonica para comparar fragmento local com a copia da Drive
// sem depender da ordem das chaves.
function stableText(value) {
  if (value === null || typeof value !== "object")
    return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return "[" + value.map(stableText).join(",") + "]";
  return "{" + Object.keys(value).filter(k => value[k] !== undefined).sort()
    .map(k => JSON.stringify(k) + ":" + stableText(value[k])).join(",") + "}";
}
const sameContent = (a, b) => stableText(a ?? null) === stableText(b ?? null);

// Jogo local igual ao da Drive excepto carimbo/espelho de video/derivados:
// nao e edicao do Mac. E o caso envenenado por versoes antigas, em que
// guardar video/cortes chamava save e mexia so no updatedAt do jogo.
function gameEquivalent(localGame, remoteGame) {
  if (!localGame || !remoteGame) return false;
  const strip = g => {
    const c = { ...(g || {}) };
    delete c.updatedAt; delete c.videoUrl; delete c.videoOffsets;
    delete c.videoOffsetSeconds; delete c.videoLocal;
    delete c.derivedKey; delete c.derivedRevision;
    return c;
  };
  return sameContent(strip(localGame), strip(remoteGame));
}

// Um fragmento proibido alterado desde a baseline so bloqueia se o
// conteudo local tambem difere da Drive. Se ja e igual ao remoto (ex.:
// so updatedAt mexido por guardar pos-jogo numa versao antiga, ou o
// iPad ja gravou o mesmo), nao ha nada proibido para devolver.
function fragmentEquivalentToRemote(fragment, remoteStore) {
  if (!fragment || !remoteStore) return false;
  const data = fragment.data || {};
  if (fragment.kind === "jogo") {
    const remoteGame = (remoteStore.games || [])
      .find(g => g && g.id === fragment.key.slice(5));
    return gameEquivalent(data.game, remoteGame);
  }
  if (fragment.kind === "atletas")
    return sameContent(data.atletas || {}, remoteStore.atletas || {});
  if (fragment.kind === "treinos")
    return sameContent(data.treinos || [], remoteStore.treinos || []);
  // Organizacao e derivada de jogos/atletas/FAP: sozinha nao e edicao
  // do Mac. Se a fonte proibida mudou, esse fragmento bloqueia na mesma;
  // o plano reutiliza a organizacao da Drive ate o iPad a migrar.
  if (fragment.kind === "organizacao") return true;
  if (fragment.kind === "fap")
    return sameContent(data.fap || null, remoteStore.fap || null);
  return false;
}

// Campos do fragmento meta que NAO sao preferencias: o Mac nunca os
// devolve. O plano de escrita reconstroi o meta com estes campos da
// Drive + preferencias locais; aqui detecta-se a tentativa para avisar
// em vez de descartar em silencio.
export const META_FORBIDDEN_FIELDS = Object.freeze([
  "minhaEquipa", "equipas", "deletedGames", "deletedTreinos",
  "deletedAtletas"]);
export function metaForbiddenDiffs(localStore, remoteStore) {
  if (!localStore || !remoteStore) return [];
  const diffs = [];
  META_FORBIDDEN_FIELDS.forEach(field => {
    const local = field === "minhaEquipa"
      ? String(localStore[field] || "") : (localStore[field] ?? null);
    const remote = field === "minhaEquipa"
      ? String(remoteStore[field] || "") : (remoteStore[field] ?? null);
    if (!sameContent(local, remote)) diffs.push(field);
  });
  return diffs;
}

// Avalia se este aparelho pode gravar o que mudou localmente.
// Entradas: role, baseline, localFragments, localStore, remoteStore,
// pendingLocal (ha alteracoes locais por enviar neste aparelho).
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
    const forbidden = changed.filter(f =>
      !POSTGAME_WRITABLE_KINDS.includes(f.kind) &&
      !fragmentEquivalentToRemote(f, o.remoteStore));
    if (forbidden.length) {
      const kinds = [...new Set(forbidden.map(f => KIND_LABELS[f.kind] || f.kind))].join(", ");
      blockers.push("Âmbito de escrita do Mac: alteraste " + kinds +
        " neste aparelho (" + forbidden.map(f => f.key).join(", ") +
        "). No Pós-jogo só se devolvem metadados de vídeo/cortes; jogos, eventos, atletas e treinos escrevem-se no iPad (Ao vivo). Nada foi gravado. Sincroniza no iPad ou desfaz a alteração aqui.");
    }
  } else if (o.pendingLocal) {
    // Sem baseline valida (primeira sync, upgrade ou migracao por fazer)
    // e com alteracoes locais pendentes: heuristica completa. Copia
    // local antiga nao conta; edicao nova/mais recente que a Drive conta.
    const edits = localEditsBeyondRemote(o.localStore, o.remoteStore);
    if (edits.length)
      blockers.push("Âmbito de escrita do Mac: edições de jogos/atletas/treinos/FAP neste aparelho que a Drive não tem (" +
        edits.join(", ") + "). No Pós-jogo só se devolvem metadados de vídeo/cortes; escreve jogos e eventos no iPad (Ao vivo). Nada foi gravado.");
  }
  const tombs = newTombstones(o.localStore, o.remoteStore);
  if (tombs.length)
    blockers.push("Âmbito de escrita do Mac: apagamentos marcados neste aparelho (" +
      tombs.join(", ") + ") não são devolvidos pelo Pós-jogo. Apaga no iPad (Ao vivo). Nada foi gravado.");
  const metaDiffs = metaForbiddenDiffs(o.localStore, o.remoteStore)
    .filter(field => !field.startsWith("deleted"));
  if (metaDiffs.length && o.pendingLocal)
    warnings.push("Âmbito de escrita do Mac: " + metaDiffs.join(", ") +
      " neste aparelho difere da Drive e não é devolvido pelo Pós-jogo; fica o valor da Drive. Muda no iPad (Ao vivo) se for intencional.");
  return { ok: blockers.length === 0, blockers, warnings, changed: changed || [] };
}

// Heuristica sem baseline: edicoes locais que o remoto nao tem (entidade
// nova ou mais recente que a copia da Drive). Copia local antiga (Drive
// mais nova) nao conta: e adopcao, nao edicao do Mac.
export function localEditsBeyondRemote(localStore, remoteStore) {
  const edits = [];
  const remoteGames = new Map(((remoteStore && remoteStore.games) || []).map(g => [g && g.id, g]));
  ((localStore && localStore.games) || []).forEach(g => {
    if (!g || !g.id || g.teste) return;
    const r = remoteGames.get(g.id);
    if (!r) { if ((g.events || []).length || g.finished) edits.push("jogo:" + g.id); return; }
    if (gameEquivalent(g, r)) return;
    const remoteEventIds = new Set((r.events || []).map(e => e && e.id).filter(Boolean));
    const newEvents = (g.events || []).filter(e => e && e.id && !remoteEventIds.has(e.id));
    if (newEvents.length && String(g.updatedAt || "") >= String(r.updatedAt || ""))
      edits.push("jogo:" + g.id + " (" + newEvents.length + " evento(s) novo(s))");
    else if (String(g.updatedAt || "") > String(r.updatedAt || ""))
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
  const remoteAtletas = (remoteStore && remoteStore.atletas) || {};
  Object.entries((localStore && localStore.atletas) || {}).forEach(([cipa, a]) => {
    if (!a || (localStore.deletedAtletas || {})[cipa]) return;
    const r = remoteAtletas[cipa];
    if (!r) { edits.push("atletas:" + cipa); return; }
    const strip = x => { const c = { ...(x || {}) };
      if (c.dataNascimento) { c.anoNascimento = c.anoNascimento || String(c.dataNascimento).slice(0, 4); delete c.dataNascimento; }
      return c; };
    if (!sameContent(strip(a), strip(r)) &&
        String(a.updatedAt || a.posicaoEditadaEm || "") >
          String(r.updatedAt || r.posicaoEditadaEm || ""))
      edits.push("atletas:" + cipa);
  });
  const officialStamp = f => String((f && (f.actualizado || f.updatedAt || f.dataRecolha)) || "");
  if (localStore && localStore.fap && localStore.fap.escaloes &&
      remoteStore && remoteStore.fap && remoteStore.fap.escaloes &&
      !sameContent(localStore.fap, remoteStore.fap) &&
      officialStamp(localStore.fap) > officialStamp(remoteStore.fap))
    edits.push("fap");
  return [...new Set(edits)];
}
