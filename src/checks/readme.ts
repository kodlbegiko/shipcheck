import { readFile } from "node:fs/promises";
import type { CheckResult } from "../types.js";
import { errorMessage, normalizeVersion, resolveInside, slash } from "../utils.js";

const VERSION_TOKEN = /(^|[^0-9A-Za-z])(?<prefix>v?)(?<version>\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)(?![0-9A-Za-z])/g;
const CONTEXT = /\b(?:download|release|version|tag|badge|artifact)\b|\.zip\b|github\.com/i;

export async function checkReadme(root: string, file: string, expected: string, packageName?: string): Promise<CheckResult[]> {
  try {
    const text = await readFile(resolveInside(root, file, "documents.readme"), "utf8");
    const results: CheckResult[] = [];
    for (const [index, line] of text.split(/\r?\n/).entries()) {
      VERSION_TOKEN.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = VERSION_TOKEN.exec(line)) !== null) {
        const raw = match.groups?.version;
        if (!raw || !normalizeVersion(raw)) continue;
        const explicitV = match.groups?.prefix === "v";
        const escapedName = packageName?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const packageInstall = Boolean(escapedName && new RegExp(String.raw`(?:npm|npx|pnpm|yarn|install)[^\n]*\b${escapedName}@${raw.replaceAll(".", "\\.")}\b`, "i").test(line));
        if (!explicitV && !CONTEXT.test(line) && !packageInstall) continue;
        if (raw !== expected) results.push({ ruleId: "README_VERSION_DRIFT", severity: "error", message: "README contains a stale release version", file: slash(file), line: index + 1, expected, actual: raw, suggestion: `Replace ${raw} with ${expected}.` });
      }
    }
    return results;
  } catch (error) {
    return [{ ruleId: "README_UNREADABLE", severity: "error", message: `Cannot read README: ${errorMessage(error)}`, file: slash(file) }];
  }
}
