// The delivery dispatch this site shares with the customer and merchant sites' assistants,
// through its action bridge. bridge-actions.js registers it.
//
// A dispatch is a write, so the runtime runs it in a window on this site that the visitor
// sees. This module shows the quote and a details form there, with the site's own
// stylesheet. The visitor types the recipient's name and address here, and the calling
// assistant gets back only the tracking number, the service, the area and the fee.
import { App } from "../script.js";
import { ActionDefs } from "../data/action-defs.js";

/**
 * Shares a demo dispatch in one call, with the checks the page's own dispatch uses.
 *
 * The delivery is saved in this site's storage, so the page's live tracking list shows it.
 * Nothing is picked up, paid or shipped.
 */
export class DispatchWindow {
  /**
   * Layout for this small window, on top of the site's stylesheet.
   */
  static STYLE = `
.dispatch-window header { flex-direction: row; align-items: center; padding: 12px 18px; }
.dispatch-window main { max-width: 560px; margin: 0 auto; padding: 4px 16px; }
.dispatch-window h1 { font-size: 1.7rem; margin: 4px 0 6px; }
.dispatch-window .card { margin-top: 14px; }
.dispatch-window dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; margin: 0; }
.dispatch-window dt { font-weight: 700; }
.dispatch-window dd { margin: 0; }
.dispatch-window .actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 16px; }
.dispatch-window .secondary { color: var(--ink); border-color: var(--line-strong); background: var(--surface); }
.dispatch-window .field-error { color: var(--error); font-weight: 700; }
.dispatch-window .number { font-family: var(--display); font-size: 1.6rem; font-weight: 600; margin: 0 0 8px; }
.dispatch-window input, .dispatch-window textarea { width: 100%; box-sizing: border-box; }
`;

  static TEXT = {
    en: {
      title: "Dispatch a delivery · Xiangxiang Delivery",
      eyebrow: "Dispatching for another site's chat",
      h1: "Confirm this delivery",
      intro: "The assistant on {caller} asked us to dispatch this delivery for you. Type the recipient's details here, not in the chat. When you dispatch, its chat gets the tracking number and the fee, not the details.",
      demo: "Developer demo: nothing is picked up, paid or shipped.",
      svc: "Service",
      svc_local: "Local Taichung runner",
      svc_cold: "Taiwan cold-chain frozen shipping",
      to: "To",
      fee: "Fee",
      fee_free: "NT$0 (free shipping)",
      amount: "Order amount",
      arrival: "Arrival",
      delivery: "Delivery",
      dispatch: "Dispatch demo delivery",
      cancel: "Cancel",
      recipient: "Recipient name",
      address: "Delivery address (demo)",
      done_h: "Demo delivery dispatched!",
      done_num: "Your tracking number is",
      done_line: "{service} to {area}, fee NT${fee}.",
      done_note: "This window closes now. The chat on {caller} shows the tracking number too, and this site's live tracking list follows the shipment.",
      cancelled: "Cancelled",
      cancelled_p: "Nothing was dispatched. This window closes now, and the chat on {caller} carries on.",
      another: "another site",
    },
    zh: {
      title: "派送外送 · 鄉香外送",
      eyebrow: "正在為另一個網站的對話派送",
      h1: "確認這筆外送",
      intro: "{caller} 上的小幫手請我們為你派送這筆外送。請在這裡輸入收件人資料，不要在聊天中輸入。派送後，該聊天只會收到追蹤編號與運費，不會收到收件資料。",
      demo: "開發者示範：不會取件、收款或出貨。",
      svc: "服務",
      svc_local: "台中在地外送員",
      svc_cold: "台灣低溫冷凍宅配",
      to: "送往",
      fee: "運費",
      fee_free: "NT$0（免運）",
      amount: "訂單金額",
      arrival: "預計送達",
      delivery: "外送",
      dispatch: "派送示範外送",
      cancel: "取消",
      recipient: "收件人姓名",
      address: "配送地址（示範）",
      done_h: "示範外送已派送！",
      done_num: "你的追蹤編號是",
      done_line: "{service}，送往 {area}，運費 NT${fee}。",
      done_note: "此視窗即將關閉。{caller} 的聊天也會顯示追蹤編號，本站的即時追蹤清單會持續更新這筆貨件。",
      cancelled: "已取消",
      cancelled_p: "未派送任何貨件。此視窗即將關閉，{caller} 的聊天會繼續。",
      another: "另一個網站",
    },
  };

