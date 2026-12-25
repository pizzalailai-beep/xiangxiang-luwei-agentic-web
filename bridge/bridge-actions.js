// The actions this site shares with other agent sites, through its action bridge.
// bridge/agent-manifest.json loads this module in the bridge frame, which has no shop
// page. So it reads the menu, the hours and the clock from the same data files the page
// uses (data/menu.js, data/store.js), through the page module's static helpers.
// The customer site shares one read-only action with its two partner sites: the delivery
// site (port 8097) and the merchant counter site (port 8098). It changes nothing.
import { App } from "../script.js";

/**
 * Shares one read-only action with the sites listed in CALLERS: the menu, the hours and
 * the clock. It changes nothing, and it has no cart or order to share.
 */
class BridgeActions {
  /**
   * The sites allowed to call this action, as exact origins: the delivery site and the
   * merchant counter site. build_deploy.mjs rewrites them for the public origins.
   */
  static CALLERS = [
    "http://127.0.0.1:8097",
    "http://127.0.0.1:8098",
  ];

  /**
   * Register the shared read with the bridge's registry.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(BridgeActions.readStateAction());
  }

  /**
   * Describe the shared read of the menu, the hours and the clock.
   *
   * :return: The action definition.
   */
  static readStateAction() {
    return {
      name: "get_shop_state",
      description: "Read both menus (hot food and frozen packs: ids, English and Chinese names, prices in NT$, modes, categories, spice options, allergens, vegetarian and beef flags), the current date, weekday and time in Taipei, whether the shop is open now, the opening hours and the shop's facts. Changes nothing. Call it before answering about any of these.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.readState,
    };
  }

  /**
   * Read the menu and the clock.
   *
   * :return: Today, the shop's facts, the legend of ids and the menu.
   */
  static readState() {
    return {
      today: App.today(),
      shop: App.shopFacts(),
      legend: App.legendState(),
      menu: App.menuState(),
    };
  }
}

export const registerActions = BridgeActions.registerActions;
