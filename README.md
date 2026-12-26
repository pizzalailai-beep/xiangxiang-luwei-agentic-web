# Xiangxiang Luwei 鄉香滷味小吃 — a 3-site Open Agentic Web submission

**Xiangxiang Luwei — Est. 1981, Donghai Business District, Taichung (12-Spice Heritage Brine 12 味老滷).**

Xiangxiang Luwei began in 1981 as one of the first restaurants in Taichung's Donghai Business
District. Its signature beef shank is US Choice grain-fed beef (美國 Choice 級穀飼牛腱心), simmered the
old way in a 12-spice heritage brine. Frozen packs come from the same pot as the dine-in food, are
vacuum-packed, thaw-and-eat, and ship nationwide by cold-chain (free shipping from NT$1,200).

This repository is three independent, **100% static** sites (HTML, CSS and ES modules, no build
step to serve). Each folder deploys on its own to Cloudflare Pages. Each has its own agent network,
and the Customer and Merchant agents call the Delivery agent using Open Agentic Web (closed peer policy,
`allowed_peers`, action bridge, confirmation in a window). Every site is English by default, with a
one-click toggle to Traditional Chinese (繁體中文). **No site has a password or a login**: judges can
test everything freely.

| | Site | Folder | Network (front agent) | Local origin |
|---|---|---|---|---|
| 1 | **Customer site**: menu, cart, demo order | `/` (repo root) | `xiangxiang_customer` (`xiangxiang_assistant`) | http://127.0.0.1:8096 |
| 2 | **Delivery & Cold-Chain Shipping** | `sites/delivery/` | `delivery_service` (`delivery_assistant`) | http://127.0.0.1:8097 |
| 3 | **Merchant Counter & Kitchen** | `sites/merchant/` | `xiangxiang_merchant` (`merchant_assistant`) | http://127.0.0.1:8098 |

## Live sites

| Site | Live URL | Cloudflare Pages |
|---|---|---|
| Customer site | https://agent.luwei.store | https://xiangxiang-agent.pages.dev |
| Delivery & Cold-Chain Shipping | https://delivery.luwei.store | https://xiangxiang-delivery.pages.dev |
| Merchant Counter & Kitchen | https://merchant.luwei.store | https://xiangxiang-merchant.pages.dev |

The live sites are built with `scripts/build_deploy.mjs` for these three HTTPS origins, so the
customer and merchant assistants call `https://delivery.luwei.store/delivery_service` as their partner.

## Try it in 60 seconds

1. On Customer, filter the photographed menu, add a dish, and place a demo order from the cart.
2. On Delivery, quote a district or a cold-chain shipment, then dispatch from the page form using
   sample recipient details to get a demo tracking number.
3. On Merchant, accept an order, try the weigh-in calculator, or toggle an item sold out.

These page controls work without an AI key. To try the assistant on any site, open **AI model settings**
in the chat, choose your provider, paste your own key and select **Save and start**.

## What each site does

### 1. Customer site (repo root)

* **69 photographed items** across two menu modes (NT$):
  * *Dine-in / Takeout hot food*: 49 items covering beef noodle soups, home-style noodles, fried rice,
    rice sets, soup and **braised side dishes 滷味小菜** such as tofu, kelp, pig ear and braised egg.
    Many bowls have **small and large** options. Each item is tagged
    **Contains beef / Beef-free**, **Popular TOP** items are marked, there are 5 spice levels (不辣, 微辣,
    小辣, 中辣, 大辣) and allergens on every card.
  * *Nationwide cold-chain frozen delivery*: 20 frozen braised packs (beef shank NT$330, tripe and
    tendon NT$270, pork, duck, soy, eggs and more) with portion weights, and a **live free-shipping
    progress bar to NT$1,200** in the cart.
* Filters: mode, category, beef-free / beef only, Popular TOP, not spicy, vegetarian, allergens.
* Checkout: pickup, **local Taichung delivery** in all 11 districts listed below (hot food) or **cold-chain shipping** (frozen packs);
  hot food and frozen packs cannot share one order. The delivery fee is quoted by the partner site.
* Actions: `get_shop_state`, `find_menu_items` (mode, beef, Popular TOP and more), `recommend_combo`,
  `add_to_cart`, `set_cart_quantities`, and the irreversible `place_demo_order` (confirmation dialog).
* The expandable About section in the footer links to the Delivery and Merchant sites.
* Cart quantities are capped at 99 per item and spice level.

### 2. Delivery & Cold-Chain Shipping (`sites/delivery/`)

* **Local Taichung runner**: fee and minutes by district (Longjing/Donghai, Shalu, Xitun, Nantun, Dadu,
  North, West, Central, East, South, Beitun).
* **Taiwan cold-chain frozen shipping**: main island NT$160, **free from NT$1,200** of frozen packs;
  outlying islands NT$360, never free; convenience-store frozen pickup NT$99 (main island, never free);
  arrival 3 to 5 days (islands 5 to 8).
* Actions: reads `get_delivery_state`, `quote_local_delivery`, `quote_cold_chain`, `track_shipment`; and
  the irreversible `dispatch_demo_delivery`, which creates a demo tracking number such as
  `TW-LC1001` (local) or `TW-CC1002` (cold-chain) and lists it in the **live tracking** list.
