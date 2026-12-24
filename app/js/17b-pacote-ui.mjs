// handball_muse 17b-pacote-ui.mjs - UI do pacote prioritario.
// Hoje configuravel, foco numa jogadora no Ao vivo, reconciliacao FAP e
// avaliacao defensiva pos-jogo. Video continua MP4 local/YouTube, nunca Drive.
import { ctx, registerModule, callModule } from "./contexto.mjs?v=v8.113.0";
import { escHtml, resultLabel, semAcentos , mostrarMensagem, confirmarNaApp} from "./01-utils-xg.mjs?v=v8.113.0";
import { HandballPriority } from "./17-pacote-prioritario.mjs?v=v8.113.0";

const $ = (...a) => callModule("$", ...a);
const save = (...a) => callModule("save", ...a);
const render = (...a) => callModule("render", ...a);
const fmtClock = s => s == null || !Number.isFinite(Number(s)) ? "tempo desconhecido" :
  String(Math.floor(Number(s) / 60)).padStart(2, "0") + ":" + String(Math.floor(Number(s) % 60)).padStart(2, "0");
const score = g => ["MinhaEquipa", "Adversário"].map(eq =>
  (g.events || []).filter(e => e.equipa === eq && e.resultado === "Golo").length);
const finishedReal = () => (ctx.store.games || []).filter(g => g.finished && !g.teste)
  .sort((a, b) => String(b.date).localeCompare(String(a.date)));

