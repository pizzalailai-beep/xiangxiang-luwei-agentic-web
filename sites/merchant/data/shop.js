// The merchant counter's data and rules: today's demo order queue, the sold-out board, the
// weigh-in luwei calculator, the shop status and the ingredient inventory.
// DEMO DATA: orders, stock levels and par levels are made-up examples for the demo. The
// menu items and prices follow the shop's own menus (see the customer site).
// Everything here is pure: it takes the state and returns a result, so the page, the
// assistant's actions and the tests share one set of rules.

export const SPICE_LEVELS = [
  { id: "none", en: "Not spicy", zh: "不辣" },
  { id: "mild", en: "Mild", zh: "微辣" },
  { id: "light", en: "Light", zh: "小辣" },
  { id: "medium", en: "Medium", zh: "中辣" },
  { id: "hot", en: "Hot", zh: "大辣" },
];

export const SHOP_STATUSES = [
  { id: "open", en: "Open", zh: "營業中" },
  { id: "break", en: "On a break", zh: "臨時休息" },
  { id: "closed", en: "Closed", zh: "已打烊" },
];

export const CHANNELS = [
  { id: "dine_in", en: "Dine-in", zh: "內用" },
  { id: "takeout", en: "Takeout", zh: "外帶" },
  { id: "local_delivery", en: "Local delivery", zh: "在地外送" },
  { id: "cold_chain", en: "Cold-chain shipping", zh: "低溫宅配" },
];

// Delivery areas an order can go to (ids match the delivery partner site).
export const AREAS = [
  { id: "longjing", en: "Longjing / Donghai", zh: "龍井區／東海" },
  { id: "shalu", en: "Shalu District", zh: "沙鹿區" },
  { id: "xitun", en: "Xitun District", zh: "西屯區" },
  { id: "nantun", en: "Nantun District", zh: "南屯區" },
  { id: "dadu", en: "Dadu District", zh: "大肚區" },
  { id: "north", en: "North District", zh: "北區" },
  { id: "west", en: "West District", zh: "西區" },
  { id: "central", en: "Central District", zh: "中區" },
  { id: "east", en: "East District", zh: "東區" },
  { id: "south", en: "South District", zh: "南區" },
  { id: "beitun", en: "Beitun District", zh: "北屯區" },
  { id: "main_island", en: "Taiwan main island", zh: "台灣本島" },
  { id: "outlying_island", en: "Outlying islands", zh: "離島" },
];

export const ORDER_STATUSES = [
  { id: "new", en: "New", zh: "新訂單" },
  { id: "accepted", en: "Accepted", zh: "已接單" },
  { id: "ready", en: "Ready", zh: "已備妥" },
  { id: "completed", en: "Completed", zh: "已完成" },
  { id: "cancelled", en: "Cancelled", zh: "已取消" },
];

// Which status an order may move to from each status.
export const TRANSITIONS = {
  new: ["accepted", "cancelled"],
  accepted: ["ready", "cancelled"],
  ready: ["completed"],
  completed: [],
  cancelled: [],
};

// Key menu items for the one-click sold-out board. price is NT$, beef marks beef items.
export const ITEMS = [
  { id: "original-beef-noodle", en: "Original beef noodle soup", zh: "原汁牛肉麵", price: 140, group: "noodles", beef: true },
  { id: "beef-tendon-noodle", en: "Beef tendon noodle soup", zh: "牛筋麵", price: 140, group: "noodles", beef: true },
  { id: "beef-tripe-noodle", en: "Beef tripe noodle soup", zh: "牛肚麵", price: 140, group: "noodles", beef: true },
  { id: "half-tendon-half-beef-noodle", en: "Half tendon, half beef noodle soup", zh: "半筋半肉麵", price: 160, group: "noodles", beef: true },
  { id: "pork-fried-rice", en: "Shredded pork & egg fried rice", zh: "肉絲蛋炒飯", price: 85, group: "rice", beef: false },
  { id: "signature-beef-shank", en: "Signature beef shank (US Choice)", zh: "招牌牛腱心", price: 330, group: "frozen", beef: true },
  { id: "braised-beef-tripe", en: "Braised beef tripe", zh: "滷牛肚", price: 270, group: "frozen", beef: true },
  { id: "dried-tofu", en: "Braised dried tofu", zh: "滷豆干", price: 20, group: "braised", beef: false },
  { id: "layered-tofu", en: "Hundred-layer tofu", zh: "百頁豆腐", price: 30, group: "braised", beef: false },
  { id: "duck-blood", en: "Duck blood", zh: "鴨血", price: 35, group: "braised", beef: false },
  { id: "braised-egg", en: "Braised egg", zh: "滷蛋", price: 15, group: "braised", beef: false },
  { id: "kelp", en: "Braised kelp", zh: "滷海帶", price: 20, group: "braised", beef: false },
  { id: "cabbage", en: "Braised cabbage", zh: "滷高麗菜", price: 25, group: "braised", beef: false },
  { id: "pig-ear", en: "Braised pig ear", zh: "滷豬耳朵", price: 50, group: "braised", beef: false },
];