  /**
   * The visitor's language on this site, read from the same choice the page saves.
   *
   * :return: "en" or "zh".
   */
  static lang() {
    return App.storedLanguage();
  }

  /**
   * Translate a window text into the visitor's language on this site.
   *
   * :param key: The key in TEXT.
   * :param params: Values for the {placeholders}.
   * :return: The text.
   */
  static t(key, params = {}) {
    const words = DispatchWindow.TEXT[DispatchWindow.lang()] || DispatchWindow.TEXT.en;
    return (words[key] ?? DispatchWindow.TEXT.en[key]).replace(/\{(\w+)\}/g, (match, name) => String(params[name] ?? match));
  }

  /**
   * Describe the shared dispatch.
   *
   * :param callers: The exact origins allowed to call it.
   * :return: The action definition.
   */
  static definition(callers) {
    return {
      name: "dispatch_demo_delivery",
      description: "Dispatch a demo delivery and create a tracking number (such as TW-LC1001), in one call. Quote first with quote_local_delivery or quote_cold_chain and pass the quoted fee as expectedFee. A window opens on this site, where the visitor checks the delivery and types the recipient's name and address themselves, so never ask for them. It returns only once the visitor has dispatched or cancelled there: with ok true, the shipment exists and the window has closed. Returns the tracking number, service, area, fee and arrival, or ok false with the site's reason, such as the visitor cancelling. Nothing is picked up, paid or shipped.",
      effect: "irreversible",
      availability: "bridge",
      callerOrigins: callers,
      // The form below shows the delivery and asks the visitor to dispatch or cancel, so the
      // runtime's generic dialog is not needed.
      confirmsInWindow: true,
      inputSchema: ActionDefs.dispatchSchema(),
      execute: DispatchWindow.dispatch,
    };
  }

  /**
   * Check the delivery with placeholder details, then ask the visitor for the real ones.
   *
   * :param args: The validated delivery arguments.
   * :param context: The bridge's call details, with the calling site's origin.
   * :return: A refusal now, or a promise of the shipment or the visitor's cancel.
   */
  static dispatch(args, context) {
    const check = App.checkDispatchQuote(args);
    if (!check.ok) {
      return check;
    }
    const state = { args: args, quote: check.quote, caller: DispatchWindow.hostOf(context?.callerOrigin), done: false };
    return new Promise(DispatchWindow.showForm.bind(null, state));
  }

  /**
   * Show the delivery and the details form, and wait for the visitor.
   *
   * :param state: The arguments, the quote, the caller and whether the form is done.
   * :param resolve: Resolves the action with its result.
   */
  static showForm(state, resolve) {
    state.resolve = resolve;
    document.title = DispatchWindow.t("title");
    const sheet = document.createElement("link");
    sheet.rel = "stylesheet";
    sheet.href = new URL("../styles.css", import.meta.url).href;
    document.head.append(sheet, DispatchWindow.element("style", DispatchWindow.STYLE));
    document.body.classList.add("dispatch-window", "delivery-site");
    const box = DispatchWindow.element("main", "");
    box.append(DispatchWindow.intro(state), DispatchWindow.summary(state), DispatchWindow.form(state, box));
    const header = document.createElement("header");
    const brand = DispatchWindow.element("span", "Xiangxiang Delivery 鄉香外送", "brand");
    header.append(brand);
    document.body.append(header, box);
    state.form.elements.recipientName.focus();
  }

