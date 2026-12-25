// The delivery page: quotes for the local Taichung runner and for Taiwan cold-chain frozen
// shipping, the demo dispatch, and live tracking. The page's own forms, the assistant
// (site-actions.js) and the action bridge other sites call (bridge/bridge-actions.js) use
// the same methods on App, so every route follows one set of rules.
// Rates and tracking stages are in data/rates.js, the UI text in data/i18n.js.
import { I18N } from "./data/i18n.js";
import { COLD_CHAIN, DISTRICTS, Rates, SHOP, STAGES } from "./data/rates.js";

/**
 * Runs the delivery page and keeps its shipments in the browser's storage, so a delivery
 * dispatched from another site's chat (through the action bridge, on this same origin)
 * shows up in the page's live list.
 *
 * Operations check their whole input first, refuse by returning {ok: false, reason, field}
 * and change nothing then. Prices are whole New Taiwan dollars.
 */
export class App {
  /**
   * The localStorage keys for the language and the shipments.
   */
  static LANG_KEY = "xiangxiang-delivery-lang";
  static SHIPMENTS_KEY = "xiangxiang-delivery-shipments";

  /**
   * The page object, set once below. A fixed clock for tests (a date-time string with an
   * offset), or null for the real clock.
   */
  static page = null;
  static fixedNow = null;
  static lang = "en";
  static languageListeners = [];

  /**
   * Shipments kept in memory when the browser refuses storage.
   */
  static memory = [];

  /**
   * The first chat message once the visitor has a key.
   */
  static GREETING = {
    en: "I can quote local Taichung delivery or Taiwan cold-chain shipping (free from NT$1,200 on the main island), dispatch a demo delivery and track a shipment. Ask in English or 繁體中文.",
    zh: "我可以報價台中在地外送或全台低溫宅配（本島滿 NT$1,200 免運）、派送示範訂單並追蹤貨件。可以用繁體中文或 English 問我。",
  };

  /**
   * The confirmation dialog's words for the irreversible action, in each language.
   */
  static DIALOGS = {
    dispatch_demo_delivery: {
      en: {
        title: "Dispatch this demo delivery?",
        sentence: "We will create a demo tracking number for the delivery below. It is simulated: nothing is picked up, paid or shipped.",
        confirm: "Dispatch the delivery",
        decline: "Don't dispatch",
        technical: "Technical details",
        labels: { service: "Service", area: "To", fee: "Fee", amount: "Order amount", recipient: "Recipient", note: "Note" },
      },
      zh: {
        title: "要派送這筆示範訂單嗎？",
        sentence: "我們會為下列配送產生一組示範追蹤編號。此為模擬：不會真的取件、收款或寄送。",
        confirm: "派送",
        decline: "不要派送",
        technical: "技術細節",
        labels: { service: "服務", area: "送往", fee: "運費", amount: "訂單金額", recipient: "收件人", note: "提醒" },
      },
    },
  };

