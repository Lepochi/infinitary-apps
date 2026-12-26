import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "@playwright/test";

test("breaks", async () => {
  test.setTimeout(35 * 60_000);
  const root = process.cwd();
  const copy = mkdtempSync(join(tmpdir(), "breaks-"));
  execFileSync("bash", ["-c", `git archive HEAD . | tar -x -C "${copy}"`], { cwd: root });
  symlinkSync(join(root, "node_modules"), join(copy, "node_modules"));
  execFileSync("git", ["init", "-q", "."], { cwd: copy });
  execFileSync("node", ["scripts/generate-messages.ts"], { cwd: copy });
  const out = spawnSync("node", ["tests/e2e/zz-breaks.mjs"], { cwd: copy, encoding: "utf8", maxBuffer: 1 << 28 });
  console.log(`BREAKS BEGIN\n${out.stdout}\n${out.stderr}\nBREAKS END ${out.status}`);
  rmSync(copy, { recursive: true, force: true });
  if (out.status !== 0) throw new Error("The breaks did not run.");
});
