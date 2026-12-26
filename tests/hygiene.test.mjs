// Repository hygiene: no third-party brand or trademark names in the menus or the copy (in
// English or Chinese), no password or API key anywhere, every JSON file parses, every
// JavaScript module is valid, and the three sites keep to static files.
// Run: node --test "tests/*.test.mjs"
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const run = promisify(execFile);
const ROOT = path.resolve(import.meta.dirname, "..");
const SKIP = new Set([".git", "node_modules"]);

/**
 * List the repository's files, skipping the browser runtime (the platform's own code).
 *
 * :param includeRuntime: True to list runtime files too.
 * :return: The paths relative to the root.
 */
async function files(includeRuntime) {
  const found = [];
  for (const entry of await readdir(ROOT, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile()) {
      continue;
    }
    const relative = path.relative(ROOT, path.join(entry.parentPath, entry.name));
    const parts = relative.split(path.sep);
    if (parts.some(part => SKIP.has(part)) || (!includeRuntime && parts.includes("runtime"))) {
      continue;
    }
    found.push(relative);
  }
  return found;
}

const BRANDS = /Prince|王子|Coca|可口可樂|可樂|Coke|Pepsi|foodpanda|熊貓|Uber ?Eats|LINE ?Pay|7-ELEVEN|7-Eleven|7-11|全家|FamilyMart|deliveryhero|順手做/i;
// "LINE" the messaging app, in capitals: the word "line" is everywhere in code.
const LINE_APP = /\bLINE\b/;
const SECRETS = /sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY|Bearer [A-Za-z0-9._-]{20,}|(password|passwd|api[_-]?key|secret)\s*[:=]\s*["'][^"']+["']/i;

test("no third-party brand or trademark name remains, in English or Chinese", async () => {
  for (const file of await files(false)) {
    if (file.startsWith("tests") || /\.(woff2|png|jpg)$/.test(file)) {
      continue;
    }
    const text = await readFile(path.join(ROOT, file), "utf8");
    const hit = text.match(BRANDS);
    assert.equal(hit, null, `${file} names a third-party brand: ${hit && hit[0]}`);
    assert.equal(text.match(LINE_APP), null, `${file} names the LINE app`);
  }
});

test("the plain noodles use a generic dish name", async () => {
  const { MENU } = await import("../data/menu.js");
  const noodles = MENU.find(item => item.id === "plain-noodle-dry-s");
  assert.equal(noodles.en, "Plain noodles (dry) (small bowl)");
  assert.ok(!/王子/.test(noodles.zh));
});

test("no password, API key or secret is in the repository", async () => {
  for (const file of await files(true)) {
    if (/\.(woff2|png|jpg)$/.test(file) || file.startsWith("runtime") || file.includes("/runtime/")) {
      continue;
    }
    const text = await readFile(path.join(ROOT, file), "utf8");
    assert.equal(text.match(SECRETS), null, `${file} looks like it holds a secret`);
  }
});

test("every JSON file parses and every JavaScript module passes node --check", async () => {
  for (const file of await files(true)) {
    const full = path.join(ROOT, file);
    if (file.endsWith(".json")) {
      JSON.parse(await readFile(full, "utf8"));
    } else if (/\.(js|mjs)$/.test(file)) {
      await run(process.execPath, ["--check", full]);
    }
  }
});

test("each site is a static folder with the discovery files, the runtime, its license and its fonts", async () => {
  for (const folder of ["", "sites/delivery", "sites/merchant"]) {
    for (const name of ["index.html", "styles.css", "site.js", "script.js", "site-actions.js", "chat-follow.js", "agent-manifest.json", "links.json", "agent-mcp.json", "_headers", "favicon.svg", "bridge/action-bridge.html", "bridge/agent-manifest.json", "bridge/bridge-actions.js", ".well-known/nsdeploy.json", ".well-known/nsdeploy-agent.json", "runtime/LICENSE.txt", "runtime/index.js", "fonts/nunito.woff2", "fonts/fredoka.woff2"]) {
      await readFile(path.join(ROOT, folder, name));
    }
    const headers = await readFile(path.join(ROOT, folder, "_headers"), "utf8");
    assert.ok(headers.includes("Access-Control-Allow-Origin: *") && headers.includes("/runtime/sandbox-worker.js"));
    const html = await readFile(path.join(ROOT, folder, "index.html"), "utf8");
    assert.ok(/id="lang-toggle"/.test(html) && html.includes('<html lang="en">'), `${folder} defaults to English with a language toggle`);
    assert.ok(!/package\.json/.test(folder));
  }
});

test("the README states the origin and license of the 69 photographed menu items", async () => {
  const text = await readFile(path.join(ROOT, "README.md"), "utf8");
  assert.match(text, /69 photographed items/);
  assert.match(text, /original photos of 鄉香滷味小吃 \(Xiangxiang Luwei\), taken and owned by the entrant\s+and released under the repository’s Apache-2.0 license/);
  assert.match(text, /no third-party logos or trademarks/);
  assert.match(text, /## Try it in 60 seconds/);
});
