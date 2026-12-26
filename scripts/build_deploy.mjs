// Build the three Xiangxiang Luwei sites for their public Cloudflare Pages origins.
//
// Usage:
//   node scripts/build_deploy.mjs <new-output-directory>
//        [--customer https://xiangxiang-customer.pages.dev]
//        [--delivery https://xiangxiang-delivery.pages.dev]
//        [--merchant https://xiangxiang-merchant.pages.dev]
//        [--builder <path to the agentify-website skill's build_network.mjs>]
//
// It copies each site into <output>/customer, <output>/delivery and <output>/merchant, and in
// every copied text file replaces the three local test origins (8096, 8097, 8098) with the
// public origins. That covers the manifest's allowed_peers, the partner network URLs and
// link_labels in the .hocon, the action bridge's callerOrigins, and the partner links on the
// pages. Then it runs the skill's build_network.mjs on each copy (when it can find it), which
// rebuilds the network file, the discovery files and the bridge, and checks the partner URLs
// are https. The .hocon is removed from the copy, as in the official Marrow Point build.
// Each folder is a complete static site: set it as one Cloudflare Pages project's output
// directory, with no build command.
import { execFileSync } from "node:child_process";
import { access, cp, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * The three sites: where each lives in the repo, its network, and its local test origin.
 */
const SITES = [
  { key: "customer", source: ROOT, network: "xiangxiang_customer", local: "http://127.0.0.1:8096", fallback: "https://xiangxiang-customer.pages.dev" },
  { key: "delivery", source: path.join(ROOT, "sites", "delivery"), network: "delivery_service", local: "http://127.0.0.1:8097", fallback: "https://xiangxiang-delivery.pages.dev" },
  { key: "merchant", source: path.join(ROOT, "sites", "merchant"), network: "xiangxiang_merchant", local: "http://127.0.0.1:8098", fallback: "https://xiangxiang-merchant.pages.dev" },
];

// What a site folder holds. The customer site's root also holds sites/, scripts/ and tests/,
// which are never copied.
const SITE_FILES = [
  "index.html", "404.html", "styles.css", "site.js", "script.js", "site-actions.js", "chat-follow.js", "favicon.svg",
  "LICENSE", "links.json", "agent-manifest.json", "agent-mcp.json", "_headers",
  "data", "bridge", "fonts", "runtime", ".well-known", "assets",
];

const TEXT = /\.(html|js|mjs|json|hocon|css|svg|txt|md)$/;

/**
 * Check an origin is https, with a host and no path.
 *
 * :param value: The origin as given.
 * :return: The origin without a trailing slash.
 * :raises Error: When it is not a plain https origin.
 */
function cleanOrigin(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.pathname !== "/" || url.search || url.hash) {
    throw new Error(`"${value}" must be a plain https origin, such as https://example.pages.dev`);
  }
  return url.origin;
}

/**
 * Read the command line.
 *
 * :param argv: The arguments after the script name.
 * :return: {destination, origins, builder}.
 */
function parseArguments(argv) {
  const origins = Object.fromEntries(SITES.map(site => [site.key, site.fallback]));
  let destination = null;
  let builder = null;
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--builder") {
      builder = path.resolve(argv[++index] || "");
    } else if (argument.startsWith("--") && SITES.some(site => `--${site.key}` === argument)) {
      origins[argument.slice(2)] = cleanOrigin(argv[++index] || "");
    } else if (!argument.startsWith("--") && destination === null) {
      destination = path.resolve(argument);
    } else {
      throw new Error(`Unexpected argument: ${argument}`);
    }
  }
  if (destination === null) {
    throw new Error("Give a new output directory.");
  }
  return { destination, origins, builder };
}

/**
 * Find the agentify-website skill's build_network.mjs.
 *
 * :param given: The --builder path, or null.
 * :return: The path, or null when it is not found.
 */
