import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkReadme } from "../../dist/checks/readme.js";
import { checkChangelog } from "../../dist/checks/changelog.js";

async function withFile(name, content, callback) {
  const root = await mkdtemp(join(tmpdir(), "shipcheck-doc-"));
  try { await writeFile(join(root, name), content); return await callback(root); }
  finally { await rm(root, { recursive: true, force: true }); }
}

test("README accepts the current explicit version", async () => withFile("README.md", "Release v0.1.0.\n", async (root) => assert.equal((await checkReadme(root, "README.md", "0.1.0")).length, 0)));
test("README detects a stale explicit version", async () => withFile("README.md", "Release v0.0.9.\n", async (root) => assert.equal((await checkReadme(root, "README.md", "0.1.0"))[0]?.ruleId, "README_VERSION_DRIFT")));
test("README detects a stale ZIP filename", async () => withFile("README.md", "Download tool-0.0.9.zip.\n", async (root) => assert.equal((await checkReadme(root, "README.md", "0.1.0"))[0]?.line, 1)));
test("README ignores an unrelated numeric triplet", async () => withFile("README.md", "Coordinates are 1.2.3 in this example.\n", async (root) => assert.equal((await checkReadme(root, "README.md", "0.1.0")).length, 0)));
test("README detects a pinned package install", async () => withFile("README.md", "npm install demo@0.0.9\n", async (root) => assert.equal((await checkReadme(root, "README.md", "0.1.0", "demo"))[0]?.ruleId, "README_VERSION_DRIFT")));
test("README ignores a pinned dependency install", async () => withFile("README.md", "npm install typescript@5.8.3\n", async (root) => assert.equal((await checkReadme(root, "README.md", "0.1.0", "demo")).length, 0)));
test("README reports line numbers", async () => withFile("README.md", "first\nsecond\nInstall v0.0.9 now.\n", async (root) => assert.equal((await checkReadme(root, "README.md", "0.1.0"))[0]?.line, 3)));
test("README reports missing files", async () => { const root = await mkdtemp(join(tmpdir(), "shipcheck-doc-")); try { assert.equal((await checkReadme(root, "README.md", "0.1.0"))[0]?.ruleId, "README_UNREADABLE"); } finally { await rm(root, { recursive: true, force: true }); } });

test("CHANGELOG accepts bracket headings", async () => withFile("CHANGELOG.md", "## [0.1.0] - date\n", async (root) => assert.equal((await checkChangelog(root, "CHANGELOG.md", "0.1.0", true)).length, 0)));
test("CHANGELOG accepts v-prefixed headings", async () => withFile("CHANGELOG.md", "# v0.1.0\n", async (root) => assert.equal((await checkChangelog(root, "CHANGELOG.md", "0.1.0", true)).length, 0)));
test("CHANGELOG reports a missing current version", async () => withFile("CHANGELOG.md", "## 0.0.9\n", async (root) => assert.ok((await checkChangelog(root, "CHANGELOG.md", "0.1.0", true)).some((item) => item.ruleId === "CHANGELOG_VERSION_MISSING"))));
test("CHANGELOG reports duplicate versions", async () => withFile("CHANGELOG.md", "## 0.1.0\n## [0.1.0]\n", async (root) => assert.ok((await checkChangelog(root, "CHANGELOG.md", "0.1.0", true)).some((item) => item.ruleId === "CHANGELOG_DUPLICATE_VERSION"))));
test("CHANGELOG warns about ascending order", async () => withFile("CHANGELOG.md", "## 0.1.0\n## 0.2.0\n", async (root) => assert.ok((await checkChangelog(root, "CHANGELOG.md", "0.1.0", true)).some((item) => item.ruleId === "CHANGELOG_ORDER_INVALID"))));
test("CHANGELOG warns about unparseable version-like headings", async () => withFile("CHANGELOG.md", "## Release 0.1\n## 0.1.0\n", async (root) => assert.ok((await checkChangelog(root, "CHANGELOG.md", "0.1.0", true)).some((item) => item.ruleId === "CHANGELOG_HEADING_UNPARSEABLE"))));
test("required missing CHANGELOG is an error", async () => { const root = await mkdtemp(join(tmpdir(), "shipcheck-doc-")); try { assert.equal((await checkChangelog(root, "CHANGELOG.md", "0.1.0", true))[0]?.severity, "error"); } finally { await rm(root, { recursive: true, force: true }); } });
test("optional missing CHANGELOG is a warning", async () => { const root = await mkdtemp(join(tmpdir(), "shipcheck-doc-")); try { assert.equal((await checkChangelog(root, "CHANGELOG.md", "0.1.0", false))[0]?.severity, "warning"); } finally { await rm(root, { recursive: true, force: true }); } });
