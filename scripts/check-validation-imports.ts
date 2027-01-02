#!/usr/bin/env node
/** The consumers in `validation-consumer` may use only the public validation packages of zed-lib-core. */

import { readdirSync } from "node:fs";
import { join } from "node:path";

import { isFile, must, read, ROOT, runCheck } from "./lib/check.ts";

const REQUIRED = ["@zed-pkg/zed-validation", "zed-validation", "github.com/zed-pkg/zed-lib-core/validation/golang", "zed_validation"];
const FORBIDDEN = ["zed-validation-server", "golang-server", "zed_validation_server"];

runCheck(import.meta.filename, "validation imports", () => {
  const directory = join(ROOT, "validation-consumer");
  const text = readdirSync(directory, { recursive: true, encoding: "utf8" })
    .map((name) => join(directory, name))
    .filter(isFile)
    .map(read)
    .join("\n");
  for (const name of REQUIRED) must(text.includes(name), `missing public lib-core import: ${name}`);
  for (const name of FORBIDDEN) must(!text.includes(name), `client imported server-only package: ${name}`);
  return "all four clients import only public lib-core validation packages";
});
