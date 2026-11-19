import { mkdtemp, cp, readFile, writeFile, rm, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const temp = await mkdtemp(join(tmpdir(), "pomyo-timer-"));
try {
  const source = fileURLToPath(new URL("../", import.meta.url));
  await cp(source, temp, { recursive: true });
  for (const file of await readdir(join(temp, "engine"))) {
    if (!file.endsWith(".ts")) continue;
    const filePath = join(temp, "engine", file);
    const text = await readFile(filePath, "utf8");
    await writeFile(filePath, text.replace(/from "(\.\/[^".]+)"/g, 'from "$1.ts"'));
  }
  const result = spawnSync(process.execPath, [
    "--experimental-transform-types", "--test", join(temp, "tests/pomodoro.test.mjs"), join(temp, "tests/core.test.mjs"), join(temp, "tests/clock.test.mjs"), join(temp, "tests/client.test.mjs"),
  ], { stdio: "inherit" });
  process.exitCode = result.status ?? 1;
} finally {
  await rm(temp, { recursive: true, force: true });
}
