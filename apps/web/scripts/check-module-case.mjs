/**
 * Fails when two modules under `src/` differ only in letter case once the
 * extension is dropped (e.g. `ClientForm.tsx` and `clientForm.ts`).
 *
 * Imports leave the extension out, and macOS disks ignore case by default:
 * there `import ClientForm from "./ClientForm"` can load `clientForm.ts`
 * instead of the component, which breaks `tsc -b` ("has no default export")
 * and the app in local dev — while Linux (CI, Vercel) builds fine. Run as
 * part of `pnpm lint`.
 */
import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), "../src");
const MODULE_EXTENSION = /\.(d\.ts|tsx?|jsx?|mjs|cjs)$/;

const modules = new Map();
const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (MODULE_EXTENSION.test(entry.name)) {
      const key = full.replace(MODULE_EXTENSION, "").toLowerCase();
      modules.set(key, [...(modules.get(key) ?? []), full]);
    }
  }
};
walk(SRC);

const clashes = [...modules.values()].filter((files) => files.length > 1);
if (clashes.length > 0) {
  console.error(
    "Module names that differ only in letter case (they collide on macOS):",
  );
  for (const files of clashes) {
    console.error(
      `  ${files.map((file) => path.relative(process.cwd(), file)).join("  <->  ")}`,
    );
  }
  console.error("Rename one of each pair.");
  process.exit(1);
}
console.log("Module names: no case collisions.");
