// Xiangxiang Luwei's menu, in two modes:
//   "dine"   Dine-in / takeout hot food (prices from the shop's dine-in menu, NT$).
//   "frozen" Nationwide cold-chain frozen braised packs (from the shop's delivery menu, NT$).
// DEMO DATA NOTE: names, prices and portions follow the shop's published menus. Allergens
// and the vegetarian flag are the demo's best reading and must be confirmed by the owner.
//
// How to edit:
//   - Sized hot dishes are listed once in SIZED below as [id, en, zh, category, small, large];
//     each becomes two menu items, "<id>-s" (small bowl) and "<id>-l" (large bowl).
//   - "beef" is true when the item itself contains beef. Beef-free means beef:false.
//   - "top" marks the popular TOP items.
//   - Frozen packs have one portion size (see weight) and no spice choice ("none").

export const MODES = [
  { id: "dine", en: "Dine-in / Takeout hot food", zh: "內用／外帶熱食" },
  { id: "frozen", en: "Nationwide cold-chain frozen delivery", zh: "全台低溫冷凍宅配" },
];

export const CATEGORIES = [
  // Dine-in
  { id: "beef-noodles", mode: "dine", en: "Beef noodle soups", zh: "牛肉麵類" },
  { id: "home-noodles", mode: "dine", en: "Home-style noodles", zh: "家常麵" },
  { id: "rice-fried", mode: "dine", en: "Rice, fried noodles & braised rice", zh: "炒飯麵燴飯" },
  { id: "soups", mode: "dine", en: "Hot soups", zh: "熱湯類" },
  { id: "tofu", mode: "dine", en: "Braised sides: tofu & soy", zh: "滷味小菜：豆製品" },
  { id: "vegetables", mode: "dine", en: "Braised sides: vegetables & mushrooms", zh: "滷味小菜：蔬菜菇類" },
  { id: "meat", mode: "dine", en: "Braised sides: meat & offal", zh: "滷味小菜：肉類內臟" },
  { id: "eggs", mode: "dine", en: "Braised sides: eggs", zh: "滷味小菜：蛋類" },
  // Frozen delivery
  { id: "frozen-beef", mode: "frozen", en: "Frozen beef series", zh: "牛肉系列" },
  { id: "frozen-pork", mode: "frozen", en: "Frozen pork series", zh: "豬肉系列" },
  { id: "frozen-duck", mode: "frozen", en: "Frozen duck & poultry series", zh: "鴨禽系列" },
  { id: "frozen-soy", mode: "frozen", en: "Frozen soy series", zh: "豆製品系列" },
  { id: "frozen-classic", mode: "frozen", en: "Frozen classic small bites", zh: "經典小點" },
];

// From mildest to hottest. The order matters: "up to medium" means this order.
export const SPICE_LEVELS = [
  { id: "none", en: "Not spicy", zh: "不辣" },
  { id: "mild", en: "Mild", zh: "微辣" },
  { id: "light", en: "Light", zh: "小辣" },
  { id: "medium", en: "Medium", zh: "中辣" },
  { id: "hot", en: "Hot", zh: "大辣" },
];

export const ALLERGENS = [
  { id: "soy", en: "Soy", zh: "大豆" },
  { id: "gluten", en: "Gluten (wheat)", zh: "麩質（小麥）" },
  { id: "peanut", en: "Peanut", zh: "花生" },
  { id: "egg", en: "Egg", zh: "蛋" },
  { id: "sesame", en: "Sesame", zh: "芝麻" },
  { id: "fish", en: "Fish", zh: "魚" },
  { id: "shellfish", en: "Shellfish", zh: "甲殼類" },
];

const ALL_SPICE = ["none", "mild", "light", "medium", "hot"];
const NOODLE_ALLERGENS = ["gluten", "soy"];

