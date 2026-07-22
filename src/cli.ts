#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { initConfig } from "./config.js";
import { runShipcheck, SHIPCHECK_VERSION } from "./engine.js";
import { renderJson } from "./reporters/json.js";
import { renderMarkdown } from "./reporters/markdown.js";
import { renderTerminal } from "./reporters/terminal.js";
import { errorMessage } from "./utils.js";

interface ParsedArgs { command: "check" | "init"; root: string; config?: string; format: "terminal" | "json" | "markdown"; output?: string; ci: boolean; force: boolean; warningsAsErrors?: boolean }

function help(): string {
  return `Shipcheck ${SHIPCHECK_VERSION}\n\nUsage:\n  shipcheck [project] [options]\n  shipcheck init [project] [--force]\n\nOptions:\n  --config <file>          Use a specific JSON configuration\n  --format <format>        terminal, json, or markdown\n  --output <file>          Write output to a file\n  --ci                     Disable color and use CI-safe output\n  --warnings-as-errors     Make warnings blocking\n  --no-warnings-as-errors  Keep warnings non-blocking\n  --force                  Replace an existing config during init\n  -h, --help               Show help\n  -v, --version            Show version\n`;
}

export function parseArgs(argv: string[]): ParsedArgs | { early: string } {
  if (argv.includes("--help") || argv.includes("-h")) return { early: help() };
  if (argv.includes("--version") || argv.includes("-v")) return { early: `${SHIPCHECK_VERSION}\n` };
  const args = [...argv];
  const command = args[0] === "init" ? (args.shift(), "init" as const) : "check" as const;
  let root = "."; let config: string | undefined; let format: ParsedArgs["format"] = "terminal"; let output: string | undefined; let ci = false; let force = false; let warningsAsErrors: boolean | undefined;
  while (args.length > 0) {
    const arg = args.shift();
    if (arg === undefined) break;
    if (arg === "--config") { config = args.shift(); if (!config) throw new Error("--config requires a file"); }
    else if (arg === "--format") { const value = args.shift(); if (!value || !["terminal", "json", "markdown"].includes(value)) throw new Error("--format must be terminal, json, or markdown"); format = value as ParsedArgs["format"]; }
    else if (arg === "--output") { output = args.shift(); if (!output) throw new Error("--output requires a file"); }
    else if (arg === "--ci") ci = true;
    else if (arg === "--force") force = true;
    else if (arg === "--warnings-as-errors") warningsAsErrors = true;
    else if (arg === "--no-warnings-as-errors") warningsAsErrors = false;
    else if (arg.startsWith("-")) throw new Error(`unknown option: ${arg}`);
    else if (root === ".") root = arg;
    else throw new Error(`unexpected argument: ${arg}`);
  }
  const parsed: ParsedArgs = { command, root, format, ci, force };
  if (config) parsed.config = config;
  if (output) parsed.output = output;
  if (warningsAsErrors !== undefined) parsed.warningsAsErrors = warningsAsErrors;
  return parsed;
}

export async function main(argv = process.argv.slice(2)): Promise<number> {
  try {
    const parsed = parseArgs(argv);
    if ("early" in parsed) { process.stdout.write(parsed.early); return 0; }
    const root = resolve(parsed.root);
    if (parsed.command === "init") {
      const path = await initConfig(root, parsed.force);
      process.stdout.write(`Created ${path}\n`);
      return 0;
    }
    const report = await runShipcheck(root, { ...(parsed.config ? { configPath: parsed.config } : {}), ...(parsed.warningsAsErrors !== undefined ? { warningsAsErrors: parsed.warningsAsErrors } : {}) });
    const output = parsed.format === "json" ? renderJson(report) : parsed.format === "markdown" ? renderMarkdown(report) : renderTerminal(report, !parsed.ci && Boolean(process.stdout.isTTY));
    if (parsed.output) await writeFile(resolve(parsed.output), output);
    else process.stdout.write(output);
    return report.passed ? 0 : 1;
  } catch (error) {
    process.stderr.write(`Shipcheck could not run: ${errorMessage(error)}\n`);
    return 2;
  }
}

const executable = process.argv[1] ? basename(process.argv[1]).toLowerCase() : "";
if (executable === "cli.js" || executable === "shipcheck" || executable === "shipcheck.cmd") {
  main().then((code) => { process.exitCode = code; });
}
