import { readFile, writeFile } from "node:fs/promises";

function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function u16(value) { const data = new Uint8Array(2); new DataView(data.buffer).setUint16(0, value, true); return data; }
function u32(value) { const data = new Uint8Array(4); new DataView(data.buffer).setUint32(0, value >>> 0, true); return data; }
function concat(parts) { const length = parts.reduce((sum, part) => sum + part.length, 0); const output = new Uint8Array(length); let offset = 0; for (const part of parts) { output.set(part, offset); offset += part.length; } return output; }

export async function writeZip(path, entries) {
  const locals = []; const centrals = []; let offset = 0;
  for (const entry of entries) {
    const name = new TextEncoder().encode(entry.name.replaceAll("\\", "/"));
    const data = typeof entry.data === "string" ? new TextEncoder().encode(entry.data) : entry.data;
    const crc = crc32(data);
    const local = concat([u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), name, data]);
    const external = entry.symlink ? (0xa1ff << 16) >>> 0 : 0;
    const central = concat([u32(0x02014b50), u16(0x031e), u16(20), u16(0x0800), u16(0), u16(0), u16(0), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(external), u32(offset), name]);
    locals.push(local); centrals.push(central); offset += local.length;
  }
  const centralData = concat(centrals);
  const end = concat([u32(0x06054b50), u16(0), u16(0), u16(entries.length), u16(entries.length), u32(centralData.length), u32(offset), u16(0)]);
  await writeFile(path, concat([...locals, centralData, end]));
}

export async function fileEntry(name, path) { return { name, data: await readFile(path) }; }
