import assert from "node:assert/strict";
import { test } from "node:test";

import { checkLock } from "../validate-client-matrix.ts";

const MANIFEST = { dependencies: { "zed-pkg/zed-interfaces": "^0.1.0" } };
const LOCKED = {
  org: "zed-pkg",
  name: "zed-interfaces",
  version: "0.1.0",
  sha256: "a".repeat(64),
  size: 6031,
  format: "tar.gz",
  vcs_tag: "v0.1.0",
  vcs_commit: "0123456789abcdef0123456789abcdef01234567",
  source: "https://registry.zpkg.net",
};

test("a lock without packages is fine only without dependencies", () => {
  checkLock({}, { version: 1 });
  assert.throws(() => checkLock(MANIFEST, { version: 1 }), /missing canonical entries: zed-pkg\/zed-interfaces/);
});

test("a complete entry is accepted", () => checkLock(MANIFEST, { version: 1, package: [LOCKED] }));

test("an entry has to name the exact archive and commit", () => {
  const wrong: [string, unknown, RegExp][] = [
    ["org", "Zed", /org\/name slugs/],
    ["version", "", /pin a version/],
    ["sha256", "ABC", /lowercase SHA-256/],
    ["size", 0, /positive artifact size/],
    ["size", true, /positive artifact size/],
    ["format", "directory", /tar.gz or zip/],
    ["vcs_tag", undefined, /VCS tag/],
    ["vcs_commit", "main", /immutable VCS commit/],
    ["source", "", /resolver source/],
  ];
  for (const [field, value, expected] of wrong) {
    assert.throws(() => checkLock(MANIFEST, { version: 1, package: [{ ...LOCKED, [field]: value }] }), expected, field);
  }
});

test("a package cannot be locked twice", () => {
  assert.throws(() => checkLock(MANIFEST, { version: 1, package: [LOCKED, LOCKED] }), /duplicate locked package/);
});
