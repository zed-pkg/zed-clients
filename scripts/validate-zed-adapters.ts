#!/usr/bin/env node
/** Every language target in `.zpkg.toml` has the adapter that it needs, and no other targets are there. */

import { join } from "node:path";

import { must, readToml, ROOT, runCheck, show, table, without } from "./lib/check.ts";

const ALLOWED: readonly unknown[] = ["node", "java", "none"];
const EXPECTED: Record<string, string> = {
  c: "none",
  cpp: "none",
  zig: "none",
  nodejs: "node",
  python: "none",
  golang: "none",
  rust: "none",
  "rust-wasm": "node",
  dart: "none",
  gleam: "none",
  erlang: "none",
  elixir: "none",
  java: "java",
  kotlin: "java",
  ruby: "none",
  php: "none",
  swift: "none",
};

runCheck(import.meta.filename, "zed-adapters", () => {
  const manifest = readToml(join(ROOT, ".zpkg.toml"));
  const targets = table(manifest.targets);
  const found = without(Object.keys(targets), ["repository"]);
  const expected = Object.keys(EXPECTED).sort();
  must(show(found) === show(expected), `language target drift: expected ${show(expected)}, got ${show(found)}`);
  for (const [target, adapter] of Object.entries(EXPECTED)) {
    const actual = table(targets[target]).adapter;
    must(ALLOWED.includes(actual), `target ${show(target)} uses unsupported adapter ${show(actual)}; expected node, java, or none`);
    must(actual === adapter, `target ${show(target)} must use adapter ${show(adapter)}, got ${show(actual)}`);
  }
  const { adapter } = table(manifest.install);
  must(adapter === undefined || ALLOWED.includes(adapter), `install.adapter is unsupported: ${show(adapter)}`);
  return "zed-adapters: ok";
});