function dashboardTile(id) {
  const games = (ctx.store.games || []).filter(g => !g.teste);
  const finished = finishedReal(), last = finished[0];
  const empty = games.filter(g => !g.finished && !(g.events || []).length).length;
  if (id === "base") return ["Jogos reais na base", games.filter(g => (g.events || []).length || g.finished).length,
    games.reduce((n, g) => n + (g.events || []).length, 0) + " eventos · " + empty + " vazio(s) por terminar"];
  if (id === "atletas") return ["Atletas com CIPA", Object.keys(ctx.store.atletas || {}).length,
    Object.values(ctx.store.atletas || {}).filter(a => a.fotoUrl).length + " com foto FPA"];
  if (id === "ultimo-jogo") return ["Ultimo jogo", last ? score(last).join("–") : "—",
    last ? last.date + " · " + last.teamName + " x " + last.oppName + " · " + last.escalao : "Sem jogos terminados"];
  if (id === "sincronizacao") return ["Sincronizacao Drive", ctx.driveConfig.lastSync ? "✓" : "○",
    (ctx.driveConfig.lastSync || "ainda nao confirmada") + (ctx.store.pendingDriveSync ? " · alteracoes por enviar" : "")];
  if (id === "forma") {
    if (!last) return ["Forma recente", "—", "Sem jogos terminados"];
    const same = finished.filter(g => g.escalao === last.escalao && g.teamName === last.teamName).slice(0, 5);
    const form = same.map(g => { const s = score(g); return s[0] > s[1] ? "V" : s[0] < s[1] ? "E" : "D"; }).join(" ");
    return ["Forma recente", form || "—", last.teamName + " · " + last.escalao + " · ultimos " + same.length];
  }
  if (id === "ataque-defesa") {
    if (!last) return ["Ataque e defesa", "—", "Sem jogos terminados"];
    const same = finished.filter(g => g.escalao === last.escalao && g.teamName === last.teamName);
    const gm = same.reduce((n, g) => n + score(g)[0], 0), gs = same.reduce((n, g) => n + score(g)[1], 0);
    return ["Ataque e defesa", same.length ? (gm / same.length).toFixed(1).replace(".",",") + " / " + (gs / same.length).toFixed(1).replace(".",",") : "—",
      "golos marcados/sofridos por jogo · " + last.escalao + " · n=" + same.length];
  }
  if (id === "fap") {
    const esc = ctx.store.fap && ctx.store.fap.escaloes || {};
    const counts = Object.entries(esc).map(([k, v]) => k + " " + ((v.jogos || []).length) + " jogos/" +
      ((v.equipas || []).length) + " equipas").join(" · ");
    return ["Dados FAP", Object.keys(esc).length ? "✓" : "○",
      counts || "sem FAP sincronizado; entra pela Drive"];
  }
  if (id === "reconciliacao") {
    let pending = 0, matched = 0;
    finished.forEach(g => {
      const r = HandballPriority.reconcileGame(g, ctx.store.fap);
      if (r.matched) { matched++; pending += r.pending; }
    });
    return ["Reconciliacao pendente", pending, matched + " jogo(s) com boletim FAP correspondente"];
  }
  if (id === "treino") {
    const since = Date.now() - 7 * 86400000;
    const sessions = (ctx.store.treinos || []).filter(s => new Date(s.date).getTime() >= since);
    const load = sessions.reduce((n, s) => n + (s.presencas || [])
      .filter(p => p.presente).reduce((m, p) => m + (Number(p.carga) || 0) * (Number(p.duracaoMin) || 0), 0), 0);
    return ["Carga de treino", Math.round(load), sessions.length + " sessao(oes) nos ultimos 7 dias · RPE x minutos"];
  }
  if (id === "alvos") {
    const n = last && last.targets ? Object.values(last.targets).filter(v => v !== "" && v != null).length : 0;
    return ["Alvos do ultimo jogo", n, last ? last.teamName + " x " + last.oppName : "Sem jogo terminado"];
  }
  return [id, "—", ""];
}
function dashboardHtml() {
  const selected = HandballPriority.normalizeDashboardTiles(ctx.store.dashboardTiles);
  const cards = selected.map(id => {
    const [label, value, hint] = dashboardTile(id);
    return `<div class="hm-card dashCard dash-${escHtml(id)}"><span class="dashLabel">${escHtml(label)}</span><b>${escHtml(value)}</b><span class="hint">${escHtml(hint)}</span></div>`;
  }).join("");
  const editor = HandballPriority.DASHBOARD_TILES.map(t => {
    const idx = selected.indexOf(t.id);
    return `<div class="gameRow"><label style="flex:1"><input type="checkbox" data-dashboard-tile="${t.id}" ${idx >= 0 ? "checked" : ""}> ${escHtml(t.label)}</label>
      ${idx >= 0 ? `<span><button class="hm-btn" data-dashboard-move="${t.id}|-1" ${idx === 0 ? "disabled" : ""}>↑</button>
      <button class="hm-btn" data-dashboard-move="${t.id}|1" ${idx === selected.length - 1 ? "disabled" : ""}>↓</button></span>` : ""}</div>`;
  }).join("");
  return `<div class="dashGrid">${cards}</div>
    <details style="margin-top:10px"><summary style="font-weight:800;padding:10px 0">Escolher e ordenar tiles do Hoje</summary>
    <p class="hint">A escolha fica guardada e sincroniza com as preferencias da Drive.</p>${editor}</details>`;
}
function bindDashboard() {
  document.querySelectorAll("[data-dashboard-tile]").forEach(box => box.onchange = () => {
    let selected = HandballPriority.normalizeDashboardTiles(ctx.store.dashboardTiles);
    if (box.checked && !selected.includes(box.dataset.dashboardTile)) selected.push(box.dataset.dashboardTile);
    if (!box.checked) selected = selected.filter(id => id !== box.dataset.dashboardTile);
    if (!selected.length) { mostrarMensagem("Mantem pelo menos um tile no Hoje."); box.checked = true; return; }
    ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,store=>{
      store.dashboardTiles=selected;
      store.prefsUpdatedAt=new Date().toISOString();
    },{snapshotKeys:["dashboardTiles","prefsUpdatedAt"]});
    save();
    callModule("renderCreateTab");
  });
  document.querySelectorAll("[data-dashboard-move]").forEach(btn => btn.onclick = () => {
    const [id, delta] = btn.dataset.dashboardMove.split("|");
    const selected = HandballPriority.normalizeDashboardTiles(ctx.store.dashboardTiles);
    const i = selected.indexOf(id), j = i + Number(delta);
    if (i < 0 || j < 0 || j >= selected.length) return;
    [selected[i], selected[j]] = [selected[j], selected[i]];
    ctx.mutateStore(ctx.domainActions.PREFERENCES_UPDATED,store=>{
      store.dashboardTiles=selected;
      store.prefsUpdatedAt=new Date().toISOString();
    },{snapshotKeys:["dashboardTiles","prefsUpdatedAt"]});
    save();
    callModule("renderCreateTab");
  });
}

