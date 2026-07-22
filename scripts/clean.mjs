import { rm } from "node:fs/promises";
await rm("dist", { recursive: true, force: true });
await rm("artifacts", { recursive: true, force: true });
await rm("shipcheck-0.1.0.tgz", { force: true });
