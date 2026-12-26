// The merchant counter page: today's demo order queue, the sold-out board, the weigh-in
// luwei calculator, the shop status and the ingredient inventory with restock alerts.
// The page's own buttons, the assistant (site-actions.js) and the action bridge
// (bridge/bridge-actions.js) use the same methods on App, so every route follows one set of
// rules. The rules are in data/shop.js, the UI text in data/i18n.js.
//
// The demo state lives in this browser's storage only. There is no login and no password.
import { I18N } from "./data/i18n.js";
import { AREAS, CHANNELS, INGREDIENTS, ITEMS, ORDER_STATUSES, SHOP_STATUSES, SPICE_LEVELS, Shop, WEIGH } from "./data/shop.js";

/**
 * Runs the merchant page and keeps its demo state in browser storage.
 *
 * Operations check their whole input first, refuse by returning {ok: false, reason, field}
 * and change nothing then. Prices are whole New Taiwan dollars.
 */
export class App {
  /**
   * The localStorage keys for the language and the counter's state.
   */
  static LANG_KEY = "xiangxiang-merchant-lang";
  static STATE_KEY = "xiangxiang-merchant-state";

  /**
   * The page object (set once below), a fixed test clock (a date-time string with an
   * offset, or null), the language, and the listeners called after a language change.
   */
  static page = null;
  static fixedNow = null;
  static lang = "en";
  static languageListeners = [];

  /**
   * The counter's state, loaded on first use, and a copy kept when storage is refused.
   */
  static current = null;
  static memory = null;

  /**
   * The first chat message once the visitor has a key.
   */
  static GREETING = {
    en: "I can show today's orders, mark items sold out, add a weighed luwei platter, switch the shop status, list what to restock, and ask the delivery partner to track a shipment or dispatch a rider. Ask in English or 繁體中文.",
    zh: "我可以列出今日訂單、將品項標示售完、加入秤重滷味、切換營業狀態、列出補貨清單，並請外送夥伴追蹤貨件或派送外送員。可以用繁體中文或 English 問我。",
  };

  /**
   * Browser confirmation text for final order status changes.
   */
  static DIALOGS = {
    close_order: {
      en: {
        title: "Close this order?",
        sentence: "This status change is final.",
        confirm: "Confirm status change",
        decline: "Keep order unchanged",
        technical: "Technical details",
        labels: { order: "Order", status: "Final status" },
      },
      zh: {
        title: "要結束這筆訂單嗎？",
        sentence: "此狀態變更無法復原。",
        confirm: "確認變更狀態",
        decline: "保留原狀態",
        technical: "技術細節",
        labels: { order: "訂單", status: "最終狀態" },
      },
    },
  };

  /**
   * Find the page's elements.
   */
  constructor() {
    this.weighForm = document.querySelector("#weigh-form");
  }

  // ---------------------------------------------------------------------------------
  // Language

  /**
   * Translate a key into the page's language.
   *
   * :param key: The key in data/i18n.js.
   * :param params: Values for the {placeholders}.
   * :return: The text, the English text, or the key.
   */
  static t(key, params = {}) {
    const text = I18N[App.lang][key] ?? I18N.en[key] ?? key;
    return text.replace(/\{(\w+)\}/g, (whole, name) => (name in params ? String(params[name]) : whole));
  }

  /**
   * Pick the text of an {en, zh} record in the page's language.
   *
   * :param record: An object with en and zh.
   * :return: The text.
   */
  static pick(record) {
    return record[App.lang];
  }

  /**
   * Read the language the visitor chose last time. English is the default.
   *
   * :return: "en" or "zh".
   */
  static storedLanguage() {
    try {
      return globalThis.localStorage?.getItem(App.LANG_KEY) === "zh" ? "zh" : "en";
    } catch (error) {
      return "en";
    }
  }

  /**
   * Set the language and redraw everything that has words in it.
   *
   * :param lang: "en" or "zh".
   * :param remember: True to keep the choice in the browser.
   */
  static setLanguage(lang, remember = true) {
    App.lang = lang === "zh" ? "zh" : "en";
    if (remember) {
      try {
        globalThis.localStorage?.setItem(App.LANG_KEY, App.lang);
      } catch (error) {
        // Not remembering is fine.
      }
    }
    if (App.page) {
      App.page.applyLanguage();
    }
    for (const listener of App.languageListeners) {
      listener(App.lang);
    }
  }

