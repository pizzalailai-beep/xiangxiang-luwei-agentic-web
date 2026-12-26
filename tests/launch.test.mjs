// Checks what a first-time visitor meets: a 404 page, Open Graph tags, the three-site switcher
// and the one-click demo prompts, in each site's source and in the deployment build.
// Run: node --test "tests/*.test.mjs"
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { access, mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const run = promisify(execFile);
const ROOT = path.resolve(import.meta.dirname, "..");
const SITES = { customer: ROOT, delivery: path.join(ROOT, "sites", "delivery"), merchant: path.join(ROOT, "sites", "merchant") };
const ORIGINS = { customer: "https://luwei-customer.example", delivery: "https://luwei-delivery.example", merchant: "https://luwei-merchant.example" };

for (const [key, folder] of Object.entries(SITES)) {
  test(`${key}: has a 404 page, Open Graph tags, a site switcher and demo prompts`, async () => {
    const html = await readFile(path.join(folder, "index.html"), "utf8");
    const notFound = await readFile(path.join(folder, "404.html"), "utf8");
    assert.ok(notFound.includes('href="/"') && notFound.includes("404"));
    for (const property of ["og:title", "og:description", "og:image", "og:url"]) {
      assert.match(html, new RegExp(`<meta property="${property}" content="[^"]+">`), property);
    }
    assert.ok(html.includes('<meta property="og:type" content="website">'));
    assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'));
    const image = html.match(/property="og:image" content="https:\/\/[^/"]+\/([^"]+)"/);
    assert.ok(image, "og:image is an absolute https URL");
    await access(path.join(folder, image[1]));
    // The switcher lists the three sites and marks the current one.
    const switcher = html.match(/<div class="site-switch"[\s\S]*?<\/div>/)[0];
    assert.equal((switcher.match(/<a /g) || []).length, 3);
    assert.equal((switcher.match(/aria-current="page"/g) || []).length, 1);
    assert.ok(switcher.includes(`data-i18n="sw_${key}"`) && /aria-current="page" data-i18n="sw_/.test(switcher));
    assert.equal((html.match(/class="demo-chip"/g) || []).length >= 2, true);
  });
}

test("the build ships 404.html and the switcher links the public origins", async () => {
  const parent = await mkdtemp(path.join(os.tmpdir(), "luwei-launch-"));
  const output = path.join(parent, "out");
  try {
    await run(process.execPath, [
      path.join(ROOT, "scripts", "build_deploy.mjs"), output,
      "--customer", ORIGINS.customer, "--delivery", ORIGINS.delivery, "--merchant", ORIGINS.merchant,
    ]);
    for (const key of Object.keys(SITES)) {
      await access(path.join(output, key, "404.html"));
      const html = await readFile(path.join(output, key, "index.html"), "utf8");
      for (const origin of Object.values(ORIGINS)) {
        assert.ok(html.includes(`href="${origin}/"`), `${key} links ${origin}`);
      }
      assert.ok(!/127\.0\.0\.1/.test(html));
    }
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});
