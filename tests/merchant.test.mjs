// Checks the Xiangxiang merchant counter site (sites/merchant, network xiangxiang_merchant):
// its network and manifest, the demo order queue, the sold-out switch, the weigh-in calculator,
// the shop status, the inventory and restock list, the bridge, and that no password is asked.
// Run: node --test "tests/*.test.mjs"
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { validateNetwork } from "../runtime/kernel.js";
import { SiteKit } from "./site_kit.mjs";
import { StubDocument } from "./stub_document.mjs";

const BASE = "http://127.0.0.1:8098";
const PAGE_HTML = await readFile(new URL("../sites/merchant/index.html", import.meta.url), "utf8");
globalThis.document = StubDocument.fromHtml(PAGE_HTML, `${BASE}/`);
document.provide("[data-i18n]", []);
document.provide("[data-i18n-attr]", []);
document.knownIds.add("ns-input");
const storage = new Map();
globalThis.localStorage = {
  getItem: key => (storage.has(key) ? storage.get(key) : null),
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: key => storage.delete(key),
};

const { registerActions } = await import("../sites/merchant/site-actions.js");
const { App } = await import("../sites/merchant/script.js");
const { registerActions: registerBridge } = await import("../sites/merchant/bridge/bridge-actions.js");
const { Shop, ITEMS, INGREDIENTS, WEIGH, TRANSITIONS } = await import("../sites/merchant/data/shop.js");
const { I18N } = await import("../sites/merchant/data/i18n.js");
const { AssistantMount } = await import("../sites/merchant/site.js");

// The stand-in does not read a form's fields from HTML: name the ones reset() clears.
document.getElementById("weigh-form").elements = {
  grams: document.getElementById("weigh-grams"),
  amount: document.getElementById("weigh-amount"),
};
App.fixedNow = "2026-11-13T18:30:00+08:00";
const kit = new SiteKit("sites/merchant/", "xiangxiang_merchant", BASE, registerActions);
const page = App.page;
const state = async () => (await kit.call("get_merchant_state", {})).result;

test("the network is valid, calls only the delivery partner, and every public file parses", async () => {
  const loaded = await kit.load();
  assert.deepEqual(validateNetwork(loaded.network).errors, []);
  assert.equal(loaded.network.findFrontMan(), "merchant_assistant");
  assert.deepEqual(loaded.manifest.allowed_peers, ["http://127.0.0.1:8097"]);
  assert.equal(loaded.manifest.peer_policy.mode, "closed");
  const spec = loaded.network.getAgentSpec("merchant_assistant");
  assert.ok(spec.tools.includes("http://127.0.0.1:8097/delivery_service"));
  assert.ok(spec.instructions.includes("Partner tools ask another site's assistant"));
  assert.ok(!/\{[a-z_]+\}/.test(spec.instructions));
  await kit.checkPublicFiles(["agent-manifest.json", "xiangxiang_merchant.network.json", "links.json", "agent-mcp.json", ".well-known/nsdeploy.json", ".well-known/nsdeploy-agent.json", "bridge/agent-manifest.json"]);
});

