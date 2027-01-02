#!/usr/bin/env node
/**
 * Checks what `zed pack` wrote: one archive for the whole repository, and one
 * for each language that stands on its own.
 *
 *     node scripts/check-zed-artifacts.ts DIR
 */

import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";

import { parse } from "smol-toml";

import { isTable, isText, must, readToml, ROOT, runCheck, show, type Table, table, without } from "./lib/check.ts";
import { TARGETS } from "./validate-client-matrix.ts";

/** The files in an archive, and the manifest that zed wrote for it. */
export type Artifact = Readonly<{ files: readonly string[]; manifest: Table }>;

const tar = (...args: string[]): string => execFileSync("tar", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
const readArtifact = (path: string): Artifact => ({
  files: tar("-tzf", path).split("\n").filter(Boolean).map((name) => name.replace(/\/$/, "")),
  manifest: parse(tar("-xzOf", path, "pkg/.zpkg.toml")),
});

export function checkArtifact(target: string, name: string, { files, manifest }: Artifact): void {
  must(files.length > 0 && files.every((file) => file === "pkg" || file.startsWith("pkg/")), `${target} artifact has files outside pkg/`);
  must(!files.some((file) => file.split("/").includes("..")), `${target} artifact has a path with ..`);
  const { name: packed, language } = table(manifest.package);
  must(packed === name, `${target} artifact is named ${show(packed)}, not ${show(name)}`);
  must(Object.keys(table(manifest.targets)).length === 0, `${target} artifact is still polyglot`);
  // Without a language, a project that takes only npm packages could not refuse a Java one.
  // The whole repository has none, because it has all of them.
  must(
    target === "repository" || (isText(language) && language !== "universal"),
    `${target} artifact must name its language, not ${show(language)}`,
  );
}

/** The repository has the files of the language in its directory, and the language has them at its root. */
export function checkSlice(target: string, slice: readonly string[], repository: readonly string[]): void {
  const [directory, nativeManifest] = TARGETS[target] ?? [];
  must(directory !== undefined, `unknown target ${show(target)}`);
  must(slice.includes(`pkg/${nativeManifest}`), `${target} artifact omitted its native manifest ${nativeManifest}`);
  must(repository.some((file) => file.startsWith(`pkg/${directory}/`)), `repository artifact does not contain ${target} at ${directory}`);
  must(!slice.some((file) => file.startsWith(`pkg/${directory}/`)), `${target} artifact was not re-rooted`);
}

runCheck(import.meta.filename, "zed artifacts", () => {
  const out = process.argv[2];
  must(out, "usage: check-zed-artifacts.ts DIR");
  const manifest = readToml(join(ROOT, ".zpkg.toml"));
  const { org, name, version } = table(manifest.package);
  const targets = Object.entries(table(manifest.targets)).map(([target, section]) => {
    must(isTable(section), `target ${show(target)} must be a table`);
    const packed = isText(section.name) ? section.name : `${String(name)}-${target}`;
    return { target, packed, archive: `${String(org)}-${packed}-${String(version)}.tar.gz` };
  });
  const expected = targets.map(({ archive }) => archive);
  const found = readdirSync(out).filter((file) => file.endsWith(".tar.gz"));
  const [missing, extra] = [without(expected, found), without(found, expected)];
  must(missing.length + extra.length === 0, `unexpected artifact set; missing=${show(missing)}, extra=${show(extra)}`);

  const artifacts = targets.map(({ target, packed, archive }) => ({ target, packed, artifact: readArtifact(join(out, archive)) }));
  for (const { target, packed, artifact } of artifacts) checkArtifact(target, packed, artifact);
  const repository = artifacts.find(({ target }) => target === "repository");
  must(repository, "whole-repository target is required");
  const slices = artifacts.filter((one) => one !== repository);
  for (const { target, artifact } of slices) checkSlice(target, artifact.files, repository.artifact.files);
  return `verified ${artifacts.length} zed artifacts: repository + ${slices.length} language targets`;
});
