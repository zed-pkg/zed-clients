import assert from "node:assert/strict";
import { test } from "node:test";

import { checkArtifact, checkSlice } from "../check-zed-artifacts.ts";

const FILES = ["pkg", "pkg/.zpkg.toml", "pkg/go.mod"];
const MANIFEST = { package: { name: "zed-clients-golang", language: "go" } };
const check = (change: object, target = "golang"): void => checkArtifact(target, "zed-clients-golang", { files: FILES, manifest: MANIFEST, ...change });

test("an artifact stays inside pkg/ and says what it is", () => {
  check({});
  check({ manifest: { package: { name: "zed-clients-golang" } } }, "repository");
  const wrong: [object, RegExp][] = [
    [{ files: [] }, /outside pkg/],
    [{ files: [...FILES, "etc/passwd"] }, /outside pkg/],
    [{ files: [...FILES, "pkg/../x"] }, /path with \.\./],
    [{ manifest: { package: { name: "other", language: "go" } } }, /is named "other"/],
    [{ manifest: { ...MANIFEST, targets: { rust: {} } } }, /still polyglot/],
    [{ manifest: { package: { name: "zed-clients-golang" } } }, /must name its language/],
    [{ manifest: { package: { name: "zed-clients-golang", language: "universal" } } }, /must name its language/],
  ];
  for (const [change, expected] of wrong) assert.throws(() => check(change), expected);
});

test("a language artifact has its files at the root, and the repository has them in the directory", () => {
  const repository = ["pkg/clients/go/go.mod"];
  checkSlice("golang", FILES, repository);
  assert.throws(() => checkSlice("golang", ["pkg/client.go"], repository), /omitted its native manifest go.mod/);
  assert.throws(() => checkSlice("golang", FILES, ["pkg/README.md"]), /does not contain golang/);
  assert.throws(() => checkSlice("golang", [...FILES, ...repository], repository), /not re-rooted/);
});
