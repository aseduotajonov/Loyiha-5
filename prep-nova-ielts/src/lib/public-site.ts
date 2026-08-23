const PLACEHOLDER_EMAIL_DOMAINS = new Set([
  "example.com",
  "example.org",
  "example.net",
  "prepnova.test",
]);

export type PublicSiteConfiguration = {
  supportEmail: string | null;
  legalOperatorName: string | null;
  legalEffectiveDate: string | null;
  commerceIssues: string[];
  commerceReady: boolean;
};

export function getPublicSiteConfiguration(): PublicSiteConfiguration {
  const supportEmail = normalizeSupportEmail(process.env.SUPPORT_EMAIL);
  const legalOperatorName = normalizeOperatorName(process.env.LEGAL_OPERATOR_NAME);
  const legalEffectiveDate = normalizeDate(process.env.LEGAL_POLICY_EFFECTIVE_DATE);
  const commerceIssues: string[] = [];

  if (!supportEmail) commerceIssues.push("SUPPORT_EMAIL");
  if (!legalOperatorName) commerceIssues.push("LEGAL_OPERATOR_NAME");
  if (!legalEffectiveDate) commerceIssues.push("LEGAL_POLICY_EFFECTIVE_DATE");

  return {
    supportEmail,
    legalOperatorName,
    legalEffectiveDate,
    commerceIssues,
    commerceReady: commerceIssues.length === 0,
  };
}

export function isPaidCheckoutAvailable(configuration = getPublicSiteConfiguration()) {
  return process.env.NODE_ENV !== "production" || configuration.commerceReady;
}

function normalizeSupportEmail(value: string | undefined) {
  const email = normalizeText(value)?.toLowerCase();
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) return null;

  const domain = email.split("@")[1];
  if (
    !domain ||
    PLACEHOLDER_EMAIL_DOMAINS.has(domain) ||
    [".test", ".example", ".invalid", ".localhost"].some((suffix) => domain.endsWith(suffix))
  )
    return null;
  return email;
}

function normalizeText(value: string | undefined) {
  const normalized = value?.trim();
  return normalized || null;
}

function normalizeOperatorName(value: string | undefined) {
  const normalized = normalizeText(value);
  if (
    !normalized ||
    /\b(example|placeholder|replace me|tbd|todo|your (registered )?(operator|company)|company name)\b/i.test(
      normalized,
    )
  )
    return null;
  return normalized;
}

function normalizeDate(value: string | undefined) {
  const normalized = normalizeText(value);
  if (!normalized || !/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return null;

  const parsed = new Date(`${normalized}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== normalized
    ? null
    : normalized;
}
