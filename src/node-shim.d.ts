declare module "node:fs/promises" {
  export interface Stats { size: number; isFile(): boolean; isDirectory(): boolean }
  export interface Dirent { name: string; isFile(): boolean; isDirectory(): boolean; isSymbolicLink(): boolean }
  export interface FileHandle {
    read(buffer: Uint8Array, offset: number, length: number, position: number): Promise<{ bytesRead: number; buffer: Uint8Array }>;
    stat(): Promise<Stats>;
    close(): Promise<void>;
  }
  export function access(path: string): Promise<void>;
  export function chmod(path: string, mode: number): Promise<void>;
  export function copyFile(source: string, destination: string): Promise<void>;
  export function mkdir(path: string, options?: { recursive?: boolean }): Promise<string | undefined>;
  export function mkdtemp(prefix: string): Promise<string>;
  export function open(path: string, flags: string): Promise<FileHandle>;
  export function readFile(path: string, encoding: "utf8"): Promise<string>;
  export function readFile(path: string): Promise<Uint8Array>;
  export function readdir(path: string, options?: { withFileTypes?: false }): Promise<string[]>;
  export function readdir(path: string, options: { withFileTypes: true }): Promise<Dirent[]>;
  export function rm(path: string, options?: { recursive?: boolean; force?: boolean }): Promise<void>;
  export function stat(path: string): Promise<Stats>;
  export function writeFile(path: string, data: string | Uint8Array, options?: { flag?: string; mode?: number }): Promise<void>;
}
declare module "node:path" {
  export function basename(path: string): string;
  export function dirname(path: string): string;
  export function extname(path: string): string;
  export function isAbsolute(path: string): boolean;
  export function join(...paths: string[]): string;
  export function relative(from: string, to: string): string;
  export function resolve(...paths: string[]): string;
  export const sep: string;
}
declare module "node:zlib" { export function inflateRawSync(data: Uint8Array, options?: { maxOutputLength?: number }): Uint8Array }
declare module "node:child_process" {
  export interface SpawnSyncReturns<T> { status: number | null; stdout: T; stderr: T; error?: Error }
  export function spawnSync(command: string, args?: string[], options?: { cwd?: string; encoding?: "utf8"; env?: Record<string, string | undefined> }): SpawnSyncReturns<string>;
}
declare module "node:os" { export function tmpdir(): string }
declare module "node:url" { export function fileURLToPath(url: string | URL): string }
declare const process: {
  argv: string[];
  cwd(): string;
  chdir(path: string): void;
  exitCode?: number;
  platform: string;
  env: Record<string, string | undefined>;
  stdout: { write(value: string): void; isTTY?: boolean };
  stderr: { write(value: string): void; isTTY?: boolean };
};
