/** What the checks share: files of the repository, and how a check ends. */

import { readFileSync, realpathSync, statSync } from "node:fs";
import { join } from "node:path";

import { parse } from "smol-toml";

export type Table = Record<string, unknown>;
export const ROOT = join(import.meta.dirname, "..", "..");

/** The repository is not as it should be. */
export class CheckError extends Error {}

export function must(condition: unknown, message: string): asserts condition {
  if (!condition) throw new CheckError(message);
}

export const isTable = (value: unknown): value is Table => typeof value === "object" && value !== null && !Array.isArray(value);
/** The value, or an empty table when it is not one. */
export const table = (value: unknown): Table => (isTable(value) ? value : {});
export const isText = (value: unknown): value is string => typeof value === "string" && value !== "";
export const show = (value: unknown): string => JSON.stringify(value) ?? "nothing";

/** What is in `names` but not in `others`, sorted. */
export const without = (names: Iterable<string>, others: Iterable<string>): string[] => {
  const taken = new Set(others);
  return [...names].filter((name) => !taken.has(name)).sort();
};

export const isFile = (path: string): boolean => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;
export const read = (path: string): string => readFileSync(path, "utf8");
export const readToml = (path: string): Table => parse(read(path));
export function readJson(path: string): Table {
  const value: unknown = JSON.parse(read(path));
  must(isTable(value), `${path} must contain an object`);
  return value;
}

/**
 * Runs the check if Node was started with this file, and prints its result or
 * what is wrong. `import.meta.main` would be undefined before Node 24.2.
 */
export function runCheck(file: string, name: string, check: () => string): void {
  if (process.argv[1] === undefined || realpathSync(process.argv[1]) !== file) return;
  try {
    console.log(check());
  } catch (reason) {
    console.error(`${name}: ${reason instanceof Error ? reason.message : String(reason)}`);
    process.exitCode = 1;
  }
}
