import { chmod, mkdir, readFile, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { writeZip } from "./zip-writer.mjs";

await rm("dist", { recursive: true, force: true });
await rm("artifacts", { recursive: true, force: true });
const result = process.platform === "win32"
  ? spawnSync(process.env.ComSpec ?? "cmd.exe", ["/d", "/s", "/c", "tsc -p tsconfig.json"], { encoding: "utf8" })
  : spawnSync("tsc", ["-p", "tsconfig.json"], { encoding: "utf8" });
if (result.error) throw result.error;
if (result.status !== 0) {
  process.stderr.write(result.stdout ?? "");
  process.stderr.write(result.stderr ?? "");
  process.exitCode = result.status ?? 1;
} else {
  if (process.platform !== "win32") await chmod("dist/cli.js", 0o755);
  await mkdir("dist", { recursive: true });
  await mkdir("artifacts", { recursive: true });
  const packageJson = await readFile("package.json", "utf8");
  await writeZip("artifacts/shipcheck-v0.1.0.zip", [
    { name: "shipcheck/package.json", data: packageJson },
    { name: "shipcheck/README.md", data: await readFile("README.md") },
    { name: "shipcheck/LICENSE", data: await readFile("LICENSE") },
    { name: "shipcheck/dist/cli.js", data: await readFile("dist/cli.js") }
  ]);
}
