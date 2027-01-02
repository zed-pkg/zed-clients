import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";

import { checkCargoTarget } from "../check-published-target-boundaries.ts";

/** Checks a Rust target with these dependencies. */
function check(t: TestContext, dependencies: string): void {
  const root = mkdtempSync(join(tmpdir(), "target-boundaries-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const target = join(root, "clients/rust");
  mkdirSync(target, { recursive: true });
  writeFileSync(join(target, "Cargo.toml"), `[package]\nname = "client"\nversion = "0.1.0"\n\n${dependencies}\n`);
  checkCargoTarget(root, "rust", "clients/rust");
}

test("git dependencies and paths inside the target are fine", (t) => {
  check(t, '[dependencies]\nzed-interfaces = { git = "https://github.com/zed-pkg/zed-interfaces.git" }\nserde = "1"');
  check(t, '[dependencies]\nhelper = { path = "helper" }\ndotted = { path = "..helper" }');
});

test("a path that leaves the target is refused, in every table of dependencies", (t) => {
  for (const name of ["dependencies", "dev-dependencies", "target.'cfg(unix)'.dependencies"]) {
    assert.throws(() => check(t, `[${name}]\nhelper = { path = "../../outside" }`), /escapes staged target artifact/, name);
  }
  assert.throws(() => check(t, '[dependencies]\nhelper = { path = "/outside" }'), /escapes staged target artifact/);
  assert.throws(() => check(t, '[dependencies]\nhelper = { path = "" }'), /invalid path dependency/);
});
