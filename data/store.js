// Shop facts for the page and the assistant. Everything the page and the assistant say about
// the shop comes from here and from data/menu.js.
//
// DEMO NOTE: the story, the menus and the free-shipping rule follow the shop's own pages. The
// contact details below are clearly labeled demo placeholders: no private phone or street
// address is published here.
export const STORE = {
  // True while the contact details and some facts are placeholders. The page shows a demo banner.
  demo: true,

  name: {
    en: "Xiangxiang Luwei",
    zh: "鄉香滷味小吃",
  },
  tagline: {
    en: "Est. 1981 · Donghai Business District, Taichung · 12-Spice Heritage Brine",
    zh: "1981 年創立 · 台中東海商圈 · 12 味老滷",
  },
  established: 1981,

  story: {
    en: "Xiangxiang Luwei began in 1981 as one of the first restaurants in Taichung's Donghai Business District. Our signature beef shank is US Choice grain-fed beef, simmered the old way in a 12-spice heritage brine that regulars have eaten for generations. Everything frozen is braised in the same pot as the dine-in food, vacuum-packed, and shipped cold-chain across Taiwan: thaw and eat, no reheating needed.",
    zh: "鄉香滷味 1981 年創立於台中東海商圈，是商圈最早的餐館之一。招牌牛腱心選用美國 Choice 級穀飼牛肉，以 12 味老滷古法燉煮，老客人一代吃過一代。宅配品項與店內同一鍋滷製，真空冷凍包裝，全台低溫宅配，退冰即食、不用加熱。",
  },

  district: { en: "Donghai Business District, Longjing District, Taichung", zh: "台中市龍井區 東海商圈" },
  city: { en: "Taichung, Taiwan", zh: "台灣・台中" },
  address: {
    en: "Donghai Business District, Taichung (public district only; the exact street address is a demo placeholder).",
    zh: "台中東海商圈（僅公開商圈位置；詳細地址為示範佔位資料）。",
  },
  // Demo placeholder: no real phone is published by this demo.
  phone: "Demo line: 04-0000-0000 (placeholder)",

  // Opening hours are always read in this time zone, whatever the visitor's own zone is.
  timezone: "Asia/Taipei",

  // Days are numbered like JavaScript's Date.getDay(): 0 = Sunday ... 6 = Saturday.
  // "sessions" are the serving times each open day, 24-hour HH:MM on the same calendar day.
  hours: {
    days: [1, 2, 3, 4, 5, 6, 0],
    sessions: [
      { open: "10:00", close: "13:30" },
      { open: "16:30", close: "20:30" },
    ],
  },

  currency: "TWD",
  currencySymbol: "NT$",

  // Cold-chain frozen delivery rules. Free shipping from NT$1,200 on the main island; below
  // it the cold-chain fee is NT$160. The delivery partner site quotes the exact fee.
  frozen: {
    freeShippingThreshold: 1200,
    belowThresholdFee: 160,
    arrivalDays: { en: "about 3 to 5 days after dispatch", zh: "出貨後約 3–5 天送達" },
    howToEat: {
      en: "Thaw and eat: thaw slowly in the fridge (or quickly in cold water). Beef shank, tripe and tendon are best sliced and eaten cold. To warm, microwave on low with a drop of water for 40-60 seconds, just to lukewarm. Keep frozen and eat the day you thaw.",
      zh: "退冰即食、不用加熱：冷藏慢慢退冰（急用可冷水退冰）。牛腱、牛肚、牛筋切片冷吃最順口；想熱的可微波低火加一小滴水 40–60 秒至微溫。收到後冷凍保存，退冰後請當天享用。",
    },
  },

  // The braise is shared by every item, so these allergens apply to all of them.
  brineAllergens: ["soy", "gluten"],
  brineNote: {
    en: "Everything is braised in the 12-spice soy-sauce brine (soy, wheat/gluten). The allergens on each card are the item's own ingredients. The \"vegetarian\" flag refers to the item itself; the shared brine may contain meat stock (demo data, owner to confirm). \"Contains beef\" marks items made with beef; \"Beef-free\" marks items without it.",
    zh: "所有品項皆以 12 味醬油老滷烹煮（含大豆、小麥／麩質）。每張卡片上的過敏原是該品項本身的成分。「素食」標示僅指品項本身，共用滷汁可能含有肉類高湯（示範資料，待店家確認）。「含牛」代表品項含牛肉，「不含牛」代表不含牛肉。",
  },

  demoNote: {
    en: "Demo: the story and menus follow the real shop; the contact details are placeholders. Orders are simulated: no payment, no real cooking or shipping.",
    zh: "示範版：品牌故事與菜單依實店內容，聯絡資訊為佔位資料。訂單為模擬，不收款、也不會真的出餐或出貨。",
  },

  // Local test addresses of the partner sites, shown on the page for judges.
  partners: {
    delivery: "http://127.0.0.1:8097/",
    merchant: "http://127.0.0.1:8098/",
  },
};

export const MAX_CART_QUANTITY = 99;

// Where an order can go. The ids match the delivery partner site (sites/delivery).
export const REGIONS = {
  local_delivery: [
    { id: "dadu", en: "Dadu District", zh: "大肚區" },
    { id: "longjing", en: "Longjing / Donghai", zh: "龍井區／東海" },
    { id: "xitun", en: "Xitun District", zh: "西屯區" },
    { id: "nantun", en: "Nantun District", zh: "南屯區" },
    { id: "north", en: "North District", zh: "北區" },
    { id: "west", en: "West District", zh: "西區" },
    { id: "shalu", en: "Shalu District", zh: "沙鹿區" },
    { id: "central", en: "Central District", zh: "中區" },
    { id: "east", en: "East District", zh: "東區" },
    { id: "south", en: "South District", zh: "南區" },
    { id: "beitun", en: "Beitun District", zh: "北屯區" },
  ],
  cold_chain: [
    { id: "main_island", en: "Taiwan main island", zh: "台灣本島" },
    { id: "outlying_island", en: "Outlying islands", zh: "離島" },
  ],
};
