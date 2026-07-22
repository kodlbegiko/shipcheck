import { relative } from "node:path";
import type { CheckResult, VersionSourceConfig } from "../types.js";
import { errorMessage, getJsonPath, normalizeVersion, readJsonFile, resolveInside, slash } from "../utils.js";

export interface VersionCheckOutput { primaryVersion?: string; primarySource?: VersionSourceConfig; results: CheckResult[] }

export async function checkVersionSources(root: string, sources: VersionSourceConfig[]): Promise<VersionCheckOutput> {
  const results: CheckResult[] = [];
  const values: Array<{ source: VersionSourceConfig; value: string }> = [];
  for (const source of sources) {
    const file = slash(source.file);
    try {
      const fullPath = resolveInside(root, source.file, "version source");
      const json = await readJsonFile(fullPath);
      const raw = getJsonPath(json, source.path);
      if (raw === undefined) {
        results.push({ ruleId: "VERSION_FIELD_MISSING", severity: "error", message: `Missing version field at ${source.path}`, file, suggestion: `Add a string version at ${source.path}.` });
        continue;
      }
      if (typeof raw !== "string") {
        results.push({ ruleId: "VERSION_TYPE_INVALID", severity: "error", message: `Version at ${source.path} must be a string`, file, actual: typeof raw });
        continue;
      }
      const normalized = normalizeVersion(raw);
      if (!normalized) {
        results.push({ ruleId: "VERSION_FORMAT_INVALID", severity: "error", message: `Invalid semantic version at ${source.path}`, file, actual: raw, suggestion: "Use a version such as 1.2.3." });
        continue;
      }
      values.push({ source, value: normalized });
    } catch (error) {
      const message = errorMessage(error);
      const ruleId = message.includes("JSON") || message.includes("Unexpected") ? "VERSION_JSON_INVALID" : "VERSION_FILE_UNREADABLE";
      results.push({ ruleId, severity: "error", message: `Cannot read version source: ${message}`, file: slash(relative(root, resolveInside(root, source.file))) });
    }
  }
  const primary = values.find((entry) => entry.source.primary) ?? values[0];
  if (!primary) return { results };
  for (const entry of values) {
    if (entry.value !== primary.value) {
      results.push({ ruleId: "VERSION_SOURCE_MISMATCH", severity: "error", message: "Version source does not match the primary version", file: slash(entry.source.file), expected: primary.value, actual: entry.value, suggestion: `Update ${entry.source.path} to ${primary.value}.` });
    }
  }
  return { primaryVersion: primary.value, primarySource: primary.source, results };
}