async function findBuilder(given) {
  const candidates = [
    given,
    process.env.OAW_BUILD_NETWORK,
    path.resolve(ROOT, "..", "oaw-spec", "repo-latest", "skills", "agentify-website", "scripts", "build_network.mjs"),
    path.resolve(ROOT, "..", "oaw-spec", "skills", "agentify-website", "scripts", "build_network.mjs"),
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      await access(candidate);
      return candidate;
    } catch {
      // Try the next place.
    }
  }
  return null;
}

/**
 * List the files under a folder, as paths relative to it.
 *
 * :param folder: The folder.
 * :return: The relative file paths.
 */
async function listFiles(folder) {
  const found = [];
  for (const entry of await readdir(folder, { withFileTypes: true, recursive: true })) {
    if (entry.isFile()) {
      found.push(path.relative(folder, path.join(entry.parentPath, entry.name)));
    }
  }
  return found;
}

/**
 * Build one site: copy it, rewrite the origins, rebuild its network.
 *
 * :param destination: The output directory.
 * :param site: The site's entry in SITES.
 * :param origins: The public origin of each site, by key.
 * :param builder: The path of build_network.mjs, or null.
 */
async function buildSite(destination, site, origins, builder) {
  const target = path.join(destination, site.key);
  await mkdir(target, { recursive: true });
  const hocon = `${site.network}.hocon`;
  for (const name of [...SITE_FILES, hocon]) {
    try {
      await stat(path.join(site.source, name));
    } catch {
      continue;
    }
    await cp(path.join(site.source, name), path.join(target, name), { recursive: true });
  }
  // Add this site's own network file too: it is rebuilt below, but is the fallback.
  await cp(path.join(site.source, `${site.network}.network.json`), path.join(target, `${site.network}.network.json`));
  for (const file of await listFiles(target)) {
    if (!TEXT.test(file)) {
      continue;
    }
    const full = path.join(target, file);
    const original = await readFile(full, "utf8");
    let text = original;
    for (const peer of SITES) {
      text = text.replaceAll(peer.local, origins[peer.key]);
    }
    if (text !== original) {
      await writeFile(full, text);
    }
  }
  if (builder !== null) {
    execFileSync(process.execPath, [builder, path.join(target, hocon), "--manifest", path.join(target, "agent-manifest.json")], { stdio: "inherit" });
  } else {
    console.warn(`Warning: build_network.mjs not found, so ${site.key} keeps its published network file as rewritten. Pass --builder to rebuild and check it.`);
  }
  await rm(path.join(target, hocon), { force: true });
}

/**
 * Check no local origin is left in a built site, outside the browser runtime.
 *
 * :param destination: The output directory.
 * :raises Error: When a local address is left.
 */
async function verify(destination) {
  const left = [];
  for (const site of SITES) {
    const target = path.join(destination, site.key);
    for (const file of await listFiles(target)) {
      if (file.startsWith("runtime") || !TEXT.test(file)) {
        continue;
      }
      const text = await readFile(path.join(target, file), "utf8");
      if (/https?:\/\/(127\.0\.0\.1|localhost|\[::1\])/.test(text)) {
        left.push(`${site.key}/${file}`);
      }
    }
  }
  if (left.length) {
    throw new Error(`A local address is left in: ${left.join(", ")}`);
  }
}

try {
  const { destination, origins, builder } = parseArguments(process.argv.slice(2));
  await mkdir(path.dirname(destination), { recursive: true });
  try {
    await mkdir(destination);
  } catch (error) {
    throw new Error(`${destination} already exists. Give a new, empty output directory.`);
  }
  const found = await findBuilder(builder);
  for (const site of SITES) {
    await buildSite(destination, site, origins, found);
  }
  await verify(destination);
  console.log(`Three site roots are ready in ${destination}:`);
  for (const site of SITES) {
    console.log(`  ${site.key}/  ->  ${origins[site.key]}   (network ${site.network})`);
  }
  console.log("Deploy each folder as its own Cloudflare Pages project (no build command, output directory = the folder).");
} catch (error) {
  console.error(`Deployment build failed: ${error.message}`);
  process.exitCode = 1;
}
