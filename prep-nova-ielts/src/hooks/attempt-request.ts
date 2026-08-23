export class AttemptRequestTimeoutError extends Error {
  constructor() {
    super("The request took too long.");
    this.name = "AttemptRequestTimeoutError";
  }
}

export async function fetchAttemptRequest(
  input: RequestInfo | URL,
  init: RequestInit,
  timeoutMs = 20_000,
) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new AttemptRequestTimeoutError();
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