test("there is no password wall and no login of any kind", async () => {
  for (const file of ["index.html", "script.js", "site-actions.js", "site.js"]) {
    const text = await kit.read(file);
    assert.ok(!/type=["']password["']/i.test(text), `${file} has a password field`);
    assert.ok(!/(login|log in|sign in|auth_token|PIN code)/i.test(text.replace(/no login/gi, "")), `${file} mentions a login`);
  }
  assert.match(PAGE_HTML, /no login, no password/i);
});

test("agentTools match the registered actions and only closing is irreversible", async () => {
  const manifest = JSON.parse(await kit.read("agent-manifest.json"));
  const registry = await kit.registry();
  const effects = new Map(registry.catalog({ base: BASE, network: "xiangxiang_merchant" }).map(entry => [entry.name, entry.effect]));
  assert.deepEqual([...effects.keys()].sort(), [...manifest.actions.agentTools].sort());
  assert.deepEqual(manifest.actions.agentTools, ["get_merchant_state", "update_order_status", "close_order", "toggle_item_sold_out", "add_weighed_luwei", "set_shop_status", "get_restock_list"]);
  for (const name of ["get_merchant_state", "get_restock_list"]) {
    assert.equal(effects.get(name), "read");
  }
  assert.equal(effects.get("close_order"), "irreversible");
  for (const name of ["update_order_status", "toggle_item_sold_out", "add_weighed_luwei", "set_shop_status"]) {
    assert.equal(effects.get(name), "write");
  }
  // The bridge shares one read, with the customer and delivery sites, and no orders.
  const shared = new ActionRegistry();
  await registerBridge({ register: shared.register.bind(shared, { base: BASE, network: "xiangxiang_merchant" }) });
  const [entry] = [...shared.entries.values()];
  assert.equal(shared.entries.size, 1);
  assert.deepEqual([entry.name, entry.effect, entry.availability], ["get_merchant_state", "read", "bridge"]);
  assert.deepEqual(entry.callerOrigins, ["http://127.0.0.1:8096", "http://127.0.0.1:8097"]);
  const shown = entry.execute({});
  assert.deepEqual(Object.keys(shown).sort(), ["reason", "shopStatus", "shopStatusName", "soldOutItems", "time"]);
});

test("the demo queue has dine-in, takeout, local delivery and cold-chain orders", async () => {
  App.reset();
  const current = await state();
  assert.deepEqual([...new Set(current.orders.map(order => order.channel))].sort(), ["cold_chain", "dine_in", "local_delivery", "takeout"]);
  assert.ok(current.orders.length >= 7);
  assert.ok(current.orders.every(order => order.total > 0 && order.items.length));
  const cold = current.orders.find(order => order.id === "F-301");
  assert.deepEqual([cold.total, cold.freeShipping, cold.containsBeef, cold.needsDelivery], [1360, true, true, true]);
  assert.match(cold.shippingHint, /free shipping/);
  const island = current.orders.find(order => order.id === "F-302");
  assert.deepEqual([island.freeShipping, island.area], [false, "outlying_island"]);
  assert.equal(document.getElementById("order-queue").children.length, current.orders.length);
  assert.equal(current.shop.status, "open");
});

test("orders move new, accepted, ready, completed, and a delivery order takes its tracking number", async () => {
  App.reset();
  const update = async args => (await kit.call("update_order_status", args)).result;
  const close = async args => (await kit.call("close_order", args)).result;
  let result = await update({ orderId: "A-102", status: "accepted" });
  assert.deepEqual([result.ok, result.order.status], [true, "accepted"]);
  // Skipping a step is refused, with the allowed next statuses, and nothing changes.
  result = await close({ orderId: "A-102", status: "completed" });
  assert.equal(result.ok, false);
  assert.match(result.reason, /ready, cancelled/);
  assert.equal(result.field, "status");
  assert.equal((await update({ orderId: "A-102", status: "ready" })).order.status, "ready");
  assert.equal((await close({ orderId: "A-102", status: "completed" })).order.status, "completed");
  assert.equal((await close({ orderId: "A-102", status: "cancelled" })).ok, false, "a completed order is final");
  assert.equal((await update({ orderId: "Z-999", status: "accepted" })).field, "orderId");
  assert.equal((await update({ orderId: "A-103" })).ok, false, "a status or a tracking number is needed");
  // Cancelling.
  assert.equal((await close({ orderId: "D-201", status: "cancelled" })).order.status, "cancelled");
  // Tracking numbers attach to delivery orders only, in the delivery site's format.
  assert.equal((await update({ orderId: "D-202", trackingNumber: "tw-lc1001" })).order.trackingNumber, "TW-LC1001");
  assert.equal((await update({ orderId: "D-202", trackingNumber: "12345" })).field, "trackingNumber");
  assert.equal((await update({ orderId: "A-101", trackingNumber: "TW-LC1002" })).field, "trackingNumber");
  const after = await state();
  assert.equal(after.orders.find(order => order.id === "D-202").needsDelivery, false);
  assert.match(document.getElementById("order-queue").children.find(card => card.getAttribute("data-order") === "D-202").children.at(-2).textContent, /Tracking TW-LC1001/);
  // The page's buttons use the same operations.
  const card = document.getElementById("order-queue").children.find(entry => entry.getAttribute("data-order") === "A-101");
  const ready = card.children.at(-1).children.find(button => button.getAttribute("data-next") === "ready");
  ready.dispatch("click");
  assert.equal((await state()).orders.find(order => order.id === "A-101").status, "ready");
  assert.deepEqual(TRANSITIONS.completed, []);
});

test("terminal actions require confirmation in the assistant and on the page", async () => {
  App.reset();
  await kit.call("update_order_status", { orderId: "A-102", status: "accepted" });
  await kit.call("update_order_status", { orderId: "A-102", status: "ready" });
  const statusOf = id => App.state().orders.find(order => order.id === id).status;
  const button = (id, status) => document.getElementById("order-queue").children
    .find(card => card.getAttribute("data-order") === id).children.at(-1).children
    .find(control => control.getAttribute("data-next") === status);

  for (const [orderId, status] of [["D-201", "cancelled"], ["A-102", "completed"]]) {
    const args = { orderId, status };
    const previous = statusOf(orderId);
    const refused = await kit.call("update_order_status", args);
    assert.equal(refused.result.ok, false);
    assert.match(refused.result.reason, /website_close_order/);
    const receipt = await kit.call("close_order", args, async items => {
      const review = AssistantMount.review(items);
      const dialog = document.body.children.at(-1);
      assert.equal(dialog.open, true);
      assert.ok(dialog.querySelector("dl").children.some(child => child.textContent === orderId));
      assert.equal(statusOf(orderId), previous);
      dialog.pressEscape();
      return review;
    });
    assert.equal(receipt.status, "cancelled");
    assert.equal(statusOf(orderId), previous);

    const nativePrompts = [];
    globalThis.window = { confirm: message => (nativePrompts.push(message), false) };
    try {
      button(orderId, status).dispatch("click");
      assert.equal(nativePrompts.length, 1);
      assert.match(nativePrompts[0], new RegExp(orderId));
      assert.equal(statusOf(orderId), previous);
      window.confirm = () => true;
      button(orderId, status).dispatch("click");
      assert.equal(statusOf(orderId), status);
    } finally {
      delete globalThis.window;
    }
  }
});

test("one command marks an item sold out or back in stock", async () => {
  App.reset();
  assert.ok(ITEMS.length >= 12);
  for (const id of ["beef-tendon-noodle", "beef-tripe-noodle", "signature-beef-shank", "dried-tofu", "layered-tofu", "duck-blood"]) {
    assert.ok(ITEMS.some(item => item.id === id), id);
  }
  let result = (await kit.call("toggle_item_sold_out", { itemId: "beef-tripe-noodle", soldOut: true })).result;
  assert.deepEqual([result.ok, result.soldOut, result.changed, result.soldOutItems], [true, true, true, ["beef-tripe-noodle"]]);
  // The same command again changes nothing; with no soldOut flag it flips.
  assert.equal((await kit.call("toggle_item_sold_out", { itemId: "beef-tripe-noodle", soldOut: true })).result.changed, false);
  result = (await kit.call("toggle_item_sold_out", { itemId: "duck-blood" })).result;
  assert.deepEqual(result.soldOutItems, ["beef-tripe-noodle", "duck-blood"]);
  assert.match(document.getElementById("soldout-summary").textContent, /^2 items sold out\.$/);
  const box = document.getElementById("sold-board").children.find(label => label.children[0].getAttribute("data-item") === "duck-blood").children[0];
  assert.equal(box.checked, true);
  // The counter's own checkbox puts it back.
  box.checked = false;
  box.dispatch("change");
  assert.deepEqual((await state()).soldOutItems.map(item => item.id), ["beef-tripe-noodle"]);
  assert.equal((await kit.call("toggle_item_sold_out", { itemId: "beef-tripe-noodle", soldOut: false })).result.soldOut, false);
  await assert.rejects(kit.call("toggle_item_sold_out", { itemId: "pizza" }));
  assert.equal(Shop.toggleSoldOut(Shop.seed(), { itemId: "pizza" }).ok, false);
  // The bridge tells other sites what is sold out.
  await kit.call("toggle_item_sold_out", { itemId: "layered-tofu", soldOut: true });
  assert.deepEqual(App.availability().soldOutItems.map(item => item.id), ["layered-tofu"]);
});

test("the weigh-in calculator adds a weighed platter by NT$ amount and spice", async () => {
  App.reset();
  assert.equal(Shop.amountForGrams(400), 180);
  assert.equal(WEIGH.pricePer100g, 45);
  // To an open order.
  let result = (await kit.call("add_weighed_luwei", { amount: 180, spice: "medium", grams: 400, orderId: "A-102" })).result;
  assert.equal(result.ok, true);
  assert.deepEqual([result.order.total, result.order.weighed.length, result.newTicket], [315 + 180, 1, false]);
  // To a new counter ticket.
  result = (await kit.call("add_weighed_luwei", { amount: 90, spice: "hot" })).result;
  assert.deepEqual([result.order.id, result.order.status, result.order.channel, result.order.total, result.newTicket], ["A-104", "accepted", "takeout", 90, true]);
  assert.equal((await kit.call("add_weighed_luwei", { amount: 60, spice: "none", channel: "dine_in" })).result.order.id, "A-105");
  // Refusals.
  assert.equal((await kit.call("add_weighed_luwei", { amount: 90, spice: "hot", orderId: "A-100" })).result.field, "orderId");
  assert.equal((await kit.call("add_weighed_luwei", { amount: 90, spice: "hot", orderId: "Q-1" })).result.field, "orderId");
  await assert.rejects(kit.call("add_weighed_luwei", { amount: 5, spice: "hot" }));
  await assert.rejects(kit.call("add_weighed_luwei", { amount: 90, spice: "volcanic" }));
  assert.equal(Shop.addWeighed(Shop.seed(), { amount: 99999, spice: "none" }).field, "amount");
  // The page's form: grams fill the amount, and Add places it.
  document.getElementById("weigh-grams").value = "200";
  page.onGrams();
  assert.equal(document.getElementById("weigh-amount").value, "90");
  document.getElementById("weigh-spice").value = "light";
  document.getElementById("weigh-order").value = "A-103";
  document.getElementById("weigh-form").dispatch("submit");
  assert.match(document.getElementById("weigh-result").textContent, /Added a NT\$90 platter \(Light\) to A-103/);
  assert.equal((await state()).orders.find(order => order.id === "A-103").weighed[0].grams, 200);
});

test("weighed prices round half dollars, enforce the minimum and clear auto-filled amounts", async () => {
  App.reset();
  const gramsField = document.getElementById("weigh-grams");
  const amount = document.getElementById("weigh-amount");
  amount.value = "";
  for (const [grams, price] of [[10, 10], [20, 10], [70, 32], [230, 104]]) {
    gramsField.value = String(grams);
    page.onGrams();
    assert.equal(amount.value, String(price));
    assert.equal(Shop.amountForGrams(grams), price);
    const { result } = await kit.call("add_weighed_luwei", { grams, spice: "none" });
    assert.equal(result.platter.amount, price);
  }
  const supplied = await kit.call("add_weighed_luwei", { grams: 20, amount: 20, spice: "none" });
  assert.equal(supplied.result.platter.amount, 10);
  gramsField.value = "";
  page.onGrams();
  assert.equal(amount.value, "");
  assert.equal(amount.readOnly, false);

  amount.value = "88";
  gramsField.value = "70";
  page.onGrams();
  assert.equal(amount.value, "32");
  gramsField.value = "";
  page.onGrams();
  assert.equal(amount.value, "88");
  assert.match(document.getElementById("weigh-rate").textContent, /NT\$10 minimum/);
});

test("the shop status switches between open, break and closed", async () => {
  App.reset();
  let result = (await kit.call("set_shop_status", { status: "break", reason: "beef shank ran out" })).result;
  assert.deepEqual([result.ok, result.shop.status, result.shop.reason, result.shop.changedAt], [true, "break", "beef shank ran out", "18:30"]);
  assert.match(document.getElementById("shop-status-text").textContent, /On a break.*Reason: beef shank ran out/);
  assert.equal(document.getElementById("shop-status-text").getAttribute("data-status"), "break");
  assert.deepEqual(App.availability().reason, "beef shank ran out");
  const closed = document.getElementById("status-switch").children.find(button => button.getAttribute("data-status") === "closed");
  closed.dispatch("click");
  assert.equal((await state()).shop.status, "closed");
  assert.equal(document.getElementById("status-switch").children[2].getAttribute("aria-pressed"), "true");
  result = (await kit.call("set_shop_status", { status: "open" })).result;
  assert.equal(result.shop.status, "open");
  await assert.rejects(kit.call("set_shop_status", { status: "lunch" }));
  assert.equal(Shop.setShopStatus(Shop.seed(), { status: "lunch" }, "10:00").ok, false);
});

test("the inventory flags low stock against par and suggests what to restock", async () => {
  App.reset();
  assert.ok(INGREDIENTS.length >= 10);
  for (const id of ["beef-shank", "dried-tofu", "layered-tofu", "kelp", "duck-blood", "cabbage", "noodles"]) {
    assert.ok(INGREDIENTS.some(entry => entry.id === id), id);
  }
  const all = (await kit.call("get_restock_list", {})).result;
  const level = id => all.items.find(entry => entry.id === id);
  assert.deepEqual([level("beef-shank").level, level("beef-shank").suggestedQuantity], ["low", 9]);
  assert.deepEqual([level("beef-tripe").level, level("beef-tripe").suggestedQuantity], ["critical", 6]);
  assert.deepEqual([level("duck-blood").level, level("duck-blood").suggestedQuantity], ["critical", 33]);
  assert.equal(level("kelp").level, "ok");
  assert.equal(level("kelp").suggestedQuantity, 0);
  const low = (await kit.call("get_restock_list", { lowOnly: true })).result;
  assert.ok(low.items.length > 0 && low.items.every(entry => entry.level !== "ok" && entry.suggestedQuantity > 0));
  assert.equal(low.items.length, low.lowCount);
  assert.match(document.getElementById("restock-summary").textContent, new RegExp(`^${low.lowCount} ingredients are below par\\.$`));
  assert.equal(document.getElementById("restock-list").children.length, low.lowCount);
  assert.match(document.getElementById("restock-list").children[0].textContent, /buy about \d+ /);
  // Raising the stock to par clears the alert.
  assert.equal(Shop.setStock(App.state(), "beef-shank", 10).ok, true);
  assert.equal(App.restockList().items.find(entry => entry.id === "beef-shank").level, "ok");
  App.reset();
});

test("English by default, one click to Traditional Chinese, every text in both", () => {
  App.reset();
  assert.equal(App.lang, "en");
  document.getElementById("lang-toggle").dispatch("click");
  assert.equal(App.lang, "zh");
  assert.equal(storage.get(App.LANG_KEY), "zh");
  assert.match(document.getElementById("shop-status-text").textContent, /營業中/);
  assert.equal(document.getElementById("status-switch").children[1].textContent, "臨時休息");
  assert.equal(document.getElementById("status-switch").children[2].textContent, "已打烊");
  assert.match(document.getElementById("soldout-summary").textContent, /共 0 項售完/);
  document.getElementById("lang-toggle").dispatch("click");
  assert.equal(App.lang, "en");
  assert.deepEqual(Object.keys(I18N.en).sort(), Object.keys(I18N.zh).sort());
  const keys = new Set([...PAGE_HTML.matchAll(/data-i18n="([^"]+)"/g)].map(match => match[1]));
  for (const match of PAGE_HTML.matchAll(/data-i18n-attr="([^"]+)"/g)) {
    for (const pair of match[1].split(";")) {
      keys.add(pair.split(":")[1]);
    }
  }
  for (const key of keys) {
    assert.ok(I18N.en[key] && I18N.zh[key], `missing translation: ${key}`);
  }
  assert.ok(App.GREETING.en && App.GREETING.zh);
  assert.deepEqual(Object.keys(AssistantMount.DIALOGS), ["close_order"]);
  assert.equal(AssistantMount.DIALOGS.close_order.zh.title, "要結束這筆訂單嗎？");
  for (const entry of ITEMS) {
    assert.ok(entry.en && entry.zh);
  }
});
