// Xiangxiang Luwei's page: the menu, the filters, the cart, the checkout form and the
// demo order. The page's own buttons and form, and the assistant (site-actions.js and
// site.js), call the same methods on App.page, so both follow one set of rules.
// The menu is in data/menu.js, the shop's facts in data/store.js and the UI text in
// data/i18n.js.
import { STORE, REGIONS, MAX_CART_QUANTITY } from "./data/store.js";
import { MENU, MODES, CATEGORIES, SPICE_LEVELS, ALLERGENS } from "./data/menu.js";
import { I18N } from "./data/i18n.js";

// Menu ids that have a real photo in assets/images/<id>.jpg (sized dishes share one photo).
const PHOTOS = new Set([
  "beef-noodle",
  "tendon-noodle",
  "tripe-noodle",
  "half-tendon-half-beef-noodle",
  "tripe-beef-noodle",
  "tripe-tendon-noodle",
  "triple-beef-noodle",
  "shrimp-egg-fried-rice",
  "beef-fried-rice",
  "pork-egg-fried-rice",
  "braised-pork-rice",
  "pork-rib-crisp-noodle",
  "pork-liver-noodle",
  "wonton-noodle",
  "hot-sour-noodle",
  "sesame-paste-noodle",
  "plain-noodle-soup",
  "plain-noodle-dry",
  "pork-rib-crisp-soup",
  "pork-chop-rice",
  "pork-knuckle-rice",
  "veggie-braised-rice",
  "signature-beef-rice",
  "signature-pork-belly-rice",
  "frozen-beef-shank",
  "frozen-beef-tripe",
  "frozen-beef-tendon",
  "frozen-pork-tongue",
  "frozen-pork-tail",
  "frozen-pork-intestine",
  "frozen-pork-septum",
  "frozen-pork-small-intestine",
  "frozen-pig-ear",
  "frozen-pig-skin",
  "frozen-duck-head",
  "frozen-duck-wing",
  "frozen-duck-gizzard",
  "frozen-tofu-skin-roll",
  "frozen-large-dried-tofu",
  "frozen-thin-dried-tofu",
  "frozen-peanuts",
  "frozen-braised-eggs",
  "frozen-rice-blood-cake",
  "frozen-kelp",
]);

// Dine-in braised sides that share the matching frozen pack photo.
const PHOTO_ALIASES = new Map([
  ["dried-tofu", "frozen-large-dried-tofu"],
  ["kelp-knots", "frozen-kelp"],
  ["pig-ear", "frozen-pig-ear"],
  ["intestine", "frozen-pork-intestine"],
  ["rice-blood-cake", "frozen-rice-blood-cake"],
  ["braised-egg", "frozen-braised-eggs"],
]);

/**
 * Runs the Xiangxiang Luwei page and keeps its state in page memory.
 *
 * One instance, App.page, exists per page. Its operations check their whole input
 * first, refuse by returning {ok: false, reason, field} and change nothing then. Focus
 * moves and form resets stay in the page's own handlers, so the assistant never moves
 * focus or erases what the visitor typed.
 *
 * Prices are whole New Taiwan dollars. The shop's hours are always read in Asia/Taipei,
 * whatever time zone the visitor's device is in.
 */
export class App {
  /**
   * The menu, from data/menu.js. This is the data the assistant reads.
   */
  static MENU = MENU;

  /**
   * An order time today, as the page's time field gives it: HH:MM on a 24-hour clock.
   */
  static TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

  /**
   * The localStorage key that remembers the visitor's language.
   */
  static LANG_KEY = "xiangxiang-luwei-lang";

  /**
   * The page object that the page, site-actions.js and site.js share. Set once below.
   */
  static page = null;

  /**
   * A fixed clock for tests, as a date-time string with an offset such as
   * "2026-11-13T18:30:00+08:00", or null for the real clock.
   */
  static fixedNow = null;

  /**
   * The language of the page: "en" or "zh" (Traditional Chinese).
   */
  static lang = "en";

  /**
   * Functions to call after the language changes. site.js adds one for its own text.
   */
  static languageListeners = [];

  /**
   * Find the page's elements and start with an empty cart.
   */
  constructor() {
    // Cart: "id|spice" -> {id, spice, quantity}, in the order the lines were first added.
    this.cart = new Map();
    // Goes up on every cart change, so an order never uses a cart the visitor did not see.
    this.version = 0;
    this.latestOrder = null;
    this.orderCount = 0;
    this.filters = { mode: "dine", category: "all", beef: "any", topOnly: false, mildOnly: false, vegetarian: false, avoid: new Set() };
    // The spice level the visitor picked on each menu card, by menu id.
    this.spiceChoice = new Map();
    this.combo = null;
    this.form = document.querySelector("#checkout-form");
    this.nameField = document.querySelector("#customer-name");
    this.timeField = document.querySelector("#order-time");
    this.fulfillmentField = document.querySelector("#fulfillment");
    this.regionField = document.querySelector("#region");
    this.cartList = document.querySelector("#cart-items");
    this.confirmation = document.querySelector("#confirmation");
  }

  // ---------------------------------------------------------------------------------
  // Language

  /**
   * Translate a key into the page's language.
   *
   * :param key: The key in data/i18n.js.
   * :param params: Values for the {placeholders} in the text.
   * :return: The text, or the English text when the language has none, or the key.
   */
  static t(key, params = {}) {
    const text = I18N[App.lang][key] ?? I18N.en[key] ?? key;
    return text.replace(/\{(\w+)\}/g, (whole, name) => (name in params ? String(params[name]) : whole));
  }

  /**
   * Pick the text of a bilingual record such as {en, zh} in the page's language.
   *
   * :param record: An object with en and zh.
   * :return: The text in the page's language.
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
      const stored = globalThis.localStorage?.getItem(App.LANG_KEY);
      return stored === "zh" ? "zh" : "en";
    } catch (error) {
      // Some browsers refuse storage, for example in private windows.
      return "en";
    }
  }

  /**
   * Remember the visitor's language, when the browser allows it.
   *
   * :param lang: "en" or "zh".
   */
  static rememberLanguage(lang) {
    try {
      globalThis.localStorage?.setItem(App.LANG_KEY, lang);
    } catch (error) {
      // Not remembering is fine; the page keeps working.
    }
  }

  /**
   * Set the language of the page and redraw everything that has words in it.
   *
   * :param lang: "en" or "zh".
   * :param remember: True to keep the choice in the browser.
   */
  static setLanguage(lang, remember = true) {
    App.lang = lang === "zh" ? "zh" : "en";
    if (remember) {
      App.rememberLanguage(App.lang);
    }
    if (App.page) {
      App.page.applyLanguage();
    }
    for (const listener of App.languageListeners) {
      listener(App.lang);
    }
  }

  // ---------------------------------------------------------------------------------
  // Clock and opening hours (always Asia/Taipei)

  /**
   * Return the current time, or the fixed test clock when one is set.
   *
   * :return: The current date and time.
   */
  static now() {
    return App.fixedNow === null ? new Date() : new Date(App.fixedNow);
  }

  /**
   * Turn HH:MM into minutes after midnight.
   *
   * :param text: A time such as "17:00".
   * :return: The minutes.
   */
  static minutes(text) {
    const [hours, minutes] = text.split(":").map(Number);
    return hours * 60 + minutes;
  }

  /**
   * The English and Chinese name of a weekday.
   *
   * :param index: 0 for Sunday to 6 for Saturday.
   * :return: {en, zh}.
   */
  static weekdayNames(index) {
    // 7 January 2024 was a Sunday. Noon UTC keeps the date in every time zone.
    const date = new Date(Date.UTC(2024, 0, 7 + index, 12));
    return {
      en: new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" }).format(date),
      zh: new Intl.DateTimeFormat("zh-TW", { weekday: "long", timeZone: "UTC" }).format(date),
    };
  }