function focusOptions() {
  const out = [];
  [["MinhaEquipa", ctx.game.teamName], ["Adversário", ctx.game.oppName]].forEach(([equipa, team]) => {
    (ctx.game.rosters[equipa] || []).forEach(p => out.push({
      value: [equipa, p[0], p[2] || ""].join("|"),
      label: team + " · nº" + p[0] + " " + semAcentos(p[1]),
      focus: { equipa, numero: p[0], nome: semAcentos(p[1]), cipa: p[2] ? String(p[2]) : null }
    }));
  });
  return out;
}
function applyFocusSelection() {
  const f = ctx.game.focusPlayer;
  if (!f) return false;
  const p = (ctx.game.rosters[f.equipa] || []).find(x =>
    (f.cipa && String(x[2] || "") === String(f.cipa)) || Number(x[0]) === Number(f.numero));
  if (!p) return false;
  ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
    g.team=f.equipa;g.player=p;
  },{validate:"lifecycle",snapshot:false});
  return true;
}
function renderFocusPanel() {
  const host = $("focusPanel"); if (!host || !ctx.game) return;
  // Activar/desactivar e so nas Definicoes. Desactivado: sem controlo no
  // Ao vivo e sem foco antigo a bloquear equipa/7m.
  if (!ctx.store.focusModeEnabled) {
    if(ctx.game.focusPlayer!==null)
      ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
        g.focusPlayer=null;
      },{validate:"lifecycle",snapshot:false});
    host.innerHTML = "";
    return;
  }
  const f = ctx.game.focusPlayer || null;
  const opts = focusOptions();
  const current = f ? [f.equipa, f.numero, f.cipa || ""].join("|") : "";
  const s = f ? HandballPriority.focusSummary(ctx.game, f) : null;
  host.innerHTML = `<p class="hint" style="margin:12px 0 4px"><b>Jogadora focada (scouting)</b> — modo activo nas Definições. Escolhe a atleta; regista só as acções dela sem sair do jogo principal.</p>
    <div class="row"><select id="focusPlayerSel" style="flex:2;font-size:16px;padding:12px">
      <option value="">Sem jogadora focada — registo normal das duas equipas</option>
      ${opts.map(o => `<option value="${escHtml(o.value)}" ${o.value === current ? "selected" : ""}>${escHtml(o.label)}</option>`).join("")}
    </select></div>
    ${f && s ? `<p class="warn">Foco activo: ${escHtml(f.equipa === "MinhaEquipa" ? ctx.game.teamName : ctx.game.oppName)} nº${f.numero} ${escHtml(f.nome)} · ${s.goals} golos · ${s.shots} remates · xG total ${String(s.xg).replace(".", ",")} (n=${s.xgShots}) · ${s.losses} perdas · ${s.blocks} blocos · ${s.steals} roubos feitos · ${s.exclusions} exclusoes. Resultado + mapa continuam a gravar no jogo principal.</p>` : ""}`;
  const sel = $("focusPlayerSel");
  if (sel) sel.onchange = () => {
    const found = opts.find(o => o.value === sel.value);
    ctx.mutateGame(ctx.domainActions.GAME_PATCHED,g=>{
      g.focusPlayer=found ? found.focus : null;
      g.updatedAt=new Date().toISOString();
    },{validate:"lifecycle"});
    if (found) applyFocusSelection();
    save(); render();
  };
  if (f) applyFocusSelection();
}