  /**
   * Say which site asked for this dispatch, and where the visitor's details go.
   *
   * :param state: The dispatch state.
   * :return: The intro section.
   */
  static intro(state) {
    const intro = DispatchWindow.element("section", "");
    intro.append(
      DispatchWindow.element("p", DispatchWindow.t("eyebrow"), "eyebrow"),
      DispatchWindow.element("h1", DispatchWindow.t("h1")),
      DispatchWindow.element("p", DispatchWindow.t("intro", { caller: state.caller }), "demo-note"),
      DispatchWindow.element("p", "Developer demo: nothing is picked up, paid or shipped.", "demo-note"),
    );
    return intro;
  }

  /**
   * Show the quote the visitor is confirming.
   *
   * :param state: The dispatch state, with the quote.
   * :return: The summary card.
   */
  static summary(state) {
    const quote = state.quote;
    const card = DispatchWindow.element("section", "", "card");
    const list = document.createElement("dl");
    const rows = [
      [DispatchWindow.t("svc"), DispatchWindow.t(state.args.service === "local" ? "svc_local" : "svc_cold")],
      [DispatchWindow.t("to"), DispatchWindow.areaName(quote)],
      [DispatchWindow.t("fee"), quote.fee === 0 ? DispatchWindow.t("fee_free") : `NT$${quote.fee}`],
      [DispatchWindow.t("amount"), `NT$${quote.orderAmount}`],
      [DispatchWindow.t("arrival"), quote.eta || quote.arrival],
    ];
    for (const [term, value] of rows) {
      list.append(DispatchWindow.element("dt", term), DispatchWindow.element("dd", value));
    }
    card.append(DispatchWindow.element("h2", DispatchWindow.t("delivery")), list);
    return card;
  }

  /**
   * Make the details form, with Dispatch and Cancel.
   *
   * :param state: The dispatch state. The form and its error line are stored on it.
   * :param box: The window's content, replaced once the visitor dispatches or cancels.
   * :return: The form.
   */
  static form(state, box) {
    const form = DispatchWindow.element("form", "", "card");
    form.noValidate = true;
    state.form = form;
    state.error = DispatchWindow.element("p", "", "field-error");
    state.error.setAttribute("role", "alert");
    state.error.hidden = true;
    const name = document.createElement("input");
    name.id = "window-recipient";
    name.name = "recipientName";
    name.autocomplete = "name";
    name.maxLength = 80;
    const address = document.createElement("textarea");
    address.id = "window-address";
    address.name = "address";
    address.rows = 3;
    address.maxLength = 200;
    address.autocomplete = "street-address";
    const submit = DispatchWindow.element("button", DispatchWindow.t("dispatch"));
    submit.type = "submit";
    const cancel = DispatchWindow.element("button", DispatchWindow.t("cancel"), "secondary");
    cancel.type = "button";
    const actions = DispatchWindow.element("div", "", "actions");
    actions.append(submit, cancel);
    form.append(
      DispatchWindow.label("window-recipient", DispatchWindow.t("recipient")), name,
      DispatchWindow.label("window-address", DispatchWindow.t("address")), address,
      state.error, actions,
    );
    form.addEventListener("submit", DispatchWindow.submit.bind(null, state, box));
    cancel.addEventListener("click", DispatchWindow.cancel.bind(null, state, box));
    return form;
  }

  /**
   * Make a label for one field.
   *
   * :param id: The field's id.
   * :param text: The label text.
   * :return: The label.
   */
  static label(id, text) {
    const label = DispatchWindow.element("label", text);
    label.htmlFor = id;
    return label;
  }

