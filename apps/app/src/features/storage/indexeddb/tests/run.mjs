import { mkdtemp, cp, symlink, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const temp = await mkdtemp(join(tmpdir(), "pomyo-indexeddb-"));
try {
  const source = fileURLToPath(new URL("../", import.meta.url));
  await cp(source, temp, { recursive: true });
  const appNodeModules = fileURLToPath(new URL("../../../../../node_modules", import.meta.url));
  await symlink(appNodeModules, join(temp, "node_modules"), "dir");

  async function rewriteImports(directory) {
    const { readdir } = await import("node:fs/promises");
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) {
        await rewriteImports(path);
      } else if (entry.isFile() && entry.name.endsWith(".ts")) {
        const sourceText = await readFile(path, "utf8");
        const rewritten = sourceText.replace(
          /(from\s+["'])(\.{1,2}\/[^"']+)(["'])/g,
          (match, before, specifier, after) =>
            /\.(?:ts|tsx|js|jsx|mjs|json)$/.test(specifier)
              ? match
              : `${before}${specifier}.ts${after}`,
        );
        await writeFile(path, rewritten);
      }
    }
  }
  await rewriteImports(temp);

  const result = spawnSync(process.execPath, [
    "--experimental-transform-types",
    "--test",
    join(temp, "tests/repositories.test.mjs"),
  ], { stdio: "inherit" });
  process.exitCode = result.status ?? 1;
} finally {
  await rm(temp, { recursive: true, force: true });
}
