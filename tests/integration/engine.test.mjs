import test from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { runShipcheck } from "../../dist/engine.js";

const fixture = (name) => resolve("tests/fixtures", name);
const hasRule = (report, rule) => report.results.some((item) => item.ruleId === rule);

test("valid Node package passes", async () => { const report = await runShipcheck(fixture("valid-node-package")); assert.equal(report.passed, true); assert.equal(report.primaryVersion, "0.1.0"); });
test("package and manifest mismatch fails", async () => { const report = await runShipcheck(fixture("package-manifest-mismatch")); assert.equal(report.passed, false); assert.ok(hasRule(report, "VERSION_SOURCE_MISMATCH")); });
test("stale README version fails", async () => { const report = await runShipcheck(fixture("stale-readme-version")); assert.ok(hasRule(report, "README_VERSION_DRIFT")); });
test("missing CHANGELOG version fails", async () => { const report = await runShipcheck(fixture("missing-changelog-version")); assert.ok(hasRule(report, "CHANGELOG_VERSION_MISSING")); });
test("duplicate CHANGELOG version fails", async () => { const report = await runShipcheck(fixture("duplicate-changelog-version")); assert.ok(hasRule(report, "CHANGELOG_DUPLICATE_VERSION")); });
test("invalid configuration throws an execution error", async () => await assert.rejects(runShipcheck(fixture("invalid-config")), /at least one|unknown field/));
test("missing required file fails", async () => { const report = await runShipcheck(fixture("missing-required-file")); assert.ok(hasRule(report, "REQUIRED_FILE_MISSING")); });
test("forbidden repository file fails", async () => { const report = await runShipcheck(fixture("forbidden-file-present")); assert.ok(hasRule(report, "FORBIDDEN_FILE_PRESENT")); });
test("valid extension ZIP passes", async () => { const report = await runShipcheck(fixture("valid-extension-zip")); assert.equal(report.passed, true); });
test("ZIP filename version mismatch fails", async () => { const report = await runShipcheck(fixture("zip-filename-version-mismatch")); assert.ok(hasRule(report, "ARTIFACT_FILENAME_VERSION_MISMATCH")); });
test("ZIP internal version mismatch fails", async () => { const report = await runShipcheck(fixture("zip-internal-version-mismatch")); assert.ok(hasRule(report, "ZIP_INTERNAL_VERSION_MISMATCH")); });
test("ZIP missing manifest fails", async () => { const report = await runShipcheck(fixture("zip-missing-manifest")); assert.ok(hasRule(report, "ZIP_INTERNAL_FILE_MISSING")); });
test("corrupt ZIP fails without crashing", async () => { const report = await runShipcheck(fixture("corrupt-zip")); assert.ok(hasRule(report, "ZIP_INVALID")); });
test("wrapped ZIP root passes", async () => { const report = await runShipcheck(fixture("wrapped-zip-root")); assert.equal(report.passed, true); });
test("warnings can be made blocking", async () => { const report = await runShipcheck(fixture("valid-node-package"), { warningsAsErrors: true }); assert.equal(report.passed, true); });
test("report results have a stable summary", async () => { const report = await runShipcheck(fixture("package-manifest-mismatch")); assert.equal(report.summary.errors, report.results.filter((item) => item.severity === "error").length); });