  // ---------------------------------------------------------------------------------
  // Clock and state

  /**
   * Read the time in Taipei as HH:MM, or from the fixed test clock.
   *
   * :return: The time.
   */
  static time() {
    const date = App.fixedNow === null ? new Date() : new Date(App.fixedNow);
    const parts = {};
    for (const part of new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Taipei", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date)) {
      parts[part.type] = part.value;
    }
    return `${parts.hour}:${parts.minute}`;
  }

  /**
   * Load the counter's state from storage, or start from the demo seed.
   *
   * :return: The state object, which later changes mutate and save.
   */
  static state() {
    if (App.current === null) {
      App.current = App.readStored();
    }
    return App.current;
  }

  /**
   * Read the stored state, or the seed when there is none.
   *
   * :return: A state object.
   */
  static readStored() {
    try {
      const raw = globalThis.localStorage?.getItem(App.STATE_KEY);
      if (raw) {
        return JSON.parse(raw);
      }
    } catch (error) {
      // Fall through to the copy kept in memory.
    }
    return App.memory ? JSON.parse(JSON.stringify(App.memory)) : Shop.seed();
  }

  /**
   * Keep the state in storage after a change.
   */
  static save() {
    App.memory = JSON.parse(JSON.stringify(App.current));
    try {
      globalThis.localStorage?.setItem(App.STATE_KEY, JSON.stringify(App.current));
    } catch (error) {
      // Keeping it in memory is fine.
    }
  }

  /**
   * Start again from the demo seed, for tests and the reset a judge may want.
   */
  static reset() {
    App.current = Shop.seed();
    App.save();
    if (App.page) {
      App.page.renderAll();
    }
  }

  /**
   * Redraw the page, when there is one, after a change.
   */
  static changed() {
    App.save();
    if (App.page) {
      App.page.renderAll();
    }
  }

  // ---------------------------------------------------------------------------------
  // The counter's operations (the page, the assistant and the tests call these)

  /**
   * Read everything the counter knows: shop status, orders, sold-out items, inventory
   * and the restock list.
   *
   * :return: The state as plain JSON.
   */
  static getState() {
    const state = App.state();
    const orders = state.orders.map(Shop.orderView);
    return {
      time: App.time(),
      timezone: "Asia/Taipei",
      shop: { ...state.shop, statusName: SHOP_STATUSES.find(entry => entry.id === state.shop.status).en },
      orders: orders,
      orderCounts: Object.fromEntries(ORDER_STATUSES.map(entry => [entry.id, orders.filter(order => order.status === entry.id).length])),
      soldOutItems: ITEMS.filter(item => state.soldOut.includes(item.id)).map(item => ({ id: item.id, name: item.en, nameZh: item.zh })),
      keyItems: ITEMS.map(item => ({ id: item.id, name: item.en, nameZh: item.zh, price: item.price, containsBeef: item.beef, soldOut: state.soldOut.includes(item.id) })),
      weighIn: { pricePer100g: WEIGH.pricePer100g, minAmount: WEIGH.minAmount, maxAmount: WEIGH.maxAmount, spiceLevels: SPICE_LEVELS.map(level => level.id) },
      restock: Shop.restock(state),
      channels: CHANNELS.map(entry => entry.id),
      partners: { delivery: "http://127.0.0.1:8097/", customer: "http://127.0.0.1:8096/" },
      demoNote: "Demo: orders, stock and the queue are sample data kept in this browser.",
    };
  }

  /**
   * The public face of the shop: its status and what is sold out, with no orders. The
   * action bridge shares only this with other sites.
   *
   * :return: The shop status, the time and the sold-out items.
   */
  static availability() {
    const state = App.state();
    return {
      time: App.time(),
      shopStatus: state.shop.status,
      shopStatusName: SHOP_STATUSES.find(entry => entry.id === state.shop.status).en,
      reason: state.shop.reason,
      soldOutItems: ITEMS.filter(item => state.soldOut.includes(item.id)).map(item => ({ id: item.id, name: item.en, nameZh: item.zh })),
    };
  }