function reconciliationHtml(g) {
  const r = HandballPriority.reconcileGame(g, ctx.store.fap);
  if (!r.matched) return `<h3>Reconciliacao oficial pos-jogo</h3><p class="hint">${escHtml(r.reason)} Sincroniza a Drive/FAP e confirma jornada, data, equipas e ID FPA. Nada e inventado.</p>`;
  const decisions = (g.reconciliacao && g.reconciliacao.decisoes) || [];
  const teamRows = r.teams.map(t => `<tr><td>${escHtml(t.team)}</td><td>${t.app.golos} / ${t.official.golos ?? t.official.boletimGolos}</td>
    <td>${t.app.exclusoes} / ${t.official.exclusoes}</td><td>${t.app.desqualificacoes} / ${t.official.desqualificacoes}</td>
    <td>${t.app.seteGolos}/${t.app.seteTentativas} / ${t.official.sete ? (t.official.sete.golos ?? "—") + "/" + (t.official.sete.tentativas ?? "—") : "nao vem no boletim"}</td></tr>`).join("");
  // P0 dados: sem identidade fiavel nao ha tabela individual (Sheets
  // anonimo so compara equipa, ver notas de identidade).
  const playerRows = r.players.filter(p => (!p.identidadeFiavel ||
      (p.identidadeFiavel.golos && p.identidadeFiavel.exclusoes && p.identidadeFiavel.desqualificacoes)) &&
    (p.diff.golos || p.diff.exclusoes || p.diff.desqualificacoes))
    .map(p => `<tr><td>${escHtml(p.team)}</td><td>${p.numero ?? ""} ${escHtml(p.nome)}</td>
      <td>${p.app.golos} / ${p.official.golos}</td><td>${p.app.exclusoes} / ${p.official.exclusoes}</td>
      <td>${p.app.desqualificacoes} / ${p.official.desqualificacoes}</td></tr>`).join("");
  const proposals = r.proposals.map((p, i) => `<div class="gameRow"><span><b>${escHtml(p.label)}</b><br>
      <span class="hint">${p.kind === "add" ? "Adiciona evento sem tempo/tipo/zona inventados." :
        "Anula o evento escolhido preservando o original na auditoria."}</span></span>
      <span>${p.kind === "excess" ? `<span class="hint">Escolhe exactamente ${p.count} evento(s) a anular:</span>` +
        p.candidates.map((id, ci) => {
        const e = g.events.find(x => x.id === id);
        return `<label style="display:block"><input type="checkbox" data-rec-candidate="${i}" value="${escHtml(id)}" ${ci < p.count ? "checked" : ""}> ${e && e.parte ? e.parte + ".ª parte · " : ""}${fmtClock(e && e.t)} · ${escHtml(e && e.resultado)}${e && e.tipo ? " · " + escHtml(e.tipo) : ""}</label>`;
      }).join("") : ""}
      <button class="hm-btn hm-btn-primary" data-rec-apply="${i}" style="padding:12px">Aplicar correccao</button></span></div>`).join("");
  return `<h3>Reconciliacao oficial pos-jogo — app vs boletim FAP</h3>
    <p class="hint">Jogo FAP correspondente por ${escHtml(r.reason)}: ${escHtml(r.fapGame.casa)} x ${escHtml(r.fapGame.fora)} · ${escHtml(r.fapGame.jornada || "")} · ${escHtml(r.fapGame.data || "")}. Dados obtidos e Dados FAP continuam separados; correccao so com confirmacao e auditoria, original nunca apagado.</p>
    <div class="tableWrap"><table><tr><th>Equipa</th><th>Golos app/FAP</th><th>Excl. app/FAP</th><th>Desq. app/FAP</th><th>7m golos/tent. app/FAP</th></tr>${teamRows}</table></div>
    ${playerRows ? `<h4>Diferencas por jogadora</h4><div class="tableWrap"><table><tr><th>Equipa</th><th>Jogadora</th><th>Golos</th><th>Excl.</th><th>Desq.</th></tr>${playerRows}</table></div>` :
      '<p class="hint">Sem diferencas por jogadora fiaveis em golos, exclusoes ou desqualificacoes.</p>'}
    ${r.differences.length ? `<h4>Notas e limites da fonte</h4>${r.differences.map(d =>
      `<p class="hint">• ${escHtml(d.text)}</p>`).join("")}` : ""}
    ${proposals ? `<h4>Correccao assistida</h4>${proposals}` : '<p class="hint">Sem propostas de correccao pendentes.</p>'}
    ${decisions.length ? `<h4>Auditoria de reconciliacao</h4>${decisions.map(d =>
      `<div class="gameRow"><span>${escHtml(d.at)} · ${escHtml(d.kind)} ${escHtml(d.field)} · nº${d.numero ?? ""} ${escHtml(d.nome)} · x${d.count}</span>
       <button class="hm-btn" data-rec-undo="${escHtml(d.id)}">Desfazer</button></div>`).join("")}` : ""}`;
}
function bindReconciliation(g, rerender) {
  const r = HandballPriority.reconcileGame(g, ctx.store.fap);
  document.querySelectorAll("[data-rec-apply]").forEach(btn => btn.onclick = async () => {
    const p = r.proposals[Number(btn.dataset.recApply)]; if (!p) return;
    const checked = [...document.querySelectorAll('[data-rec-candidate="' + btn.dataset.recApply + '"]:checked')]
      .map(x => x.value);
    if (p.kind === "excess" && checked.length !== p.count) {
      mostrarMensagem("Escolhe exactamente " + p.count + " evento(s) a anular. Nada foi alterado."); return;
    }
    const candidateIds = p.kind === "excess" ? checked : undefined;
    if (!await confirmarNaApp("Aplicar correccao de reconciliacao?\n\n" + p.label +
      "\n\nO original fica preservado na auditoria e podes desfazer.")) return;
    try {
      ctx.mutateGame(ctx.domainActions.RECONCILIATION_APPLIED,game=>
        HandballPriority.applyReconciliation(game,p,{eventIds:candidateIds}),
        {game:g,validate:"reconciliation"});
      save(); rerender();
    } catch (e) { mostrarMensagem(e.message); }
  });
  document.querySelectorAll("[data-rec-undo]").forEach(btn => btn.onclick = async () => {
    if (!await confirmarNaApp("Desfazer esta correccao de reconciliacao e restaurar o original?")) return;
    const undone=ctx.mutateGame(ctx.domainActions.RECONCILIATION_UNDONE,game=>
      HandballPriority.undoReconciliation(game,btn.dataset.recUndo),
      {game:g,validate:"reconciliation"});
    if (undone) { save(); rerender(); }
  });
}

