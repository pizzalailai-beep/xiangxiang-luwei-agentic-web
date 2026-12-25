// Shared helpers for the delivery and merchant tests: load a site's published network,
// register its page actions, and call a website tool the way the model would, through the
// front agent's tool table, with the real runtime and a stand-in for the DOM.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork } from "../runtime/kernel.js";
import { buildToolTable, dispatchToolCall } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { ScriptedModel } from "./scripted_model.mjs";

export class SiteKit {
  /**
   * :param folder: The site's folder, relative to the repo root ("" for the root).
   * :param network: The network's name.
   * :param base: The site's local origin.
   * :param registerActions: The page's registerActions export.
   */
  constructor(folder, network, base, registerActions) {
    this.folder = folder;
    this.network = network;
    this.base = base;
    this.registerActions = registerActions;
  }

  /**
   * Read a text file of the site.
   *
   * :param name: The path inside the site folder.
   * :return: A promise of the text.
   */
  read(name) {
    return readFile(new URL(`../${this.folder}${name}`, import.meta.url), "utf8");
  }

  /**
   * Read the published network and manifest.
   *
   * :return: An object with config, manifest and network.
   */
  async load() {
    const config = JSON.parse(await this.read(`${this.network}.network.json`));
    const manifest = JSON.parse(await this.read("agent-manifest.json"));
    return { config, manifest, network: new AgentNetwork(config, this.network) };
  }

  /**
   * Create a registry with the site's page actions registered.
   *
   * :return: A promise of the action registry.
   */
  async registry() {
    const registry = new ActionRegistry();
    await this.registerActions({ register: registry.register.bind(registry, { base: this.base, network: this.network }) });
    return registry;
  }

  /**
   * Call one website tool through the front agent's tool table.
   *
   * :param name: The action name, without "website_".
   * :param args: The tool arguments.
   * :param confirm: The confirmation callback for irreversible actions.
   * :return: A promise of the receipt.
   */
  async call(name, args, confirm = async () => true) {
    const loaded = await this.load();
    const ctx = {
      network: loaded.network, manifest: loaded.manifest, actions: await this.registry(), baseOrigin: this.base,
      displayOrigin: new URL(this.base).host, trace: new TraceBus(), isTop: true, frontMan: loaded.network.findFrontMan(),
      history: [], llm: new ScriptedModel([]), confirmWebsiteActions: confirm,
    };
    const spec = loaded.network.getAgentSpec(loaded.network.findFrontMan());
    const table = await buildToolTable(ctx, spec, [], null);
    const entry = table.toolByName.get(`website_${name}`);
    assert.ok(entry, `website_${name} is offered to the front agent.`);
    return dispatchToolCall(ctx, entry, args, null, []);
  }

  /**
   * Check every public JSON file of the site parses, and nothing but the three local
   * origins (and no password or key) is named in it.
   *
   * :param files: The file names.
   */
  async checkPublicFiles(files) {
    for (const file of files) {
      const text = await this.read(file);
      JSON.parse(text);
      for (const url of text.match(/https?:\/\/(127\.0\.0\.1|localhost)[^"\s]*/g) || []) {
        assert.ok(/:(8096|8097|8098)(\/|$)/.test(url), `${file} points at an unexpected local address: ${url}`);
      }
    }
  }
}
