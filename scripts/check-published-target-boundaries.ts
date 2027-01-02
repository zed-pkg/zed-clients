#!/usr/bin/env node
/** Refuses published Rust targets with a path dependency outside their own directory: nobody who installs them has that path. */

import { existsSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

import { isFile, isTable, isText, must, readToml, ROOT, runCheck, show, type Table, table } from "./lib/check.ts";

const DEPENDENCY_TABLES = ["dependencies", "dev-dependencies", "build-dependencies"];

/** Every table of dependencies with its name, also those for one platform or of a workspace. */
function dependencyTables(value: Table, prefix = ""): [string, Table][] {
  return Object.entries(value).flatMap(([key, child]): [string, Table][] => {
    if (!isTable(child)) return [];
    const path = prefix ? `${prefix}.${key}` : key;
    return [...(DEPENDENCY_TABLES.includes(key) ? ([[path, child]] satisfies [string, Table][]) : []), ...dependencyTables(child, path)];
  });
}

/** The path with links followed, as far as it exists. */
const real = (path: string): string => (existsSync(path) || dirname(path) === path ? realpathSync(path) : join(real(dirname(path)), relative(dirname(path), path)));

function isInside(path: string, directory: string): boolean {
  const way = relative(directory, path);
  return way !== ".." && !way.startsWith(`..${sep}`) && !isAbsolute(way);
}

export function checkCargoTarget(root: string, target: string, directory: string): void {
  const targetRoot = real(resolve(root, directory));
  const cargo = join(targetRoot, "Cargo.toml");
  must(isFile(cargo), `${target}: missing ${directory}/Cargo.toml`);
  for (const [name, dependencies] of dependencyTables(readToml(cargo))) {
    for (const [dependency, declaration] of Object.entries(dependencies)) {
      if (!isTable(declaration) || !("path" in declaration)) continue;
      const { path } = declaration;
      must(isText(path), `${target}: ${name}.${dependency} has invalid path dependency`);
      must(
        isInside(real(resolve(targetRoot, path)), targetRoot),
        `${target}: ${name}.${dependency} path ${show(path)} escapes staged target artifact ${show(directory)}`,
      );
    }
  }
}

runCheck(import.meta.filename, "published target boundary check failed", () => {
  const { targets } = readToml(join(ROOT, ".zpkg.toml"));
  must(isTable(targets), ".zpkg.toml must define targets");
  const names = ["rust", "rust-wasm"];
  for (const name of names) {
    const { dir } = table(targets[name]);
    must(isText(dir), `.zpkg.toml has no target ${show(name)} with a dir`);
    checkCargoTarget(ROOT, name, dir);
  }
  return `published Rust target boundaries OK: ${names.length} Cargo targets are self-contained`;
});
