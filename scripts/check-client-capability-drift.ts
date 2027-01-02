#!/usr/bin/env node
/** Fails when the README says something else about the SDKs than their code does. */

import { join } from "node:path";

import { isFile, must, read, readJson, ROOT, runCheck, show, table, without } from "./lib/check.ts";

const CLIENTS = [
  "c", "cpp", "rust", "wasm", "typescript", "python", "go", "dart", "gleam", "erlang", "elixir", "java", "kotlin", "ruby", "php", "swift", "zig",
];
const RUNTIMES = ["nodejs", "deno", "bun", "edge"];
/** Clients that were once without yank and restore, and what shows that they have it. */
const YANK: Record<string, [string, string]> = {
  typescript: ["clients/typescript/src/client.ts", "yank("],
  python: ["clients/python/zed_pkg_client/__init__.py", "def yank("],
  go: ["clients/go/client.go", "func (c *Client) Yank("],
  rust: ["clients/rust/src/lib.rs", "pub fn yank("],
  elixir: ["clients/elixir/lib/zed_pkg_client.ex", "def yank("],
  kotlin: ["clients/kotlin/src/main/kotlin/tech/zpkg/client/ZedClient.kt", "fun yankJson("],
  ruby: ["clients/ruby/lib/zed_pkg_client.rb", "def yank("],
  php: ["clients/php/src/Client.php", "function yank("],
};
const MATURE =
  "The mature clients implement package/version lookup, search, authenticated\n" +
  "publication and lifecycle mutations, and size-capped SHA-256-verified artifact\n" +
  "downloads.";
const BASELINE = "The newer dependency-free C, C++, and Zig baselines intentionally\nclaim only their currently implemented surface.";
const RETIRED = ["Completion of that operation in the older", "remains tracked by the fleet-level parity issue"];

runCheck(import.meta.filename, "client capability drift", () => {
  const readme = read(join(ROOT, "README.md"));
  const documented = [...readme.matchAll(/\[clients\/([a-z0-9-]+)\/\]\(clients\/\1\/\)/g)].flatMap(([, name]) => (name ? [name] : []));
  must(new Set(documented).size === documented.length, `duplicate client table rows: ${show(documented)}`);
  const [missing, extra] = [without(CLIENTS, documented), without(documented, CLIENTS)];
  must(missing.length + extra.length === 0, `README matrix mismatch; missing=${show(missing)}, extra=${show(extra)}`);
  must(readme.includes(MATURE), "README must state the mature clients' reviewed lifecycle capability");
  must(readme.includes(BASELINE), "README must keep C, C++, and Zig baseline capabilities explicit");
  for (const claim of RETIRED) must(!readme.includes(claim), `retired incomplete-parity claim returned: ${show(claim)}`);

  for (const [client, [path, marker]] of Object.entries(YANK)) {
    must(isFile(join(ROOT, path)), `${client} source is missing: ${path}`);
    must(read(join(ROOT, path)).includes(marker), `${client} lost yank/restore marker ${show(marker)}`);
  }
  const exported = table(readJson(join(ROOT, "clients/typescript/package.json")).exports);
  for (const runtime of RUNTIMES) {
    const path = `clients/typescript/src/runtimes/${runtime}/index.ts`;
    must(isFile(join(ROOT, path)), `TypeScript runtime entry point is missing: ${path}`);
    must(`./${runtime}` in exported, `package.json export is missing for TypeScript runtime ${runtime}`);
  }
  return "zed-clients README, runtime exports, and implemented core lifecycle are aligned";
});