  /**
   * Move an order along, or attach its delivery tracking number.
   *
   * :param args: orderId, status and/or trackingNumber.
   * :return: {ok: true, order} or a refusal.
   */
  static updateOrder(args) {
    if (App.isTerminal(args.status)) {
      return { ok: false, reason: "Use website_close_order for cancelled or completed.", field: "status" };
    }
    return App.applyOrderUpdate(args);
  }

  static isTerminal(status) {
    return status === "cancelled" || status === "completed";
  }

  static closeOrder({ orderId, status }) {
    if (!App.isTerminal(status)) {
      return { ok: false, reason: "Use cancelled or completed with website_close_order.", field: "status" };
    }
    return App.applyOrderUpdate({ orderId, status });
  }

  reviewDetails(action, args) {
    if (action !== "close_order") {
      return {};
    }
    const labels = App.DIALOGS.close_order[App.lang].labels;
    return { [labels.order]: args.orderId, [labels.status]: App.nameOf(ORDER_STATUSES, args.status) };
  }

  static applyOrderUpdate(args) {
    const result = Shop.updateOrder(App.state(), args);
    if (result.ok) {
      App.changed();
    }
    return result;
  }

  /**
   * Mark an item sold out or back in stock.
   *
   * :param args: itemId and soldOut.
   * :return: The result of Shop.toggleSoldOut().
   */
  static toggleSoldOut(args) {
    const result = Shop.toggleSoldOut(App.state(), args);
    if (result.ok) {
      App.changed();
    }
    return result;
  }

  /**
   * Add a weighed braised platter to an order or a new counter ticket.
   *
   * :param args: amount, spice, grams, orderId, channel, note.
   * :return: The result of Shop.addWeighed().
   */
  static addWeighed(args) {
    const result = Shop.addWeighed(App.state(), args);
    if (result.ok) {
      App.changed();
    }
    return result;
  }

  /**
   * Switch the shop between open, on a break and closed.
   *
   * :param args: status and reason.
   * :return: The result of Shop.setShopStatus().
   */
  static setShopStatus(args) {
    const result = Shop.setShopStatus(App.state(), args, App.time());
    if (result.ok) {
      App.changed();
    }
    return result;
  }

  /**
   * List the ingredients below par with suggested quantities.
   *
   * :return: The restock result.
   */
  static restockList() {
    return Shop.restock(App.state());
  }

  // ---------------------------------------------------------------------------------
  // Helpers

  /**
   * Format whole New Taiwan dollars, such as "NT$160".
   *
   * :param amount: The amount.
   * :return: The text.
   */
  static money(amount) {
    return `NT$${amount}`;
  }

