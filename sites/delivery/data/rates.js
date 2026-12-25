// Rates, delivery areas and tracking stages for the Xiangxiang delivery site.
// DEMO DATA: the fees, minutes and days below are sample numbers for the demo, not a real
// carrier's tariff. They follow the shop's published cold-chain rule: free shipping from
// NT$1,200 on the main island, NT$160 below it, 3 to 5 days to arrive.

export const SHOP = {
  name: { en: "Xiangxiang Luwei", zh: "鄉香滷味小吃" },
  origin: { en: "Donghai Business District, Longjing District, Taichung", zh: "台中市龍井區 東海商圈" },
  timezone: "Asia/Taipei",
  // Hours the local runner works, so a rider is never promised at 3 a.m.
  runnerHours: { open: "10:00", close: "21:00" },
};

// Taichung districts the local runner serves. fee is NT$, minutes is the usual travel time.
export const DISTRICTS = [
  { id: "longjing", en: "Longjing / Donghai", zh: "龍井區／東海", fee: 40, minutes: 15 },
  { id: "shalu", en: "Shalu District", zh: "沙鹿區", fee: 70, minutes: 25 },
  { id: "xitun", en: "Xitun District", zh: "西屯區", fee: 70, minutes: 25 },
  { id: "nantun", en: "Nantun District", zh: "南屯區", fee: 90, minutes: 30 },
  { id: "dadu", en: "Dadu District", zh: "大肚區", fee: 120, minutes: 35 },
  { id: "north", en: "North District", zh: "北區", fee: 100, minutes: 35 },
  { id: "west", en: "West District", zh: "西區", fee: 100, minutes: 35 },
  { id: "central", en: "Central District", zh: "中區", fee: 110, minutes: 40 },
  { id: "east", en: "East District", zh: "東區", fee: 120, minutes: 40 },
  { id: "south", en: "South District", zh: "南區", fee: 120, minutes: 40 },
  { id: "beitun", en: "Beitun District", zh: "北屯區", fee: 110, minutes: 40 },
];

export const COLD_CHAIN = {
  freeThreshold: 1200,
  regions: [
    { id: "main_island", en: "Taiwan main island", zh: "台灣本島", fee: 160, freeEligible: true, minDays: 3, maxDays: 5 },
    { id: "outlying_island", en: "Outlying islands", zh: "離島", fee: 360, freeEligible: false, minDays: 5, maxDays: 8 },
  ],
  // Convenience-store frozen pickup, main island only, never free.
  storePickupFee: 99,
};

// Stages of a shipment. "at" is the demo time in minutes after dispatch.
// Local: real minutes. Cold-chain: one demo minute stands for one day, so a demo can show it.
export const STAGES = {
  local: [
    { id: "received", at: 0, en: "Order received", zh: "已收到訂單" },
    { id: "rider_assigned", at: 1, en: "Rider assigned", zh: "已指派外送員" },
    { id: "picked_up", at: 3, en: "Picked up at the shop", zh: "已從店內取餐" },
    { id: "on_the_way", at: 6, en: "On the way to you", zh: "配送途中" },
    { id: "delivered", at: 12, en: "Delivered", zh: "已送達" },
  ],
  cold_chain: [
    { id: "received", at: 0, en: "Order received", zh: "已收到訂單" },
    { id: "packed", at: 1, en: "Frozen and packed in a cold box", zh: "冷凍裝箱完成" },
    { id: "picked_up", at: 2, en: "Collected by the cold-chain carrier", zh: "低溫物流已收件" },
    { id: "in_transit", at: 3, en: "In cold-chain transit", zh: "低溫運送中" },
    { id: "delivered", at: 5, en: "Delivered", zh: "已送達" },
  ],
};

/**
 * Pure helpers for quotes and tracking, so the page, the actions and the action bridge
 * use one set of rules.
 */
export class Rates {
  /**
   * Find a district by id.
   *
   * :param id: The district id.
   * :return: The district, or null.
   */
  static district(id) {
    return DISTRICTS.find(entry => entry.id === id) || null;
  }

  /**
   * Find a cold-chain region by id.
   *
   * :param id: The region id.
   * :return: The region, or null.
   */
  static region(id) {
    return COLD_CHAIN.regions.find(entry => entry.id === id) || null;
  }

