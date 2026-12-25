// The actions this site shares with other agent sites, through its action bridge.
// bridge/agent-manifest.json loads this module in the bridge frame, which has no delivery
// page. So it reads the rates and the shipments through the page module's static helpers
// (App), with the same definitions the page's own assistant uses (data/action-defs.js).
//
// Four reads are shared. The dispatch is a write, so the runtime runs it in a window on this
// site that the visitor sees (dispatch-window.js): the visitor types the recipient's name
// and address there, and the calling assistant gets back only the tracking number.
import { ActionDefs } from "../data/action-defs.js";
import { DispatchWindow } from "./dispatch-window.js";

/**
 * Shares the delivery quotes, tracking and the demo dispatch with the partner sites.
 */
class BridgeActions {
  /**
   * The sites allowed to call these actions, as exact origins: the customer site and the
   * merchant counter site. scripts/build_deploy.mjs rewrites them for the public origins.
   */
  static CALLERS = [
    "http://127.0.0.1:8096",
    "http://127.0.0.1:8098",
  ];

  /**
   * Register the shared reads and the dispatch with the bridge's registry.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    for (const definition of [ActionDefs.getState(), ActionDefs.quoteLocal(), ActionDefs.quoteCold(), ActionDefs.trackShipment()]) {
      actions.register({ ...definition, availability: "bridge", callerOrigins: BridgeActions.CALLERS });
    }
    actions.register(DispatchWindow.definition(BridgeActions.CALLERS));
  }
}

export const registerActions = BridgeActions.registerActions;
