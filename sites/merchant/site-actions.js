// Registers the merchant counter's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Each action wraps a method on App, so the assistant and the page's own buttons follow one
// set of rules. Terminal transitions require the runtime’s confirmation.
import { App } from "./script.js";
import { INGREDIENTS, ITEMS, SHOP_STATUSES, SPICE_LEVELS } from "./data/shop.js";

/**
 * Describes the counter's operations as actions the agents can call.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.getStateAction());
    actions.register(SiteActions.updateOrderAction());
    actions.register(SiteActions.closeOrderAction());
    actions.register(SiteActions.toggleSoldOutAction());
    actions.register(SiteActions.addWeighedAction());
    actions.register(SiteActions.setShopStatusAction());
    actions.register(SiteActions.getRestockAction());
  }

  /**
   * Describe the read of the whole counter.
   *
   * :return: The action definition.
   */
  static getStateAction() {
    return {
      name: "get_merchant_state",
      description: "Read the counter: shop status, today's demo order queue (each order's id, channel dine_in / takeout / local_delivery / cold_chain, status, items, weighed platters, total, tracking number and whether it still needs a rider or shipment), the sold-out items and all key items, the weigh-in rate, and the restock list. Call it before answering about any of these, and again in each turn that needs it: the visitor can also use the page.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.getState(),
    };
  }

  /**
   * Describe the write that moves an order along.
   *
   * :return: The action definition.
   */
  static updateOrderAction() {
    return {
      name: "update_order_status",
      description: "Call it only when the visitor asks. Move new orders to accepted and accepted orders to ready. Use website_close_order for cancelled or completed. Also attaches a delivery tracking number (such as TW-LC1001) that delivery_service gave, to a local_delivery or cold_chain order. Returns the order, or ok false with the allowed next statuses.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["orderId"],
        properties: {
          orderId: { type: "string", maxLength: 20, description: "The order id from get_merchant_state, such as A-102 or D-201." },
          status: { type: "string", maxLength: 20, description: "Use accepted or ready. For cancelled or completed, call website_close_order." },
          trackingNumber: { type: "string", maxLength: 20, description: "A tracking number from delivery_service to attach to a delivery order." },
        },
      },
      execute: args => App.updateOrder(args),
    };
  }

  static closeOrderAction() {
    return {
      name: "close_order",
      description: "Only when asked, cancel a new or accepted order, or complete a ready order. The browser asks the visitor to confirm this final change.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["orderId", "status"],
        properties: {
          orderId: { type: "string", maxLength: 20, description: "An order id from get_merchant_state." },
          status: { type: "string", enum: ["cancelled", "completed"] },
        },
      },
      execute: args => App.closeOrder(args),
    };
  }

  /**
   * Describe the one-command sold-out switch.
   *
   * :return: The action definition.
   */
  static toggleSoldOutAction() {
    return {
      name: "toggle_item_sold_out",
      description: "Call it only when the visitor asks. Mark one key menu item sold out, or back in stock, in one command. Give soldOut true or false; leave it out to flip the item. Returns the item and the list of sold-out items.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["itemId"],
        properties: {
          itemId: { type: "string", enum: ITEMS.map(item => item.id), description: "The item id from get_merchant_state." },
          soldOut: { type: "boolean", description: "True for sold out, false for back in stock. Leave it out to flip." },
        },
      },
      execute: args => App.toggleSoldOut(args),
    };
  }

  /**
   * Describe the write that adds a weighed braised platter.
   *
   * :return: The action definition.
   */
  static addWeighedAction() {
    return {
      name: "add_weighed_luwei",
      description: "Call it only when the visitor asks. Add a weighed braised platter, priced by an NT$ amount at a spice level, to an open order, or to a new counter ticket when orderId is left out. Give grams when the visitor specifies weight. The site computes the price with a NT$10 minimum. Otherwise give amount. Returns the order with its new total.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["spice"],
        properties: {
          amount: { type: "integer", minimum: 10, maximum: 3000, description: "The platter's price in whole NT$ when no weight is given." },
          spice: { type: "string", enum: SPICE_LEVELS.map(level => level.id), description: "none, mild, light, medium or hot." },
          grams: { type: "integer", minimum: 1, maximum: 5000, description: "The weight in grams, if known." },
          orderId: { type: "string", maxLength: 20, description: "An open order id. Leave out for a new counter ticket." },
          channel: { type: "string", enum: ["takeout", "dine_in"], description: "For a new ticket: takeout (default) or dine_in." },
          note: { type: "string", maxLength: 80, description: "A short note, if any." },
        },
      },
      execute: args => App.addWeighed(args),
    };
  }

  /**
   * Describe the write that sets the shop status.
   *
   * :return: The action definition.
   */
  static setShopStatusAction() {
    return {
      name: "set_shop_status",
      description: "Call it only when the visitor asks. Switch the shop status between open (營業中), break (臨時休息) and closed (已打烊), with an optional short reason. Returns the new status.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["status"],
        properties: {
          status: { type: "string", enum: SHOP_STATUSES.map(entry => entry.id), description: "open, break or closed." },
          reason: { type: "string", maxLength: 120, description: "Why, such as the stock ran out." },
        },
      },
      execute: args => App.setShopStatus(args),
    };
  }

  /**
   * Describe the read that lists what to restock.
   *
   * :return: The action definition.
   */
  static getRestockAction() {
    return {
      name: "get_restock_list",
      description: "Read the ingredient inventory against its par levels: each ingredient's stock, par, level (ok, low or critical) and, for low ones, the suggested quantity to buy. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          lowOnly: { type: "boolean", description: "True to list only the ingredients below par." },
        },
      },
      execute: SiteActions.restock,
    };
  }

  /**
   * Read the restock list.
   *
   * :param args: The validated arguments.
   * :return: The restock result, with only low ingredients when asked.
   */
  static restock(args) {
    const result = App.restockList();
    const items = args.lowOnly ? result.items.filter(entry => entry.level !== "ok") : result.items;
    return { ok: true, lowCount: result.lowCount, ingredientCount: INGREDIENTS.length, items: items };
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