// Ingredients: stock now and the par level (the amount to keep on hand).
export const INGREDIENTS = [
  { id: "beef-shank", en: "Beef shank (US Choice)", zh: "牛腱心", unit: "kg", stock: 6, par: 10 },
  { id: "beef-tripe", en: "Beef tripe", zh: "牛肚", unit: "kg", stock: 3, par: 6 },
  { id: "beef-tendon", en: "Beef tendon", zh: "牛筋", unit: "kg", stock: 7, par: 6 },
  { id: "dried-tofu", en: "Dried tofu", zh: "豆干", unit: "pcs", stock: 80, par: 100 },
  { id: "layered-tofu", en: "Hundred-layer tofu", zh: "百頁豆腐", unit: "pcs", stock: 18, par: 40 },
  { id: "kelp", en: "Kelp", zh: "海帶", unit: "kg", stock: 4, par: 3 },
  { id: "duck-blood", en: "Duck blood", zh: "鴨血", unit: "pcs", stock: 12, par: 30 },
  { id: "cabbage", en: "Cabbage", zh: "高麗菜", unit: "heads", stock: 6, par: 8 },
  { id: "noodles", en: "Noodles", zh: "麵條", unit: "kg", stock: 9, par: 10 },
  { id: "eggs", en: "Eggs", zh: "雞蛋", unit: "pcs", stock: 120, par: 100 },
  { id: "spice-bags", en: "12-spice brine bags", zh: "12 味香料包", unit: "bags", stock: 4, par: 3 },
];

// The weigh-in calculator: braised items sold by weight at the counter.
export const WEIGH = { pricePer100g: 45, minAmount: 10, maxAmount: 3000 };

/**
 * Pure rules for the merchant counter.
 */
export class Shop {
  /**
   * Build the demo state: today's orders, nothing sold out, full stock levels, shop open.
   *
   * :return: A fresh state object.
   */
  static seed() {
    const line = (id, qty, spice = "none") => {
      const item = ITEMS.find(entry => entry.id === id);
      return { id, name: item.en, nameZh: item.zh, quantity: qty, unitPrice: item.price, spice, beef: item.beef };
    };
    const order = (id, channel, status, placed, lines, extra = {}) => ({
      id, channel, status, placedAt: placed, customer: extra.customer || "Walk-in", items: lines,
      area: extra.area || null, areaZh: extra.areaZh || null, table: extra.table || null, trackingNumber: null,
      weighed: [], note: extra.note || "",
    });
    return {
      shop: { status: "open", reason: "", changedAt: null },
      soldOut: [],
      orders: [
        order("A-101", "dine_in", "accepted", "17:02", [line("original-beef-noodle", 1, "mild"), line("braised-egg", 1)], { table: "5", customer: "Table 5" }),
        order("A-102", "takeout", "new", "17:20", [line("beef-tendon-noodle", 2, "none"), line("duck-blood", 1, "medium")], { customer: "Ms. Lin" }),
        order("A-103", "takeout", "ready", "17:05", [line("dried-tofu", 2, "light"), line("kelp", 1, "none"), line("layered-tofu", 1, "light")], { customer: "Mr. Chen" }),
        order("D-201", "local_delivery", "new", "17:25", [line("beef-tripe-noodle", 2, "none"), line("layered-tofu", 2, "mild")], { customer: "Ms. Wu", area: "xitun", areaZh: "西屯區" }),
        order("D-202", "local_delivery", "accepted", "17:10", [line("half-tendon-half-beef-noodle", 1, "hot"), line("pig-ear", 1, "hot")], { customer: "Mr. Huang", area: "longjing", areaZh: "龍井區／東海" }),
        order("F-301", "cold_chain", "new", "10:40", [line("signature-beef-shank", 3), line("braised-beef-tripe", 1), line("kelp", 5)], { customer: "Ms. Tsai (Taipei)", area: "main_island", areaZh: "台灣本島", note: "Frozen packs, main island." }),
        order("F-302", "cold_chain", "accepted", "11:15", [line("signature-beef-shank", 1), line("pig-ear", 2)], { customer: "Mr. Lai (outlying island)", area: "outlying_island", areaZh: "離島", note: "Frozen packs, outlying islands." }),
        order("A-100", "dine_in", "completed", "12:10", [line("pork-fried-rice", 1, "none")], { table: "2", customer: "Table 2" }),
      ],
      inventory: Object.fromEntries(INGREDIENTS.map(entry => [entry.id, entry.stock])),
      nextTicket: 104,
    };
  }

