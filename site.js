// Mounts the assistant inside the existing page. Load it with:
//   <script type="module" src="site.js"></script>
// The page needs the mount markup from assistant-section.html.
// reviewDetails() below uses App, the class the page script exports. This is the URL
// index.html loads it from, so both share the one page object.
import { App } from "./script.js";
import { ChatFollow } from "./chat-follow.js";

/**
 * Boots the browser runtime in the page's assistant section.
 *
 * It points the runtime at this folder, so the manifest, network and actions load from
 * the same place as the page. Before each irreversible action, it shows its own
 * confirmation dialog, written for the visitor.
 */
export class AssistantMount {
  /**
   * The first chat message once the visitor has a key: what the assistant can do here,
   * in the page's language.
   */
  static GREETING = {
    en: "I can tell you about our hot food, beef-free dishes, frozen braised packs and free shipping (NT$1,200+), suggest a combo, fill your cart, ask our delivery partner for a quote and place a demo order. Ask in English or 繁體中文.",
    zh: "我可以介紹熱食、不含牛的餐點、冷凍滷味與免運（滿 NT$1,200），推薦組合、幫你加購物車、向外送夥伴查詢運費並送出示範訂單。可以用繁體中文或 English 問我。",
  };

  /**
   * The confirmation dialog's words for each irreversible action, in each language. Name
   * each button after what it does, so that "Cancel" never has two meanings.
   */
  static DIALOGS = {
    "place_demo_order": {
      en: {
        title: "Place this demo order?",
        sentence: "We will place this demo order for the items below. It is simulated: nothing is paid, cooked or shipped.",
        confirm: "Place the demo order",
        decline: "Don't order",
        technical: "Technical details",
        labels: { items: "Items", total: "Total", name: "Name", pickup: "Pickup / delivery", note: "Note" },
      },
      zh: {
        title: "要送出這張示範訂單嗎？",
        sentence: "我們會為下列品項送出這張示範訂單。此為模擬：不會收款、出餐或出貨。",
        confirm: "送出示範訂單",
        decline: "不要下單",
        technical: "技術細節",
        labels: { items: "品項", total: "合計", name: "姓名", pickup: "取餐／配送", note: "提醒" },
      },
    },
  };

