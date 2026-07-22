import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { renderJson } from "../../dist/reporters/json.js";
import { renderMarkdown } from "../../dist/reporters/markdown.js";
import { renderTerminal } from "../../dist/reporters/terminal.js";
import { parseArgs } from "../../dist/cli.js";

const report = {
  version: "0.1.0",
  projectRoot: "/tmp/example",
  primaryVersion: "0.1.0",
  passed: false,
  summary: { errors: 1, warnings: 0, info: 0 },
  results: [{ ruleId: "TEST_RULE", severity: "error", message: "Mismatch", file: "package.json", line: 2, expected: "0.1.0", actual: "0.0.9", suggestion: "Fix it." }]
};
const fixture = (name) => resolve("tests/fixtures", name);

test("JSON reporter is parseable and stable", () => assert.deepEqual(JSON.parse(renderJson(report)), report));
test("Markdown reporter includes a results table", () => assert.match(renderMarkdown(report), /\| Severity \| Rule \|/));
test("Markdown reporter escapes pipes", () => { const changed = structuredClone(report); changed.results[0].message = "a|b"; assert.match(renderMarkdown(changed), /a\\\|b/); });
test("terminal reporter includes location and suggestion", () => { const output = renderTerminal(report); assert.match(output, /package\.json:2/); assert.match(output, /fix: Fix it/); });
test("terminal reporter describes a clean report", () => { const clean = { ...report, passed: true, summary: { errors: 0, warnings: 0, info: 0 }, results: [] }; assert.match(renderTerminal(clean), /No release consistency issues/); });
test("parseArgs accepts a project and JSON format", () => { const parsed = parseArgs(["project", "--format", "json"]); assert.equal(parsed.root, "project"); assert.equal(parsed.format, "json"); });
test("parseArgs accepts init and force", () => { const parsed = parseArgs(["init", "project", "--force"]); assert.equal(parsed.command, "init"); assert.equal(parsed.force, true); });
test("parseArgs rejects unknown options", () => assert.throws(() => parseArgs(["--wat"]), /unknown option/));
test("parseArgs rejects invalid formats", () => assert.throws(() => parseArgs(["--format", "xml"]), /terminal, json, or markdown/));
test("CLI exits zero for a valid project", () => { const run = spawnSync(process.execPath, ["dist/cli.js", fixture("valid-node-package"), "--format", "json"], { encoding: "utf8" }); assert.equal(run.status, 0, run.stderr); assert.equal(JSON.parse(run.stdout).passed, true); });
test("CLI exits one for blocking findings", () => { const run = spawnSync(process.execPath, ["dist/cli.js", fixture("stale-readme-version"), "--ci"], { encoding: "utf8" }); assert.equal(run.status, 1); assert.match(run.stdout, /README_VERSION_DRIFT/); });
test("CLI exits two for invalid configuration", () => { const run = spawnSync(process.execPath, ["dist/cli.js", fixture("invalid-config")], { encoding: "utf8" }); assert.equal(run.status, 2); assert.match(run.stderr, /could not run/); });
test("CLI writes Markdown output", async () => { const root = await mkdtemp(join(tmpdir(), "shipcheck-output-")); try { const output = join(root, "report.md"); const run = spawnSync(process.execPath, ["dist/cli.js", fixture("valid-node-package"), "--format", "markdown", "--output", output], { encoding: "utf8" }); assert.equal(run.status, 0, run.stderr); assert.match(await readFile(output, "utf8"), /# Shipcheck report/); } finally { await rm(root, { recursive: true, force: true }); } });
test("CLI help exits zero", () => { const run = spawnSync(process.execPath, ["dist/cli.js", "--help"], { encoding: "utf8" }); assert.equal(run.status, 0); assert.match(run.stdout, /Usage:/); });
test("CLI version exits zero", () => { const run = spawnSync(process.execPath, ["dist/cli.js", "--version"], { encoding: "utf8" }); assert.equal(run.status, 0); assert.equal(run.stdout.trim(), "0.1.0"); });