  /**
   * Add up one order: its items and its weighed platters.
   *
   * :param order: The order.
   * :return: The total in whole NT$.
   */
  static orderTotal(order) {
    let total = 0;
    for (const line of order.items) {
      total += line.unitPrice * line.quantity;
    }
    for (const platter of order.weighed) {
      total += platter.amount;
    }
    return total;
  }

  /**
   * Describe an order for the page and the assistant.
   *
   * :param order: The order.
   * :return: The order as plain JSON, with its total, allowed next statuses and free-shipping hint.
   */
  static orderView(order) {
    const total = Shop.orderTotal(order);
    const view = {
      id: order.id,
      channel: order.channel,
      status: order.status,
      placedAt: order.placedAt,
      customer: order.customer,
      table: order.table,
      area: order.area,
      items: order.items.map(line => ({ ...line, lineTotal: line.unitPrice * line.quantity })),
      weighed: order.weighed.map(platter => ({ ...platter })),
      containsBeef: order.items.some(line => line.beef),
      total: total,
      nextStatuses: TRANSITIONS[order.status],
      trackingNumber: order.trackingNumber,
      note: order.note,
    };
    if (order.channel === "local_delivery" || order.channel === "cold_chain") {
      view.needsDelivery = order.trackingNumber === null && order.status !== "cancelled" && order.status !== "completed";
    }
    if (order.channel === "cold_chain") {
      view.freeShipping = order.area === "main_island" && total >= 1200;
      view.shippingHint = order.area !== "main_island"
        ? "Outlying islands never ship free; ask delivery_service for the fee."
        : view.freeShipping ? "Qualifies for free shipping (NT$1,200+)." : `NT$${1200 - total} short of free shipping.`;
    }
    return view;
  }

  /**
   * Change an order's status, by the allowed transitions.
   *
   * :param state: The state.
   * :param args: orderId, status, and optionally trackingNumber (attached to a delivery order).
   * :return: {ok: true, order} or {ok: false, reason, field}.
   */
  static updateOrder(state, args) {
    const order = state.orders.find(entry => entry.id === args.orderId);
    if (!order) {
      return { ok: false, reason: `No order has the id "${args.orderId}".`, field: "orderId" };
    }
    const tracking = args.trackingNumber === undefined ? undefined : String(args.trackingNumber).trim().toUpperCase();
    if (tracking !== undefined) {
      if (!/^TW-[A-Z]{2}\d{4}$/.test(tracking)) {
        return { ok: false, reason: "A tracking number looks like TW-LC1001.", field: "trackingNumber" };
      }
      if (order.channel !== "local_delivery" && order.channel !== "cold_chain") {
        return { ok: false, reason: `Order ${order.id} is ${order.channel}, so it has no delivery to track.`, field: "trackingNumber" };
      }
    }
    if (args.status !== undefined && args.status !== order.status) {
      if (!TRANSITIONS[order.status].includes(args.status)) {
        const allowed = TRANSITIONS[order.status].join(", ") || "nothing: it is final";
        return { ok: false, reason: `Order ${order.id} is ${order.status}; it can only move to: ${allowed}.`, field: "status" };
      }
      order.status = args.status;
    } else if (args.status === undefined && tracking === undefined) {
      return { ok: false, reason: "Give a new status, a tracking number, or both.", field: "status" };
    }
    if (tracking !== undefined) {
      order.trackingNumber = tracking;
    }
    return { ok: true, order: Shop.orderView(order) };
  }

  /**
   * Mark an item sold out or back in stock.
   *
   * :param state: The state.
   * :param args: itemId and soldOut (true or false; leave out to flip it).
   * :return: {ok: true, item, soldOut, soldOutItems} or a refusal.
   */
  static toggleSoldOut(state, args) {
    const item = ITEMS.find(entry => entry.id === args.itemId);
    if (!item) {
      return { ok: false, reason: `No key item has the id "${args.itemId}".`, field: "itemId" };
    }
    const now = state.soldOut.includes(item.id);
    const want = typeof args.soldOut === "boolean" ? args.soldOut : !now;
    if (want && !now) {
      state.soldOut.push(item.id);
    } else if (!want && now) {
      state.soldOut = state.soldOut.filter(id => id !== item.id);
    }
    return { ok: true, itemId: item.id, name: item.en, nameZh: item.zh, soldOut: want, changed: want !== now, soldOutItems: [...state.soldOut] };
  }

  /**
   * Compute the amount of a weighed platter from its weight.
   *
   * :param grams: The weight in grams.
   * :return: The amount in whole NT$ at WEIGH.pricePer100g.
   */
  static amountForGrams(grams) {
    return Math.max(WEIGH.minAmount, Math.round(grams * WEIGH.pricePer100g / 100));
  }

