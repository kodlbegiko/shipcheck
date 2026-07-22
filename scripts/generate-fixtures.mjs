import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { writeZip } from "./zip-writer.mjs";

const root = "tests/fixtures";
const fixtureNames = ["valid-node-package", "package-manifest-mismatch", "stale-readme-version", "missing-changelog-version", "duplicate-changelog-version", "invalid-config", "missing-required-file", "forbidden-file-present", "valid-extension-zip", "zip-filename-version-mismatch", "zip-internal-version-mismatch", "zip-missing-manifest", "corrupt-zip", "wrapped-zip-root"];
await mkdir(root, { recursive: true });
for (const name of fixtureNames) { await rm(join(root, name), { recursive: true, force: true }); await mkdir(join(root, name), { recursive: true }); }

async function basic(name, options = {}) {
  const dir = join(root, name);
  await writeFile(join(dir, "package.json"), `${JSON.stringify({ name, version: options.packageVersion ?? "0.1.0" }, null, 2)}\n`);
  if (options.manifestVersion) await writeFile(join(dir, "manifest.json"), `${JSON.stringify({ manifest_version: 3, name, version: options.manifestVersion }, null, 2)}\n`);
  await writeFile(join(dir, "README.md"), options.readme ?? `# ${name}\n\nCurrent release: v0.1.0.\n`);
  await writeFile(join(dir, "CHANGELOG.md"), options.changelog ?? "# Changelog\n\n## [0.1.0] - 2026-07-22\n\n- Initial release.\n");
  if (!options.noLicense) await writeFile(join(dir, "LICENSE"), "MIT\n");
  if (options.env) await writeFile(join(dir, ".env"), "SECRET=fixture\n");
  const sources = [{ file: "package.json", path: "version", primary: true }];
  if (options.manifestVersion) sources.push({ file: "manifest.json", path: "version" });
  const config = { versionSources: sources, documents: { readme: "README.md", changelog: "CHANGELOG.md", changelogRequired: true }, artifacts: options.artifacts ?? [], requiredFiles: ["README.md", "LICENSE", "CHANGELOG.md"], forbiddenFiles: [".env", ".DS_Store"], warningsAsErrors: false };
  await writeFile(join(dir, "shipcheck.config.json"), `${JSON.stringify(config, null, 2)}\n`);
}
await basic("valid-node-package");
await basic("package-manifest-mismatch", { manifestVersion: "0.2.0" });
await basic("stale-readme-version", { readme: "# stale\n\nDownload release-v0.0.9.zip.\n" });
await basic("missing-changelog-version", { changelog: "# Changelog\n\n## 0.0.9\n" });
await basic("duplicate-changelog-version", { changelog: "# Changelog\n\n## 0.1.0\n\n## [0.1.0]\n" });
await writeFile(join(root, "invalid-config", "shipcheck.config.json"), "{\"versionSources\": [], \"unknown\": true}\n");
await basic("missing-required-file", { noLicense: true });
await basic("forbidden-file-present", { env: true });

const zipCases = [
  ["valid-extension-zip", "extension-v0.1.0.zip", "0.1.0", "manifest.json", false],
  ["zip-filename-version-mismatch", "extension-v0.0.9.zip", "0.1.0", "manifest.json", false],
  ["zip-internal-version-mismatch", "extension-v0.1.0.zip", "0.0.9", "manifest.json", false],
  ["zip-missing-manifest", "extension-v0.1.0.zip", "0.1.0", "other.json", false],
  ["wrapped-zip-root", "extension-v0.1.0.zip", "0.1.0", "extension/manifest.json", false]
];
for (const [name, filename, internalVersion, internalName] of zipCases) {
  await basic(name, { artifacts: [{ file: filename, versionPattern: "v?(?<version>\\d+\\.\\d+\\.\\d+)", internalVersionSources: [{ file: "manifest.json", path: "version" }], forbiddenEntries: [".env", ".git/", "node_modules/", ".DS_Store"] }] });
  await writeZip(join(root, name, filename), [{ name: internalName, data: JSON.stringify({ manifest_version: 3, version: internalVersion }) }]);
}
await basic("corrupt-zip", { artifacts: [{ file: "extension-v0.1.0.zip", internalVersionSources: [{ file: "manifest.json", path: "version" }] }] });
await writeFile(join(root, "corrupt-zip", "extension-v0.1.0.zip"), "not-a-zip\n");
