
export const PRINCIPAL_WRITABLE_KINDS = Object.freeze(["jogo","atletas","treinos","fap","meta","posjogo","playbook","recuperacao","coachos","gestao","gestao-eventos","gestao-sessoes","gestao-disponibilidade","gestao-desenvolvimento","gestao-biblioteca","gestao-operacao","gestao-meta","organizacao"]);
export const LIVE_WRITABLE_KINDS = Object.freeze(["jogo", "atletas", "meta"]);
// Alias histórico: âmbito restrito agora é do iPad Ao vivo/consulta.
export const POSTGAME_WRITABLE_KINDS = LIVE_WRITABLE_KINDS;
export function writableKindsForRole(role) {
  return role === "principal" || role === "postgame" ? PRINCIPAL_WRITABLE_KINDS :
    role === "live" ? LIVE_WRITABLE_KINDS : Object.freeze([]);
}
export function roleWriteScopeText(role) {
  if (role === "principal" || role === "postgame")
    return "Principal (Mac): gestão, base de dados, análise, pós-jogo, TESTE local e sincronização completa estrutural. Jogos reais registam-se no iPad.";
  if (role === "live")
    return "Ao vivo/consulta (iPad): regista jogos reais/eventos e consulta; gestão estrutural, base de dados e pós-jogo fazem-se no Mac Principal.";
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
  const localDeleted = (local && local.posjogo && local.posjogo.deletedGames) || {};
  const remoteDeleted = (remote && remote.posjogo && remote.posjogo.deletedGames) || {};
  Object.entries(localDeleted).forEach(([id, when]) => {
    const r = remoteDeleted[id];
    if (!r || String(when) > String(r)) out.push("posjogo.deletedGames:" + id);
  });
  return out;
}

function stableText(value) {
  if (value === null || typeof value !== "object")
    return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return "[" + value.map(stableText).join(",") + "]";
  return "{" + Object.keys(value).filter(k => value[k] !== undefined).sort()
    .map(k => JSON.stringify(k) + ":" + stableText(value[k])).join(",") + "}";
}
const sameContent = (a, b) => stableText(a ?? null) === stableText(b ?? null);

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
  if (fragment.kind === "organizacao") return true;
  if (fragment.kind === "fap")
    return sameContent(data.fap || null, remoteStore.fap || null);
  return false;
}

// Campos do fragmento meta que NAO sao preferencias: o Mac nunca os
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

export function assessRoleWrite(input) {
  const o = input || {};
  const role = ["principal","postgame"].includes(o.role) ? "principal" : o.role === "live" ? "live" : null;
  const blockers = [], warnings = [];
  if (!role) {
    blockers.push("Papel deste aparelho por escolher: sem âmbito de escrita, nada é gravado.");
    return { ok: false, blockers, warnings, changed: [] };
  }
  if (role === "principal") return { ok: true, blockers, warnings, changed: [] };
  const writable = writableKindsForRole(role);
  const changed = changedFragmentKeys(o.baseline, o.localFragments);
  if (o.payloadFragments) {
    const remote = new Map((o.remoteFragments || []).map(f => [f.key, f.checksum]));
    const bad = o.payloadFragments.filter(f =>
      !writable.includes(f.kind) && remote.get(f.key) !== f.checksum);
    if (bad.length) blockers.push("Âmbito de escrita do iPad: payload fora do âmbito (" +
      bad.map(f => f.key).join(", ") + "). Nada foi gravado.");
    return { ok: !blockers.length, blockers, warnings, changed: changed || [] };
  }
  const structuralLocal=[];
  const absentIds=(localRows,remoteRows,label)=>{const remoteIds=new Set((remoteRows||[]).map(r=>r&&r.id));
    (localRows||[]).forEach(r=>{if(r&&r.id&&!remoteIds.has(r.id))structuralLocal.push(label+":"+r.id);});};
  ["events","sessions","availability","development","library","boards","operation","communications"].forEach(k=>
    absentIds(o.localStore?.gestao?.[k],o.remoteStore?.gestao?.[k],"gestao-"+k));
  absentIds(o.localStore?.playbook?.plays,o.remoteStore?.playbook?.plays,"playbook");
  absentIds(o.localStore?.recuperacao?.records,o.remoteStore?.recuperacao?.records,"recuperacao");
  if(structuralLocal.length)blockers.push("Âmbito de escrita do iPad: gestão/Playbook/recuperação local por publicar ("+structuralLocal.join(", ")+") não é apagada nem publicada pelo Ao vivo/consulta. Publica uma vez como Principal ou exporta antes de sincronizar; nada foi gravado.");
  if (o.adoptRemoteExternal)
    return { ok: blockers.length===0, blockers, warnings, changed: changed || [], deferredToPayload: true };
  if (changed) {
    const forbidden = changed.filter(f =>
      !writable.includes(f.kind) &&
      !fragmentEquivalentToRemote(f, o.remoteStore));
    if (forbidden.length) {
      const kinds = [...new Set(forbidden.map(f => KIND_LABELS[f.kind] || f.kind))].join(", ");
      blockers.push("Âmbito de escrita do iPad: alteraste " + kinds +
        " neste aparelho (" + forbidden.map(f => f.key).join(", ") +
        "). Gestão, base de dados, Playbook, Coach OS, treinos, FAP e pós-jogo fazem-se no Mac Principal. Nada foi gravado.");
    }
  } else if (o.pendingLocal) {
    const edits = localEditsBeyondRemote(o.localStore, o.remoteStore).filter(e=>e.startsWith("treinos:")||e==="fap");
    if (edits.length)
      blockers.push("Âmbito de escrita do iPad: edições estruturais/gestão neste aparelho que a Drive não tem (" +
        edits.join(", ") + "). Faz essas alterações no Mac Principal. Nada foi gravado.");
  }
  const tombs = newTombstones(o.localStore, o.remoteStore);
  if (tombs.length)
    blockers.push("Âmbito de escrita do iPad: apagamentos marcados neste aparelho (" +
      tombs.join(", ") + ") não são devolvidos pelo Ao vivo/consulta. Apaga no Mac Principal. Nada foi gravado.");
  const metaDiffs = metaForbiddenDiffs(o.localStore, o.remoteStore)
    .filter(field => !field.startsWith("deleted"));
  if (metaDiffs.length && o.pendingLocal)
    warnings.push("Âmbito de escrita do iPad: " + metaDiffs.join(", ") +
      " neste aparelho difere da Drive e não é devolvido pelo Ao vivo/consulta; fica o valor da Drive. Muda no Mac Principal se for intencional.");
  return { ok: blockers.length === 0, blockers, warnings, changed: changed || [] };
}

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
