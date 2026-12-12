export function formatBand(value: number | null | undefined) {
  return value == null ? "Not set" : value.toFixed(1);
}

export function formatDate(value: Date | string | null | undefined) {
  if (!value) return "Not set";

  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

export function formatMinutes(value: number | null | undefined) {
  if (!value) return "Not set";

  return `${value} min`;
}

export function formatCurrencyFromCents(value: number) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency: "USD",
  }).format(value / 100);
}

/**
 * Drops the catalogue number from titles like "P1 · Test 129: Campsite Reservation Form"
 * when the test has its own name. Untitled tests ("P1 · Test 106") keep the number.
 */
export function displayTestTitle(title: string) {
  return title.replace(/\bTest\s+\d+\s*:\s*(?=\S)/i, "").trim() || title;
}