// [id, English, Chinese, category, small NT$, large NT$, extra]. extra: "top" for a
// popular TOP item, "noBeef" to force beef:false, "allergens" to add to the noodle default.
const SIZED = [
  ["beef-noodle", "Original beef noodle soup", "原汁牛肉麵", "beef-noodles", 120, 140, "top"],
  ["tendon-noodle", "Beef tendon noodle soup", "牛筋麵", "beef-noodles", 120, 140, "top"],
  ["tripe-noodle", "Beef tripe noodle soup", "牛肚麵", "beef-noodles", 120, 140, "top"],
  ["half-tendon-half-beef-noodle", "Half tendon, half beef noodle soup", "半筋半肉麵（牛筋＋牛肉）", "beef-noodles", 140, 160, "top"],
  ["tripe-beef-noodle", "Beef tripe & beef noodle soup", "牛肚＋牛肉麵", "beef-noodles", 140, 160, "top"],
  ["tripe-tendon-noodle", "Beef tripe & tendon noodle soup", "牛肚＋牛筋麵", "beef-noodles", 140, 160, "top"],
  ["triple-beef-noodle", "Triple beef noodle soup (beef, tripe, tendon)", "牛肉＋牛肚＋牛筋麵", "beef-noodles", 160, 180, "top"],
  ["shrimp-egg-fried-rice", "Shrimp & egg fried rice", "蝦仁蛋炒飯", "rice-fried", 95, 115, "top,noBeef,egg,shellfish"],
  ["beef-fried-rice", "Beef fried rice", "牛肉炒飯", "rice-fried", 120, 140, "top,egg"],
  ["pork-egg-fried-rice", "Shredded pork & egg fried rice", "肉絲蛋炒飯", "rice-fried", 70, 85, "egg"],
  ["braised-pork-rice", "Braised pork rice", "滷肉飯", "rice-fried", 40, 60, ""],
  ["pork-rib-crisp-noodle", "Crispy pork rib noodle soup", "排骨酥麵", "home-noodles", 90, 100, ""],
  ["pork-liver-noodle", "Pork liver noodle soup", "豬肝麵", "home-noodles", 80, 90, ""],
  ["wonton-noodle", "Wonton noodle soup", "餛飩麵", "home-noodles", 70, 80, ""],
  ["hot-sour-noodle", "Hot & sour noodle soup", "酸辣麵", "home-noodles", 70, 85, "egg"],
  ["sesame-paste-noodle", "Sesame paste noodles (dry)", "麻醬麵", "home-noodles", 55, 65, "sesame,peanut"],
  ["plain-noodle-soup", "Plain noodle soup", "陽春麵（湯）", "home-noodles", 45, 60, ""],
  ["plain-noodle-dry", "Plain noodles (dry)", "陽春麵（乾）", "home-noodles", 45, 60, ""],
  ["pork-rib-crisp-soup", "Crispy pork rib soup", "排骨酥湯", "soups", 70, 90, ""],
];

// [id, English, Chinese, category, NT$, vegetarian, beef, top, allergens]. Single-size dishes.
const SINGLES = [
  ["pork-chop-rice", "Pork chop rice set", "豬肉排飯", "rice-fried", 100, false, false, false, ["gluten", "soy"]],
  ["pork-knuckle-rice", "Braised pork knuckle rice set", "腿庫飯", "rice-fried", 100, false, false, false, ["soy"]],
  ["veggie-braised-rice", "Vegetable braised-sauce rice set", "青蔬滷肉飯", "rice-fried", 90, false, false, false, ["soy"]],
  ["signature-beef-rice", "Signature beef rice set", "招牌牛肉飯", "rice-fried", 130, false, true, false, ["soy"]],
  ["signature-pork-belly-rice", "Signature pork septum rice set", "招牌隔間肉飯", "rice-fried", 100, false, false, false, ["soy"]],
];