  /**
   * Dispatch with the details the visitor typed, using the page's own check.
   *
   * :param state: The dispatch state.
   * :param box: The window's content, replaced once dispatched.
   * :param event: The submit event.
   */
  static submit(state, box, event) {
    event.preventDefault();
    if (state.done) {
      return;
    }
    const elements = state.form.elements;
    const result = App.dispatch({ ...state.args, recipientName: elements.recipientName.value, address: elements.address.value });
    if (!result.ok) {
      state.error.textContent = result.reason;
      state.error.hidden = false;
      const field = elements[result.field === "address" ? "address" : "recipientName"];
      field.focus();
      return;
    }
    state.done = true;
    box.replaceChildren(DispatchWindow.confirmation(state, result.shipment));
    state.resolve(DispatchWindow.describe(result));
  }

  /**
   * Show the new shipment in this window.
   *
   * :param state: The dispatch state, with the caller's host.
   * :param shipment: The new shipment's view.
   * :return: The confirmation section.
   */
  static confirmation(state, shipment) {
    const section = DispatchWindow.element("section", "", "card");
    section.append(
      DispatchWindow.element("h2", DispatchWindow.t("done_h")),
      DispatchWindow.element("p", DispatchWindow.t("done_num")),
      DispatchWindow.element("p", shipment.trackingNumber, "number"),
      DispatchWindow.element("p", DispatchWindow.t("done_line", { service: DispatchWindow.t(shipment.service === "local" ? "svc_local" : "svc_cold"), area: DispatchWindow.areaName(state.quote), fee: shipment.fee })),
      DispatchWindow.element("p", DispatchWindow.t("done_note", { caller: state.caller }), "demo-note"),
    );
    return section;
  }

  /**
   * End the action without dispatching, after the visitor clicks Cancel.
   *
   * :param state: The dispatch state.
   * :param box: The window's content.
   */
  static cancel(state, box) {
    if (state.done) {
      return;
    }
    state.done = true;
    const notice = DispatchWindow.element("section", "", "card");
    notice.append(
      DispatchWindow.element("h2", DispatchWindow.t("cancelled")),
      DispatchWindow.element("p", DispatchWindow.t("cancelled_p", { caller: state.caller })),
    );
    box.replaceChildren(notice);
    state.resolve({ ok: false, reason: "The visitor cancelled in the dispatch window. Nothing was dispatched." });
  }

  /**
   * Describe a dispatch for the calling assistant. It leaves out the recipient's name and
   * address: they stay on this site.
   *
   * :param result: The result of App.dispatch().
   * :return: The tracking number, service, area, fee and arrival.
   */
  static describe(result) {
    const shipment = result.shipment;
    return {
      ok: true,
      trackingNumber: shipment.trackingNumber,
      service: shipment.service,
      area: shipment.area,
      fee: shipment.fee,
      freeShipping: shipment.freeShipping,
      arrival: shipment.arrival,
      status: shipment.statusText,
      warnings: result.warnings,
      note: "Dispatched. The visitor checked the delivery and typed the recipient's details in this site's window, which has now closed. A demo: nothing is picked up, paid or shipped.",
    };
  }

  /**
   * Name a quote's destination in the visitor's language.
   *
   * :param quote: The quote.
   * :return: The district or region name.
   */
  static areaName(quote) {
    return DispatchWindow.lang() === "zh"
      ? (quote.districtNameZh || quote.regionNameZh)
      : (quote.districtName || quote.regionName);
  }

  /**
   * Give the host of the calling site, for the window's text.
   *
   * :param origin: The caller's origin from the bridge, if any.
   * :return: The host, or "another site".
   */
  static hostOf(origin) {
    try {
      return new URL(origin).host;
    } catch {
      return DispatchWindow.t("another");
    }
  }

  /**
   * Make an element with text and an optional class.
   *
   * :param tag: The tag name.
   * :param text: The text.
   * :param className: The class, or "" for none.
   * :return: The element.
   */
  static element(tag, text, className = "") {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) {
      element.className = className;
    }
    return element;
  }
}
