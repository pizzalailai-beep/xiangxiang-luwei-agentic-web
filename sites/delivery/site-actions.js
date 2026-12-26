// Registers the delivery site's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// The definitions are in data/action-defs.js, shared with the action bridge. Each action
// wraps a method on App, so the assistant and the page's own forms follow one set of rules.
import { ActionDefs } from "./data/action-defs.js";

/**
 * Registers the delivery page's actions: four reads and the irreversible demo dispatch,
 * which the runtime confirms with the visitor first.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(ActionDefs.getState());
    actions.register(ActionDefs.quoteLocal());
    actions.register(ActionDefs.quoteCold());
    actions.register(ActionDefs.trackShipment());
    actions.register(SiteActions.dispatchAction());
  }

  /**
   * Describe the irreversible demo dispatch that the visitor must confirm.
   *
   * :return: The action definition.
   */
  static dispatchAction() {
    return {
      name: "dispatch_demo_delivery",
      description: "Dispatch a demo delivery and create a tracking number (such as TW-LC1001), after the visitor confirms in the browser. Quote first with website_quote_local_delivery or website_quote_cold_chain and pass the quoted fee as expectedFee. The visitor enters the recipient's name and address in the browser confirmation form. Never ask for them in chat. Nothing is picked up, paid or shipped. Returns the tracking number and its stages, or ok false with a reason.",
      effect: "irreversible",
      inputSchema: ActionDefs.dispatchSchema(),
      execute: async (args, { signal }) => {
        const { AssistantMount } = await import("./site.js");
        return AssistantMount.confirmDispatch(args, signal);
      },
    };
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
