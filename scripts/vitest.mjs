// Lance Vitest avec un répertoire courant normalisé.
// Sous Windows, un terminal ouvert en « c:\… » (lettre minuscule, fréquent dans VS Code) fait
// charger Vitest deux fois : « Cannot read properties of undefined (reading 'config') ».
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const cwd = process.cwd().replace(/^([a-z]):/, (_, d) => `${d.toUpperCase()}:`);
const bin = join(cwd, "node_modules", "vitest", "vitest.mjs");
const { status } = spawnSync(process.execPath, [bin, ...process.argv.slice(2)], { cwd, stdio: "inherit" });
process.exit(status ?? 1);
