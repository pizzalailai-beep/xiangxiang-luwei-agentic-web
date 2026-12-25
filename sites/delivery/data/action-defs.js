// The action definitions the delivery assistant uses, both on this site's own page
// (site-actions.js) and for other sites through the action bridge (bridge/bridge-actions.js).
// One place keeps the names, the descriptions and the argument schemas the same on both, so
// the network's instructions fit both. Each route adds its own policy: the page registers
// them local-only, and the bridge registers them for the callers it lists.
import { App } from "../script.js";
import { Rates } from "./rates.js";

/**
 * Describes the five delivery actions: four reads and the irreversible dispatch.
 */
export class ActionDefs {
  /**
   * The read of the rates, the runner's hours, the clock and the shipments.
   *
   * :return: The action definition, without policy.
   */
  static getState() {
    return {
      name: "get_delivery_state",
      description: "Read the delivery rates and rules: the Taichung districts with their local runner fee and minutes, the cold-chain regions with fee, free-shipping threshold (NT$1,200, main island) and arrival days, the runner's hours, today's date and time in Taipei, and the shipments dispatched so far. Changes nothing. Call it before answering about any of these.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.state(),
    };
  }

  /**
   * The read that quotes a local runner delivery.
   *
   * :return: The action definition, without policy.
   */
  static quoteLocal() {
    return {
      name: "quote_local_delivery",
      description: "Quote a local Taichung runner delivery of hot food from the shop (Donghai Business District) to a district: the fee in NT$ and the usual minutes. Changes nothing. Returns ok false with a reason for an unknown district.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["district"],
        properties: {
          district: { type: "string", enum: App.districtIds(), description: "District id from get_delivery_state." },
          orderAmount: { type: "integer", minimum: 0, maximum: 20000, description: "The food total in NT$, if known." },
        },
      },
      execute: ActionDefs.runLocalQuote,
    };
  }

  /**
   * Quote and show a local runner delivery.
   *
   * :param args: The validated arguments.
   * :return: The quote, or a refusal.
   */
  static runLocalQuote(args) {
    if (App.page) {
      const result = App.page.quoteLocal(args);
      App.page.renderLocalQuote(result);
      return result;
    }
    return Rates.quoteLocal(args.district, args.orderAmount ?? 0);
  }

  /**
   * The read that quotes Taiwan cold-chain shipping with the free-shipping rule.
   *
   * :return: The action definition, without policy.
   */
  static quoteCold() {
    return {
      name: "quote_cold_chain",
      description: "Quote Taiwan cold-chain frozen shipping for a destination and a frozen-packs total in NT$: the fee, whether shipping is free (main island home delivery from NT$1,200), how much more is needed for free shipping, and the days to arrive. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["region", "orderAmount"],
        properties: {
          region: { type: "string", enum: App.regionIds(), description: "main_island or outlying_island." },
          orderAmount: { type: "integer", minimum: 0, maximum: 50000, description: "The frozen packs total in whole NT$." },
          method: { type: "string", enum: ["home", "store_pickup"], description: "home (default), or store_pickup (convenience-store frozen pickup, main island only, never free)." },
        },
      },
      execute: ActionDefs.runColdQuote,
    };
  }

  /**
   * Quote and show a cold-chain shipment.
   *
   * :param args: The validated arguments.
   * :return: The quote, or a refusal.
   */
  static runColdQuote(args) {
    if (App.page) {
      const result = App.page.quoteCold(args);
      App.page.renderColdQuote(result);
      return result;
    }
    return Rates.quoteCold(args.region, args.orderAmount, args.method || "home");
  }

  /**
   * The read that tracks a shipment by its tracking number.
   *
   * :return: The action definition, without policy.
   */
  static trackShipment() {
    return {
      name: "track_shipment",
      description: "Track a demo shipment by its tracking number, such as TW-LC1001 or TW-CC1002: the current stage, every stage with whether it is done, the fee and the area. It never returns the recipient's name or address. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["trackingNumber"],
        properties: {
          trackingNumber: { type: "string", maxLength: 20, description: "The tracking number from dispatch_demo_delivery." },
        },
      },
      execute: args => App.track(args.trackingNumber),
    };
  }

  /**
   * The argument schema shared by the page's dispatch and the bridge's dispatch window.
   *
   * :param withRecipient: True to ask for the recipient's name and address as arguments
   *   (the page's own assistant). The bridge's window collects them from the visitor.
   * :return: The input schema.
   */
  static dispatchSchema(withRecipient) {
    const properties = {
      service: { type: "string", enum: ["local", "cold_chain"], description: "local = Taichung runner (hot food); cold_chain = Taiwan frozen shipping." },
      area: { type: "string", enum: [...App.districtIds(), ...App.regionIds()], description: "A district id for local, or main_island / outlying_island for cold_chain." },
      orderAmount: { type: "integer", minimum: 0, maximum: 50000, description: "The order total in whole NT$ (frozen packs total for cold_chain)." },
      method: { type: "string", enum: ["home", "store_pickup"], description: "cold_chain only: home (default) or store_pickup (main island)." },
      orderRef: { type: "string", maxLength: 40, description: "The shop's demo order number, if any, such as DEMO-20261113-001." },
      expectedFee: { type: "integer", minimum: 0, description: "The fee in NT$ the visitor was quoted. The site refuses when it differs." },
    };
    const required = ["service", "area", "orderAmount"];
    if (withRecipient) {
      properties.recipientName = { type: "string", maxLength: 80, description: "The recipient's name, as the visitor typed it to you." };
      properties.address = { type: "string", maxLength: 200, description: "The delivery address, as the visitor typed it to you." };
      required.push("recipientName", "address");
    }
    return { type: "object", additionalProperties: false, required: required, properties: properties };
  }
}
