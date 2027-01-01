// Harness JSDOM (fase 2 completa): JSDOM nao executa ES modules/imports.
// Inline todos os .mjs na ordem de main.mjs, cada modulo de ecra em IIFE para
// espelhar o ambito de modulo; contexto/nucleo ficam lexicais partilhados.
// Lazy (relatorios/treino) entra pre-carregado e marcado, como apos ensureLazy.
// Exports reais e lazy sao provados em teste-core.mjs (Node).
const fs = require("fs");
const APP_DIR = __dirname + "/app/";
function inlineModules() {
  const read = f => fs.readFileSync(APP_DIR + "js/" + f, "utf8");
  const strip = s => s
    .replace(/^import[^;]+;\s*$/gm, "")
    .replace(/^export\s*\{[^}]*\}(?:\s*from\s*"[^"]+")?;\s*$/gm, "")
    .replace(/^export\s+/gm, "");
  const wrap = f => "(()=>{\n" + strip(read(f)) + "\n})();";
  // Etapa 4: submodulos de dominio partilham ambito lexical no harness
  // (imports entre irmaos sao live bindings ESM na app real).
  const wrapDomain = files => {
    const chunks = files.map((f, idx) => {
      let raw = read(f);
      if (idx > 0) {
        const marker = raw.indexOf("// __HM_BODY__");
        if (marker >= 0) raw = raw.slice(marker);
      }
      return strip(raw).replace(/^const api = registerModule/gm, "registerModule");
    });
    const declared = new Set();
    chunks.forEach(c => c.split("\n").forEach(line => {
      const m = line.match(/^(?:async function|function|const|let|var|class)\s+([A-Za-z_$][\w$]*)/);
      if (m && !line.includes("callModule(")) declared.add(m[1]);
    }));
    const seenHeader = new Set();
    const cleaned = chunks.map((c, chunkIndex) => {
    return c.split("\n").filter((line, i) => {
      const proxy = line.match(/^const\s+([A-Za-z_$][\w$]*)\s*=.*callModule\(/);
      if (proxy && declared.has(proxy[1])) return false;
      if (i < 70) {
        const decl = line.match(/^(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=/);
        if (decl) {
          if (seenHeader.has(decl[1])) return false;
          seenHeader.add(decl[1]);
        }
      }
      return true;
    }).join("\n");
  });
    return "(()=>{\n" + cleaned.join("\n") + "\n})();";
  };
  const parts = [
    strip(read("00c-estado-central.mjs")),
    strip(read("contexto.mjs")),
    "ctx.lazyLoaded={relatorios:true,treino:true,leitura:true,posjogo:true,gestao:true,campeonatos:true,baseDados:true,analiseVideo:true}; window.__ctx=ctx;",
    "const HandballContracts=(()=>{\n"+strip(read("00h-contratos-gestao.mjs"))+"\n"+strip(read("00-contratos-dados.mjs"))+"\nreturn HandballContracts;})();",
    strip(read("00b-versao.mjs")),
    strip(read("00f-ecra-escalao.mjs")),
    strip(read("00g-carregamento-lazy.mjs")),
    strip(read("01a-nucleo-estatistico.mjs")),
    strip(read("00d-componentes-ui.mjs")),
    strip(read("00e-adaptadores.mjs")),
    strip(read("01-utils-xg.mjs")),
    "const HandballCourt=(()=>{\n"+strip(read("01b-campo-oficial.mjs"))+"\nreturn HandballCourt;})();",
    "const HandballAnalysisCards=(()=>{\n"+strip(read("48-cartoes-analise.mjs"))+"\nreturn HandballAnalysisCards;})();",
    "const HandballPdfPremium=(()=>{\n"+strip(read("49-pdf-premium.mjs"))+"\nreturn HandballPdfPremium;})();",
    "const {createAvWindowController,AV_VIDEO_MODES,clampAvPopupGeometry,avVideoBusMessage,isAvVideoBusMessage}=(()=>{\n"+strip(read("47a-video-janela.mjs"))+"\nreturn {createAvWindowController,AV_VIDEO_MODES,clampAvPopupGeometry,avVideoBusMessage,isAvVideoBusMessage};})();",
    "const HandballIdentity=(()=>{\n"+strip(read("18-identidade-posicoes.mjs"))+"\nreturn HandballIdentity;})();",
    "const HandballOrganization=(()=>{\n"+strip(read("38a-etapas-competicao.mjs"))+"\n"+strip(read("38b-organizacao-manual.mjs"))+"\n"+strip(read("38-organizacao-equipas.mjs"))+"\nreturn HandballOrganization;})();",
    "const HandballPossessions=(()=>{\n"+strip(read("12-etapa4-posses.mjs"))+"\nreturn HandballPossessions;})();",
    "const HandballPlaybookEfficacy=(()=>{\n"+strip(read("33-playbook-eficacia.mjs"))+"\nreturn HandballPlaybookEfficacy;})();",
    "const playbookGameStats=HandballPlaybookEfficacy.playbookGameStats;",
    "const HandballPlaybookTendencies=(()=>{\n"+strip(read("34-playbook-tendencias.mjs"))+"\nreturn HandballPlaybookTendencies;})();",
    "const opponentTendencies=HandballPlaybookTendencies.opponentTendencies;",
    "const HandballRecovery=(()=>{\n"+strip(read("36-recuperacao.mjs"))+"\nreturn HandballRecovery;})();",
    "const HandballCoachCoverage=(()=>{\n"+strip(read("37-coach-os-cobertura.mjs"))+"\nreturn HandballCoachCoverage;})();",
    "const HandballGestao=(()=>{\n"+strip(read("39c-gestao-csv.mjs"))+"\n"+strip(read("39b-gestao-relatorios.mjs"))+"\n"+strip(read("39d-minhas-equipas.mjs"))+"\n"+strip(read("39-gestao.mjs"))+"\nreturn HandballGestao;})(); const GESTAO_TYPES=HandballGestao.GESTAO_TYPES; const GESTAO_ROLES=HandballGestao.GESTAO_ROLES; const GESTAO_INTENTIONS=HandballGestao.GESTAO_INTENTIONS; const GESTAO_PRESENCES=HandballGestao.GESTAO_PRESENCES; const GESTAO_MOTIVO_TIPOS=HandballGestao.GESTAO_MOTIVO_TIPOS; const gestaoAthleteKey=HandballGestao.gestaoAthleteKey; const gestaoOccurrences=HandballGestao.gestaoOccurrences; const gestaoWeekSummary=HandballGestao.gestaoWeekSummary; const gestaoAddDays=HandballGestao.gestaoAddDays; const gestaoWeekMonday=HandballGestao.gestaoWeekMonday; const gestaoCounts=HandballGestao.gestaoCounts; const gestaoConvocatoriaText=HandballGestao.gestaoConvocatoriaText; const gestaoOfficialRef=HandballGestao.gestaoOfficialRef; const gestaoAlerts=HandballGestao.gestaoAlerts; const gestaoCoverage=HandballGestao.gestaoCoverage; const gestaoWeeklyReport=HandballGestao.gestaoWeeklyReport; const gestaoCsv=HandballGestao.gestaoCsv; const parseGestaoCsv=HandballGestao.parseGestaoCsv;",
    "const HandballCoachOs=(()=>{\n"+strip(read("35-coach-os.mjs"))+"\nreturn HandballCoachOs;})(); const coachOs=HandballCoachOs.coachOs; const coachOsHtml=HandballCoachOs.coachOsHtml;",
    "const HandballPostgameSync=(()=>{\n"+["22a-posjogo-base.mjs","22b-posjogo-analise.mjs","22c-posjogo-metadados.mjs","22d-posjogo-ambito.mjs","22-posjogo-sync.mjs"].map(f=>strip(read(f))).join("\n")+"\nreturn HandballPostgameSync;})();",
    "const HandballAutomaticClips=(()=>{\n"+strip(read("24-cortes-automaticos.mjs"))+"\nreturn HandballAutomaticClips;})();",
    "const HandballClipReview=(()=>{\n"+strip(read("25-revisao-cortes.mjs"))+"\nreturn HandballClipReview;})();",
    "const HandballClipExport=(()=>{\n"+strip(read("26-exportacao-cortes.mjs"))+"\nreturn HandballClipExport;})();",
    "const HandballClipConsultation=(()=>{\n"+strip(read("27-consulta-cortes.mjs"))+"\nreturn HandballClipConsultation;})();",
    "const HandballVideoTabs=(()=>{\n"+strip(read("31-video-abas-nvidia.mjs"))+"\nreturn HandballVideoTabs;})();",
    "Object.assign(ctx,{HandballAutomaticClips,HandballClipReview,HandballClipExport,HandballClipConsultation,HandballVideoTabs});",
    "const HandballPlaybook=(()=>{\n"+strip(read("32-playbook.mjs"))+"\nreturn HandballPlaybook;})();",
    "const HandballFragments=(()=>{\n"+strip(read("13-fragmentos-drive.mjs"))+"\nreturn HandballFragments;})();",
    "const HandballFase4=(()=>{\n"+strip(read("14-fase4-core.mjs"))+"\nreturn HandballFase4;})(); const ZONE_LABELS=HandballFase4.ZONE_LABELS;",
    "const HandballDecision=(()=>{\n"+strip(read("16-etapa8-decisao.mjs"))+"\nreturn HandballDecision;})();",
    "const HandballPriority=(()=>{\n"+strip(read("17-pacote-prioritario.mjs"))+"\nreturn HandballPriority;})();",
    "const HandballPlusMinus=(()=>{\n"+strip(read("19-plus-minus.mjs"))+"\nreturn HandballPlusMinus;})();",
    "const HandballDeviceSafety=(()=>{\n"+strip(read("20-seguranca-aparelhos.mjs"))+"\nreturn HandballDeviceSafety;})();",
    "const HandballSmartSync=(()=>{\n"+strip(read("46-sync-inteligente.mjs"))+"\nreturn HandballSmartSync;})(); const HandballSmartSyncConflicts=(()=>{const {syncableStore,extractRecords,mergedObject,valueText,groupConflicts,conflictSummaryText}=HandballSmartSync;\n"+strip(read("46b-sync-conflitos.mjs"))+"\nreturn HandballSmartSyncConflicts;})();",
    "const HandballLocalStorage=(()=>{\n"+strip(read("02b-armazenamento-local.mjs"))+"\nreturn HandballLocalStorage;})();",
    "const HandballAccessGate=(()=>{\n"+strip(read("21-bloqueio-local.mjs"))+"\nreturn HandballAccessGate;})();",
    wrap("02-store-migracao.mjs"), wrap("03-live-core.mjs"),
    wrapDomain(["04a-jogos.mjs","04b-perfil-atleta.mjs","04e-perfil-gestao.mjs","04c-perfil-equipa.mjs","04d-jogo-terminado.mjs"]), wrap("05-relatorios-fap.mjs"),
    wrap("06-live-render.mjs"), wrapDomain(["06c-live-resumo.mjs","06d-live-individual.mjs","06e-live-eventos.mjs","06f-live-mapas-plusminus.mjs","06g-live-render.mjs"]),
    wrapDomain(["07a-exportacao.mjs","07b-drive-config.mjs","07c-video-base-cortes.mjs","07d-video-exportacao.mjs","07h-video-consulta.mjs","07i-video-revisao-bind.mjs"]), wrapDomain(["08a-equipas-catalogo.mjs","08c-definicoes.mjs","08e-criar-hoje.mjs"]),
    wrapDomain(["08f-consulta-jogos-equipas.mjs","08g-navegacao.mjs","08h-faq.mjs"]), wrap("47-analise-video.mjs"), wrapDomain(["09j-drive-ui-restauro.mjs","09k-drive-ligacao-ficheiros.mjs"]),
    wrapDomain(["09d-drive-inspeccao.mjs","09e-drive-merge.mjs","09f-drive-derivados.mjs","09g-drive-fragmentos.mjs","09h-drive-sync.mjs","09i-drive-definicoes.mjs"]),
    wrap("23-onboarding-google.mjs"), wrap("11-etapa3-treino.mjs"),
    "const HandballGestaoModules=(()=>{\n"+strip(read("41a-gestao-modulos-base.mjs"))+"\n"+strip(read("41b-gestao-biblioteca-quadro.mjs"))+"\n"+strip(read("41c-gestao-operacao-relatorios.mjs"))+"\n"+strip(read("41-gestao-modulos-ui.mjs"))+"\nreturn {GESTAO_MODULE_TABS,gestaoModuleHtml,bindGestaoModules};})(); const GESTAO_MODULE_TABS=HandballGestaoModules.GESTAO_MODULE_TABS; const gestaoModuleHtml=HandballGestaoModules.gestaoModuleHtml; const bindGestaoModules=HandballGestaoModules.bindGestaoModules;", "const HandballMyTeams=(()=>{\n"+strip(read("42-minhas-equipas-ui.mjs"))+"\nreturn {gestaoSeason,myTeamsHtml,bindMyTeams};})(); const gestaoSeason=HandballMyTeams.gestaoSeason; const myTeamsHtml=HandballMyTeams.myTeamsHtml; const bindMyTeams=HandballMyTeams.bindMyTeams;", wrap("40-gestao-ui.mjs"), wrap("43-campeonatos.mjs"), "const HandballDatabase=(()=>{\n"+strip(read("44-base-dados.mjs"))+"\nreturn HandballDatabase;})(); const DB=HandballDatabase;", wrap("45-base-dados-ui.mjs"), wrap("11b-etapa3-voz.mjs"), wrap("17b-pacote-ui.mjs"), wrap("14c-fase4-ui.mjs"), wrap("10-main-boot.mjs"),
    strip(read("main.mjs")),
    // Harness: simula nucleo ja adoptado (boot real assincrono e provado
    // por testes estaticos/core); sem isto JSDOM sincrono via skeleton.
    "ctx._coreAdopted=true;ctx._deferredLoaded=true;if(ctx.setupTabs)ctx.setupTabs();if(ctx.render)ctx.render();"
  ];
  return parts.map(c => "<script>" + c + "</" + "script>").join("\n");
}

// IndexedDB minimo mas fiel ao contrato usado: open/upgrade, get/getAll,
// put/delete/clear, index getAll/openCursor e oncomplete assincrono.
// Sem isto o boot seguro (v8.27) bloqueia correctamente em JSDOM.
const FAKE_IDB = `<script>
window.TextEncoder=window.TextEncoder||class{encode(s){return new Uint8Array([...unescape(encodeURIComponent(String(s)))].map(c=>c.charCodeAt(0)));}};
if(!window.crypto||!window.crypto.subtle){const fakeSubtle={digest:async(_alg,data)=>{const bytes=new Uint8Array(data);const out=new Uint8Array(32);let h1=0x811c9dc5,h2=0x01000193;for(let i=0;i<bytes.length;i++){h1=Math.imul(h1^bytes[i],0x01000193);h2=Math.imul(h2+bytes[i]+i,0x85ebca6b);}for(let i=0;i<32;i++){h1=Math.imul(h1^(h1>>>13),0x5bd1e995);h2=Math.imul(h2^(h2>>>15),0x27d4eb2f);out[i]=(h1^h2>>>(i%24))&255;}return out.buffer;}};try{Object.defineProperty(window,"crypto",{value:{subtle:fakeSubtle,getRandomValues:a=>{for(let i=0;i<a.length;i++)a[i]=Math.floor(Math.random()*256);return a;}}});}catch(e){window.crypto={subtle:fakeSubtle};}}
window.structuredClone=window.structuredClone||(v=>v===undefined?undefined:JSON.parse(JSON.stringify(v)));
window.IDBKeyRange={only:v=>({only:v})};
window.indexedDB={open(name,version){
  const req={result:null,error:null};
  setTimeout(()=>{
    if(!window.__fakeIdb)window.__fakeIdb={stores:{}};
    const data=window.__fakeIdb;
    const makeStore=(storeName,tx)=>{
      const st=data.stores[storeName]||(data.stores[storeName]={keyPath:null,indexes:{},rows:new Map()});
      const done=(result)=>{const r={result,error:null};if(tx)tx._begin();setTimeout(()=>{r.onsuccess&&r.onsuccess();tx&&tx._done();},0);return r;};
      const keyOf=(row,key)=>key!==undefined?key:(st.keyPath?row[st.keyPath]:undefined);
      return {
        get indexNames(){return {contains:n=>n in st.indexes};},
        createIndex(n){st.indexes[n]=true;},
        get:k=>done(st.rows.has(k)?structuredClone(st.rows.get(k)):undefined),
        getAll:v=>done([...st.rows.values()].filter(r=>v===undefined||r[Object.keys(st.indexes)[0]]===v).map(r=>structuredClone(r))),
        put:(row,key)=>{st.rows.set(keyOf(row,key),structuredClone(row));return done(keyOf(row,key));},
        delete:k=>{st.rows.delete(k);return done(undefined);},
        clear:()=>{st.rows.clear();return done(undefined);},
        index:indexName=>({
          getAll:v=>done([...st.rows.values()].filter(r=>r[indexName]===v).map(r=>structuredClone(r))),
          openCursor:range=>{
            const entries=[...st.rows.entries()].filter(([,r])=>!range||r[indexName]===range.only);
            const r={result:null,error:null};let i=0;
            if(tx)tx._begin();
            const step=()=>setTimeout(()=>{
              if(i>=entries.length){r.result=null;r.onsuccess&&r.onsuccess();tx&&tx._done();return;}
              const [k,row]=entries[i];
              r.result={primaryKey:k,value:structuredClone(row),delete:()=>st.rows.delete(k),continue:()=>{i++;step();}};
              r.onsuccess&&r.onsuccess();
            },0);
            step();return r;
          }
        })
      };
    };
    const db={
      objectStoreNames:{contains:n=>n in data.stores},
      createObjectStore(n,opts){data.stores[n]={keyPath:opts&&opts.keyPath||null,indexes:{},rows:new Map()};return makeStore(n,null);},
      transaction(names){
        let pending=0,finished=false,started=false;
        const tx={error:null,
          _begin(){started=true;pending++;},
          _done(){pending--;if(started&&pending<=0&&!finished){finished=true;setTimeout(()=>tx.oncomplete&&tx.oncomplete(),0);}},
          objectStore:n=>makeStore(n,tx)};
        setTimeout(()=>{if(!started&&!finished){finished=true;tx.oncomplete&&tx.oncomplete();}},0);
        return tx;
      },
      close(){}
    };
    req.result=db;req.transaction=db.transaction([]);
    if(req.onupgradeneeded)req.onupgradeneeded();
    setTimeout(()=>req.onsuccess&&req.onsuccess(),0);
  },0);
  return req;
}};
</script>`;

function appHtml() {
  return fs.readFileSync(APP_DIR + "index.html", "utf8")
    .replace(/<link rel="stylesheet"[^>]*>/, FAKE_IDB)
    .replace(/<script type="module" src="js\/main\.mjs(?:\?v=[^"]*)?"><\/script>/, inlineModules);
}
// Etapa 7: jsdom portatil. CI instala devDependency (package.json);
// localmente aceita HM_JSDOM_PATH ou a instalacao partilhada do workspace.
function loadJsdom() {
  const candidates = [process.env.HM_JSDOM_PATH, "jsdom",
    process.env.HOME + "/workspace/.testdeps/node_modules/jsdom"].filter(Boolean);
  let lastError;
  for (const candidate of candidates) {
    try { return require(candidate); } catch (e) { lastError = e; }
  }
  throw new Error("jsdom nao encontrado; correr npm install ou definir HM_JSDOM_PATH (" +
    (lastError && lastError.message) + ")");
}
module.exports = { inlineModules, appHtml, loadJsdom };
