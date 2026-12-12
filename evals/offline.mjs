import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const project = fileURLToPath(new URL("../", import.meta.url));
let app = mkdtempSync(join(tmpdir(), "interview-juggle-eval-"));

try {
  try {
    symlinkSync(join(project, "node_modules"), join(app, "node_modules"), process.platform === "win32" ? "junction" : "dir");
  } catch (error) {
    if (error.code !== "EPERM") throw error;
    // Where links are restricted, resolve dependencies from the parent project instead.
    rmSync(app, { recursive: true, force: true });
    mkdirSync(join(project, ".local"), { recursive: true });
    app = mkdtempSync(join(project, ".local", "eval-"));
  }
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
  const result = spawnSync(process.execPath, [join(project, "node_modules", "eve", "bin", "eve.js"), "eval", "--timeout", "120000"], {
    cwd: app,
    stdio: "inherit",
    env: { ...process.env, RECRUITER_MODE: "demo", RECRUITER_DB: join(app, "test.sqlite"), EVE_TELEMETRY_DISABLED: "1" },
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  rmSync(app, { recursive: true, force: true, maxRetries: 3 });
}