  /**
   * Find the page's elements.
   */
  constructor() {
    this.localForm = document.querySelector("#local-form");
    this.coldForm = document.querySelector("#cold-form");
    this.dispatchForm = document.querySelector("#dispatch-form");
    this.trackForm = document.querySelector("#track-form");
    this.latestQuote = { local: null, cold: null };
    this.lastDispatch = null;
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
  // Clock (Asia/Taipei) and the runner's hours

  /**
   * Return the current time, or the fixed test clock.
   *
   * :return: A Date.
   */
  static now() {
    return App.fixedNow === null ? new Date() : new Date(App.fixedNow);
  }

  /**
   * Read the date and time in Taipei, whatever zone the device is in.
   *
   * :return: The date, weekday, HH:MM and minutes after midnight.
   */
  static taipei() {
    const parts = {};
    for (const part of new Intl.DateTimeFormat("en-US", {
      timeZone: SHOP.timezone, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", weekday: "long", hourCycle: "h23",
    }).formatToParts(App.now())) {
      parts[part.type] = part.value;
    }
    const time = `${parts.hour}:${parts.minute}`;
    const [hours, minutes] = time.split(":").map(Number);
    return { date: `${parts.year}-${parts.month}-${parts.day}`, weekday: parts.weekday, time: time, minutes: hours * 60 + minutes };
  }

  /**
   * Tell whether the local runner is on duty now.
   *
   * :return: {onDuty, hours} with the hours as text.
   */
  static runnerStatus() {
    const now = App.taipei();
    const toMinutes = text => Number(text.slice(0, 2)) * 60 + Number(text.slice(3));
    const { open, close } = SHOP.runnerHours;
    return { onDuty: now.minutes >= toMinutes(open) && now.minutes < toMinutes(close), hours: `${open}–${close}` };
  }

  /**
   * Describe today for the assistant.
   *
   * :return: The date, weekday, time and whether the runner is on duty.
   */
  static today() {
    const now = App.taipei();
    const runner = App.runnerStatus();
    return { date: now.date, weekday: now.weekday, time: now.time, timezone: SHOP.timezone, runnerOnDuty: runner.onDuty, runnerHours: runner.hours };
  }

  // ---------------------------------------------------------------------------------
  // Shipments (kept in the browser's storage, shared by the page and the action bridge)

  /**
   * Read every shipment, oldest first.
   *
   * :return: A list of shipment records.
   */
  static loadShipments() {
    try {
      const raw = globalThis.localStorage?.getItem(App.SHIPMENTS_KEY);
      if (raw) {
        return JSON.parse(raw);
      }
    } catch (error) {
      // Fall through to the in-memory list.
    }
    return App.memory;
  }

  /**
   * Add one shipment and keep the list.
   *
   * :param shipment: The new shipment record.
   */
  static saveShipment(shipment) {
    const list = [...App.loadShipments(), shipment];
    App.memory = list;
    try {
      globalThis.localStorage?.setItem(App.SHIPMENTS_KEY, JSON.stringify(list));
    } catch (error) {
      // Keeping it in memory is fine.
    }
  }

  /**
   * Remove every shipment, for tests.
   */
  static clearShipments() {
    App.memory = [];
    try {
      globalThis.localStorage?.removeItem(App.SHIPMENTS_KEY);
    } catch (error) {
      // Nothing to clear.
    }
  }

  /**
   * Make the next tracking number, such as TW-LC1001 (local) or TW-CC1002 (cold-chain).
   *
   * :param service: "local" or "cold_chain".
   * :return: The tracking number.
   */
  static nextTrackingNumber(service) {
    const prefix = service === "local" ? "LC" : "CC";
    let next = 1001 + App.loadShipments().length;
    const used = new Set(App.loadShipments().map(shipment => shipment.trackingNumber));
    while (used.has(`TW-${prefix}${next}`)) {
      next += 1;
    }
    return `TW-${prefix}${next}`;
  }

  /**
   * Describe a shipment for the page and the assistant. It leaves out the recipient's name
   * and address: they stay in the dispatch window or form.
   *
   * :param shipment: A stored shipment.
   * :return: The tracking number, service, area, fee, stage and every stage.
   */
  static shipmentView(shipment) {
    const progress = Rates.progress(shipment, App.now().getTime());
    return {
      trackingNumber: shipment.trackingNumber,
      service: shipment.service,
      serviceName: shipment.service === "local" ? "Local Taichung runner" : "Taiwan cold-chain frozen shipping",
      areaId: shipment.areaId,
      area: shipment.area,
      areaZh: shipment.areaZh,
      fee: shipment.fee,
      freeShipping: shipment.freeShipping,
      orderAmount: shipment.orderAmount,
      orderRef: shipment.orderRef || null,
      arrival: shipment.arrival,
      status: progress.stage.id,
      statusText: progress.stage.en,
      statusTextZh: progress.stage.zh,
      delivered: progress.delivered,
      stages: progress.stages.map(stage => ({ id: stage.id, name: stage.en, nameZh: stage.zh, done: stage.done })),
      dispatchedAt: new Date(shipment.createdAt).toISOString(),
    };
  }

  // ---------------------------------------------------------------------------------
  // Data for the assistant

  /**
   * List the district ids, for action schemas.
   *
   * :return: The ids.
   */
  static districtIds() {
    return DISTRICTS.map(entry => entry.id);
  }

  /**
   * List the cold-chain region ids, for action schemas.
   *
   * :return: The ids.
   */
  static regionIds() {
    return COLD_CHAIN.regions.map(entry => entry.id);
  }

  /**
   * Read the rates, the runner's hours, the clock and the shipments.
   *
   * :return: The state as plain JSON.
   */
  static state() {
    return {
      shop: { name: SHOP.name.en, nameZh: SHOP.name.zh, origin: SHOP.origin.en, originZh: SHOP.origin.zh, partner: "Xiangxiang Luwei, Est. 1981, Donghai Business District, Taichung" },
      today: App.today(),
      localDelivery: {
        hours: SHOP.runnerHours,
        districts: DISTRICTS.map(entry => ({ id: entry.id, name: entry.en, nameZh: entry.zh, fee: entry.fee, etaMinutes: entry.minutes })),
      },
      coldChain: {
        freeShippingThreshold: COLD_CHAIN.freeThreshold,
        freeShippingNote: "Free home delivery on the main island when the frozen packs total NT$1,200 or more. Outlying islands never ship free.",
        storePickupFee: COLD_CHAIN.storePickupFee,
        regions: COLD_CHAIN.regions.map(entry => ({ id: entry.id, name: entry.en, nameZh: entry.zh, fee: entry.fee, freeEligible: entry.freeEligible, arrivalDays: `${entry.minDays}-${entry.maxDays}` })),
      },
      stages: { local: STAGES.local.map(stage => stage.en), cold_chain: STAGES.cold_chain.map(stage => stage.en) },
      shipments: App.loadShipments().map(App.shipmentView),
      demoNote: "Demo: fees, times and tracking are sample data. Nothing is picked up, paid or shipped.",
    };
  }

  /**
   * Quote a local runner delivery. The page's form and the assistant both call it.
   *
   * :param args: district and orderAmount.
   * :return: The quote, or a refusal.
   */
  quoteLocal(args) {
    const result = Rates.quoteLocal(args.district, args.orderAmount ?? 0);
    if (result.ok) {
      this.latestQuote.local = result;
    }
    return result;
  }

  /**
   * Quote cold-chain shipping with the free-shipping rule.
   *
   * :param args: region, orderAmount and method.
   * :return: The quote, or a refusal.
   */
  quoteCold(args) {
    const result = Rates.quoteCold(args.region, args.orderAmount, args.method || "home");
    if (result.ok) {
      this.latestQuote.cold = result;
    }
    return result;
  }

  /**
   * Find a shipment by tracking number.
   *
   * :param trackingNumber: The tracking number, in any letter case.
   * :return: The shipment's view, or a refusal.
   */
  static track(trackingNumber) {
    const wanted = String(trackingNumber || "").trim().toUpperCase();
    if (!wanted) {
      return { ok: false, reason: App.t("r_tracking"), field: "trackingNumber" };
    }
    const found = App.loadShipments().find(shipment => shipment.trackingNumber === wanted);
    if (!found) {
      return { ok: false, reason: App.t("track_none", { number: wanted }), field: "trackingNumber" };
    }
    return { ok: true, shipment: App.shipmentView(found) };
  }

  /**
   * Check a dispatch without creating anything. The confirmation dialog calls it too, so
   * it shows exactly what would be dispatched.
   *
   * :param args: service, area, orderAmount, recipientName, address, orderRef, method and
   *   expectedFee (optional).
   * :return: A refusal, or {ok: true, quote, ...}.
   */
  static checkDispatch(args) {
    if (args.service !== "local" && args.service !== "cold_chain") {
      return App.refusal("r_service", "service");
    }
    const amount = args.orderAmount;
    if (!Number.isInteger(amount) || amount < 0) {
      return App.refusal("r_amount", "orderAmount");
    }
    const name = String(args.recipientName || "").trim();
    if (!name) {
      return App.refusal("r_name", "recipientName");
    }
    const address = String(args.address || "").trim();
    if (!address) {
      return App.refusal("r_address", "address");
    }
    const quote = args.service === "local"
      ? Rates.quoteLocal(args.area, amount)
      : Rates.quoteCold(args.area, amount, args.method || "home");
    if (!quote.ok) {
      const options = (args.service === "local" ? App.districtIds() : App.regionIds()).join(", ");
      return quote.field === "method" ? App.refusal("r_method", "method") : App.refusal("r_area", "area", { options: options });
    }
    if (Number.isInteger(args.expectedFee) && args.expectedFee !== quote.fee) {
      return App.refusal("r_stale_fee", "expectedFee", { expected: App.money(args.expectedFee), actual: App.money(quote.fee) });
    }
    const runner = App.runnerStatus();
    return {
      ok: true,
      quote: quote,
      recipientName: name,
      address: address,
      orderRef: String(args.orderRef || "").trim().slice(0, 40),
      warnings: args.service === "local" && !runner.onDuty ? ["runner_off_duty"] : [],
    };
  }

  /**
   * Create the demo shipment: a tracking number and a record in storage. Nothing is picked
   * up, paid or shipped. The page's form, the assistant's action and the bridge window
   * call it, so every route uses the same check.
   *
   * :param args: The same arguments as checkDispatch().
   * :return: {ok: true, shipment} with the tracking view, or a refusal.
   */
  static dispatch(args) {
    const check = App.checkDispatch(args);
    if (!check.ok) {
      return check;
    }
    const quote = check.quote;
    const shipment = {
      trackingNumber: App.nextTrackingNumber(args.service),
      service: args.service,
      areaId: args.service === "local" ? quote.district : quote.region,
      area: args.service === "local" ? quote.districtName : quote.regionName,
      areaZh: args.service === "local" ? quote.districtNameZh : quote.regionNameZh,
      fee: quote.fee,
      freeShipping: Boolean(quote.freeShipping),
      orderAmount: quote.orderAmount,
      orderRef: check.orderRef,
      arrival: args.service === "local" ? quote.eta : quote.arrival,
      recipientInitial: Array.from(check.recipientName)[0],
      createdAt: App.now().getTime(),
    };
    App.saveShipment(shipment);
    if (App.page) {
      App.page.renderShipments();
    }
    return {
      ok: true,
      shipment: App.shipmentView(shipment),
      warnings: check.warnings,
      note: "Dispatched as a demo: nothing is picked up, paid or shipped. The recipient's name and address stay on this site.",
    };
  }

  /**
   * Dispatch through the assistant's action (the runtime has asked the visitor first).
   *
   * :param args: The validated arguments.
   * :return: The result of dispatch().
   */
  dispatch(args) {
    return App.dispatch(args);
  }

  /**
   * Build the readable details of the dispatch, for the confirmation dialog, from the same
   * check the dispatch runs first. When the check refuses, return {refusal: reason}.
   *
   * :param action: The action name.
   * :param args: The action's arguments.
   * :return: Details by label, {refusal}, or {} for another action.
   */
  reviewDetails(action, args) {
    if (action !== "dispatch_demo_delivery") {
      return {};
    }
    const check = App.checkDispatch(args);
    if (!check.ok) {
      return { refusal: check.reason };
    }
    const words = App.DIALOGS[action][App.lang].labels;
    const quote = check.quote;
    const details = {
      [words.service]: App.t(args.service === "local" ? "service_local" : "service_cold"),
      [words.area]: App.lang === "zh" ? (quote.districtNameZh || quote.regionNameZh) : (quote.districtName || quote.regionName),
      [words.fee]: quote.fee === 0 ? `${App.money(0)} (${App.lang === "zh" ? "免運" : "free shipping"})` : App.money(quote.fee),
      [words.amount]: App.money(quote.orderAmount),
      [words.recipient]: check.recipientName,
    };
    if (check.warnings.length) {
      details[words.note] = App.t("warn_runner_closed", { hours: App.runnerStatus().hours });
    }
    return details;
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
   * Build a refusal: nothing changed, and the reason says what to fix.
   *
   * :param key: The key of the message in data/i18n.js.
   * :param field: The input the message is about.
   * :param params: Values for the message.
   * :return: The refusal.
   */
  static refusal(key, field, params = {}) {
    return { ok: false, reason: App.t(key, params), field: field };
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

  // ---------------------------------------------------------------------------------
  // Page start and rendering

  /**
   * Connect the controls and render the page.
   */
  start() {
    document.querySelector("#lang-toggle").addEventListener("click", () => App.setLanguage(App.lang === "en" ? "zh" : "en"));
    this.localForm.addEventListener("submit", this.onLocalQuote.bind(this));
    this.coldForm.addEventListener("submit", this.onColdQuote.bind(this));
    this.dispatchForm.addEventListener("submit", this.onDispatch.bind(this));
    this.trackForm.addEventListener("submit", this.onTrack.bind(this));
    document.querySelector("#dispatch-service").addEventListener("change", this.renderAreaOptions.bind(this));
    App.lang = App.storedLanguage();
    this.applyLanguage();
    if (typeof window !== "undefined") {
      // Deliveries dispatched from another site's chat land in storage: pick them up.
      window.addEventListener("storage", this.renderShipments.bind(this));
      setInterval(() => {
        this.renderShipments();
        this.renderRunner();
      }, 5000);
    }
  }

  /**
   * Fill every text of the page in the current language and redraw the dynamic parts.
   */
  applyLanguage() {
    if (document.documentElement) {
      document.documentElement.lang = App.lang === "zh" ? "zh-Hant" : "en";
    }
    document.title = App.lang === "zh" ? "鄉香外送 Xiangxiang Delivery · 台中外送與全台低溫宅配" : "Xiangxiang Delivery 鄉香外送與低溫宅配 · Taichung & Taiwan";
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
    document.querySelector("#partner-merchant").textContent = App.t("partner_merchant");
    document.querySelector("#cold-rule").textContent = App.t("cold_rule", {
      threshold: COLD_CHAIN.freeThreshold, fee: COLD_CHAIN.regions[0].fee, island: COLD_CHAIN.regions[1].fee,
    });
    this.renderOptions();
    this.renderRunner();
    this.renderShipments();
    this.renderQuotes();
  }

  /**
   * Show whether the local runner is on duty.
   */
  renderRunner() {
    const runner = App.runnerStatus();
    const node = document.querySelector("#runner-status");
    node.textContent = App.t(runner.onDuty ? "runner_open" : "runner_closed", { time: App.taipei().time, hours: runner.hours });
    node.setAttribute("data-open", String(runner.onDuty));
  }

  /**
   * Fill the selects in the current language, keeping what the visitor chose.
   */
  renderOptions() {
    const fill = (select, entries, labeler) => {
      const kept = select.value;
      select.replaceChildren(...entries.map(entry => {
        const option = App.element("option", labeler(entry));
        option.value = entry.id;
        return option;
      }));
      if (entries.some(entry => entry.id === kept)) {
        select.value = kept;
      }
    };
    const named = entry => App.pick(entry);
    fill(document.querySelector("#local-district"), DISTRICTS, entry => `${named(entry)} · ${App.money(entry.fee)}`);
    fill(document.querySelector("#cold-region"), COLD_CHAIN.regions, named);
    fill(document.querySelector("#cold-method"), [
      { id: "home", en: App.t("method_home"), zh: App.t("method_home") },
      { id: "store_pickup", en: App.t("method_store"), zh: App.t("method_store") },
    ], named);
    fill(document.querySelector("#dispatch-service"), [
      { id: "local", en: App.t("service_local"), zh: App.t("service_local") },
      { id: "cold_chain", en: App.t("service_cold"), zh: App.t("service_cold") },
    ], named);
    this.renderAreaOptions();
  }

  /**
   * Fill the dispatch form's area choices for the chosen service.
   */
  renderAreaOptions() {
    const select = document.querySelector("#dispatch-area");
    const entries = document.querySelector("#dispatch-service").value === "cold_chain" ? COLD_CHAIN.regions : DISTRICTS;
    const kept = select.value;
    select.replaceChildren(...entries.map(entry => {
      const option = App.element("option", App.pick(entry));
      option.value = entry.id;
      return option;
    }));
    select.value = entries.some(entry => entry.id === kept) ? kept : entries[0].id;
  }

  /**
   * Draw the latest quotes again, in the current language.
   */
  renderQuotes() {
    this.renderLocalQuote(this.latestQuote.local);
    this.renderColdQuote(this.latestQuote.cold);
  }

  /**
   * Show a local quote, or a refusal's reason.
   *
   * :param result: The quote or refusal, or null for nothing.
   */
  renderLocalQuote(result) {
    const box = document.querySelector("#local-result");
    if (result === null) {
      box.replaceChildren();
    } else if (!result.ok) {
      box.replaceChildren(App.element("p", result.reason, "warn"));
    } else {
      box.replaceChildren(App.element("p", App.t("quote_local", {
        district: App.lang === "zh" ? result.districtNameZh : result.districtName,
        fee: App.money(result.fee), minutes: result.etaMinutes, amount: App.money(result.orderAmount), total: App.money(result.total),
      })));
    }
  }

  /**
   * Show a cold-chain quote, or a refusal's reason.
   *
   * :param result: The quote or refusal, or null for nothing.
   */
  renderColdQuote(result) {
    const box = document.querySelector("#cold-result");
    if (result === null) {
      box.replaceChildren();
      return;
    }
    if (!result.ok) {
      box.replaceChildren(App.element("p", result.reason, "warn"));
      return;
    }
    const region = App.lang === "zh" ? result.regionNameZh : result.regionName;
    const days = App.t("days_range", { min: result.arrivalDays.min, max: result.arrivalDays.max });
    const hint = result.remainingForFreeShipping
      ? App.t("quote_cold_hint", { remaining: App.money(result.remainingForFreeShipping) })
      : (result.freeShipping || result.method === "store_pickup" ? "" : App.t("quote_cold_nofree"));
    const text = result.freeShipping
      ? App.t("quote_cold_free", { region: region, amount: App.money(result.orderAmount), threshold: App.money(result.freeShippingThreshold), days: days })
      : App.t("quote_cold_fee", { region: region, fee: App.money(result.fee), days: days, hint: hint });
    const line = App.element("p", text);
    if (result.freeShipping) {
      line.prepend(App.element("span", App.lang === "zh" ? "免運 " : "FREE ", "free-badge"));
    }
    box.replaceChildren(line);
  }

  /**
   * Handle the local quote form.
   *
   * :param event: The submit event.
   */
  onLocalQuote(event) {
    event.preventDefault();
    this.renderLocalQuote(this.quoteLocal({
      district: document.querySelector("#local-district").value,
      orderAmount: Number(document.querySelector("#local-amount").value || 0),
    }));
  }

  /**
   * Handle the cold-chain quote form.
   *
   * :param event: The submit event.
   */
  onColdQuote(event) {
    event.preventDefault();
    this.renderColdQuote(this.quoteCold({
      region: document.querySelector("#cold-region").value,
      orderAmount: Number(document.querySelector("#cold-amount").value || 0),
      method: document.querySelector("#cold-method").value,
    }));
  }

  /**
   * Handle the dispatch form: dispatch with what the visitor typed, or show the reason.
   * The visitor pressing the button is their confirmation.
   *
   * :param event: The submit event.
   */
  onDispatch(event) {
    event.preventDefault();
    const box = document.querySelector("#dispatch-result");
    const result = App.dispatch({
      service: document.querySelector("#dispatch-service").value,
      area: document.querySelector("#dispatch-area").value,
      orderAmount: Number(document.querySelector("#dispatch-amount").value || 0),
      recipientName: document.querySelector("#dispatch-name").value,
      address: document.querySelector("#dispatch-address").value,
      orderRef: document.querySelector("#dispatch-ref").value,
    });
    box.hidden = false;
    if (!result.ok) {
      box.replaceChildren(App.element("p", result.reason, "warn"));
      return;
    }
    this.lastDispatch = result;
    this.renderDispatch();
    this.dispatchForm.reset();
    this.renderAreaOptions();
    box.setAttribute("tabindex", "-1");
    box.focus();
  }

  /**
   * Show the latest dispatch's confirmation, in the page's language.
   */
  renderDispatch() {
    if (this.lastDispatch === null) {
      return;
    }
    const view = this.lastDispatch.shipment;
    const line = App.t("dispatch_done", {
      number: view.trackingNumber,
      service: App.t(view.service === "local" ? "service_local" : "service_cold"),
      area: App.lang === "zh" ? view.areaZh : view.area,
      fee: App.money(view.fee),
    });
    document.querySelector("#dispatch-result").replaceChildren(App.element("p", line));
  }

  /**
   * Handle the tracking form.
   *
   * :param event: The submit event.
   */
  onTrack(event) {
    event.preventDefault();
    const result = App.track(document.querySelector("#track-number").value);
    const box = document.querySelector("#track-result");
    if (!result.ok) {
      box.replaceChildren(App.element("p", result.reason, "warn"));
      return;
    }
    box.replaceChildren(this.shipmentItem(result.shipment));
  }

  /**
   * Build one shipment's list item with its stages.
   *
   * :param view: A shipment view.
   * :return: The list item.
   */
  shipmentItem(view) {
    const zh = App.lang === "zh";
    const item = App.element("li");
    item.setAttribute("data-tracking", view.trackingNumber);
    const headline = App.t("track_line", {
      number: view.trackingNumber,
      service: App.t(view.service === "local" ? "service_local" : "service_cold"),
      area: zh ? view.areaZh : view.area,
      stage: zh ? view.statusTextZh : view.statusText,
    });
    const title = App.element("strong", headline);
    const tag = App.element("span", zh ? (view.delivered ? "已送達" : "配送中") : (view.delivered ? "Delivered" : "In progress"), `tag ${view.delivered ? "delivered" : "moving"}`);
    const stages = App.element("ul", undefined, "stages");
    const current = view.stages.filter(stage => stage.done).length - 1;
    view.stages.forEach((stage, index) => {
      stages.append(App.element("li", zh ? stage.nameZh : stage.name, `${stage.done ? "done" : ""} ${index === current ? "current" : ""}`.trim()));
    });
    item.append(title, " ", tag, stages);
    return item;
  }

  /**
   * Redraw the live shipment list, newest first.
   */
  renderShipments() {
    const views = App.loadShipments().map(App.shipmentView).reverse();
    document.querySelector("#shipment-empty").hidden = views.length > 0;
    document.querySelector("#shipment-list").replaceChildren(...views.map(view => this.shipmentItem(view)));
  }
}

// Start only on the site's page. The action bridge (bridge/bridge-actions.js) imports this
// file for the rates and the shipments, in a frame that has none of the page's elements.
if (typeof document !== "undefined" && document.querySelector("#local-form")) {
  App.page = new App();
  App.page.start();
}
