import { readFile } from "node:fs/promises";
import type { CheckResult } from "../types.js";
import { compareVersions, errorMessage, normalizeVersion, resolveInside, slash } from "../utils.js";

const HEADING = /^#{1,6}\s+(?:\[(?<bracket>v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\]|(?<plain>v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?))(?:\s|$)/;

export async function checkChangelog(root: string, file: string, expected: string, required: boolean): Promise<CheckResult[]> {
  try {
    const text = await readFile(resolveInside(root, file, "documents.changelog"), "utf8");
    const versions: Array<{ version: string; line: number }> = [];
    const results: CheckResult[] = [];
    for (const [index, line] of text.split(/\r?\n/).entries()) {
      const match = HEADING.exec(line);
      if (match) {
        const raw = (match.groups?.bracket ?? match.groups?.plain ?? "").replace(/^v/, "");
        const version = normalizeVersion(raw);
        if (version) versions.push({ version, line: index + 1 });
      } else if (/^#{1,6}\s+.*\d+\.\d+/.test(line)) {
        results.push({ ruleId: "CHANGELOG_HEADING_UNPARSEABLE", severity: "warning", message: "Version-like CHANGELOG heading could not be parsed", file: slash(file), line: index + 1, actual: line.trim() });
      }
    }
    const seen = new Map<string, number>();
    for (const item of versions) {
      const previous = seen.get(item.version);
      if (previous !== undefined) results.push({ ruleId: "CHANGELOG_DUPLICATE_VERSION", severity: "error", message: `Duplicate CHANGELOG heading for ${item.version}`, file: slash(file), line: item.line, actual: item.version, suggestion: `Merge this section with the heading on line ${previous}.` });
      else seen.set(item.version, item.line);
    }
    if (!seen.has(expected)) results.push({ ruleId: "CHANGELOG_VERSION_MISSING", severity: "error", message: "CHANGELOG does not contain the current version", file: slash(file), expected, suggestion: `Add a heading for ${expected}.` });
    for (let index = 1; index < versions.length; index += 1) {
      const previous = versions[index - 1]; const current = versions[index];
      if (previous && current && compareVersions(previous.version, current.version) < 0) {
        results.push({ ruleId: "CHANGELOG_ORDER_INVALID", severity: "warning", message: "CHANGELOG versions are not in descending order", file: slash(file), line: current.line, expected: `<= ${previous.version}`, actual: current.version });
      }
    }
    return results;
  } catch (error) {
    return [{ ruleId: required ? "CHANGELOG_REQUIRED" : "CHANGELOG_OPTIONAL_MISSING", severity: required ? "error" : "warning", message: `Cannot read CHANGELOG: ${errorMessage(error)}`, file: slash(file) }];
  }
}
