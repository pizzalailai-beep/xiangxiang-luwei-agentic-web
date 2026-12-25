// The action this site shares with other agent sites, through its action bridge.
// bridge/agent-manifest.json loads this module in the bridge frame, which has no counter
// page. So it reads the shop's state from the browser storage through the page module's
// static helpers (App).
//
// The merchant site shares one read-only action, with the customer site (port 8096) and the
// delivery site (port 8097): whether the shop is open and which items are sold out. It does
// not share the order queue, the customers' names or the stock, and it changes nothing.
import { App } from "../script.js";

/**
 * Shares the shop's status and sold-out items with the partner sites.
 */
class BridgeActions {
  /**
   * The sites allowed to call this action, as exact origins. scripts/build_deploy.mjs
   * rewrites them for the public origins.
   */
  static CALLERS = [
    "http://127.0.0.1:8096",
    "http://127.0.0.1:8097",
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
   * Describe the shared read of the shop status and the sold-out items.
   *
   * :return: The action definition.
   */
  static readStateAction() {
    return {
      name: "get_merchant_state",
      description: "Read whether the Xiangxiang Luwei counter is open, on a break or closed (with the reason), the time in Taipei, and which key items are sold out right now. It shares no orders, names or stock. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: App.availability,
    };
  }
}

export const registerActions = BridgeActions.registerActions;