* The same five actions are shared through the **action bridge** with the customer and merchant
  sites. On the Delivery site, the assistant opens a **browser confirmation form** with the quote.
  A dispatch requested by another site opens a **confirmation window** on the Delivery site. The
  visitor types the recipient’s name and address into the form or window and gets demo tracking
  information after confirming. Keep recipient details out of chat.

### 3. Merchant Counter & Kitchen (`sites/merchant/`)

* **Today's demo order queue** (dine-in, takeout, local delivery, cold-chain): accept, mark ready,
  complete or cancel; the browser confirms completion and cancellation. Delivery orders show their
  tracking number and free-shipping status.
* **One-click sold-out board** (品項售完開關): beef tendon / tripe noodles, signature beef shank, dried
  tofu, hundred-layer tofu, duck blood and more.
* **Weigh-in luwei calculator** (滷味秤重金額計算): grams to whole NT$ at NT$45 per 100 g,
  rounded to the nearest dollar with a NT$10 minimum. Enter weight for automatic pricing, or leave
  weight blank to enter a manual amount. Add the platter and its spice level to an order or a new ticket.
* **Shop status switch** (營業中 / 臨時休息 / 已打烊), and **ingredient inventory with restock alerts**
  (beef shank, tripe, tofu, kelp, duck blood, cabbage, noodles and more, with par level, low-stock badge
  and a suggested quantity list).
* Actions: `get_merchant_state`, `update_order_status`, the irreversible `close_order`,
  `toggle_item_sold_out`, `add_weighed_luwei`, `set_shop_status`, `get_restock_list`. The bridge shares only the shop status and the sold-out items.

## Cross-site agent interaction

```text
 customer agent ──(after visitor consent)──▶ delivery_service ◀──(after visitor consent)── merchant agent
   allowed_peers: [delivery]                  bridge callers: [customer, merchant]            allowed_peers: [delivery]
```

* `agent-manifest.json`: `peer_policy.mode` is `"closed"`. The customer and merchant sites list the
  delivery origin in `allowed_peers`; the delivery site calls nobody (`allowed_peers: []`).
* `*.hocon` / `*.network.json`: the caller's front agent lists the partner's exact network URL
  (`http://127.0.0.1:8097/delivery_service`) in `tools`, with a `link_labels` name and the official
  `partner_rules`. The runtime asks the visitor before every partner call.
* `bridge/bridge-actions.js` on the delivery site lists the callers' exact origins in `callerOrigins`.
  The dispatch uses `confirmsInWindow` and opens `bridge/dispatch-window.js` on the delivery origin.
* Example: *"I want frozen beef shank, tripe and tendon shipped to Taipei. Is shipping free?"* The customer
  agent fills the cart (NT$870 for the three packs), asks `delivery_service` for a quote, and says how much more is
  needed for NT$1,200. Then: *"Dispatch it."* places the demo order, and a window on the delivery site asks
  the visitor to confirm and type the address. The merchant agent can do the same for a rider
  and attach the tracking number to the order with `update_order_status`.

## Run the three sites locally

You need Node.js 22 or newer and a static server that sends the CORS headers other agent sites and the
conformance check expect (the official one in the Open Agentic Web repository):

```bash
SERVE=/path/to/agentic-web/skills/agentify-website/scripts/serve_site.mjs
node $SERVE .               --port 8096 &   # customer  http://127.0.0.1:8096/
node $SERVE sites/delivery  --port 8097 &   # delivery  http://127.0.0.1:8097/
node $SERVE sites/merchant  --port 8098 &   # merchant  http://127.0.0.1:8098/
```

Open the three pages in one browser. Add an AI key to try the assistants (below). Stop the servers with
`kill %1 %2 %3` when done.

### Add your AI key (BYOK)

