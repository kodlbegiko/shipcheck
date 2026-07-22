import type { ShipcheckReport } from "../types.js";
export function renderJson(report: ShipcheckReport): string { return `${JSON.stringify(report, null, 2)}\n`; }
