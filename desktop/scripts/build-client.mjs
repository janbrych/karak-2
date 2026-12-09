// Sestaví hru (client/dist) pro desktop: server je tam, odkud se hra načetla (VITE_SAME_HOST).
// Přes Node, ať to funguje i na Windows (tam nejde `VITE_X=1 příkaz`).
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const client = fileURLToPath(new URL("../../client", import.meta.url));
const r = spawnSync("npm", ["run", "build"], { cwd: client, stdio: "inherit", shell: true, env: { ...process.env, VITE_SAME_HOST: "1", BASE_PATH: "/", VITE_SERVER_URL: "" } });
process.exit(r.status ?? 1);