  /**
   * Create an element with optional text and class. textContent keeps input as data.
   *
   * :param tag: The tag name.
   * :param text: The text, or undefined.
   * :param className: The class, or undefined.
   * :return: The element.
   */
  static element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) {
      node.textContent = text;
    }
    if (className) {
      node.className = className;
    }
    return node;
  }

  /**
   * Name an inventory unit in the page's language.
   *
   * :param unit: The unit id, such as "kg".
   * :return: The unit as shown.
   */
  static unitName(unit) {
    const names = { kg: "公斤", pcs: "個", heads: "顆", bags: "包" };
    return App.lang === "zh" ? (names[unit] || unit) : unit;
  }

  /**
   * Find a list entry's name in the page's language.
   *
   * :param list: A list of {id, en, zh}.
   * :param id: The id.
   * :return: The localized name, or the id when it is not in the list.
   */
  static nameOf(list, id) {
    const found = list.find(entry => entry.id === id);
    return found ? App.pick(found) : id;
  }

  // ---------------------------------------------------------------------------------
  // Page start and rendering

  /**
   * Connect the controls and render the page.
   */
  start() {
    document.querySelector("#lang-toggle").addEventListener("click", () => App.setLanguage(App.lang === "en" ? "zh" : "en"));
    this.weighForm.addEventListener("submit", this.onWeigh.bind(this));
    document.querySelector("#weigh-grams").addEventListener("input", this.onGrams.bind(this));
    App.lang = App.storedLanguage();
    App.state();
    this.applyLanguage();
    if (typeof window !== "undefined") {
      // Another tab of this counter may change the state: pick it up.
      window.addEventListener("storage", () => {
        App.current = App.readStored();
        this.renderAll();
      });
      setInterval(this.renderStatus.bind(this), 30000);
    }
  }

  /**
   * Fill every text of the page in the current language and redraw the dynamic parts.
   */
  applyLanguage() {
    if (document.documentElement) {
      document.documentElement.lang = App.lang === "zh" ? "zh-Hant" : "en";
    }
    document.title = App.lang === "zh" ? "鄉香櫃檯 Xiangxiang Merchant Counter · 廚房與櫃檯" : "Xiangxiang Merchant Counter 鄉香櫃檯與廚房";
    for (const node of document.querySelectorAll("[data-i18n]")) {
      node.textContent = App.t(node.getAttribute("data-i18n"));
    }
    for (const node of document.querySelectorAll("[data-i18n-attr]")) {
      for (const pair of node.getAttribute("data-i18n-attr").split(";")) {
        const [attribute, key] = pair.split(":");
        node.setAttribute(attribute, App.t(key));
      }
    }
    const toggle = document.querySelector("#lang-toggle");
    toggle.setAttribute("data-lang", App.lang);
    toggle.setAttribute("aria-label", App.t("lang_switch_label"));
    document.querySelector("#demo-note").textContent = App.t("demo_note");
    document.querySelector("#partner-customer").textContent = App.t("partner_customer");
    document.querySelector("#partner-delivery").textContent = App.t("partner_delivery");
    document.querySelector("#weigh-rate").textContent = App.t("weigh_rate", { rate: WEIGH.pricePer100g, minimum: WEIGH.minAmount });
    this.renderAll();
  }

  /**
   * Redraw every dynamic part.
   */
  renderAll() {
    this.renderStatus();
    this.renderOrders();
    this.renderSoldOut();
    this.renderWeighControls();
    this.renderStock();
  }

  /**
   * Draw the shop status line and its three buttons.
   */
  renderStatus() {
    const state = App.state();
    const status = App.nameOf(SHOP_STATUSES, state.shop.status);
    const reason = state.shop.reason ? App.t("status_reason", { reason: state.shop.reason }) : "";
    const line = document.querySelector("#shop-status-text");
    line.textContent = App.t("status_text", { status: status, time: App.time(), reason: reason });
    line.setAttribute("data-status", state.shop.status);
    const pill = document.querySelector("#header-status");
    if (pill) {
      pill.textContent = status;
      pill.setAttribute("data-status", state.shop.status);
    }
    document.querySelector("#status-switch").replaceChildren(...SHOP_STATUSES.map(entry => {
      const button = App.element("button", App.pick(entry));
      button.type = "button";
      button.setAttribute("data-status", entry.id);
      button.setAttribute("aria-pressed", String(entry.id === state.shop.status));
      button.addEventListener("click", () => App.setShopStatus({ status: entry.id }));
      return button;
    }));
  }

  /**
   * Draw the order queue.
   */
  renderOrders() {
    const orders = App.state().orders.map(Shop.orderView);
    const open = orders.filter(order => order.status !== "completed" && order.status !== "cancelled").length;
    document.querySelector("#orders-summary").textContent = App.t("orders_summary", { open: open, done: orders.length - open });
    document.querySelector("#order-queue").replaceChildren(...orders.map(order => this.orderCard(order)));
  }

  /**
   * Build one order's card.
   *
   * :param order: An order view.
   * :return: The list item.
   */
  orderCard(order) {
    const card = App.element("li");
    card.setAttribute("data-order", order.id);
    const heading = App.element("h3");
    heading.append(
      App.element("span", `${order.id} · ${App.nameOf(CHANNELS, order.channel)}`),
      App.element("span", App.nameOf(ORDER_STATUSES, order.status), `tag status-${order.status}`),
    );
    const list = App.element("ul");
    for (const line of order.items) {
      const name = App.lang === "zh" ? line.nameZh : line.name;
      list.append(App.element("li", `${line.quantity} × ${name} (${App.nameOf(SPICE_LEVELS, line.spice)}) — ${App.money(line.lineTotal)}`));
    }
    for (const platter of order.weighed) {
      list.append(App.element("li", App.t("order_weighed", {
        amount: App.money(platter.amount), spice: App.nameOf(SPICE_LEVELS, platter.spice), grams: platter.grams ? `, ${platter.grams} g` : "",
      })));
    }
    // Show the customer's name, not a duplicate of the table; localize areas and placeholders.
    const tableLabel = order.table ? App.t("order_table", { table: order.table }) : "";
    const tableName = /^table\s+\S+$/i.test(order.customer || "");
    const named = { "Walk-in": "order_walkin", Counter: "order_counter" }[order.customer];
    const meta = [tableName ? tableLabel : (named ? App.t(named) : order.customer), order.placedAt === "now" ? App.t("order_now") : order.placedAt];
    if (order.table && !tableName) {
      meta.push(tableLabel);
    }
    if (order.area) {
      meta.push(App.t("order_to", { area: App.nameOf(AREAS, order.area) }));
    }
    card.append(heading, App.element("p", meta.join(" · "), "demo-note"), list);
    const totals = App.element("p", App.t("order_total", { total: App.money(order.total) }));
    if (order.containsBeef) {
      totals.append(" ", App.element("span", App.t("contains_beef"), "tag beef"));
    }
    card.append(totals);
    if (order.channel === "local_delivery" || order.channel === "cold_chain") {
      const shipping = order.trackingNumber
        ? App.t("order_tracking", { number: order.trackingNumber })
        : (order.needsDelivery ? App.t("order_needs_delivery") : "");
      let hint = "";
      if (order.channel === "cold_chain") {
        hint = order.area !== "main_island" ? App.t("ship_outlying")
          : order.freeShipping ? App.t("ship_free") : App.t("ship_short", { amount: 1200 - order.total });
        hint = ` ${hint}`;
      }
      card.append(App.element("p", `${shipping}${hint}`.trim(), "demo-note"));
    }
    const actions = App.element("div", undefined, "order-actions");
    for (const next of order.nextStatuses) {
      const button = App.element("button", App.t(`btn_${next}`));
      button.type = "button";
      button.setAttribute("data-next", next);
      button.addEventListener("click", () => {
        const args = { orderId: order.id, status: next };
        if (!App.isTerminal(next)) {
          App.updateOrder(args);
        } else if (window.confirm(App.t("confirm_close", { order: order.id, status: App.nameOf(ORDER_STATUSES, next) }))) {
          App.closeOrder(args);
        }
      });
      actions.append(button);
    }
    card.append(actions);
    return card;
  }

  /**
   * Draw the sold-out board.
   */
  renderSoldOut() {
    const state = App.state();
    document.querySelector("#soldout-summary").textContent = App.t("soldout_summary", { count: state.soldOut.length });
    document.querySelector("#sold-board").replaceChildren(...ITEMS.map(item => {
      const sold = state.soldOut.includes(item.id);
      const label = App.element("label", undefined, sold ? "sold" : "");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = sold;
      box.setAttribute("data-item", item.id);
      box.addEventListener("change", () => App.toggleSoldOut({ itemId: item.id, soldOut: box.checked }));
      label.append(box, App.element("span", `${App.pick(item)} · ${App.money(item.price)}${sold ? ` · ${App.t("soldout_tag")}` : ""}`));
      return label;
    }));
  }

  /**
   * Fill the weigh-in form's spice and order choices.
   */
  renderWeighControls() {
    const spice = document.querySelector("#weigh-spice");
    const keptSpice = spice.value || "none";
    spice.replaceChildren(...SPICE_LEVELS.map(level => {
      const option = App.element("option", App.pick(level));
      option.value = level.id;
      return option;
    }));
    spice.value = keptSpice;
    const target = document.querySelector("#weigh-order");
    const kept = target.value;
    const open = App.state().orders.filter(order => order.status !== "completed" && order.status !== "cancelled");
    const options = [{ id: "", label: App.t("weigh_new") }, ...open.map(order => ({ id: order.id, label: `${order.id} · ${App.nameOf(CHANNELS, order.channel)}` }))];
    target.replaceChildren(...options.map(entry => {
      const option = App.element("option", entry.label);
      option.value = entry.id;
      return option;
    }));
    target.value = options.some(entry => entry.id === kept) ? kept : "";
  }

  /**
   * Fill the amount from the weight on the scale.
   */
  onGrams() {
    const grams = Number(document.querySelector("#weigh-grams").value);
    const amount = document.querySelector("#weigh-amount");
    if (grams > 0) {
      if (!amount.readOnly) {
        this.manualWeighAmount = amount.value;
      }
      amount.value = String(Shop.amountForGrams(grams));
      amount.readOnly = true;
    } else if (amount.readOnly) {
      amount.value = this.manualWeighAmount;
      amount.readOnly = false;
    }
  }

  /**
   * Handle the weigh-in form.
   *
   * :param event: The submit event.
   */
  onWeigh(event) {
    event.preventDefault();
    const grams = Number(document.querySelector("#weigh-grams").value);
    const result = App.addWeighed({
      amount: Number(document.querySelector("#weigh-amount").value),
      spice: document.querySelector("#weigh-spice").value,
      grams: grams > 0 ? grams : undefined,
      orderId: document.querySelector("#weigh-order").value || undefined,
    });
    const box = document.querySelector("#weigh-result");
    if (!result.ok) {
      box.textContent = result.reason;
      return;
    }
    box.textContent = App.t("weigh_done", {
      amount: App.money(result.platter.amount), spice: App.nameOf(SPICE_LEVELS, result.platter.spice),
      order: result.order.id, total: App.money(result.order.total),
    });
    this.weighForm.reset();
    document.querySelector("#weigh-amount").readOnly = false;
    this.manualWeighAmount = "";
  }

  /**
   * Draw the inventory table and the restock suggestion list.
   */
  renderStock() {
    const restock = App.restockList();
    document.querySelector("#restock-summary").textContent = restock.lowCount
      ? App.t("restock_summary", { count: restock.lowCount }) : App.t("restock_none");
    document.querySelector("#stock-rows").replaceChildren(...restock.items.map(entry => {
      const row = App.element("tr");
      row.setAttribute("data-ingredient", entry.id);
      const stock = document.createElement("input");
      stock.type = "number";
      stock.min = "0";
      stock.value = String(entry.stock);
      stock.setAttribute("aria-label", entry.name);
      stock.addEventListener("change", () => {
        Shop.setStock(App.state(), entry.id, Number(stock.value));
        App.changed();
      });
      const stockCell = App.element("td");
      stockCell.append(stock, ` ${App.unitName(entry.unit)}`);
      const levelCell = App.element("td");
      const meter = App.element("span", undefined, `meter level-${entry.level}`);
      const fill = App.element("span", undefined, "meter-fill");
      fill.style.width = `${Math.max(4, Math.min(100, Math.round((entry.stock / Math.max(1, entry.par)) * 100)))}%`;
      meter.append(fill);
      levelCell.append(meter, App.element("span", App.t(`level_${entry.level}`), `tag level-${entry.level}`));
      row.append(
        App.element("td", App.lang === "zh" ? entry.nameZh : entry.name),
        stockCell,
        App.element("td", `${entry.par} ${App.unitName(entry.unit)}`),
        levelCell,
      );
      return row;
    }));
    document.querySelector("#restock-list").replaceChildren(...restock.items.filter(entry => entry.level !== "ok").map(entry => App.element("li", App.t("restock_line", {
      name: App.lang === "zh" ? entry.nameZh : entry.name, quantity: entry.suggestedQuantity, unit: App.unitName(entry.unit), stock: entry.stock, par: entry.par,
    }))));
  }

  /**
   * List the ingredient ids, for tests.
   *
   * :return: The ids.
   */
  static ingredientIds() {
    return INGREDIENTS.map(entry => entry.id);
  }
}

// Start only on the site's page. The action bridge (bridge/bridge-actions.js) imports this
// file for the state, in a frame that has none of the page's elements.
if (typeof document !== "undefined" && document.querySelector("#weigh-form")) {
  App.page = new App();
  App.page.start();
}