1. Open a page and scroll to the **Ask ...** section, then expand **⚙ AI model settings**.
2. Paste an API key for the default provider (hosted [Otari](https://otari.ai)), or choose
   **Connect with OpenRouter** / **Connect with Otari**, or pick another provider.
3. Select **Save and start**, then ask, for example: *"I don't eat beef. What hot dishes can I get under
   NT$200?"*, *"How much is cold-chain shipping to the main island for NT$900 of frozen packs?"*,
   *"Mark beef tripe noodles sold out"* (merchant), or *"現在有營業嗎？"*.

The key stays in your browser and goes only to the model router you chose. **No key or password is in
this repository.** On `localhost` the runtime copies saved setups into a cookie for 180 days, so use a key
with a low spending limit for tests and select **Delete setup** afterwards.

## Tests and conformance

```bash
node --test "tests/*.test.mjs"      # customer, delivery, merchant, deployment build, hygiene
```

The tests use the real runtime, the real page code, a scripted model and a stand-in for the DOM. They
check the networks and manifests, every action, the confirmation dialogs and windows, the bilingual UI,
the deployment script, that no third-party brand name or secret is in the repository, and that every JSON
and JavaScript file is valid.

Official Stage 1 conformance (all three must report `Result: PASS`; start the three servers first):

```bash
C=/path/to/agentic-web/conformance/check_site.mjs
node $C http://127.0.0.1:8096 --local-site --scripted-only
node $C http://127.0.0.1:8097 --local-site --scripted-only
node $C http://127.0.0.1:8098 --local-site --scripted-only
node /path/to/agentic-web/skills/agentify-website/scripts/check_partner.mjs http://127.0.0.1:8097/delivery_service --origin http://127.0.0.1:8096
node /path/to/agentic-web/skills/agentify-website/scripts/check_partner.mjs http://127.0.0.1:8097/delivery_service --origin http://127.0.0.1:8098
```

(`S2` warns only because local test addresses use `http`.)

## Rebuild a network after editing its `.hocon`

Each site's `*.hocon` is the source of truth for its `*.network.json`. After editing it, from the site's
folder:

```bash
node /path/to/agentic-web/skills/agentify-website/scripts/build_network.mjs xiangxiang_customer.hocon --manifest agent-manifest.json
```

(`delivery_service.hocon` in `sites/delivery/`, `xiangxiang_merchant.hocon` in `sites/merchant/`.) This
also rewrites `agent-mcp.json`, `.well-known/*` and `bridge/`. The customer instructions are longer than
the builder's 5,000-character guideline (a warning, not an error).

## Deploy: three Cloudflare Pages projects

Each site folder is a complete static site with its own `_headers` (CORS `*` on the public discovery
files, the official CSP on `runtime/sandbox-worker.js`, nothing that blocks framing of `bridge/`).

1. **Build the three folders for the public origins.** Pick the three Pages URLs first (for example
   the live URLs `https://agent.luwei.store`, `https://delivery.luwei.store`,
   `https://merchant.luwei.store`), then:

   ```bash
   node scripts/build_deploy.mjs dist \
     --customer https://agent.luwei.store \
     --delivery https://delivery.luwei.store \
     --merchant https://merchant.luwei.store
   ```

   The script copies each site into `dist/customer`, `dist/delivery`, `dist/merchant`, replaces the three
   local origins everywhere (`allowed_peers`, the partner network URLs and `link_labels`, the bridge's
   `callerOrigins`, the partner links), rebuilds each network with the official `build_network.mjs` (it
   looks for it next to this repo, or pass `--builder`), and refuses any origin that is not `https`.
   The output folder must not exist yet.
2. **Create three Cloudflare Pages projects** (Workers & Pages → Create → Pages), one per folder:
   *Direct Upload* of `dist/customer`, `dist/delivery`, `dist/merchant` (or connect a repo with
   *build command: none* and *output directory* set to the folder). Use the project names that match the
   URLs above.
3. Open each site, check `https://<site>/agent-manifest.json` and run the conformance check against the
   public URLs (drop `--local-site`).

To deploy only one site, run the script and upload just that folder; its partners must be deployed at the
origins you gave.

## Files

```text
index.html styles.css site.js script.js site-actions.js chat-follow.js   the customer site
data/menu.js data/store.js data/i18n.js                                  menus, shop facts, UI text
xiangxiang_customer.hocon / .network.json   agent-manifest.json   links.json   agent-mcp.json
bridge/        action bridge (shares get_shop_state with the delivery and merchant sites)
.well-known/   nsdeploy.json, nsdeploy-agent.json        _headers   favicon.svg   fonts/   runtime/
sites/delivery/   the delivery site: data/rates.js, data/action-defs.js, bridge/dispatch-window.js ...
sites/merchant/   the merchant site: data/shop.js ...
scripts/build_deploy.mjs   rewrite the origins and build the three deployable folders
tests/         node --test suites for the three sites, the deployment build and hygiene
```

## Known limitations

* Everything is a demo: orders, shipments and counter state are simulated and kept in the browser's
  storage (`localStorage`), per origin. The merchant's sold-out board and the customer menu are not
  synced across sites; the merchant bridge only exposes the shop status and sold-out items.
* Contact details are labeled placeholders; only the public district (Donghai Business District) is
  given. Fees, times and stock are sample data, not a carrier's or the shop's real figures.
* Allergens and the vegetarian flag are the demo's best reading; the shared brine contains soy and
  wheat, and may contain meat stock. Always ask the shop.
* A hosted assistant needs the visitor's own AI key (BYOK), as the official runtime asks.
* The conformance check was run with `--scripted-only`: it does not confirm that a real model accepts the
  pages' requests (check `P2` is informational).

## License

Apache License 2.0 — see [LICENSE](LICENSE). The browser runtime in `runtime/` is the official Open
Agentic Web runtime with the local changes documented in [runtime/README.md](runtime/README.md).
Its license is in [runtime/LICENSE.txt](runtime/LICENSE.txt). The sites bundle Fredoka and Nunito under
the SIL Open Font License 1.1. They also load Noto Sans TC from Google Fonts, and the Customer site
loads Noto Serif TC from the same service.

All dish photos are original photos of 鄉香滷味小吃 (Xiangxiang Luwei), taken and owned by the entrant
and released under the repository’s Apache-2.0 license. The pages use no third-party logos or trademarks.