  /**
   * Read the date and time in the shop's time zone, whatever zone the device is in.
   *
   * :return: The date (YYYY-MM-DD), weekday index (0 is Sunday), HH:MM, and minutes.
   */
  static taipei() {
    const parts = {};
    const formatted = new Intl.DateTimeFormat("en-US", {
      timeZone: STORE.timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      weekday: "short",
      hourCycle: "h23",
    }).formatToParts(App.now());
    for (const part of formatted) {
      parts[part.type] = part.value;
    }
    const weekdayIndex = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday);
    const time = `${parts.hour}:${parts.minute}`;
    return {
      date: `${parts.year}-${parts.month}-${parts.day}`,
      weekdayIndex: weekdayIndex,
      time: time,
      minutes: App.minutes(time),
    };
  }

  /**
   * Work out whether the shop is open now in Taipei, and when it opens next.
   *
   * :return: {openNow, closesAt, nextOpening}. closesAt is HH:MM when open. nextOpening is
   *   {weekday, weekdayZh, time, today} when closed, with today true for later today.
   */
  static shopStatus() {
    const now = App.taipei();
    const hours = STORE.hours;
    const openToday = hours.days.includes(now.weekdayIndex);
    if (openToday) {
      const current = hours.sessions.find(session => now.minutes >= App.minutes(session.open) && now.minutes < App.minutes(session.close));
      if (current) {
        return { openNow: true, closesAt: current.close, nextOpening: null };
      }
      const later = hours.sessions.find(session => now.minutes < App.minutes(session.open));
      if (later) {
        const names = App.weekdayNames(now.weekdayIndex);
        return { openNow: false, closesAt: null, nextOpening: { weekday: names.en, weekdayZh: names.zh, time: later.open, today: true } };
      }
    }
    // Look at most a week ahead, so a shop with no open days cannot loop for ever.
    for (let offset = 1; offset <= 7; offset += 1) {
      const index = (now.weekdayIndex + offset) % 7;
      if (hours.days.includes(index)) {
        const names = App.weekdayNames(index);
        return {
          openNow: false,
          closesAt: null,
          nextOpening: { weekday: names.en, weekdayZh: names.zh, time: hours.sessions[0].open, today: false },
        };
      }
    }
    return { openNow: false, closesAt: null, nextOpening: null };
  }

  /**
   * Describe today in the shop's time zone, worked out from the clock each time, since
   * the page may stay open past midnight.
   *
   * :return: The date, weekday, HH:MM time, time zone and whether the shop is open now.
   */
  static today() {
    const now = App.taipei();
    const names = App.weekdayNames(now.weekdayIndex);
    const status = App.shopStatus();
    return {
      date: now.date,
      weekday: names.en,
      weekdayZh: names.zh,
      time: now.time,
      timezone: STORE.timezone,
      openNow: status.openNow,
      closesAt: status.closesAt,
      nextOpening: status.nextOpening,
    };
  }

  /**
   * The serving times as text, such as "10:00–13:30, 16:30–20:30".
   *
   * :return: The text.
   */
  static sessionsText() {
    return STORE.hours.sessions.map(session => `${session.open}–${session.close}`).join(", ");
  }

  /**
   * Describe the opening hours as data and as text in both languages.
   *
   * :return: The days, hours, time zone and the text in English and Chinese.
   */
  static hoursState() {
    const hours = STORE.hours;
    const week = [1, 2, 3, 4, 5, 6, 0];
    const text = {};
    const open = week.filter(day => hours.days.includes(day));
    const closed = week.filter(day => !hours.days.includes(day));
    for (const lang of ["en", "zh"]) {
      const names = day => App.weekdayNames(day)[lang];
      const joiner = lang === "zh" ? "、" : ", ";
      const runs = [];
      for (const day of week) {
        if (!hours.days.includes(day)) {
          continue;
        }
        const last = runs[runs.length - 1];
        if (last && week.indexOf(day) === week.indexOf(last[last.length - 1]) + 1) {
          last.push(day);
        } else {
          runs.push([day]);
        }
      }
      const rangeText = runs.map(run => {
        if (run.length === 1) {
          return names(run[0]);
        }
        return I18N[lang].day_range.replace("{from}", names(run[0])).replace("{to}", names(run[run.length - 1]));
      }).join(joiner);
      const params = { days: rangeText, times: App.sessionsText(), closed: closed.map(names).join(joiner) };
      const template = closed.length ? I18N[lang].hours_text : I18N[lang].hours_all_week;
      text[lang] = template.replace(/\{(\w+)\}/g, (whole, name) => params[name]);
    }
    return {
      timezone: STORE.timezone,
      openDays: open.map(day => App.weekdayNames(day).en),
      closedDays: closed.map(day => App.weekdayNames(day).en),
      sessions: hours.sessions.map(session => ({ ...session })),
      open: hours.sessions[0].open,
      close: hours.sessions[hours.sessions.length - 1].close,
      text: text,
    };
  }

  // ---------------------------------------------------------------------------------
  // Menu data helpers

  /**
   * Format whole New Taiwan dollars as the page shows them, such as "NT$45".
   *
   * :param amount: The amount in NT$.
   * :return: The text.
   */
  static money(amount) {
    return `${STORE.currencySymbol}${amount}`;
  }

  /**
   * Find a menu item by id.
   *
   * :param id: The menu id.
   * :return: The menu item, or null when no item has that id.
   */
  static findItem(id) {
    for (const item of App.MENU) {
      if (item.id === id) {
        return item;
      }
    }
    return null;
  }

  /**
   * Find an entry of a list such as CATEGORIES by id.
   *
   * :param list: The list.
   * :param id: The id.
   * :return: The entry, or undefined.
   */
  static entry(list, id) {
    return list.find(candidate => candidate.id === id);
  }

  /**
   * Build a refusal: nothing changed, and the reason says what to fix.
   *
   * :param key: The key in data/i18n.js of the message for the visitor.
   * :param field: The input the message is about.
   * :param params: Values for the message.
   * :return: The refusal.
   */
  static refusal(key, field, params = {}) {
    return {
      ok: false,
      reason: App.t(key, params),
      field: field,
    };
  }

  /**
   * Create an element with optional text and class. textContent keeps visitor input as data.
   *
   * :param tag: The tag name.
   * :param text: The text, or undefined for none.
   * :param className: The class, or undefined for none.
   * :return: The new element.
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
   * Create a button with an accessible label.
   *
   * :param text: The visible text.
   * :param label: The aria-label.
   * :param handler: The click handler.
   * :return: The new button.
   */
  static button(text, label, handler) {
    const node = App.element("button", text);
    node.type = "button";
    node.setAttribute("aria-label", label);
    node.addEventListener("click", handler);
    return node;
  }

  /**
   * List the menu ids, for the assistant's action schemas.
   *
   * :return: The ids in menu order.
   */
  catalogIds() {
    return App.MENU.map(item => item.id);
  }

  /**
   * List the spice level ids, mildest first, for the assistant's action schemas.
   *
   * :return: The ids.
   */
  spiceIds() {
    return SPICE_LEVELS.map(level => level.id);
  }

  /**
   * List the allergen ids, for the assistant's action schemas.
   *
   * :return: The ids.
   */
  allergenIds() {
    return ALLERGENS.map(allergen => allergen.id);
  }

  /**
   * List the category ids, for the assistant's action schemas.
   *
   * :return: The ids.
   */
  categoryIds() {
    return CATEGORIES.map(category => category.id);
  }

  /**
   * Describe one menu item for the assistant, with both names.
   *
   * :param item: The menu item.
   * :return: The item as plain JSON.
   */
  static itemState(item) {
    return {
      id: item.id,
      mode: item.mode,
      name: item.en,
      nameZh: item.zh,
      price: item.price,
      category: item.category,
      size: item.size,
      spiceOptions: [...item.spice],
      allergens: [...item.allergens],
      vegetarian: item.vegetarian,
      containsBeef: item.beef,
      beefFree: !item.beef,
      popularTop: item.top,
      weight: item.weight ? item.weight.en : undefined,
      weightZh: item.weight ? item.weight.zh : undefined,
    };
  }

  /**
   * Describe the menu with prices in NT$.
   *
   * :return: One entry per menu item.
   */
  static menuState() {
    return App.MENU.map(App.itemState);
  }

  /**
   * Describe the lists that the menu's ids refer to, with both names.
   *
   * :return: The categories, spice levels and allergens.
   */
  static legendState() {
    const names = list => list.map(entry => ({ id: entry.id, name: entry.en, nameZh: entry.zh }));
    return {
      modes: names(MODES),
      fulfillments: [
        { id: "pickup", name: "Pickup at the shop (hot food)", nameZh: "到店自取（熱食）" },
        { id: "local_delivery", name: "Local Taichung runner delivery (hot food, quoted by delivery_service)", nameZh: "台中在地即時外送（熱食，由 delivery_service 報價）" },
        { id: "cold_chain", name: "Taiwan cold-chain frozen shipping (frozen packs only, quoted by delivery_service)", nameZh: "全台低溫冷凍宅配（僅冷凍品項，由 delivery_service 報價）" },
      ],
      regions: {
        local_delivery: REGIONS.local_delivery.map(entry => ({ id: entry.id, name: entry.en, nameZh: entry.zh })),
        cold_chain: REGIONS.cold_chain.map(entry => ({ id: entry.id, name: entry.en, nameZh: entry.zh })),
      },
      categories: CATEGORIES.map(entry => ({ id: entry.id, mode: entry.mode, name: entry.en, nameZh: entry.zh })),
      spiceLevels: names(SPICE_LEVELS),
      allergens: names(ALLERGENS),
    };
  }

  /**
   * Describe the shop's facts in both languages, from data/store.js.
   *
   * :return: Name, place, hours, allergen note, demo note and the currency.
   */
  static shopFacts() {
    return {
      name: STORE.name.en,
      nameZh: STORE.name.zh,
      established: STORE.established,
      tagline: STORE.tagline,
      story: STORE.story,
      district: STORE.district,
      city: STORE.city,
      address: STORE.address,
      phone: STORE.phone,
      frozenDelivery: {
        freeShippingThreshold: STORE.frozen.freeShippingThreshold,
        belowThresholdFee: STORE.frozen.belowThresholdFee,
        freeShippingNote: "Free cold-chain shipping on the main island from NT$1,200 of frozen packs; below that the fee is NT$160. Outlying islands and local delivery are quoted by the delivery partner site.",
        arrival: STORE.frozen.arrivalDays,
        howToEat: STORE.frozen.howToEat,
      },
      partners: STORE.partners,
      currency: STORE.currency,
      hours: App.hoursState(),
      brineAllergens: [...STORE.brineAllergens],
      brineNote: STORE.brineNote,
      fulfillment: "Hot food: pickup or local Taichung delivery. Frozen packs: cold-chain shipping across Taiwan.",
      payment: "None: this is a demo and takes no payment.",
      demo: STORE.demo,
      demoNote: STORE.demoNote,
    };
  }

  /**
   * Find menu items that fit the given filters. The page's filters and the assistant's
   * find_menu_items action both use it.
   *
   * :param filters: mode ("dine" or "frozen"), beef ("free" or "only"), topOnly, category (id), vegetarian (true to keep vegetarian items only),
   *   mildOnly (true to keep items that can be had not spicy or mild), excludeAllergens
   *   (ids) and maxPrice (NT$). Every filter is optional.
   * :return: The matching menu items, in menu order.
   */
  static filterItems(filters = {}) {
    const avoid = filters.excludeAllergens || [];
    return App.MENU.filter(item => {
      if (filters.mode && item.mode !== filters.mode) {
        return false;
      }
      if (filters.category && item.category !== filters.category) {
        return false;
      }
      if (filters.beef === "free" && item.beef) {
        return false;
      }
      if (filters.beef === "only" && !item.beef) {
        return false;
      }
      if (filters.topOnly && !item.top) {
        return false;
      }
      if (filters.vegetarian && !item.vegetarian) {
        return false;
      }
      if (filters.mildOnly && !item.spice.some(level => level === "none" || level === "mild")) {
        return false;
      }
      if (avoid.some(allergen => item.allergens.includes(allergen))) {
        return false;
      }
      return !(Number.isInteger(filters.maxPrice) && item.price > filters.maxPrice);
    });
  }

  /**
   * Pick the spice level to give an item when the visitor wants at most a level: that
   * level when the item has it, else the hottest the item has below it.
   *
   * :param item: The menu item.
   * :param wanted: The hottest level the visitor wants.
   * :return: The spice level id, or null when the item has no level that mild.
   */
  static spiceFor(item, wanted) {
    const order = SPICE_LEVELS.map(level => level.id);
    const limit = order.indexOf(wanted);
    let best = null;
    for (const level of item.spice) {
      const position = order.indexOf(level);
      if (position <= limit && (best === null || position > order.indexOf(best))) {
        best = level;
      }
    }
    return best;
  }

  /**
   * Suggest a combination within a budget, one of each item, spreading over the
   * categories. It changes nothing: no cart, no order.
   *
   * :param args: budget (whole NT$), spice (the hottest level wanted, default "none"),
   *   vegetarian, excludeAllergens and categories (ids to draw from; default all).
   * :return: {ok: true, items, total, budget, leftover}, or a refusal.
   */
  static recommend(args) {
    if (!Number.isInteger(args.budget) || args.budget < 1) {
      return App.refusal("r_budget", "budget");
    }
    const wanted = args.spice || "none";
    const mode = args.mode || "dine";
    const pool = App.filterItems({
      mode: mode,
      beef: args.beef,
      vegetarian: args.vegetarian,
      excludeAllergens: args.excludeAllergens,
    }).filter(item => (!args.categories || args.categories.includes(item.category)) && App.spiceFor(item, wanted) !== null);
    // Take one item from each category in turn, so the combo is varied, until none fits.
    const queues = CATEGORIES.filter(category => category.mode === mode).map(category => pool.filter(item => item.category === category.id)).filter(queue => queue.length);
    const picked = [];
    let left = args.budget;
    let added = true;
    while (added) {
      added = false;
      for (const queue of queues) {
        const index = queue.findIndex(item => item.price <= left);
        if (index !== -1) {
          const [item] = queue.splice(index, 1);
          picked.push({ item: item, spice: App.spiceFor(item, wanted) });
          left -= item.price;
          added = true;
        }
      }
    }
    if (!picked.length) {
      return App.refusal("r_no_combo", "budget");
    }
    const items = picked.map(entry => App.lineFor(entry.item, entry.spice, 1));
    return {
      ok: true,
      items: items,
      total: args.budget - left,
      totalText: App.money(args.budget - left),
      budget: args.budget,
      leftover: left,
      mode: mode,
    };
  }

  /**
   * Describe one line of the cart or an order.
   *
   * :param item: The menu item.
   * :param spice: The spice level id.
   * :param quantity: How many.
   * :return: The line, with both names, the spice level, the unit price and the line total.
   */
  static lineFor(item, spice, quantity) {
    const level = App.entry(SPICE_LEVELS, spice);
    const frozen = item.mode === "frozen";
    return {
      id: item.id,
      mode: item.mode,
      name: item.en,
      nameZh: item.zh,
      spice: spice,
      spiceName: frozen ? "Frozen pack" : level.en,
      spiceNameZh: frozen ? "冷凍包" : level.zh,
      containsBeef: item.beef,
      quantity: quantity,
      unitPrice: item.price,
      lineTotal: item.price * quantity,
    };
  }

  // ---------------------------------------------------------------------------------
  // Page start and rendering

  /**
   * Connect the controls and render the whole page.
   */
  start() {
    this.form.addEventListener("input", this.clearMessage.bind(this));
    this.form.addEventListener("submit", this.onSubmit.bind(this));
    document.querySelector("#lang-toggle").addEventListener("click", this.toggleLanguage.bind(this));
    document.querySelector("#filter-category").addEventListener("change", this.onFilters.bind(this));
    document.querySelector("#filter-mild").addEventListener("change", this.onFilters.bind(this));
    document.querySelector("#filter-veg").addEventListener("change", this.onFilters.bind(this));
    document.querySelector("#filter-reset").addEventListener("click", this.resetFilters.bind(this));
    document.querySelector("#filter-beef").addEventListener("change", this.onFilters.bind(this));
    document.querySelector("#filter-top").addEventListener("change", this.onFilters.bind(this));
    for (const button of document.querySelectorAll(".mode-tab")) {
      button.addEventListener("click", () => this.setMode(button.getAttribute("data-mode")));
    }
    for (const [id, mode] of [["#go-dine", "dine"], ["#go-frozen", "frozen"]]) {
      document.querySelector(id).addEventListener("click", () => this.setMode(mode));
    }
    this.fulfillmentField.addEventListener("change", this.renderCheckoutFields.bind(this));
    document.querySelector("#combo-suggest").addEventListener("click", this.suggestCombo.bind(this));
    this.renderAllergenFilters();
    App.lang = App.storedLanguage();
    this.applyLanguage();
    // Keep "open now" right while the page stays open. Tests have no window.
    if (typeof window !== "undefined") {
      setInterval(this.renderStatus.bind(this), 30000);
    }
  }

  /**
   * Switch between English and Traditional Chinese.
   */
  toggleLanguage() {
    App.setLanguage(App.lang === "en" ? "zh" : "en");
  }

  /**
   * Fill every text of the page in the current language and redraw the dynamic parts.
   */
  applyLanguage() {
    if (document.documentElement) {
      document.documentElement.lang = App.lang === "zh" ? "zh-Hant" : "en";
    }
    document.title = App.lang === "zh"
      ? "鄉香滷味小吃 Xiangxiang Luwei · 1981 台中東海商圈"
      : "Xiangxiang Luwei 鄉香滷味小吃 · Est. 1981 Taichung braised food";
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
    document.querySelector("#demo-note").textContent = App.pick(STORE.demoNote);
    document.querySelector("#kitchen-note").textContent = App.pick(STORE.brineNote);
    this.renderModeTabs();
    this.renderFilterControls();
    this.renderMenu();
    this.renderCart();
    this.renderPartners();
    this.renderCombo();
    this.renderStatus();
    this.renderVisit();
    this.renderConfirmation();
  }

  /**
   * Show whether the shop is open now, in Taipei time.
   */
  renderStatus() {
    const today = App.today();
    const open = document.querySelector("#open-status");
    open.textContent = App.t(today.openNow ? "open_now" : "closed_now", { time: today.time });
    open.setAttribute("data-open", String(today.openNow));
    document.querySelector("#open-now-text").textContent = this.statusDetail(today);
  }

  /**
   * Say when the shop closes or opens next.
   *
   * :param today: The result of App.today().
   * :return: The sentence in the page's language.
   */
  statusDetail(today) {
    if (today.openNow) {
      return App.t("closes_at", { time: today.closesAt });
    }
    const next = today.nextOpening;
    if (!next) {
      return "";
    }
    if (next.today) {
      return App.t("open_later_today", { time: next.time });
    }
    return App.t("open_next", { day: App.lang === "zh" ? next.weekdayZh : next.weekday, time: next.time });
  }

  /**
   * Fill the address, phone and hours.
   */
  renderVisit() {
    const phone = STORE.phone === null ? App.t("phone_none") : STORE.phone;
    document.querySelector("#visit-note").textContent =
      App.t("visit_note", { address: App.pick(STORE.address), phone: phone });
    document.querySelector("#opening-hours").textContent = App.hoursState().text[App.lang];
    document.querySelector("#story-text").textContent = App.pick(STORE.story);
  }

  /**
   * Name a menu item in the page's language, first, and in the other language second.
   *
   * :param item: The menu item.
   * :return: {main, other}.
   */
  static names(item) {
    return App.lang === "zh" ? { main: item.zh, other: item.en } : { main: item.en, other: item.zh };
  }

  /**
   * Name a menu item, a spice level and a category in the page's language.
   *
   * :param record: A menu item or an entry of CATEGORIES, SPICE_LEVELS or ALLERGENS.
   * :return: The name.
   */
  static label(record) {
    return App.pick(record);
  }

  /**
   * Build the allergen check boxes once. Their state survives a language change.
   */
  renderAllergenFilters() {
    const list = document.querySelector("#allergen-filters");
    const boxes = [];
    for (const allergen of ALLERGENS) {
      const label = App.element("label", undefined, "check");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.value = allergen.id;
      box.addEventListener("change", this.onFilters.bind(this));
      const text = App.element("span", allergen.en);
      text.setAttribute("data-allergen", allergen.id);
      label.append(box, text);
      boxes.push(label);
    }
    list.replaceChildren(...boxes);
    this.allergenBoxes = boxes;
  }

  /**
   * Fill the category and spice selects and the allergen names in the current language.
   */
  renderFilterControls() {
    const category = document.querySelector("#filter-category");
    const options = [];
    const inMode = CATEGORIES.filter(entry => entry.mode === this.filters.mode);
    for (const entry of [{ id: "all", en: I18N.en.filter_all, zh: I18N.zh.filter_all }, ...inMode]) {
      const option = App.element("option", App.label(entry));
      option.value = entry.id;
      options.push(option);
    }
    category.replaceChildren(...options);
    category.value = this.filters.category;
    const beef = document.querySelector("#filter-beef");
    beef.replaceChildren(...[["any", "beef_any"], ["free", "beef_free_option"], ["only", "beef_only_option"]].map(([value, key]) => {
      const option = App.element("option", App.t(key));
      option.value = value;
      return option;
    }));
    beef.value = this.filters.beef;
    const spice = document.querySelector("#combo-spice");
    const kept = spice.value || "none";
    spice.replaceChildren(...SPICE_LEVELS.map(level => {
      const option = App.element("option", App.label(level));
      option.value = level.id;
      return option;
    }));
    spice.value = kept;
    for (const label of this.allergenBoxes) {
      const text = label.children[1];
      text.textContent = App.label(App.entry(ALLERGENS, text.getAttribute("data-allergen")));
    }
  }

  /**
   * Switch between the hot-food menu and the frozen delivery menu.
   *
   * :param mode: "dine" or "frozen".
   * :return: {ok: true, mode} or a refusal.
   */
  setMode(mode) {
    if (!MODES.some(entry => entry.id === mode)) {
      return App.refusal("r_mode", "mode");
    }
    this.filters.mode = mode;
    this.filters.category = "all";
    this.renderModeTabs();
    this.renderFilterControls();
    this.renderMenu();
    this.renderShipping();
    return { ok: true, mode: mode };
  }

  /**
   * Mark the active mode tab and say what it shows.
   */
  renderModeTabs() {
    for (const button of document.querySelectorAll(".mode-tab")) {
      const mode = button.getAttribute("data-mode");
      button.textContent = App.label(App.entry(MODES, mode));
      button.setAttribute("aria-pressed", String(mode === this.filters.mode));
    }
    document.querySelector("#mode-note").textContent = App.t(this.filters.mode === "frozen" ? "mode_note_frozen" : "mode_note_dine");
  }

  /**
   * Show the partner delivery and merchant sites, for judges testing locally.
   */
  renderPartners() {
    const delivery = document.querySelector("#partner-delivery");
    const merchant = document.querySelector("#partner-merchant");
    delivery.href = STORE.partners.delivery;
    merchant.href = STORE.partners.merchant;
    delivery.textContent = App.t("partner_delivery");
    merchant.textContent = App.t("partner_merchant");
    document.querySelector("#partner-note").textContent = App.t("partner_note");
  }

  /**
   * Show the free-shipping progress for the frozen packs in the cart.
   */
  renderShipping() {
    const box = document.querySelector("#ship-progress");
    const cart = this.cartState();
    box.hidden = cart.frozenSubtotal === 0 && this.filters.mode !== "frozen";
    const bar = document.querySelector("#ship-bar");
    bar.style.width = `${cart.freeShipping.percent}%`;
    bar.setAttribute("data-percent", String(cart.freeShipping.percent));
    document.querySelector("#ship-text").textContent = cart.freeShipping.qualifies
      ? App.t("ship_free", { subtotal: App.money(cart.frozenSubtotal) })
      : App.t("ship_more", { remaining: App.money(cart.freeShipping.remaining), fee: App.money(cart.freeShipping.belowThresholdFee) });
  }

  /**
   * Fill the fulfillment and region choices for what is in the cart.
   */
  renderCheckoutFields() {
    const frozen = this.subtotalFor("frozen") > 0;
    const allowed = frozen ? ["cold_chain"] : ["pickup", "local_delivery"];
    const names = { pickup: "ful_pickup", local_delivery: "ful_local", cold_chain: "ful_cold" };
    const kept = allowed.includes(this.fulfillmentField.value) ? this.fulfillmentField.value : allowed[0];
    this.fulfillmentField.replaceChildren(...allowed.map(id => {
      const option = App.element("option", App.t(names[id]));
      option.value = id;
      return option;
    }));
    this.fulfillmentField.value = kept;
    const regions = REGIONS[kept] || [];
    const keptRegion = this.regionField.value;
    this.regionField.replaceChildren(...regions.map(entry => {
      const option = App.element("option", App.label(entry));
      option.value = entry.id;
      return option;
    }));
    this.regionField.value = regions.some(entry => entry.id === keptRegion) ? keptRegion : (regions[0] ? regions[0].id : "");
    document.querySelector("#region-wrap").hidden = kept === "pickup";
    document.querySelector("#time-wrap").hidden = kept === "cold_chain";
  }

  /**
   * Read the filter controls into this.filters and redraw the menu.
   */
  onFilters() {
    this.filters.category = document.querySelector("#filter-category").value || "all";
    this.filters.beef = document.querySelector("#filter-beef").value || "any";
    this.filters.topOnly = document.querySelector("#filter-top").checked;
    this.filters.mildOnly = document.querySelector("#filter-mild").checked;
    this.filters.vegetarian = document.querySelector("#filter-veg").checked;
    this.filters.avoid = new Set(this.allergenBoxes.map(label => label.children[0]).filter(box => box.checked).map(box => box.value));
    this.renderMenu();
  }

  /**
   * Clear every filter, but stay in the same mode.
   */
  resetFilters() {
    document.querySelector("#filter-category").value = "all";
    document.querySelector("#filter-beef").value = "any";
    document.querySelector("#filter-top").checked = false;
    document.querySelector("#filter-mild").checked = false;
    document.querySelector("#filter-veg").checked = false;
    for (const label of this.allergenBoxes) {
      label.children[0].checked = false;
    }
    this.onFilters();
  }

  /**
   * Give the filters in the form that find_menu_items and filterItems take.
   *
   * :return: The filters.
   */
  menuFilters() {
    return {
      mode: this.filters.mode,
      category: this.filters.category === "all" ? undefined : this.filters.category,
      beef: this.filters.beef === "any" ? undefined : this.filters.beef,
      topOnly: this.filters.topOnly,
      mildOnly: this.filters.mildOnly,
      vegetarian: this.filters.vegetarian,
      excludeAllergens: [...this.filters.avoid],
    };
  }

  /**
   * List the spice levels the page offers on an item, fewer when "not spicy" is ticked.
   *
   * :param item: The menu item.
   * :return: The spice level ids.
   */
  spiceChoicesFor(item) {
    if (!this.filters.mildOnly) {
      return item.spice;
    }
    return item.spice.filter(level => level === "none" || level === "mild");
  }

  /**
   * Render one article per shown menu item, each with its spice select and Add button.
   */
  renderMenu() {
    const shown = App.filterItems(this.menuFilters());
    const cards = shown.map(this.renderCard.bind(this));
    if (!cards.length) {
      cards.push(App.element("p", App.t("filter_none"), "empty-menu"));
    }
    document.querySelector("#menu-items").replaceChildren(...cards);
    document.querySelector("#filter-count").textContent =
      App.t("filter_count", { shown: shown.length, total: App.MENU.filter(item => item.mode === this.filters.mode).length });
    this.renderChips();
    this.renderTopStrip();
  }

  /**
   * Tell which photo a menu item has. Sized dishes share one photo ("-s" and "-l").
   *
   * :param item: The menu item.
   * :return: The photo path, or null when the shop has no photo of that dish.
   */
  static photoFor(item) {
    const base = item.id.replace(/-(s|l)$/, "");
    const photoId = PHOTO_ALIASES.get(base) ?? base;
    return PHOTOS.has(photoId) ? `assets/images/${photoId}.jpg` : null;
  }

  /**
   * Build the photo frame of a card: the dish photo, or a quiet tile with the dish's name.
   *
   * :param item: The menu item.
   * :param names: The item's names from App.names().
   * :return: The frame element.
   */
  static mediaFor(item, names) {
    const media = App.element("div", undefined, "item-media");
    const photo = App.photoFor(item);
    if (photo) {
      const img = App.element("img");
      img.setAttribute("src", photo);
      img.setAttribute("alt", "");
      img.setAttribute("width", "400");
      img.setAttribute("height", "300");
      img.setAttribute("loading", "lazy");
      img.setAttribute("decoding", "async");
      media.append(img);
    } else {
      media.className = "item-media no-photo";
      const mark = App.element("span", item.zh.replace(/（.*$/, "").slice(0, 4), "tile-name");
      mark.setAttribute("aria-hidden", "true");
      media.append(mark);
    }
    return media;
  }

  /**
   * Draw the category chips above the menu. They drive the Category filter.
   */
  renderChips() {
    const box = document.querySelector("#cat-chips");
    if (!box) {
      return;
    }
    const entries = [{ id: "all", en: I18N.en.filter_all, zh: I18N.zh.filter_all },
      ...CATEGORIES.filter(entry => entry.mode === this.filters.mode)];
    box.replaceChildren(...entries.map(entry => {
      const chip = App.element("button", App.label(entry), "cat-chip");
      chip.type = "button";
      chip.setAttribute("aria-pressed", String(entry.id === this.filters.category));
      chip.addEventListener("click", () => {
        document.querySelector("#filter-category").value = entry.id;
        this.onFilters();
      });
      return chip;
    }));
  }

  /**
   * Draw the "Popular" photo strip for the current mode.
   */
  renderTopStrip() {
    const strip = document.querySelector("#top-strip");
    if (!strip) {
      return;
    }
    const seen = new Set();
    const picks = [];
    for (const item of App.MENU) {
      const base = item.id.replace(/-(s|l)$/, "");
      if (item.mode !== this.filters.mode || !item.top || seen.has(base) || !App.photoFor(item)) {
        continue;
      }
      seen.add(base);
      picks.push(item);
    }
    // Round-robin across categories, so the strip is not ten bowls of the same soup.
    const rank = new Map();
    const ordered = picks
      .map(item => {
        const n = rank.get(item.category) || 0;
        rank.set(item.category, n + 1);
        return { item, n };
      })
      .sort((a, b) => a.n - b.n)
      .map(entry => entry.item);
    const cards = ordered.slice(0, 10).map((item, index) => {
      const names = App.names(item);
      const card = App.element("article", undefined, "top-card");
      const media = App.mediaFor(item, names);
      media.append(App.element("span", `TOP ${index + 1}`, "top-rank"));
      const body = App.element("div", undefined, "top-body");
      const title = names.main.replace(/\s*[（(].*$/, "");
      body.append(App.element("h4", title), App.element("p", App.money(item.price), "top-price"));
      card.append(media, body);
      return card;
    });
    strip.replaceChildren(...cards);
    document.querySelector("#top-section").hidden = cards.length === 0;
  }

  /**
   * Build one menu card.
   *
   * :param item: The menu item.
   * :return: The article.
   */
  renderCard(item) {
    const names = App.names(item);
    const article = App.element("article", undefined, `menu-item cat-${item.category}`);
    const media = App.mediaFor(item, names);
    if (item.top) {
      media.append(App.element("span", App.t("top_badge"), "photo-badge"));
    }
    const body = App.element("div", undefined, "item-body");
    const heading = App.element("div", undefined, "item-heading");
    heading.append(App.element("h3", names.main), App.element("strong", App.money(item.price)));
    const tags = App.element("p", undefined, "item-tags");
    if (names.other) {
      tags.append(App.element("span", names.other, "item-other"));
    }
    tags.append(App.element("span", item.beef ? App.t("contains_beef") : App.t("beef_free"), item.beef ? "tag beef" : "tag nobeef"));
    if (item.vegetarian) {
      tags.append(App.element("span", App.t("vegetarian"), "tag veg"));
    }
    if (item.mode === "frozen") {
      tags.append(App.element("span", App.t("frozen_badge"), "tag frozen"));
    }
    const allergens = item.allergens.map(id => App.label(App.entry(ALLERGENS, id))).join(App.lang === "zh" ? "、" : ", ");
    const allergenText = item.allergens.length ? App.t("allergens_label", { list: allergens }) : App.t("allergens_none");
    const actions = App.element("div", undefined, "item-actions");
    const choices = this.spiceChoicesFor(item);
    let chosen = this.spiceChoice.get(item.id);
    if (!choices.includes(chosen)) {
      chosen = choices[0];
      this.spiceChoice.set(item.id, chosen);
    }
    const frozenItem = item.mode === "frozen";
    const label = App.element("label", App.t("spice_label"), "spice-label");
    label.setAttribute("for", `spice-${item.id}`);
    const select = App.element("select");
    select.id = `spice-${item.id}`;
    select.replaceChildren(...choices.map(level => {
      const option = App.element("option", App.label(App.entry(SPICE_LEVELS, level)));
      option.value = level;
      return option;
    }));
    select.value = chosen;
    select.addEventListener("change", () => this.spiceChoice.set(item.id, select.value));
    const add = App.button(App.t("add_to_cart"), "", () => this.addFromCard(item.id));
    add.setAttribute("aria-label", App.t("add_aria", { name: names.main, spice: App.label(App.entry(SPICE_LEVELS, chosen)) }));
    select.addEventListener("change", () => add.setAttribute("aria-label",
      App.t("add_aria", { name: names.main, spice: App.label(App.entry(SPICE_LEVELS, select.value)) })));
    if (frozenItem) {
      actions.append(add);
    } else {
      actions.append(label, select, add);
    }
    const notes = [App.element("p", allergenText, "demo-note")];
    if (frozenItem) {
      notes.unshift(App.element("p", App.t("weight_label", { weight: App.pick(item.weight) }), "demo-note"));
    }
    body.append(heading, tags, ...notes, actions);
    article.append(media, body);
    return article;
  }

  /**
   * Handle a menu card's Add to cart button, with the spice level on the card.
   *
   * :param id: The menu id.
   */
  addFromCard(id) {
    this.addItem(id, this.spiceChoice.get(id), 1);
  }

  /**
   * Show the suggested combo, or nothing when there is none.
   */
  renderCombo() {
    const box = document.querySelector("#combo-result");
    if (this.combo === null) {
      box.replaceChildren();
      return;
    }
    if (!this.combo.ok) {
      box.replaceChildren(App.element("p", this.combo.reason));
      return;
    }
    const list = App.element("ul", undefined, "combo-list");
    for (const line of this.combo.items) {
      list.append(App.element("li", `${this.lineText(line)} — ${App.money(line.lineTotal)}`));
    }
    const summary = App.element("p", App.t("combo_total", {
      total: App.money(this.combo.total),
      budget: App.money(this.combo.budget),
      left: App.money(this.combo.leftover),
    }));
    const add = App.element("button", App.t("combo_add"));
    add.type = "button";
    add.addEventListener("click", this.addCombo.bind(this));
    box.replaceChildren(list, summary, add);
  }

  /**
   * Handle the Suggest a combo button.
   */
  suggestCombo() {
    const budget = Number(document.querySelector("#combo-budget").value);
    let spice = document.querySelector("#combo-spice").value || "none";
    if (this.filters.mildOnly && SPICE_LEVELS.findIndex(level => level.id === spice) > 1) {
      spice = "mild";
    }
    this.combo = this.recommendCombo({
      budget: budget,
      spice: spice,
      mode: this.filters.mode,
      beef: this.filters.beef === "any" ? undefined : this.filters.beef,
      vegetarian: this.filters.vegetarian,
      excludeAllergens: [...this.filters.avoid],
    });
    this.renderCombo();
  }

  /**
   * Suggest a combo within a budget. It does not touch the cart. The assistant's
   * recommend_combo action and the page's Suggest button both call it.
   *
   * :param args: The arguments of App.recommend().
   * :return: The suggestion, or a refusal.
   */
  recommendCombo(args) {
    return App.recommend(args);
  }

  /**
   * Add the suggested combo to the cart, on top of what is in it.
   */
  addCombo() {
    if (this.combo === null || !this.combo.ok) {
      return;
    }
    const lines = this.combo.items.map(line => ({
      id: line.id,
      spice: line.spice,
      quantity: (this.cart.get(App.lineKey(line.id, line.spice))?.quantity || 0) + line.quantity,
    }));
    const result = this.setQuantities(lines);
    if (result.ok) {
      document.querySelector("#cart-status").textContent = App.t("combo_added");
    }
  }

  // ---------------------------------------------------------------------------------
  // State for the assistant

  /**
   * Read the page's data and state for the assistant: the clock in Taipei, the menu, the
   * shop's facts, the cart with its version and the latest demo order in this tab.
   *
   * :return: The state as plain JSON, with copies rather than live objects.
   */
  getState() {
    return {
      language: App.lang,
      activeMode: this.filters.mode,
      today: App.today(),
      shop: App.shopFacts(),
      legend: App.legendState(),
      menu: App.menuState(),
      cart: this.cartState(),
      latestOrder: this.latestOrder === null ? null : JSON.parse(JSON.stringify(this.latestOrder)),
    };
  }

  /**
   * Find menu items with the same filters as the page's filter controls.
   *
   * :param filters: The filters of App.filterItems().
   * :return: {ok: true, count, items}.
   */
  findItems(filters) {
    const items = App.filterItems(filters);
    return {
      ok: true,
      count: items.length,
      items: items.map(App.itemState),
    };
  }

  /**
   * Make the key of a cart line.
   *
   * :param id: The menu id.
   * :param spice: The spice level id.
   * :return: The key.
   */
  static lineKey(id, spice) {
    return `${id}|${spice}`;
  }

  /**
   * Add up the cart.
   *
   * :return: The total in NT$.
   */
  cartTotal() {
    let total = 0;
    for (const line of this.cart.values()) {
      total += App.findItem(line.id).price * line.quantity;
    }
    return total;
  }

  /**
   * Describe the cart: its version, each line and the total.
   *
   * :return: The cart as plain JSON.
   */
  cartState() {
    const frozenSubtotal = this.subtotalFor("frozen");
    const threshold = STORE.frozen.freeShippingThreshold;
    return {
      version: this.version,
      items: this.cartLines(),
      total: this.cartTotal(),
      totalText: App.money(this.cartTotal()),
      hotFoodSubtotal: this.subtotalFor("dine"),
      frozenSubtotal: frozenSubtotal,
      freeShipping: {
        threshold: threshold,
        remaining: Math.max(0, threshold - frozenSubtotal),
        qualifies: frozenSubtotal >= threshold,
        percent: Math.min(100, Math.floor((frozenSubtotal / threshold) * 100)),
        belowThresholdFee: STORE.frozen.belowThresholdFee,
      },
    };
  }

  /**
   * Add up the cart lines of one mode.
   *
   * :param mode: "dine" or "frozen".
   * :return: The subtotal in NT$.
   */
  subtotalFor(mode) {
    let total = 0;
    for (const line of this.cart.values()) {
      const item = App.findItem(line.id);
      if (item.mode === mode) {
        total += item.price * line.quantity;
      }
    }
    return total;
  }

  /**
   * List the cart's lines in the order they were first added.
   *
   * :return: One entry per line.
   */
  cartLines() {
    return [...this.cart.values()].map(line => App.lineFor(App.findItem(line.id), line.spice, line.quantity));
  }

  /**
   * Name a line in the page's language, with its spice level.
   *
   * :param line: A line from cartLines().
   * :return: Text such as "2 × Kelp knots (Mild)".
   */
  lineText(line) {
    const zh = App.lang === "zh";
    return `${line.quantity} × ${zh ? line.nameZh : line.name} (${zh ? line.spiceNameZh : line.spiceName})`;
  }

  /**
   * Check cart lines without changing anything.
   *
   * :param lines: A list of {id, spice, quantity}.
   * :return: A refusal, or null when every line is valid.
   */
  static checkLines(lines) {
    if (!Array.isArray(lines) || lines.length === 0) {
      return App.refusal("r_lines", "items");
    }
    const seen = new Set();
    for (const line of lines) {
      const item = App.findItem(line.id);
      if (item === null) {
        return App.refusal("r_unknown_item", "id", { id: line.id });
      }
      if (!item.spice.includes(line.spice)) {
        return App.refusal("r_unknown_spice", "spice", {
          name: item.en,
          spice: line.spice,
          options: item.spice.join(", "),
        });
      }
      const key = App.lineKey(line.id, line.spice);
      if (seen.has(key)) {
        return App.refusal("r_once", "id");
      }
      seen.add(key);
      if (!Number.isInteger(line.quantity) || line.quantity < 0 || line.quantity > MAX_CART_QUANTITY) {
        return App.refusal("r_quantity", "quantity");
      }
    }
    return null;
  }

  /**
   * Set the exact quantity of each listed item and spice level. 0 removes it, and lines
   * not listed stay as they are. Every line is checked before any changes.
   *
   * :param lines: A list of {id, spice, quantity}.
   * :return: {ok: true, cart} with the new version, or a refusal.
   */
  setQuantities(lines) {
    const refused = App.checkLines(lines);
    if (refused !== null) {
      return refused;
    }
    const messages = [];
    for (const line of lines) {
      const key = App.lineKey(line.id, line.spice);
      if (line.quantity) {
        this.cart.set(key, { id: line.id, spice: line.spice, quantity: line.quantity });
      } else {
        this.cart.delete(key);
      }
      messages.push(App.t("cart_line_status", {
        name: App.label(App.findItem(line.id)),
        spice: App.label(App.entry(SPICE_LEVELS, line.spice)),
        quantity: line.quantity,
      }));
    }
    this.version += 1;
    this.renderCart();
    document.querySelector("#cart-status").textContent =
      App.t("cart_status", { lines: messages.join(" "), total: App.money(this.cartTotal()) });
    return {
      ok: true,
      cart: this.cartState(),
    };
  }

  /**
   * Add a quantity of one item at a spice level to the cart, keeping the rest.
   *
   * :param id: The menu id.
   * :param spice: The spice level id.
   * :param quantity: How many to add, 1 or more.
   * :return: {ok: true, cart} with the new version, or a refusal.
   */
  addItem(id, spice, quantity) {
    if (App.findItem(id) === null) {
      return App.refusal("r_unknown_item", "id", { id: id });
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_CART_QUANTITY) {
      return App.refusal("r_add_quantity", "quantity");
    }
    return this.setQuantities([
      {
        id: id,
        spice: spice,
        quantity: (this.cart.get(App.lineKey(id, spice))?.quantity || 0) + quantity,
      },
    ]);
  }

  /**
   * Change one cart line's quantity by a step, never below 0. The cart's buttons use this.
   *
   * :param id: The menu id.
   * :param spice: The spice level id.
   * :param change: The step, such as 1 or -1.
   * :return: {ok: true, cart}, or a refusal.
   */
  changeQuantity(id, spice, change) {
    return this.setQuantities([
      {
        id: id,
        spice: spice,
        quantity: Math.max(0, (this.cart.get(App.lineKey(id, spice))?.quantity || 0) + change),
      },
    ]);
  }

  /**
   * Handle a cart button that steps a quantity, keeping keyboard focus in the cart.
   *
   * :param id: The menu id.
   * :param spice: The spice level id.
   * :param change: The step, such as 1 or -1.
   */
  stepFromButton(id, spice, change) {
    const label = this.focusedCartLabel();
    this.changeQuantity(id, spice, change);
    this.restoreCartFocus(label);
  }

  /**
   * Handle a cart line's Remove button, keeping keyboard focus in the cart.
   *
   * :param id: The menu id.
   * :param spice: The spice level id.
   */
  removeFromButton(id, spice) {
    const label = this.focusedCartLabel();
    this.setQuantities([
      {
        id: id,
        spice: spice,
        quantity: 0,
      },
    ]);
    this.restoreCartFocus(label);
  }

  /**
   * Read the label of the cart button that has focus, before the cart is rebuilt.
   *
   * :return: The button's aria-label, or null when focus is not in the cart.
   */
  focusedCartLabel() {
    const active = document.activeElement;
    if (active && this.cartList.contains(active)) {
      return active.getAttribute("aria-label");
    }
    return null;
  }

  /**
   * Put focus back on the rebuilt button with the same label, or on the name field when
   * that line is gone.
   *
   * :param label: The label from focusedCartLabel(), or null to do nothing.
   */
  restoreCartFocus(label) {
    if (!label) {
      return;
    }
    let next = null;
    for (const node of this.cartList.querySelectorAll("button")) {
      if (next === null && node.getAttribute("aria-label") === label) {
        next = node;
      }
    }
    (next || this.nameField).focus();
  }

  /**
   * Rebuild the cart list, its total and the order button. It moves no focus.
   */
  renderCart() {
    this.cartList.replaceChildren();
    for (const line of this.cartLines()) {
      const names = App.names(App.findItem(line.id));
      const spiceName = App.label({ en: line.spiceName, zh: line.spiceNameZh });
      const row = App.element("li");
      const heading = App.element("div", undefined, "cart-line");
      const title = App.element("div");
      title.append(App.element("strong", names.main), App.element("span", ` · ${spiceName}`, "cart-spice"));
      heading.append(title, App.element("span", App.money(line.lineTotal)));
      const controls = App.element("div", undefined, "quantity-controls");
      const remove = App.button(App.t("cart_remove"), App.t("cart_remove_aria", { name: names.main, spice: spiceName }),
        this.removeFromButton.bind(this, line.id, line.spice));
      remove.className = "remove";
      const increase = App.button("+", App.t("cart_increase", { name: `${names.main} (${spiceName})` }),
        this.stepFromButton.bind(this, line.id, line.spice, 1));
      increase.disabled = line.quantity >= MAX_CART_QUANTITY;
      controls.append(
        App.button("−", App.t("cart_decrease", { name: `${names.main} (${spiceName})` }), this.stepFromButton.bind(this, line.id, line.spice, -1)),
        App.element("span", String(line.quantity)),
        increase,
        remove);
      row.append(heading, controls);
      this.cartList.append(row);
    }
    document.querySelector("#empty-cart").hidden = this.cart.size > 0;
    document.querySelector("#cart-total").textContent = App.money(this.cartTotal());
    document.querySelector("#place-order").disabled = this.cart.size === 0;
    const fab = document.querySelector("#cart-fab-count");
    if (fab) {
      fab.textContent = String(this.cartLines().reduce((sum, line) => sum + line.quantity, 0));
      document.querySelector("#cart-fab-total").textContent = App.money(this.cartTotal());
    }
    this.renderShipping();
    this.renderCheckoutFields();
  }

  // ---------------------------------------------------------------------------------
  // The demo order

  /**
   * Check a demo order against the current cart without placing it. The confirmation
   * dialog calls this too, so it shows exactly what would be ordered.
   *
   * :param details: customerName, orderTime (HH:MM or empty for as soon as possible) and
   *   expectedVersion.
   * :return: A refusal, or {ok: true} with the name, pickup time, items, total and any
   *   warnings about the opening hours.
   */
  checkOrder(details) {
    if (!this.cart.size) {
      return App.refusal("r_empty_cart", "cart");
    }
    if (details.expectedVersion !== this.version) {
      return App.refusal("r_stale", "expectedVersion");
    }
    const name = String(details.customerName || "").trim();
    if (!name) {
      return App.refusal("r_name", "customerName");
    }
    const lines = this.cartLines();
    const modes = new Set(lines.map(line => line.mode));
    if (modes.size > 1) {
      return App.refusal("r_mixed", "cart");
    }
    const frozen = modes.has("frozen");
    const fulfillment = details.fulfillment || (frozen ? "cold_chain" : "pickup");
    const allowed = frozen ? ["cold_chain"] : ["pickup", "local_delivery"];
    if (!allowed.includes(fulfillment)) {
      return App.refusal(frozen ? "r_fulfil_frozen" : "r_fulfil_hot", "fulfillment", { options: allowed.join(", ") });
    }
    let region = null;
    if (fulfillment !== "pickup") {
      region = REGIONS[fulfillment].find(entry => entry.id === details.region) || null;
      if (region === null) {
        return App.refusal("r_region", "region", { options: REGIONS[fulfillment].map(entry => entry.id).join(", ") });
      }
    }
    const time = fulfillment === "cold_chain" ? "" : String(details.orderTime || "").trim();
    // The page's time field always gives HH:MM; the assistant's text may not.
    if (time && !App.TIME.test(time)) {
      return App.refusal("r_time", "orderTime");
    }
    const cart = this.cartState();
    let shipping = null;
    if (fulfillment === "cold_chain" && region.id === "main_island") {
      shipping = cart.freeShipping.qualifies ? 0 : STORE.frozen.belowThresholdFee;
    }
    return {
      ok: true,
      name: name,
      mode: frozen ? "frozen" : "dine",
      fulfillment: fulfillment,
      region: region === null ? null : region.id,
      regionName: region === null ? null : { en: region.en, zh: region.zh },
      pickup: fulfillment === "cold_chain" ? "n/a" : time || "asap",
      items: lines,
      total: this.cartTotal(),
      totalText: App.money(this.cartTotal()),
      estimatedShipping: shipping,
      shippingNote: shipping === null
        ? "The delivery fee is quoted by the delivery partner site (delivery_service)."
        : shipping === 0 ? "Free cold-chain shipping: frozen packs total NT$1,200 or more." : "Cold-chain shipping fee NT$160 (free from NT$1,200).",
      freeShipping: cart.freeShipping,
      warnings: fulfillment === "cold_chain" ? [] : App.hoursWarnings(time),
    };
  }

  /**
   * Compare a pickup time with the opening hours. A demo order is never refused for it,
   * but the visitor and the assistant are told.
   *
   * :param time: HH:MM, or "" for as soon as possible.
   * :return: A list of warning codes: "closed_now" or "time_outside_hours".
   */
  static hoursWarnings(time) {
    const now = App.taipei();
    const hours = STORE.hours;
    const open = hours.days.includes(now.weekdayIndex);
    if (!time) {
      return App.shopStatus().openNow ? [] : ["closed_now"];
    }
    const minutes = App.minutes(time);
    const inside = open && hours.sessions.some(session => minutes >= App.minutes(session.open) && minutes <= App.minutes(session.close));
    return inside ? [] : ["time_outside_hours"];
  }

  /**
   * Make the order from a check that passed, with a new order number.
   *
   * :param check: The result of checkOrder() when it passed.
   * :return: The order: its number, name, pickup time, items, total and warnings.
   */
  makeOrder(check) {
    this.orderCount += 1;
    const now = App.taipei();
    return {
      orderId: `DEMO-${now.date.replaceAll("-", "")}-${String(this.orderCount).padStart(3, "0")}`,
      demo: true,
      name: check.name,
      mode: check.mode,
      fulfillment: check.fulfillment,
      region: check.region,
      regionName: check.regionName,
      estimatedShipping: check.estimatedShipping,
      shippingNote: check.shippingNote,
      nextStep: check.fulfillment === "pickup"
        ? "Pick up at the shop."
        : "Ask delivery_service for a quote and to dispatch a demo delivery; the visitor confirms and types their own address there.",
      pickup: check.pickup,
      items: check.items,
      total: check.total,
      totalText: check.totalText,
      warnings: check.warnings,
      placedAt: `${now.date} ${now.time} ${STORE.timezone}`,
    };
  }

  /**
   * Place the demo order for the whole cart, show its confirmation and empty the cart.
   * Nothing is paid, sent or cooked. It leaves the page's form and focus alone.
   *
   * :param details: The same details as checkOrder().
   * :return: {ok: true, order, cart}, or a refusal from checkOrder().
   */
  placeOrder(details) {
    const check = this.checkOrder(details);
    if (!check.ok) {
      return check;
    }
    const order = this.makeOrder(check);
    this.latestOrder = order;
    this.cart.clear();
    this.version += 1;
    this.renderCart();
    this.renderConfirmation();
    // An old refusal on the page's form must not sit next to the new confirmation.
    this.nameField.setCustomValidity("");
    this.timeField.setCustomValidity("");
    this.fulfillmentField.setCustomValidity("");
    this.regionField.setCustomValidity("");
    this.confirmation.hidden = false;
    return {
      ok: true,
      order: JSON.parse(JSON.stringify(order)),
      cart: this.cartState(),
    };
  }

  /**
   * Show the latest order in the confirmation section, in the page's language.
   */
  renderConfirmation() {
    const order = this.latestOrder;
    if (order === null) {
      return;
    }
    const when = order.pickup === "asap" ? App.t("conf_asap") : App.t("conf_at", { time: order.pickup });
    const region = order.regionName ? App.pick(order.regionName) : "";
    const summaryKey = { pickup: "conf_summary", local_delivery: "conf_summary_local", cold_chain: "conf_summary_cold" }[order.fulfillment];
    document.querySelector("#order-summary").textContent =
      App.t(summaryKey, { name: order.name, id: order.orderId, when: when, region: region, days: App.pick(STORE.frozen.arrivalDays) });
    document.querySelector("#order-items").replaceChildren(...order.items.map(line =>
      App.element("li", `${this.lineText(line)} — ${App.money(line.lineTotal)}`)));
    document.querySelector("#order-total").textContent = App.t("conf_total", { total: order.totalText });
    const warnings = document.querySelector("#order-warnings");
    const hours = App.hoursState().text[App.lang];
    warnings.textContent = order.warnings.map(code => (code === "closed_now"
      ? App.t("warn_closed_now")
      : App.t("warn_time_outside", { time: order.pickup, hours: hours }))).join(" ");
    warnings.hidden = order.warnings.length === 0;
  }

  /**
   * Find the form field a refusal is about.
   *
   * :param field: The refusal's field name.
   * :return: The form field, or null when the refusal is not about one.
   */
  formField(field) {
    if (field === "customerName") {
      return this.nameField;
    }
    if (field === "orderTime") {
      return this.timeField;
    }
    if (field === "fulfillment") {
      return this.fulfillmentField;
    }
    if (field === "region") {
      return this.regionField;
    }
    return null;
  }

  /**
   * Handle the checkout form: place the order with the cart the visitor sees, or show
   * the site's message on the field it is about. Then reset the form and focus the
   * confirmation.
   *
   * :param event: The submit event.
   */
  onSubmit(event) {
    event.preventDefault();
    if (!this.cart.size) {
      return;
    }
    const result = this.placeOrder({
      customerName: this.nameField.value,
      orderTime: this.timeField.value,
      fulfillment: this.fulfillmentField.value || undefined,
      region: this.regionField.value || undefined,
      expectedVersion: this.version,
    });
    if (!result.ok) {
      const field = this.formField(result.field);
      if (field !== null) {
        field.setCustomValidity(result.reason);
        this.form.reportValidity();
      } else {
        // The form cannot cause these, but say why nothing happened anyway.
        document.querySelector("#cart-status").textContent = result.reason;
      }
      return;
    }
    this.form.reset();
    this.confirmation.focus();
  }

  /**
   * Clear a field's message as soon as the visitor edits it.
   *
   * :param event: The input event.
   */
  clearMessage(event) {
    event.target.setCustomValidity("");
  }
}

// Start only on the site's page. The action bridge (bridge/bridge-actions.js) imports this
// file for the menu and the clock, in a frame that has none of the page's elements.
if (typeof document !== "undefined" && document.querySelector("#menu-items")) {
  App.page = new App();
  App.page.start();
}