  /**
   * Boot the runtime and report the result in the status line.
   *
   * :return: The runtime engine, or null when boot failed.
   */
  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      // Load the runtime here, so a missing or broken runtime is reported too.
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;
      // The chat grows with the page, so the page scrolls to show new messages.
      ChatFollow.start(document.querySelector("#agent-app"));
      const needsKey = AssistantMount.needsKey(booted.engine);
      AssistantMount.statusKey = needsKey ? "asst_needs_key" : "asst_connected";
      status.textContent = App.t(AssistantMount.statusKey);
      if (!needsKey) {
        AssistantMount.greet();
      }
      // Keep the status line and the greeting in the visitor's language.
      App.languageListeners.push(AssistantMount.refreshText);
      return booted.engine;
    } catch (error) {
      // The page must keep working without the assistant.
      AssistantMount.statusKey = "asst_failed";
      status.textContent = App.t("asst_failed");
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  /**
   * Tell whether the chat needs the visitor's key before it can answer. This is the same
   * test as the runtime's "API key required" badge in runtime/ui.js.
   *
   * :param engine: The runtime's engine.
   * :return: True when the site uses a real model, does not pay for it, and has no key.
   */
  static needsKey(engine) {
    return !engine.mockLLM
      && !engine.publisherFundedLLM
      && (!engine.byokKey || engine.byokKey === "demo");
  }

  /**
   * Replace the runtime's general first chat message with GREETING. "New chat" keeps the
   * first message, so the greeting stays for the whole visit.
   */
  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent = AssistantMount.GREETING[App.lang];
    }
  }

  /**
   * Redraw the status line and the greeting after the visitor switches language.
   */
  static refreshText() {
    const status = document.querySelector("#assistant-status");
    if (AssistantMount.statusKey) {
      status.textContent = App.t(AssistantMount.statusKey);
    }
    if (AssistantMount.statusKey === "asst_connected") {
      AssistantMount.greet();
    }
  }

  /**
   * Ask the visitor to confirm actions before they run. One of this page's actions listed
   * in DIALOGS gets this page's dialog. Anything else, such as a partner site's action,
   * gets the runtime's own dialog.
   *
   * :param items: The actions waiting for confirmation, each with action, origin, effect
   *   and arguments.
   * :return: True when the visitor confirms.
   * :raises Error: The site's reason, when its own check refuses the action, or when a
   *   chat form bundles one of this page's DIALOGS actions with other actions.
   */
  static async review(items) {
    let confirmed = false;
    const pageOrigin = new URL(document.URL).origin;
    // This page's dialog shows one action with its details and runs the site's own check.
    // A chat form that bundles such an action with others would skip both, so nothing
    // runs.
    if (items.length > 1) {
      for (const item of items) {
        if (item.origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, item.action)) {
          throw new Error(`Nothing ran. "${AssistantMount.DIALOGS[item.action].en.confirm}" needs its own confirmation, so ask the assistant to do that on its own.`);
        }
      }
    }
    // A partner's action can have the same name as one of this page's. It gets the
    // runtime's dialog, which names the partner's origin, and this page's check never runs.
    const own = items.length === 1 && items[0].origin === pageOrigin;
    if (own && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const content = AssistantMount.dialogContent(items[0]);
      if (content.refusal) {
        // A dialog would offer a button that cannot work. The runtime runs nothing
        // and gives the agent this reason as an "Error from tool" message.
        throw new Error(content.refusal);
      }
      confirmed = await new Promise(AssistantMount.openDialog.bind(null, content));
    } else {
      confirmed = await AssistantMount.defaultReview(items);
    }
    AssistantMount.keepFocusInChat();
    return confirmed;
  }

  /**
   * Ask the visitor, with the runtime's consent card, whether to contact a partner site.
   * Focus the card while it waits, then put focus back in the chat.
   *
   * :param info: What the card shows, such as the partner's label and host and the request.
   * :return: The card's answer, unchanged: "allow", "always" or "decline". The runtime
   *   declines the call when this returns anything else.
   */
  static async consent(info) {
    // defaultConsent() adds the card at once. The card has no role, and the stylesheet
    // hides the status line while it waits, so name the card and focus its title.
    const answer = AssistantMount.defaultConsent(info);
    AssistantMount.focusConsentCard();
    const decision = await answer;
    // Answering the card removes its buttons, so focus may fall to the page body.
    AssistantMount.keepFocusInChat();
    return decision;
  }

  /**
   * Name the newest consent card after its title, for screen readers. Move focus to that
   * title when focus is in the chat or on the page body, not from the page's own form.
   */
  static focusConsentCard() {
    const cards = document.querySelectorAll("#ns-msgs .ns-consent");
    const card = cards[cards.length - 1];
    const title = card ? card.querySelector(".ns-consent-title") : null;
    if (!title) {
      return;
    }
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", title.textContent);
    // A visitor typing in the page's own form keeps focus, and their keystrokes.
    const active = document.activeElement;
    if (active && active !== document.body && !active.closest("#agent-app")) {
      return;
    }
    // tabIndex -1 lets the title take focus. Enter cannot activate a title, so a stray
    // Enter answers nothing.
    title.tabIndex = -1;
    title.focus();
  }

  /**
   * Work out what the dialog says for one action: its words from DIALOGS, the readable
   * details and the exact call. This is plain data, so tests can check it.
   *
   * :param item: An action waiting for confirmation, with action, origin, effect and
   *   arguments.
   * :return: The title, sentence, button labels, details, exact call text and the
   *   site's refusal, if any.
   */
  static dialogContent(item) {
    let details = {};
    try {
      details = AssistantMount.reviewDetails(item.action, item.arguments) || {};
    } catch (error) {
      // The dialog then opens the exact call, and the visitor decides.
      console.error("Could not add details to the confirmation dialog", error);
    }
    return {
      ...AssistantMount.DIALOGS[item.action][App.lang],
      details: details,
      refusal: details.refusal,
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`,
    };
  }

  /**
   * Give the readable details of one irreversible action, such as items, total, name,
   * email and what undoing it would cost, from the page's own read-only operations, so
   * no rule is copied here. When the operation's own check refuses the call, return
   * {refusal: reason}, and review() opens no dialog.
   *
   * :param action: The action name.
   * :param args: The action's arguments.
   * :return: Details by label, {refusal: reason}, or {} when the action has none.
   */
  static reviewDetails(action, args) {
    if (action !== "place_demo_order") {
      return {};
    }
    // The same read-only check the order runs first, so the dialog shows what it would do.
    const check = App.page.checkOrder(args);
    if (!check.ok) {
      return {refusal: check.reason};
    }
    const words = AssistantMount.DIALOGS[action][App.lang].labels;
    const lines = [];
    for (const line of check.items) {
      lines.push(`${App.page.lineText(line)} (${App.money(line.lineTotal)})`);
    }
    const hours = App.hoursState().text[App.lang];
    const details = {
      [words.items]: lines.join(App.lang === "zh" ? "；" : ", "),
      [words.total]: check.totalText,
      [words.name]: check.name,
      [words.pickup]: AssistantMount.fulfillmentText(check),
    };
    const notes = check.warnings.map(code => (code === "closed_now"
      ? App.t("warn_closed_now")
      : App.t("warn_time_outside", {time: check.pickup, hours: hours})));
    if (notes.length) {
      details[words.note] = notes.join(" ");
    }
    return details;
  }

  /**
   * Say how an order is fulfilled, in the page's language.
   *
   * :param check: The result of the page's checkOrder().
   * :return: The text.
   */
  static fulfillmentText(check) {
    const names = { pickup: "ful_pickup", local_delivery: "ful_local", cold_chain: "ful_cold" };
    let text = App.t(names[check.fulfillment]);
    if (check.regionName) {
      text += ` → ${App.pick(check.regionName)}`;
    }
    if (check.fulfillment !== "cold_chain") {
      text += `, ${check.pickup === "asap" ? App.t("conf_asap") : App.t("conf_at", {time: check.pickup})}`;
    }
    return text;
  }

  /**
   * Open the confirmation dialog: a question, a plain sentence, the readable details,
   * the exact call under the technical details, and two buttons.
   *
   * :param content: What the dialog says, from dialogContent().
   * :param resolve: Receives true when the visitor confirms, and false otherwise.
   */
  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.setAttribute("aria-labelledby", "assistant-review-title");
    const heading = document.createElement("h2");
    heading.id = "assistant-review-title";
    heading.textContent = content.title;
    // Start on the heading, which Enter cannot activate, so a stray Enter confirms nothing.
    heading.tabIndex = -1;
    heading.autofocus = true;
    const sentence = document.createElement("p");
    sentence.textContent = content.sentence;
    dialog.append(heading, sentence);
    const exact = document.createElement("details");
    const exactLabel = document.createElement("summary");
    exactLabel.textContent = content.technical;
    const exactText = document.createElement("pre");
    exactText.textContent = content.exact;
    exact.append(exactLabel, exactText);
    const entries = Object.entries(content.details);
    if (entries.length) {
      const list = document.createElement("dl");
      for (const [label, value] of entries) {
        const term = document.createElement("dt");
        term.textContent = label;
        const description = document.createElement("dd");
        description.textContent = String(value);
        list.append(term, description);
      }
      dialog.append(list);
    } else {
      // Without readable details, open the exact call, so the visitor still sees it.
      exact.open = true;
    }
    const confirmButton = document.createElement("button");
    confirmButton.textContent = content.confirm;
    confirmButton.addEventListener("click", dialog.close.bind(dialog, "confirm"));
    const declineButton = document.createElement("button");
    declineButton.className = "assistant-decline";
    declineButton.textContent = content.decline;
    declineButton.addEventListener("click", dialog.close.bind(dialog, "decline"));
    // Escape also closes the dialog, without "confirm".
    dialog.addEventListener("close", AssistantMount.finishDialog.bind(null, dialog, resolve));
    dialog.append(exact, confirmButton, declineButton);
    document.body.append(dialog);
    dialog.showModal();
  }

  /**
   * Remove the closed dialog and report the visitor's choice.
   *
   * :param dialog: The dialog that just closed.
   * :param resolve: Receives true when the visitor pressed the confirm button.
   */
  static finishDialog(dialog, resolve) {
    dialog.remove();
    resolve(dialog.returnValue === "confirm");
  }

  /**
   * Put focus back in the chat input when a dialog or the consent card left it on the
   * page body. A chat form disables its controls when it is sent, so focus can fall to
   * the body, and the next Tab would start at the top of the page.
   */
  static keepFocusInChat() {
    if (document.activeElement === document.body || document.activeElement === null) {
      document.querySelector("#ns-input")?.focus();
    }
  }
  /**
   * Put a suggested prompt into the chat box and focus it. It never sends the message.
   *
   * :param text: The prompt text.
   */
  static fillPrompt(text) {
    const input = document.querySelector("#ns-input");
    if (input) {
      input.value = text;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
    }
    const hint = document.querySelector("#chip-hint");
    if (hint) {
      const key = AssistantMount.statusKey === "asst_needs_key" ? "chip_hint_key" : "chip_hint_ready";
      hint.setAttribute("data-i18n", key);
      hint.textContent = App.t(key);
    }
  }
}

// Boot only in a browser. Node tests import this file to check the dialog's words.
if (typeof window !== "undefined") {
  // On a phone the floating Ask us button hides while the order form is on screen, so it
  // never sits on top of the quantity, name, pickup or Place demo order controls.
  const fab = document.querySelector("#ask-fab");
  const cart = document.querySelector("#cart");
  if (fab && cart && "IntersectionObserver" in window) {
    new IntersectionObserver(entries => {
      fab.classList.toggle("is-covering-cart", entries.some(entry => entry.isIntersecting));
    }).observe(cart);
  }
  document.addEventListener("click", event => {
    const chip = event.target.closest?.(".demo-chip");
    if (chip) {
      AssistantMount.fillPrompt(chip.textContent.trim());
    }
  });
  await AssistantMount.start();
}
