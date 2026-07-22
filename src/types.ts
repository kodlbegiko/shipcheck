export type Severity = "error" | "warning" | "info";

export interface CheckResult {
  ruleId: string;
  severity: Severity;
  message: string;
  file?: string;
  line?: number;
  expected?: string;
  actual?: string;
  suggestion?: string;
}

export interface VersionSourceConfig {
  file: string;
  path: string;
  primary?: boolean;
}

export interface DocumentConfig {
  readme?: string;
  changelog?: string;
  changelogRequired?: boolean;
}

export interface ArtifactConfig {
  file: string;
  versionPattern?: string;
  internalVersionSources?: VersionSourceConfig[];
  forbiddenEntries?: string[];
  maxEntryBytes?: number;
}

export interface ShipcheckConfig {
  versionSources: VersionSourceConfig[];
  documents: DocumentConfig;
  artifacts: ArtifactConfig[];
  requiredFiles: string[];
  forbiddenFiles: string[];
  warningsAsErrors: boolean;
}

export interface ShipcheckReport {
  version: string;
  projectRoot: string;
  primaryVersion?: string;
  passed: boolean;
  summary: { errors: number; warnings: number; info: number };
  results: CheckResult[];
}

export interface RunOptions {
  configPath?: string;
  warningsAsErrors?: boolean;
}

export interface ZipEntryInfo {
  fileName: string;
  compressedSize: number;
  uncompressedSize: number;
  compressionMethod: number;
  localHeaderOffset: number;
  crc32: number;
  isDirectory: boolean;
  isSymlink: boolean;
}
