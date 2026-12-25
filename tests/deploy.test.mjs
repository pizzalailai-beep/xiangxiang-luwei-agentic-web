// Checks scripts/build_deploy.mjs: it copies the three sites, rewrites the three local test
// origins to the public ones everywhere that matters, and leaves no local address behind.
// Run: node --test "tests/*.test.mjs"
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const ROOT = path.resolve(import.meta.dirname, "..");
const ORIGINS = { customer: "https://luwei-customer.example", delivery: "https://luwei-delivery.example", merchant: "https://luwei-merchant.example" };

/**
 * Run the build into a fresh folder.
 *
 * :return: The output folder.
 */
async function build() {
  const parent = await mkdtemp(path.join(os.tmpdir(), "luwei-deploy-"));
  const output = path.join(parent, "out");
  execFileSync(process.execPath, [
    path.join(ROOT, "scripts", "build_deploy.mjs"), output,
    "--customer", ORIGINS.customer, "--delivery", ORIGINS.delivery, "--merchant", ORIGINS.merchant,
  ], { stdio: "pipe" });
  return { parent, output };
}

const readJson = async file => JSON.parse(await readFile(file, "utf8"));

test("the deployment build rewrites the peers, the bridge callers and the partner links", async () => {
  const { parent, output } = await build();
  try {
    const customer = path.join(output, "customer");
    const delivery = path.join(output, "delivery");
    const merchant = path.join(output, "merchant");
    // Manifests: allowed_peers hold the public delivery origin, none keeps a local address.
    assert.deepEqual((await readJson(path.join(customer, "agent-manifest.json"))).allowed_peers, [ORIGINS.delivery]);
    assert.deepEqual((await readJson(path.join(merchant, "agent-manifest.json"))).allowed_peers, [ORIGINS.delivery]);
    assert.deepEqual((await readJson(path.join(delivery, "agent-manifest.json"))).allowed_peers, []);
    // The callers' networks call the public delivery network.
    for (const [folder, network] of [[customer, "xiangxiang_customer"], [merchant, "xiangxiang_merchant"]]) {
      const config = await readJson(path.join(folder, `${network}.network.json`));
      const tools = config.tools.flatMap(tool => tool.tools || []);
      assert.ok(tools.includes(`${ORIGINS.delivery}/delivery_service`), network);
    }
    // The bridge lists the public callers.
    const bridge = await readFile(path.join(delivery, "bridge", "bridge-actions.js"), "utf8");
    assert.ok(bridge.includes(`"${ORIGINS.customer}"`) && bridge.includes(`"${ORIGINS.merchant}"`));
    const customerBridge = await readFile(path.join(customer, "bridge", "bridge-actions.js"), "utf8");
    assert.ok(customerBridge.includes(`"${ORIGINS.delivery}"`) && customerBridge.includes(`"${ORIGINS.merchant}"`));
    // The pages link the public partners, and no site keeps a local address or a .hocon.
    assert.ok((await readFile(path.join(customer, "data", "store.js"), "utf8")).includes(ORIGINS.delivery));
    assert.ok((await readFile(path.join(delivery, "index.html"), "utf8")).includes(ORIGINS.customer));
    for (const folder of [customer, delivery, merchant]) {
      for (const name of ["agent-manifest.json", "links.json", "agent-mcp.json", "_headers", ".well-known/nsdeploy.json", ".well-known/nsdeploy-agent.json", "bridge/action-bridge.html", "bridge/agent-manifest.json", "runtime/LICENSE.txt", "fonts/nunito.woff2", "favicon.svg"]) {
        await stat(path.join(folder, name));
      }
      // The photos travel with every site (the customer site's menu, the others' accents).
      await stat(path.join(folder, "assets", "images", "hero-beef-noodle.jpg"));
      await assert.rejects(stat(path.join(folder, "tests")));
      await assert.rejects(stat(path.join(folder, "sites")));
    }
    for (const [folder, network] of [[customer, "xiangxiang_customer"], [delivery, "delivery_service"], [merchant, "xiangxiang_merchant"]]) {
      await assert.rejects(stat(path.join(folder, `${network}.hocon`)));
      assert.ok((await readFile(path.join(folder, "_headers"), "utf8")).includes(`/${network}.network.json`));
    }
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test("the deployment build refuses an http origin and an existing folder", async () => {
  const parent = await mkdtemp(path.join(os.tmpdir(), "luwei-deploy-"));
  try {
    assert.throws(() => execFileSync(process.execPath, [path.join(ROOT, "scripts", "build_deploy.mjs"), path.join(parent, "out"), "--customer", "http://example.com"], { stdio: "pipe" }));
    assert.throws(() => execFileSync(process.execPath, [path.join(ROOT, "scripts", "build_deploy.mjs"), parent], { stdio: "pipe" }));
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});
