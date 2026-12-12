import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const project = fileURLToPath(new URL("../", import.meta.url));
const app = mkdtempSync(join(tmpdir(), "interview-juggle-eval-"));

try {
  for (const name of ["agent", "core", "package.json", "tsconfig.json"]) {
    cpSync(join(project, name), join(app, name), { recursive: true });
  }
  mkdirSync(join(app, "evals", "fixtures"), { recursive: true });
  for (const name of ["evals.config.ts", "rohit.eval.ts"]) {
    cpSync(join(project, "evals", name), join(app, "evals", name));
  }
  const fixtures = join(project, "evals", "fixtures");
  cpSync(join(fixtures, "model.ts"), join(app, "agent", "lib", "model.ts"));
  cpSync(join(fixtures, "approval.fixture.ts"), join(app, "evals", "fixtures", "approval.eval.ts"));
  symlinkSync(join(project, "node_modules"), join(app, "node_modules"), process.platform === "win32" ? "junction" : "dir");
  const result = spawnSync(process.execPath, [join(project, "node_modules", "eve", "bin", "eve.js"), "eval", "--timeout", "120000"], {
    cwd: app,
    stdio: "inherit",
    env: { ...process.env, RECRUITER_DB: join(app, "test.sqlite"), EVE_TELEMETRY_DISABLED: "1" },
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  rmSync(app, { recursive: true, force: true, maxRetries: 3 });
}
