// One small function to talk to the AI. Gemini (free tier) by default, Claude if you prefer,
// and a "dry run" that replays the prepared example when no key is set.
const sleep = ms => new Promise(r => setTimeout(r, ms));

function provider() {
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.ANTHROPIC_API_KEY) return "claude";
  return "dry-run";
}

function parseJSON(text) {
  const t = String(text || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  try { return JSON.parse(t); } catch (e) {
    const a = t.indexOf("{"), b = t.lastIndexOf("}");
    if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
    throw new Error("The AI did not return valid JSON");
  }
}

const GEMINI_MODELS = () => [...new Set([process.env.GEMINI_MODEL, "gemini-flash-latest", "gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-flash-lite-latest"].filter(Boolean))];
let geminiModel = null;

async function gemini(prompt, json) {
  const models = geminiModel ? [geminiModel] : GEMINI_MODELS();
  let lastErr;
  for (const model of models) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      let res;
      try {
        res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: "POST", signal: AbortSignal.timeout(90000),
          headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.6, maxOutputTokens: 4096, ...(json ? { responseMimeType: "application/json" } : {}) },
          }),
        });
      } catch (e) { lastErr = new Error(`Gemini ${model}: no answer in time (${e.name})`); console.log("   " + lastErr.message + ", retrying"); continue; }
      if (res.ok) {
        const data = await res.json();
        const text = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("");
        if (!text) { lastErr = new Error(`Gemini ${model}: empty answer (${data.candidates?.[0]?.finishReason || data.promptFeedback?.blockReason || "unknown"})`); console.log("   " + lastErr.message); await sleep(2000); continue; }
        if (geminiModel !== model) console.log(`   using model ${model}`);
        geminiModel = model;
        return { text, model };
      }
      const body = await res.text();
      lastErr = new Error(`Gemini ${model} HTTP ${res.status}: ${body.replace(/\s+/g, " ").slice(0, 300)}`);
      console.log("   " + lastErr.message);
      if (res.status === 401 || res.status === 403) throw new Error("Gemini rejected the API key. Check the GEMINI_API_KEY secret. " + lastErr.message);
      if (res.status === 404 || res.status === 400) break;                                  // model name not available: try the next one
      if (res.status === 429 && /limit: ?0\b|PerDay|per day/i.test(body)) break;           // no free quota for this model today: next model
      if (res.status === 429 || res.status >= 500) {
        const hint = Number((body.match(/retry in ([\d.]+)s/i) || body.match(/"retryDelay":\s*"(\d+)s"/) || [])[1]);
        await sleep(Math.min(isFinite(hint) && hint > 0 ? hint * 1000 + 500 : attempt * 8000, 40000)); continue;
      }
      throw lastErr;
    }
  }
  throw lastErr;
}

async function claude(prompt, json) {
  const model = process.env.ANTHROPIC_MODEL || "claude-haiku-5-5";
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model, max_tokens: 4096, messages: [{ role: "user", content: prompt + (json ? "\nReply with the JSON only." : "") }] }),
    });
    if (res.ok) { const d = await res.json(); return { text: (d.content || []).map(b => b.text || "").join(""), model }; }
    if (res.status === 429 || res.status >= 500) { await sleep(attempt * 10000); continue; }
    throw new Error(`Claude HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
  throw new Error("Claude kept failing after retries");
}

// ask(id, prompt, {json}) -> string or object
async function ask(id, prompt, { json = false, examples = {} } = {}) {
  const p = provider();
  if (p === "dry-run") { const v = examples[id]; if (v == null) throw new Error("no example for " + id); return { value: JSON.parse(JSON.stringify(v)), model: "dry-run" }; }
  for (let attempt = 1; ; attempt++) {
    const { text, model } = p === "gemini" ? await gemini(prompt, json) : await claude(prompt, json);
    if (!json) return { value: text.trim(), model };
    try { return { value: parseJSON(text), model }; }
    catch (e) { if (attempt >= 3) throw e; console.log("   the AI's answer was not valid JSON, asking again"); }
  }
}

module.exports = { ask, provider, parseJSON };
