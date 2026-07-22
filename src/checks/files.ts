import { stat } from "node:fs/promises";
import type { CheckResult } from "../types.js";
import { pathExists, resolveInside, slash } from "../utils.js";

export async function checkFiles(root: string, requiredFiles: string[], forbiddenFiles: string[]): Promise<CheckResult[]> {
  const results: CheckResult[] = [];
  for (const file of requiredFiles) {
    const full = resolveInside(root, file, "requiredFiles");
    try {
      const info = await stat(full);
      if (!info.isFile()) throw new Error("not a regular file");
    } catch {
      results.push({ ruleId: "REQUIRED_FILE_MISSING", severity: "error", message: "Required file is missing or not a regular file", file: slash(file), suggestion: `Add ${file} before release.` });
    }
  }
  for (const file of forbiddenFiles) {
    const full = resolveInside(root, file, "forbiddenFiles");
    if (await pathExists(full)) results.push({ ruleId: "FORBIDDEN_FILE_PRESENT", severity: "error", message: "Forbidden file or directory is present", file: slash(file), suggestion: `Remove ${file} from the release tree.` });
  }
  return results;
}
