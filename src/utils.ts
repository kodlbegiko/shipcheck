import { access, readFile, stat } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function pathExists(path: string): Promise<boolean> {
  try { await access(path); return true; } catch { return false; }
}

export async function isRegularFile(path: string): Promise<boolean> {
  try { return (await stat(path)).isFile(); } catch { return false; }
}

export async function readJsonFile(path: string): Promise<unknown> {
  const text = await readFile(path, "utf8");
  return JSON.parse(text) as unknown;
}

export function getJsonPath(value: unknown, jsonPath: string): unknown {
  if (!jsonPath.trim()) return value;
  const parts = jsonPath.split(".").filter(Boolean);
  let current: unknown = value;
  for (const part of parts) {
    if (typeof current !== "object" || current === null || Array.isArray(current)) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

export function normalizeVersion(value: string): string | undefined {
  const trimmed = value.trim().replace(/^v/, "");
  return SEMVER_RE.test(trimmed) ? trimmed : undefined;
}

export function compareVersions(a: string, b: string): number {
  const pa = a.split(/[.+-]/).slice(0, 3).map(Number);
  const pb = b.split(/[.+-]/).slice(0, 3).map(Number);
  for (let index = 0; index < 3; index += 1) {
    const delta = (pa[index] ?? 0) - (pb[index] ?? 0);
    if (delta !== 0) return delta;
  }
  const aPre = a.includes("-");
  const bPre = b.includes("-");
  if (aPre !== bPre) return aPre ? -1 : 1;
  return a.localeCompare(b);
}

export function resolveInside(root: string, candidate: string, field = "path"): string {
  if (isAbsolute(candidate) || /^[A-Za-z]:[\\/]/.test(candidate) || candidate.startsWith("\\\\")) throw new Error(`${field}: absolute paths are not allowed`);
  const resolvedRoot = resolve(root);
  const resolved = resolve(resolvedRoot, candidate);
  const rel = relative(resolvedRoot, resolved);
  if (rel === "" || (!rel.startsWith(`..${sep}`) && rel !== "..")) return resolved;
  throw new Error(`${field}: path escapes project root`);
}

export function slash(path: string): string { return path.replaceAll("\\", "/"); }

export function assertSafeRegex(pattern: string): RegExp {
  if (pattern.length > 200) throw new Error("versionPattern exceeds 200 characters");
  if (/\\[1-9]|\(\?=|\(\?!|\(\?<=|\(\?<!|\([^)]*[+*][^)]*\)[+*{]/.test(pattern)) {
    throw new Error("versionPattern contains a potentially unsafe construct");
  }
  try { return new RegExp(pattern); } catch (error) { throw new Error(`invalid versionPattern: ${errorMessage(error)}`); }
}

export function stableSortResults<T extends { severity: string; file?: string; line?: number; ruleId: string }>(results: T[]): T[] {
  const rank: Record<string, number> = { error: 0, warning: 1, info: 2 };
  return [...results].sort((a, b) => (rank[a.severity] ?? 9) - (rank[b.severity] ?? 9)
    || (a.file ?? "").localeCompare(b.file ?? "") || (a.line ?? 0) - (b.line ?? 0) || a.ruleId.localeCompare(b.ruleId));
}
