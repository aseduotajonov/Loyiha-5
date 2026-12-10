import assert from "node:assert/strict";
import test from "node:test";
import { getAiConfig, readChatCompletionStream, readChatCompletionText } from "./ai-provider";

test("prefers Groq when its key is set and falls back to OpenAI", () => {
  assert.equal(getAiConfig({ GROQ_API_KEY: "g", OPENAI_API_KEY: "o" })?.provider, "groq");
  assert.equal(getAiConfig({ GROQ_API_KEY: "g" })?.model, "openai/gpt-oss-120b");
  assert.equal(getAiConfig({ OPENAI_API_KEY: "o" })?.provider, "openai");
  assert.equal(getAiConfig({})?.provider, undefined);
});

test("AI_PROVIDER forces a provider and needs that provider's key", () => {
  assert.equal(
    getAiConfig({ AI_PROVIDER: "openai", GROQ_API_KEY: "g", OPENAI_API_KEY: "o" })?.provider,
    "openai",
  );
  assert.equal(getAiConfig({ AI_PROVIDER: "groq", OPENAI_API_KEY: "o" }), null);
  assert.equal(getAiConfig({ GROQ_API_KEY: "g", GROQ_MODEL: "qwen/x" })?.model, "qwen/x");
});

test("reads the message text of a chat completion", () => {
  assert.equal(readChatCompletionText({ choices: [{ message: { content: "{}" } }] }), "{}");
  assert.equal(readChatCompletionText({ choices: [{ message: { content: "  " } }] }), null);
  assert.equal(readChatCompletionText(null), null);
});

test("streams answer text split across chunks and skips reasoning deltas", async () => {
  const chunks = [
    'data: {"choices":[{"delta":{"role":"assistant","reasoning":"thinking"}}]}\n\n',
    'data: {"choices":[{"delta":{"content":"Hel',
    'lo"}}]}\r\n\r\ndata: {"choices":[{"delta":{"content":" there"}}]}\n\n',
    "data: [DONE]\n\n",
  ];
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });

  let text = "";
  for await (const delta of readChatCompletionStream(body)) text += delta;
  assert.equal(text, "Hello there");
});
