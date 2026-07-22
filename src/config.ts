import { readFile, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import type { ArtifactConfig, DocumentConfig, ShipcheckConfig, VersionSourceConfig } from "./types.js";
import { errorMessage, pathExists, resolveInside, slash } from "./utils.js";

const TOP_KEYS = new Set(["$schema", "versionSources", "documents", "artifacts", "requiredFiles", "forbiddenFiles", "warningsAsErrors"]);
const VERSION_KEYS = new Set(["file", "path", "primary"]);
const DOC_KEYS = new Set(["readme", "changelog", "changelogRequired"]);
const ARTIFACT_KEYS = new Set(["file", "versionPattern", "internalVersionSources", "forbiddenEntries", "maxEntryBytes"]);

function object(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${path}: expected object`);
  return value as Record<string, unknown>;
}
function noUnknown(value: Record<string, unknown>, allowed: Set<string>, path: string): void {
  for (const key of Object.keys(value)) if (!allowed.has(key)) throw new Error(`${path}.${key}: unknown field`);
}
function stringValue(value: unknown, path: string): string {
  if (typeof value !== "string" || value.trim() === "") throw new Error(`${path}: expected non-empty string`);
  return value;
}
function booleanValue(value: unknown, path: string, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  if (typeof value !== "boolean") throw new Error(`${path}: expected boolean`);
  return value;
}
function stringArray(value: unknown, path: string, fallback: string[] = []): string[] {
  if (value === undefined) return fallback;
  if (!Array.isArray(value)) throw new Error(`${path}: expected array`);
  return value.map((item, index) => stringValue(item, `${path}.${index}`));
}
function versionSource(value: unknown, path: string): VersionSourceConfig {
  const item = object(value, path); noUnknown(item, VERSION_KEYS, path);
  const parsed: VersionSourceConfig = { file: stringValue(item.file, `${path}.file`), path: stringValue(item.path, `${path}.path`) };
  if (item.primary !== undefined) parsed.primary = booleanValue(item.primary, `${path}.primary`, false);
  return parsed;
}
function documents(value: unknown): DocumentConfig {
  if (value === undefined) return { readme: "README.md", changelog: "CHANGELOG.md", changelogRequired: true };
  const item = object(value, "documents"); noUnknown(item, DOC_KEYS, "documents");
  const parsed: DocumentConfig = {};
  if (item.readme !== undefined) parsed.readme = stringValue(item.readme, "documents.readme");
  if (item.changelog !== undefined) parsed.changelog = stringValue(item.changelog, "documents.changelog");
  parsed.changelogRequired = booleanValue(item.changelogRequired, "documents.changelogRequired", true);
  return parsed;
}
function artifact(value: unknown, index: number): ArtifactConfig {
  const path = `artifacts.${index}`;
  const item = object(value, path); noUnknown(item, ARTIFACT_KEYS, path);
  const parsed: ArtifactConfig = { file: stringValue(item.file, `${path}.file`) };
  if (item.versionPattern !== undefined) parsed.versionPattern = stringValue(item.versionPattern, `${path}.versionPattern`);
  if (item.internalVersionSources !== undefined) {
    if (!Array.isArray(item.internalVersionSources)) throw new Error(`${path}.internalVersionSources: expected array`);
    parsed.internalVersionSources = item.internalVersionSources.map((entry, sourceIndex) => versionSource(entry, `${path}.internalVersionSources.${sourceIndex}`));
  }
  parsed.forbiddenEntries = stringArray(item.forbiddenEntries, `${path}.forbiddenEntries`, [".env", ".git/", "node_modules/", ".DS_Store"]);
  if (item.maxEntryBytes !== undefined) {
    if (!Number.isInteger(item.maxEntryBytes) || (item.maxEntryBytes as number) < 1 || (item.maxEntryBytes as number) > 50_000_000) throw new Error(`${path}.maxEntryBytes: expected integer between 1 and 50000000`);
    parsed.maxEntryBytes = item.maxEntryBytes as number;
  }
  return parsed;
}

export function validateConfig(value: unknown): ShipcheckConfig {
  const root = object(value, "config"); noUnknown(root, TOP_KEYS, "config");
  if (!Array.isArray(root.versionSources) || root.versionSources.length === 0) throw new Error("versionSources: expected at least one source");
  const versionSources = root.versionSources.map((entry, index) => versionSource(entry, `versionSources.${index}`));
  if (versionSources.filter((source) => source.primary).length > 1) throw new Error("versionSources: only one source may be primary");
  if (root.artifacts !== undefined && !Array.isArray(root.artifacts)) throw new Error("artifacts: expected array");
  return {
    versionSources,
    documents: documents(root.documents),
    artifacts: (root.artifacts ?? []).map((entry, index) => artifact(entry, index)),
    requiredFiles: stringArray(root.requiredFiles, "requiredFiles"),
    forbiddenFiles: stringArray(root.forbiddenFiles, "forbiddenFiles"),
    warningsAsErrors: booleanValue(root.warningsAsErrors, "warningsAsErrors", false),
  };
}

export async function findConfig(root: string, explicit?: string): Promise<{ path: string; config: ShipcheckConfig }> {
  const candidates = explicit ? [explicit] : ["shipcheck.config.json", ".shipcheck.json"];
  for (const candidate of candidates) {
    const fullPath = resolveInside(root, candidate, "config");
    if (!await pathExists(fullPath)) continue;
    try {
      const value = JSON.parse(await readFile(fullPath, "utf8")) as unknown;
      const config = validateConfig(value);
      validateConfigPaths(root, config);
      return { path: slash(relative(root, fullPath)), config };
    } catch (error) {
      throw new Error(`${candidate}: ${errorMessage(error)}`);
    }
  }
  throw new Error(explicit ? `configuration file not found: ${explicit}` : "configuration file not found; run `shipcheck init`");
}

export function validateConfigPaths(root: string, config: ShipcheckConfig): void {
  for (const [index, source] of config.versionSources.entries()) resolveInside(root, source.file, `versionSources.${index}.file`);
  if (config.documents.readme) resolveInside(root, config.documents.readme, "documents.readme");
  if (config.documents.changelog) resolveInside(root, config.documents.changelog, "documents.changelog");
  for (const [index, item] of config.artifacts.entries()) resolveInside(root, item.file.replaceAll("{version}", "0.0.0"), `artifacts.${index}.file`);
  for (const [index, file] of config.requiredFiles.entries()) resolveInside(root, file, `requiredFiles.${index}`);
  for (const [index, file] of config.forbiddenFiles.entries()) resolveInside(root, file, `forbiddenFiles.${index}`);
}

export const INITIAL_CONFIG = {
  $schema: "./schema/shipcheck.schema.json",
  versionSources: [{ file: "package.json", path: "version", primary: true }],
  documents: { readme: "README.md", changelog: "CHANGELOG.md", changelogRequired: true },
  artifacts: [],
  requiredFiles: ["README.md", "LICENSE", "CHANGELOG.md"],
  forbiddenFiles: [".env", ".DS_Store"],
  warningsAsErrors: false,
};

export async function initConfig(root: string, force: boolean): Promise<string> {
  const path = join(root, "shipcheck.config.json");
  if (await pathExists(path) && !force) throw new Error("shipcheck.config.json already exists; use --force to replace it");
  const initial = structuredClone(INITIAL_CONFIG);
  if (!await pathExists(join(root, "package.json")) && await pathExists(join(root, "manifest.json"))) {
    initial.versionSources = [{ file: "manifest.json", path: "version", primary: true }];
  }
  await writeFile(path, `${JSON.stringify(initial, null, 2)}\n`, { flag: force ? "w" : "wx" });
  return path;
}
