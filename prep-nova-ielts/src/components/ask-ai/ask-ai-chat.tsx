"use client";

import { ArrowUp, RotateCcw, Square } from "lucide-react";
import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import { PrepNovaIcon } from "@/components/prepnova/prepnova-assets";
import { Button } from "@/components/ui/button";
import { ASK_AI_MAX_MESSAGE_LENGTH, ASK_AI_MAX_MESSAGES, type AskAiMessage } from "@/lib/ask-ai";
import { cn } from "@/lib/utils";

const starterPrompts = [
  "How do I answer True / False / Not Given questions?",
  "Give me a plan for a Task 2 opinion essay.",
  "What is the difference between band 6 and band 7 in Writing?",
  "How can I stop missing answers in Listening Part 3?",
];

type AskAiChatProps = {
  firstName?: string | null;
};

export function AskAiChat({ firstName }: AskAiChatProps) {
  const [messages, setMessages] = useState<AskAiMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages]);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function send(text: string) {
    const content = text.trim();
    if (!content || streaming) return;

    setError(null);
    setDraft("");
    const history = [...messages, { role: "user" as const, content }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch("/api/ask-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.slice(-ASK_AI_MAX_MESSAGES) }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error ?? "The AI could not answer right now. Please try again.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let answer = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        setMessages([...history, { role: "assistant", content: answer }]);
      }
      if (!answer.trim()) throw new Error("The AI returned an empty answer. Please try again.");
    } catch (caught) {
      const aborted = caught instanceof DOMException && caught.name === "AbortError";
      setMessages((current) => {
        const last = current[current.length - 1];
        // Keep a partial answer; drop an empty placeholder.
        return last?.role === "assistant" && !last.content.trim() ? current.slice(0, -1) : current;
      });
      if (!aborted) {
        setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
        setDraft((current) => current || content);
      }
    } finally {
      abortRef.current = null;
      setStreaming(false);
      inputRef.current?.focus();
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(draft);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send(draft);
    }
  }

  function clearChat() {
    abortRef.current?.abort();
    setMessages([]);
    setError(null);
    inputRef.current?.focus();
  }

  const empty = messages.length === 0;

  return (
    <section
      className="glass-panel flex h-[calc(100dvh-14rem)] min-h-[28rem] flex-col overflow-hidden rounded-3xl border"
      aria-label="Ask AI chat"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary-subtle text-primary">
            <PrepNovaIcon name="ask-ai" className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-bold">IELTS tutor</p>
            <p className="text-xs text-muted-foreground">Answers are AI-generated and may contain mistakes.</p>
          </div>
        </div>
        {!empty ? (
          <Button type="button" size="sm" variant="ghost" onClick={clearChat}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            New chat
          </Button>
        ) : null}
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-5 sm:px-6" aria-live="polite">
        {empty ? (
          <div className="mx-auto flex h-full max-w-2xl flex-col justify-center gap-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold tracking-tight">
                {firstName ? `Hi ${firstName}, what` : "What"} do you want to work on?
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Ask about question types, strategies, grammar, vocabulary or band scores.
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {starterPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void send(prompt)}
                  className="rounded-2xl border border-border bg-background/70 px-4 py-3 text-left text-sm font-medium transition-colors hover:border-primary/40 hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ol className="mx-auto grid max-w-3xl gap-4">
            {messages.map((message, index) => (
              <li
                key={index}
                className={cn("flex", message.role === "user" ? "justify-end" : "justify-start")}
              >
                <div
                  className={cn(
                    "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm leading-6",
                    message.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "border border-border/70 bg-background text-foreground",
                  )}
                >
                  {(message.content &&
                    (message.role === "assistant" ? renderAnswer(message.content) : message.content)) ||
                    (streaming && index === messages.length - 1 ? (
                      <span className="inline-flex gap-1" aria-label="Thinking">
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:120ms]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:240ms]" />
                      </span>
                    ) : null)}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      <form onSubmit={onSubmit} className="border-t border-border/70 p-3 sm:p-4">
        {error ? (
          <p className="mb-2 text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        <div className="flex items-end gap-2 rounded-2xl border border-input bg-background p-2 focus-within:ring-2 focus-within:ring-ring">
          <label htmlFor="ask-ai-input" className="sr-only">
            Your question
          </label>
          <textarea
            id="ask-ai-input"
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            maxLength={ASK_AI_MAX_MESSAGE_LENGTH}
            placeholder="Ask anything about IELTS…"
            className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm leading-6 focus-visible:outline-none [field-sizing:content]"
          />
          {streaming ? (
            <Button
              type="button"
              size="icon"
              variant="secondary"
              onClick={() => abortRef.current?.abort()}
              aria-label="Stop answering"
            >
              <Square className="h-4 w-4" aria-hidden="true" />
            </Button>
          ) : (
            <Button type="submit" size="icon" disabled={!draft.trim()} aria-label="Send">
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}

/** Models sometimes use **bold** and # headings despite instructions; show them cleanly. */
function renderAnswer(text: string) {
  return text
    .replace(/^#{1,6}\s+/gm, "")
    .split(/(\*\*[^*\n]+\*\*)/g)
    .map((part, index) =>
      part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
        <strong key={index} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      ) : (
        part
      ),
    );
}
