// Bloco F: verificacao de tipos JSDoc de TODA a app (ecras/DOM
// incluidos), sem build. O JavaScript servido continua exactamente o
// mesmo; tsc so le (noEmit). Os imports servidos levam ?v=<versao>
// para cache, que o tsc nao resolve: a verificacao corre numa copia
// sombra temporaria com a query removida dos especificadores, nunca
// nos ficheiros servidos. Erros sao reescritos para caminhos do repo.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const shadow = fs.mkdtempSync(path.join(os.tmpdir(), "handball-muse-tipos-"));
try {
  fs.mkdirSync(path.join(shadow, "app/js"), { recursive: true });
  fs.mkdirSync(path.join(shadow, "tipos"), { recursive: true });
  let modules = 0;
  for (const name of fs.readdirSync(path.join(root, "app/js"))) {
    if (!/\.(mjs|js)$/.test(name)) continue;
    const text = fs.readFileSync(path.join(root, "app/js", name), "utf8")
      .replace(/(\.mjs)\?v=[^"']+/g, "$1");
    fs.writeFileSync(path.join(shadow, "app/js", name), text);
    modules++;
  }
  fs.copyFileSync(path.join(root, "app/sw.js"), path.join(shadow, "app/sw.js"));
  fs.copyFileSync(path.join(root, "tipos/globais.d.ts"),
    path.join(shadow, "tipos/globais.d.ts"));
  fs.copyFileSync(path.join(root, "tsconfig.json"),
    path.join(shadow, "tsconfig.json"));
  const localTsc = path.join(root, "node_modules/typescript/bin/tsc");
  const run = fs.existsSync(localTsc)
    ? spawnSync(process.execPath, [localTsc, "-p", "tsconfig.json"],
        { cwd: shadow, encoding: "utf8" })
    : spawnSync("npx", ["-y", "-p", "typescript@5.9.3", "tsc", "-p", "tsconfig.json"],
        { cwd: shadow, encoding: "utf8" });
  if (run.error) throw run.error;
  const out = ((run.stdout || "") + (run.stderr || ""))
    .split(shadow + path.sep).join("");
  if (out.trim()) process.stdout.write(out);
  if (run.status !== 0) process.exit(run.status || 1);
  console.log(`tipos JSDoc OK · app inteira (${modules} modulos + sw) · ecras/DOM · sem build`);
} finally {
  fs.rmSync(shadow, { recursive: true, force: true });
}
