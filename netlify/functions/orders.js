const { getStore } = require("@netlify/blobs");
const { requireSession } = require("./_lib/accommodation-security");

// A single customer-submitted order, kept well under what a legitimate
// form submission ever produces, so an anonymous POST can't be used to
// stuff an oversized or malformed object into the shared store.
const MAX_NEW_ORDER_BYTES = 8 * 1024;

exports.handler = async function(event) {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Content-Type": "application/json"
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers, body: "" };
  }

  try {
    const store = getStore({
      name: "orders",
      siteID: process.env.NETLIFY_SITE_ID,
      token: process.env.NETLIFY_BLOBS_TOKEN,
    });

    if (event.httpMethod === "POST") {
      const body = JSON.parse(event.body);

      // Appending ONE new order is how the public order forms on the main
      // site submit — left open, no login, same as before. Everything else
      // (replacing the whole array, which admin.html/accounts.html use to
      // sync/restore/edit) now requires the same signed admin session the
      // Roomist accommodation panel already enforces. This used to accept
      // an unauthenticated full-array replace too, which let anyone wipe
      // or inject fake records into every customer's order history with a
      // single request.
      if (body.newOrder) {
        if (typeof body.newOrder !== "object" || Array.isArray(body.newOrder) || body.newOrder === null) {
          return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid order" }) };
        }
        if (Buffer.byteLength(JSON.stringify(body.newOrder), "utf8") > MAX_NEW_ORDER_BYTES) {
          return { statusCode: 400, headers, body: JSON.stringify({ error: "Order payload too large" }) };
        }
        const existing = await store.get("all-orders");
        const orders = existing ? JSON.parse(existing) : [];
        orders.unshift(body.newOrder);
        await store.set("all-orders", JSON.stringify(orders));
        return { statusCode: 200, headers, body: JSON.stringify({ status: "saved", count: orders.length }) };
      }

      if (body.orders) {
        const session = requireSession(event);
        if (!session) {
          return { statusCode: 401, headers, body: JSON.stringify({ error: "Unauthorized" }) };
        }
        if (!Array.isArray(body.orders)) {
          return { statusCode: 400, headers, body: JSON.stringify({ error: "orders must be an array" }) };
        }
        await store.set("all-orders", JSON.stringify(body.orders));
        return { statusCode: 200, headers, body: JSON.stringify({ status: "saved", count: body.orders.length }) };
      }

      return { statusCode: 400, headers, body: JSON.stringify({ error: "Nothing to save" }) };
    }

    if (event.httpMethod === "GET") {
      const session = requireSession(event);
      if (!session) {
        return { statusCode: 401, headers, body: JSON.stringify({ error: "Unauthorized" }) };
      }
      const data = await store.get("all-orders");
      const orders = data ? JSON.parse(data) : [];
      return {
        statusCode: 200, headers,
        body: JSON.stringify({ orders })
      };
    }

    return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  } catch (err) {
    return {
      statusCode: 500, headers,
      body: JSON.stringify({ error: err.message })
    };
  }
};
