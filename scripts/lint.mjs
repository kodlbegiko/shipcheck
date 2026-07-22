import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

const roots = ["src", "scripts", "tests"];
const files = [];
async function walk(path) {
  for (const entry of await readdir(path, { withFileTypes: true })) {
    const full = join(path, entry.name);
    if (entry.isDirectory()) await walk(full);
    else if (/\.(?:ts|mjs)$/.test(entry.name)) files.push(full);
  }
}
for (const root of roots) await walk(root);
const errors = [];
for (const file of files) {
  const text = await readFile(file, "utf8");
  if (!text.endsWith("\n")) errors.push(`${file}: missing final newline`);
  for (const [index, line] of text.split("\n").entries()) {
    if (/[ \t]+$/.test(line)) errors.push(`${file}:${index + 1}: trailing whitespace`);
    if (line.includes("\t")) errors.push(`${file}:${index + 1}: tab character`);
    if (/\bTODO\b|\bFIXME\b/.test(line)) errors.push(`${file}:${index + 1}: unresolved marker`);
    if (/\bany\b/.test(line) && file.startsWith("src/")) errors.push(`${file}:${index + 1}: explicit any is not allowed`);
  }
}
if (errors.length) { process.stderr.write(`${errors.join("\n")}\n`); process.exitCode = 1; }
else process.stdout.write(`Linted ${files.length} source and test files.\n`);
