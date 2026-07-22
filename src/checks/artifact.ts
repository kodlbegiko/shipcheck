import { readdir } from "node:fs/promises";
import { basename, dirname, extname, relative } from "node:path";
import type { ArtifactConfig, CheckResult } from "../types.js";
import { ZipArchive } from "../zip.js";
import { assertSafeRegex, errorMessage, getJsonPath, normalizeVersion, pathExists, resolveInside, slash } from "../utils.js";

function forbiddenMatch(entry: string, forbidden: string): boolean {
  const normalized = entry.replaceAll("\\", "/");
  const rule = forbidden.replaceAll("\\", "/");
  if (rule.endsWith("/")) return normalized === rule.slice(0, -1) || normalized.startsWith(rule);
  return normalized === rule || normalized.endsWith(`/${rule}`);
}

function versionFromName(name: string, pattern?: string): string | undefined {
  const regex = assertSafeRegex(pattern ?? "v?(?<version>\\d+\\.\\d+\\.\\d+(?:-[0-9A-Za-z.-]+)?)");
  const match = regex.exec(name.slice(0, 1024));
  const raw = match?.groups?.version ?? match?.[1];
  return raw ? normalizeVersion(raw) : undefined;
}

async function staleArtifacts(root: string, template: string, expectedFile: string, expectedVersion: string): Promise<CheckResult[]> {
  if (!template.includes("{version}")) return [];
  const [before = "", after = ""] = basename(template).split("{version}");
  const directory = resolveInside(root, dirname(template), "artifact directory");
  let names: string[];
  try { names = await readdir(directory); } catch { return []; }
  return names
    .filter((name) => name !== basename(expectedFile) && name.startsWith(before) && name.endsWith(after))
    .map((name) => {
      const actual = versionFromName(name);
      return { ruleId: "ARTIFACT_STALE_FILE", severity: "warning" as const, message: "Possible stale release artifact found", file: slash(relative(root, resolveInside(directory, name))), expected: expectedVersion, ...(actual ? { actual } : {}), suggestion: "Remove obsolete release artifacts before packaging." };
    });
}

export async function checkArtifacts(root: string, artifacts: ArtifactConfig[], primaryVersion: string): Promise<CheckResult[]> {
  const results: CheckResult[] = [];
  for (const artifact of artifacts) {
    const rendered = artifact.file.replaceAll("{version}", primaryVersion);
    const fullPath = resolveInside(root, rendered, "artifact.file");
    const file = slash(rendered);
    results.push(...await staleArtifacts(root, artifact.file, rendered, primaryVersion));
    if (!await pathExists(fullPath)) {
      results.push({ ruleId: "ARTIFACT_MISSING", severity: "error", message: "Configured release artifact does not exist", file, suggestion: `Build ${rendered} before release.` });
      continue;
    }
    let filenameVersion: string | undefined;
    try { filenameVersion = versionFromName(basename(rendered), artifact.versionPattern); }
    catch (error) {
      results.push({ ruleId: "ARTIFACT_PATTERN_INVALID", severity: "error", message: errorMessage(error), file });
      continue;
    }
    if (!filenameVersion) results.push({ ruleId: "ARTIFACT_VERSION_MISSING", severity: "error", message: "Artifact filename does not contain a parseable version", file, expected: primaryVersion });
    else if (filenameVersion !== primaryVersion) results.push({ ruleId: "ARTIFACT_FILENAME_VERSION_MISMATCH", severity: "error", message: "Artifact filename version does not match the primary version", file, expected: primaryVersion, actual: filenameVersion });
    if (extname(rendered).toLowerCase() !== ".zip") continue;
    let archive: ZipArchive;
    try { archive = await ZipArchive.open(fullPath); }
    catch (error) {
      results.push({ ruleId: "ZIP_INVALID", severity: "error", message: `Cannot inspect ZIP: ${errorMessage(error)}`, file });
      continue;
    }
    for (const entry of archive.entries) {
      if (entry.isSymlink) results.push({ ruleId: "ZIP_SYMLINK_ENTRY", severity: "error", message: "ZIP contains a symbolic link entry", file: `${file}:${entry.fileName}` });
      for (const forbidden of artifact.forbiddenEntries ?? []) {
        if (forbiddenMatch(entry.fileName, forbidden)) results.push({ ruleId: "ZIP_FORBIDDEN_ENTRY", severity: "error", message: "ZIP contains a forbidden entry", file: `${file}:${entry.fileName}`, actual: forbidden });
      }
    }
    for (const source of artifact.internalVersionSources ?? []) {
      const entry = archive.find(source.file);
      const sourceFile = `${file}:${source.file}`;
      if (!entry) {
        results.push({ ruleId: "ZIP_INTERNAL_FILE_MISSING", severity: "error", message: "ZIP does not contain the configured internal version source", file: sourceFile });
        continue;
      }
      try {
        const bytes = await archive.read(entry, artifact.maxEntryBytes ?? 5_000_000);
        const json = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
        const raw = getJsonPath(json, source.path);
        if (typeof raw !== "string") {
          results.push({ ruleId: "ZIP_INTERNAL_VERSION_INVALID", severity: "error", message: "ZIP internal version field is missing or not a string", file: `${file}:${entry.fileName}`, actual: typeof raw });
          continue;
        }
        const version = normalizeVersion(raw);
        if (!version) {
          results.push({ ruleId: "ZIP_INTERNAL_VERSION_INVALID", severity: "error", message: "ZIP internal version is not valid semantic versioning", file: `${file}:${entry.fileName}`, actual: raw });
          continue;
        }
        if (version !== primaryVersion) results.push({ ruleId: "ZIP_INTERNAL_VERSION_MISMATCH", severity: "error", message: "ZIP internal version does not match the repository primary version", file: `${file}:${entry.fileName}`, expected: primaryVersion, actual: version });
        if (filenameVersion && version !== filenameVersion) results.push({ ruleId: "ZIP_FILENAME_INTERNAL_MISMATCH", severity: "error", message: "ZIP internal version does not match the ZIP filename", file: `${file}:${entry.fileName}`, expected: filenameVersion, actual: version });
      } catch (error) {
        const message = errorMessage(error);
        results.push({ ruleId: message.includes("JSON") || message.includes("Unexpected") ? "ZIP_INTERNAL_JSON_INVALID" : "ZIP_INTERNAL_READ_FAILED", severity: "error", message: `Cannot inspect ZIP internal version source: ${message}`, file: sourceFile });
      }
    }
  }
  return results;
}
