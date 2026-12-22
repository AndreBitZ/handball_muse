// Verificação leve sem dependências: sintaxe, versão única, padrões
// innerHTML perigosos conhecidos e tecto de crescimento dos módulos.
// Não substitui testes core/app nem prova no aparelho.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const jsFiles = [...walk(path.join(root, "app/js")), path.join(root, "app/sw.js"),
  path.join(root, "teste-core.mjs"), path.join(root, "teste-app.js"),
  path.join(root, "teste-drive.js"), path.join(root, "teste-fragmentos.js"),
  path.join(root, "teste-harness.js"), path.join(root, "scripts/verificar.mjs")];
for (const file of jsFiles) execFileSync(process.execPath, ["--check", file], { stdio: "inherit" });

const versionSource = fs.readFileSync(path.join(root, "app/js/01-utils-xg.mjs"), "utf8");
const version = versionSource.match(/APP_VERSION="(v[^"]+)"/)?.[1];
if (!version) throw new Error("APP_VERSION não encontrada");
const versionFiles = [...jsFiles, path.join(root, "app/index.html"),
  path.join(root, "teste-app.js"), path.join(root, "teste-drive.js"),
  path.join(root, "teste-fragmentos.js")];
for (const file of versionFiles) {
  const text = fs.readFileSync(file, "utf8");
  const found = [...text.matchAll(/(?:\?v=|(?:APP_VERSION|ASSET_VERSION|VERSION)\s*=\s*\"|id="appVersion"[^>]*>[^<]*?)(v8\.\d+\.\d+)/g)].map(m => m[1]);
  const stale = [...new Set(found.filter(v => v !== version))];
  if (stale.length) throw new Error(`${path.relative(root, file)} tem versão antiga ${stale.join(",")} (actual ${version})`);
}

const forbidden = [
  /innerHTML\s*=\s*['"][^'"]*['"]\s*\+\s*(mensagem|texto)\b/,
  /innerHTML\s*=\s*`[^`]*\$\{(mensagem|texto)\}/,
  /\beval\s*\(/,
  /new Function\s*\(/
];
for (const file of walk(path.join(root, "app/js"))) {
  const text = fs.readFileSync(file, "utf8");
  for (const pattern of forbidden)
    if (pattern.test(text)) throw new Error(`Padrão proibido ${pattern} em ${path.relative(root, file)}`);
}

// Tectos actuais arredondados: partir módulos gigantes é trabalho próprio;
// o CI impede que cresçam sem decisão explícita.
const budgets = {
  "07-export-drive-config.mjs": 221000,
  "09b-drive-merge-sync.mjs": 138500,
  "22-posjogo-sync.mjs": 109500,
  "06b-live-leitura.mjs": 135500,
  "04-jogos-equipas-perfis.mjs": 129500
};
for (const [name, max] of Object.entries(budgets)) {
  const size = fs.statSync(path.join(root, "app/js", name)).size;
  if (size > max) throw new Error(`${name} tem ${size} bytes, acima do tecto ${max}; partir módulo ou rever tecto conscientemente`);
}
console.log(`verificar OK · ${version} · ${jsFiles.length} ficheiros JS · módulos dentro do tecto`);
