// Small per-visitor limit for the endpoints that work without a login, and for
// login attempts. Each attempt is its own key (no shared counter to race on),
// grouped by time window. If storage fails the request is allowed: a storage
// hiccup must never lock the admin out or block a customer.
const crypto = require("crypto");
const { getStore } = require("@netlify/blobs");

function store() {
  return getStore({
    name: "rate-limits",
    consistency: "strong",
    siteID: process.env.NETLIFY_SITE_ID,
    token: process.env.NETLIFY_BLOBS_TOKEN,
  });
}

// Set by Netlify itself, so a visitor cannot fake it (unlike X-Forwarded-For).
// IPv6 visitors own a whole /64, so that is what gets counted. Only a keyed
// hash is stored, never the address.
function visitorKey(event) {
  const ip = String(((event && event.headers) || {})["x-nf-client-connection-ip"] || "unknown");
  const who = ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;
  return crypto.createHmac("sha256", process.env.ACCOMMODATION_SESSION_SECRET || "roomist").update(who).digest("hex").slice(0, 20);
}

async function removeKeys(s, keys) {
  await Promise.all(keys.map((k) => s.delete(k).catch(() => {})));
}

// Counts this attempt. Returns { ok, clear }; clear() forgets the visitor's
// attempts (used after a correct password).
async function attempt(event, name, limit, windowMinutes) {
  const none = { ok: true, clear: async () => {} };
  try {
    const s = store();
    const window = Math.floor(Date.now() / (windowMinutes * 60000));
    const prefix = `${name}/${window}/${visitorKey(event)}/`;
    const mine = async () => (await s.list({ prefix })).blobs.map((b) => b.key);
    if ((await mine()).length >= limit) return { ...none, ok: false };
    await s.set(prefix + crypto.randomUUID(), "1");
    const count = (await mine()).length;
    if (Math.random() < 0.02) {
      const old = (await s.list({ prefix: `${name}/` })).blobs.map((b) => b.key).filter((k) => Number(k.split("/")[1]) < window);
      await removeKeys(s, old.slice(0, 200));
    }
    return { ok: count <= limit, clear: async () => removeKeys(s, await mine()).catch(() => {}) };
  } catch (e) {
    console.error("rate limit unavailable:", e.message);
    return none;
  }
}

module.exports = { attempt };