  /**
   * Quote a local Taichung runner delivery.
   *
   * :param district: The district id.
   * :param orderAmount: The food total in NT$ (optional; only shown back).
   * :return: {ok: true, ...} with the fee and the minutes, or {ok: false, reason, field}.
   */
  static quoteLocal(district, orderAmount = 0) {
    const entry = Rates.district(district);
    if (entry === null) {
      return { ok: false, reason: `Unknown district "${district}". Choose one of: ${DISTRICTS.map(d => d.id).join(", ")}.`, field: "district" };
    }
    if (!Number.isInteger(orderAmount) || orderAmount < 0) {
      return { ok: false, reason: "orderAmount must be a whole number of NT$, 0 or more.", field: "orderAmount" };
    }
    return {
      ok: true,
      service: "local",
      district: entry.id,
      districtName: entry.en,
      districtNameZh: entry.zh,
      fee: entry.fee,
      etaMinutes: entry.minutes,
      eta: `about ${entry.minutes} minutes after the shop hands it over`,
      etaZh: `店家出餐後約 ${entry.minutes} 分鐘`,
      orderAmount: orderAmount,
      total: orderAmount + entry.fee,
      from: SHOP.origin.en,
      note: "Hot food, local runner, Taichung only. Demo fee.",
    };
  }

  /**
   * Quote Taiwan cold-chain frozen shipping, with the free-shipping rule.
   *
   * :param region: "main_island" or "outlying_island".
   * :param orderAmount: The frozen packs total in NT$.
   * :param method: "home" (default) or "store_pickup" (main island only).
   * :return: {ok: true, ...} or {ok: false, reason, field}.
   */
  static quoteCold(region, orderAmount, method = "home") {
    const entry = Rates.region(region);
    if (entry === null) {
      return { ok: false, reason: `Unknown region "${region}". Choose main_island or outlying_island.`, field: "region" };
    }
    if (!Number.isInteger(orderAmount) || orderAmount < 0) {
      return { ok: false, reason: "orderAmount must be a whole number of NT$, 0 or more.", field: "orderAmount" };
    }
    if (method === "store_pickup" && region !== "main_island") {
      return { ok: false, reason: "Convenience-store frozen pickup is only available on the main island.", field: "method" };
    }
    let fee = entry.fee;
    let free = false;
    if (method === "store_pickup") {
      fee = COLD_CHAIN.storePickupFee;
    } else if (entry.freeEligible && orderAmount >= COLD_CHAIN.freeThreshold) {
      fee = 0;
      free = true;
    }
    const remaining = entry.freeEligible && method === "home" ? Math.max(0, COLD_CHAIN.freeThreshold - orderAmount) : null;
    return {
      ok: true,
      service: "cold_chain",
      region: entry.id,
      regionName: entry.en,
      regionNameZh: entry.zh,
      method: method,
      orderAmount: orderAmount,
      fee: fee,
      freeShipping: free,
      freeShippingThreshold: COLD_CHAIN.freeThreshold,
      remainingForFreeShipping: remaining,
      arrivalDays: { min: entry.minDays, max: entry.maxDays },
      arrival: `${entry.minDays} to ${entry.maxDays} days after dispatch`,
      arrivalZh: `出貨後 ${entry.minDays}–${entry.maxDays} 天送達`,
      total: orderAmount + fee,
      note: free
        ? "Free shipping: the frozen packs total NT$1,200 or more (main island, home delivery)."
        : remaining ? `Add NT$${remaining} of frozen packs to reach free shipping (NT$1,200, main island).` : "Free shipping does not apply to this route.",
    };
  }

  /**
   * Work out where a shipment is, from the time since it was dispatched.
   *
   * :param shipment: A shipment with service and createdAt (epoch milliseconds).
   * :param nowMs: The current time, epoch milliseconds.
   * :return: {stage, stages, delivered, minutes}: the current stage and every stage with a done flag.
   */
  static progress(shipment, nowMs) {
    const minutes = Math.max(0, (nowMs - shipment.createdAt) / 60000);
    const stages = STAGES[shipment.service].map(stage => ({ ...stage, done: minutes >= stage.at }));
    const reached = stages.filter(stage => stage.done);
    const stage = reached[reached.length - 1];
    return { stage: stage, stages: stages, delivered: stage.id === "delivered", minutes: Math.floor(minutes) };
  }
}