function defensiveReviewHtml(g) {
  const events = [...(g.events || [])].map((e, i) => ({ e, i }))
    .sort((a, b) => (a.e.parte || 1) - (b.e.parte || 1) || (a.e.t ?? 9999) - (b.e.t ?? 9999));
  const rosterOpts = equipa => (g.rosters[equipa] || []).map(p =>
    `<option value="${equipa}|${p[0]}|${escHtml(p[2] || "")}|${escHtml(semAcentos(p[1]))}">${escHtml(equipa === "MinhaEquipa" ? g.teamName : g.oppName)} · nº${p[0]} ${escHtml(semAcentos(p[1]))}</option>`).join("");
  const grade = (id, label) => `<label style="flex:1">${label}<select id="${id}" style="width:100%;padding:10px">
    <option value="">nao avaliado</option>${HandballPriority.DEFENSIVE_GRADES.map(v =>
      `<option value="${v}">${v > 0 ? "+" + v : v}</option>`).join("")}</select></label>`;
  const summary = HandballPriority.defensiveSummary(g);
  const reviews = [];
  (g.events || []).forEach(e => (e.avaliacoesDefensivas || []).forEach(r => reviews.push({ e, r })));
  return `<h3>Avaliacao defensiva pos-jogo por video</h3>
    <p class="hint">Fora do registo ao vivo. Escolhe o evento/clip e a defensora; gradua ajuda, recuo, duelo e bloco de -2 a +2. Nao avalia quem nao foi observada.</p>
    <div class="row"><select id="defReviewEvent" style="flex:2;padding:12px">
      ${events.map(({ e, i }) => `<option value="${i}">${e.parte ? e.parte + ".ª parte" : "parte desconhecida"} · ${fmtClock(e.t)} · ${escHtml(e.equipa === "MinhaEquipa" ? g.teamName : g.oppName)} · nº${e.numero ?? ""} ${escHtml(e.jogadora || "")} · ${escHtml(resultLabel(e.resultado))}${e.tipo ? " · " + escHtml(e.tipo) : ""}</option>`).join("")}
    </select><button class="hm-btn" id="defReviewClip" style="flex:1;padding:12px">▶ Clip do evento</button></div>
    <p class="row"><select id="defReviewPlayer" style="flex:1;padding:12px">${rosterOpts("MinhaEquipa")}${rosterOpts("Adversário")}</select></p>
    <div class="row">${grade("defAjuda", "Ajuda")}${grade("defRecuo", "Recuo")}${grade("defDuelo", "Duelo")}${grade("defBloco", "Bloco")}</div>
    <p class="row"><input id="defReviewNote" placeholder="Nota curta, sem acentos" style="flex:2;padding:12px">
    <button id="defReviewSave" class="hm-btn hm-btn-primary" style="flex:1;padding:12px">Guardar avaliacao</button></p>
    ${summary.length ? `<h4>Resumo defensivo graduado</h4><div class="tableWrap"><table>
      <tr><th>Equipa</th><th>Jogadora</th><th>n</th><th>Ajuda</th><th>Recuo</th><th>Duelo</th><th>Bloco</th></tr>
      ${summary.map(r => `<tr><td>${escHtml(r.team)}</td><td>${r.numero} ${escHtml(r.nome)}</td><td>${r.n}</td>
        <td>${r.ajuda ?? "—"}</td><td>${r.recuo ?? "—"}</td><td>${r.duelo ?? "—"}</td><td>${r.bloco ?? "—"}</td></tr>`).join("")}
      </table></div>` : '<p class="hint">Sem avaliacoes defensivas guardadas.</p>'}
    ${reviews.map(({ e, r }) => `<div class="gameRow"><span>${fmtClock(e.t)} · ${escHtml(r.equipa === "MinhaEquipa" ? g.teamName : g.oppName)} nº${r.numero} ${escHtml(r.nome)} · ajuda ${r.ajuda ?? "—"} · recuo ${r.recuo ?? "—"} · duelo ${r.duelo ?? "—"} · bloco ${r.bloco ?? "—"}${r.nota ? " · " + escHtml(r.nota) : ""}</span>
      <button class="hm-btn" data-def-review-delete="${escHtml(e.id)}|${escHtml(r.id)}">Apagar</button></div>`).join("")}`;
}
function bindDefensiveReview(g, rerender) {
  const saveBtn = $("defReviewSave"); if (!saveBtn) return;
  const clipBtn = $("defReviewClip");
  if (clipBtn) clipBtn.onclick = () => {
    const e = g.events[Number($("defReviewEvent").value)]; if (!e) return;
    let opened = false;
    try { opened = callModule("playLocalPlaylist", g, [e], { label: "Avaliacao defensiva" }); } catch (err) {}
    if (!opened) {
      let url = ""; try { url = callModule("videoUrlAt", g, e); } catch (err) {}
      if (url) window.open(url, "_blank", "noopener,noreferrer");
      else mostrarMensagem("Selecciona o MP4 local ou guarda o link YouTube acima para abrir o clip.");
    }
  };
  saveBtn.onclick = () => {
    const e = g.events[Number($("defReviewEvent").value)];
    const raw = $("defReviewPlayer").value.split("|");
    if (!e || raw.length < 4) return mostrarMensagem("Escolhe evento e defensora.");
    const grades = HandballPriority.normalizeDefensiveReview({
      ajuda: $("defAjuda").value, recuo: $("defRecuo").value,
      duelo: $("defDuelo").value, bloco: $("defBloco").value,
      nota: $("defReviewNote").value
    });
    if ([grades.ajuda, grades.recuo, grades.duelo, grades.bloco].every(v => v == null))
      return mostrarMensagem("Gradua pelo menos uma componente defensiva.");
    e.avaliacoesDefensivas = Array.isArray(e.avaliacoesDefensivas) ? e.avaliacoesDefensivas : [];
    e.avaliacoesDefensivas.push({ id: "def-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      equipa: raw[0], numero: Number(raw[1]), cipa: raw[2] || null, nome: semAcentos(raw[3]),
      ...grades, createdAt: new Date().toISOString(), origem: "video-pos-jogo" });
    g.updatedAt = new Date().toISOString(); save(); rerender();
  };
  document.querySelectorAll("[data-def-review-delete]").forEach(btn => btn.onclick = async () => {
    if (!await confirmarNaApp("Apagar esta avaliacao defensiva? O evento original fica intacto.")) return;
    const [eventId, reviewId] = btn.dataset.defReviewDelete.split("|");
    const e = g.events.find(x => x.id === eventId);
    if (e) e.avaliacoesDefensivas = (e.avaliacoesDefensivas || []).filter(r => r.id !== reviewId);
    g.updatedAt = new Date().toISOString(); save(); rerender();
  });
}

export const api = registerModule("17b-pacote-ui.mjs", {
  dashboardHtml, bindDashboard, renderFocusPanel, applyFocusSelection,
  reconciliationHtml, bindReconciliation, defensiveReviewHtml, bindDefensiveReview
});
export { dashboardHtml, bindDashboard, renderFocusPanel, applyFocusSelection,
  reconciliationHtml, bindReconciliation, defensiveReviewHtml, bindDefensiveReview };
