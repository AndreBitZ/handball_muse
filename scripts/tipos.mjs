// Bloco E: verificacao de tipos JSDoc sem build. O JavaScript servido
// continua exactamente o mesmo; tsc so le (noEmit) os modulos puros e
// adaptadores listados em tsconfig.json.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const localTsc = path.join(root, "node_modules/typescript/bin/tsc");
const run = fs.existsSync(localTsc)
  ? spawnSync(process.execPath, [localTsc, "-p", "tsconfig.json"], {cwd:root, stdio:"inherit"})
  : spawnSync("npx", ["-y", "-p", "typescript@5.9.3", "tsc", "-p", "tsconfig.json"],
      {cwd:root, stdio:"inherit"});
if (run.error) throw run.error;
if (run.status !== 0) process.exit(run.status || 1);
console.log("tipos JSDoc OK · contratos/estado/componentes/adaptadores/nucleo · sem build");
