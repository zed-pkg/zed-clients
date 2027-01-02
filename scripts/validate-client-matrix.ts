#!/usr/bin/env node
/** Checks the Zed package of this repository, its lock, and that every native client is where the package says. */

import { readdirSync } from "node:fs";
import { basename, join } from "node:path";

import { isFile, isTable, isText, must, read, readJson, readToml, ROOT, runCheck, show, type Table, table, without } from "./lib/check.ts";

/** The directory and the native manifest of every language target. */
export const TARGETS: Record<string, [string, string]> = {
  c: ["clients/c", "CMakeLists.txt"],
  cpp: ["clients/cpp", "CMakeLists.txt"],
  zig: ["clients/zig", "build.zig"],
  nodejs: ["clients/typescript", "package.json"],
  python: ["clients/python", "pyproject.toml"],
  golang: ["clients/go", "go.mod"],
  rust: ["clients/rust", "Cargo.toml"],
  "rust-wasm": ["clients/wasm", "Cargo.toml"],
  dart: ["clients/dart", "pubspec.yaml"],
  gleam: ["clients/gleam", "gleam.toml"],
  erlang: ["clients/erlang", "rebar.config"],
  elixir: ["clients/elixir", "mix.exs"],
  java: ["clients/java", "pom.xml"],
  kotlin: ["clients/kotlin", "pom.xml"],
  ruby: ["clients/ruby", "zed_pkg_client.gemspec"],
  php: ["clients/php", "composer.json"],
  swift: ["clients/swift", "Package.swift"],
};
const SLUG = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const SHA256 = /^[0-9a-f]{64}$/;
const VCS_COMMIT = /^[A-Za-z0-9._+:/-]{7,128}$/;

const matches = (value: unknown, pattern: RegExp): value is string => typeof value === "string" && pattern.test(value);

function checkLockedPackage(entry: unknown, label: string): string {
  must(isTable(entry), `${label} must be a table`);
  const { org, name, size, format } = entry;
  must(matches(org, SLUG) && matches(name, SLUG), `${label} must contain canonical org/name slugs`);
  must(isText(entry.version), `${label} must pin a version`);
  must(matches(entry.sha256, SHA256), `${label} must pin a lowercase SHA-256`);
  must(typeof size === "number" && Number.isInteger(size) && size > 0, `${label} must pin a positive artifact size`);
  must(format === "tar.gz" || format === "zip", `${label} must pin tar.gz or zip format`);
  must(isText(entry.vcs_tag), `${label} must pin a VCS tag`);
  must(matches(entry.vcs_commit, VCS_COMMIT), `${label} must pin an immutable VCS commit`);
  must(isText(entry.source), `${label} must record its resolver source`);
  return `${org}/${name}`;
}

/**
 * Every locked package has to name the exact archive and source commit.
 *
 * Version 1 of the lock may have no packages at all, for a project without
 * dependencies. With dependencies that proves nothing, so each of them needs
 * its own entry.
 */
export function checkLock(manifest: Table, lock: Table): void {
  const dependencies = manifest.dependencies ?? {};
  must(isTable(dependencies), ".zpkg.toml dependencies must be a table");
  for (const name of Object.keys(dependencies)) {
    const parts = name.split("/");
    must(parts.length === 2 && parts.every((part) => SLUG.test(part)), `.zpkg.toml dependency coordinates must be org/name slugs: ${name}`);
  }
  const packages = lock.package ?? [];
  must(Array.isArray(packages), ".zpkg.lock package entries must be an array");
  const locked = packages.map((entry: unknown, index) => checkLockedPackage(entry, `.zpkg.lock package[${index}]`));
  const twice = locked.find((name, index) => locked.indexOf(name) !== index);
  must(twice === undefined, `duplicate locked package coordinate: ${twice}`);
  const missing = without(Object.keys(dependencies), locked);
  must(missing.length === 0, `dependency-bearing .zpkg.lock is incomplete; missing canonical entries: ${missing.join(", ")}`);
}

function checkTargets(targets: Table): void {
  const expected = ["repository", ...Object.keys(TARGETS)].sort();
  must(show(Object.keys(targets).sort()) === show(expected), "Zed publish targets must be the canonical language packages plus repository");
  for (const [target, [directory, manifest]] of Object.entries(TARGETS)) {
    must(table(targets[target]).dir === directory, `target ${show(target)} must point to ${show(directory)}`);
    must(isFile(join(ROOT, directory, manifest)), `target ${show(target)} is missing ${directory}/${manifest}`);
  }
  must(table(targets.repository).dir === ".", "repository target must package the repository root");
  const native = (target: string): Table => table(table(targets[target]).native);
  must(String(native("golang").package).endsWith("/clients/go"), "Go native package must use the clients/go module path");
  must(native("golang").tag_format === "clients/go/v{version}", "Go releases must use clients/go/v{version} tags");
  must(native("java").package === "tech.zpkg:zed-client", "Java coordinates must remain tech.zpkg:zed-client");
  must(native("kotlin").package === "tech.zpkg:zed-client-kotlin", "Kotlin coordinates must remain tech.zpkg:zed-client-kotlin");
}

function checkTypeScript(): void {
  const { exports } = readJson(join(ROOT, "clients/typescript/package.json"));
  must(isTable(exports), "TypeScript package must declare exports");
  for (const runtime of ["nodejs", "deno", "bun", "edge"]) {
    must(`./${runtime}` in exports, `missing TypeScript ${runtime} export`);
    must(isFile(join(ROOT, "clients/typescript/src/runtimes", runtime, "index.ts")), `missing TypeScript ${runtime} runtime entry point`);
  }
}

runCheck(import.meta.filename, "client matrix validation failed", () => {
  const manifest = readToml(join(ROOT, ".zpkg.toml"));
  const lock = readToml(join(ROOT, ".zpkg.lock"));
  must(lock.version === 1, ".zpkg.lock must use lock format version 1");
  checkLock(manifest, lock);
  must(show(manifest.dependencies) === show({ "zed-pkg/zed-interfaces": "^0.1.0" }), "zed-clients must depend only on zed-pkg/zed-interfaces");
  must(isTable(manifest.targets), ".zpkg.toml must contain a targets table");
  checkTargets(manifest.targets);

  const nested = readdirSync(join(ROOT, "clients"), { recursive: true, encoding: "utf8" }).filter((path) => basename(path) === ".zpkg.lock");
  must(nested.length === 0, `client packages must share the root lock; nested locks found: ${nested.sort().join(", ")}`);
  const readme = read(join(ROOT, "README.md"));
  for (const [directory] of Object.values(TARGETS)) must(readme.includes(`[${directory}/](${directory}/)`), `README matrix is missing ${directory}`);
  checkTypeScript();
  return `zed-clients release set is coherent: ${Object.keys(TARGETS).length} language SDK targets plus repository packaging`;
});
