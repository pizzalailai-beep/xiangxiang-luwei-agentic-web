// Mounts the delivery assistant and collects private recipient details in its
// dispatch confirmation form. The page module supplies localized words and quotes.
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
  static get GREETING() {
    return App.GREETING;
  }

  /**
   * The confirmation dialog's words for each irreversible action, in each language. Name
   * each button after what it does, so that "Cancel" never has two meanings.
   */
  static get DIALOGS() {
    return App.DIALOGS;
  }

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
   * Use the runtime's review for other actions. Dispatch collects the visitor's
   * details in its own confirmation form during execution.
   */
  static async review(items) {
    const pageOrigin = new URL(document.URL).origin;
    // Reject bundles that could run other actions before the dispatch is confirmed.
    if (items.length > 1) {
      for (const item of items) {
        if (item.origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, item.action)) {
          throw new Error(`Nothing ran. "${AssistantMount.DIALOGS[item.action].en.confirm}" needs its own confirmation, so ask the assistant to do that on its own.`);
        }
      }
    }
    const own = items.length === 1 && items[0].origin === pageOrigin;
    if (own && items[0].action === "dispatch_demo_delivery") {
      // The action opens a single confirmation form and keeps its private fields
      // outside the runtime's arguments, history and traces.
      return true;
    }
    const confirmed = await AssistantMount.defaultReview(items);
    AssistantMount.keepFocusInChat();
    return confirmed;
  }

  static async confirmDispatch(args, signal) {
    const check = App.checkDispatchQuote(args);
    if (!check.ok) {
      return check;
    }
    const content = {
      ...AssistantMount.DIALOGS.dispatch_demo_delivery[App.lang],
      details: App.reviewDetails(args, check),
      exact: `dispatch_demo_delivery on ${new URL(document.URL).origin} (irreversible)\n${JSON.stringify(args, null, 2)}`,
    };
    const result = await new Promise(resolve => AssistantMount.openDialog(content, args, signal, resolve));
    AssistantMount.keepFocusInChat();
    return result;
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
   * Open the confirmation dialog: a question, a plain sentence, the readable details,
   * the exact call under the technical details, and two buttons.
   *
   * :param content: The quote details and dialog text.
   * :param args: The quote arguments.
   * :param signal: Aborts the confirmation when the action times out.
   * :param resolve: Receives the dispatch result or a refusal.
   */
  static openDialog(content, args, signal, resolve) {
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
    const form = document.createElement("form");
    const name = document.createElement("input");
    name.id = "review-recipient";
    name.name = "recipientName";
    name.required = true;
    name.maxLength = 80;
    const address = document.createElement("textarea");
    address.id = "review-address";
    address.name = "address";
    address.required = true;
    address.maxLength = 200;
    address.rows = 2;
    const nameLabel = document.createElement("label");
    nameLabel.htmlFor = name.id;
    nameLabel.textContent = App.t("field_recipient");
    const addressLabel = document.createElement("label");
    addressLabel.htmlFor = address.id;
    addressLabel.textContent = App.t("field_address");
    const error = document.createElement("p");
    error.setAttribute("role", "alert");
    const confirmButton = document.createElement("button");
    confirmButton.type = "submit";
    confirmButton.textContent = content.confirm;
    const declineButton = document.createElement("button");
    declineButton.type = "button";
    declineButton.className = "assistant-decline";
    declineButton.textContent = content.decline;
    declineButton.addEventListener("click", () => dialog.close());
    let result;
    const abort = () => dialog.close();
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (!dialog.open || result?.ok || signal.aborted) {
        return;
      }
      result = App.dispatch({ ...args, recipientName: name.value, address: address.value });
      if (!result.ok) {
        error.textContent = result.reason;
        return;
      }
      dialog.close();
    });
    dialog.addEventListener("close", () => {
      signal.removeEventListener("abort", abort);
      dialog.remove();
      resolve(result?.ok ? result : { ok: false, reason: App.t("dispatch_declined") });
    });
    form.append(nameLabel, name, addressLabel, address, error, confirmButton, declineButton);
    dialog.append(exact, form);
    document.body.append(dialog);
    dialog.showModal();
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) {
      abort();
    }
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
  document.addEventListener("click", event => {
    const chip = event.target.closest?.(".demo-chip");
    if (chip) {
      AssistantMount.fillPrompt(chip.textContent.trim());
    }
  });
  await AssistantMount.start();
}