// Braised side dishes (滷味小菜), priced per portion.
const BRAISED = [
  { id: "dried-tofu", en: "Braised dried tofu", zh: "滷豆干", price: 20, category: "tofu", allergens: ["soy"], vegetarian: true },
  { id: "kelp-knots", en: "Kelp knots", zh: "海帶", price: 20, category: "vegetables", allergens: [], vegetarian: true },
  { id: "pig-ear", en: "Pig ear", zh: "豬耳朵", price: 50, category: "meat", allergens: [], vegetarian: false },
  { id: "intestine", en: "Braised pork intestine", zh: "滷大腸", price: 55, category: "meat", allergens: [], vegetarian: false },
  { id: "rice-blood-cake", en: "Rice blood cake", zh: "米血糕", price: 30, category: "meat", allergens: ["peanut"], vegetarian: false },
  { id: "braised-egg", en: "Braised egg", zh: "滷蛋", price: 15, category: "eggs", allergens: ["egg"], vegetarian: true },
];

// Frozen braised packs: [id, English, Chinese, category, NT$, weight EN, weight ZH, beef, allergens].
const FROZEN = [
  ["frozen-beef-shank", "Signature US Choice beef shank (frozen pack)", "招牌美國 Choice 牛腱心（冷凍）", "frozen-beef", 330, "About half a shank (300 g)", "一份約半條腱子（300g）", true, []],
  ["frozen-beef-tripe", "Braised beef tripe (frozen pack)", "滷牛肚（冷凍）", "frozen-beef", 270, "About 1/4 honeycomb tripe (300 g)", "一份約 1/4 個蜂巢肚（300g）", true, []],
  ["frozen-beef-tendon", "Braised beef tendon (frozen pack)", "滷牛筋（冷凍）", "frozen-beef", 270, "About 1 tendon (300 g)", "一份約 1 條牛筋（300g）", true, []],
  ["frozen-pork-tongue", "Braised pork tongue (frozen pack)", "滷豬舌頭（冷凍）", "frozen-pork", 150, "1 piece (about 180 g)", "一份 1 條（約 180g）", false, []],
  ["frozen-pork-tail", "Braised pork tail (frozen pack)", "滷豬尾巴（冷凍）", "frozen-pork", 150, "3-4 pieces (about 200 g)", "一份 3-4 條（約 200g）", false, []],
  ["frozen-pork-intestine", "Braised pork large intestine (frozen pack)", "滷大腸（冷凍）", "frozen-pork", 120, "About 1/2 intestine (200 g)", "一份約 1/2 條大腸（200g）", false, []],
  ["frozen-pork-septum", "Braised pork septum (frozen pack)", "滷隔間肉（冷凍）", "frozen-pork", 120, "About 1/2 set (200 g)", "一份約 1/2 付（200g）", false, []],
  ["frozen-pork-small-intestine", "Braised pork small intestine (frozen pack)", "滷粉腸（冷凍）", "frozen-pork", 110, "About 1/3 piece (200 g)", "一份約 1/3 條（200g）", false, []],
  ["frozen-pig-ear", "Braised pig ear (frozen pack)", "滷豬耳朵（冷凍）", "frozen-pork", 75, "About 1 pair (150 g)", "一份約 1 付（150g）", false, []],
  ["frozen-pig-skin", "Braised pig head skin (frozen pack)", "滷豬頭皮（冷凍）", "frozen-pork", 60, "About 1/4 sheet (150 g)", "一份約 1/4 片（150g）", false, []],
  ["frozen-duck-head", "Braised duck head (frozen pack)", "滷鴨頭（冷凍）", "frozen-duck", 150, "3 pieces (about 300 g)", "一份 3 顆（約 300g）", false, []],
  ["frozen-duck-wing", "Braised duck wing (frozen pack)", "滷鴨翅（冷凍）", "frozen-duck", 100, "4 pieces (about 240 g)", "一份 4 支（約 240g）", false, []],
  ["frozen-duck-gizzard", "Braised duck gizzard (frozen pack)", "滷鴨胗（冷凍）", "frozen-duck", 120, "4 pieces (about 200 g)", "一份 4 顆（約 200g）", false, []],
  ["frozen-tofu-skin-roll", "Braised bean curd sheets (frozen pack)", "滷豆包（冷凍）", "frozen-soy", 50, "5 pieces (about 150 g)", "一份 5 片（約 150g）", false, ["soy"]],
  ["frozen-large-dried-tofu", "Braised large dried tofu (frozen pack)", "滷大豆干（冷凍）", "frozen-soy", 45, "5 pieces (about 250 g)", "一份 5 片（約 250g）", false, ["soy"]],
  ["frozen-thin-dried-tofu", "Braised thin dried tofu (frozen pack)", "滷薄豆干（冷凍）", "frozen-soy", 45, "8 pieces (about 200 g)", "一份 8 片（約 200g）", false, ["soy"]],
  ["frozen-peanuts", "Braised peanuts (frozen pack)", "滷花生（冷凍）", "frozen-classic", 70, "200 g", "一份 200g", false, ["peanut"]],
  ["frozen-braised-eggs", "Braised eggs (frozen pack)", "滷蛋（冷凍）", "frozen-classic", 70, "5 eggs (about 300 g)", "一份 5 顆（約 300g）", false, ["egg"]],
  ["frozen-rice-blood-cake", "Rice blood cake (frozen pack)", "滷米血（冷凍）", "frozen-classic", 50, "5 pieces (about 250 g)", "一份 5 片（約 250g）", false, []],
  ["frozen-kelp", "Braised kelp (frozen pack)", "滷海帶（冷凍）", "frozen-classic", 35, "4-5 strips (150 g)", "一份約 4-5 條（150g）", false, []],
];

