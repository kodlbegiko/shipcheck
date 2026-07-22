import { resolve } from "node:path";
import { checkArtifacts } from "./checks/artifact.js";
import { checkChangelog } from "./checks/changelog.js";
import { checkFiles } from "./checks/files.js";
import { checkReadme } from "./checks/readme.js";
import { checkVersionSources } from "./checks/version.js";
import { findConfig } from "./config.js";
import type { CheckResult, RunOptions, ShipcheckReport } from "./types.js";
import { getJsonPath, readJsonFile, resolveInside, stableSortResults } from "./utils.js";

export const SHIPCHECK_VERSION = "0.1.0";

export async function runShipcheck(projectRoot = ".", options: RunOptions = {}): Promise<ShipcheckReport> {
  const root = resolve(projectRoot);
  const { config } = await findConfig(root, options.configPath);
  const version = await checkVersionSources(root, config.versionSources);
  const results: CheckResult[] = [...version.results];
  if (version.primaryVersion) {
    let packageName: string | undefined;
    if (version.primarySource) {
      try {
        const sourceJson = await readJsonFile(resolveInside(root, version.primarySource.file));
        const rawName = getJsonPath(sourceJson, "name");
        if (typeof rawName === "string" && rawName.trim()) packageName = rawName;
      } catch { packageName = undefined; }
    }
    if (config.documents.readme) results.push(...await checkReadme(root, config.documents.readme, version.primaryVersion, packageName));
    if (config.documents.changelog) results.push(...await checkChangelog(root, config.documents.changelog, version.primaryVersion, config.documents.changelogRequired ?? true));
    results.push(...await checkArtifacts(root, config.artifacts, version.primaryVersion));
  } else {
    results.push({ ruleId: "PRIMARY_VERSION_UNAVAILABLE", severity: "error", message: "Primary version could not be determined; version-dependent checks were skipped." });
  }
  results.push(...await checkFiles(root, config.requiredFiles, config.forbiddenFiles));
  const sorted = stableSortResults(results);
  const summary = {
    errors: sorted.filter((item) => item.severity === "error").length,
    warnings: sorted.filter((item) => item.severity === "warning").length,
    info: sorted.filter((item) => item.severity === "info").length,
  };
  const warningsAsErrors = options.warningsAsErrors ?? config.warningsAsErrors;
  return { version: SHIPCHECK_VERSION, projectRoot: root, ...(version.primaryVersion ? { primaryVersion: version.primaryVersion } : {}), passed: summary.errors === 0 && (!warningsAsErrors || summary.warnings === 0), summary, results: sorted };
}
