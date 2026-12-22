import { build } from "esbuild";
import path from "node:path";
import { spawnSync } from "node:child_process";
const root = path.resolve(import.meta.dirname, "..");
await build({
  entryPoints: [path.join(root, "tools/sim.ts")],
  bundle: true, platform: "node", format: "cjs", outfile: "/tmp/sim.cjs", logLevel: "error",
  plugins: [{ name: "stub", setup(b) { b.onResolve({ filter: /\/assets$/ }, () => ({ path: path.join(root, "tools/assets-stub.ts") })); } }],
});
const r = spawnSync("node", ["/tmp/sim.cjs", ...process.argv.slice(2)], { stdio: "inherit" });
process.exit(r.status ?? 0);
