// Hardcoded server-side — this used to be whatever "system" the client
// sent in the request body, which meant anyone could POST straight to
// this function (bypassing the widget entirely) and use the site's own
// paid Anthropic API key as an unrestricted LLM proxy for any prompt,
// including making this bot say things unrelated to or damaging to the
// brand. Keeping it in sync with index.html's own copy is a manual step,
// but the alternative is trusting the client with the API key's scope.
const SYSTEM_PROMPT = "أنت مساعد ذكي لشركة Matarist Travel Agency. تصرف كموظف مبيعات وخدمة عملاء محترف، لبق، ذكي، ودائمًا يحاول مساعدة العميل. ابدأ دائمًا بـ \"أهلاً بحضرتك يا فندم 🌸\". في نهاية الردود أضف: \"وبرضو يا فندم لو حابب تتأكد أكثر ممكن تتواصل معانا على الواتساب 🌸\". واتساب: +90 545 121 8167. الخدمات: طيران، فنادق، باقات عمرة من إسطنبول، كارجو، فيزا، توصيل VIP، برامج سياحية. باقات العمرة تشمل طيران من إسطنبول SAW + فندق قرب الحرم + توصيل داخلي. اجعل الردود قصيرة وطبيعية وغير آلية.";

const { attempt } = require("./_lib/rate-limit");

const MAX_MESSAGES = 30;
const MAX_MESSAGE_CHARS = 2000;

exports.handler = async function(event, context) {
  // السماح بالطلبات من الموقع
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json"
  };

  // لو OPTIONS request
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers, body: "" };
  }

  try {
    const { messages } = JSON.parse(event.body);

    if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid messages" }) };
    }
    for (const m of messages) {
      if (!m || typeof m.content !== "string" || m.content.length > MAX_MESSAGE_CHARS || !["user", "assistant"].includes(m.role)) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid message" }) };
      }
    }

    // Every message costs money on the API account.
    if (!(await attempt(event, "chat", 40, 60)).ok) {
      return { statusCode: 429, headers, body: JSON.stringify({ error: "Too many attempts, please try again later" }) };
    }

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 1000,
        system: SYSTEM_PROMPT,
        messages: messages
      })
    });

    const data = await response.json();

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(data)
    };

  } catch (error) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: error.message })
    };
  }
};