function buildMenu() {
  const items = [];
  for (const [id, en, zh, category, small, large, extra] of SIZED) {
    const flags = extra.split(",");
    const beef = !flags.includes("noBeef") && (zh.includes("牛") || en.toLowerCase().includes("beef"));
    const allergens = [...NOODLE_ALLERGENS];
    for (const extraAllergen of ["egg", "sesame", "peanut", "fish", "shellfish"]) {
      if (flags.includes(extraAllergen)) {
        allergens.push(extraAllergen);
      }
    }
    for (const [suffix, price, sizeEn, sizeZh, size] of [["s", small, "small bowl", "小碗", "small"], ["l", large, "large bowl", "大碗", "large"]]) {
      items.push({
        id: `${id}-${suffix}`, mode: "dine", en: `${en} (${sizeEn})`, zh: `${zh}（${sizeZh}）`, price,
        category, size, spice: ALL_SPICE, allergens, vegetarian: false, beef, top: flags.includes("top"),
      });
    }
  }
  for (const [id, en, zh, category, price, vegetarian, beef, top, allergens] of SINGLES) {
    items.push({ id, mode: "dine", en, zh, price, category, size: null, spice: ALL_SPICE, allergens, vegetarian, beef, top });
  }
  for (const item of BRAISED) {
    items.push({ ...item, mode: "dine", size: null, spice: ALL_SPICE, beef: false, top: item.id === "braised-egg" });
  }
  for (const [id, en, zh, category, price, weightEn, weightZh, beef, allergens] of FROZEN) {
    items.push({
      id, mode: "frozen", en, zh, price, category, size: null, spice: ["none"], allergens,
      vegetarian: false, beef, top: ["frozen-beef-shank", "frozen-beef-tripe", "frozen-braised-eggs"].includes(id),
      weight: { en: weightEn, zh: weightZh },
    });
  }
  return items;
}

export const MENU = buildMenu();

// The shop's real order of the dine-in and the delivery menus is kept: popular items first
// in each mode is done by the page with item.top.
export const FREE_SHIPPING_THRESHOLD = 1200;
export const COLD_CHAIN_FEE = 160;
