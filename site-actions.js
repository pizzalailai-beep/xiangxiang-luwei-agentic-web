// Registers Xiangxiang Luwei's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Each action wraps a method on App.page, the page object script.js exports, so the
// assistant and the page's own buttons share one set of rules. This module imports
// script.js by the same URL index.html loads it from, so both use the same page state.
import { MAX_CART_QUANTITY, REGIONS } from "./data/store.js";
import { App } from "./script.js";

/**
 * Describes the shop page's operations as actions the agents can call.
 *
 * The runtime checks arguments against inputSchema before execute runs, and asks the
 * visitor to confirm "irreversible" actions first. Operations refuse bad input by
 * returning {ok: false, reason, field} and change nothing then.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.readStateAction());
    actions.register(SiteActions.findItemsAction());
    actions.register(SiteActions.recommendComboAction());
    actions.register(SiteActions.addToCartAction());
    actions.register(SiteActions.setCartQuantitiesAction());
    actions.register(SiteActions.placeDemoOrderAction());
  }

  /**
   * The input schema property for a menu id.
   *
   * :return: The schema.
   */
  static idSchema() {
    return {
      type: "string",
      enum: App.page.catalogIds(),
      description: "Menu id from website_get_shop_state.",
    };
  }

  /**
   * The input schema property for a spice level.
   *
   * :param description: What the level means in this action.
   * :return: The schema.
   */
  static spiceSchema(description) {
    return {
      type: "string",
      enum: App.page.spiceIds(),
      description: description,
    };
  }

  /**
   * The input schema property for a list of allergens to avoid.
   *
   * :return: The schema.
   */
  static allergensSchema() {
    return {
      type: "array",
      maxItems: App.page.allergenIds().length,
      items: {
        type: "string",
        enum: App.page.allergenIds(),
      },
      description: "Allergen ids to avoid. Items that contain any of them are left out.",
    };
  }

  /**
   * Describe the read action that returns the page's data and current state.
   *
   * :return: The action definition.
   */
  static readStateAction() {
    return {
      name: "get_shop_state",
      description: "Read both menus with their modes (dine = hot food for pickup or local delivery, frozen = nationwide cold-chain packs), with ids, English and Chinese names, NT$ prices, sizes, spice options, allergens, vegetarian, containsBeef / beefFree flags and Popular TOP flags; the cart with its version and the free-shipping progress (NT$1,200 threshold) for frozen packs; the latest demo order in this tab; today's date and time in Taipei; and the shop facts (Est. 1981, Donghai Business District, hours, frozen delivery rules, partner sites). Call it before answering about any of these, and again in each turn that needs it: the visitor can also use the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.readState,
    };
  }

  /**
   * Return a fresh copy of the page state.
   *
   * :return: The page state as plain JSON data.
   */
  static readState() {
    return App.page.getState();
  }

  /**
   * Describe the read action that filters the menu.
   *
   * :return: The action definition.
   */
  static findItemsAction() {
    return {
      name: "find_menu_items",
      description: "Find menu items by mode (dine hot food or frozen packs), beef or beef-free, Popular TOP, category, vegetarian, allergens to avoid, a price limit or 'can be had not spicy'. Every filter is optional; with none, it lists both menus. Changes nothing: not the cart, not the page's filters.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          mode: {
            type: "string",
            enum: ["dine", "frozen"],
            description: "dine = hot food (dine-in, takeout, local delivery); frozen = cold-chain frozen packs.",
          },
          beef: {
            type: "string",
            enum: ["free", "only"],
            description: "free = only items without beef; only = only items that contain beef.",
          },
          topOnly: {
            type: "boolean",
            description: "True to list only the Popular TOP items.",
          },
          category: {
            type: "string",
            enum: App.page.categoryIds(),
            description: "Only items in this category.",
          },
          vegetarian: {
            type: "boolean",
            description: "True to list vegetarian items only.",
          },
          mildOnly: {
            type: "boolean",
            description: "True to list only items that can be ordered not spicy or mild.",
          },
          excludeAllergens: SiteActions.allergensSchema(),
          maxPrice: {
            type: "integer",
            minimum: 1,
            maximum: 5000,
            description: "Only items priced at most this many NT$.",
          },
        },
      },
      execute: SiteActions.findItems,
    };
  }

  /**
   * Filter the menu through the page's own operation.
   *
   * :param args: The validated filters.
   * :return: The matching items.
   */
  static findItems(args) {
    return App.page.findItems(args);
  }

  /**
   * Describe the read action that suggests a combination for a budget.
   *
   * :return: The action definition.
   */
  static recommendComboAction() {
    return {
      name: "recommend_combo",
      description: "Suggest one portion each of several items, spread over the categories, whose total is at most the budget, at the visitor's spice level, such as NT$200 not spicy. It only suggests: it does not change the cart. Show the suggestion, and call website_add_to_cart for each item only after the visitor agrees. Returns ok false with a reason when nothing fits.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["budget"],
        properties: {
          mode: {
            type: "string",
            enum: ["dine", "frozen"],
            description: "dine for hot food (default) or frozen for frozen packs.",
          },
          beef: {
            type: "string",
            enum: ["free", "only"],
            description: "free for a beef-free combo; only for beef items.",
          },
          budget: {
            type: "integer",
            minimum: 1,
            maximum: 5000,
            description: "The most the visitor wants to spend, in whole NT$.",
          },
          spice: SiteActions.spiceSchema("The hottest level the visitor wants. Leave it out for not spicy."),
          vegetarian: {
            type: "boolean",
            description: "True when the visitor eats vegetarian only.",
          },
          excludeAllergens: SiteActions.allergensSchema(),
          categories: {
            type: "array",
            items: {
              type: "string",
              enum: App.page.categoryIds(),
            },
            description: "Draw items only from these categories. Leave it out for all.",
          },
        },
      },
      execute: SiteActions.recommendCombo,
    };
  }

  /**
   * Suggest a combination through the page's own operation.
   *
   * :param args: The validated arguments.
   * :return: The suggestion, or a refusal.
   */
  static recommendCombo(args) {
    return App.page.recommendCombo(args);
  }

  /**
   * Describe the write that adds items to the cart.
   *
   * :return: The action definition.
   */
  static addToCartAction() {
    return {
      name: "add_to_cart",
      description: "Call it only when the visitor asks, with an id from website_get_shop_state and the spice level they chose (ask if they did not say; not spicy is a fine default only if they say so; frozen packs have no spice choice: use \"none\"). Adds a quantity of one item at that spice level to the visible cart, keeping the rest. Returns the cart with its new version, or ok false with a reason. Does not place an order.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["id", "spice", "quantity"],
        properties: {
          id: SiteActions.idSchema(),
          spice: SiteActions.spiceSchema("Spice level; the item must offer it."),
          quantity: {
            type: "integer",
            minimum: 1,
            maximum: MAX_CART_QUANTITY,
            description: "How many portions to add.",
          },
        },
      },
      execute: SiteActions.addToCart,
    };
  }

  /**
   * Add items through the page's own cart operation.
   *
   * :param args: The validated arguments with id, spice and quantity.
   * :return: The updated cart, or a refusal.
   */
  static addToCart(args) {
    return App.page.addItem(args.id, args.spice, args.quantity);
  }

  /**
   * Describe the write that sets exact quantities, which also removes items.
   *
   * :return: The action definition.
   */
  static setCartQuantitiesAction() {
    return {
      name: "set_cart_quantities",
      description: "Call it only when the visitor asks to change or remove items. Sets the exact quantity of each listed item at a spice level; 0 removes the line, and lines not listed stay as they are. Checks every line before changing any. Returns the cart with its new version, or ok false with a reason.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["items"],
        properties: {
          items: {
            type: "array",
            minItems: 1,
            maxItems: 50,
            description: "One line per item and spice level to change.",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["id", "spice", "quantity"],
              properties: {
                id: SiteActions.idSchema(),
                spice: SiteActions.spiceSchema("The spice level of the cart line to change."),
                quantity: {
                  type: "integer",
                  minimum: 0,
                  maximum: MAX_CART_QUANTITY,
                  description: "The new quantity; 0 removes the line.",
                },
              },
            },
          },
        },
      },
      execute: SiteActions.setCartQuantities,
    };
  }

  /**
   * Set quantities through the page's own cart operation.
   *
   * :param args: The validated arguments with items.
   * :return: The updated cart, or a refusal.
   */
  static setCartQuantities(args) {
    return App.page.setQuantities(args.items);
  }

  /**
   * Describe the irreversible demo order that the visitor must confirm.
   *
   * :return: The action definition.
   */
  static placeDemoOrderAction() {
    return {
      name: "place_demo_order",
      description: "Place the demo order for the whole current cart: hot food for pickup (default) or local Taichung delivery, or frozen packs for cold-chain shipping (default for frozen; the cart cannot mix hot food and frozen). First ask for the visitor's name; for delivery ask the area (the street address is typed later on the delivery site, never here); ask for a time only if they want one. The order does not ship by itself: afterwards, ask delivery_service for a quote and to dispatch. The site does not refuse for opening hours: compare the time, or now for as soon as possible, with today's weekday and the opening hours from website_get_shop_state, and if the shop is closed then, tell the visitor instead of ordering. In the turn you call it, first call website_get_shop_state and wait for its result: this needs its current cart version, and results from earlier turns are not kept. The browser asks the visitor to confirm. The site refuses a stale expectedVersion. Returns the order with its number. No payment is taken.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["customerName", "expectedVersion"],
        properties: {
          customerName: {
            type: "string",
            maxLength: 80,
            description: "The name the visitor gave.",
          },
          fulfillment: {
            type: "string",
            enum: ["pickup", "local_delivery", "cold_chain"],
            description: "pickup or local_delivery for hot food; cold_chain for frozen packs. Defaults by cart contents.",
          },
          region: {
            type: "string",
            enum: [...REGIONS.local_delivery, ...REGIONS.cold_chain].map(region => region.id),
            description: "Required for delivery: a Taichung district for local_delivery, or main_island / outlying_island for cold_chain.",
          },
          orderTime: {
            type: "string",
            maxLength: 20,
            description: "A pickup time today in Taipei time as HH:MM on a 24-hour clock, such as 19:30. Leave it out for as soon as possible.",
          },
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "The latest cart version in this turn: from website_get_shop_state, or from a cart change made after that read.",
          },
        },
      },
      execute: SiteActions.placeDemoOrder,
    };
  }

  /**
   * Place the order through the same operation the page's own form uses.
   *
   * :param args: The validated, visitor-confirmed arguments.
   * :return: The order receipt, or {ok: false, reason} when the site refuses the order.
   * :raises Error: Only on an unexpected failure; the runtime then reports "unknown".
   */
  static placeDemoOrder(args) {
    return App.page.placeOrder(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
