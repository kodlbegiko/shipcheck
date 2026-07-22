import { open } from "node:fs/promises";
import { inflateRawSync } from "node:zlib";
import type { ZipEntryInfo } from "./types.js";

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;
const MAX_EOCD_SEARCH = 65_557;
const MAX_CENTRAL_DIRECTORY = 16 * 1024 * 1024;
const MAX_ENTRIES = 10_000;

function u16(view: DataView, offset: number): number { return view.getUint16(offset, true); }
function u32(view: DataView, offset: number): number { return view.getUint32(offset, true); }
function decode(bytes: Uint8Array): string { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); }

function safeEntryName(name: string): string {
  if (name.length === 0 || name.length > 1024 || name.includes("\0")) throw new Error("unsafe ZIP entry name");
  const normalized = name.replaceAll("\\", "/");
  if (normalized.startsWith("/") || /^[A-Za-z]:\//.test(normalized)) throw new Error(`unsafe ZIP entry path: ${name}`);
  const parts = normalized.split("/");
  if (parts.some((part) => part === "..")) throw new Error(`unsafe ZIP entry path: ${name}`);
  return normalized.replace(/^\.\//, "");
}

async function readExactly(handle: Awaited<ReturnType<typeof open>>, position: number, length: number): Promise<Uint8Array> {
  const data = new Uint8Array(length);
  let offset = 0;
  while (offset < length) {
    const result = await handle.read(data, offset, length - offset, position + offset);
    if (result.bytesRead === 0) throw new Error("unexpected end of ZIP file");
    offset += result.bytesRead;
  }
  return data;
}

export class ZipArchive {
  readonly path: string;
  readonly entries: ZipEntryInfo[];
  private constructor(path: string, entries: ZipEntryInfo[]) { this.path = path; this.entries = entries; }

  static async open(path: string): Promise<ZipArchive> {
    const handle = await open(path, "r");
    try {
      const fileStat = await handle.stat();
      if (fileStat.size < 22) throw new Error("ZIP is too small");
      const tailLength = Math.min(fileStat.size, MAX_EOCD_SEARCH);
      const tail = await readExactly(handle, fileStat.size - tailLength, tailLength);
      const tailView = new DataView(tail.buffer, tail.byteOffset, tail.byteLength);
      let eocdOffset = -1;
      for (let offset = tailLength - 22; offset >= 0; offset -= 1) {
        if (u32(tailView, offset) === EOCD_SIGNATURE) { eocdOffset = offset; break; }
      }
      if (eocdOffset < 0) throw new Error("end-of-central-directory record not found");
      const disk = u16(tailView, eocdOffset + 4);
      const centralDisk = u16(tailView, eocdOffset + 6);
      const entriesOnDisk = u16(tailView, eocdOffset + 8);
      const entryCount = u16(tailView, eocdOffset + 10);
      const centralSize = u32(tailView, eocdOffset + 12);
      const centralOffset = u32(tailView, eocdOffset + 16);
      if (disk !== 0 || centralDisk !== 0 || entriesOnDisk !== entryCount) throw new Error("multi-disk ZIP archives are not supported");
      if (entryCount > MAX_ENTRIES) throw new Error(`ZIP has more than ${MAX_ENTRIES} entries`);
      if (centralSize > MAX_CENTRAL_DIRECTORY) throw new Error("ZIP central directory is too large");
      if (centralOffset + centralSize > fileStat.size) throw new Error("ZIP central directory is outside the file");
      const central = await readExactly(handle, centralOffset, centralSize);
      const view = new DataView(central.buffer, central.byteOffset, central.byteLength);
      const entries: ZipEntryInfo[] = [];
      let cursor = 0;
      for (let index = 0; index < entryCount; index += 1) {
        if (cursor + 46 > central.length || u32(view, cursor) !== CENTRAL_SIGNATURE) throw new Error("invalid ZIP central directory entry");
        const flags = u16(view, cursor + 8);
        const compressionMethod = u16(view, cursor + 10);
        const crc32 = u32(view, cursor + 16);
        const compressedSize = u32(view, cursor + 20);
        const uncompressedSize = u32(view, cursor + 24);
        const nameLength = u16(view, cursor + 28);
        const extraLength = u16(view, cursor + 30);
        const commentLength = u16(view, cursor + 32);
        const externalAttributes = u32(view, cursor + 38);
        const localHeaderOffset = u32(view, cursor + 42);
        const end = cursor + 46 + nameLength + extraLength + commentLength;
        if (end > central.length) throw new Error("truncated ZIP central directory entry");
        if ((flags & 0x1) !== 0) throw new Error("encrypted ZIP entries are not supported");
        const fileName = safeEntryName(decode(central.subarray(cursor + 46, cursor + 46 + nameLength)));
        const unixMode = externalAttributes >>> 16;
        entries.push({
          fileName,
          compressedSize,
          uncompressedSize,
          compressionMethod,
          localHeaderOffset,
          crc32,
          isDirectory: fileName.endsWith("/"),
          isSymlink: (unixMode & 0xf000) === 0xa000,
        });
        cursor = end;
      }
      return new ZipArchive(path, entries);
    } finally { await handle.close(); }
  }

  find(requested: string): ZipEntryInfo | undefined {
    const normalized = safeEntryName(requested);
    const exact = this.entries.find((entry) => entry.fileName === normalized);
    if (exact) return exact;
    const suffix = `/${normalized}`;
    const wrapped = this.entries.filter((entry) => entry.fileName.endsWith(suffix));
    return wrapped.length === 1 ? wrapped[0] : undefined;
  }

  async read(entry: ZipEntryInfo, maxBytes = 5_000_000): Promise<Uint8Array> {
    if (entry.isDirectory || entry.isSymlink) throw new Error(`ZIP entry is not a regular file: ${entry.fileName}`);
    if (entry.uncompressedSize > maxBytes) throw new Error(`ZIP entry exceeds ${maxBytes} bytes: ${entry.fileName}`);
    if (![0, 8].includes(entry.compressionMethod)) throw new Error(`unsupported ZIP compression method ${entry.compressionMethod}`);
    const handle = await open(this.path, "r");
    try {
      const header = await readExactly(handle, entry.localHeaderOffset, 30);
      const view = new DataView(header.buffer, header.byteOffset, header.byteLength);
      if (u32(view, 0) !== LOCAL_SIGNATURE) throw new Error("invalid ZIP local header");
      const nameLength = u16(view, 26);
      const extraLength = u16(view, 28);
      const dataOffset = entry.localHeaderOffset + 30 + nameLength + extraLength;
      const compressed = await readExactly(handle, dataOffset, entry.compressedSize);
      const output = entry.compressionMethod === 0 ? compressed : inflateRawSync(compressed, { maxOutputLength: maxBytes });
      if (output.length !== entry.uncompressedSize) throw new Error(`ZIP entry size mismatch: ${entry.fileName}`);
      if (crc32(output) !== entry.crc32) throw new Error(`ZIP entry CRC mismatch: ${entry.fileName}`);
      return output;
    } finally { await handle.close(); }
  }
}

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}
