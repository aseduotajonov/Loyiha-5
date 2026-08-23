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
