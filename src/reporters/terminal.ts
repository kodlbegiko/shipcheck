import type { CheckResult, ShipcheckReport } from "../types.js";

function location(result: CheckResult): string {
  if (!result.file) return "";
  return `${result.file}${result.line ? `:${result.line}` : ""}: `;
}
export function renderTerminal(report: ShipcheckReport, color = false): string {
  const mark = report.passed ? "PASS" : "FAIL";
  const lines = [`Shipcheck ${report.version} — ${mark}`, `Project: ${report.projectRoot}`, `Version: ${report.primaryVersion ?? "unavailable"}`, ""];
  for (const result of report.results) {
    lines.push(`${result.severity.toUpperCase().padEnd(7)} ${result.ruleId} ${location(result)}${result.message}`);
    if (result.expected !== undefined || result.actual !== undefined) lines.push(`         expected=${result.expected ?? "-"} actual=${result.actual ?? "-"}`);
    if (result.suggestion) lines.push(`         fix: ${result.suggestion}`);
  }
  if (report.results.length === 0) lines.push("No release consistency issues found.");
  lines.push("", `Summary: ${report.summary.errors} error(s), ${report.summary.warnings} warning(s), ${report.summary.info} info`);
  const output = `${lines.join("\n")}\n`;
  if (!color) return output;
  return report.passed ? `\u001b[32m${output}\u001b[0m` : `\u001b[31m${output}\u001b[0m`;
}