  /**
   * Add a weighed braised platter, by NT$ amount and spice level, to an open order, or to
   * a new counter ticket.
   *
   * :param state: The state.
   * :param args: amount (NT$), spice, grams (optional), orderId (optional), channel for a
   *   new ticket ("takeout" by default) and note.
   * :return: {ok: true, order, platter} or a refusal.
   */
  static addWeighed(state, args) {
    const hasWeight = args.grams !== undefined;
    if (hasWeight && (!Number.isInteger(args.grams) || args.grams < 1 || args.grams > 5000)) {
      return { ok: false, reason: "Enter a whole weight from 1 to 5000 g.", field: "grams" };
    }
    const amount = hasWeight ? Shop.amountForGrams(args.grams) : args.amount;
    if (!Number.isInteger(amount) || amount < WEIGH.minAmount || amount > WEIGH.maxAmount) {
      return { ok: false, reason: `The amount must be a whole number of NT$ from ${WEIGH.minAmount} to ${WEIGH.maxAmount}.`, field: "amount" };
    }
    if (!SPICE_LEVELS.some(level => level.id === args.spice)) {
      return { ok: false, reason: `Spice must be one of: ${SPICE_LEVELS.map(level => level.id).join(", ")}.`, field: "spice" };
    }
    let order = null;
    if (args.orderId) {
      order = state.orders.find(entry => entry.id === args.orderId);
      if (!order) {
        return { ok: false, reason: `No order has the id "${args.orderId}".`, field: "orderId" };
      }
      if (order.status === "completed" || order.status === "cancelled") {
        return { ok: false, reason: `Order ${order.id} is ${order.status}. Add the platter to an open order or leave orderId out for a new ticket.`, field: "orderId" };
      }
    } else {
      const channel = args.channel || "takeout";
      if (channel !== "takeout" && channel !== "dine_in") {
        return { ok: false, reason: "A new counter ticket is takeout or dine_in.", field: "channel" };
      }
      order = {
        id: `A-${state.nextTicket}`, channel, status: "accepted", placedAt: "now", customer: "Counter", items: [],
        area: null, areaZh: null, table: null, trackingNumber: null, weighed: [], note: "",
      };
      state.nextTicket += 1;
      state.orders.push(order);
    }
    const platter = {
      amount: amount,
      spice: args.spice,
      grams: Number.isInteger(args.grams) ? args.grams : null,
      note: String(args.note || "").slice(0, 80),
    };
    order.weighed.push(platter);
    return { ok: true, order: Shop.orderView(order), platter: platter, newTicket: !args.orderId };
  }

  /**
   * Set the shop status.
   *
   * :param state: The state.
   * :param args: status ("open", "break" or "closed") and a reason (optional).
   * :param now: A "HH:MM" time to record.
   * :return: {ok: true, shop} or a refusal.
   */
  static setShopStatus(state, args, now) {
    if (!SHOP_STATUSES.some(entry => entry.id === args.status)) {
      return { ok: false, reason: "Status must be open, break or closed.", field: "status" };
    }
    state.shop = { status: args.status, reason: String(args.reason || "").slice(0, 120), changedAt: now };
    return { ok: true, shop: { ...state.shop } };
  }

  /**
   * Work out which ingredients are low and what to buy.
   *
   * :param state: The state.
   * :return: {lowCount, items} where each item has stock, par, level (ok, low or critical),
   *   and for low items the suggested quantity to bring stock up to 1.5 times par.
   */
  static restock(state) {
    const items = INGREDIENTS.map(entry => {
      const stock = state.inventory[entry.id];
      const level = stock <= entry.par / 2 ? "critical" : stock < entry.par ? "low" : "ok";
      const target = Math.ceil(entry.par * 1.5);
      return {
        id: entry.id, name: entry.en, nameZh: entry.zh, unit: entry.unit, stock: stock, par: entry.par, level: level,
        suggestedQuantity: level === "ok" ? 0 : target - stock,
      };
    });
    return { lowCount: items.filter(entry => entry.level !== "ok").length, items: items };
  }

  /**
   * Set an ingredient's stock, for the page's stock fields.
   *
   * :param state: The state.
   * :param id: The ingredient id.
   * :param stock: The new stock.
   * :return: {ok: true} or a refusal.
   */
  static setStock(state, id, stock) {
    if (!INGREDIENTS.some(entry => entry.id === id) || !Number.isFinite(stock) || stock < 0) {
      return { ok: false, reason: "Give an ingredient id and a stock of 0 or more.", field: "stock" };
    }
    state.inventory[id] = stock;
    return { ok: true };
  }
}
