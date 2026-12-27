import { createServer } from "node:http";
import { readFile, stat, mkdir, writeFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { demoReply } from "./src/core.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const host = process.env.HOST || process.env.AMADEUS_BIND?.split(":")[0] || "127.0.0.1";
const port = Number(process.env.PORT || process.env.AMADEUS_BIND?.split(":")[1] || 9502);
const dataDir = path.resolve(root, process.env.AMADEUS_DATA_DIR || "data");
const freeApiMax = Math.max(1, Number.parseInt(process.env.AMADEUS_FREEAPI_MAX || "65000", 10) || 65000);
const freeApiKey = process.env.AI_STUDIO_API_KEY || process.env.GEMINI_API_KEY || "";
const freeApiModel = process.env.FREEAPI_MODEL || "gemini-2.5-flash";
const counterPath = path.join(dataDir, ".amadeus_request_count");
let requestCount = 0;
try { requestCount = Number.parseInt(readFileSync(counterPath, "utf8"), 10) || 0; } catch { /* first run */ }

const mimeTypes = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".ico": "image/x-icon", ".md": "text/markdown; charset=utf-8", ".txt": "text/plain; charset=utf-8"
};
const rateBuckets = new Map();

function sendJson(response, status, value) {
  const body = JSON.stringify(value);
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
    "cache-control": "no-store"
  });
  response.end(body);
}
function clientIp(request) {
  return String(request.headers["x-forwarded-for"] || request.headers["x-real-ip"] || request.socket.remoteAddress || "unknown").split(",")[0].trim();
}
function rateLimited(request) {
  const now = Date.now();
  const key = clientIp(request);
  const bucket = (rateBuckets.get(key) || []).filter((time) => now - time < 60000);
  bucket.push(now);
  rateBuckets.set(key, bucket);
  return bucket.length > 90;
}
async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 16 * 1024 * 1024) {
      const error = new Error("Request body too large");
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
function isLoopback(address = "") {
  return address === "::1" || address === "127.0.0.1" || address.startsWith("::ffff:127.");
}
function assertSafeUpstream(rawUrl, request) {
  const url = new URL(rawUrl);
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Upstream URL must use http or https");
  const hostname = url.hostname.toLowerCase();
  if (["metadata.google.internal", "metadata", "169.254.169.254"].includes(hostname)) {
    throw new Error("Metadata upstream is blocked");
  }
  const privateHost = hostname === "localhost" || hostname.endsWith(".local") ||
    /^127\./.test(hostname) || /^10\./.test(hostname) || /^192\.168\./.test(hostname) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname) || hostname === "::1";
  const allowed = process.env.ALLOW_PRIVATE_UPSTREAM === "1" || isLoopback(request.socket.remoteAddress);
  if (privateHost && !allowed) throw new Error("Private upstream is blocked; set ALLOW_PRIVATE_UPSTREAM=1 for a trusted self-hosted deployment");
  return url;
}
function normalizeMessages(messages) {
  if (!Array.isArray(messages)) throw new Error("messages must be an array");
  return messages.slice(-80).map((message) => ({
    role: ["system", "user", "assistant"].includes(message?.role) ? message.role : "user",
    content: String(message?.content || "").slice(0, 100000)
  })).filter((message) => message.content);
}
function requireKey(payload) {
  if ([0, 1, 2, 3, 4, 6].includes(payload.provider) && !payload.apiKey) {
    const error = new Error("API Key が設定されていません。CONFIGから設定してください。");
    error.status = 400;
    throw error;
  }
}
async function upstreamFetch(url, options, request) {
  assertSafeUpstream(url, request);
  return fetch(url, {
    ...options,
    redirect: "follow",
    signal: AbortSignal.timeout(300000),
    headers: { "user-agent": "RealAmadeusRecreation/1.0", ...(options.headers || {}) }
  });
}
async function parseUpstreamSse(response, extract, onToken) {
  if (!response.ok) throw new Error(`Request failed (${response.status}): ${(await response.text()).slice(0, 1000)}`);
  if (!response.body) throw new Error("Upstream returned no body");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data: ")) continue;
      const data = trimmed.slice(6);
      if (data === "[DONE]") continue;
      try {
        const token = extract(JSON.parse(data)) || "";
        if (token) { full += token; onToken(token); }
      } catch { /* Ignore keep-alive and malformed events. */ }
    }
  }
  return full;
}
function openAiEndpoint(payload) {
  if (payload.provider === 3) return "https://api.groq.com/openai/v1/chat/completions";
  if (payload.provider === 6) return "https://openrouter.ai/api/v1/chat/completions";
  if (payload.provider === 5) return `${String(payload.ollamaHost || "http://localhost:11434").replace(/\/$/, "")}/v1/chat/completions`;
  if (payload.openaiCompatible && payload.openaiBaseUrl) return `${String(payload.openaiBaseUrl).replace(/\/$/, "")}/chat/completions`;
  return "https://api.openai.com/v1/chat/completions";
}
async function callOpenAiLike(payload, request, onToken, streaming) {
  const headers = { "content-type": "application/json" };
  if (payload.apiKey) headers.authorization = `Bearer ${payload.apiKey}`;
  if (payload.provider === 6) {
    headers["HTTP-Referer"] = process.env.PUBLIC_ORIGIN || "http://localhost";
    headers["X-Title"] = "RealAmadeus Recreation";
  }
  const body = { model: payload.model, messages: payload.messages, max_tokens: 2048, stream: streaming };
  if (payload.provider === 3) { body.temperature = .85; body.top_p = .9; }
  const response = await upstreamFetch(openAiEndpoint(payload), {
    method: "POST", headers, body: JSON.stringify(body)
  }, request);
  if (streaming) return parseUpstreamSse(response, (data) => data.choices?.[0]?.delta?.content || "", onToken);
  if (!response.ok) throw new Error(`Request failed (${response.status}): ${(await response.text()).slice(0, 1000)}`);
  const data = await response.json();
  return data.choices?.[0]?.message?.content || "[Parse Error]";
}
function geminiBody(payload) {
  const system = payload.messages.filter((message) => message.role === "system").at(-1)?.content || "";
  const body = {
    contents: payload.messages.filter((message) => message.role !== "system").map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }]
    })),
    generationConfig: { maxOutputTokens: 8192 }
  };
  if (system) body.system_instruction = { parts: [{ text: system }] };
  if (payload.webSearch) body.tools = [{ googleSearch: {} }];
  return body;
}
async function callGeminiLike(payload, request, onToken, streaming, override = {}) {
  const model = override.model || payload.model;
  const apiKey = override.apiKey || payload.apiKey;
  const headers = { "content-type": "application/json" };
  let url;
  if (payload.provider === 4 && !override.forceAiStudio) {
    if (!payload.vertexProject) {
      const error = new Error("Vertex AI: Project ID が必要です。");
      error.status = 400;
      throw error;
    }
    const location = payload.vertexLocation || "us-central1";
    const hostname = location === "global" ? "aiplatform.googleapis.com" : `${location}-aiplatform.googleapis.com`;
    const method = streaming ? "streamGenerateContent?alt=sse" : "generateContent";
    url = `https://${hostname}/v1/projects/${encodeURIComponent(payload.vertexProject)}/locations/${encodeURIComponent(location)}/publishers/google/models/${encodeURIComponent(model)}:${method}`;
    if (apiKey.startsWith("ya29.")) headers.authorization = `Bearer ${apiKey}`;
    else headers["x-goog-api-key"] = apiKey;
  } else {
    const method = streaming ? "streamGenerateContent?alt=sse&" : "generateContent?";
    url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:${method}key=${encodeURIComponent(apiKey)}`;
  }
  const response = await upstreamFetch(url, {
    method: "POST", headers, body: JSON.stringify(geminiBody(payload))
  }, request);
  const extract = (data) => data.candidates?.[0]?.content?.parts
    ?.filter((part) => !part.thought)
    .map((part) => part.text || "").join("") || "";
  if (streaming) return parseUpstreamSse(response, extract, onToken);
  if (!response.ok) throw new Error(`Request failed (${response.status}): ${(await response.text()).slice(0, 1000)}`);
  return extract(await response.json()) || "[Parse Error]";
}
async function callClaude(payload, request) {
  const system = payload.messages.filter((message) => message.role === "system").at(-1)?.content || "";
  const response = await upstreamFetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json", "x-api-key": payload.apiKey,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model: payload.model, max_tokens: 2048, system,
      messages: payload.messages.filter((message) => message.role !== "system")
    })
  }, request);
  if (!response.ok) throw new Error(`Request failed (${response.status}): ${(await response.text()).slice(0, 1000)}`);
  const data = await response.json();
  return data.content?.map((part) => part.text || "").join("") || "[Parse Error]";
}
async function incrementFreeApiCount() {
  requestCount += 1;
  await mkdir(dataDir, { recursive: true });
  const temporary = `${counterPath}.tmp-${process.pid}`;
  await writeFile(temporary, String(requestCount), "utf8");
  const { rename } = await import("node:fs/promises");
  await rename(temporary, counterPath);
}
async function callProvider(payload, request, onToken = () => {}, streaming = false) {
  payload.messages = normalizeMessages(payload.messages);
  payload.provider = Number(payload.provider ?? 8);
  payload.apiKey = String(payload.apiKey || "");
  payload.model = String(payload.model || "demo");
  requireKey(payload);
  if (payload.provider === 8) {
    if (!freeApiKey) {
      const text = demoReply(payload.messages, {});
      if (streaming) {
        for (const char of text) onToken(char);
      }
      return text;
    }
    if (requestCount >= freeApiMax) {
      const error = new Error(`FreeAPIの全体リクエスト上限（${freeApiMax.toLocaleString()}回）に達しました。サービスを停止しています。`);
      error.status = 429;
      throw error;
    }
    await incrementFreeApiCount();
    return callGeminiLike(payload, request, onToken, streaming, {
      apiKey: freeApiKey, model: freeApiModel, forceAiStudio: true
    });
  }
  if ([0, 3, 5, 6].includes(payload.provider)) return callOpenAiLike(payload, request, onToken, streaming);
  if ([1, 4].includes(payload.provider)) return callGeminiLike(payload, request, onToken, streaming);
  if (payload.provider === 2) {
    const text = await callClaude(payload, request);
    if (streaming) onToken(text);
    return text;
  }
  const error = new Error(`Unsupported provider: ${payload.provider}`);
  error.status = 400;
  throw error;
}

async function handleChat(request, response, streaming) {
  if (rateLimited(request)) return sendJson(response, 429, { error: "Too many requests" });
  let payload;
  try { payload = await readJson(request); }
  catch (error) { return sendJson(response, error.status || 400, { error: error.message }); }
  if (!streaming) {
    try {
      const text = await callProvider(payload, request, () => {}, false);
      return sendJson(response, 200, { response: text });
    } catch (error) {
      return sendJson(response, error.status || 502, { error: error.message || "Unknown error" });
    }
  }
  response.writeHead(200, {
    "content-type": "text/event-stream; charset=utf-8",
    "cache-control": "no-cache, no-transform",
    connection: "keep-alive",
    "x-accel-buffering": "no"
  });
  const emit = (value) => response.write(`data: ${JSON.stringify(value)}\n\n`);
  try {
    const full = await callProvider(payload, request, (token) => emit({ type: "token", token }), true);
    emit({ type: "complete", fullResponse: full });
  } catch (error) {
    emit({ type: "error", error: error.message || "Unknown streaming error" });
  } finally {
    response.end();
  }
}

async function serveStatic(request, response, pathname) {
  let relative = decodeURIComponent(pathname).replace(/^\/amadeus(?=\/|$)/, "") || "/";
  if (relative === "/") relative = "/index.html";
  const filePath = path.resolve(root, `.${relative}`);
  if (!filePath.startsWith(`${root}${path.sep}`) && filePath !== root) {
    response.writeHead(403); return response.end("Forbidden");
  }
  try {
    const info = await stat(filePath);
    if (!info.isFile()) throw new Error("Not a file");
    const body = await readFile(filePath);
    response.writeHead(200, {
      "content-type": mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "content-length": body.length,
      "cache-control": path.basename(filePath) === "index.html" ? "no-store" : "public, max-age=3600",
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin"
    });
    return response.end(request.method === "HEAD" ? undefined : body);
  } catch {
    if (!path.extname(relative) && String(request.headers.accept || "").includes("text/html")) {
      const body = await readFile(path.join(root, "index.html"));
      response.writeHead(200, { "content-type": mimeTypes[".html"], "cache-control": "no-store" });
      return response.end(body);
    }
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    return response.end("Not Found");
  }
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
    const pathname = url.pathname.replace(/\/$/, "") || "/";
    if (request.method === "GET" && ["/healthz", "/amadeus/healthz"].includes(pathname)) {
      response.writeHead(200, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
      return response.end("ok");
    }
    if (request.method === "GET" && ["/app/api/chat/quota", "/amadeus/app/api/chat/quota"].includes(pathname)) {
      return sendJson(response, 200, {
        available: Boolean(freeApiKey), used: requestCount, max: freeApiMax,
        remaining: Math.max(0, freeApiMax - requestCount)
      });
    }
    if (request.method === "POST" && ["/app/api/chat", "/amadeus/app/api/chat"].includes(pathname)) {
      return handleChat(request, response, false);
    }
    if (request.method === "POST" && ["/app/api/chat/stream", "/amadeus/app/api/chat/stream"].includes(pathname)) {
      return handleChat(request, response, true);
    }
    if (["GET", "HEAD"].includes(request.method)) return serveStatic(request, response, url.pathname);
    return sendJson(response, 405, { error: "Method Not Allowed" });
  } catch (error) {
    console.error(error);
    if (!response.headersSent) sendJson(response, 500, { error: "Internal Server Error" });
    else response.end();
  }
});

server.listen(port, host, () => {
  console.log(`RealAmadeus Recreation listening on http://${host}:${port}/`);
  console.log(`FreeAPI: ${freeApiKey ? `enabled (${freeApiModel})` : "Demo mode (set AI_STUDIO_API_KEY or GEMINI_API_KEY to enable)"}`);
});
