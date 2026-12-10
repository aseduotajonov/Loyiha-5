/**
 * One place that decides which AI service PrepNova talks to. Both providers speak the
 * OpenAI-compatible Chat Completions API, so callers only differ in base URL, key and model.
 *
 * Env:
 *   AI_PROVIDER   "groq" | "openai"   (optional; picked from whichever key is set, Groq first)
 *   GROQ_API_KEY, GROQ_MODEL          (default model: openai/gpt-oss-120b)
 *   OPENAI_API_KEY, OPENAI_MODEL      (default model: gpt-4.1-mini)
 */
export type AiProviderName = "groq" | "openai";

export type AiConfig = {
  provider: AiProviderName;
  apiKey: string;
  baseUrl: string;
  model: string;
};

export function getAiConfig(env: Record<string, string | undefined> = process.env): AiConfig | null {
  const requested = env.AI_PROVIDER?.trim().toLowerCase();
  const order: AiProviderName[] =
    requested === "openai" ? ["openai"] : requested === "groq" ? ["groq"] : ["groq", "openai"];

  for (const provider of order) {
    if (provider === "groq" && env.GROQ_API_KEY) {
      return {
        provider,
        apiKey: env.GROQ_API_KEY,
        baseUrl: "https://api.groq.com/openai/v1",
        model: env.GROQ_MODEL || "openai/gpt-oss-120b",
      };
    }
    if (provider === "openai" && env.OPENAI_API_KEY) {
      return {
        provider,
        apiKey: env.OPENAI_API_KEY,
        baseUrl: "https://api.openai.com/v1",
        model: env.OPENAI_MODEL || "gpt-4.1-mini",
      };
    }
  }
  return null;
}

export function isAiConfigured() {
  return getAiConfig() !== null;
}

/** Reasoning models (gpt-oss, o-series) accept a reasoning effort; others reject it. */
function reasoningEffort(config: AiConfig, effort: "low" | "medium") {
  return /gpt-oss|^o\d/.test(config.model) ? { reasoning_effort: effort } : {};
}

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export function chatCompletion(
  config: AiConfig,
  body: {
    messages: ChatMessage[];
    maxTokens: number;
    stream?: boolean;
    reasoning?: "low" | "medium";
    jsonSchema?: { name: string; schema: unknown };
  },
  signal?: AbortSignal,
) {
  return fetch(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: config.model,
      messages: body.messages,
      max_completion_tokens: body.maxTokens,
      ...(body.stream ? { stream: true } : {}),
      ...reasoningEffort(config, body.reasoning ?? "low"),
      ...(body.jsonSchema
        ? {
            response_format: {
              type: "json_schema",
              json_schema: { name: body.jsonSchema.name, strict: true, schema: body.jsonSchema.schema },
            },
          }
        : {}),
    }),
    signal,
  });
}

/** Text of a non-streamed Chat Completions response. */
export function readChatCompletionText(data: unknown) {
  const content = (data as { choices?: { message?: { content?: unknown } }[] })?.choices?.[0]?.message
    ?.content;
  return typeof content === "string" && content.trim() ? content : null;
}

/**
 * Reads a streamed Chat Completions response (server-sent events) and yields the answer
 * text. Reasoning deltas are skipped, so only the visible answer reaches the learner.
 */
export async function* readChatCompletionStream(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");

    let boundary = buffer.indexOf("\n\n");
    while (boundary !== -1) {
      const rawEvent = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      boundary = buffer.indexOf("\n\n");

      const data = rawEvent
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim())
        .join("");
      if (!data || data === "[DONE]") continue;

      let event: { choices?: { delta?: { content?: string | null } }[]; error?: { message?: string } };
      try {
        event = JSON.parse(data);
      } catch {
        continue;
      }
      if (event.error) throw new Error(event.error.message ?? "The AI response failed.");
      const delta = event.choices?.[0]?.delta?.content;
      if (delta) yield delta;
    }
  }
}
