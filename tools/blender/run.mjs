// Spustí Blender na pozadí s build.py. Cestu k Blenderu lze změnit proměnnou BLENDER.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const candidates = [
  process.env.BLENDER,
  "/Applications/Blender.app/Contents/MacOS/Blender",
  "C:/Program Files/Blender Foundation/Blender 4.5/blender.exe",
  "blender",
].filter(Boolean);
const blender = candidates.find((p) => p === "blender" || existsSync(p));
const script = fileURLToPath(new URL("./build.py", import.meta.url));
const r = spawnSync(blender, ["-b", "--factory-startup", "--python-exit-code", "1", "-P", script, "--", ...process.argv.slice(2)], {
  stdio: ["ignore", "pipe", "inherit"],
  encoding: "utf8",
});
// z výstupu Blenderu ukázat jen řádky skriptu
for (const line of (r.stdout ?? "").split("\n")) if (/^[✓✗]|Hotovo|Traceback|Error|^\s+File|^\w+Error/.test(line)) console.log(line);
process.exit(r.status ?? 1);
