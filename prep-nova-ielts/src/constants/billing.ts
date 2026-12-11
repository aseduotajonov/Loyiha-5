export type PlanSlug = "free" | "basic" | "premium";

export type PlanEntitlements = {
  practiceTestsMonthly: number | null;
  miniMocksMonthly: number | null;
  writingAiMonthly: number;
  /** Writing AI checks allowed per rolling LIMIT_WINDOW_DAYS window; null = no extra cap. */
  writingAiPerWindow: number | null;
  /** Days between two bank-built full mocks; null = no wait. */
  fullMockEveryDays: number | null;
  speakingAiMonthly: number;
  /** Ask AI chat messages per rolling day. */
  askAiDaily: number;
  basicDashboard: boolean;
  progressTracking: boolean;
  mistakeNotebook: boolean;
  vocabularyNotebook: boolean;
  fullMockTests: boolean;
  advancedAnalytics: boolean;
  aiStudyPlan: boolean;
  downloadableReports: boolean;
};

/**
 * Rolling window for the short-term caps: two Writing AI checks (one full
 * Writing mock: Task 1 + Task 2) and one full mock every three days.
 */
export const LIMIT_WINDOW_DAYS = 3;

export type BooleanEntitlement = {
  [Key in keyof PlanEntitlements]: PlanEntitlements[Key] extends boolean ? Key : never;
}[keyof PlanEntitlements];

export const planCatalog: Record<
  PlanSlug,
  {
    name: string;
    description: string;
    priceCents: number;
    currency: string;
    features: string[];
    entitlements: PlanEntitlements;
    sortOrder: number;
    isPopular: boolean;
  }
> = {
  free: {
    name: "Free",
    description: "Start with focused practice and a mini mock before upgrading.",
    priceCents: 0,
    currency: "USD",
    features: [
      "3 practice tests per month",
      "1 mini mock per month",
      "1 full mock every 3 days",
      "2 Writing AI checks every 3 days",
      "3 Speaking practices per month",
      "15 Ask AI messages per day",
      "Basic dashboard",
    ],
    entitlements: {
      practiceTestsMonthly: 3,
      miniMocksMonthly: 1,
      writingAiMonthly: 20,
      writingAiPerWindow: 2,
      fullMockEveryDays: 3,
      speakingAiMonthly: 3,
      askAiDaily: 15,
      basicDashboard: true,
      progressTracking: false,
      mistakeNotebook: false,
      vocabularyNotebook: false,
      fullMockTests: false,
      advancedAnalytics: false,
      aiStudyPlan: false,
      downloadableReports: false,
    },
    sortOrder: 0,
    isPopular: false,
  },
  basic: {
    name: "Basic",
    description: "Build a consistent IELTS routine with deeper practice and review tools.",
    priceCents: 1900,
    currency: "USD",
    features: [
      "20 practice tests per month",
      "3 mini mocks per month",
      "1 full mock every 3 days",
      "2 Writing AI checks every 3 days (20 per month)",
      "20 Speaking practices per month",
      "60 Ask AI messages per day",
      "Progress tracking",
      "Mistake and vocabulary notebooks",
    ],
    entitlements: {
      practiceTestsMonthly: 20,
      miniMocksMonthly: 3,
      writingAiMonthly: 20,
      writingAiPerWindow: 2,
      fullMockEveryDays: 3,
      speakingAiMonthly: 20,
      askAiDaily: 60,
      basicDashboard: true,
      progressTracking: true,
      mistakeNotebook: true,
      vocabularyNotebook: true,
      fullMockTests: false,
      advancedAnalytics: false,
      aiStudyPlan: false,
      downloadableReports: false,
    },
    sortOrder: 1,
    isPopular: true,
  },
  premium: {
    name: "Premium",
    description: "Unlock complete preparation, advanced insights, and higher AI allowances.",
    priceCents: 4900,
    currency: "USD",
    features: [
      "All practice and multi-skill simulations",
      "100 Writing AI checks per month",
      "100 Speaking practices per month",
      "200 Ask AI messages per day",
      "Advanced analytics",
      "Personal study plan",
      "Downloadable progress reports",
    ],
    entitlements: {
      practiceTestsMonthly: null,
      miniMocksMonthly: null,
      writingAiMonthly: 100,
      writingAiPerWindow: null,
      fullMockEveryDays: null,
      speakingAiMonthly: 100,
      askAiDaily: 200,
      basicDashboard: true,
      progressTracking: true,
      mistakeNotebook: true,
      vocabularyNotebook: true,
      fullMockTests: true,
      advancedAnalytics: true,
      aiStudyPlan: true,
      downloadableReports: true,
    },
    sortOrder: 2,
    isPopular: false,
  },
};

export const paidPlanSlugs: PlanSlug[] = ["basic", "premium"];

export function isPlanSlug(value: string): value is PlanSlug {
  return value in planCatalog;
}

export function formatPlanPrice(priceCents: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: priceCents % 100 === 0 ? 0 : 2,
  }).format(priceCents / 100);
}

export function formatPlanFeature(feature: string) {
  return feature.replace(/full mock tests?/gi, "multi-skill simulations");
}

export function formatBillingInterval(interval: string) {
  switch (interval) {
    case "YEARLY":
      return "year";
    case "LIFETIME":
      return "one-time";
    default:
      return "month";
  }
}

export function isRecurringBillingInterval(interval: string) {
  return interval !== "LIFETIME";
}
