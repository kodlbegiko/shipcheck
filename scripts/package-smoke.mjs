import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const tarball = resolve(process.argv[2] ?? "shipcheck-0.1.0.tgz");
const root = await mkdtemp(join(tmpdir(), "shipcheck-smoke-"));
try {
  await writeFile(join(root, "package.json"), '{"name":"smoke-project","version":"0.1.0"}\n');
  await writeFile(join(root, "README.md"), "# Smoke project\n\nRelease v0.1.0.\n");
  await writeFile(join(root, "CHANGELOG.md"), "# Changelog\n\n## 0.1.0\n");
  await writeFile(join(root, "LICENSE"), "MIT\n");
  await writeFile(join(root, "shipcheck.config.json"), `${JSON.stringify({ versionSources: [{ file: "package.json", path: "version", primary: true }], documents: { readme: "README.md", changelog: "CHANGELOG.md" }, requiredFiles: ["README.md", "CHANGELOG.md", "LICENSE"], forbiddenFiles: [".env"], artifacts: [] }, null, 2)}\n`);
  const install = spawnSync("npm", ["install", "--ignore-scripts", "--no-audit", "--no-fund", tarball], { cwd: root, encoding: "utf8" });
  if (install.status !== 0) throw new Error(`tarball install failed\n${install.stdout}\n${install.stderr}`);
  const command = process.platform === "win32" ? join(root, "node_modules", ".bin", "shipcheck.cmd") : join(root, "node_modules", ".bin", "shipcheck");
  const run = spawnSync(command, ["--format", "json"], { cwd: root, encoding: "utf8" });
  if (run.status !== 0) throw new Error(`installed CLI failed\n${run.stdout}\n${run.stderr}`);
  const report = JSON.parse(run.stdout);
  if (!report.passed || report.primaryVersion !== "0.1.0") throw new Error("installed CLI returned an unexpected report");
  const installedPackage = JSON.parse(await readFile(join(root, "node_modules", "shipcheck", "package.json"), "utf8"));
  if (installedPackage.version !== "0.1.0") throw new Error("installed package version mismatch");
  process.stdout.write("Tarball installation smoke test passed.\n");
} finally { await rm(root, { recursive: true, force: true }); }
